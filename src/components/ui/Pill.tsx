"use client";

import { cx } from "@/utils/cx";

export function Pill({ tone = "neutral", children }: { tone?: "neutral" | "accent" | "ai" | "warn"; children: React.ReactNode }) {
  const tones = {
    neutral: "bg-paper text-muted border border-line",
    accent: "bg-accent-soft text-accent",
    ai: "bg-ai-soft text-ai",
    warn: "bg-[#fbe9e6] text-danger",
  };
  return <span className={cx("inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium", tones[tone])}>{children}</span>;
}
