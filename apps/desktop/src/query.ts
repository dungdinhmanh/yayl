/* URL query helpers for the browser lab and review links. */
import {
  GAMES,
  SERVERS,
  STATE_META,
  defaultServerId,
  type GameId,
  type GameState,
} from "./data";
import type { Lang } from "./types";

const QUERY = new URLSearchParams(window.location.search);

const GAME_IDS = Object.keys(GAMES) as GameId[];

export function queryGame(): GameId {
  const value = QUERY.get("game") as GameId | null;
  return value && GAME_IDS.includes(value) ? value : "arknights";
}

export function queryServer(gameId: GameId): string {
  const value = QUERY.get("server");
  if (value && SERVERS[gameId].some((server) => server.id === value)) return value;
  return defaultServerId(gameId);
}

export function queryState(): GameState | null {
  const value = QUERY.get("state") as GameState | null;
  return value && value in STATE_META ? (value as GameState) : null;
}

export function queryLang(): Lang {
  return QUERY.get("lang") === "en" ? "en" : "vi";
}
