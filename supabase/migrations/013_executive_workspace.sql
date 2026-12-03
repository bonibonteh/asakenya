-- ============================================================================
-- ASA Kenya - Migration 013: executive workspace (Phase 2)
--   executive_members, meetings, meeting_attendance, tasks, documents (+ private bucket),
--   chapter_reports, initiatives.
-- Run AFTER 001 (uses is_admin()). Safe to re-run. Nothing is deleted.
--
-- ACCESS MODEL: "executive only".
--   * Only an ADMINISTRATOR can make someone an executive and set their position/chapter
--     (assign_executive). People cannot assign or change their own position.
--   * Everything below is readable only by executives and administrators. Visitors and
--     ordinary signed-in accounts get nothing.
--   * Members manage their own items; administrators can manage everything.
-- No secret keys are used anywhere; the website only uses the publishable key.
-- ============================================================================
begin;

-- ---------------------------------------------------------------------------
-- 1. EXECUTIVE MEMBERS (assigned by administrators only)
-- ---------------------------------------------------------------------------
create table if not exists public.executive_members (
  user_id     uuid primary key references auth.users (id) on delete cascade,
  position    text not null check (position in ('President','Vice President','Secretary General','Deputy Secretary General','Treasurer','PR Officer','Social Media Strategist','Events Organizer','University Representative')),
  chapter     text check (chapter is null or chapter in ('ASA TUK','ASA KU','ASA JKUAT','ASA UoN','ASA TUM')),
  assigned_by uuid references auth.users (id) on delete set null,
  created_at  timestamptz not null default now(),
  constraint executive_rep_chapter_ck check (position <> 'University Representative' or chapter is not null)
);
alter table public.executive_members enable row level security;
revoke all on public.executive_members from anon, authenticated;
grant select on public.executive_members to authenticated;
drop policy if exists em_read_own   on public.executive_members;
drop policy if exists em_admin_read on public.executive_members;
create policy em_read_own   on public.executive_members for select to authenticated using (user_id = (select auth.uid()));
create policy em_admin_read on public.executive_members for select to authenticated using ((select public.is_admin()));
-- Deliberately no insert/update/delete policy or grant: only the functions below can change it.

create or replace function public.is_executive()
returns boolean language sql stable security definer set search_path = ''
as $$ select public.is_admin() or exists (select 1 from public.executive_members where user_id = auth.uid()); $$;
create or replace function public.exec_position()
returns text language sql stable security definer set search_path = ''
as $$ select m.position from public.executive_members m where m.user_id = auth.uid(); $$;
create or replace function public.exec_chapter()
returns text language sql stable security definer set search_path = ''
as $$ select m.chapter from public.executive_members m where m.user_id = auth.uid(); $$;
create or replace function public.is_executive_user(p_user uuid)
returns boolean language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.executive_members where user_id = p_user) or exists (select 1 from public.staff_roles where user_id = p_user and role = 'admin'); $$;
revoke all on function public.is_executive(), public.exec_position(), public.exec_chapter(), public.is_executive_user(uuid) from public, anon;
grant execute on function public.is_executive(), public.exec_position(), public.exec_chapter(), public.is_executive_user(uuid) to authenticated;

-- Administrators assign a position by the person's account email. The person must already have
-- registered. They also get the 'editor' dashboard role if they have none (nothing is downgraded).
create or replace function public.assign_executive(p_email text, p_position text, p_chapter text default null)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare uid uuid;
begin
  if auth.uid() is null or not public.is_admin() then raise exception 'Only administrators can assign positions.' using errcode = '42501'; end if;
  select id into uid from auth.users where lower(email) = lower(btrim(p_email));
  if uid is null then raise exception 'No account with that email. Ask the person to register first.' using errcode = 'P0002'; end if;
  insert into public.executive_members (user_id, position, chapter, assigned_by)
  values (uid, p_position, nullif(btrim(p_chapter), ''), auth.uid())
  on conflict (user_id) do update set position = excluded.position, chapter = excluded.chapter, assigned_by = auth.uid();
  insert into public.staff_roles (user_id, role) values (uid, 'editor') on conflict (user_id) do nothing;
  return uid;
end;
$$;
create or replace function public.remove_executive(p_user uuid)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare n integer;
begin
  if auth.uid() is null or not public.is_admin() then raise exception 'Only administrators can remove positions.' using errcode = '42501'; end if;
  delete from public.executive_members where user_id = p_user;
  get diagnostics n = row_count;
  return n > 0;
