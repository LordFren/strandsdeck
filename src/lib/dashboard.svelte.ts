import { browser } from "wxt/browser";
import { createDefaultDashboard, parseDashboard, type Dashboard } from "@/lib/schema";
import { DASHBOARD_KEY as KEY } from "./dashboard-io.ts";
import { orderWidgets } from "./layouts.ts";
import { t } from "./i18n.svelte.ts";

/** Saves are throttled: a slider drag or a burst of edits writes at most this often (latest state wins).
 *  Every write also wakes the background worker and every other open new tab, so fewer is better. */
const SAVE_EVERY_MS = 300;

/** The dashboard on this page. Every open tab follows the newest copy in storage (by `updatedAt`). */
class DashboardStore {
  dashboard = $state<Dashboard | null>(null);

  #saveTimer: ReturnType<typeof setTimeout> | undefined;
  #unsaved: Dashboard | null = null;
  #started = false;

  async start() {
    if (this.#started) return;
    this.#started = true;
    // Listening comes before the first read, so a copy another tab (or the options page) saves meanwhile isn't missed.
    browser.storage.onChanged.addListener((changes, area) => {
      if (area === "local" && KEY in changes) this.#follow(changes[KEY]?.newValue);
    });
    const got = await browser.storage.local.get(KEY);
    this.#follow(got[KEY]);
    if (!this.dashboard) this.#adopt(localizedDefault());

    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") this.#flushSave();
    });
    addEventListener("pagehide", () => this.#flushSave());
  }

  /** Apply a change. `fn` receives a mutable copy. */
  update(fn: (d: Dashboard) => void) {
    if (!this.dashboard) return;
    // A snapshot is already a deep, plain copy.
    const copy = $state.snapshot(this.dashboard) as Dashboard;
    fn(copy);
    copy.updatedAt = Math.max(Date.now(), this.dashboard.updatedAt + 1);
    this.dashboard = copy;
    this.#queueSave(copy);
  }

  /** Replace everything (import); still goes through validation. */
  replace(input: unknown): boolean {
    const parsed = parseDashboard(input);
    if (!parsed) return false;
    orderWidgets(parsed);
    this.update((d) => Object.assign(d, parsed));
    return true;
  }

  /** Take a stored copy if it is valid and newer than the one shown. */
  #follow(stored: unknown) {
    const incoming = parseDashboard(stored);
    if (!incoming || incoming.updatedAt <= (this.dashboard?.updatedAt ?? -1)) return;
    this.#unsaved = null; // an older edit still waiting to be written must not replace it
    this.#adopt(incoming);
  }

  /** Take a dashboard from storage, putting its widgets in reading order. */
  #adopt(d: Dashboard) {
    const changed = orderWidgets(d);
    this.dashboard = d;
    if (changed) this.update(() => {});
  }

  /** Throttled save: the first change is written after SAVE_EVERY_MS, together with any that follow. */
  #queueSave(d: Dashboard) {
    this.#unsaved = d;
    this.#saveTimer ??= setTimeout(() => this.#flushSave(), SAVE_EVERY_MS);
  }

  #flushSave() {
    clearTimeout(this.#saveTimer);
    this.#saveTimer = undefined;
    const d = this.#unsaved;
    this.#unsaved = null;
    if (d) void browser.storage.local.set({ [KEY]: $state.snapshot(d) });
  }
}

/** First run: the starter dashboard, with its page and widget names in the user's language. */
export function localizedDefault(): Dashboard {
  const d = createDefaultDashboard();
  const page = d.pages[0]!;
  page.name = t("default.pageName");
  for (const w of page.widgets) if (w.type === "links") w.title = t("default.favouritesTitle");
  return d;
}

export const store = new DashboardStore();
