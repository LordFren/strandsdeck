import { z } from "zod";

/** Per-widget options. Engines and shortcuts are shared: see `dashboard.search` and Settings → Search engines. */
export const SearchSettingsSchema = z.object({
  placeholder: z.string().default(""),
  autofocus: z.boolean().default(true),
  /** Typing something that looks like a URL opens it directly. */
  detectUrls: z.boolean().default(true),
  newTab: z.boolean().default(false),
});
export type SearchSettings = z.infer<typeof SearchSettingsSchema>;
