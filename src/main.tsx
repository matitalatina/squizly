import { invoke, isTauri } from "@tauri-apps/api/core";
import { createRoot } from "react-dom/client";
import { App } from "./app";

const container = document.getElementById("root") as HTMLElement;
createRoot(container).render(<App />);

// The window is created hidden to avoid the white flash; show it once the
// first frame has been rendered. In a plain browser there is no window.
if (isTauri()) {
  void invoke("show_main_window").catch(console.error);
}
