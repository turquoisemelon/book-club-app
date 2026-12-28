import { describe, expect, test, vi } from "vitest";
import { importBooks, storeBook } from "@/api/books";
import { callApi } from "@/api/client";
import { makeBook } from "../helpers/factories";

const reply = (response: Response) => {
  const fetchMock = vi.fn<typeof fetch>(async () => response);
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
};

describe("callApi", () => {
  test("returns the data", async () => {
    reply(Response.json({ status: 200, data: [1], message: "" }));
    expect(await callApi("/api/x")).toEqual([1]);
  });

  test("throws the server's message, or the status without one", async () => {
    reply(Response.json({ status: 400, data: null, message: "q is required." }, { status: 400 }));
    await expect(callApi("/api/x")).rejects.toThrow("q is required.");
    reply(new Response("<html>", { status: 502 }));
    await expect(callApi("/api/x")).rejects.toThrow("/api/x returned 502");
  });
});

describe("storeBook", () => {
  test("keeps the book as it is when signed out or not from Google", async () => {
    const fetchMock = reply(new Response());
    const google = makeBook({ googleId: "g1" });
    const own = makeBook();
    expect(await storeBook(google, false)).toBe(google);
    expect(await storeBook(own, true)).toBe(own);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("saves it and returns the stored copy when signed in", async () => {
    const stored = makeBook({ id: "12" });
    const fetchMock = reply(Response.json({ status: 200, data: stored, message: "" }));
    expect(await storeBook(makeBook({ googleId: "g1" }), true)).toEqual(stored);
    expect(fetchMock).toHaveBeenCalledWith("/api/books", expect.objectContaining({ method: "POST", body: '{"googleId":"g1"}' }));
  });
});

test("importBooks sends only the plain details and returns the ids", async () => {
  const fetchMock = reply(Response.json({ status: 200, data: { ids: ["50"] }, message: "" }));
  expect(await importBooks([makeBook({ isbn: "9781635575637", pages: 272, cover: "x" })])).toEqual(["50"]);
  expect(fetchMock.mock.calls[0][0]).toBe("/api/books/import");
  expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toEqual({
    books: [{ title: "Piranesi", author: "Susanna Clarke", isbn: "9781635575637", pages: 272 }],
  });
});
