import { describe, expect, it } from "vitest";
import { LOCALES, resolveLocale, setLanguage, t, translate, type Message, type MessageKey } from "./core";
import { en } from "./locales/en";

const placeholders = (m: Message) =>
  [...new Set((typeof m === "string" ? [m] : Object.values(m)).flatMap((s) => s.match(/\{\w+\}/g) ?? []))].sort();
const tags = (m: Message) => (typeof m === "string" ? m : m.other).match(/<\/?\w+>/g)?.sort() ?? [];

describe("translations", () => {
  for (const [code, { messages }] of Object.entries(LOCALES).filter(([c]) => c !== "en")) {
    it(`${code} uses the same placeholders and markup as English`, () => {
      for (const key of Object.keys(en) as MessageKey[]) {
        const msg = messages[key];
        expect(msg, key).toBeDefined();
        if (typeof en[key] === "string") expect(typeof msg, key).toBe("string");
        else expect((msg as { other?: string }).other, key).toBeTypeOf("string");
        // A plural form may leave out {n} ("one widget"), so compare against the union of forms.
        const mine = placeholders(msg);
        for (const p of mine) expect(placeholders(en[key]), `${code} ${key} has unknown ${p}`).toContain(p);
        if (typeof en[key] === "string") expect(mine, `${code} ${key}`).toEqual(placeholders(en[key]));
        expect(tags(msg), `${code} ${key} markup`).toEqual(tags(en[key]));
      }
    });
  }
});

describe("resolveLocale", () => {
  it("prefers the explicit choice, then the first supported browser language, then English", () => {
    expect(resolveLocale("de", ["hu-HU"])).toBe("de");
    expect(resolveLocale("auto", ["ja-JP", "hu-HU", "en-US"])).toBe("hu");
    expect(resolveLocale("auto", ["ja-JP"])).toBe("en");
    expect(resolveLocale("xx", ["fr-CA"])).toBe("fr");
  });
});

describe("translate", () => {
  it("fills placeholders and picks plural forms", () => {
    expect(translate("en", "pages.widgetCount", { n: 1 })).toBe("1 widget");
    expect(translate("en", "pages.widgetCount", { n: 3 })).toBe("3 widgets");
    expect(translate("fr", "news.newCount", { n: 0 })).toBe("0 nouveau"); // French counts 0 as singular
    expect(translate("hu", "engines.err.shortcutTaken", { key: "g", engine: "Google" })).toBe("A -g rövidítést már használja: Google.");
  });

  it("follows setLanguage", () => {
    setLanguage("de");
    expect(t("common.save")).toBe("Speichern");
    setLanguage("auto");
  });
});
