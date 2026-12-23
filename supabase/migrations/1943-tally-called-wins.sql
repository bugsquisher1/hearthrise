-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1943-tally-called-wins.sql — A BOSS BEATEN THROUGH CALL OUT COUNTS FOR TAMSIN'S TASK
--   (claude/project-thread-ha7qcs, 2026-12-23, for v0.3.42; the owner, on a player's message the same day: a Rat King beaten through
--   Call Out did not move her task, "just an oversight and should be corrected").
--
-- STATUS: supabase/migration-notes/1943-tally-called-wins.sql.json (STAGED until the Coordinator applies it).
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md S-274 (her task pays gold, a piece and on some days a sealed cache).
-- ORDER: after 1555-tally-daily-board.sql. hr_boss_call_step is written whole on 2027-04-24-boss-call-series.sql's image, pinned in §0.
--
-- THE RULE. A won Call Out fight adds one to the task a hero in that fight holds for that boss: the task whose ground is the call's
--   (hr_boss_calls.from_hunt) and whose monster is the boss it copies (boss_id). Every fight of a series, with the game open or closed.
--   His adds, a loss and the time limit add nothing. Nothing else a call pays or refuses moves: no XP, no coin, no Bestiary kill.
-- WHY HERE. hr_boss_call_step is the one place a win is proved from its window's own kill and counted (call_won + 1, held at or under the
--   fights paid by hunt_sessions_call_ck). The task moves in the same statement block, so it moves once a win, never without a paid fight,
--   and a refused settle takes both back.
-- WHEN IT WAS TAKEN. As hr_tally_count has it: a task taken before this hunt always counts, one taken during it (taken_in) only for a win after
--   the take. The instant he fell is the window's end on the session, never the clock of the settle, which runs seconds later.
-- PAY is where it was: hr_tally_claim, when the hunt has ended, inside the day's three.
-- COST. One update by key on a won fight. Nothing on any other settle.
-- EDGE: none. CLIENT: either order (an older page shows the count and calls the task "not here" while the fight runs).
-- REVERSIBLE: restate hr_boss_call_step from 2027-04-24-boss-call-series.sql §2, then drop hr_tally_called_win.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 THE PIN ───────────────────────────────────────────────────────────────
do $mig$
declare v_md5 text;
begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'hero_tally_tasks' and column_name = 'taken_in') then
    raise exception 'PRECONDITION: apply 1555-tally-daily-board.sql first'; end if;
  if (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'hr_boss_calls' and column_name in ('from_hunt', 'boss_id')) <> 2 then
    raise exception 'PRECONDITION: hr_boss_calls names no ground or no boss'; end if;
  select md5(replace(p.prosrc, chr(13), '')) into v_md5 from pg_proc p where p.oid = to_regprocedure('public.hr_boss_call_step(uuid,integer,uuid,jsonb,jsonb)');
  if v_md5 is null or v_md5 not in ('48a24dc0368e0809e7818c9490c499d1', 'b7d3efdf9bfe0e870e056009f57a479b') then
    raise exception 'PIN: hr_boss_call_step is neither 2027-04-24''s image nor this file''s (md5 %): another file moved it; re-derive §2', v_md5; end if;
end $mig$;

-- ── §1 THE TASK'S HALF ───────────────────────────────────────────────────────
-- One won fight of call p_call, for one hero: its open task on that boss, unless it was taken in this session after he fell. Answers how many tasks moved (0 or 1:
-- hr_tally_tasks holds one task a monster on a ground, and a hero holds a task once).
create or replace function public.hr_tally_called_win(p_user uuid, p_slot integer, p_session uuid, p_call text, p_at timestamptz)
returns integer language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_n integer;
begin
  -- TALLY-CALLED (1943-tally-called-wins.sql)
  update public.hero_tally_tasks t
     set kills = t.kills + 1, done_at = case when t.kills + 1 >= t.target then now() end
    from public.hr_boss_calls b join public.hr_tally_tasks c on c.hunt_id = b.from_hunt and c.monster_id = b.boss_id
   where b.call_id = p_call and t.user_id = p_user and t.slot = p_slot and t.task_id = c.task_id
     and t.done_at is null and (t.taken_in is distinct from p_session or t.taken_at <= p_at);
  get diagnostics v_n = row_count;
  return v_n;
end $fn$;

