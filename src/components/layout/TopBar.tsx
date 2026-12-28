"use client";

import Link from "next/link";
import { useI18n } from "@/hooks/use-i18n";
import { cx } from "@/utils/cx";

export function TopBar({ title, back, right }: { title?: string; back?: string; right?: React.ReactNode }) {
  const { t } = useI18n();
  return (
    <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b border-line/70 bg-paper/90 px-3 backdrop-blur md:static md:z-auto md:h-auto md:border-0 md:bg-transparent md:px-4 md:pb-2 md:pt-8 md:backdrop-blur-none">
      {back ? (
        <Link href={back} className={cx("flex h-10 w-10 items-center justify-center rounded-full text-ink hover:bg-line/60 active:bg-line md:-ml-2", back === "/" && "md:hidden")} aria-label={t("Back")}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M15 18l-6-6 6-6" />
          </svg>
        </Link>
      ) : (
        <span className="w-2 md:hidden" />
      )}
      <h1 className="flex-1 truncate font-serif text-lg font-semibold md:overflow-visible md:whitespace-normal md:break-words md:text-3xl md:leading-tight">{title}</h1>
      {right}
    </header>
  );
}
