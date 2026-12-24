-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/2560-death-replay.sql — THE LAST HALF MINUTE BEFORE A HERO DIED, KEPT A WEEK (Tyler, 2026-12-24: "I do want it")
--
-- STATUS: supabase/migration-notes/2560-death-replay.sql.json (STAGED until the Coordinator applies it). One transaction by the apply tool;
-- never begin/commit here. Ends with its §5 self-check.
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md S-356.
--
-- ── WHAT ────────────────────────────────────────────────────────────────────
-- When a save holds a death, the hunt engine hands over the thirty seconds before it: who stood where, each blow, heal and status. The hunt report's
-- Watch button plays it back with the same drawing the live hunt uses.
-- §1 death_replays: one gzipped clip a death, about 5 KB for four heroes and 1.3 KB for one. UNLOGGED:
--    a crash of the database loses replays and nothing a player owns.
-- §2 hr_death_replay_put(instance, clips): the engine's, one statement after a save that holds a death, never part of the save. It keeps an
--    instance's newest 24. The daily prune (hr_hunt_tally_prune, 2261) clears what is over a week old.
-- §3 hr_death_replay(session): the player's read, for a hunt of its own account. The death told is hr_death_facts' (2200): its own first, else the
--    last one its party had while it was there.
-- §4 hr_assert_grant_hygiene: link 33 of its derivation (tools/derive-grant-hygiene.mjs), the one engine door on its allowlist.
--
-- ── WHAT A PLAYER CAN REACH ─────────────────────────────────────────────────
-- A clip holds tiles, blows and the weapon in each hand: what the party saw on its screens. No account, gold, loot, XP, stock or rule is in it. A
-- watched hunt is simulated up to 90 s ahead (1618), so a clip can be stored before its death is on record: it is answered only once
-- hunt_session_events holds that death at that very millisecond, so nobody can read a death before it happens. Names, outfits, colors and glows are
-- today's, the ones a party member already sees. No client role reaches the table or the engine's door. MOVES NO PLAYER VALUE.
-- COST: nothing for a hunt without a death. A death: one small write. A report with a death in it: a few indexed reads.
-- EDGE: hr-accrue redeploys with this file (death-replay.js). Either order is safe: an old edge never calls it, a new edge on a chain without it
--   reads 42883 and saves as before. REVERSIBLE: drop the two functions, the table, its two baseline rows and the prune's line.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 THE PIN ──
do $$
declare v_src text := (select replace(prosrc, chr(13), '') from pg_proc where oid = to_regprocedure('public.hr_assert_grant_hygiene(boolean)'));
begin
  if md5(v_src) is distinct from '0ac686bc9d9ccc8f5ceedd3cb5f246a2' and position('2560-death-replay.sql' in coalesce(v_src, '')) = 0 then
    raise exception '2560 PIN: hr_assert_grant_hygiene is neither 2180-claude-spend.sql''s image (link 32) nor this file''s (md5 %): re-derive and re-pin', md5(v_src); end if;
  if to_regclass('public.hr_account_data_map') is null or to_regclass('public.hunt_session_events') is null or to_regclass('public.hero_weapon_glow_pick') is null then
    raise exception '2560 PRECONDITION: 1322-account-privacy.sql and 1101-weapon-glow.sql first'; end if;
end $$;

-- ── §1 THE CLIPS ────────────────────────────────────────────────────────────
create unlogged table if not exists public.death_replays (
  instance_id uuid   not null references public.hunt_instances(id) on delete cascade,
  died_ms     bigint not null,
  from_ms     bigint not null,
  to_ms       bigint not null,
  clip        bytea  not null check (octet_length(clip) between 20 and 65536),
  kept_at     timestamptz not null default now(),
  primary key (instance_id, died_ms),
  check (from_ms < died_ms and died_ms < to_ms and to_ms - from_ms <= 600000)
);
-- it arrives compressed
alter table public.death_replays alter column clip set storage external;
create index if not exists death_replays_kept_at on public.death_replays (kept_at);
alter table public.death_replays enable row level security;
revoke all on public.death_replays from public, anon, authenticated, service_role;
do $$
declare v_role text;
begin
  foreach v_role in array array['hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on public.death_replays from %I', v_role); end if;
  end loop;
end $$;
insert into public.hr_account_data_map (tbl, col, purge, export, also, redact, why) values
  ('death_replays', 'instance_id', 'none', 'no', '{}', '{}', 'A row id. Names no account: seats and blows only. The row goes with its hunt, or after a week.')
  on conflict (tbl, col) do update set purge = excluded.purge, export = excluded.export, also = excluded.also, redact = excluded.redact, why = excluded.why;
comment on table public.death_replays is '2560-death-replay.sql: the last half minute before a hero died, for the hunt report''s Watch button. Kept a week. Server-only and disposable.';

-- ── §2 THE ENGINE'S DOOR ────────────────────────────────────────────────────
create or replace function public.hr_death_replay_put(p_instance uuid, p_clips jsonb)
returns integer language plpgsql volatile security definer set search_path = public, pg_catalog as $fn$
declare v_role text; v_n integer;
begin
  -- DEATH-REPLAY (2560-death-replay.sql): [{ from, to, at, clip }] from death-replay.js, the instants in server milliseconds, the clip gzip in base64.
  v_role := coalesce(nullif(current_setting('role', true), 'none'), session_user);
  if v_role in ('anon', 'authenticated', 'service_role', 'hr_tick') then
    raise exception 'hr_death_replay_put: not callable by %', v_role using errcode = '42501';
  end if;
  if p_instance is null or jsonb_typeof(p_clips) is distinct from 'array' or jsonb_array_length(p_clips) > 8 then return 0; end if;
  insert into public.death_replays as r (instance_id, died_ms, from_ms, to_ms, clip)
    select i.id, (c.v->>'at')::bigint, (c.v->>'from')::bigint, (c.v->>'to')::bigint, decode(c.v->>'clip', 'base64')
      from public.hunt_instances i cross join lateral jsonb_array_elements(p_clips) c(v) where i.id = p_instance
  on conflict (instance_id, died_ms) do update set from_ms = excluded.from_ms, to_ms = excluded.to_ms, clip = excluded.clip, kept_at = now();
  get diagnostics v_n = row_count;
  delete from public.death_replays r where r.instance_id = p_instance
     and r.died_ms in (select d.died_ms from public.death_replays d where d.instance_id = p_instance order by d.died_ms desc offset 24);
  return v_n;
end $fn$;

-- ── §3 THE PLAYER'S READ ────────────────────────────────────────────────────
create or replace function public.hr_death_replay(p_session uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_uid uuid := auth.uid(); v_s public.hunt_sessions%rowtype; v_d record; v_ms bigint; v_clips jsonb; v_seats jsonb;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not public.hr_rpc_gate('hunt_read') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  -- DEATH-REPLAY (2560-death-replay.sql): the hunt must be this account's; the death is the one hr_death_facts (2200-death-why.sql) tells of.
  select * into v_s from public.hunt_sessions s where s.id = p_session and s.user_id = v_uid;
  if not found then return jsonb_build_object('ok', false, 'error', 'no_death'); end if;
  select e.session_id, e.at into v_d
    from public.hunt_sessions o
    join public.hunt_session_events e on e.session_id = o.id and e.type = 'death'
   where (o.id = v_s.id or o.instance_id = v_s.instance_id) and o.hunt_id = v_s.hunt_id
     and o.entered_at <= coalesce(v_s.ended_at, now()) and coalesce(o.ended_at, now()) >= v_s.entered_at
     and e.at >= v_s.hunt_from and e.at <= coalesce(v_s.ended_at, now()) + interval '50 milliseconds'
   order by (o.id = v_s.id) desc, e.at desc, e.id desc limit 1;
  if not found then return jsonb_build_object('ok', false, 'error', 'no_death'); end if;
  v_ms := round(extract(epoch from v_d.at) * 1000)::bigint;
  -- the clip of that death alone: a mate's later one runs past what this hero saw. v_d is on record, so a clip stored ahead of its save is not told.
  select jsonb_agg(jsonb_build_object('from', r.from_ms, 'to', r.to_ms, 'at', r.died_ms, 'clip', translate(encode(r.clip, 'base64'), E'\n', '')))
    into v_clips from public.death_replays r where r.instance_id = v_s.instance_id and r.died_ms = v_ms and r.kept_at > now() - interval '7 days';
  if v_clips is null then return jsonb_build_object('ok', false, 'error', 'no_replay'); end if;
  select jsonb_agg(jsonb_build_object('seat', q.seat, 'name', q.name, 'mine', q.user_id = v_uid, 'viewed', q.id = v_s.id, 'died', q.id = v_d.session_id,
                     'outfit', q.outfit, 'colors', q.colors, 'glow', q.glow) order by q.seat)
    into v_seats
    from (select distinct on (o.seat) o.id, o.seat, o.user_id, public.hr_character_name(o.user_id, o.slot) as name,
                 case when po.outfit_id = any (public.hr_outfit_owned(o.user_id, o.slot)) then po.outfit_id end as outfit, coalesce(po.colors, '{}'::jsonb) as colors,
                 (select g.tier from public.hero_weapon_glow_pick g where g.user_id = o.user_id and g.slot = o.slot) as glow
            from public.hunt_sessions o
            left join public.player_outfits po on po.user_id = o.user_id and po.slot = o.slot
           where (o.id = v_d.session_id or o.instance_id = v_s.instance_id) and o.hunt_id = v_s.hunt_id
             and o.hunt_from <= v_d.at and coalesce(o.ended_at, now()) >= v_d.at - interval '30 seconds'
           order by o.seat, (o.id = v_d.session_id) desc, o.entered_at desc) q;
  return jsonb_build_object('ok', true, 'hunt', v_s.hunt_id, 'died_ms', v_ms, 'clips', v_clips, 'seats', coalesce(v_seats, '[]'::jsonb));
end $fn$;

-- ── §3b THE WEEK'S END: the daily prune clears them (spliced, pinned before and after as 2261 did) ──
-- splices: public.hr_hunt_tally_prune(integer)
do $mig$
declare
  v_def text := replace(pg_get_functiondef('public.hr_hunt_tally_prune(integer)'::regprocedure), chr(13), '');
  v_md5 text := (select md5(replace(p.prosrc, chr(13), '')) from pg_proc p where p.oid = 'public.hr_hunt_tally_prune(integer)'::regprocedure);
  c_was constant text := $o$  perform public.hr_hunt_rooms_prune(p_limit);   -- HUNTS-KEPT (2261-hunts-nobody-keeps.sql)
$o$;
  c_now constant text := $n$  perform public.hr_hunt_rooms_prune(p_limit);   -- HUNTS-KEPT (2261-hunts-nobody-keeps.sql)
  delete from public.death_replays r where r.kept_at < now() - interval '7 days';   -- DEATH-REPLAY (2560-death-replay.sql)
$n$;
begin
  if v_md5 = '83402d8fd3f2107be4b73b0a00af9e21' then return; end if;   -- a second apply changes nothing
  if v_md5 is distinct from '130afbbac5f13703177f9d3b92036873' then raise exception 'DEATH-REPLAY: hr_hunt_tally_prune is not the body this file edits (md5 %); re-derive', v_md5; end if;
  if length(v_def) - length(replace(v_def, c_was, '')) <> length(c_was) then raise exception 'DEATH-REPLAY: hr_hunt_tally_prune does not hold the edited line exactly once'; end if;
  execute replace(v_def, c_was, c_now);
  select md5(replace(p.prosrc, chr(13), '')) into v_md5 from pg_proc p where p.oid = 'public.hr_hunt_tally_prune(integer)'::regprocedure;
  if v_md5 is distinct from '83402d8fd3f2107be4b73b0a00af9e21' then raise exception 'DEATH-REPLAY: hr_hunt_tally_prune came out as %, not the body reviewed', v_md5; end if;
end $mig$;

revoke all on function public.hr_death_replay_put(uuid, jsonb) from public, anon, authenticated, service_role;
revoke all on function public.hr_death_replay(uuid) from public, anon, authenticated, service_role;
grant execute on function public.hr_death_replay(uuid) to authenticated;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'hr_engine') then
    execute 'grant execute on function public.hr_death_replay_put(uuid, jsonb) to hr_engine';
  end if;
