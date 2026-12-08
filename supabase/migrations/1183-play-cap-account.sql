-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1183-play-cap-account.sql — THE PLAY CAP IS PER ACCOUNT, NEVER PER NETWORK: four heroes playing an account, and
--   any number of accounts may share an address (lane/play-cap-account, backend-architect, 2026-12-07; Tyler's ruling 2026-12-07).
--
-- STATUS: supabase/migration-notes/1183-play-cap-account.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after 1176-hunt-restock-storage.sql (whose hr_hunt_enter_for image it
--   restates whole, PINNED) and 2027-01-19-play-cap.sql (whose five play-cap bodies it restates or drops, PINNED). Applied as ONE
--   transaction by the apply tool; never begin/commit here. Ends with its CLAUDE.md §4 self-check (§6 here).
--   1127-storage-first.sql's §0 accepts this file's hr_hunt_enter_for image (as it accepts 1176's), so a retry of 1127 over this chain
--   end (tests/carry-on.mjs CO-APPLY) lays its own image back, which still resolves: see §1 on the kept signature.
--
-- ── THE BUG (live, 2026-12-07) ───────────────────────────────────────────────
-- A brand-new account's only hero was refused its first hunt: "Too many heroes playing: Four heroes already playing on this connection"
--   (too_many_playing_here). 2027-01-19-play-cap.sql capped heroes per salted-hash NETWORK as well as per account, so four heroes of
--   OTHER accounts behind the same address (a household, a campus, a carrier NAT) locked a stranger out of the game. Tyler 2026-12-07:
--   "the play cap is per ACCOUNT, never per network. At most 4 heroes playing per account; remove the per-IP/network cap entirely."
--
-- ── THE CONTRACT ─────────────────────────────────────────────────────────────
-- PLAYING is unchanged (hr_playing: an open hunt or a pointer other than idle). THE CAP is hr_hunt_limit('max_concurrent') (4, the
--   generated row of src/session/config.js maxConcurrentCharacters), counted over ONE ACCOUNT's heroes and nothing else.
-- A START (a hero going from not playing to playing, by any door) is refused only when `max` other heroes of its account already play:
--   {ok:false, error:'too_many_playing', max, playing}. THE REFUSAL CODE too_many_playing_here IS GONE: no body answers it after this file
--   (asserted in §6), and the client drops its words in the same release (src/data/refusal-words.js, src/shell/intent-words.js).
-- THE DOORS are 2027-01-19's, every one unchanged in where it counts: hr_hunt_enter_for (Enter, Hunt again, every party and company door)
--   refuses cleanly before it writes; hr_party_seat_ready (the party view's `ready` and Start's judgement) counts the seats Start enters
--   first; the trigger hr_play_cap_guard (unchanged) is the backstop on every other writer of player_state.active_kind.
-- THE NETWORK IS STILL RECORDED, NEVER COUNTED: hr_load and every start still note the account's salted network (account_play_net) and a
--   start still stamps the hero's (hero_play_net), because hr_market_same_network (2027-01-21-market-same-network.sql) reads both to flag
--   a sale between two accounts on one network. Nothing in the play cap reads them now.
--
-- ── WHAT ─────────────────────────────────────────────────────────────────────
-- §1 hr_play_refusal RESTATED WHOLE over 2027-01-19's image: the account count only. ITS SIGNATURE IS KEPT, p_net included and IGNORED:
--    every applied image of a door passes a network there (2027-01-19's, 2027-02-10's, 1127's hr_hunt_enter_for), and a retry of one of
--    those files lays its image back (tests/carry-on.mjs CO-APPLY re-applies 1127, whose own self-check then starts hunts through it), and
--    a start already running the old door when this file commits still resolves. Every door this file writes passes null there.
-- §2 RESTATED WHOLE over 2027-01-19-play-cap.sql's images: hr_play_lock_for (note the network, take the ACCOUNT's lock, answer the
--    network for the stamp; the network lock is gone), hr_play_lock_seats (the caller's own note, then the seats' account locks; the
--    network notes and locks are gone), hr_play_claim (the account refusal, then the stamp).
-- §3 RESTATED WHOLE: hr_party_seat_ready (2027-01-19-play-cap.sql's image) and hr_hunt_enter_for (1176-hunt-restock-storage.sql's spliced
--    image, so this file is its one authored source again): each passes no network to the refusal; nothing else in either body moves.
-- §4 DROPPED: hr_play_lock(uuid,bytea), the network lock's body (its one caller, hr_play_lock_for, is §2; no applied image calls it but
--    2027-01-19's own, which a retry of that file recreates with it).
-- §5 grants: every body here is the owner's alone.
-- §6 self-check, executed, every probe row rolled back.
--
-- ── CONCURRENCY / IDEMPOTENCY ────────────────────────────────────────────────
-- One transaction-scoped advisory lock a start, hr_play_lock_key('account', uid), taken after the hero's character lock and before the
--   count, so of two racing starts on one account the second waits and then counts the first (2027-01-19's proof, unchanged). Global
--   order: party row -> characters (seat order) -> the caller's account_play_net row (written only on a change, BEFORE any play lock,
--   which is why hr_play_lock_seats still notes the caller first) -> account locks (sorted). With the network lock gone two starts on
--   different accounts behind one address never wait on each other. Idempotency: unchanged; every door keeps its intent key and replay.
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────
-- LOOSENS the play cap by design (Tyler 2026-12-07): one account still plays at most four heroes at once; many accounts behind one address
--   may each play four. The per-network cap was the only server bound on one PERSON running several free accounts at once; after this
--   file a multi-account farm is bounded by account creation and the market's same-network flag (hr_market_same_network, unchanged), not
--   by the cap. No verb, argument, grant or table is added; no price, clamp, ledger or value rule moves; no player row changes.
--   ON THE PRE-EA SECURITY LIST (docs/design/redesign/13-security-list.md S-85): the cap gates who may accrue XP, loot and gold.
--
-- ── COST ─────────────────────────────────────────────────────────────────────
-- A start takes one advisory lock and one count over its account's heroes (at most four rows), down from two locks and two counts (the
--   network's by index). No new row, table or column; account_play_net / hero_play_net keep one row an account / a hero.
--
-- BROWSER: src/data/refusal-words.js and src/shell/intent-words.js drop too_many_playing_here and its words; too_many_playing names the
--   account. Push the client after this file is applied (a client pushed first still reads too_many_playing correctly).
-- EDGE: none (hr-accrue answers the trigger's refusal through hr_apply as before; it never named the code).
-- GUARDS: tests/play-cap.mjs (PC-NET rewritten as THE NETWORK IS NOT CAPPED: two accounts behind one address each play four, the
--   engine's door too; PC-WORDS: no play-cap words name a connection), tests/carry-on.mjs CO-APPLY (1127's retry over this chain
--   end), tests/storage-first.mjs SF1-DOORS' anchor, tests/instant-press.mjs IP-6, and this file's §6. tests/gm-tools.mjs GM-CAP is
--   unchanged: it judges the chain as of 2027-03-13-gm-tools.sql, when the network cap was live.
-- REVERSIBLE: restate hr_hunt_enter_for from 1176's image (prosrc md5 b084e289), and hr_play_refusal / hr_party_seat_ready /
--   hr_play_lock_for / hr_play_lock_seats / hr_play_claim and the dropped hr_play_lock(uuid,bytea) from 2027-01-19-play-cap.sql (md5
--   19f86efa / d3590330 / 954246f1 / 2978b6af / 285a540d / d5814bfe). No player value is touched either way. No begin/commit (CLAUDE.md §2).
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PINS ────────────────────────────────────────────
-- Each restated body is the chain end this file was written against or this file's own (a second apply): md5 of prosrc, CRs removed.
do $mig$
declare v_r record; v_md5 text;
begin
  if to_regprocedure('public.hr_play_lock_key(text,text)') is null or to_regprocedure('public.hr_play_net_note(uuid)') is null
     or to_regprocedure('public.hr_playing(uuid,integer)') is null or to_regprocedure('public.hr_play_cap_guard()') is null
     or to_regprocedure('public.hr_hunt_enter_check(uuid,integer,text,jsonb,integer,integer,boolean)') is null
     or to_regprocedure('public.hr_hunt_depot_topup(uuid,integer,uuid,jsonb,jsonb)') is null
     or to_regprocedure('public.hr_market_same_network(uuid,uuid)') is null
     or to_regclass('public.hero_play_net') is null or to_regclass('public.account_play_net') is null then
    raise exception 'PRECONDITION: the play cap (2027-01-19), the market''s same-network read (2027-01-21) or 1176''s door is missing'; end if;
  if public.hr_hunt_limit('max_concurrent') is null then
    raise exception 'PRECONDITION: no generated max_concurrent limit row (the hunt-sessions catalogue)'; end if;
  for v_r in select * from (values
    ('public.hr_play_refusal(uuid,integer,bytea,uuid)', '19f86efaae48ff1e56bbbf17cb6d03a7', 'c79e089a73a87db4b66544c14713205e'),
    ('public.hr_hunt_enter_for(uuid,integer,text,jsonb,integer,integer)', 'b084e28923eea98d647504720e1b4341', '5283b840d4a9ffc9a125febbdd8b3735'),
    ('public.hr_party_seat_ready(uuid,uuid,integer,text,uuid,timestamp with time zone)', 'd3590330c12044038f1a25fa470f638a', '8155317045ff222d4108ac8013286912'),
    ('public.hr_play_lock_for(uuid)', '954246f19089f4c7f581e515c962d510', '4119641907d452c63b98d512a2212461'),
    ('public.hr_play_lock_seats(uuid)', '2978b6af0a9794211732a95c19776f97', '3d8af64f4c22b48c7be0d5b15961b025'),
    ('public.hr_play_claim(uuid,integer)', '285a540dcc67f40b9c97c2d9637428aa', '369a936379d9f17b470c1fb809911948')) t(fn, pre, post) loop
    select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure(v_r.fn);
    if v_md5 is null then raise exception 'PIN: % is missing', v_r.fn; end if;
    if v_md5 is distinct from v_r.pre and v_md5 is distinct from v_r.post then
      raise exception 'PIN: % is neither the image this file was written against (%) nor its own (%): md5 % - another file moved it; re-derive',
        v_r.fn, v_r.pre, v_r.post, v_md5; end if;
  end loop;
  -- THE NETWORK LOCK'S BODY: 2027-01-19's image, or gone with this file's hr_play_lock_for in place (a second apply).
  select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure('public.hr_play_lock(uuid,bytea)');
  if v_md5 is not null and v_md5 <> 'd5814bfeb16b323bbca8a5f94376fb9e' then
    raise exception 'PIN: hr_play_lock(uuid,bytea) is not 2027-01-19-play-cap.sql''s image (md5 %): re-derive', v_md5; end if;
  if v_md5 is null and (select md5(replace(prosrc, chr(13), '')) from pg_proc where oid = to_regprocedure('public.hr_play_lock_for(uuid)'))
                       is distinct from '4119641907d452c63b98d512a2212461' then
    raise exception 'PRECONDITION: hr_play_lock(uuid,bytea) is gone and this file''s hr_play_lock_for is not in place'; end if;
end $mig$;

-- ── §1 THE REFUSAL: THE ACCOUNT, AND NOTHING ELSE ────────────────────────────
create or replace function public.hr_play_refusal(p_uid uuid, p_slot integer, p_net bytea, p_party uuid default null)
returns jsonb language plpgsql stable security definer
set search_path = public, pg_catalog as $function$
-- PLAY-CAP-ACCOUNT (1183-play-cap-account.sql; Tyler 2026-12-07: the play cap is per ACCOUNT, never per network). NULL when the hero
-- (p_uid, p_slot) may START playing: fewer than the cap OTHER heroes of its account play. The hero itself is never counted; a caller
-- asks only for a hero that is not playing yet. p_party: a party Start's view of one seat (hr_party_seat_ready): Start enters the seats
-- in seat order, so this account's seats before this one that do not play yet count as playing. A count read here is exact only under
-- the account's play lock (hr_play_lock_for, hr_play_lock_seats: every start takes it).
-- p_net IS IGNORED (no network is counted). It stays in the signature because every applied image of a door passes one (a retry of
-- 1127-storage-first.sql lays such an image back); the doors 1183 writes pass null.
declare
  v_cap  int := public.hr_hunt_limit('max_concurrent');
  v_seat int;
  v_n    int;
begin
  -- FAIL CLOSED: no cap row admits nobody (the generated catalogue always carries it; §0 refuses its absence).
  if v_cap is null then return jsonb_build_object('ok', false, 'error', 'too_many_playing', 'max', null); end if;
  if p_party is not null then
    select m.seat into v_seat from public.hunt_party_members m
     where m.party_id = p_party and m.user_id = p_uid and m.slot = p_slot;
  end if;
  -- THE ACCOUNT.
  select count(*) into v_n from public.player_state ps
   where ps.user_id = p_uid and ps.slot <> p_slot
     and (public.hr_playing(ps.user_id, ps.slot)
          or (v_seat is not null and exists (select 1 from public.hunt_party_members m
                                              where m.party_id = p_party and m.user_id = ps.user_id and m.slot = ps.slot
                                                and m.seat < v_seat)));
  if v_n >= v_cap then
    return jsonb_build_object('ok', false, 'error', 'too_many_playing', 'max', v_cap, 'playing', v_n); end if;
  return null;
end $function$;

-- ── §2 THE LOCKS AND THE CLAIM ───────────────────────────────────────────────
create or replace function public.hr_play_lock_for(p_uid uuid)
returns bytea language plpgsql volatile security definer
set search_path = public, pg_catalog as $function$
-- PLAY-CAP (2027-01-19-play-cap.sql; per account only since 1183-play-cap-account.sql). One hero's start: note the account's network
-- (the market's same-network record, hr_market_same_network; the cap never reads it), then take the ACCOUNT's play lock. Answers the
-- network noted, which hr_play_claim stamps on the hero.
declare v bytea;
begin
  v := public.hr_play_net_note(p_uid);
  perform pg_advisory_xact_lock(public.hr_play_lock_key('account', p_uid::text));
  return v;
end $function$;

create or replace function public.hr_play_lock_seats(p_party uuid)
returns void language plpgsql volatile security definer
set search_path = public, pg_catalog as $function$
-- PLAY-CAP (2027-01-19-play-cap.sql; per account only since 1183-play-cap-account.sql). A party Start's play locks, before its first
-- seat is entered: every account a seat not hunting yet belongs to, in sorted order. The caller's own network note comes first: it is
-- the one note that may write (the caller's account_play_net row), and that row precedes every play lock; each seat's door notes again
-- under the locks and finds it stored.
declare v_us uuid[]; v_u uuid;
begin
  select array_agg(distinct m.user_id order by m.user_id) into v_us
    from public.hunt_party_members m
   where m.party_id = p_party
     and not exists (select 1 from public.hunt_sessions h where h.user_id = m.user_id and h.slot = m.slot and h.ended_at is null);
  if v_us is null then return; end if;
  perform public.hr_play_net_note(auth.uid());
  foreach v_u in array v_us loop
    perform pg_advisory_xact_lock(public.hr_play_lock_key('account', v_u::text));
  end loop;
end $function$;

create or replace function public.hr_play_claim(p_uid uuid, p_slot integer)
returns jsonb language plpgsql volatile security definer
set search_path = public, pg_catalog as $function$
-- PLAY-CAP (2027-01-19-play-cap.sql; per account only since 1183-play-cap-account.sql). A hero STARTS playing (hr_play_cap_guard):
-- under the account's play lock, the refusal when its account's cap is reached; else NULL, and the network it plays from is stamped on
-- it (hero_play_net: the market's same-network record, never counted by the cap).
declare v_net bytea; v_r jsonb;
begin
  v_net := public.hr_play_lock_for(p_uid);
  v_r := public.hr_play_refusal(p_uid, p_slot, null);
  if v_r is not null then return v_r; end if;
  if v_net is null then
    delete from public.hero_play_net where user_id = p_uid and slot = p_slot;
  else
    insert into public.hero_play_net as h (user_id, slot, net, since) values (p_uid, p_slot, v_net, now())
      on conflict (user_id, slot) do update set net = excluded.net, since = excluded.since;
  end if;
  return null;
end $function$;

-- ── §3 THE TWO DOORS ─────────────────────────────────────────────────────────
create or replace function public.hr_party_seat_ready(p_party uuid, p_user uuid, p_slot integer, p_hunt text, p_leader uuid, p_joined timestamp with time zone)
returns jsonb language plpgsql stable
set search_path = public, pg_catalog as $function$
declare v_hours int; v_r jsonb;
begin
  -- PARTY-FINDER (2026-12-07-party-finder.sql): what Start does with one seat. {ok:true,in:true} already in this
  -- party's hunt; {ok:true,in:false} Start enters it; else the refusal Start answers in `not_ready`.
  -- PLAY-CAP (2027-01-19-play-cap.sql; per account only since 1183-play-cap-account.sql): a seat that would play beyond its
  -- account's cap is not ready (too_many_playing).
  if exists (select 1 from public.hunt_sessions h where h.user_id = p_user and h.slot = p_slot
               and h.ended_at is null and h.instance_id = p_party) then
    return jsonb_build_object('ok', true, 'in', true); end if;
  -- AWAY: a member whose account has not had the game open lately is not marched in unseen (the leader's own heroes never are).
  if p_user is distinct from p_leader and public.hr_party_away(p_user, p_slot, p_joined) then
    return jsonb_build_object('ok', false, 'error', 'away'); end if;
  select h.hours_limit into v_hours from public.hunt_sessions h where h.user_id = p_user and h.slot = p_slot
   order by h.entered_at desc, h.id limit 1;
  v_r := public.hr_hunt_enter_check(p_user, p_slot, p_hunt, public.hr_hunt_saved_bag(p_user, p_slot),
                                    public.hr_hunt_active_set(p_user, p_slot), v_hours, true);
  if v_r is not null then return v_r; end if;
  -- THE PLAY CAP AS START MEETS IT (2027-01-19-play-cap.sql): Start enters the seats in seat order, so a seat not
  -- playing yet counts, beside its account's heroes already playing, its account's seats before it that walk in first.
  if not public.hr_playing(p_user, p_slot) then
    v_r := public.hr_play_refusal(p_user, p_slot, null, p_party);
    if v_r is not null then return v_r; end if;
  end if;
  return jsonb_build_object('ok', true, 'in', false);
end $function$;

create or replace function public.hr_hunt_enter_for(p_uid uuid, p_slot integer, p_hunt text, p_bag jsonb, p_preset integer, p_hours integer)
returns jsonb language plpgsql
set search_path = public, pg_catalog as $function$
declare
  -- PARTY-FLOW (2026-10-28-party-flow.sql): a ground-less party matches no hunt; a restarted instance takes the new ground.
  -- TOWN-YIELDS (2026-10-30-town-activity-yields.sql): a town activity yields to the hunt instead of refusing it.
  -- SETUP-PER-GROUND (2026-12-05-hunt-setup-per-ground.sql): the locks first, then ONE predicate
  -- (hr_hunt_enter_check, the party view's seat readiness asks the same), and nothing is written before it answers;
  -- the set the session opened on is remembered for the ground (hunt_density.preset).
  -- PLAY-CAP (2027-01-19-play-cap.sql; per account only since 1183-play-cap-account.sql): the account's play lock before the
  -- predicate, then the account's cap (hr_play_refusal) on a hero not playing yet; the pointer's trigger (hr_play_cap_guard) stamps
  -- the hero's network, which only the market's same-network check reads.
  -- PARTY-INSTANCE-RESET (2027-02-10-party-instance-reset.sql): a restarted party instance starts every per-hunt column
  -- over (#60), its density and its strike count included.
  -- STORAGE-FIRST (1127-storage-first.sql): after the predicate, under the account's Storage key when it is free (tried, never waited
  -- for), the hunt's worth of each own food and drink the bar names from Storage into the bag and so into the pack (hr_hunt_storage_draw).
  v_uid  uuid := p_uid;
  v_r    jsonb;
  v_st   public.player_state%rowtype;
  v_line jsonb; v_item text; v_qty bigint; v_ess boolean;
  v_id uuid;
  v_party uuid; v_p public.hunt_parties%rowtype; v_seat int := 0;
  v_i    public.hunt_instances%rowtype;
  v_from timestamptz; v_tick bigint;
  v_pre  jsonb;  -- STORAGE-RESTOCK (1176-hunt-restock-storage.sql): this door's share as a press decided it before the draw, or null
begin
  if v_uid is null or p_slot is null or p_slot < 0 or p_slot > 5 then return jsonb_build_object('ok', false, 'error', 'bad_slot'); end if;
  if p_bag is null then p_bag := '[]'::jsonb; end if;

  -- THE LOCKS (order: the party row, the character, the bag's stock rows), then the one predicate.
  v_party := public.hr_hunt_party_of(v_uid, p_slot);
  if v_party is not null then
    select * into v_p from public.hunt_parties where id = v_party for update;
    select m.seat into v_seat from public.hunt_party_members m where m.party_id = v_party and m.user_id = v_uid and m.slot = p_slot;
  end if;
  perform public.hr_hunt_lock(v_uid, p_slot);
  if jsonb_typeof(p_bag) = 'array' then
    perform 1 from public.player_inventory pi
     where pi.user_id = v_uid and pi.slot = p_slot
       and pi.item_id in (select l->>'item' from jsonb_array_elements(p_bag) l where jsonb_typeof(l) = 'object')
     order by pi.item_id for update;
  end if;
  -- THE PLAY CAP'S LOCK (2027-01-19-play-cap.sql; per account only since 1183-play-cap-account.sql): the account's (hr_play_lock_for),
  -- after the character's and before any count is read, so a second start on this account waits here until this one commits, then
  -- counts it.
  perform public.hr_play_lock_for(v_uid);
  v_r := public.hr_hunt_enter_check(v_uid, p_slot, p_hunt, p_bag, p_preset, p_hours);
  if v_r is not null then return v_r; end if;
  -- THE PLAY CAP (Tyler 2026-12-07: per ACCOUNT, never per network): a hero not playing yet enters only beside fewer than the cap
  -- other playing heroes of its account. One already playing (a town activity, which yields below) adds nobody and is never refused here.
  if not public.hr_playing(v_uid, p_slot) then
    v_r := public.hr_play_refusal(v_uid, p_slot, null);
    if v_r is not null then return v_r; end if;
  end if;
  select * into v_st from public.player_state where user_id = v_uid and slot = p_slot;

  -- A TOWN ACTIVITY YIELDS TO THE HUNT (live v0.2.11): gathering, an artisan run or training stops here and the
  -- hunt pointer replaces it (hr_hunt_point below); it is journalled with the instant it was last settled to.
  if v_st.active_kind in ('gather', 'artisan', 'training') then
    insert into public.player_ledger (user_id, slot, kind, intent, meta)
      values (v_uid, p_slot, 'hunt', 'activity_yield',
              jsonb_build_object('kind', v_st.active_kind, 'id', v_st.active_id, 'settled_to', v_st.accrued_to, 'hunt', p_hunt));
  end if;

  -- THE ARRIVAL: after the walk; a party member's on the instance's boundaries.
  -- NEVER BEFORE THE STAMINA STAMP (2026-10-28): the last session's settle may have
  -- run to the swing boundary just past its leave (stamina_at = that window's end),
  -- and with no walk (travel_s 0) a hunt entered within that swing would open BEHIND
  -- it: every settle of it would refuse stamina_ahead, forever.
  v_from := greatest(date_trunc('milliseconds', now() + make_interval(secs => (select travel_s from public.hr_hunt_travel where hunt_id = p_hunt))),
                     v_st.stamina_at);
  if v_party is not null then
    v_tick := public.hr_hunt_limit('swing_interval_ms');
    select * into v_i from public.hunt_instances where id = v_party for update;
    if not found then
      insert into public.hunt_instances (id, hunt_id, kind, settled_to, next_swing_at)
        values (v_party, p_hunt, 'party', v_from, v_from);
    elsif not exists (select 1 from public.hunt_sessions h where h.instance_id = v_party and h.ended_at is null) then
      -- No open session: the instance restarts its clock here, on the party's ground of this start, with
      -- no world (the swing counter and the version keep counting forward). PARTY-INSTANCE-RESET: every per-hunt
      -- column starts over with it: no density (the session opened below fires hr_hunt_density_freeze, which freezes
      -- the leader's pick for THIS ground) and no strikes (a dead hunt's refusals never shorten this one's fuse).
      update public.hunt_instances set hunt_id = p_hunt, world = null, settled_to = v_from, next_swing_at = v_from,
                                       density = null, refusals = 0, version = version + 1
       where id = v_party;
    else
      v_from := v_i.next_swing_at + make_interval(secs => ceil(greatest(0, extract(epoch from (v_from - v_i.next_swing_at)) * 1000)
                                                               / v_tick) * v_tick / 1000.0);
    end if;
  end if;
  v_id := public.hr_hunt_open_session(v_uid, p_slot, p_hunt, null, p_preset, p_hours, v_party, v_from, coalesce(v_seat, 0));
  -- STORAGE FIRST, THEN THE STORE (QA pass 15): the hunt's worth of each own food and drink the bar this session runs names, Storage -> bag,
  -- added to the bag's line; the pack below moves the line into the hunt as ever, and the store tops it up inside the hunt behind it.
  -- THE ACCOUNT'S STORAGE KEY (hr:depot, hr_bank_move's) is TRIED, never waited for: a party start already holds its seats' play locks
  -- (hr_play_lock_seats) and hr_carry_on takes this key before them, so a wait here could cross the two. A start that finds the key held
  -- by another of the account's writes draws nothing (the store tops up, as before this file); one inside hr_carry_on holds it already.
  v_pre := public.hr_hunt_depot_share_of(v_uid, p_slot);
  if exists (select 1 from public.account_bank b join public.hr_hunt_supplies q on q.item_id = b.item_id and q.kind in ('heal', 'mana')
              where b.user_id = v_uid and b.qty > 0) then
    if pg_try_advisory_xact_lock(hashtextextended('hr:depot:' || v_uid::text, 0)) then
      p_bag := public.hr_hunt_storage_draw(v_uid, p_slot, p_bag, p_hours)->'bag';
    end if;
  end if;
  -- STORAGE-RESTOCK (1176-hunt-restock-storage.sql): THE START'S TOP-UP: each own item the bar names (food, drink, the ticked runes it can
  -- cast, its ammo, the worn whetstone) whose line is under its low mark is topped up to its fill mark from Storage, past what this press
  -- still holds back for its other heroes; never at a door whose Storage the press withdrew itself (Carry on).
  p_bag := public.hr_hunt_depot_topup(v_uid, p_slot, v_id, p_bag, v_pre);
  for v_line in select value from jsonb_array_elements(p_bag) loop
    v_item := v_line->>'item'; v_qty := (v_line->>'qty')::bigint;
    v_ess := coalesce((v_line->>'essential')::boolean, (select essential from public.hr_hunt_supplies where item_id = v_item));
    update public.player_inventory set qty = qty - v_qty
     where user_id = v_uid and slot = p_slot and item_id = v_item and qty > v_qty;
    if not found then
      delete from public.player_inventory where user_id = v_uid and slot = p_slot and item_id = v_item and qty = v_qty;
      -- The stock was proved under its row lock: a line that matches neither is a broken invariant, never a free load.
      if not found then raise exception 'hr_hunt_enter_for: the stock of % moved under its lock', v_item; end if;
    end if;
    insert into public.hunt_bag (session_id, user_id, slot, item_id, qty_loaded, qty_left, essential)
      values (v_id, v_uid, p_slot, v_item, v_qty, v_qty, v_ess);
    perform public.hr_hunt_ledger_pair(v_uid, p_slot, null, v_id, v_item, v_qty, 'hunt_pack');
  end loop;
  perform public.hr_hunt_point(v_uid, p_slot, p_hunt);
  update public.hunt_sessions set version = version + 1 where id = v_id;
  -- THE SETUP THIS GROUND WAS ENTERED ON (A #2): the set the session opened on, beside the ground's density pick.
  insert into public.hunt_density as d (user_id, slot, hunt_id, density, preset, updated_at)
    values (v_uid, p_slot, p_hunt, 0, (select h.preset from public.hunt_sessions h where h.id = v_id), now())
    on conflict (user_id, slot, hunt_id) do update set preset = excluded.preset, updated_at = now();

  -- THE FLOOR IS A WARNING (Tyler 2026-10-18; 2026-10-25-hunt-floor-warning.sql): admitted under
  -- band[0] within the margin, the answer says so and the picker warns.
  return jsonb_build_object('ok', true, 'session_id', v_id, 'session', public.hr_hunt_view(v_id),
                            'version', (select version from public.player_state where user_id = v_uid and slot = p_slot),
                            'below_range', public.hr_hunt_below_range(v_uid, p_slot, p_hunt));
end $function$;

-- ── §4 THE NETWORK LOCK'S BODY GOES (its one caller, hr_play_lock_for, is restated above) ──
drop function if exists public.hr_play_lock(uuid, bytea);

-- ── §5 GRANTS: every body here is the owner's alone ──────────────────────────
do $grants$
declare v_f text; v_role text;
begin
  foreach v_f in array array['public.hr_play_refusal(uuid,integer,bytea,uuid)', 'public.hr_play_lock_for(uuid)', 'public.hr_play_lock_seats(uuid)',
      'public.hr_play_claim(uuid,integer)', 'public.hr_party_seat_ready(uuid,uuid,integer,text,uuid,timestamp with time zone)',
      'public.hr_hunt_enter_for(uuid,integer,text,jsonb,integer,integer)'] loop
    execute format('revoke all on function %s from public', v_f);
    foreach v_role in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function %s from %I', v_f, v_role); end if;
    end loop;
  end loop;
end $grants$;

-- ── §6 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe row rolled back ──────
-- (a) THE SHAPE: the six bodies are this file's images, the network lock's body is gone, no body answers too_many_playing_here or
--     takes a network play lock, every body here runs for no client role and no engine, the trigger stands, the cap is 4.
-- (b) ★ THE BUG: two accounts behind ONE address each play four (eight heroes, one network) through the real hunt door as a player calls
--     it, and the fourth of the second through the backstop trigger as the engine writes it (the account's stored network); every start
--     still records its network for the market, and holds its account's play lock and no network lock. Red on the pre-image: the
--     second account's first start answered too_many_playing_here.
-- (c) THE ACCOUNT CAP HOLDS: a fifth hero of one account, at the real cap, is refused too_many_playing {max 4, playing 4} by the trigger.
-- (d) THE DOOR'S CLEAN REFUSAL: with the cap lowered to 3, a hero whose hunt ended is refused too_many_playing {max 3, playing 3} by the
--     hunt door and opens nothing.
-- (e) grant hygiene is clean.
do $chk$
declare
  c_a    constant uuid := '000000d8-0000-4000-a000-000000118301';
  c_b    constant uuid := '000000d8-0000-4000-a000-000000118302';
  c_ip   constant text := '{"cf-connecting-ip":"198.51.100.41"}';
  v      jsonb;
  v_f    text;
  v_r    record;
  v_role text;
  v_hunt text;
  v_net  bytea;
  v_s    int;
  v_u    uuid;
  v_sid  uuid;
  v_n    int;
  v_txt  text;
begin
  -- (a)
  for v_r in select * from (values
    ('public.hr_play_refusal(uuid,integer,bytea,uuid)', 'c79e089a73a87db4b66544c14713205e'),
    ('public.hr_hunt_enter_for(uuid,integer,text,jsonb,integer,integer)', '5283b840d4a9ffc9a125febbdd8b3735'),
    ('public.hr_party_seat_ready(uuid,uuid,integer,text,uuid,timestamp with time zone)', '8155317045ff222d4108ac8013286912'),
    ('public.hr_play_lock_for(uuid)', '4119641907d452c63b98d512a2212461'),
    ('public.hr_play_lock_seats(uuid)', '3d8af64f4c22b48c7be0d5b15961b025'),
    ('public.hr_play_claim(uuid,integer)', '369a936379d9f17b470c1fb809911948')) t(fn, post) loop
    if (select md5(replace(prosrc, chr(13), '')) from pg_proc where oid = to_regprocedure(v_r.fn)) is distinct from v_r.post then
      raise exception 'play-cap-account §6(a): % is not this file''s image (md5 %)', v_r.fn,
        (select md5(replace(prosrc, chr(13), '')) from pg_proc where oid = to_regprocedure(v_r.fn)); end if;
    foreach v_role in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) and has_function_privilege(v_role, v_r.fn, 'execute') then
        raise exception 'play-cap-account §6(a): % is executable by %', v_r.fn, v_role; end if;
    end loop;
    if exists (select 1 from pg_proc p, aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
                where p.oid = to_regprocedure(v_r.fn) and a.grantee = 0 and a.privilege_type = 'EXECUTE') then
      raise exception 'play-cap-account §6(a): % is executable by PUBLIC', v_r.fn; end if;
    if not exists (select 1 from pg_proc p where p.oid = to_regprocedure(v_r.fn) and p.proconfig @> array['search_path=public, pg_catalog']) then
      raise exception 'play-cap-account §6(a): % has no pinned search_path', v_r.fn; end if;
  end loop;
  if to_regprocedure('public.hr_play_lock(uuid,bytea)') is not null then
    raise exception 'play-cap-account §6(a): the network lock''s body is still installed'; end if;
  select string_agg(p.oid::regprocedure::text, ', ') into v_txt from pg_proc p
   where p.pronamespace = 'public'::regnamespace
     and (p.prosrc like '%too_many_playing_here%' or p.prosrc like '%hr_play_lock_key(''net''%' or p.prosrc ~ 'hr_play_lock\(');
  if v_txt is not null then raise exception 'play-cap-account §6(a): % still answers or locks by network', v_txt; end if;
  if not exists (select 1 from pg_trigger g where g.tgrelid = 'public.player_state'::regclass and g.tgname = 'hr_play_cap_guard_upd' and not g.tgisinternal)
     or not exists (select 1 from pg_trigger g where g.tgrelid = 'public.player_state'::regclass and g.tgname = 'hr_play_cap_guard_ins' and not g.tgisinternal) then
    raise exception 'play-cap-account §6(a): the play-cap trigger is gone'; end if;
  if public.hr_hunt_limit('max_concurrent') is distinct from 4 then
    raise exception 'play-cap-account §6(a): max_concurrent is %, the ruling is 4', public.hr_hunt_limit('max_concurrent'); end if;

  begin
    -- THE PROBE WORLD: two admitted accounts, four heroes each (every account owns slots 0 to 3), hunts on, the lowest ground.
    update public.hr_hunt_config set enabled = true where id;
    select g.hunt_id into v_hunt from public.hr_hunt_grounds g left join public.hr_hunts h on h.hunt_id = g.hunt_id
     order by coalesce(h.band_min, 0), g.hunt_id limit 1;
    if v_hunt is null then raise exception 'play-cap-account §6-harness: no ground'; end if;
    foreach v_u in array array[c_a, c_b] loop
      insert into auth.users (id) values (v_u) on conflict (id) do nothing;
      insert into public.hr_access_allowlist (user_id, note) values (v_u, 'play-cap-account §6 probe') on conflict (user_id) do nothing;
      perform set_config('request.jwt.claim.sub', v_u::text, true);
      perform set_config('request.jwt.claims', jsonb_build_object('sub', v_u, 'role', 'authenticated')::text, true);
      for v_s in 0..3 loop
        v := public.hr_create_character(v_s);
        if coalesce(v->>'ok', '') <> 'true' then raise exception 'play-cap-account §6-harness: hr_create_character(%) refused: %', v_s, v; end if;
      end loop;
      delete from public.hr_rate_counters where user_id = v_u;
    end loop;

    -- (b) ★ both accounts from ONE address, through the hunt door as a player calls it (authenticated, cf-connecting-ip set)
    perform set_config('request.headers', c_ip, true);
    foreach v_u in array array[c_a, c_b] loop
      perform set_config('request.jwt.claim.sub', v_u::text, true);
      perform set_config('request.jwt.claims', jsonb_build_object('sub', v_u, 'role', 'authenticated')::text, true);
      for v_s in 0..(case when v_u = c_a then 3 else 2 end) loop
        execute 'set local role authenticated';
        v := public.hr_hunt_enter(v_s, v_hunt, '[]'::jsonb, 0, null, gen_random_uuid());
        execute 'reset role';
        if coalesce(v->>'ok', '') <> 'true' then
          raise exception 'play-cap-account §6(b): hero % of account % (one address, % heroes on it before) was refused: %',
            v_s, case when v_u = c_a then 'A' else 'B' end, (select count(*) from public.hero_play_net n where n.user_id in (c_a, c_b)), v; end if;
      end loop;
    end loop;
    v_net := public.hr_play_net_hash('198.51.100.41');
    -- every start holds its account's play lock (the same key derivation the starts use), and no lock of the network
    if not exists (select 1 from pg_locks l where l.locktype = 'advisory' and l.pid = pg_backend_pid() and l.granted
                    and ((l.classid::bigint << 32) | l.objid::bigint) = public.hr_play_lock_key('account', c_b::text))
       or exists (select 1 from pg_locks l where l.locktype = 'advisory' and l.pid = pg_backend_pid()
                    and ((l.classid::bigint << 32) | l.objid::bigint) = public.hr_play_lock_key('net', encode(v_net, 'hex'))) then
      raise exception 'play-cap-account §6(b): a start does not hold its account''s play lock, or holds the network''s'; end if;
    -- B's fourth as the engine writes a town pointer: no JWT, no address, the account's STORED network (the one these calls noted)
    perform set_config('request.jwt.claim.sub', '', true);
    perform set_config('request.jwt.claims', '', true);
    perform set_config('request.headers', '', true);
    begin
      update public.player_state set active_kind = 'gather', active_id = 'play_cap_probe' where user_id = c_b and slot = 3;
    exception when sqlstate 'HR000' then
      get stacked diagnostics v_txt = message_text;
      raise exception 'play-cap-account §6(b): the eighth hero on one address (the fourth of B) was refused by the trigger: %', v_txt;
    end;
    if (select count(*) from public.player_state ps where ps.user_id in (c_a, c_b) and public.hr_playing(ps.user_id, ps.slot)) <> 8 then
      raise exception 'play-cap-account §6(b): eight heroes do not play behind one address'; end if;
    -- the network is still RECORDED for the market (hr_market_same_network): each account's and each hero's, never the address
    if (select count(*) from public.hero_play_net n where n.user_id in (c_a, c_b) and n.net = v_net) <> 8
       or (select count(*) from public.account_play_net n where n.user_id in (c_a, c_b) and n.net = v_net) <> 2
       or not public.hr_market_same_network(c_a, c_b) then
      raise exception 'play-cap-account §6(b): the starts no longer record the network the market reads'; end if;

    -- (c) A FIFTH HERO OF ONE ACCOUNT, at the real cap, refused by the backstop (a raw row: no fifth slot is sold)
    insert into public.player_state (user_id, slot) values (c_a, 4);
    v_n := 0;
    begin
      update public.player_state set active_kind = 'gather', active_id = 'play_cap_probe' where user_id = c_a and slot = 4;
    exception when sqlstate 'HR000' then
      get stacked diagnostics v_txt = message_text;
      if v_txt = 'too_many_playing' then v_n := 1; end if;
    end;
    if v_n <> 1 then raise exception 'play-cap-account §6(c): a fifth hero of one account started playing'; end if;
    v := public.hr_play_refusal(c_a, 4, null);
    if v->>'error' is distinct from 'too_many_playing' or (v->>'max')::int <> 4 or (v->>'playing')::int <> 4 then
      raise exception 'play-cap-account §6(c): the fifth hero''s refusal is %', v; end if;

    -- (d) THE DOOR REFUSES CLEANLY: the cap at 3, A's fourth hunter stops, and the same hero's Enter is refused and opens nothing
    update public.hr_hunt_limits set value = 3 where key = 'max_concurrent';
    select h.id into v_sid from public.hunt_sessions h where h.user_id = c_a and h.slot = 3 and h.ended_at is null;
    perform public.hr_hunt_close(v_sid, 'left', now(), true);
    perform set_config('request.headers', c_ip, true);
    perform set_config('request.jwt.claim.sub', c_a::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', c_a, 'role', 'authenticated')::text, true);
    delete from public.hr_rate_counters where user_id = c_a;
    execute 'set local role authenticated';
    v := public.hr_hunt_enter(3, v_hunt, '[]'::jsonb, 0, null, gen_random_uuid());
    execute 'reset role';
    if v->>'error' is distinct from 'too_many_playing' or (v->>'max')::int <> 3 or (v->>'playing')::int <> 3 then
      raise exception 'play-cap-account §6(d): the hunt door did not refuse the hero past the cap: %', v; end if;
    if exists (select 1 from public.hunt_sessions h where h.user_id = c_a and h.slot = 3 and h.ended_at is null) then
      raise exception 'play-cap-account §6(d): the refused start opened a hunt'; end if;
    raise exception using errcode = 'HRP83', message = 'play-cap-account §6 complete - rolling back';
  exception when sqlstate 'HRP83' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', '', true);
  perform set_config('request.headers', '', true);
  if exists (select 1 from auth.users where id in (c_a, c_b)) then raise exception 'play-cap-account §6: LEAKED a probe row'; end if;
  if public.hr_hunt_limit('max_concurrent') is distinct from 4 then raise exception 'play-cap-account §6: LEAKED the probe cap'; end if;

  -- (e) GRANT HYGIENE IS CLEAN: nothing unapproved, nothing ungated, no baseline row left without its grant.
  v := public.hr_assert_grant_hygiene(false);
  if jsonb_array_length(coalesce(v->'unapproved_client_rpcs', '[]'::jsonb)) <> 0
     or jsonb_array_length(coalesce(v->'ungated_client_rpcs', '[]'::jsonb)) <> 0
     or jsonb_array_length(coalesce(v->'baseline_rows_no_longer_live', '[]'::jsonb)) <> 0 then
    raise exception 'play-cap-account §6(e): grant hygiene is red: %', v; end if;
  raise notice 'play-cap-account: four heroes an account, any number of accounts behind one address, the network recorded for the '
               'market and never counted; all green';
end $chk$;
