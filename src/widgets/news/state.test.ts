// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeBrowser } from "wxt/testing/fake-browser";
import type { FetchDeps } from "./fetcher";
import { news } from "./state.svelte";

const rss = (n: number) =>
  `<?xml version="1.0"?><rss version="2.0"><channel><title>Feed ${n}</title><link>https://feed${n}.test/</link>` +
  `<item><title>Item ${n}</title><link>https://feed${n}.test/1</link><guid>${n}-1</guid></item></channel></rss>`;

/** Feeds 1–3 answer; anything else fails like an unreachable host. */
const web: FetchDeps & { calls: string[] } = {
  calls: [],
  hasPermission: async () => true,
  fetch: (async (input: string) => {
    const url = String(input);
    web.calls.push(url);
    const n = Number(/feed(\d)/.exec(url)?.[1]);
    if (n >= 1 && n <= 3) return new Response(rss(n), { status: 200, headers: { "content-type": "application/rss+xml" } });
    throw new TypeError("Failed to fetch");
  }) as typeof fetch,
};

const cacheWrites = (spy: { mock: { calls: unknown[][] } }) =>
  spy.mock.calls.filter(([items]) => Object.keys(items as object).includes("news-cache")).length;

describe("news state", () => {
  beforeEach(() => {
    fakeBrowser.reset();
    web.calls = [];
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
  });
  afterEach(() => vi.useRealTimers());

  it("saves a round of refreshes in one write, and nothing for failed fetches", async () => {
    const set = vi.spyOn(fakeBrowser.storage.local, "set");
    await Promise.all([1, 2, 3].map((n) => news.refresh(`https://feed${n}.test/rss`, web)));
    await news.refresh("https://down.test/rss", web);
    expect(cacheWrites(set)).toBe(0); // still waiting to coalesce
    await vi.advanceTimersByTimeAsync(600);
    expect(cacheWrites(set)).toBe(1);
    expect(Object.keys(news.cache)).toHaveLength(3);

    // A refresh that only fails changes nothing, so nothing is written.
    await news.refresh("https://down.test/rss", web);
    await vi.advanceTimersByTimeAsync(600);
    expect(cacheWrites(set)).toBe(1);
  });

  it("saves nothing on its own in a private window", async () => {
    const set = vi.spyOn(fakeBrowser.storage.local, "set");
    Object.assign(fakeBrowser, { extension: { inIncognitoContext: true } });
    try {
      await news.refresh("https://feed1.test/rss", web);
      news.setRead(["a"], true);
      await vi.advanceTimersByTimeAsync(600);
      expect(news.read["a"]).toBeDefined();
      expect(set).not.toHaveBeenCalled();
    } finally {
      Object.assign(fakeBrowser, { extension: undefined });
    }
  });

  it("waits a full refresh interval before retrying a failing feed", async () => {
    const url = "https://broken.test/rss";
    const interval = 15 * 60_000;
    await news.refresh(url, web);
    expect(news.isStale(url, interval)).toBe(false); // just failed: not retried every minute
    vi.advanceTimersByTime(interval - 1);
    expect(news.isStale(url, interval)).toBe(false);
    vi.advanceTimersByTime(2);
    expect(news.isStale(url, interval)).toBe(true);
  });
});
