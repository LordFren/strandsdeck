import { describe, expect, it } from "vitest";
import { createDefaultDashboard, findPage, findWidget, parseDashboard } from "./dashboard.ts";

describe("dashboard schema", () => {
  it("accepts the default dashboard", () => {
    const d = createDefaultDashboard();
    expect(parseDashboard(d)).toEqual(d);
  });

  it("fills in theme defaults for minimal input", () => {
    const d = parseDashboard({ pages: [{ id: "p", name: "Home" }] });
    expect(d?.theme.columns).toBe(24);
    expect(d?.pages[0]?.widgets).toEqual([]);
    expect(d?.search).toEqual({ defaultEngine: "", shortcuts: true });
  });

  it("rejects a dashboard without pages", () => {
    expect(parseDashboard({ pages: [] })).toBeNull();
    expect(parseDashboard("nope")).toBeNull();
  });

  it("rejects negative widget positions", () => {
    const bad = { pages: [{ id: "p", name: "x", widgets: [{ id: "w", type: "t", x: -1, y: 0, w: 1, h: 1 }] }] };
    expect(parseDashboard(bad)).toBeNull();
  });
});

describe("lookups", () => {
  it("find a page and a widget on it, and nothing for unknown ids", () => {
    const d = createDefaultDashboard();
    const page = d.pages[0]!;
    const widget = page.widgets[1]!;
    expect(findPage(d, page.id)).toBe(page);
    expect(findWidget(d, page.id, widget.id)).toBe(widget);
    expect(findWidget(d, "nope", widget.id)).toBeUndefined();
    expect(findPage(d, undefined)).toBeUndefined();
  });
});
