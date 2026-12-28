"use client";

import { useState } from "react";
import { actions } from "@/stores/store";
import { useStore } from "@/hooks/use-store";
import { answerJoinRequest, pendingRequests } from "@/api/join-requests";
import { useI18n } from "@/hooks/use-i18n";
import type { Club } from "@/lib/types";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { SectionTitle } from "@/components/ui/SectionTitle";

// On the club page, for hosts: people who asked to join from the directory.
export function JoinRequests({ club }: { club: Club }) {
  const { db, act } = useStore();
  const { t, timeAgo } = useI18n();
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const requests = pendingRequests(club);
  if (!requests.length) return null;
  const full = club.members.length >= club.sizeCap;

  async function answer(userId: string, approve: boolean) {
    setBusy(userId);
    setError("");
    const err = await act(
      (supabase) => answerJoinRequest(supabase, club.id, userId, approve),
      (d) => actions.answerJoinRequest(d, club.id, userId, approve),
    );
    setBusy("");
    if (err) setError(err);
  }

  return (
    <section id="join-requests">
      <SectionTitle>{t("Asking to join · {n}", { n: requests.length })}</SectionTitle>
      <div className="space-y-3">
        {requests.map((r) => {
          const u = db.users.find((x) => x.id === r.userId);
          return (
            <Card key={r.userId}>
              <div className="flex items-center gap-3">
                <Avatar user={u} size={40} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{u?.name ?? t("A reader")}</p>
                  <p className="text-xs text-muted">{t("Asked {when} from the directory", { when: timeAgo(r.at) })}</p>
                </div>
              </div>
              {r.note && <p className="mt-3 whitespace-pre-line border-l-2 border-line pl-3 text-[15px] leading-relaxed">{r.note}</p>}
              <div className="mt-3 flex gap-2">
                <Button size="sm" disabled={!!busy || full} onClick={() => answer(r.userId, true)}>
                  {busy === r.userId ? "…" : t("Approve")}
                </Button>
                <Button size="sm" variant="secondary" disabled={!!busy} onClick={() => answer(r.userId, false)}>
                  {t("Decline")}
                </Button>
              </div>
            </Card>
          );
        })}
      </div>
      {full && <p className="mt-2 px-1 text-sm text-muted">{t("Your club is full ({n} people), so you can't approve anyone right now.", { n: club.sizeCap })}</p>}
      {error && (
        <p role="alert" className="mt-2 px-1 text-sm text-danger">
          {error}
        </p>
      )}
      <p className="mt-2 px-1 text-xs text-muted">{t("Approving adds them to the club and emails them. Declining sends no email, and they can't ask again.")}</p>
    </section>
  );
}
