use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex, MutexGuard, mpsc};
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};
use yayl_core::downloader::{CancelToken, Phase, Progress};
use yayl_core::local_manifest::{GameConfigFile, game_config_path};
use yayl_core::profile::{self, GameProfile};
use yayl_core::settings::Settings;
use yayl_core::{
    DownloadPlan, DownloadTask, Downloader, Error, ErrorCode, LauncherApi, PlaytimeStore, Result,
    TaskState,
};

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Status {
    NotInstalled,
    Ready,
    Update,
    Preparing,
    Downloading,
    Paused,
    Verifying,
    RepairRequired,
    Running,
    Error,
}
#[derive(Clone, Debug)]
pub struct Snapshot {
    pub game: String,
    pub root: String,
    pub version: String,
    pub latest: String,
    pub status: Status,
    pub progress: f32,
    pub transferred: u64,
    pub total: u64,
    pub speed: u64,
    pub code: Option<String>,
    pub detail: Option<String>,
}
#[derive(Clone)]
pub struct Preferences {
    pub language: String,
    pub concurrency: usize,
    pub reduced_motion: bool,
}
pub enum Event {
    Snapshot(Snapshot),
    Preferences(Preferences),
}
pub enum Action {
    Check,
    Import(PathBuf),
    SetRoot(PathBuf),
    Download,
    Verify,
    Repair,
    Launch,
    Pause,
    SetLanguage(String),
    SetConcurrency(usize),
    SetReducedMotion(bool),
}
struct Shared {
    data: PathBuf,
    settings: Mutex<Settings>,
    snapshots: Mutex<HashMap<String, Snapshot>>,
    active: Mutex<HashMap<String, CancelToken>>,
    tx: mpsc::Sender<Event>,
    playtime: Mutex<()>,
    initialized: AtomicBool,
    damaged: Mutex<std::collections::HashSet<String>>,
}
pub struct Backend {
    runtime: tokio::runtime::Runtime,
    shared: Arc<Shared>,
}
fn lock<T>(value: &Mutex<T>) -> MutexGuard<'_, T> {
    value.lock().unwrap_or_else(|e| e.into_inner())
}
impl Backend {
    pub fn new(data: PathBuf, tx: mpsc::Sender<Event>) -> Result<Self> {
        let runtime = tokio::runtime::Runtime::new()?;
        let shared = Arc::new(Shared {
            data,
            settings: Mutex::new(Settings::default()),
            snapshots: Mutex::new(HashMap::new()),
            active: Mutex::new(HashMap::new()),
            tx,
            playtime: Mutex::new(()),
            initialized: AtomicBool::new(false),
            damaged: Mutex::new(std::collections::HashSet::new()),
        });
        let init = shared.clone();
        runtime.spawn(async move {
            match Settings::load(&init.data.join("settings.json")) {
                Ok(settings) => *lock(&init.settings) = settings,
                Err(error) => {
                    for profile in profile::PROFILES {
                        init.fail(profile, error.code, &error.message);
                    }
                    init.initialized.store(true, Ordering::Release);
                    return;
                }
            }
            init.preferences();
            for profile in profile::PROFILES {
                match init.local(profile) {
                    Ok(s) => init.emit(s),
                    Err(e) => init.fail(profile, e.code, &e.message),
                }
            }
            init.initialized.store(true, Ordering::Release);
        });
        Ok(Self { runtime, shared })
    }
    pub fn dispatch(&self, game: &str, action: Action) {
        if !self.shared.initialized.load(Ordering::Acquire) {
            return;
        }
        let Some(profile) = profile::by_id(game).copied() else {
            return;
        };
        if matches!(action, Action::Pause) {
            if let Some(cancel) = lock(&self.shared.active).get(game) {
                cancel.cancel();
            }
            return;
        }
        if matches!(
            action,
            Action::SetLanguage(_) | Action::SetConcurrency(_) | Action::SetReducedMotion(_)
        ) {
            let shared = self.shared.clone();
            self.runtime.spawn(async move {
                let result = {
                    let mut settings = lock(&shared.settings);
                    let mut next = settings.clone();
                    match action {
                        Action::SetLanguage(lang) if lang == "vi" || lang == "en" => {
                            next.language = Some(lang)
                        }
                        Action::SetConcurrency(n) => next.concurrency = n.clamp(1, 32),
                        Action::SetReducedMotion(value) => next.reduced_motion = value,
                        _ => return,
                    }
                    next.save(&shared.data.join("settings.json"))
                        .map(|()| *settings = next)
                };
                if let Err(e) = result {
                    shared.fail(&profile, e.code, &e.message);
                }
                shared.preferences();
            });
            return;
        }
        let cancel = CancelToken::new();
        {
            let mut active = lock(&self.shared.active);
            if active.contains_key(game) {
                return;
            }
            active.insert(game.into(), cancel.clone());
        }
        let shared = self.shared.clone();
        self.runtime.spawn(async move {
            let result = shared.execute(profile, action, cancel).await;
            // Publish the terminal state before allowing another operation.
            if let Err(e) = result {
                if e.code == ErrorCode::Cancelled {
                    shared.change(&profile, |s| {
                        s.status = Status::Paused;
                        s.speed = 0;
                    });
                } else {
                    shared.fail(&profile, e.code, &e.message);
                }
            }
            lock(&shared.active).remove(profile.id);
        });
    }
    pub fn shutdown(&self) {
        for token in lock(&self.shared.active).values() {
            token.cancel();
        }
    }
}
impl Shared {
    fn root(&self, profile: &GameProfile) -> PathBuf {
        lock(&self.settings)
            .install_root(profile.id)
            .map(Path::to_path_buf)
            .unwrap_or_else(|| {
                let base = dirs::home_dir()
                    .unwrap_or_else(|| self.data.clone())
                    .join("Games");
                profile::default_root(&base, profile)
            })
    }
    fn preferences(&self) {
        let s = lock(&self.settings);
        let _ = self.tx.send(Event::Preferences(Preferences {
            language: s.language.clone().unwrap_or_else(|| "vi".into()),
            concurrency: s.concurrency,
            reduced_motion: s.reduced_motion,
        }));
    }
    fn emit(&self, snapshot: Snapshot) {
        lock(&self.snapshots).insert(snapshot.game.clone(), snapshot.clone());
        let _ = self.tx.send(Event::Snapshot(snapshot));
    }
    fn change(&self, profile: &GameProfile, change: impl FnOnce(&mut Snapshot)) {
        let mut values = lock(&self.snapshots);
        let s = values
            .entry(profile.id.into())
            .or_insert_with(|| self.empty(profile));
        change(s);
        let _ = self.tx.send(Event::Snapshot(s.clone()));
    }
    fn empty(&self, profile: &GameProfile) -> Snapshot {
        Snapshot {
            game: profile.id.into(),
            root: self.root(profile).to_string_lossy().into(),
            version: String::new(),
            latest: String::new(),
            status: Status::NotInstalled,
            progress: 0.,
            transferred: 0,
            total: 0,
            speed: 0,
            code: None,
            detail: None,
        }
    }
    fn fail(&self, profile: &GameProfile, code: ErrorCode, detail: &str) {
        self.change(profile, |s| {
            s.status = Status::Error;
            s.code = Some(code.as_str().into());
            s.detail = Some(detail.into());
            s.speed = 0;
        });
    }
    fn saved(&self, root: &Path, profile: &GameProfile) -> Result<Option<DownloadPlan>> {
        yayl_core::path::validate_install_root(root)?;
        yayl_core::path::reject_symlink_components(root, &yayl_core::state::state_dir(root))?;
        if !yayl_core::state::plan_path(root).is_file() {
            return Ok(None);
        }
        let plan = DownloadPlan::load(root)?;
        if plan.document.game.id != profile.id || plan.document.game.tag != profile.game_tag {
            return Err(Error::new(
                ErrorCode::InvalidInput,
                "saved plan belongs to another game",
            ));
        }
        Ok(Some(plan))
    }
    fn validate_identity(&self, root: &Path, profile: &GameProfile) -> Result<()> {
        let config = game_config_path(root);
        yayl_core::path::reject_symlink_components(root, &config)?;
        if config.exists() && GameConfigFile::load(&config)?.tag != profile.game_tag {
            return Err(Error::new(
                ErrorCode::InvalidInput,
                "game folder belongs to another profile",
            ));
        }
        Ok(())
    }
    fn local(&self, profile: &GameProfile) -> Result<Snapshot> {
        let root = self.root(profile);
        self.validate_identity(&root, profile)?;
        let mut s = self.empty(profile);
        if let Some(plan) = self.saved(&root, profile)? {
            let task = DownloadTask::load(&plan.task_path())?;
            if task
                .as_ref()
                .is_none_or(|t| t.state != TaskState::Completed)
            {
                s.status = Status::Paused;
                s.total = plan.document.jobs.iter().map(|j| j.size).sum();
                if let Some(t) = task {
                    s.transferred = t.bytes_done;
                    s.total = t.bytes_total;
                }
                s.progress = ratio(s.transferred, s.total);
                return Ok(s);
            }
        }
        if yayl_core::install::detect_existing(&root, profile) {
            if let Ok(config) = GameConfigFile::load(&game_config_path(&root)) {
                s.version = config.version;
            }
            s.status = if yayl_core::process::executable(&root, profile).is_ok() {
                Status::Ready
            } else {
                Status::RepairRequired
            };
        }
        if lock(&self.damaged).contains(profile.id) {
            s.status = Status::RepairRequired;
        }
        Ok(s)
    }
    async fn execute(
        self: &Arc<Self>,
        profile: GameProfile,
        action: Action,
        cancel: CancelToken,
    ) -> Result<()> {
        self.change(&profile, |s| {
            s.status = Status::Preparing;
            s.code = None;
            s.detail = None;
        });
        if let Action::SetRoot(root) = &action {
            yayl_core::path::validate_install_root(root)?;
            self.saved(root, &profile)?;
            let occupied = root.is_dir() && std::fs::read_dir(root)?.next().is_some();
            if occupied {
                let config = GameConfigFile::load(&game_config_path(root))?;
                if config.tag != profile.game_tag {
                    return Err(Error::new(
                        ErrorCode::InvalidInput,
                        "folder belongs to another profile",
                    ));
                }
            }
            {
                let mut settings = lock(&self.settings);
                let mut next = settings.clone();
                next.set_install_root(profile.id, root);
                next.save(&self.data.join("settings.json"))?;
                *settings = next;
            }
            self.emit(self.local(&profile)?);
            return Ok(());
        }
        if let Action::Import(root) = action {
            yayl_core::path::validate_install_root(&root)?;
            let config = GameConfigFile::load(&game_config_path(&root))?;
            if config.tag != profile.game_tag {
                return Err(Error::new(
                    ErrorCode::InvalidInput,
                    "game folder belongs to another profile",
                ));
            }
            yayl_core::process::executable(&root, &profile)?;
            self.saved(&root, &profile)?;
            {
                let mut settings = lock(&self.settings);
                let mut next = settings.clone();
                next.set_install_root(profile.id, root);
                next.save(&self.data.join("settings.json"))?;
                *settings = next;
            }
            self.emit(self.local(&profile)?);
            return Ok(());
        }
        let root = self.root(&profile);
        let settings = lock(&self.settings).clone();
        yayl_core::path::validate_install_root(&root)?;
        self.validate_identity(&root, &profile)?;
        let saved = self.saved(&root, &profile)?;
        if matches!(action, Action::Launch) {
            let local = self.local(&profile)?;
            if local.status != Status::Ready {
                return Err(Error::new(
                    ErrorCode::InvalidInput,
                    "installation is not ready",
                ));
            }
            if !yayl_core::process::damaged_files(&root)?.is_empty() {
                self.change(&profile, |s| s.status = Status::RepairRequired);
                return Ok(());
            }
            let mut child = yayl_core::launch(&root, &profile)?;
            self.change(&profile, |s| s.status = Status::Running);
            let started = Instant::now();
            loop {
                if child.try_wait()?.is_some() {
                    break;
                }
                tokio::time::sleep(Duration::from_millis(500)).await;
            }
            {
                let _guard = lock(&self.playtime);
                std::fs::create_dir_all(&self.data)?;
                let path = self.data.join(yayl_core::playtime::PLAYTIME_FILE);
                let mut store = PlaytimeStore::load(&path)?;
                store.record(
                    profile.id,
                    started.elapsed().as_secs(),
                    SystemTime::now()
                        .duration_since(UNIX_EPOCH)
                        .unwrap_or_default()
                        .as_secs(),
                );
                store.save(&path)?;
            }
            self.emit(self.local(&profile)?);
            return Ok(());
        }
        let client = yayl_core::proxy::build_client(&settings.proxy)?;
        if matches!(action, Action::Check) {
            let api = LauncherApi::with_client(&profile, profile.protocol_version, client)?;
            let config = api.game_config().await?;
            let mut local = self.local(&profile)?;
            local.latest = config.game_latest_version.clone();
            if local.status == Status::Ready && config.needs_update(&local.version) {
                local.status = Status::Update;
            }
            self.emit(local);
            return Ok(());
        }
        let reuse = match &saved {
            Some(plan) if matches!(action, Action::Download) => {
                DownloadTask::load(&plan.task_path())?
                    .is_none_or(|t| t.state != TaskState::Completed)
            }
            Some(_) => true,
            None => false,
        };
        let plan = if reuse {
            saved.unwrap()
        } else {
            DownloadPlan::prepare_with(
                profile,
                root.clone(),
                profile.protocol_version,
                client.clone(),
                settings.download_order,
            )
            .await?
        };
        if cancel.is_cancelled() {
            return Err(Error::cancelled());
        }
        let downloader = Downloader::with_client(client)
            .concurrency(settings.concurrency)
            .order(settings.download_order);
        if matches!(action, Action::Verify | Action::Repair) {
            self.change(&profile, |s| {
                s.status = Status::Verifying;
                s.progress = 0.;
            });
            let total: u64 = plan.document.manifest.files.iter().map(|f| f.size).sum();
            let report = plan
                .verify_with_progress(settings.concurrency, |_, checked| {
                    self.change(&profile, |s| {
                        s.transferred = checked;
                        s.total = total;
                        s.progress = ratio(checked, total);
                    })
                })
                .await?;
            if cancel.is_cancelled() {
                return Err(Error::cancelled());
            }
            if matches!(action, Action::Verify) || report.is_healthy() {
                if report.is_healthy() {
                    lock(&self.damaged).remove(profile.id);
                } else {
                    lock(&self.damaged).insert(profile.id.into());
                }
                let mut local = self.local(&profile)?;
                local.progress = 1.;
                self.emit(local);
                return Ok(());
            }
            let shared = self.clone();
            let result = plan
                .repair(&downloader, cancel.clone(), &report, move |p| {
                    shared.progress(&profile, p)
                })
                .await?;
            complete(result)?;
            let after = plan.verify(settings.concurrency).await?;
            if !after.is_healthy() {
                return Err(Error::new(
                    ErrorCode::Checksum,
                    "repaired files failed verification",
                ));
            }
            // Complete the normal task as well: repair intentionally does not track it.
            let shared = self.clone();
            complete(
                plan.run(&downloader, cancel, move |p| shared.progress(&profile, p))
                    .await?,
            )?;
        } else {
            // Persist the chosen root before downloading so resume survives a restart.
            {
                let mut current = lock(&self.settings);
                let mut next = current.clone();
                next.set_install_root(profile.id, &root);
                next.save(&self.data.join("settings.json"))?;
                *current = next;
            }
            let shared = self.clone();
            complete(
                plan.run(&downloader, cancel, move |p| shared.progress(&profile, p))
                    .await?,
            )?;
        }
        lock(&self.damaged).remove(profile.id);
        self.change(&profile, |s| {
            s.status = Status::Ready;
            s.version = plan.document.game.version.clone();
            s.progress = 1.;
            s.speed = 0;
        });
        Ok(())
    }
    fn progress(&self, profile: &GameProfile, p: Progress) {
        self.change(profile, |s| {
            s.status = match p.phase {
                Phase::Preparing => Status::Preparing,
                Phase::Downloading => Status::Downloading,
                Phase::Verifying | Phase::Committing | Phase::Done => Status::Verifying,
            };
            s.transferred = p.downloaded;
            s.total = p.download_total;
            s.speed = p.bytes_per_sec;
            s.progress = ratio(p.downloaded, p.download_total);
        });
    }
}
fn ratio(done: u64, total: u64) -> f32 {
    if total == 0 {
        0.
    } else {
        (done as f64 / total as f64).clamp(0., 1.) as f32
    }
}
fn complete(report: yayl_core::downloader::DownloadReport) -> Result<()> {
    if let Some(failure) = report.failures.first() {
        return Err(Error::new(failure.code, failure.message.clone()));
    }
    Ok(())
}

#[cfg(test)]
#[path = "backend_tests.rs"]
mod tests;
