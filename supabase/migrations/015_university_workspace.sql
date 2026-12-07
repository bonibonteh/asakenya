-- ============================================================================
-- ASA Kenya - Migration 015: University Representative workspace
-- Run AFTER 013 (uses exec_position()/exec_chapter()). Safe to re-run. Nothing is deleted.
--
-- Reuses the EXISTING events and opportunities tables and their review workflow
-- (representatives submit as 'pending', only administrators publish). Adds:
--   1. rep_scope_guard: a University Representative's events/opportunities are always stamped with
--      THEIR OWN university (the browser cannot choose another); events need a poster to be submitted.
--   2. opportunities.university (public column) so the public site can show and filter by university.
--   3. gallery_photos + public bucket gallery-photos: reps upload for their own university as
--      'pending'; only administrators approve; the public sees approved photos only.
-- University reports stay in chapter_reports (013): executive-only, never public.
-- ============================================================================
begin;

alter table public.opportunities add column if not exists university text;
alter table public.opportunities drop constraint if exists opportunities_university_check;
alter table public.opportunities add constraint opportunities_university_check
  check (university is null or university in ('ASA TUK','ASA KU','ASA JKUAT','ASA UoN','ASA TUM'));
grant select (university) on public.opportunities to anon;

create or replace function public.rep_scope_guard()
returns trigger language plpgsql set search_path = ''
as $$
declare ch text;
begin
  if auth.uid() is null or public.is_admin() then return new; end if;
  if public.exec_position() = 'University Representative' then
    ch := public.exec_chapter();
    if tg_table_name = 'events' then
      new.association := ch;
      if new.status = 'pending' and nullif(btrim(coalesce(new.image_url, '')), '') is null then
        raise exception 'A poster or image is required to submit an event.' using errcode = 'P0001';
      end if;
    else
      new.university := ch;
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists events_rep_scope_trg on public.events;
create trigger events_rep_scope_trg before insert or update on public.events for each row execute function public.rep_scope_guard();
drop trigger if exists opportunities_rep_scope_trg on public.opportunities;
create trigger opportunities_rep_scope_trg before insert or update on public.opportunities for each row execute function public.rep_scope_guard();

-- ---------------------------------------------------------------------------
-- GALLERY
-- ---------------------------------------------------------------------------
create table if not exists public.gallery_photos (
  id           uuid primary key default gen_random_uuid(),
  chapter      text not null check (chapter in ('ASA TUK','ASA KU','ASA JKUAT','ASA UoN','ASA TUM')),
  category     text not null check (category in ('University event','Student exhibition','Workshop','Site visit','Competition','Community engagement')),
  caption      text check (caption is null or char_length(caption) <= 300),
  file_url     text not null check (file_url ~* '^https://[^[:space:]]+$' and char_length(file_url) <= 2000),
  status       text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_by   uuid default auth.uid() references auth.users (id) on delete set null,
  reviewed_by  uuid references auth.users (id) on delete set null,
  published_at timestamptz,
  created_at   timestamptz not null default now()
);
create index if not exists gallery_status_idx on public.gallery_photos (status, published_at desc);

create or replace function public.gallery_guard()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.created_at := now(); new.reviewed_by := null; new.published_at := null;
    if not public.is_admin() then new.status := 'pending'; end if;
    if new.status = 'approved' then new.published_at := now(); new.reviewed_by := auth.uid(); end if;
  else
    new.id := old.id; new.chapter := old.chapter; new.file_url := old.file_url; new.created_by := old.created_by; new.created_at := old.created_at;
    if new.status is distinct from old.status then
      new.reviewed_by := auth.uid();
      new.published_at := case when new.status = 'approved' then now() else null end;
    else
      new.reviewed_by := old.reviewed_by; new.published_at := old.published_at;
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists gallery_guard_trg on public.gallery_photos;
create trigger gallery_guard_trg before insert or update on public.gallery_photos for each row execute function public.gallery_guard();

alter table public.gallery_photos enable row level security;
revoke all on public.gallery_photos from anon, authenticated;
grant select (id, chapter, category, caption, file_url, status, published_at, created_at) on public.gallery_photos to anon;
grant select, delete on public.gallery_photos to authenticated;
grant insert (chapter, category, caption, file_url, created_by, status) on public.gallery_photos to authenticated;
grant update (status, caption) on public.gallery_photos to authenticated;

drop policy if exists gp_public_read on public.gallery_photos; drop policy if exists gp_own_read on public.gallery_photos;
drop policy if exists gp_admin_read on public.gallery_photos; drop policy if exists gp_rep_insert on public.gallery_photos;
drop policy if exists gp_admin_insert on public.gallery_photos; drop policy if exists gp_admin_update on public.gallery_photos;
drop policy if exists gp_rep_delete on public.gallery_photos; drop policy if exists gp_admin_delete on public.gallery_photos;
create policy gp_public_read on public.gallery_photos for select to anon, authenticated using (status = 'approved');
create policy gp_own_read    on public.gallery_photos for select to authenticated using (created_by = (select auth.uid()));
create policy gp_admin_read  on public.gallery_photos for select to authenticated using ((select public.is_admin()));
create policy gp_rep_insert  on public.gallery_photos for insert to authenticated
  with check ((select public.exec_position()) = 'University Representative' and chapter = (select public.exec_chapter()) and created_by = (select auth.uid()) and status = 'pending');
create policy gp_admin_insert on public.gallery_photos for insert to authenticated with check ((select public.is_admin()) and created_by = (select auth.uid()));
create policy gp_admin_update on public.gallery_photos for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy gp_rep_delete  on public.gallery_photos for delete to authenticated using (created_by = (select auth.uid()) and status = 'pending');
create policy gp_admin_delete on public.gallery_photos for delete to authenticated using ((select public.is_admin()));

-- public bucket (published photos must load for visitors); files live under <uploader-id>/<random>
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('gallery-photos', 'gallery-photos', true, 10485760, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists "gallery upload" on storage.objects; drop policy if exists "gallery delete" on storage.objects;
create policy "gallery upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'gallery-photos' and (storage.foldername(name))[1] = (select auth.uid())::text
              and ((select public.is_admin()) or (select public.exec_position()) = 'University Representative'));
create policy "gallery delete" on storage.objects for delete to authenticated
  using (bucket_id = 'gallery-photos' and ((select public.is_admin()) or (storage.foldername(name))[1] = (select auth.uid())::text));

commit;
