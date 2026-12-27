import { NextResponse, type NextRequest } from "next/server";
import { importBooks, toImportedBook } from "@/lib/api/import-books";
import { IMPORT_BATCH } from "@/lib/api/books";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { supabaseEnabled } from "@/lib/supabase/config";
import { createSupabaseServer } from "@/lib/supabase/server";

// Adds books from a Goodreads export to the shared catalogue:
// POST { books: [{ title, author, isbn, pages }] } returns { ids } in the same
// order. Books already there (by ISBN) are reused and never changed.
export async function POST(request: NextRequest) {
  if (!supabaseEnabled) return NextResponse.json({ error: "Accounts are off" }, { status: 404 });

  const supabase = await createSupabaseServer();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: "Sign in first" }, { status: 401 });

  const body = (await request.json().catch(() => null)) as { books?: unknown } | null;
  const books = body?.books;
  if (!Array.isArray(books) || !books.length || books.length > IMPORT_BATCH) return NextResponse.json({ error: "Invalid books" }, { status: 400 });

  const admin = createSupabaseAdmin();
  if (!admin) {
    console.error("Importing books failed: SUPABASE_SECRET_KEY is not set");
    return NextResponse.json({ error: "Adding books isn't set up" }, { status: 503 });
  }
  try {
    return NextResponse.json({ ids: await importBooks(admin, books.map(toImportedBook)) });
  } catch (e) {
    console.error("Importing books failed:", (e as Error).message);
    return NextResponse.json({ error: "Couldn't add the books" }, { status: 502 });
  }
}
