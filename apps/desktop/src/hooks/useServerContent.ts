import { useCallback, useEffect, useReducer } from "react";
import type { GameId } from "../data";
import type { MockGame } from "../fixtures";
import {
  fetchBackground,
  fetchNews,
  fetchSocial,
  type NewsFeed,
  type PlaytimeEntry,
  type SocialLink,
} from "../lib/ipc";

export interface ServerContentStore {
  news: Partial<Record<string, NewsFeed | null>>;
  social: Partial<Record<string, SocialLink[]>>;
  backgrounds: Partial<Record<string, string | null>>;
  playtimes: Partial<Record<string, PlaytimeEntry>>;
  samples: Partial<Record<GameId, MockGame>>;
}

type HydratePatch = Partial<ServerContentStore>;

export type ServerContentAction =
  | { type: "hydrate"; patch: HydratePatch }
  | { type: "setNews"; id: string; feed: NewsFeed | null }
  | { type: "setSocial"; id: string; links: SocialLink[] }
  | { type: "setBackground"; id: string; source: string | null }
  | { type: "setPlaytime"; id: string; entry: PlaytimeEntry }
  | { type: "setSamples"; samples: Partial<Record<GameId, MockGame>> }
  | { type: "invalidate"; id: string };

export function serverContentReducer(
  state: ServerContentStore,
  action: ServerContentAction,
): ServerContentStore {
  switch (action.type) {
    case "hydrate":
      return {
        news: action.patch.news ? { ...state.news, ...action.patch.news } : state.news,
        social: action.patch.social ? { ...state.social, ...action.patch.social } : state.social,
        backgrounds: action.patch.backgrounds
          ? { ...state.backgrounds, ...action.patch.backgrounds }
          : state.backgrounds,
        playtimes: action.patch.playtimes
          ? { ...state.playtimes, ...action.patch.playtimes }
          : state.playtimes,
        samples: action.patch.samples
          ? { ...state.samples, ...action.patch.samples }
          : state.samples,
      };
    case "setNews":
      return { ...state, news: { ...state.news, [action.id]: action.feed } };
    case "setSocial":
      return { ...state, social: { ...state.social, [action.id]: action.links } };
    case "setBackground":
      return { ...state, backgrounds: { ...state.backgrounds, [action.id]: action.source } };
    case "setPlaytime":
      return { ...state, playtimes: { ...state.playtimes, [action.id]: action.entry } };
    case "setSamples":
      return { ...state, samples: { ...state.samples, ...action.samples } };
    case "invalidate":
      return {
        ...state,
        news: { ...state.news, [action.id]: undefined },
        social: { ...state.social, [action.id]: undefined },
        backgrounds: { ...state.backgrounds, [action.id]: undefined },
      };
  }
}

/* News, social links, cached art, and per-profile playtime. Fetches are
   cached per profile; `undefined` means "not requested yet". */
export function useServerContent(serverId: string, ready: boolean) {
  const [store, dispatch] = useReducer(serverContentReducer, {
    news: {},
    social: {},
    backgrounds: {},
    playtimes: {},
    samples: {},
  });

  useEffect(() => {
    if (!ready || store.news[serverId] !== undefined) return;
    let active = true;
    void fetchNews(serverId)
      .then((feed) => {
        if (active) dispatch({ type: "setNews", id: serverId, feed });
      })
      .catch((error: unknown) => {
        console.error(`[YAYL] cannot load ${serverId} news`, error);
        if (active) dispatch({ type: "setNews", id: serverId, feed: null });
      });
    return () => {
      active = false;
    };
  }, [serverId, ready, store.news]);

  useEffect(() => {
    if (!ready || store.social[serverId] !== undefined) return;
    let active = true;
    void fetchSocial(serverId)
      .then((links) => {
        if (active) dispatch({ type: "setSocial", id: serverId, links });
      })
      .catch((error: unknown) => {
        console.error(`[YAYL] cannot load ${serverId} social links`, error);
        if (active) dispatch({ type: "setSocial", id: serverId, links: [] });
      });
    return () => {
      active = false;
    };
  }, [serverId, ready, store.social]);

  useEffect(() => {
    if (!ready || store.backgrounds[serverId] !== undefined) return;
    let active = true;
    void fetchBackground(serverId)
      .then((source) => {
        if (active) dispatch({ type: "setBackground", id: serverId, source });
      })
      .catch((error: unknown) => {
        console.error(`[YAYL] cannot load ${serverId} background`, error);
        if (active) dispatch({ type: "setBackground", id: serverId, source: null });
      });
    return () => {
      active = false;
    };
  }, [serverId, ready, store.backgrounds]);

  // A cached feed paints offline; when the network returns, fetch again.
  useEffect(() => {
    const refresh = () => dispatch({ type: "invalidate", id: serverId });
    window.addEventListener("online", refresh);
    return () => window.removeEventListener("online", refresh);
  }, [serverId]);

  return {
    ...store,
    hydrate: useCallback((patch: HydratePatch) => dispatch({ type: "hydrate", patch }), []),
    setBackground: useCallback(
      (id: string, source: string | null) => dispatch({ type: "setBackground", id, source }),
      [],
    ),
    setPlaytime: useCallback(
      (id: string, entry: PlaytimeEntry) => dispatch({ type: "setPlaytime", id, entry }),
      [],
    ),
    setSamples: useCallback(
      (samples: Partial<Record<GameId, MockGame>>) => dispatch({ type: "setSamples", samples }),
      [],
    ),
  };
}
