-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1184-frame-slim.sql — A HERO NOBODY IS LOOKING AT GETS A GLANCE, NOT ITS WHOLE CHARACTER, AT EACH SETTLE
--   (lane/frame-slim, backend-architect, 2026-12-07; server-cost W1 from lane/hunt-wire-measure).
--
-- STATUS: supabase/migration-notes/1184-frame-slim.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after every file on its base. It restates FOUR bodies whole, each
--   PINNED in §0 on the chain-end image it was written over (hr_frame_send 1126, hr_frame_own_held 2027-03-31, hr_social_poll 1114,
--   hr_time_blocks_view 1090), and adds four. Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §7
--   self-check.
-- EDGE: none (hr-accrue sends no frame; pack-edge --hash unmoved).
-- CLIENT: src/session/envelope.js glanceOf / applyEnvelope, src/session/character-session.js onFrame / whenCurrent, src/session/
--   account-session.js (purse and Storage from a glance), src/shell/command-model.js (the strip's bars), src/app/boot.js (a switch
--   waits for the hero's whole state). EITHER ORDER IS SAFE: a new client against the old server never sees a glance; an old client
--   against this file refuses a `t:'glance'` as malformed (envelope.js frameEnvelope) and keeps its record (its off-screen bars then
--   step only at whole frames until it reloads onto the new build).
-- NOT HERE, ON PURPOSE: frames still carry `client_state`. Stripping it (hr_frame_payload) would reset an OLD page's residue at every
--   pushed frame, and the residue holds the session-recording opt-out (src/session/replay-pref.js; REPLAY.defaultOn is true): an
--   opted-out player's old tab would start recording until it reloaded. The client half (envelope.js keeps the record's residue when a
--   frame names none, session-core ENV-3) ships now; the server strip is a later one-line file once no old client is left (measured,
--   as the retired-field rule is). A glance carries no client_state, so the off-screen heroes' frames already stopped echoing it.
--
-- ── WHY (measured: tools/qa/hunt-wire.local.mjs, a 4-hero own party in the Millrace Sewer, the leader on screen) ────────────────
-- Every settle that committed pushed EVERY open member its whole character: a fresh hr_state_of (45-82 ms a hero on the local
-- replay, 42 ms on production 2026-11-10) and a delta of every section the save moved (hunt 6-7 KB with the whole pose, the analyzer
-- 4 KB, party, shop, time_blocks, titles, flame: 13-20 KB). Three of the four heroes were not on any screen. Their tab shows only a
-- strip (src/app/character-strip.js): HP, mana and stamina bars and what each is doing; switching to one already asks the server at
-- once (character-session.js setViewed -> page-away.js backHello). So most of every settle's database time and egress built and
-- shipped a character no one was looking at.
--
-- ── THE CONTRACT ─────────────────────────────────────────────────────────────
-- §1 COLUMNS. character_presence.viewed_at: the server instant a client last said it SHOWS this hero (null: never). hr_frame_memo.
--      acct_sum: the 16-hex md5 prefix of the account Storage (`bank`) the topic's client last received, by a whole/delta frame or a
--      glance. hr_tick_config.frame_glance_s (NOT NULL DEFAULT 600, 0..3600): 0 = every settle frame whole, as before this file.
--      WHY 600: the alert lines a settle writes no event for (a title earned, a tally task done) reach a hero no screen shows within
--      ten minutes, and its whole record is never older than that; everything else that matters is news or a switch (§3, the client).
-- §2 hr_social_poll RESTATED: its p_slot (the hero the client shows, social-session.js _slot) is stamped viewed while the page is
--      shown (p_slot is among p_slots: a hidden page names none), with hr_players_online's 20 s floor. Own row, server clock.
-- §3 hr_frame_viewed(user, slot): open in a client (hr_frame_wanted's 75 s presence window) AND shown (viewed_at in the same window).
--    hr_frame_news(session, from, to): the window (from, to] wrote news for ANY seat of the session's instance: a rare drop, a death, a
--      hunt's end, a dry supply, low stamina, a Level (hr_frame_own_held's own list, 2027-03-31, widened from the hero to its party,
--      since a seat's end is news on every other seat's party view). Unknown reads "news" (the whole frame goes).
-- §4 hr_frame_glance_of(user, slot) -> { ok, version, now, state { slot, gold, gold_v, active_kind, active_id }, level, stamina,
--      hunt { session_id, hunt_id, ended, hero { unit, level, hp, hp_max, mana, mana_max } } }: the strip's numbers in the SAME shapes
--      the envelope's own sections carry (hr_level_block, hr_stamina_view, hr_hunt_section_view's hero block decoded the same way), so
--      the client reads them with its own readers. Never hr_state_of.
--    hr_frame_glance(user, slot, session, from, to) -> boolean: sends { t: 'glance', frame: <version>, env } on the hero's topic, and
--      answers true, ONLY when every rule holds: frames on, Realtime present, not deferred, open in a client and not the requester's
--      echo (hr_frame_wanted), NOT SHOWN (hr_frame_viewed), its session still this hero's open hunt (an end is news), its topic's memo
--      fresh (younger than frame_glance_s: the client holds a whole copy at most that old; none -> the whole frame establishes one),
--      and no news in the window. `bank` rides along only when the account Storage differs from the topic's acct_sum (then acct_sum
--      moves). It never writes version, keys, sums or at: the next whole frame is a delta on the copy the client still holds.
-- §5 hr_frame_own_held RESTATED (the instance commit point's per-member hold, hr_hunt_apply_instance's ONE call site, unedited):
--      (G) a seat that is not the asker whose glance went is held (the whole frame does not go); then 2027-03-31's dial, byte for byte.
--      VOLATILE now (a glance is a send). Any error answers "not held": the whole frame goes, as before this file.
--    hr_frame_send RESTATED (1126's body): the memo upsert also records acct_sum, the Storage the frame carried.
-- §6 hr_time_blocks_view RESTATED: the hunting block's quote no longer restates the pool at its instant (`at`, `ms`, and each
--      covered hero's): that reading is the `stamina` section's, and it moved the section at every save. hr_time_quote and
--      hr_time_hunt_block (what hr_time_buy prices and validates with) are untouched; the client reads neither field
--      (item-sections.js huntBlockOf). The other sections a save moves (flame, titles, shop; measured on the replay) carry no clock
--      reading: a save burns the flame, counts title kills and changes the bag's bids, so they move because the state did.
--
-- WHAT A PLAYER SEES. Nothing new. An off-screen hero's strip bars step at each save as before (from its glance). Its whole
--   character is refreshed at least every frame_glance_s, at once on its party's news, and whenever the player switches to it (the
--   pane waits for that answer before it draws: boot.js showPane), so no screen ever acts on the older copy.
--
-- ── CONCURRENCY / IDEMPOTENCY ────────────────────────────────────────────────
-- A glance is sent inside the settle's own transaction at its commit point, under its locks (instance, every member, every purse), after
--   its last write, exactly where the whole frame was: a rolled-back settle sends neither. Its one write (acct_sum, only when the
--   Storage moved) takes the memo row FOR UPDATE in the commit point's (user, slot) order, as hr_frame_delta does: no new lock order.
--   A rebase (hr_frame_rebase) deletes the memo: the next settle finds no memo and sends the whole frame. A replayed settle returns
--   before the commit point and sends nothing. A second apply of this file is byte-identical (§0 accepts each post image by its
--   marker; columns and constraint are `if not exists`; the restatements re-create the same text).
--
-- ── EXPLOIT SURFACE DELTA (pre-EA Security list: a delivery surface, moves no value) ─────────────────────────────────
-- No new client verb, grant, table or policy; hr_client_rpc_baseline keeps hr_social_poll's one row (its note updated). The one new
--   client-reachable effect is hr_social_poll stamping viewed_at on the CALLER's own presence row for a slot it names: rate-gated
--   (10 a minute), access-checked, server clock, an existing row only. A forged stamp makes the caller's OWN hero receive whole
--   frames instead of glances (the cost every frame had before this file); it cannot reach another account's row, topic or frame.
--   A glance is a copy of committed state on the hero's own private topic (same RLS, same presence gate, same echo rule); every
--   number in it is read by the server at the commit. Four new functions, revoked from every role.
--
-- ── COST (measured on the local replay; bytes and rows at 100x) ─────────────────────────────────────────────────────
-- Per off-screen open member per settle: a glance (~0.6 KB on the wire, one PK read each of player_state, account_wallet, the open session,
--   the instance's world, the memo; the presence probe; one indexed event probe) instead of hr_state_of and a 13-20 KB delta.
--   A whole frame still goes per frame_glance_s (600 s) and on news. Rows: none (acct_sum is a column of an existing row, written
--   only when the Storage moved; viewed_at a column of an existing presence row, at most one write a 20 s floor). The closed browser
--   (no presence; most hours of every hunt) costs one hr_tick_config PK read and one presence probe more a member a settle, after the
--   transport check, and the replay (no Realtime) not even that: tests/per-player-cost.mjs's counted numbers do not move.
--
-- ── REVERSIBILITY ───────────────────────────────────────────────────────────
-- The dial: `update public.hr_tick_config set frame_glance_s = 0 where id;` (instant; every member frame whole again; a client holding
--   a glance takes the next whole frame as always). Full undo: re-apply the five pinned images (1126 §3, 2027-03-31 §2, 2026-12-25
--   §1, 1114's hr_social_poll and baseline row, 1090's hr_time_blocks_view), drop the four new functions and the three columns.
--   Nothing a player owns is in any of them.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PINS ────────────────────────────────────────────
-- LOCKS: ADD COLUMN with no default (two) or a constant default (one) is metadata-only on PostgreSQL 17, but takes a brief ACCESS
-- EXCLUSIVE on character_presence (every social poll writes it), hr_frame_memo (every frame) and the one-row hr_tick_config. The
-- wait is capped, as 1126 caps its trigger lock: a 55P03 means nothing landed; re-run in a quieter minute.
set local lock_timeout = '3s';
do $mig$
declare r record; v_src text;
begin
  if to_regclass('public.character_presence') is null or to_regclass('public.hr_frame_memo') is null
     or to_regclass('public.hunt_session_events') is null or to_regclass('public.account_bank') is null
     or to_regclass('public.hr_hunt_world_shape') is null
     or not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'hr_tick_config' and column_name = 'frame_own_s')
     or to_regprocedure('public.hr_frame_wanted(uuid,integer)') is null or to_regprocedure('public.hr_frame_delta(uuid,integer,jsonb)') is null
     or to_regprocedure('public.hr_frame_topic(uuid,integer)') is null or to_regprocedure('public.hr_stamina_view(uuid,integer)') is null
     or to_regprocedure('public.hr_level_block(bigint)') is null or to_regprocedure('public.hr_vitals_of(uuid,integer)') is null
     or to_regprocedure('public.hr_players_online(integer[])') is null or to_regprocedure('public.hr_social_state(integer)') is null
     or to_regprocedure('public.hr_time_hunt_block(uuid,integer)') is null or to_regprocedure('public.hr_time_quote(uuid,integer,text)') is null
     or to_regprocedure('public.hr_time_offer_of(uuid)') is null or to_regclass('public.hr_client_rpc_baseline') is null then
    raise exception 'PRECONDITION: the push channel and its delta (1076, 1126), the watched hold (2027-03-31), presence and the hunting blocks (1090) first'; end if;
  -- Each restated body is the image this file was written over (pre) or this file's own (post: a second apply, marked FRAME-SLIM (1184).
  for r in select * from (values
    ('public.hr_frame_send(uuid,integer,jsonb)', 'e636b0e6454332dca8679092b2294789', '1126-frame-at-commit.sql'),
    ('public.hr_frame_own_held(jsonb,uuid,integer,timestamp with time zone,timestamp with time zone)', '1dccc42225095ec26184919155000cbf', '2027-03-31-watched-settle-cost.sql'),
    ('public.hr_social_poll(integer,integer[])', '3611c1f3e69f0e9a61385419b285de38', '1114-players-online-accounts.sql'),
    ('public.hr_time_blocks_view(uuid,integer)', 'cf8c9247a17af4a15def835156f47cd2', '1090-party-hunting-blocks.sql')
  ) p(sig, pre, src) loop
    select replace(prosrc, chr(13), '') into v_src from pg_proc where oid = to_regprocedure(r.sig);
    if v_src is null then raise exception 'PIN: % is missing', r.sig; end if;
    if md5(v_src) is distinct from r.pre and strpos(v_src, 'FRAME-SLIM (1184') = 0 then
      raise exception 'PIN: % is neither %''s image (%) nor this file''s (md5 %): another file moved it; restate from the new image',
        r.sig, r.src, left(r.pre, 8), md5(v_src); end if;
  end loop;
