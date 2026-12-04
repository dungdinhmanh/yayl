import { beforeEach, describe, expect, it, vi } from "vitest";

const mock = vi.hoisted(() => ({
  fetchDownloadBytes: vi.fn(),
  fetchDiskSpace: vi.fn(),
}));

vi.mock("./ipc.mock", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./ipc.mock")>();
  return {
    ...actual,
    fetchDownloadBytes: mock.fetchDownloadBytes,
    fetchDiskSpace: mock.fetchDiskSpace,
  };
});

import { planInstall } from "./ipc";

describe("planInstall", () => {
  beforeEach(() => {
    mock.fetchDownloadBytes.mockReset();
    mock.fetchDiskSpace.mockReset();
  });

  it("marks a plan with enough room as ready", async () => {
    mock.fetchDownloadBytes.mockResolvedValue(100 * 1024 ** 3);
    mock.fetchDiskSpace.mockResolvedValue({
      freeBytes: 500 * 1024 ** 3,
      totalBytes: 1000 * 1024 ** 3,
    });

    const plan = await planInstall("stella", "E:\\Games\\YAYL\\StellaSora_EN");

    expect(plan.drive).toBe("E:");
    expect(plan.downloadBytes).toBe(plan.installBytes);
    expect(plan.missingBytes).toBe(0);
    expect(plan.enoughSpace).toBe(true);
  });

  it("reports the missing bytes when the disk is too small", async () => {
    mock.fetchDownloadBytes.mockResolvedValue(600);
    mock.fetchDiskSpace.mockResolvedValue({ freeBytes: 500, totalBytes: 1000 });

    const plan = await planInstall("arknights", "C:\\Games\\YAYL\\Arknights_EN");

    expect(plan.enoughSpace).toBe(false);
    expect(plan.missingBytes).toBe(100);
    expect(plan.drive).toBe("C:");
  });

  it("falls back to the D drive label for a path without a drive", async () => {
    mock.fetchDownloadBytes.mockResolvedValue(1);
    mock.fetchDiskSpace.mockResolvedValue({ freeBytes: 2, totalBytes: 4 });

    const plan = await planInstall("stella", "/opt/games/stella");

    expect(plan.drive).toBe("D:");
    expect(plan.path).toBe("/opt/games/stella");
  });
});
