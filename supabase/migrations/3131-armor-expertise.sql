-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/3131-armor-expertise.sql — ARMOR EXPERTISE: ONE FREE BONUS FOR THE WHOLE HERO, OF THREE (Tyler's yes, 2026-12-26)
--
-- STATUS: supabase/migration-notes/3131-armor-expertise.sql.json (STAGED until the Coordinator applies it).
-- ORDER: after 1946-talent-roads.sql (the two bodies it adds a key to, md5 pinned). One transaction by the apply tool; never begin/commit here.
-- EDGE: either side. An engine that knows the key plays the weapon type's default for a hero with none; an older one reads no such key.
--
-- WHY. Fine, Fitted, Reinforced, Heavy and True pieces stop dropping (src/data/gear-cuts.js), so plain pieces stack. What they gave a hero is this
--   choice in Talents: less damage taken, a chance to dodge, or Critical Chance (src/data/roads.js EXPERTISE, the numbers; this file knows ids alone).
-- WHAT. hero_talents.expertise: the hero's choice, null until it makes one. src/core/roads.js buildOn reads null as the default of the weapon in hand.
--   hr_talent_expertise_set(p_slot, p_expertise, p_idem)   free, in town, any Level. Answers { ok, talents, envelope } or { ok: false, error }.
--   hr_talents_live_of (the engine) and hr_talents_view (the page) carry `expertise`. A reset and a saved build leave it alone.
--
-- EXPLOIT SURFACE (pre-EA Security list). One id, matched whole against hr_talent_config.expertise. It writes the caller's own hero under its lock, keyed,
--   gated, settled first, refused in a hunt. No gold, item, XP or price moves, and nothing crosses to another player.
-- COST: one short key on two reads a settle already makes; a press writes one row and one journal row.
-- REVERSIBLE: put 1946's two bodies back, drop the call and the two columns. Every hero then plays its default.
-- ════════════════════════════════════════════════════════════════════════

-- ── §1 THE COLUMNS ───────────────────────────────────────────────────────────
do $mig$
begin
  if to_regclass('public.hero_talents') is null or to_regprocedure('public.hr_talent_now(uuid,integer)') is null then
    raise exception 'PRECONDITION: apply 1946-talent-roads.sql first'; end if;
end $mig$;
alter table public.hero_talents add column if not exists expertise text;
alter table public.hr_talent_config add column if not exists expertise text[] not null default array['defense', 'dodge', 'crit'];
comment on column public.hero_talents.expertise is '3131-armor-expertise.sql: the hero''s Armor Expertise, an id of hr_talent_config.expertise; null: the default of the weapon type in hand';
alter table public.hero_talent_log drop constraint if exists hero_talent_log_verb_check;
alter table public.hero_talent_log add constraint hero_talent_log_verb_check check (verb = any (array[
  'spend', 'suggested', 'build_save', 'build_delete', 'reset', 'auto', 'plan',
  'refund', 'learn', 'standing', 'build_use', 'expertise']));

-- ── §2 THE ENGINE'S READ AND THE PAGE'S: one key each, spliced on 1946's bodies ──
do $mig$
declare r record; v_oid oid; v_src text; v_def text;
begin
  for r in select * from (values
      ('public.hr_talents_live_of(uuid,integer)', '4e2439b1dc56dce804108574dc5cb38e', $o$'favored', t.favored)$o$, $n$'favored', t.favored, 'expertise', t.expertise)$n$),
      ('public.hr_talents_view(uuid,integer)', '348c49d5b3574a0731f3a3998d4a25c8', $o$'favored', s->'favored',$o$,
        $n$'favored', s->'favored', 'expertise', (select t.expertise from public.hero_talents t where t.user_id = p_user and t.slot = p_slot),$n$)
      ) x(sig, pre, was, now) loop
    v_oid := to_regprocedure(r.sig);
    v_src := (select replace(p.prosrc, chr(13), '') from pg_proc p where p.oid = v_oid);
    continue when position(r.now in v_src) > 0;
    if v_src is null or md5(v_src) <> r.pre then
      raise exception '3131 PIN: % is not the image this file splices (md5 %): another file moved it; re-derive', r.sig, md5(v_src); end if;
    v_def := replace(pg_get_functiondef(v_oid), chr(13), '');
    if length(v_def) - length(replace(v_def, r.was, '')) <> length(r.was) then raise exception '3131 SPLICE: % does not hold its line once', r.sig; end if;
    execute replace(v_def, r.was, r.now);
  end loop;
