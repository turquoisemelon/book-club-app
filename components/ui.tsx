"use client";

import Link from "next/link";
import { useEffect, useEffectEvent, useState } from "react";
import { coverUrl } from "@/lib/books";
import type { Book, Club, User } from "@/lib/types";
import { useI18n } from "@/lib/i18n";

export function cx(...parts: (string | false | null | undefined)[]) {
  return parts.filter(Boolean).join(" ");
}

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

export function Card({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cx("rounded-2xl border border-line bg-card p-4", className)}>{children}</div>;
}

export function SectionTitle({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="mb-2 mt-6 flex items-center justify-between px-1">
      <h2 className="text-[13px] font-semibold uppercase tracking-wide text-muted">{children}</h2>
      {action}
    </div>
  );
}

export function Avatar({ user, size = 32 }: { user?: User; size?: number }) {
  if (user?.avatar) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={user.avatar}
        alt={user.name}
        title={user.name}
        width={size}
        height={size}
        className="inline-block shrink-0 rounded-full object-cover ring-2 ring-paper"
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white ring-2 ring-paper"
      style={{ width: size, height: size, background: user?.color ?? "#999", fontSize: size * 0.42 }}
      title={user?.name}
    >
      {user?.name.charAt(0) ?? "?"}
    </span>
  );
}

export function AvatarStack({ users, max = 5 }: { users: (User | undefined)[]; max?: number }) {
  const shown = users.slice(0, max);
  return (
    <div className="flex items-center">
      {shown.map((u, i) => (
        <span key={u?.id ?? i} className={i ? "-ml-2" : ""}>
          <Avatar user={u} size={28} />
        </span>
      ))}
      {users.length > max && <span className="ml-1 text-xs text-muted">+{users.length - max}</span>}
    </div>
  );
}

const coverColors = ["#2f5d50", "#9a5b13", "#5b6abf", "#a23b72", "#2d7d9a", "#6b4f9e"];

