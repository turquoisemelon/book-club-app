import { describe, expect, test } from "vitest";
import { bookFromDetailRow, bookFromRow } from "@/lib/book-rows";
import { coverUrl, parseCsv, parseGoodreads, SAMPLE_GOODREADS_CSV, validRating } from "@/lib/books";
import { makeBook } from "../helpers/factories";

describe("coverUrl", () => {
  test("uses the thumbnail for small sizes and the cover for large", () => {
    const book = makeBook({ thumbnail: "thumb", cover: "cover" });
    expect(coverUrl(book)).toBe("thumb");
    expect(coverUrl(book, "L")).toBe("cover");
  });

  test("uses whichever image there is", () => {
    expect(coverUrl(makeBook({ thumbnail: "thumb" }), "L")).toBe("thumb");
    expect(coverUrl(makeBook({ cover: "cover" }), "S")).toBe("cover");
  });

  test("falls back to Open Library, then to nothing", () => {
    expect(coverUrl(makeBook({ coverId: 7, isbn: "123" }), "S")).toContain("/id/7-S.jpg");
    expect(coverUrl(makeBook({ isbn: "123" }))).toContain("/isbn/123-M.jpg");
    expect(coverUrl(makeBook())).toBeUndefined();
  });
});

describe("parseCsv", () => {
  test("handles quotes, commas and line breaks inside fields", () => {
    expect(parseCsv('a,"b, ""c""","d\ne"\r\nf,g,h')).toEqual([
      ["a", 'b, "c"', "d\ne"],
      ["f", "g", "h"],
    ]);
  });

  test("skips blank lines and keeps empty fields", () => {
    expect(parseCsv("a,,b\n\n , \nc,,\n")).toEqual([
      ["a", "", "b"],
      ["c", "", ""],
    ]);
  });
});

test("validRating keeps 0 < rating <= 5, to two decimals", () => {
  expect([undefined, NaN, 0, -1, 5.01, 5, 2.255, 0.5].map(validRating)).toEqual([undefined, undefined, undefined, undefined, undefined, 5, 2.26, 0.5]);
});

describe("parseGoodreads", () => {
  test("reads the sample export", () => {
    const rows = parseGoodreads(SAMPLE_GOODREADS_CSV);
    expect(rows).toHaveLength(5);
    expect(rows[0]).toEqual({
      book: { id: "gr-1", title: "Piranesi", author: "Susanna Clarke", isbn: "9781635575637", pages: 272, sections: 20, sectionLabel: "Chapter" },
      shelf: "read",
      rating: 5,
      addedAt: "2024-01-10",
      readAt: "2024-03-02",
      matched: true,
    });
    expect(rows[1]).toMatchObject({ shelf: "to-read", rating: undefined, readAt: undefined });
    expect(rows[4]).toMatchObject({ matched: false, book: { isbn: undefined } });
  });

  test("copes with a byte-order mark, short dates, comma decimals and custom shelves", () => {
    const [row] = parseGoodreads('\uFEFFTitle,Author,My Rating,Date Added,Exclusive Shelf\nEmma,Jane Austen,"4,5",2024/3/2,abandoned');
    expect(row).toMatchObject({ rating: 4.5, addedAt: "2024-03-02", shelf: "to-read" });
  });

  test("drops the series from the title", () => {
    expect(parseGoodreads('Title,Author\n"Dune (Dune Chronicles, #1)",Frank Herbert')[0].book.title).toBe("Dune");
  });

  test("makes the same id each time when Goodreads gives none", () => {
    const csv = "Title,Author\nThe Dispossessed,Ursula K. Le Guin";
    expect(parseGoodreads(csv)[0].book.id).toBe("gr-x-the-dispossessed-ursula-k-le-guin");
  });

  test("rejects other files and accepts an empty one", () => {
    expect(() => parseGoodreads("Name,Price\nx,1")).toThrow(/doesn't look like a Goodreads export/);
    expect(parseGoodreads("")).toEqual([]);
  });
});

describe("book rows", () => {
  const row = { id: 12, google_id: "g1", title: "Piranesi", author: "Susanna Clarke", isbn13: "9781635575637", isbn10: "1635575636", page_count: 272, thumbnail: null, cover: "c" };

  test("become books, with nulls left out", () => {
    expect(bookFromRow(row)).toMatchObject({ id: "12", googleId: "g1", isbn: "9781635575637", pages: 272, thumbnail: undefined, cover: "c" });
    expect(bookFromRow({ ...row, isbn13: null }).isbn).toBe("1635575636");
    expect(bookFromDetailRow({ ...row, publisher: "Bloomsbury", description: null })).toMatchObject({ isbn10: "1635575636", publisher: "Bloomsbury", description: undefined });
  });
});
