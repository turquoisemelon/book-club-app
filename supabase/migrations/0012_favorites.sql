-- Books people mark with a heart. Private: only you see your favorites.
-- Run once in Supabase: SQL Editor > New query > paste > Run. Safe to re-run.

create table if not exists public.favorites (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  book_id bigint not null references public.books (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, book_id)
);

alter table public.favorites enable row level security;
grant select, insert, delete on public.favorites to authenticated;

drop policy if exists "see own favorites" on public.favorites;
create policy "see own favorites" on public.favorites for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "add own favorites" on public.favorites;
create policy "add own favorites" on public.favorites for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists "remove own favorites" on public.favorites;
create policy "remove own favorites" on public.favorites for delete to authenticated using (user_id = (select auth.uid()));
