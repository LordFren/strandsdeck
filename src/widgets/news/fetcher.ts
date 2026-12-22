import { t } from "@/lib/i18n/core";
import { readBody } from "@/lib/util";
import { FeedParseError, parseFeed, type ParsedFeed } from "./parse";

const TIMEOUT_MS = 10_000;
const MAX_BYTES = 2 * 1024 * 1024;

/** What the network layer needs; injected so it can be tested without a browser. */
export interface FetchDeps {
  fetch: typeof fetch;
  /** Whether the extension already holds a host permission for this origin pattern. */
  hasPermission: (originPattern: string) => Promise<boolean>;
}

export interface Page {
  url: string;
  contentType: string;
  text: string;
  etag?: string;
  lastModified?: string;
  notModified?: boolean;
}

/** The request was blocked, almost certainly by CORS; a host permission for `origin` fixes it. */
export class NeedsPermission extends Error {
  constructor(readonly origin: string) {
    super(`Needs access to ${new URL(origin.replace("/*", "/")).hostname}`);
  }
}

class FetchFailed extends Error {}

/** "https://hvg.hu/rss" → "https://hvg.hu/*" (the pattern permissions.request expects). */
export function originPattern(url: string): string {
  const u = new URL(url);
  return `${u.protocol}//${u.hostname}/*`;
}

export async function getPage(url: string, deps: FetchDeps, conditional?: { etag?: string; lastModified?: string }): Promise<Page> {
  const headers: Record<string, string> = {};
  if (conditional?.etag) headers["If-None-Match"] = conditional.etag;
  if (conditional?.lastModified) headers["If-Modified-Since"] = conditional.lastModified;
  let res: Response;
  try {
    res = await deps.fetch(url, { headers, signal: AbortSignal.timeout(TIMEOUT_MS), credentials: "omit" });
  } catch (err) {
    if ((err as Error).name === "TimeoutError") throw new FetchFailed("Timed out");
    // fetch() reports CORS blocks and network failures the same way. Without permission, asking for it is the useful next step.
    const pattern = originPattern(url);
    if (!(await deps.hasPermission(pattern))) throw new NeedsPermission(pattern);
    throw new FetchFailed("Couldn't connect");
  }
  if (res.status === 304) return { url, contentType: "", text: "", notModified: true };
  if (!res.ok) throw new FetchFailed(`HTTP ${res.status}`);
  const body = await readBody(res, MAX_BYTES);
  if (!body) throw new FetchFailed("Too large");
  const text = new TextDecoder().decode(body);
  return {
    url: res.url || url,
    contentType: res.headers.get("content-type") ?? "",
    text,
    etag: res.headers.get("etag") ?? undefined,
    lastModified: res.headers.get("last-modified") ?? undefined,
  };
}

type FeedResult =
  | { status: "ok"; feed: ParsedFeed; etag?: string; lastModified?: string }
  | { status: "not-modified" }
  | { status: "needs-permission"; origin: string }
  | { status: "error"; message: string };

export async function fetchFeed(url: string, deps: FetchDeps, conditional?: { etag?: string; lastModified?: string }): Promise<FeedResult> {
  try {
    const page = await getPage(url, deps, conditional);
    if (page.notModified) return { status: "not-modified" };
    return { status: "ok", feed: parseFeed(page.text, page.url), etag: page.etag, lastModified: page.lastModified };
  } catch (err) {
    if (err instanceof NeedsPermission) return { status: "needs-permission", origin: err.origin };
    if (err instanceof FeedParseError) return { status: "error", message: t("news.notFeed") };
    return { status: "error", message: (err as Error).message };
  }
}
