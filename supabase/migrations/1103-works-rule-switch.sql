-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1103-works-rule-switch.sql — THE WORKS RULE GETS A SWITCH: the House turns "Save for the next work" on or off
--   (lane/works-plan-off, systems-engineer, 2026-11-30; HANDOFFS 2026-11-30 sw4-works-plan hole 1; 12-targets 9.5, 11-build-audit SW-3).
--
-- STATUS: supabase/migration-notes/1103-works-rule-switch.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): it runs after every file on its base (after 1102-hall-works-plan.sql).
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- WHY: 1102 made the works card's answer the account's standing works rule and refused a second answer (offer_answered), so a standing
--   gold-spending rule had no switch. The CARD is still answered once (the coach never shows it again); the RULE it wrote is now a
--   setting the House can flip.
-- §1 hr_hall_works_view(user, slot) RESTATED: 1099's quote plus `rule`: true (on), false (off: Not now or turned off), null (never
--    answered: the House shows no switch). The server's row, projected; the client holds no flag.
-- §2 hr_time_offer_answer(p_slot, p_up_to, p_idem, p_kind) RESTATED, same signature and grants: kind `works` with the account's row
--    already written SETS the rule (0 off, 1 on) by updating that row: one gold-0 ledger row `works_rule:on|off` when it changes, none
--    when it already reads so; the card's own gates (the block card first, the hall whole, a work left) are the FIRST answer's only. The
--    block rule's card is unchanged: a second answer is still offer_answered.
-- SECURITY (pre-EA list, beside S-43): no new verb; the switch writes only the caller's own row (auth.uid()), under 1102's locks (every
--   hero, then the sink key the plan's purchase reads it under), journalled. Turning the rule on spends nothing by itself: the sweep
--   buys only while the purse keeps its reserve (1102 §5).
-- ROLLBACK: restate both bodies from 1102-hall-works-plan.sql §4 and 1099-hall-work-buy.sql §2.
-- ════════════════════════════════════════════════════════════════════════

do $pre$ begin
  if to_regprocedure('public.hr_time_offer_answer(integer,integer,uuid,text)') is null or to_regprocedure('public.hr_hall_works_view(uuid,integer)') is null
     or to_regprocedure('public.hr_hall_work_quote(uuid)') is null or to_regclass('public.account_time_offers') is null then
    raise exception 'PRECONDITION: apply 1099-hall-work-buy.sql and 1102-hall-works-plan.sql first'; end if;
end $pre$;

-- ── §1 THE SECTION CARRIES THE RULE ─────────────────────────────────────────
create or replace function public.hr_hall_works_view(p_user uuid, p_slot int)
returns jsonb language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
declare v jsonb;
begin
  -- HALL-WORK-BUY (1099-hall-work-buy.sql), restated by WORKS-RULE-SWITCH (1103-works-rule-switch.sql): the quote, plus the account's
  -- standing works rule (true on, false off, null never answered), so the House's switch reads the server's row.
  v := public.hr_hall_work_quote(p_user);
  if v is null then return null; end if;
  return v || jsonb_build_object('rule', (select o.up_to >= 1 from public.account_time_offers o where o.user_id = p_user and o.kind = 'works'));
end $fn$;

-- ── §2 THE ANSWER SETS THE WORKS RULE AFTER THE CARD ────────────────────────
create or replace function public.hr_time_offer_answer(p_slot integer, p_up_to integer, p_idem uuid, p_kind text)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  v_uid uuid := auth.uid(); v_r jsonb; v_verb text; s public.hr_time_standing%rowtype; h record; v_n int := 0;
  v_kind text; v_choices int[]; v_was int;
begin
  -- WORK-BLOCKS (1071-work-blocks.sql), HALL-WORKS-PLAN (1102-hall-works-plan.sql) and WORKS-RULE-SWITCH (1103-works-rule-switch.sql):
  -- THE ACCOUNT'S ONE ANSWER to the card p_kind names (null: the block rule's, 1071's card). The block rule's: [Up to 1 a day] [Up to 2
  -- a day] set the offer kind's rule on every hero of the account; [Not now] (null or 0) sets nothing. The hall's works (`works`): [Save
  -- for the next work] (1) turns on the account's standing works rule, which is this answer's own row; [Not now] (0) leaves it off.
  -- Either way that card is never shown again. Once the works row is written, a works answer is the House's SWITCH: it sets the row.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return public.hr_note_rejection('time_offer', p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection('time_offer', p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  select * into s from public.hr_time_standing where id;
  if not found then return public.hr_note_rejection('time_offer', p_slot, jsonb_build_object('ok', false, 'error', 'offer_closed')); end if;
  v_kind := coalesce(p_kind, s.offer_kind);
  v_choices := case when v_kind = s.offer_kind then s.offer_choices when v_kind = 'works' then array[1] end;
  if v_choices is null then return public.hr_note_rejection('time_offer', p_slot, jsonb_build_object('ok', false, 'error', 'bad_kind')); end if;
  if coalesce(p_up_to, 0) <> 0 and not (p_up_to = any (v_choices)) then
    return public.hr_note_rejection('time_offer', p_slot, jsonb_build_object('ok', false, 'error', 'bad_intent', 'choices', to_jsonb(v_choices))); end if;
  v_verb := 'time_offer:' || v_kind || ':' || coalesce(nullif(p_up_to, 0)::text, 'off');
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return v_r; end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if not exists (select 1 from public.player_state where user_id = v_uid and slot = p_slot) then
    return public.hr_note_rejection('time_offer', p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  -- EVERY HERO'S LOCK, IN SLOT ORDER (the order every multi-hero locker takes); the works rule also the account sink key the plan's
  -- purchase reads it under; then the key read again under them
  for h in select ps.slot from public.player_state ps where ps.user_id = v_uid order by ps.slot loop
    perform public.hr_hunt_lock(v_uid, h.slot);
  end loop;
  if v_kind = 'works' then perform public.hr_sink_lock(v_uid); end if;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return v_r; end if;
  -- THE SWITCH: the works card already answered, the answer sets the account's works rule (the row), journalled when it moves
  if v_kind = 'works' then
    select o.up_to into v_was from public.account_time_offers o where o.user_id = v_uid and o.kind = 'works' for update;
    if found then
      if (v_was >= 1) is distinct from (coalesce(p_up_to, 0) >= 1) then
        update public.account_time_offers set up_to = coalesce(p_up_to, 0) where user_id = v_uid and kind = 'works';
        insert into public.player_ledger (user_id, slot, kind, intent, gold, meta)
          values (v_uid, p_slot, 'shop', 'works_rule:' || case when coalesce(p_up_to, 0) >= 1 then 'on' else 'off' end, 0,
                  jsonb_build_object('reason', 'works_rule', 'kind', 'works', 'up_to', coalesce(p_up_to, 0), 'was', v_was));
      end if;
      v_r := jsonb_build_object('ok', true, 'kind', 'works', 'up_to', coalesce(p_up_to, 0), 'heroes', 0, 'rule', coalesce(p_up_to, 0) >= 1);
      insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
        values (v_uid, p_idem, p_slot, v_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
      return v_r || jsonb_build_object('time_blocks', public.hr_time_blocks_view(v_uid, p_slot), 'envelope', public.hr_state_of(v_uid, p_slot));
    end if;
  end if;
  if exists (select 1 from public.account_time_offers o where o.user_id = v_uid and o.kind = v_kind) then
    return public.hr_note_rejection('time_offer', p_slot, jsonb_build_object('ok', false, 'error', 'offer_answered')); end if;
  -- THE WORKS CARD STANDS only after the block rule's card is answered (one card at a time), with a work left and the hall whole
  if v_kind = 'works' and (not exists (select 1 from public.account_time_offers o where o.user_id = v_uid and o.kind = s.offer_kind)
                           or (select count(*) from public.account_hall_works w where w.user_id = v_uid) >= (select count(*) from public.hr_hall_works)
                           or public.hr_hall_missing(v_uid) > 0) then
    return public.hr_note_rejection('time_offer', p_slot, jsonb_build_object('ok', false, 'error', 'offer_closed')); end if;
  insert into public.account_time_offers (user_id, kind, up_to) values (v_uid, v_kind, coalesce(p_up_to, 0));
  if v_kind = s.offer_kind and coalesce(p_up_to, 0) <> 0 then
    for h in select ps.slot from public.player_state ps where ps.user_id = v_uid order by ps.slot loop
      perform public.hr_time_rule_write(v_uid, h.slot, s.offer_kind, p_up_to, null, 'offer');
      v_n := v_n + 1;
    end loop;
  else
    -- Not now, or the works rule (the answer's row above IS it): journalled on the hero that saw the card (gold 0), so "why was I never
    -- asked again" and "who turned the plan on" read in the ledger
    insert into public.player_ledger (user_id, slot, kind, intent, gold, meta)
      values (v_uid, p_slot, 'shop', v_verb, 0, jsonb_build_object('reason', 'time_offer', 'kind', v_kind, 'up_to', coalesce(p_up_to, 0)));
  end if;
  v_r := jsonb_build_object('ok', true, 'kind', v_kind, 'up_to', coalesce(p_up_to, 0), 'heroes', v_n);
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, v_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
  return v_r || jsonb_build_object('time_blocks', public.hr_time_blocks_view(v_uid, p_slot), 'envelope', public.hr_state_of(v_uid, p_slot));
end $fn$;

-- ── §3 SELF-CHECK (CLAUDE.md §4), EXECUTED, the probe rolled back by a sentinel ───────────────────────────────────────────────
-- (a) the answer is still the signed-in client's alone, SECURITY DEFINER with a pinned search_path; grant hygiene is quiet.
-- (b) a probe account: the block card answered, the hall whole; the section's rule reads null; "Save" on -> rule true; the switch OFF
--     sets the row to 0, one ledger row works_rule:off, the envelope's rule false, the sweep visits nobody; OFF again moves nothing;
--     ON sets it back (works_rule:on); the block card's second answer is still offer_answered.
do $chk$
declare
  c_u  constant uuid := '000000c0-0000-4000-a000-0000a2110301';
  k    constant text := '000000c0-0000-4000-b000-00a21103';
  s    public.hr_time_standing%rowtype;
  v    jsonb; v_txt text := 'public.hr_time_offer_answer(integer,integer,uuid,text)'; v_role text;
begin
  if not has_function_privilege('authenticated', v_txt, 'execute') then raise exception '1103 §3(a): the signed-in client cannot call the answer'; end if;
  foreach v_role in array array['anon', 'service_role', 'hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_role) and has_function_privilege(v_role, v_txt, 'execute') then
      raise exception '1103 §3(a): % can execute the answer', v_role; end if;
  end loop;
  if not (select p.prosecdef from pg_proc p where p.oid = v_txt::regprocedure)
     or not exists (select 1 from pg_proc p, unnest(p.proconfig) c where p.oid = v_txt::regprocedure and c like 'search_path=%') then
    raise exception '1103 §3(a): the answer is not SECURITY DEFINER with a pinned search_path'; end if;
  perform public.hr_assert_grant_hygiene(true);
  select * into s from public.hr_time_standing where id;
  if s.id is null then raise exception '1103 §3: no standing row to probe with'; end if;

  begin
    perform set_config('request.jwt.claim.sub', c_u::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', c_u, 'role', 'authenticated')::text, true);
    insert into auth.users (id) values (c_u) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (c_u, '1103 works-rule-switch probe') on conflict (user_id) do nothing;
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception '1103 §3: hr_create_character(0) refused: %', v; end if;
    update public.account_wallet set gold = 9000000000000000 where user_id = c_u;
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_time_offer_answer(0, s.offer_choices[1], (k || '0001')::uuid, null);
    if v->>'ok' is distinct from 'true' then raise exception '1103 §3(b): the block card answered %', v - 'envelope' - 'time_blocks'; end if;
    insert into public.player_progress (user_id, slot, kind, key, value, period_key)
    select c_u, 0, u.progress_kind, o.unlock_id, max(o.value), ''
      from public.hr_unlock_offers o join public.hr_unlocks u on u.unlock_id = o.unlock_id
     where o.refusal is null and u.namespace in ('room', 'property')
     group by u.progress_kind, o.unlock_id
    on conflict (user_id, slot, kind, key, period_key) do update set value = greatest(player_progress.value, excluded.value);
    if not (public.hr_hall_works_view(c_u, 0) ? 'rule') or (public.hr_hall_works_view(c_u, 0)->'rule') <> 'null'::jsonb then
      raise exception '1103 §3(b): a never-answered rule reads %', public.hr_hall_works_view(c_u, 0)->'rule'; end if;
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_time_offer_answer(0, 1, (k || '0002')::uuid, 'works');
    if v->>'ok' is distinct from 'true' or (v #> '{envelope,hall_works,rule}') is distinct from 'true'::jsonb then
      raise exception '1103 §3(b): Save answered %', v - 'envelope' - 'time_blocks'; end if;
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_time_offer_answer(0, 0, (k || '0003')::uuid, 'works');
    if v->>'ok' is distinct from 'true' or (v #> '{envelope,hall_works,rule}') is distinct from 'false'::jsonb
       or not exists (select 1 from public.account_time_offers where user_id = c_u and kind = 'works' and up_to = 0)
       or (select count(*) from public.player_ledger l where l.user_id = c_u and l.intent = 'works_rule:off' and l.gold = 0) <> 1 then
      raise exception '1103 §3(b): the switch off answered %', v - 'envelope' - 'time_blocks'; end if;
    if (public.hr_hall_works_sweep(10, c_u)->>'seen')::int <> 0 or exists (select 1 from public.account_hall_works where user_id = c_u) then
      raise exception '1103 §3(b): the sweep visited a rule switched off'; end if;
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_time_offer_answer(0, 0, (k || '0004')::uuid, 'works');
    if v->>'ok' is distinct from 'true' or (select count(*) from public.player_ledger l where l.user_id = c_u and l.intent like 'works_rule:%') <> 1 then
      raise exception '1103 §3(b): off again answered % or journalled', v - 'envelope' - 'time_blocks'; end if;
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_time_offer_answer(0, 1, (k || '0005')::uuid, 'works');
    if v->>'ok' is distinct from 'true' or (v #> '{envelope,hall_works,rule}') is distinct from 'true'::jsonb
       or (select count(*) from public.player_ledger l where l.user_id = c_u and l.intent = 'works_rule:on') <> 1 then
      raise exception '1103 §3(b): the switch on answered %', v - 'envelope' - 'time_blocks'; end if;
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_time_offer_answer(0, s.offer_choices[1], (k || '0006')::uuid, null);
    if v->>'error' is distinct from 'offer_answered' then raise exception '1103 §3(b): a second block answer answered %', v - 'envelope' - 'time_blocks'; end if;
    raise exception using errcode = 'HRW03', message = '1103 §3: probe rolled back';
  exception when sqlstate 'HRW03' then null;
  end;
end $chk$;
