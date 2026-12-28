import { NextResponse, type NextRequest } from "next/server";
import { getGoogleBook } from "@/lib/api/google-books";
import { BOOK_DETAIL_COLUMNS, bookFromDetailRow, type BookDetailRow } from "@/lib/book-rows";
import { supabaseEnabled } from "@/lib/supabase/config";
import { createSupabaseServer } from "@/lib/supabase/server";
import type { Book } from "@/lib/types";

// One Google Books book for its page: GET /api/books/google/<googleId>.
// Saves nothing. A book that's already in the catalogue comes back as stored,
// with its number as id; otherwise straight from Google, with id "gb-<googleId>"
// and Google's own image links. It's saved only when someone adds it somewhere.
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id: googleId } = await params;
  if (!/^[\w-]{1,40}$/.test(googleId)) return NextResponse.json({ error: "Invalid book" }, { status: 400 });

  try {
    if (supabaseEnabled) {
      // Signed out, the catalogue isn't readable and this finds nothing.
      const supabase = await createSupabaseServer();
      const stored = await supabase.from("books").select(BOOK_DETAIL_COLUMNS).eq("google_id", googleId).maybeSingle<BookDetailRow>();
      if (stored.error) throw new Error(stored.error.message);
      if (stored.data) return NextResponse.json(bookFromDetailRow(stored.data));
    }

    const { row, thumbnailLink, coverLink } = await getGoogleBook(googleId, request.signal);
    const book: Book = {
      id: `gb-${googleId}`,
      googleId,
      title: row.title,
      author: row.author,
      isbn: row.isbn13 ?? row.isbn10 ?? undefined,
      isbn10: row.isbn10 ?? undefined,
      publisher: row.publisher ?? undefined,
      description: row.description ?? undefined,
      pages: row.page_count ?? undefined,
      thumbnail: thumbnailLink,
      cover: coverLink,
      sections: 20,
      sectionLabel: "Chapter",
    };
    return NextResponse.json(book);
  } catch (e) {
    const message = (e as Error).message;
    if (request.signal.aborted) return NextResponse.json({ error: "Cancelled" }, { status: 499 });
    console.error("Loading a Google book failed:", message);
    return NextResponse.json({ error: "Couldn't load the book" }, { status: /returned 404/.test(message) ? 404 : 502 });
  }
}
