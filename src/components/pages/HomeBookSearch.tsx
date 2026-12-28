"use client";

import { useEffect, useId, useState } from "react";
import { useRouter } from "next/navigation";
import { searchBooks, storeBook } from "@/api/books";
import { shelfEntryFor, shelfLabel } from "@/lib/shelves";
import { actions } from "@/stores/store";
import { useStore } from "@/hooks/use-store";
import type { Book } from "@/lib/types";
import { BookCover } from "@/components/common/BookCover";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Pill } from "@/components/ui/Pill";
import { cx } from "@/utils/cx";
import { inputClass } from "@/components/ui/Field";
import { useI18n } from "@/hooks/use-i18n";

const MIN_LENGTH = 3;

type Outcome = { query: string; books: Book[]; failed?: boolean };

// Book search on the home screen: looks books up in Google Books
// (through /api/books), opens their page, or adds them to your shelf.
export function HomeBookSearch() {
  const { db, synced, mutate } = useStore();
  const { t } = useI18n();
  const router = useRouter();
  const [text, setText] = useState("");
  const [outcome, setOutcome] = useState<Outcome>();
  // The result being saved, whether to open it or to add it.
  const [adding, setAdding] = useState<string>();
  const [addFailed, setAddFailed] = useState(false);
  const inputId = useId();
  const query = text.trim();
  const searchable = query.length >= MIN_LENGTH;
  // Results for an earlier query don't count once the text has changed.
  const current = searchable && outcome?.query === query ? outcome : undefined;

  useEffect(() => {
    if (query.length < MIN_LENGTH) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const books = await searchBooks(query, controller.signal);
        if (!controller.signal.aborted) setOutcome({ query, books });
      } catch {
        if (!controller.signal.aborted) setOutcome({ query, books: [], failed: true });
      }
    }, 350);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  async function add(book: Book) {
    setAdding(book.id);
    setAddFailed(false);
    try {
      const stored = await storeBook(book, synced);
      mutate((d) => actions.importShelf(d, [{ book: stored, shelf: "to-read" }]));
    } catch {
      setAddFailed(true);
    }
    setAdding(undefined);
  }

  // Saves the book first, so its page can load it from the database.
  async function open(book: Book) {
    setAdding(book.id);
    setAddFailed(false);
    try {
      const stored = await storeBook(book, synced);
      if (!synced) {
        mutate((d) => {
          if (!d.books.some((b) => b.id === stored.id)) d.books.push(stored);
        });
      }
      router.push(`/books/${encodeURIComponent(stored.id)}`);
    } catch {
      setAddFailed(true);
      setAdding(undefined);
    }
  }

  return (
    <section className="mt-6">
      <label htmlFor={inputId} className="mb-2 block px-1 text-[13px] font-semibold uppercase tracking-wide text-muted">
        {t("Find a book")}
      </label>
      <input
        id={inputId}
        type="search"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={t("Search by title, author or ISBN")}
        autoComplete="off"
        className={inputClass}
      />
      <div role="status">
        {searchable && !current && <p className="px-1 pt-3 text-sm text-muted">{t("Searching…")}</p>}
        {current?.failed && <p className="px-1 pt-3 text-sm text-danger">{t("Couldn't reach Google Books. Check your connection and try again.")}</p>}
        {addFailed && <p className="px-1 pt-3 text-sm text-danger">{t("Couldn't add that book. Try again.")}</p>}
        {current && !current.failed && current.books.length === 0 && <p className="px-1 pt-3 text-sm text-muted">{t("No books found for “{query}”.", { query })}</p>}
      </div>
      {current && current.books.length > 0 && (
        <Card className="mt-3">
          <ul aria-label={t("Search results")} className="grid gap-4 md:grid-cols-2 md:gap-x-8">
            {current.books.map((book) => {
              const shelf = shelfEntryFor(db, book)?.shelf;
              return (
                <li key={book.id} className="flex min-w-0 items-center gap-3">
                  <button
                    disabled={!!adding}
                    onClick={() => open(book)}
                    className={cx("-m-1.5 flex min-w-0 flex-1 items-center gap-3 rounded-xl p-1.5 text-left transition hover:bg-paper active:bg-paper", adding === book.id && "opacity-60")}
                  >
                    <BookCover book={book} width={44} />
                    <span className="min-w-0 flex-1">
                      <span className="line-clamp-2 font-medium leading-snug">{book.title}</span>
                      <span className="block truncate text-sm text-muted">
                        {book.author}
                        {book.pages ? ` · ${t("{n} pages", { n: book.pages })}` : ""}
                      </span>
                    </span>
                  </button>
                  {shelf ? (
                    <Pill tone="accent">{t(shelfLabel(shelf))}</Pill>
                  ) : (
                    <Button
                      variant="secondary"
                      size="sm"
                      aria-label={t("Add {title} to Want to read", { title: book.title })}
                      disabled={!!adding}
                      onClick={() => add(book)}
                    >
                      {adding === book.id ? t("Adding…") : t("Add")}
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
          <p className="mt-4 text-xs text-muted">{t("Results from Google Books")}</p>
        </Card>
      )}
    </section>
  );
}
