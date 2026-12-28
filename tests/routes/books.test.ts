import { NextRequest } from "next/server";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { saveCover } from "@/api/cover-storage";
import { getGoogleBook, searchGoogleBooks } from "@/api/google-books";
import { GET, POST } from "@/app/api/books/route";
import { ApiError } from "@/lib/apiError";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { requireUser } from "@/middleware/auth";
import { makeBook } from "../helpers/factories";
import { argsOf, fakeSupabase, has, type Query } from "../helpers/supabase";

vi.mock("@/lib/supabase/config", () => ({ supabaseEnabled: true, supabaseUrl: "http://supabase.test", supabaseKey: "key" }));
vi.mock("@/api/google-books");
vi.mock("@/api/cover-storage");
vi.mock("@/lib/supabase/admin");
vi.mock("@/middleware/auth");

const row = { id: 12, google_id: "g1", title: "Piranesi", author: "Susanna Clarke", isbn13: null, isbn10: null, page_count: null, thumbnail: "t", cover: "c" };
const google = { title: "Piranesi", author: "Susanna Clarke", publisher: null, description: null, isbn13: null, isbn10: null, page_count: null };

const post = (body: unknown = { googleId: "g1" }) => POST(new NextRequest("http://localhost/api/books", { method: "POST", body: JSON.stringify(body) }));
const signIn = (answer: Parameters<typeof fakeSupabase>[0]) => {
  const fake = fakeSupabase(answer);
  vi.mocked(requireUser).mockResolvedValue({ supabase: fake.supabase, user: { id: "me" } } as unknown as Awaited<ReturnType<typeof requireUser>>);
  const admin = fakeSupabase(answer);
  vi.mocked(createSupabaseAdmin).mockReturnValue(admin.supabase);
  return { ...fake, written: admin.queries };
};

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.mocked(getGoogleBook).mockResolvedValue({ row: { google_id: "g1", ...google }, thumbnailLink: "small", coverLink: "big" });
  vi.mocked(saveCover).mockImplementation(async (_, link) => `saved-${link}`);
});

describe("GET /api/books", () => {
  test("returns matching books", async () => {
    vi.mocked(searchGoogleBooks).mockResolvedValue([makeBook()]);
    const res = await GET(new NextRequest("http://localhost/api/books?q=piranesi"));
    expect(res.status).toBe(200);
    expect((await res.json()).data).toEqual([makeBook()]);
  });

  test("rejects a missing query and hides why Google failed", async () => {
    expect((await GET(new NextRequest("http://localhost/api/books"))).status).toBe(400);
    vi.mocked(searchGoogleBooks).mockRejectedValue(new Error("secret detail"));
    const res = await GET(new NextRequest("http://localhost/api/books?q=piranesi"));
    expect(res.status).toBe(502);
    expect((await res.json()).message).toBe("Book search failed.");
  });
});

describe("POST /api/books", () => {
  test("needs someone signed in", async () => {
    vi.mocked(requireUser).mockRejectedValue(new ApiError(401, "Sign in first."));
    expect((await post()).status).toBe(401);
  });

  test("returns a book that's already stored without asking Google", async () => {
    signIn(() => ({ data: row }));
    expect((await (await post()).json()).data).toMatchObject({ id: "12", cover: "c" });
    expect(getGoogleBook).not.toHaveBeenCalled();
  });

  test("stores a new book with its images", async () => {
    const { queries, written } = signIn((q) => (has(q, "insert") ? { data: row } : undefined));
    expect((await post()).status).toBe(200);
    expect(argsOf(written[0], "insert")).toEqual([{ ...google, google_id: "g1", thumbnail: "saved-small", cover: "saved-big" }]);
    expect(queries.some((q) => has(q, "insert"))).toBe(false); // people can't write to the catalogue
  });

  test("still adds the book when an image fails", async () => {
    vi.mocked(saveCover).mockRejectedValue(new Error("timeout"));
    const { written } = signIn((q) => (has(q, "insert") ? { data: row } : undefined));
    expect((await post()).status).toBe(200);
    expect(argsOf(written[0], "insert")).toEqual([expect.objectContaining({ thumbnail: null, cover: null })]);
  });

  test("returns the other copy when two people add it at once", async () => {
    let finds = 0;
    signIn((q: Query) => {
      if (has(q, "insert")) return { error: { message: "duplicate", code: "23505" } };
      return { data: finds++ ? row : null };
    });
    expect((await (await post()).json()).data.id).toBe("12");
  });

  test("reports failures from Google and the database", async () => {
    signIn((q) => (has(q, "insert") ? { error: { message: "disk full" } } : undefined));
    expect((await post()).status).toBe(500);
    vi.mocked(getGoogleBook).mockRejectedValue(new Error("gone"));
    expect((await post()).status).toBe(502);
  });

  test("is a 503 without the secret key", async () => {
    signIn(() => undefined);
    vi.mocked(createSupabaseAdmin).mockReturnValue(null);
    expect((await post()).status).toBe(503);
  });
});
