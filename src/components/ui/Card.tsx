"use client";

import { cx } from "@/utils/cx";

export function Card({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cx("rounded-2xl border border-line bg-card p-4", className)}>{children}</div>;
}
