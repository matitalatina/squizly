import Ffmpeg from "fluent-ffmpeg";
import { shell } from "electron";

// {"frames":302,"currentFps":57,"currentKbps":553.9,"targetSize":256,"timemark":"00:00:03.78","percent":25.062988993502184}
export interface FfmpegProgress {
  pathIn: string;
  frames: number;
  currentFps: number;
  currentKbps: number;
  targetSize: number;
  timemark: string;
  percent?: number;
}

export const ffmpeg = {
  start: (
    pathIn: string,
    onProgress: (progress: FfmpegProgress) => void,
    onEnd: () => void,
    onError: () => void,
  ) => {
    const command = Ffmpeg();
    const pathSplit = pathIn.split(".");
    pathSplit.pop();
    const pathOut = pathSplit.join(".") + "-squizly.mp4";
    const stopCommand = () => command.kill("SIGTERM");
    command
      .input(pathIn)
      .videoCodec("libx264")
      .audioCodec("aac")
      .audioBitrate("128k")
      .addOptions(["-crf 35", "-preset slow"])
      // ALTERNATIVE - replace the 4 codec/options lines above with these.
      // libx265 gives ~+4 dB PSNR at the same file size (~11 MB on a 2 min
      // 1080p10 HLG clip), but HEVC is less widely supported than H.264, so
      // this is intentionally left commented out.
      // .videoCodec("libx265")
      // .audioCodec("aac")
      // .audioBitrate("128k")
      // .addOptions([
      //   "-crf 29", // x265's CRF scale differs; ~29-30 ~= x264 crf 35 in size
      //   "-preset medium",
      //   "-tag:v hvc1", // required for QuickTime/macOS HEVC-in-MP4 playback
      //   "-pix_fmt yuv420p10le",
      //   "-movflags +faststart",
      // ])
      .on("progress", (p) => onProgress({ ...p, pathIn }))
      .on("end", () => {
        shell.showItemInFolder(pathOut);
        onEnd();
      })
      .on("error", onError)
      .saveToFile(pathOut);
    command.ffprobe((err, data) => {
      if (err) {
        console.error(err);
      } else {
        console.info(data);
      }
    });
    return stopCommand;
  },
};
