// @vitest-environment jsdom
import { beforeEach, describe, expect, test, vi } from "vitest";
import { getInviteCode, hasPendingInvite, inviteLink, rememberInvite, resetInviteCode, takePendingInvite } from "@/api/invites";
import { answerJoinRequest, notSetUp, pendingRequests, sendJoinRequest } from "@/api/join-requests";
import type { JoinRequest } from "@/lib/types";
import { makeClub } from "../helpers/factories";
import { fakeSupabase } from "../helpers/supabase";

describe("invite codes", () => {
  test("make the link people share", () => {
    expect(inviteLink("https://x.example", "c1", "abc")).toBe("https://x.example/join/c1?invite=abc");
  });

  test("are read for a club, or null when there's none", async () => {
    expect(await getInviteCode(fakeSupabase(() => ({ data: { code: "abc" } })).supabase, "c1")).toBe("abc");
    expect(await getInviteCode(fakeSupabase().supabase, "c1")).toBeNull();
    await expect(getInviteCode(fakeSupabase(() => ({ error: { message: "denied" } })).supabase, "c1")).rejects.toThrow("denied");
  });

  test("can be replaced by the host only", async () => {
    expect(await resetInviteCode(fakeSupabase(() => ({ data: [{ code: "x" }] })).supabase, "c1")).toMatch(/^[0-9a-f]{16}$/);
    await expect(resetInviteCode(fakeSupabase(() => ({ data: [] })).supabase, "c1")).rejects.toThrow("Only the host");
  });
});

describe("pending invite", () => {
  beforeEach(() => localStorage.clear());

  test("is remembered until it's taken", () => {
    expect(hasPendingInvite()).toBe(false);
    rememberInvite("/join/c1?invite=abc");
    expect(hasPendingInvite()).toBe(true);
    expect(takePendingInvite()).toBe("/join/c1?invite=abc");
    expect(takePendingInvite()).toBeNull();
  });

  test("expires after a day", () => {
    vi.useFakeTimers({ now: new Date("2026-03-10T12:00:00Z") });
    rememberInvite("/join/c1");
    vi.setSystemTime(new Date("2026-03-11T12:00:01Z"));
    expect(hasPendingInvite()).toBe(false);
    expect(takePendingInvite()).toBeNull();
  });

  test("ignores other addresses and damaged data", () => {
    rememberInvite("https://evil.example");
    expect(takePendingInvite()).toBeNull();
    localStorage.setItem("book-club-pending-invite", "{oops");
    expect(hasPendingInvite()).toBe(false);
    expect(takePendingInvite()).toBeNull();
  });
});

describe("join requests", () => {
  const client = (error: { message: string } | null = null) => {
    const rpc = vi.fn(async (...args: unknown[]) => ({ error, args }));
    return { rpc, supabase: fakeSupabase(undefined, { rpc }).supabase };
  };

  test("old plain-id requests are skipped", () => {
    const request: JoinRequest = { userId: "zed", note: "", at: "" };
    expect(pendingRequests(makeClub({ joinRequests: ["old-id", null, request] as JoinRequest[] }))).toEqual([request]);
  });

  test("a missing database function is recognised", () => {
    expect(notSetUp("Could not find the function in the schema cache")).toBe(true);
    expect(notSetUp("This club is full")).toBe(false);
  });

  test("sending trims the note, and a failed email doesn't matter", async () => {
    const { rpc, supabase } = client();
    await sendJoinRequest(supabase, "c1", `  ${"x".repeat(600)}  `);
    expect(rpc).toHaveBeenCalledWith("request_to_join", { cid: "c1", hello: "x".repeat(500) });
    expect(fetch).toHaveBeenCalledWith("/api/join-requests/notify", expect.objectContaining({ body: '{"clubId":"c1"}' }));
  });

  test("only an approval emails the person", async () => {
    const { supabase } = client();
    await answerJoinRequest(supabase, "c1", "zed", false);
    expect(fetch).not.toHaveBeenCalled();
    await answerJoinRequest(supabase, "c1", "zed", true);
    expect(fetch).toHaveBeenCalledWith("/api/join-requests/notify", expect.objectContaining({ body: '{"clubId":"c1","userId":"zed"}' }));
  });

  test("a refused request throws and sends nothing", async () => {
    await expect(sendJoinRequest(client({ message: "This club is full" }).supabase, "c1", "")).rejects.toThrow("This club is full");
    expect(fetch).not.toHaveBeenCalled();
  });
});
