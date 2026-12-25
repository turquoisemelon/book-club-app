-- Books and cover images are shared by everyone, so only the app's server may
-- add them (with the secret key, in app/api/books). Signed-in people can still
-- read them, but no longer write to either one directly.
-- Before running: set SUPABASE_SECRET_KEY in Vercel and deploy the app version
-- that uses it, or adding books stops working.
-- Run once in Supabase: SQL Editor > New query > paste > Run. Safe to re-run.

drop policy if exists "books insertable" on public.books;
drop policy if exists "books updatable" on public.books;
revoke insert, update, delete, truncate on public.books from anon, authenticated;
grant select, insert, update on public.books to service_role;

drop policy if exists "add book covers" on storage.objects;
