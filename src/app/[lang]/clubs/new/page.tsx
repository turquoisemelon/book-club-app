"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { actions } from "@/stores/store";
import { useStore } from "@/hooks/use-store";
import { uid } from "@/utils/format";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Field, inputClass } from "@/components/ui/Field";
import { Toggle } from "@/components/ui/Toggle";
import { Page } from "@/components/layout/Page";
import { TopBar } from "@/components/layout/TopBar";
import { useI18n } from "@/hooks/use-i18n";
import { msg } from "@/lib/i18n/translate";

// Saved in English and shown with t(), so each reader sees their own language.
const cadences = [msg("Every 3 weeks"), msg("Monthly"), msg("Every 6 weeks"), msg("Whenever we can")];

export default function NewClub() {
  const { mutate } = useStore();
  const router = useRouter();
  const { t } = useI18n();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [neighbourhood, setNeighbourhood] = useState("");
  const [cadence, setCadence] = useState(cadences[1]);
  const [openToMembers, setOpen] = useState(false);

  return (
    <Page size="narrow">
      <TopBar title={t("Start a club")} back="/" />
      <main className="space-y-4 px-4 pb-10 pt-4">
        <Field label={t("Club name")}>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder={t("Sunday Pages")} className={inputClass} />
        </Field>
        <Field label={t("What's it about?")} hint={t("A line or two. Genres, vibe, how serious you are about finishing.")}>
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} placeholder={t("Literary fiction, good snacks, no pressure to finish.")} className={inputClass} />
        </Field>
        <Field label={t("Where do you usually meet?")} hint={t("A neighbourhood is enough. Never shown as an exact address.")}>
          <input value={neighbourhood} onChange={(e) => setNeighbourhood(e.target.value)} placeholder={t("Downtown, or Online")} className={inputClass} />
        </Field>
        <Field label={t("How often?")}>
          <div className="flex flex-wrap gap-2">
            {cadences.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCadence(c)}
                className={`rounded-full border px-3.5 py-2 text-sm ${cadence === c ? "border-accent bg-accent text-white" : "border-line bg-card"}`}
              >
                {t(c)}
              </button>
            ))}
          </div>
        </Field>
        <Card className="flex items-center gap-3">
          <div className="flex-1">
            <p className="font-medium">{t("Open to new members")}</p>
            <p className="text-sm text-muted">{t("List the club in the local directory. You approve everyone who asks to join.")}</p>
          </div>
          <Toggle checked={openToMembers} onChange={setOpen} label={t("Open to new members")} />
        </Card>
        <Button
          className="w-full"
          disabled={!name.trim()}
          onClick={() => {
            const id = uid("c");
            mutate((d) => actions.createClub(d, id, { name: name.trim(), description: description.trim() || t("A new book club."), neighbourhood: neighbourhood.trim() || msg("Online"), cadence, openToMembers }));
            router.push(`/clubs/${id}/invite`);
          }}
        >
          {t("Create club")}
        </Button>
      </main>
    </Page>
  );
}
