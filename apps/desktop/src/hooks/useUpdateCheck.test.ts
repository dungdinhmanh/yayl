import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useUpdateCheck } from "./useUpdateCheck";

const api = vi.hoisted(() => ({ gameVersion: vi.fn() }));

vi.mock("../lib/ipc", () => api);

const t = (key: string, vars?: Record<string, string | number>) =>
  vars?.version ? `${key}:${vars.version}` : key;

describe("useUpdateCheck", () => {
  beforeEach(() => {
    api.gameVersion.mockReset();
  });

  it("reports an available update and forwards the version", async () => {
    const info = {
      local: "1.0.0",
      latest: "2.0.0",
      minimum: null,
      updateAvailable: true,
      updateRequired: false,
    };
    api.gameVersion.mockResolvedValue(info);
    const onVersion = vi.fn();
    const notify = vi.fn();

    const { result } = renderHook(() => useUpdateCheck("arknights", t, onVersion, notify));
    result.current();

    await waitFor(() => expect(notify).toHaveBeenCalled());
    expect(api.gameVersion).toHaveBeenCalledWith("arknights");
    expect(onVersion).toHaveBeenCalledWith("arknights", info);
    expect(notify).toHaveBeenCalledWith({
      title: "home.toast.update.available.title",
      text: "home.toast.update.available.text:2.0.0",
    });
  });

  it("reports that the game is current", async () => {
    api.gameVersion.mockResolvedValue({
      local: "2.0.0",
      latest: "2.0.0",
      minimum: null,
      updateAvailable: false,
      updateRequired: false,
    });
    const notify = vi.fn();

    const { result } = renderHook(() => useUpdateCheck("stella", t, vi.fn(), notify));
    result.current();

    await waitFor(() =>
      expect(notify).toHaveBeenCalledWith({
        title: "home.toast.update.current.title",
        text: "home.toast.update.current.text",
      }),
    );
  });

  it("reports a failed check without updating the version", async () => {
    api.gameVersion.mockRejectedValue(new Error("offline"));
    const onVersion = vi.fn();
    const notify = vi.fn();

    const { result } = renderHook(() => useUpdateCheck("stella", t, onVersion, notify));
    result.current();

    await waitFor(() =>
      expect(notify).toHaveBeenCalledWith({
        title: "home.toast.update.failed.title",
        text: "home.toast.update.failed.text",
        error: true,
      }),
    );
    expect(onVersion).not.toHaveBeenCalled();
  });
});
