"use client";

import { actions } from "@/stores/store";
import { useStore } from "@/hooks/use-store";
import { STEPS, progressLabel, snapDown } from "@/utils/progress";
import { cx } from "@/utils/cx";
import { useI18n } from "@/hooks/use-i18n";

// Four blocks, one per quarter of the book. Tapping the block you're on steps
// back one, so a mistap is easy to undo.
export function ProgressPicker({ clubId, progress }: { clubId: string; progress: number }) {
  const { mutate } = useStore();
  const { locale, t } = useI18n();
  const current = snapDown(progress);

  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between">
        <span className="text-sm font-medium">{progressLabel(current, locale)}</span>
        <span className="text-xs text-muted">{t("Unlocks discussion as you go")}</span>
      </div>
      <div className="flex gap-1">
        {STEPS.map((v) => (
          <button
            key={v}
            aria-label={t("Read {n}%", { n: v })}
            aria-pressed={v <= current}
            onClick={() => mutate((d) => actions.setProgress(d, clubId, current === v ? v - 25 : v))}
            className={cx("h-9 flex-1 rounded-md text-xs font-medium transition", v <= current ? "bg-accent text-white" : "bg-paper text-muted border border-line")}
          >
            {t("{n}%", { n: v })}
          </button>
        ))}
      </div>
    </div>
  );
}
