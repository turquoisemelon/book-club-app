// Loads and saves the app's data in Supabase for signed-in people.
//
// The screens keep working on the same in-memory DB shape as the local
// prototype. After each change, `saveChanges` compares the DB before and after
// and writes only what changed: books, club rows, member rows, and your shelves.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Book, Club, DB, JoinRequest, Membership, ShelfEntry, User } from "./types";
import { DB_VERSION } from "./sample-data";
import { validRating } from "./books";
import { BOOK_COLUMNS, BOOK_DETAIL_COLUMNS, bookFromDetailRow, bookFromRow, bookToRow, type BookDetailRow, type BookRow } from "./book-rows";

// Parts of a club stored together as JSON in clubs.content for now.
// (Join requests have their own table, so only hosts can see them.)
type ClubContent = Pick<Club, "polls" | "meetups" | "threads" | "drafts" | "announcements" | "pastReads" | "picks">;

type ClubRow = {
  id: string;
  name: string;
  description: string;
  neighbourhood: string;
  cadence: string;
  open_to_members: boolean;
  size_cap: number;
  current_book_id: number | string | null;
  content: Partial<ClubContent>;
};

type MemberRow = { club_id: string; user_id: string; role: "host" | "member"; progress: number };

type JoinRequestRow = { club_id: string; user_id: string; note: string; status: "pending" | "declined"; created_at: string };

type ShelfRow = {
  user_id: string;
  book_id: number | string;
  shelf: ShelfEntry["shelf"];
  rating: number | null;
  added_at: string;
  read_at: string | null;
};

// Settings people keep per device: directory join requests, until
// 0009_join_requests.sql runs and they're saved for real. (Shelves used to
// live here too; `legacyShelf` picks up any saved before they moved.)
type LocalPrefs = Pick<DB, "requested"> & { shelves?: DB["shelves"] };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isAccountId = (id: string) => UUID.test(id);

const PALETTE = ["#2f5d50", "#b5651d", "#5b6abf", "#a23b72", "#3c7a3a", "#8a6d1f", "#2d7d9a", "#9b4d3c", "#6b4f9e"];
export function colorFor(id: string) {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return PALETTE[h % PALETTE.length];
}

function prefsKey(userId: string) {
  return `book-club-prefs-${userId}`;
}

function loadPrefs(userId: string): LocalPrefs {
  try {
    const raw = localStorage.getItem(prefsKey(userId));
    if (raw) {
      const saved = JSON.parse(raw) as Partial<LocalPrefs>;
      return { shelves: saved.shelves, requested: saved.requested ?? [] };
    }
  } catch {}
  return { requested: [] };
}

export function savePrefs(db: DB) {
  try {
    const prefs: LocalPrefs = { requested: db.requested };
    localStorage.setItem(prefsKey(db.meId), JSON.stringify(prefs));
  } catch {}
}

const shelfFromRow = (r: ShelfRow): ShelfEntry => ({
  bookId: String(r.book_id),
  shelf: r.shelf,
  rating: r.rating == null ? undefined : Number(r.rating),
  addedAt: r.added_at,
  readAt: r.read_at ?? undefined,
});

const shelfToRow = (userId: string, s: ShelfEntry) => ({
  user_id: userId,
  book_id: s.bookId,
  shelf: s.shelf,
  rating: validRating(s.rating) ?? null,
  ...(s.addedAt ? { added_at: s.addedAt } : {}),
  read_at: s.readAt ?? null,
});

// Every book a club points at, so only those (plus shelf books) get loaded.
function bookIdsIn(club: Club): string[] {
  return [
    club.currentBookId,
    ...(club.pastReads ?? []).map((p) => p.bookId),
    ...(club.picks ?? []).map((p) => p.bookId),
    ...club.polls.flatMap((p) => [p.winnerBookId, ...p.options.map((o) => o.bookId)]),
    ...club.drafts.flatMap((d) => d.bookIds ?? []),
    ...club.threads.map((t) => t.bookId),
  ].filter((id): id is string => Boolean(id));
}

