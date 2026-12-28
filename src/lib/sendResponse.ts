// Every JSON endpoint under app/api answers in this shape.
export type ApiResponse<T = unknown> = { status: number; data: T | null; message: string };

export function sendResponse<T>(status: number, data: T | null = null, message = "") {
  return Response.json({ status, data, message } satisfies ApiResponse<T>, { status });
}
