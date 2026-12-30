"use client";

import { useEffect, useState } from "react";
import { searchBooks, storeBook } from "@/lib/api/books";
import { useStore } from "@/lib/store";
import type { Book } from "@/lib/types";
import { BookCover, Button, Sheet, inputClass } from "./ui";
import { useI18n } from "@/lib/i18n";

// `current` turns the sheet into a picker for replacing that book: it opens
// already searching for it (to find other editions), shows each result's
// publisher and marks the edition the club has now.
export function BookSearch({ onPick, onClose, current }: { onPick: (book: Book) => void; onClose: () => void; current?: Book }) {
  const { t } = useI18n();
  const { synced } = useStore();
  const [adding, setAdding] = useState<string>();
  const [addFailed, setAddFailed] = useState(false);
  const [query, setQuery] = useState(current ? `${current.title} ${current.author}` : "");
  const [results, setResults] = useState<Book[]>([]);
  const [state, setState] = useState<"idle" | "loading" | "error">("idle");

  useEffect(() => {
    if (query.trim().length < 3) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setState("loading");
      try {
        setResults(await searchBooks(query, controller.signal));
        setState("idle");
      } catch (e) {
        if ((e as Error).name !== "AbortError") setState("error");
      }
    }, 350);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  async function pick(book: Book) {
    setAdding(book.id);
    setAddFailed(false);
    try {
      onPick(await storeBook(book, synced));
    } catch {
      setAddFailed(true);
    }
    setAdding(undefined);
  }

  const heading = current ? t("Change book") : t("Add a book");
  const isCurrent = (b: Book) => !!current?.googleId && b.googleId === current.googleId;

  return (
    <Sheet label={heading} onClose={onClose}>
      <h2 className="mb-3 font-serif text-xl font-semibold">{heading}</h2>
      {current && <p className="mb-3 text-sm text-muted">{t("Pick another edition of {title}, or search for a different book. Everyone's reading progress and talk topics stay.", { title: current.title })}</p>}
      <input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("Search by title, author or ISBN")} className={inputClass} />
      <p className="mt-2 text-xs text-muted">{t("Searching Google Books, live.")}</p>
      <div className="mt-3 space-y-2">
        {state === "loading" && <p className="py-4 text-center text-sm text-muted">{t("Searching…")}</p>}
        {state === "error" && <p className="py-4 text-center text-sm text-danger">{t("Couldn't reach Google Books. Check your connection and try again.")}</p>}
        {addFailed && <p role="alert" className="py-2 text-center text-sm text-danger">{t("Couldn't add that book. Try again.")}</p>}
        {query.trim().length >= 3 &&
          results.map((b) => (
            <button key={b.id} onClick={() => pick(b)} disabled={!!adding || isCurrent(b)} className="flex w-full items-center gap-3 rounded-xl bg-card p-2 text-left active:bg-accent-soft disabled:opacity-60">
              <BookCover book={b} width={40} />
              <div className="min-w-0">
                <p className="truncate font-medium">{b.title}</p>
                <p className="truncate text-sm text-muted">
                  {b.author}
                  {b.pages ? ` · ${t("{n} pages", { n: b.pages })}` : ""}
                </p>
                {current && (b.publisher || isCurrent(b)) && (
                  <p className="truncate text-xs text-muted">
                    {isCurrent(b) && <span className="font-medium text-accent">{t("Current edition")}</span>}
                    {isCurrent(b) && b.publisher ? " · " : ""}
                    {b.publisher}
                  </p>
                )}
              </div>
            </button>
          ))}
      </div>
      <Button variant="ghost" className="mt-3 w-full" onClick={onClose}>
        {t("Cancel")}
      </Button>
    </Sheet>
  );
}
