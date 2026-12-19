use crate::AppState;
use nada_core::{AbSlot, store};
use std::sync::atomic::{AtomicBool, Ordering};
use tauri::menu::{Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Emitter, Manager, WebviewUrl, WebviewWindow, WebviewWindowBuilder, WindowEvent};

pub fn attach_close_to_tray_handler(window: &WebviewWindow) {
    let win_clone = window.clone();
    window.on_window_event(move |event| {
        if let WindowEvent::CloseRequested { api, .. } = event {
            let state = win_clone.app_handle().state::<AppState>();
            if state.should_exit.load(Ordering::Relaxed) {
                return;
            }
            api.prevent_close();
            state.engine.set_visualizer_active(false);
            state.engine.set_rta_active(false);
            if state.engine.config().destroy_webview_on_close {
                let _ = win_clone.destroy();
            } else {
                let _ = win_clone.hide();
            }
            crate::schedule_working_set_trim(350);
        }
    });
}

pub fn build_main_window(app: &AppHandle, visible: bool) -> Option<WebviewWindow> {
    let win_res = if let Some(cfg) = app.config().app.windows.iter().find(|w| w.label == "main")
        && let Ok(builder) = WebviewWindowBuilder::from_config(app, cfg)
    {
        builder.visible(visible).build()
    } else {
        WebviewWindowBuilder::new(app, "main", WebviewUrl::App("index.html".into()))
            .title(crate::MAIN_WINDOW_TITLE)
            .inner_size(crate::MAIN_WINDOW_WIDTH, crate::MAIN_WINDOW_HEIGHT)
            .min_inner_size(crate::MAIN_WINDOW_MIN_WIDTH, crate::MAIN_WINDOW_MIN_HEIGHT)
            .additional_browser_args(crate::WEBVIEW_DIET_ARGS)
            .center()
            .visible(visible)
            .build()
    };

    if let Ok(win) = win_res {
        attach_close_to_tray_handler(&win);
        if visible {
            let _ = win.set_focus();
        }
        return Some(win);
    }
    None
}

pub fn ensure_main_window(app: &AppHandle) {
    let state = app.state::<AppState>();
    state.engine.set_visualizer_active(true);

    if let Some(win) = app.get_webview_window("main") {
        // A retained Tauri handle can outlive a destroyed/crashed WebView. Do not
        // silently return after ignoring show/focus errors: the second launch
        // would then signal the existing process but leave the app invisible.
        let restored = win.unminimize().is_ok()
            && win.show().is_ok()
            && win.set_focus().is_ok();
        if restored {
            return;
        }

        log::warn!("Existing main WebView could not be restored; rebuilding it");
        let _ = win.destroy();
    }

    if build_main_window(app, true).is_some() {
        crate::schedule_working_set_trim(2500);
    } else {
        log::error!("Failed to create main WebView after a reopen request");
    }
}

/// Show a compact, independent per-app mixer without waking the full studio window.
pub fn ensure_mixer_window(app: &AppHandle) {
    if let Some(win) = app.get_webview_window("tray-mixer") {
        if win.is_visible().unwrap_or(false) {
            let _ = win.hide();
        } else {
            let _ = win.show();
            let _ = win.set_focus();
        }
        return;
    }

    let (x, y) = app
        .primary_monitor()
        .ok()
        .flatten()
        .map(|monitor| {
            let size = monitor.size();
            let scale = monitor.scale_factor();
            let width = (390.0 * scale) as i32;
            let height = (560.0 * scale) as i32;
            let pos = monitor.position();
            (
                (pos.x + size.width as i32 - width - (16.0 * scale) as i32) as f64 / scale,
                (pos.y + size.height as i32 - height - (52.0 * scale) as i32) as f64 / scale,
            )
        })
        .unwrap_or((900.0, 300.0));

    let url = WebviewUrl::App("index.html?window=tray-mixer".into());
    if let Ok(win) = WebviewWindowBuilder::new(app, "tray-mixer", url)
        .title("NadaEQ — Микшер приложений")
        .inner_size(390.0, 560.0)
        .position(x, y)
        .decorations(false)
        .resizable(false)
        .always_on_top(true)
        .skip_taskbar(true)
        .visible(true)
        .build()
    {
        let mixer = win.clone();
        // Ignore the initial unfocused event emitted while the popup is created.
        // Otherwise the window flashes briefly and immediately hides itself.
        let was_focused = std::sync::Arc::new(AtomicBool::new(false));
        let focus_state = std::sync::Arc::clone(&was_focused);
        win.on_window_event(move |event| match event {
            WindowEvent::Focused(true) => {
                focus_state.store(true, Ordering::Release);
            }
            WindowEvent::Focused(false) if focus_state.swap(false, Ordering::AcqRel) => {
                let _ = mixer.hide();
            }
            _ => {}
        });
    }
}