end;
$$;
-- Administrators see emails; everyone else in the executive sees names only.
create or replace function public.executive_directory()
returns table (user_id uuid, full_name text, role_title text, chapter_name text, email text)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_executive() then raise exception 'Executives only.' using errcode = '42501'; end if;
  return query
    select m.user_id, coalesce(u.raw_user_meta_data ->> 'full_name', u.raw_user_meta_data ->> 'name', split_part(u.email, '@', 1))::text,
           m.position::text, m.chapter::text, case when public.is_admin() then u.email::text else null end
      from public.executive_members m join auth.users u on u.id = m.user_id
     order by 2;
end;
$$;
revoke all on function public.assign_executive(text, text, text), public.remove_executive(uuid), public.executive_directory() from public, anon;
grant execute on function public.assign_executive(text, text, text), public.remove_executive(uuid), public.executive_directory() to authenticated;

-- ---------------------------------------------------------------------------
-- 2. MEETINGS and ATTENDANCE
-- ---------------------------------------------------------------------------
create table if not exists public.meetings (
  id           uuid primary key default gen_random_uuid(),
  title        text not null check (char_length(btrim(title)) between 3 and 200),
  category     text not null default 'Executive' check (category in ('Executive','General','Committee','Chapter','Planning','Other')),
  meeting_date date not null,
  start_time   time,
  end_time     time,
  venue        text check (venue is null or char_length(venue) <= 300),
  online_url   text check (online_url is null or (online_url ~* '^https://[^[:space:]]+$' and char_length(online_url) <= 2000)),
  agenda       text check (agenda is null or char_length(agenda) <= 5000),
  status       text not null default 'scheduled' check (status in ('scheduled','held','cancelled')),
  created_by   uuid default auth.uid() references auth.users (id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint meetings_time_order_ck check (end_time is null or start_time is null or end_time >= start_time)
);
create index if not exists meetings_date_idx on public.meetings (meeting_date);
create table if not exists public.meeting_attendance (
  meeting_id uuid not null references public.meetings (id) on delete cascade,
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  status     text not null check (status in ('attending','maybe','declined')),
  updated_at timestamptz not null default now(),
  primary key (meeting_id, user_id)
);

-- ---------------------------------------------------------------------------
-- 3. TASKS
-- ---------------------------------------------------------------------------
create table if not exists public.tasks (
  id           uuid primary key default gen_random_uuid(),
  title        text not null check (char_length(btrim(title)) between 3 and 200),
  notes        text check (notes is null or char_length(notes) <= 2000),
  due_date     date,
  status       text not null default 'todo' check (status in ('todo','doing','done')),
  assignee     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_by   uuid not null default auth.uid() references auth.users (id) on delete cascade,
  completed_at timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists tasks_assignee_idx on public.tasks (assignee, status);
create or replace function public.tasks_guard()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.created_at := now(); new.updated_at := now();
    new.completed_at := case when new.status = 'done' then now() else null end;
  else
    new.id := old.id; new.created_by := old.created_by; new.created_at := old.created_at; new.updated_at := now();
    new.completed_at := case when new.status = 'done' then coalesce(old.completed_at, now()) else null end;
  end if;
  return new;
end;
$$;
drop trigger if exists tasks_guard_trg on public.tasks;
create trigger tasks_guard_trg before insert or update on public.tasks for each row execute function public.tasks_guard();

-- ---------------------------------------------------------------------------
-- 4. DOCUMENTS (files live in a PRIVATE bucket; opened through short-lived signed links)
-- ---------------------------------------------------------------------------
create table if not exists public.documents (
  id          uuid primary key default gen_random_uuid(),
  title       text not null check (char_length(btrim(title)) between 3 and 200),
  category    text not null default 'Other' check (category in ('Minutes','Agenda','Budget','Report','Policy','Other')),
  meeting_id  uuid references public.meetings (id) on delete set null,
  file_path   text not null check (file_path ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[A-Za-z0-9._-]{1,120}$'),
  file_name   text not null check (char_length(file_name) <= 200),
  file_type   text not null check (file_type in ('application/pdf','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','application/vnd.openxmlformats-officedocument.presentationml.presentation','image/jpeg','image/png','image/webp')),
  file_size   integer not null check (file_size between 1 and 26214400),
  uploaded_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint documents_owner_folder_ck check (split_part(file_path, '/', 1) = uploaded_by::text)
);
create index if not exists documents_meeting_idx on public.documents (meeting_id);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('executive-documents', 'executive-documents', false, 26214400,
        array['application/pdf','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','application/vnd.openxmlformats-officedocument.presentationml.presentation','image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "exec docs upload" on storage.objects;
drop policy if exists "exec docs read"   on storage.objects;
drop policy if exists "exec docs delete" on storage.objects;
create policy "exec docs upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'executive-documents' and (select public.is_executive()) and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "exec docs read" on storage.objects for select to authenticated
  using (bucket_id = 'executive-documents' and (select public.is_executive()));
create policy "exec docs delete" on storage.objects for delete to authenticated
  using (bucket_id = 'executive-documents' and ((select public.is_admin()) or (storage.foldername(name))[1] = (select auth.uid())::text));

-- ---------------------------------------------------------------------------
-- 5. CHAPTER REPORTS and INITIATIVES
-- ---------------------------------------------------------------------------
create table if not exists public.chapter_reports (
  id               uuid primary key default gen_random_uuid(),
  chapter          text not null check (chapter in ('ASA TUK','ASA KU','ASA JKUAT','ASA UoN','ASA TUM')),
  report_month     date not null check (report_month = date_trunc('month', report_month)::date),
  events_held      integer not null default 0 check (events_held between 0 and 1000),
  members_engaged  integer not null default 0 check (members_engaged between 0 and 100000),
  new_members      integer not null default 0 check (new_members between 0 and 100000),
  summary          text not null check (char_length(btrim(summary)) between 10 and 3000),
  challenges       text check (challenges is null or char_length(challenges) <= 2000),
  status           text not null default 'draft' check (status in ('draft','submitted')),
  submitted_by     uuid default auth.uid() references auth.users (id) on delete set null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (chapter, report_month)
);
create table if not exists public.initiatives (
  id          uuid primary key default gen_random_uuid(),
  title       text not null check (char_length(btrim(title)) between 3 and 200),
  kind        text not null check (kind in ('Inter-university collaboration','National initiative')),
  description text not null check (char_length(btrim(description)) between 10 and 3000),
  chapters    text[] not null default '{}' check (cardinality(chapters) <= 6),
  start_date  date,
  end_date    date,
  status      text not null default 'planned' check (status in ('planned','active','completed')),
  link        text check (link is null or (link ~* '^https://[^[:space:]]+$' and char_length(link) <= 2000)),
  created_by  uuid default auth.uid() references auth.users (id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint initiatives_dates_ck check (end_date is null or start_date is null or end_date >= start_date)
);

-- shared guard on the simpler tables
create or replace function public.exec_guard_by()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then new.created_at := now(); new.updated_at := now();
  else new.id := old.id; new.created_at := old.created_at; new.updated_at := now(); end if;
  return new;
end;
$$;
create or replace function public.owner_guard()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    if tg_table_name = 'meetings'         then new.created_by   := old.created_by;   end if;
    if tg_table_name = 'initiatives'      then new.created_by   := old.created_by;   end if;
    if tg_table_name = 'chapter_reports'  then new.submitted_by := old.submitted_by; new.chapter := old.chapter; new.report_month := old.report_month; end if;
    if tg_table_name = 'documents'        then new.uploaded_by  := old.uploaded_by; new.file_path := old.file_path; end if;
  end if;
  return new;
end;
$$;
drop trigger if exists meetings_guard_trg on public.meetings;
create trigger meetings_guard_trg before insert or update on public.meetings for each row execute function public.exec_guard_by();
drop trigger if exists meetings_owner_trg on public.meetings;
create trigger meetings_owner_trg before update on public.meetings for each row execute function public.owner_guard();
drop trigger if exists documents_guard_trg on public.documents;
create trigger documents_guard_trg before insert or update on public.documents for each row execute function public.exec_guard_by();
drop trigger if exists documents_owner_trg on public.documents;
create trigger documents_owner_trg before update on public.documents for each row execute function public.owner_guard();
drop trigger if exists reports_guard_trg on public.chapter_reports;
create trigger reports_guard_trg before insert or update on public.chapter_reports for each row execute function public.exec_guard_by();
drop trigger if exists reports_owner_trg on public.chapter_reports;
create trigger reports_owner_trg before update on public.chapter_reports for each row execute function public.owner_guard();
drop trigger if exists initiatives_guard_trg on public.initiatives;
create trigger initiatives_guard_trg before insert or update on public.initiatives for each row execute function public.exec_guard_by();
drop trigger if exists initiatives_owner_trg on public.initiatives;
create trigger initiatives_owner_trg before update on public.initiatives for each row execute function public.owner_guard();

-- ---------------------------------------------------------------------------
-- 6. ROW LEVEL SECURITY
-- ---------------------------------------------------------------------------
alter table public.meetings enable row level security;
alter table public.meeting_attendance enable row level security;
alter table public.tasks enable row level security;
alter table public.documents enable row level security;
alter table public.chapter_reports enable row level security;
alter table public.initiatives enable row level security;
revoke all on public.meetings, public.meeting_attendance, public.tasks, public.documents, public.chapter_reports, public.initiatives from anon, authenticated;
grant select, insert, update, delete on public.meetings, public.meeting_attendance, public.tasks, public.documents, public.chapter_reports, public.initiatives to authenticated;

drop policy if exists mt_read on public.meetings; drop policy if exists mt_insert on public.meetings; drop policy if exists mt_update on public.meetings; drop policy if exists mt_delete on public.meetings;
create policy mt_read   on public.meetings for select to authenticated using ((select public.is_executive()));
create policy mt_insert on public.meetings for insert to authenticated with check ((select public.is_executive()) and created_by = (select auth.uid()));
create policy mt_update on public.meetings for update to authenticated
  using ((select public.is_executive()) and (created_by = (select auth.uid()) or (select public.is_admin())))
  with check ((select public.is_executive()) and (created_by = (select auth.uid()) or (select public.is_admin())));
create policy mt_delete on public.meetings for delete to authenticated using ((select public.is_executive()) and (created_by = (select auth.uid()) or (select public.is_admin())));

drop policy if exists ma_read on public.meeting_attendance; drop policy if exists ma_insert on public.meeting_attendance; drop policy if exists ma_update on public.meeting_attendance; drop policy if exists ma_delete on public.meeting_attendance;
create policy ma_read   on public.meeting_attendance for select to authenticated using ((select public.is_executive()));
create policy ma_insert on public.meeting_attendance for insert to authenticated with check ((select public.is_executive()) and user_id = (select auth.uid()));
create policy ma_update on public.meeting_attendance for update to authenticated using (user_id = (select auth.uid()) and (select public.is_executive())) with check (user_id = (select auth.uid()));
create policy ma_delete on public.meeting_attendance for delete to authenticated using (user_id = (select auth.uid()));

drop policy if exists tk_read on public.tasks; drop policy if exists tk_insert on public.tasks; drop policy if exists tk_update on public.tasks; drop policy if exists tk_delete on public.tasks;
create policy tk_read on public.tasks for select to authenticated
  using ((select public.is_executive()) and (assignee = (select auth.uid()) or created_by = (select auth.uid()) or (select public.is_admin())));
create policy tk_insert on public.tasks for insert to authenticated
  with check ((select public.is_executive()) and created_by = (select auth.uid()) and (assignee = (select auth.uid()) or (select public.is_executive_user(assignee))));
create policy tk_update on public.tasks for update to authenticated
  using ((select public.is_executive()) and (assignee = (select auth.uid()) or created_by = (select auth.uid()) or (select public.is_admin())))
  with check ((select public.is_executive_user(assignee)));
create policy tk_delete on public.tasks for delete to authenticated
  using ((select public.is_executive()) and (created_by = (select auth.uid()) or (select public.is_admin())));

drop policy if exists dc_read on public.documents; drop policy if exists dc_insert on public.documents; drop policy if exists dc_update on public.documents; drop policy if exists dc_delete on public.documents;
create policy dc_read   on public.documents for select to authenticated using ((select public.is_executive()));
create policy dc_insert on public.documents for insert to authenticated with check ((select public.is_executive()) and uploaded_by = (select auth.uid()));
create policy dc_update on public.documents for update to authenticated
  using ((select public.is_executive()) and (uploaded_by = (select auth.uid()) or (select public.is_admin())))
  with check ((select public.is_executive()));
create policy dc_delete on public.documents for delete to authenticated using ((select public.is_executive()) and (uploaded_by = (select auth.uid()) or (select public.is_admin())));

drop policy if exists cr_read on public.chapter_reports; drop policy if exists cr_insert on public.chapter_reports; drop policy if exists cr_update on public.chapter_reports; drop policy if exists cr_delete on public.chapter_reports;
create policy cr_read on public.chapter_reports for select to authenticated using ((select public.is_executive()));
create policy cr_insert on public.chapter_reports for insert to authenticated
  with check (submitted_by = (select auth.uid()) and ((select public.is_admin()) or ((select public.exec_position()) = 'University Representative' and (select public.exec_chapter()) = chapter)));
create policy cr_update on public.chapter_reports for update to authenticated
  using ((select public.is_admin()) or ((select public.exec_position()) = 'University Representative' and (select public.exec_chapter()) = chapter))
  with check ((select public.is_admin()) or ((select public.exec_position()) = 'University Representative' and (select public.exec_chapter()) = chapter));
create policy cr_delete on public.chapter_reports for delete to authenticated using ((select public.is_admin()));

drop policy if exists in_read on public.initiatives; drop policy if exists in_write on public.initiatives;
create policy in_read on public.initiatives for select to authenticated using ((select public.is_executive()));
create policy in_write on public.initiatives for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()) and created_by = (select auth.uid()));

commit;
