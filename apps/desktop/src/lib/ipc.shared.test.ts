import { describe, expect, it } from "vitest";
import { defaultSettings, driveOf, fileUrl, formatBytes } from "./ipc.shared";

describe("ipc.shared", () => {
  it("formats bytes across units and rejects invalid input", () => {
    expect(formatBytes(0)).toBe("0 B");
    expect(formatBytes(1023)).toBe("1023 B");
    expect(formatBytes(1024)).toBe("1.00 KB");
    expect(formatBytes(1024 ** 2 * 2.5)).toBe("2.50 MB");
    expect(formatBytes(1024 ** 3 * 1.5)).toBe("1.50 GB");
    expect(formatBytes(-1)).toBe("—");
    expect(formatBytes(Number.NaN)).toBe("—");
    expect(formatBytes(Number.POSITIVE_INFINITY)).toBe("—");
  });

  it("derives a drive letter with a D fallback", () => {
    expect(driveOf("E:\\Games\\YAYL")).toBe("E:");
    expect(driveOf(" c:/games ")).toBe("C:");
    expect(driveOf("/home/user")).toBe("D:");
    expect(driveOf("")).toBe("D:");
  });

  it("builds file urls and a fresh default settings object", () => {
    expect(fileUrl("E:\\Games\\YAYL\\a.png")).toBe("file:///E:/Games/YAYL/a.png");

    const a = defaultSettings();
    const b = defaultSettings();
    expect(a).toEqual(b);
    expect(a).not.toBe(b);
    expect(a.installRoots).not.toBe(b.installRoots);
    expect(a.language).toBeNull();
  });
});
