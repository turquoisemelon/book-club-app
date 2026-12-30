import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

const BUCKET = "book-covers";

// Byte 25 of a PNG is its colour type: 0 is greyscale, 3 uses a small palette.
// Google answers with a grey "image not available" PNG, not an error, when it
// has no cover at that size. For books scanned from paper copies, the large
// sizes can also be a scanned page (blank, title or copyright page), which
// comes as a palette PNG; real covers come as JPEG or full-colour PNG.
function isNotACover(type: string, bytes: Uint8Array, name: CoverName) {
  if (type !== "image/png") return false;
  return bytes[25] === 0 || (name === "large" && bytes[25] === 3);
}

// "cover" was the large image saved before it came from Google's `fife`
// resize, and can be a scanned title page; "large" replaced it.
export type CoverName = "thumbnail" | "large";

// Copies one Google Books image into Supabase Storage and returns its public
// address, or null when Google has no such image. Needs the admin client.
export async function saveCover(admin: SupabaseClient, link: string | undefined, googleId: string, name: CoverName): Promise<string | null> {
  if (!link) return null;
  const res = await fetch(link, { signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`Google cover image returned ${res.status}`);
  const type = res.headers.get("content-type")?.split(";")[0] ?? "";
  const bytes = new Uint8Array(await res.arrayBuffer());
  if (!/^image\/(jpeg|png)$/.test(type) || isNotACover(type, bytes, name)) return null;

  const path = `google/${googleId}/${name}`;
  const bucket = admin.storage.from(BUCKET);
  const { error } = await bucket.upload(path, bytes, { contentType: type, cacheControl: "31536000", upsert: true });
  if (error) throw new Error(`Saving the ${name} failed: ${error.message}`);
  return bucket.getPublicUrl(path).data.publicUrl;
}
