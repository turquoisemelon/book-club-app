import type { ApiResponse } from "@/lib/sendResponse";

// Calls one of our own /api routes from the browser and returns its `data`.
// Throws with the server's message when the request fails.
export async function callApi<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, init);
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as ApiResponse | null;
    throw new Error(body?.message || `${path} returned ${res.status}`);
  }
  return ((await res.json()) as ApiResponse<T>).data as T;
}
