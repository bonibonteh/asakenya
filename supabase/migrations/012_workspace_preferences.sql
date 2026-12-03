-- ============================================================================
-- ASA Kenya - Migration 012: workspace preferences (saved dashboard layout)
-- Run AFTER 001. Safe to re-run. Nothing is deleted.
--
-- One row per signed-in person: light/dark mode, widget layout (order, hidden, sizes, pinned)
-- and a private notes box. A person can read and write ONLY their own row. Visitors have no
-- access. This table holds appearance only: it can never grant or change a role or permission
-- (those live in staff_roles, which this migration does not touch).
-- ============================================================================
begin;

create table if not exists public.workspace_preferences (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  mode       text not null default 'light' check (mode in ('light', 'dark')),
  layout     jsonb not null default '{}'::jsonb
             check (jsonb_typeof(layout) = 'object' and pg_column_size(layout) <= 8192),
  notes      text not null default '' check (char_length(notes) <= 3000),
  updated_at timestamptz not null default now()
);

create or replace function public.workspace_preferences_guard()
returns trigger language plpgsql set search_path = ''
as $$
begin
  new.updated_at := now();
  if tg_op = 'UPDATE' then new.user_id := old.user_id; end if;
  return new;
end;
$$;
drop trigger if exists workspace_preferences_guard_trg on public.workspace_preferences;
create trigger workspace_preferences_guard_trg
  before insert or update on public.workspace_preferences
  for each row execute function public.workspace_preferences_guard();

alter table public.workspace_preferences enable row level security;
revoke all on public.workspace_preferences from anon, authenticated;
grant select, delete on public.workspace_preferences to authenticated;
grant insert (user_id, mode, layout, notes) on public.workspace_preferences to authenticated;
grant update (mode, layout, notes) on public.workspace_preferences to authenticated;

drop policy if exists wp_own_read   on public.workspace_preferences;
drop policy if exists wp_own_insert on public.workspace_preferences;
drop policy if exists wp_own_update on public.workspace_preferences;
drop policy if exists wp_own_delete on public.workspace_preferences;
create policy wp_own_read   on public.workspace_preferences for select to authenticated
  using (user_id = (select auth.uid()));
create policy wp_own_insert on public.workspace_preferences for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy wp_own_update on public.workspace_preferences for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy wp_own_delete on public.workspace_preferences for delete to authenticated
  using (user_id = (select auth.uid()));

commit;
