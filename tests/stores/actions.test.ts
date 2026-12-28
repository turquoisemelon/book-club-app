import { beforeEach, describe, expect, test, vi } from "vitest";
import type { Club, DB, Meetup } from "@/lib/types";
import { actions } from "@/stores/store";
import { makeBook, makeClub, makeDB } from "../helpers/factories";

const NOW = "2026-03-10T12:00:00.000Z";
const meetup = (over: Partial<Meetup> = {}): Meetup => ({ id: "m1", date: "2026-04-01T19:00:00Z", place: "Café", upTo: 25, rsvps: {}, ...over });
const withClub = (club: Partial<Club> = {}, db: Partial<DB> = {}) => makeDB({ clubs: [makeClub(club)], ...db });

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(NOW) });
});

describe("clubs", () => {
  test("creating one makes you the host", () => {
    const db = makeDB();
    actions.createClub(db, "c2", { name: "New", description: "", neighbourhood: "", cadence: "", openToMembers: true });
    expect(db.clubs[0]).toMatchObject({ id: "c2", members: [{ userId: "me", role: "host", progress: 0 }] });
  });

  test("only the host can delete one", () => {
    const db = makeDB({ requested: ["c1", "c2"] });
    actions.deleteClub({ ...db, meId: "ana" }, "c1");
    expect(db.clubs).toHaveLength(1);
    actions.deleteClub(db, "c1");
    expect(db.clubs).toEqual([]);
    expect(db.requested).toEqual(["c2"]);
  });

  test("blank details are ignored", () => {
    const db = makeDB();
    actions.setDetails(db, "c1", { name: "  ", description: " New " });
    expect(db.clubs[0]).toMatchObject({ name: "Sunday Pages", description: "New" });
  });

  test("answering a request clears it, and approving adds the person once", () => {
    const joinRequests = ["zed", "yan", "ana"].map((userId) => ({ userId, note: "", at: NOW }));
    const db = withClub({ joinRequests });
    actions.answerJoinRequest(db, "c1", "zed", true);
    actions.answerJoinRequest(db, "c1", "yan", false);
    actions.answerJoinRequest(db, "c1", "ana", true);
    expect(db.clubs[0].joinRequests).toEqual([]);
    expect(db.clubs[0].members.map((m) => m.userId)).toEqual(["me", "ana", "bo", "zed"]);
  });

  test("an unknown club is an error", () => {
    expect(() => actions.setOpen(makeDB(), "nope", true)).toThrow("No club nope");
  });
});

describe("polls", () => {
  const poll = (status: "open" | "closed" = "open") => ({
    id: "p1",
    status,
    createdAt: NOW,
    options: [
      { bookId: "b1", votes: ["me"] },
      { bookId: "b2", votes: ["ana", "bo"] },
    ],
  });
  const books = [makeBook(), makeBook({ id: "b2", title: "Emma" })];

  test("voting moves your one vote", () => {
    const db = withClub({ polls: [poll()] });
    actions.vote(db, "c1", "p1", "b2");
    expect(db.clubs[0].polls[0].options.map((o) => o.votes)).toEqual([[], ["ana", "bo", "me"]]);
  });

  test("a closed poll takes no votes", () => {
    const db = withClub({ polls: [poll("closed")] });
    actions.vote(db, "c1", "p1", "b2");
    expect(db.clubs[0].polls[0]).toEqual(poll("closed"));
  });

  test("the same option isn't added twice", () => {
    const db = withClub({ polls: [poll()] }, { books });
    actions.addPollOption(db, "c1", "p1", makeBook({ id: "b3" }));
    actions.addPollOption(db, "c1", "p1", makeBook({ id: "b3" }));
    expect(db.clubs[0].polls[0].options).toHaveLength(3);
    expect(db.books).toHaveLength(3);
  });

  test("closing one starts the winner", () => {
    const picks = ["b1", "b2"].map((bookId) => ({ bookId, addedBy: "me", at: NOW }));
    const meetups = [meetup({ id: "past", date: "2026-01-01T19:00:00Z" }), meetup({ id: "next" }), meetup({ id: "later", date: "2026-05-01T19:00:00Z" })];
    const db = withClub({ polls: [poll()], picks, meetups }, { books });
    actions.closePoll(db, "c1", "p1");
    const [club] = db.clubs;
    expect(club).toMatchObject({ currentBookId: "b2", polls: [{ status: "closed", winnerBookId: "b2" }] });
    expect(club.members.every((m) => m.progress === 0)).toBe(true);
    expect(club.picks?.map((p) => p.bookId)).toEqual(["b1"]);
    expect(club.meetups.map((m) => m.upTo)).toEqual([25, 50, 100]);
    expect(club.drafts[0]).toMatchObject({ kind: "schedule", title: "Reading plan for Emma", status: "pending" });
  });

  test("closing one without options changes no book", () => {
    const db = withClub({ polls: [{ ...poll(), options: [] }], currentBookId: "b1" });
    actions.closePoll(db, "c1", "p1");
    expect(db.clubs[0]).toMatchObject({ currentBookId: "b1", polls: [{ status: "closed" }], drafts: [] });
  });
});

