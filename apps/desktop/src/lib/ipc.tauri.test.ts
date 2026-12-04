import { beforeEach, describe, expect, it, vi } from "vitest";

const call = vi.hoisted(() => vi.fn());

vi.mock("@tauri-apps/api/core", () => ({ invoke: call }));

import * as tauri from "./ipc.tauri";

describe("ipc.tauri", () => {
  beforeEach(() => {
    call.mockReset();
  });

  it("maps settings commands to the invoke surface", async () => {
    call.mockResolvedValue({ installRoots: {} });

    await tauri.loadSettings();
    expect(call).toHaveBeenLastCalledWith("load_settings", undefined);

    await tauri.saveInstallRoot("stella", "E:\\Games\\YAYL");
    expect(call).toHaveBeenLastCalledWith("save_install_root", {
      game: "stella",
      path: "E:\\Games\\YAYL",
    });

    await tauri.setLanguage("en");
    expect(call).toHaveBeenLastCalledWith("set_language", { language: "en" });

    await tauri.saveWindowBehavior(false);
    expect(call).toHaveBeenLastCalledWith("save_window_behavior", { closeToTray: false });
  });

  it("caches a profile's download size", async () => {
    call.mockResolvedValue(123);

    await expect(tauri.fetchDownloadBytes("cache-test")).resolves.toBe(123);
    await expect(tauri.fetchDownloadBytes("cache-test")).resolves.toBe(123);
    expect(call).toHaveBeenCalledTimes(1);
  });

  it("validates a disk path before invoking", async () => {
    await expect(tauri.fetchDiskSpace("   ")).rejects.toThrow("empty install path");
    expect(call).not.toHaveBeenCalled();

    call.mockResolvedValue({ freeBytes: 1, totalBytes: 2 });
    await expect(tauri.fetchDiskSpace("E:\\")).resolves.toEqual({
      freeBytes: 1,
      totalBytes: 2,
    });
    expect(call).toHaveBeenLastCalledWith("disk_space", { path: "E:\\" });
  });

  it("wraps the download commands and skips an empty status path", async () => {
    call.mockResolvedValue(undefined);

    await expect(tauri.startDownload("stella", "E:\\Games")).resolves.toBe(true);
    expect(call).toHaveBeenLastCalledWith("start_download", {
      game: "stella",
      path: "E:\\Games",
    });

    await tauri.cancelDownload("stella");
    expect(call).toHaveBeenLastCalledWith("cancel_download", { game: "stella" });

    await expect(tauri.downloadStatus("stella", "  ")).resolves.toBeNull();
    expect(call).toHaveBeenCalledTimes(2);
  });
});
