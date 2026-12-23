-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1577-block-reserve-shown.sql — THE GOLD "BLOCKS TO BUY DAILY" KEEPS BACK, SENT TO THE PLAYER (systems audit item 12;
-- owner, 2026-12-22: "Nah fix it all").
--
-- STATUS: supabase/migration-notes/1577-block-reserve-shown.sql.json (STAGED until the Coordinator applies it).
-- PRE-EA SECURITY LIST: none. A read: one more number of the caller's own section. No grant, table, price or purchase moves.
--
-- THE GAP. The standing rule (1071, 1090) buys a block only while the purse keeps reserve_hours of the hero's wage after it. No screen said so:
-- the one player on live who set it had no block bought in days, and no word why.
-- THE CHANGE. `time_blocks.<kind>.reserve` is that amount, by the very expression hr_time_auto_buy and hr_time_auto_party compare with, beside the
-- block's own price. The page can then say what the rule waits for. The rule itself does not move.
-- EDGE: none. REVERSIBLE: restate 1090's hr_time_blocks_view.
-- ════════════════════════════════════════════════════════════════════════

do $mig$
declare v_def text; c_was constant text := 'if q is not null then v := v || jsonb_build_object(k, q); end if;';
  c_now constant text := '-- BLOCK-RESERVE-SHOWN (1577-block-reserve-shown.sql): what the standing rule keeps in the purse after a block, by its own expression
    if q is not null then v := v || jsonb_build_object(k, q || coalesce((select jsonb_build_object(''reserve'',
      ceil(s.reserve_hours_pm::numeric * public.hr_wage(greatest(1, coalesce((q->>''level'')::int, 1))) / 1000)::bigint)
      from public.hr_time_standing s where s.id), ''{}''::jsonb)); end if;';
begin
  if to_regprocedure('public.hr_time_blocks_view(uuid,integer)') is null or to_regclass('public.hr_time_standing') is null then
    raise exception 'PRECONDITION: 1071-work-blocks.sql and 1090-party-hunting-blocks.sql first'; end if;
  v_def := replace(pg_get_functiondef('public.hr_time_blocks_view(uuid,integer)'::regprocedure), chr(13), '');
  if strpos(v_def, c_now) > 0 then return; end if;
  if (length(v_def) - length(replace(v_def, c_was, ''))) / length(c_was) <> 1 then
    raise exception 'ANCHOR: hr_time_blocks_view no longer holds its one line; another file moved it, re-derive'; end if;
  execute replace(v_def, c_was, c_now);
end $mig$;
revoke all on function public.hr_time_blocks_view(uuid, integer) from public, anon, authenticated, service_role;

-- ── SELF-CHECK, rolled back whole: the number the page is sent is the number the rule refuses by ──
do $chk$
declare c_u constant uuid := '000000c0-0000-4000-a000-00000015770a'; v jsonb; v_res bigint; v_raised boolean := false; v_role text;
begin
  foreach v_role in array array['anon', 'authenticated', 'service_role'] loop
    if exists (select 1 from pg_roles where rolname = v_role) and has_function_privilege(v_role, 'public.hr_time_blocks_view(uuid,integer)', 'execute') then
      raise exception 'block-reserve-shown (a): % can execute the view', v_role; end if;
  end loop;
  begin
    insert into auth.users (id) values (c_u) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (c_u, 'block-reserve-shown probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', c_u::text, true);
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'block-reserve-shown harness: no hero: %', v; end if;
    v := public.hr_time_blocks_view(c_u, 0);
    v_res := ceil((select reserve_hours_pm from public.hr_time_standing where id)::numeric * public.hr_wage(public.hr_level_of(c_u, 0)) / 1000)::bigint;
    if v_res is null or v_res <= 0 or (v->'hunt'->>'reserve')::bigint is distinct from v_res or (v->'work'->>'reserve')::bigint is distinct from v_res then
      raise exception 'block-reserve-shown (b): the page is sent % and %, the rule keeps %', v->'hunt'->'reserve', v->'work'->'reserve', v_res; end if;
    raise exception 'HR_PROBE_ROLLBACK';
  exception when others then
    if sqlerrm <> 'HR_PROBE_ROLLBACK' then raise; end if;
    v_raised := true;
  end;
  if not v_raised then raise exception 'block-reserve-shown: the probe did not roll back'; end if;
  perform set_config('request.jwt.claim.sub', '', true);
end $chk$;
