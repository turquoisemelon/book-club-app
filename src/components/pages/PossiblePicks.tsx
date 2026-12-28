"use client";

import Link from "next/link";
import { actions, canRemovePick } from "@/stores/store";
import { useStore } from "@/hooks/use-store";
import type { Club } from "@/lib/types";
import { BookCover } from "@/components/common/BookCover";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { useI18n } from "@/hooks/use-i18n";

// Books members put forward for later, from the book page.
export function PossiblePicks({ club, isHost }: { club: Club; isHost: boolean }) {
  const { db, mutate } = useStore();
  const { t } = useI18n();
  const poll = club.polls.find((p) => p.status === "open");
  const picks = (club.picks ?? []).flatMap((pick) => {
    const book = db.books.find((b) => b.id === pick.bookId);
    return book ? [{ pick, book }] : [];
  });
  if (!picks.length) return null;

  return (
    <>
      <SectionTitle>{t("Possible picks · {n}", { n: picks.length })}</SectionTitle>
      <div className="space-y-2">
        {picks.map(({ pick, book }) => {
          const by = db.users.find((u) => u.id === pick.addedBy);
          return (
            <Card key={pick.bookId} className="flex items-center gap-3">
              <Link href={`/books/${encodeURIComponent(book.id)}`} className="flex min-w-0 flex-1 items-center gap-3">
                <BookCover book={book} width={40} />
                <span className="min-w-0">
                  <span className="line-clamp-2 font-medium leading-snug">{book.title}</span>
                  <span className="block truncate text-sm text-muted">{book.author}</span>
                  {by && <span className="block truncate text-xs text-muted">{t("Added by {name}", { name: by.name })}</span>}
                </span>
              </Link>
              <div className="flex shrink-0 flex-col items-end gap-1.5">
                {poll && !poll.options.some((o) => o.bookId === book.id) && (
                  <Button size="sm" variant="secondary" onClick={() => mutate((d) => actions.addPollOption(d, club.id, poll.id, book))}>
                    {t("Add to poll")}
                  </Button>
                )}
                {canRemovePick(club, pick, db.meId) && (
                  <button
                    aria-label={t("Remove {title} from possible picks", { title: book.title })}
                    onClick={() => mutate((d) => actions.removePick(d, club.id, pick.bookId))}
                    className="px-2 text-sm font-medium text-muted hover:text-danger"
                  >
                    {t("Remove")}
                  </button>
                )}
              </div>
            </Card>
          );
        })}
      </div>
      {isHost && !poll && picks.length > 1 && (
        <Button className="mt-3 w-full" onClick={() => mutate((d) => actions.openPoll(d, club.id, picks.map((p) => p.book.id)))}>
          {t("Start a poll with these")}
        </Button>
      )}
    </>
  );
}