end $$;
delete from public.hr_client_rpc_baseline where grantee = 'authenticated' and proname = 'hr_death_replay';
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_death_replay', 'p_session uuid', 'authenticated', 'added 2560-death-replay: the last half minute before a death in the caller''s own hunt, for the hunt report''s Watch button; a read, on the hunt_read gate');

-- ── §4 THE DETECTOR, LINK 33: tools/derive-grant-hygiene.mjs extracts 2180-claude-spend.sql's body (link 32) and INSERTS the engine's door at the
--    head of its allowlist. ──
revoke execute on function public.hr_assert_grant_hygiene(boolean) from public, anon, authenticated;
-- ⟦DERIVED hr_assert_grant_hygiene — tools/derive-grant-hygiene.mjs, do not hand-edit⟧
create or replace function public.hr_assert_grant_hygiene(p_strict boolean default true)
returns jsonb language plpgsql stable security definer set search_path = public, pg_catalog as $$
declare
  v_public_exec   jsonb;   -- D1 + D3: PUBLIC holds EXECUTE (functions AND procedures)
  v_unapproved    jsonb;   -- D2: client-executable but not in the baseline
  v_lost          jsonb;   -- baseline rows whose function is gone (reported)
  v_client_trunc  jsonb;   -- TRUNCATE/REFERENCES/TRIGGER on any relation
  v_defacl_open   jsonb;   -- D4: owners with no fail-closed GLOBAL default ACL
  v_platform      jsonb;   -- residual, reported only
  v_engine_extra  jsonb;   -- S9: hr_engine EXECUTE outside its allowlist
  v_engine_tables jsonb;   -- S9: hr_engine holding any table privilege
  v_ungated       jsonb;   -- A9: client-callable SECURITY DEFINER with no rate gate
  v_ops_reach     jsonb;   -- T-5: the pg_net sink hr_ops reachable by a client/engine role
  v_gm_door       jsonb;   -- E-4: names on the Game Master's door list no client can call
  v_report jsonb;

  -- ══════════════════════════════════════════════════════════════════════
  -- S9 — THE hr_engine CAPABILITY PIN, MOVED HERE (Security, 2026-08-11)
  -- ──────────────────────────────────────────────────────────────────────
  -- It used to live in 2026-08-11-market-v2.sql §9(i), which is three defects
  -- at once and the reason it is now here:
  --
  --   1. IT DOES NOT RUN. market-v2 is UNAPPLIED and cannot be applied until
  --      the server owns gold and inventory. A pin inside an unapplied
  --      migration is a comment. hr_assert_grant_hygiene runs at every apply
  --      AND nightly via pg_cron, and its failures surface as maintenance_alerts.
  --   2. IT MATCHED ON `proname`. `p.proname <> all (array[...])` accepts ANY
  --      overload of an approved name — `hr_seed(text)` added next to
  --      `hr_seed(uuid,int,text)` would pass silently. Keyed on
  --      `p.oid::regprocedure::text` an overload is a different string and is
  --      therefore a finding, which is the correct answer.
  --   3. IT FILTERED `prokind = 'f'`. A PROCEDURE was invisible to it — exactly
  --      defect D1 that this file's own rewrite was written to fix, reproduced
  --      one section later.
  --
  -- ⚠ EVERY ENTRY CARRIES A ONE-LINE JUSTIFICATION. In the old list only entry
  --   8 did, which meant the first seven were "bounded and fine" by tradition.
  --   Adding an entry is a CLAIM: read-only or self-validating, and it accepts
  --   no target the caller is not already authorised for. Re-derive that for
  --   the whole list every time it changes.
  c_engine_allow constant text[] := array[
    -- ── ADDED 2026-12-24 — DEATH-REPLAY (2560-death-replay.sql) ──────────
    -- At the HEAD, an INSERTION. NO PLAYER VALUE MOVES: a clip of blows and
    -- tiles for a hunt instance the engine just settled, bounded in size, count
    -- and age; no reader but the read that proves the caller hunted there.
    'hr_death_replay_put(uuid,jsonb)',
    -- ── ADDED 2026-12-24 — CLAUDE-SPEND (2180-claude-spend.sql) ──────────
    -- At the HEAD, an INSERTION. NO PLAYER VALUE MOVES and no account is named:
    -- the first sets a call's dearest cost aside under the owner's caps, the
    -- second replaces it by the tokens used, priced by the server's own table.
    'hr_ai_reserve(text,text,integer,integer)',
    'hr_ai_settle(bigint,text,integer,integer,text)',
    -- (2181-bug-digest.sql) SELF-VALIDATING: a waiting summary's id. The first
    -- answers its reports once, scrubbed, with no account or name; the second
    -- stores the checked summary for the Game Master page and nothing else.
    'hr_bug_digest_take(bigint)',
    'hr_bug_digest_put(bigint,text,bigint,jsonb)',
    -- ── ADDED 2026-12-22 — HUNT-LOOK (1618-hunt-look-ahead.sql) ──────────
    -- At the HEAD, an INSERTION. The ask moves value only by handing a save the
    -- engine itself stored to hr_hunt_apply_instance, which proves it as it proves
    -- every save; the store writes the one disposable row an instance has.
    'hr_hunt_look(uuid,integer,text,bigint)',
    'hr_hunt_look_put(uuid,bigint,text,text,bigint,jsonb,jsonb,text)',
    -- ── ADDED 2026-12-22 — TALENT-TEST (1565-talent-test.sql) ────────────
    -- At the HEAD, an INSERTION. NO VALUE MOVES: it answers the named account's
    -- own heroes to the engine; it writes that account's rate counters and a
    -- rate-limited press's sampled refusal row.
    'hr_talent_test_read(uuid,integer,jsonb)',
    -- ── ADDED 2026-12-20 — MARKET-WANTED (1457-market-wanted.sql) ────────
    -- At the HEAD, an INSERTION: it removes nothing, so link 29's declared
    -- removals are EMPTY. Each claim:
    --
    -- SELF-VALIDATING, a cross-account transfer: an item, a quantity and a MAX
    -- price. The item's band (the shop's bid to its ceiling) and every cap are
    -- the server's; the gold left resting is debited from the caller's OWN purse
    -- with a burned fee; what fills on arrival takes the LOCKED listings' asks
    -- (other accounts only, never a reserved one), both purses locked in account
    -- order LAST, the day's spend and proceeds caps read under them, conserved
    -- and journalled both sides. NO NEW TARGET: every seller is read off a
    -- locked row, never named by the caller.
    'hr_market_want_place(uuid,integer,uuid,text,bigint,bigint)',
    -- SELF-VALIDATING, the same for one piece: a slot, Traits and a rank the
    -- server's piece catalogue knows, a rarity and a MAX between the store's bid
    -- and the day's caps. A fill takes a LOCKED listing's piece at its ask
    -- (another account's, held for that listing, inside its own band, never a
    -- twin of the caller's hero's); else the max rests, held from the purse.
    'hr_market_want_piece_place(uuid,integer,uuid,text,text[],integer,text,bigint)',
    -- SELF-VALIDATING, it moves only the caller's own gold home: an order id
    -- the caller's account owns; the delete is the arbiter; exactly the held
    -- gold returns to that account's purse (the fee stays burned), journalled.
    'hr_market_want_cancel(uuid,integer,uuid,uuid)',
    -- READ-ONLY, anonymous: at most 50 item ids; the best price, units and
    -- count of OTHER accounts' open orders. No id, account or name.
    'hr_market_wants(uuid,integer,text[])',
    -- READ-ONLY: at most 50 piece ids, answered only for the caller's OWN
    -- pieces (the best order max inside each piece's band, and a count).
    'hr_market_piece_wants(uuid,integer,uuid[])',
    -- ── ADDED 2026-12-17 — HUNT-ENGINE-FAULT (1275-hunt-engine-fault.sql) ──
    -- At the HEAD, an INSERTION: it removes nothing, so link 28's declared
    -- removals are EMPTY. The claim:
    --
    -- SELF-VALIDATING, it moves no value: the caller names an instance, the
    -- committed point its failed read saw (settled_to, world_swing), a short
    -- code and its door. A report whose point is not the instance's own under
    -- its lock is not counted; one count per 25 s per instance; held while many
    -- instances fail at once. Only 20 counts over 15 min with no commit act,
    -- and then the world restarts (world = null at the unmoved point) or the
    -- hunt ends through hr_hunt_forfeit at its last commit (gold 0). No new
    -- target: every seat it can end is one of the named instance's own.
    'hr_hunt_engine_fault(uuid,bigint,bigint,text,text)',
    -- ── ADDED 2026-12-15 — MARKET-PIECES (1271-market-pieces.sql) ────────
    -- At the HEAD, an INSERTION: it removes nothing, so link 27's declared
    -- removals are EMPTY. Each claim re-derived (S-118):
    --
    -- SELF-VALIDATING: the caller names a slot, a key, a PIECE id and an ASK.
    -- The piece must be a free Rare, Very Rare or Signature row of the caller's
    -- OWN account (trait_pieces, locked FOR UPDATE), not worn, not escrowed. The
    -- floor is the store's bid and the ceiling the config's multiple of the
    -- generated book value, both read under the lock; the fee, the TTL and the
    -- list caps are server config, read under the account's Storage lock. The
    -- piece's own row is escrowed in place, never copied.
    'hr_market_piece_list(uuid,integer,uuid,uuid,bigint)',
    -- SELF-VALIDATING, a cross-account transfer: a listing id and a MAX price.
    -- The price comes off the LOCKED listing; the same account is refused; both
    -- purses lock in user order, LAST; the per-account spend and proceeds caps
    -- are read under those locks; conserved (buyer -ask, seller +ask-cut, cut
    -- burned) and journalled both sides. The piece's row moves to the buyer
    -- unworn and unescrowed. NO NEW TARGET: p_user and p_slot are the hr_apply
    -- pair; the seller is read off the locked row, never named by the caller.
    'hr_market_piece_buy(uuid,integer,uuid,uuid,bigint)',
    -- read-only in value (it spends a read counter): open piece listings by
    -- slot and rarity, cheapest first, <= 50 a call, no account id or name.
    -- RESTATED 2026-12-22 (1550-market-trait-filter.sql): two more filters, a
    -- Trait id and a lowest rank. The same rows, narrowed: nothing more is told.
    'hr_market_pieces(uuid,integer,text,text,text,integer,text,integer)',
    -- ── ADDED 2026-12-04 — UNLOCK_BUY AT THE SHOWN PRICE (lane/sec-fix-b, Security B-4) ──
    -- At the HEAD, an INSERTION: it removes nothing, so link 25's declared
    -- removals do not move. The function is 1130-unlock-shown-price.sql's.
    -- SELF-VALIDATING, NO NEW TARGET: the same caller-supplied surface as the
    -- five-argument hr_unlock_buy below (p_user the engine's VERIFIED subject,
    -- a slot it owns, a version, a key, an OFFER ID) plus p_price, the gold the
    -- player was SHOWN, which can only REFUSE: it is compared with the offer
    -- row's gold under the hero's lock and the row's FOR SHARE lock, and an
    -- equal price hands the call to the five-argument verb unchanged. It moves
    -- no value of its own and charges nothing a client names.
    'hr_unlock_buy(uuid,integer,bigint,uuid,text,bigint)',
    -- ── ADDED 2026-12-03 — A REFUSED PRESS'S DECISION (lane/qa13-server2) ──
    -- At the HEAD, an INSERTION: it removes nothing, so link 25's declared
    -- removals do not move. The function is 1121-press-key-first.sql's.
    -- READ-ONLY, the strongest form an entry here can take: stable sql, one
    -- primary-key read of player_intents, no row written, so it cannot be
    -- replayed into a gain. NO NEW TARGET: p_user and p_slot are the engine's
    -- VERIFIED subject (the pair it passes to hr_apply), p_idem the request's
    -- own key, and it answers only that account's stored decision for that
    -- hero and that very request name (an account not admitted reads null).
    'hr_press_decided(uuid,integer,uuid,text)',
    -- ── ADDED 2026-11-22 — THE WATCHED STAMP (lane/watched-stamp, AR-6) ──
    -- At the HEAD, an INSERTION: it removes nothing, so link 25's declared
    -- removals do not move. The function is 1060-watched-stamp.sql's.
    -- SELF-VALIDATING, NO NEW TARGET: p_user and p_slot are the engine's VERIFIED
    -- subject (the viewed ask's own), the same pair it already passes to
    -- hr_hunt_instance_read. It writes ONE row, that hero's own hunt_watch mark,
    -- from that hero's own server rows (Level XP, the open session's tally, a
    -- trained skill) and the server clock, and refuses every client role and
    -- hr_tick by its body. It moves no value: the mark is display only, the
    -- away card's baseline, and can only make that hero's own card say less.
    'hr_hunt_watch_note(uuid,integer)',
    -- ── ADDED 2026-11-22 — "WEAR UPGRADES", THE SERVER'S PICK (lane/c-company FB-6) ──
    -- At the HEAD, an INSERTION: it removes nothing, so link 25's declared
    -- removals do not move. The function is 1051-company-start.sql's.
    -- SELF-VALIDATING, NO NEW TARGET: p_uid is the engine's VERIFIED subject, the
    -- same parameter it already passes to hr_apply, and every line names one of
    -- that account's own heroes. Each hero's lines go on as ONE hr_apply equip
    -- delta (ownership, slot, requirement, two hands, under the hero's lock),
    -- only in town and idle; a pass between two of the account's own idle heroes
    -- goes through its Storage (hr_bank_move_stack, journalled). It mints
    -- nothing: a piece only moves from one own bag to an own body.
    'hr_company_wear_apply(uuid,integer[],jsonb,uuid)',
    -- ── ADDED 2026-11-21 — THE NARROW TOWN READ (lane/c-settle-cost FB-4) ──
    -- At the HEAD, an INSERTION: it removes nothing, so link 25's declared
    -- removals do not move. The function is 1048-narrow-town-read.sql's.
    --
    -- READ-ONLY: a STABLE projection of ONE character the caller names, each field
    -- by hr_state_of's own definition (which hr_engine already reads whole for the
    -- same character): the town engine's inputs, the pointer and the version. It
    -- writes nothing and refuses every client role and hr_tick by its body too.
    'hr_tick_town_state(uuid,integer)',
    -- ── ADDED 2026-11-19 — THE DEFERRED LEASE (lane/c-server-cost) ────────
    -- At the HEAD, an INSERTION: it removes nothing, so PART 1f-ii grades this
    -- link with an EMPTY declared-removals list.
    --
    -- SELF-VALIDATING, and it moves no value: it only ENDS leases (lease_until just
    -- before now()) of the hunt body whose holder it derives server-side from p_body, of
    -- the sessions named (at most 500), still live. A lease only keeps a second body
    -- off an instance while one may be settling it; hr_hunt_apply_instance's swing
    -- and version CAS decide whether any settle lands, so a lease freed too early
    -- (even by a compromised engine) costs a refused race, never a double credit.
    'hr_hunt_lease_free(integer,uuid[])',
    -- ── ADDED 2027-03-05 — THE GAME MASTER'S STOP (lane/c-gm-tools) ───────
    -- At the HEAD, an INSERTION: it removes nothing, so PART 1f-ii grades this
    -- link with an EMPTY declared-removals list.
    --
    -- SELF-VALIDATING: p_gm is the engine's VERIFIED subject, and both refuse unless
    -- it holds a row of hr_gm_accounts, which only a migration writes. The gate ends a
    -- hunt by the statement hr_hunt_leave runs and journals; it moves no value. The
    -- result journals one row. A town job's stop is then the player's own
    -- runSetActivity on that hero: collect, then switch.
    'hr_gm_stop_gate(uuid,uuid,integer,text,uuid)',
    'hr_gm_stop_result(uuid,uuid,integer,text)',
    -- ── ADDED 2027-02-10 — THE ACCRUE READ (lane/c-settle-cost-2) ─────────
    -- At the HEAD, an INSERTION: it removes nothing, so PART 1f-ii grades this
    -- link with an EMPTY declared-removals list.
    --
    -- READ-ONLY: index.ts's accrue read for the VERIFIED subject's own hero (the
    -- slot is a row the caller owns). With no open hunt it is hr_state_of, the
    -- envelope the engine already reads; with one, seven of that envelope's own
    -- scalars (the pointer, the version, the clock, the rested bank). It writes
    -- nothing, takes no value, names no other player.
    'hr_accrue_read(uuid,integer)',
    -- ── ADDED 2027-01-12 — THE ACCOUNT MARKET (lane c-market-account) ────
    -- At the HEAD, an INSERTION: it removes nothing, so PART 1f-ii grades this
    -- link with an EMPTY declared-removals list. The v2 entries below keep their
    -- stale TEXT (their functions are dropped). Each claim re-derived:
    --
    -- SELF-VALIDATING, the v2 claim on the account: the caller names a slot, a
    -- key, a version, a source (bag|storage), an item, a count and an ASK about
    -- its OWN goods. Listable comes from the generated catalogues (hr_market_items),
    -- the floor is the shop's bid, the ceiling the config's; the fee, the TTL and
    -- every cap are server config; the per-account caps are read under the
    -- account's Storage lock. Moves the account's own goods into escrow and burns
    -- a fee through hr_purse_move. Target (p_user, p_slot), the hr_apply pair.
    'hr_market_list(uuid,integer,bigint,uuid,text,text,bigint,bigint)',
    -- SELF-VALIDATING: a listing id of the caller's OWN account (refused
    -- not_yours otherwise); the delete is the arbiter and the units return to the
    -- account's Storage. No price, no count, no target beyond (p_user, p_slot).
    'hr_market_cancel(uuid,integer,uuid,uuid)',
    -- SELF-VALIDATING, the one cross-account transfer: a listing id, a count, a
    -- MAX price and a destination. The price comes off the LOCKED row; the same
    -- account (any hero) is refused; both purses lock in user order, LAST; the
    -- buyer's spend and the seller's proceeds are capped per ACCOUNT per day under
    -- those locks; conserved (buyer -gross, seller +net, cut burned), journalled
    -- with no counterparty in any client-readable row (market_sales holds both).
    -- A compromised engine names both sides only inside those caps.
    'hr_market_buy(uuid,integer,bigint,uuid,uuid,bigint,bigint,text)',
    -- read-only in value (it spends a rate counter): per-item summaries of open
    -- asks and sales, no account id or name; <= 50 items a call; switch-gated.
    'hr_market_browse(uuid,integer,text[],text,integer)',
    -- read-only in value: one item's cheapest 50 asks (listing ids only; "mine"
    -- marks the caller's own account), its daily line and its last 10 sales.
    'hr_market_item(uuid,integer,text)',
    -- read-only in value: the caller's OWN account's listings, 30-day market
    -- history from its own ledger rows and today's cap usage.
    'hr_market_mine(uuid,integer)',
    -- ── ADDED 2026-10-25 — THE CHARACTER SHEET (lane character-window) ──
    -- At the HEAD, an INSERTION: it removes nothing, so PART 1f-ii grades this
    -- link with an EMPTY declared-removals list. Each claim re-derived:
    --
    -- read-only (STABLE): the md5 of the character's skill levels, worn set,
    -- combat style, active buffs and hr_perks_of — values hr_state_of and
    -- hr_perks_of already answer the engine. Target (p_user, p_slot), the
    -- hr_state_of pair.
    'hr_character_sheet_inputs(uuid,integer)',
    -- SELF-VALIDATING: writes ONE display row (hr_character_sheets) for the
    -- (p_user, p_slot) the engine already reads, only when the fingerprint it
    -- is handed equals the current one, stamped with the calling engine's
    -- payload hash, bounded (an object, <= 2 KB). No fight,
    -- price, gate or other player reads the row; it moves no value. Answers
    -- hr_state_of, which the engine already holds.
    'hr_character_sheet_put(uuid,integer,text,text,jsonb)',
    -- ── ADDED 2026-10-23 — THE INSTANCE SETTLE (lane S1, HUNT_SCREEN_SPEC §1.3) ──
    -- At the HEAD, an INSERTION: it removes nothing, so PART 1f-ii grades this
    -- link with an EMPTY declared-removals list. Each claim re-derived:
    --
    -- read-only (STABLE): the instance the caller's OPEN session hunts in — its
    -- clock, world, the keyed-seed secret hr_seed(null, 0, 'hunt:' || instance)
    -- — and every OPEN member's session and hr_state_of. Its target argument is
    -- (p_user, p_slot), the hr_state_of pair; the members it adds are characters
    -- the engine already reads and settles (it holds hr_state_of / hr_apply).
    'hr_hunt_instance_read(uuid,integer)',
    -- SELF-VALIDATING, the hr_apply claim: under the instance lock and its
    -- world_swing CAS, with the member set held to the instance's open sessions,
    -- it CALLS hr_apply (every invariant of each member's value half, under that
    -- member's character lock) and the session applier (swing CAS, window, bag,
    -- per-lane use caps, falls journalled, every end re-proved), plus the kill
    -- bound, the value bound, the store's catalogue prices, the stamina bound
    -- and the world's shape and byte bound — in ONE subtransaction; a refusal
    -- anywhere rolls every member back. It pays nothing hr_apply would refuse.
    'hr_hunt_apply_instance(uuid,bigint,jsonb,jsonb,uuid,integer)',
    -- ── ADDED 2026-10-22 — THE HUNT SETTLE (ruling HR-2026-10-14, lane C2) ──
    -- At the HEAD, an INSERTION: it removes nothing, so PART 1f-ii grades this
    -- link with an EMPTY declared-removals list. Each claim re-derived:
    --
    -- read-only: the id of the character's OPEN session or null. Same target
    -- argument as hr_state_of (p_user, p_slot), one indexed row.
    'hr_hunt_open_of(uuid,integer)',
    -- read-only (STABLE): one open session — clock, bag, action bar — and the
    -- session secret hr_seed(user, slot, 'hunt:' || id), i.e. a value the
    -- engine could already ask hr_seed for. Accepts no target the engine is
    -- not already authorised for (the hr_apply/hr_state_of pair).
    'hr_hunt_engine_read(uuid,integer)',
    -- SELF-VALIDATING, the hr_apply claim: it CALLS hr_apply (which re-checks
    -- every invariant of the value half under its own version CAS) and
    -- hr_hunt_settle_session (swing CAS, window, bag, use caps, presses only
    -- shrink, falls journalled, every end re-proved), in ONE subtransaction —
    -- a refusal in either half rolls both back. Its own writes are the press
    -- (validated as hr_hunt_use validates one) and a buff queue admitted only
    -- when this window's bag uses paid for every new segment. It pays nothing
    -- hr_apply would refuse.
    'hr_hunt_apply(uuid,integer,uuid,bigint,uuid,jsonb,jsonb,jsonb,jsonb,boolean)',
    -- NOT READ-ONLY, bounded: the CLOSED-MODE answer for a refused edge call
    -- (Security, closed-mode review item 4). Asked only after hr_rate_gate
    -- refused (p_user, p_slot) — the pair the engine already passes it. It
    -- reads hr_admitted for that user and, when not admitted, writes ONE
    -- hr_rejections aggregate upsert (code 'closed') for that user; it moves
    -- no value and names no other target.
    'hr_engine_closed(uuid,integer,text)',
    -- ── ADDED 2026-10-10 — THE PRESENCE HORIZON (Game Designer ruling on B1) ──
    -- At the HEAD, an INSERTION: it removes nothing, so PART 1f-ii grades this
    -- link with an EMPTY declared-removals list.
    --
    -- NOT READ-ONLY, and the claim rests on SELF-VALIDATING: the caller names
    -- only (p_user, p_slot), the pair it already passes to hr_state_of. The
    -- answer is hr_offline_cap_ms bounded by the character's own
    -- hr_return_anchor; its ONE write is a forfeit of an absence whose horizon
    -- is spent and past, made THROUGH hr_apply (version CAS, journalled
    -- intent horizon_forfeit, key derived from the anchor) and moving only
    -- accrued_to forward to now(). It can pay nothing: no gold, no item, no XP.
    'hr_accrue_cap_ms(uuid,integer)',
    -- ── ADDED 2026-10-06 — THE SHADOW PARITY PROBE (Security ruling 1) ──
    -- At the HEAD, an INSERTION: it removes nothing, so PART 1f-ii grades this
    -- link with an EMPTY declared-removals list. Position carries no meaning —
    -- check (7) tests membership with `<> all (...)`.
    --
    -- READ-ONLY (STABLE): the fetch returns ONE open probe row of ONE
    -- character, and only to the holder the ROSTER leased that character to,
    -- inside the lease. Its payload is a snapshot the engine itself built from
    -- hr_state_of, which hr_engine already reads for any character it names.
    -- NO NEW TARGET: (p_user, p_slot) is the pair the engine already passes to
    -- hr_state_of and hr_tick_settle.
    'hr_tick_probe_fetch(text,uuid,integer,text)',
    -- NOT READ-ONLY, and the claim rests on its WRITE TARGET: its only write
    -- is the operator table the probe owns (RLS forced, no policy, no client
    -- or engine grant, classified operational + player_value_exempt). It
    -- writes no player_state, no ledger, no inventory, no hr_tick_ownership
    -- (it takes no row lock either), no shadow row and no frame — proved by
    -- execution over EVERY user table's transaction tuple counters in its
    -- migration's p3. SELF-VALIDATING: the caller names a holder, a character
    -- and a window, and the window must be the character's journalled SHADOW
    -- CHAIN HEAD under a lease the roster stamped — so it can only measure a
    -- span the fence actually tiled, never invent one, and an armed channel
    -- cannot reach it at all. Nothing reads its rows to decide a number a
    -- player can spend, rank or trade. NO NEW TARGET.
    'hr_tick_probe_commit(text,uuid,integer,text,timestamp with time zone,timestamp with time zone,text,bigint,jsonb,jsonb)',
    -- ── ADDED 2026-09-23 — THE PARTY FENCE AND ITS PREDICATE (M8 S2) ────
    -- At the HEAD, an INSERTION: it removes nothing, so PART 1f-ii grades this
    -- link with an EMPTY declared-removals list. Position carries no meaning —
    -- check (7) tests membership with `<> all (...)`.
    --
    -- ⚠ hr_party_tick_settle IS NOT READ-ONLY, and the claim rests on
    -- SELF-VALIDATING, re-derived rather than carried across from
    -- hr_tick_settle's entry. It is the world tick's ONE door to player value
    -- for a PARTY, and its whole caller-supplied surface is a holder name, a
    -- party id, a window [from,to), an idempotency uuid and an array of 1..4
    -- member objects — every one of which is CHECKED AGAINST THE DATABASE
    -- before a value moves:
    --   * THE LEASE, at party grain. The caller must name a party the ROSTER
    --     handed it, in its own holder name, inside the lease window.
    --     hr_party_roster is executable by `hr_tick` and by NOTHING ELSE, and
    --     hr_engine is asserted NOT to hold it, so a settling role
    --     structurally cannot stamp its own lease.
    --   * THE PARTY LOCK, taken FIRST, which is what serialises a settle
    --     against a join, a leave and a kick.
    --   * THE WATERMARK CAS, the PARTY's, computed once under that lock and
    --     byte-identical in every term to hr_tick_settle's own.
    --   * INVARIANT 8, PER MEMBER: `player_state.accrued_to` must EQUAL the
    --     party watermark. An inequality either way is a broken invariant and
    --     the whole call is refused — there is no branch that reconciles.
    --   * THE LIVE MEMBER SET, re-counted UNDER THE LOCK and asserted equal to
    --     the declared set with no member named twice. A subset is a partial
    --     settle, which pays some members a split computed from all of them —
    --     a mint, and the one defect that cannot be recovered after the fact.
    --   * THE DECLARED WINDOW IS BOUND TO THE PAID ONE per member
    --     (`delta->>'accrued_to' = p_window_to`), and the delta's top-level
    --     key set is asserted to be a solo combat settle's, so attribution
    --     cannot ride in the delta and no unknown key can reach hr_apply.
    --   * AND THEN hr_apply RE-VALIDATES EVERY INVARIANT regardless of caller.
    --     It is the only money writer; this function computes and fences and
    --     never moves a value except through it, once per member, inside ONE
    --     transaction whose savepoint rolls the whole fan-out back if any
    --     member cannot be paid.
    -- NO NEW TARGET: the members it names are (user, slot) pairs the engine
    -- already passes to hr_apply and hr_state_of. The holder of hr_apply can
    -- already WRITE any character it names; this is strictly NARROWER.
    --
    -- ⚠ hr_partied IS READ-ONLY, which is the strongest form an entry here can
    -- take: `stable sql`, one EXISTS over party_member joined to party_hunt,
    -- no row written, so it cannot be replayed into a gain. NO NEW TARGET —
    -- (p_user, p_slot), the same pair again. WHY THE ENGINE NEEDS IT: it is
    -- invariant 8's fence at the intent door. A partied character's own
    -- `accrue` is refused `party_settle_required` and every other
    -- collectsFirst verb `party_hunt_running`, because the timing of an
    -- ordinary client intent would otherwise re-price a window three other
    -- players are paid from — CLAUDE.md §1's target property failing by timing
    -- rather than by number. No client role holds it: a client-callable
    -- membership predicate is an oracle it can sweep.
    'hr_party_tick_settle(text,uuid,timestamp with time zone,timestamp with time zone,uuid,jsonb)',
    'hr_partied(uuid,integer)',
    -- ── ADDED 2026-09-22 — THE HUNT'S TWO READS (M6) ───────────────────
    -- At the HEAD, an INSERTION: it removes nothing, so PART 1f-ii grades this
    -- link with an EMPTY declared-removals list. Position carries no meaning —
    -- check (7) tests membership with `<> all (...)`.
    --
    -- ⚠ BOTH ARE READ-ONLY, WHICH IS THE WHOLE CLAIM, and it is the strongest
    -- form an entry on this list can take: neither writes a row, so neither can
    -- be replayed into a gain, and a forged call returns another shape of data
    -- the caller can already reach. Both are asserted STABLE and both are
    -- asserted free of INSERT/UPDATE/DELETE by their own migrations' section-4
    -- gates, which run at apply time and refuse to install a body that grew a
    -- write.
    --
    -- NO NEW TARGET. Each takes (p_user, p_slot) — the SAME pair the engine
    -- already passes to hr_state_of and hr_apply, both of which it already
    -- holds. The holder of hr_apply can already WRITE any character it names;
    -- these are strictly NARROWER than what it already has, and they exist so
    -- the ONE envelope the client renders carries the hunt readout rather than
    -- the browser growing a second read of its own (HUNT_ANALYZER_UI.md §6).
    --
    -- WHY THE ENGINE NEEDS THEM: hr_state_of calls both, and hr_state_of is
    -- itself engine-only. They are granted to hr_engine ONLY — no client role
    -- holds either, which tests/hunt-analyzer.mjs A5 and the vigour guard both
    -- assert by executing has_function_privilege rather than by reading a grant
    -- line.
    'hr_hunt_analyzer(uuid,integer)',
    'hr_vigour_of(uuid,integer)',
    -- ── ADDED 2026-09-22 — THE BESTIARY TROPHY PAIR ─────────────────────
    -- At the HEAD again, an INSERTION, for the same reason as links 1/2/5/6/8/9:
    -- it removes nothing, so PART 1f-ii grades this link with an EMPTY
    -- declared-removals list. Position carries no meaning — check (7) tests
    -- membership with `<> all (...)`.
    --
    -- read-only (STABLE) projection of the CLAIMED trophy rows for ONE
    -- character: kind='collection', period_key='', key like 'trophy:%'. It
    -- writes nothing and calls nothing that writes. SELF-VALIDATING: the row
    -- set is bounded STRUCTURALLY by the key prefix and by (user, slot) — there
    -- is no parameter through which a caller can widen it. WHY THE ENGINE NEEDS
    -- IT: 2026-09-22-state-of-trophy-prefix.sql removed the trophy population
    -- from hr_state_of's generic envelope (it would breach the 1000-row cap and
    -- silently truncate a player's quest state), so this is now the ONLY door
    -- to it — the same position hr_bestiary_of and hr_collection_of are in.
    -- NO NEW TARGET: p_user is the parameter the engine already passes to
    -- hr_apply and hr_state_of.
    'hr_trophy_of(uuid,integer)',
    -- NOT READ-ONLY, and the claim rests on SELF-VALIDATING, re-derived. Its
    -- whole caller-supplied surface is: a character slot, a MONSTER ID
    -- (validated against hr_activities kind='combat', the generated,
    -- client-unwritable catalogue), a STAGE (bounded 1..4 against the server's
    -- own ladder) and an idempotency uuid. THERE IS NO KILL-COUNT PARAMETER —
    -- the threshold is judged against a counter the function reads itself from
    -- player_progress, under the SAME advisory lock hr_apply takes — so a
    -- forged count is not refused, it is unrepresentable.
    -- ⚠ AND IT MINTS NOTHING: no gold, no gems, no items, no XP, no multiplier.
    -- It writes ONE flag row (value 1, on conflict do nothing, so a replay is a
    -- refusal) and ONE zero-valued ledger row. The trophy's power is DERIVED
    -- from the kill counters on every read (src/core/trophies.js) and is
    -- already on before this is called, so there is no value here for a forged
    -- or replayed call to move — which is why the CLAUDE.md §1 target property
    -- holds by construction rather than by a clamp. Measured, not asserted:
    -- the migration's §5(e) compares gold/gems/xp/inventory AND accrued_to
    -- across a real claim. NO NEW TARGET: p_user again.
    'hr_trophy_claim(uuid,integer,text,integer,text)',
    -- ── ADDED 2026-09-21 — THE WORLD TICK'S ONE DOOR ───────────────────
    -- At the HEAD again, an INSERTION, for the same reason as links 1/2/5/6/8/9:
    -- it removes nothing, so PART 1f-ii grades this link with an EMPTY
    -- declared-removals list. Position carries no meaning — check (7) tests
    -- membership with `<> all (...)`.
    --
    -- ⚠ NOT READ-ONLY, and the claim rests on SELF-VALIDATING, re-derived.
    -- hr_tick_settle is the FENCE in front of hr_apply for the world tick, and
    -- it is the ONLY route the tick has to player value: the roster WITHDREW
    -- the tick's raw hr_apply grant and this function replaced it. Its whole
    -- caller-supplied surface is a holder name, a (user, slot, channel), a
    -- version, a window [from,to), an idempotency uuid and a delta — and every
    -- one of those is CHECKED AGAINST THE DATABASE before a value moves:
    --   * THE LEASE. The caller must name a character the ROSTER handed it, in
    --     its own holder name, inside the lease window. hr_tick_roster is
    --     executable by `hr_tick` and by NOTHING ELSE, and hr_engine is
    --     asserted NOT to hold it (fence e19), so a settling role structurally
    --     cannot stamp its own lease. "Choose whose world ticks" is closed one
    --     level deeper than a grant.
    --   * THE WATERMARK CAS, under `select ... for update` on player_state
    --     taken BEFORE any comparison: a window at or after the settled mark is
    --     accepted, a window behind it is refused whatever its version and
    --     whatever its key. This holds against a client accrue, a client
    --     collect, a second tick process and a replay of the same call.
    --   * THE DECLARED WINDOW IS BOUND TO THE PAID ONE
    --     (`p_delta->>'accrued_to' = p_window_to`), so a caller cannot name
    --     ten seconds and hand over an hour.
    --   * THE VERSION, and then hr_apply re-validates every invariant regardless
    --     of caller — ONE call site, after every check, no tick-specific clamp
    --     and no fast path.
    -- NO NEW TARGET: p_user is the parameter the engine already passes to
    -- hr_apply and hr_state_of. The holder of hr_apply can already WRITE any
    -- character it names; this is strictly NARROWER than what it already has.
    -- WHY THE ENGINE NEEDS IT: hr_apply's impersonation seam tests
    -- `v_role = 'hr_engine'` literally, so the tick cannot reach hr_apply as
    -- `hr_tick` at all (S-1, proved by execution); the edge arrives as
    -- hr_engine and this is the door it knocks on. Granted to hr_engine ONLY —
    -- fence e18c asserts `hr_tick` does NOT hold it, because that would be
    -- a door that cannot open and would journal a forgery alert every fire.
    -- ── RESTATED 2026-09-23 — THE TENTH ARGUMENT (M3 shadow-state chain) ─
    -- A REPLACEMENT, not an insertion: this chain's first, and the removed
    -- line is declared in tests/run-sql-tests.mjs PART 1f-ii. The entry is
    -- keyed on `regprocedure`, so a signature change is a DIFFERENT string
    -- and the old one now names a function that does not exist — reported
    -- under `lost` while the real door raises
    -- `engine_execute_outside_allowlist` on the nightly cron every night.
    --
    -- ⚠ THE CLAIM IS UNCHANGED, AND IT IS RE-DERIVED RATHER THAN CARRIED.
    -- The tenth argument is `p_shadow_state jsonb`, and it is the ONLY
    -- caller-supplied value on this function that is neither checked against
    -- the database nor handed to hr_apply. It does not need to be, because it
    -- cannot reach player value at all:
    --   * IT IS WRITTEN ONLY ON THE SHADOW BRANCH, the branch with no
    --     hr_apply call in it, under the same row lock as the watermark it
    --     chains. On the ARMED branch a non-null one is REFUSED
    --     (`shadow_state_while_armed`) before hr_apply is reached — never
    --     ignored, because a carrier silently dropped on the branch that pays
    --     is how a stale proposal would be believed.
    --   * IT IS STORED VERBATIM AND READ BACK BY THE SAME ROLE that wrote it,
    --     into `hr_tick_ownership.shadow_state` — a column on an operator
    --     table that no client role can read or write, bounded by its own
    --     CHECK constraint, and CLEARED together with `shadow_accrued_to`
    --     the moment an armed settle succeeds.
    --   * NOTHING READS IT TO DECIDE A NUMBER A PLAYER CAN SPEND. Its only
    --     consumer is the next SHADOW window, whose entire output is
    --     `hr_tick_shadow` — classified `operational` +
    --     `player_value_exempt` in tests/restore-census.baseline.json on
    --     exactly the basis that losing every row of it costs a measurement
    --     and not a progression.
    -- NO NEW TARGET: p_user is still the parameter the engine already passes
    -- to hr_apply and hr_state_of, and every other check of the fence — the
    -- lease, the watermark CAS under `for update`, the declared-window
    -- binding, the version — is untouched and runs in the same order.
    'hr_tick_settle(text,uuid,integer,text,bigint,timestamp with time zone,timestamp with time zone,uuid,jsonb,jsonb)',
    -- (hr_quartermaster_buy and hr_dungeon_settle left this list 2026-11-20 with the old dungeons and the scrip, plan L10:
    --  the approved cuts (lane/c-approved-cuts) drop both, so either re-created and granted to hr_engine reads
    --  engine_execute_outside_allowlist.)
    -- ── ADDED 2026-09-10 — THE ATTENDED KILL LEDGER PROJECTION ──────────
    -- At the HEAD again, an INSERTION, for the same reason as links 1, 2, 5 and
    -- 6: it removes nothing, so PART 1f-ii grades this link with an EMPTY
    -- declared-removals list. Position carries no meaning — check (7) tests
    -- membership with `<> all (...)`.
    --
    -- READ-ONLY: `language sql`, `stable` — three CTEs over hr_kill_credit_log
    -- and player_state and a jsonb_build_object. No PL/pgSQL body through which a
    -- later edit could smuggle a write without the language keyword changing,
    -- which is the same strongest-available shape the three link-6 projections
    -- carry. The authoring migration's GATE(b) asserts that shape rather than
    -- describing it.
    -- SELF-VALIDATING: fixed output, its own per-target and per-key ceilings, and
    -- it sums `credit` (what hr_bounty_kill_cap allowed) and never `claimed`
    -- (what the client sent). GATE(e2) executes that distinction.
    -- NO NEW TARGET: (p_user, p_slot) — the exact pair the engine already hands
    -- hr_apply and hr_state_of. The holder of hr_apply can already WRITE any
    -- character it names; this lets it READ one integer per monster for one of
    -- them, out of a table hr_engine holds no privilege on (GATE(c)). The third
    -- argument, p_upto, is the engine's own hr_state_of now() and is CLAMPED with
    -- least(p_upto, now()), so it can only ever SHRINK the projected window —
    -- Security condition C6, executed by that migration's GATE(e6).
    -- WHY THE ENGINE NEEDS IT: the settle is the ONE writer of loot and gold, and
    -- it priced attended windows by re-simulating them as unattended — measured
    -- 9 kills against 15 the server had already accepted, i.e. 38% of a session's
    -- drops confiscated. See docs/design/attended-loot-credit.md.
    'hr_attended_kills(uuid,integer,timestamp with time zone)',
    -- ── ADDED 2026-08-20 — THE THREE LIVE-PROGRESS READ PROJECTIONS ─────
    -- At the HEAD again, an INSERTION, for the same reason as links 1, 2 and 5:
    -- it removes nothing, so PART 1f-ii grades this link with an EMPTY
    -- declared-removals list. Position carries no meaning — check (7) tests
    -- membership with `<> all (...)`.
    --
    -- All three are READ-ONLY (`stable sql`) dedicated projections for ONE
    -- character, added by 2026-08-20-bestiary.sql / 2026-08-21-collection.sql /
    -- 2026-08-20-renown.sql. hr_state_of stopped serving the ev:kill_monster:%
    -- and ev:loot:% populations (2026-08-21-streak-state.sql) because together
    -- they approach its 1000-row envelope cap, so the engine reads them through
    -- these instead. SELF-VALIDATING and NO NEW TARGET, the same claim
    -- hr_state_of / hr_perks_of make: each takes (p_user, p_slot) — the exact
    -- pair the engine already passes to hr_apply and hr_state_of — reads a
    -- STRICT SUBSET of what hr_state_of's envelope used to carry, writes nothing,
    -- calls nothing that writes, and exposes no target the holder of hr_apply
    -- could not already reach.
    'hr_bestiary_of(uuid,integer)',
    'hr_collection_of(uuid,integer)',
    'hr_renown_of(uuid,integer)',
    -- ── ADDED 2026-08-17 — THE THREE MARKET WRITERS ─────────────────────
    -- At the HEAD, an insertion, for the same reason as links 1 and 2: it
    -- removes nothing, so PART 1f-ii grades this link with an EMPTY
    -- declared-removals list. Position carries no meaning — check (7) tests
    -- membership with `<> all (...)`.
    --
    -- ⚠ THE LARGEST SINGLE WIDENING SINCE hr_apply: three writers at once, and
    -- ONE OF THEM MOVES VALUE BETWEEN TWO PLAYERS. The c_engine_allow claim is
    -- "read-only or SELF-VALIDATING, and it accepts no target the caller is not
    -- already authorised for". None of these is read-only, so the whole claim
    -- rests on the other two clauses, re-derived rather than asserted:
    --
    --   SELF-VALIDATING. The entire caller-supplied surface of the three is a
    --   character slot, an idempotency uuid, a version, and then: an ITEM ID +
    --   COUNT + ASK (list), a LISTING ID (cancel), a LISTING ID + COUNT (buy).
    --   No price crosses on a buy — ask_each is read off the listing row under
    --   its own lock — no timestamp, no name, no fee rate, no counterparty. The
    --   item must be `tradeable` in the generated, client-unwritable hr_items;
    --   the tax rate and every ceiling come from hr_market_config; the seller
    --   name is derived from profiles; every clock is now(). Each function
    --   re-reads its listing FOR UPDATE and re-validates under hr_apply's own
    --   advisory lock, refuses a stale version, and is clamped per call (a gross
    --   ceiling) AND per DAY (list churn; gold sent; gold received) from the
    --   append-only ledger — the dimension a rate limit does not bound.
    --
    --   THE TARGET CLAUSE, STATED HONESTLY (Security M2). The earlier draft
    --   claimed "the engine cannot select a victim". That is FALSE and is the
    --   correction: the engine holds hr_market_list(p_user, …) for ANY user, so a
    --   compromised engine can open a listing FOR a victim it names and then
    --   settle it to itself with hr_market_buy — it can choose both sides of a
    --   trade. What admits these three is therefore NOT "no victim" but BOUNDED
    --   BLAST RADIUS: every path is a CONSERVED transfer of TRADEABLE items
    --   (buyer -gross, seller +net, tax burned — nothing minted, nothing an
    --   honest player did not already own), the item must be `tradeable` in the
    --   client-unwritable hr_items, BOTH SIDES ARE JOURNALLED (transfer +
    --   self_trade in meta), and the flows are CLAMPED PER DAY off the
    --   append-only ledger on three dimensions the engine cannot widen: escrowed
    --   item quantity (list), gold sent (buy) and gold received (buy).
    --   ⚠ THOSE CLAMPS ARE THE MARKET'S OWN, NOT hr_day_budget_check. A market
    --   transfer is conserved, so it is deliberately absent from the mint
    --   budget's qty dimension — charging a sale to the seller's daily inflow
    --   would let a stranger drain their accrual (the griefing vector in
    --   hr_market_buy's header). So the item-drain and gold-move ceilings live
    --   here and only here. p_user is the parameter the engine already passes to
    --   hr_apply.
    --
    --   WHY THE ENGINE NEEDS THEM: hr_apply is single-character by construction
    --   — one lock, one version, one journal target — so a delta shape that
    --   could move a second player's gold would be the most dangerous key in the
    --   engine's vocabulary. Without these three, the only writer of a
    --   cross-player transfer is the client, which is the hole this whole
    --   program was opened to close.
    'hr_market_list(uuid,integer,bigint,uuid,text,bigint,bigint)',
    'hr_market_cancel(uuid,integer,bigint,uuid,uuid)',
    'hr_market_buy(uuid,integer,bigint,uuid,uuid,bigint)',
    -- ── ADDED 2026-08-16 — THE FIRST WRITER ADDED SINCE hr_apply ────────
    -- At the HEAD again, and for the same reason as the link above: an
    -- insertion removes nothing, so PART 1f-ii grades this link with an EMPTY
    -- declared-removals list. Position carries no meaning — check (7) tests
    -- membership with `<> all (...)`.
    --
    -- ⚠ NOT READ-ONLY, and the claim is made on the OTHER clause. It writes
    -- one player_progress unlock row, one player_state gold/version update and
    -- one player_ledger row. SELF-VALIDATING is what admits it, and concretely:
    -- its whole caller-supplied surface is ONE OFFER ID (a primary key in the
    -- generated, client-unwritable hr_unlock_offers) — no price, no quantity,
    -- no item, no rung, no timestamp; every number it writes comes from that
    -- table or from the character's own row read under the SAME advisory lock
    -- hr_apply takes; the row it writes is independently policed by the
    -- player_progress_unlock_guard trigger, which refuses an off-ladder rung, a
    -- regression and a mis-filed kind whatever this function proposes; and it
    -- is clamped per call (one rung) and per DAY (20 unlocks, counted from the
    -- append-only ledger), which is the dimension a rate limit does not bound.
    -- NO NEW TARGET: p_user is the parameter the engine already passes to
    -- hr_apply and hr_state_of. WHY THE ENGINE NEEDS IT: hr_apply structurally
    -- cannot write a level ('unlock' is deliberately absent from its delta
    -- allowlist), so without this the only writer of a permanent capability is
    -- the client.
    'hr_unlock_buy(uuid,integer,bigint,uuid,text)',
    -- ── ADDED 2026-08-16 — TWO REVIEWED ENGINE READS ────────────────────
    -- At the HEAD, not appended: this array is DERIVED from
    -- 2026-08-11-grant-hygiene.sql by tools/derive-grant-hygiene.mjs, and an
    -- append would have to rewrite the previous last entry to add a comma —
    -- a MODIFIED line. An insertion removes nothing, which is why this chain's
    -- declared-removals list in PART 1f-ii is empty. Position carries no
    -- meaning here: check (7) tests membership with `<> all (...)`.
    --
    -- read-only (STABLE, and 2026-08-16-claim-reward.sql §4 asserts the
    -- declaration rather than trusting it) claim lookup for ONE character.
    -- SELF-VALIDATING in the dimension that matters: the period keys it reads
    -- are the server's own hr_utc_day_key(now()), never an argument, so the
    -- row set is structurally bounded to '' + today + yesterday and no call
    -- can widen it into a history scan. It adds NO TARGET the engine could
    -- not already reach — the engine already holds hr_apply(uuid,…) and
    -- hr_state_of(uuid,int), both of which take the same p_user — so this is
    -- strictly a narrower read of data hr_state_of's envelope is the peer of.
    'hr_claim_lookup(uuid,integer,text,text)',
    -- read-only permanent-capability read for one character: rooms, plots,
    -- property tier and unlocked recipes. Writes nothing and calls nothing
    -- that writes. On the list for the same reason hr_offline_cap_ms is —
    -- a perk multiplies a whole night's grant, so the engine must be TOLD its
    -- capabilities rather than compute them. Same target argument as above:
    -- p_user is a parameter the engine already passes to hr_apply.
    'hr_perks_of(uuid,integer)',
    -- the only writer; bounded by its own re-validation, which is the design
    'hr_apply(uuid,integer,bigint,uuid,jsonb)',
    -- returns the post-write envelope for one character the engine was told to act for
    'hr_state_of(uuid,integer)',
    -- the accrual PRNG seed; returns a hash, never the 256-bit server secret
    'hr_seed(uuid,integer,text)',
    -- derived leaderboard value; read-only, one character
    'hr_total_level(uuid,integer)',
    -- pure function of its argument
    'hr_level_from_xp(bigint)',
    -- pure function of its argument
    'hr_xp_for_level(integer)',
    -- read-only, one integer, bounded at 24h by its own ceiling; on the list because
    -- capMs multiplies a whole night's grant, so the engine must not own its own cap
    'hr_offline_cap_ms(uuid,integer)',
    -- writes one UNLOGGED counter row for the user it was handed; on the list because
    -- the alternative, granting hr_rate_ok, lets the caller name its own limit
    'hr_rate_gate(uuid,integer,text)'
  ];
