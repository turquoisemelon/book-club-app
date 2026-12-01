-- Co-hosts (issue #38): any host can make a member a host, or take it back,
-- their own included. The role rules themselves already exist (only hosts
-- change roles, see 0002_clubs.sql). This adds the one missing rule: a club
-- always keeps at least one host.

create or replace function public.keep_one_host()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if old.role = 'host' and new.role is distinct from 'host' then
    -- Lock the club so two hosts removing each other at the same moment
    -- can't both succeed and leave nobody in charge.
    perform 1 from public.clubs where id = old.club_id for update;
    if not exists (
      select 1 from public.club_members
       where club_id = old.club_id and role = 'host' and user_id <> old.user_id
    ) then
      raise exception 'A club needs at least one host. Make someone else a host first.';
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists member_keep_one_host on public.club_members;
create trigger member_keep_one_host before update of role on public.club_members
  for each row execute function public.keep_one_host();
