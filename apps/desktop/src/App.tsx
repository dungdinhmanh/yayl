import type { CSSProperties } from "react";
import { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import ConfirmDialog from "./components/ConfirmDialog";
import DevBar from "./components/DevBar";
import InstallDialog from "./components/InstallDialog";
import Rail from "./components/Rail";
import SocialLinks from "./components/SocialLinks";
import { GAMES, type GameId, type GameState, SERVER_LIST, serverOf } from "./data";
import { useCustomBackground } from "./hooks/useCustomBackground";
import { liveFromSnapshot, useGameState } from "./hooks/useGameState";
import { useServerContent } from "./hooks/useServerContent";
import { useSettings } from "./hooks/useSettings";
import { useUpdateCheck } from "./hooks/useUpdateCheck";
import { I18N } from "./i18n";
import {
  type BackgroundFit,
  backgroundIsVideo,
  cancelDownload,
  createShortcut,
  defaultInstallRoot,
  discardDownload,
  downloadStatus,
  fetchPlaytime,
  forceQuitGame,
  type GameVersion,
  gameVersion,
  isTauri,
  launchGame,
  openInstallFolder,
  type PlaytimeEntry,
  repairGame,
  type Settings,
  saveInstallRoot,
  startDownload,
  verifyGame,
  windowClose,
  windowMinimize,
  windowToggleMaximize,
} from "./lib/ipc";
import Home from "./pages/Home";
import { queryGame, queryServer, queryState } from "./query";
import type { Notice } from "./types";

const SettingsPage = lazy(() => import("./pages/Settings"));

type View = "home" | "settings";

/* Tile is rendered as a repeating background div; video falls back to cover. */
function customObjectFit(fit: BackgroundFit): CSSProperties["objectFit"] {
  if (fit === "contain") return "contain";
  if (fit === "center") return "none";
  return "cover";
}

const GAME_IDS = Object.keys(GAMES) as GameId[];
const PROFILE_IDS = SERVER_LIST.map((server) => server.id);

function errorCode(error: unknown): string {
  if (typeof error === "object" && error !== null && "code" in error) {
    const code = (error as { code?: unknown }).code;
    if (typeof code === "string") return code;
  }
  return "unknown";
}

function initialActiveServers(): Record<GameId, string> {
  const active = {} as Record<GameId, string>;
  for (const id of GAME_IDS) active[id] = queryServer(id);
  return active;
}

function initialRoots(): Record<string, string> {
  const roots: Record<string, string> = {};
  for (const server of SERVER_LIST) roots[server.id] = "";
  return roots;
}

/* EN is the bundled sample; JP/KR start uninstalled so the install state is
   visible while reviewing the server switch. */
function initialStateMap(): Record<string, GameState> {
  const initial: Record<string, GameState> = {};
  for (const server of SERVER_LIST) {
    initial[server.id] = isTauri() ? "install" : server.region === "EN" ? "ready" : "install";
  }
  const fromQuery = queryState();
  if (fromQuery) initial[queryServer(queryGame())] = fromQuery;
  return initial;
}

function BootMark() {
  return (
    <span className="boot-mark">
      <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M8.4 5.2a1 1 0 0 1 1.52-.86l9.1 6.8a1 1 0 0 1 0 1.72l-9.1 6.8A1 1 0 0 1 8.4 18.8V5.2Z" />
      </svg>
    </span>
  );
}

export default function App() {
  const [gameId, setGameId] = useState<GameId>(queryGame);
  const [activeServers, setActiveServers] = useState<Record<GameId, string>>(initialActiveServers);
  const [serverId, setServerId] = useState<string>(() => queryServer(queryGame()));
  const [installOpen, setInstallOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [view, setView] = useState<View>("home");
  const [notice, setNotice] = useState<Notice | null>(null);

  const settingsApi = useSettings();
  const content = useServerContent(serverId, settingsApi.ready);
  const game = useGameState(
    PROFILE_IDS,
    { states: initialStateMap(), roots: initialRoots() },
    (event) => {
      content.setPlaytime(event.game, {
        seconds: event.totalSeconds,
        lastPlayed: event.lastPlayed,
      });
    },
  );

  const { settings, lang } = settingsApi;
  const state = game.states[serverId] ?? "install";

  const applySettings = (next: Settings) => {
    settingsApi.applySettings(next);
    game.applyRoots(next.installRoots);
  };

  const backgrounds = content.backgrounds;
  const { customSrc, customActive, custom, customFallback, customFailed } = useCustomBackground(
    settings,
    applySettings,
  );

  // Load settings before the first paint; download state can arrive later.
  const bootstrapped = useRef(false);
  useEffect(() => {
    if (!settingsApi.ready || bootstrapped.current) return;
    bootstrapped.current = true;
    let active = true;

    void (async () => {
      if (!isTauri()) {
        /* Browser-lab samples are a separate chunk, never loaded in the app. */
        const { MOCK_GAMES, MOCK_SERVERS } = await import("./fixtures");
        if (!active) return;
        content.setSamples(MOCK_GAMES);
        const nextRoots: Record<string, string> = {};
        for (const profile of SERVER_LIST) {
          nextRoots[profile.id] =
            settings.installRoots[profile.id] || MOCK_SERVERS[profile.id]?.path || "";
        }
        game.mergeRoots(nextRoots);
        return;
      }

      const nextRoots: Record<string, string> = {};
      const nextStates: Partial<Record<string, GameState>> = {};
      const nextLive: Partial<Record<string, ReturnType<typeof liveFromSnapshot>>> = {};
      const nextVersions: Partial<Record<string, GameVersion>> = {};

      await Promise.all(
        PROFILE_IDS.map(async (id) => {
          try {
            const root = settings.installRoots[id] || (await defaultInstallRoot(id));
            nextRoots[id] = root;
            const snapshot = await downloadStatus(id, root);
            if (!snapshot) return;
            const liveView = liveFromSnapshot(snapshot);
            nextLive[id] = liveView;
            let nextState = liveView.state;
            if (nextState === "ready") {
              try {
                const info = await gameVersion(id);
                nextVersions[id] = info;
                if (info.updateAvailable) nextState = "update";
              } catch (error) {
                console.error(`[YAYL] cannot check ${id} version`, error);
              }
            }
            nextStates[id] = nextState;
          } catch (error) {
            // Do not invent a folder when the backend cannot resolve one.
            nextRoots[id] = "";
            console.error(`[YAYL] cannot load ${id} status`, error);
          }
        }),
      );

      const nextPlaytimes: Partial<Record<string, PlaytimeEntry>> = {};
      await Promise.all(
        PROFILE_IDS.map(async (id) => {
          try {
            const entry = await fetchPlaytime(id);
            if (entry) nextPlaytimes[id] = entry;
          } catch (error) {
            console.error(`[YAYL] cannot load ${id} playtime`, error);
          }
        }),
      );

      if (!active) return;
      game.hydrate({
        roots: nextRoots,
        states: nextStates as Record<string, GameState>,
        live: nextLive,
        versions: nextVersions,
      });
      content.hydrate({ playtimes: nextPlaytimes });
      const forced = queryState();
      if (forced) game.setState(queryServer(queryGame()), forced);
    })().catch((error: unknown) => {
      console.error("[YAYL] bootstrap failed", error);
    });

    return () => {
      active = false;
    };
  }, [settingsApi.ready]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 4200);
    return () => window.clearTimeout(timer);
  }, [notice]);

  // Layout effect so the root attributes are in place before paint.
  useLayoutEffect(() => {
    document.body.dataset.game = gameId;
    document.body.dataset.state = state;
    document.body.dataset.layout = "rail";
    document.body.dataset.page = view === "settings" ? "settings" : "home";
    document.body.dataset.background = settings.background;
    document.documentElement.lang = lang;
    document.documentElement.dataset.motion = settings.reducedMotion ? "off" : "on";
  }, [gameId, state, lang, view, settings.background, settings.reducedMotion]);

  const t = useMemo(() => {
    const dict = I18N[lang] ?? I18N.vi;
    return (key: string, vars?: Record<string, string | number>) => {
      let value = dict[key] ?? I18N.vi[key] ?? key;
      if (vars) {
        for (const [name, replacement] of Object.entries(vars)) {
          value = value.split(`{${name}}`).join(String(replacement));
        }
      }
      return value;
    };
  }, [lang]);

  const checkUpdate = useUpdateCheck(serverId, t, game.setVersion, setNotice);

  const setState = (next: GameState) => {
    game.setState(serverId, next);
  };

  const rememberRoot = (id: string, path: string) => {
    game.setRoot(id, path);
    settingsApi.setSettings((current) => ({
      ...current,
      installRoots: { ...current.installRoots, [id]: path },
    }));
  };

  const selectGame = (id: GameId) => {
    setGameId(id);
    setServerId(activeServers[id]);
    setView("home");
  };

  const switchServer = (id: string) => {
    const target = serverOf(id);
    if (!target) return;
    setActiveServers((current) => ({ ...current, [target.gameId]: id }));
    setServerId(id);
    setGameId(target.gameId);
  };

  const addShortcut = () => {
    void createShortcut(serverId)
      .then((result) => {
        setNotice(
          result.created
            ? {
                title: t("home.toast.shortcut.created.title"),
                text: t("home.toast.shortcut.created.text", { path: result.path }),
              }
            : {
                title: t("home.toast.shortcut.exists.title"),
                text: t("home.toast.shortcut.exists.text", { path: result.path }),
              },
        );
      })
      .catch(() => {
        setNotice({
          title: t("home.toast.shortcut.failed.title"),
          text: t("home.toast.shortcut.failed.text"),
          error: true,
        });
      });
  };

  const forceQuit = () => {
    void forceQuitGame(serverId)
      .then(() => {
        setState("ready");
        setNotice({
          title: t("home.toast.forceQuit.title"),
          text: t("home.toast.forceQuit.text"),
        });
      })
      .catch(() => {
        setNotice({
          title: t("home.toast.forceQuit.failed.title"),
          text: t("home.toast.forceQuit.failed.text"),
          error: true,
        });
      });
  };

  const locate = () => {
    void openInstallFolder(serverId, game.roots[serverId]).catch((error: unknown) => {
      console.error("[YAYL] cannot open install folder", error);
    });
  };

  const play = () => {
    if (!isTauri()) {
      // The lab has no game process; show the running state for a moment.
      setState("running");
      window.setTimeout(() => setState("ready"), 4000);
      return;
    }
    game.clearError(serverId);
    void launchGame(serverId)
      .then((started) => {
        if (started) setState("running");
      })
      .catch((error: unknown) => {
        console.error("[YAYL] cannot launch game", error);
        game.setError(serverId, errorCode(error));
      });
  };

  const check = (repair: boolean) => {
    const id = serverId;
    game.setState(id, "verifying");
    game.clearError(id);

    const action = repair ? repairGame : verifyGame;
    void action(id, game.roots[id])
      .then((report) => {
        if (!report) {
          // The lab has no verifier.
          window.setTimeout(() => game.setState(id, "ready"), 1200);
          return;
        }
        if (report.issues.length > 0) {
          game.setError(id, "checksum");
          game.setState(id, "error");
        } else {
          game.setState(id, "ready");
        }
      })
      .catch((error: unknown) => {
        console.error("[YAYL] cannot check install", error);
        game.setError(id, errorCode(error));
        game.setState(id, "error");
      });
  };

  const retry = () => {
    // Offline retries the network; "play anyway" launches the installed build.
    if (state === "offline") check(false);
    else play();
  };

  const confirmInstall = async (path: string) => {
    setInstallOpen(false);
    rememberRoot(serverId, path);
    game.clearError(serverId);
    game.setState(serverId, "downloading");

    try {
      await saveInstallRoot(serverId, path);
      await startDownload(serverId, path);
    } catch (error) {
      game.setState(serverId, "error");
      game.setError(serverId, errorCode(error));
    }
  };

  const discard = async () => {
    setCancelOpen(false);
    try {
      await discardDownload(serverId, game.roots[serverId]);
      game.clearLive(serverId);
      game.clearError(serverId);
      game.setState(serverId, "install");
    } catch (error) {
      game.setState(serverId, "error");
      game.setError(serverId, errorCode(error));
    }
  };

  const pause = async () => {
    // Discarding resume state is destructive, so ask before doing it.
    if (state === "paused") {
      setCancelOpen(true);
      return;
    }

    game.setState(serverId, "paused");
    try {
      await cancelDownload(serverId);
    } catch (error) {
      game.setState(serverId, "error");
      game.setError(serverId, errorCode(error));
    }
  };

  const resume = async () => {
    game.setState(serverId, "downloading");
    try {
      await startDownload(serverId, game.roots[serverId]);
    } catch (error) {
      game.setState(serverId, "error");
      game.setError(serverId, errorCode(error));
    }
  };

  const artSrc = backgrounds[serverId] || `/art/${gameId}.png`;

  return (
    <div
      className="app"
      style={
        {
          "--bg-blur": custom ? `${settings.backgroundBlur}px` : "0px",
          "--bg-noise": custom ? String(settings.backgroundNoise / 100) : "0",
        } as CSSProperties
      }
    >
      <div className="backdrop">
        {settings.background === "custom" && customSrc ? (
          <div
            className="backdrop-custom"
            style={{ "--bg-opacity": String(settings.backgroundOpacity / 100) } as CSSProperties}
          >
            {backgroundIsVideo(customActive ?? "") ? (
              <video
                className="backdrop-art backdrop-media"
                key={customSrc}
                src={customSrc}
                autoPlay
                muted={settings.backgroundMuted}
                loop={settings.backgroundLoop}
                playsInline
                style={{
                  objectFit: customObjectFit(settings.backgroundFit),
                  objectPosition: "center",
                }}
                onError={customFailed}
              />
            ) : settings.backgroundFit === "tile" ? (
              <div
                className="backdrop-art backdrop-media backdrop-tile"
                key={customSrc}
                style={{ backgroundImage: `url("${customSrc}")` }}
              />
            ) : (
              <img
                className="backdrop-art backdrop-media"
                key={customSrc}
                src={customSrc}
                alt=""
                style={{
                  objectFit: customObjectFit(settings.backgroundFit),
                  objectPosition: "center",
                }}
                onError={customFailed}
              />
            )}
          </div>
        ) : (
          <>
            <div
              className="backdrop-blur"
              aria-hidden="true"
              style={{ backgroundImage: `url("${artSrc}")` }}
            />
            <img
              className="backdrop-art"
              data-active-art
              key={`${serverId}:${backgrounds[serverId] ?? "art"}`}
              src={artSrc}
              alt=""
              onError={(event) => {
                if (backgrounds[serverId]) {
                  // A verified cache file can still disappear; fall back once.
                  content.setBackground(serverId, null);
                  return;
                }
                event.currentTarget.classList.add("is-missing");
              }}
            />
          </>
        )}
        <div className="backdrop-scrim" />
        <div className="backdrop-grain" />
      </div>

      <header
        className="titlebar"
        data-tauri-drag-region
        onDoubleClick={(event) => {
          if (event.target === event.currentTarget) void windowToggleMaximize();
        }}
      >
        <div className="brand" data-tauri-drag-region>
          <span className="brand-mark" data-tauri-drag-region>
            <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M8.4 5.2a1 1 0 0 1 1.52-.86l9.1 6.8a1 1 0 0 1 0 1.72l-9.1 6.8A1 1 0 0 1 8.4 18.8V5.2Z" />
            </svg>
          </span>
          <div className="brand-name" data-tauri-drag-region>
            YAYL
          </div>
        </div>
        <div className="window-controls">
          <button
            className="win-btn"
            type="button"
            aria-label={t("window.minimize")}
            onClick={() => void windowMinimize()}
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
            >
              <path d="M5 12h14" />
            </svg>
          </button>
          <button
            className="win-btn"
            type="button"
            aria-label={t("window.maximize")}
            onClick={() => void windowToggleMaximize()}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <rect x="5" y="5" width="14" height="14" rx="2" />
            </svg>
          </button>
          <button
            className="win-btn is-close"
            type="button"
            aria-label={t("window.close")}
            onClick={() => void windowClose()}
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
            >
              <path d="m6 6 12 12M18 6 6 18" />
            </svg>
          </button>
        </div>
      </header>

      {view === "home" && <SocialLinks links={content.social[serverId] ?? []} t={t} />}

      {!settingsApi.booted ? (
        <div className="boot-screen" aria-busy="true">
          <BootMark />
        </div>
      ) : (
        <div className="shell">
          <Rail
            gameId={gameId}
            view={view}
            activeServers={activeServers}
            states={game.states}
            progress={Object.fromEntries(
              PROFILE_IDS.map((id) => [id, game.live[id]?.progress ?? 0]),
            )}
            t={t}
            onSelect={selectGame}
            onNavigate={setView}
          />
          <main className="main">
            <div className="main-scroll">
              {view === "settings" ? (
                <Suspense
                  fallback={
                    <div className="boot-screen" aria-busy="true">
                      <BootMark />
                    </div>
                  }
                >
                  <SettingsPage
                    serverId={serverId}
                    gameId={gameId}
                    settings={settings}
                    roots={game.roots}
                    states={game.states}
                    t={t}
                    backgroundFallback={customFallback}
                    onSettings={applySettings}
                    onLang={settingsApi.setLang}
                    onRoot={rememberRoot}
                  />
                </Suspense>
              ) : (
                <Home
                  gameId={gameId}
                  serverId={serverId}
                  state={state}
                  lang={lang}
                  t={t}
                  sample={content.samples[gameId]}
                  installRoot={game.roots[serverId]}
                  progress={game.live[serverId]?.progress ?? null}
                  download={
                    game.live[serverId]
                      ? {
                          speed: game.live[serverId].speed,
                          done: game.live[serverId].bytesDone,
                          total: game.live[serverId].bytesTotal,
                        }
                      : null
                  }
                  errorCode={game.errors[serverId] ?? null}
                  playtime={content.playtimes[serverId]}
                  news={content.news[serverId]}
                  updateRequired={game.versions[serverId]?.updateRequired ?? false}
                  onInstall={() => setInstallOpen(true)}
                  onLocate={locate}
                  onResume={() => void resume()}
                  onPause={() => void pause()}
                  onMinimize={() => void windowMinimize()}
                  onPlay={play}
                  onVerify={() => check(false)}
                  onRepair={() => check(true)}
                  onRetry={retry}
                  onSettings={() => setView("settings")}
                  states={game.states}
                  onSelectServer={switchServer}
                  onCheckUpdate={checkUpdate}
                  onCreateShortcut={addShortcut}
                  onForceQuit={forceQuit}
                />
              )}
            </div>
          </main>
        </div>
      )}

      {(import.meta.env.DEV || !isTauri()) && (
        <DevBar
          gameId={gameId}
          state={state}
          lang={lang}
          onGame={selectGame}
          onState={setState}
          onLang={settingsApi.setLang}
        />
      )}

      {installOpen && (
        <InstallDialog
          profileId={serverId}
          game={GAMES[gameId]}
          initialPath={game.roots[serverId]}
          t={t}
          onClose={() => setInstallOpen(false)}
          onConfirm={(path) => void confirmInstall(path)}
        />
      )}

      {cancelOpen && (
        <ConfirmDialog
          title={t("home.cancel.title")}
          body={t("home.cancel.body")}
          detail={game.roots[serverId]}
          confirmLabel={t("home.cancel.confirm")}
          cancelLabel={t("common.back")}
          danger
          onConfirm={() => void discard()}
          onCancel={() => setCancelOpen(false)}
        />
      )}

      {notice && (
        <div className="toast-stack" role="status" aria-live="polite">
          <div className={"toast" + (notice.error ? " is-error" : "")}>
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <path d="m5 12 4.5 4.5L19 7" />
            </svg>
            <div>
              <div className="toast-title">{notice.title}</div>
              <div className="toast-text">{notice.text}</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
