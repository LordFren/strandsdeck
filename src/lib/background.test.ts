// Next to lib, not the script itself: WXT takes every file in entrypoints/ for a part of the extension.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeBrowser } from "wxt/testing/fake-browser";
import { DASHBOARD_KEY, readLocal } from "@/lib/dashboard-io";
import { linkTargets } from "@/lib/favourites";
import { createDefaultDashboard } from "@/lib/schema";

type Click = (info: Record<string, unknown>, tab?: Record<string, unknown>) => void;
let click: Click;
const create = vi.fn();
const badge = vi.fn();
const ids = () => create.mock.calls.map(([m]) => m.id);

/** Starts the background script with these pages of favourites stored. */
async function start(lists: string[]) {
  const d = createDefaultDashboard();
  d.pages = lists.map((name) => ({
    id: name,
    name,
    widgets: [{ id: `w-${name}`, type: "links", title: "Links", x: 0, y: 0, w: 4, h: 4, settings: { links: [] } }],
  }));
  await fakeBrowser.storage.local.set({ [DASHBOARD_KEY]: d });
  vi.resetModules();
  (await import("@/entrypoints/background")).default.main();
  await vi.waitFor(() => expect(create).toHaveBeenCalled());
}
const urls = async (list = 0) => {
  const d = await readLocal();
  const t = linkTargets(d)[list]!;
  const w = d.pages.find((p) => p.id === t.pageId)!.widgets.find((x) => x.id === t.widgetId)!;
  return (w.settings.links as { url: string }[]).map((l) => l.url);
};

beforeEach(() => {
  vi.clearAllMocks();
  fakeBrowser.reset();
  Object.assign(fakeBrowser, {
    contextMenus: { create, removeAll: async () => {}, onClicked: { addListener: (fn: Click) => (click = fn) } },
    action: { setBadgeText: badge, setBadgeBackgroundColor: async () => {} },
  });
});

describe("right-click menu", () => {
  it("has one item for pages and one for links, with a submenu only for several lists", async () => {
    await start(["Home"]);
    expect(ids()).toEqual(["strandsdeck-page", "strandsdeck-link"]);
    create.mockClear();
    await start(["Home", "Work"]);
    expect(ids()).toEqual([
      "strandsdeck-page",
      "strandsdeck-page|Home|w-Home",
      "strandsdeck-page|Work|w-Work",
      "strandsdeck-link",
      "strandsdeck-link|Home|w-Home",
      "strandsdeck-link|Work|w-Work",
    ]);
  });

  it("adds the page, or the link, to the list picked, and says so on the button", async () => {
    await start(["Home", "Work"]);
    click({ menuItemId: "strandsdeck-page|Work|w-Work", pageUrl: "https://page.example/" }, { id: 1, title: "Page" });
    await vi.waitFor(() => expect(badge).toHaveBeenCalledWith({ text: "✓", tabId: 1 }));
    expect(await urls(1)).toEqual(["https://page.example/"]);
    click({ menuItemId: "strandsdeck-link|Home|w-Home", linkUrl: "https://link.example/", pageUrl: "https://page.example/" }, { id: 2 });
    await vi.waitFor(() => expect(badge).toHaveBeenCalledWith({ text: "✓", tabId: 2 }));
    expect(await urls(0)).toEqual(["https://link.example/"]);
  });

  it("refuses the browser's own pages, and leaves other menu items alone", async () => {
    await start(["Home"]);
    click({ menuItemId: "strandsdeck-page", pageUrl: "chrome://settings" }, { id: 1 });
    await vi.waitFor(() => expect(badge).toHaveBeenCalledWith({ text: "✕", tabId: 1 }));
    click({ menuItemId: "something-else", pageUrl: "https://page.example/" }, { id: 2 });
    expect(await urls()).toEqual([]);
  });
});
