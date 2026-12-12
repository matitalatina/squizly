mod ffmpeg;

use ffmpeg::CompressionState;
use tauri::Manager;

#[tauri::command]
fn show_main_window(app: tauri::AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.show();
    }
}

pub fn run() {
    tauri::Builder::default()
        .manage(CompressionState::default())
        .invoke_handler(tauri::generate_handler![
            ffmpeg::start_compression,
            ffmpeg::stop_compression,
            ffmpeg::set_video_count,
            show_main_window
        ])
        .setup(|app| {
            if let Some(window) = app.get_webview_window("main") {
                #[cfg(debug_assertions)]
                window.open_devtools();

                // Like a native macOS app, closing the window keeps the app
                // alive in the Dock: hide it instead of destroying it.
                let hidden_window = window.clone();
                window.on_window_event(move |event| {
                    if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                        api.prevent_close();
                        let _ = hidden_window.hide();
                    }
                });
            }

            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("error while building tauri application")
        .run(|app, event| {
            // Reopen the window when the Dock icon is clicked.
            if let tauri::RunEvent::Reopen {
                has_visible_windows,
                ..
            } = event
            {
                if !has_visible_windows {
                    if let Some(window) = app.get_webview_window("main") {
                        let _ = window.show();
                        let _ = window.set_focus();
                    }
                }
            }
        });
}
