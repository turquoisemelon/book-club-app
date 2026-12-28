"use client";

import Link from "next/link";
import { cx } from "@/utils/cx";

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "ai" | "danger";
  size?: "md" | "sm";
};

const buttonStyles = {
  primary: "bg-accent text-white hover:bg-[#29524a] active:bg-[#244a40]",
  secondary: "bg-card text-ink border border-line hover:border-accent/40 active:bg-paper",
  ghost: "text-accent hover:bg-accent-soft active:bg-accent-soft",
  ai: "bg-ai text-white hover:bg-[#8a5111] active:bg-[#7d4a0f]",
  danger: "bg-danger text-white hover:bg-[#933427] active:bg-[#82291e]",
};

export function Button({ variant = "primary", size = "md", className, ...props }: ButtonProps) {
  return (
    <button
      className={cx(
        "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full font-medium transition disabled:opacity-40",
        size === "md" ? "h-12 px-5 text-[15px]" : "h-9 px-4 text-sm",
        buttonStyles[variant],
        className,
      )}
      {...props}
    />
  );
}

export function ButtonLink({
  href,
  variant = "primary",
  size = "md",
  className,
  children,
}: {
  href: string;
  variant?: ButtonProps["variant"];
  size?: ButtonProps["size"];
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className={cx(
        "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full font-medium transition",
        size === "md" ? "h-12 px-5 text-[15px]" : "h-9 px-4 text-sm",
        buttonStyles[variant],
        className,
      )}
    >
      {children}
    </Link>
  );
}
