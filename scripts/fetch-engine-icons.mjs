// Downloads the built-in search engines' icons into public/engines/<id>.png, so the
// dropdown shows real logos without depending on the browser's favicon cache.
// Re-run after adding a built-in engine:  pnpm engine-icons
import { mkdirSync, writeFileSync } from "node:fs";

const ENGINES = {
  google: "google.com",
  duckduckgo: "duckduckgo.com",
  bing: "bing.com",
  brave: "search.brave.com",
  kagi: "kagi.com",
  startpage: "startpage.com",
  ecosia: "ecosia.org",
  youtube: "youtube.com",
  wikipedia: "wikipedia.org",
  github: "github.com",
  maps: "maps.google.com",
  // Not an engine: one of the starter favourites, for Firefox (lib/site-icons.svelte.ts).
  reddit: "reddit.com",
};

const OUT = new URL("../public/engines/", import.meta.url);
mkdirSync(OUT, { recursive: true });

for (const [id, domain] of Object.entries(ENGINES)) {
  const res = await fetch(`https://www.google.com/s2/favicons?domain=${domain}&sz=64`);
  const type = res.headers.get("content-type") ?? "";
  if (!res.ok || !type.startsWith("image/")) throw new Error(`${id}: HTTP ${res.status} ${type}`);
  writeFileSync(new URL(`${id}.png`, OUT), Buffer.from(await res.arrayBuffer()));
  console.log(`${id}.png  ← ${domain}`);
}
