"use client";

import { createContext } from "react";
import { LOCALE_COOKIE, type Locale } from "./locales";

export const LocaleContext = createContext<Locale>("en");

export function I18nProvider({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  return <LocaleContext.Provider value={locale}>{children}</LocaleContext.Provider>;
}

// Saves the choice for a year and reloads, so every screen (and the page
// the server sends) comes back in the new language.
export function setLocale(locale: Locale) {
  document.cookie = `${LOCALE_COOKIE}=${locale}; path=/; max-age=31536000; samesite=lax`;
  window.location.reload();
}
