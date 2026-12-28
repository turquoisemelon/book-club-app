import { beforeEach, describe, expect, test, vi } from "vitest";
import { getGoogleBook, searchGoogleBooks } from "@/api/google-books";

const reply = (body: unknown, status = 200) => {
  const fetchMock = vi.fn<typeof fetch>(async () => Response.json(body, { status }));
  vi.stubGlobal("fetch", fetchMock);
  return { url: () => new URL(String(fetchMock.mock.calls[0][0])), init: () => fetchMock.mock.calls[0][1] };
};

beforeEach(() => {
  vi.stubEnv("GOOGLE_BOOKS_API_KEY", "test-key");
});

const volume = {
  id: "vol1",
  volumeInfo: {
    title: "Piranesi",
    authors: ["Susanna Clarke", "Someone Else"],
    pageCount: 272,
    industryIdentifiers: [
      { type: "ISBN_10", identifier: "1635575636" },
      { type: "ISBN_13", identifier: "9781635575637" },
    ],
    imageLinks: { thumbnail: "http://books.google.com/content?id=vol1&zoom=5&edge=curl&imgtk=abc" },
  },
};

describe("searchGoogleBooks", () => {
  test("maps volumes to books", async () => {
    reply({ items: [volume] });
    const [book] = await searchGoogleBooks("piranesi");
    expect(book).toMatchObject({ id: "gb-vol1", googleId: "vol1", title: "Piranesi", author: "Susanna Clarke", isbn: "9781635575637", isbn10: "1635575636", pages: 272 });
    expect(book.thumbnail).toBe("https://books.google.com/content?id=vol1&zoom=1");
  });

  test("skips volumes without a title and fills in a missing author", async () => {
    reply({ items: [{ id: "x", volumeInfo: {} }, { id: "y", volumeInfo: { title: "Beowulf", pageCount: 0 } }] });
    const books = await searchGoogleBooks("beowulf");
    expect(books).toHaveLength(1);
    expect(books[0]).toMatchObject({ author: "Unknown author", pages: undefined, thumbnail: undefined, isbn: undefined });
  });

  test("returns nothing when Google leaves out items", async () => {
    reply({});
    expect(await searchGoogleBooks("zzz")).toEqual([]);
  });

  test.each([
    ["978-1-63557-563-7", "isbn:9781635575637"],
    ["1635575636", "isbn:1635575636"],
    ["080442957X", "isbn:080442957X"],
    ["1984", "1984"],
    ["susanna clarke", "susanna clarke"],
  ])("searches %s as %s", async (query, q) => {
    const request = reply({});
    await searchGoogleBooks(query);
    expect(request.url().searchParams.get("q")).toBe(q);
  });

  test("sends the key as a header, never in the address", async () => {
    const request = reply({});
    await searchGoogleBooks("dune");
    expect(request.init()?.headers).toEqual({ "x-goog-api-key": "test-key" });
    expect(request.url().href).not.toContain("test-key");
  });

  test("explains failures", async () => {
    reply({ error: { message: "Quota exceeded" } }, 429);
    await expect(searchGoogleBooks("dune")).rejects.toThrow("Google Books returned 429: Quota exceeded");
    vi.stubEnv("GOOGLE_BOOKS_API_KEY", "");
    await expect(searchGoogleBooks("dune")).rejects.toThrow("GOOGLE_BOOKS_API_KEY is not set");
  });
});

describe("getGoogleBook", () => {
  test("returns the row to store and both image links", async () => {
    const request = reply({ ...volume, volumeInfo: { ...volume.volumeInfo, printedPageCount: 245, description: "<p>Halls &amp; <b>tides</b>.</p><p>It&#39;s vast.<br/>&amp;lt;</p>" } });
    const { row, thumbnailLink, coverLink } = await getGoogleBook("vol/1");
    expect(request.url().pathname).toBe("/books/v1/volumes/vol%2F1");
    expect(row).toEqual({
      google_id: "vol1",
      title: "Piranesi",
      author: "Susanna Clarke",
      publisher: null,
      description: "Halls & tides.\nIt's vast.\n&lt;",
      isbn13: "9781635575637",
      isbn10: "1635575636",
      page_count: 245,
    });
    expect(thumbnailLink).toContain("zoom=1");
    expect(coverLink).toContain("zoom=3");
  });
});
