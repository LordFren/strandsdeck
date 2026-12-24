import { test as base, chromium, type Page, type Worker } from "@playwright/test";
import { join } from "node:path";
import type { Dashboard } from "../src/lib/schema/schema.ts";

const BUILD = join(import.meta.dirname, "../builds/chrome");
export const FEED = "https://feed.example/rss";

type Widget = Partial<Dashboard["pages"][number]["widgets"][number]> & { id: string; type: string };

export const link = (id: string, title = id, url = `https://${id}.example/`) => ({ id, title, url });

export const widget = (w: Widget) => ({ x: 0, y: 0, w: 10, h: 4, settings: {}, ...w });

export function dashboard(widgets: ReturnType<typeof widget>[], theme: Partial<Dashboard["theme"]> = {}) {
  return {
    version: 1,
    updatedAt: Date.now(),
    language: "en",
    theme: { mode: "dark", ...theme },
    pages: [
      { id: "p1", name: "Home", icon: "ph:house", widgets },
      { id: "p2", name: "A page with quite a long name, to test with", widgets: [] },
    ],
  };
}

/** Made-up articles, with headlines of very different lengths. */
export function articles(n: number) {
  const titles = [
    "Short one",
    "A somewhat longer headline that will probably wrap onto two lines in most of the cards",
    "Medium length headline about something interesting",
    "An extremely long headline that keeps going and going because the editor was paid by the word and nobody ever stopped them",
  ];
  const now = Date.now();
  const items = Array.from({ length: n }, (_, i) => ({
    id: `i${i}`,
    title: titles[i % 4],
    link: `https://feed.example/${i}`,
    summary: titles[(i + 1) % 4],
    categories: ["World"],
    published: now - i * 3_600_000,
  }));
  return { [FEED]: { fetchedAt: now, title: "Feed", items } };
}

interface Deck {
  /** Stores this, as if saved by an earlier tab. */
  store: (data: Record<string, unknown>) => Promise<void>;
  saved: () => Promise<Dashboard>;
  open: () => Promise<Page>;
}

/** A browser of its own for every test, with the extension in it and no way to reach the internet. */
export const test = base.extend<{ deck: Deck; errors: string[]; scale: number }>({
  /** Display scaling, as set in Windows. Above 1 the page fills a real window instead of a fixed size. */
  scale: [1, { option: true }],
  errors: async ({}, use) => {
    await use([]);
  },
  deck: async ({ errors, scale }, use) => {
    const context = await chromium.launchPersistentContext("", {
      channel: "chromium",
      viewport: scale === 1 ? { width: 1440, height: 900 } : null,
      args: [
        `--disable-extensions-except=${BUILD}`,
        `--load-extension=${BUILD}`,
        "--host-resolver-rules=MAP * ~NOTFOUND",
        ...(scale === 1 ? [] : [`--force-device-scale-factor=${scale}`]),
      ],
    });
    const worker: Worker = context.serviceWorkers()[0] ?? (await context.waitForEvent("serviceworker"));
    const url = new URL("/newtab.html", worker.url()).href;
    context.on("weberror", (e) => errors.push(String(e.error())));
    // The extension's API, which only its own pages and its worker have.
    await use({
      store: (data) => worker.evaluate((d) => (globalThis as any).chrome.storage.local.set(d), data),
      saved: () => worker.evaluate(async () => (await (globalThis as any).chrome.storage.local.get("dashboard")).dashboard),
      open: async () => {
        const page = await context.newPage();
        await page.goto(url);
        await page.locator(".grid-stack").waitFor();
        return page;
      },
    });
    await context.close();
  },
});
export { expect } from "@playwright/test";
