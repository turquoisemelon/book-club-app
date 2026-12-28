"use client";

import Link from "next/link";
import { useI18n } from "@/hooks/use-i18n";
import { cx } from "@/utils/cx";

export const APP_NAME = "Chapter Club";

// The app icon and wordmark, linking home.
export function Logo({ size = 32, className }: { size?: number; className?: string }) {
  const { t } = useI18n();
  return (
    <Link href="/" className={cx("inline-flex items-center gap-2", className)} aria-label={t("{app} home", { app: APP_NAME })}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/icon.svg" alt="" width={size} height={size} className="rounded-lg" />
      <span className="font-serif text-xl font-semibold tracking-tight">{APP_NAME}</span>
    </Link>
  );
}
