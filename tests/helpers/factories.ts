import type { Book, Club, DB } from "@/lib/types";

export const makeBook = (over: Partial<Book> = {}): Book => ({ id: "b1", title: "Piranesi", author: "Susanna Clarke", sections: 20, sectionLabel: "Chapter", ...over });

// "me" hosts, "ana" and "bo" are members.
export const makeClub = (over: Partial<Club> = {}): Club => ({
  id: "c1",
  name: "Sunday Pages",
  description: "Good snacks.",
  neighbourhood: "Near the park",
  cadence: "Monthly",
  openToMembers: false,
  sizeCap: 10,
  members: [
    { userId: "me", role: "host", progress: 25 },
    { userId: "ana", role: "member", progress: 50 },
    { userId: "bo", role: "member", progress: 0 },
  ],
  polls: [],
  meetups: [],
  threads: [],
  drafts: [],
  announcements: [],
  joinRequests: [],
  ...over,
});

export const makeDB = (over: Partial<DB> = {}): DB => ({
  version: 5,
  meId: "me",
  users: [
    { id: "me", name: "Meltem", color: "#000" },
    { id: "ana", name: "Ana", color: "#111" },
    { id: "bo", name: "Bo", color: "#222" },
  ],
  books: [makeBook()],
  clubs: [makeClub()],
  shelves: {},
  favorites: [],
  requested: [],
  ...over,
});
