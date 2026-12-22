import { z } from "zod";

export const NewsSourceSchema = z.object({
  id: z.string(),
  /** The feed URL (not the site). */
  url: z.string(),
  title: z.string().default(""),
  siteUrl: z.string().optional(),
  color: z.string().default("#6366f1"),
  enabled: z.boolean().default(true),
  /** Only show items in these categories; empty = everything. */
  categories: z.array(z.string()).default([]),
});
export type NewsSource = z.infer<typeof NewsSourceSchema>;

export const NewsSettingsSchema = z.object({
  sources: z.array(NewsSourceSchema).default([]),
  layout: z.enum(["list", "cards", "compact"]).default("list"),
  showImages: z.boolean().default(true),
  showSummary: z.boolean().default(false),
  limit: z.number().int().min(1).max(200).default(30),
  /** Newest articles taken from each source (so one busy feed can't crowd out the rest); at most MAX_ITEMS. */
  perSource: z.number().int().min(1).max(50).default(20),
  /** 0 = no age limit. */
  maxAgeHours: z.number().min(0).default(0),
  /** Hide items whose title or summary contains any of these (case-insensitive). */
  muted: z.array(z.string()).default([]),
  groupBySource: z.boolean().default(false),
  refreshMinutes: z.number().min(5).default(15),
  newTab: z.boolean().default(false),
});
export type NewsSettings = z.infer<typeof NewsSettingsSchema>;

/** Colours handed to newly added sources in turn. */
export const SOURCE_COLORS = ["#6366f1", "#ef4444", "#10b981", "#f59e0b", "#0ea5e9", "#ec4899", "#8b5cf6", "#14b8a6"];

/** One-click suggestions in the "Add source" dialog, by interest (names: news.topic.*). All checked to be live feeds. */
export const SUGGESTED_FEEDS = [
  { topic: "world", title: "BBC World", url: "https://feeds.bbci.co.uk/news/world/rss.xml" },
  { topic: "world", title: "DW", url: "https://rss.dw.com/rdf/rss-en-all" },
  { topic: "world", title: "Al Jazeera", url: "https://www.aljazeera.com/xml/rss/all.xml" },
  { topic: "tech", title: "The Verge", url: "https://www.theverge.com/rss/index.xml" },
  { topic: "tech", title: "Ars Technica", url: "https://feeds.arstechnica.com/arstechnica/index" },
  { topic: "tech", title: "Hacker News", url: "https://news.ycombinator.com/rss" },
  { topic: "science", title: "NASA", url: "https://www.nasa.gov/feed/" },
  { topic: "science", title: "Quanta", url: "https://www.quantamagazine.org/feed/" },
  { topic: "anime", title: "MyAnimeList", url: "https://myanimelist.net/rss/news.xml" },
  { topic: "anime", title: "Anime News Network", url: "https://www.animenewsnetwork.com/all/rss.xml?ann-edition=w" },
  { topic: "games", title: "Polygon", url: "https://www.polygon.com/feed/" },
  { topic: "games", title: "PC Gamer", url: "https://www.pcgamer.com/rss/" },
  { topic: "sports", title: "ESPN", url: "https://www.espn.com/espn/rss/news" },
  { topic: "sports", title: "BBC Sport", url: "https://feeds.bbci.co.uk/sport/rss.xml" },
  { topic: "cars", title: "Car and Driver", url: "https://www.caranddriver.com/rss/all.xml/" },
  { topic: "cars", title: "Motorsport F1", url: "https://www.motorsport.com/rss/f1/news/" },
  { topic: "crypto", title: "Cointelegraph", url: "https://cointelegraph.com/rss" },
  { topic: "crypto", title: "Decrypt", url: "https://decrypt.co/feed" },
  { topic: "culture", title: "Variety", url: "https://variety.com/feed/" },
  { topic: "culture", title: "Pitchfork", url: "https://pitchfork.com/feed/feed-news/rss" },
  { topic: "food", title: "Bon Appétit", url: "https://www.bonappetit.com/feed/rss" },
  { topic: "fun", title: "xkcd", url: "https://xkcd.com/rss.xml" },
  { topic: "fun", title: "Atlas Obscura", url: "https://www.atlasobscura.com/feeds/latest" },
  { topic: "fun", title: "Colossal", url: "https://www.thisiscolossal.com/feed/" },
] as const;
