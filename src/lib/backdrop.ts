/**
 * Measures how light the background is, so text and accent lines on it can be given enough contrast.
 *
 * - mean: the top centre, where the clock and search box are by default
 * - dark / light: the darkest and lightest tenth
 *
 * Values are relative luminance (0-1). Colours and gradients are read from their colour stops. Photos are
 * sampled once on a small canvas and cached.
 */
import type { Theme } from "@/lib/schema";
import { luminance, parseColour } from "./colour.ts";

export interface Tone {
  mean: number;
  dark: number;
  light: number;
}

const photos = new Map<string, Tone | Promise<Tone | null>>();
/** Each measured photo's luminance at a small size (its own aspect), for reading the tone under one widget. */
const samples = new Map<string, { w: number; h: number; lum: Float32Array }>();
/** What the page shows now (set by applyTheme), so widgets can ask what is behind them. */
let current: { url: string | null; dim: number; tone: Tone | null } = { url: null, dim: 0, tone: null };
const BACKDROP_EVENT = "strandsdeck:backdrop";

export function setCurrentBackdrop(url: string | null, dim: number, tone: Tone | null) {
  current = { url, dim, tone };
  document.dispatchEvent(new Event(BACKDROP_EVENT));
}

function ofColours(value: string): Tone | null {
  const stops = [...value.matchAll(/#[0-9a-f]{6}\b|#[0-9a-f]{3}\b|rgba?\([^)]*\)/gi)].flatMap((m) => {
    const c = parseColour(m[0]);
    return c ? [luminance(c)] : [];
  });
  if (!stops.length) return null;
  return { mean: stops.reduce((a, b) => a + b, 0) / stops.length, dark: Math.min(...stops), light: Math.max(...stops) };
}

/** Samples a photo at 64×36: the top-centre mean and the 10th / 90th percentiles. */
export function measurePhoto(url: string): Promise<Tone | null> {
  const known = photos.get(url);
  if (known) return Promise.resolve(known);
  const job = (async () => {
    try {
      const img = new Image();
      img.decoding = "async";
      img.src = url;
      await img.decode();
      const w = 64,
        h = 36;
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
      // Drawn the way the page shows it: covering the box, centred.
      const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
      const dw = img.naturalWidth * scale,
        dh = img.naturalHeight * scale;
      ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
      const px = ctx.getImageData(0, 0, w, h).data;
      // Also keep a sample in the photo's own proportions, to look up the tone under any spot of the page.
      const sw = 192,
        sh = Math.max(1, Math.round((192 * img.naturalHeight) / img.naturalWidth));
      const own = document.createElement("canvas");
      own.width = sw;
      own.height = sh;
      const octx = own.getContext("2d", { willReadFrequently: true })!;
      octx.drawImage(img, 0, 0, sw, sh);
      const opx = octx.getImageData(0, 0, sw, sh).data;
      const lum = new Float32Array(sw * sh);
      for (let i = 0; i < lum.length; i++) lum[i] = luminance([opx[i * 4]!, opx[i * 4 + 1]!, opx[i * 4 + 2]!]);
      samples.set(url, { w: sw, h: sh, lum });
      const all: number[] = [];
      let sum = 0,
        count = 0;
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const i = (y * w + x) * 4;
          const l = luminance([px[i]!, px[i + 1]!, px[i + 2]!]);
          all.push(l);
          if (x >= w * 0.25 && x < w * 0.75 && y < h * 0.5) ((sum += l), count++);
        }
      all.sort((a, b) => a - b);
      const tone = { mean: sum / count, dark: all[Math.floor(all.length * 0.1)]!, light: all[Math.floor(all.length * 0.9)]! };
      photos.set(url, tone);
      return tone;
    } catch {
      photos.delete(url);
      return null; // unreadable (tainted or broken): callers keep their fallback
    }
  })();
  photos.set(url, job);
  return job;
}

/** The background's dim overlay darkens everything under it (black at `dim` opacity). */
function dimmed(t: Tone, dim: number): Tone {
  if (!dim) return t;
  // Darkening sRGB by (1 − dim) scales luminance by about (1 − dim)^2.2.
  const k = (1 - dim) ** 2.2;
  return { mean: t.mean * k, dark: t.dark * k, light: t.light * k };
}

