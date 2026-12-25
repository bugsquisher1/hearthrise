-- ════════════════════════════════════════════════════════════════════════
-- 2076-gm-stop-job.sql — A GAME MASTER'S LOOK-UP AND STOP KNOW A WORK JOB.
--
-- hr_gm_hero and hr_gm_stop_gate read player_state.active_kind alone, and a Work job is a row of trade_jobs (1073-k1-job-slice.sql): a hero at work was
-- looked up as in town, and Stop found nothing to stop. Both bodies are RESTATED WHOLE from 2027-03-13-gm-tools.sql with the job added:
--   hr_gm_hero(target, slot)            names the job as hr_gm_online does.
--   hr_gm_stop_gate(gm, user, slot, …)  ends it as the player's own stop does, inside this one call, and answers { kind: 'job', ended: true }: the engine
--                                       has nothing left to do (hr-accrue gm-stop.js). An engine older than that word runs its idle switch on a hero already
--                                       idle, which moves nothing.
-- WHO: unchanged. hr_gm_open stands first in each; the grants are 2027-03-13's (create or replace keeps them) and §2 says so again.
-- RE-RUNNABLE. No begin/commit here.
-- ════════════════════════════════════════════════════════════════════════

do $pre$ begin
  if to_regprocedure('public.hr_trade_job_close(uuid,integer,timestamp with time zone,boolean)') is null or to_regclass('public.hr_gm_lock') is null
  then raise exception '2076: apply 1365-job-landing.sql and 2070-gm-lock.sql first'; end if;
end $pre$;

