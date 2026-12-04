import { beforeEach, describe, expect, it } from "vitest";
import { SERVER_LIST } from "../data";
import { MOCK_BASE, MOCK_SERVERS } from "../fixtures";
import {
  chooseInstallFolder,
  fetchDiskSpace,
  fetchDownloadBytes,
  gameProfiles,
  gameVersion,
  ioStats,
  loadSettings,
  resetMockState,
  resetSettings,
  saveAppearance,
  saveInstallRoot,
  saveNetworkSettings,
  saveWindowBehavior,
  setLanguage,
} from "./ipc.mock";

const GIB = 1024 ** 3;

describe("ipc.mock settings", () => {
  beforeEach(() => {
    resetMockState();
  });

  it("starts from the shared defaults", async () => {
    const settings = await loadSettings();

    expect(settings.language).toBeNull();
    expect(settings.background).toBe("art");
    expect(settings.concurrency).toBe(10);
    expect(settings.installRoots).toEqual({});
  });

  it("persists language, roots, appearance, window behavior and network mode", async () => {
    await setLanguage("en");
    await saveInstallRoot("arknights", "E:\\Games\\YAYL\\Arknights_EN");
    await saveWindowBehavior(false);
    await saveAppearance(false, "custom", 10, 20, 80, "contain", false, false);
    await saveNetworkSettings({
      mode: "manual",
      url: "http://127.0.0.1:8080",
      noProxy: "localhost",
      downloadOrder: "largest_first",
      concurrency: 4,
    });

    let settings = await loadSettings();
    expect(settings.language).toBe("en");
    expect(settings.installRoots.arknights).toBe("E:\\Games\\YAYL\\Arknights_EN");
    expect(settings.closeToTray).toBe(false);
    expect(settings).toMatchObject({
      background: "custom",
      backgroundBlur: 10,
      backgroundNoise: 20,
      backgroundOpacity: 80,
      backgroundFit: "contain",
      backgroundMuted: false,
      backgroundLoop: false,
      downloadOrder: "largest_first",
      concurrency: 4,
    });
    expect(settings.proxy).toEqual({
      mode: "manual",
      url: "http://127.0.0.1:8080",
      noProxy: "localhost",
    });

    await saveNetworkSettings({
      mode: "direct",
      url: "http://127.0.0.1:8080",
      noProxy: "localhost",
      downloadOrder: "manifest",
      concurrency: 8,
    });
    settings = await loadSettings();
    expect(settings.proxy).toEqual({ mode: "direct", url: null, noProxy: null });
    expect(settings.downloadOrder).toBe("manifest");
    expect(settings.concurrency).toBe(8);
  });

  it("reset restores defaults but keeps install roots", async () => {
    await setLanguage("en");
    await saveWindowBehavior(false);
    await saveAppearance(false, "custom", 10, 20, 80, "contain", false, false);
    await saveInstallRoot("arknights", "E:\\Games\\YAYL\\Arknights_EN");

    const settings = await resetSettings();

    expect(settings.language).toBeNull();
    expect(settings.closeToTray).toBe(true);
    expect(settings.background).toBe("art");
    expect(settings.installRoots.arknights).toBe("E:\\Games\\YAYL\\Arknights_EN");
  });
});

describe("ipc.mock launcher data", () => {
  it("reads deterministic disk presets and cycles drives", async () => {
    await expect(fetchDiskSpace("D:\\Games\\YAYL")).resolves.toEqual({
      freeBytes: 182 * GIB,
      totalBytes: 512 * GIB,
    });
    await expect(fetchDiskSpace("E:\\Games\\YAYL")).resolves.toEqual({
      freeBytes: 720 * GIB,
      totalBytes: 1024 * GIB,
    });
    await expect(fetchDiskSpace("F:\\Games\\YAYL")).resolves.toEqual({
      freeBytes: 182 * GIB,
      totalBytes: 512 * GIB,
    });
    await expect(fetchDiskSpace("")).rejects.toThrow("empty install path");

    await expect(chooseInstallFolder("D:\\Games\\YAYL\\Arknights_EN")).resolves.toBe(
      "E:\\Games\\YAYL\\Arknights_EN",
    );
    await expect(chooseInstallFolder("E:\\Games\\YAYL\\Arknights_EN")).resolves.toBe(
      "C:\\Games\\YAYL\\Arknights_EN",
    );
    await expect(chooseInstallFolder("C:\\Games\\YAYL\\Arknights_EN")).resolves.toBe(
      "D:\\Games\\YAYL\\Arknights_EN",
    );
  });

  it("serves fixture download sizes and rejects unknown profiles", async () => {
    await expect(fetchDownloadBytes("arknights")).resolves.toBe(MOCK_SERVERS.arknights.size);
    await expect(fetchDownloadBytes("stella")).resolves.toBe(MOCK_SERVERS.stella.size);
    await expect(fetchDownloadBytes("unknown")).rejects.toThrow("unknown server: unknown");
  });

  it("describes every profile and its local version", async () => {
    const profiles = await gameProfiles();

    expect(profiles.base).toBe(MOCK_BASE);
    expect(profiles.games).toHaveLength(SERVER_LIST.length);
    expect(profiles.games.find((game) => game.id === "arknights")).toEqual({
      id: "arknights",
      installDir: SERVER_LIST.find((server) => server.id === "arknights")?.installDir,
      defaultRoot: MOCK_SERVERS.arknights.path,
    });

    const version = await gameVersion("stella");
    expect(version.local).toBe("2.0.0");
    expect(version.updateAvailable).toBe(false);
  });

  it("keeps the dev I/O counter moving", async () => {
    const first = await ioStats();
    const second = await ioStats();

    expect(second.read).toBeGreaterThan(first.read);
    expect(second.write).toBeGreaterThan(first.write);
  });
});
