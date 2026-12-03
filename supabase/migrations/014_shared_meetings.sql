-- ============================================================================
-- ASA Kenya - Migration 014: meetings that are open to everyone with a dashboard login
-- Run AFTER 013. Safe to re-run. Nothing is deleted.
--
-- A meeting can be marked audience = 'everyone'. Then EVERY signed-in staff account (editor or
-- administrator, executive or not) can see its title, category, date, time, venue and join link,
-- and gets reminders for it. Agenda, attendance and attached documents stay executive-only, and
-- visitors (not signed in) and signed-in accounts without a dashboard role still see nothing.
-- Non-executives read it through shared_meetings(), which returns only those safe columns.
-- ============================================================================
begin;

alter table public.meetings
  add column if not exists audience text not null default 'executive'
  check (audience in ('executive', 'everyone'));

create or replace function public.shared_meetings()
returns table (id uuid, title text, category text, meeting_date date, start_time time, end_time time,
               venue text, online_url text, status text)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if auth.uid() is null or not (public.is_staff() or public.is_executive()) then
    raise exception 'A dashboard login is required.' using errcode = '42501';
  end if;
  return query
    select m.id, m.title, m.category, m.meeting_date, m.start_time, m.end_time, m.venue, m.online_url, m.status
      from public.meetings m
     where m.audience = 'everyone' and m.status <> 'cancelled' and m.meeting_date >= current_date - 7
     order by m.meeting_date, m.start_time;
end;
$$;
revoke all on function public.shared_meetings() from public, anon;
grant execute on function public.shared_meetings() to authenticated;

commit;
