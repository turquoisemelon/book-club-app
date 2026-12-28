"use client";

import { use, useState } from "react";
import { actions } from "@/stores/store";
import { useClub, useStore } from "@/hooks/use-store";
import { MeetupCard } from "@/components/pages/MeetupCard";
import { MeetupForm } from "@/components/pages/MeetupForm";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { Page } from "@/components/layout/Page";
import { TopBar } from "@/components/layout/TopBar";
import { useI18n } from "@/hooks/use-i18n";

export default function Meetups({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ new?: string }> }) {
  const { id } = use(params);
  const { new: startNew } = use(searchParams);
  const { club, book } = useClub(id);
  const { mutate } = useStore();
  const { t } = useI18n();
  const [composing, setComposing] = useState(startNew === "1");
  if (!club) return null;

  const now = new Date();
  const upcoming = club.meetups.filter((m) => new Date(m.date) >= now);
  const past = club.meetups.filter((m) => new Date(m.date) < now);

  return (
    <Page size="club">
      <TopBar
        title={t("Meetups")}
        back={`/clubs/${id}`}
        right={
          !composing ? (
            <Button size="sm" variant="secondary" onClick={() => setComposing(true)}>
              {t("Schedule")}
            </Button>
          ) : null
        }
      />
      <main className="px-4">
        {composing && (
          <Card className="mt-4 space-y-3">
            <h2 className="font-serif text-lg font-semibold">{t("New meetup")}</h2>
            <MeetupForm
              book={book}
              onCancel={() => setComposing(false)}
              onSave={(input) => {
                mutate((d) => actions.addMeetup(d, id, input));
                setComposing(false);
              }}
            />
          </Card>
        )}

        <SectionTitle>{t("Coming up")}</SectionTitle>
        <div className="space-y-3">
          {upcoming.map((m) => (
            <MeetupCard key={m.id} club={club} meetup={m} book={book} />
          ))}
          {upcoming.length === 0 && <Card className="text-center text-sm text-muted">{t("Nothing scheduled yet.")}</Card>}
        </div>

        {past.length > 0 && (
          <>
            <SectionTitle>{t("Past")}</SectionTitle>
            <div className="space-y-3">
              {past.map((m) => (
                <MeetupCard key={m.id} club={club} meetup={m} book={book} compact />
              ))}
            </div>
          </>
        )}
      </main>
    </Page>
  );
}
