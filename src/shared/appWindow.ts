import { getCurrentWindow } from "@tauri-apps/api/window";

export type WindowState = { maximized: boolean; fullscreen: boolean };

export async function getWindowState(): Promise<WindowState> {
  const appWindow = getCurrentWindow();
  const [maximized, fullscreen] = await Promise.all([
    appWindow.isMaximized(),
    appWindow.isFullscreen(),
  ]);
  return { maximized, fullscreen };
}

export async function onWindowResized(handler: () => void): Promise<() => void> {
  return getCurrentWindow().onResized(handler);
}

export async function toggleFullscreen(): Promise<void> {
  const appWindow = getCurrentWindow();
  await appWindow.setFullscreen(!(await appWindow.isFullscreen()));
}

export async function minimizeWindow(): Promise<void> {
  await getCurrentWindow().minimize();
}

export async function toggleMaximizeWindow(): Promise<void> {
  await getCurrentWindow().toggleMaximize();
}

export async function closeWindow(): Promise<void> {
  await getCurrentWindow().close();
}
