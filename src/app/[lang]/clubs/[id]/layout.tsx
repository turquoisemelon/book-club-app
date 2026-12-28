"use client";

import { use } from "react";
import Link from "next/link";
import { ClubNav } from "@/components/layout/ClubNav";
import { useClub, useStore } from "@/hooks/use-store";
import { useI18n } from "@/hooks/use-i18n";

export default function ClubLayout({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { club } = useClub(id);
  const { synced } = useStore();
  const { t } = useI18n();

  if (!club) {
    return (
      <div className="p-8 text-center">
        <p className="mb-4 text-muted">
          {t(
            synced
              ? "This club doesn't exist, or it's private and you're not a member."
              : "This club doesn't exist on this device. Clubs in the prototype live only in the browser you made them in.",
          )}
        </p>
        <Link href="/" className="font-medium text-accent">
          {t("Back home")}
        </Link>
      </div>
    );
  }

  return (
    <div className="pb-24 md:mx-auto md:flex md:max-w-6xl md:items-start md:gap-4 md:px-4 lg:gap-8">
      <ClubNav clubId={id} />
      <div className="min-w-0 md:flex-1">{children}</div>
    </div>
  );
}
