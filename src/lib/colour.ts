/**
 * Colour maths for the accent: any colour the user picks keeps its hue, and the shades the UI draws
 * with (hover lines, accent text, labels on filled accents, the shine) are derived so they always
 * reach readable contrast on the current theme's surfaces.
 *
 * Lightness is adjusted in OKLCH (perceptual), so a shade looks like the same colour, only lighter or
 * darker. Contrast is WCAG 2's relative-luminance ratio.
 */

export type RGB = [number, number, number];

/** #rgb, #rrggbb (the # is optional) or rgb()/rgba() to 0–255 channels; null when unreadable. */
export function parseColour(input: string): RGB | null {
  const s = input.trim().toLowerCase();
  let m = /^#?([0-9a-f]{3})$/.exec(s);
  if (m) return [...m[1]!].map((c) => parseInt(c + c, 16)) as RGB;
  m = /^#?([0-9a-f]{6})(?:[0-9a-f]{2})?$/.exec(s);
  if (m) {
    const n = parseInt(m[1]!, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  m = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/.exec(s);
  if (m) return [+m[1]!, +m[2]!, +m[3]!];
  return null;
}

const rgbOf = (hex: string): RGB => parseColour(hex)!;

export function toHex([r, g, b]: RGB): string {
  return (
    "#" +
    [r, g, b]
      .map((v) =>
        Math.round(Math.min(255, Math.max(0, v)))
          .toString(16)
          .padStart(2, "0"),
      )
      .join("")
  );
}

/** To hue 0–360, saturation and value 0–1. */
export function rgbToHsv([r, g, b]: RGB): [number, number, number] {
  const [rr, gg, bb] = [r / 255, g / 255, b / 255];
  const max = Math.max(rr, gg, bb);
  const d = max - Math.min(rr, gg, bb);
  let h = 0;
  if (d) {
    if (max === rr) h = ((gg - bb) / d) % 6;
    else if (max === gg) h = (bb - rr) / d + 2;
    else h = (rr - gg) / d + 4;
    h = (h * 60 + 360) % 360;
  }
  return [h, max ? d / max : 0, max];
}

export function hsvToRgb(h: number, s: number, v: number): RGB {
  const f = (n: number) => {
    const k = (n + h / 60) % 6;
    return (v - v * s * Math.max(0, Math.min(k, 4 - k, 1))) * 255;
  };
  return [f(5), f(3), f(1)];
}

const lin = (c: number) => {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};
const unlin = (v: number) => 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);

export function luminance([r, g, b]: RGB): number {
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

export function contrast(a: RGB, b: RGB): number {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p) as [number, number];
  return (x + 0.05) / (y + 0.05);
}

/** sRGB (0–255) to OKLCH [L 0–1, C, h radians]. */
export function toOklch([r, g, b]: RGB): [number, number, number] {
  const [R, G, B] = [lin(r), lin(g), lin(b)];
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return [L, Math.hypot(a, bb), Math.atan2(bb, a)];
}

/** OKLCH back to linear sRGB, unclamped (out-of-gamut channels fall outside 0–1). */
function oklchToLinear(L: number, C: number, h: number): [number, number, number] {
  const a = C * Math.cos(h),
    b = C * Math.sin(h);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

/** OKLCH to sRGB, lowering chroma until it fits the gamut (so the hue is kept). */
export function fromOklch(L: number, C: number, h: number): RGB {
  let c = C;
  for (let i = 0; i < 24; i++) {
    const v = oklchToLinear(L, c, h);
    if (v.every((x) => x >= -1e-4 && x <= 1 + 1e-4)) return v.map((x) => unlin(Math.min(1, Math.max(0, x)))) as RGB;
    c *= 0.85;
  }
  return oklchToLinear(L, 0, h).map((x) => unlin(Math.min(1, Math.max(0, x)))) as RGB;
}

/**
 * The accent, made lighter or darker (same hue) just enough to reach `min` contrast against every
 * surface in `against`. Starts from the accent itself, so a colour that already works is unchanged.
 * `prefer` picks the direction to try first (toward white on dark themes, toward black on light).
 */
export function fit(accent: RGB, against: RGB[], min: number, prefer: "lighter" | "darker"): RGB {
  const ok = (c: RGB) => against.every((s) => contrast(c, s) >= min);
  if (ok(accent)) return accent;
  const [L, C, h] = toOklch(accent);
  const dirs = prefer === "lighter" ? [1, -1] : [-1, 1];
  for (const dir of dirs) {
    for (let step = 1; step <= 100; step++) {
      const l = L + dir * step * 0.01;
      if (l < 0 || l > 1) break;
      const c = fromOklch(l, C, h);
      if (ok(c)) return c;
    }
  }
  return prefer === "lighter" ? [255, 255, 255] : [0, 0, 0];
}

/** Same hue, lightness shifted by `dl` and chroma scaled by `dc`. */
function shade(c: RGB, dl: number, dc = 1): RGB {
  const [L, C, h] = toOklch(c);
  return fromOklch(Math.min(1, Math.max(0, L + dl)), C * dc, h);
}

/** Black or white text on a filled `c`, whichever reads better. */
export function onColour(c: RGB): RGB {
  const white: RGB = [255, 255, 255],
    black: RGB = [13, 13, 16];
  return contrast(c, white) >= contrast(c, black) ? white : black;
}

/** The surfaces accent shades are checked against, per theme: the card, and a hovered row on it. */
export const SURFACES: Record<"dark" | "light", RGB[]> = {
  dark: [
    [22, 22, 25],
    [37, 37, 40],
    [12, 12, 14],
  ],
  light: [
    [255, 255, 255],
    [238, 238, 236],
    [242, 242, 242],
  ],
};

interface AccentShades {
  line: string;
  text: string;
  shine: string;
  /** A filled accent (buttons, chips) and the label on it. */
  fill: string;
  onFill: string;
}

/**
 * A filled accent and its label: black or white, whichever reads better, and the fill nudged (same hue)
 * away from the label until the label reaches 4.5:1. Most accents are unchanged.
 */
export function fillFor(accent: RGB): { fill: RGB; on: RGB } {
  const on = onColour(accent);
  const fill = fit(accent, [on], 4.6, on[0] === 255 ? "darker" : "lighter");
  return { fill, on };
}

/**
 * Every shade the UI draws the accent with, for one theme.
 * - line: hover frame, focus ring, accent borders (non-text: 3:1).
 * - text: accent-coloured text (4.5:1).
 * - shine: the glint over the line, a clearly different shade of it (1.5:1 against the line): lighter
 *   on dark themes, deeper and richer on light ones (a pale glint on a white card would read as a gap).
 */
export function accentShades(accent: string, theme: "dark" | "light", extra: RGB[] = []): AccentShades {
  const base = parseColour(accent) ?? [99, 102, 241];
  // The theme's own surfaces, plus any the background shows through (glass over the wallpaper).
  const surfaces = [...SURFACES[theme], ...extra];
  const prefer = theme === "dark" ? "lighter" : "darker";
  const line = fit(base, surfaces, 3.2, prefer);
  const text = fit(base, surfaces, 4.6, prefer);
  // Aim a touch above 1.5 so rounding to hex never drops it below.
  const far = (c: RGB) => contrast(rgbOf(toHex(c)), rgbOf(toHex(line))) >= 1.55;
  let shine = line;
  for (let i = 1; i <= 40 && !far(shine); i++) shine = theme === "dark" ? shade(line, 0.02 * i, 0.7) : shade(line, -0.02 * i, 1.25);
  // A line already at white (or black) can't go further that way: shine the other way instead.
  for (let i = 1; i <= 50 && !far(shine); i++) shine = shade(line, (theme === "dark" ? -0.02 : 0.02) * i);
  const { fill, on } = fillFor(base);
  return { line: toHex(line), text: toHex(text), shine: toHex(shine), fill: toHex(fill), onFill: toHex(on) };
}
