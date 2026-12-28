// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { searchBooks, storeBook } from "@/api/books";
import { BookCover } from "@/components/common/BookCover";
import { Sheet } from "@/components/common/Sheet";
import { BookSearch } from "@/components/pages/BookSearch";
import { ProgressPicker } from "@/components/pages/ProgressPicker";
import { Stars } from "@/components/ui/Stars";
import { Toggle } from "@/components/ui/Toggle";
import { I18nProvider } from "@/lib/i18n";
import type { DB } from "@/lib/types";
import { StoreContext } from "@/stores/store";
import { makeBook, makeDB } from "../helpers/factories";

vi.mock("@/api/books");

// The real store without saving, so taps change what's on screen.
function TestStore({ synced = false, children }: { synced?: boolean; children: (db: DB) => React.ReactNode }) {
  const [db, setDb] = useState(makeDB);
  const mutate = (fn: (draft: DB) => void) => {
    const next = structuredClone(db);
    fn(next);
    setDb(next);
  };
  return <StoreContext.Provider value={{ db, synced, mutate, act: async () => null, reload: () => {} }}>{children(db)}</StoreContext.Provider>;
}

test("Toggle reports the opposite of its state", async () => {
  const onChange = vi.fn();
  render(<Toggle checked label="Open" onChange={onChange} />);
  const toggle = screen.getByRole("switch", { name: "Open" });
  expect(toggle.getAttribute("aria-checked")).toBe("true");
  await userEvent.click(toggle);
  expect(onChange).toHaveBeenCalledWith(false);
});

describe("Stars", () => {
  test("show nothing without a rating", () => {
    expect(render(<Stars />).container.innerHTML).toBe("");
  });

  test("spell out fractional ratings", () => {
    render(<Stars rating={2.5} />);
    expect(screen.getByLabelText("Rated 2.5 out of 5")).toBeTruthy();
    expect(screen.getByText("2.5")).toBeTruthy();
  });
});

describe("BookCover", () => {
  test("draws a cover when the image doesn't load, and tries a new image", () => {
    const { rerender } = render(<BookCover book={makeBook({ cover: "https://x.example/a.jpg" })} />);
    fireEvent.error(screen.getByRole("img", { name: "Cover of Piranesi" }));
    expect(screen.queryByRole("img")).toBeNull();
    expect(screen.getByText("Piranesi")).toBeTruthy();
    rerender(<BookCover book={makeBook({ cover: "https://x.example/b.jpg" })} />);
    expect(screen.getByRole("img").getAttribute("src")).toBe("https://x.example/b.jpg");
  });
});

test("Sheet closes on Escape and outside clicks, not inside ones", async () => {
  const onClose = vi.fn();
  render(
    <Sheet label="Details" onClose={onClose}>
      <p>Inside</p>
    </Sheet>,
  );
  await userEvent.click(screen.getByText("Inside"));
  expect(onClose).not.toHaveBeenCalled();
  await userEvent.keyboard("{Escape}");
  await userEvent.click(screen.getByRole("dialog").parentElement!);
  expect(onClose).toHaveBeenCalledTimes(2);
});

describe("ProgressPicker", () => {
  const picker = (db: DB) => <ProgressPicker clubId="c1" progress={db.clubs[0].members[0].progress} />;

  test("sets progress, and tapping the same block steps back", async () => {
    render(<TestStore>{picker}</TestStore>);
    expect(screen.getByText("A quarter of the way in")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Read 75%" }));
    expect(screen.getByText("Three quarters of the way in")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Read 75%" }));
    expect(screen.getByText("Halfway through")).toBeTruthy();
  });

  test("speaks Turkish", () => {
    render(
      <I18nProvider locale="tr">
        <TestStore>{picker}</TestStore>
      </I18nProvider>,
    );
    expect(screen.queryByText("A quarter of the way in")).toBeNull();
  });
});

describe("BookSearch", () => {
  const found = makeBook({ id: "gb-1", googleId: "g1", pages: 272 });
  const onPick = vi.fn();
  const type = (text: string) => userEvent.type(screen.getByRole("textbox"), text);
  beforeEach(() => {
    onPick.mockReset();
    vi.mocked(searchBooks).mockReset().mockResolvedValue([found]);
    vi.mocked(storeBook).mockReset().mockResolvedValue(makeBook({ id: "12" }));
    render(<TestStore synced>{() => <BookSearch onPick={onPick} onClose={() => {}} />}</TestStore>);
  });

  test("searches once typing stops, then picks the stored copy", async () => {
    await type("piranesi");
    await userEvent.click(await screen.findByRole("button", { name: /272 pages/ }));
    expect(searchBooks).toHaveBeenCalledTimes(1);
    expect(searchBooks).toHaveBeenCalledWith("piranesi", expect.any(AbortSignal));
    expect(storeBook).toHaveBeenCalledWith(found, true);
    expect(onPick).toHaveBeenCalledWith(makeBook({ id: "12" }));
  });

  test("says when the search fails", async () => {
    vi.mocked(searchBooks).mockRejectedValue(new Error("offline"));
    await type("piranesi");
    expect(await screen.findByText(/Couldn't reach Google Books/)).toBeTruthy();
  });

  test("says when the book can't be added", async () => {
    vi.mocked(storeBook).mockRejectedValue(new Error("nope"));
    await type("piranesi");
    await userEvent.click(await screen.findByRole("button", { name: /272 pages/ }));
    expect((await screen.findByRole("alert")).textContent).toContain("Couldn't add that book");
    expect(onPick).not.toHaveBeenCalled();
  });
});
