import { describe, expect, it } from "vitest";
import {
  SURFACES,
  accentShades,
  contrast,
  fillFor,
  fit,
  fromOklch,
  hsvToRgb,
  onColour,
  parseColour,
  rgbToHsv,
  toHex,
  toOklch,
  type RGB,
} from "./colour";

const PRESETS = ["#6366f1", "#3b82f6", "#06b6d4", "#10b981", "#f59e0b", "#f43f5e", "#a855f7", "#71717a"];
const STRESS = ["#ffff00", "#e5e7eb", "#111827", "#ff0000", "#ffffff", "#000000", "#00ff00", "#0000ff"];
const rgb = (s: string) => parseColour(s)!;

describe("colour", () => {
  it("round-trips through OKLCH", () => {
    for (const c of [...PRESETS, ...STRESS]) {
      const [L, C, h] = toOklch(rgb(c));
      fromOklch(L, C, h).forEach((v, i) => expect(Math.abs(v - rgb(c)[i]!)).toBeLessThan(1.5));
    }
  });

  it("round-trips through hex and the colour picker's HSV", () => {
    for (const c of [...PRESETS, ...STRESS]) {
      expect(toHex(rgb(c))).toBe(c);
      expect(toHex(hsvToRgb(...rgbToHsv(rgb(c))))).toBe(c);
    }
    expect(parseColour("#fff")).toEqual([255, 255, 255]);
    expect(parseColour("nope")).toBeNull();
  });

  it("leaves an accent alone when it already has the contrast", () => {
    const c = rgb("#6366f1");
    expect(fit(c, [[255, 255, 255]], 3, "darker")).toEqual(c);
  });

  for (const theme of ["dark", "light"] as const) {
    it(`gives every accent readable shades on ${theme} surfaces`, () => {
      for (const c of [...PRESETS, ...STRESS]) {
        const s = accentShades(c, theme);
        for (const surface of SURFACES[theme]) {
          expect(contrast(rgb(s.line), surface), `${c} line`).toBeGreaterThanOrEqual(3);
          expect(contrast(rgb(s.text), surface), `${c} text`).toBeGreaterThanOrEqual(4.5);
        }
        expect(contrast(rgb(s.shine), rgb(s.line)), `${c} shine`).toBeGreaterThanOrEqual(1.5);
      }
    });
  }

  it("keeps the hue when it shifts lightness", () => {
    const [, , h0] = toOklch(rgb("#f59e0b"));
    const [, , h1] = toOklch(rgb(accentShades("#f59e0b", "light").line));
    expect(Math.abs(h1 - h0)).toBeLessThan(0.12);
  });

  it("labels filled accents in black or white, whichever reads", () => {
    for (const c of [...PRESETS, ...STRESS]) {
      const on = onColour(rgb(c));
      const other: RGB = on[0] === 255 ? [13, 13, 16] : [255, 255, 255];
      expect(contrast(on, rgb(c))).toBeGreaterThanOrEqual(contrast(other, rgb(c)));
      // The fill gives way (same hue) when neither black nor white quite reaches 4.5:1.
      const f = fillFor(rgb(c));
      expect(contrast(f.on, f.fill), c).toBeGreaterThanOrEqual(4.5);
    }
  });
});
