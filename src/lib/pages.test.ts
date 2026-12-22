// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeBrowser } from "wxt/testing/fake-browser";
import { store } from "./dashboard.svelte";
import { addPage, duplicatePage, removePage, setStartPage, updatePage } from "./pages";
import { ui } from "./ui.svelte";

const pages = () => store.dashboard!.pages;
const answer = (yes: boolean) =>
  vi.stubGlobal(
    "confirm",
    vi.fn(() => yes),
  );

beforeEach(async () => {
  fakeBrowser.reset();
  await store.start();
  store.replace({ pages: [{ id: "home", name: "Home", widgets: [{ id: "w1", type: "notes", x: 0, y: 0, w: 4, h: 4 }] }] });
});
afterEach(() => vi.unstubAllGlobals());

describe("pages", () => {
  it("adds one, named and opened", () => {
    const id = addPage("  Work  ");
    expect(pages().map((p) => p.name)).toEqual(["Home", "Work"]);
    expect(ui.activePageId).toBe(id);
    addPage();
    expect(pages()[2]!.name).not.toBe("");
  });

  it("keeps the old name when the new one is empty, and drops an emptied icon", () => {
    updatePage("home", { name: "   ", icon: "ph:house" });
    expect(pages()[0]).toMatchObject({ name: "Home", icon: "ph:house" });
    updatePage("home", { icon: "" });
    expect(pages()[0]!.icon).toBeUndefined();
  });

  it("copies one with its own widget ids, and its arrangements following them", () => {
    store.update((d) => (d.pages[0]!.layouts = { narrow: { w1: { x: 0, y: 2, w: 4, h: 4 } } }));
    const copyId = duplicatePage("home");
    const copy = pages().find((p) => p.id === copyId)!;
    const id = copy.widgets[0]!.id;
    expect(id).not.toBe("w1");
    expect(copy.layouts).toEqual({ medium: undefined, narrow: { [id]: { x: 0, y: 2, w: 4, h: 4 } } });
    expect(pages()[0]!.widgets[0]!.id).toBe("w1");
    expect(duplicatePage("nope")).toBeUndefined();
  });
});

describe("removing a page", () => {
  it("never removes the last one", () => {
    answer(true);
    expect(removePage("home")).toBe(false);
    expect(pages()).toHaveLength(1);
  });

  it("asks first when it has widgets, and keeps it on no", () => {
    addPage("Other");
    answer(false);
    expect(removePage("home")).toBe(false);
    expect(confirm).toHaveBeenCalledOnce();
    expect(pages()).toHaveLength(2);
  });

  it("doesn't ask about an empty one", () => {
    const id = addPage("Empty");
    answer(false);
    expect(removePage(id)).toBe(true);
    expect(confirm).not.toHaveBeenCalled();
  });

  it("new tabs no longer open on it", () => {
    addPage("Other");
    setStartPage("home");
    answer(true);
    expect(removePage("home")).toBe(true);
    expect(store.dashboard!.startPage).toBe("");
  });
});
