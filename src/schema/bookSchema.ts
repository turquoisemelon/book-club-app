import { z } from "zod";
import { IMPORT_BATCH } from "@/api/books";

// GET /api/books?q=...
export const bookSearchSchema = z.object({
  q: z.string("q is required.").trim().min(2, "q must be at least 2 characters.").max(300, "q must be at most 300 characters."),
});

// POST /api/books
export const addBookSchema = z.object(
  { googleId: z.string("googleId is required.").regex(/^[\w-]{1,40}$/, "googleId isn't a valid Google Books id.") },
  "The request body must be an object.",
);

// POST /api/books/import. Each book is cleaned up by toImportedBook, not rejected.
export const importBooksSchema = z.object(
  { books: z.array(z.unknown(), "books must be a list.").min(1, "books can't be empty.").max(IMPORT_BATCH, `books can have at most ${IMPORT_BATCH} items.`) },
  "The request body must be an object.",
);
