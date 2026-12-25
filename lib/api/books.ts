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
