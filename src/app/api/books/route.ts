import { saveCover } from "@/api/cover-storage";
import { getGoogleBook, searchGoogleBooks } from "@/api/google-books";
import { ApiError } from "@/lib/apiError";
import { BOOK_COLUMNS, bookFromRow, type BookRow } from "@/lib/book-rows";
import { sendResponse } from "@/lib/sendResponse";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { supabaseEnabled } from "@/lib/supabase/config";
import { requireUser } from "@/middleware/auth";
import { withErrorHandling } from "@/middleware/errorHandler";
import { validate, validateBody } from "@/middleware/validate";
import { addBookSchema, bookSearchSchema } from "@/schema/bookSchema";

// Book search for the browser: GET /api/books?q=... returns matching books.
export const GET = withErrorHandling(async (request) => {
  const { q } = validate(bookSearchSchema, { q: request.nextUrl.searchParams.get("q") ?? undefined });
  const books = await searchGoogleBooks(q, request.signal).catch((cause) => {
    throw new ApiError(502, "Book search failed.", { cause });
  });
  return sendResponse(200, books);
});

// Adds a Google Books book to the shared catalogue: POST { googleId }.
// Copies its images into our storage and returns the saved book. A book that's
// already there is returned as it is. Writes use the secret key, since people
// can't change the catalogue themselves; everything saved comes from Google.
export const POST = withErrorHandling(async (request) => {
  if (!supabaseEnabled) throw new ApiError(404, "Accounts are off.");
  const { googleId } = await validateBody(addBookSchema, request);
  const { supabase } = await requireUser();

  const find = () => supabase.from("books").select(BOOK_COLUMNS).eq("google_id", googleId).maybeSingle<BookRow>();
  const existing = await find();
  if (existing.error) throw new ApiError(500, "Couldn't add the book.", { cause: existing.error.message });
  if (existing.data) return sendResponse(200, bookFromRow(existing.data));

  const admin = createSupabaseAdmin();
  if (!admin) throw new ApiError(503, "Adding books isn't set up.", { cause: "SUPABASE_SECRET_KEY is not set" });

  const { row, thumbnailLink, coverLink } = await getGoogleBook(googleId).catch((cause) => {
    throw new ApiError(502, "Couldn't get the book from Google Books.", { cause });
  });
  // A missing image shouldn't stop someone adding the book.
  const image = (link: string | undefined, name: "thumbnail" | "cover") =>
    saveCover(admin, link, googleId, name).catch((e: Error) => {
      console.error("Cover not saved:", e.message);
      return null;
    });
  const [thumbnail, cover] = await Promise.all([image(thumbnailLink, "thumbnail"), image(coverLink, "cover")]);

  const saved = await admin
    .from("books")
    .insert({ ...row, google_id: googleId, thumbnail, cover })
    .select(BOOK_COLUMNS)
    .single<BookRow>();
  if (!saved.error) return sendResponse(200, bookFromRow(saved.data));
  // Someone else added the same book a moment ago.
  const other = saved.error.code === "23505" ? await find() : null;
  if (!other?.data) throw new ApiError(500, "Couldn't add the book.", { cause: saved.error.message });
  return sendResponse(200, bookFromRow(other.data));
});
