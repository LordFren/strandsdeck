import { t } from "@/lib/i18n/core";
import { normalizeUrl, webUrl } from "@/lib/util";
import { getPage, NeedsPermission, type FetchDeps } from "./fetcher";
import { parseFeed } from "./parse";

export type Candidate =
  | { status: "ok"; url: string; title: string; siteUrl?: string; itemCount: number; newest?: string; categories: string[] }
  | { status: "needs-permission"; url: string; origin: string };

export interface Discovery {
  candidates: Candidate[];
  /** The page itself couldn't be read without this permission. */
  blocked?: string;
  error?: string;
}

const COMMON_PATHS = ["/rss", "/feed", "/rss.xml", "/atom.xml", "/feed.xml", "/index.xml"];
const FEED_TYPES = /application\/(rss|atom|feed)\+(xml|json)|application\/xml|text\/xml/i;

/** Feed URLs we can work out without fetching (sites that bury their feeds). */
export function knownFeeds(url: string): string[] {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return [];
  }
  const host = u.hostname.replace(/^(www|old|new)\./, "");
  const parts = u.pathname.split("/").filter(Boolean);
  if (host === "reddit.com" && parts[0] === "r" && parts[1]) return [`https://www.reddit.com/r/${parts[1]}/.rss`];
  if (host === "github.com" && parts.length >= 2) return [`https://github.com/${parts[0]}/${parts[1]}/releases.atom`];
  return [];
}

/** `<link rel="alternate" type="application/rss+xml" href="…">` in an HTML page. */
export function feedLinksInHtml(html: string, pageUrl: string): string[] {
  const doc = new DOMParser().parseFromString(html, "text/html");
  return [...doc.querySelectorAll('link[rel~="alternate"][href]')]
    .filter((l) => FEED_TYPES.test(l.getAttribute("type") ?? ""))
    .flatMap((l) => webUrl(l.getAttribute("href"), pageUrl) ?? []);
}

async function inspect(url: string, deps: FetchDeps): Promise<Candidate | null> {
  try {
    const page = await getPage(url, deps);
    const feed = parseFeed(page.text, page.url);
    const cats = new Set(feed.items.flatMap((i) => i.categories));
    return {
      status: "ok",
      url: page.url,
      title: feed.title,
      siteUrl: feed.siteUrl,
      itemCount: feed.items.length,
      newest: feed.items[0]?.title,
      categories: [...cats],
    };
  } catch (err) {
    if (err instanceof NeedsPermission) return { status: "needs-permission", url, origin: err.origin };
    return null;
  }
}

/**
 * Find the feeds behind whatever the user typed: a feed URL, a site, a YouTube channel,
 * a subreddit or a GitHub repo.
 */
export async function discoverFeeds(input: string, deps: FetchDeps): Promise<Discovery> {
  // Canonical form ("blog.example" → "https://blog.example/"), so it matches what fetch() reports back.
  const url = webUrl(normalizeUrl(input), "https://invalid/");
  if (!url || !input.trim()) return { candidates: [], error: t("news.notAddress") };

  const guesses = knownFeeds(url);
  let found: string[] = [...guesses];
  let pageUrl = url;
  // Sites often block reading their pages but leave the feed open (telex.hu does), so a blocked page
  // doesn't stop us probing; permission is only asked for if nothing else works.
  let pageBlocked: string | undefined;

  try {
    const page = await getPage(url, deps);
    pageUrl = page.url;
    try {
      const feed = parseFeed(page.text, page.url);
      const cats = new Set(feed.items.flatMap((i) => i.categories));
      return {
        candidates: [
          {
            status: "ok",
            url: page.url,
            title: feed.title,
            siteUrl: feed.siteUrl,
            itemCount: feed.items.length,
            newest: feed.items[0]?.title,
            categories: [...cats],
          },
        ],
      };
    } catch {
      found.push(...feedLinksInHtml(page.text, page.url));
    }
  } catch (err) {
    if (err instanceof NeedsPermission) pageBlocked = err.origin;
    else if (!guesses.length) return { candidates: [], error: (err as Error).message };
  }

  const probing = found.length === 0;
  if (probing) {
    const origin = new URL(pageUrl).origin;
    found = COMMON_PATHS.map((p) => origin + p);
  }
  const unique = [...new Set(found)];
  const results = await Promise.all(unique.map((u) => inspect(u, deps)));
  // Probed paths that fail are just guesses; only report permission problems for real links.
  const candidates = results.filter((c): c is Candidate => !!c && !(probing && c.status !== "ok"));
  const byUrl = new Map(candidates.map((c) => [c.url, c]));
  if (!byUrl.size && pageBlocked) return { candidates: [], blocked: pageBlocked };
  return {
    candidates: [...byUrl.values()],
    error: byUrl.size ? undefined : t("news.noFeeds"),
  };
}
