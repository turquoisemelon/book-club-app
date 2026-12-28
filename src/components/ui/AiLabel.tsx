"use client";

import { SparkleIcon } from "@/components/ui/SparkleIcon";
import { useI18n } from "@/hooks/use-i18n";

export function AiLabel() {
  const { t } = useI18n();
  return (
    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-ai">
      <SparkleIcon size={11} /> {t("drafted with AI")}
    </span>
  );
}
