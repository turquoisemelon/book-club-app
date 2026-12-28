import { describe, expect, test } from "vitest";
import { importBooks, toImportedBook } from "@/api/import-books";
import { argsOf, fakeSupabase, has } from "../helpers/supabase";

describe("toImportedBook", () => {
  test("puts the ISBN in the column for its length", () => {
    expect(toImportedBook({ isbn: "9781635575637", pages: 271.6 })).toMatchObject({ isbn13: "9781635575637", isbn10: null, page_count: 272 });
    expect(toImportedBook({ isbn: "1635575636" })).toMatchObject({ isbn13: null, isbn10: "1635575636", page_count: null });
    expect(toImportedBook({ isbn: "junk" })).toMatchObject({ isbn13: null, isbn10: null });
  });

  test("drops images and Google ids, and copes with junk", () => {
    const plain = { title: "Untitled", author: "Unknown author", isbn13: null, isbn10: null, page_count: null };
    expect(toImportedBook({ cover: "x", google_id: "g1" })).toEqual(plain);
    expect(toImportedBook(null)).toEqual(plain);
  });
});

test("importBooks reuses known books, adds the rest and keeps the order", async () => {
  const { supabase, queries } = fakeSupabase((q) => {
    if (has(q, "insert")) return { data: [{ id: 51, title: "New", author: "N", isbn13: null, isbn10: null }] };
    return { data: argsOf(q, "in")?.[0] === "isbn13" ? [{ id: 50, isbn: "9781635575637" }] : [] };
  });
  const books = [{ title: "New", author: "N" }, { title: "Piranesi", author: "Susanna Clarke", isbn: "9781635575637" }].map(toImportedBook);
  expect(await importBooks(supabase, books)).toEqual(["51", "50"]);
  const inserts = queries.filter((q) => has(q, "insert"));
  expect(inserts).toHaveLength(1);
  expect(argsOf(inserts[0], "insert")).toEqual([[books[0]]]);
});
