// @vitest-environment jsdom
import { expect, it } from "vitest";
import { getWidget, parseSettings, widgetTitle, widgets } from "./registry";

it("every widget has working defaults and fits its own minimum size", () => {
  expect(new Set(widgets.map((w) => w.type)).size).toBe(widgets.length);
  for (const w of widgets) {
    expect(() => w.settingsSchema.parse({}), w.type).not.toThrow();
    expect(w.defaultSize.w, w.type).toBeGreaterThanOrEqual(w.minSize?.w ?? 1);
    expect(w.defaultSize.h, w.type).toBeGreaterThanOrEqual(w.minSize?.h ?? 1);
  }
});

it("broken settings fall back to the defaults", () => {
  for (const w of widgets)
    for (const bad of [null, "text", 7, []]) expect(parseSettings(w, bad), w.type).toEqual(w.settingsSchema.parse({}));
  const notes = getWidget("notes")!;
  expect(parseSettings(notes, { text: "kept" })).toEqual({ text: "kept", fontSize: 15 });
  expect(parseSettings(notes, { text: "x", fontSize: 9000 })).toEqual({ text: "", fontSize: 15 });
});

it("a broken embed background falls back to the theme and leaves the rest alone", () => {
  const embed = getWidget("embed")!;
  const background = (value: unknown) => parseSettings(embed, { url: "https://a.example", background: value });
  for (const good of ["theme", "transparent", "#12abEF"]) expect(background(good).background).toBe(good);
  for (const bad of ["url(https://b.example/x.png)", "red", "#fff;color:red", 7, null])
    expect(background(bad), String(bad)).toMatchObject({ url: "https://a.example", background: "theme" });
});

it("a widget with its own header is called by its name until the user empties the title", () => {
  const news = getWidget("news")!;
  expect(widgetTitle(news, undefined)).not.toBe("");
  expect(widgetTitle(news, "")).toBe("");
  expect(widgetTitle(getWidget("notes"), undefined)).toBe("");
});
