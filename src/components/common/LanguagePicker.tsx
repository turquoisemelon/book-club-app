"use client";

import { setLocale } from "@/lib/i18n";
import { useI18n } from "@/hooks/use-i18n";
import { LOCALE_NAMES, LOCALES } from "@/lib/i18n/locales";
import { cx } from "@/utils/cx";

// "English · Türkçe" links for signed-out pages, where there's no account
// page yet. Each name is written in its own language so anyone can find theirs.
export function LanguagePicker({ className }: { className?: string }) {
  const { locale, t } = useI18n();
  return (
    <nav aria-label={t("Language")} className={cx("flex items-center justify-center gap-2 text-xs", className)}>
      {LOCALES.map((l, i) => (
        <span key={l} className="flex items-center gap-2">
          {i > 0 && <span aria-hidden className="text-muted">·</span>}
          {l === locale ? (
            <span aria-current="true" className="font-semibold text-ink">
              {LOCALE_NAMES[l]}
            </span>
          ) : (
            <button type="button" lang={l} onClick={() => setLocale(l)} className="font-medium text-accent">
              {LOCALE_NAMES[l]}
            </button>
          )}
        </span>
      ))}
    </nav>
  );
}
