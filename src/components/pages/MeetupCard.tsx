"use client";

import { useState } from "react";
import { actions, canCancelMeetup } from "@/stores/store";
import { useStore } from "@/hooks/use-store";
import { useI18n } from "@/hooks/use-i18n";
import { intlLocale, msg } from "@/lib/i18n/translate";
import { spanLabel } from "@/utils/progress";
import type { Book, Club, Meetup, Rsvp } from "@/lib/types";
import { MeetupForm } from "./MeetupForm";
import { AvatarStack } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Pill } from "@/components/ui/Pill";
import { cx } from "@/utils/cx";

const choices: { value: Rsvp; label: string }[] = [
  { value: "yes", label: msg("Going") },
  { value: "maybe", label: msg("Maybe") },
  { value: "no", label: msg("Can't") },
];

function icsFor(club: Club, meetup: Meetup, book?: Book) {
  const start = new Date(meetup.date);
  const end = new Date(start.getTime() + 2 * 3600000);
  const fmt = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Chapter Club//EN",
    "BEGIN:VEVENT",
    `UID:${meetup.id}@bookclub`,
    `DTSTAMP:${fmt(new Date())}`,
    `DTSTART:${fmt(start)}`,
    `DTEND:${fmt(end)}`,
    `SUMMARY:${club.name}${book ? `: ${book.title}` : ""}`,
    `LOCATION:${meetup.place}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return `data:text/calendar;charset=utf-8,${encodeURIComponent(lines.join("\r\n"))}`;
}

export function MeetupCard({ club, meetup, book, compact }: { club: Club; meetup: Meetup; book?: Book; compact?: boolean }) {
  const { db, mutate } = useStore();
  const { t, locale, formatDay, formatTime, daysUntil } = useI18n();
  const mine = meetup.rsvps[db.meId];
  const going = Object.entries(meetup.rsvps)
    .filter(([, r]) => r === "yes")
    .map(([id]) => db.users.find((u) => u.id === id));
  const past = new Date(meetup.date) < new Date();
  const d = new Date(meetup.date);
  const [confirming, setConfirming] = useState(false);
  const [editing, setEditing] = useState(false);
  // Whoever can cancel a meetup can also edit it.
  const canManage = !past && canCancelMeetup(club, meetup, db.meId);
  const moved = !past && meetup.movedFrom ? new Date(meetup.movedFrom) : undefined;
  // Name whoever scheduled it, unless it was a host (the default).
  const scheduler = meetup.createdBy && club.members.some((m) => m.userId === meetup.createdBy && m.role !== "host")
    ? db.users.find((u) => u.id === meetup.createdBy)
    : undefined;

  if (editing) {
    return (
      <Card className="space-y-3">
        <h2 className="font-serif text-lg font-semibold">{t("Edit meetup")}</h2>
        <MeetupForm
          meetup={meetup}
          book={book}
          onCancel={() => setEditing(false)}
          onSave={(input) => {
            mutate((draft) => actions.editMeetup(draft, club.id, meetup.id, input));
            setEditing(false);
          }}
        />
        <p className="text-xs text-muted">{t("Everyone's RSVPs stay as they are. If you change the date or time, the club sees it flagged.")}</p>
      </Card>
    );
  }

  return (
    <Card>
      <div className="flex gap-3">
        <div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-xl bg-accent-soft text-accent">
          <span className="text-[11px] font-semibold uppercase">{d.toLocaleDateString(intlLocale(locale), { month: "short" })}</span>
          <span className="font-serif text-xl font-semibold leading-none">{d.getDate()}</span>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <p className="font-semibold">{formatDay(meetup.date)}</p>
            {!past && <Pill tone="accent">{daysUntil(meetup.date)}</Pill>}
            {moved && <Pill tone="warn">{t("Time changed")}</Pill>}
          </div>
          <p className="text-sm text-muted">
            {formatTime(meetup.date)} · {meetup.place}
          </p>
          {moved && (
            <p className="text-xs text-muted">
              {t("Was")} <span className="line-through">{formatDay(meetup.movedFrom!)}, {formatTime(meetup.movedFrom!)}</span>
            </p>
          )}
          {book && (
            <p className="mt-1 text-sm">
              {t("Read {span}", { span: spanLabel(meetup.upTo, locale) })}
            </p>
          )}
          {scheduler && <p className="mt-1 text-xs text-muted">{meetup.createdBy === db.meId ? t("Scheduled by you") : t("Scheduled by {name}", { name: scheduler.name })}</p>}
        </div>
        {canManage && !confirming && (
          <div className="flex shrink-0 gap-3 self-start text-sm font-medium">
            <button onClick={() => setEditing(true)} className="text-accent">
              {t("Edit")}
            </button>
            <button onClick={() => setConfirming(true)} className="text-muted">
              {t("Cancel")}
            </button>
          </div>
        )}
      </div>

      {confirming && (
        <div className="mt-4 space-y-3 rounded-xl border border-line bg-paper p-3">
          <p className="text-sm">{t("Cancel this meetup? It disappears for everyone in the club.")}</p>
          <div className="flex gap-2">
            <Button size="sm" variant="secondary" className="flex-1" onClick={() => setConfirming(false)}>
              {t("Keep it")}
            </Button>
            <Button size="sm" variant="danger" className="flex-1" onClick={() => mutate((draft) => actions.cancelMeetup(draft, club.id, meetup.id))}>
              {t("Cancel meetup")}
            </Button>
          </div>
        </div>
      )}

      {!past && !confirming && (
        <div className="mt-4 flex gap-2">
          {choices.map((c) => (
            <button
              key={c.value}
              onClick={() => mutate((draft) => actions.rsvp(draft, club.id, meetup.id, c.value))}
              className={cx(
                "h-10 flex-1 rounded-full border text-sm font-medium transition",
                mine === c.value ? "border-accent bg-accent text-white" : "border-line bg-paper text-ink",
              )}
            >
              {t(c.label)}
            </button>
          ))}
        </div>
      )}

      {!compact && (
        <div className="mt-4 flex items-center justify-between border-t border-line pt-3 text-sm">
          <div className="flex items-center gap-2">
            <AvatarStack users={going} max={5} />
            <span className="text-muted">{t("{n} going", { n: going.length })}</span>
          </div>
          <div className="flex gap-3">
            {meetup.videoLink && (
              <a href={meetup.videoLink} target="_blank" rel="noreferrer" className="font-medium text-accent">
                {t("Video link")}
              </a>
            )}
            <a href={icsFor(club, meetup, book)} download={`${club.name}.ics`} className="font-medium text-accent">
              {t("Add to calendar")}
            </a>
          </div>
        </div>
      )}
    </Card>
  );
}
