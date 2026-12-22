import { defineWidget } from "../types";
import { SearchSettingsSchema } from "./schema";
import Search from "./Search.svelte";
import SearchSettings from "./SearchSettings.svelte";

export default defineWidget({
  type: "search",
  name: "Search",
  description: "Search box for any engine, or your own URL template.",
  icon: "search",
  defaultSize: { w: 12, h: 2 },
  minSize: { w: 4, h: 1 },
  settingsSchema: SearchSettingsSchema,
  component: Search,
  settingsComponent: SearchSettings,
});
