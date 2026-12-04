/* Browser-lab transport. Mirrors the Tauri surface without a backend. */

import { SERVER_LIST } from "../data";
import type { ShortcutView } from "./generated/shortcut-view";
import {
  type AppInfo,
  type BackgroundFit,
  type BackgroundMode,
  type DiskSpace,
  type DownloadProgress,
  type DownloadSnapshot,
  defaultSettings,
  driveOf,
  type GameExitEvent,
  type GameProfiles,
  type GameVersion,
  type IoStats,
  type NetworkSettingsPatch,
  type NewsFeed,
  type PlaytimeEntry,
  type Settings,
  type SocialLink,
  type VerifyReport,
} from "./ipc.shared";

/* In-memory settings for the web lab. */
let mockSettings: Settings = defaultSettings();

const GIB = 1024 ** 3;

/* Deterministic disk presets for the lab. */
const DISK_PRESETS: Record<string, DiskSpace> = {
  "C:": { freeBytes: 24 * GIB, totalBytes: 256 * GIB },
  "D:": { freeBytes: 182 * GIB, totalBytes: 512 * GIB },
  "E:": { freeBytes: 720 * GIB, totalBytes: 1024 * GIB },
};

const MOCK_DRIVES = ["D:", "E:", "C:"];

const downloadCache = new Map<string, number>();

function delay(ms: number) {
  return new Promise<void>((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

export async function fetchDownloadBytes(profileId: string): Promise<number> {
  const cached = downloadCache.get(profileId);
  if (cached !== undefined) return cached;

  await delay(650);
  const { MOCK_SERVERS } = await import("../fixtures");
  const bytes = MOCK_SERVERS[profileId]?.size ?? 0;
  if (bytes <= 0) throw new Error(`unknown server: ${profileId}`);
  downloadCache.set(profileId, bytes);
  return bytes;
}

export async function fetchDiskSpace(path: string): Promise<DiskSpace> {
  if (!path.trim()) throw new Error("empty install path");
  await delay(420);
  return DISK_PRESETS[driveOf(path)] ?? DISK_PRESETS["D:"];
}

/* Native picker in Tauri; cycles drives in the lab. */
export async function chooseInstallFolder(current: string): Promise<string> {
  const currentDrive = driveOf(current);
  const index = MOCK_DRIVES.indexOf(currentDrive);
  const next = MOCK_DRIVES[(index + 1) % MOCK_DRIVES.length];
  return current.replace(/^[A-Za-z]:/, next);
}

export async function openInstallFolder(_profileId: string, path: string): Promise<void> {
  console.info(`[YAYL mock] open install folder: ${path}`);
}

export async function defaultInstallRoot(profileId: string): Promise<string> {
  const { MOCK_BASE, MOCK_SERVERS } = await import("../fixtures");
  return MOCK_SERVERS[profileId]?.path ?? MOCK_BASE;
}

export async function loadSettings(): Promise<Settings> {
  return { ...mockSettings };
}

export async function saveInstallRoot(profileId: string, path: string): Promise<void> {
  mockSettings = {
    ...mockSettings,
    installRoots: { ...mockSettings.installRoots, [profileId]: path },
  };
}

export async function setLanguage(language: "vi" | "en"): Promise<Settings> {
  mockSettings = { ...mockSettings, language };
  return { ...mockSettings };
}

export async function saveNetworkSettings(patch: NetworkSettingsPatch): Promise<Settings> {
  mockSettings = {
    ...mockSettings,
    proxy: {
      mode: patch.mode,
      url: patch.mode === "manual" ? patch.url : null,
      noProxy: patch.mode === "manual" ? patch.noProxy : null,
    },
    downloadOrder: patch.downloadOrder,
    concurrency: patch.concurrency,
  };
  return { ...mockSettings };
}

export async function saveAppearance(
  reducedMotion: boolean,
  background: BackgroundMode,
  backgroundBlur: number,
  backgroundNoise: number,
  backgroundOpacity: number,
  backgroundFit: BackgroundFit,
  backgroundMuted: boolean,
  backgroundLoop: boolean,
): Promise<Settings> {
  mockSettings = {
    ...mockSettings,
    reducedMotion,
    background,
    backgroundBlur,
    backgroundNoise,
    backgroundOpacity,
    backgroundFit,
    backgroundMuted,
    backgroundLoop,
  };
  return { ...mockSettings };
}

let mockBackground: { url: string; label: string; video: boolean } | null = null;

function pickBackgroundFile(): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm";
    input.style.display = "none";
    document.body.appendChild(input);
    const done = (file: File | null) => {
      input.remove();
      resolve(file);
    };
    input.addEventListener("change", () => done(input.files?.[0] ?? null), { once: true });
    input.addEventListener("cancel", () => done(null), { once: true });
    input.click();
  });
}

