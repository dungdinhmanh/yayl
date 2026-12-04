import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { DownloadProgress, DownloadSnapshot, GameExitEvent, GameVersion } from "../lib/ipc";
import {
  type GameStateStore,
  gameStateReducer,
  type LiveDownload,
  liveFromProgress,
  liveFromSnapshot,
  percentOf,
  stateFromPhase,
  stateFromSnapshot,
  useGameState,
} from "./useGameState";

const bridge = vi.hoisted(() => ({
  progress: undefined as ((progress: DownloadProgress) => void) | undefined,
  exit: undefined as ((event: GameExitEvent) => void) | undefined,
  version: vi.fn(
    async (): Promise<GameVersion> => ({
      local: "1.0.0",
      latest: "1.0.0",
      minimum: null,
      updateAvailable: false,
      updateRequired: false,
    }),
  ),
}));

vi.mock("../lib/ipc", () => ({
  gameVersion: bridge.version,
  onDownloadProgress: vi.fn(async (handler: (progress: DownloadProgress) => void) => {
    bridge.progress = handler;
    return () => {
      bridge.progress = undefined;
    };
  }),
  onGameExit: vi.fn(async (handler: (event: GameExitEvent) => void) => {
    bridge.exit = handler;
    return () => {
      bridge.exit = undefined;
    };
  }),
}));

const emptyStore = (): GameStateStore => ({
  states: {},
  roots: {},
  live: {},
  errors: {},
  versions: {},
});

const snapshot = (patch: Partial<DownloadSnapshot> = {}): DownloadSnapshot => ({
  game: "arknights",
  version: "1.0.0",
  state: "running",
  filesDone: 1,
  filesTotal: 2,
  bytesDone: 50,
  bytesTotal: 100,
  installed: false,
  resumable: true,
  active: true,
  ...patch,
});

const view = (patch: Partial<LiveDownload> = {}): LiveDownload => ({
  state: "downloading",
  progress: 25,
  bytesDone: 25,
  bytesTotal: 100,
  speed: 1024,
  filesDone: 1,
  filesTotal: 4,
  version: "1.0.0",
  ...patch,
});

describe("gameStateReducer", () => {
  it("merges a hydrate patch without dropping other keys", () => {
    const state = gameStateReducer(emptyStore(), {
      type: "hydrate",
      patch: {
        states: { arknights: "ready" },
        roots: { arknights: "D:\\Games" },
        errors: { arknights: "disk_full" },
      },
    });

    expect(state.states).toEqual({ arknights: "ready" });
    expect(state.roots).toEqual({ arknights: "D:\\Games" });
    expect(state.errors).toEqual({ arknights: "disk_full" });
    expect(state.live).toEqual({});
    expect(state.versions).toEqual({});
  });

  it("sets state, root, version, and error per profile", () => {
    let state = gameStateReducer(emptyStore(), {
      type: "setState",
      id: "arknights",
      value: "update",
    });
    state = gameStateReducer(state, { type: "setRoot", id: "arknights", path: "E:\\Games" });
    state = gameStateReducer(state, {
      type: "setVersion",
      id: "arknights",
      info: {
        local: "1.0.0",
        latest: "1.1.0",
        minimum: null,
        updateAvailable: true,
        updateRequired: false,
      },
    });
    state = gameStateReducer(state, { type: "setError", id: "arknights", code: "network" });

    expect(state.states.arknights).toBe("update");
    expect(state.roots.arknights).toBe("E:\\Games");
    expect(state.versions.arknights?.latest).toBe("1.1.0");
    expect(state.errors.arknights).toBe("network");
  });

  it("applyRoots skips empty and unchanged paths without a new store", () => {
    const before: GameStateStore = {
      ...emptyStore(),
      roots: { arknights: "D:\\Games", stella: "" },
    };

    const unchanged = gameStateReducer(before, {
      type: "applyRoots",
      patch: { arknights: "D:\\Games", stella: "" },
    });
    expect(unchanged).toBe(before);

    const changed = gameStateReducer(before, {
      type: "applyRoots",
      patch: { arknights: "E:\\Games", stella: "F:\\Games" },
    });
    expect(changed.roots).toEqual({ arknights: "E:\\Games", stella: "F:\\Games" });
  });

  it("progress stores the live view, follows its state, and clears/keeps the error", () => {
    let state = gameStateReducer(emptyStore(), {
      type: "setError",
      id: "arknights",
      code: "network",
    });
    state = gameStateReducer(state, {
      type: "progress",
      id: "arknights",
      view: view({ state: "downloading" }),
    });

    expect(state.states.arknights).toBe("downloading");
    expect(state.live.arknights?.progress).toBe(25);
    expect(state.errors.arknights).toBeUndefined();

    state = gameStateReducer(state, {
      type: "progress",
      id: "arknights",
      view: view({ state: "error" }),
      code: "timeout",
    });
    expect(state.errors.arknights).toBe("timeout");

    state = gameStateReducer(state, { type: "clearLive", id: "arknights" });
    expect(state.live.arknights).toBeUndefined();
  });

  it("markUpdate only upgrades a ready profile", () => {
    const ready = gameStateReducer(emptyStore(), {
      type: "setState",
      id: "arknights",
      value: "ready",
    });
    const updated = gameStateReducer(ready, {
      type: "markUpdate",
      id: "arknights",
      available: true,
    });
    expect(updated.states.arknights).toBe("update");

    const noUpdate = gameStateReducer(ready, {
      type: "markUpdate",
      id: "arknights",
      available: false,
    });
    expect(noUpdate).toBe(ready);

    const downloading = gameStateReducer(emptyStore(), {
      type: "setState",
      id: "arknights",
      value: "downloading",
    });
    expect(
      gameStateReducer(downloading, { type: "markUpdate", id: "arknights", available: true }),
    ).toBe(downloading);
  });
});

