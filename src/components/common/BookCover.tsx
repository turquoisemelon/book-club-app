"use client";

import { useState } from "react";
import { useI18n } from "@/hooks/use-i18n";
import { coverUrl } from "@/lib/books";
import type { Book } from "@/lib/types";

export const coverColors = ["#2f5d50", "#9a5b13", "#5b6abf", "#a23b72", "#2d7d9a", "#6b4f9e"];

export function BookCover({ book, width = 64 }: { book?: Book; width?: number }) {
  // Remember which URL failed, so picking a new cover gets a fresh try.
  const { t } = useI18n();
  const [failedUrl, setFailedUrl] = useState<string>();
  const height = Math.round(width * 1.5);
  const url = book ? coverUrl(book, width > 90 ? "L" : "M") : undefined;
  const failed = url !== undefined && url === failedUrl;
  if (!book) {
    return <div className="shrink-0 rounded-md bg-line" style={{ width, height }} />;
  }
  if (!url || failed) {
    const color = coverColors[book.title.length % coverColors.length];
    return (
      <div
        className="flex shrink-0 flex-col justify-between overflow-hidden rounded-md p-1.5 text-left text-white shadow-sm"
        style={{ width, height, background: color }}
      >
        <span className="line-clamp-4 hyphens-auto break-words font-serif font-semibold leading-tight" style={{ fontSize: width < 50 ? 7 : Math.max(9, width / 7.5) }}>
          {book.title}
        </span>
        {width >= 50 && (
          <span className="line-clamp-2 opacity-80" style={{ fontSize: Math.max(7, width / 10) }}>
            {book.author}
          </span>
        )}
      </div>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={url}
      alt={t("Cover of {title}", { title: book.title })}
      width={width}
      height={height}
      loading="lazy"
      onError={() => setFailedUrl(url)}
      className="shrink-0 rounded-md bg-line object-cover shadow-sm"
      style={{ width, height }}
    />
  );
}
