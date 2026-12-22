// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from "vitest";
import { fakeBrowser } from "wxt/testing/fake-browser";
import { store } from "./dashboard.svelte";
import { ICONS_KEY, type SavedIcons } from "./icon-cache";
import { siteIcons } from "./site-icons.svelte";

vi.mock("./icon-cache.ts", async (original) => ({
  ...(await original<typeof import("./icon-cache")>()),
  fetchIcon: async (w: { key: string }) => `data:image/png;base64,${w.key}`,
}));

const permissions = { getAll: vi.fn(), request: vi.fn(), remove: vi.fn(async (_: { origins: string[] }) => true) };
const saved = async () => (await fakeBrowser.storage.local.get(ICONS_KEY))[ICONS_KEY] as SavedIcons | undefined;

/** Saves the icons of a.example and b.example, with access to `before` already given. */
async function save(before: string[], granted = true) {
  permissions.getAll.mockResolvedValue({ origins: before });
  permissions.request.mockResolvedValue(granted);
  const done = await siteIcons.save(siteIcons.wanted);
  await new Promise((r) => setTimeout(r)); // access is given back in the background
  return done;
}
const returned = () => permissions.remove.mock.calls.flatMap(([p]) => p.origins);

beforeEach(async () => {
  vi.clearAllMocks();
  fakeBrowser.reset();
  Object.assign(fakeBrowser.permissions, permissions);
  await store.start();
  const links = ["https://a.example/x", "https://b.example/"].map((url, i) => ({ id: `l${i}`, title: "", url }));
  store.replace({
    saveIcons: true,
    pages: [{ id: "p", name: "P", widgets: [{ id: "w", type: "links", x: 0, y: 0, w: 4, h: 4, settings: { links } }] }],
  });
});

it("saves the icons and gives the borrowed access back", async () => {
  expect(await save([])).toBe(true);
  expect(Object.keys((await saved())!)).toEqual(["https://a.example", "https://b.example"]);
  expect(returned()).toEqual(["https://*.a.example/*", "https://*.b.example/*"]);
});

it("keeps access that was given before, for News or for every site", async () => {
  await save(["https://www.a.example/*"]);
  expect(returned()).toEqual(["https://*.b.example/*"]);
  permissions.remove.mockClear();
  await save(["https://*/*"]);
  expect(returned()).toEqual([]);
});

it("saves nothing when access is refused", async () => {
  expect(await save([], false)).toBe(false);
  expect(await saved()).toBeUndefined();
  expect(siteIcons.busy).toBe(false);
});
