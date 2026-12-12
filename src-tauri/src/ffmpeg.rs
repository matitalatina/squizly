use std::{
    io::{BufRead, BufReader},
    path::{Path, PathBuf},
    process::{Command, Stdio},
    sync::Mutex,
};

use serde::Serialize;
use tauri::{
    window::{ProgressBarState, ProgressBarStatus},
    AppHandle, Emitter, Manager, State, WebviewWindow,
};

/// Tracks the ffmpeg process currently compressing a video.
#[derive(Default)]
pub struct CompressionState {
    pid: Mutex<Option<u32>>,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct ProgressPayload {
    path_in: String,
    percent: f64,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct FinishedPayload {
    path_in: String,
    path_out: String,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct ErrorPayload {
    path_in: String,
}

#[cfg(target_arch = "aarch64")]
const TARGET_TRIPLE: &str = "aarch64-apple-darwin";
#[cfg(target_arch = "x86_64")]
const TARGET_TRIPLE: &str = "x86_64-apple-darwin";

/// ffmpeg/ffprobe are bundled as Tauri `externalBin`s: next to the executable in
/// a packaged app, and in `src-tauri/binaries` during development.
fn sidecar_path(name: &str) -> PathBuf {
    let bundled = std::env::current_exe()
        .ok()
        .and_then(|exe| exe.parent().map(|dir| dir.join(name)));

    if let Some(path) = bundled {
        if path.exists() {
            return path;
        }
    }

    PathBuf::from(env!("CARGO_MANIFEST_DIR"))
        .join("binaries")
        .join(format!("{name}-{TARGET_TRIPLE}"))
}

fn output_path(path_in: &str) -> PathBuf {
    let input = PathBuf::from(path_in);
    let stem = input
        .file_stem()
        .map(|stem| stem.to_string_lossy().into_owned())
        .unwrap_or_default();

    input.with_file_name(format!("{stem}-squizly.mp4"))
}

fn probe_duration_us(path_in: &str) -> Option<u64> {
    let output = Command::new(sidecar_path("ffprobe"))
        .args([
            "-v",
            "error",
            "-show_entries",
            "format=duration",
            "-of",
            "default=noprint_wrappers=1:nokey=1",
            path_in,
        ])
        .output()
        .ok()?;

    let seconds: f64 = String::from_utf8_lossy(&output.stdout)
        .trim()
        .parse()
        .ok()?;

    Some((seconds * 1_000_000.0).round() as u64)
}

fn reveal_in_finder(path: &Path) {
    let _ = Command::new("open").arg("-R").arg(path).spawn();
}

#[tauri::command]
pub fn start_compression(
    app: AppHandle,
    state: State<'_, CompressionState>,
    path_in: String,
) -> Result<(), String> {
    let mut pid = state
        .pid
        .lock()
        .map_err(|_| "Compression state is poisoned".to_string())?;

    if pid.is_some() {
        return Err("A video is already being compressed".to_string());
    }

    let path_out = output_path(&path_in);
    let duration_us = probe_duration_us(&path_in);

    let mut child = Command::new(sidecar_path("ffmpeg"))
        .args([
            "-y",
            "-i",
            &path_in,
            "-c:v",
            "libx264",
            "-c:a",
            "aac",
            "-b:a",
            "128k",
            "-crf",
            "35",
            "-preset",
            "slow",
            // ALTERNATIVE - replace the codec options above with these.
            // libx265 gives ~+4 dB PSNR at the same file size (~11 MB on a 2 min
            // 1080p10 HLG clip), but HEVC is less widely supported than H.264, so
            // this is intentionally left commented out.
            // "-c:v", "libx265",
            // "-c:a", "aac",
            // "-b:a", "128k",
            // "-crf", "29", // x265's CRF scale differs; ~29-30 ~= x264 crf 35 in size
            // "-preset", "medium",
            // "-tag:v", "hvc1", // required for QuickTime/macOS HEVC-in-MP4 playback
            // "-pix_fmt", "yuv420p10le",
            // "-movflags", "+faststart",
            "-progress",
            "pipe:1",
            "-nostats",
        ])
        .arg(&path_out)
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .map_err(|error| format!("Failed to start ffmpeg: {error}"))?;

    *pid = Some(child.id());
    drop(pid);

    let stdout = child.stdout.take().expect("ffmpeg stdout is piped");
    let stderr = child.stderr.take().expect("ffmpeg stderr is piped");

    // Parse `-progress` output and forward it to the frontend and the dock.
    {
        let app = app.clone();
        let path_in = path_in.clone();

        std::thread::spawn(move || {
            for line in BufReader::new(stdout).lines().map_while(Result::ok) {
                let Some(value) = line.strip_prefix("out_time_us=") else {
                    continue;
                };
                let (Ok(elapsed_us), Some(total_us)) = (value.parse::<u64>(), duration_us)
                else {
                    continue;
                };
                if total_us == 0 {
                    continue;
                }

                let percent = (elapsed_us.min(total_us) as f64 / total_us as f64) * 100.0;

                let _ = app.emit(
                    "ffmpeg-progress",
                    ProgressPayload {
                        path_in: path_in.clone(),
                        percent,
                    },
                );

                if let Some(window) = app.get_webview_window("main") {
                    let _ = window.set_progress_bar(ProgressBarState {
                        status: Some(ProgressBarStatus::Normal),
                        progress: Some(percent.round() as u64),
                    });
                }
            }
        });
    }

    // Drain stderr so a chatty ffmpeg can never block on a full pipe.
    std::thread::spawn(move || {
        for line in BufReader::new(stderr).lines().map_while(Result::ok) {
            eprintln!("[ffmpeg] {line}");
        }
    });

    // Wait for ffmpeg, then report the outcome once the process is gone.
    {
        let app = app.clone();
        let path_in = path_in.clone();

        std::thread::spawn(move || {
            let status = child.wait();

            if let Some(state) = app.try_state::<CompressionState>() {
                if let Ok(mut pid) = state.pid.lock() {
                    *pid = None;
                }
            }

            if let Some(window) = app.get_webview_window("main") {
                let _ = window.set_progress_bar(ProgressBarState {
                    status: Some(ProgressBarStatus::None),
                    progress: None,
                });
            }

            match status {
                Ok(status) if status.success() => {
                    reveal_in_finder(&path_out);
                    let _ = app.emit(
                        "ffmpeg-end",
                        FinishedPayload {
                            path_in,
                            path_out: path_out.to_string_lossy().into_owned(),
                        },
                    );
                }
                _ => {
                    let _ = app.emit("ffmpeg-error", ErrorPayload { path_in });
                }
            }
        });
    }

    Ok(())
}

#[tauri::command]
pub fn stop_compression(state: State<'_, CompressionState>) -> Result<(), String> {
    let pid = *state
        .pid
        .lock()
        .map_err(|_| "Compression state is poisoned".to_string())?;

    if let Some(pid) = pid {
        // SIGTERM lets ffmpeg finalize the output file, like the Electron app did.
        unsafe {
            libc::kill(pid as libc::pid_t, libc::SIGTERM);
        }
    }

    Ok(())
}

#[tauri::command]
pub fn set_video_count(window: WebviewWindow, count: usize) -> Result<(), String> {
    let badge = i64::try_from(count).ok().filter(|count| *count > 0);

    window
        .set_badge_count(badge)
        .map_err(|error| error.to_string())
}
