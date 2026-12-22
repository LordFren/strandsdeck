import { describe, expect, it } from "vitest";
import { createDefaultDashboard, type Dashboard } from "@/lib/schema";
import {
  addFavourite,
  defaultTarget,
  getFavourite,
  linkTargets,
  makeFavourite,
  moveFavourite,
  removeFavourite,
  updateFavourite,
} from "./favourites";

const setup = () => {
  const d = createDefaultDashboard();
  const page = d.pages[0]!;
  const links = page.widgets.find((w) => w.type === "links")!;
  d.pages.push({
    id: "p2",
    name: "Media",
    widgets: [{ id: "w2", type: "links", title: "Streaming", x: 0, y: 0, w: 4, h: 4, settings: { links: [] } }],
  });
  return { d, page, links, favs: () => (links.settings.links as { title: string }[]).map((l) => l.title) };
};

const titles = (d: Dashboard, pageId: string, widgetId: string) =>
  (d.pages.find((p) => p.id === pageId)!.widgets.find((w) => w.id === widgetId)!.settings.links as { title: string }[]).map((l) => l.title);

describe("favourites", () => {
  it("lists targets with page names when there are several pages", () => {
    const { d, page, links } = setup();
    expect(linkTargets(d)).toEqual([
      { pageId: page.id, widgetId: links.id, label: "Home › Favourites" },
      { pageId: "p2", widgetId: "w2", label: "Media › Streaming" },
    ]);
    expect(defaultTarget(d, "p2")?.widgetId).toBe("w2");
    expect(defaultTarget(d, "nope")?.widgetId).toBe(links.id);
  });

  it("makes favourites from bare input", () => {
    expect(makeFavourite({ url: "nas.local:8080" })).toMatchObject({ url: "https://nas.local:8080", title: "nas.local" });
    expect(makeFavourite({ url: "https://x.org", title: " X ", icon: " " })).toEqual(
      expect.objectContaining({ title: "X", url: "https://x.org" }),
    );
    expect("icon" in makeFavourite({ url: "https://x.org", icon: "" })).toBe(false);
  });

  it("adds to a chosen widget, at an index, or the default", () => {
    const { d, page, links, favs } = setup();
    addFavourite(d, makeFavourite({ url: "a.com", title: "A" }), { pageId: page.id, widgetId: links.id }, 0);
    addFavourite(d, makeFavourite({ url: "b.com", title: "B" }));
    expect(favs()[0]).toBe("A");
    expect(favs().at(-1)).toBe("B");
    const ref = addFavourite(d, makeFavourite({ url: "c.com", title: "C" }), { pageId: "p2" });
    expect(ref.widgetId).toBe("w2");
  });

  it("creates a Favourites widget when the page has none", () => {
    const d = createDefaultDashboard();
    d.pages.push({ id: "empty", name: "Empty", widgets: [] });
    const ref = addFavourite(d, makeFavourite({ url: "a.com" }), { pageId: "empty" });
    const w = d.pages[1]!.widgets[0]!;
    expect(w).toMatchObject({ id: ref.widgetId, type: "links", title: "Favourites" });
    expect(titles(d, "empty", w.id)).toEqual(["a.com"]);
    const page = d.pages[0]!;
    const before = page.widgets.length;
    const ref2 = addFavourite(d, makeFavourite({ url: "b.com" }), { pageId: page.id, newList: true });
    expect(page.widgets.length).toBe(before + 1);
    expect(page.widgets.at(-1)?.id).toBe(ref2.widgetId);
  });

  it("updates, removes and undoes", () => {
    const { d, page, links, favs } = setup();
    const first = (links.settings.links as { id: string }[])[1]!;
    const ref = { pageId: page.id, widgetId: links.id, linkId: first.id };
    updateFavourite(d, ref, { title: "Tube", url: "m.youtube.com", icon: "📺" });
    expect(getFavourite(d, ref)).toMatchObject({ title: "Tube", url: "https://m.youtube.com", icon: "📺" });
    updateFavourite(d, ref, { icon: "" });
    expect(getFavourite(d, ref)?.icon).toBeUndefined();

    const before = favs();
    const removed = removeFavourite(d, ref)!;
    expect(favs()).not.toContain("Tube");
    addFavourite(d, removed.fav, { pageId: page.id, widgetId: links.id }, removed.index);
    expect(favs()).toEqual(before);
    expect(removeFavourite(d, { ...ref, linkId: "gone" })).toBeNull();
  });

  it("reorders within a widget and moves across widgets", () => {
    const { d, page, links, favs } = setup();
    const ids = (links.settings.links as { id: string }[]).map((l) => l.id);
    expect(favs()).toEqual(["GitHub", "YouTube", "Reddit", "Wikipedia"]);
    moveFavourite(d, { pageId: page.id, widgetId: links.id, linkId: ids[0]! }, { pageId: page.id, widgetId: links.id }, 3);
    expect(favs()).toEqual(["YouTube", "Reddit", "GitHub", "Wikipedia"]);
    moveFavourite(d, { pageId: page.id, widgetId: links.id, linkId: ids[3]! }, { pageId: page.id, widgetId: links.id }, 0);
    expect(favs()).toEqual(["Wikipedia", "YouTube", "Reddit", "GitHub"]);
    moveFavourite(d, { pageId: page.id, widgetId: links.id, linkId: ids[2]! }, { pageId: "p2", widgetId: "w2" }, 0);
    expect(favs()).toEqual(["Wikipedia", "YouTube", "GitHub"]);
    expect(titles(d, "p2", "w2")).toEqual(["Reddit"]);
  });
});
