"use client";

import { use, useState } from "react";
import Link from "next/link";
import { actions, useClub } from "@/lib/store";
import { useI18n } from "@/lib/i18n";
import { MeetupCard } from "@/components/meetup-card";
import { ProgressPicker } from "@/components/progress-picker";
import { PastReads } from "@/components/past-reads";
import { PopularInClub } from "@/components/popular-in-club";
import { DeleteClub } from "@/components/delete-club";
import { ClubDetails } from "@/components/club-details";
import { CoverSheet } from "@/components/cover-picker";
import { CurrentReadForm } from "@/components/current-read-form";
import { FinishRead } from "@/components/finish-read";
import { JoinRequests } from "@/components/join-requests";
import { AiLabel, Avatar, BookCover, Button, ButtonLink, Card, SectionTitle, SparkleIcon, Toggle, TopBar } from "@/components/ui";
import { useStore } from "@/lib/store";

export default function ClubHome({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { club, book, me, isHost, db } = useClub(id);
  const { mutate } = useStore();
  const { t, timeAgo } = useI18n();
  const [settingBook, setSettingBook] = useState(false);
  const [editingCover, setEditingCover] = useState(false);
  const [finishing, setFinishing] = useState(false);
  if (!club) return null;

  const next = club.meetups.find((m) => new Date(m.date) > new Date());
  const pending = club.drafts.filter((d) => d.status === "pending").length;
  const openPoll = club.polls.find((p) => p.status === "open");

  return (
    <>
      <TopBar
        title={club.name}
        back="/"
        right={
          isHost ? (
            <ButtonLink href={`/clubs/${id}/invite`} size="sm" variant="secondary">
              {t("Invite")}
            </ButtonLink>
          ) : null
        }
      />
      <main className="px-4">
        <ClubDetails club={club} isHost={isHost} />

        {isHost && <JoinRequests club={club} />}

        {isHost && pending > 0 && (
          <Link href={`/clubs/${id}/cohost`} className="mt-4 flex items-center gap-3 rounded-2xl bg-ai-soft p-4 text-ai active:opacity-80">
            <SparkleIcon size={22} />
            <div className="flex-1">
              <p className="font-semibold">{t(pending === 1 ? "Your co-host drafted something" : "Your co-host drafted {n} things", { n: pending })}</p>
              <p className="text-sm opacity-80">{t("Review before your members see it")}</p>
            </div>
            <span aria-hidden>›</span>
          </Link>
        )}

        {openPoll && (
          <Link href={`/clubs/${id}/polls`} className="mt-4 flex items-center gap-3 rounded-2xl bg-accent-soft p-4 text-accent active:opacity-80">
            <div className="flex-1">
              <p className="font-semibold">{t("Vote for the next book")}</p>
              <p className="text-sm opacity-80">
                {t("{choices} choices · {votes} votes so far", { choices: openPoll.options.length, votes: openPoll.options.reduce((n, o) => n + o.votes.length, 0) })}
              </p>
            </div>
            <span aria-hidden>›</span>
          </Link>
        )}

        {/* Written in phone order. On wide screens the meetup, members and
            settings move to a column on the right. */}
        <div className="xl:grid xl:grid-cols-[minmax(0,1fr)_340px] xl:gap-x-6">
          <div className="min-w-0">
            <SectionTitle>{t("Now reading")}</SectionTitle>
            {book ? (
              <Card>
                <div className="flex gap-4">
                  {isHost ? (
                    <button onClick={() => setEditingCover(true)} aria-label={t("Change cover of {title}", { title: book.title })} className="shrink-0 active:opacity-70">
                      <BookCover book={book} width={84} />
                    </button>
                  ) : (
                    <BookCover book={book} width={84} />
                  )}
                  <div className="min-w-0">
                    <h3 className="font-serif text-xl font-semibold leading-tight">
                      <Link href={`/books/${encodeURIComponent(book.id)}`} className="hover:text-accent">
                        {book.title}
                      </Link>
                    </h3>
                    <p className="text-sm text-muted">{book.author}</p>
                    {book.blurb && <p className="mt-2 text-sm leading-snug">{book.blurb}</p>}
                    {isHost && !finishing && (
                      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
                        <button onClick={() => setEditingCover(true)} className="text-sm font-medium text-accent">
                          {t("Change cover")}
                        </button>
                        <button onClick={() => setFinishing(true)} className="text-sm font-medium text-accent">
                          {t("Finish this book")}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
                {isHost && finishing ? (
                  <FinishRead club={club} book={book} onDone={() => setFinishing(false)} />
                ) : me && (
                  <div className="mt-4 border-t border-line pt-4">
                    <ProgressPicker clubId={id} progress={me.progress} />
                  </div>
                )}
              </Card>
            ) : settingBook ? (
              <CurrentReadForm clubId={id} onDone={() => setSettingBook(false)} />
            ) : (
              <Card className="text-center">
                <p className="text-sm text-muted">{t("No book yet.")}</p>
                {isHost && (
                  <div className="mt-3 flex flex-wrap justify-center gap-2">
                    <Button size="sm" onClick={() => setSettingBook(true)}>
                      {t("Add what we're reading")}
                    </Button>
                    <ButtonLink href={`/clubs/${id}/polls`} size="sm" variant="secondary">
                      {t("Run a poll")}
                    </ButtonLink>
                  </div>
                )}
              </Card>
            )}
            {book && editingCover && (
              <CoverSheet
                book={book}
                onClose={() => setEditingCover(false)}
                onSave={(cover) => {
                  mutate((d) => actions.setBookCover(d, book.id, cover));
                  setEditingCover(false);
                }}
              />
            )}
          </div>
          <div className="min-w-0">
            <SectionTitle action={<Link href={`/clubs/${id}/meetups`} className="text-sm font-medium text-accent">{t("All")}</Link>}>{t("Next meetup")}</SectionTitle>
            {next ? (
              <MeetupCard club={club} meetup={next} book={book} />
            ) : (
              <Card className="text-center">
                <p className="text-sm text-muted">{t("No meetup scheduled.")}</p>
                <ButtonLink href={`/clubs/${id}/meetups?new=1`} size="sm" className="mt-3">
                  {t("Schedule one")}
                </ButtonLink>
              </Card>
            )}
          </div>
          <div className="min-w-0">
            {club.announcements.length > 0 && (
              <>
                <SectionTitle>{t("From the host")}</SectionTitle>
                <div className="space-y-3">
                  {club.announcements.slice(0, 4).map((a) => {
                    const host = db.users.find((u) => u.id === club.members.find((m) => m.role === "host")?.userId);
                    return (
                      <Card key={a.id}>
                        <div className="mb-2 flex items-center gap-2">
                          {host ? (
                            <Link href={`/clubs/${id}/members/${host.id}`} className="flex items-center gap-2 active:opacity-70">
                              <Avatar user={host} size={24} />
                              <span className="text-sm font-medium">{host.name}</span>
                            </Link>
                          ) : (
                            <Avatar user={host} size={24} />
                          )}
                          <span className="text-xs text-muted">{timeAgo(a.at)}</span>
                        </div>
                        <p className="whitespace-pre-line text-[15px] leading-relaxed">{a.text}</p>
                        {a.aiDrafted && (
                          <div className="mt-2">
                            <AiLabel />
                          </div>
                        )}
                      </Card>
                    );
                  })}
                </div>
              </>
            )}

            <PopularInClub club={club} isHost={isHost} />

            <PastReads club={club} isHost={isHost} />
          </div>
          <div className="min-w-0">
            <SectionTitle>{t("Members · {n}", { n: club.members.length })}</SectionTitle>
            <Card>
              <div className="flex flex-wrap gap-3">
                {club.members.map((m) => {
                  const u = db.users.find((x) => x.id === m.userId);
                  return (
                    <Link
                      key={m.userId}
                      href={`/clubs/${id}/members/${m.userId}`}
                      aria-label={t("{name}'s profile", { name: u?.name ?? t("Member") })}
                      className="flex w-14 flex-col items-center gap-1 rounded-lg active:opacity-70"
                    >
                      <Avatar user={u} size={40} />
                      <span className="w-full truncate text-center text-xs">{u?.name}</span>
                      {m.role === "host" && <span className="text-[10px] text-accent">{t("host")}</span>}
                    </Link>
                  );
                })}
              </div>
            </Card>

            {isHost && (
              <>
                <SectionTitle>{t("Club settings")}</SectionTitle>
                <Card className="flex items-center gap-3">
                  <div className="flex-1">
                    <p className="font-medium">{t("Open to new members")}</p>
                    <p className="text-sm text-muted">{t("Shows your club in the local directory so readers nearby can ask to join.")}</p>
                  </div>
                  <Toggle checked={club.openToMembers} onChange={(v) => mutate((d) => actions.setOpen(d, id, v))} label={t("Open to new members")} />
                </Card>
                <DeleteClub club={club} />
              </>
            )}
          </div>
        </div>
      </main>
    </>
  );
}
