/* Tauri transport. Components never call `invoke` directly. */

import type { InvokeArgs } from "@tauri-apps/api/core";
import type { ShortcutView } from "./generated/shortcut-view";
import type {
  AppInfo,
  DiskSpace,
  DownloadProgress,
  DownloadSnapshot,
  GameExitEvent,
  GameProfiles,
  GameVersion,
  IoStats,
  NetworkSettingsPatch,
  NewsFeed,
  PlaytimeEntry,
  Settings,
  SocialLink,
  VerifyReport,
} from "./ipc.shared";

const downloadCache = new Map<string, number>();

async function invoke<T>(command: string, args?: InvokeArgs): Promise<T> {
  const { invoke: call } = await import("@tauri-apps/api/core");
  return call<T>(command, args);
}

export async function fetchDownloadBytes(profileId: string): Promise<number> {
  const cached = downloadCache.get(profileId);
  if (cached !== undefined) return cached;
  const bytes = await invoke<number>("download_bytes", { game: profileId });
  downloadCache.set(profileId, bytes);
  return bytes;
}

export async function fetchDiskSpace(path: string): Promise<DiskSpace> {
  if (!path.trim()) throw new Error("empty install path");
  return invoke<DiskSpace>("disk_space", { path });
}

export async function chooseInstallFolder(current: string): Promise<string> {
  const selected = await invoke<string | null>("choose_install_folder", { defaultPath: current });
  return selected || current;
}

export async function openInstallFolder(profileId: string, path: string): Promise<void> {
  await invoke("open_install_folder", { game: profileId, path });
}

export async function defaultInstallRoot(profileId: string): Promise<string> {
  return invoke<string>("default_install_root", { game: profileId });
}

export async function loadSettings(): Promise<Settings> {
  return invoke<Settings>("load_settings");
}

export async function saveInstallRoot(profileId: string, path: string): Promise<void> {
  await invoke("save_install_root", { game: profileId, path });
}

export async function setLanguage(language: "vi" | "en"): Promise<Settings> {
  return invoke<Settings>("set_language", { language });
}

export async function saveNetworkSettings(patch: NetworkSettingsPatch): Promise<Settings> {
  return invoke<Settings>("save_network_settings", { patch });
}

export async function saveAppearance(
  reducedMotion: boolean,
  background: Settings["background"],
  backgroundBlur: number,
  backgroundNoise: number,
  backgroundOpacity: number,
  backgroundFit: Settings["backgroundFit"],
  backgroundMuted: boolean,
  backgroundLoop: boolean
): Promise<Settings> {
  return invoke<Settings>("save_appearance", {
    patch: {
      reducedMotion,
      background,
      backgroundBlur,
      backgroundNoise,
      backgroundOpacity,
      backgroundFit,
      backgroundMuted,
      backgroundLoop,
    },
  });
}

export async function chooseCustomBackground(): Promise<Settings | null> {
  return invoke<Settings | null>("choose_custom_background");
}

export async function clearCustomBackground(): Promise<Settings> {
  return invoke<Settings>("clear_custom_background");
}

export async function backgroundSrc(path: string): Promise<string> {
  const { convertFileSrc } = await import("@tauri-apps/api/core");
  return convertFileSrc(path);
}

