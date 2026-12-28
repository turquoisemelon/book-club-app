import { createClient } from "@supabase/supabase-js";
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { POST } from "@/app/api/join-requests/notify/route";
import { requireUser } from "@/middleware/auth";
import { fakeSupabase, has } from "../helpers/supabase";

// The route reads its keys once, when it's first imported.
vi.hoisted(() => {
  process.env.SUPABASE_SECRET_KEY = "secret";
  process.env.RESEND_API_KEY = "resend";
  delete process.env.NOTIFY_EMAIL_FROM;
});
vi.mock("@/lib/supabase/config", () => ({ supabaseEnabled: true, supabaseUrl: "http://supabase.test", supabaseKey: "key" }));
vi.mock("@supabase/supabase-js", () => ({ createClient: vi.fn() }));
vi.mock("@/middleware/auth");

const minutesAgo = (n: number) => new Date(Date.now() - n * 60_000).toISOString();
const pending = () => ({ user_id: "zed", note: "Hi <b>all</b>", status: "pending", created_at: minutesAgo(1), decided_at: null, emailed_hosts_at: null, emailed_approved_at: null });
const approved = () => ({ ...pending(), status: "approved", decided_at: minutesAgo(1) });

function setUp(callerId: string, joinRequest: object | null, marked: object[] = [{ user_id: "zed" }]) {
  vi.mocked(requireUser).mockResolvedValue({ user: { id: callerId } } as unknown as Awaited<ReturnType<typeof requireUser>>);
  const { supabase } = fakeSupabase(
    (q) => {
      if (q.table === "clubs") return { data: { id: "c1", name: "Rock & Read" } };
      if (q.table === "club_members") return { data: [{ user_id: "host1" }, { user_id: "host2" }] };
      if (q.table === "profiles") return { data: { name: "Zed" } };
      return { data: has(q, "update") ? marked : joinRequest };
    },
    { auth: { admin: { getUserById: async (id: string) => ({ data: { user: { email: `${id}@example.com` } } }) } } },
  );
  vi.mocked(createClient).mockReturnValue(supabase as unknown as ReturnType<typeof createClient>);
}
const post = (body: object) => POST(new NextRequest("http://localhost/api/join-requests/notify", { method: "POST", body: JSON.stringify(body) }));
const sentCount = async (res: Response) => (await res.json()).data.sent;

const send = vi.fn<typeof fetch>();
const emails = () => send.mock.calls.map(([, init]) => JSON.parse(String(init?.body)) as { to: string; subject: string; html: string });
beforeEach(() => {
  send.mockReset().mockImplementation(async () => new Response("{}"));
  vi.stubGlobal("fetch", send);
});

describe("a new request", () => {
  test("emails every host, with the note escaped", async () => {
    setUp("zed", pending());
    expect(await sentCount(await post({ clubId: "c1" }))).toBe(2);
    expect(emails().map((e) => e.to)).toEqual(["host1@example.com", "host2@example.com"]);
    expect(emails()[0].subject).toBe("Zed asked to join Rock & Read");
    expect(emails()[0].html).toContain("Hi &lt;b&gt;all&lt;/b&gt;");
  });

  test.each([
    ["already emailed", { emailed_hosts_at: "2026-01-01" }],
    ["old", { created_at: "2020-01-01" }],
    ["already answered", { status: "declined" }],
  ])("sends nothing when it's %s", async (_, over) => {
    setUp("zed", { ...pending(), ...over });
    expect(await sentCount(await post({ clubId: "c1" }))).toBe(0);
    expect(send).not.toHaveBeenCalled();
  });

  test("sends nothing when another call got there first", async () => {
    setUp("zed", pending(), []);
    expect(await sentCount(await post({ clubId: "c1" }))).toBe(0);
    expect(send).not.toHaveBeenCalled();
  });

  test("is a 404 when there's no such request", async () => {
    setUp("zed", null);
    expect((await post({ clubId: "c1" })).status).toBe(404);
  });
});

describe("an approval", () => {
  test("emails the person who asked", async () => {
    setUp("host1", approved());
    expect(await sentCount(await post({ clubId: "c1", userId: "zed" }))).toBe(1);
    expect(emails()).toEqual([expect.objectContaining({ to: "zed@example.com", subject: "You're in: Rock & Read" })]);
  });

  test("can only be announced by a host", async () => {
    setUp("zed", approved());
    expect((await post({ clubId: "c1", userId: "zed" })).status).toBe(403);
    expect(send).not.toHaveBeenCalled();
  });

  test("isn't announced before it happens", async () => {
    setUp("host1", pending());
    expect(await sentCount(await post({ clubId: "c1", userId: "zed" }))).toBe(0);
    expect(send).not.toHaveBeenCalled();
  });
});
