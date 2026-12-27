import type { Book, DB, ShelfEntry } from "./types";
import { msg } from "./i18n/translate";

export type ShelfName = ShelfEntry["shelf"];

export const SHELVES: { id: ShelfName; label: string; short: string }[] = [
  { id: "currently-reading", label: msg("Reading now"), short: msg("Reading") },
  { id: "to-read", label: msg("Want to read"), short: msg("Want to read") },
  { id: "read", label: msg("Read"), short: msg("Read") },
];

export const shelfLabel = (id: ShelfName) => SHELVES.find((s) => s.id === id)!.short;

// Labels are English; show them with t(label).

// The same book can be stored twice, e.g. from Goodreads and from search.
export function sameBook(a: Book, b: Book) {
  return (
    a.id === b.id ||
    (!!a.googleId && a.googleId === b.googleId) ||
    (!!a.isbn && a.isbn === b.isbn) ||
    (a.title.toLowerCase() === b.title.toLowerCase() && a.author.toLowerCase() === b.author.toLowerCase())
  );
}

// Every id this book goes by here.
export function bookIdsLike(db: DB, book: Book) {
  return new Set([book.id, ...db.books.filter((b) => sameBook(b, book)).map((b) => b.id)]);
}

export function isFavorite(db: DB, book: Book) {
  const ids = bookIdsLike(db, book);
  return (db.favorites ?? []).some((id) => ids.has(id));
}

// Where a book is on your own shelves, if it is.
export function shelfEntryFor(db: DB, book: Book): ShelfEntry | undefined {
  const ids = bookIdsLike(db, book);
  return db.shelves[db.meId]?.find((e) => ids.has(e.bookId));
}

// One shelf, newest first: finished most recently for "Read", added most
// recently for the others.
export function shelfBooks(db: DB, userId: string, shelf: ShelfName) {
  const when = (e: ShelfEntry) => (shelf === "read" ? e.readAt ?? e.addedAt : e.addedAt) ?? "";
  return (db.shelves[userId] ?? [])
    .filter((e) => e.shelf === shelf)
    .sort((a, b) => when(b).localeCompare(when(a)))
    .map((entry) => ({ entry, book: db.books.find((b) => b.id === entry.bookId) }))
    .filter((x) => x.book);
}