begin
  -- (1) PUBLIC=EXECUTE, asked directly.
  --     `proacl is null` is NOT "no grants" — it means the ACL is the hardwired
  --     acldefault('f', owner), which contains PUBLIC=X. That is the exact
  --     state a `create function` with no revoke lands in, so it is the single
  --     most important row of this whole function.
  select coalesce(jsonb_agg(format('%s(%s)', p.proname,
                                   pg_get_function_identity_arguments(p.oid))
                            order by p.proname), '[]'::jsonb)
    into v_public_exec
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.prokind in ('f','p')
     and (p.proacl is null or p.proacl::text ~ '(\{|,)=[a-zA-Z*]*X');

  -- (2) Client-executable and NOT approved. Covers anon and authenticated, and
  --     covers procedures, and covers a new overload of an approved name.
  select coalesce(jsonb_agg(format('%s(%s) → %s', x.proname, x.identity_args, x.grantee)
                            order by x.proname, x.grantee), '[]'::jsonb)
    into v_unapproved
    from (
      select p.proname, pg_get_function_identity_arguments(p.oid) as identity_args, g.grantee
        from pg_proc p
        join pg_namespace n on n.oid = p.pronamespace
        cross join (values ('anon'),('authenticated')) g(grantee)
       where n.nspname = 'public' and p.prokind in ('f','p')
         and has_function_privilege(g.grantee, p.oid, 'execute')
    ) x
   where not exists (select 1 from public.hr_client_rpc_baseline b
                      where b.proname = x.proname and b.identity_args = x.identity_args
                        and b.grantee = x.grantee);

  -- (3) An approved RPC that is no longer reachable. Not a security failure —
  --     a BROKEN FEATURE — so it is reported, loudly, and never fatal.
  select coalesce(jsonb_agg(format('%s(%s) → %s', b.proname, b.identity_args, b.grantee)
                            order by b.proname), '[]'::jsonb)
    into v_lost
    from public.hr_client_rpc_baseline b
   where not exists (
     select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and p.proname = b.proname
        and pg_get_function_identity_arguments(p.oid) = b.identity_args
        and has_function_privilege(b.grantee, p.oid, 'execute'));

  -- (4) TRUNCATE bypasses row-level security entirely, so RLS is not a backstop
  --     for it. No client ever needs TRUNCATE, REFERENCES or TRIGGER.
  --     b354 (Security C3) — WIDENED, and the second half is the interesting
  --     one. A client WRITE grant on a table that has RLS ON and NO WRITE
  --     POLICY AT ALL is a grant nothing intends to use: the only thing between
  --     it and the table is row-level security, and one `create policy` — or
  --     one `alter table ... disable row level security` typed during an
  --     incident — turns it into a client-writable table. Security found six of
  --     them live (hr_castle_*, hr_hunt_*): pure content catalogues carrying
  --     anon/authenticated INSERT/UPDATE/DELETE.
  --     WHY IT IS A BASELINE AND NOT A BAN: 21 further tables were in this class
  --     when the check was written (clan_*, world_event_*, raid_*, maintenance_*,
  --     display_names, leaderboard_meta) — all written only by SECURITY DEFINER
  --     RPCs, all dead grants, and none of them safe to sweep in the same change
  --     that introduced the detector. They are RECORDED in
  --     hr_client_write_baseline, which makes each one a claim somebody has to
  --     justify, and makes anything NEW fatal.
  --     service_role is deliberately NOT in the grantee list: Supabase's platform
  --     default grants it every privilege on every table in public, so including
  --     it would report all 40-odd tables and the check could never be strict.
  --     That is a platform posture and a separate program; stated here so its
  --     absence is a decision rather than an oversight.
  --     b350 (Security batch 5) — THE DETECTOR TAKEOVER. This query no longer
  --     reads information_schema.role_table_grants, which reports SQL-standard
  --     privileges ONLY: it cannot see MAINTAIN (the PG17 VACUUM/ANALYZE/CLUSTER/
  --     REINDEX/REFRESH privilege) and it OMITS materialized views entirely. Both
  --     are exactly where dead client write grants hid — 28 MAINTAIN pairs and the
  --     leaderboard_ranked matview were invisible to every nightly run.
  --     has_table_privilege over pg_class sees the full PG17 vocabulary AND every
  --     relkind. Two arms, the same meaning check (4) has always had:
  --       ARM 1 — a verb NO CLIENT EVER NEEDS, on ANY relation (table, partition
  --               or MATVIEW): TRUNCATE, REFERENCES, TRIGGER, and now MAINTAIN. A
  --               write policy is no defence against any of these, so the grant is
  --               a finding wherever it lives.
  --       ARM 2 — INSERT/UPDATE/DELETE on a table with RLS ON and NO write policy,
  --               minus hr_client_write_baseline. Unchanged. Matviews carry no RLS
  --               and cannot be written through any path, so an i/u/d bit on one is
  --               inert and deliberately NOT arm 2's business.
  --     PUBLIC is not enumerated separately: a grant to PUBLIC makes
  --     has_table_privilege true for anon AND authenticated, so it surfaces under
  --     both without a third grantee.
  select coalesce(jsonb_agg(distinct x.g order by x.g), '[]'::jsonb) into v_client_trunc from (
    select c.relname || ':' || gg || ':' || pv as g
      from pg_class c
      cross join unnest(array['anon','authenticated']) gg
      cross join unnest(array['TRUNCATE','REFERENCES','TRIGGER','MAINTAIN']) pv
     where c.relnamespace = 'public'::regnamespace and c.relkind in ('r','p','m')
       and has_table_privilege(gg, c.oid, pv)
    union all
    select c.relname || ':' || gg || ':' || pv
      from pg_class c
      cross join unnest(array['anon','authenticated']) gg
      cross join unnest(array['INSERT','UPDATE','DELETE']) pv
     where c.relnamespace = 'public'::regnamespace and c.relkind in ('r','p')
       and c.relrowsecurity
       and has_table_privilege(gg, c.oid, pv)
       and not exists (select 1 from pg_policies pp
                        where pp.schemaname = 'public' and pp.tablename = c.relname
                          and pp.cmd in ('INSERT','UPDATE','DELETE','ALL'))
       and not exists (select 1 from public.hr_client_write_baseline bl
                        where bl.table_name = c.relname and bl.grantee = gg)
    -- ARM 3 (1003-dead-client-writes.sql, 2026-11-19) — THE LIVE CLIENT WRITE SET. Any
    --       INSERT/UPDATE/DELETE an anon or authenticated client holds on a table, WHATEVER ITS
    --       POLICIES SAY, unless it is one of the live pairs below or recorded in
    --       hr_client_write_baseline. Arm 2 exempts a table with any write policy, and the
    --       closed-mode RESTRICTIVE "for all" policy counted as one, so a regrant on game_events,
    --       session_claims or clan_members (or a re-applied old file carrying its permissive
    --       policy) was invisible to it. The live set is a CLAIM: a client writes the table
    --       directly, under a policy written for that, and no RPC could do it instead.
    union all
    select c.relname || ':' || gg || ':' || pv
      from pg_class c
      cross join unnest(array['anon','authenticated']) gg
      cross join unnest(array['INSERT','UPDATE','DELETE']) pv
     where c.relnamespace = 'public'::regnamespace and c.relkind in ('r','p')
       and has_table_privilege(gg, c.oid, pv)
       and (c.relname || ':' || gg || ':' || pv) <> all (array[
             -- EMPTY since 1032-approved-cuts.sql (Security part D, D-1): the bug report form's direct insert is closed, and
             -- bug_report_submit (SECURITY DEFINER) is the table's only writer, so no client write on any table is live
             ]::text[])
       and not exists (select 1 from public.hr_client_write_baseline bl
                        where bl.table_name = c.relname and bl.grantee = gg)
  ) x;

  -- (5) D4 — THE POSITIVE ASSERTION. For every role that owns a function in
  --     public there must be a GLOBAL default-ACL row (defaclnamespace = 0)
  --     for functions, and it must grant EXECUTE to none of PUBLIC / anon /
  --     authenticated. Only a GLOBAL row replaces acldefault(); a schema-scoped
  --     one can only ADD to it, which is why the 2026-08-10 attempt at this
  --     changed nothing. Absence of the row IS the finding.
  select coalesce(jsonb_agg(r.rolname order by r.rolname), '[]'::jsonb)
    into v_defacl_open
    from (select distinct p.proowner from pg_proc p
            join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.prokind in ('f','p')) o
    join pg_roles r on r.oid = o.proowner
   where not exists (
     select 1 from pg_default_acl d
      where d.defaclrole = o.proowner
        and d.defaclnamespace = 0
        and d.defaclobjtype = 'f'
        and not exists (
          select 1 from aclexplode(d.defaclacl) a
          left join pg_roles rr on rr.oid = a.grantee   -- grantee 0 = PUBLIC
           where a.privilege_type = 'EXECUTE'
             and (a.grantee = 0 or rr.rolname in ('anon','authenticated'))));

  -- (6) Residual: platform-owned SCHEMA default ACLs we genuinely cannot edit
  --     (supabase_admin). Reported so the residual stays visible. This is the
  --     check revision 1 mistook for the real one — kept, demoted, labelled.
  select coalesce(jsonb_agg(d.defaclrole::regrole::text || ':' || n.nspname
                            order by d.defaclrole::regrole::text), '[]'::jsonb)
    into v_platform
    from pg_default_acl d join pg_namespace n on n.oid = d.defaclnamespace
   where n.nspname = 'public' and d.defaclobjtype = 'f'
     and d.defaclacl::text ~ '(anon|authenticated)=[a-zA-Z*]*X';

  -- (7) S9 — hr_engine's EXECUTE surface, keyed on the FULL SIGNATURE and with
  --     no prokind filter, so an overload and a procedure are both visible.
  --     Skipped silently if the role does not exist: this file must stand alone
  --     on a database that has not had the server-authority bundle applied.
  if exists (select 1 from pg_roles where rolname = 'hr_engine') then
    select coalesce(jsonb_agg(p.oid::regprocedure::text order by p.oid::regprocedure::text), '[]'::jsonb)
      into v_engine_extra
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.prokind in ('f','p')
       and has_function_privilege('hr_engine', p.oid, 'execute')
       and p.oid::regprocedure::text <> all (c_engine_allow);
    -- "Zero table privileges" is the other half of the capability claim, and
    -- column grants are invisible to role_table_grants, so both are asked.
    select coalesce(jsonb_agg(x.g order by x.g), '[]'::jsonb) into v_engine_tables from (
      select table_name || ':' || privilege_type as g
        from information_schema.role_table_grants
       where table_schema = 'public' and grantee = 'hr_engine'
      union all
      select table_name || '.' || column_name || ':' || privilege_type
        from information_schema.role_column_grants
       where table_schema = 'public' and grantee = 'hr_engine') x;
  else
    v_engine_extra  := '[]'::jsonb;
    v_engine_tables := '[]'::jsonb;
  end if;

  -- (8) A9 — every client-callable SECURITY DEFINER function must reference a
  --     rate gate. This is the RUNTIME twin of the static lint in
  --     tests/run-sql-tests.mjs, and it exists for one specific reason: the A9
  --     retrofit in 2026-08-11-authenticated-surface-lockdown.sql installs thin
  --     wrappers over renamed `__ungated` bodies, so RE-APPLYING an older
  --     migration that `create or replace`s a wrapped name would silently
  --     replace the wrapper with the ungated body and delete the gate. A repo
  --     lint cannot see that; this can, within a day.
  --     Matching on prosrc is deliberately crude — it proves the gate is
  --     MENTIONED, not that it is reached. It catches the whole class this is
  --     written for (a body that has never heard of a gate) and nothing subtler.
  select coalesce(jsonb_agg(p.oid::regprocedure::text order by p.oid::regprocedure::text), '[]'::jsonb)
    into v_ungated
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.prokind in ('f','p') and p.prosecdef
     and (has_function_privilege('anon', p.oid, 'execute')
       or has_function_privilege('authenticated', p.oid, 'execute'))
     and p.prosrc !~ 'hr_rpc_gate|hr_rate_gate|hr_rate_ok';

  -- (9) T-5 — hr_ops STAYS A SINK (2026-09-28). hr_ops holds the operator-only
  --     routines that read net._http_response, a table PUBLIC can read and our
  --     roles cannot revoke. Keeping hr_ops out of PostgREST's exposed list is
  --     half the property; the other half is that no client or engine role can
  --     USE the schema, CREATE in it, or EXECUTE anything in it — reachability
  --     is the arming condition. tests/pg-net-queue-unreachable.mjs Q-5 guards
  --     the repo; this asks the CATALOGUE, so a grant typed in the dashboard, by
  --     support or by a platform migration is a finding by the next nightly run.
  --     The roles are the six the sink was built against — PUBLIC, anon,
  --     authenticated, service_role, hr_engine, hr_tick — and the two LOGIN
  --     roles those are reached through before SET ROLE: authenticator
  --     (PostgREST) and hr_engine_login (the edge); both are NOINHERIT, so only
  --     a DIRECT grant to them reads here (Security, 2026-09-28). Superusers
  --     and pg_read_all_data (USAGE on every schema, no EXECUTE) are the owner
  --     class and are out of scope by construction. A role that does not
  --     exist is skipped (this file must stand alone), and so is a database
  --     with no hr_ops at all: no sink, nothing to reach. prokind is NOT
  --     filtered — a procedure or an aggregate in hr_ops is reachable too.
  if exists (select 1 from pg_namespace where nspname = 'hr_ops') then
    select coalesce(jsonb_agg(x.g order by x.g), '[]'::jsonb) into v_ops_reach from (
      select 'schema:' || r.role || ':' || pv as g
        from (values ('public'),('anon'),('authenticated'),('service_role'),('hr_engine'),('hr_tick'),
                     ('authenticator'),('hr_engine_login')) r(role)
        cross join unnest(array['USAGE','CREATE']) pv
       where (r.role = 'public' or exists (select 1 from pg_roles where rolname = r.role))
         and has_schema_privilege(r.role, 'hr_ops', pv)
      union all
      select p.oid::regprocedure::text || ':' || r.role
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
        cross join (values ('public'),('anon'),('authenticated'),('service_role'),('hr_engine'),('hr_tick'),
                     ('authenticator'),('hr_engine_login')) r(role)
       where n.nspname = 'hr_ops'
         and (r.role = 'public' or exists (select 1 from pg_roles where rolname = r.role))
         and has_function_privilege(r.role, p.oid, 'execute')) x;
  else
    v_ops_reach := '[]'::jsonb;
  end if;

  -- (10) E-4 — THE GAME MASTER'S DOOR NAMES ONLY LIVE CLIENT VERBS (Security
  --      review part E, 2026-12-04). hr_access_check admits a walled account to
  --      an RPC BY NAME from hr_gm_wall_allow, so a name whose function was
  --      dropped is a standing pre-approval of whatever a later file re-creates
  --      under it, unreviewed (hr_buy_hero_slot sat there after 1036 dropped
  --      it). Every listed name must be a public function some overload of
  --      which `authenticated` can execute: a file that drops or closes a
  --      listed verb deletes its row in the same file. A database with no GM
  --      tools has no door, so nothing to read.
  if to_regclass('public.hr_gm_wall_allow') is not null then
    select coalesce(jsonb_agg(a.rpc order by a.rpc), '[]'::jsonb) into v_gm_door
      from public.hr_gm_wall_allow a
     where not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                        where n.nspname = 'public' and p.proname = a.rpc
                          and has_function_privilege('authenticated', p.oid, 'execute'));
  else
    v_gm_door := '[]'::jsonb;
  end if;

  v_report := jsonb_build_object(
    'public_execute_functions',        v_public_exec,
    'unapproved_client_rpcs',          v_unapproved,
    'baseline_rows_no_longer_live',    v_lost,
    'client_truncate_grants',          v_client_trunc,
    'owners_without_failclosed_defacl',v_defacl_open,
    'platform_schema_defacls_open',    v_platform,
    'engine_execute_outside_allowlist',v_engine_extra,
    'engine_table_privileges',         v_engine_tables,
    'hr_ops_reachable',                v_ops_reach,
    'gm_door_dead_names',              v_gm_door,
    'ungated_client_rpcs',             v_ungated);

  if jsonb_array_length(v_lost) > 0 then
    raise warning 'GRANT HYGIENE: % approved client RPC(s) are no longer reachable — %',
      jsonb_array_length(v_lost), v_lost::text;
  end if;

  if p_strict and (jsonb_array_length(v_public_exec) > 0
                or jsonb_array_length(v_unapproved) > 0
                or jsonb_array_length(v_client_trunc) > 0
                or jsonb_array_length(v_defacl_open) > 0
                or jsonb_array_length(v_engine_extra) > 0
                or jsonb_array_length(v_engine_tables) > 0
                or jsonb_array_length(v_ops_reach) > 0
                or jsonb_array_length(v_gm_door) > 0
                or jsonb_array_length(v_ungated) > 0) then
    raise exception 'GRANT HYGIENE FAILED: %', v_report::text;
  end if;
  return v_report;
