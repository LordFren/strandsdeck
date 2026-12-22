import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ThemeSchema } from "@/lib/schema";
import { WALLPAPERS, wallpaperFor } from "./wallpapers";

const theme = (type: "image" | "color" | "gradient", value: string) => ThemeSchema.parse({ background: { type, value } });
const bundled = (path: string) => existsSync(new URL(`../../public${path}`, import.meta.url));

describe("wallpapers", () => {
  it("every wallpaper has its files and a complete credit", () => {
    for (const w of WALLPAPERS) {
      expect(bundled(w.file), w.file).toBe(true);
      expect(bundled(w.thumb), w.thumb).toBe(true);
      expect(w.title && w.author, w.id).toBeTruthy();
      expect(w.photoUrl).toMatch(/^https:\/\/unsplash\.com\/photos\/[\w-]+\?utm_source=strandsdeck/);
      expect(w.authorUrl).toMatch(/^https:\/\/unsplash\.com\/@[\w-]+\?utm_source=strandsdeck/);
    }
    expect(new Set(WALLPAPERS.map((w) => w.id)).size).toBe(WALLPAPERS.length);
  });

  it("wallpaperFor only matches bundled images", () => {
    const w = WALLPAPERS[3]!;
    expect(wallpaperFor(theme("image", w.file))).toBe(w);
    expect(wallpaperFor(theme("image", "https://example.com/a.jpg"))).toBeUndefined();
    expect(wallpaperFor(theme("color", w.file))).toBeUndefined();
    expect(wallpaperFor(theme("gradient", ""))).toBeUndefined();
  });
});
