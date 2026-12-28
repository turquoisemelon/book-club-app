import { describe, expect, test } from "vitest";
import { gateLabel, progressLabel, snapDown, snapUp, spanLabel } from "@/utils/progress";
import { cx } from "@/utils/cx";

describe("snapping to quarters", () => {
  test.each([
    [-5, 0, 0],
    [0, 0, 0],
    [1, 0, 25],
    [25, 25, 25],
    [49, 25, 50],
    [99, 75, 100],
    [140, 100, 100],
  ])("%i rounds down to %i and up to %i", (pct, down, up) => {
    expect(snapDown(pct)).toBe(down);
    expect(snapUp(pct) + 0).toBe(up); // + 0 turns -0 into 0
  });
});

test("progress never claims more than was read", () => {
  expect([0, 24, 25, 50, 75, 99, 100].map((p) => progressLabel(p))).toEqual([
    "Not started",
    "Not started",
    "A quarter of the way in",
    "Halfway through",
    "Three quarters of the way in",
    "Three quarters of the way in",
    "Finished",
  ]);
});

test("spans and gates round up so spoilers stay covered", () => {
  expect([0, 10, 50, 60, 76].map((p) => spanLabel(p))).toEqual(["none of the book", "the first quarter", "the first half", "the first three quarters", "the whole book"]);
  expect([0, 30, 100].map((p) => gateLabel(p))).toEqual(["No spoilers", "Up to 50%", "The whole book"]);
});

test("cx joins only the class names that are set", () => {
  expect(cx("a", false, null, undefined, "", "b")).toBe("a b");
});