/** The tone now, if known: colours and gradients always, photos once measured. */
export function toneOf(theme: Theme, imageUrl: string | null): Tone | null {
  const { type, value, dim } = theme.background;
  let t: Tone | null = null;
  if (type === "image") {
    const known = imageUrl ? photos.get(imageUrl) : undefined;
    t = known && !(known instanceof Promise) ? known : null;
  } else t = ofColours(value || (type === "color" ? "" : ""));
  return t && dimmed(t, dim ?? 0);
}

/** Relative luminance back to an 8-bit grey level. */
export function greyOf(l: number): number {
  const v = l <= 0.0031308 ? 12.92 * l : 1.055 * l ** (1 / 2.4) - 0.055;
  return Math.round(Math.min(1, Math.max(0, v)) * 255);
}

type Box = { left: number; top: number; width: number; height: number };

/**
 * The background's luminance behind viewport boxes, one value per sampled point: read from the photo
 * where it is known (the page shows it covering the viewport, centred), else the background's overall tone.
 */
function tonesUnder(boxes: Box[]): number[] | null {
  const sample = current.url ? samples.get(current.url) : undefined;
  if (!sample) return current.tone ? [current.tone.mean] : null;
  // The backdrop layer reaches 60px past each viewport edge (App.svelte .bg), so it is that much larger.
  const pad = 60,
    vw = innerWidth + pad * 2,
    vh = innerHeight + pad * 2;
  const scale = Math.max(vw / sample.w, vh / sample.h);
  const ox = (vw - sample.w * scale) / 2 - pad,
    oy = (vh - sample.h * scale) / 2 - pad;
  const k = (1 - current.dim) ** 2.2;
  const out: number[] = [];
  for (const r of boxes) {
    const x0 = Math.max(0, Math.floor((r.left - ox) / scale)),
      x1 = Math.min(sample.w - 1, Math.floor((r.left + r.width - ox) / scale));
    const y0 = Math.max(0, Math.floor((r.top - oy) / scale)),
      y1 = Math.min(sample.h - 1, Math.floor((r.top + r.height - oy) / scale));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) out.push(sample.lum[y * sample.w + x]! * k);
  }
  return out.length ? out : current.tone ? [current.tone.mean] : null;
}

const WHITE = 1,
  INK = luminance([13, 13, 16]);
/** The scrim layer's grey that just reaches `need` for that text (WCAG, from the luminance targets). */
const greyFor = (dark: boolean, need: number) => greyOf(dark ? need * (INK + 0.05) - 0.05 : (WHITE + 0.05) / need - 0.05);

/**
 * How opaque a scrim of the text's opposite tone must be over these points for the text to reach
 * `need` at its weakest spot (3rd percentile, so a one-pixel glint doesn't drive it): 0 when it already does.
 */
export function scrimFor(lums: number[], darkText: boolean, need: number): number {
  const g = lums.map(greyOf).sort((a, b) => a - b);
  const target = greyFor(darkText, need);
  if (darkText) {
    const worst = g[Math.floor(g.length * 0.03)]!; // the darkest spots
    return worst >= target ? 0 : (target - worst) / (255 - worst);
  }
  const worst = g[Math.ceil(g.length * 0.97) - 1]!; // the lightest spots
  return worst <= target ? 0 : 1 - target / worst;
}
const ratio = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

/**
 * Whether dark text reads better than white on these background points: the colour whose
 * weakest points (10th percentile of contrast) hold up better, so text over a light streak in a
 * dark photo (or the reverse) follows what is right behind the letters, not the whole area's mean.
 */
export function darkTextReads(lums: number[]): boolean {
  const low = (c: number) => {
    const r = lums.map((l) => ratio(c, l)).sort((a, b) => a - b);
    return r[Math.floor(r.length * 0.1)]!;
  };
  return low(INK) > low(WHITE);
}

/** Dark text reads better than white on anything lighter than this (where the two contrasts meet). */
export const DARK_TEXT_ABOVE = 0.18;

/**
 * Text on a surface of its own inside the widget (a button, a field, a glass chip, also one it merely
 * sits over, like a pill over its input): that surface sets its colour, not the wallpaper.
 */
function onOwnSurface(el: HTMLElement, root: HTMLElement, at: DOMRect): boolean {
  const painted = (cs: CSSStyleDeclaration) =>
    (cs.backgroundColor !== "rgba(0, 0, 0, 0)" && cs.backgroundColor !== "transparent") ||
    cs.backgroundImage !== "none" ||
    cs.backdropFilter !== "none";
  const paints = (a: Element) =>
    painted(getComputedStyle(a)) || painted(getComputedStyle(a, "::before")) || painted(getComputedStyle(a, "::after"));
  for (let a: HTMLElement | null = el; a && a !== root; a = a.parentElement) if (paints(a)) return true;
  for (const a of document.elementsFromPoint(at.left + at.width / 2, at.top + at.height / 2)) {
    if (a === root || !root.contains(a)) break;
    if (paints(a)) return true;
  }
  return false;
}

