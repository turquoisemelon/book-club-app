import { redirect } from "next/navigation";
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { ApiError } from "@/lib/apiError";
import { sendResponse } from "@/lib/sendResponse";
import { withErrorHandling } from "@/middleware/errorHandler";
import { validate, validateBody } from "@/middleware/validate";
import { addBookSchema, bookSearchSchema } from "@/schema/bookSchema";
import { notifySchema } from "@/schema/joinRequestSchema";

const request = () => new NextRequest("http://localhost/api/x");
const post = (body: string) => new Request("http://localhost/api/x", { method: "POST", body });

describe("withErrorHandling", () => {
  let log: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    log = vi.spyOn(console, "error").mockImplementation(() => {});
  });
  const failWith = (error: unknown) =>
    withErrorHandling(async () => {
      throw error;
    })(request());

  test("passes a normal response through", async () => {
    const res = await withErrorHandling(async () => sendResponse(200, { ok: true }))(request());
    expect(await res.json()).toEqual({ status: 200, data: { ok: true }, message: "" });
  });

  test("answers with an ApiError's status and message", async () => {
    const res = await failWith(new ApiError(404, "Not here."));
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ status: 404, data: null, message: "Not here." });
    expect(log).not.toHaveBeenCalled();
  });

  test("hides the details of unexpected errors but logs them", async () => {
    const error = new Error("password=hunter2");
    const res = await failWith(error);
    expect(res.status).toBe(500);
    expect(await res.text()).not.toContain("hunter2");
    expect(log).toHaveBeenCalledWith("GET /api/x: Internal server error.", error);
  });

  test("logs the cause of a failure we expected", async () => {
    await failWith(new ApiError(502, "Book search failed.", { cause: new Error("quota") }));
    expect(log).toHaveBeenCalledWith("GET /api/x: Book search failed.", "quota");
  });

  test("lets Next.js handle its own errors", async () => {
    const handler = withErrorHandling(async () => redirect("/sign-in"));
    await expect(handler(request())).rejects.toThrow("NEXT_REDIRECT");
  });
});

describe("validation", () => {
  test("cleans up a search", () => {
    expect(validate(bookSearchSchema, { q: "  dune " })).toEqual({ q: "dune" });
  });

  test.each([
    [bookSearchSchema, {}, "q is required."],
    [bookSearchSchema, { q: " a " }, "q must be at least 2 characters."],
    [bookSearchSchema, { q: "a".repeat(301) }, "q must be at most 300 characters."],
    [addBookSchema, {}, "googleId is required."],
    [addBookSchema, { googleId: "../etc" }, "googleId isn't a valid Google Books id."],
    [addBookSchema, [], "The request body must be an object."],
    [notifySchema, { clubId: "" }, "clubId is required."],
    [notifySchema, { clubId: "c1", userId: "" }, "userId can't be empty."],
  ])("explains what's wrong (%#)", (schema, input, message) => {
    expect(() => validate(schema, input)).toThrow(expect.objectContaining({ status: 400, message }));
  });

  test("reads the body as JSON", async () => {
    expect(await validateBody(addBookSchema, post('{"googleId":"a_b-1"}'))).toEqual({ googleId: "a_b-1" });
    await expect(validateBody(addBookSchema, post("{oops"))).rejects.toMatchObject({ status: 400, message: "The request body must be valid JSON." });
  });
});
