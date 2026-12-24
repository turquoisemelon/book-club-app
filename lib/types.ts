export type Role = "host" | "member";

export type User = {
  id: string;
  name: string;
  color: string;
  // Profile picture as a small data: URL. Falls back to the initial on `color`.
  avatar?: string;
};

export type Book = {
  id: string;
  title: string;
  author: string;
  isbn?: string;
  coverId?: number;
  // Google Books volume id, for books found through search.
  googleId?: string;
  // The book's cover: Google's image, or one the host picked (an image URL, or
  // a small uploaded photo stored as a data: URL). Wins over coverId/isbn.
  cover?: string;
  // Small version of `cover`. Unset when the host picked their own.
  thumbnail?: string;
  // Only loaded for the book page.
  publisher?: string;
  description?: string;
  isbn10?: string;
  pages?: number;
  sections: number;
  sectionLabel: "Chapter" | "Part";
  blurb?: string;
};

// A cover found online that the host can pick.
export type CoverOption = {
  url: string;
  title: string;
  author?: string;
  source: "Google Books";
};

export type Membership = {
  userId: string;
  role: Role;
  progress: number;
};

export type PollOption = {
  bookId: string;
  votes: string[];
};

export type Poll = {
  id: string;
  status: "open" | "closed";
  options: PollOption[];
  winnerBookId?: string;
  createdAt: string;
};

export type Rsvp = "yes" | "maybe" | "no";

export type Meetup = {
  id: string;
  date: string;
  place: string;
  videoLink?: string;
  upTo: number;
  rsvps: Record<string, Rsvp>;
  // Who scheduled it. Older meetups have none and count as the host's.
  createdBy?: string;
  // When the date or time was changed after scheduling, the date members
  // originally planned around. Cleared if it is moved back.
  movedFrom?: string;
};

export type Post = {
  id: string;
  userId: string;
  text: string;
  at: string;
  aiDrafted?: boolean;
};

export type Thread = {
  id: string;
  bookId?: string;
  title: string;
  gate: number;
  // Who started the topic. Missing on topics made before this was tracked;
  // only the host can delete those.
  createdBy?: string;
  posts: Post[];
};

export type DraftKind = "questions" | "reminder" | "shortlist" | "schedule" | "recap";

export type Draft = {
  id: string;
  kind: DraftKind;
  title: string;
  body: string;
  status: "pending" | "approved" | "discarded";
  createdAt: string;
  meetupId?: string;
  gate?: number;
  bookIds?: string[];
};

export type Announcement = {
  id: string;
  text: string;
  at: string;
  aiDrafted?: boolean;
};

// Someone asking to join a club from the directory. Only the club's hosts see these.
export type JoinRequest = {
  userId: string;
  // A short hello to the host. May be empty.
  note: string;
  at: string;
};

export type PastRead = {
  id: string;
  bookId: string;
  // When the club met to discuss it (ISO string).
  metAt: string;
};

// A book someone thinks the club could read one day.
export type ClubPick = {
  bookId: string;
  addedBy: string;
  at: string;
};

export type Club = {
  id: string;
  name: string;
  description: string;
  neighbourhood: string;
  cadence: string;
  openToMembers: boolean;
  sizeCap: number;
  members: Membership[];
  currentBookId?: string;
  polls: Poll[];
  meetups: Meetup[];
  threads: Thread[];
  drafts: Draft[];
  announcements: Announcement[];
  // Waiting for a host to answer. Hosts only; empty for everyone else.
  joinRequests: JoinRequest[];
  // Optional so clubs saved before this field existed keep loading.
  pastReads?: PastRead[];
  picks?: ClubPick[];
};

export type ShelfEntry = {
  bookId: string;
  shelf: "read" | "to-read" | "currently-reading";
  rating?: number;
  // ISO dates. Optional so shelves saved before these existed keep loading.
  addedAt?: string;
  readAt?: string;
};

export type DB = {
  version: number;
  meId: string;
  users: User[];
  books: Book[];
  clubs: Club[];
  shelves: Record<string, ShelfEntry[]>;
  // Books you marked with a heart, newest first. Only yours are ever loaded.
  favorites?: string[];
  // Clubs you asked to join and haven't heard back from.
  requested: string[];
  // Clubs whose host said no. Optional so older saved data keeps loading.
  declined?: string[];
};
