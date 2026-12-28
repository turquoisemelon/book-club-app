import { NextRequest } from "next/server";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { proxy } from "@/proxy";

const config = vi.hoisted(() => ({ supabaseEnabled: false, supabaseUrl: "http://supabase.test", supabaseKey: "key" }));
vi.mock("@/lib/supabase/config", () => config);
vi.mock("@supabase/ssr", () => ({ createServerClient: () => ({ auth: { getUser: async () => ({ data: { user: null } }) } }) }));

const visit = (path: string, headers: Record<string, string> = {}) => proxy(new NextRequest(`http://localhost${path}`, { headers }));
const rewrite = async (...args: Parameters<typeof visit>) => (await visit(...args)).headers.get("x-middleware-rewrite");

beforeEach(() => {
  config.supabaseEnabled = false;
});

describe("language", () => {
  test("follows the browser, keeping the query", async () => {
    expect(await rewrite("/clubs/c1?tab=2", { "accept-language": "tr" })).toBe("http://localhost/tr/clubs/c1?tab=2");
    expect(await rewrite("/")).toBe("http://localhost/en");
  });

  test("a picked language wins, unless it isn't one we have", async () => {
    expect(await rewrite("/", { cookie: "locale=en", "accept-language": "tr" })).toBe("http://localhost/en");
    expect(await rewrite("/", { cookie: "locale=xx", "accept-language": "tr" })).toBe("http://localhost/tr");
  });

  test.each(["/api/books", "/auth/callback", "/tr", "/en/clubs"])("leaves %s alone", async (path) => {
    expect(await rewrite(path)).toBeNull();
  });
});

describe("sign-in links that land on the wrong page", () => {
  beforeEach(() => {
    config.supabaseEnabled = true;
  });

  test("a code goes on to the callback", async () => {
    expect((await visit("/?code=abc")).headers.get("location")).toBe("http://localhost/auth/callback?code=abc");
  });

  test("an error goes to sign-in, without looping", async () => {
    expect((await visit("/?error_description=expired")).headers.get("location")).toBe("http://localhost/sign-in?error=link");
    expect((await visit("/sign-in?error_description=expired")).headers.get("location")).toBeNull();
  });

  test("invites pass through", async () => {
    expect(await rewrite("/join/c1?invite=abc")).toBe("http://localhost/en/join/c1?invite=abc");
  });
});