describe("game state helpers", () => {
  it("clamps percentages", () => {
    expect(percentOf(0, 0)).toBe(0);
    expect(percentOf(-5, 100)).toBe(0);
    expect(percentOf(50, 100)).toBe(50);
    expect(percentOf(150, 100)).toBe(100);
  });

  it("maps snapshots to launcher states", () => {
    expect(stateFromSnapshot(snapshot({ installed: true }))).toBe("ready");
    expect(stateFromSnapshot(snapshot({ state: "completed" }))).toBe("ready");
    expect(stateFromSnapshot(snapshot({ state: "paused" }))).toBe("paused");
    expect(stateFromSnapshot(snapshot({ state: "failed" }))).toBe("error");
    expect(stateFromSnapshot(snapshot({ state: "verifying", active: true }))).toBe("verifying");
    expect(stateFromSnapshot(snapshot({ state: "verifying", active: false }))).toBe("paused");
    expect(stateFromSnapshot(snapshot({ state: "running", active: false }))).toBe("paused");
    expect(stateFromSnapshot(snapshot({ state: "pending", bytesDone: 1 }))).toBe("paused");
    expect(stateFromSnapshot(snapshot({ state: "pending", bytesDone: 0 }))).toBe("install");
  });

  it("maps phases and builds live views", () => {
    expect(stateFromPhase("preparing")).toBe("downloading");
    expect(stateFromPhase("downloading")).toBe("downloading");
    expect(stateFromPhase("committing")).toBe("downloading");
    expect(stateFromPhase("verifying")).toBe("verifying");
    expect(stateFromPhase("done")).toBe("ready");
    expect(stateFromPhase("paused")).toBe("paused");
    expect(stateFromPhase("failed")).toBe("error");

    const fromSnapshot = liveFromSnapshot(snapshot());
    expect(fromSnapshot.progress).toBe(50);
    expect(fromSnapshot.state).toBe("downloading");

    const fromProgress = liveFromProgress({
      game: "arknights",
      phase: "verifying",
      downloaded: 90,
      downloadTotal: 100,
      installed: 10,
      installTotal: 10,
      bytesPerSec: 2048,
      filesDone: 9,
      filesTotal: 10,
      code: null,
      detail: null,
    });
    expect(fromProgress).toMatchObject({
      state: "verifying",
      progress: 90,
      speed: 2048,
      filesDone: 9,
      filesTotal: 10,
    });
  });
});

describe("useGameState", () => {
  const ids = ["arknights"];
  const initial = { states: { arknights: "ready" as const }, roots: { arknights: "D:\\Games" } };

  it("applies download events and refreshes the version after done", async () => {
    const { result, unmount } = renderHook(() => useGameState(ids, initial));
    await waitFor(() => expect(bridge.progress).toBeTypeOf("function"));

    act(() => {
      bridge.progress?.({
        game: "arknights",
        phase: "downloading",
        downloaded: 25,
        downloadTotal: 100,
        installed: 0,
        installTotal: 100,
        bytesPerSec: 1024,
        filesDone: 1,
        filesTotal: 4,
        code: null,
        detail: null,
      });
    });

    expect(result.current.states.arknights).toBe("downloading");
    expect(result.current.live.arknights?.progress).toBe(25);

    act(() => {
      bridge.progress?.({
        game: "arknights",
        phase: "done",
        downloaded: 100,
        downloadTotal: 100,
        installed: 100,
        installTotal: 100,
        bytesPerSec: 1024,
        filesDone: 4,
        filesTotal: 4,
        code: null,
        detail: null,
      });
    });

    await waitFor(() => expect(bridge.version).toHaveBeenCalledWith("arknights"));
    await waitFor(() => expect(result.current.versions.arknights?.local).toBe("1.0.0"));
    expect(result.current.states.arknights).toBe("ready");

    unmount();
    expect(bridge.progress).toBeUndefined();
  });

  it("ignores other profiles and reports exits", async () => {
    const onExit = vi.fn();
    const { result } = renderHook(() => useGameState(ids, initial, onExit));
    await waitFor(() => expect(bridge.exit).toBeTypeOf("function"));

    act(() => {
      bridge.exit?.({ game: "stella", totalSeconds: 60, lastPlayed: 1 });
    });
    expect(onExit).not.toHaveBeenCalled();

    act(() => {
      bridge.exit?.({ game: "arknights", totalSeconds: 120, lastPlayed: 2 });
    });
    expect(onExit).toHaveBeenCalledWith({ game: "arknights", totalSeconds: 120, lastPlayed: 2 });
    expect(result.current.states.arknights).toBe("ready");
  });
});