end $mig$;

-- ── §3 THE PRESS ─────────────────────────────────────────────────────────────
create or replace function public.hr_talent_expertise_set(p_slot integer, p_expertise text, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_uid uuid := auth.uid(); v_r jsonb; v_verb text; v_was text; c public.hr_talent_config%rowtype;
begin
  -- ARMOR-EXPERTISE (3131-armor-expertise.sql): the hero's one free bonus, in town
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return public.hr_note_rejection('talent_expertise', p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection('talent_expertise', p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  select * into c from public.hr_talent_config where id;
  if not coalesce(c.live, false) then return public.hr_note_rejection('talent_expertise', p_slot, jsonb_build_object('ok', false, 'error', 'talents_closed')); end if;
  if p_expertise is null or not (p_expertise = any (c.expertise)) then
    return public.hr_note_rejection('talent_expertise', p_slot, jsonb_build_object('ok', false, 'error', 'bad_intent')); end if;
  v_verb := 'talent_expertise:' || p_expertise;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return v_r; end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  v_r := public.hr_settle_first_noted('talent_expertise', v_uid, p_slot);
  if v_r is not null then return v_r; end if;
  perform public.hr_hunt_lock(v_uid, p_slot);
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return v_r; end if;
  if not exists (select 1 from public.player_state ps where ps.user_id = v_uid and ps.slot = p_slot) then
    return public.hr_note_rejection('talent_expertise', p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  v_r := public.hr_hunt_open_refusal('talent_expertise', v_uid, p_slot);
  if v_r is not null then return v_r; end if;
  select t.expertise into v_was from public.hero_talents t where t.user_id = v_uid and t.slot = p_slot;
  insert into public.hero_talents as t (user_id, slot, expertise, updated_at) values (v_uid, p_slot, p_expertise, now())
    on conflict (user_id, slot) do update set expertise = excluded.expertise, updated_at = excluded.updated_at;
  insert into public.hero_talent_log (user_id, slot, verb, node, n, level, meta)
    values (v_uid, p_slot, 'expertise', p_expertise, 0, public.hr_level_of(v_uid, p_slot), jsonb_build_object('was', v_was));
  v_r := jsonb_build_object('ok', true, 'talents', public.hr_talents_view(v_uid, p_slot));
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, v_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
  return v_r || jsonb_build_object('envelope', public.hr_state_of(v_uid, p_slot));
end $fn$;
revoke all on function public.hr_talent_expertise_set(integer, text, uuid) from public, anon, authenticated, service_role;
grant execute on function public.hr_talent_expertise_set(integer, text, uuid) to authenticated;
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_talent_expertise_set', 'p_slot integer, p_expertise text, p_idem uuid', 'authenticated',
   'added 3131-armor-expertise.sql: the hero''s Armor Expertise, one catalogue id of three, in town; free, no gold, item or XP moves')
on conflict (proname, identity_args, grantee) do update set note = excluded.note;

-- ── §4 SELF-CHECK (CLAUDE.md §4), executed and rolled back ───────────────────
-- (a) the call is the signed-in client's alone, the two reads still nobody's
-- (b) a new hero has chosen nothing; a choice is told to the engine, the page and the envelope, a retry writes no second journal row, another choice
--     replaces it, an unknown word, no word and a hero that is not there each refuse and write nothing
-- (c) in a hunt it answers hunt_open and the choice stays; the one writer of learned Talents (a point, a reset, a saved build) leaves the choice alone
do $chk$
declare
  c_u constant uuid := '000000c1-0000-4000-a000-000031310001';
  k   constant text := '000000c1-0000-4000-b000-00003131';
  v jsonb; v_hunt text; v_hand text;
begin
  if has_function_privilege('anon', 'public.hr_talent_expertise_set(integer,text,uuid)', 'execute')
     or not has_function_privilege('authenticated', 'public.hr_talent_expertise_set(integer,text,uuid)', 'execute')
     or has_function_privilege('authenticated', 'public.hr_talents_live_of(uuid,integer)', 'execute')
     or has_function_privilege('authenticated', 'public.hr_talents_view(uuid,integer)', 'execute') then raise exception '3131(a): the grants are wrong'; end if;
  perform public.hr_assert_grant_hygiene(true);
  begin
    update public.hr_talent_config set live = true where id;
    update public.hr_hunt_config set enabled = true where id;
    insert into auth.users (id) values (c_u) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (c_u, '3131 §4 probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', c_u::text, true);
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception '3131-harness: hr_create_character refused: %', v - 'envelope'; end if;
    -- (b)
    v := public.hr_talents_live_of(c_u, 0);
    if not (v ? 'expertise') or v->>'expertise' is not null then raise exception '3131(b): a new hero reads %', v; end if;
    v := public.hr_talent_expertise_set(0, 'dodge', (k || '0001')::uuid);
    if coalesce(v->>'ok', '') <> 'true' or v->'talents'->>'expertise' is distinct from 'dodge' or v->'envelope'->'talents'->>'expertise' is distinct from 'dodge'
       or public.hr_talents_live_of(c_u, 0)->>'expertise' is distinct from 'dodge' then raise exception '3131(b): a choice answered %', v - 'envelope'; end if;
    v := public.hr_talent_expertise_set(0, 'dodge', (k || '0001')::uuid);
    if coalesce(v->>'ok', '') <> 'true' or (select count(*) from public.hero_talent_log where user_id = c_u and verb = 'expertise') <> 1 then raise exception '3131(b): a retry answered %', v; end if;
    v := public.hr_talent_expertise_set(0, 'defense', (k || '0002')::uuid);
    if coalesce(v->>'ok', '') <> 'true' or public.hr_talents_live_of(c_u, 0)->>'expertise' is distinct from 'defense' then raise exception '3131(b): another choice answered %', v - 'envelope'; end if;
    if public.hr_talent_expertise_set(0, 'taken', (k || '0003')::uuid)->>'error' is distinct from 'bad_intent' or public.hr_talent_expertise_set(0, null, (k || '0004')::uuid)->>'error' is distinct from 'bad_intent'
       or public.hr_talent_expertise_set(1, 'crit', (k || '0005')::uuid)->>'error' is distinct from 'no_character' or public.hr_talents_live_of(c_u, 0)->>'expertise' is distinct from 'defense'
       or (select count(*) from public.hero_talents where user_id = c_u) <> 1 then raise exception '3131(b): a refusal answered another word or wrote'; end if;
    -- (c)
    select g.hunt_id into v_hunt from public.hr_hunt_grounds g left join public.hr_hunts h on h.hunt_id = g.hunt_id
     where not exists (select 1 from public.hr_training_grounds t where t.hunt_id = g.hunt_id) order by coalesce(h.band_min, 0), g.hunt_id limit 1;
    v := public.hr_hunt_enter(0, v_hunt, '[]'::jsonb, 0, null, (k || '0006')::uuid);
    if coalesce(v->>'ok', '') <> 'true' then raise exception '3131-harness: enter refused: %', v - 'envelope'; end if;
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_talent_expertise_set(0, 'crit', (k || '0007')::uuid);
    if v->>'error' is distinct from 'hunt_open' or public.hr_talents_live_of(c_u, 0)->>'expertise' is distinct from 'defense' then raise exception '3131(c): in a hunt it answered %', v - 'envelope'; end if;
    v_hand := public.hr_talents_view(c_u, 0)->>'hand';
    perform public.hr_talent_put(c_u, 0, public.hr_talent_now(c_u, 0) || '{"weapons": {}, "hearth": {}, "active": null}'::jsonb);
    if public.hr_talents_live_of(c_u, 0)->>'expertise' is distinct from 'defense' or v_hand is null then raise exception '3131(c): what writes the Talents lost the choice'; end if;
    raise exception using errcode = 'HR131', message = '3131 self-check complete - rolling back';
  exception when sqlstate 'HR131' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from auth.users where id = c_u) then raise exception '3131: a probe account leaked'; end if;
  raise notice '3131-armor-expertise: one free bonus a hero, told to the engine and the page, changed in town alone; all green';
end $chk$;
