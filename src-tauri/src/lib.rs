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
            #[cfg(debug_assertions)]
            if let Some(window) = app.get_webview_window("main") {
                window.open_devtools();
            }
            #[cfg(not(debug_assertions))]
            let _ = app;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
