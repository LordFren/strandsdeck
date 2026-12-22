// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { discoverFeeds, feedLinksInHtml, knownFeeds } from "./discover";
import { fetchFeed, originPattern, type FetchDeps } from "./fetcher";
import { categoriesOf, selectItems, timeAgo } from "./items";
import { FeedParseError, parseFeed } from "./parse";
import { NewsSourceSchema } from "./schema";

/** A made-up newspaper, shaped like the feeds big news sites publish: many items, own namespace, empty content, images as enclosures. */
const SECTIONS = ["Belföld", "Külföld", "Gazdaság", "Sport"];
const DAILY = `<?xml version="1.0" encoding="utf-8"?>
<rss xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:daily="https://daily.example/rss/" version="2.0"><channel>
<title>Daily RSS: Latest</title><link>https://daily.example/rss</link><description>Articles from https://daily.example</description>
${Array.from(
  { length: 50 },
  (_, i) => `<item><title>Árvíztűrő headline number ${i + 1}</title><link>https://daily.example/news/${i + 1}</link>
<category>${SECTIONS[i % SECTIONS.length]}</category><pubDate>Tue, 29 Sep 2026 12:${String(59 - i).padStart(2, "0")}:21 +0200</pubDate>
<author>Example Author</author><description>Summary ${i + 1}.</description>
<enclosure url="https://assets.daily.example/images/${i + 1}.jpg" type="image/jpeg" length="0"/><content:encoded/><daily:slug>story-${i + 1}</daily:slug></item>`,
).join("\n")}
</channel></rss>`;

const ATOM = `<?xml version="1.0"?>
<feed xmlns="http://www.w3.org/2005/Atom" xmlns:media="http://search.yahoo.com/mrss/">
  <title>Releases</title><link href="https://github.com/o/r"/>
  <entry>
    <id>tag:1</id><title>v2.0 &amp; more</title>
    <link rel="alternate" href="/o/r/releases/v2"/>
    <updated>2026-09-28T10:00:00Z</updated>
    <author><name>Octo</name></author>
    <category term="release" label="Release"/>
    <media:thumbnail url="https://img.example/t.png"/>
    <content type="html">&lt;p&gt;Big &lt;b&gt;update&lt;/b&gt;&lt;/p&gt;</content>
  </entry>
</feed>`;

const RDF = `<?xml version="1.0"?>
<rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#" xmlns="http://purl.org/rss/1.0/" xmlns:dc="http://purl.org/dc/elements/1.1/">
  <channel><title>Old school</title><link>https://old.example/</link></channel>
  <item><title>First</title><link>https://old.example/1</link><dc:date>2026-09-27T08:00:00Z</dc:date><dc:creator>Ann</dc:creator></item>
</rdf:RDF>`;

const RSS_TRICKY = `<?xml version="1.0"?>
<rss version="2.0" xmlns:content="http://purl.org/rss/1.0/modules/content/"><channel>
  <title><![CDATA[Tricky & Co]]></title><link>https://t.example</link>
  <item>
    <title>Caf&#233; opens</title>
    <guid isPermaLink="false">abc-1</guid>
    <link>/news/cafe</link>
    <description><![CDATA[<p>Hello <img src="/img/cafe.jpg"> world</p><script>alert(1)</script>]]></description>
    <pubDate>Mon, 28 Sep 2026 09:00:00 +0200</pubDate>
  </item>
  <item><title>Bad link</title><link>javascript:alert(1)</link></item>
</channel></rss>`;

const JSONFEED = JSON.stringify({
  version: "https://jsonfeed.org/version/1.1",
  title: "JSON news",
  home_page_url: "https://j.example",
  items: [
    { id: 7, url: "https://j.example/7", title: "Seven", content_text: "Plain", tags: ["x"], date_published: "2026-09-28T12:00:00Z" },
  ],
});

