import type { CoverOption } from "@/lib/types";
import { googleBooksCovers } from "./google-books";
import { openLibraryCovers } from "./open-library";

// Looks a book up in Open Library and Google Books at the same time and
// returns every cover found. Fails only when both sources fail.
export async function searchCovers(title: string, author: string, signal?: AbortSignal): Promise<CoverOption[]> {
  const t = title.trim();
  const a = author.trim();
  const settled = await Promise.allSettled([googleBooksCovers(t, a, signal), openLibraryCovers(t, a, signal)]);
  if (settled.every((r) => r.status === "rejected")) throw (settled[0] as PromiseRejectedResult).reason;
  const seen = new Set<string>();
  const lists = settled.map((r) => (r.status === "fulfilled" ? r.value : []));
  // Interleave the two sources so both show up near the top.
  const out: CoverOption[] = [];
  for (let i = 0; i < Math.max(...lists.map((l) => l.length)); i++) {
    for (const list of lists) {
      const c = list[i];
      if (c && !seen.has(c.url)) {
        seen.add(c.url);
        out.push(c);
      }
    }
  }
  return out.slice(0, 18);
}