export function backgroundIsVideo(path: string): boolean {
  return /\.(mp4|webm)(?:[?#].*)?$/i.test(path);
}

export function backgroundDisplayPath(path: string): string {
  return path;
}

export async function saveWindowBehavior(closeToTray: boolean): Promise<Settings> {
  return invoke<Settings>("save_window_behavior", { closeToTray });
}

export async function resetSettings(): Promise<Settings> {
  return invoke<Settings>("reset_settings");
}

export async function gameProfiles(): Promise<GameProfiles> {
  return invoke<GameProfiles>("game_profiles");
}

export async function appInfo(): Promise<AppInfo> {
  return invoke<AppInfo>("app_info");
}

export async function fetchPlaytime(profileId: string): Promise<PlaytimeEntry | null> {
  return invoke<PlaytimeEntry>("playtime", { game: profileId });
}

export async function fetchNews(profileId: string): Promise<NewsFeed | null> {
  return invoke<NewsFeed>("fetch_news", { game: profileId });
}

export async function fetchSocial(profileId: string): Promise<SocialLink[]> {
  return invoke<SocialLink[]>("fetch_social", { game: profileId });
}

export async function fetchBackground(profileId: string): Promise<string | null> {
  const path = await invoke<string | null>("fetch_background", { game: profileId });
  if (!path) return null;
  const { convertFileSrc } = await import("@tauri-apps/api/core");
  return convertFileSrc(path);
}

/** Bytes of the downscaled custom backdrop, 0 when it has not been written. */
export async function backgroundCacheBytes(): Promise<number> {
  return invoke<number>("background_cache_bytes");
}

/** Store the JPEG the app rendered from a picked backdrop. */
export async function saveBackgroundCache(bytes: Uint8Array): Promise<Settings> {
  /* Raw body, not JSON: the payload is up to a few MiB of JPEG. */
  const body = bytes.buffer.slice(
    bytes.byteOffset,
    bytes.byteOffset + bytes.byteLength
  ) as ArrayBuffer;
  return invoke<Settings>("save_background_cache", body);
}

export async function gameVersion(profileId: string): Promise<GameVersion> {
  return invoke<GameVersion>("game_version", { game: profileId });
}

/* Open an https link in the system browser instead of navigating the webview. */
export async function openExternal(url: string): Promise<void> {
  if (!url) return;
  await invoke("open_external", { url });
}

/* Returns true when a real backend started the game. */
export async function launchGame(profileId: string): Promise<boolean> {
  await invoke("launch_game", { game: profileId });
  return true;
}

export async function forceQuitGame(profileId: string): Promise<boolean> {
  return invoke<boolean>("force_quit_game", { game: profileId });
}

export async function createShortcut(profileId: string): Promise<ShortcutView> {
  return invoke<ShortcutView>("create_shortcut", { game: profileId });
}

export async function onGameExit(
  handler: (event: GameExitEvent) => void
): Promise<() => void> {
  const { listen } = await import("@tauri-apps/api/event");
  return listen<GameExitEvent>("game-exit", (event) => handler(event.payload));
}

export async function verifyGame(
  profileId: string,
  path: string
): Promise<VerifyReport | null> {
  return invoke<VerifyReport>("verify_game", { game: profileId, path });
}

export async function repairGame(
  profileId: string,
  path: string
): Promise<VerifyReport | null> {
  return invoke<VerifyReport>("repair_game", { game: profileId, path });
}

export async function downloadStatus(
  profileId: string,
  path: string
): Promise<DownloadSnapshot | null> {
  if (!path.trim()) return null;
  return invoke<DownloadSnapshot | null>("download_status", { game: profileId, path });
}

/* True when a real backend accepted the download. */
export async function startDownload(profileId: string, path: string): Promise<boolean> {
  await invoke("start_download", { game: profileId, path });
  return true;
}

export async function cancelDownload(profileId: string): Promise<void> {
  await invoke("cancel_download", { game: profileId });
}

/* Drop the saved resume state but keep downloaded and partial files. */
export async function discardDownload(profileId: string, path: string): Promise<void> {
  await invoke("discard_download", { game: profileId, path });
}

export async function onDownloadProgress(
  handler: (progress: DownloadProgress) => void
): Promise<() => void> {
  const { listen } = await import("@tauri-apps/api/event");
  return listen<DownloadProgress>("download-progress", (event) => handler(event.payload));
}

/* Cumulative disk I/O of this process; the download monitor takes deltas. */
export async function ioStats(): Promise<IoStats> {
  return invoke<IoStats>("io_stats");
}

export async function windowMinimize(): Promise<void> {
  await invoke("window_minimize");
}

export async function windowToggleMaximize(): Promise<void> {
  await invoke("window_toggle_maximize");
}

export async function windowClose(): Promise<void> {
  await invoke("window_close");
}
