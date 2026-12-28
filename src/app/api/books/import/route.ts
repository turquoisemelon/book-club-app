import { importBooks, toImportedBook } from "@/api/import-books";
import { ApiError } from "@/lib/apiError";
import { sendResponse } from "@/lib/sendResponse";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { supabaseEnabled } from "@/lib/supabase/config";
import { requireUser } from "@/middleware/auth";
import { withErrorHandling } from "@/middleware/errorHandler";
import { validateBody } from "@/middleware/validate";
import { importBooksSchema } from "@/schema/bookSchema";

// Adds books from a Goodreads export to the shared catalogue:
// POST { books: [{ title, author, isbn, pages }] } returns { ids } in the same
// order. Books already there (by ISBN) are reused and never changed.
export const POST = withErrorHandling(async (request) => {
  if (!supabaseEnabled) throw new ApiError(404, "Accounts are off.");
  await requireUser();
  const { books } = await validateBody(importBooksSchema, request);

  const admin = createSupabaseAdmin();
  if (!admin) throw new ApiError(503, "Adding books isn't set up.", { cause: "SUPABASE_SECRET_KEY is not set" });

  const ids = await importBooks(admin, books.map(toImportedBook)).catch((cause) => {
    throw new ApiError(502, "Couldn't add the books.", { cause });
  });
  return sendResponse(200, { ids });
});
