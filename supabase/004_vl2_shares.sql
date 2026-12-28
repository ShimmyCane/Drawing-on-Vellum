-- Drawing on Vellum: links that show a copy of a project to someone who is not signed in. Architecture project.
-- Needs 003_vl2.sql (platform_is_owner(), table_index, app_table_registry). Re-runnable.
--
-- The table is owner only, like every vl2_ table: a visitor can neither read nor list it, and nothing about the bucket
-- changes. The visitor asks the function supabase/functions/vl2-share with the link's token. The function (with the
-- service key, which lives only there) calls vl2_share_open, which counts the visit and gives the one file of that link.
create table if not exists public.vl2_shares (
  id text primary key,
  token text not null unique check (length(token) >= 40),
  project_id text not null,
  name text not null default '',
  label text not null default '' check (length(label) <= 80),
  path text not null check (path like 'shares/%'),
  bytes bigint not null default 0,
  opens integer not null default 0,
  last_opened_at timestamptz,
  acknowledged_at timestamptz not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.vl2_shares enable row level security;
revoke all on public.vl2_shares from anon;
revoke delete, truncate on public.vl2_shares from authenticated;
drop policy if exists "vl2 owner only" on public.vl2_shares;
create policy "vl2 owner only" on public.vl2_shares for all to authenticated
  using ((select public.platform_is_owner())) with check ((select public.platform_is_owner()));
create index if not exists vl2_shares_project_idx on public.vl2_shares (project_id, created_at);

-- One visit: counted, and the file's place given, only while the link is live.
create or replace function public.vl2_share_open(p_token text) returns table (path text, name text)
language sql security definer set search_path = '' as $$
  update public.vl2_shares s set opens = s.opens + 1, last_opened_at = now()
  where s.token = p_token and s.revoked_at is null
  returning s.path, s.name;
$$;
revoke execute on function public.vl2_share_open(text) from public, anon, authenticated;
grant execute on function public.vl2_share_open(text) to service_role;

insert into public.table_index (table_name, project, purpose) values
  ('vl2_shares', 'Drawing on Vellum', '2.1.0: share links: token, file, how often opened, revoked')
on conflict (table_name) do update set project = excluded.project, purpose = excluded.purpose;
insert into public.app_table_registry (app, object_name, object_type, access, description, repo)
select 'drawing-on-vellum', table_name, 'table', 'owner', 'Drawing on Vellum (03 Projects/Drawing on Vellum): ' || purpose, 'ShimmyCane/Index'
from public.table_index where table_name = 'vl2_shares'
on conflict (app, object_name) do nothing;
