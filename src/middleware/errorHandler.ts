import { unstable_rethrow } from "next/navigation";
import type { NextRequest } from "next/server";
import { ApiError } from "@/lib/apiError";
import { sendResponse } from "@/lib/sendResponse";

type Handler = (request: NextRequest) => Promise<Response>;

// Wraps a route handler so anything it throws becomes a consistent response.
// Only an ApiError's own message reaches the browser.
export function withErrorHandling(handler: Handler): Handler {
  return async (request) => {
    try {
      return await handler(request);
    } catch (error) {
      // Next.js uses thrown errors internally; those aren't ours to answer.
      unstable_rethrow(error);
      const known = error instanceof ApiError ? error : new ApiError(500, "Internal server error.");
      if (known.status >= 500 && !request.signal.aborted) {
        // For failures we expected, the reason is enough; otherwise log the whole error.
        const reason = known === error ? (known.cause instanceof Error ? known.cause.message : (known.cause ?? "")) : error;
        console.error(`${request.method} ${request.nextUrl.pathname}: ${known.message}`, reason);
      }
      return sendResponse(known.status, null, known.message);
    }
  };
}
