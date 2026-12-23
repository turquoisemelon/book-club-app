import type { Book, CoverOption } from "@/lib/types";

// https://openlibrary.org/dev/docs/api/search
const SEARCH_URL = "https://openlibrary.org/search.json";

type SearchDoc = {
  key: string;
  title: string;
  author_name?: string[];
  cover_i?: number;
  isbn?: string[];
  number_of_pages_median?: number;
};

export async function searchOpenLibrary(query: string, signal?: AbortSignal): Promise<Book[]> {
  const url = `${SEARCH_URL}?q=${encodeURIComponent(query)}&fields=key,title,author_name,cover_i,isbn,number_of_pages_median&limit=8`;
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`Open Library returned ${res.status}`);
  const data = (await res.json()) as { docs: SearchDoc[] };
  return data.docs.map((d) => ({
    id: `ol-${d.key.replace("/works/", "")}`,
    title: d.title,
    author: d.author_name?.[0] ?? "Unknown author",
    coverId: d.cover_i,
    isbn: d.isbn?.find((i) => i.length === 13),
    pages: d.number_of_pages_median,
    sections: 20,
    sectionLabel: "Chapter",
  }));
}

export async function openLibraryCovers(title: string, author: string, signal?: AbortSignal): Promise<CoverOption[]> {
  const params = new URLSearchParams({ title, fields: "title,author_name,cover_i", limit: "12" });
  if (author) params.set("author", author);
  const res = await fetch(`${SEARCH_URL}?${params}`, { signal });
  if (!res.ok) throw new Error(`Open Library returned ${res.status}`);
  const data = (await res.json()) as { docs: { title: string; author_name?: string[]; cover_i?: number }[] };
  return data.docs
    .filter((d) => d.cover_i)
    .map((d) => ({ url: `https://covers.openlibrary.org/b/id/${d.cover_i}-M.jpg`, title: d.title, author: d.author_name?.[0], source: "Open Library" as const }));
}
