import { t } from "@/lib/i18n/core";
import { safeLink, webUrl } from "@/lib/util";
import { type SearchConfig, type SearchEngine } from "@/lib/schema";

export type Engine = SearchEngine;

/** Icons live in public/engines/ (see scripts/fetch-engine-icons.mjs). */
export const BUILTIN_ENGINES: readonly Engine[] = [
  { id: "google", name: "Google", url: "https://www.google.com/search?q=%s", shortcut: "g", icon: "/engines/google.png" },
  { id: "duckduckgo", name: "DuckDuckGo", url: "https://duckduckgo.com/?q=%s", shortcut: "d", icon: "/engines/duckduckgo.png" },
  { id: "bing", name: "Bing", url: "https://www.bing.com/search?q=%s", shortcut: "b", icon: "/engines/bing.png" },
  { id: "brave", name: "Brave Search", url: "https://search.brave.com/search?q=%s", shortcut: "br", icon: "/engines/brave.png" },
  { id: "kagi", name: "Kagi", url: "https://kagi.com/search?q=%s", shortcut: "k", icon: "/engines/kagi.png" },
  { id: "startpage", name: "Startpage", url: "https://www.startpage.com/do/search?q=%s", shortcut: "sp", icon: "/engines/startpage.png" },
  { id: "ecosia", name: "Ecosia", url: "https://www.ecosia.org/search?q=%s", shortcut: "e", icon: "/engines/ecosia.png" },
  { id: "youtube", name: "YouTube", url: "https://www.youtube.com/results?search_query=%s", shortcut: "yt", icon: "/engines/youtube.png" },
  {
    id: "wikipedia",
    name: "Wikipedia",
    url: "https://en.wikipedia.org/wiki/Special:Search?search=%s",
    shortcut: "w",
    home: "https://en.wikipedia.org",
    icon: "/engines/wikipedia.png",
  },
  { id: "github", name: "GitHub", url: "https://github.com/search?q=%s", shortcut: "gh", icon: "/engines/github.png" },
  {
    id: "maps",
    name: "Google Maps",
    url: "https://www.google.com/maps/search/%s",
    shortcut: "m",
    home: "https://www.google.com/maps",
    icon: "/engines/maps.png",
  },
];

/** The engines in use: the user's list once customised, otherwise the built-ins. */
export function engineList(config: SearchConfig): Engine[] {
  return config.engines ?? BUILTIN_ENGINES.map((e) => ({ ...e }));
}

/**
 * The browser's own search engine, through its search API. It is the default until the user picks another:
 * Chrome's store requires that of a new tab page that offers other engines.
 */
export const BROWSER_ENGINE = "browser";

/** The engines to choose from, starting with the browser's own. `own`: its real name and icon, where known. */
export function engineChoices(config: SearchConfig, own: { name: string; icon: string } = { name: "", icon: "" }): Engine[] {
  const name = t("engines.browser") + (own.name && ` (${own.name})`);
  return [{ id: BROWSER_ENGINE, name, url: "", shortcut: "", icon: own.icon || undefined }, ...engineList(config)];
}

/** Call before editing so `config.engines` is a real, mutable list. */
export function ensureEngines(config: SearchConfig): Engine[] {
  config.engines ??= BUILTIN_ENGINES.map((e) => ({ ...e }));
  return config.engines;
}

export function defaultEngine(config: SearchConfig): Engine {
  const list = engineChoices(config);
  return list.find((e) => e.id === config.defaultEngine) ?? list[0]!;
}

function findByShortcut(config: SearchConfig, key: string): Engine | undefined {
  const k = key.toLowerCase();
  return engineList(config).find((e) => e.shortcut && e.shortcut.toLowerCase() === k);
}

/** Built-ins that aren't in the list any more (they can be restored). */
export function missingBuiltins(config: SearchConfig): Engine[] {
  const ids = new Set(engineList(config).map((e) => e.id));
  return BUILTIN_ENGINES.filter((e) => !ids.has(e.id));
}

/** Re-add a removed built-in; its shortcut is dropped if something else uses it now. */
export function restoreBuiltin(config: SearchConfig, id: string) {
  const b = BUILTIN_ENGINES.find((e) => e.id === id);
  const list = ensureEngines(config);
  if (!b || list.some((e) => e.id === id)) return;
  list.push({ ...b, shortcut: findByShortcut(config, b.shortcut) ? "" : b.shortcut });
}

interface Resolved {
  engine: Engine;
  query: string;
  viaShortcut: boolean;
}

/** `cats -g` or `-g cats` → Google. Unknown keys (`rm -rf`) are left as part of the query. */
export function resolveQuery(input: string, config: SearchConfig): Resolved {
  const text = input.trim();
  if (config.shortcuts) {
    const prefix = /^-([a-z0-9]+)(?:\s+([\s\S]*))?$/i.exec(text);
    const suffix = /^([\s\S]*?)\s+-([a-z0-9]+)$/i.exec(text);
    for (const [key, rest] of [
      [suffix?.[2], suffix?.[1]],
      [prefix?.[1], prefix?.[2]],
    ]) {
      const engine = key ? findByShortcut(config, key) : undefined;
      if (engine) return { engine, query: (rest ?? "").trim(), viaShortcut: true };
    }
  }
  return { engine: defaultEngine(config), query: text, viaShortcut: false };
}

function looksLikeUrl(q: string): boolean {
  return /^[a-z][a-z0-9+.-]*:\/\/\S+$/i.test(q) || /^(localhost|[\w-]+(\.[\w-]+)+|\d{1,3}(\.\d{1,3}){3})(:\d+)?(\/\S*)?$/i.test(q);
}

function toUrl(q: string): string {
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(q)) return q;
  // LAN hosts and IPs rarely have TLS; public domains almost always do.
  return `http${/^(localhost|\d)/.test(q) ? "" : "s"}://${q}`;
}

export function engineHome(engine: Engine): string | null {
  if (webUrl(engine.home)) return engine.home!;
  const url = webUrl(engine.url.replaceAll("%s", ""));
  return url ? new URL(url).origin : null;
}

/** Where pressing Enter should go, or null when there's nothing to do. */
export function targetUrl(input: string, config: SearchConfig, opts: { detectUrls: boolean }): string | null {
  const { engine, query, viaShortcut } = resolveQuery(input, config);
  if (!query) return viaShortcut ? engineHome(engine) : null;
  if (!viaShortcut && opts.detectUrls && looksLikeUrl(query) && safeLink(toUrl(query))) return toUrl(query);
  if (!engine.url.includes("%s")) return null;
  const target = engine.url.replaceAll("%s", encodeURIComponent(query));
  return webUrl(target) ? target : null;
}

/** Problems with an engine, checked against every other engine. Empty = valid. */
export function validateEngine(engine: Engine, config: SearchConfig): string[] {
  const errors: string[] = [];
  if (!engine.name.trim()) errors.push(t("engines.err.name"));
  if (!/^https?:\/\/\S+$/i.test(engine.url.trim())) errors.push(t("engines.err.urlScheme"));
  else if (!engine.url.includes("%s")) errors.push(t("engines.err.urlQuery"));
  const key = engine.shortcut.trim();
  if (key) {
    if (!/^[a-z0-9]{1,12}$/i.test(key)) errors.push(t("engines.err.shortcutChars"));
    const clash = engineList(config).find((e) => e.id !== engine.id && e.shortcut.toLowerCase() === key.toLowerCase());
    if (clash) errors.push(t("engines.err.shortcutTaken", { key, engine: clash.name }));
  }
  return errors;
}
