import type { Locale } from "@/lib/i18n/locales";
import { intlLocale, translate } from "@/lib/i18n/translate";

// In components, use the versions from useI18n(), which pass the reader's language.

export function formatDay(iso: string, locale: Locale = "en") {
  return new Date(iso).toLocaleDateString(intlLocale(locale), { weekday: "short", month: "short", day: "numeric" });
}

export function formatTime(iso: string, locale: Locale = "en") {
  return new Date(iso).toLocaleTimeString(intlLocale(locale), { hour: "numeric", minute: "2-digit" });
}

export function timeAgo(iso: string, locale: Locale = "en") {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.round(diff / 60000);
  if (mins < 1) return translate(locale, "just now");
  if (mins < 60) return translate(locale, "{n}m ago", { n: mins });
  const hours = Math.round(mins / 60);
  if (hours < 24) return translate(locale, "{n}h ago", { n: hours });
  const days = Math.round(hours / 24);
  return translate(locale, "{n}d ago", { n: days });
}

export function daysUntil(iso: string, locale: Locale = "en") {
  const ms = new Date(iso).getTime() - Date.now();
  const days = Math.ceil(ms / 86400000);
  if (days <= 0) return translate(locale, "today");
  if (days === 1) return translate(locale, "tomorrow");
  return translate(locale, "in {n} days", { n: days });
}

export function uid(prefix: string) {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
}
