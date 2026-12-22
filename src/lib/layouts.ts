/**
 * Responsive layouts. A page's widgets carry their wide layout (x, y, w, h). The medium and narrow ones are
 * worked out from it, unless the user arranged that size by hand: then page.layouts keeps that arrangement.
 *
 * Positions are in columns and rows; y and h may be fractional (widgets that fit their content).
 */
import type { Dashboard, Page, WidgetInstance } from "@/lib/schema";

export type LayoutSize = "wide" | "medium" | "narrow";
/** Widest first. */
export const SIZES: LayoutSize[] = ["wide", "medium", "narrow"];
/** Whether a size can be shown in a window that has room for `room` (itself, or a smaller one). */
export const fitsIn = (size: LayoutSize, room: LayoutSize) => SIZES.indexOf(size) >= SIZES.indexOf(room);

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
export type Layout = Record<string, Box>;

/** The grid's own width (not the window's) from which a size applies. */
const FROM = { wide: 960, medium: 560 } as const;
/** A size is only left this far past its threshold, so a scrollbar coming or going can't flip it back and forth. */
const SLACK = 24;
/** How wide the grid gets when a smaller size is previewed. */
export const PREVIEW_WIDTH = { medium: 760, narrow: 400 } as const;

/** The size for a grid this wide; pass the current one so it holds near a threshold. */
export function sizeFor(width: number, current?: LayoutSize): LayoutSize {
  const wide = current === "wide" ? FROM.wide - SLACK : FROM.wide;
  const medium = current === "wide" || current === "medium" ? FROM.medium - SLACK : FROM.medium;
  return width >= wide ? "wide" : width >= medium ? "medium" : "narrow";
}

export function columnsFor(size: LayoutSize, columns: number): number {
  return size === "wide" ? columns : size === "medium" ? Math.min(columns, Math.max(4, Math.round(columns / 2))) : 4;
}

/** A widget's minimum width covers about the same share of the grid at every size. */
export function minWidthFor(minW: number | undefined, size: LayoutSize, columns: number): number {
  if (!minW) return 1;
  if (size === "narrow") return 1;
  const cols = columnsFor(size, columns);
  return Math.min(cols, size === "wide" ? minW : Math.max(1, Math.ceil((minW * cols) / columns)));
}

const EPS = 1e-6;
const beside = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w;
export const overlaps = (a: Box, b: Box) => beside(a, b) && a.y < b.y + b.h - EPS && b.y < a.y + a.h - EPS;
const readingOrder = (a: Box, b: Box) => a.y - b.y || a.x - b.x;

interface LayoutOptions {
  /** The wide layout's columns (theme.columns). */
  columns: number;
  minW?: (type: string) => number | undefined;
  /** Measured heights of widgets that fit their content at this size. */
  heights?: Record<string, number>;
}

/** The automatic layout for a size, from the wide one. Nothing overlaps, and the reading order is kept. */
export function deriveLayout(widgets: WidgetInstance[], size: LayoutSize, o: LayoutOptions): Layout {
  const out: Layout = {};
  if (size === "wide") {
    for (const w of widgets) out[w.id] = { x: w.x, y: w.y, w: w.w, h: w.h };
    return out;
  }
  const cols = columnsFor(size, o.columns);
  const placed: { from: Box; to: Box }[] = [];
  for (const w of [...widgets].sort(readingOrder)) {
    const h = o.heights?.[w.id] ?? w.h;
    let to: Box;
    if (size === "narrow") {
      const last = placed.at(-1)?.to;
      to = { x: 0, y: last ? last.y + last.h : 0, w: cols, h };
    } else {
      const k = cols / o.columns;
      // Both edges are scaled, so widgets that touched still touch.
      const left = Math.round(w.x * k);
      const width = Math.min(cols, Math.max(minWidthFor(o.minW?.(w.type), size, o.columns), Math.round((w.x + w.w) * k) - left));
      to = { x: Math.max(0, Math.min(left, cols - width)), y: w.y, w: width, h };
      const under = placed.filter((p) => beside(p.to, to));
      // The same gap as in the wide layout to the closest widget above, however tall that is now.
      const above = under.filter((p) => p.from.y + p.from.h <= w.y + EPS).sort((a, b) => b.from.y + b.from.h - (a.from.y + a.from.h))[0];
      if (above) to.y = above.to.y + above.to.h + (w.y - above.from.y - above.from.h);
      settle(
        to,
        under.map((p) => p.to),
      );
    }
    placed.push({ from: w, to });
    out[w.id] = to;
  }
  return out;
}

