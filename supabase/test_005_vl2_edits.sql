-- Rules test for 005_vl2_edits.sql. Run it after 005 in one go; it ends in an error on purpose, so nothing stays.
-- "PASSED" in the message means every check held.
do $$
declare owner_id uuid; n int; got text; bad text := '';
begin
  select user_id into owner_id from public.platform_owners limit 1;
  if owner_id is null then raise exception 'no owner set'; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', owner_id, 'role', 'authenticated')::text, true);
  perform set_config('request.headers', '{"x-forwarded-for":"203.0.113.5, 10.0.0.1"}', true);
  set local role authenticated;
  perform public.vl2_touch(array['test-p', 'test-p'], 'Desk', 'Mac, Safari');
  perform public.vl2_touch(array['test-p'], 'Desk 2', 'Mac, Safari');
  select device || '|' || ip into got from public.vl2_edits where project_id = 'test-p';
  if got is distinct from 'Desk 2|203.0.113.5' then bad := bad || ' wrong-row:' || coalesce(got, 'none'); end if;
  begin delete from public.vl2_edits where project_id = 'test-p'; bad := bad || ' owner-deleted'; exception when insufficient_privilege then null; end;
  perform set_config('request.jwt.claims', json_build_object('sub', gen_random_uuid(), 'role', 'authenticated')::text, true);
  select count(*) into n from public.vl2_edits; if n <> 0 then bad := bad || ' stranger-reads'; end if;
  begin perform public.vl2_touch(array['test-q'], 'x', 'x'); bad := bad || ' stranger-wrote'; exception when insufficient_privilege then null; end;
  reset role; set local role anon;
  begin select count(*) into n from public.vl2_edits; bad := bad || ' anon-reads'; exception when insufficient_privilege then null; end;
  begin perform public.vl2_touch(array['test-q'], 'x', 'x'); bad := bad || ' anon-ran-touch'; exception when insufficient_privilege then null; end;
  reset role;
  if bad <> '' then raise exception 'FAILED:%', bad; end if;
  raise exception 'PASSED (rolled back)';
end $$;
