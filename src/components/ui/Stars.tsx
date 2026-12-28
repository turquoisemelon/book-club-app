"use client";

import { useI18n } from "@/hooks/use-i18n";

export function Stars({ rating }: { rating?: number }) {
  const { t } = useI18n();
  if (!rating) return null;
  // Fractional ratings (e.g. 2.25) fill the stars partway.
  const pct = `${(rating / 5) * 100}%`;
  return (
    <span className="inline-flex items-center gap-1 text-[11px]" aria-label={t("Rated {n} out of 5", { n: rating })}>
      <span className="relative tracking-tight text-line">
        ★★★★★
        <span className="absolute inset-0 overflow-hidden whitespace-nowrap text-accent" style={{ width: pct }}>
          ★★★★★
        </span>
      </span>
      {!Number.isInteger(rating) && <span className="text-muted">{rating}</span>}
    </span>
  );
}
