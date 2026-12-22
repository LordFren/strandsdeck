import { findPage, findWidget, newId, type Dashboard, type WidgetInstance } from "@/lib/schema";
import { hostname, normalizeUrl } from "./util.ts";
import { t } from "./i18n/core.ts";

interface Favourite {
  id: string;
  title: string;
  url: string;
  icon?: string;
  /** Tile background; unset = automatic. */
  bg?: string;
}

export interface LinkRef {
  pageId: string;
  widgetId: string;
  linkId: string;
}

/** A links widget that favourites can be added to. */
export interface LinkTarget {
  pageId: string;
  widgetId: string;
  label: string;
}

function linksOf(w: WidgetInstance): Favourite[] {
  const s = w.settings as { links?: Favourite[] };
  if (!Array.isArray(s.links)) s.links = [];
  return s.links;
}

function findList(d: Dashboard, pageId: string, widgetId: string): WidgetInstance | undefined {
  const w = findWidget(d, pageId, widgetId);
  return w?.type === "links" ? w : undefined;
}

/** Every links widget, labelled "Page › Widget title" (page name only when there's a single page). */
export function linkTargets(d: Dashboard): LinkTarget[] {
  const multiPage = d.pages.length > 1;
  return d.pages.flatMap((p) =>
    p.widgets
      .filter((w) => w.type === "links")
      .map((w) => {
        const name = w.title || t("default.linksTitle");
        return { pageId: p.id, widgetId: w.id, label: multiPage ? `${p.name} › ${name}` : name };
      }),
  );
}

/** First links widget on the preferred page, else the first anywhere. */
export function defaultTarget(d: Dashboard, preferPageId?: string): LinkTarget | undefined {
  const all = linkTargets(d);
  return all.find((t) => t.pageId === preferPageId) ?? all[0];
}

/** Without a title, the host name is used. */
export function makeFavourite(input: { url: string; title?: string; icon?: string; bg?: string }): Favourite {
  const url = normalizeUrl(input.url);
  const title = (input.title ?? "").trim() || hostname(url);
  return { id: newId("l"), title, url, ...(input.icon?.trim() ? { icon: input.icon.trim() } : {}), ...(input.bg ? { bg: input.bg } : {}) };
}

/**
 * Add a favourite. Without a usable target (or with `newList`), a new "Favourites" links widget
 * is created at the bottom of `pageId` (or the first page). Returns where it went.
 */
export function addFavourite(
  d: Dashboard,
  fav: Favourite,
  target?: { pageId: string; widgetId?: string; newList?: boolean },
  index?: number,
): LinkRef {
  let pageId = target?.pageId;
  let widget = pageId && target?.widgetId ? findList(d, pageId, target.widgetId) : undefined;
  if (!widget && !target?.newList) {
    const t = defaultTarget(d, pageId);
    if (t && (!pageId || t.pageId === pageId)) {
      pageId = t.pageId;
      widget = findList(d, t.pageId, t.widgetId);
    }
  }
  if (!widget) {
    const page = findPage(d, pageId) ?? d.pages[0]!;
    pageId = page.id;
    const bottom = page.widgets.reduce((m, w) => Math.max(m, w.y + w.h), 0);
    widget = { id: newId("w"), type: "links", title: t("default.favouritesTitle"), x: 0, y: bottom, w: 8, h: 4, settings: { links: [] } };
    page.widgets.push(widget);
  }
  const links = linksOf(widget);
  links.splice(index ?? links.length, 0, fav);
  return { pageId: pageId!, widgetId: widget.id, linkId: fav.id };
}

export function getFavourite(d: Dashboard, ref: LinkRef): Favourite | undefined {
  const w = findList(d, ref.pageId, ref.widgetId);
  return w ? linksOf(w).find((l) => l.id === ref.linkId) : undefined;
}

export function updateFavourite(d: Dashboard, ref: LinkRef, patch: Partial<Omit<Favourite, "id">>): boolean {
  const fav = getFavourite(d, ref);
  if (!fav) return false;
  if (patch.url !== undefined) fav.url = normalizeUrl(patch.url);
  if (patch.title !== undefined) fav.title = patch.title.trim() || hostname(fav.url);
  if (patch.icon !== undefined) {
    if (patch.icon.trim()) fav.icon = patch.icon.trim();
    else delete fav.icon;
  }
  if (patch.bg !== undefined) {
    if (patch.bg) fav.bg = patch.bg;
    else delete fav.bg;
  }
  return true;
}

/** Removes a favourite; returns it and its position so the removal can be undone. */
export function removeFavourite(d: Dashboard, ref: LinkRef): { fav: Favourite; index: number } | null {
  const w = findList(d, ref.pageId, ref.widgetId);
  if (!w) return null;
  const links = linksOf(w);
  const index = links.findIndex((l) => l.id === ref.linkId);
  if (index < 0) return null;
  const [fav] = links.splice(index, 1);
  return { fav: fav!, index };
}

/** Moves a favourite to `index` in `to` (which may be another links widget, even on another page). */
export function moveFavourite(d: Dashboard, from: LinkRef, to: { pageId: string; widgetId: string }, index: number): boolean {
  const dest = findList(d, to.pageId, to.widgetId);
  if (!dest) return false;
  const sameWidget = from.pageId === to.pageId && from.widgetId === to.widgetId;
  const removed = removeFavourite(d, from);
  if (!removed) return false;
  // Removing an earlier item in the same list shifts the drop position left by one.
  const at = sameWidget && removed.index < index ? index - 1 : index;
  const links = linksOf(dest);
  links.splice(Math.max(0, Math.min(at, links.length)), 0, removed.fav);
  return true;
}
