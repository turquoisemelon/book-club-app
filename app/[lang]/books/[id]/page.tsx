"use client";

import { use, useEffect, useState } from "react";
import { actions, useStore } from "@/lib/store";
import { googleIdFromPageId, previewBook } from "@/lib/api/books";
import { loadBook, storedBookId } from "@/lib/remote";
import { shelfEntryFor, shelfLabel } from "@/lib/shelves";
import { getSupabase } from "@/lib/supabase/client";
import type { Book } from "@/lib/types";
import { BookActions } from "@/components/book-actions";
import { Stars } from "@/components/shelf";
import { BookCover, Button, Card, Page, Pill, SectionTitle, TopBar, cx } from "@/components/ui";
import { useI18n } from "@/lib/i18n";

type Outcome = { key: string; book?: Book; failed?: boolean };

// One book: cover, details, and buttons for your favorites and your clubs. Signed in, the
// details come from the books table; otherwise from this device. A book opened from
// search (/books/gb-<googleId>) that nobody has saved yet comes straight from Google
// Books, and is saved only when you add it to your favorites or a club.
export default function BookPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: asked } = use(params);
  const { db, synced } = useStore();
  const { t } = useI18n();
  const [outcome, setOutcome] = useState<Outcome>();
  const [tries, setTries] = useState(0);
  // The same book once one of the buttons below saved it.
  const [saved, setSaved] = useState<Book>();

  const id = storedBookId(asked);
  // Null for a book that only exists on this device (or isn't saved yet).
  const remoteId = synced && /^\d+$/.test(id) ? id : null;
  const local = db.books.find((b) => b.id === asked || b.id === id);
  // Not in the catalogue as far as we know: ask Google (the server checks the catalogue too).
  const googleId = !remoteId && !(local && !synced) ? googleIdFromPageId(id) : undefined;
  const key = `${remoteId ?? googleId}:${tries}`;

  useEffect(() => {
    const supabase = getSupabase();
    const controller = new AbortController();
    const load = remoteId && supabase ? loadBook(supabase, remoteId) : googleId ? previewBook(googleId, controller.signal) : undefined;
    if (!load) return;
    load
      .then((book) => !controller.signal.aborted && setOutcome({ key, book }))
      .catch(() => !controller.signal.aborted && setOutcome({ key, failed: true }));
    return () => controller.abort();
  }, [remoteId, googleId, key]);

  const current = outcome?.key === key ? outcome : undefined;
  const fetched = remoteId || googleId ? current?.book : local;
  const book = saved && fetched?.googleId === saved.googleId ? saved : fetched;

  return (
    <Page size="wide">
      <TopBar title={t("Book details")} back="/books" />
      <main className="px-4 pb-12">
        {book ? (
          <Details key={book.googleId ?? book.id} book={book} onSaved={(stored) => setSaved({ ...book, ...stored, description: book.description, publisher: book.publisher, isbn10: book.isbn10 })} />
        ) : (remoteId || googleId) && !current ? (
          <p role="status" className="py-16 text-center text-sm text-muted">
            {t("Loading…")}
          </p>
        ) : current?.failed ? (
          <Card className="mt-4 text-center">
            <p role="alert" className="text-sm text-muted">
              {t("Couldn't load this book. Check your connection and try again.")}
            </p>
            <Button size="sm" className="mt-3" onClick={() => setTries((n) => n + 1)}>
              {t("Try again")}
            </Button>
          </Card>
        ) : (
          <Card className="mt-4 text-center text-sm text-muted">{t("We couldn't find this book.")}</Card>
        )}
      </main>
    </Page>
  );
}

function Details({ book, onSaved }: { book: Book; onSaved: (stored: Book) => void }) {
  const { t } = useI18n();
  const facts = [
    { label: t("Publisher"), value: book.publisher },
    { label: t("Pages"), value: book.pages },
    { label: "ISBN-13", value: book.isbn?.length === 13 ? book.isbn : undefined },
    { label: "ISBN-10", value: book.isbn10 ?? (book.isbn?.length === 10 ? book.isbn : undefined) },
  ].filter((f) => f.value);

  return (
    <div className="mt-6 md:grid md:grid-cols-[240px_minmax(0,1fr)] md:gap-12">
      <div className="flex flex-col items-center gap-4">
        <div className="md:hidden">
          <BookCover book={book} width={168} />
        </div>
        <div className="hidden md:block">
          <BookCover book={book} width={240} />
        </div>
        <BookActions book={book} onSaved={onSaved} />
      </div>
      <div className="mt-6 min-w-0 md:mt-0 md:max-w-2xl">
        <div className="text-center md:text-left">
          <h2 className="break-words font-serif text-[28px] font-semibold leading-tight md:text-4xl">{book.title}</h2>
          <p className="mt-1.5 text-muted md:text-lg">{book.author}</p>
        </div>
        <YourCopy book={book} />
        {book.description && <Description text={book.description} />}
        {facts.length > 0 && (
          <>
            <SectionTitle>{t("Details")}</SectionTitle>
            <Card className="py-1">
              <dl className="divide-y divide-line">
                {facts.map((f) => (
                  <div key={f.label} className="flex justify-between gap-6 py-3 text-sm">
                    <dt className="shrink-0 text-muted">{f.label}</dt>
                    <dd className="min-w-0 break-words text-right font-medium tabular-nums">{f.value}</dd>
                  </div>
                ))}
              </dl>
            </Card>
          </>
        )}
      </div>
    </div>
  );
}

function YourCopy({ book }: { book: Book }) {
  const { db, mutate } = useStore();
  const { t } = useI18n();
  const entry = shelfEntryFor(db, book);
  if (!entry) return null;
  return (
    <div className="mt-4 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-sm md:justify-start">
      <Pill tone="accent">{t(shelfLabel(entry.shelf))}</Pill>
      <Stars rating={entry.rating} />
      <button onClick={() => mutate((d) => actions.removeFromShelf(d, book))} className="font-medium text-accent">
        {t("Remove from your books")}
      </button>
    </div>
  );
}

const LONG = 450;

function Description({ text }: { text: string }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const long = text.length > LONG;
  return (
    <>
      <SectionTitle>{t("About this book")}</SectionTitle>
      <p className={cx("whitespace-pre-line px-1 text-[15px] leading-relaxed", long && !open && "line-clamp-6")}>{text}</p>
      {long && (
        <button aria-expanded={open} onClick={() => setOpen(!open)} className="mt-2 px-1 text-sm font-medium text-accent">
          {open ? t("Show less") : t("Show more")}
        </button>
      )}
    </>
  );
}
