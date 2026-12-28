"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/use-auth";
import { shrinkSquare } from "@/lib/books";
import { colorFor } from "@/api/remote";
import { useStore } from "@/hooks/use-store";
import { Avatar } from "@/components/ui/Avatar";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Field, inputClass } from "@/components/ui/Field";
import { Page } from "@/components/layout/Page";
import { TopBar } from "@/components/layout/TopBar";
import { cx } from "@/utils/cx";
import { setLocale } from "@/lib/i18n";
import { useI18n } from "@/hooks/use-i18n";
import { LOCALE_NAMES, LOCALES } from "@/lib/i18n/locales";

function PictureForm() {
  const { user, profile, saveAvatar } = useAuth();
  const { reload } = useStore();
  const { t } = useI18n();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (!user) return null;
  const avatar = profile?.avatar_url ?? undefined;

  async function save(next: string | null) {
    setBusy(true);
    setError("");
    const err = await saveAvatar(next);
    setBusy(false);
    if (err) setError(`${t("Couldn't save your picture.")} ${t(err)}`);
    // Refresh clubs so your new avatar shows everywhere straight away.
    else reload();
  }

  return (
    <div className="flex items-center gap-4">
      <Avatar user={{ id: user.id, name: profile?.name || user.email || "?", color: colorFor(user.id), avatar }} size={72} />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium">{t("Profile picture")}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <Button type="button" size="sm" variant="secondary" disabled={busy} onClick={() => fileRef.current?.click()}>
            {t(busy ? "Saving…" : avatar ? "Change" : "Add a photo")}
          </Button>
          {avatar && (
            <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={() => save(null)}>
              {t("Remove")}
            </Button>
          )}
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            try {
              await save(await shrinkSquare(file));
            } catch {
              setBusy(false);
              setError(t("Couldn't read that image. Try a JPEG or PNG."));
            }
          }}
        />
        {error && (
          <p aria-live="polite" className="mt-2 text-sm text-danger">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}

function NameForm({ initial, onSave, onSaved }: { initial: string; onSave: (name: string) => Promise<string | null>; onSaved: (name: string) => void }) {
  const { t } = useI18n();
  const [name, setName] = useState(initial);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const err = await onSave(name);
    setBusy(false);
    if (err) setError(`${t("Couldn't save your name.")} ${t(err)}`);
    else onSaved(name.trim());
  }

  return (
    <form onSubmit={save} className="space-y-3">
      <Field label={t("Your name")} hint={t("This is what your clubs will see.")}>
        <input
          required
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setError("");
          }}
          className={inputClass}
        />
      </Field>
      <div className="flex items-center gap-3">
        <Button type="submit" size="sm" disabled={busy || !name.trim() || name.trim() === initial}>
          {t(busy ? "Saving…" : "Save")}
        </Button>
        <span aria-live="polite" className="text-sm text-danger">
          {error}
        </span>
      </div>
    </form>
  );
}

// Shown after someone sets their name for the first time, then sends them home.
function WelcomeDone({ name }: { name: string }) {
  const router = useRouter();
  const { t } = useI18n();
  useEffect(() => {
    const timer = setTimeout(() => router.replace("/"), 2000);
    return () => clearTimeout(timer);
  }, [router]);

  return (
    <div role="status" aria-live="polite">
      <Card className="text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-accent-soft text-2xl text-accent">✓</div>
        <p className="mt-3 font-serif text-xl font-semibold">{t("Thanks, {name}! You're all set.", { name })}</p>
        <p className="mt-1 text-sm text-muted">{t("Taking you home…")}</p>
        <ButtonLink href="/" variant="secondary" size="sm" className="mt-4">
          {t("Go now")}
        </ButtonLink>
      </Card>
    </div>
  );
}

// Small confirmation for later name changes; stays on the page and fades out.
function SavedNote({ onDone }: { onDone: () => void }) {
  const { t } = useI18n();
  useEffect(() => {
    const timer = setTimeout(onDone, 3000);
    return () => clearTimeout(timer);
  }, [onDone]);
  return (
    <p role="status" aria-live="polite" className="mt-3 text-sm font-medium text-accent">
      ✓ {t("Saved. Your clubs will see the new name.")}
    </p>
  );
}

// Works signed in or out: the choice is kept in this browser.
function LanguageForm() {
  const { locale, t } = useI18n();
  return (
    <div>
      <p className="text-sm font-medium">{t("Language")}</p>
      <p className="text-xs text-muted">{t("Menus and buttons. What people write in your clubs stays as they wrote it.")}</p>
      <div role="radiogroup" aria-label={t("Language")} className="mt-3 grid grid-cols-2 gap-1 rounded-full bg-paper p-1">
        {LOCALES.map((l) => (
          <button
            key={l}
            type="button"
            role="radio"
            lang={l}
            aria-checked={l === locale}
            onClick={() => l !== locale && setLocale(l)}
            className={cx("h-9 rounded-full text-sm font-medium transition", l === locale ? "bg-card text-ink shadow-sm" : "text-muted")}
          >
            {LOCALE_NAMES[l]}
          </button>
        ))}
      </div>
    </div>
  );
}

export default function Account() {
  const { enabled, loading, user, profile, saveName, signOut } = useAuth();
  const router = useRouter();
  const { t } = useI18n();
  // "welcome": first name just set, show a thank-you and head home. "updated": a later change.
  const [saved, setSaved] = useState<{
    kind: "welcome" | "updated";
    name: string;
  } | null>(null);
  const clearSaved = useCallback(() => setSaved(null), []);

  if (saved?.kind === "welcome") {
    return (
      <Page size="narrow">
        <TopBar title={t("Your account")} back="/" />
        <main className="px-5 pb-10 pt-6">
          <WelcomeDone name={saved.name} />
        </main>
      </Page>
    );
  }

  return (
    <Page size="narrow">
      <TopBar title={t("Your account")} back="/" />
      <main className="space-y-4 px-5 pb-10 pt-6">
        {!enabled ? (
          <Card className="text-sm text-muted">{t("Accounts aren't switched on yet. Everything still saves on this device only.")}</Card>
        ) : loading ? null : !user ? (
          <Card className="text-center">
            <p className="font-medium">{t("You're not signed in.")}</p>
            <ButtonLink href="/sign-in" className="mt-4">
              {t("Sign in")}
            </ButtonLink>
          </Card>
        ) : (
          <>
            <Card>
              <PictureForm />
            </Card>
            <Card>
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">{t("Signed in as")}</p>
              <p className="mt-1 font-medium">{user.email}</p>
            </Card>
            <Card>
              <NameForm
                key={profile?.name ?? ""}
                initial={profile?.name ?? ""}
                onSave={saveName}
                onSaved={(name) =>
                  setSaved({
                    kind: profile?.name ? "updated" : "welcome",
                    name,
                  })
                }
              />
              {saved?.kind === "updated" && <SavedNote onDone={clearSaved} />}
            </Card>
            <Card>
              <LanguageForm />
            </Card>
            <Button
              variant="secondary"
              className="w-full"
              onClick={async () => {
                await signOut();
                router.push("/");
              }}
            >
              {t("Sign out")}
            </Button>
          </>
        )}
        {(!enabled || (!loading && !user)) && (
          <Card>
            <LanguageForm />
          </Card>
        )}
      </main>
    </Page>
  );
}