pub fn build_system_tray(app: &AppHandle) -> tauri::Result<()> {
    let open_item = MenuItem::with_id(app, "open", "Открыть NadaEQ RU", true, None::<&str>)?;
    let mixer_item = MenuItem::with_id(app, "mixer", "Микшер приложений…", true, None::<&str>)?;
    let bypass_item = MenuItem::with_id(app, "toggle_bypass", "Вкл./выкл. общий эквалайзер", true, None::<&str>)?;
    let cycle_dev_item = MenuItem::with_id(app, "cycle_device", "Следующее устройство вывода", true, None::<&str>)?;
    let sep1 = PredefinedMenuItem::separator(app)?;
    let p_flat = MenuItem::with_id(app, "preset_flat", "Пресет: Flat", true, None::<&str>)?;
    let p_harman = MenuItem::with_id(app, "preset_harman", "Пресет: Music Harman", true, None::<&str>)?;
    let p_fps = MenuItem::with_id(app, "preset_fps", "Пресет: FPS Footsteps", true, None::<&str>)?;
    let p_night = MenuItem::with_id(app, "preset_night", "Пресет: Late Night", true, None::<&str>)?;
    let sep2 = PredefinedMenuItem::separator(app)?;
    let check_updates_item = MenuItem::with_id(app, "check_updates", "Проверить обновления…", true, None::<&str>)?;
    let quit_item = MenuItem::with_id(app, "safe_quit", "Безопасный выход (восстановить звук)", true, None::<&str>)?;

    let menu = Menu::with_items(
        app,
        &[&open_item, &mixer_item, &bypass_item, &cycle_dev_item, &sep1, &p_flat, &p_harman, &p_fps, &p_night, &sep2, &check_updates_item, &quit_item],
    )?;

    let mut builder = TrayIconBuilder::new()
        .menu(&menu)
        .tooltip("NadaEQ — аудиодвижок работает")
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| match event.id.as_ref() {
            "open" => ensure_main_window(app),
            "mixer" => ensure_mixer_window(app),
            "toggle_bypass" => {
                let st = app.state::<AppState>();
                let updated = st.engine.update_config(|c| c.global_bypass = !c.global_bypass);
                let _ = app.emit("nada://config-updated", &updated);
            }
            "cycle_device" => {
                let st = app.state::<AppState>();
                let updated = st.engine.cycle_priority_device();
                let _ = app.emit("nada://config-updated", &updated);
            }
            "preset_flat" => apply_quick_preset(app, "Flat"),
            "preset_harman" => apply_quick_preset(app, "Music Harman"),
            "preset_fps" => apply_quick_preset(app, "FPS Footsteps"),
            "preset_night" => apply_quick_preset(app, "Late Night"),
            "check_updates" => {
                let st = app.state::<AppState>();
                *st.pending_tab.lock() = Some("about".to_string());
                ensure_main_window(app);
                let _ = app.emit("nada://switch-tab", "about");
                let app_clone = app.clone();
                let cache_clone = std::sync::Arc::clone(&st.update_cache);
                let _ = std::thread::Builder::new().name("nada-tray-update-check".into()).spawn(move || {
                    let res = crate::updater::fetch_latest_github_release();
                    *cache_clone.lock() = Some(res.clone());
                    let _ = app_clone.emit("nada://update-status", &res);
                });
            }
            "safe_quit" => {
                let st = app.state::<AppState>();
                st.should_exit.store(true, Ordering::SeqCst);
                app.exit(0);
            }
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = event {
                ensure_mixer_window(tray.app_handle());
            }
        });

    if let Some(icon) = app.default_window_icon() {
        builder = builder.icon(icon.clone());
    }
    let _ = builder.build(app)?;
    Ok(())
}

fn apply_quick_preset(app: &AppHandle, preset_name: &str) {
    let presets = store::factory_presets();
    let Some(found) = presets.into_iter().find(|p| p.name == preset_name) else { return; };
    let st = app.state::<AppState>();
    let snap = st.engine.snapshot();
    if let Some(dev_id) = snap.active_primary_device_id {
        let updated = st.engine.update_config(|cfg| {
            if let Some(prof) = cfg.devices.get_mut(&dev_id) {
                match prof.active_slot {
                    AbSlot::A => prof.master_eq_a = found.clone(),
                    AbSlot::B => prof.master_eq_b = found.clone(),
                }
            }
        });
        let _ = app.emit("nada://config-updated", &updated);
    }
}
