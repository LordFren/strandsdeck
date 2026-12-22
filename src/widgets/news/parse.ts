import { webUrl } from "@/lib/util";

/** A normalised article from any feed format. */
export interface FeedItem {
  id: string;
  title: string;
  link: string;
  summary: string;
  image?: string;
  categories: string[];
  author?: string;
  /** ms since epoch */
  published?: number;
}

export interface ParsedFeed {
  title: string;
  siteUrl?: string;
  items: FeedItem[];
}

export class FeedParseError extends Error {}

/** Most articles kept from one fetch of a feed: the ceiling for the per-source setting. */
export const MAX_ITEMS = 50;
const SUMMARY_LENGTH = 280;

/** Parse RSS 2.0, RSS 1.0 (RDF), Atom or JSON Feed. Throws FeedParseError when `text` isn't a feed. */
export function parseFeed(text: string, feedUrl: string): ParsedFeed {
  const trimmed = text.trimStart();
  if (trimmed.startsWith("{")) return parseJsonFeed(trimmed, feedUrl);
  if (!trimmed.startsWith("<")) throw new FeedParseError("Not a feed");

  const doc = new DOMParser().parseFromString(text, "application/xml");
  if (doc.getElementsByTagName("parsererror").length) throw new FeedParseError("Not valid XML");
  const root = doc.documentElement;
  switch (root?.localName) {
    case "rss": {
      const channel = child(root, "channel");
      if (!channel) throw new FeedParseError("RSS without a channel");
      return fromRss(channel, children(channel, "item"), feedUrl);
    }
    case "RDF":
      return fromRss(child(root, "channel") ?? root, children(root, "item"), feedUrl);
    case "feed":
      return fromAtom(root, feedUrl);
    default:
      throw new FeedParseError(`Not a feed (<${root?.localName}>)`);
  }
}

// RSS 2.0 / RDF

function fromRss(channel: Element, itemEls: Element[], base: string): ParsedFeed {
  const items = itemEls.slice(0, MAX_ITEMS).flatMap((el): FeedItem[] => {
    const guidEl = child(el, "guid");
    const guid = text(guidEl);
    const guidIsLink = guidEl?.getAttribute("isPermaLink") !== "false" && /^https?:\/\//i.test(guid);
    const link = webUrl(text(child(el, "link")) || (guidIsLink ? guid : ""), base) ?? "";
    const title = plain(text(child(el, "title")));
    if (!link && !title) return [];
    const html = text(child(el, "encoded")) || text(child(el, "description"));
    return [
      {
        id: guid || link || `${title}|${text(child(el, "pubDate"))}`,
        title: title || link,
        link,
        summary: summarise(html),
        image: rssImage(el, html, base),
        categories: children(el, "category")
          .map((c) => plain(text(c)))
          .filter(Boolean),
        author: plain(text(child(el, "creator")) || text(child(el, "author"))) || undefined,
        published: date(text(child(el, "pubDate")) || text(child(el, "date"))),
      },
    ];
  });
  return {
    title: plain(text(child(channel, "title"))) || hostOf(base),
    siteUrl: webUrl(text(child(channel, "link")), base),
    items,
  };
}

function rssImage(el: Element, html: string, base: string): string | undefined {
  for (const enc of children(el, "enclosure")) {
    const type = enc.getAttribute("type") ?? "";
    const url = enc.getAttribute("url") ?? "";
    if (type.startsWith("image/") || /\.(jpe?g|png|webp|gif|avif)(\?|$)/i.test(url)) return webUrl(url, base);
  }
  return mediaImage(el, base) ?? firstImage(html, base);
}

// Atom

function fromAtom(feed: Element, base: string): ParsedFeed {
  const items = children(feed, "entry")
    .slice(0, MAX_ITEMS)
    .flatMap((el): FeedItem[] => {
      const link = webUrl(atomLink(el), base) ?? "";
      const title = plain(text(child(el, "title")));
      if (!link && !title) return [];
      const html = text(child(el, "content")) || text(child(el, "summary")) || text(child(child(el, "group"), "description"));
      const enclosure = children(el, "link").find(
        (l) => l.getAttribute("rel") === "enclosure" && (l.getAttribute("type") ?? "").startsWith("image/"),
      );
      return [
        {
          id: text(child(el, "id")) || link || title,
          title: title || link,
          link,
          summary: summarise(html),
          image: webUrl(enclosure?.getAttribute("href"), base) ?? mediaImage(el, base) ?? firstImage(html, base),
          categories: children(el, "category")
            .map((c) => c.getAttribute("label") || c.getAttribute("term") || "")
            .filter(Boolean),
          author: plain(text(child(child(el, "author"), "name"))) || undefined,
          published: date(text(child(el, "published")) || text(child(el, "updated"))),
        },
      ];
    });
  return { title: plain(text(child(feed, "title"))) || hostOf(base), siteUrl: webUrl(atomLink(feed), base), items };
}