/**
 * For content drawn straight on the wallpaper (frameless widgets): marks each element holding text
 * with data-on="light" or "dark" from the background right behind its own letters, so a time over a
 * dark patch and a date over a light one each get the text colour that reads (WidgetFrame.svelte).
 */
export function readsOnBackdrop(node: HTMLElement, enabled: boolean) {
  let on = enabled;
  let frame = 0;
  let marked = new Set<HTMLElement>();
  const clear = () => {
    for (const el of marked) delete el.dataset.on;
    marked = new Set();
    delete node.dataset.scrim;
    node.style.removeProperty("--scrim-a");
  };
  const check = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      if (!on) return clear();
      // The line boxes of each text-holding element's own text.
      const boxes = new Map<HTMLElement, DOMRect[]>();
      const walk = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
      const range = document.createRange();
      for (let n = walk.nextNode(); n; n = walk.nextNode()) {
        const el = n.parentElement;
        if (!el || !n.textContent?.trim()) continue;
        range.selectNodeContents(n);
        const rects = [...range.getClientRects()].filter((r) => r.width > 0 && r.height > 0);
        if (!rects.length || onOwnSurface(el, node, rects[0]!)) continue;
        boxes.set(el, [...(boxes.get(el) ?? []), ...rects]);
      }
      const next = new Map<HTMLElement, { lums: number[]; need: number; dark: boolean }>();
      for (const [el, list] of boxes) {
        const lums = list.length ? tonesUnder(list) : null;
        if (!lums) continue;
        const cs = getComputedStyle(el);
        const large = parseFloat(cs.fontSize) >= 24 || (parseFloat(cs.fontSize) >= 18.66 && parseInt(cs.fontWeight) >= 700);
        next.set(el, { lums, need: large ? 3 : 4.5, dark: darkTextReads(lums) });
      }
      // Where no text colour reaches its contrast over a busy patch, the widget gets a faint scrim of
      // the opposite tone, just as strong as the weakest text needs; then all its text takes one colour.
      let scrim = 0;
      let dark = false;
      // The photo sample is coarser than the screen, so its peaks are softened: aim 15% above the target.
      const MARGIN = 1.15;
      // Only over a sampled photo: a colour or gradient has no busy patches, and its single mean can't say where.
      const sampled = !!current.url && samples.has(current.url);
      if (sampled && [...next.values()].some((v) => scrimFor(v.lums, v.dark, v.need * MARGIN) > 0)) {
        dark = darkTextReads([...next.values()].flatMap((v) => v.lums));
        for (const v of next.values()) ((v.dark = dark), (scrim = Math.max(scrim, scrimFor(v.lums, dark, v.need * MARGIN))));
      }
      for (const [el, v] of next) el.dataset.on = v.dark ? "light" : "dark";
      for (const el of marked) if (!next.has(el)) delete el.dataset.on;
      marked = new Set(next.keys());
      if (scrim > 0) {
        node.dataset.scrim = dark ? "light" : "dark";
        node.style.setProperty("--scrim-a", Math.min(0.8, scrim + 0.04).toFixed(3));
      } else {
        delete node.dataset.scrim;
        node.style.removeProperty("--scrim-a");
      }
    });
  };
  const ro = new ResizeObserver(check);
  ro.observe(node);
  // New text elements (a different widget body, a list that grew); not plain text changes like a ticking clock.
  const mo = new MutationObserver(check);
  mo.observe(node, { childList: true, subtree: true });
  document.addEventListener(BACKDROP_EVENT, check);
  addEventListener("resize", check);
  // Dragged to another spot in edit mode (a move, not a resize).
  document.addEventListener("pointerup", check);
  check();
  return {
    update(next: boolean) {
      on = next;
      check();
    },
    destroy() {
      cancelAnimationFrame(frame);
      ro.disconnect();
      mo.disconnect();
      clear();
      document.removeEventListener(BACKDROP_EVENT, check);
      removeEventListener("resize", check);
      document.removeEventListener("pointerup", check);
    },
  };
}
