// @vitest-environment jsdom
import { beforeEach, describe, expect, test, vi } from "vitest";
import type { DB } from "@/lib/types";
import { makeBook, makeClub, makeDB } from "../helpers/factories";
import { argsOf, fakeSupabase, has, type Query } from "../helpers/supabase";

const ME = "11111111-1111-4111-8111-111111111111";
const ANA = "22222222-2222-4222-8222-222222222222";
const ZED = "33333333-3333-4333-8333-333333333333";

// The module remembers saved ids and timestamps, so each test gets a fresh copy.
let remote: typeof import("@/api/remote");
beforeEach(async () => {
  vi.resetModules();
  localStorage.clear();
  remote = await import("@/api/remote");
});

const club = () =>
  makeClub({
    members: [
      { userId: ME, role: "host", progress: 0 },
      { userId: ANA, role: "member", progress: 25 },
    ],
  });
const base = () => makeDB({ meId: ME, books: [makeBook({ id: "1" })], clubs: [club()] });
const changed = (fn: (db: DB) => void) => {
  const next = structuredClone(base());
  fn(next);
  return next;
};
const updated = (q: Query) => (q.table === "clubs" ? { data: has(q, "single") ? { updated_at: "t2" } : [{ updated_at: "t2" }] } : undefined);

test("isAccountId tells accounts from local people", () => {
  expect([ME, "u-me", ""].map(remote.isAccountId)).toEqual([true, false, false]);
});

test("colorFor always gives a person the same colour", () => {
  expect(remote.colorFor(ME)).toMatch(/^#[0-9a-f]{6}$/);
  expect(remote.colorFor(ME)).toBe(remote.colorFor(ME));
});

describe("saveChanges", () => {
  test("writes nothing when nothing changed", async () => {
    const { supabase, queries } = fakeSupabase();
    await remote.saveChanges(supabase, base(), base());
    expect(queries).toEqual([]);
  });

  test("updates only the club that changed", async () => {
    const { supabase, queries } = fakeSupabase(updated);
    await remote.saveChanges(supabase, base(), changed((d) => void (d.clubs[0].name = "New name")));
    expect(queries).toHaveLength(1);
    expect(queries[0].table).toBe("clubs");
    expect(argsOf(queries[0], "update")).toEqual([expect.objectContaining({ name: "New name" })]);
    expect(argsOf(queries[0], "eq")).toEqual(["id", "c1"]);
  });

  test("reports a conflict when someone else saved the club first", async () => {
    const { supabase } = fakeSupabase(() => ({ data: [] }));
    await expect(remote.saveChanges(supabase, base(), changed((d) => void (d.clubs[0].name = "X")))).rejects.toBeInstanceOf(remote.ConflictError);
  });

  test("creates a club without adding you, since the database does", async () => {
    const { supabase, queries } = fakeSupabase(updated);
    await remote.saveChanges(supabase, { ...base(), clubs: [] }, { ...base(), clubs: [makeClub({ members: [{ userId: ME, role: "host", progress: 0 }] })] });
    expect(queries.map((q) => [q.table, q.steps[0][0]])).toEqual([["clubs", "insert"]]);
  });

  test("deletes a removed club", async () => {
    const { supabase, queries } = fakeSupabase();
    await remote.saveChanges(supabase, base(), { ...base(), clubs: [] });
    expect(queries).toEqual([{ table: "clubs", steps: [["delete"], ["eq", "id", "c1"]] }]);
  });

  test("saves member changes, skipping people without accounts", async () => {
    const { supabase, queries } = fakeSupabase();
    const next = changed((d) => {
      d.clubs[0].members = [
        { userId: ME, role: "host", progress: 50 },
        { userId: ZED, role: "member", progress: 0 },
        { userId: "u-local", role: "member", progress: 0 },
      ];
    });
    await remote.saveChanges(supabase, base(), next);
    expect(queries.map((q) => [q.table, q.steps[0]])).toEqual([
      ["club_members", ["update", { role: "host", progress: 50 }]],
      ["club_members", ["insert", { club_id: "c1", user_id: ZED, role: "member", progress: 0 }]],
      ["club_members", ["delete"]],
    ]);
    expect(queries[2].steps).toContainEqual(["eq", "user_id", ANA]);
  });

  test("saves added and removed shelf entries and favorites", async () => {
    const { supabase, queries } = fakeSupabase();
    const prev = { ...base(), shelves: { [ME]: [{ bookId: "1", shelf: "read" as const }] }, favorites: ["1"] };
    const next = { ...base(), shelves: { [ME]: [{ bookId: "2", shelf: "read" as const, rating: 9 }] }, favorites: ["2"] };
    await remote.saveChanges(supabase, prev, next);
    expect(queries.map((q) => [q.table, q.steps[0][0]])).toEqual([
      ["shelf_entries", "upsert"],
      ["shelf_entries", "delete"],
      ["favorites", "upsert"],
      ["favorites", "delete"],
    ]);
    // An impossible rating is dropped rather than failing the save.
    expect(argsOf(queries[0], "upsert")?.[0]).toEqual([{ user_id: ME, book_id: "2", shelf: "read", rating: null, read_at: null }]);
    expect(argsOf(queries[1], "in")).toEqual(["book_id", ["1"]]);
  });

  test("stores new books first and points everything at their real ids", async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => Response.json({ status: 200, data: { ids: ["50", "51"] }, message: "" }));
    vi.stubGlobal("fetch", fetchMock);
    const { supabase, queries } = fakeSupabase(updated);
    const next = changed((d) => {
      d.books.push(makeBook({ id: "gr-1", isbn: "9781635575637" }), makeBook({ id: "b-new", title: "New", author: "N" }));
      d.shelves[ME] = [{ bookId: "gr-1", shelf: "to-read" }];
      d.clubs[0].currentBookId = "b-new";
    });
    await remote.saveChanges(supabase, base(), next);

    expect(remote.storedBookId("gr-1")).toBe("50");
    expect(remote.storedBookId("b-new")).toBe("51");
    expect(remote.storedBookId("1")).toBe("1");
    // Only the server may write to the catalogue.
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith("/api/books/import", expect.objectContaining({ method: "POST" }));
    expect(queries.some((q) => q.table === "books")).toBe(false);
    expect(argsOf(queries.find((q) => q.table === "shelf_entries")!, "upsert")?.[0]).toEqual([expect.objectContaining({ book_id: "50" })]);
    expect(argsOf(queries.find((q) => q.table === "clubs")!, "update")).toEqual([expect.objectContaining({ current_book_id: "51" })]);
  });

  test("passes on database errors", async () => {
    const { supabase } = fakeSupabase(() => ({ error: { message: "denied" } }));
    await expect(remote.saveChanges(supabase, base(), { ...base(), clubs: [] })).rejects.toThrow("denied");
  });
});

