import { invoke, isTauri } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";

export type FfmpegProgress = {
  pathIn: string;
  percent: number;
};

export type FfmpegBridge = {
  start: (
    pathIn: string,
    onProgress: (progress: FfmpegProgress) => void,
    onEnd: () => void,
    onError: () => void,
  ) => void;
  stop: () => void;
  notifyVideoToProcessCount: (count: number) => void;
};

type FinishedPayload = {
  pathIn: string;
};

/**
 * Thin adapter over the Tauri IPC surface, mirroring the
 * `window.ffmpeg` bridge that the Electron preload used to expose.
 */
const bridge: FfmpegBridge = {
  start: (pathIn, onProgress, onEnd, onError) => {
    if (!isTauri()) {
      console.warn(
        "Squizly: compression is only available in the desktop app (npm start)",
      );
      onError();
      return;
    }

    let unlisteners: UnlistenFn[] = [];
    let settled = false;

    const cleanup = () => {
      unlisteners.forEach((unlisten) => unlisten());
      unlisteners = [];
    };

    const fail = () => {
      if (settled) return;
      settled = true;
      cleanup();
      onError();
    };

    void (async () => {
      unlisteners.push(
        await listen<FfmpegProgress>("ffmpeg-progress", (event) => {
          if (event.payload.pathIn === pathIn) {
            onProgress(event.payload);
          }
        }),
      );
      unlisteners.push(
        await listen<FinishedPayload>("ffmpeg-end", (event) => {
          if (event.payload.pathIn !== pathIn) return;
          settled = true;
          cleanup();
          onEnd();
        }),
      );
      unlisteners.push(
        await listen<FinishedPayload>("ffmpeg-error", (event) => {
          if (event.payload.pathIn !== pathIn) return;
          fail();
        }),
      );

      await invoke("start_compression", { pathIn });
    })().catch(fail);
  },
  stop: () => {
    if (isTauri()) void invoke("stop_compression");
  },
  notifyVideoToProcessCount: (count) => {
    if (isTauri()) void invoke("set_video_count", { count });
  },
};

export const ffmpeg = bridge;
