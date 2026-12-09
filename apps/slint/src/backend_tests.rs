use super::*;
use yayl_core::profile::{ARKNIGHTS_EN, STELLA_SORA_EN};

fn shared(dir: &Path) -> Arc<Shared> {
    let (tx, _) = mpsc::channel();
    let mut settings = Settings::default();
    settings.set_install_root(ARKNIGHTS_EN.id, dir.join("game"));
    Arc::new(Shared {
        data: dir.into(),
        settings: Mutex::new(settings),
        snapshots: Mutex::new(HashMap::new()),
        active: Mutex::new(HashMap::new()),
        tx,
        playtime: Mutex::new(()),
        initialized: AtomicBool::new(true),
        damaged: Mutex::new(Default::default()),
    })
}

#[tokio::test]
async fn wrong_profile_is_rejected_before_launch_or_writes() {
    let dir = tempfile::tempdir().unwrap();
    let shared = shared(dir.path());
    let root = shared.root(&ARKNIGHTS_EN);
    std::fs::create_dir_all(&root).unwrap();
    GameConfigFile::new(STELLA_SORA_EN.game_tag, "StellaSora", Vec::new(), "1.0", "")
        .save(&game_config_path(&root))
        .unwrap();
    for action in [
        Action::Launch,
        Action::Download,
        Action::Repair,
        Action::Check,
    ] {
        let e = shared
            .execute(ARKNIGHTS_EN, action, CancelToken::new())
            .await
            .unwrap_err();
        assert_eq!(e.code, ErrorCode::InvalidInput);
    }
    assert!(!yayl_core::state::plan_path(&root).exists());
}

#[test]
fn known_corruption_survives_local_status_reconstruction() {
    let dir = tempfile::tempdir().unwrap();
    let shared = shared(dir.path());
    let root = shared.root(&ARKNIGHTS_EN);
    std::fs::create_dir_all(&root).unwrap();
    std::fs::write(root.join(ARKNIGHTS_EN.executable), b"game").unwrap();
    assert_eq!(shared.local(&ARKNIGHTS_EN).unwrap().status, Status::Ready);
    lock(&shared.damaged).insert(ARKNIGHTS_EN.id.into());
    assert_eq!(
        shared.local(&ARKNIGHTS_EN).unwrap().status,
        Status::RepairRequired
    );
}

#[tokio::test]
async fn selecting_empty_install_folder_persists_without_installing() {
    let dir = tempfile::tempdir().unwrap();
    let shared = shared(dir.path());
    let root = dir.path().join("chosen");
    shared
        .execute(
            ARKNIGHTS_EN,
            Action::SetRoot(root.clone()),
            CancelToken::new(),
        )
        .await
        .unwrap();
    assert_eq!(
        Settings::load(&dir.path().join("settings.json"))
            .unwrap()
            .install_root(ARKNIGHTS_EN.id),
        Some(root.as_path())
    );
    assert!(!root.exists());
    assert_eq!(
        shared.local(&ARKNIGHTS_EN).unwrap().status,
        Status::NotInstalled
    );
}

#[tokio::test]
async fn arbitrary_occupied_install_folder_is_not_adopted() {
    let dir = tempfile::tempdir().unwrap();
    let shared = shared(dir.path());
    let root = dir.path().join("documents");
    std::fs::create_dir(&root).unwrap();
    std::fs::write(root.join("keep.txt"), b"user data").unwrap();
    assert!(
        shared
            .execute(
                ARKNIGHTS_EN,
                Action::SetRoot(root.clone()),
                CancelToken::new()
            )
            .await
            .is_err()
    );
    assert_eq!(std::fs::read(root.join("keep.txt")).unwrap(), b"user data");
    assert!(!dir.path().join("settings.json").exists());
}

#[test]
fn incomplete_plan_cannot_become_launchable_from_an_executable_alone() {
    use yayl_core::download_plan::{PLAN_SCHEMA_VERSION, PlanDocument, PlanGame, PlanManifest};
    let dir = tempfile::tempdir().unwrap();
    let shared = shared(dir.path());
    let root = shared.root(&ARKNIGHTS_EN);
    let plan = DownloadPlan::from_document(
        PlanDocument {
            schema_version: PLAN_SCHEMA_VERSION,
            game: PlanGame {
                id: ARKNIGHTS_EN.id.into(),
                tag: ARKNIGHTS_EN.game_tag.into(),
                provider: "generic".into(),
                launcher_version: "1.0".into(),
                version: "1.0".into(),
                basis: "test".into(),
                launch: Default::default(),
            },
            cdns: vec!["https://example.invalid".into()],
            manifest: PlanManifest {
                url: "https://example.invalid/manifest".into(),
                source: "/test".into(),
                files: vec![yayl_core::download_plan::PlanFile {
                    path: "partial.bin".into(),
                    original_path: "/partial.bin".into(),
                    size: 7,
                    checksum: yayl_core::Checksum::Crc64(1),
                }],
            },
            jobs: vec![yayl_core::download_plan::PlanJob {
                path: "partial.bin".into(),
                size: 7,
                checksum: yayl_core::Checksum::Crc64(1),
                urls: vec!["https://example.invalid/partial.bin".into()],
            }],
            order: Default::default(),
            created_at: 0,
        },
        &root,
        "",
    )
    .unwrap();
    plan.save_plan().unwrap();
    std::fs::write(root.join(ARKNIGHTS_EN.executable), b"partial").unwrap();
    assert_eq!(shared.local(&ARKNIGHTS_EN).unwrap().status, Status::Paused);
}
