import { browser } from "wxt/browser";

export function hostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

/** Accepts "example.com" or "nas.local:8080" and turns it into a proper URL. */
export function normalizeUrl(input: string): string {
  const v = input.trim();
  if (!v) return v;
  // A real scheme ("https://", "mailto:"), not a host followed by a port ("nas.local:8080").
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(v) || /^(mailto|tel|about|chrome|edge|brave|file|data|magnet):/i.test(v)) return v;
  // LAN hosts and IPs rarely have TLS.
  return `http${/^(localhost|\d{1,3}(\.\d{1,3}){3})\b/i.test(v) ? "" : "s"}://${v}`;
}

/** Schemes that run code or carry a whole page in the address; a favourite from someone else's backup must not open one. */
const UNSAFE_SCHEME = /^(javascript|data|vbscript|blob):$/;

/**
 * An address that is fine to open, or undefined for one that could run code. Check at the point of use:
 * addresses also arrive through imported backups, not just through our own forms.
 */
export function safeLink(url: string | undefined): string | undefined {
  const v = url?.trim();
  if (!v) return undefined;
  try {
    // Parsed the way the browser would, so "java\nscript:" and the like are caught too.
    return UNSAFE_SCHEME.test(new URL(v, "https://x.invalid").protocol) ? undefined : v;
  } catch {
    return undefined;
  }
}

/** An absolute http(s) address (`base` resolves relative ones), or undefined for anything else. */
export function webUrl(url: string | null | undefined, base?: string): string | undefined {
  if (!url) return undefined;
  try {
    const u = new URL(url.trim(), base);
    return /^https?:$/.test(u.protocol) ? u.href : undefined;
  } catch {
    return undefined;
  }
}

/** A response's body, or null as soon as it passes `max` bytes, rather than after downloading all of it. */
export async function readBody(res: Response, max: number): Promise<Uint8Array | null> {
  const parts: Uint8Array[] = [];
  let size = 0;
  const reader = res.body?.getReader();
  for (let part = await reader?.read(); part && !part.done; part = await reader!.read()) {
    size += part.value.byteLength;
    if (size > max) {
      void reader!.cancel();
      return null;
    }
    parts.push(part.value);
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.byteLength;
  }
  return out;
}

/** Moves a list's item one or more places, in place; past either end does nothing. */
export function moveItem<T>(list: T[], index: number, delta: number) {
  const to = index + delta;
  if (!(index in list) || to < 0 || to >= list.length) return;
  list.splice(to, 0, ...list.splice(index, 1));
}

/** A site's own icon. Never through a third party: that would tell it which sites (and LAN hosts) someone keeps here. */
export function siteIconUrl(pageUrl: string): string {
  try {
    const u = new URL(pageUrl);
    return /^https?:$/.test(u.protocol) ? `${u.origin}/favicon.ico` : "";
  } catch {
    return "";
  }
}

export function faviconUrl(pageUrl: string, size = 64): string {
  // Firefox gives extensions no access to its saved icons.
  if (import.meta.env.FIREFOX) return siteIconUrl(pageUrl);
  // Chrome/Brave serve favicons from their own cache via the "favicon" permission, no network request.
  const base = browser.runtime.getURL("/_favicon/" as "/");
  return `${base}?pageUrl=${encodeURIComponent(pageUrl)}&size=${size}`;
}

/** The same text always gets the same colour. */
export function colorFor(text: string): string {
  let h = 0;
  for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return `hsl(${h} 55% 45%)`;
}

export function isImageRef(icon: string | undefined): boolean {
  // "/x.png" = a file bundled with the extension.
  return !!icon && /^(https?:|data:image\/|chrome-extension:|moz-extension:|\/[^/])/.test(icon);
}

export function downloadJson(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/** Downscale an uploaded image so it can live in the stored dashboard. */
export async function imageFileToDataUrl(file: File, maxSide = 2560, quality = 0.85): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", quality);
}

export type IconFit = { kind: "fill" | "shape" | "plate"; /** Background colour of a square-backed logo. */ bg?: string };
const fitCache = new Map<string, IconFit>();
const lightCache = new Map<string, boolean>();

/**
 * Whether a logo is mostly light (white GitHub, TrueNAS…) and would vanish on the usual white plate.
 * Average luminance of its solid pixels; transparent and cross-origin (unreadable) images count as not light.
 */
export function logoIsLight(img: HTMLImageElement): boolean {
  const cached = lightCache.get(img.src);
  if (cached !== undefined) return cached;
  let light = false;
  try {
    const n = 32;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = n;
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    ctx.drawImage(img, 0, 0, n, n);
    const data = ctx.getImageData(0, 0, n, n).data;
    let sum = 0;
    let solid = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3]! < 128) continue;
      solid++;
      sum += (0.2126 * data[i]! + 0.7152 * data[i + 1]! + 0.0722 * data[i + 2]!) / 255;
    }
    // Enough logo to judge (≥ 8% of the square), and on average nearly white.
    light = solid >= n * n * 0.08 && sum / solid > 0.86;
  } catch {
    // Tainted canvas (a cross-origin icon): keep the default plate.
  }
  lightCache.set(img.src, light);
  return light;
}

/**
 * How a logo should sit in a round badge, judged from its pixels:
 * - "fill": it has its own square or round background, so it can fill the circle
 *   (square ones report their background colour, so the circle can be painted with it);
 * - "shape": it has its own solid non-round shape (a shield, a play button), so show it as-is;
 * - "plate": a bare glyph on transparency, which needs a plate behind it.
 * Cross-origin images can't be read and fall back to "plate".
 */
export function iconFit(img: HTMLImageElement): IconFit {
  const cached = fitCache.get(img.src);
  if (cached) return cached;
  let fit: IconFit = { kind: "plate" };
  try {
    const n = 32;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = n;
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    ctx.drawImage(img, 0, 0, n, n);
    const data = ctx.getImageData(0, 0, n, n).data;
    const solid = (x: number, y: number) => data[(Math.round(y) * n + Math.round(x)) * 4 + 3]! > 200;

    const corners = [solid(1, 1), solid(n - 2, 1), solid(1, n - 2), solid(n - 2, n - 2)].every(Boolean);
    let ring = 0;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      if (solid(n / 2 - 0.5 + Math.cos(a) * n * 0.44, n / 2 - 0.5 + Math.sin(a) * n * 0.44)) ring++;
    }
    if (corners) {
      const [r, g, b] = data.slice(n * 4 + 4, n * 4 + 7);
      fit = { kind: "fill", bg: `rgb(${r} ${g} ${b})` };
    } else if (ring >= 15) {
      fit = { kind: "fill" };
    } else {
      // Solid share of the logo's bounding box: high for badges, low for outlines and glyphs.
      let x0 = n,
        y0 = n,
        x1 = -1,
        y1 = -1,
        count = 0;
      for (let y = 0; y < n; y++)
        for (let x = 0; x < n; x++)
          if (solid(x, y)) {
            count++;
            x0 = Math.min(x0, x);
            y0 = Math.min(y0, y);
            x1 = Math.max(x1, x);
            y1 = Math.max(y1, y);
          }
      const box = (x1 - x0 + 1) * (y1 - y0 + 1);
      const big = x1 - x0 + 1 >= n * 0.8 || y1 - y0 + 1 >= n * 0.8;
      if (count && big && count / box >= 0.72) fit = { kind: "shape" };
    }
  } catch {
    /* tainted canvas (cross-origin favicon) */
  }
  fitCache.set(img.src, fit);
  return fit;
}

/** For putting user text into translated messages that are rendered as HTML. */
export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}
