"use client";

import { use, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { actions } from "@/stores/store";
import { useClub, useStore } from "@/hooks/use-store";
import { uid } from "@/utils/format";
import { useI18n } from "@/hooks/use-i18n";
import { ProgressPicker } from "@/components/pages/ProgressPicker";
import { STEPS, gateLabel, snapDown, spanLabel } from "@/utils/progress";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Field, inputClass } from "@/components/ui/Field";
import { Pill } from "@/components/ui/Pill";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { Page } from "@/components/layout/Page";
import { TopBar } from "@/components/layout/TopBar";

export default function Talk({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { club, book, me } = useClub(id);
  const { mutate } = useStore();
  const router = useRouter();
  const { t, locale, timeAgo } = useI18n();
  const [composing, setComposing] = useState(false);
  const [title, setTitle] = useState("");
  const [gate, setGate] = useState(snapDown(me?.progress ?? 0));
  if (!club) return null;

  const progress = me?.progress ?? 0;
  const threads = club.threads.filter((th) => !th.bookId || th.bookId === club.currentBookId).sort((a, b) => a.gate - b.gate);

  return (
    <Page size="club">
      <TopBar title={t("Talk")} back={`/clubs/${id}`} />
      <main className="px-4">
        {book && me && (
          <Card className="mt-4">
            <ProgressPicker clubId={id} progress={progress} />
          </Card>
        )}

        <SectionTitle action={<button onClick={() => setComposing(true)} className="text-sm font-medium text-accent">{t("New topic")}</button>}>
          {t("Discussion")}
        </SectionTitle>

        {composing && (
          <Card className="mb-3 space-y-3">
            <Field label={t("Topic")}>
              <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t("What do you want to talk about?")} className={inputClass} />
            </Field>
            {book && (
              <Field label={t("Contains spoilers up to")} hint={t("Only members who have read this far will see it.")}>
                <select value={gate} onChange={(e) => setGate(Number(e.target.value))} className={inputClass}>
                  <option value={0}>{t("No spoilers")}</option>
                  {STEPS.map((n) => (
                    <option key={n} value={n}>
                      {gateLabel(n, locale)}
                    </option>
                  ))}
                </select>
              </Field>
            )}
            <div className="flex gap-2">
              <Button variant="secondary" className="flex-1" onClick={() => setComposing(false)}>
                {t("Cancel")}
              </Button>
              <Button
                className="flex-1"
                disabled={!title.trim()}
                onClick={() => {
                  const threadId = uid("t");
                  mutate((d) => actions.addThread(d, id, threadId, title.trim(), gate));
                  // Close the form, or it's still open when you come back to Talk.
                  setComposing(false);
                  setTitle("");
                  router.push(`/clubs/${id}/talk/${threadId}`);
                }}
              >
                {t("Start topic")}
              </Button>
            </div>
          </Card>
        )}

        <div className="space-y-2">
          {threads.map((th) => {
            const locked = th.gate > progress;
            const last = th.posts.at(-1);
            return (
              <Link key={th.id} href={`/clubs/${id}/talk/${th.id}`} className="block">
                <Card className={locked ? "bg-paper" : ""}>
                  <div className="flex items-start justify-between gap-2">
                    <p className={locked ? "font-medium text-muted" : "font-medium"}>{locked ? t("Spoilers for {span}", { span: spanLabel(th.gate, locale) }) : th.title}</p>
                    {locked ? <Pill tone="warn">{t("Locked")}</Pill> : th.gate > 0 ? <Pill>{gateLabel(th.gate, locale)}</Pill> : <Pill tone="accent">{t("Spoiler-free")}</Pill>}
                  </div>
                  <p className="mt-1 text-sm text-muted">
                    {locked
                      ? t("Opens when you've read {span}", { span: spanLabel(th.gate, locale) })
                      : last
                        ? `${t(th.posts.length > 1 ? "{n} messages" : "{n} message", { n: th.posts.length })} · ${timeAgo(last.at)}`
                        : t("No messages yet")}
                  </p>
                </Card>
              </Link>
            );
          })}
          {threads.length === 0 && <Card className="text-center text-sm text-muted">{t("No topics yet. Start one!")}</Card>}
        </div>
      </main>
    </Page>
  );
}
