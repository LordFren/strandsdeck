import { de } from "./locales/de";
import { en } from "./locales/en";
import { es } from "./locales/es";
import { fr } from "./locales/fr";
import { hu } from "./locales/hu";

/**
 * Translations. English is the source: every other language must have every key (the type checker enforces it).
 * Placeholders are written `{name}`. A message that depends on a number is an object of plural forms
 * ({ one, other, … } per Intl.PluralRules) and picks its form from the `n` parameter.
 *
 * To add a language: copy locales/en.ts, translate it, and list it in LOCALES below.
 */
type PluralMessage = Partial<Record<Intl.LDMLPluralRule, string>> & { other: string };
export type Message = string | PluralMessage;
export type MessageKey = keyof typeof en;
export type Messages = Record<MessageKey, Message>;
type Params = Record<string, string | number>;

/** Languages offered in Settings, each named in its own language. */
export const LOCALES = {
  en: { name: "English", messages: en },
  de: { name: "Deutsch", messages: de },
  es: { name: "Español", messages: es },
  fr: { name: "Français", messages: fr },
  hu: { name: "Magyar", messages: hu },
} satisfies Record<string, { name: string; messages: Messages }>;

export type Locale = keyof typeof LOCALES;
/** "auto" follows the browser's language. */
export type LanguagePref = "auto" | Locale;

export function isMessageKey(key: string): key is MessageKey {
  return Object.hasOwn(en, key);
}

function isLocale(code: string): code is Locale {
  return Object.hasOwn(LOCALES, code);
}

/** The language to show: the user's choice, else the first browser language we have, else English. */
export function resolveLocale(pref: string, browserLanguages: readonly string[] = []): Locale {
  if (isLocale(pref)) return pref;
  for (const tag of browserLanguages) {
    const base = tag.toLowerCase().split("-")[0]!;
    if (isLocale(base)) return base;
  }
  return "en";
}

// The current language (one per page / worker)

let pref = "auto";
let active: Locale = resolveLocale(pref, globalThis.navigator?.languages ?? []);
/** Lets the Svelte wrapper make every t() call reactive; a no-op elsewhere (e.g. the background worker). */
let track: () => void = () => {};

export function setTracker(fn: () => void) {
  track = fn;
}

/** Switch language; `next` is a code or "auto". */
export function setLanguage(next: string) {
  pref = next;
  active = resolveLocale(next, globalThis.navigator?.languages ?? []);
}

export function currentLocale(): Locale {
  track();
  return active;
}

/** Translate `key` into the current language. */
export function t(key: MessageKey, params?: Params): string {
  track();
  return translate(active, key, params);
}

/** Like t(), for keys built at run time; `fallback` when the key doesn't exist. */
export function tOr(key: string, fallback: string, params?: Params): string {
  return isMessageKey(key) ? t(key, params) : fallback;
}

/**
 * Locale for dates and numbers. On "auto" the browser's own (keeps regional formats like en-GB);
 * otherwise the chosen language.
 */
export function intlLocale(): string | undefined {
  track();
  return isLocale(pref) ? active : undefined;
}

const pluralRules = new Map<Locale, Intl.PluralRules>();

export function translate(locale: Locale, key: MessageKey, params?: Params): string {
  const msg: Message = LOCALES[locale].messages[key] ?? en[key] ?? key;
  let text: string;
  if (typeof msg === "string") text = msg;
  else {
    let rules = pluralRules.get(locale);
    if (!rules) pluralRules.set(locale, (rules = new Intl.PluralRules(locale)));
    text = msg[rules.select(Number(params?.n ?? 0))] ?? msg.other;
  }
  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (all, name: string) => (name in params ? String(params[name]) : all));
}
