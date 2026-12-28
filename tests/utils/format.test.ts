import { beforeEach, describe, expect, test, vi } from "vitest";
import { daysUntil, formatDay, formatTime, timeAgo, uid } from "@/utils/format";

const NOW = new Date("2026-03-10T12:00:00Z");
const fromNow = (ms: number) => new Date(NOW.getTime() + ms).toISOString();
const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

beforeEach(() => {
  vi.useFakeTimers({ now: NOW });
});

describe("timeAgo", () => {
  test.each([
    [10_000, "just now"],
    [5 * MIN, "5m ago"],
    [59 * MIN, "59m ago"],
    [60 * MIN, "1h ago"],
    [23 * HOUR, "23h ago"],
    [24 * HOUR, "1d ago"],
    [10 * DAY, "10d ago"],
  ])("%i ms ago reads %s", (ms, text) => {
    expect(timeAgo(fromNow(-ms))).toBe(text);
  });
});

describe("daysUntil", () => {
  test.each([
    [-DAY, "today"],
    [0, "today"],
    [HOUR, "tomorrow"],
    [DAY, "tomorrow"],
    [DAY + 1, "in 2 days"],
    [9 * DAY, "in 9 days"],
  ])("%i ms away reads %s", (ms, text) => {
    expect(daysUntil(fromNow(ms))).toBe(text);
  });
});

test("dates and times follow the reader's language", () => {
  const iso = "2026-03-10T19:30:00Z";
  expect(formatDay(iso, "tr")).toContain("Mar");
  expect(formatDay(iso, "tr")).toContain("Sal");
  expect(formatTime(iso, "tr")).toBe("19:30");
});

test("uid keeps the prefix and doesn't repeat", () => {
  const ids = Array.from({ length: 100 }, () => uid("b"));
  expect(ids.every((id) => /^b-[a-z0-9]+$/.test(id))).toBe(true);
  expect(new Set(ids).size).toBe(100);
});
