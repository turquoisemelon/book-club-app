import { z } from "zod";

// POST /api/join-requests/notify
export const notifySchema = z.object(
  {
    clubId: z.string("clubId is required.").min(1, "clubId is required."),
    // Set when a host let this person in; left out for a new request.
    userId: z.string("userId must be a string.").min(1, "userId can't be empty.").optional(),
  },
  "The request body must be an object.",
);
