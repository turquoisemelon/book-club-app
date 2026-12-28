"use client";

import Link from "next/link";
import { useAuth } from "@/hooks/use-auth";
import { useI18n, usePublicPathname } from "@/hooks/use-i18n";
import { msg } from "@/lib/i18n/translate";
import { useStore } from "@/hooks/use-store";
import { Logo } from "@/components/common/Logo";
import { Avatar } from "@/components/ui/Avatar";
import { cx } from "@/utils/cx";

const links = [
  { href: "/", label: msg("Your clubs"), under: "/clubs" },
  { href: "/books", label: msg("Your books"), under: "/books" },
  { href: "/directory", label: msg("Find a club"), under: "/directory" },
];

// The bar across the top on wide screens. Phones get each page's own header
// and, inside a club, the tab bar instead.
export function AppHeader() {
  const pathname = usePublicPathname();
  const { t } = useI18n();
  const auth = useAuth();
  const { db } = useStore();
  const me = db.users.find((u) => u.id === db.meId);
  const signedOut = auth.enabled && !auth.loading && !auth.user;

  // The landing, sign-in and invite pages have their own header.
  if (pathname === "/sign-in" || pathname.startsWith("/join/") || (signedOut && pathname === "/")) return null;

  return (
    <header className="sticky top-0 z-20 hidden border-b border-line/70 bg-paper/90 backdrop-blur md:block">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-8 px-8">
        <Logo />
        <nav aria-label={t("Main")} className="flex flex-1 gap-1">
          {links.map((l) => {
            const active = pathname === l.href || pathname.startsWith(l.under);
            return (
              <Link
                key={l.href}
                href={l.href}
                aria-current={pathname === l.href ? "page" : undefined}
                className={cx("rounded-full px-3.5 py-2 text-sm font-medium transition", active ? "bg-accent-soft text-accent" : "text-muted hover:text-ink")}
              >
                {t(l.label)}
              </Link>
            );
          })}
        </nav>
        {auth.user ? (
          <Link href="/account" className="flex items-center gap-2 text-sm text-muted transition hover:text-ink">
            {auth.profile?.name || me?.name}
            {me && <Avatar user={{ ...me, avatar: auth.profile ? (auth.profile.avatar_url ?? undefined) : me.avatar }} size={32} />}
          </Link>
        ) : signedOut ? (
          <Link href="/sign-in" className="text-sm font-medium text-accent">
            {t("Sign in")}
          </Link>
        ) : !auth.enabled ? (
          <span className="flex items-center gap-2 text-sm text-muted">
            {me?.name}
            {me && <Avatar user={me} size={32} />}
          </span>
        ) : null}
      </div>
    </header>
  );
}