describe("parseFeed", () => {
  it("parses a large newspaper feed", () => {
    const f = parseFeed(DAILY, "https://daily.example/rss");
    expect(f.title).toBe("Daily RSS: Latest");
    expect(f.items).toHaveLength(50);
    const first = f.items[0]!;
    expect(first.link).toMatch(/^https:\/\/daily\.example\//);
    expect(first.title.length).toBeGreaterThan(10);
    expect(first.image).toMatch(/^https:\/\/assets\.daily\.example\//);
    expect(first.categories.length).toBeGreaterThan(0);
    expect(typeof first.published).toBe("number");
    expect(categoriesOf(f.items).length).toBeGreaterThan(2);
  });

  it("parses Atom, RDF and JSON Feed", () => {
    const atom = parseFeed(ATOM, "https://github.com/o/r/releases.atom");
    expect(atom.items[0]).toMatchObject({
      title: "v2.0 & more",
      link: "https://github.com/o/r/releases/v2",
      summary: "Big update",
      image: "https://img.example/t.png",
      categories: ["Release"],
      author: "Octo",
    });
    const rdf = parseFeed(RDF, "https://old.example/rss");
    expect(rdf.items[0]).toMatchObject({ title: "First", author: "Ann", link: "https://old.example/1" });
    expect(rdf.items[0]!.published).toBe(Date.parse("2026-09-27T08:00:00Z"));
    const json = parseFeed(JSONFEED, "https://j.example/feed.json");
    expect(json.items[0]).toMatchObject({ id: "7", title: "Seven", summary: "Plain", categories: ["x"] });
  });

  it("decodes entities, strips HTML, resolves relative URLs and drops unsafe links", () => {
    const f = parseFeed(RSS_TRICKY, "https://t.example/rss");
    expect(f.title).toBe("Tricky & Co");
    expect(f.items[0]).toMatchObject({
      id: "abc-1",
      title: "Café opens",
      link: "https://t.example/news/cafe",
      image: "https://t.example/img/cafe.jpg",
    });
    expect(f.items[0]!.summary).toBe("Hello world");
    expect(f.items[1]!.link).toBe("");
  });

  it("rejects things that aren't feeds", () => {
    expect(() => parseFeed("<html><body>hi</body></html>", "https://x")).toThrow(FeedParseError);
    expect(() => parseFeed("not xml at all", "https://x")).toThrow(FeedParseError);
    expect(() => parseFeed('{"a":1}', "https://x")).toThrow(FeedParseError);
    expect(() => parseFeed("<rss><channel><item>", "https://x")).toThrow(FeedParseError);
  });
});

describe("selectItems", () => {
  const now = Date.parse("2026-09-29T12:00:00Z");
  const src = (id: string, url: string, over = {}) => NewsSourceSchema.parse({ id, url, title: id, ...over });
  const item = (id: string, hoursAgo: number | undefined, cats: string[] = [], title = id) => ({
    id,
    title,
    link: `https://x/${id}`,
    summary: "",
    categories: cats,
    published: hoursAgo === undefined ? undefined : now - hoursAgo * 3_600_000,
  });
  const cache = {
    a: [item("a1", 1, ["Belföld"]), item("a2", 30, ["Sport"]), item("dup", 2)],
    b: [item("b1", 0.5, [], "Crypto crash"), item("dup", 2), item("b3", undefined)],
  };
  const opts = { maxAgeHours: 0, muted: [], limit: 50 };

  it("merges, dedupes and sorts newest first (undated last)", () => {
    const out = selectItems([src("A", "a"), src("B", "b")], cache, opts, now);
    expect(out.map((i) => i.id)).toEqual(["b1", "a1", "dup", "a2", "b3"]);
    expect(out[0]!.key).toBe("b|b1");
  });

  it("filters by category, age, muted words, source and enabled", () => {
    const run = (sources: ReturnType<typeof src>[], o = {}) => selectItems(sources, cache, { ...opts, ...o }, now).map((i) => i.id);
    expect(run([src("A", "a", { categories: ["belföld"] })])).toEqual(["a1"]);
    expect(run([src("A", "a"), src("B", "b")], { maxAgeHours: 24 })).toEqual(["b1", "a1", "dup"]);
    expect(run([src("A", "a"), src("B", "b")], { muted: [" CRYPTO "] })).not.toContain("b1");
    expect(run([src("A", "a"), src("B", "b")], { sourceId: "B" })).toEqual(["b1", "dup", "b3"]);
    expect(run([src("A", "a", { enabled: false }), src("B", "b")])).toEqual(["b1", "dup", "b3"]);
    expect(run([src("A", "a"), src("B", "b")], { limit: 2 })).toEqual(["b1", "a1"]);
  });

  it("takes at most perSource newest articles from each source", () => {
    const run = (o = {}) => selectItems([src("A", "a"), src("B", "b")], cache, { ...opts, ...o }, now).map((i) => i.id);
    const all = run();
    const one = run({ perSource: 1 });
    // One per source, each source's newest, still merged newest first.
    expect(one).toHaveLength(2);
    expect(one).toEqual(all.filter((id) => one.includes(id)));
    expect(run({ perSource: 50 })).toEqual(all);
  });

  it("formats relative times", () => {
    expect(timeAgo(now - 20_000, now)).toBe("now");
    expect(timeAgo(now - 12 * 60_000, now)).toBe("12 min");
    expect(timeAgo(now - 5 * 3_600_000, now)).toBe("5 h");
    expect(timeAgo(now - 3 * 86_400_000, now)).toBe("3 d");
    expect(timeAgo(undefined, now)).toBe("");
  });
});

// network: a fake web, keyed by URL
type Route = { status?: number; body?: string; type?: string; cors?: boolean; etag?: string };
function fakeWeb(
  routes: Record<string, Route>,
  granted: string[] = [],
): FetchDeps & { calls: { url: string; headers: Record<string, string> }[] } {
  const calls: { url: string; headers: Record<string, string> }[] = [];
  return {
    calls,
    hasPermission: async (p) => granted.includes(p),
    fetch: (async (input: string, init?: RequestInit) => {
      const url = String(input);
      calls.push({ url, headers: (init?.headers ?? {}) as Record<string, string> });
      const r = routes[url];
      // No route or a CORS-closed site without permission: fetch() rejects, like a browser would.
      if (!r || (r.cors === false && !granted.includes(originPattern(url)))) throw new TypeError("Failed to fetch");
      const h = (init?.headers ?? {}) as Record<string, string>;
      if (r.etag && h["If-None-Match"] === r.etag) return new Response(null, { status: 304 });
      return new Response(r.body ?? "", {
        status: r.status ?? 200,
        headers: { "content-type": r.type ?? "text/xml", ...(r.etag ? { etag: r.etag } : {}) },
      });
    }) as typeof fetch,
  };
}

describe("fetchFeed", () => {
  it("returns items, uses ETags, and reports permission problems", async () => {
    const web = fakeWeb({
      "https://daily.example/rss": { body: DAILY, etag: '"v1"' },
      "https://closed.example/rss": { body: RDF, cors: false },
      "https://down.example/rss": { status: 503 },
    });
    const ok = await fetchFeed("https://daily.example/rss", web);
    expect(ok.status).toBe("ok");
    expect(ok.status === "ok" && ok.etag).toBe('"v1"');
    expect((await fetchFeed("https://daily.example/rss", web, { etag: '"v1"' })).status).toBe("not-modified");
    expect(await fetchFeed("https://closed.example/rss", web)).toEqual({ status: "needs-permission", origin: "https://closed.example/*" });
    expect(await fetchFeed("https://down.example/rss", web)).toEqual({ status: "error", message: "HTTP 503" });
    expect(await fetchFeed("https://gone.example/rss", { ...web, hasPermission: async () => true })).toEqual({
      status: "error",
      message: "Couldn't connect",
    });
  });

  it("stops reading a page as soon as it is too large", async () => {
    let sent = 0;
    const endless = new ReadableStream<Uint8Array>({
      pull(c) {
        sent++;
        c.enqueue(new Uint8Array(256 * 1024).fill(65));
      },
    });
    const web: FetchDeps = { fetch: async () => new Response(endless), hasPermission: async () => true };
    expect(await fetchFeed("https://big.example/rss", web)).toEqual({ status: "error", message: "Too large" });
    expect(sent).toBeLessThan(12); // 2 MB is 8 parts
  });

  it("works once the permission is granted", async () => {
    const web = fakeWeb({ "https://closed.example/rss": { body: RDF, cors: false } }, ["https://closed.example/*"]);
    expect((await fetchFeed("https://closed.example/rss", web)).status).toBe("ok");
  });
});

describe("discoverFeeds", () => {
  it("accepts a direct feed URL", async () => {
    const web = fakeWeb({ "https://daily.example/rss": { body: DAILY } });
    const d = await discoverFeeds("daily.example/rss", web);
    expect(d.candidates).toHaveLength(1);
    expect(d.candidates[0]).toMatchObject({ status: "ok", url: "https://daily.example/rss", title: "Daily RSS: Latest" });
  });

  it("finds <link rel=alternate> feeds on a page, resolving relative hrefs", async () => {
    const html = `<html><head>
      <link rel="alternate" type="application/rss+xml" title="All" href="/feed.xml">
      <link rel="alternate" type="application/atom+xml" href="https://cdn.example/atom">
      <link rel="alternate" hreflang="de" href="/de">
    </head></html>`;
    expect(feedLinksInHtml(html, "https://blog.example/post")).toEqual(["https://blog.example/feed.xml", "https://cdn.example/atom"]);
    const web = fakeWeb({
      "https://blog.example/": { body: html, type: "text/html" },
      "https://blog.example/feed.xml": { body: RSS_TRICKY },
      "https://cdn.example/atom": { body: ATOM, cors: false },
    });
    const d = await discoverFeeds("blog.example", web);
    expect(d.candidates.map((c) => c.status)).toEqual(["ok", "needs-permission"]);
    expect(d.candidates[1]).toMatchObject({ origin: "https://cdn.example/*" });
  });

  it("probes common paths when the page lists nothing", async () => {
    const web = fakeWeb({
      "https://quiet.example/": { body: "<html></html>", type: "text/html" },
      "https://quiet.example/feed": { body: RDF },
    });
    const d = await discoverFeeds("https://quiet.example/", web);
    expect(d.candidates.map((c) => c.url)).toEqual(["https://quiet.example/feed"]);
  });

  it("still finds an open feed when the site's pages are closed", async () => {
    const web = fakeWeb({
      "https://daily.example/": { body: "<html></html>", type: "text/html", cors: false },
      "https://daily.example/rss": { body: DAILY },
    });
    const d = await discoverFeeds("daily.example", web);
    expect(d.candidates.map((c) => [c.status, c.url])).toEqual([["ok", "https://daily.example/rss"]]);
  });

  it("asks for permission when the site itself is closed", async () => {
    const web = fakeWeb({ "https://closed.example/": { body: "<html></html>", type: "text/html", cors: false } });
    expect(await discoverFeeds("closed.example", web)).toEqual({ candidates: [], blocked: "https://closed.example/*" });
  });

  it("knows Reddit and GitHub feed shapes", () => {
    expect(knownFeeds("https://www.reddit.com/r/selfhosted/top/")).toEqual(["https://www.reddit.com/r/selfhosted/.rss"]);
    expect(knownFeeds("https://github.com/gridstack/gridstack.js")).toEqual(["https://github.com/gridstack/gridstack.js/releases.atom"]);
    expect(knownFeeds("https://example.com/r/x")).toEqual([]);
  });

  it("reports when nothing is found", async () => {
    const web = fakeWeb({ "https://none.example/": { body: "<html></html>", type: "text/html" } });
    expect(await discoverFeeds("none.example", web)).toEqual({ candidates: [], error: "No feeds found on that site." });
  });
});
