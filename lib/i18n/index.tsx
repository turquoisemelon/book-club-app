"use client";

import { createContext, Fragment, useContext, useMemo } from "react";
import { usePathname } from "next/navigation";
import { daysUntil, formatDay, formatTime, timeAgo } from "@/lib/format";
import { LOCALE_COOKIE, type Locale } from "./locales";
import { translate, type Vars } from "./translate";

const LocaleContext = createContext<Locale>("en");

export function I18nProvider({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  return <LocaleContext.Provider value={locale}>{children}</LocaleContext.Provider>;
}

// Saves the choice for a year and reloads, so every screen (and the page
// the server sends) comes back in the new language.
export function setLocale(locale: Locale) {
  document.cookie = `${LOCALE_COOKIE}=${locale}; path=/; max-age=31536000; samesite=lax`;
  window.location.reload();
}

export function useI18n() {
  const locale = useContext(LocaleContext);
  return useMemo(() => {
    const t = (key: string, vars?: Vars) => translate(locale, key, vars);

    // Like t(), but placeholders can be elements:
    // rich("Sent to {email}.", { email: <b>{email}</b> })
    const rich = (key: string, parts: Record<string, React.ReactNode>) =>
      translate(locale, key)
        .split(/(\{\w+\})/)
        .map((piece, i) => {
          const name = /^\{(\w+)\}$/.exec(piece)?.[1];
          return <Fragment key={i}>{name && name in parts ? parts[name] : piece}</Fragment>;
        });

    return {
      locale,
      t,
      rich,
      formatDay: (iso: string) => formatDay(iso, locale),
      formatTime: (iso: string) => formatTime(iso, locale),
      timeAgo: (iso: string) => timeAgo(iso, locale),
      daysUntil: (iso: string) => daysUntil(iso, locale),
    };
  }, [locale]);
}

// The address as the reader sees it. Pages are served from /tr/... or /en/...
// behind the scenes (see proxy.ts), and usePathname() can report either form.
export function usePublicPathname() {
  return usePathname().replace(/^\/(en|tr)(?=\/|$)/, "") || "/";
}