end $mig$;

-- ── §1 THE COLUMNS ──────────────────────────────────────────────────────────
alter table public.character_presence add column if not exists viewed_at timestamptz;
comment on column public.character_presence.viewed_at is
  'FRAME-SLIM (1184-frame-slim.sql): the server instant a client last said it SHOWS this hero (hr_social_poll p_slot while the page is shown). '
  'Fresh (75 s, as seen_at) = the hero''s settle frames go whole; otherwise a glance (hr_frame_glance). Null = never.';
alter table public.hr_frame_memo add column if not exists acct_sum text;
comment on column public.hr_frame_memo.acct_sum is
  'FRAME-SLIM (1184-frame-slim.sql): left(md5(bank map), 16) of the account Storage the topic''s client last received (a whole or delta frame, '
  'or a glance that carried it). A glance carries `bank` only when the Storage differs. Null = not known: the next glance carries it.';
alter table public.hr_tick_config add column if not exists frame_glance_s int not null default 600;
do $mig$
begin
  if not exists (select 1 from pg_constraint where conname = 'hr_tick_config_frame_glance_s_ck' and conrelid = 'public.hr_tick_config'::regclass) then
    alter table public.hr_tick_config add constraint hr_tick_config_frame_glance_s_ck check (frame_glance_s between 0 and 3600);
  end if;