/** Moves a box down until it is clear of the others. */
function settle(b: Box, others: Box[]) {
  for (let hit = others.find((o) => overlaps(o, b)); hit; hit = others.find((o) => overlaps(o, b))) b.y = hit.y + hit.h;
}

const custom = (page: Page, size: LayoutSize) => (size === "wide" ? undefined : page.layouts?.[size]);
export const isCustom = (page: Page, size: LayoutSize) => !!custom(page, size);

/** Where every widget goes at a size: the user's own arrangement if there is one, else the automatic one. */
export function layoutFor(page: Page, size: LayoutSize, o: LayoutOptions): Layout {
  const auto = deriveLayout(page.widgets, size, o);
  const own = custom(page, size);
  if (!own) return auto;
  const cols = columnsFor(size, o.columns);
  const out: Layout = {};
  for (const w of page.widgets) {
    const b = own[w.id];
    if (!b) continue;
    const width = Math.min(b.w, cols);
    out[w.id] = { x: Math.min(b.x, cols - width), y: b.y, w: width, h: b.h };
  }
  // Added since: at the bottom, as wide as it would be automatically.
  let bottom = Object.values(out).reduce((m, b) => Math.max(m, b.y + b.h), 0);
  for (const w of page.widgets) {
    if (out[w.id]) continue;
    const b = auto[w.id]!;
    out[w.id] = { ...b, y: bottom };
    bottom += b.h;
  }
  return out;
}

/** Ids in reading order: the order Tab should visit them in. */
export function orderOf(layout: Layout): string[] {
  return Object.entries(layout)
    .sort(([, a], [, b]) => readingOrder(a, b))
    .map(([id]) => id);
}

/** Saves positions at a size: the wide layout on the widgets themselves, the others as that size's own arrangement. */
export function writeLayout(page: Page, size: LayoutSize, layout: Layout) {
  if (size === "wide") {
    for (const w of page.widgets) if (layout[w.id]) Object.assign(w, layout[w.id]);
    return;
  }
  const own: Layout = {};
  for (const w of page.widgets) if (layout[w.id]) own[w.id] = { ...layout[w.id]! };
  page.layouts = { ...page.layouts, [size]: own };
}

export function resetLayout(page: Page, size: LayoutSize) {
  if (size === "wide" || !page.layouts) return;
  const { [size]: _, ...rest } = page.layouts;
  page.layouts = Object.keys(rest).length ? rest : undefined;
}

/** Forgets the positions of widgets that are gone. */
export function pruneLayout(page: Page) {
  const ids = new Set(page.widgets.map((w) => w.id));
  for (const size of ["medium", "narrow"] as const) {
    const own = page.layouts?.[size];
    if (own) for (const id of Object.keys(own)) if (!ids.has(id)) delete own[id];
  }
}

/** The arrangements with widget ids replaced (a duplicated page's widgets get new ones). */
export function remapLayouts(layouts: Page["layouts"], ids: Map<string, string>): Page["layouts"] {
  if (!layouts) return undefined;
  const map = (l: Layout | undefined) =>
    l && Object.fromEntries(Object.entries(l).flatMap(([id, b]) => (ids.has(id) ? [[ids.get(id)!, { ...b }]] : [])));
  const out: NonNullable<Page["layouts"]> = {};
  if (layouts.medium) out.medium = map(layouts.medium);
  if (layouts.narrow) out.narrow = map(layouts.narrow);
  return out;
}

/**
 * Where a widget's top lands: on the nearest row of dots, or flush under a widget above it when that is
 * at least as close (one that fits its content can end between two rows).
 */
export function snapTop(b: Box, others: Box[]): number {
  const row = Math.round(b.y);
  let best = row;
  for (const o of others) {
    const bottom = o.y + o.h;
    if (beside(o, b) && o.y < b.y && Math.abs(bottom - b.y) <= Math.min(0.5, Math.abs(best - b.y)) + EPS) best = bottom;
  }
  // The nearest row can lie inside a widget above: then under it.
  for (const o of others) if (beside(o, b) && o.y < b.y && o.y + o.h - b.y <= 0.5 && best < o.y + o.h) best = o.y + o.h;
  return Math.max(0, best);
}

/**
 * Keeps each page's widgets in reading order (top to bottom, then left to right), which is the
 * order they are in the page, so Tab visits them the way they are laid out. True when any moved.
 */
export function orderWidgets(d: Dashboard): boolean {
  let changed = false;
  for (const p of d.pages) {
    const sorted = [...p.widgets].sort((a, b) => a.y - b.y || a.x - b.x);
    if (sorted.some((w, i) => w !== p.widgets[i])) {
      p.widgets.splice(0, p.widgets.length, ...sorted);
      changed = true;
    }
  }
  return changed;
}