/* Copies the picked media into the app cache and selects custom mode. */
export async function chooseCustomBackground(): Promise<Settings | null> {
  const file = await pickBackgroundFile();
  if (!file) return null;
  if (mockBackground) URL.revokeObjectURL(mockBackground.url);
  const url = URL.createObjectURL(file);
  // The browser hides the real path, so show a source-shaped path for review.
  mockBackground = {
    url,
    label: `C:\\Users\\kazuki\\Pictures\\${file.name}`,
    video: file.type.startsWith("video/"),
  };
  mockSettings = {
    ...mockSettings,
    background: "custom",
    backgroundPath: url,
    backgroundSource: null,
  };
  return { ...mockSettings };
}

export async function clearCustomBackground(): Promise<Settings> {
  if (mockBackground) {
    URL.revokeObjectURL(mockBackground.url);
    mockBackground = null;
  }
  mockSettings = {
    ...mockSettings,
    background: mockSettings.background === "custom" ? "art" : mockSettings.background,
    backgroundPath: null,
    backgroundSource: null,
  };
  return { ...mockSettings };
}

export async function backgroundSrc(path: string): Promise<string> {
  return path;
}

export function backgroundIsVideo(path: string): boolean {
  if (path.startsWith("blob:")) return mockBackground?.video ?? false;
  return /\.(mp4|webm)(?:[?#].*)?$/i.test(path);
}

/* The mock stores a blob URL, so show the source path it stands for. */
export function backgroundDisplayPath(path: string): string {
  if (!path.startsWith("blob:")) return path;
  return mockBackground?.label ?? path;
}

export async function saveWindowBehavior(closeToTray: boolean): Promise<Settings> {
  mockSettings = { ...mockSettings, closeToTray };
  return { ...mockSettings };
}

export async function resetSettings(): Promise<Settings> {
  mockSettings = {
    ...defaultSettings(),
    installRoots: mockSettings.installRoots,
  };
  return { ...mockSettings };
}

/** Test-only: drop all in-memory state, including install roots. */
export function resetMockState(): void {
  mockSettings = defaultSettings();
}

export async function gameProfiles(): Promise<GameProfiles> {
  const { MOCK_BASE, MOCK_SERVERS } = await import("../fixtures");
  return {
    base: MOCK_BASE,
    games: SERVER_LIST.map((server) => ({
      id: server.id,
      installDir: server.installDir,
      defaultRoot: MOCK_SERVERS[server.id]?.path ?? MOCK_BASE,
    })),
  };
}

export async function appInfo(): Promise<AppInfo> {
  return { version: "0.1.0", debug: true };
}

export async function fetchPlaytime(_profileId: string): Promise<PlaytimeEntry | null> {
  return null;
}

export async function fetchNews(profileId: string): Promise<NewsFeed | null> {
  /* Dev-only bridge from vite.config.ts. */
  if (!import.meta.env.DEV) return null;
  const response = await fetch(`/__dev/news?game=${encodeURIComponent(profileId)}`, {
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(`dev news bridge returned HTTP ${response.status}`);
  }
  const feed = (await response.json()) as NewsFeed;
  console.info(
    `[YAYL] dev news ${profileId}: ${feed.banners.length} banners, ${feed.sections.length} sections`,
  );
  return feed;
}

/* Official social channels; URLs are validated by the core. */
export async function fetchSocial(profileId: string): Promise<SocialLink[]> {
  if (!import.meta.env.DEV) return [];
  const response = await fetch(`/__dev/social?game=${encodeURIComponent(profileId)}`, {
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(`dev social bridge returned HTTP ${response.status}`);
  }
  return (await response.json()) as SocialLink[];
}

/* Cached background art served through the asset protocol. */
export async function fetchBackground(profileId: string): Promise<string | null> {
  if (!import.meta.env.DEV) return null;
  const response = await fetch(`/__dev/background?game=${encodeURIComponent(profileId)}`, {
    cache: "no-store",
  });
  if (!response.ok) return null;
  const data = (await response.json()) as { url?: string };
  return typeof data.url === "string" && data.url ? data.url : null;
}

/** Bytes of the downscaled custom backdrop, 0 when it has not been written. */
export async function backgroundCacheBytes(): Promise<number> {
  return 0;
}

/** Store the JPEG the app rendered from a picked backdrop. */
export async function saveBackgroundCache(_bytes: Uint8Array): Promise<Settings> {
  return { ...mockSettings };
}

export async function gameVersion(profileId: string): Promise<GameVersion> {
  const { MOCK_SERVERS } = await import("../fixtures");
  const local = MOCK_SERVERS[profileId]?.version ?? "0.0.0";
  return {
    local,
    latest: local,
    minimum: null,
    updateAvailable: false,
    updateRequired: false,
  };
}

/* Open an https link in the system browser instead of navigating the webview. */
export async function openExternal(url: string): Promise<void> {
  if (!url) return;
  window.open(url, "_blank", "noopener,noreferrer");
}

/* Returns true when a real backend started the game. */
export async function launchGame(_profileId: string): Promise<boolean> {
  return false;
}

export async function forceQuitGame(_profileId: string): Promise<boolean> {
  return false;
}

export async function createShortcut(_profileId: string): Promise<ShortcutView> {
  return { created: false, path: "" };
}

export async function onGameExit(_handler: (event: GameExitEvent) => void): Promise<() => void> {
  return () => undefined;
}

export async function verifyGame(_profileId: string, _path: string): Promise<VerifyReport | null> {
  return null;
}

export async function repairGame(_profileId: string, _path: string): Promise<VerifyReport | null> {
  return null;
}

export async function downloadStatus(
  _profileId: string,
  _path: string,
): Promise<DownloadSnapshot | null> {
  return null;
}

/* True when a real backend accepted the download. */
export async function startDownload(_profileId: string, _path: string): Promise<boolean> {
  return false;
}

export async function cancelDownload(_profileId: string): Promise<void> {
  // No backend in the lab.
}

/* Drop the saved resume state but keep downloaded and partial files. */
export async function discardDownload(_profileId: string, _path: string): Promise<void> {
  // No backend in the lab.
}

export async function onDownloadProgress(
  _handler: (progress: DownloadProgress) => void,
): Promise<() => void> {
  return () => undefined;
}

/* Cumulative disk I/O of this process; the download monitor takes deltas. */
let mockIo: IoStats = { read: 0, write: 0 };
export async function ioStats(): Promise<IoStats> {
  /* Dev-only: keep the monitor moving without a backend. */
  mockIo = {
    read: mockIo.read + Math.random() * 900_000,
    write: mockIo.write + (9 + Math.random() * 4) * 1024 * 1024,
  };
  return mockIo;
}

export async function windowMinimize(): Promise<void> {
  // No window in the lab.
}

export async function windowToggleMaximize(): Promise<void> {
  // No window in the lab.
}

export async function windowClose(): Promise<void> {
  // No window in the lab.
}
