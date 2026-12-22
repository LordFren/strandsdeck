import { describe, expect, it } from "vitest";
import { escapeHtml, isImageRef, moveItem, normalizeUrl, readBody, safeLink, siteIconUrl, webUrl } from "./util.ts";

describe("safeLink", () => {
  it("lets ordinary addresses through untouched", () => {
    for (const ok of [
      "https://a.example/x?y#z",
      "http://nas.local:8080",
      "file:///C:/a.html",
      "mailto:a@b.example",
      "chrome://settings",
      "steam://run/1",
    ])
      expect(safeLink(ok)).toBe(ok);
  });
  it("blocks addresses that can run code, however they are written", () => {
    for (const bad of [
      "javascript:alert(1)",
      " JavaScript:alert(1)",
      "java\nscript:alert(1)",
      "\u0001javascript:alert(1)",
      "data:text/html,<script>1</script>",
      "vbscript:x",
      "blob:https://a.example/1",
      "",
      undefined,
    ])
      expect(safeLink(bad), String(bad)).toBeUndefined();
  });
});

describe("webUrl", () => {
  it("accepts http(s) only, resolving relative addresses against a base", () => {
    expect(webUrl("/a", "https://x.example/b")).toBe("https://x.example/a");
    expect(webUrl("http://nas.local:3000/d")).toBe("http://nas.local:3000/d");
    for (const bad of ["javascript:alert(1)", "file:///a", "chrome-extension://abc/newtab.html", "nope", "", null])
      expect(webUrl(bad)).toBeUndefined();
  });
});

describe("moveItem", () => {
  const moved = (i: number, delta: number) => {
    const list = ["a", "b", "c"];
    moveItem(list, i, delta);
    return list.join("");
  };
  it("moves within the list and stops at its ends", () => {
    expect(moved(0, 1)).toBe("bac");
    expect(moved(2, -2)).toBe("cab");
    expect(moved(0, -1)).toBe("abc");
    expect(moved(2, 1)).toBe("abc");
    expect(moved(7, -5)).toBe("abc");
  });
});

describe("siteIconUrl", () => {
  it("only ever asks the site itself", () => {
    expect(siteIconUrl("https://www.example.com/a/b?q=1")).toBe("https://www.example.com/favicon.ico");
    expect(siteIconUrl("http://nas.local:8080/ui")).toBe("http://nas.local:8080/favicon.ico");
    expect(siteIconUrl("mailto:a@b.example")).toBe("");
    expect(siteIconUrl("nonsense")).toBe("");
  });
});

describe("normalizeUrl", () => {
  it("adds https when missing", () => {
    expect(normalizeUrl("example.com")).toBe("https://example.com");
    expect(normalizeUrl("http://nas.local:8080")).toBe("http://nas.local:8080");
    expect(normalizeUrl("nas.local:8080")).toBe("https://nas.local:8080");
    expect(normalizeUrl("192.168.1.10:32400/web")).toBe("http://192.168.1.10:32400/web");
    expect(normalizeUrl("localhost:3000")).toBe("http://localhost:3000");
    expect(normalizeUrl("mailto:me@example.com")).toBe("mailto:me@example.com");
  });
});

describe("isImageRef", () => {
  it("tells image addresses from emoji and icon names", () => {
    for (const image of ["https://a.example/i.png", "data:image/png;base64,AA", "/engines/google.png"])
      expect(isImageRef(image)).toBe(true);
    for (const other of ["📺", "ph:house", "data:text/html,x", "javascript:alert(1)", "//a.example/i.png", "", undefined])
      expect(isImageRef(other), String(other)).toBe(false);
  });
});

describe("escapeHtml", () => {
  it("leaves nothing that could end a tag or an attribute", () => {
    expect(escapeHtml(`<img src=x onerror="a('b')"> & co`)).not.toMatch(/[<>"']|&(?!#\d+;)/);
    expect(escapeHtml("Plain text")).toBe("Plain text");
  });
});

describe("readBody", () => {
  it("returns every byte up to the limit, and nothing past it", async () => {
    const text = (n: number) => new Response("x".repeat(n));
    expect((await readBody(text(100), 100))?.length).toBe(100);
    expect(await readBody(text(101), 100)).toBeNull();
    expect((await readBody(new Response(null), 100))?.length).toBe(0);
  });
});
