"use client";

import { useState } from "react";
import { actions } from "@/stores/store";
import { useStore } from "@/hooks/use-store";
import { useI18n } from "@/hooks/use-i18n";
import type { Book, Club, PastRead } from "@/lib/types";
import { BookSearch } from "@/components/pages/BookSearch";
import { BookCover } from "@/components/common/BookCover";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Field, inputClass } from "@/components/ui/Field";
import { SectionTitle } from "@/components/ui/SectionTitle";

const pad = (n: number) => String(n).padStart(2, "0");

// Splits a saved meeting time into the local date and time the inputs show.
function localParts(iso: string) {
  const d = new Date(iso);
  return { date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, time: `${pad(d.getHours())}:${pad(d.getMinutes())}` };
}

export function PastReads({ club, isHost }: { club: Club; isHost: boolean }) {
  const { db, mutate } = useStore();
  const { t, formatDay, formatTime } = useI18n();
  // "new" while adding a book, a past read's id while editing it.
  const [open, setOpen] = useState<string>();
  const [chosen, setChosen] = useState<Book>();
  const [searching, setSearching] = useState(false);
  const [date, setDate] = useState("");
  const [time, setTime] = useState("20:00");
  const reads = club.pastReads ?? [];

  if (!isHost && reads.length === 0) return null;

  const close = () => {
    setOpen(undefined);
    setChosen(undefined);
    setSearching(false);
    setDate("");
    setTime("20:00");
  };

  const startEdit = (r: PastRead) => {
    const parts = localParts(r.metAt);
    setChosen(db.books.find((b) => b.id === r.bookId));
    setDate(parts.date);
    setTime(parts.time);
    setOpen(r.id);
  };

  const save = () => {
    if (!chosen) return;
    const input = { book: chosen, metAt: new Date(`${date}T${time || "00:00"}`).toISOString() };
    const id = open;
    mutate((d) => {
      if (id === "new") actions.addPastRead(d, club.id, input);
      else if (id) actions.updatePastRead(d, club.id, id, input);
    });
    close();
  };

  const form = (
    <Card className="mb-3 space-y-3">
      <h2 className="font-serif text-lg font-semibold">{t(open === "new" ? "Add a book you've read" : "Edit past read")}</h2>
      <div className="flex items-center gap-3">
        {chosen && (
          <>
            <BookCover book={chosen} width={48} />
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">{chosen.title}</p>
              <p className="truncate text-sm text-muted">{chosen.author}</p>
            </div>
          </>
        )}
        <Button size="sm" variant="secondary" onClick={() => setSearching(true)}>
          {t(chosen ? "Change book" : "Choose a book")}
        </Button>
      </div>
      <div className="flex gap-2">
        <Field label={t("Meeting date")}>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputClass} />
        </Field>
        <Field label={t("Time")}>
          <input type="time" value={time} onChange={(e) => setTime(e.target.value)} className={inputClass} />
        </Field>
      </div>
      <div className="flex gap-2 pt-1">
        <Button variant="secondary" className="flex-1" onClick={close}>
          {t("Cancel")}
        </Button>
        <Button className="flex-1" disabled={!chosen || !date} onClick={save}>
          {t("Save")}
        </Button>
      </div>
    </Card>
  );

  return (
    <>
      <SectionTitle
        action={
          isHost && !open ? (
            <button
              onClick={() => {
                setOpen("new");
                setSearching(true);
              }}
              className="text-sm font-medium text-accent"
            >
              {t("Add")}
            </button>
          ) : null
        }
      >
        {t("Past reads")}
      </SectionTitle>

      {open === "new" && form}
      {searching && (
        <BookSearch
          onClose={() => setSearching(false)}
          onPick={(book) => {
            setChosen(book);
            setSearching(false);
          }}
        />
      )}

      {reads.length > 0 ? (
        <div className="space-y-3">
          {reads.map((r) => {
            if (open === r.id) return <div key={r.id}>{form}</div>;
            const book = db.books.find((b) => b.id === r.bookId);
            const details = (
              <>
                <BookCover book={book} width={40} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{book?.title}</p>
                  <p className="truncate text-sm text-muted">
                    {book?.author ? `${book.author} · ` : ""}
                    {t("Met {date}, {time}", { date: formatDay(r.metAt), time: formatTime(r.metAt) })}
                  </p>
                </div>
              </>
            );
            return (
              <Card key={r.id} className="flex items-center gap-3">
                {isHost ? (
                  <button onClick={() => startEdit(r)} aria-label={book?.title ? t("Edit {title}", { title: book.title }) : t("Edit past read")} className="flex min-w-0 flex-1 items-center gap-3 text-left active:opacity-70">
                    {details}
                  </button>
                ) : (
                  details
                )}
                {isHost && (
                  <button
                    onClick={() => {
                      if (confirm(t("Remove {title} from past reads?", { title: book?.title ?? t("this book") }))) mutate((d) => actions.removePastRead(d, club.id, r.id));
                    }}
                    className="text-sm text-muted"
                    aria-label={t("Remove")}
                  >
                    ✕
                  </button>
                )}
              </Card>
            );
          })}
        </div>
      ) : (
        !open && <Card className="text-center text-sm text-muted">{t("Add books your club read before joining the app.")}</Card>
      )}
      {isHost && reads.length > 0 && !open && <p className="mt-2 px-1 text-xs text-muted">{t("Tap a past read to change its book or date.")}</p>}
    </>
  );
}
