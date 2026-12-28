import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, test, vi } from "vitest";
import { saveCover } from "@/api/cover-storage";

function storage(error: { message: string } | null = null) {
  const upload = vi.fn(async (...args: unknown[]) => ({ error, args }));
  const getPublicUrl = (path: string) => ({ data: { publicUrl: `https://cdn.example/${path}` } });
  return { upload, supabase: { storage: { from: () => ({ upload, getPublicUrl }) } } as unknown as SupabaseClient };
}

// Byte 25 of a PNG is its colour type.
const png = (colourType: number) => {
  const bytes = new Uint8Array(30);
  bytes[25] = colourType;
  return bytes;
};
const image = (type: string, bytes = png(2), status = 200) =>
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(bytes, { status, headers: { "content-type": type } })),
  );

describe("saveCover", () => {
  test("uploads the image and returns its address", async () => {
    image("image/jpeg; charset=binary");
    const { supabase, upload } = storage();
    expect(await saveCover(supabase, "https://g/img", "g1", "cover")).toBe("https://cdn.example/google/g1/cover");
    expect(upload).toHaveBeenCalledWith("google/g1/cover", expect.any(Uint8Array), expect.objectContaining({ contentType: "image/jpeg" }));
  });

  test("saves nothing without a link, for a placeholder or for another file type", async () => {
    const { supabase, upload } = storage();
    expect(await saveCover(supabase, undefined, "g1", "cover")).toBeNull();
    image("image/png", png(0));
    expect(await saveCover(supabase, "https://g/img", "g1", "cover")).toBeNull();
    image("text/html");
    expect(await saveCover(supabase, "https://g/img", "g1", "cover")).toBeNull();
    expect(upload).not.toHaveBeenCalled();
  });

  test("replaces an image that's already there", async () => {
    image("image/png");
    const { supabase, upload } = storage();
    expect(await saveCover(supabase, "https://g/img", "g1", "thumbnail")).toContain("g1/thumbnail");
    expect(upload).toHaveBeenCalledWith("google/g1/thumbnail", expect.any(Uint8Array), expect.objectContaining({ upsert: true }));
  });

  test("throws when the download or upload fails", async () => {
    image("image/png", png(2), 500);
    await expect(saveCover(storage().supabase, "https://g/img", "g1", "cover")).rejects.toThrow("returned 500");
    image("image/png");
    await expect(saveCover(storage({ message: "no space" }).supabase, "https://g/img", "g1", "cover")).rejects.toThrow("Saving the cover failed: no space");
  });
});
