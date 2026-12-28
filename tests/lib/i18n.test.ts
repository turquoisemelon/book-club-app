import { describe, expect, test } from "vitest";
import { isLocale, localeFromHeader } from "@/lib/i18n/locales";
import { tr } from "@/lib/i18n/tr";
import { translate } from "@/lib/i18n/translate";

describe("localeFromHeader", () => {
  test.each([
    [null, "en"],
    ["", "en"],
    ["tr-TR,tr;q=0.9,en-US;q=0.8,en;q=0.7", "tr"],
    ["en;q=0.5, tr;q=0.9", "tr"],
    ["de-DE,tr;q=0.3", "tr"],
    ["de,fr", "en"],
    ["tr;q=0", "en"],
    ["TR", "tr"],
  ])("%s gives %s", (header, locale) => {
    expect(localeFromHeader(header)).toBe(locale);
  });
});

test("isLocale accepts only supported languages", () => {
  expect(["en", "tr", "de", undefined, 1].map(isLocale)).toEqual([true, true, false, false, false]);
});

describe("translate", () => {
  test("uses Turkish when there is an entry, and English otherwise", () => {
    expect(translate("tr", "just now")).toBe(tr["just now"]);
    expect(translate("en", "just now")).toBe("just now");
    expect(translate("tr", "No such text")).toBe("No such text");
  });

  test("fills placeholders and leaves unknown ones alone", () => {
    expect(translate("en", "{n} of {total}", { n: 0 })).toBe("0 of {total}");
  });

  test("doesn't expand placeholders inside a value", () => {
    expect(translate("en", "{a} {b}", { a: "{b}", b: "x" })).toBe("{b} x");
  });
});
