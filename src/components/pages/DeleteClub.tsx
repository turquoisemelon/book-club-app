"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { actions } from "@/stores/store";
import { useStore } from "@/hooks/use-store";
import type { Club } from "@/lib/types";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Field, inputClass } from "@/components/ui/Field";
import { useI18n } from "@/hooks/use-i18n";

// Host-only. Deleting asks the host to type the club's name first, because it
// removes the club's meetups, polls and talk for everyone and can't be undone.
export function DeleteClub({ club }: { club: Club }) {
  const { mutate } = useStore();
  const router = useRouter();
  const { t } = useI18n();
  const [confirming, setConfirming] = useState(false);
  const [typed, setTyped] = useState("");
  const matches = typed.trim().toLowerCase() === club.name.trim().toLowerCase();

  if (!confirming) {
    return (
      <Card className="mt-3 flex items-center gap-3">
        <div className="flex-1">
          <p className="font-medium">{t("Delete this club")}</p>
          <p className="text-sm text-muted">{t("Removes the club, its meetups, polls and talk for every member.")}</p>
        </div>
        <Button size="sm" variant="secondary" className="text-danger" onClick={() => setConfirming(true)}>
          {t("Delete")}
        </Button>
      </Card>
    );
  }

  return (
    <Card className="mt-3 space-y-3">
      <h2 className="font-serif text-lg font-semibold text-danger">{t("Delete {name}?", { name: club.name })}</h2>
      <p className="text-sm text-muted">
        {t(
          club.members.length === 1
            ? "This removes the club for its {n} member, along with its meetups, polls, talk threads and past reads. You can't undo this."
            : "This removes the club for all {n} members, along with its meetups, polls, talk threads and past reads. You can't undo this.",
          { n: club.members.length },
        )}
      </p>
      <Field label={t("Type {name} to confirm", { name: club.name })}>
        <input value={typed} onChange={(e) => setTyped(e.target.value)} className={inputClass} autoComplete="off" aria-label={t("Club name")} />
      </Field>
      <div className="flex gap-2 pt-1">
        <Button
          variant="secondary"
          className="flex-1"
          onClick={() => {
            setConfirming(false);
            setTyped("");
          }}
        >
          {t("Cancel")}
        </Button>
        <Button
          variant="danger"
          className="flex-1"
          disabled={!matches}
          onClick={() => {
            router.replace("/");
            mutate((d) => actions.deleteClub(d, club.id));
          }}
        >
          {t("Delete club")}
        </Button>
      </div>
    </Card>
  );
}
