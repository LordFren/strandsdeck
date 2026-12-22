import { untrack } from "svelte";
import { currentLocale, setLanguage, setTracker } from "./i18n/core";

/**
 * Reactive side of i18n for pages. Translation itself lives in ./i18n/core (plain TS, also used by the
 * background worker); this makes every t() call depend on `version`, so text re-renders on a language change.
 */
export { intlLocale, isMessageKey, LOCALES, t, tOr, type LanguagePref, type Locale, type MessageKey } from "./i18n/core";

/** Cached so the first paint is already in the right language, before the dashboard has loaded. */
const STORAGE_KEY = "strandsdeck.language";

class I18n {
  #version = $state(0);
  #ready = false;
  /** What the user picked ("auto" or a code); kept in step with the dashboard by the page. */
  pref = $state("auto");

  constructor() {
    this.set(readCached(), false);
    setTracker(() => void this.#version);
  }

  /** What is actually shown. */
  get locale() {
    return currentLocale();
  }

  set(pref: string, cache = true) {
    if (this.#ready && pref === untrack(() => this.pref)) return;
    this.#ready = true;
    setLanguage(pref);
    this.pref = pref;
    this.#version = untrack(() => this.#version) + 1;
    if (!cache) return;
    try {
      localStorage.setItem(STORAGE_KEY, pref);
    } catch {
      /* storage unavailable */
    }
  }
}

function readCached(): string {
  try {
    return localStorage.getItem(STORAGE_KEY) ?? "auto";
  } catch {
    return "auto";
  }
}

export const i18n = new I18n();
