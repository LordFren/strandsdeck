import { describe, expect, it } from "vitest";
import { ThemeSchema } from "@/lib/schema";
import { darkTextReads, greyOf, scrimFor, toneOf } from "./backdrop";
import { GRADIENT_PRESETS } from "./theme";
import { accentShades, contrast, parseColour, type RGB } from "./colour";

const theme = (type: "gradient" | "color", value: string, dim = 0) => ThemeSchema.parse({ background: { type, value, blur: 0, dim } });

describe("backdrop tone", () => {
  it("tells light gradients from dark ones", () => {
    expect(toneOf(theme("gradient", GRADIENT_PRESETS.Sand!), null)!.mean).toBeGreaterThan(0.18);
    expect(toneOf(theme("gradient", GRADIENT_PRESETS.Mist!), null)!.mean).toBeGreaterThan(0.18);
    for (const k of ["Aurora", "Dusk", "Forest", "Ocean", "Graphite"])
      expect(toneOf(theme("gradient", GRADIENT_PRESETS[k]!), null)!.mean, k).toBeLessThan(0.18);
  });

  it("darkens with the dim overlay", () => {
    const plain = toneOf(theme("color", "#ffffff"), null)!.mean;
    const dim = toneOf(theme("color", "#ffffff", 0.5), null)!.mean;
    expect(dim).toBeLessThan(plain * 0.3);
  });

  it("round-trips luminance to grey", () => {
    expect(greyOf(1)).toBe(255);
    expect(greyOf(0)).toBe(0);
  });

  it("keeps accent lines readable on glass over a white wallpaper in dark mode", () => {
    const glass: RGB = [30 * 0.66 + 255 * 0.34, 30 * 0.66 + 255 * 0.34, 34 * 0.66 + 255 * 0.34];
    for (const a of ["#6366f1", "#f59e0b", "#71717a", "#111827"]) {
      const s = accentShades(a, "dark", [glass]);
      expect(contrast(parseColour(s.line)!, glass), a).toBeGreaterThanOrEqual(3);
    }
  });
});

describe("text on the wallpaper", () => {
  it("follows what is right behind the letters", () => {
    expect(darkTextReads([0.8, 0.7, 0.9])).toBe(true);
    expect(darkTextReads([0.01, 0.02, 0.03])).toBe(false);
    // A dark photo with a light streak under most of the text: white would fail on the streak.
    expect(darkTextReads([0.4, 0.42, 0.45, 0.4, 0.41, 0.43, 0.44, 0.4, 0.42, 0.02])).toBe(true);
  });
});

describe("scrim behind wallpaper text", () => {
  it("is only as strong as the weakest spot needs", () => {
    expect(scrimFor([0.01, 0.02], false, 4.5)).toBe(0); // white on black: none
    expect(scrimFor([0.9, 0.95], true, 4.5)).toBe(0); // ink on white: none
    const a = scrimFor(Array(50).fill(0.33), false, 4.5);
    expect(a).toBeGreaterThan(0);
    // White over a 0.33 grey under a black scrim of that strength reaches 4.5.
    const g = greyOf(0.33) * (1 - a);
    const l = ((g / 255 + 0.055) / 1.055) ** 2.4;
    expect(1.05 / (l + 0.05)).toBeGreaterThanOrEqual(4.45);
  });
});