// Supabase returns at most 1,000 rows per request; a Goodreads library can be bigger.
const PAGE = 1000;
async function fetchAll<T>(page: (from: number, to: number) => PromiseLike<{ data: unknown[] | null; error: { message: string } | null }>): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await page(from, from + PAGE - 1);
    if (error) throw new Error(error.message);
    out.push(...((data ?? []) as T[]));
    if (!data || data.length < PAGE) return out;
  }
}

function chunks<T>(list: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}

function clubFromRow(r: ClubRow, members: Membership[]): Club {
  const c = r.content ?? {};
  return {
    id: r.id,
    name: r.name,
    description: r.description,
    neighbourhood: r.neighbourhood,
    cadence: r.cadence,
    openToMembers: r.open_to_members,
    sizeCap: r.size_cap,
    currentBookId: r.current_book_id == null ? undefined : String(r.current_book_id),
    members,
    polls: c.polls ?? [],
    meetups: c.meetups ?? [],
    threads: c.threads ?? [],
    drafts: c.drafts ?? [],
    announcements: c.announcements ?? [],
    joinRequests: [],
    pastReads: c.pastReads ?? [],
    picks: c.picks ?? [],
  };
}

function clubToRow(club: Club): ClubRow {
  const content: ClubContent = {
    polls: club.polls,
    meetups: club.meetups,
    threads: club.threads,
    drafts: club.drafts,
    announcements: club.announcements,
    pastReads: club.pastReads ?? [],
    picks: club.picks ?? [],
  };
  return {
    id: club.id,
    name: club.name,
    description: club.description,
    neighbourhood: club.neighbourhood,
    cadence: club.cadence,
    open_to_members: club.openToMembers,
    size_cap: club.sizeCap,
    current_book_id: club.currentBookId ?? null,
    content,
  };
}

// When each club was last saved, as loaded. A save only goes through if nobody
// else saved the club since, so one member's change never silently erases
// another's (e.g. two people posting at once).
const savedAtByClub = new Map<string, string>();

export class ConflictError extends Error {}

