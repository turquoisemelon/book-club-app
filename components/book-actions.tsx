"use client";

import { useState } from "react";
import { storeBook } from "@/lib/api/books";
import { actions, canRemovePick, useStore } from "@/lib/store";
import { bookIdsLike, isFavorite } from "@/lib/shelves";
import type { Book } from "@/lib/types";
import { ButtonLink, ClubImage, Sheet, cx } from "./ui";
import { useI18n } from "@/lib/i18n";

const iconButton = "flex h-12 w-12 items-center justify-center rounded-full border transition";
const iconOff = "border-line bg-card text-ink hover:border-accent/40 active:bg-paper";

// The heart (your favorites) and the book (a club's possible picks). A book
// opened from search may not be in the catalogue yet: it's saved the first time
// you add it somewhere, and onSaved gets the stored copy.
export function BookActions({ book, onSaved }: { book: Book; onSaved?: (stored: Book) => void }) {
  const { db, synced, mutate } = useStore();
  const { t } = useI18n();
  const [choosing, setChoosing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  // Runs `change` on the stored book, saving it first if it isn't yet.
  async function withSaved(change: (stored: Book) => void) {
    if (!synced || /^\d+$/.test(book.id) || !book.googleId) return change(book);
    setSaving(true);
    setFailed(false);
    try {
      const stored = await storeBook(book, synced);
      change(stored);
      onSaved?.(stored);
    } catch {
      setFailed(true);
    }
    setSaving(false);
  }

  const favorite = isFavorite(db, book);
  const ids = bookIdsLike(db, book);
  const picked = db.clubs.some((c) => c.members.some((m) => m.userId === db.meId) && c.picks?.some((p) => ids.has(p.bookId)));
  const heartLabel = t(favorite ? "Remove from favorites" : "Add to favorites");
  const clubLabel = t("Add to a club's possible picks");

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="flex gap-3">
        <button
          aria-label={heartLabel}
          title={heartLabel}
          aria-pressed={favorite}
          disabled={saving}
          onClick={() => withSaved((b) => mutate((d) => actions.toggleFavorite(d, b)))}
          className={cx(iconButton, favorite ? "border-danger/30 bg-[#fbe9e6] text-danger" : iconOff)}
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill={favorite ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden>
            <path d="M12 20.5S3.5 15.6 3.5 9.4A4.7 4.7 0 0 1 8.2 4.6c1.6 0 3 .8 3.8 2.1a4.5 4.5 0 0 1 3.8-2.1 4.7 4.7 0 0 1 4.7 4.8c0 6.2-8.5 11.1-8.5 11.1z" />
          </svg>
        </button>
        <button
          aria-label={clubLabel}
          title={clubLabel}
          aria-haspopup="dialog"
          disabled={saving}
          onClick={() => setChoosing(true)}
          className={cx(iconButton, picked ? "border-accent/30 bg-accent-soft text-accent" : iconOff)}
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M12 6.5C10 5 7 4.5 3 4.5v14c4 0 7 .5 9 2 2-1.5 5-2 9-2v-14c-4 0-7 .5-9 2zM12 6.5v14" />
          </svg>
        </button>
        {choosing && <ClubSheet book={book} saving={saving} failed={failed} onAdd={(clubId) => withSaved((b) => mutate((d) => actions.addPick(d, clubId, b)))} onClose={() => setChoosing(false)} />}
      </div>
      {failed && (
        <p role="alert" className="text-center text-sm text-danger">
          {t("Couldn't add that book. Try again.")}
        </p>
      )}
    </div>
  );
}

// Your clubs. Tap one to add the book to its possible picks, again to undo.
function ClubSheet({ book, saving, failed, onAdd, onClose }: { book: Book; saving: boolean; failed: boolean; onAdd: (clubId: string) => void; onClose: () => void }) {
  const { db, mutate } = useStore();
  const { t } = useI18n();
  const clubs = db.clubs.filter((c) => c.members.some((m) => m.userId === db.meId));
  const ids = bookIdsLike(db, book);
  const title = t("Add to a club's possible picks");
  return (
    <Sheet label={title} onClose={onClose}>
      <h2 className="font-serif text-xl font-semibold">{title}</h2>
      {clubs.length ? (
        <>
          <p className="mt-1 text-sm text-muted">{t("Members see these when it's time to choose the next book.")}</p>
          <div className="mt-4 space-y-2">
            {clubs.map((club) => {
              const pick = club.picks?.find((p) => ids.has(p.bookId));
              return (
                <button
                  key={club.id}
                  aria-pressed={!!pick}
                  disabled={saving || (!!pick && !canRemovePick(club, pick, db.meId))}
                  onClick={() => (pick ? mutate((d) => actions.removePick(d, club.id, pick.bookId)) : onAdd(club.id))}
                  className={cx("flex w-full items-center gap-3 rounded-2xl border p-3 text-left transition", pick ? "border-accent/30 bg-accent-soft" : "border-line bg-card hover:border-accent/40")}
                >
                  <ClubImage club={club} books={db.books} width={32} />
                  <span className="min-w-0 flex-1 truncate font-medium">{club.name}</span>
                  <span className="shrink-0 text-sm font-medium text-accent">{pick ? `✓ ${t("Added")}` : t("Add")}</span>
                </button>
              );
            })}
          </div>
        </>
      ) : (
        <div className="py-6 text-center">
          <p className="text-sm text-muted">{t("You're not in a club yet.")}</p>
          <ButtonLink href="/clubs/new" size="sm" className="mt-3">
            {t("Start a club")}
          </ButtonLink>
        </div>
      )}
      {failed && (
        <p role="alert" className="mt-3 text-center text-sm text-danger">
          {t("Couldn't add that book. Try again.")}
        </p>
      )}
      <button onClick={onClose} className="mt-4 h-11 w-full rounded-full text-sm font-medium text-accent hover:bg-accent-soft">
        {t("Done")}
      </button>
    </Sheet>
  );
}
