import type { z } from "zod";
import { ApiError } from "@/lib/apiError";

// Returns the cleaned-up input, or throws a 400 saying what's wrong with it.
export function validate<T extends z.ZodType>(schema: T, input: unknown): z.output<T> {
  const result = schema.safeParse(input);
  if (!result.success) throw new ApiError(400, result.error.issues.map((issue) => issue.message).join(" "));
  return result.data;
}

export async function validateBody<T extends z.ZodType>(schema: T, request: Request): Promise<z.output<T>> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    throw new ApiError(400, "The request body must be valid JSON.");
  }
  return validate(schema, body);
}
