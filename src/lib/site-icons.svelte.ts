import { browser } from "wxt/browser";
import { store } from "./dashboard.svelte.ts";
import { accessFor, fetchIcon, iconKey, ICONS_KEY, savesIcons, wantedIcons, type SavedIcons, type WantedIcon } from "./icon-cache.ts";
import { t } from "./i18n.svelte.ts";
import { toasts } from "./toast.svelte.ts";
import { faviconUrl, isImageRef } from "./util.ts";

/** Logos that come with the extension, for browsers that have no icons of their own to give (Firefox). */
const BUNDLED: Record<string, string> = import.meta.env.FIREFOX
  ? { "github.com": "github", "youtube.com": "youtube", "wikipedia.org": "wikipedia", "reddit.com": "reddit", "google.com": "google" }
  : {};
function bundled(key: string): string {
  const name = key && BUNDLED[new URL(key).hostname.replace(/^www\./, "")];
  return name ? `/engines/${name}.png` : "";
}

/** Site icons for the new tab page: which are saved, which are missing, and saving them (Settings → General). */
class SiteIcons {
  #saved = $state.raw<SavedIcons>({});
  ready = $state(false);
  busy = $state(false);
  #started = false;

  readonly enabled = $derived(savesIcons(store.dashboard));
  readonly wanted = $derived(store.dashboard ? wantedIcons(store.dashboard).filter((w) => !bundled(w.key)) : []);
  /** Not looked for yet. */
  readonly missing = $derived(this.wanted.filter((w) => !(w.key in this.#saved)));
  readonly savedCount = $derived(this.wanted.filter((w) => this.#saved[w.key]).length);

  async load() {
    if (this.#started) return;
    this.#started = true;
    browser.storage.onChanged.addListener((changes, area) => {
      if (area === "local" && ICONS_KEY in changes) this.#saved = (changes[ICONS_KEY]!.newValue as SavedIcons | undefined) ?? {};
    });
    const got = await browser.storage.local.get(ICONS_KEY);
    this.#saved = (got[ICONS_KEY] as SavedIcons | undefined) ?? {};
    this.ready = true;
  }

  /**
   * The image to show for a site; "" = none, so its first letter is shown. `live`: the user is looking this
   * site up right now, so it may be contacted.
   */
  srcFor(url: string, icon: string | undefined, px: number, live = false): string {
    const own = isImageRef(icon) ? icon! : "";
    const key = iconKey(url, own || undefined);
    if (own && !key) return own; // comes with the extension, or is part of the dashboard
    if (!this.enabled) return own || faviconUrl(url, px);
    const saved = this.#saved[key];
    if (saved) return saved;
    if (own) return live ? own : "";
    return bundled(key) || (live || !import.meta.env.FIREFOX ? faviconUrl(url, px) : "");
  }

  /**
   * Fetches and saves icons. Must be called straight from a click: the browser asks for access to the sites,
   * which is given back afterwards. False when access was refused.
   */
  async save(which: WantedIcon[] = this.missing): Promise<boolean> {
    if (this.busy || !which.length) return true;
    const origins = accessFor(which);
    // Asked in this order without waiting in between: a pause would no longer count as part of the click.
    const before = browser.permissions.getAll();
    const asked = browser.permissions.request({ origins });
    this.busy = true;
    try {
      if (!(await asked)) return false;
      const found: SavedIcons = {};
      const queue = [...which];
      const work = async () => {
        for (let w = queue.shift(); w; w = queue.shift()) found[w.key] = (await fetchIcon(w)) || this.#saved[w.key] || "";
      };
      await Promise.all([work(), work(), work(), work()]);
      // Icons of sites that are no longer on the dashboard go.
      const keep = new Set(this.wanted.map((w) => w.key));
      const next = Object.fromEntries(Object.entries({ ...this.#saved, ...found }).filter(([k]) => keep.has(k)));
      await browser.storage.local.set({ [ICONS_KEY]: next });
      this.#saved = next;
      return true;
    } finally {
      this.busy = false;
      void this.#giveBack(origins, (await before).origins ?? []);
    }
  }

  /** Returns access that was only borrowed; a site the user had allowed before (for News) stays allowed. */
  async #giveBack(origins: string[], before: string[]) {
    const hosts = before.map((o) => o.replace(/^[^/]*\/\/(\*\.)?|\/.*$/g, ""));
    const allSites = hosts.includes("*") || before.includes("<all_urls>");
    const borrowed = origins.filter((o) => !hosts.some((h) => h === hostIn(o) || h.endsWith(`.${hostIn(o)}`)));
    if (!allSites && borrowed.length) await browser.permissions.remove({ origins: borrowed }).catch(() => {});
  }

  /** Turning it off also deletes what was saved. */
  async setEnabled(on: boolean) {
    store.update((d) => (d.saveIcons = on));
    if (!on) await browser.storage.local.remove(ICONS_KEY);
  }

  /** Makes a change to the dashboard and, if it brought new sites, offers to save their icons. */
  withOffer(change: () => void) {
    const known = new Set(this.missing.map((w) => w.key));
    change();
    if (!this.enabled || !this.missing.some((w) => !known.has(w.key))) return;
    toasts.show(t("icons.offer", { n: this.missing.length }), { label: t("icons.save"), run: () => void this.save() }, 10_000);
  }
}

const hostIn = (pattern: string) => pattern.replace(/^[^/]*\/\/(\*\.)?|\/.*$/g, "");

export const siteIcons = new SiteIcons();
