import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { fakeBrowser } from "wxt/testing/fake-browser";
import { SearchConfigSchema, type SearchConfig } from "@/lib/schema";
import { browserEngine } from "./browser-engine.svelte";
import {
  BUILTIN_ENGINES,
  BROWSER_ENGINE,
  defaultEngine,
  engineChoices,
  engineList,
  ensureEngines,
  missingBuiltins,
  resolveQuery,
  restoreBuiltin,
  targetUrl,
  validateEngine,
} from "./engines";

const config = (over: Partial<SearchConfig> = {}): SearchConfig => ({ ...SearchConfigSchema.parse({}), defaultEngine: "google", ...over });
const mine = { id: "mine", name: "Mine", url: "https://search.lan/?q=%s", shortcut: "my" };
const withMine = (over: Partial<SearchConfig> = {}) => config({ engines: [...BUILTIN_ENGINES, mine], ...over });
const go = (q: string, c: SearchConfig, detectUrls = true) => targetUrl(q, c, { detectUrls });

describe("shortcuts", () => {
  it("routes suffix and prefix shortcuts", () => {
    const c = config({ defaultEngine: "duckduckgo" });
    expect(go("cats -g", c)).toBe("https://www.google.com/search?q=cats");
    expect(go("-g cats", c)).toBe("https://www.google.com/search?q=cats");
    expect(go("CATS AND DOGS -YT", c)).toBe("https://www.youtube.com/results?search_query=CATS%20AND%20DOGS");
    expect(go("cats", c)).toBe("https://duckduckgo.com/?q=cats");
  });

  it("leaves unknown keys in the query", () => {
    const r = resolveQuery("rm -rf", config());
    expect(r).toMatchObject({ query: "rm -rf", viaShortcut: false });
    expect(r.engine.id).toBe("google");
  });

  it("opens the homepage for a bare shortcut", () => {
    expect(go("-yt", config())).toBe("https://www.youtube.com");
    expect(go("-m", config())).toBe("https://www.google.com/maps");
    expect(go("   ", config())).toBeNull();
  });

  it("uses custom engines and rebound shortcuts", () => {
    expect(go("printer manual -my", withMine())).toBe("https://search.lan/?q=printer%20manual");
    const rebound = config({ engines: BUILTIN_ENGINES.map((e) => (e.id === "google" ? { ...e, shortcut: "gg" } : e)) });
    expect(go("x -gg", rebound)).toBe("https://www.google.com/search?q=x");
    expect(go("x -g", rebound)).toBe("https://www.google.com/search?q=x%20-g");
  });

  it("removed engines are gone, shortcuts included", () => {
    const c = config({ engines: BUILTIN_ENGINES.filter((e) => e.id !== "bing") });
    expect(go("x -b", c)).toBe("https://www.google.com/search?q=x%20-b");
    expect(missingBuiltins(c).map((e) => e.id)).toEqual(["bing"]);
  });

  it("can be switched off", () => {
    expect(go("cats -d", config({ shortcuts: false }))).toBe("https://www.google.com/search?q=cats%20-d");
  });
});

describe("engine list", () => {
  it("defaults to the built-ins and falls back sensibly", () => {
    expect(engineList(config()).map((e) => e.id)).toEqual(BUILTIN_ENGINES.map((e) => e.id));
    expect(defaultEngine(config({ defaultEngine: "gone" })).id).toBe(BROWSER_ENGINE);
  });

  it("ensureEngines materialises a copy, not the constants", () => {
    const c = config();
    ensureEngines(c)[0]!.name = "Changed";
    expect(BUILTIN_ENGINES[0]!.name).toBe("Google");
    expect(c.engines?.[0]?.name).toBe("Changed");
  });

  it("restores a built-in, dropping a shortcut that is now taken", () => {
    const c = config({ engines: [{ ...mine, shortcut: "b" }] });
    restoreBuiltin(c, "bing");
    restoreBuiltin(c, "duckduckgo");
    expect(c.engines?.map((e) => [e.id, e.shortcut])).toEqual([
      ["mine", "b"],
      ["bing", ""],
      ["duckduckgo", "d"],
    ]);
  });
});

describe("addresses", () => {
  it("opens addresses directly unless a shortcut is used", () => {
    const c = config();
    expect(go("nas.local:8080", c)).toBe("https://nas.local:8080");
    expect(go("192.168.1.10", c)).toBe("http://192.168.1.10");
    expect(go("github.com -g", c)).toBe("https://www.google.com/search?q=github.com");
    expect(go("nas.local", c, false)).toBe("https://www.google.com/search?q=nas.local");
  });
});

describe("unsafe addresses (from an imported backup)", () => {
  const evil = { id: "evil", name: "Evil", url: "javascript:alert('%s')", home: "javascript:alert(1)", shortcut: "x" };
  it("never opens an engine that isn't a web page", () => {
    const c = config({ engines: [evil], defaultEngine: "evil" });
    expect(go("cats", c)).toBeNull();
    expect(go("-x", c)).toBeNull();
  });
  it("searches for an address that could run code instead of opening it", () => {
    expect(go("javascript://%0aalert(1)", config())).toMatch(/^https:\/\/www\.google\.com\/search/);
  });
});

describe("the browser's own engine", () => {
  const untouched = SearchConfigSchema.parse({});
  it("is the default until the user picks another", () => {
    expect(defaultEngine(untouched).id).toBe(BROWSER_ENGINE);
    expect(engineChoices(untouched)[0]?.id).toBe(BROWSER_ENGINE);
    expect(defaultEngine(config({ defaultEngine: "kagi" })).id).toBe("kagi");
  });
  it("shows its real name and icon where the browser tells them (Firefox)", async () => {
    const get = async () => [
      { name: "Bing", isDefault: false },
      { name: "Qwant", isDefault: true, favIconUrl: "data:image/png;base64,AA==" },
    ];
    Object.assign(fakeBrowser, { search: { get } });
    await browserEngine.load();
    expect(engineChoices(untouched, browserEngine)[0]).toMatchObject({
      name: "Browser default (Qwant)",
      icon: "data:image/png;base64,AA==",
    });
    expect(engineChoices(untouched)[0]?.name).toBe("Browser default");
  });
  it("leaves addresses and typed shortcuts to us", () => {
    expect(go("cats", untouched)).toBeNull();
    expect(go("cats -g", untouched)).toContain("google.com/search?q=cats");
    expect(go("nas.local:8080", untouched)).toBe("https://nas.local:8080");
  });
});

describe("built-in icons", () => {
  it("every built-in engine has a bundled icon file", () => {
    for (const e of BUILTIN_ENGINES) {
      expect(e.icon, e.id).toBe(`/engines/${e.id}.png`);
      expect(existsSync(new URL(`../../../public${e.icon}`, import.meta.url)), e.id).toBe(true);
    }
  });
});

describe("validateEngine", () => {
  it("accepts a good engine and reports problems", () => {
    const c = withMine();
    expect(validateEngine(mine, c)).toEqual([]);
    expect(validateEngine({ ...mine, id: "x", shortcut: "g" }, c)).toEqual(["Shortcut -g is already used by Google."]);
    expect(validateEngine({ ...mine, id: "x", shortcut: "MY" }, c)).toEqual(["Shortcut -MY is already used by Mine."]);
    expect(validateEngine({ id: "x", name: "", url: "https://a.b/", shortcut: "a b" }, c)).toEqual([
      "Name is required.",
      "URL must contain %s where the query goes.",
      "Shortcut: letters and digits only (max 12).",
    ]);
  });
});
