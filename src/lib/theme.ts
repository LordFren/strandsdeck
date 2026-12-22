import type { Theme } from "@/lib/schema";
import { wallpaperFor } from "./wallpapers.ts";
import { accentShades, type RGB } from "./colour.ts";
import { DARK_TEXT_ABOVE, greyOf, measurePhoto, setCurrentBackdrop, toneOf, type Tone } from "./backdrop.ts";

export const GRADIENT_PRESETS: Record<string, string> = {
  Aurora:
    "radial-gradient(at 20% 20%, #312e81 0, transparent 50%), radial-gradient(at 80% 0%, #0e7490 0, transparent 50%), radial-gradient(at 70% 90%, #7c3aed 0, transparent 55%), #0b0d14",
  Dusk: "linear-gradient(160deg, #1e1b4b 0%, #4c1d95 45%, #be185d 100%)",
  Forest: "linear-gradient(160deg, #052e16 0%, #14532d 50%, #0f766e 100%)",
  Ocean: "linear-gradient(160deg, #0c4a6e 0%, #1e3a8a 60%, #0f172a 100%)",
  Sand: "linear-gradient(160deg, #fef3c7 0%, #fde68a 40%, #fdba74 100%)",
  Mist: "linear-gradient(160deg, #e0e7ff 0%, #f1f5f9 50%, #dbeafe 100%)",
  Graphite: "linear-gradient(160deg, #18181b 0%, #27272a 100%)",
};
export const DEFAULT_GRADIENT = GRADIENT_PRESETS.Aurora!;

export function backgroundCss(theme: Theme): string {
  const { type, value } = theme.background;
  if (type === "color") return value || "var(--bg)";
  if (type === "image") {
    // Nothing in the address may end the string early.
    const url = value.replace(/["\\\n\r\f]/g, encodeURIComponent);
    return value ? `center / cover no-repeat url("${url}")` : "var(--bg)";
  }
  return value || DEFAULT_GRADIENT;
}

const LIGHT_PRESETS = new Set([GRADIENT_PRESETS.Sand, GRADIENT_PRESETS.Mist]);

/** Whether text straight on a photo or gradient should be dark: a guess from the preset flags, used until
 *  the background's tone is known (see applyTheme). Plain colours are read at once and never get here. */
function backgroundIsLight(theme: Theme): boolean {
  return theme.background.type === "gradient" ? LIGHT_PRESETS.has(theme.background.value) : (wallpaperFor(theme)?.light ?? false);
}

/** The bars' glass (styles.css --glass), the most see-through surface the accent line sits on. */
const GLASS = { dark: { c: [30, 30, 34] as RGB, a: 0.66 }, light: { c: [255, 255, 255] as RGB, a: 0.72 } };

/** The glass over the worst part of the background for that theme (bright for dark glass, dark for light). */
function glassOver(tone: Tone, mode: "dark" | "light"): RGB {
  const g = greyOf(mode === "dark" ? tone.light : tone.dark);
  const { c, a } = GLASS[mode];
  return c.map((v) => v * a + g * (1 - a)) as RGB;
}

let applied: Theme | null = null;

export function applyTheme(theme: Theme) {
  applied = theme;
  const root = document.documentElement;
  const { type, value } = theme.background;
  const prefersDark = typeof matchMedia === "function" && matchMedia("(prefers-color-scheme: dark)").matches;
  const dark = theme.mode === "dark" || (theme.mode === "auto" && prefersDark);
  const resolved = {
    ...theme,
    background: {
      ...theme.background,
      value: type === "gradient" ? value || DEFAULT_GRADIENT : type === "color" ? value || (dark ? "#0c0c0e" : "#eeeeec") : value,
    },
  };
  const tone = toneOf(resolved, type === "image" ? value : null);
  // A photo is measured once; until then the preset flags stand in, then everything is applied again.
  if (!tone && type === "image" && value)
    void measurePhoto(value).then((t) => {
      if (t && applied === theme) applyTheme(theme);
    });
  root.style.setProperty("--accent", theme.accent);
  // Shades of the accent that keep their contrast on each theme (styles.css picks the set per theme),
  // including on the glass bars where they let the background through.
  for (const mode of ["dark", "light"] as const) {
    const s = accentShades(theme.accent, mode, tone ? [glassOver(tone, mode)] : []);
    root.style.setProperty(`--accent-line-${mode}`, s.line);
    root.style.setProperty(`--accent-text-${mode}`, s.text);
    root.style.setProperty(`--shine-${mode}`, s.shine);
    if (mode === "dark") {
      root.style.setProperty("--accent-fill-c", s.fill);
      root.style.setProperty("--on-accent-c", s.onFill);
    }
  }
  root.style.setProperty("--radius", `${theme.radius}px`);
  root.style.setProperty("--widget-opacity", String(theme.widgetOpacity));
  // Very see-through cards: a soft halo in the card's own colour keeps their text readable over busy wallpapers.
  const halo = Math.min(0.9, (0.6 - theme.widgetOpacity) * 2.2);
  if (halo > 0) root.style.setProperty("--card-text-halo", `0 1px 3px rgb(var(--card-rgb) / ${halo.toFixed(2)})`);
  else root.style.removeProperty("--card-text-halo");
  root.dataset.bg = (tone ? tone.mean > DARK_TEXT_ABOVE : backgroundIsLight(theme)) ? "light" : "dark";
  if (theme.mode === "auto") delete root.dataset.theme;
  else root.dataset.theme = theme.mode;
  setCurrentBackdrop(type === "image" ? value || null : null, theme.background.dim ?? 0, tone);
}
