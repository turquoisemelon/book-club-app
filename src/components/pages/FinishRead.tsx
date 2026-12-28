"use client";

import { useState } from "react";
import { actions } from "@/stores/store";
import { useStore } from "@/hooks/use-store";
import type { Book, Club } from "@/lib/types";
import { Button } from "@/components/ui/Button";
import { Field, inputClass } from "@/components/ui/Field";
import { useI18n } from "@/hooks/use-i18n";

const pad = (n: number) => String(n).padStart(2, "0");

// The meeting the club most likely discussed the book at: the latest meetup
// that has already happened, or right now if there wasn't one.
function defaultMeeting(club: Club) {
  const now = new Date();
  const last = [...club.meetups].reverse().find((m) => new Date(m.date) <= now);
  const d = last ? new Date(last.date) : now;
  return { date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, time: `${pad(d.getHours())}:${pad(d.getMinutes())}` };
}

// Host-only. Closes the current read so the club can move on: by default the
// book goes into past reads with the meeting it was discussed at.
export function FinishRead({ club, book, onDone }: { club: Club; book: Book; onDone: () => void }) {
  const { mutate } = useStore();
  const { t } = useI18n();
  const initial = defaultMeeting(club);
  const [date, setDate] = useState(initial.date);
  const [time, setTime] = useState(initial.time);
  const [keep, setKeep] = useState(true);

  return (
    <div className="mt-4 space-y-3 border-t border-line pt-4">
      <h2 className="font-serif text-lg font-semibold">{t("Finish {title}?", { title: book.title })}</h2>
      <p className="text-sm text-muted">
        {t("The club will have no current book until you add one or run a poll. Everyone's reading progress starts again at 0%.")}
      </p>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={keep} onChange={(e) => setKeep(e.target.checked)} className="size-4 accent-[var(--color-accent)]" />
        {t("Add it to past reads")}
      </label>
      {keep && (
        <div className="flex gap-2">
          <Field label={t("Meeting date")}>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputClass} />
          </Field>
          <Field label={t("Time")}>
            <input type="time" value={time} onChange={(e) => setTime(e.target.value)} className={inputClass} />
          </Field>
        </div>
      )}
      <div className="flex gap-2 pt-1">
        <Button variant="secondary" className="flex-1" onClick={onDone}>
          {t("Cancel")}
        </Button>
        <Button
          className="flex-1"
          disabled={keep && !date}
          onClick={() => {
            const metAt = keep ? new Date(`${date}T${time || "00:00"}`).toISOString() : undefined;
            mutate((d) => actions.finishCurrentRead(d, club.id, metAt));
            onDone();
          }}
        >
          {t("Finish book")}
        </Button>
      </div>
    </div>
  );
}
