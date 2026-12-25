-- Public storage for book cover images copied from Google Books.
-- Run once in Supabase: SQL Editor > New query > paste > Run. Safe to re-run.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('book-covers', 'book-covers', true, 2097152, array['image/jpeg', 'image/png'])
on conflict (id) do update set public = excluded.public,
  file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- The app adds images as the signed-in person. Nobody can replace or delete
-- one, since the same image is shared by everyone who adds that book.
drop policy if exists "add book covers" on storage.objects;
create policy "add book covers" on storage.objects for insert to authenticated
  with check (bucket_id = 'book-covers' and name ~ '^google/[A-Za-z0-9_-]+/(thumbnail|cover)$');
