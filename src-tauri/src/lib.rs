mod monitor;

use monitor::{
    check_permissions_native, open_privacy_pane_native, sample_activity_native, ActivitySample,
    PermissionStatus,
};
use std::fs;
use std::path::PathBuf;
use std::sync::Mutex;
use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Emitter, Manager, RunEvent, State, WindowEvent};

struct AppRuntimeState {
    close_to_tray: Mutex<bool>,
}

fn data_file_path() -> Result<PathBuf, String> {
    let base = dirs::data_dir().ok_or_else(|| "无法定位应用数据目录".to_string())?;
    let dir = base.join("SandroneStudy");
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    Ok(dir.join("planner.json"))
}

#[tauri::command]
async fn sample_activity(read_browser_domain: bool) -> Result<ActivitySample, String> {
    tauri::async_runtime::spawn_blocking(move || sample_activity_native(read_browser_domain))
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
async fn check_macos_permissions() -> Result<PermissionStatus, String> {
    tauri::async_runtime::spawn_blocking(check_permissions_native)
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
fn open_macos_privacy_pane(pane: String) -> Result<(), String> {
    open_privacy_pane_native(&pane)
}

#[tauri::command]
fn load_store_json() -> Result<Option<String>, String> {
    let path = data_file_path()?;
    if !path.exists() {
        return Ok(None);
    }
    let content = fs::read_to_string(path).map_err(|e| e.to_string())?;
    Ok(Some(content))
}

#[tauri::command]
fn save_store_json(json: String) -> Result<String, String> {
    let path = data_file_path()?;
    fs::write(&path, json).map_err(|e| e.to_string())?;
    Ok(path.to_string_lossy().to_string())
}

#[tauri::command]
fn get_data_dir_path() -> Result<String, String> {
    let path = data_file_path()?;
    Ok(path.to_string_lossy().to_string())
}

#[tauri::command]
fn update_tray_title(app: AppHandle, title: String) -> Result<(), String> {
    if let Some(tray) = app.tray_by_id("main-tray") {
        let _ = tray.set_title(if title.is_empty() {
            None
        } else {
            Some(title.as_str())
        });
        let tooltip = if title.is_empty() {
            "桑多涅 · 工坊自习室".to_string()
        } else {
            format!("桑多涅 · 工坊自习室 ({})", title)
        };
        let _ = tray.set_tooltip(Some(tooltip.as_str()));
    }
    Ok(())
}

#[tauri::command]
fn set_close_to_tray(state: State<'_, AppRuntimeState>, enabled: bool) {
    if let Ok(mut guard) = state.close_to_tray.lock() {
        *guard = enabled;
    }
}

#[tauri::command]
fn hide_to_tray(app: AppHandle) {
    if let Some(win) = app.get_webview_window("main") {
        let _ = win.hide();
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let app = tauri::Builder::default()
        .plugin(tauri_plugin_notification::init())
        .manage(AppRuntimeState {
            close_to_tray: Mutex::new(true),
        })
        .setup(|app| {
            let show_i = MenuItem::with_id(app, "show", "打开工坊自习室", true, None::<&str>)?;
            let pause_i = MenuItem::with_id(app, "pause", "暂停 / 继续计时", true, None::<&str>)?;
            let report_i = MenuItem::with_id(app, "report", "打开学习报备", true, None::<&str>)?;
            let end_i = MenuItem::with_id(app, "end", "结束本轮并复盘", true, None::<&str>)?;
            let quit_i = MenuItem::with_id(app, "quit", "退出工坊自习室", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&show_i, &pause_i, &report_i, &end_i, &quit_i])?;

            let mut builder = TrayIconBuilder::with_id("main-tray")
                .menu(&menu)
                .tooltip("桑多涅 · 工坊自习室")
                .show_menu_on_left_click(false)
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "show" => {
                        if let Some(win) = app.get_webview_window("main") {
                            let _ = win.show();
                            let _ = win.unminimize();
                            let _ = win.set_focus();
                        }
                    }
                    "pause" => {
                        let _ = app.emit("tray-action", "toggle-pause");
                    }
                    "report" => {
                        if let Some(win) = app.get_webview_window("main") {
                            let _ = win.show();
                            let _ = win.set_focus();
                        }
                        let _ = app.emit("tray-action", "open-reports");
                    }
                    "end" => {
                        if let Some(win) = app.get_webview_window("main") {
                            let _ = win.show();
                            let _ = win.set_focus();
                        }
                        let _ = app.emit("tray-action", "end-round");
                    }
                    "quit" => {
                        app.exit(0);
                    }
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        let app = tray.app_handle();
                        if let Some(win) = app.get_webview_window("main") {
                            let _ = win.show();
                            let _ = win.unminimize();
                            let _ = win.set_focus();
                        }
                    }
                });

            if let Some(icon) = app.default_window_icon() {
                builder = builder.icon(icon.clone());
            }

            let _ = builder.build(app)?;
            Ok(())
        })
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                let state = window.state::<AppRuntimeState>();
                let hide = state.close_to_tray.lock().map(|v| *v).unwrap_or(false);
                if hide {
                    api.prevent_close();
                    let _ = window.hide();
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            sample_activity,
            check_macos_permissions,
            open_macos_privacy_pane,
            load_store_json,
            save_store_json,
            get_data_dir_path,
            update_tray_title,
            set_close_to_tray,
            hide_to_tray,
        ])
        .build(tauri::generate_context!())
        .expect("error while building Sandrone Focus macOS");

    app.run(|app_handle, event| {
        #[cfg(target_os = "macos")]
        if let RunEvent::Reopen {
            has_visible_windows: false,
            ..
        } = event
        {
            if let Some(win) = app_handle.get_webview_window("main") {
                let _ = win.show();
                let _ = win.unminimize();
                let _ = win.set_focus();
            }
        }
        #[cfg(not(target_os = "macos"))]
        {
            let _ = (app_handle, event);
        }
    });
}