describe("meetups", () => {
  const input = { date: "2026-04-01T19:00:00Z", place: "Café", upTo: 50 };

  test("are kept in date order, with you coming", () => {
    const db = withClub({ meetups: [meetup({ date: "2026-06-01T19:00:00Z" })] });
    actions.addMeetup(db, "c1", input);
    expect(db.clubs[0].meetups[0]).toMatchObject({ ...input, createdBy: "me", rsvps: { me: "yes" } });
  });

  test("a moved meetup remembers its first date until it's moved back", () => {
    const db = withClub({ meetups: [meetup({ rsvps: { ana: "yes" } })] });
    const edit = (date: string) => {
      actions.editMeetup(db, "c1", "m1", { ...input, date });
      return db.clubs[0].meetups[0];
    };
    expect(edit("2026-04-02T19:00:00Z").movedFrom).toBe(input.date);
    expect(edit("2026-04-03T19:00:00Z").movedFrom).toBe(input.date);
    expect(edit(input.date).movedFrom).toBeUndefined();
    expect(db.clubs[0].meetups[0].rsvps).toEqual({ ana: "yes" });
  });

  test.each([
    ["me", 0], // the host
    ["ana", 0], // scheduled it
    ["bo", 1],
  ])("%s cancelling Ana's meetup leaves %i", (meId, left) => {
    const db = withClub({ meetups: [meetup({ createdBy: "ana" })] }, { meId });
    actions.cancelMeetup(db, "c1", "m1");
    expect(db.clubs[0].meetups).toHaveLength(left);
  });

  test("members can't edit someone else's", () => {
    const db = withClub({ meetups: [meetup()] }, { meId: "bo" });
    actions.editMeetup(db, "c1", "m1", { ...input, place: "Elsewhere" });
    expect(db.clubs[0].meetups[0].place).toBe("Café");
  });
});

describe("talk", () => {
  const threads = () => [{ id: "t1", title: "T", gate: 0, createdBy: "ana", posts: [{ id: "po1", userId: "bo", text: "hi", at: NOW }] }];

  test.each([
    ["me", 0, 0],
    ["ana", 1, 0],
    ["bo", 0, 1],
  ])("%s deleting leaves %i of Bo's posts and %i of Ana's topics", (meId, posts, topics) => {
    const db = withClub({ threads: threads() }, { meId });
    actions.deletePost(db, "c1", "t1", "po1");
    expect(db.clubs[0].threads[0].posts).toHaveLength(posts);
    actions.deleteThread(db, "c1", "t1");
    expect(db.clubs[0].threads).toHaveLength(topics);
  });
});

describe("co-host drafts", () => {
  test("questions follow the next meetup and are gated the same", () => {
    const db = withClub({ currentBookId: "b1", meetups: [meetup({ id: "past", date: "2026-01-01T19:00:00Z" }), meetup({ upTo: 50 })] });
    actions.askCohost(db, "c1", "questions");
    const [draft] = db.clubs[0].drafts;
    expect(draft).toMatchObject({ kind: "questions", gate: 50, meetupId: "m1" });

    actions.approveDraft(db, "c1", draft.id, "Edited");
    expect(db.clubs[0].drafts[0].status).toBe("approved");
    expect(db.clubs[0].threads[0]).toMatchObject({ gate: 50, bookId: "b1", posts: [{ text: "Edited", aiDrafted: true }] });
  });

  test("nothing is drafted without what it needs", () => {
    const db = withClub();
    actions.askCohost(db, "c1", "questions");
    actions.askCohost(db, "c1", "reminder");
    actions.askCohost(db, "c1", "recap");
    expect(db.clubs[0].drafts).toEqual([]);
  });

  test("approving a shortlist opens a poll", () => {
    const db = withClub({}, { shelves: { ana: [{ bookId: "b1", shelf: "to-read" }] } });
    actions.askCohost(db, "c1", "shortlist");
    const [draft] = db.clubs[0].drafts;
    actions.approveDraft(db, "c1", draft.id, draft.body);
    expect(db.clubs[0].polls[0]).toMatchObject({ status: "open", options: [{ bookId: "b1", votes: [] }] });
    expect(db.clubs[0].announcements[0].text).toMatch(/The poll is open, go vote!$/);
    expect(db.clubs[0].announcements[0].text).not.toContain("Approving this");
  });
});