describe("loadRemote", () => {
  const clubRow = { id: "c1", name: "Club", description: "", neighbourhood: "", cadence: "", open_to_members: true, size_cap: 8, current_book_id: 7, content: {}, updated_at: "t1" };
  const tables: Record<string, unknown[]> = {
    clubs: [clubRow],
    club_members: [
      { club_id: "c1", user_id: ME, role: "host", progress: 0 },
      { club_id: "c1", user_id: ANA, role: "member", progress: 50 },
    ],
    join_requests: [
      { club_id: "c1", user_id: ZED, note: "hi", status: "pending", created_at: "t" },
      { club_id: "c8", user_id: ME, note: "", status: "pending", created_at: "t" },
      { club_id: "c9", user_id: ME, note: "", status: "declined", created_at: "t" },
    ],
    profiles: [{ id: ANA, name: "Ana", avatar_url: null }],
    shelf_entries: [{ user_id: ME, book_id: 7, shelf: "read", rating: "4.5", added_at: "t", read_at: null }],
    favorites: [{ book_id: 7 }],
    books: [{ id: 7, google_id: null, title: "Emma", author: "Jane Austen", isbn13: null, isbn10: null, page_count: null, thumbnail: null, cover: null }],
  };

  test("builds the app's data from the tables", async () => {
    const db = await remote.loadRemote(fakeSupabase((q) => ({ data: tables[q.table] })).supabase, ME);
    expect(db.clubs[0]).toMatchObject({ id: "c1", sizeCap: 8, currentBookId: "7", polls: [], joinRequests: [{ userId: ZED, note: "hi" }] });
    expect(db.clubs[0].members.map((m) => m.userId)).toEqual([ME, ANA]);
    expect(db.books.map((b) => b.id)).toEqual(["7"]);
    expect(db.shelves[ME]).toEqual([{ bookId: "7", shelf: "read", rating: 4.5, addedAt: "t", readAt: undefined }]);
    expect(db).toMatchObject({ meId: ME, requested: ["c8"], declined: ["c9"], favorites: ["7"] });
    expect(db.users.find((u) => u.id === ME)?.name).toBe("You");
  });

  test("still works before the newer tables exist", async () => {
    remote.savePrefs(makeDB({ meId: ME, requested: ["c5"] }));
    const { supabase } = fakeSupabase((q) => (["join_requests", "favorites"].includes(q.table) ? { error: { message: "missing" } } : { data: tables[q.table] }));
    expect(await remote.loadRemote(supabase, ME)).toMatchObject({ requested: ["c5"], declined: [], favorites: [] });
  });

  test("a later save only goes through if the club is as it was loaded", async () => {
    await remote.loadRemote(fakeSupabase((q) => ({ data: tables[q.table] })).supabase, ME);
    const { supabase, queries } = fakeSupabase(updated);
    await remote.saveChanges(supabase, base(), changed((d) => void (d.clubs[0].name = "X")));
    expect(queries[0].steps).toContainEqual(["eq", "updated_at", "t1"]);
  });
});
