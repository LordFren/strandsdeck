import { defineWidget } from "../types";
import News from "./News.svelte";
import NewsSettings from "./NewsSettings.svelte";
import { NewsSettingsSchema } from "./schema";

export default defineWidget({
  type: "news",
  name: "News",
  description: "Headlines from news sites, blogs, YouTube channels or subreddits (RSS/Atom), filtered your way.",
  icon: "newspaper",
  defaultSize: { w: 10, h: 10 },
  minSize: { w: 3, h: 3 },
  /** Tall enough for every article shown ("Items shown" in its settings sets how many). */
  fitContent: true,
  ownHeader: true,
  settingsSchema: NewsSettingsSchema,
  component: News,
  settingsComponent: NewsSettings,
});
