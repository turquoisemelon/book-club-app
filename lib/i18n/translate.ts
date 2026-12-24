import type { Locale } from "./locales";
import { tr } from "./tr";

// English text is the key: t("Start a club") looks the text up in the Turkish
// list and falls back to the English when there's no entry yet.
// Placeholders look like {name}. Run `npm run i18n:check` to find text
// that has no Turkish yet.
const dictionaries: Record<Locale, Record<string, string> | null> = { en: null, tr };

export type Vars = Record<string, string | number>;

export function translate(locale: Locale, key: string, vars?: Vars): string {
  const text = dictionaries[locale]?.[key] ?? key;
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match));
}

// Marks English text that's defined in one place and translated where it's shown,
// e.g. shelf names in lib/shelves.ts. Returns the text unchanged.
export function msg<T extends string>(text: T): T {
  return text;
}

// Intl wants a full tag for Turkish. For English keep the browser's own
// regional formats (en-GB dates for someone in the UK, and so on).
export function intlLocale(locale: Locale): string | undefined {
  return locale === "en" ? undefined : "tr-TR";
}
