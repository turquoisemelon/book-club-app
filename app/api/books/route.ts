import { NextResponse, type NextRequest } from "next/server";
import { saveCover, type CoverName } from "@/lib/api/cover-storage";
import { getGoogleBook, searchGoogleBooks } from "@/lib/api/google-books";
import { hasOldCover } from "@/lib/books";
import { BOOK_COLUMNS, bookFromRow, type BookRow } from "@/lib/book-rows";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { supabaseEnabled } from "@/lib/supabase/config";
import { createSupabaseServer } from "@/lib/supabase/server";

// Book search for the browser: GET /api/books?q=... returns matching books.
export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams.get("q")?.trim() ?? "";
  if (query.length < 2 || query.length > 300) return NextResponse.json({ error: "Invalid query" }, { status: 400 });
  try {
    return NextResponse.json(await searchGoogleBooks(query, request.signal));
  } catch (e) {
    if (!request.signal.aborted) console.error("Book search failed:", (e as Error).message);
    return NextResponse.json({ error: "Book search failed" }, { status: 502 });
  }
}

// Adds a Google Books book to the shared catalogue: POST { googleId }.
// Copies its images into our storage and returns the saved book. A book that's
// already there is returned as it is. Writes use the secret key, since people
// can't change the catalogue themselves; everything saved comes from Google.
export async function POST(request: NextRequest) {
  if (!supabaseEnabled) return NextResponse.json({ error: "Accounts are off" }, { status: 404 });
  const body = (await request.json().catch(() => null)) as { googleId?: unknown } | null;
  const googleId = body?.googleId;
  if (typeof googleId !== "string" || !/^[\w-]{1,40}$/.test(googleId)) return NextResponse.json({ error: "Invalid book" }, { status: 400 });

  const supabase = await createSupabaseServer();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: "Sign in first" }, { status: 401 });

  const find = () => supabase.from("books").select(BOOK_COLUMNS).eq("google_id", googleId).maybeSingle<BookRow>();
  try {
    const existing = await find();
    if (existing.error) throw new Error(existing.error.message);
    if (existing.data && !hasOldCover(existing.data.cover)) return NextResponse.json(bookFromRow(existing.data));

    const admin = createSupabaseAdmin();
    if (!admin) {
      console.error("Adding a book failed: SUPABASE_SECRET_KEY is not set");
      return NextResponse.json({ error: "Adding books isn't set up" }, { status: 503 });
    }

    const { row, thumbnailLink, coverLink } = await getGoogleBook(googleId);
    // A missing image shouldn't stop someone adding the book.
    const image = (link: string | undefined, name: CoverName) =>
      saveCover(admin, link, googleId, name).catch((e: Error) => {
        console.error("Cover not saved:", e.message);
        return null;
      });

    if (existing.data) {
      // Saved with an old large cover, which can be the wrong picture: swap it.
      const cover = await image(coverLink, "large");
      const fixed = await admin.from("books").update({ cover }).eq("id", existing.data.id).select(BOOK_COLUMNS).single<BookRow>();
      return NextResponse.json(bookFromRow(fixed.error ? existing.data : fixed.data));
    }

    const [thumbnail, cover] = await Promise.all([image(thumbnailLink, "thumbnail"), image(coverLink, "large")]);

    const saved = await admin
      .from("books")
      .insert({ ...row, google_id: googleId, thumbnail, cover })
      .select(BOOK_COLUMNS)
      .single<BookRow>();
    if (!saved.error) return NextResponse.json(bookFromRow(saved.data));
    // Someone else added the same book a moment ago.
    const other = saved.error.code === "23505" ? await find() : null;
    if (!other?.data) throw new Error(saved.error.message);
    return NextResponse.json(bookFromRow(other.data));
  } catch (e) {
    console.error("Adding a book failed:", (e as Error).message);
    return NextResponse.json({ error: "Couldn't add the book" }, { status: 502 });
  }
}
