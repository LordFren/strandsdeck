import { defineWidget } from "../types";
import Links from "./Links.svelte";
import LinksSettings from "./LinksSettings.svelte";
import { LinksSettingsSchema } from "./schema";

export default defineWidget({
  type: "links",
  name: "Links",
  description: "Any number of shortcuts, shown as tiles or a list. Can import from bookmarks.",
  icon: "link",
  defaultSize: { w: 8, h: 4 },
  minSize: { w: 2, h: 2 },
  fitContent: true,
  settingsSchema: LinksSettingsSchema,
  component: Links,
  quickSettings: true,
  settingsComponent: LinksSettings,
});
