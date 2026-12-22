-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1463-export-whole-row.sql — DOWNLOAD MY DATA READS THE WHOLE ROW, WHATEVER THE TABLE'S COLUMNS ARE CALLED
--
-- STATUS: supabase/migration-notes/1463-export-whole-row.sql.json (STAGED until the Coordinator applies it).
-- ORDER: after 1322-account-privacy.sql (the body this patches). Was 1457; renumbered to 1463 on lane/v0336, past 1457-market-wanted and the set's 1462.
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- WHAT: hr_account_export answered 400 "cannot delete from scalar" for every account that has stood in town (live, 2026-12-21). Its
-- per-table read aliases the row `x`, and town_positions (and hr_town_stands) have a column named x: Postgres reads `to_jsonb(x)` as
-- that smallint column, not the row. The read now says `x.*`, which is always the row (a column cannot be followed by .*), so no table's
-- column names can capture it. The failed downloads rolled back with their count, so nobody lost one of their three.
-- SECURITY: no new verb, argument, grant or table. Same rows, same strip list, same scrub, same caps.
-- REVERSIBLE: put `to_jsonb(x)` back.
-- ════════════════════════════════════════════════════════════════════════

do $mig$
declare
  c_old constant text := 'public.hr_account_export_scrub(to_jsonb(x) - $2, $1)';
  c_new constant text := 'public.hr_account_export_scrub(to_jsonb(x.*) - $2, $1)';
  c_tag constant text := $t$  -- EXPORT-WHOLE-ROW (1463-export-whole-row.sql): `x.*` is the row even where the table has a column named x (town_positions)
  v_uid uuid := auth.uid();$t$;
  c_anchor constant text := '  v_uid uuid := auth.uid();';
  v_def text;
begin
  if to_regprocedure('public.hr_account_export()') is null then raise exception 'PRECONDITION: apply 1322-account-privacy.sql first'; end if;
  v_def := replace(pg_get_functiondef('public.hr_account_export()'::regprocedure), chr(13), '');
  if strpos(v_def, 'EXPORT-WHOLE-ROW') > 0 then return; end if;
  if (length(v_def) - length(replace(v_def, c_old, ''))) <> length(c_old)
     or (length(v_def) - length(replace(v_def, c_anchor, ''))) <> length(c_anchor) then
    raise exception 'PIN: hr_account_export no longer holds the two lines this file moves; re-derive'; end if;
  execute replace(replace(v_def, c_old, c_new), c_anchor, c_tag);
end $mig$;

-- §4 SELF-CHECK: an account standing in town downloads its data, rolled back
do $chk$
declare
  v_u uuid := gen_random_uuid(); v_map text; b jsonb;
begin
  select m.map_id into v_map from public.hr_town_maps m order by m.map_id limit 1;
  if v_map is null then raise exception 'export-whole-row §4: no town map to stand on'; end if;
  begin
    insert into auth.users (id, email) values (v_u, 'export-whole-row@invalid.test');
    insert into public.town_positions (user_id, slot, map_id, x, y, gx, gy, dir) values (v_u, 0, v_map, 7, 9, 1, 2, 's');
    perform set_config('request.jwt.claim.sub', v_u::text, true),
            set_config('request.jwt.claims', jsonb_build_object('sub', v_u, 'role', 'authenticated')::text, true);
    b := public.hr_account_export();
    if b ->> 'ok' <> 'true' then raise exception 'export-whole-row §4: an account standing in town was answered %', b; end if;
    if b #>> '{tables,town_positions,0,x}' <> '7' or b #>> '{tables,town_positions,0,y}' <> '9' or b #> '{tables,town_positions,0}' ? 'user_id' then
      raise exception 'export-whole-row §4: the town row came out as %', b #> '{tables,town_positions}'; end if;
    raise exception using errcode = 'HR9A9', message = '1457-export-whole-row §4 complete - rolling back';
  exception when sqlstate 'HR9A9' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claims', '', true);
  if exists (select 1 from auth.users where id = v_u) then raise exception 'export-whole-row §4: the probe leaked a row'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice '1457-export-whole-row: all green';
end $chk$;
