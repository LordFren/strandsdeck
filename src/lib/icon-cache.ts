/**
 * Site icons saved on this device, so showing a favourite doesn't contact its site. This file is the part without
 * interface state, for the background script and popup too; the new tab uses site-icons.svelte.ts.
 */
import { browser } from "wxt/browser";
import type { Dashboard } from "@/lib/schema";
import { localKey } from "./local-keys.ts";
import { isImageRef, readBody, webUrl } from "./util.ts";

/** Icon by site ("https://a.example") or by the image address a user chose; "" = looked, but there was none to save. */
export type SavedIcons = Record<string, string>;

export const ICONS_KEY = localKey("site-icons");

/** On in Firefox, which would otherwise ask every site for its icon. Chrome and others have the ones they have seen. */
export const savesIcons = (d: Pick<Dashboard, "saveIcons"> | null | undefined) => d?.saveIcons ?? import.meta.env.FIREFOX;

const isRemote = (icon: string | undefined) => isImageRef(icon) && /^https?:/i.test(icon!);

/** What an icon is saved under: the user's own image address, else the site; "" when there is nothing to fetch. */
export function iconKey(url: string, icon?: string): string {
  if (icon) return isRemote(icon) ? icon : "";
  const page = webUrl(url);
  return page ? new URL(page).origin : "";
}

export interface WantedIcon {
  key: string;
  /** The page to look for an icon on, or the image itself. */
  url: string;
  image: boolean;
}

/** Every icon the dashboard shows that comes from a site: favourites, the user's own search engines and news sources. */
export function wantedIcons(d: Dashboard): WantedIcon[] {
  const all: { url?: string; icon?: string }[] = [];
  for (const w of d.pages.flatMap((p) => p.widgets)) {
    const s = w.settings as { links?: { url: string; icon?: string }[]; sources?: { url: string; siteUrl?: string }[] };
    if (w.type === "links" && Array.isArray(s.links)) all.push(...s.links);
    if (w.type === "news" && Array.isArray(s.sources)) all.push(...s.sources.map((x) => ({ url: x.siteUrl ?? x.url })));
  }
  for (const e of d.search.engines ?? []) all.push({ url: e.home || e.url.replaceAll("%s", ""), icon: e.icon });
  const out = new Map<string, WantedIcon>();
  for (const { url = "", icon } of all) {
    const key = iconKey(url, icon);
    if (key && !out.has(key)) out.set(key, { key, url: icon ? key : url, image: !!icon });
  }
  return [...out.values()];
}

/** The host permissions needed to read these sites (their subdomains too: "a.example" often forwards to "www.a.example"). */
export function accessFor(wanted: WantedIcon[]): string[] {
  const out = new Set<string>();
  for (const { url } of wanted) {
    const { protocol, hostname } = new URL(url);
    const host = hostname.replace(/^www\./, "");
    const named = host.includes(".") && !/^[\d.]+$/.test(host);
    for (const scheme of new Set([protocol, ...(named ? ["https:"] : [])])) out.add(`${scheme}//${named ? "*." : ""}${host}/*`);
  }
  return [...out];
}

const WANTED_PX = 64;

/** The icons a page names for itself, best first, then the traditional /favicon.ico. */
export function iconLinks(html: string, base: string): string[] {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const found = [...doc.querySelectorAll<HTMLLinkElement>("link[rel][href]")].flatMap((l) => {
    const rel = l.getAttribute("rel")!.toLowerCase().split(/\s+/);
    const touch = rel.includes("apple-touch-icon");
    const url = touch || rel.includes("icon") ? webUrl(l.getAttribute("href"), base) : undefined;
    if (!url) return [];
    const vector = l.getAttribute("type") === "image/svg+xml" || /\.svg($|\?)/i.test(url);
    const px = vector ? WANTED_PX : Math.max(0, ...(l.getAttribute("sizes") ?? "").split(/\s+/).map((s) => parseInt(s) || 0));
    return [{ url, px: px || (touch ? 180 : 32) }];
  });
  // The smallest that is large enough; failing that, the largest.
  found.sort((a, b) => {
    const [x, y] = [a.px >= WANTED_PX, b.px >= WANTED_PX];
    return x !== y ? (x ? -1 : 1) : x ? a.px - b.px : b.px - a.px;
  });
  return [...new Set([...found.map((f) => f.url), new URL("/favicon.ico", base).href])];
}

const get = (url: string) => fetch(url, { credentials: "omit", referrerPolicy: "no-referrer", signal: AbortSignal.timeout(10_000) });

/** Draws an image small and square, so what is kept is only ever our own little PNG. */
async function toPng(image: Blob): Promise<string> {
  const src = URL.createObjectURL(image);
  try {
    const img = new Image();
    img.src = src;
    await img.decode();
    const [w, h] = [img.naturalWidth || 96, img.naturalHeight || 96];
    const size = Math.min(96, Math.max(w, h));
    const k = size / Math.max(w, h);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    canvas.getContext("2d")!.drawImage(img, (size - w * k) / 2, (size - h * k) / 2, w * k, h * k);
    return canvas.toDataURL("image/png");
  } finally {
    URL.revokeObjectURL(src);
  }
}

/** Fetches a site's icon as a small PNG data address, or "" when there is none we can read. */
export async function fetchIcon({ url, image }: WantedIcon): Promise<string> {
  let candidates = [url];
  if (!image) {
    try {
      const res = await get(url);
      const html = res.ok ? new TextDecoder().decode((await readBody(res, 2 * 1024 * 1024)) ?? new Uint8Array()) : "";
      candidates = iconLinks(html, res.url || url);
    } catch {
      candidates = [new URL("/favicon.ico", url).href];
    }
  }
  for (const c of candidates.slice(0, 5)) {
    try {
      const res = await get(c);
      const type = res.headers.get("content-type") ?? "";
      const bytes = res.ok && !/^text\//i.test(type) ? await readBody(res, 1024 * 1024) : null;
      if (bytes?.length) return await toPng(new Blob([bytes as BlobPart], { type }));
    } catch {
      // Blocked, broken or not an image: try the next one.
    }
  }
  return "";
}

/** Keeps the icon the browser already shows for a tab. No request, no permission: Firefox hands it over as data. */
export async function rememberTabIcon(pageUrl: string, favIconUrl: string | undefined) {
  const key = iconKey(pageUrl);
  if (!key || !favIconUrl?.startsWith("data:image/") || favIconUrl.length > 100_000) return;
  const got = await browser.storage.local.get(ICONS_KEY);
  await browser.storage.local.set({ [ICONS_KEY]: { ...(got[ICONS_KEY] as SavedIcons | undefined), [key]: favIconUrl } });
}
