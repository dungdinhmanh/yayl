import { useEffect, useRef, useState } from "react";
import { GAMES, SERVERS, type GameId, type GameState } from "../data";
import { fetchDownloadBytes, formatBytes } from "../lib/ipc";

interface Props {
  gameId: GameId;
  currentId: string;
  states: Record<string, GameState>;
  t: (key: string, vars?: Record<string, string | number>) => string;
  onSelect: (id: string) => void;
}

const CHECK =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 4.5 4.5L19 7"/></svg>';

/** Server switch docked above the Play button. */
export default function ServerPicker({ gameId, currentId, states, t, onSelect }: Props) {
  const servers = SERVERS[gameId];
  const [open, setOpen] = useState(false);
  const [sizes, setSizes] = useState<Record<string, number | null>>({});
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    setSizes({});
    void Promise.allSettled(
      servers.map(async (server) => {
        const bytes = await fetchDownloadBytes(server.id);
        if (active) setSizes((current) => ({ ...current, [server.id]: bytes }));
      })
    );
    return () => {
      active = false;
    };
  }, [servers]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    const onDown = (event: MouseEvent) => {
      if (!hostRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onDown);
    };
  }, [open]);

  const current = servers.find((server) => server.id === currentId) ?? servers[0];

  return (
    <div className="server-picker" ref={hostRef}>
      <button
        className="server-picker-toggle"
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={t("server.switch")}
        title={t("server.switch")}
        onClick={() => setOpen((value) => !value)}
      >
        <span>{current.region}</span>
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <path d="M5 7h14M5 12h14M5 17h14" />
        </svg>
      </button>
      {open && (
        <div className="server-picker-pop" role="dialog" aria-label={t("server.choose")}>
          <div className="server-picker-head">
            <div className="server-picker-title">{t("server.choose")}</div>
            <div className="server-picker-desc">{t("server.description")}</div>
          </div>
          <div className="server-picker-list">
            {servers.map((server) => {
              const selected = server.id === currentId;
              const installed = (states[server.id] ?? "install") !== "install";
              const size = sizes[server.id];
              return (
                <button
                  key={server.id}
                  className={"server-row" + (selected ? " is-current" : "")}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => {
                    setOpen(false);
                    onSelect(server.id);
                  }}
                >
                  <span className="server-region">{server.region}</span>
                  <span className="server-copy">
                    <span className="server-name">
                      {GAMES[gameId].name} {server.region}
                    </span>
                    <span className="server-meta">
                      <span>{t(installed ? "server.installed" : "server.notInstalled")}</span>
                      <span className="server-size">
                        {size === undefined
                          ? t("server.loading")
                          : size === null
                            ? "-"
                            : formatBytes(size)}
                      </span>
                    </span>
                  </span>
                  {selected && (
                    <span className="server-check" dangerouslySetInnerHTML={{ __html: CHECK }} />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
