# Book Club

A web app for phones and desktops for running small book clubs, with an AI co-host that drafts the busywork for the host to approve.

This is the **clickable prototype**: every screen of the host flow works, using sample data saved in the browser's localStorage. There is no backend yet, and the co-host writes its drafts from templates instead of calling Claude.

## What you can try

- Start a club and share a one-tap invite link (`/join/<club>`)
- Vote in a book poll, add books from a live Google Books search (needs `GOOGLE_BOOKS_API_KEY`, see `.env.example`), close the poll
- Mark reading progress and watch spoiler-gated discussion topics unlock
- Schedule meetups, RSVP, add to calendar
- Co-host inbox: discussion questions, reminders, next-book shortlist, recaps; approve, edit or discard
- Directory of local clubs that are open to new members
- Goodreads CSV import (parsed in the browser)

"Prototype controls" on the home screen switch between host and member view and reset the sample data.

## Run it

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Sign in locally

Without Supabase settings, the app saves everything in the browser and sign-in is off. To use accounts, run Supabase on your machine. You need [Docker](https://docs.docker.com/get-docker/) running and the [Supabase CLI](https://supabase.com/docs/guides/local-development/cli/getting-started) (`brew install supabase/tap/supabase`).

1. Start Supabase and print its keys. The first start also creates the database tables.

   ```bash
   supabase start
   supabase status -o env
   ```

2. Create `.env.local` with the `PUBLISHABLE_KEY` from that output:

   ```bash
   NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<PUBLISHABLE_KEY>
   ```

3. Run `npm run dev`, or restart it if it's already running.
4. Open http://localhost:3000/sign-in and enter any email address.
5. Open the local inbox at http://127.0.0.1:54324 and click the link in the newest email. Local emails are never sent to real inboxes.

Use `localhost:3000`, not `127.0.0.1:3000`: the sign-in cookie doesn't carry over between them.

`supabase stop` shuts Supabase down and keeps your data. `supabase db reset` wipes the data and re-runs the migrations.

For the hosted project, see [docs/supabase-setup.md](docs/supabase-setup.md).

## Tests

Unit tests run on [Vitest](https://vitest.dev) and need no network, database or `.env` file.

```bash
npm test              # run once
npm run test:watch    # re-run as you edit
```

They live in `tests/`, in folders that mirror `src/`. Tests run in Node by default; ones that need a browser start with `// @vitest-environment jsdom`.

Pull requests to `main` run these tests and the pre-commit checks below (see `.github/workflows/ci.yml`).

## Pre-commit hooks

Linting, type checking, secret scanning and basic file hygiene run on every commit through [pre-commit](https://pre-commit.com). Install it once (`brew install pre-commit` or `pipx install pre-commit`), then:

```bash
pre-commit install
pre-commit run --all-files   # optional: check everything now
```

Commit messages must follow [Conventional Commits](https://www.conventionalcommits.org), e.g. `feat(shelves): add half-star ratings` or `fix: keep RSVP after reload`.

## Stack

Next.js (App Router) + TypeScript + Tailwind. See the tech stack doc for where this is going: Supabase for data and auth, Claude for the co-host, Vercel for hosting.
