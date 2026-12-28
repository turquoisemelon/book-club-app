"use client";

import Link from "next/link";
import { useAuth } from "@/hooks/use-auth";
import { useStore } from "@/hooks/use-store";
import { useI18n } from "@/hooks/use-i18n";
import { Logo } from "@/components/common/Logo";
import { HomeBookSearch } from "@/components/pages/HomeBookSearch";
import { Landing } from "@/components/pages/Landing";
import { ShelfRow } from "@/components/pages/ShelfRow";
import { SHELVES, shelfBooks } from "@/lib/shelves";
import { pendingRequests } from "@/api/join-requests";
import { Avatar, AvatarStack } from "@/components/ui/Avatar";
import { ButtonLink } from "@/components/ui/Button";
import { ClubImage } from "@/components/common/ClubImage";
import { Card } from "@/components/ui/Card";
import { Pill } from "@/components/ui/Pill";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { SparkleIcon } from "@/components/ui/SparkleIcon";

export default function Home() {
  const { db } = useStore();
  const myClubs = db.clubs.filter((c) => c.members.some((m) => m.userId === db.meId));
  // Clubs you asked to join from the directory and haven't heard back from.
  const waiting = db.clubs.filter((c) => db.requested.includes(c.id) && !myClubs.includes(c));
  const shelf = db.shelves[db.meId] ?? [];
  const me = db.users.find((u) => u.id === db.meId);
  const auth = useAuth();
  const { t, daysUntil } = useI18n();
  // Signed-out visitors get the front door, not someone else's sample clubs.
  if (auth.enabled && !auth.loading && !auth.user) return <Landing />;

  return (
    <main className="px-4 pb-10 md:mx-auto md:max-w-6xl md:px-8 md:pb-16">
      <header className="flex items-center justify-between pb-2 pt-6 md:hidden">
        <Logo />
        {!auth.enabled ? (
          <span className="text-sm text-muted">{t("Hi, {name}", { name: me?.name ?? "" })}</span>
        ) : auth.loading ? null : auth.user ? (
          <Link href="/account" className="flex items-center gap-2 text-sm text-muted">
            {t("Hi, {name}", { name: auth.profile?.name || me?.name || "" })}
            {me && <Avatar user={{ ...me, avatar: auth.profile ? (auth.profile.avatar_url ?? undefined) : me.avatar }} size={28} />}
          </Link>
        ) : (
          <Link href="/sign-in" className="text-sm font-medium text-accent">
            {t("Sign in")}
          </Link>
        )}
      </header>

      <section className="mt-4 rounded-3xl bg-accent px-5 py-6 text-white md:mt-8 md:flex md:items-center md:justify-between md:gap-10 md:px-10 md:py-9">
        <div className="md:max-w-xl">
          <h1 className="font-serif text-[26px] font-semibold leading-tight md:text-4xl">{t("Your club, minus the admin.")}</h1>
          <p className="mt-2 text-[15px] leading-relaxed text-white/85">
            {t("Polls, schedules and reminders in one place. Your AI co-host drafts the busywork, and nothing goes out until you approve it.")}
          </p>
        </div>
        <div className="mt-5 flex gap-2 md:mt-0 md:shrink-0 md:flex-col lg:flex-row">
          <ButtonLink href="/clubs/new" variant="secondary" size="sm" className="border-0">
            {t("Start a club")}
          </ButtonLink>
          <ButtonLink href="/directory" variant="ghost" size="sm" className="text-white hover:bg-white/10 active:bg-white/10">
            {t("Find a club near you")}
          </ButtonLink>
        </div>
      </section>

      <HomeBookSearch />

      <SectionTitle>{t("Your clubs")}</SectionTitle>
      <div className="grid gap-3 md:grid-cols-2 md:gap-4">
        {myClubs.map((club) => {
          const book = db.books.find((b) => b.id === club.currentBookId);
          const next = club.meetups.find((m) => new Date(m.date) > new Date());
          const pending = club.drafts.filter((d) => d.status === "pending").length;
          const isHost = club.members.some((m) => m.userId === db.meId && m.role === "host");
          const asking = isHost ? pendingRequests(club).length : 0;
          return (
            <Link key={club.id} href={`/clubs/${club.id}`} className="block min-w-0 active:scale-[0.99]">
              <Card className="flex h-full gap-4 transition hover:border-accent/40">
                <ClubImage club={club} books={db.books} width={60} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-serif text-lg font-semibold leading-tight">{club.name}</h3>
                    {isHost && <Pill tone="accent">{t("Host")}</Pill>}
                  </div>
                  <p className="mt-0.5 truncate text-sm text-muted">{book ? t("Reading {title}", { title: book.title }) : t(club.pastReads?.length ? "Choosing the next book" : "Choosing a first book")}</p>
                  <div className="mt-3 flex items-center justify-between">
                    <AvatarStack users={club.members.map((m) => db.users.find((u) => u.id === m.userId))} max={4} />
                    {next && <span className="text-xs text-muted">{t("Meets {when}", { when: daysUntil(next.date) })}</span>}
                  </div>
                  {asking > 0 && (
                    <div className="mt-3 flex items-center gap-1.5 rounded-lg bg-accent-soft px-2.5 py-1.5 text-xs font-medium text-accent">
                      <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-accent" />
                      {t(asking > 1 ? "{n} people asking to join" : "{n} person asking to join", { n: asking })}
                    </div>
                  )}
                  {isHost && pending > 0 && (
                    <div className="mt-3 flex items-center gap-1.5 rounded-lg bg-ai-soft px-2.5 py-1.5 text-xs font-medium text-ai">
                      <SparkleIcon size={12} />
                      {t(pending > 1 ? "{n} drafts waiting for your approval" : "{n} draft waiting for your approval", { n: pending })}
                    </div>
                  )}
                </div>
              </Card>
            </Link>
          );
        })}
        {waiting.map((club) => (
          <Link key={club.id} href="/directory" className="block min-w-0">
            <Card className="flex h-full items-center gap-3 transition hover:border-accent/40">
              <ClubImage club={club} books={db.books} width={40} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{club.name}</p>
                <p className="text-sm text-muted">{t("Request sent. Waiting for the host.")}</p>
              </div>
            </Card>
          </Link>
        ))}
        {myClubs.length === 0 && waiting.length === 0 && (
          <Card className="text-center text-sm text-muted md:col-span-2">
            {t("You're not in a club yet. Start one, or find one near you.")}
          </Card>
        )}
      </div>

      <SectionTitle
        action={
          shelf.length > 0 && (
            <Link href="/books" className="text-sm font-medium text-accent">
              {t("See all {n}", { n: shelf.length })}
            </Link>
          )
        }
      >
        {t("Your books")}
      </SectionTitle>
      {SHELVES.map(({ id, label }) => {
        const books = shelfBooks(db, db.meId, id);
        if (!books.length) return null;
        return <ShelfRow key={id} id={id} label={t(label)} books={books} collapsible={id !== "currently-reading"} />;
      })}
      <div className="mt-2" />
      <Link href="/import" className="block">
        <Card className="flex items-center gap-3 transition hover:border-accent/40">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent-soft text-accent">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 3v12m0 0l-4-4m4 4l4-4M4 17v2a2 2 0 002 2h12a2 2 0 002-2v-2" />
            </svg>
          </div>
          <div className="flex-1">
            <p className="font-medium">{t(shelf.length ? "Import from Goodreads again" : "Bring your Goodreads books")}</p>
            <p className="text-sm text-muted">
              {t(shelf.length ? "Adds new books and updates shelves you've changed." : "Your co-host uses them to suggest what to read next.")}
            </p>
          </div>
        </Card>
      </Link>
    </main>
  );
}