end $mig$;
comment on column public.hr_tick_config.frame_glance_s is
  'FRAME-SLIM (1184-frame-slim.sql): an open hero NOT on screen gets a glance (its strip''s numbers) at a settle instead of its whole character, '
  'while its topic''s last whole frame is younger than this many seconds and the settle carried no news of its party. 0 = off: every settle '
  'frame whole, as before 1184. Capped at an hour (the memo prune''s age: an older copy is no base).';

-- ── §2 THE VIEWED STAMP: THE SOCIAL POLL SAYS WHICH HERO THE PAGE SHOWS ─────
create or replace function public.hr_social_poll(p_slot int, p_slots int[])
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $$
declare v_uid uuid := auth.uid(); v_state jsonb; v_count jsonb;
begin
  -- SOCIAL-POLL (2027-02-17-social-poll.sql): both answers, one request; a refused read asks no count.
  -- BY-ACTIVITY (2027-05-05-players-online-by-activity.sql): `online` is the total, `online_by` its lines; both null with no fresh count.
  -- PLAYERS (1114-players-online-accounts.sql): `online_players`, the accounts; null with them.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  perform public.hr_access_check();
  if not public.hr_rate_ok(v_uid, 'social:poll', 10, interval '1 minute') then
    return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  v_state := public.hr_social_state(p_slot);
  if v_state->>'ok' is distinct from 'true' then return v_state; end if;
  v_count := public.hr_players_online(p_slots);
  -- FRAME-SLIM (1184-frame-slim.sql): p_slot is the hero this client SHOWS (social-session.js _slot); while its page is shown it is one
  -- of p_slots (a hidden page names none). Its presence row (hr_players_online's, the caller's own) is stamped viewed, on the server
  -- clock, at most once a 20 s floor: its settle frames go whole (hr_frame_viewed). Never a row this call did not find.
  if p_slot is not null and p_slots is not null and p_slot = any (p_slots) then
    update public.character_presence cp set viewed_at = now()
     where cp.user_id = v_uid and cp.slot = p_slot
       and (cp.viewed_at is null or cp.viewed_at < now() - interval '20 seconds' or cp.viewed_at > now() + interval '60 seconds');
  end if;
  return v_state || jsonb_build_object('online', case when v_count->>'ok' = 'true' then v_count->'online' end,
                                       'online_players', case when v_count->>'ok' = 'true' then v_count->'players' end,
                                       'online_by', case when v_count->>'ok' = 'true' then v_count->'by' end);
end $$;
revoke execute on function public.hr_social_poll(integer, integer[]) from public, anon, service_role;
grant  execute on function public.hr_social_poll(integer, integer[]) to authenticated;
delete from public.hr_client_rpc_baseline where grantee = 'authenticated' and proname = 'hr_social_poll';
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_social_poll', 'p_slot integer, p_slots integer[]', 'authenticated',
   'added 2027-02-17: hr_social_state and hr_players_online answered in one request (their rate limits, floors and access check unchanged); 2027-05-05: online is every character playing or open, online_by its lines by activity, both read from the one row the world tick writes; 1114: online_players, the accounts they belong to, from that row; 1184: stamps the caller''s own shown hero viewed (its presence row, server clock), so its settle frames go whole and the others'' go as glances; counts only; moves no value');

-- ── §3 SHOWN, AND NEWS ──────────────────────────────────────────────────────
create or replace function public.hr_frame_viewed(p_user uuid, p_slot integer)
returns boolean language plpgsql stable set search_path = public, pg_catalog as $fn$
begin
  -- FRAME-SLIM (1184-frame-slim.sql): open in a client (hr_frame_wanted's window) AND shown there (hr_social_poll's stamp), never from
  -- the future. Unknown reads "not shown".
  if p_user is null or p_slot is null then return false; end if;
  return exists (select 1 from public.character_presence cp
                  where cp.user_id = p_user and cp.slot = p_slot
                    and cp.seen_at > now() - interval '75 seconds' and cp.seen_at <= now() + interval '60 seconds'
                    and cp.viewed_at > now() - interval '75 seconds' and cp.viewed_at <= now() + interval '60 seconds');
end $fn$;

