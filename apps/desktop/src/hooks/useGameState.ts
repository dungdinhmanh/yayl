import { useCallback, useEffect, useReducer, useRef } from "react";
import type { GameState } from "../data";
import {
  type DownloadProgress,
  type DownloadSnapshot,
  type GameExitEvent,
  type GameVersion,
  gameVersion,
  onDownloadProgress,
  onGameExit,
} from "../lib/ipc";

export interface LiveDownload {
  state: GameState;
  progress: number;
  bytesDone: number;
  bytesTotal: number;
  speed: number;
  filesDone: number;
  filesTotal: number;
  version: string;
  code?: string;
}

export interface GameStateStore {
  states: Record<string, GameState>;
  roots: Record<string, string>;
  live: Partial<Record<string, LiveDownload>>;
  errors: Partial<Record<string, string>>;
  versions: Partial<Record<string, GameVersion>>;
}

type HydratePatch = Partial<GameStateStore>;

export type GameStateAction =
  | { type: "hydrate"; patch: HydratePatch }
  | { type: "setState"; id: string; value: GameState }
  | { type: "setRoot"; id: string; path: string }
  | { type: "mergeRoots"; patch: Record<string, string> }
  | { type: "applyRoots"; patch: Record<string, string> }
  | { type: "setVersion"; id: string; info: GameVersion }
  | { type: "setError"; id: string; code: string }
  | { type: "clearError"; id: string }
  | { type: "clearLive"; id: string }
  | { type: "progress"; id: string; view: LiveDownload; code?: string }
  | { type: "markUpdate"; id: string; available: boolean };

function replaceKey<T>(
  map: Partial<Record<string, T>>,
  id: string,
  value: T | undefined,
): Partial<Record<string, T>> {
  const next = { ...map };
  if (value === undefined) delete next[id];
  else next[id] = value;
  return next;
}

export function gameStateReducer(state: GameStateStore, action: GameStateAction): GameStateStore {
  switch (action.type) {
    case "hydrate": {
      const patch = action.patch;
      return {
        states: patch.states ? { ...state.states, ...patch.states } : state.states,
        roots: patch.roots ? { ...state.roots, ...patch.roots } : state.roots,
        live: patch.live ? { ...state.live, ...patch.live } : state.live,
        errors: patch.errors ? { ...state.errors, ...patch.errors } : state.errors,
        versions: patch.versions ? { ...state.versions, ...patch.versions } : state.versions,
      };
    }
    case "setState":
      return { ...state, states: { ...state.states, [action.id]: action.value } };
    case "setRoot":
      return { ...state, roots: { ...state.roots, [action.id]: action.path } };
    case "mergeRoots":
      return { ...state, roots: { ...state.roots, ...action.patch } };
    case "applyRoots": {
      let roots = state.roots;
      for (const [id, path] of Object.entries(action.patch)) {
        if (!path || path === roots[id]) continue;
        if (roots === state.roots) roots = { ...state.roots };
        roots[id] = path;
      }
      return roots === state.roots ? state : { ...state, roots };
    }
    case "setVersion":
      return { ...state, versions: { ...state.versions, [action.id]: action.info } };
    case "setError":
      return { ...state, errors: { ...state.errors, [action.id]: action.code } };
    case "clearError":
      return { ...state, errors: replaceKey(state.errors, action.id, undefined) };
    case "clearLive":
      return { ...state, live: replaceKey(state.live, action.id, undefined) };
    case "progress":
      return {
        ...state,
        live: { ...state.live, [action.id]: action.view },
        states: { ...state.states, [action.id]: action.view.state },
        errors: action.code
          ? { ...state.errors, [action.id]: action.code }
          : replaceKey(state.errors, action.id, undefined),
      };
    case "markUpdate":
      return state.states[action.id] === "ready" && action.available
        ? { ...state, states: { ...state.states, [action.id]: "update" } }
        : state;
  }
}

export function percentOf(done: number, total: number): number {
  if (total <= 0) return 0;
  return Math.min(100, Math.max(0, (done / total) * 100));
}

export function stateFromSnapshot(snapshot: DownloadSnapshot): GameState {
  if (snapshot.installed || snapshot.state === "completed") return "ready";
  switch (snapshot.state) {
    case "paused":
      return "paused";
    case "failed":
      return "error";
    case "verifying":
      return snapshot.active ? "verifying" : "paused";
    case "running":
      return snapshot.active ? "downloading" : "paused";
    case "pending":
      return snapshot.bytesDone > 0 ? "paused" : "install";
  }
}

