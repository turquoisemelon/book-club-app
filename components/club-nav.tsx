"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useClub } from "@/lib/store";
import { pendingRequests } from "@/lib/join-requests";
import { cx, SparkleIcon } from "./ui";

const icons = {
  home: <path d="M3 11l9-7 9 7v9a1 1 0 01-1 1h-5v-6h-6v6H4a1 1 0 01-1-1z" />,
  polls: <path d="M5 20V10M12 20V4M19 20v-7" />,
  talk: <path d="M21 12a8 8 0 01-11.6 7.1L4 20l1-4.6A8 8 0 1121 12z" />,
  meetups: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M3 10h18M8 3v4M16 3v4" />
    </>
  ),
};

// Icon over label in the phone tab bar; icon beside label in the sidebar.
const tabClass =
  "relative flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-medium transition md:flex-none md:flex-row md:gap-3 md:rounded-xl md:px-3 md:py-2.5 md:text-sm";

export function ClubNav({ clubId }: { clubId: string }) {
  const pathname = usePathname();
  const { club, isHost } = useClub(clubId);
  const pending = club?.drafts.filter((d) => d.status === "pending").length ?? 0;
  const asking = isHost && club ? pendingRequests(club).length : 0;
  const base = `/clubs/${clubId}`;
  const tabs = [
    { href: base, label: "Home", icon: icons.home, badge: asking },
    { href: `${base}/polls`, label: "Polls", icon: icons.polls },
    { href: `${base}/talk`, label: "Talk", icon: icons.talk },
    { href: `${base}/meetups`, label: "Meetups", icon: icons.meetups },
  ];

  return (
    <nav aria-label="Club" className="fixed bottom-0 left-1/2 z-30 w-full max-w-md -translate-x-1/2 border-t border-line bg-paper/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:sticky md:bottom-auto md:left-auto md:top-16 md:z-10 md:w-44 md:shrink-0 md:translate-x-0 md:border-0 md:bg-transparent md:px-0 md:pb-0 md:pt-8 md:backdrop-blur-none lg:w-52">
      {club && <p className="mb-3 hidden px-3 font-serif text-lg font-semibold leading-tight md:block">{club.name}</p>}
      <div className="flex md:flex-col md:gap-1">
        {tabs.map((t) => {
          const active = t.href === base ? pathname === base : pathname.startsWith(t.href);
          return (
            <Link key={t.href} href={t.href} aria-current={active ? "page" : undefined} className={cx(tabClass, active ? "text-accent md:bg-accent-soft" : "text-muted md:hover:text-ink")}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                {t.icon}
              </svg>
              {t.label}
              {!!t.badge && (
                <span aria-label={`${t.badge} asking to join`} className="absolute right-[22%] top-1 flex h-4 md:static md:ml-auto min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[10px] text-white">
                  {t.badge}
                </span>
              )}
            </Link>
          );
        })}
        {isHost && (
          <Link
            href={`${base}/cohost`}
            aria-current={pathname.startsWith(`${base}/cohost`) ? "page" : undefined}
            className={cx(tabClass, pathname.startsWith(`${base}/cohost`) ? "text-ai md:bg-ai-soft" : "text-muted md:hover:text-ink")}
          >
            <span className="flex h-[22px] items-center md:w-[22px] md:justify-center">
              <SparkleIcon size={20} />
            </span>
            Co-host
            {pending > 0 && (
              <span className="absolute right-[22%] top-1 flex h-4 md:static md:ml-auto min-w-4 items-center justify-center rounded-full bg-ai px-1 text-[10px] text-white">{pending}</span>
            )}
          </Link>
        )}
      </div>
    </nav>
  );
}
