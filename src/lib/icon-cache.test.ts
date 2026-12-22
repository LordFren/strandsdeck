// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { DashboardSchema } from "@/lib/schema";
import { accessFor, iconKey, iconLinks, wantedIcons } from "./icon-cache.ts";

const site = (url: string) => ({ key: new URL(url).origin, url, image: false });

describe("iconKey", () => {
  it("is the site, or the user's own image address", () => {
    expect(iconKey("https://a.example/deep/page?x=1")).toBe("https://a.example");
    expect(iconKey("https://a.example/", "https://cdn.example/i.png")).toBe("https://cdn.example/i.png");
  });
  it("is empty when there is nothing to fetch", () => {
    expect(iconKey("https://a.example/", "data:image/png;base64,AA")).toBe("");
    expect(iconKey("mailto:someone")).toBe("");
    expect(iconKey("")).toBe("");
  });
});

describe("wantedIcons", () => {
  it("lists each site once, from favourites, own engines and news sources", () => {
    const d = DashboardSchema.parse({
      version: 1,
      updatedAt: 1,
      pages: [
        {
          id: "p",
          name: "P",
          widgets: [
            {
              id: "l",
              type: "links",
              x: 0,
              y: 0,
              w: 4,
              h: 4,
              settings: { links: [{ url: "https://a.example/1" }, { url: "https://a.example/2" }] },
            },
            {
              id: "n",
              type: "news",
              x: 0,
              y: 0,
              w: 4,
              h: 4,
              settings: { sources: [{ url: "https://feeds.example/x", siteUrl: "https://b.example/" }] },
            },
            { id: "x", type: "notes", x: 0, y: 0, w: 4, h: 4, settings: { links: "not a list" } },
          ],
        },
      ],
      search: { engines: [{ id: "e", name: "E", url: "https://c.example/?q=%s", shortcut: "" }] },
    });
    expect(wantedIcons(d).map((w) => w.key)).toEqual(["https://a.example", "https://b.example", "https://c.example"]);
  });
});

describe("accessFor", () => {
  it("asks for a named site and its subdomains, over https too", () => {
    expect(accessFor([site("https://www.a.example/x")])).toEqual(["https://*.a.example/*"]);
    expect(accessFor([site("http://a.example/")])).toEqual(["http://*.a.example/*", "https://*.a.example/*"]);
  });
  it("asks for just the machine on a home network", () => {
    expect(accessFor([site("http://192.168.1.5:3000/")])).toEqual(["http://192.168.1.5/*"]);
    expect(accessFor([site("http://nas/")])).toEqual(["http://nas/*"]);
  });
});

describe("iconLinks", () => {
  it("prefers the smallest icon that is large enough, and ends with /favicon.ico", () => {
    const html = `<link rel="icon" sizes="16x16" href="/16.png"><link rel="apple-touch-icon" href="/touch.png">
      <link rel="shortcut icon" sizes="96x96" href="i/96.png"><link rel="stylesheet" href="/a.css"><link rel="icon" href="javascript:1">`;
    expect(iconLinks(html, "https://a.example/dir/")).toEqual([
      "https://a.example/dir/i/96.png",
      "https://a.example/touch.png",
      "https://a.example/16.png",
      "https://a.example/favicon.ico",
    ]);
  });
});