describe("current and past reads", () => {
  test("setting the current read adds the book once and resets progress", () => {
    const db = makeDB();
    actions.setCurrentRead(db, "c1", makeBook());
    expect(db.clubs[0].currentBookId).toBe("b1");
    expect(db.books).toHaveLength(1);
    expect(db.clubs[0].members.map((m) => m.progress)).toEqual([0, 0, 0]);
    actions.setCurrentRead(db, "c1", makeBook({ id: "b2", title: "Emma" }));
    expect(db.clubs[0].currentBookId).toBe("b2");
    expect(db.books).toHaveLength(2);
  });

  test("finishing files the book under past reads, newest first", () => {
    const db = withClub({ currentBookId: "b1", pastReads: [{ id: "old", bookId: "b0", metAt: "2025-01-01" }] });
    actions.finishCurrentRead(db, "c1", "2026-03-01");
    expect(db.clubs[0].currentBookId).toBeUndefined();
    expect(db.clubs[0].pastReads?.map((p) => p.bookId)).toEqual(["b1", "b0"]);
  });

  test("dropping a book keeps it out of past reads, and members can't", () => {
    const db = withClub({ currentBookId: "b1" });
    actions.finishCurrentRead({ ...db, meId: "ana" }, "c1");
    expect(db.clubs[0].currentBookId).toBe("b1");
    actions.finishCurrentRead(db, "c1");
    expect(db.clubs[0].currentBookId).toBeUndefined();
    expect(db.clubs[0].pastReads ?? []).toEqual([]);
  });

  test("changing a past read's book doesn't rename the shared one", () => {
    const db = withClub({ pastReads: [{ id: "pr1", bookId: "b1", metAt: "2025-01-01" }] });
    actions.updatePastRead(db, "c1", "pr1", { book: makeBook({ id: "b2", title: "Emma", author: "Jane Austen" }), metAt: "2025-02-01" });
    expect(db.books.map((b) => b.title)).toEqual(["Piranesi", "Emma"]);
    expect(db.clubs[0].pastReads?.[0]).toMatchObject({ bookId: db.books[1].id, metAt: "2025-02-01" });
  });
});

describe("your books", () => {
  test("a favorite toggles off under any of its ids", () => {
    const db = makeDB({ books: [makeBook({ isbn: "9" })] });
    actions.toggleFavorite(db, db.books[0]);
    expect(db.favorites).toEqual(["b1"]);
    actions.toggleFavorite(db, makeBook({ id: "gb-1", isbn: "9" }));
    expect(db.favorites).toEqual([]);
  });

  test("a pick is added once, and only its adder or the host can remove it", () => {
    const db = makeDB({ meId: "ana" });
    actions.addPick(db, "c1", makeBook());
    actions.addPick(db, "c1", makeBook({ id: "copy" }));
    expect(db.clubs[0].picks).toEqual([{ bookId: "b1", addedBy: "ana", at: NOW }]);
    actions.removePick({ ...db, meId: "bo" }, "c1", "b1");
    expect(db.clubs[0].picks).toHaveLength(1);
    actions.removePick({ ...db, meId: "me" }, "c1", "b1");
    expect(db.clubs[0].picks).toEqual([]);
  });

  test("importing twice updates entries instead of repeating them", () => {
    const db = makeDB({ books: [makeBook({ isbn: "9" })] });
    actions.importShelf(db, [
      { book: makeBook({ id: "gr-1", isbn: "9" }), shelf: "to-read", addedAt: "2024-01-01" },
      { book: makeBook({ id: "gr-2", title: "No ISBN" }), shelf: "to-read" },
    ]);
    actions.importShelf(db, [
      { book: makeBook({ id: "gr-1", isbn: "9" }), shelf: "read", rating: 4 },
      { book: makeBook({ id: "other", title: "no isbn" }), shelf: "read" },
    ]);
    expect(db.books.map((b) => b.id)).toEqual(["b1", "gr-2"]);
    expect(db.shelves.me).toEqual([
      { bookId: "b1", shelf: "read", rating: 4, addedAt: "2024-01-01", readAt: undefined },
      { bookId: "gr-2", shelf: "read", rating: undefined, addedAt: NOW, readAt: undefined },
    ]);
  });

  test("removing takes the book off your shelf only", () => {
    const entry = { bookId: "b1", shelf: "read" as const };
    const db = makeDB({ shelves: { me: [entry], ana: [entry] } });
    actions.removeFromShelf(db, makeBook());
    expect(db.shelves).toEqual({ me: [], ana: [entry] });
  });
});
