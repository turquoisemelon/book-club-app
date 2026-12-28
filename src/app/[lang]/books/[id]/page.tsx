"use client";

import { use, useEffect, useState } from "react";
import { actions } from "@/stores/store";
import { useStore } from "@/hooks/use-store";
import { loadBook, storedBookId } from "@/api/remote";
import { shelfEntryFor, shelfLabel } from "@/lib/shelves";
import { getSupabase } from "@/lib/supabase/client";
import type { Book } from "@/lib/types";
import { BookActions } from "@/components/pages/BookActions";
import { Stars } from "@/components/ui/Stars";
import { BookCover } from "@/components/common/BookCover";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Page } from "@/components/layout/Page";
import { Pill } from "@/components/ui/Pill";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { TopBar } from "@/components/layout/TopBar";
import { cx } from "@/utils/cx";
import { useI18n } from "@/hooks/use-i18n";

type Outcome = { key: string; book?: Book; failed?: boolean };

// One book: cover, details, and buttons for your favorites and your clubs. Signed in, the
// details come from the books table; otherwise from this device.
export default function BookPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: asked } = use(params);
  const { db, synced } = useStore();
  const { t } = useI18n();
  const [outcome, setOutcome] = useState<Outcome>();
  const [tries, setTries] = useState(0);

  const id = storedBookId(asked);
  // Null for a book that only exists on this device (or isn't saved yet).
  const remoteId = synced && /^\d+$/.test(id) ? id : null;
  const key = `${remoteId}:${tries}`;

  useEffect(() => {
    const supabase = getSupabase();
    if (!remoteId || !supabase) return;
    let live = true;
    loadBook(supabase, remoteId)
      .then((book) => live && setOutcome({ key, book }))
      .catch(() => live && setOutcome({ key, failed: true }));
    return () => {
      live = false;
    };
  }, [remoteId, key]);

  const current = outcome?.key === key ? outcome : undefined;
  const book = remoteId ? current?.book : db.books.find((b) => b.id === asked || b.id === id);

  return (
    <Page size="wide">
      <TopBar title={t("Book details")} back="/books" />
      <main className="px-4 pb-12">
        {book ? (
          <Details key={book.id} book={book} />
        ) : remoteId && !current ? (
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

function Details({ book }: { book: Book }) {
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
        <BookActions book={book} />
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
