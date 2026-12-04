/* Typed wrappers for the Tauri command layer; components never call `invoke`.

   The Tauri and browser-lab transports live in `ipc.tauri.ts` and
   `ipc.mock.ts`. This module picks one when it loads, so callers import the
   same names in both builds. */

import * as mock from "./ipc.mock";
import * as tauri from "./ipc.tauri";
import { IS_TAURI, driveOf, type InstallPlan } from "./ipc.shared";

export * from "./ipc.shared";

const impl = IS_TAURI ? tauri : mock;

export const fetchDownloadBytes = impl.fetchDownloadBytes;
export const fetchDiskSpace = impl.fetchDiskSpace;

/* Manifest size and disk space are independent: run both at the same time. */
export async function planInstall(profileId: string, path: string): Promise<InstallPlan> {
  const [downloadBytes, disk] = await Promise.all([
    impl.fetchDownloadBytes(profileId),
    impl.fetchDiskSpace(path),
  ]);
  const missingBytes = Math.max(0, downloadBytes - disk.freeBytes);
  return {
    path,
    drive: driveOf(path),
    downloadBytes,
    installBytes: downloadBytes,
    freeBytes: disk.freeBytes,
    totalBytes: disk.totalBytes,
    enoughSpace: missingBytes === 0,
    missingBytes,
  };
}

export const chooseInstallFolder = impl.chooseInstallFolder;
export const openInstallFolder = impl.openInstallFolder;
export const defaultInstallRoot = impl.defaultInstallRoot;
export const loadSettings = impl.loadSettings;
export const saveInstallRoot = impl.saveInstallRoot;
export const setLanguage = impl.setLanguage;
export const saveNetworkSettings = impl.saveNetworkSettings;
export const saveAppearance = impl.saveAppearance;
export const chooseCustomBackground = impl.chooseCustomBackground;
export const clearCustomBackground = impl.clearCustomBackground;
export const backgroundSrc = impl.backgroundSrc;
export const backgroundIsVideo = impl.backgroundIsVideo;
export const backgroundDisplayPath = impl.backgroundDisplayPath;
export const saveWindowBehavior = impl.saveWindowBehavior;
export const resetSettings = impl.resetSettings;
export const gameProfiles = impl.gameProfiles;
export const appInfo = impl.appInfo;
export const fetchPlaytime = impl.fetchPlaytime;
export const fetchNews = impl.fetchNews;
export const fetchSocial = impl.fetchSocial;
export const fetchBackground = impl.fetchBackground;
export const backgroundCacheBytes = impl.backgroundCacheBytes;
export const saveBackgroundCache = impl.saveBackgroundCache;
export const gameVersion = impl.gameVersion;
export const openExternal = impl.openExternal;
export const launchGame = impl.launchGame;
export const forceQuitGame = impl.forceQuitGame;
export const createShortcut = impl.createShortcut;
export const onGameExit = impl.onGameExit;
export const verifyGame = impl.verifyGame;
export const repairGame = impl.repairGame;
export const downloadStatus = impl.downloadStatus;
export const startDownload = impl.startDownload;
export const cancelDownload = impl.cancelDownload;
export const discardDownload = impl.discardDownload;
export const onDownloadProgress = impl.onDownloadProgress;
export const ioStats = impl.ioStats;
export const windowMinimize = impl.windowMinimize;
export const windowToggleMaximize = impl.windowToggleMaximize;
export const windowClose = impl.windowClose;
