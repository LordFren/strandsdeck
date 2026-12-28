import { z } from "zod";
import { defineWidget } from "../types";
import Embed from "./Embed.svelte";
import EmbedSettingsForm from "./EmbedSettings.svelte";

const EmbedSettingsSchema = z.object({
  url: z.string().default(""),
  /** Reload every N minutes; 0 = never. */
  refreshMinutes: z.number().min(0).default(0),
  /** Let the page use its cookies and storage, so it can be signed in (see Embed.svelte for what off means). */
  cookies: z.boolean().default(false),
  zoom: z.number().min(0.25).max(2).default(1),
  /** Behind pages that have no background of their own: the theme's card colour, nothing, or a #rrggbb colour. */
  background: z
    .union([z.enum(["theme", "transparent"]), z.string().regex(/^#[0-9a-f]{6}$/i)])
    .default("theme")
    // Only this one falls back when it's broken: the address and the rest stay.
    .catch("theme"),
});
export type EmbedSettings = z.infer<typeof EmbedSettingsSchema>;

export default defineWidget({
  type: "embed",
  name: "Embed",
  description: "Show any web page inside a widget: a Grafana panel, a NAS status page, a camera feed…",
  icon: "browser",
  defaultSize: { w: 8, h: 6 },
  minSize: { w: 2, h: 2 },
  settingsSchema: EmbedSettingsSchema,
  component: Embed,
  settingsComponent: EmbedSettingsForm,
});
