import type { Book } from "@/lib/types";

// https://developers.google.com/books/docs/v1/using
// Runs on the server only, so the API key never reaches the browser.
const VOLUMES_URL = "https://www.googleapis.com/books/v1/volumes";

type Volume = {
  id: string;
  volumeInfo: {
    title?: string;
    authors?: string[];
    publisher?: string;
    description?: string;
    pageCount?: number;
    printedPageCount?: number;
    industryIdentifiers?: { type: string; identifier: string }[];
    imageLinks?: { thumbnail?: string; smallThumbnail?: string };
  };
};

async function get<T>(path: string, params: Record<string, string>, signal?: AbortSignal): Promise<T> {
  const key = process.env.GOOGLE_BOOKS_API_KEY;
  if (!key) throw new Error("GOOGLE_BOOKS_API_KEY is not set");
  const res = await fetch(`${VOLUMES_URL}${path}?${new URLSearchParams(params)}`, { headers: { "x-goog-api-key": key }, signal });
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
    throw new Error(`Google Books returned ${res.status}: ${body?.error?.message ?? "no details"}`);
  }
  return (await res.json()) as T;
}

const isbn = (v: Volume, type: "ISBN_13" | "ISBN_10") => v.volumeInfo.industryIdentifiers?.find((i) => i.type === type)?.identifier;

// The volume's cover, small (about 128px wide) or large (up to 600 x 900).
// The large one asks Google to resize the front cover with `fife`; a higher
// `zoom` can return a scanned title page or "image not available" instead.
// `imgtk` is a token for one size only, so it has to go.
function imageLink(v: Volume, size: "small" | "large"): string | undefined {
  const link = v.volumeInfo.imageLinks?.thumbnail ?? v.volumeInfo.imageLinks?.smallThumbnail;
  if (!link) return undefined;
  const url = new URL(link);
  url.protocol = "https:";
  url.searchParams.delete("edge");
  url.searchParams.delete("imgtk");
  url.searchParams.set("zoom", "1");
  if (size === "large") url.searchParams.set("fife", "w600-h900");
  return url.toString();
}

export async function searchGoogleBooks(query: string, signal?: AbortSignal): Promise<Book[]> {
  const digits = query.replace(/[\s-]/g, "");
  // Google leaves `items` out when nothing matches.
  const data = await get<{ items?: Volume[] }>(
    "",
    {
      q: /^(\d{13}|\d{9}[\dX])$/i.test(digits) ? `isbn:${digits}` : query,
      maxResults: "12",
      printType: "books",
      fields: "items(id,volumeInfo(title,authors,publisher,description,pageCount,industryIdentifiers,imageLinks))",
    },
    signal,
  );
  return (data.items ?? []).flatMap((v) => {
    if (!v.volumeInfo.title) return [];
    return [
      {
        id: `gb-${v.id}`,
        googleId: v.id,
        title: v.volumeInfo.title,
        author: v.volumeInfo.authors?.[0] ?? "Unknown author",
        thumbnail: imageLink(v, "small"),
        isbn: isbn(v, "ISBN_13") ?? isbn(v, "ISBN_10"),
        isbn10: isbn(v, "ISBN_10"),
        publisher: v.volumeInfo.publisher,
        description: v.volumeInfo.description,
        pages: v.volumeInfo.pageCount || undefined,
        sections: 20,
        sectionLabel: "Chapter" as const,
      },
    ];
  });
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", nbsp: " " };

// Single volumes come with an HTML description; we store plain text.
function plainText(html: string) {
  return html
    .replace(/<br\s*\/?>|<\/(p|div|li)>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (_, name: string) => ENTITIES[name])
    .replace(/\n{2,}/g, "\n\n")
    .trim();
}

// Everything we store about one book, with Google's own image links.
export async function getGoogleBook(id: string, signal?: AbortSignal) {
  const v = await get<Volume>(
    `/${encodeURIComponent(id)}`,
    { fields: "id,volumeInfo(title,authors,publisher,description,pageCount,printedPageCount,industryIdentifiers,imageLinks)" },
    signal,
  );
  const info = v.volumeInfo;
  return {
    row: {
      google_id: v.id,
      title: info.title ?? "Untitled",
      author: info.authors?.[0] ?? "Unknown author",
      publisher: info.publisher ?? null,
      description: info.description ? plainText(info.description) : null,
      isbn13: isbn(v, "ISBN_13") ?? null,
      isbn10: isbn(v, "ISBN_10") ?? null,
      page_count: info.printedPageCount || info.pageCount || null,
    },
    thumbnailLink: imageLink(v, "small"),
    coverLink: imageLink(v, "large"),
  };
}
