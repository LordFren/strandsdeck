import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createDefaultDashboard } from "@/lib/schema";
import { backgroundCss } from "./theme";

describe("backgroundCss", () => {
  it("keeps an image address inside its string", () => {
    const { theme } = createDefaultDashboard();
    theme.background = { type: "image", value: 'https://a.example/x"\\\n); color: red', blur: 0, dim: 0 };
    expect(backgroundCss(theme)).toBe('center / cover no-repeat url("https://a.example/x%22%5C%0A); color: red")');
  });
});

describe("styles.css", () => {
  it("has the same light theme for the system setting and for the user's own choice", () => {
    const css = readFileSync(new URL("./styles.css", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    const rules = (from: RegExp) => {
      const body = css.slice(css.search(from));
      const open = body.indexOf("{", body.search(/:root/));
      return body
        .slice(open + 1, body.indexOf("}", open))
        .replace(/\s+/g, " ")
        .trim();
    };
    const system = rules(/@media \(prefers-color-scheme: light\)/);
    expect(system).toContain("--card-rgb");
    expect(rules(/:root\[data-theme="light"\] \{/)).toBe(system);
  });
});