export function BookCover({ book, width = 64 }: { book?: Book; width?: number }) {
  // Remember which URL failed, so picking a new cover gets a fresh try.
  const { t } = useI18n();
  const [failedUrl, setFailedUrl] = useState<string>();
  const height = Math.round(width * 1.5);
  const url = book ? coverUrl(book, width > 90 ? "L" : "M") : undefined;
  const failed = url !== undefined && url === failedUrl;
  if (!book) {
    return <div className="shrink-0 rounded-md bg-line" style={{ width, height }} />;
  }
  if (!url || failed) {
    const color = coverColors[book.title.length % coverColors.length];
    return (
      <div
        className="flex shrink-0 flex-col justify-between overflow-hidden rounded-md p-1.5 text-left text-white shadow-sm"
        style={{ width, height, background: color }}
      >
        <span className="line-clamp-4 hyphens-auto break-words font-serif font-semibold leading-tight" style={{ fontSize: width < 50 ? 7 : Math.max(9, width / 7.5) }}>
          {book.title}
        </span>
        {width >= 50 && (
          <span className="line-clamp-2 opacity-80" style={{ fontSize: Math.max(7, width / 10) }}>
            {book.author}
          </span>
        )}
      </div>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={url}
      alt={t("Cover of {title}", { title: book.title })}
      width={width}
      height={height}
      loading="lazy"
      onError={() => setFailedUrl(url)}
      className="shrink-0 rounded-md bg-line object-cover shadow-sm"
      style={{ width, height }}
    />
  );
}

// The book that best represents a club: what it's reading now, otherwise the
// most recent book it met about.
export function clubCoverBook(club: Club, books: Book[]): Book | undefined {
  const current = books.find((b) => b.id === club.currentBookId);
  if (current) return current;
  const latest = [...(club.pastReads ?? [])].sort((a, b) => b.metAt.localeCompare(a.metAt));
  for (const read of latest) {
    const book = books.find((b) => b.id === read.bookId);
    if (book) return book;
  }
  return undefined;
}

function clubInitials(name: string) {
  const words = name
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter((w) => w && !/^(the|a|an|of|and|&)$/i.test(w));
  const picked = words.length ? words : name.trim().split(/\s+/);
  return picked
    .slice(0, 2)
    .map((w) => [...w][0] ?? "")
    .join("")
    .toUpperCase();
}

function hashString(s: string) {
  let h = 0;
  for (const ch of s) h = (h * 31 + ch.codePointAt(0)!) >>> 0;
  return h;
}

// A club's picture: the cover of its current (or latest) book, or a tile with
// the club's initials when it hasn't read anything yet.
export function ClubImage({ club, books, width = 64 }: { club: Club; books: Book[]; width?: number }) {
  const { t } = useI18n();
  const book = clubCoverBook(club, books);
  if (book) return <BookCover book={book} width={width} />;
  const height = Math.round(width * 1.5);
  const color = coverColors[hashString(club.id) % coverColors.length];
  return (
    <div
      role="img"
      aria-label={t("{name} club", { name: club.name })}
      className="relative flex shrink-0 items-center justify-center overflow-hidden rounded-md text-white shadow-sm"
      style={{ width, height, background: `linear-gradient(160deg, ${color}, color-mix(in srgb, ${color} 70%, black))` }}
    >
      <span aria-hidden className="absolute inset-y-0 left-0 w-[8%] bg-black/15" />
      <span aria-hidden className="absolute inset-x-[16%] top-[12%] h-px bg-white/35" />
      <span aria-hidden className="absolute inset-x-[16%] bottom-[12%] h-px bg-white/35" />
      <span className="pl-[6%] font-serif font-semibold tracking-wide" style={{ fontSize: Math.max(12, width / 3.2) }}>
        {clubInitials(club.name)}
      </span>
    </div>
  );
}

export function Pill({ tone = "neutral", children }: { tone?: "neutral" | "accent" | "ai" | "warn"; children: React.ReactNode }) {
  const tones = {
    neutral: "bg-paper text-muted border border-line",
    accent: "bg-accent-soft text-accent",
    ai: "bg-ai-soft text-ai",
    warn: "bg-[#fbe9e6] text-danger",
  };
  return <span className={cx("inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium", tones[tone])}>{children}</span>;
}

const pageSizes = {
  // Forms and other single-column reading.
  narrow: "md:mx-auto md:max-w-2xl",
  // Lists and grids; lines up with the header.
  wide: "md:mx-auto md:max-w-6xl md:px-4",
  // Beside the club sidebar.
  club: "md:max-w-3xl",
};

// Sets how wide a page gets on big screens. On phones it does nothing.
export function Page({ size, children }: { size: keyof typeof pageSizes; children: React.ReactNode }) {
  return <div className={pageSizes[size]}>{children}</div>;
}

// Slides up from the bottom on phones; a centred dialog on wide screens.
export function Sheet({ label, onClose, children }: { label: string; onClose: () => void; children: React.ReactNode }) {
  const close = useEffectEvent(onClose);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/30 md:items-center md:p-6" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className="max-h-[85dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-paper p-4 pb-8 md:max-w-lg md:rounded-3xl md:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-line md:hidden" />
        {children}
      </div>
    </div>
  );
}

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

export function SparkleIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M12 2l1.8 5.4L19 9l-5.2 1.6L12 16l-1.8-5.4L5 9l5.2-1.6zM19 14l.9 2.6 2.6.9-2.6.9L19 21l-.9-2.6-2.6-.9 2.6-.9zM5 15l.7 2 2 .7-2 .7L5 20l-.7-1.6-2-.7 2-.7z" />
    </svg>
  );
}

export function AiLabel() {
  const { t } = useI18n();
  return (
    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-ai">
      <SparkleIcon size={11} /> {t("drafted with AI")}
    </span>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cx("relative h-7 w-12 shrink-0 rounded-full transition", checked ? "bg-accent" : "bg-line")}
    >
      <span className={cx("absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all", checked ? "left-[22px]" : "left-0.5")} />
    </button>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  );
}

export const inputClass =
  "w-full rounded-xl border border-line bg-card px-3.5 py-3 text-[15px] outline-none placeholder:text-muted/60 focus:border-accent focus:ring-2 focus:ring-accent/15";