create or replace function public.hr_frame_news(p_session uuid, p_from timestamptz, p_to timestamptz)
returns boolean language plpgsql stable set search_path = public, pg_catalog as $fn$
begin
  -- FRAME-SLIM (1184-frame-slim.sql): did the window (p_from, p_to] write news for any seat of this session's instance? The list is
  -- hr_frame_own_held's (2027-03-31): the hunt events the strip's alerts are made of. A seat's end ('ended', hr_hunt_close) is news on
  -- every other seat (its party view's members[].ended). Unknown reads "news": the whole frame goes.
  if p_session is null or p_from is null or p_to is null then return true; end if;
  return exists (
    select 1 from public.hunt_sessions h0
      join public.hunt_sessions h on h.id = h0.id or (h0.instance_id is not null and h.instance_id = h0.instance_id)
      join public.hunt_session_events e on e.session_id = h.id
     where h0.id = p_session and e.at > p_from and e.at <= p_to
       and (e.type in ('rare_drop', 'death', 'ended', 'slot_dry', 'stamina_low') or (e.type = 'level_up' and e.data->>'skill' = 'level')));
end $fn$;

-- ── §4 THE GLANCE ────────────────────────────────────────────────────────────
create or replace function public.hr_frame_glance_of(p_user uuid, p_slot integer)
returns jsonb language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
declare
  ps public.player_state%rowtype; v_w public.account_wallet%rowtype; s public.hunt_sessions%rowtype;
  v_shape public.hr_hunt_world_shape%rowtype; v_world text; v_wj jsonb; v_uf jsonb; v_me jsonb; v_vit jsonb; v_lvl jsonb; v_hunt jsonb;
begin
  -- FRAME-SLIM (1184-frame-slim.sql): WHAT THE STRIP SHOWS OF A HERO, in the shapes the envelope's own sections carry, read at the commit.
  select * into ps from public.player_state where user_id = p_user and slot = p_slot;
  if not found then return null; end if;
  select * into v_w from public.account_wallet where user_id = p_user;
  v_lvl := public.hr_level_block(ps.level_xp);
  select * into s from public.hunt_sessions h where h.user_id = p_user and h.slot = p_slot and h.ended_at is null;
  if s.id is not null then
    -- the hero's own unit in the instance's world, decoded as hr_hunt_section_view decodes it (its `hero` block)
    select i.world into v_world from public.hunt_instances i where i.id = s.instance_id;
    select * into v_shape from public.hr_hunt_world_shape where id;
    if v_world is not null and s.unit_id is not null then
      begin v_wj := v_world::jsonb; exception when others then v_wj := null; end;
    end if;
    if v_wj is not null and jsonb_typeof(v_wj) = 'object' and v_shape.id
       and (v_wj->>'v') = v_shape.version::text and (v_wj->>'s') = v_shape.shape::text and jsonb_typeof(v_wj->'u') = 'array' then
      v_uf := v_shape.fields->'unit';
      select e into v_me from jsonb_array_elements(v_wj->'u') e
       where e->>((v_uf->>'side')::int) = 'hero' and (e->>((v_uf->>'id')::int))::int = s.unit_id
       limit 1;
    end if;
    if v_me is null then v_vit := public.hr_vitals_of(p_user, p_slot); end if;   -- not in the world yet (walking in): its own
    v_hunt := jsonb_build_object('session_id', s.id, 'hunt_id', s.hunt_id, 'ended', false,
      'hero', jsonb_build_object('unit', s.unit_id, 'level', (v_lvl->>'level')::int,
        'hp', coalesce(v_me->((v_uf->>'hp')::int), to_jsonb(ps.hp)),
        'hp_max', coalesce(v_me->((v_uf->>'maxHp')::int), v_vit->'max_hp'),
        'mana', coalesce(v_me->((v_uf->>'mana')::int), v_me->((v_uf->>'maxMana')::int), v_vit->'max_mana'),
        'mana_max', coalesce(v_me->((v_uf->>'maxMana')::int), v_vit->'max_mana')));
  end if;
  return jsonb_build_object('ok', true, 'version', ps.version, 'now', now(),
    'state', jsonb_build_object('slot', ps.slot, 'gold', coalesce(v_w.gold, 0), 'gold_v', coalesce(v_w.version, 0),
                                'active_kind', ps.active_kind, 'active_id', ps.active_id),
    'level', v_lvl, 'stamina', public.hr_stamina_view(p_user, p_slot), 'hunt', v_hunt);
end $fn$;

create or replace function public.hr_frame_glance(p_user uuid, p_slot integer, p_session uuid, p_from timestamptz, p_to timestamptz)
returns boolean language plpgsql volatile security definer set search_path = public, pg_catalog as $fn$
declare
  c_max_bytes constant int := 250000;
  v_on boolean; v_s int; v_env jsonb; v_bank jsonb; v_sum text; v_had text; v_msg jsonb;
begin
  -- FRAME-SLIM (1184-frame-slim.sql): A GLANCE IN PLACE OF THE WHOLE FRAME, or false (the caller sends the whole frame). Every rule
  -- is read before anything is built; the cheapest and the closed browser's first. A failure is "not sent", never a failed settle.
  begin
    if to_regprocedure('realtime.send(jsonb,text,text,boolean)') is null then return false; end if;
    select c.frame_push, c.frame_glance_s into v_on, v_s from public.hr_tick_config c where c.id;
    if not coalesce(v_on, false) or coalesce(v_s, 0) <= 0 then return false; end if;
    if coalesce(current_setting('hr.frame_defer', true), '') <> '' then return false; end if;
    if p_session is null or p_from is null or p_to is null then return false; end if;
    if not public.hr_frame_wanted(p_user, p_slot) then return false; end if;   -- closed: nothing goes either way
    if public.hr_frame_viewed(p_user, p_slot) then return false; end if;       -- on a screen: its whole character
    if not exists (select 1 from public.hunt_sessions h where h.id = p_session and h.user_id = p_user and h.slot = p_slot and h.ended_at is null) then
      return false; end if;                                                      -- its hunt ended: news
    select m.acct_sum into v_had from public.hr_frame_memo m
     where m.user_id = p_user and m.slot = p_slot and m.at > now() - make_interval(secs => v_s) and m.at <= now()
       for update;
    if not found then return false; end if;                                      -- no whole copy, or one older than the dial
    if public.hr_frame_news(p_session, p_from, p_to) then return false; end if;  -- its party's news goes whole
    v_env := public.hr_frame_glance_of(p_user, p_slot);
    if v_env is null or jsonb_typeof(v_env->'version') is distinct from 'number' then return false; end if;
    -- THE ACCOUNT STORAGE rides along only when it is not the one this topic's client holds (acct_sum).
    v_bank := coalesce((select jsonb_object_agg(b.item_id, b.qty) from public.account_bank b where b.user_id = p_user), '{}'::jsonb);
    v_sum := left(md5(v_bank::text), 16);
    if v_had is distinct from v_sum then v_env := v_env || jsonb_build_object('bank', v_bank); end if;
    v_msg := jsonb_build_object('t', 'glance', 'frame', (v_env->>'version')::bigint, 'env', v_env);
    if octet_length(v_msg::text) > c_max_bytes then return false; end if;
    if v_had is distinct from v_sum then
      update public.hr_frame_memo set acct_sum = v_sum where user_id = p_user and slot = p_slot;
    end if;
    perform realtime.send(v_msg, 'frame', public.hr_frame_topic(p_user, p_slot), true);
    return true;
  exception when others then
    raise warning 'hr_frame_glance: glance for %/% not sent (%) - the whole frame goes instead', p_user, p_slot, sqlerrm;
    return false;
  end;
end $fn$;

-- ── §5 THE COMMIT POINT'S HOLD AND THE EMITTER, RESTATED ────────────────────────
create or replace function public.hr_frame_own_held(p_member jsonb, p_project_user uuid, p_project_slot integer, p_from timestamptz, p_to timestamptz)
returns boolean language plpgsql volatile set search_path = public as $fn$
declare v_n int; v_user uuid; v_slot int; v_session uuid;
begin
  -- WATCHED-SETTLE-COST (2027-03-31-watched-settle-cost.sql). p_member is the settle's own member entry (user, slot, session).
  v_user := (p_member->>'user')::uuid; v_slot := (p_member->>'slot')::int; v_session := (p_member->>'session')::uuid;
  -- (G) FRAME-SLIM (1184-frame-slim.sql): a seat that is not the asker, not on any screen, whose glance went in place of its whole
  --     character (hr_frame_glance holds every rule). The asker's own frame is its answer's echo: never a glance.
  if v_user is not null and v_slot is not null
     and (p_project_user is null or p_project_slot is null or v_user <> p_project_user or v_slot <> p_project_slot)
     and public.hr_frame_glance(v_user, v_slot, v_session, p_from, p_to) then
    return true;
  end if;
  -- (1) ONLY THE ASKER'S OWN ACCOUNT, AND NEVER THE ASKER. No asker (the tick) or another account's member: never held.
  if v_user is null or v_slot is null or p_project_user is null or p_project_slot is null
     or v_user <> p_project_user or v_slot = p_project_slot then return false; end if;
  -- (2) THE DIAL. Off, missing or unreadable: never held.
  select c.frame_own_s into v_n from public.hr_tick_config c where c.id;
  if coalesce(v_n, 0) <= 0 then return false; end if;
  -- (3) THE WINDOW CROSSED A MARK (a multiple of the dial on the server clock): this commit carries the frame. Each mark
  --     falls in exactly one window, so a hunting hero gets one frame a mark however the asks are spaced.
  if p_from is null or p_to is null
     or floor(extract(epoch from p_from) / v_n) <> floor(extract(epoch from p_to) / v_n) then return false; end if;
  -- (4) ITS HUNT ENDED IN THIS SETTLE (a death, stamina, supplies, gold, a leave): that news is never held.
  if v_session is null or not exists (select 1 from public.hunt_sessions h
                                       where h.id = v_session and h.user_id = v_user and h.slot = v_slot and h.ended_at is null) then
    return false; end if;
  -- (5) THE SETTLE WROTE ITS NEWS: its Level rose, a rare drop fell, it died, a supply ran dry, its stamina ran low.
  --     Never held (the events this window wrote; a skill's level and a store cover are not news).
  if exists (select 1 from public.hunt_session_events e
              where e.session_id = v_session and e.at > p_from and e.at <= p_to
                and (e.type in ('rare_drop', 'death', 'ended', 'slot_dry', 'stamina_low') or (e.type = 'level_up' and e.data->>'skill' = 'level'))) then
    return false; end if;
  return true;
exception when others then
  return false;
end $fn$;

create or replace function public.hr_frame_send(p_user uuid, p_slot int, p_env jsonb)
returns void language plpgsql volatile security definer set search_path = public as $fn$
declare
  -- The smallest broadcast payload ceiling Supabase sells (Free: 256 KB); a bigger frame is not sent, the poll heals it.
  c_max_bytes constant int := 250000;
  v_on  boolean;
  v_env jsonb;
  v_msg jsonb;
  v_d   record;
  v_key text := ',' || p_user::text || ':' || p_slot::text || ',';
begin
  /* ⚠ THE WHOLE BODY IS INSIDE ONE exception BLOCK, AND THAT IS THE POINT. The value is computed, clamped, written
     and journalled before this runs; a frame is a COPY of a fact the database already holds. Realtime absent, a
     payload over the limit, a permission change, a projection that throws: each degrades to "no frame", which the
     next frame and the client's rebase both heal. It may never degrade to a rolled-back payment. The block is a
     sub-transaction: a send that raises takes the memo it wrote back with it. */
  begin
    -- FAIL CLOSED. A missing row, an unreadable table or a NULL reads as "off".
    select c.frame_push into v_on from public.hr_tick_config c where c.id;
    if not coalesce(v_on, false) then return; end if;

    -- NO REALTIME, NO FRAME. Absent in the repo's PGlite replay and possibly on a restored database.
    if to_regprocedure('realtime.send(jsonb,text,text,boolean)') is null then return; end if;

    -- FRAME-PUSH (2026-12-25-frame-push-revive.sql): DEFERRED inside an instance settle. hr_hunt_apply_instance
    -- sets hr.frame_defer around its member loop, where hr_apply's own call site would otherwise push a state the
    -- settle has not finished writing; the instance sends every member's frame itself at its commit point.
    if coalesce(current_setting('hr.frame_defer', true), '') <> '' then return; end if;

    -- FRAME-AT-COMMIT (1126-frame-at-commit.sql): an envelope AT the version hr_frame_mark recorded for this hero is hr_apply's own
    -- answer, built in the middle of a transaction that may write on (a pool, the next hero, a Storage draw). It is framed at the
    -- COMMIT, from what the transaction left (hr_frame_commit): asked here, sent there. Never the middle of a verb.
    if p_env is not null and strpos(coalesce(current_setting('hr.frame_due', true), ''),
         ',' || p_user::text || ':' || p_slot::text || '=' || coalesce(p_env->>'version', '-') || ',') > 0 then
      if strpos(coalesce(current_setting('hr.frame_asked', true), ''), v_key) = 0 then
        perform set_config('hr.frame_asked', coalesce(nullif(current_setting('hr.frame_asked', true), ''), ',') || substr(v_key, 2), true);
      end if;
      return;
    end if;

    -- NOBODY WATCHING, NO FRAME; AND NEVER THE REQUESTER'S OWN ECHO (hr_frame_wanted). Read before any projection.
    if not public.hr_frame_wanted(p_user, p_slot) then return; end if;

    -- THE PAYLOAD IS THE PROJECTION THE CLIENT ALREADY APPLIES: the caller's when it built one (the instance's commit point,
    -- after its last write), else one fresh read of the committed row, made only now that someone is watching.
    v_env := coalesce(p_env, public.hr_state_of(p_user, p_slot));
    v_msg := public.hr_frame_payload(v_env);
    if v_msg is null then return; end if;
    -- FRAME-DELTA (1076-frame-delta.sql): only the sections that moved since this topic's last frame (hr_frame_delta),
    -- whole when there is no such frame to build on.
    select * into v_d from public.hr_frame_delta(p_user, p_slot, v_msg);
    v_msg := v_d.msg;
    if octet_length(v_msg::text) > c_max_bytes then
      raise warning 'hr_frame_send: frame % for %/% is % bytes (ceiling %): not sent, the poll heals it',
        v_msg->>'frame', p_user, p_slot, octet_length(v_msg::text), c_max_bytes;
      return;
    end if;
    -- The copy the client now holds: the next frame's base (hr_frame_memo). Written only for a frame that goes.
    -- FRAME-SLIM (1184-frame-slim.sql): and the account Storage that copy holds (acct_sum), so a glance carries `bank` only when it moved.
    insert into public.hr_frame_memo as m (user_id, slot, version, keys, sums, at, acct_sum)
    values (p_user, p_slot, v_d.version, v_d.keys, v_d.sums, now(), left(md5(coalesce(v_env->'bank', '{}'::jsonb)::text), 16))
    on conflict (user_id, slot) do update
      set version = excluded.version, keys = excluded.keys, sums = excluded.sums, at = excluded.at, acct_sum = excluded.acct_sum;

    perform realtime.send(v_msg, 'frame', public.hr_frame_topic(p_user, p_slot), true);
  exception when others then
    raise warning 'hr_frame_send: frame % for %/% not sent (%) — the write is committed anyway',
      coalesce(p_env->>'version', '?'), p_user, p_slot, sqlerrm;
  end;
end $fn$;

-- ── §6 THE HUNTING BLOCK'S QUOTE STOPS RESTATING THE POOL ────────────────────
create or replace function public.hr_time_blocks_view(p_user uuid, p_slot integer)
returns jsonb language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
declare v jsonb := '{}'::jsonb; k text; q jsonb;
begin
  -- THE SECTION `time_blocks` (1058-hunting-blocks.sql; WORK-BLOCKS, 1071-work-blocks.sql): the next block of every kind as the server
  -- prices it (or why there is none), each with the hero's standing rule; and `offer`, the account's block-rule offer while it stands.
  -- PARTY-BLOCKS (1090-party-hunting-blocks.sql): `hunt` is the block one press buys (hr_time_hunt_block): a hero alone reads its own
  -- quote byte for byte; a hero seated in a party reads its own quote with the party's purchase over it (heroes, skipped, the total).
  for k in select kind from public.hr_time_blocks order by kind loop
    q := case when k = 'hunt' then public.hr_time_hunt_block(p_user, p_slot) else public.hr_time_quote(p_user, p_slot, k) end;
    -- FRAME-SLIM (1184-frame-slim.sql): the pool AT ITS INSTANT (`at`, `ms`; each covered hero's too) is the `stamina` section's
    -- reading. Restated in a price quote it moved this section at every save of a hunting hero; the quote is the same without it.
    if k = 'hunt' and q is not null then
      q := q - 'at' - 'ms';
      if jsonb_typeof(q->'heroes') = 'array' then
        q := q || jsonb_build_object('heroes', (select coalesce(jsonb_agg(x.h - 'at' - 'ms' order by x.o), '[]'::jsonb)
                                                  from jsonb_array_elements(q->'heroes') with ordinality x(h, o)));
      end if;
    end if;
    if q is not null then v := v || jsonb_build_object(k, q); end if;
  end loop;
  q := public.hr_time_offer_of(p_user);
  if q is not null then v := v || jsonb_build_object('offer', q); end if;
  return case when v = '{}'::jsonb then null else v end;
end $fn$;

-- ── THE GRANTS: no role reaches the frame bodies (a trigger, the settle and the emitter call them as their definer) ─────────
do $mig$
declare v_sig text; v_role text;
begin
  foreach v_sig in array array['public.hr_frame_viewed(uuid,integer)', 'public.hr_frame_news(uuid,timestamp with time zone,timestamp with time zone)',
                               'public.hr_frame_glance_of(uuid,integer)',
                               'public.hr_frame_glance(uuid,integer,uuid,timestamp with time zone,timestamp with time zone)',
                               'public.hr_frame_own_held(jsonb,uuid,integer,timestamp with time zone,timestamp with time zone)',
                               'public.hr_frame_send(uuid,integer,jsonb)'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_sig);
    foreach v_role in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function %s from %I', v_sig, v_role); end if;
    end loop;
  end loop;
end $mig$;

-- ── §7 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe row rolled back ──────
-- One probe account, its hero 0 hunting (hr_hunt_enter), open in a client (presence), its topic holding a fresh whole copy (memo),
-- a stand-in transport where Realtime is absent (the replay). The engine-level proof on both doors (the four viewed, the browser
-- closed), with every frame read back through the client's own code, is tests/frame-glance.mjs.
--   (a) the catalog: the three columns, the dial's default and range; no client role reaches a frame body; hr_social_poll is
--       authenticated's alone and its baseline row names 1181
--   (b) THE GLANCE: the hold answers true and exactly ONE message goes, a glance at the hero's version whose env IS
--       hr_frame_glance_of at that instant plus `bank` (the topic's acct_sum was unknown); no whole frame, no projection key beyond
--       the glance's; the memo's version, keys, sums and at unmoved, its acct_sum now the Storage's. A second: no `bank`.
--   (c) THE WHOLE FRAME stays (the hold answers false and sends nothing): shown, the asker, a stale memo, no memo, the party's news
--       (each kind; another seat's end), its hunt ended, the dial at 0, frames off, the browser closed
--   (d) the tick (no asker) glances too
--   (e) the time_blocks hunting quote carries no `at` / `ms`, the quote itself still does
--   (f) hr_social_poll stamps the shown hero viewed, and a hidden page's poll stamps nothing
--   (g) hr_frame_send's memo records the Storage the frame carried
do $chk$
declare
  c_u    constant uuid := '000000db-0000-4000-a000-000011810001';
  c_t    constant timestamptz := timestamptz '2027-06-01 12:00:05+00';
  v jsonb; v_g jsonb; v_hunt text; v_sess uuid; v_ver bigint; v_topic text; v_m record; v_n int; v_ev bigint; r text; v_role text;
  v_sig text; v_sum text;
begin
  -- (a)
  if (select data_type from information_schema.columns where table_schema = 'public' and table_name = 'character_presence' and column_name = 'viewed_at')
       is distinct from 'timestamp with time zone'
     or (select data_type from information_schema.columns where table_schema = 'public' and table_name = 'hr_frame_memo' and column_name = 'acct_sum') is distinct from 'text'
     or (select column_default || ' ' || is_nullable from information_schema.columns where table_schema = 'public' and table_name = 'hr_tick_config'
           and column_name = 'frame_glance_s') is distinct from '600 NO' then
    raise exception 'frame-slim §7(a): the columns are not viewed_at timestamptz, acct_sum text, frame_glance_s NOT NULL DEFAULT 600'; end if;
  foreach v_sig in array array['public.hr_frame_viewed(uuid,integer)', 'public.hr_frame_news(uuid,timestamp with time zone,timestamp with time zone)',
                               'public.hr_frame_glance_of(uuid,integer)', 'public.hr_frame_glance(uuid,integer,uuid,timestamp with time zone,timestamp with time zone)',
                               'public.hr_frame_own_held(jsonb,uuid,integer,timestamp with time zone,timestamp with time zone)',
                               'public.hr_frame_send(uuid,integer,jsonb)'] loop
    foreach v_role in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) and has_function_privilege(v_role, v_sig, 'execute') then
        raise exception 'frame-slim §7(a): % may execute %', v_role, v_sig; end if;
    end loop;
  end loop;
  if not has_function_privilege('authenticated', 'public.hr_social_poll(integer,integer[])', 'execute')
     or has_function_privilege('anon', 'public.hr_social_poll(integer,integer[])', 'execute')
     or not exists (select 1 from public.hr_client_rpc_baseline where proname = 'hr_social_poll' and grantee = 'authenticated' and note like '%1184:%') then
    raise exception 'frame-slim §7(a): hr_social_poll''s grants or its baseline row are wrong'; end if;
  if has_table_privilege('authenticated', 'public.character_presence', 'select,insert,update,delete')
     or has_table_privilege('anon', 'public.character_presence', 'select,insert,update,delete')
     or has_table_privilege('authenticated', 'public.hr_frame_memo', 'select,insert,update,delete')
     or has_table_privilege('anon', 'public.hr_frame_memo', 'select,insert,update,delete') then
    raise exception 'frame-slim §7(a): a client role reaches character_presence or hr_frame_memo'; end if;
  begin
    update public.hr_tick_config set frame_glance_s = 3601 where id;
    raise exception 'frame-slim §7(a): frame_glance_s = 3601 was accepted';
  exception when check_violation then null; end;

  begin
    -- THE HARNESS: a stand-in transport where Realtime is absent (as 1126 §5), frames on, one probe hero hunting.
    if to_regnamespace('realtime') is null then
      create schema realtime;
      create table realtime.messages (id uuid primary key default gen_random_uuid(), topic text not null, extension text not null default 'broadcast',
        event text, payload jsonb, private boolean, inserted_at timestamptz not null default now());
      create function realtime.send(payload jsonb, event text, topic text, private boolean default true) returns void language sql as
        'insert into realtime.messages (topic, extension, event, payload, private) values ($3, ''broadcast'', $2, $1, $4)';
    end if;
    update public.hr_tick_config set frame_push = true, frame_glance_s = 300, frame_own_s = 0 where id;
    update public.hr_hunt_config set enabled = true where id;
    select g.hunt_id into v_hunt from public.hr_hunt_grounds g left join public.hr_hunts h on h.hunt_id = g.hunt_id
     order by coalesce(h.band_min, 0), g.hunt_id limit 1;
    insert into auth.users (id) values (c_u) on conflict (id) do nothing;
    insert into public.profiles (id, display_name) values (c_u, 'Probe Glance') on conflict (id) do update set display_name = excluded.display_name;
    insert into public.hr_access_allowlist (user_id, note) values (c_u, 'frame-slim §7 probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', c_u::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', c_u, 'role', 'authenticated')::text, true);
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', v->>'created', '') <> 'true' then raise exception 'frame-slim §7-harness: hr_create_character(0) refused: %', v; end if;
    update public.player_state set active_kind = 'idle', active_id = null where user_id = c_u and slot = 0;
    update public.player_state set client_state = '{"alertsSeen": ["x"]}'::jsonb where user_id = c_u and slot = 0;
    insert into public.account_bank (user_id, item_id, qty, updated_at)
      select c_u, i.item_id, 3, now() from public.hr_items i order by i.item_id limit 1;
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_hunt_enter(0, v_hunt, '[]'::jsonb, 0, null, '000000db-0000-4000-a000-000011810003'::uuid);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'frame-slim §7-harness: entering % answered %', v_hunt, v; end if;
    select h.id into v_sess from public.hunt_sessions h where h.user_id = c_u and h.slot = 0 and h.ended_at is null;
    if v_sess is null then raise exception 'frame-slim §7-harness: the probe hero does not hunt'; end if;
    insert into public.character_presence (user_id, slot, seen_at) values (c_u, 0, now())
      on conflict (user_id, slot) do update set seen_at = now(), viewed_at = null;
    delete from public.hr_frame_memo where user_id = c_u;
    insert into public.hr_frame_memo (user_id, slot, version, keys, sums, at) values (c_u, 0, 0, 'probe', 'probe', now() - interval '10 seconds');
    v_topic := public.hr_frame_topic(c_u, 0);
    delete from realtime.messages where topic = v_topic;
    -- the engine's asks carry no JWT (as the settle runs)
    perform set_config('request.jwt.claim.sub', '', true);
    perform set_config('request.jwt.claims', '', true);
    perform set_config('hr.frame_self', '', true);
    v := jsonb_build_object('user', c_u, 'slot', 0, 'session', v_sess);

    -- (b) THE GLANCE: the asker is the account's own hero 1 (not this one), nothing on screen, no news.
    select ps.version into v_ver from public.player_state ps where ps.user_id = c_u and ps.slot = 0;
    if not public.hr_frame_own_held(v, c_u, 1, c_t, c_t + interval '18 seconds') then
      raise exception 'frame-slim §7(b): the off-screen hunting hero was not glanced'; end if;
    select count(*) into v_n from realtime.messages where topic = v_topic;
    select m.payload into v_g from realtime.messages m where m.topic = v_topic limit 1;
    if v_n <> 1 or v_g->>'t' is distinct from 'glance' or (v_g->>'frame')::bigint is distinct from v_ver
       or (v_g->'env') - 'bank' - 'now' is distinct from public.hr_frame_glance_of(c_u, 0) - 'now'
       or v_g->'env'->'bank' is distinct from (select jsonb_object_agg(b.item_id, b.qty) from public.account_bank b where b.user_id = c_u)
       or v_g->'env'->'hunt'->>'session_id' is distinct from v_sess::text or v_g->'env' ? 'client_state' or v_g->'env' ? 'inventory' then
      raise exception 'frame-slim §7(b): % messages; the glance is % (want one glance at v%, the hero''s glance and the Storage)', v_n, left(v_g::text, 400), v_ver; end if;
    select * into v_m from public.hr_frame_memo where user_id = c_u and slot = 0;
    v_sum := left(md5((v_g->'env'->'bank')::text), 16);
    if v_m.version <> 0 or v_m.keys <> 'probe' or v_m.sums <> 'probe' or v_m.at >= now() - interval '9 seconds' or v_m.acct_sum is distinct from v_sum then
      raise exception 'frame-slim §7(b): the glance moved the memo (% % %, acct_sum % want %)', v_m.version, v_m.keys, v_m.at, v_m.acct_sum, v_sum; end if;
    delete from realtime.messages where topic = v_topic;
    -- (each send is its own statement: a statement's subquery cannot see what a function it called just inserted)
    if not public.hr_frame_own_held(v, c_u, 1, c_t + interval '18 seconds', c_t + interval '36 seconds') then
      raise exception 'frame-slim §7(b): the second glance did not go'; end if;
    if (select count(*) from realtime.messages where topic = v_topic and payload->>'t' = 'glance' and not (payload->'env' ? 'bank')) <> 1 then
      raise exception 'frame-slim §7(b): the second glance (the Storage unmoved) carried it again: %',
        (select jsonb_agg(payload->>'t') from realtime.messages where topic = v_topic); end if;

    -- (c) THE WHOLE FRAME STAYS: each case answers false and sends nothing from the hold.
    delete from realtime.messages where topic = v_topic;
    update public.character_presence set viewed_at = now() where user_id = c_u and slot = 0;                 -- shown
    if public.hr_frame_own_held(v, c_u, 1, c_t, c_t + interval '18 seconds') then raise exception 'frame-slim §7(c): a shown hero was glanced'; end if;
    update public.character_presence set viewed_at = now() - interval '80 seconds' where user_id = c_u and slot = 0;   -- shown a while ago: no longer
    if not public.hr_frame_own_held(v, c_u, 1, c_t, c_t + interval '18 seconds') then raise exception 'frame-slim §7(c): a hero shown 80 s ago still counts as shown'; end if;
    delete from realtime.messages where topic = v_topic;
    if public.hr_frame_own_held(v, c_u, 0, c_t, c_t + interval '18 seconds') then raise exception 'frame-slim §7(c): the asker was glanced'; end if;
    update public.hr_frame_memo set at = now() - interval '301 seconds' where user_id = c_u and slot = 0;      -- the whole copy is past the dial
    if public.hr_frame_own_held(v, c_u, 1, c_t, c_t + interval '18 seconds') then raise exception 'frame-slim §7(c): a stale whole copy was glanced over'; end if;
    delete from public.hr_frame_memo where user_id = c_u and slot = 0;                                         -- no whole copy (a join's rebase)
    if public.hr_frame_own_held(v, c_u, 1, c_t, c_t + interval '18 seconds') then raise exception 'frame-slim §7(c): a topic with no whole copy was glanced'; end if;
    insert into public.hr_frame_memo (user_id, slot, version, keys, sums, at) values (c_u, 0, 0, 'probe', 'probe', now());
    foreach r in array array['level_up', 'rare_drop', 'death', 'slot_dry', 'stamina_low', 'ended'] loop
      insert into public.hunt_session_events (session_id, user_id, slot, type, at, data)
        values (v_sess, c_u, 0, r, c_t + interval '9 seconds', case when r = 'level_up' then jsonb_build_object('skill', 'level', 'level', 2) else '{}'::jsonb end)
        returning id into v_ev;
      if public.hr_frame_own_held(v, c_u, 1, c_t, c_t + interval '18 seconds') then
        raise exception 'frame-slim §7(c): the window that wrote a % was glanced', r; end if;
      delete from public.hunt_session_events where id = v_ev;
    end loop;
    insert into public.hunt_session_events (session_id, user_id, slot, type, at, data)                          -- a skill level, an earlier window
      values (v_sess, c_u, 0, 'level_up', c_t + interval '9 seconds', jsonb_build_object('skill', 'melee', 'level', 2)),
             (v_sess, c_u, 0, 'rare_drop', c_t - interval '9 seconds', '{}'::jsonb);
    if not public.hr_frame_own_held(v, c_u, 1, c_t, c_t + interval '18 seconds') then
      raise exception 'frame-slim §7(c): a skill level or an earlier window''s drop counted as news'; end if;
    update public.hr_tick_config set frame_glance_s = 0 where id;
    if public.hr_frame_own_held(v, c_u, 1, c_t, c_t + interval '18 seconds') then raise exception 'frame-slim §7(c): glanced with the dial at 0'; end if;
    update public.hr_tick_config set frame_glance_s = 300, frame_push = false where id;
    if public.hr_frame_own_held(v, c_u, 1, c_t, c_t + interval '18 seconds') then raise exception 'frame-slim §7(c): glanced with frames off'; end if;
    update public.hr_tick_config set frame_push = true where id;
    update public.character_presence set seen_at = now() - interval '80 seconds' where user_id = c_u and slot = 0;   -- the browser closed
    delete from realtime.messages where topic = v_topic;
    if public.hr_frame_own_held(v, c_u, 1, c_t, c_t + interval '18 seconds') then
      raise exception 'frame-slim §7(c): a closed browser''s hero was glanced'; end if;
    if exists (select 1 from realtime.messages where topic = v_topic) then
      raise exception 'frame-slim §7(c): the hold sent a closed browser''s hero something'; end if;
    update public.character_presence set seen_at = now() where user_id = c_u and slot = 0;
    -- (d) THE TICK (no asker) glances the same off-screen hero.
    delete from realtime.messages where topic = v_topic;
    if not public.hr_frame_own_held(v, null, null, c_t + interval '36 seconds', c_t + interval '54 seconds') then
      raise exception 'frame-slim §7(d): the tick''s settle did not glance the off-screen hero'; end if;
    if (select count(*) from realtime.messages where topic = v_topic and payload->>'t' = 'glance') <> 1 then
      raise exception 'frame-slim §7(d): the tick''s glance is not one message'; end if;
    -- (c) continued: its hunt ended (the row closed as a settle closes it)
    update public.hunt_sessions set ended_at = now(), end_reason = 'left' where id = v_sess;
    if public.hr_frame_own_held(v, c_u, 1, c_t + interval '54 seconds', c_t + interval '72 seconds') then
      raise exception 'frame-slim §7(c): the frame of a hunt that just ended was glanced'; end if;

    -- (e) THE QUOTE
    v_g := public.hr_time_blocks_view(c_u, 0);
    if public.hr_time_quote(c_u, 0, 'hunt') is null or not (public.hr_time_quote(c_u, 0, 'hunt') ? 'ms') then
      raise exception 'frame-slim §7-harness: the probe hero has no hunting block quote (%)', public.hr_time_quote(c_u, 0, 'hunt'); end if;
    if v_g->'hunt' is null or v_g->'hunt' ? 'at' or v_g->'hunt' ? 'ms' or not (v_g->'hunt' ? 'block_ms') then
      raise exception 'frame-slim §7(e): the hunting block in the section is % (want the quote without at / ms)', v_g->'hunt'; end if;

    -- (f) THE STAMP: the shown hero, while the page is shown; a hidden page's poll names none
    perform set_config('request.jwt.claim.sub', c_u::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', c_u, 'role', 'authenticated')::text, true);
    update public.character_presence set viewed_at = null where user_id = c_u;
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_social_poll(0, array[]::int[]);
    if (select viewed_at from public.character_presence where user_id = c_u and slot = 0) is not null then
      raise exception 'frame-slim §7(f): a hidden page''s poll (%) stamped its hero viewed', left(v::text, 200); end if;
    v := public.hr_social_poll(0, array[0]);
    if coalesce(v->>'ok', '') <> 'true' or (select viewed_at from public.character_presence where user_id = c_u and slot = 0) is distinct from now() then
      raise exception 'frame-slim §7(f): the shown hero''s poll answered % and stamped %', left(v::text, 200),
        (select viewed_at from public.character_presence where user_id = c_u and slot = 0); end if;

    -- (g) THE WHOLE FRAME'S MEMO RECORDS ITS STORAGE
    perform set_config('request.jwt.claim.sub', '', true);
    perform set_config('request.jwt.claims', '', true);
    delete from public.hr_frame_memo where user_id = c_u;
    perform public.hr_frame_send(c_u, 0, null);
    select * into v_m from public.hr_frame_memo where user_id = c_u and slot = 0;
    if v_m.acct_sum is distinct from left(md5(coalesce(public.hr_state_of(c_u, 0)->'bank', '{}'::jsonb)::text), 16) then
      raise exception 'frame-slim §7(g): the whole frame''s memo holds acct_sum % (want the Storage it carried)', v_m.acct_sum; end if;
    raise exception using errcode = 'HRF81', message = 'frame-slim §7 complete - rolling back';
  exception when sqlstate 'HRF81' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', '', true);
  if exists (select 1 from auth.users where id = c_u) or exists (select 1 from public.player_state where user_id = c_u)
     or exists (select 1 from public.hunt_sessions where user_id = c_u) or exists (select 1 from public.hr_frame_memo where user_id = c_u)
     or exists (select 1 from public.character_presence where user_id = c_u) or exists (select 1 from public.account_bank where user_id = c_u) then
    raise exception 'frame-slim §7: LEAKED a probe row'; end if;
end $chk$;