end $$;
-- ⟦/DERIVED hr_assert_grant_hygiene⟧

-- ── §5 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ─────────
-- (a) a stored clip is answered to the hero that died and to its mate, byte for byte, with both heroes' names and no account id. (b) a clip whose death is
-- not on record is never answered, alone or beside one that is; a stranger, a hunt with no death and a death with no clip are refused. (c) a clip over a
-- week old is not answered, and the daily prune holds its delete. (d) no role reaches the table; the put is hr_engine's alone, the read `authenticated`'s alone.
do $chk$
declare
  v_u constant uuid := '000000c0-0000-4000-a000-000000256001'; v_o constant uuid := '000000c0-0000-4000-a000-000000256002'; v_x constant uuid := '000000c0-0000-4000-a000-000000256003';
  v_clip constant text := encode(convert_to('a clip of the probe, long enough', 'UTF8'), 'base64');
  v jsonb; v_g text; v_inst uuid := gen_random_uuid(); v_dead uuid; v_mate uuid; v_none uuid; v_id uuid; v_u1 uuid; r record; v_at timestamptz; v_ms bigint;
begin
  begin
    foreach v_u1 in array array[v_u, v_o, v_x] loop
      insert into auth.users (id) values (v_u1) on conflict (id) do nothing;
      insert into public.profiles (id, display_name) values (v_u1, 'Probe Replay ' || right(v_u1::text, 1)) on conflict (id) do update set display_name = excluded.display_name;
      insert into public.hr_access_allowlist (user_id, note) values (v_u1, 'death-replay probe') on conflict (user_id) do nothing;
      perform set_config('request.jwt.claim.sub', v_u1::text, true);
      v := public.hr_create_character(0);
      if coalesce(v->>'ok', '') <> 'true' then raise exception 'death-replay: hr_create_character refused: %', v; end if;
    end loop;
    v_at := date_trunc('milliseconds', now() - interval '1 hour');
    v_ms := round(extract(epoch from v_at) * 1000)::bigint;
    select g.hunt_id into v_g from public.hr_hunt_grounds g join public.hr_hunts h using (hunt_id) order by h.band_min, g.hunt_id limit 1;
    insert into public.hunt_instances (id, hunt_id, kind, settled_to, next_swing_at) values (v_inst, v_g, 'party', now(), now());
    for r in select * from (values (v_u, 0, 'died'), (v_o, 1, 'left')) t(u, seat, why) loop
      insert into public.hunt_sessions (user_id, slot, hunt_id, instance_id, seat, entered_at, hunt_from, settled_to, next_swing_at, ended_at, end_reason)
        select r.u, 0, v_g, v_inst, r.seat, t.at, t.at, t.at, t.at, v_at + r.seat * interval '20 seconds', r.why from (select v_at - interval '1 hour' as at) t returning id into v_id;
      if r.seat = 0 then v_dead := v_id; else v_mate := v_id; end if;
    end loop;
    insert into public.hunt_sessions (user_id, slot, hunt_id, entered_at, hunt_from, settled_to, next_swing_at, ended_at, end_reason)
      select v_u, 0, v_g, t.at, t.at, t.at, t.at, now() - interval '3 hours', 'left' from (select now() - interval '4 hours' as at) t returning id into v_none;

    -- (b) the clip before its death is on record: a look-ahead's
    if public.hr_death_replay_put(v_inst, jsonb_build_array(jsonb_build_object('from', v_ms - 30000, 'to', v_ms + 500, 'at', v_ms, 'clip', v_clip))) <> 1 then
      raise exception 'death-replay §5(a): the clip was not kept'; end if;
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    if public.hr_death_replay(v_dead)->>'error' <> 'no_death' then raise exception 'death-replay §5(b): a death was told before it was on record'; end if;
    insert into public.hunt_session_events (session_id, user_id, slot, type, at, data) values (v_dead, v_u, 0, 'death', v_at, '{"monster":"probe_rat"}');
    perform public.hr_death_replay_put(v_inst, jsonb_build_array(jsonb_build_object('from', v_ms + 500, 'to', v_ms + 9000, 'at', v_ms + 8000, 'clip', v_clip)));
    -- (a) and the later one, whose death is not on record, is left out
    v := public.hr_death_replay(v_dead);
    if v->'ok' <> 'true' or jsonb_array_length(v->'clips') <> 1 or v#>>'{clips,0,clip}' <> v_clip or (v#>>'{clips,0,at}')::bigint <> v_ms or (v->>'died_ms')::bigint <> v_ms
       or jsonb_array_length(v->'seats') <> 2 or v#>>'{seats,0,died}' <> 'true' or v#>>'{seats,0,viewed}' <> 'true' or v#>>'{seats,1,mine}' <> 'false'
       or v#>>'{seats,1,name}' is null then raise exception 'death-replay §5(a): the read says %', v; end if;
    if v::text like '%' || v_o::text || '%' or v::text like '%' || v_u::text || '%' then raise exception 'death-replay §5(a): an account id is in the answer'; end if;
    if public.hr_death_replay(v_none)->>'error' <> 'no_death' then raise exception 'death-replay §5(b): a hunt with no death was answered'; end if;
    perform set_config('request.jwt.claim.sub', v_o::text, true);
    if public.hr_death_replay(v_mate)#>>'{seats,1,viewed}' is distinct from 'true' then raise exception 'death-replay §5(a): the mate cannot watch it'; end if;
    perform set_config('request.jwt.claim.sub', v_x::text, true);
    if public.hr_death_replay(v_dead)->>'error' <> 'no_death' then raise exception 'death-replay §5(b): a stranger watched it'; end if;
    -- (c)
    update public.death_replays set kept_at = now() - interval '8 days' where instance_id = v_inst and died_ms = v_ms;
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    if public.hr_death_replay(v_dead)->>'error' <> 'no_replay' then raise exception 'death-replay §5(c): a clip over a week old was answered'; end if;
    raise exception using errcode = 'HR256', message = 'death-replay self-check complete - rolling back';
  exception when sqlstate 'HR256' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if public.hr_death_replay(gen_random_uuid())->>'error' is distinct from 'not_signed_in' then raise exception 'death-replay §5(d): a signed-out caller was answered'; end if;
  if exists (select 1 from auth.users where id in (v_u, v_o, v_x)) or exists (select 1 from public.death_replays where instance_id = v_inst) then raise exception 'death-replay: a probe row leaked'; end if;
  for r in select rolname from pg_roles where rolname in ('anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick') loop
    if has_table_privilege(r.rolname, 'public.death_replays', 'select,insert,update,delete') then raise exception 'death-replay §5(d): % reaches the table', r.rolname; end if;
    if has_function_privilege(r.rolname, 'public.hr_death_replay(uuid)', 'execute') is distinct from (r.rolname = 'authenticated')
       or has_function_privilege(r.rolname, 'public.hr_death_replay_put(uuid,jsonb)', 'execute') is distinct from (r.rolname = 'hr_engine') then
      raise exception 'death-replay §5(d): % on the replay''s functions is wrong', r.rolname; end if;
  end loop;
  if position('delete from public.death_replays' in (select prosrc from pg_proc where oid = 'public.hr_hunt_tally_prune(integer)'::regprocedure)) = 0 then
    raise exception 'death-replay §5(c): the daily prune does not clear them'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice 'death-replay: a death plays back to the players who were in it, once it has happened, for a week; all green';
end $chk$;
