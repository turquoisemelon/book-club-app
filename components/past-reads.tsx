"use client";

import { useState } from "react";
import { actions, useStore } from "@/lib/store";
import { useI18n } from "@/lib/i18n";
import type { Club, PastRead } from "@/lib/types";
import { CoverPicker } from "./cover-picker";
import { BookCover, Button, Card, Field, SectionTitle, inputClass } from "./ui";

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
  const [title, setTitle] = useState("");
  const [author, setAuthor] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("20:00");
  const [cover, setCover] = useState<string>();
  const reads = club.pastReads ?? [];

  if (!isHost && reads.length === 0) return null;

  const close = () => {
    setOpen(undefined);
    setTitle("");
    setAuthor("");
    setDate("");
    setTime("20:00");
    setCover(undefined);
  };

  const startEdit = (r: PastRead) => {
    const book = db.books.find((b) => b.id === r.bookId);
    const parts = localParts(r.metAt);
    setTitle(book?.title ?? "");
    setAuthor(book?.author ?? "");
    setCover(book?.cover);
    setDate(parts.date);
    setTime(parts.time);
    setOpen(r.id);
  };

  const save = () => {
    const input = { title, author, cover, metAt: new Date(`${date}T${time || "00:00"}`).toISOString() };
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
      <Field label={t("Title")}>
        <input value={title} onChange={(e) => setTitle(e.target.value)} className={inputClass} />
      </Field>
      <Field label={t("Author (optional)")}>
        <input value={author} onChange={(e) => setAuthor(e.target.value)} className={inputClass} />
      </Field>
      <CoverPicker title={title} author={author} value={cover} onChange={setCover} />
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
        <Button className="flex-1" disabled={!title.trim() || !date} onClick={save}>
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
            <button onClick={() => setOpen("new")} className="text-sm font-medium text-accent">
              {t("Add")}
            </button>
          ) : null
        }
      >
        {t("Past reads")}
      </SectionTitle>

      {open === "new" && form}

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
      {isHost && reads.length > 0 && !open && <p className="mt-2 px-1 text-xs text-muted">{t("Tap a book to edit its title, author, cover or date.")}</p>}
    </>
  );
}