function atomLink(el: Element): string {
  const links = children(el, "link");
  const alt = links.find((l) => (l.getAttribute("rel") ?? "alternate") === "alternate") ?? links[0];
  return alt?.getAttribute("href") ?? "";
}

// JSON Feed

interface JsonFeed {
  version?: string;
  title?: string;
  home_page_url?: string;
  items?: {
    id?: string | number;
    url?: string;
    title?: string;
    summary?: string;
    content_text?: string;
    content_html?: string;
    image?: string;
    banner_image?: string;
    tags?: unknown[];
    date_published?: string;
    authors?: { name?: string }[];
    author?: { name?: string };
  }[];
}

function parseJsonFeed(text: string, base: string): ParsedFeed {
  let json: JsonFeed;
  try {
    json = JSON.parse(text) as JsonFeed;
  } catch {
    throw new FeedParseError("Not valid JSON");
  }
  if (!String(json.version ?? "").includes("jsonfeed")) throw new FeedParseError("Not a JSON Feed");
  const items = (json.items ?? []).slice(0, MAX_ITEMS).flatMap((it): FeedItem[] => {
    const link = webUrl(it.url, base) ?? "";
    const title = plain(it.title ?? "");
    if (!link && !title) return [];
    const html = it.content_html ?? "";
    return [
      {
        id: String(it.id ?? (link || title)),
        title: title || link,
        link,
        summary: summarise(it.summary ?? it.content_text ?? html),
        image: webUrl(it.image ?? it.banner_image, base) ?? firstImage(html, base),
        categories: (it.tags ?? []).filter((t): t is string => typeof t === "string"),
        author: it.authors?.[0]?.name ?? it.author?.name,
        published: date(it.date_published),
      },
    ];
  });
  return { title: json.title || hostOf(base), siteUrl: webUrl(json.home_page_url, base), items };
}

// helpers

/** Direct children by local name, ignoring namespace prefixes (content:encoded → "encoded"). */
function children(el: Element | null | undefined, name: string): Element[] {
  return el ? [...el.children].filter((c) => c.localName === name) : [];
}

function child(el: Element | null | undefined, name: string): Element | undefined {
  return children(el, name)[0];
}

function text(el: Element | null | undefined): string {
  return el?.textContent?.trim() ?? "";
}

function mediaImage(el: Element, base: string): string | undefined {
  for (const g of [el, ...children(el, "group")]) {
    for (const name of ["thumbnail", "content"]) {
      for (const m of children(g, name)) {
        const url = m.getAttribute("url");
        const kind = m.getAttribute("medium") ?? m.getAttribute("type") ?? "image";
        if (url && (name === "thumbnail" || kind.startsWith("image"))) return webUrl(url, base);
      }
    }
  }
  return undefined;
}

/** Parsing HTML with DOMParser is inert: no scripts run and no images load. */
function htmlDoc(html: string): Document | null {
  return /[<&]/.test(html) ? new DOMParser().parseFromString(html, "text/html") : null;
}

function plain(s: string): string {
  const doc = htmlDoc(s);
  // Scripts and styles are inert here, but their source text isn't something to show.
  doc?.querySelectorAll("script, style, noscript").forEach((n) => n.remove());
  return (doc ? (doc.body?.textContent ?? "") : s).replace(/\s+/g, " ").trim();
}

function summarise(html: string): string {
  const t = plain(html);
  return t.length > SUMMARY_LENGTH ? `${t.slice(0, SUMMARY_LENGTH - 1).trimEnd()}…` : t;
}

function firstImage(html: string, base: string): string | undefined {
  return webUrl(htmlDoc(html)?.querySelector("img[src]")?.getAttribute("src"), base);
}

function date(value: string | undefined): number | undefined {
  if (!value) return undefined;
  const t = Date.parse(value);
  return Number.isNaN(t) ? undefined : t;
}

export function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}