-- ── §1 THE TWO BODIES ────────────────────────────────────────
create or replace function public.hr_gm_hero(p_target text, p_slot int)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  v_uid uuid := auth.uid(); v_no jsonb; v_u uuid; v_s int; ps public.player_state%rowtype; v_h public.hunt_sessions%rowtype; v_pid uuid; v_sheet jsonb; v_t public.trade_jobs%rowtype; v_stage text;
begin
  v_no := public.hr_gm_open(v_uid, 'hero', null, p_slot, left(p_target, 200), null);
  if v_no is not null then return v_no; end if;
  if not public.hr_rate_ok(v_uid, 'gm:read', 120, interval '1 minute') then
    return public.hr_gm_close(v_uid, 'hero', null, p_slot, null, null, jsonb_build_object('ok', false, 'error', 'rate_limited')); end if;
  if p_target ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    v_u := p_target::uuid; v_s := p_slot;
  else
    select c.user_id, c.slot into v_u, v_s from public.hr_character_by_name(p_target) c;
  end if;
  select * into ps from public.player_state s where s.user_id = v_u and s.slot = v_s;
  if not found then
    return public.hr_gm_close(v_uid, 'hero', v_u, v_s, null, null, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  select * into v_h from public.hunt_sessions h where h.user_id = v_u and h.slot = v_s and h.ended_at is null;
  -- GM-STOP-JOB (2076-gm-stop-job.sql): a Work job is a row of trade_jobs, never active_kind
  select * into v_t from public.trade_jobs t where t.user_id = v_u and t.slot = v_s and t.settled_at is null and t.ends_at > now();
  select k.stage into v_stage from public.hr_trade_kinds k where k.kind = v_t.kind;
  v_pid := public.hr_hunt_party_of(v_u, v_s);
  select c.sheet into v_sheet from public.hr_character_sheets c where c.user_id = v_u and c.slot = v_s;
  return public.hr_gm_close(v_uid, 'hero', v_u, v_s, null, null, jsonb_build_object('ok', true, 'hero', jsonb_build_object(
    'id', v_u, 'slot', v_s, 'name', public.hr_character_name(v_u, v_s), 'level', public.hr_char_level(ps.level_xp), 'level_xp', ps.level_xp,
    'hp', ps.hp, 'gold', coalesce((select w.gold from public.account_wallet w where w.user_id = v_u), 0),
    'stamina_ms', public.hr_stamina_of(v_u, v_s, now()), 'job', case when v_h.id is not null then null when ps.active_kind <> 'idle' then ps.active_kind when v_t.id is not null then case when v_stage = 'gather' then 'gather' else 'artisan' end end,
    'job_id', case when v_h.id is not null then null when ps.active_kind <> 'idle' then ps.active_id else v_t.face end, 'last_seen_at', ps.last_seen_at,
    'gm', public.hr_gm_walled(v_u), 'banned', exists (select 1 from public.hr_bans b where b.user_id = v_u),
    'muted_until', public.hr_chat_muted_until(v_u),
    'sheet', case when v_sheet is not null then jsonb_build_object('role', v_sheet->>'role', 'weapon', v_sheet->>'weapon_type', 'max_hp', v_sheet->'max_hp', 'max_mana', v_sheet->'max_mana') end,
    'hunt', case when v_h.id is not null then jsonb_build_object('id', v_h.hunt_id, 'seat', v_h.seat, 'entered_at', v_h.entered_at, 'leaving', v_h.leave_at is not null,
              'lag_s', round(extract(epoch from now() - coalesce((select i.settled_to from public.hunt_instances i where i.id = v_h.instance_id), v_h.settled_to)))) end,
    'hunts', coalesce((select jsonb_agg(jsonb_build_object('id', r.hunt_id, 'entered_at', r.entered_at, 'ended_at', r.ended_at, 'end_reason', r.end_reason) order by r.entered_at desc)
                         from (select * from public.hunt_sessions h where h.user_id = v_u and h.slot = v_s and h.ended_at is not null order by h.entered_at desc limit 3) r), '[]'::jsonb),
    'party', case when v_pid is not null then coalesce((select jsonb_agg(jsonb_build_object('seat', m.seat, 'name', public.hr_character_name(m.user_id, m.slot)) order by m.seat)
                                                          from public.hunt_party_members m where m.party_id = v_pid), '[]'::jsonb) end,
    'refusals', coalesce((select jsonb_agg(jsonb_build_object('intent', r.intent, 'code', r.code, 'n', r.n) order by r.last_at desc)
                            from (select * from public.hr_rejections j where j.user_id = v_u and j.slot = v_s and j.day = current_date order by j.last_at desc limit 5) r), '[]'::jsonb),
    'ledger', coalesce((select jsonb_agg(jsonb_build_object('at', r.at, 'kind', r.kind, 'intent', r.intent, 'gold', r.gold, 'item', r.item_id, 'qty', r.qty) order by r.id desc)
                          from (select * from public.player_ledger l where l.user_id = v_u and l.slot = v_s and l.at >= now() - interval '7 days' order by l.id desc limit 5) r), '[]'::jsonb)
  )));
end $fn$;

create or replace function public.hr_gm_stop_gate(p_gm uuid, p_user uuid, p_slot int, p_reason text, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_no jsonb; v_reason text := public.hr_gm_reason(p_reason); v_s public.hunt_sessions%rowtype; v_kind text; v_id text; v_job jsonb;
begin
  v_no := public.hr_gm_open(p_gm, 'stop', p_user, p_slot, p_reason, p_idem);
  if v_no is not null then return v_no; end if;
  if p_idem is null then return jsonb_build_object('ok', false, 'error', 'bad_idem'); end if;
  if not public.hr_rate_ok(p_gm, 'gm:act', 60, interval '1 minute') then
    return public.hr_gm_close(p_gm, 'stop', p_user, p_slot, v_reason, p_idem, jsonb_build_object('ok', false, 'error', 'rate_limited')); end if;
  if v_reason is null then return public.hr_gm_close(p_gm, 'stop', p_user, p_slot, null, p_idem, jsonb_build_object('ok', false, 'error', 'needs_reason')); end if;
  if p_user is null or p_slot is null or not exists (select 1 from public.player_state ps where ps.user_id = p_user and ps.slot = p_slot) then
    return public.hr_gm_close(p_gm, 'stop', p_user, p_slot, v_reason, p_idem, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  v_s := public.hr_hunt_leave_pending(p_user, p_slot);
  if v_s.id is not null then
    return public.hr_gm_close(p_gm, 'stop', p_user, p_slot, v_reason, p_idem, jsonb_build_object('ok', true, 'kind', 'hunt', 'pending', true, 'hunt', v_s.hunt_id)); end if;
  select ps.active_kind, ps.active_id into v_kind, v_id from public.player_state ps where ps.user_id = p_user and ps.slot = p_slot;
  -- GM-STOP-JOB (2076-gm-stop-job.sql): a Work job is a row of trade_jobs, never active_kind. It ends as the player's own stop ends it (hr_trade_job_end):
  -- under the hero's lock, what is done paid and what is left handed back.
  if v_kind = 'idle' then
    perform public.hr_hunt_lock(p_user, p_slot);
    select t.face into v_id from public.trade_jobs t where t.user_id = p_user and t.slot = p_slot and t.settled_at is null;
    if found then
      v_job := public.hr_trade_job_close(p_user, p_slot, now(), true);
      perform public.hr_hero_nudge(p_user, p_slot);   -- the player's open page reads itself
      return public.hr_gm_close(p_gm, 'stop', p_user, p_slot, v_reason, p_idem, case when coalesce(v_job->>'ok', 'false') = 'true'
        then jsonb_build_object('ok', true, 'kind', 'job', 'ended', true, 'job', 'work', 'job_id', v_id)
        else jsonb_build_object('ok', false, 'error', coalesce(v_job->>'error', 'nothing_to_stop')) end); end if;
  end if;
  if v_kind = 'idle' then
    return public.hr_gm_close(p_gm, 'stop', p_user, p_slot, v_reason, p_idem, jsonb_build_object('ok', false, 'error', 'nothing_to_stop')); end if;
  return public.hr_gm_close(p_gm, 'stop', p_user, p_slot, v_reason, p_idem, jsonb_build_object('ok', true, 'kind', 'job', 'job', v_kind, 'job_id', v_id));
end $fn$;

-- ── §2 THE GRANTS ────────────────────────────────────────────
revoke execute on function public.hr_gm_hero(text, integer) from public, anon, service_role;
grant execute on function public.hr_gm_hero(text, integer) to authenticated;
revoke execute on function public.hr_gm_stop_gate(uuid, uuid, integer, text, uuid) from public, anon, authenticated, service_role;
do $grants$ begin
  if exists (select 1 from pg_roles where rolname = 'hr_engine') then grant execute on function public.hr_gm_stop_gate(uuid, uuid, integer, text, uuid) to hr_engine; end if;
end $grants$;

-- ── §3 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──────────
-- A hero at work is looked up at its job; a stranger's stop leaves it running; the Game Master's ends it once and the hero is free.
do $chk$
declare
  c_gm constant uuid := '000000c9-0000-4000-a000-000000207601'; c_p constant uuid := '000000c9-0000-4000-a000-000000207602'; c_s constant uuid := '000000c9-0000-4000-a000-000000207603';
  v_now bigint := floor(extract(epoch from clock_timestamp()))::bigint; v jsonb; k public.hr_trade_kinds%rowtype;
begin
  if has_function_privilege('authenticated', 'public.hr_gm_stop_gate(uuid,uuid,integer,text,uuid)', 'execute') then raise exception '2076 §3: a client may call the stop'; end if;
  perform public.hr_assert_grant_hygiene(true);
  begin
    insert into auth.users (id) values (c_gm), (c_p) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (c_gm, '2076 §3 probe'), (c_p, '2076 §3 probe') on conflict (user_id) do nothing;
    insert into public.hr_gm_accounts (user_id, note) values (c_gm, '2076 §3 probe') on conflict do nothing;
    insert into public.player_state (user_id, slot) values (c_gm, 0), (c_p, 0);
    insert into auth.sessions (id, user_id, aal, factor_id) values (c_s, c_gm, 'aal2', c_s);
    update public.hr_gm_lock set tools_on = true, factors = array[c_s] where id;
    select * into k from public.hr_trade_kinds where trade = 'mining' and stage = 'gather' order by kind limit 1;
    insert into public.trade_jobs (user_id, slot, idem, recipe, kind, trade, face, band, rung, level, count, fee, inputs, took, seed, started_at, ends_at)
    values (c_p, 0, gen_random_uuid(), 'ore_b0', k.kind, 'mining', 'copper_ore', 0, 1, 1, 10, 0, '{}'::jsonb, '{"bag":{},"storage":{}}'::jsonb, 7, now(), now() + interval '1 hour');
    perform set_config('request.jwt.claim.sub', c_p::text, true), set_config('request.jwt.claims', json_build_object('sub', c_p, 'role', 'authenticated')::text, true);
    v := public.hr_gm_stop_gate(c_p, c_p, 0, 'a stranger asks', gen_random_uuid());
    if v->>'error' is distinct from 'refused' or not exists (select 1 from public.trade_jobs t where t.user_id = c_p and t.settled_at is null) then raise exception '2076 §3: a stranger was answered %', v; end if;
    insert into public.hr_gm_unlocks (user_id, session_id, until_at, spent_at) values (c_gm, c_s, clock_timestamp() + interval '10 minutes', v_now);
    perform set_config('request.path', '/rpc/hr_gm_hero', true);
    perform set_config('request.jwt.claim.sub', c_gm::text, true), set_config('request.jwt.claims', json_build_object('sub', c_gm, 'role', 'authenticated', 'aal', 'aal2', 'session_id', c_s,
      'amr', json_build_array(json_build_object('method', 'totp', 'timestamp', v_now)))::text, true);
    v := public.hr_gm_hero(c_p::text, 0);
    if v->'hero'->>'job' is distinct from 'gather' or v->'hero'->>'job_id' is distinct from 'copper_ore' then raise exception '2076 §3: a hero at work was looked up as %', v; end if;
    v := public.hr_gm_stop_gate(c_gm, c_p, 0, 'a probe', gen_random_uuid());
    if v->>'ended' is distinct from 'true' or exists (select 1 from public.trade_jobs t where t.user_id = c_p and t.settled_at is null) then raise exception '2076 §3: a stop at work was answered %', v; end if;
    v := public.hr_gm_stop_gate(c_gm, c_p, 0, 'a probe', gen_random_uuid());
    if v->>'error' is distinct from 'nothing_to_stop' then raise exception '2076 §3: a second stop was answered %', v; end if;
    raise exception using errcode = 'HRM76', message = '2076 §3 complete - rolling back';
  exception when sqlstate 'HRM76' then null;
  end;
  if exists (select 1 from public.hr_gm_accounts where user_id = c_gm) then raise exception '2076 §3: a probe row stayed'; end if;
end $chk$;
