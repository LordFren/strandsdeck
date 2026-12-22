import { describe, expect, it } from "vitest";
import { createDefaultDashboard, parseDashboard, type Page, type WidgetInstance } from "@/lib/schema";
import {
  columnsFor,
  deriveLayout,
  isCustom,
  layoutFor,
  orderOf,
  orderWidgets,
  overlaps,
  pruneLayout,
  remapLayouts,
  resetLayout,
  sizeFor,
  snapTop,
  writeLayout,
} from "./layouts";

const w = (id: string, x: number, y: number, wd: number, h: number): WidgetInstance => ({ id, type: "t", x, y, w: wd, h, settings: {} });
const page = (): Page => ({
  id: "p",
  name: "P",
  widgets: [
    w("clock", 8, 0, 8, 3),
    w("search", 5, 3, 14, 2),
    w("links", 0, 5, 12, 3.417),
    w("news", 12, 5, 12, 9),
    w("notes", 0, 8.417, 5, 4),
    w("tiny", 5, 8.417, 1, 1),
  ],
});
const o = { columns: 24, minW: () => 3 };
const clean = (l: Record<string, { x: number; y: number; w: number; h: number }>, cols: number) => {
  const all = Object.values(l);
  all.forEach((a, i) => {
    expect(a.x).toBeGreaterThanOrEqual(0);
    expect(a.x + a.w).toBeLessThanOrEqual(cols);
    all.slice(i + 1).forEach((b) => expect(overlaps(a, b)).toBe(false));
  });
};

describe("sizes", () => {
  it("follow the grid's width and hold near a threshold", () => {
    expect([1300, 960, 959, 560, 559, 300].map((x) => sizeFor(x))).toEqual(["wide", "wide", "medium", "medium", "narrow", "narrow"]);
    expect(sizeFor(945, "wide")).toBe("wide");
    expect(sizeFor(930, "wide")).toBe("medium");
    expect(sizeFor(945, "medium")).toBe("medium");
    expect(sizeFor(300, "wide")).toBe("narrow");
    expect([columnsFor("wide", 24), columnsFor("medium", 24), columnsFor("narrow", 24), columnsFor("medium", 5)]).toEqual([24, 12, 4, 4]);
  });
});

describe("automatic layouts", () => {
  it("never overlap, stay inside and respect minimum widths", () => {
    for (const columns of [4, 7, 24, 48]) {
      const widgets = page().widgets.map((x) => ({
        ...x,
        x: Math.min(x.x, columns - 1),
        w: Math.min(x.w, columns - Math.min(x.x, columns - 1)),
      }));
      for (const size of ["medium", "narrow"] as const) clean(deriveLayout(widgets, size, { ...o, columns }), columnsFor(size, columns));
    }
    expect(deriveLayout(page().widgets, "medium", o).tiny!.w).toBe(2);
  });
  it("medium keeps the arrangement; narrow stacks it in reading order", () => {
    const m = deriveLayout(page().widgets, "medium", o);
    expect(m.links).toMatchObject({ x: 0, y: 5, w: 6 });
    expect(m.news).toMatchObject({ x: 6, y: 5, w: 6 });
    const n = deriveLayout(page().widgets, "narrow", o);
    expect(orderOf(n)).toEqual(["clock", "search", "links", "news", "notes", "tiny"]);
    expect(Object.values(n).every((b) => b.x === 0 && b.w === 4)).toBe(true);
  });
  it("keeps gaps when a widget above is taller at this size", () => {
    const l = deriveLayout(page().widgets, "medium", { ...o, heights: { links: 6 } });
    expect(l.notes!.y).toBeCloseTo(11);
    clean(l, 12);
  });
});

describe("own arrangements", () => {
  it("are used, reset, and leave the wide layout alone", () => {
    const p = page();
    const wide = structuredClone(p.widgets);
    const l = layoutFor(p, "medium", o);
    writeLayout(p, "medium", { ...l, clock: { x: 0, y: 40, w: 3, h: 3 } });
    expect(isCustom(p, "medium")).toBe(true);
    expect(isCustom(p, "narrow")).toBe(false);
    expect(layoutFor(p, "medium", o).clock).toEqual({ x: 0, y: 40, w: 3, h: 3 });
    expect(p.widgets).toEqual(wide);
    resetLayout(p, "medium");
    expect(p.layouts).toBeUndefined();
  });
  it("put widgets added later at the bottom and forget removed ones", () => {
    const p = page();
    writeLayout(p, "narrow", layoutFor(p, "narrow", o));
    p.widgets.push(w("late", 0, 0, 6, 2));
    p.widgets = p.widgets.filter((x) => x.id !== "news");
    pruneLayout(p);
    expect(p.layouts!.narrow!.news).toBeUndefined();
    const l = layoutFor(p, "narrow", o);
    expect(orderOf(l).at(-1)).toBe("late");
    clean(l, 4);
  });
  it("follow a duplicated page's new widget ids", () => {
    const out = remapLayouts({ medium: { a: { x: 1, y: 2, w: 3, h: 4 }, gone: { x: 0, y: 0, w: 1, h: 1 } } }, new Map([["a", "b"]]));
    expect(out).toEqual({ medium: { b: { x: 1, y: 2, w: 3, h: 4 } } });
  });
  it("survive being stored", () => {
    const d = createDefaultDashboard();
    writeLayout(d.pages[0]!, "narrow", layoutFor(d.pages[0]!, "narrow", o));
    expect(parseDashboard(structuredClone(d))).toEqual(d);
  });
});

describe("snapping", () => {
  it("lands on a row, or flush under a widget that ends between rows", () => {
    const above = [{ x: 0, y: 5, w: 6, h: 3.417 }];
    expect(snapTop({ x: 0, y: 2.4, w: 4, h: 2 }, above)).toBe(2);
    expect(snapTop({ x: 0, y: 8.5, w: 4, h: 2 }, above)).toBeCloseTo(8.417);
    expect(snapTop({ x: 0, y: 8.2, w: 4, h: 2 }, above)).toBeCloseTo(8.417);
    expect(snapTop({ x: 10, y: 8.45, w: 4, h: 2 }, above)).toBe(8);
    expect(snapTop({ x: 0, y: 11.3, w: 4, h: 2 }, above)).toBe(11);
  });
});

describe("reading order", () => {
  it("sorts each page's widgets top to bottom, then left to right, and says whether any moved", () => {
    const d = createDefaultDashboard();
    d.pages[0]!.widgets = [w("low", 0, 5, 4, 2), w("right", 9, 0, 4, 2), w("left", 0, 0, 4, 2)];
    expect(orderWidgets(d)).toBe(true);
    expect(d.pages[0]!.widgets.map((x) => x.id)).toEqual(["left", "right", "low"]);
    expect(orderWidgets(d)).toBe(false);
  });
});
