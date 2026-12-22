import { describe, expect, it } from "vitest";
import { pageGlyph, pageIconName } from "./page-icons";

describe("pageGlyph", () => {
  it("uses the icon when it is a known Phosphor one", () => {
    expect(pageGlyph({ name: "Work", icon: "ph:briefcase" })).toEqual({ icon: "briefcase" });
  });
  it("falls back to initials", () => {
    expect(pageGlyph({ name: "side projects", icon: "ph:nope" })).toEqual({ text: "SP" });
    expect(pageGlyph({ name: "fun" })).toEqual({ text: "F" });
    expect(pageIconName("🏠")).toBeUndefined();
  });
});
