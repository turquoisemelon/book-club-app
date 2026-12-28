import { NextRequest } from "next/server";
import { beforeEach, expect, test, vi } from "vitest";
import { IMPORT_BATCH } from "@/api/books";
import { POST } from "@/app/api/books/import/route";
import { ApiError } from "@/lib/apiError";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { requireUser } from "@/middleware/auth";
import { fakeSupabase } from "../helpers/supabase";

vi.mock("@/lib/supabase/config", () => ({ supabaseEnabled: true, supabaseUrl: "http://supabase.test", supabaseKey: "key" }));
vi.mock("@/lib/supabase/admin");
vi.mock("@/middleware/auth");

const post = (books: unknown) => POST(new NextRequest("http://localhost/api/books/import", { method: "POST", body: JSON.stringify({ books }) }));

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.mocked(requireUser).mockResolvedValue({ user: { id: "me" } } as unknown as Awaited<ReturnType<typeof requireUser>>);
  vi.mocked(createSupabaseAdmin).mockReturnValue(fakeSupabase(() => ({ data: [{ id: 51, title: "New", author: "N", isbn13: null, isbn10: null }] })).supabase);
});

test("returns the ids of the added books", async () => {
  const res = await post([{ title: "New", author: "N" }]);
  expect(res.status).toBe(200);
  expect((await res.json()).data).toEqual({ ids: ["51"] });
});

test("needs someone signed in", async () => {
  vi.mocked(requireUser).mockRejectedValue(new ApiError(401, "Sign in first."));
  expect((await post([{ title: "New" }])).status).toBe(401);
});

test.each([["missing", undefined], ["empty", []], ["too long", Array(IMPORT_BATCH + 1).fill({})]])("rejects a list that's %s", async (_, books) => {
  expect((await post(books)).status).toBe(400);
});

test("reports a missing secret key and database failures", async () => {
  vi.mocked(createSupabaseAdmin).mockReturnValue(fakeSupabase(() => ({ error: { message: "disk full" } })).supabase);
  expect((await post([{ title: "New" }])).status).toBe(502);
  vi.mocked(createSupabaseAdmin).mockReturnValue(null);
  expect((await post([{ title: "New" }])).status).toBe(503);
});
