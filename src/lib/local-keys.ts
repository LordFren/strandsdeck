/**
 * Storage keys for data that isn't part of the dashboard, so it stays out of exports (caches, read state).
 * They all go through here, so there is one list of what the extension stores.
 */
export function localKey(name: "news-cache" | "news-read" | "site-icons"): string {
  return name;
}
