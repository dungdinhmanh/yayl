/* IPC types and helpers shared by both transports. */

import type { AppInfoView } from "./generated/app-info";
import type { DiskSpaceView } from "./generated/disk-space";
import type { DownloadEvent } from "./generated/download-event";
import type { DownloadSnapshot as GeneratedDownloadSnapshot } from "./generated/download-snapshot";
import type { GameProfileView } from "./generated/game-profile";
import type { GameProfilesView } from "./generated/game-profiles";
import type { GameVersionView } from "./generated/game-version";
import type { IoStatsView } from "./generated/io-stats";
import type { PlaytimeView } from "./generated/playtime";
import type { VerifyIssueView } from "./generated/verify-issue";
import type { VerifyView } from "./generated/verify-view";

export type DiskSpace = DiskSpaceView;

export interface InstallPlan {
  path: string;
  drive: string;
  downloadBytes: number;
  installBytes: number;
  freeBytes: number;
  totalBytes: number;
  enoughSpace: boolean;
  missingBytes: number;
}

export type DownloadState = "pending" | "running" | "verifying" | "paused" | "completed" | "failed";

export type DownloadPhase =
  | "preparing"
  | "downloading"
  | "verifying"
  | "committing"
  | "done"
  | "paused"
  | "failed";

export type DownloadSnapshot = Omit<GeneratedDownloadSnapshot, "state"> & {
  state: DownloadState;
};

export type DownloadProgress = Omit<DownloadEvent, "phase" | "code" | "detail"> & {
  phase: DownloadPhase;
  code?: string | null;
  detail?: string | null;
};

export type IoStats = IoStatsView;

export type ProxyMode = "direct" | "system" | "manual";
export type DownloadOrder = "smallest_first" | "largest_first" | "manifest";
export type BackgroundMode = "art" | "custom" | "solid";
export type BackgroundFit = "cover" | "contain" | "center" | "tile";

export interface ProxySettings {
  mode: ProxyMode;
  url?: string | null;
  noProxy?: string | null;
}

export interface Settings {
  installRoots: Record<string, string>;
  language: string | null;
  proxy: ProxySettings;
  downloadOrder: DownloadOrder;
  concurrency: number;
  reducedMotion: boolean;
  background: BackgroundMode;
  backgroundPath: string | null;
  backgroundSource: string | null;
  backgroundBlur: number;
  backgroundNoise: number;
  backgroundOpacity: number;
  backgroundFit: BackgroundFit;
  backgroundMuted: boolean;
  backgroundLoop: boolean;
  closeToTray: boolean;
}

export type GameProfileInfo = GameProfileView;

export type GameProfiles = GameProfilesView;

export type AppInfo = AppInfoView;

export type PlaytimeEntry = PlaytimeView;

export interface GameExitEvent {
  game: string;
  totalSeconds: number;
  lastPlayed: number;
}

export type VerifyIssue = Omit<VerifyIssueView, "kind"> & {
  kind: "missing" | "size_mismatch" | "checksum_mismatch";
};

export type VerifyReport = Omit<VerifyView, "issues"> & {
  issues: VerifyIssue[];
};

export interface NewsBanner {
  image: string;
  url: string;
  remark: string;
}

export interface NewsItem {
  title: string;
  url: string;
  date: string;
  image: string;
}

export interface NewsSection {
  label: string;
  items: NewsItem[];
}

export interface NewsFeed {
  banners: NewsBanner[];
  sections: NewsSection[];
}

export type GameVersion = GameVersionView;

export interface NetworkSettingsPatch {
  mode: ProxyMode;
  url: string | null;
  noProxy: string | null;
  downloadOrder: DownloadOrder;
  concurrency: number;
}

export interface SocialLink {
  channel: string;
  url: string;
  qr: string;
}

export const IS_TAURI = typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

export function isTauri(): boolean {
  return IS_TAURI;
}

export function defaultSettings(): Settings {
  return {
    installRoots: {},
    language: null,
    proxy: { mode: "direct", url: null, noProxy: null },
    downloadOrder: "smallest_first",
    concurrency: 10,
    reducedMotion: false,
    background: "art",
    backgroundPath: null,
    backgroundSource: null,
    backgroundBlur: 0,
    backgroundNoise: 0,
    backgroundOpacity: 100,
    backgroundFit: "cover",
    backgroundMuted: true,
    backgroundLoop: true,
    closeToTray: true,
  };
}

export function driveOf(path: string): string {
  const match = /^([A-Za-z]):/.exec(path.trim());
  return match ? `${match[1].toUpperCase()}:` : "D:";
}

export function formatBytes(bytes: number): string {
  const units = ["B", "KB", "MB", "GB", "TB"];
  if (!Number.isFinite(bytes) || bytes < 0) return "—";
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${value.toFixed(2)} ${units[unit]}`;
}

export function fileUrl(path: string): string {
  return `file:///${path.replace(/\\/g, "/")}`;
}
