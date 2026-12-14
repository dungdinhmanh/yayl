#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
mod backend;
mod i18n;
use backend::{Action, Backend, Event, Snapshot, Status};
use slint::ComponentHandle;
use std::cell::RefCell;
use std::collections::HashMap;
use std::rc::Rc;
use std::sync::mpsc;
use std::time::Duration;
slint::include_modules!();
include!(concat!(env!("OUT_DIR"), "/icons.rs"));

/// Wrap the build-time decoded icon into a Slint image.
fn logo((bytes, width, height): (&'static [u8], u32, u32)) -> slint::Image {
    slint::Image::from_rgba8(
        slint::SharedPixelBuffer::<slint::Rgba8Pixel>::clone_from_slice(bytes, width, height),
    )
}

fn game_id(game: i32, region: i32) -> &'static str {
    [
        ["arknights", "arknights-jp", "arknights-kr"],
        ["stella", "stella-jp", "stella-kr"],
    ][game.clamp(0, 1) as usize][region.clamp(0, 2) as usize]
}
fn selected(ui: &AppWindow) -> &'static str {
    game_id(ui.get_game_index(), ui.get_region_index())
}
fn display(ui: &AppWindow, s: &Snapshot) {
    let language = ui.get_language();
    let tr = |key| i18n::text(language.as_str(), key);
    ui.set_game_title(
        if ui.get_game_index() == 0 {
            "Arknights"
        } else {
            "Stella Sora"
        }
        .into(),
    );
    ui.set_game_path(s.root.as_str().into());
    ui.set_version(
        if s.latest.is_empty() {
            s.version.clone()
        } else {
            format!("{}  ·  {} {}", s.version, tr("latest"), s.latest)
        }
        .into(),
    );
    let key = match s.status {
        Status::NotInstalled => "not-installed",
        Status::Ready => "ready",
        Status::Update => "update",
        Status::Preparing => "preparing",
        Status::Downloading => "downloading",
        Status::Paused => "paused",
        Status::Verifying => "verifying",
        Status::RepairRequired => "corrupted",
        Status::Running => "running",
        Status::Error => "error",
    };
    ui.set_status_text(tr(key).into());
    let message_key = match (&s.code, s.status) {
        (Some(code), _) => code.as_str(),
        (None, Status::NotInstalled) => "hint",
        _ => "",
    };
    ui.set_message(i18n::text(language.as_str(), message_key).into());
    ui.set_diagnostic_text(s.detail.as_deref().unwrap_or("").into());
    let busy = matches!(
        s.status,
        Status::Preparing | Status::Downloading | Status::Verifying | Status::Running
    );
    ui.set_busy(busy);
    ui.set_primary_enabled(!matches!(s.status, Status::Verifying | Status::Running));
    ui.set_primary_text(
        tr(match s.status {
            Status::Ready => "play",
            Status::Preparing | Status::Downloading => "pause",
            Status::Paused => "resume",
            Status::RepairRequired => "repair",
            Status::Update => "update",
            _ => "install",
        })
        .into(),
    );
    ui.set_progress(s.progress);
    ui.set_show_progress(matches!(
        s.status,
        Status::Preparing | Status::Downloading | Status::Verifying | Status::Paused
    ));
    ui.set_transfer_text(
        format!(
            "{:.0}%  ·  {:.1} / {:.1} MiB  ·  {:.1} MiB/s",
            s.progress * 100.,
            s.transferred as f64 / 1048576.,
            s.total as f64 / 1048576.,
            s.speed as f64 / 1048576.
        )
        .into(),
    );
}
/// Per-game rail ring: busy while any region of that game transfers, and the
/// furthest progress among its regions.
fn rail(values: &RefCell<HashMap<String, Snapshot>>, base: &str) -> (bool, f32) {
    let mut busy = false;
    let mut progress = 0.0f32;
    for (id, snapshot) in values.borrow().iter() {
        let same_game = id == base
            || id
                .strip_prefix(base)
                .is_some_and(|rest| rest.starts_with('-'));
        if !same_game {
            continue;
        }
        if matches!(
            snapshot.status,
            Status::Preparing | Status::Downloading | Status::Paused | Status::Verifying
        ) {
            busy = true;
        }
        progress = progress.max(snapshot.progress);
    }
    (busy, progress)
}
fn render(ui: &AppWindow, values: &RefCell<HashMap<String, Snapshot>>) {
    if let Some(s) = values.borrow().get(selected(ui)) {
        display(ui, s);
    }
    let (a_busy, a_progress) = rail(values, "arknights");
    ui.set_arknights_busy(a_busy);
    ui.set_arknights_progress(a_progress);
    let (s_busy, s_progress) = rail(values, "stella");
    ui.set_stella_busy(s_busy);
    ui.set_stella_progress(s_progress);
}
fn main() -> Result<(), Box<dyn std::error::Error>> {
    slint::BackendSelector::new()
        .backend_name("winit".into())
        .renderer_name("software".into())
        .select()?;
    #[cfg(feature = "smoke")]
    let smoke = std::env::args().any(|a| a == "--smoke-test");
    #[cfg(not(feature = "smoke"))]
    let smoke = false;
    let data = if smoke {
        std::env::temp_dir().join(format!("yayl-slint-smoke-{}", std::process::id()))
    } else {
        dirs::data_dir()
            .ok_or("app data directory unavailable")?
            .join("yayl")
    };
    let (tx, rx) = mpsc::channel();
    let backend = Rc::new(Backend::new(data.clone(), tx)?);
    let ui = AppWindow::new()?;
    ui.set_arknights_logo(logo(ARKNIGHTS_LOGO));
    ui.set_stella_logo(logo(STELLA_LOGO));
    ui.invoke_apply_theme();
    let values = Rc::new(RefCell::new(HashMap::<String, Snapshot>::new()));
    ui.global::<Strings>()
        .on_tr(move |language, key| i18n::text(language.as_str(), key.as_str()).into());
    let weak = ui.as_weak();
    let cache = values.clone();
    ui.on_select_game(move |_, _| {
        if let Some(ui) = weak.upgrade() {
            ui.set_diagnostics_open(false);
            render(&ui, &cache);
        }
    });
    let weak = ui.as_weak();
    let service = backend.clone();
    ui.on_language_changed(move |language| {
        if let Some(ui) = weak.upgrade() {
            service.dispatch(selected(&ui), Action::SetLanguage(language.into()));
        }
    });
    let weak = ui.as_weak();
    let service = backend.clone();
    ui.on_concurrency_changed(move |value| {
        if let Some(ui) = weak.upgrade() {
            service.dispatch(selected(&ui), Action::SetConcurrency(value as usize));
        }
    });
    let weak = ui.as_weak();
    let service = backend.clone();
    ui.on_motion_changed(move |value| {
        if let Some(ui) = weak.upgrade() {
            service.dispatch(selected(&ui), Action::SetReducedMotion(value));
        }
    });
    let weak = ui.as_weak();
    let service = backend.clone();
    let cache = values.clone();
    ui.on_action(move |name| {
        let Some(ui) = weak.upgrade() else {
            return;
        };
        let game = selected(&ui);
        let action = match name.as_str() {
            "check" => Action::Check,
            "verify" => Action::Verify,
            "repair" => Action::Repair,
            "import" | "folder" => {
                let title = i18n::text(ui.get_language().as_str(), "choose").to_owned();
                let import = name == "import";
                // Native dialog waits on a separate thread, leaving the UI responsive.
                let weak = ui.as_weak();
                std::thread::spawn(move || {
                    if let Some(path) = rfd::FileDialog::new().set_title(title).pick_folder() {
                        let _ = weak.upgrade_in_event_loop(move |ui| {
                            ui.invoke_import_path(
                                game.into(),
                                path.to_string_lossy().as_ref().into(),
                                import,
                            );
                        });
                    }
                });
                return;
            }
            "primary" => match cache.borrow().get(game).map(|s| s.status) {
                Some(Status::Ready) => Action::Launch,
                Some(Status::Downloading | Status::Preparing) => Action::Pause,
                Some(Status::RepairRequired) => Action::Repair,
                _ => Action::Download,
            },
            _ => return,
        };
        service.dispatch(game, action);
    });
    let service = backend.clone();
    ui.on_import_path(move |game, path, import| {
        service.dispatch(
            game.as_str(),
            if import {
                Action::Import(path.as_str().into())
            } else {
                Action::SetRoot(path.as_str().into())
            },
        )
    });
    let weak = ui.as_weak();
    let cache = values.clone();
    let timer = slint::Timer::default();
    timer.start(
        slint::TimerMode::Repeated,
        Duration::from_millis(100),
        move || {
            let Some(ui) = weak.upgrade() else {
                return;
            };
            let mut changed = false;
            for event in rx.try_iter() {
                match event {
                    Event::Snapshot(s) => {
                        cache.borrow_mut().insert(s.game.clone(), s);
                        changed = true;
                    }
                    Event::Preferences(p) => {
                        ui.set_language(p.language.into());
                        ui.set_concurrency(p.concurrency as i32);
                        ui.set_reduced_motion(p.reduced_motion);
                        changed = true;
                    }
                }
            }
            if changed {
                render(&ui, &cache);
            }
        },
    );
    #[cfg(feature = "smoke")]
    let smoke_timer = slint::Timer::default();
    // Second, deliberate capture used to prove the paused wave still moves.
    #[cfg(feature = "smoke")]
    let motion_timer = Rc::new(slint::Timer::default());
    #[cfg(feature = "smoke")]
    if smoke {
        let weak = ui.as_weak();
        let step = Rc::new(RefCell::new(0usize));
        // Holds the scenario still while the paused-wave capture runs, so the
        // two frames differ only by the wave phase.
        let frozen = Rc::new(std::cell::Cell::new(false));
        smoke_timer.start(
            slint::TimerMode::Repeated,
            Duration::from_millis(400),
            move || {
                let Some(ui) = weak.upgrade() else {
                    return;
                };
                if frozen.get() {
                    return;
                }
                let mut step = step.borrow_mut();
                let states = [
                    Status::NotInstalled,
                    Status::Ready,
                    Status::Update,
                    Status::Preparing,
                    Status::Downloading,
                    Status::Paused,
                    Status::Verifying,
                    Status::RepairRequired,
                    Status::Running,
                    Status::Error,
                ];
                if *step >= 16 {
                    println!(
                        "Native smoke: rendered 16 scenarios; screenshots: {}",
                        data.display()
                    );
                    let _ = slint::quit_event_loop();
                    return;
                }
                ui.set_language(if step.is_multiple_of(2) { "vi" } else { "en" }.into());
                ui.set_game_index(if step.is_multiple_of(2) { 0 } else { 1 });
                ui.set_settings_open(*step >= 12);
                ui.set_reduced_motion(*step >= 14);
                // Show the rail's partial download ring on the non-selected game.
                ui.set_arknights_busy(!step.is_multiple_of(2));
                ui.set_arknights_progress(0.42);
                ui.set_stella_busy(step.is_multiple_of(2));
                ui.set_stella_progress(0.66);
                if *step == 10 {
                    ui.window().set_size(slint::LogicalSize::new(1100., 650.));
                }
                display(
                    &ui,
                    &Snapshot {
                        game: selected(&ui).into(),
                        root: data.join("Games").to_string_lossy().into(),
                        version: "1.0.0".into(),
                        latest: "1.1.0".into(),
                        status: states[*step % states.len()],
                        progress: 0.42,
                        transferred: 42 * 1048576,
                        total: 100 * 1048576,
                        speed: 3 * 1048576,
                        code: (*step == 9).then(|| "disk_space".into()),
                        detail: None,
                    },
                );
                let frame = ui.window().take_snapshot();
                // The paused step changes nothing else on screen, so any pixel
                // that differs 250 ms later belongs to the moving wave.
                if *step == 5 {
                    if let Ok(first) = &frame {
                        frozen.set(true);
                        let first = first.clone();
                        let weak = ui.as_weak();
                        let dir = data.clone();
                        let frozen = frozen.clone();
                        motion_timer.start(
                            slint::TimerMode::SingleShot,
                            Duration::from_millis(250),
                            move || {
                                if let Some(ui) = weak.upgrade() {
                                    match ui.window().take_snapshot() {
                                        Ok(second) => {
                                            let (mut min_x, mut min_y) = (u32::MAX, u32::MAX);
                                            let (mut max_x, mut max_y) = (0u32, 0u32);
                                            let mut changed = 0usize;
                                            for (index, (before, after)) in first
                                                .as_bytes()
                                                .chunks_exact(4)
                                                .zip(second.as_bytes().chunks_exact(4))
                                                .enumerate()
                                            {
                                                if before == after {
                                                    continue;
                                                }
                                                changed += 1;
                                                let x = (index as u32) % first.width();
                                                let y = (index as u32) / first.width();
                                                min_x = min_x.min(x);
                                                min_y = min_y.min(y);
                                                max_x = max_x.max(x);
                                                max_y = max_y.max(y);
                                            }
                                            let saved = std::fs::create_dir_all(&dir).and_then(|()| {
                                                image::save_buffer(
                                                    dir.join("native-05-later.png"),
                                                    second.as_bytes(),
                                                    second.width(),
                                                    second.height(),
                                                    image::ColorType::Rgba8,
                                                )
                                                .map_err(std::io::Error::other)
                                            });
                                            if let Err(e) = saved {
                                                eprintln!("snapshot failed: {e}");
                                            }
                                            println!(
                                                "Paused wave motion: {changed} pixels changed after 250 ms in ({min_x},{min_y})-({max_x},{max_y})"
                                            );
                                        }
                                        Err(_) => {
                                            println!("Paused wave motion: second snapshot unavailable")
                                        }
                                    }
                                }
                                frozen.set(false);
                            },
                        );
                    }
                }
                match frame {
                    Ok(buffer) => {
                        let saved = std::fs::create_dir_all(&data).and_then(|()| {
                            image::save_buffer(
                                data.join(format!("native-{step:02}.png")),
                                buffer.as_bytes(),
                                buffer.width(),
                                buffer.height(),
                                image::ColorType::Rgba8,
                            )
                            .map_err(std::io::Error::other)
                        });
                        if let Err(e) = saved {
                            eprintln!("snapshot failed: {e}");
                        }
                    }
                    Err(e) => eprintln!("snapshot unavailable: {e}"),
                }
                *step += 1;
            },
        );
    }
    ui.run()?;
    backend.shutdown();
    // Persisted running tasks are recovered as paused on the next launch.
    drop(timer);
    #[cfg(feature = "smoke")]
    drop(smoke_timer);
    drop(ui);
    drop(backend);
    Ok(())
}
