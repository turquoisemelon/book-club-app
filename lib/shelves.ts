import type { DB, ShelfEntry } from "./types";
import { msg } from "./i18n/translate";

export type ShelfName = ShelfEntry["shelf"];

export const SHELVES: { id: ShelfName; label: string; short: string }[] = [
  { id: "currently-reading", label: msg("Reading now"), short: msg("Reading") },
  { id: "to-read", label: msg("Want to read"), short: msg("Want to read") },
  { id: "read", label: msg("Read"), short: msg("Read") },
];

export const shelfLabel = (id: ShelfName) => SHELVES.find((s) => s.id === id)!.short;

// Labels are English; show them with t(label).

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
