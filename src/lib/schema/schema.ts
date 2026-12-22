import { z } from "zod";

const WidgetInstanceSchema = z.object({
  id: z.string().min(1),
  type: z.string().min(1),
  title: z.string().optional(),
  /** Render without the card background (nice for clocks and search bars over a wallpaper). */
  frameless: z.boolean().optional(),
  x: z.number().int().min(0),
  /** In rows; fractional for widgets that fit their content (whole rows otherwise). */
  y: z.number().min(0),
  w: z.number().int().min(1),
  h: z.number().positive(),
  settings: z.record(z.string(), z.unknown()).default({}),
});
export type WidgetInstance = z.infer<typeof WidgetInstanceSchema>;

/** Where widgets sit at one window size, by widget id (same units as the widget's own x, y, w, h). */
const LayoutSchema = z.record(
  z.string(),
  z.object({ x: z.number().int().min(0), y: z.number().min(0), w: z.number().int().min(1), h: z.number().positive() }),
);

const PageSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(60),
  icon: z.string().optional(),
  widgets: z.array(WidgetInstanceSchema).default([]),
  /** The user's own arrangements for smaller windows; a missing one is worked out from the widgets' (wide) layout. */
  layouts: z.object({ medium: LayoutSchema.optional(), narrow: LayoutSchema.optional() }).optional(),
});
export type Page = z.infer<typeof PageSchema>;

const BackgroundSchema = z.object({
  type: z.enum(["color", "gradient", "image"]).default("gradient"),
  value: z.string().default(""),
  blur: z.number().min(0).max(40).default(0),
  dim: z.number().min(0).max(0.9).default(0),
});
export type Background = z.infer<typeof BackgroundSchema>;

export const ThemeSchema = z.object({
  mode: z.enum(["auto", "light", "dark"]).default("auto"),
  accent: z.string().default("#6366f1"),
  background: BackgroundSchema.default({ type: "gradient", value: "", blur: 0, dim: 0 }),
  widgetOpacity: z.number().min(0.2).max(1).default(0.85),
  radius: z.number().min(0).max(32).default(14),
  columns: z.number().int().min(4).max(48).default(24),
  rowHeight: z.number().int().min(16).max(200).default(48),
  barPosition: z.enum(["left", "right", "top", "bottom"]).default("left"),
  /** Pages as buttons in the action bar, as a row of tabs across the top, or not shown (Alt+1 to 9 still switches). */
  pageNav: z.enum(["bar", "tabs", "off"]).default("bar"),
});
export type Theme = z.infer<typeof ThemeSchema>;

const SearchEngineSchema = z.object({
  id: z.string().min(1),
  name: z.string().default(""),
  /** `%s` is replaced by the query. */
  url: z.string().default(""),
  /** Typed as `-key` before or after the query; empty = no shortcut. */
  shortcut: z.string().default(""),
  /** Emoji, image URL, or a path bundled with the extension (`/engines/google.png`); empty = favicon. */
  icon: z.string().optional(),
  /** Opened when the shortcut is typed without a query; defaults to the URL's origin. */
  home: z.string().optional(),
});
export type SearchEngine = z.infer<typeof SearchEngineSchema>;

/** Search engines shared by every search widget, managed in Settings → Search engines. */
export const SearchConfigSchema = z.object({
  /** Ordered list shown in the dropdown. Undefined = the extension's built-in list (not customised yet). */
  engines: z.array(SearchEngineSchema).optional(),
  /** Id of the default engine; empty = the browser's own. */
  defaultEngine: z.string().default(""),
  shortcuts: z.boolean().default(true),
});
export type SearchConfig = z.infer<typeof SearchConfigSchema>;

export const DashboardSchema = z.object({
  version: z.literal(1).default(1),
  updatedAt: z.number().int().min(0).default(0),
  theme: ThemeSchema.default(ThemeSchema.parse({})),
  search: SearchConfigSchema.default({ defaultEngine: "", shortcuts: true }),
  pages: z.array(PageSchema).min(1),
  /** Page that new tabs open on; empty = the last page used on this device. */
  startPage: z.string().default(""),
  /** Keep site icons on this device (lib/icon-cache.ts); unset = the browser's default: on in Firefox. */
  saveIcons: z.boolean().optional(),
  /** Interface language code ("en", "hu", …); "auto" follows the browser. Unknown codes fall back to auto. */
  language: z.string().max(16).default("auto"),
});
export type Dashboard = z.infer<typeof DashboardSchema>;