-- ── §2 THE WIN ───────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.hr_boss_call_step(p_user uuid, p_slot integer, p_session uuid, p_delta jsonb, p_h jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  v_s public.hunt_sessions%rowtype; v_c public.hr_boss_calls%rowtype; v_plan jsonb; v_won boolean; v_end text; v_held text;
  v_why text; v_at timestamptz; v_g bigint;
begin
  select * into v_s from public.hunt_sessions where id = p_session;
  select * into v_c from public.hr_boss_calls where hunt_id = v_s.hunt_id;
  if not found then return p_h; end if;
  v_end := p_h->>'ended'; v_held := p_h->>'held';
  v_won := exists (select 1 from jsonb_array_elements(case when jsonb_typeof(p_delta->'progress') = 'array' then p_delta->'progress' else '[]'::jsonb end) o
                    where o.value->>'kind' = 'stat' and o.value->>'key' = 'ev:kill_monster:' || v_c.monster_id);
  -- THE WIN IS PROVEN FROM THE WINDOW'S OWN KILL, BOTH WAYS: his kill ends the fight in the same settle (`died` for a hero the same swing took),
  -- and a fight that ends `boss_felled` carries his kill. So a win's drops are one fight's, and a fight can't be called won without them.
  if v_won and coalesce(v_held, v_end) is distinct from 'boss_felled' and v_end is distinct from 'died' then
    perform public.hr_reject('called_pays', jsonb_build_object('hunt', v_s.hunt_id, 'what', 'kill_without_end')); end if;
  if coalesce(v_held, v_end) = 'boss_felled' and not v_won then
    perform public.hr_reject('end_not_proven', jsonb_build_object('reason', 'boss_felled')); end if;
  -- EVERY WIN IS A PAID FIGHT'S: counted here, held by hunt_sessions_call_ck (call_won <= call_fight).
  if v_won and v_s.call_fights is not null then
    update public.hunt_sessions set call_won = call_won + 1 where id = p_session;
    -- TALLY-CALLED (1943-tally-called-wins.sql): the same win is one kill of him on this hero's held task, at the instant he fell.
    perform public.hr_tally_called_win(p_user, p_slot, p_session, v_c.call_id, coalesce(v_s.ended_at, v_s.settled_to));
  end if;
  if v_held is distinct from 'boss_felled' then return p_h; end if;
  v_plan := nullif(current_setting('hr.boss_plan', true), '')::jsonb;
  if v_plan is null or v_s.call_fights is null then perform public.hr_reject('session_moved', jsonb_build_object('why', 'boss_plan')); end if;
  v_at := (v_plan->>'at')::timestamptz;
  if (v_plan->>'next')::boolean then
    -- THE NEXT FIGHT, CHARGED AS IT STARTS, win or lose: this hero's stamina and this hero's fee, the price the server quoted at the press.
    update public.player_state set stamina_ms = stamina_ms - v_s.call_stamina_ms, stamina_at = v_at
     where user_id = p_user and slot = p_slot and stamina_ms >= v_s.call_stamina_ms;
    if not found then perform public.hr_reject('session_moved', jsonb_build_object('why', 'boss_stamina')); end if;
    if v_s.call_fee > 0 then
      v_g := public.hr_purse_move(p_user, -v_s.call_fee, 0);
      if v_g is null then perform public.hr_reject('gold_short', jsonb_build_object('why', 'boss_call', 'fee', v_s.call_fee)); end if;
    else
      v_g := public.hr_purse_of(p_user);
    end if;
    -- A PURCHASE (kind shop; the session in meta, never session_id: a session-stamped row folds into the hunt's own coins).
    insert into public.player_ledger (user_id, slot, kind, intent, gold, meta, purse, gold_kind)
      values (p_user, p_slot, 'shop', 'boss_call:' || v_c.call_id || ':fight', nullif(-v_s.call_fee, 0),
              jsonb_build_object('reason', 'boss_call', 'call', v_c.call_id, 'hunt', v_s.hunt_id, 'fight', v_s.call_fight + 1, 'fights', v_s.call_fights,
                                 'fee', v_s.call_fee, 'stamina_ms', v_s.call_stamina_ms, 'session', p_session),
              v_g, 'shop');
    update public.hunt_sessions
       set call_fight = call_fight + 1, fight_from = v_at, settled_to = v_at, next_swing_at = v_at, version = version + 1
     where id = p_session and call_fight = v_s.call_fight and ended_at is null;
    if not found then perform public.hr_reject('session_moved', jsonb_build_object('why', 'boss_fight')); end if;
    -- (The record of the fight just won is cleared by hr_hunt_apply_instance once every member has landed: this member's own tally write,
    -- which carries that record, runs after this step.)
    return (p_h - 'held') || jsonb_build_object('fight', jsonb_build_object('n', v_s.call_fight + 1, 'of', v_s.call_fights,
                                                                           'fee', v_s.call_fee, 'stamina_ms', v_s.call_stamina_ms));
  end if;
  -- THE SERIES ENDS HERE, on the win: a hero who can't pay the next fight ends for that reason (`gold_out`, `stamina`); everyone else comes home
  -- with it (`party_member_left`: hr_hunt_view's end_by names that hero and what it ran out of, so the card says why the fights stopped).
  v_why := coalesce(v_plan->'stop'->>(p_user::text || ':' || p_slot::text), 'party_member_left');
  perform public.hr_hunt_close(p_session, v_why, v_at, true);
  return (p_h - 'held') || jsonb_build_object('ended', v_why);
end $function$;

do $grants$
declare v_role text; v_fn text;
begin
  foreach v_fn in array array['public.hr_tally_called_win(uuid,integer,uuid,text,timestamptz)', 'public.hr_boss_call_step(uuid,integer,uuid,jsonb,jsonb)'] loop
    execute format('revoke all on function %s from public', v_fn);
    foreach v_role in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function %s from %I', v_fn, v_role); end if;
    end loop;
  end loop;
end $grants$;

-- ── §3 SELF-CHECK, rolled back whole: one hero, her Rat King task and a series of three ──
do $chk$
declare
  c_u constant uuid := '000000c0-0000-4000-a000-00000019430a';
  v_c public.hr_boss_calls%rowtype; v_t public.hr_tally_tasks%rowtype; v jsonb; v_h jsonb; v_role text; v_fn text; v_sid uuid; v_inst uuid; v_at timestamptz;
  v_mem jsonb; v_kill jsonb; v_win jsonb; v_ok boolean; v_n int; v_led int; v_raised boolean := false;
begin
  -- (a) the shape: nobody but the settle's owner runs either
  foreach v_fn in array array['public.hr_tally_called_win(uuid,integer,uuid,text,timestamptz)', 'public.hr_boss_call_step(uuid,integer,uuid,jsonb,jsonb)'] loop
    foreach v_role in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) and has_function_privilege(v_role, v_fn, 'execute') then
        raise exception 'tally-called §3(a): % can execute %', v_role, v_fn; end if;
    end loop;
  end loop;
  select * into v_c from public.hr_boss_calls where call_id = 'rat_king';
  select c.* into v_t from public.hr_tally_tasks c where c.hunt_id = v_c.from_hunt and c.monster_id = v_c.boss_id;
  if v_t.task_id is null then raise exception 'tally-called §3(a): no task for the Rat King'; end if;
  v_kill := jsonb_build_object('kind', 'stat', 'key', 'ev:kill_monster:' || v_c.monster_id, 'period', '', 'add', 1);
  v_win := jsonb_build_object('progress', jsonb_build_array(v_kill));
  begin
    update public.hr_hunt_config set enabled = true where id;
    insert into auth.users (id) values (c_u) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (c_u, 'tally-called §3 probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', c_u::text, true), set_config('request.jwt.claims', jsonb_build_object('sub', c_u, 'role', 'authenticated')::text, true);
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'tally-called §3-harness: no hero: %', v; end if;
    insert into public.player_progress (user_id, slot, kind, key, period_key, value) values (c_u, 0, 'stat', 'ev:kill_monster:' || v_c.boss_id, '', v_c.wins)
      on conflict (user_id, slot, kind, key, period_key) do update set value = excluded.value;
    delete from public.hero_tally_tasks where user_id = c_u and slot = 0;
    insert into public.hero_tally_tasks (user_id, slot, place, task_id, target, kills) values (c_u, 0, 1, v_t.task_id, v_t.target, v_t.target - 2);
    v := public.hr_boss_call(0, 'rat_king', 3, v_c.fight_fee, gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'tally-called §3-harness: the call answered %', v - 'boss_call'; end if;
    perform set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claims', '', true);
    select h.id, h.instance_id, h.hunt_from + interval '40 seconds' into v_sid, v_inst, v_at from public.hunt_sessions h where h.user_id = c_u and h.slot = 0 and h.ended_at is null;
    -- (b) what is no win moves nothing: a refused one takes its count back with it
    v_ok := false;
    begin perform public.hr_boss_call_step(c_u, 0, v_sid, v_win, '{"ok":true,"ended":null}'::jsonb);
    exception when sqlstate 'HR000' then v_ok := sqlerrm = 'called_pays'; end;
    if not v_ok then raise exception 'tally-called §3(b): a kill that ended nothing was taken'; end if;
    perform public.hr_boss_call_step(c_u, 0, v_sid, '{"progress":[]}'::jsonb, '{"ok":true,"ended":"boss_time"}'::jsonb);
    perform public.hr_boss_call_step(c_u, 0, v_sid, '{"progress":[]}'::jsonb, '{"ok":true,"ended":"died"}'::jsonb);
    if (select kills from public.hero_tally_tasks where user_id = c_u and slot = 0) <> v_t.target - 2 then raise exception 'tally-called §3(b): a fight nobody won counted'; end if;
    -- (c) the first win: one, and the next fight is paid before another can count
    update public.hunt_sessions set settled_to = v_at where id = v_sid;
    v_mem := jsonb_build_array(jsonb_build_object('user', c_u, 'slot', 0, 'session', v_sid, 'hunt', jsonb_build_object('ended', jsonb_build_object('reason', 'boss_felled', 'at', v_at))));
    perform set_config('hr.boss_plan', public.hr_boss_call_plan(v_inst, v_mem, v_at)::text, true);
    v_h := public.hr_boss_call_step(c_u, 0, v_sid, v_win, '{"ok":true,"held":"boss_felled"}'::jsonb);
    if (v_h->'fight'->>'n')::int is distinct from 2 or (select kills from public.hero_tally_tasks where user_id = c_u and slot = 0) <> v_t.target - 1
       or (select call_won from public.hunt_sessions where id = v_sid) <> 1 then
      raise exception 'tally-called §3(c): the first win answered %, her task reads %', v_h, (select to_jsonb(t) from public.hero_tally_tasks t where t.user_id = c_u); end if;
    -- (d) a win past the fights paid is refused by the session's own CHECK, and her task stands where it stood
    v_ok := false;
    update public.hunt_sessions set call_won = call_fight where id = v_sid;
    begin perform public.hr_boss_call_step(c_u, 0, v_sid, v_win, '{"ok":true,"held":"boss_felled"}'::jsonb);
    exception when check_violation then v_ok := true; end;
    if not v_ok or (select kills from public.hero_tally_tasks where user_id = c_u and slot = 0) <> v_t.target - 1 then raise exception 'tally-called §3(d): a win nobody paid for counted'; end if;
    update public.hunt_sessions set call_won = 1 where id = v_sid;
    -- (e) a task taken in this hunt after he fell waits for the next win
    update public.hero_tally_tasks set taken_in = v_sid, taken_at = v_at + interval '1 second' where user_id = c_u and slot = 0;
    if public.hr_tally_called_win(c_u, 0, v_sid, 'rat_king', v_at) <> 0 or public.hr_tally_called_win(c_u, 0, v_sid, 'chief_coppercap', v_at + interval '1 minute') <> 0 then
      raise exception 'tally-called §3(e): a win before the take, or of another boss, counted'; end if;
    -- (f) the next win finishes it, a third adds nothing, and the pay is the claim's: once, inside the day's count
    v_at := v_at + interval '40 seconds';
    update public.hunt_sessions set settled_to = v_at where id = v_sid;
    v_mem := jsonb_build_array(jsonb_build_object('user', c_u, 'slot', 0, 'session', v_sid, 'hunt', jsonb_build_object('ended', jsonb_build_object('reason', 'boss_felled', 'at', v_at))));
    perform set_config('hr.boss_plan', public.hr_boss_call_plan(v_inst, v_mem, v_at)::text, true);
    v_h := public.hr_boss_call_step(c_u, 0, v_sid, v_win, '{"ok":true,"held":"boss_felled"}'::jsonb);
    if not exists (select 1 from public.hero_tally_tasks t where t.user_id = c_u and t.kills = t.target and t.done_at is not null) then raise exception 'tally-called §3(f): the last win left %', (select to_jsonb(t) from public.hero_tally_tasks t where t.user_id = c_u); end if;
    if public.hr_tally_called_win(c_u, 0, v_sid, 'rat_king', v_at + interval '1 minute') <> 0 then raise exception 'tally-called §3(f): a finished task took another win'; end if;
    perform set_config('hr.boss_plan', '', true);
    perform public.hr_hunt_close(v_sid, 'left', v_at + interval '1 minute', true);
    perform public.hr_tally_claim(c_u, 0, v_sid);
    perform public.hr_tally_claim(c_u, 0, v_sid);
    select count(*), coalesce(sum(l.gold), 0) into v_n, v_led from public.player_ledger l where l.user_id = c_u and l.intent = 'tally_pay:' || v_t.task_id;
    if v_n <> 1 or v_led <> v_t.gold then raise exception 'tally-called §3(f): her task paid % rows, % gp', v_n, v_led; end if;
    raise exception 'HR_PROBE_ROLLBACK';
  exception when others then
    if sqlerrm <> 'HR_PROBE_ROLLBACK' then raise; end if;
    v_raised := true;
  end;
  if not v_raised then raise exception 'tally-called §3: the probe did not roll back'; end if;
  if exists (select 1 from public.player_state where user_id = c_u) then raise exception 'tally-called §3: LEAKED a probe row'; end if;
  perform set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claims', '', true), set_config('hr.boss_plan', '', true);
  perform public.hr_assert_grant_hygiene(true);
end $chk$;
