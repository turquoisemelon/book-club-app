import type { CoverOption } from "@/lib/types";

type GoogleVolume = { volumeInfo: { title: string; authors?: string[]; imageLinks?: { thumbnail?: string; smallThumbnail?: string } } };

export async function googleBooksCovers(title: string, author: string, signal?: AbortSignal): Promise<CoverOption[]> {
  // Google Books has good coverage of Turkish and other non-English editions.
  const q = `intitle:${title}${author ? ` inauthor:${author}` : ""}`;
  const res = await fetch(`https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(q)}&maxResults=12&printType=books`, { signal });
  if (!res.ok) throw new Error(`Google Books returned ${res.status}`);
  const data = (await res.json()) as { items?: GoogleVolume[] };
  return (data.items ?? []).flatMap(({ volumeInfo: v }) => {
    const link = v.imageLinks?.thumbnail ?? v.imageLinks?.smallThumbnail;
    if (!link) return [];
    return [{ url: link.replace(/^http:/, "https:").replace("&edge=curl", ""), title: v.title, author: v.authors?.[0], source: "Google Books" as const }];
  });
}
