"use client";

import Link from "next/link";
import type { Book, ShelfEntry } from "@/lib/types";
import { Stars } from "@/components/ui/Stars";
import { BookCover } from "./BookCover";

// A cover with its title, author and (if any) your rating underneath. Opens the book's page.
export function ShelfBook({ book, entry, width = 84 }: { book: Book; entry?: ShelfEntry; width?: number }) {
  return (
    <Link href={`/books/${encodeURIComponent(book.id)}`} style={{ width }} className="block shrink-0 active:opacity-70">
      <BookCover book={book} width={width} />
      <p className="mt-1.5 line-clamp-2 text-[13px] font-medium leading-snug">{book.title}</p>
      <p className="truncate text-xs text-muted">{book.author}</p>
      <Stars rating={entry?.rating} />
    </Link>
  );
}
