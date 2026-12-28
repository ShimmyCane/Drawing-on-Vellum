-- Drawing on Vellum: who last changed each project: when, from which device, and from which address. Read by
-- Projects > About. Architecture project (xabgankckrcuhcgdolrg). Needs public.platform_is_owner() and 003_vl2.sql.
-- One row for each project, owner only. The address is read here from the request, never sent by the app. Re-runnable.

create table if not exists public.vl2_edits (
  project_id text primary key,
  at timestamptz not null default now(),
  device text not null default '' check (length(device) <= 60),
  kind text not null default '' check (length(kind) <= 60),
  ip text not null default '' check (length(ip) <= 60)
);
alter table public.vl2_edits enable row level security;
drop policy if exists "vl2 owner only" on public.vl2_edits;
create policy "vl2 owner only" on public.vl2_edits for all to authenticated
  using (public.platform_is_owner()) with check (public.platform_is_owner());
revoke all on public.vl2_edits from anon;
revoke delete, truncate on public.vl2_edits from authenticated;

-- Marks the projects just sent. Runs as the caller, so the policy above still decides.
create or replace function public.vl2_touch(p_projects text[], p_device text, p_kind text) returns void
language sql security invoker set search_path = '' as $$
  insert into public.vl2_edits (project_id, at, device, kind, ip)
  select distinct p, now(), left(coalesce(p_device, ''), 60), left(coalesce(p_kind, ''), 60),
    left(btrim(split_part(coalesce(nullif(current_setting('request.headers', true), '')::json ->> 'x-forwarded-for', ''), ',', 1)), 60)
  from unnest(p_projects) as p
  on conflict (project_id) do update set at = excluded.at, device = excluded.device, kind = excluded.kind, ip = excluded.ip;
$$;
revoke execute on function public.vl2_touch(text[], text, text) from public, anon;
grant execute on function public.vl2_touch(text[], text, text) to authenticated;
