import type { SupabaseClient } from "@supabase/supabase-js";

const BUCKET = "book-covers";

// Google answers with a grey "image not available" PNG, not an error, when it
// has no cover at that size. Byte 25 of a PNG is its colour type; 0 is greyscale.
function isPlaceholder(type: string, bytes: Uint8Array) {
  return type === "image/png" && bytes[25] === 0;
}

// Copies one Google Books image into Supabase Storage and returns its public
// address, or null when Google has no such image.
export async function saveCover(supabase: SupabaseClient, link: string | undefined, googleId: string, name: "thumbnail" | "cover"): Promise<string | null> {
  if (!link) return null;
  const res = await fetch(link, { signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`Google cover image returned ${res.status}`);
  const type = res.headers.get("content-type")?.split(";")[0] ?? "";
  const bytes = new Uint8Array(await res.arrayBuffer());
  if (!/^image\/(jpeg|png)$/.test(type) || isPlaceholder(type, bytes)) return null;

  const path = `google/${googleId}/${name}`;
  const bucket = supabase.storage.from(BUCKET);
  const { error } = await bucket.upload(path, bytes, { contentType: type, cacheControl: "31536000" });
  // Already there: someone added this book before.
  if (error && !/already exists/i.test(error.message)) throw new Error(`Saving the ${name} failed: ${error.message}`);
  return bucket.getPublicUrl(path).data.publicUrl;
}
