-- ════════════════════════════════════════════════════════════════════════
-- 2980-hunt-again-worn-bar.sql: A LONE HERO'S HUNT AGAIN GOES ON THE LOADOUT IN USE
--
-- STAGED, NOT APPLIED. After 1912-party-told-before-bold.sql. Applied as ONE transaction by the apply tool; never begin/commit here.
-- Tyler 2026-12-25: "i keep changing my weapon over to scythe and when i enter hasks hunt it switches me back to hammer". The page's Start and Carry On
--   were the client's (a47b3ddb4b). hr_hunt_restart opened the new hunt on the ended hunt's action set, so a hero that had changed loadout since
--   fought with the new weapon and the old one's Action Bar.
-- WHAT: the restart names hr_hunt_active_set, the set the hero has in use, as the Clan Boss, the Boss Hall, the Tower and a party's Start do. The ground
--   and the hours stay the ended hunt's. Gear is never touched here, before or after.
-- EXPLOIT SURFACE: none new: no signature, grant, lock or price moves, and no client value is read; the set is the caller's own row, judged by
--   hr_hunt_enter_check as before. COST: one primary-key read a press.
-- REVERSIBLE: the same splice the other way round.
-- ════════════════════════════════════════════════════════════════════════

-- ── §1 THE SPLICE: on the body it was written against, or on its own (a second apply) ──
do $splice$
declare
  c_fn constant regprocedure := 'public.hr_hunt_restart(integer,uuid,uuid,text)'::regprocedure;
  v text := replace(pg_get_functiondef(c_fn), chr(13), ''); v_now text;
  c_was constant text := 'v_bag, v_s.preset, v_s.hours_limit)'; c_new constant text := 'v_bag, public.hr_hunt_active_set(v_uid, p_slot), v_s.hours_limit)';
  c_said constant text := E'the whole stack; the ground, Setup and\n  -- hours stay that session''s.';
  c_says constant text := E'the whole stack; the ground and hours stay\n  -- that session''s, the Setup is the one in use now (WORN-BAR, 2980-hunt-again-worn-bar.sql).';
begin
  if position(c_new in v) > 0 and position(c_says in v) > 0 then return; end if;
  if md5(replace((select p.prosrc from pg_proc p where p.oid = c_fn), chr(13), '')) <> 'c89ab40380269518287359c7a3e44823' then
    raise exception 'hunt-again-worn-bar §1: hr_hunt_restart is not the body this was written against (1912): re-derive the splice'; end if;
  v_now := replace(replace(v, c_was, c_new), c_said, c_says);
  if length(v_now) - length(v) <> length(c_new) - length(c_was) + length(c_says) - length(c_said) then
    raise exception 'hunt-again-worn-bar §1: a line to change is not there exactly once'; end if;
  execute v_now;
end $splice$;

-- ── §4 SELF-CHECK, executed and rolled back: Hunt Again after a change of loadout, and with none ──
do $chk$
declare c_u constant uuid := '000000d7-0000-4000-a000-000000002980'; v jsonb; v_last uuid; v_set int; v_use int;
begin
  begin
    insert into auth.users (id) values (c_u) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (c_u, 'hunt-again-worn-bar §4 probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', c_u::text, true);
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', v->>'created', '') <> 'true' then raise exception '§4-harness: hr_create_character refused: %', v; end if;
    update public.player_state set active_kind = 'idle', active_id = null where user_id = c_u and slot = 0;
    for v_use in 0..1 loop
      v := public.hr_hunt_preset_save(0, v_use, 'Probe ' || v_use, gen_random_uuid());
      if v->>'ok' is distinct from 'true' then raise exception '§4-harness: saving loadout % answered %', v_use, v; end if;
    end loop;
    -- the last hunt was on loadout 0; loadout 1 is in use since, then 0 again
    foreach v_use in array array[1, 0] loop
      v := public.hr_hunt_preset_apply(0, 0, gen_random_uuid());
      if v->>'ok' is distinct from 'true' then raise exception '§4-harness: loadout 0 answered %', v; end if;
      v := public.hr_hunt_enter(0, 'mill_cellar', '[]'::jsonb, 0, null, gen_random_uuid());
      if v->>'ok' is distinct from 'true' then raise exception '§4-harness: the enter answered %', v; end if;
      v_last := (v->'session'->>'id')::uuid;
      perform public.hr_hunt_close(v_last, 'left', now(), true);
      update public.hunt_sessions set entered_at = entered_at - interval '1 hour', ended_at = ended_at - interval '30 minutes' where user_id = c_u;
      v := public.hr_hunt_preset_apply(0, v_use, gen_random_uuid());
      if v->>'ok' is distinct from 'true' then raise exception '§4-harness: loadout % answered %', v_use, v; end if;
      v := public.hr_hunt_restart(0, v_last, gen_random_uuid());
      if v->>'ok' is distinct from 'true' then raise exception '§4: Hunt Again answered %', v; end if;
      select h.preset into v_set from public.hunt_sessions h where h.user_id = c_u and h.ended_at is null;
      if v_set is distinct from v_use then raise exception '§4: Hunt Again with loadout % in use hunts on %', v_use, v_set; end if;
      perform public.hr_hunt_close((v->'session'->>'id')::uuid, 'left', now(), true);
      update public.hunt_sessions set entered_at = entered_at - interval '1 hour', ended_at = ended_at - interval '30 minutes' where user_id = c_u;
      delete from public.hr_rate_counters where user_id = c_u;
    end loop;
    raise exception using errcode = 'HR298', message = 'rollback';
  exception when sqlstate 'HR298' then null;
  end;
  perform public.hr_assert_grant_hygiene(true);
end $chk$;