export async function loadRemote(supabase: SupabaseClient, userId: string): Promise<DB> {
  // Privacy rules return only clubs you're in, plus clubs open to new members.
  const clubsRes = await supabase
    .from("clubs")
    .select("id, name, description, neighbourhood, cadence, open_to_members, size_cap, current_book_id, content, updated_at")
    .order("created_at", { ascending: false });
  if (clubsRes.error) throw clubsRes.error;
  const clubRows = (clubsRes.data ?? []) as (ClubRow & { updated_at: string })[];

  const membersRes = clubRows.length
    ? await supabase.from("club_members").select("club_id, user_id, role, progress").in("club_id", clubRows.map((c) => c.id)).order("joined_at")
    : { data: [] as MemberRow[], error: null };
  if (membersRes.error) throw membersRes.error;
  const memberRows = (membersRes.data ?? []) as MemberRow[];

  // Your own requests, and requests to clubs you host. Before
  // 0009_join_requests.sql runs the table is missing: fall back to this device.
  const requestsRes = await supabase
    .from("join_requests")
    .select("club_id, user_id, note, status, created_at")
    .in("status", ["pending", "declined"])
    .order("created_at");
  const requestRows = requestsRes.error ? null : ((requestsRes.data ?? []) as JoinRequestRow[]);
  const hostOf = new Set(memberRows.filter((m) => m.user_id === userId && m.role === "host").map((m) => m.club_id));
  const incoming = (requestRows ?? []).filter((r) => r.status === "pending" && r.user_id !== userId && hostOf.has(r.club_id));

  const ids = Array.from(new Set([userId, ...memberRows.map((m) => m.user_id), ...incoming.map((r) => r.user_id)]));
  const [profilesRes, shelfRows, favoritesRes] = await Promise.all([
    // "*" so this keeps working before 0007_avatars.sql adds avatar_url.
    supabase.from("profiles").select("*").in("id", ids),
    // Your shelves, plus clubmates' (the co-host's shortlist reads their want-to-read).
    fetchAll<ShelfRow>((from, to) =>
      supabase.from("shelf_entries").select("user_id, book_id, shelf, rating, added_at, read_at").in("user_id", ids).order("added_at", { ascending: false }).order("book_id").range(from, to),
    ),
    supabase.from("favorites").select("book_id").order("created_at", { ascending: false }),
  ]);
  // Before 0012_favorites.sql runs the table is missing: no favorites yet.
  const favorites = favoritesRes.error ? [] : ((favoritesRes.data ?? []) as { book_id: number }[]).map((f) => String(f.book_id));
  if (profilesRes.error) throw profilesRes.error;

  const users = new Map<string, User>();
  for (const p of (profilesRes.data ?? []) as { id: string; name: string; avatar_url?: string | null }[]) {
    users.set(p.id, { id: p.id, name: p.name || "Reader", color: colorFor(p.id), avatar: p.avatar_url ?? undefined });
  }
  if (!users.has(userId)) users.set(userId, { id: userId, name: "You", color: colorFor(userId) });

  savedAtByClub.clear();
  for (const r of clubRows) {
    savedAtByClub.set(r.id, r.updated_at);
  }

  const clubs = clubRows.map((r) => {
    const club = clubFromRow(
      r,
      memberRows.filter((m) => m.club_id === r.id).map((m) => ({ userId: m.user_id, role: m.role, progress: m.progress })),
    );
    club.joinRequests = incoming
      .filter((q) => q.club_id === r.id && !club.members.some((m) => m.userId === q.user_id))
      .map((q): JoinRequest => ({ userId: q.user_id, note: q.note, at: q.created_at }));
    return club;
  });
  const mine = (status: JoinRequestRow["status"]) => (requestRows ?? []).filter((r) => r.user_id === userId && r.status === status).map((r) => r.club_id);

  const shelves: DB["shelves"] = {};
  for (const r of shelfRows) (shelves[r.user_id] ??= []).push(shelfFromRow(r));

  const prefs = loadPrefs(userId);
  const legacy = shelves[userId]?.length ? [] : (prefs.shelves?.[userId] ?? []);

  // Only the books something here points at. The catalogue grows with every
  // Goodreads import, so loading all of it would get slow.
  const wanted = new Set([...clubs.flatMap(bookIdsIn), ...favorites, ...shelfRows.map((r) => String(r.book_id)), ...legacy.map((s) => s.bookId)].filter(isStoredId));
  const books: Book[] = [];
  for (const part of chunks(Array.from(wanted), 150)) {
    const res = await supabase.from("books").select(BOOK_COLUMNS).in("id", part);
    if (res.error) throw res.error;
    books.push(...((res.data ?? []) as BookRow[]).map(bookFromRow));
  }

  // Shelves saved on this device before they moved to your account: copy them
  // over once (only books that made it into the catalogue), then forget them.
  if (legacy.length) {
    const known = new Set(books.map((b) => b.id));
    const keep = legacy.filter((s) => known.has(s.bookId));
    for (const part of chunks(keep, 500)) {
      await check(supabase.from("shelf_entries").upsert(part.map((s) => shelfToRow(userId, s)), { onConflict: "user_id,book_id", ignoreDuplicates: true }));
    }
    if (keep.length) shelves[userId] = keep;
  }

  return {
    version: DB_VERSION,
    meId: userId,
    requested: requestRows ? mine("pending") : prefs.requested,
    declined: requestRows ? mine("declined") : [],
    shelves,
    favorites,
    users: Array.from(users.values()),
    books,
    clubs,
  };
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

async function check<T extends { error: { message: string } | null }>(p: PromiseLike<T>) {
  const res = await p;
  if (res.error) throw new Error(res.error.message);
  return res;
}

// Supabase numbers books itself, but the app adds them to the screen before
// they're saved, under a temporary id (like "gr-123"). This remembers which
// number each one got, until the next page load.
const storedIds = new Map<string, string>();
const isStoredId = (id: string) => /^\d+$/.test(id);
export const storedBookId = (id: string) => storedIds.get(id) ?? id;

// One book with its description and publisher, or undefined if there's no such book.
export async function loadBook(supabase: SupabaseClient, id: string): Promise<Book | undefined> {
  const { data } = await check(supabase.from("books").select(BOOK_DETAIL_COLUMNS).eq("id", id).maybeSingle<BookDetailRow>());
  return data ? bookFromDetailRow(data) : undefined;
}

function withStoredIds(db: DB): DB {
  if (!storedIds.size) return db;
  const real = storedBookId;
  const maybe = (id: string | undefined) => id && real(id);
  const once = <T,>(list: T[], key: (item: T) => string) => Array.from(new Map(list.map((item) => [key(item), item])).values());
  return {
    ...db,
    books: once(db.books.map((b) => ({ ...b, id: real(b.id) })), (b) => b.id),
    shelves: { ...db.shelves, [db.meId]: once((db.shelves[db.meId] ?? []).map((s) => ({ ...s, bookId: real(s.bookId) })), (s) => s.bookId) },
    favorites: Array.from(new Set((db.favorites ?? []).map(real))),
    clubs: db.clubs.map((c) => ({
      ...c,
      currentBookId: maybe(c.currentBookId),
      pastReads: c.pastReads?.map((p) => ({ ...p, bookId: real(p.bookId) })),
      picks: c.picks?.map((p) => ({ ...p, bookId: real(p.bookId) })),
      polls: c.polls.map((p) => ({ ...p, winnerBookId: maybe(p.winnerBookId), options: p.options.map((o) => ({ ...o, bookId: real(o.bookId) })) })),
      drafts: c.drafts.map((d) => ({ ...d, bookIds: d.bookIds?.map(real) })),
      threads: c.threads.map((t) => ({ ...t, bookId: maybe(t.bookId) })),
    })),
  };
}

// Finds or adds books that only have a temporary id, and notes their numbers.
async function storeNewBooks(supabase: SupabaseClient, books: Book[]) {
  // Already in the shared catalogue (say, someone else imported it): use that
  // one, without overwriting the cover they picked.
  const isbns = books.map((b) => b.isbn).filter((i): i is string => Boolean(i));
  const byIsbn = new Map<string, string>();
  for (const column of ["isbn13", "isbn10"] as const) {
    const wanted = isbns.filter((i) => i.length === (column === "isbn13" ? 13 : 10));
    for (const part of chunks(wanted, 150)) {
      const { data } = await check(supabase.from("books").select(`id, isbn:${column}`).in(column, part).order("id", { ascending: false }));
      for (const r of (data ?? []) as unknown as { id: number; isbn: string }[]) byIsbn.set(r.isbn, String(r.id));
    }
  }
  const missing: Book[] = [];
  for (const b of books) {
    const id = b.isbn && byIsbn.get(b.isbn);
    if (id) storedIds.set(b.id, id);
    else missing.push(b);
  }

  // Match the new rows by content rather than relying on the order they come back in.
  const keyOf = (b: { title: string; author: string; isbn13: string | null; isbn10: string | null }) => JSON.stringify([b.title, b.author, b.isbn13, b.isbn10]);
  for (const part of chunks(missing, 500)) {
    const { data } = await check(supabase.from("books").insert(part.map(bookToRow)).select("id, title, author, isbn13, isbn10"));
    const added = new Map<string, string[]>();
    for (const r of (data ?? []) as Pick<BookRow, "id" | "title" | "author" | "isbn13" | "isbn10">[]) added.set(keyOf(r), [...(added.get(keyOf(r)) ?? []), String(r.id)]);
    for (const b of part) {
      const id = added.get(keyOf(bookToRow(b)))?.pop();
      if (!id) throw new Error(`"${b.title}" wasn't saved`);
      storedIds.set(b.id, id);
    }
  }
}

// Writes the difference between two versions of the DB to Supabase.
export async function saveChanges(supabase: SupabaseClient, prevDb: DB, nextDb: DB) {
  // 1. Books first, since clubs point at them.
  const unsaved = nextDb.books.filter((b) => !isStoredId(b.id) && !storedIds.has(b.id));
  if (unsaved.length) await storeNewBooks(supabase, unsaved);
  const prev = withStoredIds(prevDb);
  const next = withStoredIds(nextDb);

  const prevBooks = new Map(prev.books.map((b) => [b.id, b]));
  for (const b of next.books) {
    const before = prevBooks.get(b.id);
    if (!before || same(before, b)) continue;
    await check(supabase.from("books").update({ title: b.title, author: b.author, thumbnail: b.thumbnail ?? null, cover: b.cover ?? null }).eq("id", b.id));
  }

  // Your shelves. Other people's are read-only here.
  const prevShelf = new Map((prev.shelves[prev.meId] ?? []).map((s) => [s.bookId, s]));
  const nextShelf = next.shelves[next.meId] ?? [];
  const changedShelf = nextShelf.filter((s) => !same(prevShelf.get(s.bookId), s));
  for (const part of chunks(changedShelf, 500)) {
    await check(supabase.from("shelf_entries").upsert(part.map((s) => shelfToRow(next.meId, s)), { onConflict: "user_id,book_id" }));
  }
  const kept = new Set(nextShelf.map((s) => s.bookId));
  const removed = Array.from(prevShelf.keys()).filter((id) => !kept.has(id));
  for (const part of chunks(removed, 150)) {
    await check(supabase.from("shelf_entries").delete().eq("user_id", next.meId).in("book_id", part));
  }

  const hadFavorites = new Set(prev.favorites ?? []);
  const hasFavorites = new Set(next.favorites ?? []);
  const hearted = Array.from(hasFavorites).filter((id) => !hadFavorites.has(id));
  const unhearted = Array.from(hadFavorites).filter((id) => !hasFavorites.has(id));
  if (hearted.length) {
    await check(supabase.from("favorites").upsert(hearted.map((id) => ({ user_id: next.meId, book_id: id })), { onConflict: "user_id,book_id", ignoreDuplicates: true }));
  }
  if (unhearted.length) await check(supabase.from("favorites").delete().eq("user_id", next.meId).in("book_id", unhearted));

  // 2. Clubs: deleted, new, changed.
  const prevClubs = new Map(prev.clubs.map((c) => [c.id, c]));
  const nextIds = new Set(next.clubs.map((c) => c.id));
  for (const c of prev.clubs) {
    if (!nextIds.has(c.id)) await check(supabase.from("clubs").delete().eq("id", c.id));
  }

  for (const club of next.clubs) {
    const before = prevClubs.get(club.id);
    if (same(before, club)) continue;
    const row = clubToRow(club);

    if (!before) {
      // Creating a club makes you its host (a database trigger adds you).
      const { data } = await check(supabase.from("clubs").insert(row).select("updated_at").single());
      savedAtByClub.set(club.id, (data as { updated_at: string }).updated_at);
    } else {
      if (!same({ ...before, members: null }, { ...club, members: null })) {
        const { id, ...changes } = row;
        let query = supabase.from("clubs").update(changes).eq("id", id);
        const savedAt = savedAtByClub.get(id);
        if (savedAt) query = query.eq("updated_at", savedAt);
        const { data } = await check(query.select("updated_at"));
        const rows = (data ?? []) as { updated_at: string }[];
        if (!rows.length) throw new ConflictError("someone else changed this club at the same time");
        savedAtByClub.set(id, rows[0].updated_at);
      }
    }

    // 3. Members of this club. Only people with accounts are stored.
    const beforeMembers = new Map((before?.members ?? []).map((m) => [m.userId, m]));
    const afterMembers = new Map(club.members.map((m) => [m.userId, m]));
    for (const m of club.members) {
      if (!isAccountId(m.userId)) continue;
      const old = beforeMembers.get(m.userId);
      if (!old) {
        if (!before && m.userId === next.meId) continue; // added by the trigger
        await check(supabase.from("club_members").insert({ club_id: club.id, user_id: m.userId, role: m.role, progress: m.progress }));
      } else if (!same(old, m)) {
        await check(supabase.from("club_members").update({ role: m.role, progress: m.progress }).eq("club_id", club.id).eq("user_id", m.userId));
      }
    }
    for (const m of before?.members ?? []) {
      if (isAccountId(m.userId) && !afterMembers.has(m.userId)) {
        await check(supabase.from("club_members").delete().eq("club_id", club.id).eq("user_id", m.userId));
      }
    }
  }
}
