"use client";

import { use, useState } from "react";
import Link from "next/link";
import { useStore } from "@/hooks/use-store";
import { SHELVES, shelfBooks, shelfEntryFor, type ShelfName } from "@/lib/shelves";
import { ShelfBook } from "@/components/common/ShelfBook";
import { Card } from "@/components/ui/Card";
import { Page } from "@/components/layout/Page";
import { TopBar } from "@/components/layout/TopBar";
import { cx } from "@/utils/cx";
import { useI18n } from "@/hooks/use-i18n";

export default function Books({ searchParams }: { searchParams: Promise<{ shelf?: string }> }) {
  const { shelf: asked } = use(searchParams);
  const { db } = useStore();
  const { t } = useI18n();
  const lists = Object.fromEntries(SHELVES.map((s) => [s.id, shelfBooks(db, db.meId, s.id)])) as Record<ShelfName, ReturnType<typeof shelfBooks>>;
  // Open the shelf that was tapped, else the first one with books on it.
  const initial = SHELVES.find((s) => s.id === asked)?.id ?? SHELVES.find((s) => lists[s.id].length)?.id ?? "to-read";
  const [shelf, setShelf] = useState<ShelfName | "favorites">(asked === "favorites" ? "favorites" : initial);
  const favorites = (db.favorites ?? []).flatMap((id) => db.books.filter((b) => b.id === id)).map((book) => ({ book, entry: shelfEntryFor(db, book) }));
  const books = shelf === "favorites" ? favorites : lists[shelf];
  const tabs = [...SHELVES.map((s) => ({ id: s.id, label: t(s.label), n: lists[s.id].length })), { id: "favorites" as const, label: t("Favorites"), n: favorites.length }];

  return (
    <Page size="wide">
      <TopBar
        title={t("Your books")}
        back="/"
        right={
          <Link href="/import" className="px-2 text-sm font-medium text-accent">
            {t("Import")}
          </Link>
        }
      />
      <main className="px-4 pb-10">
        <div className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1">
          {tabs.map((s) => (
            <button
              key={s.id}
              onClick={() => setShelf(s.id)}
              className={cx("shrink-0 rounded-full border px-3.5 py-1.5 text-sm", shelf === s.id ? "border-accent bg-accent text-white" : "border-line bg-card")}
            >
              {s.label} · {s.n}
            </button>
          ))}
        </div>
        {books.length ? (
          <div className="mt-4 grid grid-cols-[repeat(auto-fill,minmax(100px,1fr))] justify-items-center gap-x-3 gap-y-5 md:grid-cols-[repeat(auto-fill,minmax(120px,1fr))] md:justify-items-start md:gap-y-8">
            {books.map(({ book, entry }) => (
              <ShelfBook key={book!.id} book={book!} entry={entry} width={100} />
            ))}
          </div>
        ) : (
          <Card className="mt-4 text-center text-sm text-muted">{t(shelf === "favorites" ? "Tap the heart on a book's page to keep it here." : "Nothing on this shelf yet.")}</Card>
        )}
      </main>
    </Page>
  );
}
