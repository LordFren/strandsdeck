import { globSync, readFileSync } from "node:fs";
import { expect, it } from "vitest";

// The build's CSS minifier (Lightning CSS) drops translate, scale and rotate from a rule that also sets transform.
// It looks right in the source and breaks only in the built extension, as the bar's tooltips once did.
it("no style rule combines transform with translate, scale or rotate", () => {
  const clashes = globSync("src/**/*.{svelte,css}").flatMap((file) => {
    const text = readFileSync(file, "utf8");
    const css = (file.endsWith(".css") ? text : (text.match(/<style>[\s\S]*<\/style>/)?.[0] ?? "")).replace(/\/\*[\s\S]*?\*\//g, "");
    return [...css.matchAll(/([^{};]*)\{([^{}]*)\}/g)]
      .filter(([, , rule]) => /(^|[\s;])transform\s*:/.test(rule!) && /(^|[\s;])(translate|scale|rotate)\s*:/.test(rule!))
      .map(([, selector]) => `${file}: ${selector!.trim()}`);
  });
  expect(clashes).toEqual([]);
});
