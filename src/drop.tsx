import {
  Box,
  Center,
  type MantineColorsTuple,
  type MantineTheme,
  RingProgress,
  Stack,
  Text,
  useMantineTheme,
} from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { isTauri } from "@tauri-apps/api/core";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import { useEffect, useRef, useState } from "react";
import { Check, FileDownload, AlertCircle } from "tabler-icons-react";
import {
  type StateProgress,
  type Video,
  getVideoToProcessCount,
  useCompressManager,
} from "./compressManager";
import { ProgressLabel } from "./progressLabel";
import classes from "./drop.module.css";

const videoExtensions = [
  ".mp4",
  ".mov",
  ".avi",
  ".mkv",
  ".webm",
  ".flv",
  ".wmv",
  ".ts",
  ".m2ts",
  ".mts",
  ".m4v",
  ".3gp",
  ".ogv",
  ".mpg",
  ".mpeg",
];

// Tauri hands us native file paths, so videos are detected by extension.
const isVideoPath = (path: string): boolean =>
  videoExtensions.some((ext) => path.toLowerCase().endsWith(ext));

type DropStateInitial = {
  state: "INITIAL";
};

type DropStateComplete = {
  state: "COMPLETE";
};

type DropStateProgress = {
  state: "PROGRESS";
  currentVideo: {
    path: string;
    state: StateProgress;
  };
};

type DropHoverAllowed = {
  state: "HOVER_ALLOWED";
};

type DropHoverForbidden = {
  state: "HOVER_FORBIDDEN";
};

type DropState =
  | DropStateInitial
  | DropStateComplete
  | DropStateProgress
  | DropHoverAllowed
  | DropHoverForbidden;

type DragOperationsState = DropHoverAllowed | DropHoverForbidden | null;

export const colorFromState = (theme: MantineTheme, state: DropState) => {
  switch (state.state) {
    case "INITIAL":
      return theme.colors.blue;
    case "PROGRESS":
      return theme.colors.orange;
    case "COMPLETE":
      return theme.colors.cyan;
    case "HOVER_ALLOWED":
      return theme.colors.green;
    case "HOVER_FORBIDDEN":
      return theme.colors.red;
  }
};

function renderDrop(
  accentColors: MantineColorsTuple,
  dropState: DropState,
  videoToProcessCount: number,
) {
  if (dropState.state === "PROGRESS") {
    const percent =
      Math.round(dropState.currentVideo.state.progress.percent ?? 0) || 0;
    return (
      <Stack align="center" justify="center">
        <Text size="xl" c={accentColors[5]}>
          Videos to process: {videoToProcessCount}
        </Text>
        <RingProgress
          size={140}
          roundCaps
          rootColor={accentColors[2]}
          sections={[{ value: percent, color: accentColors[5] }]}
          label={
            <ProgressLabel
              color={accentColors[5]}
              onStop={dropState.currentVideo.state.stop}
              percent={percent}
            />
          }
        />
      </Stack>
    );
  }
  if (dropState.state === "HOVER_FORBIDDEN") {
    return (
      <Stack align="center">
        <FileDownload size={100} color={accentColors[2]} />
        <Text size="xl" c={accentColors[5]}>
          The file is not a video
        </Text>
      </Stack>
    );
  }
  if (dropState.state === "COMPLETE") {
    return (
      <Stack align="center">
        <Check size={100} color={accentColors[2]} />
        <Text fz="xl" c={accentColors[5]}>
          Completed!
        </Text>
      </Stack>
    );
  }
  if (dropState.state === "HOVER_ALLOWED") {
    return (
      <Stack align="center">
        <FileDownload size={100} color={accentColors[2]} />
        <Text size="xl" c={accentColors[5]}>
          Drop it!
        </Text>
      </Stack>
    );
  }
  if (dropState.state === "INITIAL") {
    return (
      <Stack align="center">
        <FileDownload size={100} color={accentColors[2]} />
        <Text fz="xl" c={accentColors[5]}>
          Drop the video here
        </Text>
      </Stack>
    );
  }
  return null;
}

export const Drop = () => {
  const [dragOperationState, setDragOperationState] =
    useState<DragOperationsState>(null);
  const { queue, onNewVideos } = useCompressManager();

  // Keep the latest callback available to the drag & drop listener without
  // re-subscribing on every render.
  const onNewVideosRef = useRef(onNewVideos);
  onNewVideosRef.current = onNewVideos;

  useEffect(() => {
    // Native drag & drop with file paths only exists inside the Tauri webview.
    if (!isTauri()) return;

    let unlisten: (() => void) | undefined;
    let disposed = false;

    void getCurrentWebview()
      .onDragDropEvent((event) => {
        const payload = event.payload;

        if (payload.type === "enter") {
          setDragOperationState({
            state: payload.paths.some(isVideoPath)
              ? "HOVER_ALLOWED"
              : "HOVER_FORBIDDEN",
          });
          return;
        }

        if (payload.type === "leave") {
          setDragOperationState(null);
          return;
        }

        if (payload.type !== "drop") return;

        const allPaths = payload.paths;
        const videoPaths = allPaths.filter(isVideoPath);

        // Show notification if some files were invalid
        if (allPaths.length > videoPaths.length) {
          const invalidCount = allPaths.length - videoPaths.length;
          notifications.show({
            title: "Invalid files detected",
            message: `${invalidCount} file${
              invalidCount > 1 ? "s are" : " is"
            } not a valid video format and will be ignored.`,
            color: "orange",
            icon: <AlertCircle size={18} />,
            autoClose: 5000,
          });
        }

        // Show notification if no valid videos were dropped
        if (videoPaths.length === 0) {
          notifications.show({
            title: "No valid videos",
            message: "Please drop video files (mp4, mov, avi, mkv, ts, etc.)",
            color: "red",
            icon: <AlertCircle size={18} />,
            autoClose: 5000,
          });
        } else {
          onNewVideosRef.current(videoPaths);
        }

        setDragOperationState(null);
      })
      .then((stopListening) => {
        if (disposed) {
          stopListening();
        } else {
          unlisten = stopListening;
        }
      });

    return () => {
      disposed = true;
      unlisten?.();
    };
  }, []);

  const videoToProcessCount = getVideoToProcessCount(queue);
  const currentVideo: Video | null =
    queue.find((v) => v.state.state === "PROGRESS") ??
    queue.find((v) => v.state.state === "COMPLETE") ??
    null;

  let dropState: DropState;

  if (dragOperationState !== null) {
    dropState = dragOperationState;
  } else if (currentVideo?.state?.state === "PROGRESS") {
    dropState = {
      state: "PROGRESS",
      currentVideo: {
        path: currentVideo.path,
        state: currentVideo.state,
      },
    };
  } else if (currentVideo?.state?.state === "COMPLETE") {
    dropState = {
      state: "COMPLETE",
    };
  } else {
    dropState = {
      state: "INITIAL",
    };
  }

  const theme = useMantineTheme();
  const accentColors = colorFromState(theme, dropState);

  return (
    <Box
      className={classes.dropArea}
      style={{
        backgroundColor: accentColors[1],
      }}
    >
      <Center
        className={classes.innerDropArea}
        style={{
          border: `5px dashed ${accentColors[2]}`,
          pointerEvents: dropState?.state !== "PROGRESS" ? "none" : "auto",
        }}
      >
        {renderDrop(accentColors, dropState, videoToProcessCount)}
      </Center>
    </Box>
  );
};
