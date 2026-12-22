import { beforeEach, describe, expect, it } from "vitest";
import { fakeBrowser } from "wxt/testing/fake-browser";
import { DASHBOARD_KEY, readLocal } from "./dashboard-io";
import { linkTargets } from "./favourites";
import { isAddable, quickAdd } from "./quick-add";

const favTitles = async () => {
  const d = await readLocal();
  const t = linkTargets(d)[0]!;
  const w = d.pages.find((p) => p.id === t.pageId)!.widgets.find((x) => x.id === t.widgetId)!;
  return (w.settings.links as { title: string }[]).map((l) => l.title);
};

describe("quickAdd", () => {
  beforeEach(() => fakeBrowser.reset());

  it("adds to the first list and saves locally", async () => {
    const r = await quickAdd({ url: "https://news.ycombinator.com/", title: "Hacker News" });
    expect(r).toEqual({ added: true, duplicate: false, label: "Favourites" });
    expect((await favTitles()).at(-1)).toBe("Hacker News");
    const stored = (await fakeBrowser.storage.local.get(DASHBOARD_KEY))[DASHBOARD_KEY] as { updatedAt: number };
    expect(stored.updatedAt).toBeGreaterThan(0);
  });

  it("skips duplicates in the chosen list but allows a new list", async () => {
    await quickAdd({ url: "https://a.example" });
    const d = await readLocal();
    const t = linkTargets(d)[0]!;
    const dup = await quickAdd({ url: "a.example" }, { pageId: t.pageId, widgetId: t.widgetId });
    expect(dup).toMatchObject({ added: false, duplicate: true });
    const fresh = await quickAdd({ url: "a.example" }, { pageId: t.pageId, newList: true });
    expect(fresh.added).toBe(true);
    expect(linkTargets(await readLocal())).toHaveLength(2);
  });

  it("only accepts web pages", () => {
    expect(isAddable("https://x.org")).toBe(true);
    expect(isAddable("file:///tmp/a.html")).toBe(true);
    expect(isAddable("chrome://newtab")).toBe(false);
    expect(isAddable(undefined)).toBe(false);
  });
});
