import { afterEach, describe, expect, it, vi } from "vitest";

function setQuery(search: string) {
  window.history.replaceState({}, "", `/${search}`);
  vi.resetModules();
}

afterEach(() => {
  window.history.replaceState({}, "", "/");
  vi.resetModules();
});

describe("query", () => {
  it("reads valid games, servers, states, and language", async () => {
    setQuery("?game=stella&server=stella-jp&state=downloading&lang=en");
    const query = await import("./query");

    expect(query.queryGame()).toBe("stella");
    expect(query.queryServer("stella")).toBe("stella-jp");
    expect(query.queryState()).toBe("downloading");
    expect(query.queryLang()).toBe("en");
  });

  it("falls back when a value is unknown or missing", async () => {
    setQuery("?game=nope&server=nope&state=nope&lang=fr");
    const query = await import("./query");

    expect(query.queryGame()).toBe("arknights");
    expect(query.queryServer("arknights")).toBe("arknights");
    expect(query.queryState()).toBeNull();
    expect(query.queryLang()).toBe("vi");
  });

  it("rejects a server that belongs to the other game", async () => {
    setQuery("?game=arknights&server=stella-jp");
    const query = await import("./query");

    expect(query.queryServer("arknights")).toBe("arknights");
  });
});
