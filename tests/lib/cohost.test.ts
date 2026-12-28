import { describe, expect, test } from "vitest";
import { questionsFor, recapFor, reminderFor, scheduleFor, shortlistFor } from "@/lib/cohost";
import type { Meetup, ShelfEntry } from "@/lib/types";
import { formatDay } from "@/utils/format";
import { makeBook, makeClub, makeDB } from "../helpers/factories";

const meetup = (over: Partial<Meetup> = {}): Meetup => ({ id: "m1", date: "2026-04-01T19:00:00Z", place: "Ana's place", upTo: 50, rsvps: {}, ...over });

describe("questionsFor", () => {
  test("writes five numbered questions", () => {
    const text = questionsFor(makeBook(), 50);
    expect(text.match(/^\d\. /gm)).toHaveLength(5);
    expect(text).toContain("covering the first half only");
  });

  test("never asks about parts past the gate", () => {
    const klara = makeBook({ id: "b-klara" });
    expect(questionsFor(klara, 25)).not.toContain("the Mother");
    expect(questionsFor(klara, 50)).toContain("the Mother");
  });
});

describe("reminderFor", () => {
  test("names who's coming and counts who hasn't replied", () => {
    const text = reminderFor(makeClub(), meetup({ rsvps: { me: "yes", ana: "no" }, videoLink: "https://meet.example" }), makeBook(), makeDB().users);
    expect(text).toContain("the first half of Piranesi");
    expect(text).toContain("Coming so far: Meltem.");
    expect(text).toContain("1 of you haven't replied");
    expect(text).toContain("https://meet.example");
  });

  test("leaves out lines with nothing to say", () => {
    const text = reminderFor(makeClub(), meetup({ rsvps: { me: "no", ana: "no", bo: "no" } }), undefined, makeDB().users);
    expect(text.split("\n\n")).toHaveLength(1);
  });
});

test("shortlistFor picks the three most wanted books the club hasn't read", () => {
  const want = (...ids: string[]): ShelfEntry[] => ids.map((bookId) => ({ bookId, shelf: "to-read" }));
  const books = ["a", "b", "c", "d", "won", "now"].map((id) => makeBook({ id, title: id }));
  const club = makeClub({ currentBookId: "now", polls: [{ id: "p", status: "closed", options: [], winnerBookId: "won", createdAt: "" }] });
  const { bookIds, body } = shortlistFor(club, { me: want("now", "won", "a", "b", "c", "d"), ana: want("now", "won", "c", "b"), bo: want("c") }, books);
  expect(bookIds).toEqual(["c", "b", "a"]);
  expect(body).toContain("c by Susanna Clarke: on 3 members' want-to-read list");
  expect(body).toContain("a by Susanna Clarke: on 1 member's want-to-read list");
});

test("scheduleFor splits the book over the next two meetups", () => {
  const [one, two] = [meetup(), meetup({ date: "2026-05-01T19:00:00Z" })];
  expect(scheduleFor(makeBook(), [])).toContain("pick a meetup date");
  expect(scheduleFor(makeBook(), [one])).toContain(`${formatDay(one.date)}: the whole book`);
  const both = scheduleFor(makeBook(), [one, two]);
  expect(both).toContain(`${formatDay(one.date)}: the first half`);
  expect(both).toContain(`${formatDay(two.date)}: the second half`);
});

test("recapFor turns notes into up to six tidy bullets", () => {
  const text = recapFor("we loved the ending. ok\nthe tides\n\n1111\n2222\n3333\n4444\n5555", makeBook());
  expect(text).toContain("great meetup on Piranesi!");
  expect(text.match(/^• .*/gm)).toEqual(["• We loved the ending", "• The tides", "• 1111", "• 2222", "• 3333", "• 4444"]);
});
