import { browser } from "wxt/browser";
import { localKey } from "@/lib/local-keys";
import { inPrivateWindow } from "@/lib/private";
import { fetchFeed, type FetchDeps } from "./fetcher";
import type { FeedItem } from "./parse";

/** Per-browser feed cache entry. Not part of the dashboard: items are re-fetched on each device. */
interface CacheEntry {
  fetchedAt: number;
  title: string;
  siteUrl?: string;
  items: FeedItem[];
  etag?: string;
  lastModified?: string;
}

type SourceProblem = { kind: "needs-permission"; origin: string } | { kind: "error"; message: string };

const CACHE_KEY = localKey("news-cache");
const READ_KEY = localKey("news-read");
const MAX_READ = 2000;
/** Feeds refreshed close together (all sources on open) are saved in one write. */
const SAVE_DELAY_MS = 500;

export const browserDeps: FetchDeps = {
  fetch: (...args) => fetch(...args),
  hasPermission: async (origin) => {
    try {
      return await browser.permissions.contains({ origins: [origin] });
    } catch {
      return false;
    }
  },
};

/** Shared by every News widget on the page: one cache, one read list, no duplicate fetches. */
class NewsState {
  cache = $state<Record<string, CacheEntry>>({});
  /** item key → time it was read */
  read = $state<Record<string, number>>({});
  problems = $state<Record<string, SourceProblem | undefined>>({});
  loading = $state<Record<string, boolean>>({});

  #loaded: Promise<void> | null = null;
  #inflight = new Map<string, Promise<void>>();
  /** When a feed last failed (this page only): it waits a full refresh interval before the next try. */
  #failedAt: Record<string, number> = {};
  #saveTimer: ReturnType<typeof setTimeout> | undefined;

  load(): Promise<void> {
    this.#loaded ??= (async () => {
      const got = await browser.storage.local.get([CACHE_KEY, READ_KEY]);
      this.cache = (got[CACHE_KEY] as Record<string, CacheEntry> | undefined) ?? {};
      this.read = (got[READ_KEY] as Record<string, number> | undefined) ?? {};
      // Another tab fetched or marked something read.
      browser.storage.onChanged.addListener((changes, area) => {
        if (area !== "local") return;
        if (CACHE_KEY in changes) this.cache = (changes[CACHE_KEY]?.newValue as Record<string, CacheEntry>) ?? {};
        if (READ_KEY in changes) this.read = (changes[READ_KEY]?.newValue as Record<string, number>) ?? {};
      });
    })();
    return this.#loaded;
  }

  isStale(url: string, maxAgeMs: number): boolean {
    const failed = this.#failedAt[url];
    if (failed && Date.now() - failed < maxAgeMs) return false;
    const e = this.cache[url];
    return !e || Date.now() - e.fetchedAt > maxAgeMs;
  }

  /** Fetch one feed (deduped across widgets). Conditional requests keep it cheap. */
  refresh(url: string, deps: FetchDeps = browserDeps): Promise<void> {
    const running = this.#inflight.get(url);
    if (running) return running;
    const task = (async () => {
      await this.load();
      this.loading[url] = true;
      const prev = this.cache[url];
      const res = await fetchFeed(url, deps, prev);
      if (res.status === "ok" || res.status === "not-modified") delete this.#failedAt[url];
      else this.#failedAt[url] = Date.now();
      if (res.status === "ok") {
        this.cache[url] = {
          fetchedAt: Date.now(),
          title: res.feed.title,
          siteUrl: res.feed.siteUrl,
          items: res.feed.items,
          etag: res.etag,
          lastModified: res.lastModified,
        };
        this.problems[url] = undefined;
      } else if (res.status === "not-modified" && prev) {
        this.cache[url] = { ...prev, fetchedAt: Date.now() };
        this.problems[url] = undefined;
      } else if (res.status === "needs-permission") {
        this.problems[url] = { kind: "needs-permission", origin: res.origin };
      } else if (res.status === "error") {
        this.problems[url] = { kind: "error", message: res.message };
      }
      this.loading[url] = false;
      // A failed fetch changed nothing worth storing.
      if (res.status === "ok" || (res.status === "not-modified" && prev)) this.#queueSave();
    })().finally(() => this.#inflight.delete(url));
    this.#inflight.set(url, task);
    return task;
  }

  /** Must be called from a click: browsers only show permission prompts for user gestures. */
  async requestAccess(origin: string): Promise<boolean> {
    try {
      return await browser.permissions.request({ origins: [origin] });
    } catch {
      return false;
    }
  }

  setRead(keys: string[], read: boolean) {
    const next = { ...this.read };
    const now = Date.now();
    for (const k of keys) {
      if (read) next[k] = now;
      else delete next[k];
    }
    // Keep only the most recent entries.
    const entries = Object.entries(next);
    this.read = entries.length > MAX_READ ? Object.fromEntries(entries.sort((a, b) => b[1] - a[1]).slice(0, MAX_READ)) : next;
    if (!inPrivateWindow()) void browser.storage.local.set({ [READ_KEY]: $state.snapshot(this.read) });
  }

  /** Forget cached items for feeds no widget uses any more. */
  prune(inUse: Set<string>) {
    const unused = Object.keys(this.cache).filter((u) => !inUse.has(u));
    if (!unused.length) return;
    for (const u of unused) delete this.cache[u];
    this.#queueSave();
  }

  #queueSave() {
    if (this.#saveTimer || inPrivateWindow()) return;
    this.#saveTimer = setTimeout(() => this.flush(), SAVE_DELAY_MS);
    // Leaving the page before the timer fires still saves.
    if (!this.#flushOnHide) {
      this.#flushOnHide = true;
      addEventListener("pagehide", () => this.flush());
      document.addEventListener("visibilitychange", () => document.visibilityState === "hidden" && this.flush());
    }
  }
  #flushOnHide = false;

  /** Write the cache now if a save is pending. */
  flush() {
    if (!this.#saveTimer) return;
    clearTimeout(this.#saveTimer);
    this.#saveTimer = undefined;
    void browser.storage.local.set({ [CACHE_KEY]: $state.snapshot(this.cache) });
  }
}

export const news = new NewsState();
