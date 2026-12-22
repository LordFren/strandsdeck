// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { renderMarkdown } from "./markdown";

describe("renderMarkdown", () => {
  it("keeps what Markdown makes", () => {
    const html = renderMarkdown("# Hi\n\n- [x] done\n- [ ] todo\n\n**b** [l](https://a.example)\n\n`c`\n\n|a|b|\n|-|-|\n|1|2|");
    for (const part of ["<h1>Hi</h1>", "<strong>b</strong>", 'href="https://a.example"', "<code>c</code>", "<table>"])
      expect(html).toContain(part);
    expect(html.match(/type="checkbox"/g)).toHaveLength(2);
  });

  it("drops scripts and anything that could pass for the app's own interface", () => {
    const html = renderMarkdown(
      [
        "<script>alert(1)</script><img src=x onerror=alert(1)>",
        "[x](javascript:alert(1))",
        '<div style="position:fixed;inset:0" class="btn primary" id="settings">text</div>',
        "<style>body{display:none}</style>",
        '<form action="https://evil.example"><input type="password" name="p"><input><textarea></textarea><button>Log in</button></form>',
        "<dialog open>hey</dialog><iframe src=https://evil.example></iframe><svg><a href=x>y</a></svg>",
      ].join("\n\n"),
    );
    expect(html).not.toMatch(/<script|onerror|javascript:|style|class=|id=|<form|<input|<textarea|<button|<dialog|<iframe|<svg/i);
    expect(html).toContain("text");
  });
});
