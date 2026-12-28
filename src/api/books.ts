import type { Book } from "@/lib/types";
import { callApi } from "./client";

// Browser side of book search. Goes through our own /api/books route, which
// asks Google Books.
export async function searchBooks(query: string, signal?: AbortSignal): Promise<Book[]> {
  return callApi<Book[]>(`/api/books?${new URLSearchParams({ q: query })}`, { signal });
}

// Call before adding a search result to a club or shelf. Signed in, the server
// saves the book and its images and returns the stored copy; on this device
// only, the search result is used as it is.
export async function storeBook(book: Book, synced: boolean): Promise<Book> {
  if (!synced || !book.googleId) return book;
  return callApi<Book>("/api/books", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ googleId: book.googleId }),
  });
}

// The most books one import request may carry.
export const IMPORT_BATCH = 500;

// Finds or adds imported books in the shared catalogue; returns their ids in the same order.
export async function importBooks(books: Book[]): Promise<string[]> {
  const { ids } = await callApi<{ ids: string[] }>("/api/books/import", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ books: books.map(({ title, author, isbn, pages }) => ({ title, author, isbn, pages })) }),
  });
  return ids;
}
