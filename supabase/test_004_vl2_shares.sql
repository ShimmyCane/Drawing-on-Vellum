-- Security and rules test for 004_vl2_shares.sql. Run it after 004 in one go; it ends in an error on purpose, so nothing
-- stays. "PASSED" in the message means every check held.
do $$
declare owner_id uuid; n int; tok text := repeat('t', 43); bad text := '';
begin
  select user_id into owner_id from public.platform_owners limit 1;
  if owner_id is null then raise exception 'no owner set'; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', owner_id, 'role', 'authenticated')::text, true);
  set local role authenticated;
  insert into public.vl2_shares (id, token, project_id, path, acknowledged_at) values ('test-l', tok, 'test-p', 'shares/test.vellum', now());
  begin delete from public.vl2_shares where id = 'test-l'; bad := bad || ' owner-deleted'; exception when insufficient_privilege then null; end;
  begin perform public.vl2_share_open(tok); bad := bad || ' owner-ran-open'; exception when insufficient_privilege then null; end;
  perform set_config('request.jwt.claims', json_build_object('sub', gen_random_uuid(), 'role', 'authenticated')::text, true);
  select count(*) into n from public.vl2_shares; if n <> 0 then bad := bad || ' stranger-reads'; end if;
  update public.vl2_shares set revoked_at = null where id = 'test-l'; get diagnostics n = row_count; if n <> 0 then bad := bad || ' stranger-wrote'; end if;
  reset role; set local role anon;
  begin select count(*) into n from public.vl2_shares; bad := bad || ' anon-reads'; exception when insufficient_privilege then null; end;
  begin perform public.vl2_share_open(tok); bad := bad || ' anon-ran-open'; exception when insufficient_privilege then null; end;
  reset role; set local role service_role;
  select count(*) into n from public.vl2_share_open(tok); if n <> 1 then bad := bad || ' live-link-refused'; end if;
  select count(*) into n from public.vl2_share_open(repeat('x', 43)); if n <> 0 then bad := bad || ' wrong-token-opened'; end if;
  reset role;
  select opens into n from public.vl2_shares where id = 'test-l'; if n <> 1 then bad := bad || ' not-counted'; end if;
  update public.vl2_shares set revoked_at = now() where id = 'test-l';
  set local role service_role;
  select count(*) into n from public.vl2_share_open(tok); if n <> 0 then bad := bad || ' revoked-link-opened'; end if;
  reset role;
  if bad <> '' then raise exception 'FAILED:%', bad; end if;
  raise exception 'PASSED (rolled back)';
end $$;
