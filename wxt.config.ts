import { defineConfig } from "wxt";
import svelteConfig from "./svelte.config.js";

export default defineConfig({
  srcDir: "src",
  // One ready-to-load folder per browser here: builds/chrome, builds/firefox, …
  outDir: "builds",
  outDirTemplate: "{{browser}}{{modeSuffix}}",
  modules: ["@wxt-dev/module-svelte"],
  svelte: { vite: svelteConfig },
  manifest: ({ browser }) => ({
    name: "StrandsDeck",
    description: "Replaces your new tab page with one you set up yourself: favourites, search, notes and news. No account, no tracking.",
    // contextMenus: "Add to StrandsDeck" on pages and links; activeTab: the toolbar popup reads the current tab;
    // search: searching with the browser's own engine.
    permissions: ["storage", "unlimitedStorage", "contextMenus", "activeTab", "search", ...(browser === "firefox" ? [] : ["favicon"])],
    homepage_url: "https://github.com/LordFren/strandsdeck",
    // The first versions with CSS anchor positioning (the bar's tooltips); Firefox's is below.
    ...(browser !== "firefox" && { minimum_chrome_version: "125" }),
    // Only our own scripts, no plugins, and no page can repoint relative addresses.
    content_security_policy: { extension_pages: "script-src 'self'; object-src 'none'; base-uri 'none';" },
    // News widget: read a feed's site only after the user allows that one site (no install warning).
    ...(browser === "firefox"
      ? { optional_permissions: ["bookmarks", "http://*/*", "https://*/*"] }
      : { optional_permissions: ["bookmarks"], optional_host_permissions: ["http://*/*", "https://*/*"] }),
    ...(browser === "firefox" && {
      browser_specific_settings: {
        gecko: {
          id: "strandsdeck@strands",
          strict_min_version: "147.0",
          // What is typed in the search box goes to the search engine. Nothing is sent to us.
          data_collection_permissions: { required: ["searchTerms"] },
        },
      },
    }),
  }),
});
