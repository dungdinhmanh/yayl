import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { NewsFeed, PlaytimeEntry, SocialLink } from "../lib/ipc";
import {
  type ServerContentStore,
  serverContentReducer,
  useServerContent,
} from "./useServerContent";

const api = vi.hoisted(() => ({
  fetchNews: vi.fn(
    async (): Promise<NewsFeed> => ({
      banners: [{ image: "https://example.test/banner.jpg", url: "", remark: "" }],
      sections: [{ label: "news", items: [] }],
    }),
  ),
  fetchSocial: vi.fn(async (): Promise<SocialLink[]> => []),
  fetchBackground: vi.fn(async (): Promise<string | null> => null),
}));

vi.mock("../lib/ipc", () => api);

const emptyStore = (): ServerContentStore => ({
  news: {},
  social: {},
  backgrounds: {},
  playtimes: {},
  samples: {},
});

const feed: NewsFeed = {
  banners: [{ image: "https://example.test/a.jpg", url: "https://example.test/a", remark: "A" }],
  sections: [{ label: "Latest", items: [] }],
};

const social: SocialLink[] = [{ channel: "X", url: "https://example.test/x", qr: "" }];
const playtime: PlaytimeEntry = { seconds: 120, lastPlayed: 1_700_000_000 };

describe("serverContentReducer", () => {
  it("merges a hydrate patch", () => {
    const state = serverContentReducer(emptyStore(), {
      type: "hydrate",
      patch: {
        news: { arknights: feed },
        samples: {
          arknights: {
            downloadBytes: 1,
            playtime: { vi: "", en: "" },
            lastPlayed: { vi: "", en: "" },
          },
        },
      },
    });

    expect(state.news.arknights).toEqual(feed);
    expect(state.samples.arknights?.downloadBytes).toBe(1);
    expect(state.social).toEqual({});
  });

  it("stores news, social links, backgrounds and playtime per profile", () => {
    let state = serverContentReducer(emptyStore(), {
      type: "setNews",
      id: "arknights",
      feed,
    });
    state = serverContentReducer(state, { type: "setSocial", id: "arknights", links: social });
    state = serverContentReducer(state, {
      type: "setBackground",
      id: "arknights",
      source: "https://example.test/bg.jpg",
    });
    state = serverContentReducer(state, {
      type: "setPlaytime",
      id: "arknights",
      entry: playtime,
    });

    expect(state.news.arknights).toEqual(feed);
    expect(state.social.arknights).toEqual(social);
    expect(state.backgrounds.arknights).toBe("https://example.test/bg.jpg");
    expect(state.playtimes.arknights).toEqual(playtime);
  });

  it("invalidates only the requested profile's cached content", () => {
    const before: ServerContentStore = {
      ...emptyStore(),
      news: { arknights: feed, stella: feed },
      social: { arknights: social, stella: social },
      backgrounds: { arknights: "a", stella: "b" },
    };

    const after = serverContentReducer(before, { type: "invalidate", id: "arknights" });

    expect(after.news.arknights).toBeUndefined();
    expect(after.social.arknights).toBeUndefined();
    expect(after.backgrounds.arknights).toBeUndefined();
    expect(after.news.stella).toEqual(feed);
    expect(after.social.stella).toEqual(social);
    expect(after.backgrounds.stella).toBe("b");
  });
});

describe("useServerContent", () => {
  it("fetches once per profile and refetches after the network returns", async () => {
    const { result } = renderHook(() => useServerContent("arknights", true));

    await waitFor(() => expect(api.fetchNews).toHaveBeenCalledTimes(1));
    await waitFor(() =>
      expect(result.current.news.arknights?.banners[0]?.image).toBe(
        "https://example.test/banner.jpg",
      ),
    );
    expect(api.fetchNews).toHaveBeenCalledWith("arknights");
    expect(api.fetchSocial).toHaveBeenCalledWith("arknights");
    expect(api.fetchBackground).toHaveBeenCalledWith("arknights");

    act(() => {
      window.dispatchEvent(new Event("online"));
    });

    await waitFor(() => expect(api.fetchNews).toHaveBeenCalledTimes(2));
  });
});
