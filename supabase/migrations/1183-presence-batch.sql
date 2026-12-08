-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1183-presence-batch.sql — ONE RESIDUE PUT AND ONE TOWN KEEPALIVE AN ACCOUNT, AND A SLOWER ONE BEHIND A
--   HIDDEN PAGE (lane/presence-batch, backend-architect, 2026-12-07; server-cost lane W3, measured by tools/qa/hunt-wire.local.mjs)
--
-- STATUS: supabase/migration-notes/1183-presence-batch.sql.json (STAGED until the Coordinator applies it).
--
-- ── WHY (production, read only, pg_stat_statements since 2026-10-31) ─────────────────────────────────────────────────────────
--   hr_town_here   335,011 calls  2,136 s   the parked heroes' keepalive: one call a hero every 20 s, shown or hidden
--   hr_town_view   192,710 calls  1,454 s   (not this file: the town read while a town is drawn)
--   hr_social_poll 119,037 calls    710 s   (not this file: the account's presence stamp, every 30 s, 55 s hidden)
--   hr_town_move   106,379 calls    266 s   the viewed hero's publish, and its keepalive every 20 s while not drawn (hidden)
--   hr_put_client_state 15,243     92 s     one put a HERO a burst: a hide, a return, a stamp each fire four (912 calls a day,
--                                            34% of the API requests of 2026-12-06, each echoed back in the hero's next frame)
--   The town keepalives were the second costliest thing the database ran for players, after hr_load, and most of them came from
--   pages nobody was looking at.
--
-- ── THE CONTRACT ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
-- hr_put_client_states(p_puts jsonb, p_idem uuid)                       NEW, authenticated; REPLACES hr_put_client_state (dropped)
--   p_puts: {"<slot>": <patch>, ...}, 1..8 of the caller's own heroes, each patch a jsonb object; the whole put <= 256 KiB.
--   One client key a put. The server's rules are hr_put_client_state__ungated's, carried whole (2026-09-23-client-state-retired-
--   fields.sql): an AUTHORITY key in ANY patch refuses the whole put (forbidden_field, its slot), nothing stored or journalled; a
--   RETIRED key is stripped and journalled once a name a hero (retired_field). Each hero merges (`||`) under the hero's own lock,
--   lowest slot first (the house order of every hero verb: its advisory key, then its player_state row); a merge that changes
--   nothing writes nothing (no row, no frame); a hero whose merged state would pass 256 KiB is refused alone (`refused`), a slot
--   with no hero is named (`missing`); the others land. The answer is the decision for the key: {ok, bytes: {slot: n},
--   [stripped: {slot: [names]}], [refused: {slot: code}], [missing: [slot]]}, stored ONCE a put (player_intents, slot -1: the
--   account's), so a resent put answers it with `replayed` and moves nothing. The version is not bumped (client_state is outside
--   the record's version, 2026-08-28-client-state.sql). Rate: hr_rpc_gate 'client_state_put', 60 a minute, now a put an ACCOUNT.
-- hr_town_here(p_slots integer[], p_map text, p_away boolean default false)  REPLACES hr_town_here(p_slot, p_map), authenticated
--   1..8 distinct own slots on one town map: each hero not hunting is present (town_seen), its steered tile kept, stood on the
--   server's stand when it has none; the account's party merge once; the town's pending moves once. Answer {ok, me: {slot: stand
--   or null}, refused: {slot: code}}: a hunting or missing hero is refused ALONE (the call used to refuse whole for one slot).
--   30 calls a minute an ACCOUNT, as before (one call now stamps every hero).
--   p_away: THE PAGE IS HIDDEN (src/session/account-session.js, past awayAfterMs). The stamp holds the body present, and its
--   steered tile, until now() + 90 s (town_seen.away_until) instead of 30 s, so a hidden page says so once a minute
--   (TOWN_PRESENCE.keepaliveAwayMs) instead of three times. A shown stamp clears it. Display presence only: nothing is spent,
--   gated or crossed to another player by it but the body others see stand in town, which the server places.
-- town_seen.away_until timestamptz                                     NEW column (null: no hidden page holds the body)
--   Read where liveness is read, and nowhere else: hr_town_bodies_at (seen, seen_until, steered), hr_town_held, hr_town_live,
--   each RESTATED whole from the chain's body (§0 pins them) with `greatest(.., away_until - 30 s)` beside seen_at and the tile's
--   at, so hr_town_live_of, hr_town_view and every caller read one rule: present while the 30 s window from `seen` runs.
--
-- ── WHAT A PLAYER SEES ──────────────────────────────────────────────────────────────────────────────────────────────────────
-- Nothing new. A hidden page's heroes stand in town for everyone as before (Tyler 2026-10-19: playing is standing in town).
-- KNOWN: a page closed while hidden leaves its idle heroes standing up to 90 s, not 30 s (a working hero stands at its work
-- regardless: hr_town_live_of). A tile a hidden page walked to stays held to the same 90 s window, then the stand.
--
-- ── CONCURRENCY / EXPLOIT / COST ───────────────────────────────────────────────────────────────────────────────────────────
-- The put: the key's lock first (hr_intent_replay KEY-HOLD: a second press of the key at once is intent_in_flight, nothing
-- moved), then the heroes in slot order, each its advisory key and its row, never a read-modify-write across a hop. One account
-- only (auth.uid(); a slot is a row of the caller's or `missing`), so no value reaches another player. The forged-key refusal and
-- the retired strips are the 2026-09-23 rules, unchanged; the deny and retired lists move here verbatim (§1).
-- The keepalive: auth.uid() only, the server's clock, own slots, a catalogue map; p_away can stretch the caller's own idle body
-- to 90 s, nothing else (a script could already stamp every 20 s). No gold, XP, item, price or name moves; nothing journalled
-- but the retired strips (hr_rejections, as before). No new table, policy, trigger or realtime message.
-- COST: a hide, a return or a stamp of four heroes is one request and one player_intents row (was four and four); four parked
-- heroes are one keepalive a 20 s (was three or four), one a minute while hidden (was twelve: three heres and a move each 20 s).
-- At 100x today's accounts the keepalive's rows are town_seen's (one a hero, upserted) and nothing grows.
--
-- EDGE: none. CLIENT: src/session/residue-put.js (one writer an account; CharacterSession.flushResidue hands it its patch),
--   src/session/town-here.js (one keepalive an account; TownPresence asks it), src/session/account-session.js (both, and away).
-- ORDER: 1183 in its name, after every file on its base (2027-01-28-town-stands.sql and 2026-09-23-client-state-retired-
--   fields.sql's bodies are the ones §0 pins). After apply: live-hash-drift --live --write (the five bodies and the two drops),
--   schema-drift baseline moved (town_seen's column, the functions), restore-census unchanged (no table, no seeded row).
-- REVERSIBLE: drop the two new verbs and the column, restate hr_put_client_state(+__ungated) from 2026-09-23-client-state-
--   retired-fields.sql / 2026-08-28-client-state.sql, hr_town_here from 2027-01-28-town-stands.sql, the three readers from the
--   chain, and the two baseline rows. A page of before this file asks two verbs that are gone (no back-compat, CLAUDE.md §1).
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PINS ───────────────────────────────────────────
-- Each restated or dropped body is the chain's (its md5, carriage returns removed), or already this file's (a second apply).
do $mig$
declare v_md5 text; r record;
begin
  if to_regclass('public.town_seen') is null or to_regclass('public.town_positions') is null or to_regclass('public.player_intents') is null then
    raise exception 'PRECONDITION: apply 2027-01-28-town-stands.sql first (town_seen, town_positions)'; end if;
  if to_regprocedure('public.hr_intent_replay(uuid,integer,uuid,text)') is null or to_regprocedure('public.hr_town_me(uuid,integer)') is null then
    raise exception 'PRECONDITION: hr_intent_replay and hr_town_me must exist'; end if;
  for r in select * from (values
      ('public.hr_put_client_state(integer,jsonb,uuid)',          '264dbf1c5b52243960ffb96d3c1f560e'),
      ('public.hr_put_client_state__ungated(integer,jsonb,uuid)', 'cceb97c5062a6d95ac29e8ede7013b33'),
      ('public.hr_town_here(integer,text)',                      '6b1624f19cc8f3e459b9093010a291ae')) x(sig, pin) loop
    if to_regprocedure(r.sig) is not null then
      select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure(r.sig);
      if v_md5 is distinct from r.pin then
        raise exception 'PIN: % is not the chain''s image (md5 %): another file moved it; re-derive this file', r.sig, v_md5; end if;
    end if;
  end loop;
  for r in select * from (values
      ('public.hr_town_bodies_at(text,integer,timestamp with time zone,uuid,integer)', '395c75b2a21fa286b7e3a2b7a5800776'),
      ('public.hr_town_held(text)',                                                    '462cd1ec31e537fddc14abd52898aa61'),
      ('public.hr_town_live(uuid,integer)',                                            'fc4da69bb7bb8ad9c9b8f697d9747cf9')) x(sig, pin) loop
    if to_regprocedure(r.sig) is null then raise exception 'PRECONDITION: % is missing', r.sig; end if;
    select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure(r.sig);
    if v_md5 is distinct from r.pin and position('PRESENCE-BATCH' in (select prosrc from pg_proc where oid = to_regprocedure(r.sig))) = 0 then
      raise exception 'PIN: % is neither the chain''s image nor this file''s (md5 %): another file moved it; re-derive', r.sig, v_md5; end if;
  end loop;
end $mig$;

-- ── §1 THE RESIDUE: ONE PUT AN ACCOUNT ──────────────────────────────────────
drop function if exists public.hr_put_client_state(integer, jsonb, uuid);
drop function if exists public.hr_put_client_state__ungated(integer, jsonb, uuid);

create or replace function public.hr_put_client_states__ungated(p_puts jsonb, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $function$
declare
  v_uid   uuid := auth.uid();
  c_cap   constant int := 262144;   -- 256 KiB: the whole put, and each hero's merged client_state
  c_most  constant int := 8;        -- heroes a put (an account plays at most four at once, CLAUDE.md §6)
  -- ── THE AUTHORITY DENY-LIST (2026-08-22, unchanged; 2026-09-23-client-state-retired-fields.sql) ─────────────────────────
  -- Every server-owned field, in both spellings. client_state is a SELF-ONLY residue store; a client naming one of these is
  -- forging or badly broken, so the WHOLE put is refused: nothing stored, nothing journalled as merely retired.
  v_deny  constant text[] := array[
    'gold','gems','hearth_tokens','hearthTokens',
    'skills','inventory','bank','equipment','rooms',
    'marks','restedXp','rested_xp','restedAt','rested_at',
    'farmPlots','farm','companions','offlineBudget'
  ];
  -- ── THE RETIRED LIST (2026-09-23, unchanged) ──────────────────────────────────────────────────────────────────────────────
  -- Names that WERE residue and whose fact the SERVER now owns: stripped and journalled, never refused (an honest stale tab).
  -- A NAME MOVES TO v_deny ONLY WHEN NO LIVE BUNDLE CAN STILL SEND IT (tools/vitals.mjs --refusals), never on a date.
  v_retired constant text[] := array[
    'buffs',
    'streak','autoEatPct','foodSlot','combatStyle','toolCarry','renownHigh',
    'heroSlotsUnlocked','ownedThemes','ownedCosmetics'
  ];
  v_key text; v_slot int; v_patch jsonb; v_cur jsonb; v_new jsonb; v_prev jsonb;
  v_strip text[]; v_bytes jsonb := '{}'; v_stripped jsonb := '{}'; v_refused jsonb := '{}'; v_missing int[] := '{}';
  r record;
begin
  -- PRESENCE-BATCH (1183-presence-batch.sql): every hero's residue of one burst, one request, one decision.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_idem is null then return jsonb_build_object('ok', false, 'error', 'missing_idem'); end if;
  if p_puts is null or jsonb_typeof(p_puts) <> 'object' or p_puts = '{}'::jsonb then
    return jsonb_build_object('ok', false, 'error', 'bad_patch'); end if;
  if octet_length(p_puts::text) > c_cap then return jsonb_build_object('ok', false, 'error', 'patch_too_large', 'cap', c_cap); end if;
  if (select count(*) from jsonb_object_keys(p_puts)) > c_most then return jsonb_build_object('ok', false, 'error', 'bad_slot'); end if;
  for r in select e.key, e.value from jsonb_each(p_puts) e loop
    -- two tests, not one OR: SQL does not promise to stop before the cast of a key that is no number
    if r.key !~ '^(0|[1-9][0-9]?)$' then return jsonb_build_object('ok', false, 'error', 'bad_slot'); end if;
    if r.key::int > 32 then return jsonb_build_object('ok', false, 'error', 'bad_slot'); end if;
    if jsonb_typeof(r.value) <> 'object' then return jsonb_build_object('ok', false, 'error', 'bad_patch', 'slot', r.key::int); end if;
  end loop;

  -- ── REJECT ANY AUTHORITY KEY, IN ANY HERO'S PATCH, BEFORE ANYTHING ELSE ────
  for r in select e.key, e.value from jsonb_each(p_puts) e order by e.key::int loop
    foreach v_key in array v_deny loop
      if r.value ? v_key then
        return jsonb_build_object('ok', false, 'error', 'forbidden_field', 'field', v_key, 'slot', r.key::int);
      end if;
    end loop;
  end loop;

  -- ── THE KEY: one decision a put, read under the key's own lock (account-wide: slot -1) ────
  v_prev := public.hr_intent_replay(v_uid, -1, p_idem, 'client_state_puts');
  if v_prev ->> 'error' in ('intent_mismatch', 'intent_in_flight') then return v_prev; end if;
  if v_prev is not null then return v_prev || jsonb_build_object('replayed', true); end if;

  -- ── EACH HERO, LOWEST SLOT FIRST: its key, its row, its merge ──────────────
  for v_slot in select k::int from jsonb_object_keys(p_puts) k order by 1 loop
    perform pg_advisory_xact_lock(hashtextextended(v_uid::text || ':' || v_slot::text, 0));
    select coalesce(ps.client_state, '{}'::jsonb) into v_cur from public.player_state ps
     where ps.user_id = v_uid and ps.slot = v_slot for update;
    if not found then v_missing := v_missing || v_slot; continue; end if;
    v_patch := p_puts -> v_slot::text;
    v_strip := array[]::text[];
    foreach v_key in array v_retired loop
      if v_patch ? v_key then v_patch := v_patch - v_key; v_strip := v_strip || v_key; end if;
    end loop;
    -- a retired key already in v_cur is left alone: inert (residueOf reads only RESIDUE_FIELDS), and evicting it is a write to tidy
    v_new := v_cur || v_patch;
    if octet_length(v_new::text) > c_cap then
      v_refused := v_refused || jsonb_build_object(v_slot::text, 'state_too_large'); continue; end if;
    if v_new is distinct from v_cur then
      update public.player_state set client_state = v_new, updated_at = now() where user_id = v_uid and slot = v_slot;
    end if;
    -- the strips, once a name a hero, only for a merge that landed (hr_record_rejection never costs the put)
    foreach v_key in array v_strip loop
      perform public.hr_record_rejection(v_uid, v_slot, 'client_state_put', 'retired_field', jsonb_build_object('field', v_key, 'why', v_key), 1);
    end loop;
    if array_length(v_strip, 1) is not null then v_stripped := v_stripped || jsonb_build_object(v_slot::text, to_jsonb(v_strip)); end if;
    v_bytes := v_bytes || jsonb_build_object(v_slot::text, octet_length(v_new::text));
  end loop;

  v_prev := jsonb_build_object('ok', true, 'bytes', v_bytes);
  if v_stripped <> '{}'::jsonb then v_prev := v_prev || jsonb_build_object('stripped', v_stripped); end if;
  if v_refused <> '{}'::jsonb then v_prev := v_prev || jsonb_build_object('refused', v_refused); end if;
  if cardinality(v_missing) > 0 then v_prev := v_prev || jsonb_build_object('missing', to_jsonb(v_missing)); end if;
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, -1, 'client_state_puts', v_prev, now())
    on conflict (user_id, intent_id) do nothing;
  return v_prev;
end $function$;

create or replace function public.hr_put_client_states(p_puts jsonb, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $function$
declare v jsonb;
begin
  -- PRESENCE-BATCH (1183-presence-batch.sql): the gate the per-hero put had, now spent once an account a burst.
  if not public.hr_rpc_gate('client_state_put') then
    return jsonb_build_object('ok', false, 'error', 'rate_limited');
  end if;
  v := public.hr_put_client_states__ungated($1, $2);
  -- a refusal is filed under the hero it names (forbidden_field: the hero whose patch forged), else the account's
  return public.hr_note_rejection('hr_put_client_states', case when v->>'slot' ~ '^[0-9]{1,2}$' then (v->>'slot')::int end, v);
end $function$;

revoke execute on function public.hr_put_client_states__ungated(jsonb, uuid) from public, anon, authenticated, service_role;
revoke execute on function public.hr_put_client_states(jsonb, uuid) from public, anon, service_role;
grant execute on function public.hr_put_client_states(jsonb, uuid) to authenticated;
delete from public.hr_client_rpc_baseline where grantee = 'authenticated' and proname in ('hr_put_client_state', 'hr_put_client_states');
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_put_client_states', 'p_puts jsonb, p_idem uuid', 'authenticated',
   'added 2026-12-07 (1183-presence-batch): every open hero''s display residue of one burst, one put an account (was hr_put_client_state, a put a hero); authority keys refuse the whole put, retired keys are stripped; idempotent; 60/min');
-- the Game Master's wall admits a verb BY NAME (2027-03-13-gm-tools.sql): its own residue goes through the new name, the old one leaves
insert into public.hr_gm_wall_allow (rpc, why) values ('hr_put_client_states', 'its own residue') on conflict (rpc) do nothing;
delete from public.hr_gm_wall_allow where rpc = 'hr_put_client_state';

-- ── §2 THE TOWN: ONE KEEPALIVE AN ACCOUNT, A SLOWER ONE WHILE HIDDEN ──────────
alter table public.town_seen add column if not exists away_until timestamptz;
comment on column public.town_seen.away_until is
  'PRESENCE-BATCH (1183-presence-batch.sql): a hidden page''s keepalive (hr_town_here p_away) holds the body present, and its steered tile, to this instant; null otherwise. Read only by hr_town_bodies_at, hr_town_held and hr_town_live.';

drop function if exists public.hr_town_here(integer, text);
create or replace function public.hr_town_here(p_slots integer[], p_map text, p_away boolean default false)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $function$
declare
  c_per_min constant int := 30;                           -- calls a minute, an ACCOUNT (one stamps every hero it names)
  c_away    constant interval := interval '90 seconds';  -- a hidden page's hold (TOWN_PRESENCE.keepaliveAwayMs asks inside it)
  v_uid  uuid := auth.uid();
  v_slot int; v_r jsonb; v_no jsonb := '{}'; v_stood int[] := '{}'; v_me jsonb;
begin
  -- PRESENCE-BATCH (1183-presence-batch.sql): every parked hero of the account in one stamp; a refusal is that hero's alone.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  perform public.hr_access_check();
  if not public.hr_flag_on('town_presence') then return jsonb_build_object('ok', true, 'off', true); end if;
  if p_slots is null or cardinality(p_slots) < 1 or cardinality(p_slots) > 8 or array_position(p_slots, null) is not null
     or exists (select 1 from unnest(p_slots) s where s < 0 or s > 32)
     or (select count(distinct s) from unnest(p_slots) s) <> cardinality(p_slots) then
    return jsonb_build_object('ok', false, 'error', 'bad_slot'); end if;
  if not public.hr_rate_ok(v_uid, 'town_here', c_per_min, interval '1 minute') then
    return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if not exists (select 1 from public.hr_town_maps where map_id = p_map) then
    return jsonb_build_object('ok', false, 'error', 'bad_map'); end if;
  for v_slot in select s from unnest(p_slots) s order by s loop
    if not exists (select 1 from public.player_state ps where ps.user_id = v_uid and ps.slot = v_slot) then
      v_no := v_no || jsonb_build_object(v_slot::text, 'no_character'); continue; end if;
    if exists (select 1 from public.hunt_sessions h where h.user_id = v_uid and h.slot = v_slot and h.ended_at is null) then
      v_no := v_no || jsonb_build_object(v_slot::text, 'hunting'); continue; end if;
    -- its own pending changes first (its hunt just ended), so it is placed where they say
    perform public.hr_town_moves_settle(p_map, 4, v_uid, v_slot);
    -- present: 30 s from now for a shown page, held to away_until for a hidden one (a shown stamp lets the hold go)
    insert into public.town_seen as ts (user_id, slot, seen_at, away_until)
      values (v_uid, v_slot, now(), case when p_away then now() + c_away end)
      on conflict (user_id, slot) do update set seen_at = excluded.seen_at, away_until = excluded.away_until;
    -- a steered tile stays where the hero was left (a switch is not a move)
    update public.town_positions set at = now() where user_id = v_uid and slot = v_slot and map_id = p_map;
    if not exists (select 1 from public.town_bodies b where b.user_id = v_uid and b.slot = v_slot and b.map_id = p_map and b.station_id is not null) then
      v_r := public.hr_town_place_pointer(v_uid, v_slot, p_map);
      if v_r->>'ok' is distinct from 'true' then
        v_no := v_no || jsonb_build_object(v_slot::text, coalesce(v_r->>'error', 'refused')); continue; end if;
    end if;
    v_stood := v_stood || v_slot;
  end loop;
  -- the account's party stands together (once a call, not once a hero), then the town's pending moves
  if cardinality(v_stood) > 0 then perform public.hr_town_merge_party(v_uid, p_map); end if;
  perform public.hr_town_moves_settle(p_map, 8);
  select coalesce(jsonb_object_agg(s::text, public.hr_town_me(v_uid, s)), '{}'::jsonb) into v_me from unnest(v_stood) s;
  return jsonb_build_object('ok', true, 'me', v_me, 'refused', v_no);
end $function$;
revoke execute on function public.hr_town_here(integer[], text, boolean) from public, anon, service_role;
grant execute on function public.hr_town_here(integer[], text, boolean) to authenticated;
update public.hr_client_rpc_baseline
   set identity_args = 'p_slots integer[], p_map text, p_away boolean',
       note = 'added 2027-01-26 (town-stands), one call an account since 2026-12-07 (1183-presence-batch): the parked heroes named are present in town (no tile; the server stand from each activity pointer); a hunting or missing hero refused alone; p_away holds the body 90 s (a hidden page); 30/min'
 where grantee = 'authenticated' and proname = 'hr_town_here';

-- ── §3 THE READERS OF PRESENCE: ONE RULE, THE HOLD BESIDE THE STAMP ─────────
-- RESTATED WHOLE from the chain's bodies (§0 pins them); PRESENCE-BATCH marks the change: `seen` is the latest of the stamp, the
-- steered tile's keepalive and a hidden page's hold less the 30 s window, so the window from `seen` ends at the hold.
create or replace function public.hr_town_bodies_at(p_map text, p_inst integer, p_since timestamp with time zone, p_user uuid default null::uuid, p_slot integer default null::integer)
returns table(user_id uuid, slot integer, station_id text, stand_no integer, why text, since timestamp with time zone, x integer, y integer, gx integer, gy integer, dir text, sx integer, sy integer, held boolean, kind text, quiet boolean, seen timestamp with time zone, changed timestamp with time zone, seen_until timestamp with time zone)
language sql stable set search_path = public, pg_catalog as $function$
  select b.user_id, b.slot::int, b.station_id, b.stand_no::int, b.why, b.since,
         (case when q.steered then tp.x when q.walking then b.from_x else s.x end)::int,
         (case when q.steered then tp.y when q.walking then b.from_y else s.y end)::int,
         (case when q.steered then tp.gx else s.x end)::int,
         (case when q.steered then tp.gy else s.y end)::int,
         case when q.steered then tp.dir else s.dir end,
         s.x::int, s.y::int,
         b.station_id is not null and s.x is not null,
         ps.active_kind, coalesce(ps.presence_quiet, false),
         q.seen,
         greatest(b.changed_at, case when q.steered then tp.moved_at end),
         q.seen + interval '30 seconds'
    from (select t.* from public.town_bodies t
           where p_user is null and t.map_id = p_map and t.inst = p_inst and t.station_id is not null
          union all
          select t.* from public.town_bodies t
           where p_user is null and p_since is not null and t.map_id = p_map and t.inst = p_inst
             and t.station_id is null and t.changed_at > p_since
          union all
          select t.* from public.town_bodies t
           where p_user is not null and t.user_id = p_user and t.slot = p_slot) b
    left join public.hr_town_stands s on s.map_id = b.map_id and s.station_id = b.station_id and s.stand_no = b.stand_no
    left join public.town_positions tp on tp.user_id = b.user_id and tp.slot = b.slot
    left join public.town_seen ts on ts.user_id = b.user_id and ts.slot = b.slot
    left join public.player_state ps on ps.user_id = b.user_id and ps.slot = b.slot
    cross join lateral (select
        -- PRESENCE-BATCH (1183-presence-batch.sql): a hidden page's hold (away_until) counts as a stamp 30 s before it
        greatest(ts.seen_at, tp.at, ts.away_until - interval '30 seconds') as seen,
        (tp.user_id is not null and tp.map_id = b.map_id
         and greatest(tp.at, ts.away_until - interval '30 seconds') > now() - interval '30 seconds'
         and tp.moved_at is not null and tp.moved_at > b.since) as steered,
        (b.from_x is not null and s.x is not null
         and now() < b.since + make_interval(secs => sqrt(power(s.x - b.from_x, 2) + power(s.y - b.from_y, 2)) / 3.2 + 1)) as walking) q
$function$;

create or replace function public.hr_town_held(p_map text)
returns table(user_id uuid, slot integer, inst integer, live boolean)
language sql stable set search_path = public, pg_catalog as $function$
  -- PRESENCE-BATCH (1183-presence-batch.sql): a hidden page's hold counts as a stamp 30 s before it
  select b.user_id, b.slot::int, b.inst::int,
         public.hr_town_live_of(ps.active_kind, greatest(ts.seen_at, tp.at, ts.away_until - interval '30 seconds'),
           exists (select 1 from public.hunt_sessions h where h.user_id = b.user_id and h.slot = b.slot and h.ended_at is null))
    from public.town_bodies b
    left join public.player_state ps on ps.user_id = b.user_id and ps.slot = b.slot
    left join public.town_seen ts on ts.user_id = b.user_id and ts.slot = b.slot
    left join public.town_positions tp on tp.user_id = b.user_id and tp.slot = b.slot
   where b.map_id = p_map and b.station_id is not null
$function$;

create or replace function public.hr_town_live(p_user uuid, p_slot integer)
returns boolean language sql stable security definer set search_path = public, pg_catalog as $function$
  -- PRESENCE-BATCH (1183-presence-batch.sql): a hidden page's hold counts as a stamp 30 s before it
  select public.hr_town_live_of(
    (select ps.active_kind from public.player_state ps where ps.user_id = p_user and ps.slot = p_slot),
    greatest((select ts.seen_at from public.town_seen ts where ts.user_id = p_user and ts.slot = p_slot),
             (select tp.at from public.town_positions tp where tp.user_id = p_user and tp.slot = p_slot),
             (select ts.away_until - interval '30 seconds' from public.town_seen ts where ts.user_id = p_user and ts.slot = p_slot)),
    exists (select 1 from public.hunt_sessions h where h.user_id = p_user and h.slot = p_slot and h.ended_at is null))
$function$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──────────
-- (a) the surface: the two verbs authenticated's alone, the ungated core nobody's, the two old verbs gone, their baseline rows
-- (b) the put: two heroes in one put land in one decision; the same key answers it again and moves nothing; a no-op writes no row;
--     an authority key in either hero refuses the whole put; a retired key is stripped and journalled for its hero alone; a slot with
--     no hero is named while the other lands; another verb's key is intent_mismatch
-- (c) the keepalive: one call stands both heroes and answers both stands; a missing hero is refused alone (a hunting one takes the
--     same branch: tests/town-stands.mjs TS-3 drives it on a real hunt); a bad slot list or map is refused
-- (d) the hold: a hidden stamp holds an idle body past 30 s up to away_until and no further, keeps its steered tile, and a shown
--     stamp lets the hold go; the three readers agree
do $chk$
declare
  c_a constant uuid := '000000c0-0000-4000-a000-0000118100a1';
  c_b constant uuid := '000000c0-0000-4000-a000-0000118100b1';
  k1  constant uuid := '000000c0-0000-4000-b000-000011810001';
  v jsonb; v2 jsonb; v_t timestamptz; v_n int; v_town text; v_live boolean; v_held boolean; r record;
begin
  -- (a)
  if to_regprocedure('public.hr_put_client_state(integer,jsonb,uuid)') is not null
     or to_regprocedure('public.hr_put_client_state__ungated(integer,jsonb,uuid)') is not null
     or to_regprocedure('public.hr_town_here(integer,text)') is not null then
    raise exception 'presence-batch §4(a): an old verb is still there'; end if;
  if not has_function_privilege('authenticated', 'public.hr_put_client_states(jsonb,uuid)', 'execute')
     or has_function_privilege('anon', 'public.hr_put_client_states(jsonb,uuid)', 'execute')
     or has_function_privilege('authenticated', 'public.hr_put_client_states__ungated(jsonb,uuid)', 'execute')
     or has_function_privilege('anon', 'public.hr_put_client_states__ungated(jsonb,uuid)', 'execute')
     or not has_function_privilege('authenticated', 'public.hr_town_here(integer[],text,boolean)', 'execute')
     or has_function_privilege('anon', 'public.hr_town_here(integer[],text,boolean)', 'execute') then
    raise exception 'presence-batch §4(a): a grant is wrong'; end if;
  for r in select * from (values ('hr_put_client_states', 'public.hr_put_client_states(jsonb,uuid)'),
                                 ('hr_town_here', 'public.hr_town_here(integer[],text,boolean)')) x(n, sig) loop
    if (select count(*) from public.hr_client_rpc_baseline where grantee = 'authenticated' and proname = r.n
          and identity_args = pg_get_function_identity_arguments(r.sig::regprocedure)) <> 1 then
      raise exception 'presence-batch §4(a): % has no baseline row of its arguments', r.n; end if;
  end loop;
  if exists (select 1 from public.hr_client_rpc_baseline where proname = 'hr_put_client_state') then
    raise exception 'presence-batch §4(a): the old put kept its baseline row'; end if;
  perform public.hr_assert_grant_hygiene(true);

  select map_id into v_town from public.hr_town_maps where main;
  begin
    update public.hr_flags set enabled = true where key = 'town_presence';
    foreach v in array array[to_jsonb(c_a::text), to_jsonb(c_b::text)] loop
      insert into auth.users (id) values ((v #>> '{}')::uuid) on conflict (id) do nothing;
      insert into public.hr_access_allowlist (user_id, note) values ((v #>> '{}')::uuid, 'presence-batch §4') on conflict (user_id) do nothing;
    end loop;
    perform set_config('request.jwt.claim.sub', c_a::text, true);
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'presence-batch §4-harness: hr_create_character(0) refused: %', v; end if;
    v := public.hr_create_character(1);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'presence-batch §4-harness: hr_create_character(1) refused: %', v; end if;
    delete from public.hr_rate_counters where user_id in (c_a, c_b);

    -- (b) two heroes, one put
    v := public.hr_put_client_states('{"0": {"panelAlpha": 70}, "1": {"bagView": {"cat": "all"}, "buffs": [1]}}'::jsonb, k1);
    if coalesce(v->>'ok', '') <> 'true' or v->'bytes' ? '0' is not true or v->'bytes' ? '1' is not true
       or v->'stripped'->'1' is distinct from '["buffs"]'::jsonb or v ? 'missing' then
      raise exception 'presence-batch §4(b): the two-hero put answered %', v; end if;
    if (select client_state->'panelAlpha' from public.player_state where user_id = c_a and slot = 0) is distinct from '70'::jsonb
       or (select client_state->'bagView' from public.player_state where user_id = c_a and slot = 1) is distinct from '{"cat":"all"}'::jsonb
       or (select client_state ? 'buffs' from public.player_state where user_id = c_a and slot = 1) then
      raise exception 'presence-batch §4(b): the two heroes did not each keep their own patch'; end if;
    if (select count(*) from public.hr_rejections where user_id = c_a and code = 'retired_field' and slot = 1) <> 1
       or exists (select 1 from public.hr_rejections where user_id = c_a and code = 'retired_field' and slot = 0) then
      raise exception 'presence-batch §4(b): the retired strip was not journalled for its hero alone'; end if;
    if (select count(*) from public.player_intents where user_id = c_a and intent = 'client_state_puts') <> 1 then
      raise exception 'presence-batch §4(b): a put is not one decision'; end if;
    -- the same key: the same answer, replayed, nothing moved
    update public.player_state set client_state = client_state || '{"panelAlpha": 40}'::jsonb where user_id = c_a and slot = 0;
    v2 := public.hr_put_client_states('{"0": {"panelAlpha": 70}, "1": {"bagView": {"cat": "all"}, "buffs": [1]}}'::jsonb, k1);
    if v2 is distinct from (v || jsonb_build_object('replayed', true))
       or (select client_state->'panelAlpha' from public.player_state where user_id = c_a and slot = 0) is distinct from '40'::jsonb then
      raise exception 'presence-batch §4(b): the same key answered % (first %) or merged again', v2, v; end if;
    -- a merge that changes nothing writes nothing
    update public.player_state set updated_at = now() - interval '1 hour' where user_id = c_a and slot = 1;
    select updated_at into v_t from public.player_state where user_id = c_a and slot = 1;
    v2 := public.hr_put_client_states('{"1": {"bagView": {"cat": "all"}}}'::jsonb, gen_random_uuid());
    if coalesce(v2->>'ok', '') <> 'true' or (select updated_at from public.player_state where user_id = c_a and slot = 1) is distinct from v_t then
      raise exception 'presence-batch §4(b): a put that changed nothing wrote the row (%)', v2; end if;
    -- an authority key in either hero refuses the whole put, before any strip is filed (the other hero's retired key files nothing)
    v2 := public.hr_put_client_states('{"0": {"panelAlpha": 90, "buffs": [1]}, "1": {"gold": 999999}}'::jsonb, gen_random_uuid());
    if v2->>'error' is distinct from 'forbidden_field' or v2->>'slot' is distinct from '1'
       or (select client_state->'panelAlpha' from public.player_state where user_id = c_a and slot = 0) is distinct from '40'::jsonb
       or exists (select 1 from public.hr_rejections where user_id = c_a and code = 'retired_field' and slot = 0) then
      raise exception 'presence-batch §4(b): a forged key in one hero answered %, let the other land or filed its strip', v2; end if;
    -- a slot with no hero is named and files nothing; the other lands
    v2 := public.hr_put_client_states('{"0": {"panelAlpha": 60}, "3": {"panelAlpha": 60, "buffs": [1]}}'::jsonb, gen_random_uuid());
    if coalesce(v2->>'ok', '') <> 'true' or v2->'missing' is distinct from '[3]'::jsonb
       or (select client_state->'panelAlpha' from public.player_state where user_id = c_a and slot = 0) is distinct from '60'::jsonb
       or exists (select 1 from public.hr_rejections where user_id = c_a and code = 'retired_field' and slot = 3) then
      raise exception 'presence-batch §4(b): a missing hero answered % or filed a strip that did not happen', v2; end if;
    -- shapes refused before anything is read
    if public.hr_put_client_states('{"a": {}}'::jsonb, gen_random_uuid())->>'error' is distinct from 'bad_slot'
       or public.hr_put_client_states('{"33": {}}'::jsonb, gen_random_uuid())->>'error' is distinct from 'bad_slot'
       or public.hr_put_client_states('{"00": {}}'::jsonb, gen_random_uuid())->>'error' is distinct from 'bad_slot'
       or public.hr_put_client_states('{"0": [1]}'::jsonb, gen_random_uuid())->>'error' is distinct from 'bad_patch'
       or public.hr_put_client_states('[]'::jsonb, gen_random_uuid())->>'error' is distinct from 'bad_patch'
       or public.hr_put_client_states('{"0": {}}'::jsonb, null)->>'error' is distinct from 'missing_idem' then
      raise exception 'presence-batch §4(b): a malformed put was not refused'; end if;
    -- another verb's key is not this put's decision
    insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
      values (c_a, '000000c0-0000-4000-b000-000011810009', 0, 'client_state_put', '{"ok": true}'::jsonb, now());
    v2 := public.hr_put_client_states('{"0": {"panelAlpha": 50}}'::jsonb, '000000c0-0000-4000-b000-000011810009');
    if v2->>'error' is distinct from 'intent_mismatch' then raise exception 'presence-batch §4(b): another verb''s key answered %', v2; end if;
    -- another account's heroes are not reachable: its slots are its own rows
    perform set_config('request.jwt.claim.sub', c_b::text, true);
    v2 := public.hr_put_client_states('{"0": {"panelAlpha": 50}}'::jsonb, gen_random_uuid());
    if v2->'missing' is distinct from '[0]'::jsonb or (select client_state->'panelAlpha' from public.player_state where user_id = c_a and slot = 0) is distinct from '60'::jsonb then
      raise exception 'presence-batch §4(b): a put reached another account (%)', v2; end if;

    -- (c) one keepalive, both heroes
    perform set_config('request.jwt.claim.sub', c_a::text, true);
    update public.player_state set active_kind = 'idle', active_id = null where user_id = c_a;
    v := public.hr_town_here(array[1, 0], v_town);
    if coalesce(v->>'ok', '') <> 'true' or v->'refused' <> '{}'::jsonb
       or jsonb_typeof(v->'me'->'0') <> 'object' or jsonb_typeof(v->'me'->'1') <> 'object' then
      raise exception 'presence-batch §4(c): the two-hero keepalive answered %', v; end if;
    if (select count(*) from public.town_seen where user_id = c_a and away_until is null and seen_at = now()) <> 2
       or (select count(*) from public.town_bodies where user_id = c_a and map_id = v_town and station_id is not null) <> 2 then
      raise exception 'presence-batch §4(c): the keepalive did not stand both heroes'; end if;
    if public.hr_town_here(array[0, 0], v_town)->>'error' is distinct from 'bad_slot'
       or public.hr_town_here(array[]::int[], v_town)->>'error' is distinct from 'bad_slot'
       or public.hr_town_here(array[0, null], v_town)->>'error' is distinct from 'bad_slot'
       or public.hr_town_here(array[0, 1, 2, 3, 4, 5, 6, 7, 8], v_town)->>'error' is distinct from 'bad_slot'
       or public.hr_town_here(array[0], 'nowhere')->>'error' is distinct from 'bad_map' then
      raise exception 'presence-batch §4(c): a bad call was not refused'; end if;
    v := public.hr_town_here(array[0, 4], v_town);
    if coalesce(v->>'ok', '') <> 'true' or v->'refused'->>'4' is distinct from 'no_character' or jsonb_typeof(v->'me'->'0') <> 'object' then
      raise exception 'presence-batch §4(c): a missing hero was not refused alone: %', v; end if;

    -- (d) the hold: an idle body stamped 40 s ago is gone from the town; held by a hidden page, it stands until the hold ends
    update public.town_seen set seen_at = now() - interval '40 seconds', away_until = null where user_id = c_a and slot = 0;
    update public.town_positions set at = now() - interval '40 seconds' where user_id = c_a and slot = 0;
    if public.hr_town_live(c_a, 0) then raise exception 'presence-batch §4(d)-harness: a 40 s old stamp still reads live'; end if;
    update public.town_seen set away_until = now() + interval '20 seconds' where user_id = c_a and slot = 0;
    select h.live into v_held from public.hr_town_held(v_town) h where h.user_id = c_a and h.slot = 0;
    if not public.hr_town_live(c_a, 0) or v_held is distinct from true
       or (select b.seen_until from public.town_bodies tb cross join lateral public.hr_town_bodies_at(tb.map_id, tb.inst, null, c_a, 0) b
            where tb.user_id = c_a and tb.slot = 0) is distinct from now() + interval '20 seconds' then
      raise exception 'presence-batch §4(d): a held body does not stand to its hold'; end if;
    update public.town_seen set away_until = now() - interval '1 second' where user_id = c_a and slot = 0;
    select h.live into v_held from public.hr_town_held(v_town) h where h.user_id = c_a and h.slot = 0;
    if public.hr_town_live(c_a, 0) or v_held is distinct from false then
      raise exception 'presence-batch §4(d): a body stands past its hold'; end if;
    -- a hidden page's stamp sets the hold 90 s out; a shown one lets it go
    delete from public.hr_rate_counters where user_id = c_a;
    v := public.hr_town_here(array[0], v_town, true);
    if coalesce(v->>'ok', '') <> 'true' or (select away_until from public.town_seen where user_id = c_a and slot = 0) is distinct from now() + interval '90 seconds' then
      raise exception 'presence-batch §4(d): a hidden stamp did not hold 90 s (%)', v; end if;
    v := public.hr_town_here(array[0], v_town);
    if (select away_until from public.town_seen where user_id = c_a and slot = 0) is not null then
      raise exception 'presence-batch §4(d): a shown stamp kept the hold'; end if;
    -- the hold keeps a steered tile: walked off its stand 40 s ago, held, the body reads its tile, not its stand
    insert into public.town_positions as tp (user_id, slot, map_id, x, y, gx, gy, dir, at, moved_at)
      select c_a, 0, v_town, b.sx + 1, b.sy, b.sx + 1, b.sy, 's', now() - interval '40 seconds', now() - interval '40 seconds'
        from public.town_bodies tb cross join lateral public.hr_town_bodies_at(tb.map_id, tb.inst, null, c_a, 0) b where tb.user_id = c_a and tb.slot = 0
      on conflict (user_id, slot) do update set map_id = excluded.map_id, x = excluded.x, y = excluded.y, gx = excluded.gx, gy = excluded.gy,
        dir = excluded.dir, at = excluded.at, moved_at = excluded.moved_at;
    update public.town_bodies set since = now() - interval '1 minute' where user_id = c_a and slot = 0;
    update public.town_seen set seen_at = now() - interval '40 seconds', away_until = now() + interval '20 seconds' where user_id = c_a and slot = 0;
    select count(*) into v_n from public.town_bodies tb cross join lateral public.hr_town_bodies_at(tb.map_id, tb.inst, null, c_a, 0) b
     where tb.user_id = c_a and tb.slot = 0 and b.x = b.sx + 1;
    if v_n <> 1 then raise exception 'presence-batch §4(d): a held body lost its steered tile'; end if;
    update public.town_seen set away_until = null where user_id = c_a and slot = 0;
    select count(*) into v_n from public.town_bodies tb cross join lateral public.hr_town_bodies_at(tb.map_id, tb.inst, null, c_a, 0) b
     where tb.user_id = c_a and tb.slot = 0 and b.x = b.sx;
    if v_n <> 1 then raise exception 'presence-batch §4(d): an unheld 40 s old steered tile still reads'; end if;
    raise exception using errcode = 'HR181', message = 'presence-batch §4 complete - rolling back';
  exception when sqlstate 'HR181' then
    null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from public.player_state where user_id in (c_a, c_b))
     or exists (select 1 from public.player_intents where user_id in (c_a, c_b))
     or exists (select 1 from public.town_seen where user_id in (c_a, c_b)) then
    raise exception 'presence-batch §4: a probe row outlived the check'; end if;
end $chk$;
