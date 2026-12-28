import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, test } from "vitest";
import { afterSignIn } from "@/lib/supabase/after-sign-in";

const signedIn = (user: object | null) => ({ auth: { getUser: async () => ({ data: { user } }) } }) as unknown as SupabaseClient;
const minutesAgo = (n: number) => new Date(Date.now() - n * 60_000).toISOString();
const returning = signedIn({ email_confirmed_at: minutesAgo(60), created_at: minutesAgo(60) });

describe("afterSignIn", () => {
  test("goes to the page the link asked for", async () => {
    expect(await afterSignIn(returning, "/clubs/c1")).toBe("/clubs/c1");
  });

  test.each(["https://evil.example", "//evil.example", "evil", "/account", null])("ignores %s as a destination", async (next) => {
    expect(await afterSignIn(returning, next)).toBe("/");
  });

  test("sends new accounts to set their name", async () => {
    expect(await afterSignIn(signedIn({ email_confirmed_at: minutesAgo(1), created_at: minutesAgo(60) }), null)).toBe("/account");
    expect(await afterSignIn(signedIn({ created_at: minutesAgo(1) }), null)).toBe("/account");
  });

  test("goes home when nobody is signed in", async () => {
    expect(await afterSignIn(signedIn(null), null)).toBe("/");
  });
});
