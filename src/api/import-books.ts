import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

export type ImportedBook = { title: string; author: string; isbn13: string | null; isbn10: string | null; page_count: number | null };

const text = (v: unknown) => (typeof v === "string" ? v.trim().slice(0, 500) : "");

// Keeps only the plain details of a book someone imported. Images and Google
// ids are left out on purpose: those only ever come from Google Books.
export function toImportedBook(v: unknown): ImportedBook {
  const b = (typeof v === "object" && v !== null ? v : {}) as Record<string, unknown>;
  const isbn = text(b.isbn);
  const pages = typeof b.pages === "number" ? Math.round(b.pages) : 0;
  return {
    title: text(b.title) || "Untitled",
    author: text(b.author) || "Unknown author",
    isbn13: /^\d{13}$/.test(isbn) ? isbn : null,
    isbn10: /^\d{9}[\dX]$/i.test(isbn) ? isbn : null,
    page_count: pages > 0 && pages < 100_000 ? pages : null,
  };
}

const LOOKUP_SIZE = 150;

// Finds or adds each book and returns their ids, in the same order.
export async function importBooks(admin: SupabaseClient, books: ImportedBook[]): Promise<string[]> {
  // Already in the shared catalogue (say, someone else imported it): use that one.
  const byIsbn = new Map<string, string>();
  for (const column of ["isbn13", "isbn10"] as const) {
    const wanted = books.map((b) => b[column]).filter((i): i is string => i !== null);
    for (let i = 0; i < wanted.length; i += LOOKUP_SIZE) {
      const { data, error } = await admin
        .from("books")
        .select(`id, isbn:${column}`)
        .in(column, wanted.slice(i, i + LOOKUP_SIZE))
        .order("id", { ascending: false });
      if (error) throw new Error(error.message);
      for (const r of (data ?? []) as unknown as { id: number; isbn: string }[]) byIsbn.set(r.isbn, String(r.id));
    }
  }
  const knownId = (b: ImportedBook) => byIsbn.get(b.isbn13 ?? b.isbn10 ?? "");

  // Match the new rows by content rather than relying on the order they come back in.
  const keyOf = (b: Omit<ImportedBook, "page_count">) => JSON.stringify([b.title, b.author, b.isbn13, b.isbn10]);
  const added = new Map<string, string[]>();
  const missing = books.filter((b) => !knownId(b));
  if (missing.length) {
    const { data, error } = await admin.from("books").insert(missing).select("id, title, author, isbn13, isbn10");
    if (error) throw new Error(error.message);
    for (const r of data ?? []) added.set(keyOf(r), [...(added.get(keyOf(r)) ?? []), String(r.id)]);
  }

  return books.map((b) => {
    const id = knownId(b) ?? added.get(keyOf(b))?.pop();
    if (!id) throw new Error(`"${b.title}" wasn't saved`);
    return id;
  });
}
