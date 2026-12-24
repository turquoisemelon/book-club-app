import type { Book } from "./types";

// Books as stored in Supabase (see supabase/migrations/0010_google_books.sql).
export type BookRow = {
  id: number;
  google_id: string | null;
  title: string;
  author: string;
  isbn13: string | null;
  isbn10: string | null;
  page_count: number | null;
  thumbnail: string | null;
  cover: string | null;
};

export const BOOK_COLUMNS = "id, google_id, title, author, isbn13, isbn10, page_count, thumbnail, cover";

export const bookFromRow = (r: BookRow): Book => ({
  id: String(r.id),
  googleId: r.google_id ?? undefined,
  title: r.title,
  author: r.author,
  isbn: r.isbn13 ?? r.isbn10 ?? undefined,
  pages: r.page_count ?? undefined,
  thumbnail: r.thumbnail ?? undefined,
  cover: r.cover ?? undefined,
  sections: 20,
  sectionLabel: "Chapter",
});

// Everything the book page shows.
export type BookDetailRow = BookRow & { publisher: string | null; description: string | null };
export const BOOK_DETAIL_COLUMNS = `${BOOK_COLUMNS}, publisher, description` as const;

export const bookFromDetailRow = (r: BookDetailRow): Book => ({
  ...bookFromRow(r),
  isbn10: r.isbn10 ?? undefined,
  publisher: r.publisher ?? undefined,
  description: r.description ?? undefined,
});

export const bookToRow = (b: Book): Omit<BookRow, "id"> => ({
  google_id: b.googleId ?? null,
  title: b.title,
  author: b.author,
  isbn13: b.isbn?.length === 13 ? b.isbn : null,
  isbn10: b.isbn?.length === 10 ? b.isbn : null,
  page_count: b.pages ? Math.round(b.pages) : null,
  thumbnail: b.thumbnail ?? null,
  cover: b.cover ?? null,
});
