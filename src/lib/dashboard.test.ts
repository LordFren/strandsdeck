// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeBrowser } from "wxt/testing/fake-browser";
import { createDefaultDashboard, type Dashboard } from "@/lib/schema";
import { DASHBOARD_KEY } from "./dashboard-io";

const named = (name: string, updatedAt: number) => {
  const d = { ...createDefaultDashboard(), updatedAt };
  d.pages[0]!.name = name;
  return d;
};
/** A fresh store, as a newly opened tab has. */
async function newTab() {
  vi.resetModules();
  return (await import("./dashboard.svelte")).store;
}

beforeEach(() => fakeBrowser.reset());

it("shows the stored dashboard, and follows newer copies only", async () => {
  await fakeBrowser.storage.local.set({ [DASHBOARD_KEY]: named("stored", 10) });
  const store = await newTab();
  await store.start();
  expect(store.dashboard?.pages[0]?.name).toBe("stored");
  await fakeBrowser.storage.local.set({ [DASHBOARD_KEY]: named("older", 5) });
  expect(store.dashboard?.pages[0]?.name).toBe("stored");
  await fakeBrowser.storage.local.set({ [DASHBOARD_KEY]: named("newer", 20) });
  expect(store.dashboard?.pages[0]?.name).toBe("newer");
});

it("doesn't miss a copy saved while it is still loading", async () => {
  const store = await newTab();
  const read = vi.spyOn(fakeBrowser.storage.local, "get").mockImplementationOnce(async () => {
    // Saved elsewhere right after our read, before its answer arrives.
    await fakeBrowser.storage.local.set({ [DASHBOARD_KEY]: named("meanwhile", 30) });
    return {};
  });
  await store.start();
  read.mockRestore();
  expect(store.dashboard?.pages[0]?.name).toBe("meanwhile");
});

describe("saving", () => {
  const stored = async () => ((await fakeBrowser.storage.local.get(DASHBOARD_KEY))[DASHBOARD_KEY] ?? null) as Dashboard | null;
  const rename = (name: string) => (d: Dashboard) => void (d.pages[0]!.name = name);
  /** An open tab, showing the page "stored". */
  async function openTab() {
    await fakeBrowser.storage.local.set({ [DASHBOARD_KEY]: named("stored", 10) });
    const store = await newTab();
    await store.start();
    return store;
  }

  beforeEach(() => void vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] }));
  afterEach(() => vi.useRealTimers());

  it("writes a burst of edits once, with the last one", async () => {
    const store = await openTab();
    const set = vi.spyOn(fakeBrowser.storage.local, "set");
    for (const n of ["a", "ab", "abc"]) store.update(rename(n));
    await vi.advanceTimersByTimeAsync(1000);
    expect(set).toHaveBeenCalledOnce();
    expect((await stored())?.pages[0]?.name).toBe("abc");
    set.mockRestore();
  });

  it("doesn't lose the last edit when the tab closes", async () => {
    const store = await openTab();
    store.update(rename("last words"));
    expect((await stored())?.pages[0]?.name).toBe("stored");
    dispatchEvent(new Event("pagehide"));
    expect((await stored())?.pages[0]?.name).toBe("last words");
  });

  it("an edit still waiting doesn't overwrite a newer copy from another tab", async () => {
    const store = await openTab();
    store.update(rename("mine"));
    await fakeBrowser.storage.local.set({ [DASHBOARD_KEY]: named("theirs", Date.now() + 60_000) });
    await vi.advanceTimersByTimeAsync(1000);
    expect(store.dashboard?.pages[0]?.name).toBe("theirs");
    expect((await stored())?.pages[0]?.name).toBe("theirs");
  });

  it("a broken import changes nothing; a good one replaces everything, however old it is", async () => {
    const store = await openTab();
    for (const bad of [null, "text", {}, { pages: [] }, { pages: [{ id: "p" }] }]) expect(store.replace(bad)).toBe(false);
    expect(store.dashboard?.pages[0]?.name).toBe("stored");
    expect(store.replace(named("imported", 1))).toBe(true);
    await vi.advanceTimersByTimeAsync(1000);
    expect((await stored())?.pages[0]?.name).toBe("imported");
    expect((await stored())!.updatedAt).toBeGreaterThan(10);
  });
});
