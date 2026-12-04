import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { defaultSettings } from "../lib/ipc";
import { useSettings } from "./useSettings";

describe("useSettings", () => {
  it("loads persisted settings, defaults to Vietnamese, and applies language changes", async () => {
    const { result } = renderHook(() => useSettings());

    expect(result.current.ready).toBe(false);
    expect(result.current.booted).toBe(true);

    await waitFor(() => expect(result.current.ready).toBe(true));
    expect(result.current.settings).toEqual(defaultSettings());
    expect(result.current.lang).toBe("vi");

    act(() => {
      result.current.applySettings({ ...defaultSettings(), language: "en" });
    });
    expect(result.current.lang).toBe("en");

    act(() => {
      result.current.applySettings({ ...defaultSettings(), language: null });
    });
    expect(result.current.lang).toBe("en");
  });
});
