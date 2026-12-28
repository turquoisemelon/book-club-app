import type { Book } from "@/lib/types";

// Browser side of book search. Goes through our own /api/books route, which
// asks Google Books.
export async function searchBooks(query: string, signal?: AbortSignal): Promise<Book[]> {
  const res = await fetch(`/api/books?${new URLSearchParams({ q: query })}`, { signal });
  if (!res.ok) throw new Error(`Book search returned ${res.status}`);
  return (await res.json()) as Book[];
}

// Call before adding a search result to a club or shelf. Signed in, the server
// saves the book and its images and returns the stored copy; on this device
// only, the search result is used as it is.
export async function storeBook(book: Book, synced: boolean): Promise<Book> {
  if (!synced || !book.googleId) return book;
  const res = await fetch("/api/books", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ googleId: book.googleId }),
  });
  if (!res.ok) throw new Error(`Adding the book returned ${res.status}`);
  return (await res.json()) as Book;
}

// The most books one import request may carry.
export const IMPORT_BATCH = 500;

// Finds or adds imported books in the shared catalogue; returns their ids in the same order.
export async function importBooks(books: Book[]): Promise<string[]> {
  const res = await fetch("/api/books/import", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ books: books.map(({ title, author, isbn, pages }) => ({ title, author, isbn, pages })) }),
  });
  if (!res.ok) throw new Error(`Adding the books returned ${res.status}`);
  return ((await res.json()) as { ids: string[] }).ids;
}

// A Google Books book for its page, without saving it. Undefined if Google has
// no such book. Its id is "gb-<googleId>" unless it's already in the catalogue.
export async function previewBook(googleId: string, signal?: AbortSignal): Promise<Book | undefined> {
  const res = await fetch(`/api/books/google/${encodeURIComponent(googleId)}`, { signal });
  if (res.status === 404) return undefined;
  if (!res.ok) throw new Error(`Loading the book returned ${res.status}`);
  return (await res.json()) as Book;
}

// The Google Books id in a book page address like /books/gb-<googleId>.
export const googleIdFromPageId = (id: string) => /^gb-([\w-]{1,40})$/.exec(id)?.[1];
