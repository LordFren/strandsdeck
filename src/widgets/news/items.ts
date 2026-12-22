import { intlLocale, t } from "@/lib/i18n/core";
import type { FeedItem } from "./parse";
import type { NewsSource } from "./schema";

export interface ShownItem extends FeedItem {
  source: NewsSource;
  /** Stable across widgets and reloads; used for read state. */
  key: string;
}

const itemKey = (feedUrl: string, id: string) => `${feedUrl}|${id}`;

interface SelectOptions {
  maxAgeHours: number;
  muted: string[];
  limit: number;
  /** Newest articles taken from each source; unset = all that were fetched. */
  perSource?: number;
  /** Only this source (tab), or all enabled sources. */
  sourceId?: string;
}

/** Merge enabled sources, apply category/age/muted filters, dedupe by link, newest first, limited. */
export function selectItems(
  sources: NewsSource[],
  itemsByUrl: Record<string, FeedItem[] | undefined>,
  opts: SelectOptions,
  now = Date.now(),
): ShownItem[] {
  const muted = opts.muted.map((m) => m.trim().toLowerCase()).filter(Boolean);
  const minTime = opts.maxAgeHours > 0 ? now - opts.maxAgeHours * 3_600_000 : null;
  const seen = new Set<string>();
  const out: ShownItem[] = [];

  for (const source of sources) {
    if (!source.enabled || (opts.sourceId && source.id !== opts.sourceId)) continue;
    const wanted = new Set(source.categories.map((c) => c.toLowerCase()));
    const kept = (itemsByUrl[source.url] ?? []).filter((item) => {
      if (wanted.size && !item.categories.some((c) => wanted.has(c.toLowerCase()))) return false;
      // With an age limit, undated items are left out: we can't tell whether they're recent.
      if (minTime !== null && (item.published === undefined || item.published < minTime)) return false;
      const hay = `${item.title} ${item.summary}`.toLowerCase();
      return !muted.some((m) => hay.includes(m));
    });
    // This source's newest, up to its share (stable sort keeps feed order for undated items).
    kept.sort((a, b) => (b.published ?? -Infinity) - (a.published ?? -Infinity));
    for (const item of kept.slice(0, opts.perSource ?? kept.length)) {
      const dedupe = item.link || item.id;
      if (seen.has(dedupe)) continue;
      seen.add(dedupe);
      out.push({ ...item, source, key: itemKey(source.url, item.id) });
    }
  }

  out.sort((a, b) => (b.published ?? -Infinity) - (a.published ?? -Infinity));
  return out.slice(0, opts.limit);
}

/** Categories seen in a feed, most frequent first. */
export function categoriesOf(items: FeedItem[]): string[] {
  const counts = new Map<string, number>();
  for (const it of items) for (const c of it.categories) counts.set(c, (counts.get(c) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([c]) => c);
}

export function timeAgo(ts: number | undefined, now = Date.now()): string {
  if (ts === undefined) return "";
  const s = Math.max(0, Math.round((now - ts) / 1000));
  if (s < 60) return t("time.now");
  if (s < 3600) return t("time.minutes", { n: Math.floor(s / 60) });
  if (s < 86_400) return t("time.hours", { n: Math.floor(s / 3600) });
  if (s < 7 * 86_400) return t("time.days", { n: Math.floor(s / 86_400) });
  return new Date(ts).toLocaleDateString(intlLocale(), { month: "short", day: "numeric" });
}
