import { describe, expect, test } from "vitest";
import { popularInClub } from "@/lib/popular";
import { bookIdsLike, isFavorite, sameBook, shelfBooks, shelfEntryFor } from "@/lib/shelves";
import type { ShelfEntry } from "@/lib/types";
import { makeBook, makeClub, makeDB } from "../helpers/factories";

const want = (...ids: string[]): ShelfEntry[] => ids.map((bookId) => ({ bookId, shelf: "to-read" }));

describe("sameBook", () => {
  const a = makeBook({ id: "1", title: "A", author: "X" });
  test.each([
    ["id", { id: "1" }, {}, true],
    ["Google id", { googleId: "g" }, { googleId: "g" }, true],
    ["ISBN", { isbn: "9" }, { isbn: "9" }, true],
    ["title and author, ignoring case", { title: "a", author: "x" }, {}, true],
    ["title alone", { title: "A" }, {}, false],
    ["nothing", {}, {}, false],
  ])("matching on %s", (_, b, extraA, expected) => {
    expect(sameBook({ ...a, ...extraA }, makeBook({ id: "2", title: "B", author: "Y", ...b }))).toBe(expected);
  });
});

test("a book is found under every id it's stored as", () => {
  const stored = makeBook({ id: "gr-1", isbn: "9" });
  const found = makeBook({ id: "gb-1", isbn: "9", title: "Piranesi: A Novel" });
  const db = makeDB({ books: [stored], favorites: ["gr-1"], shelves: { me: want("gr-1"), ana: want("other") } });
  expect(bookIdsLike(db, found)).toEqual(new Set(["gb-1", "gr-1"]));
  expect(isFavorite(db, found)).toBe(true);
  expect(shelfEntryFor(db, found)?.bookId).toBe("gr-1");
  expect(shelfEntryFor(db, makeBook({ id: "z", title: "Z" }))).toBeUndefined();
});

test("shelfBooks sorts by date read or added, newest first, and skips unknown books", () => {
  const db = makeDB({
    books: ["a", "b", "c"].map((id) => makeBook({ id })),
    shelves: {
      me: [
        { bookId: "a", shelf: "read", addedAt: "2026-01-09", readAt: "2024-01-01" },
        { bookId: "b", shelf: "read", addedAt: "2023-01-01", readAt: "2025-01-01" },
        { bookId: "c", shelf: "to-read" },
        { bookId: "gone", shelf: "read" },
      ],
    },
  });
  expect(shelfBooks(db, "me", "read").map((x) => x.entry.bookId)).toEqual(["b", "a"]);
  expect(shelfBooks(db, "nobody", "read")).toEqual([]);
});

describe("popularInClub", () => {
  const books = ["a", "b", "c", "d", "e"].map((id) => makeBook({ id, title: id.toUpperCase() }));

  test("ranks books wanted by two or more members, then by title", () => {
    const shelves = { me: want("c", "b", "a"), ana: want("c", "b", "a"), bo: want("c", "d"), stranger: want("d") };
    expect(popularInClub(makeClub(), { books, shelves }).map((p) => [p.book.id, p.memberIds])).toEqual([
      ["c", ["me", "ana", "bo"]],
      ["a", ["me", "ana"]],
      ["b", ["me", "ana"]],
    ]);
  });

  test("leaves out the current book, past reads and poll winners", () => {
    const all = want("a", "b", "c", "d");
    const club = makeClub({
      currentBookId: "a",
      pastReads: [{ id: "pr", bookId: "b", metAt: "2025-01-01" }],
      polls: [{ id: "p", status: "closed", options: [], winnerBookId: "c", createdAt: "" }],
    });
    expect(popularInClub(club, { books, shelves: { me: all, ana: all } }).map((p) => p.book.id)).toEqual(["d"]);
  });
});