export function liveFromSnapshot(snapshot: DownloadSnapshot): LiveDownload {
  return {
    state: stateFromSnapshot(snapshot),
    progress: percentOf(snapshot.bytesDone, snapshot.bytesTotal),
    bytesDone: snapshot.bytesDone,
    bytesTotal: snapshot.bytesTotal,
    speed: 0,
    filesDone: snapshot.filesDone,
    filesTotal: snapshot.filesTotal,
    version: snapshot.version,
  };
}

export function stateFromPhase(phase: DownloadProgress["phase"]): GameState {
  switch (phase) {
    case "preparing":
    case "downloading":
    case "committing":
      return "downloading";
    case "verifying":
      return "verifying";
    case "done":
      return "ready";
    case "paused":
      return "paused";
    case "failed":
      return "error";
  }
}

export function liveFromProgress(progress: DownloadProgress): LiveDownload {
  return {
    state: stateFromPhase(progress.phase),
    progress: percentOf(progress.downloaded, progress.downloadTotal),
    bytesDone: progress.downloaded,
    bytesTotal: progress.downloadTotal,
    speed: progress.bytesPerSec,
    filesDone: progress.filesDone,
    filesTotal: progress.filesTotal,
    version: "",
    code: progress.code ?? undefined,
  };
}

interface InitialGameState {
  states: Record<string, GameState>;
  roots: Record<string, string>;
}

/* Per-profile install/download state plus the live backend events. */
export function useGameState(
  profileIds: readonly string[],
  initial: InitialGameState,
  onExit?: (event: GameExitEvent) => void,
) {
  const [store, dispatch] = useReducer(
    gameStateReducer,
    initial,
    (value): GameStateStore => ({
      states: value.states,
      roots: value.roots,
      live: {},
      errors: {},
      versions: {},
    }),
  );

  const onExitRef = useRef(onExit);
  onExitRef.current = onExit;

  useEffect(() => {
    let active = true;
    let unlisten: (() => void) | undefined;

    void onDownloadProgress((progress) => {
      const id = progress.game;
      if (!profileIds.includes(id)) return;

      dispatch({
        type: "progress",
        id,
        view: liveFromProgress(progress),
        code: progress.phase === "failed" ? (progress.code ?? undefined) : undefined,
      });

      if (progress.phase === "done") {
        void gameVersion(id)
          .then((info) => {
            dispatch({ type: "setVersion", id, info });
            dispatch({ type: "markUpdate", id, available: info.updateAvailable });
          })
          .catch((error: unknown) => {
            console.error(`[YAYL] cannot check ${id} version`, error);
          });
      }
    }).then((stop) => {
      if (active) unlisten = stop;
      else stop();
    });

    return () => {
      active = false;
      unlisten?.();
    };
  }, [profileIds]);

  useEffect(() => {
    let active = true;
    let unlisten: (() => void) | undefined;

    void onGameExit((event) => {
      const id = event.game;
      if (!profileIds.includes(id)) return;
      onExitRef.current?.(event);
      dispatch({ type: "setState", id, value: "ready" });
    }).then((stop) => {
      if (active) unlisten = stop;
      else stop();
    });

    return () => {
      active = false;
      unlisten?.();
    };
  }, [profileIds]);

  return {
    ...store,
    hydrate: useCallback((patch: HydratePatch) => dispatch({ type: "hydrate", patch }), []),
    setState: useCallback(
      (id: string, value: GameState) => dispatch({ type: "setState", id, value }),
      [],
    ),
    setRoot: useCallback((id: string, path: string) => dispatch({ type: "setRoot", id, path }), []),
    mergeRoots: useCallback(
      (patch: Record<string, string>) => dispatch({ type: "mergeRoots", patch }),
      [],
    ),
    applyRoots: useCallback(
      (patch: Record<string, string>) => dispatch({ type: "applyRoots", patch }),
      [],
    ),
    setVersion: useCallback(
      (id: string, info: GameVersion) => dispatch({ type: "setVersion", id, info }),
      [],
    ),
    setError: useCallback(
      (id: string, code: string) => dispatch({ type: "setError", id, code }),
      [],
    ),
    clearError: useCallback((id: string) => dispatch({ type: "clearError", id }), []),
    clearLive: useCallback((id: string) => dispatch({ type: "clearLive", id }), []),
  };
}
