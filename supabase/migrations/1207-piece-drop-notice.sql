-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1207-piece-drop-notice.sql — A DROPPED TRAIT OR SIGNATURE PIECE IS NEWS: ONE `rare_drop` EVENT A PIECE, AND ITS
--   SYSTEM LINE FROM THE PIECE'S OWN ROW (lane/drop-notice-phone, systems-engineer, 2026-12-11; fast-forward playtest round 3, "a dropped
--   piece is only half announced").
--
-- STATUS: supabase/migration-notes/1207-piece-drop-notice.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after every file on its base (1206, the Shop's armory). Needs 1157-signature-drops.sql and
--   1173-signature-day-fuse.sql (the land it restates, §0 pins its image) and 2026-11-24-rare-broadcast.sql (the trigger it restates).
--   Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
-- EDGE: none (the engine proposes the same `traits`; the land writes the event). CLIENT: src/social/chat-lines.js reads the line's piece
--   markers (rare / very_rare / signature / trait), src/shell/windows/chat.js draws the piece in its frame's colour.
--
-- ── THE BUG ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
-- A stack rare is a `rare_drop` hunt_session_events row (hr_hunt_settle_session, for an item its fold looted), and that row is the one
-- writer of the System line (hr_world_notice_rare) and of the frame's news (hr_frame_news, hr_frame_own_held). A Trait or Signature piece
-- lands in trait_pieces through hr_trait_pieces_land, which wrote no event: no System line, no news, so the drop was told only by the
-- answer's `found` and the summary.
--
-- ── THE CONTRACT ────────────────────────────────────────────────────────────────────────────────────────────────────────────────
-- §1 hr_trait_pieces_land RESTATED WHOLE (1157's body with 1173's SIGNATURE-DAY-FUSE splice folded in; patch-chain rule: its chain was one
--    splice deep, a second one makes it two), lines PIECE-NOTICE: after every piece of the window landed (each re-proved, written, journalled
--    as before), ONE hunt_session_events row a piece in the member's own session: type 'rare_drop', at its kill's instant held inside the
--    window, data { item: its base, piece: its trait_pieces id, rarity }. A call with no session writes none. Nothing else moves.
-- §2 hr_world_notice_rare RESTATED WHOLE (2026-11-24-rare-broadcast.sql's body), lines PIECE-NOTICE: an event that names a piece is
--    announced only when that piece is the finder's own row (its account, the hero that found it, this session, this base), and its line is
--    read from that row, never from the event's words:
--      a Rare        "found a Rare: [[rare:<base>]] ([[trait:<id>:<rank>]])."
--      a Very Rare   "found a Very Rare: [[very_rare:<base>]] ([[trait:<a>:<rank>]] · [[trait:<b>:<rank>]])."
--      a Signature   "found a Signature: [[signature:<id>]]."
--    The client names each from its catalogue ("Wren found a Rare: Mithril Sword (File Breaker I)."). Every other rule is the stack rare's:
--    the rare_drop rule row (System, 3 a character a UTC day), quiet heroes never named, a foreign signed-in caller never misattributes,
--    one announcement an event (hr_world_notices). A stack rare's line is unchanged.
--
-- ── CONCURRENCY AND IDEMPOTENCY ─────────────────────────────────────────────────────────────────────────────────────────────────
-- The events are written inside the land, so inside hr_hunt_apply_instance's one subtransaction under the instance lock and every member's
-- hr_hunt_lock: a refused settle rolls them back with the pieces, a replay stops at the world CAS before the land runs, and the piece's kill
-- key (trait_pieces_kill_once) still lands it once. The trigger's journal is UNIQUE on the event, so an event is announced at most once.
-- A second apply finds both bodies at their own image (the markers) and restates the same text: byte-identical (tests/schema-drift.mjs).
--
-- ── EXPLOIT SURFACE DELTA (THE PRE-EA SECURITY LIST: 13-security-list.md S-99) ─────────────────────────────────────────────────────────
-- No value moves: no gold, item, XP or ranking; no client verb, grant, table or column. A client cannot write hunt_session_events (select
-- only), chat_messages or the journal (rare-broadcast's §4(e) holds). The line names only what the server's own trait_pieces row holds: an
-- event naming another account's piece, an unknown piece or another base is not announced (§4(e)). It touches a drop surface (it tells
-- what dropped), so it is listed.
--
-- ── COST AT 100x (2,000 accounts x 4 heroes x 12 h) ─────────────────────────────────────────────────────────────────────────────
-- Only a window that lands a piece pays: one event row a piece (~150 B), one journal row and at most one chat line (capped 3 a character a
-- day) through the trigger's one indexed probe of trait_pieces. At the 1157/1071 rates (~2,400 Rares and ~8,500 Signatures a day) that is
-- ~11,000 event rows a day (~1.6 MB), never a tick or a kill.
--
-- REVERSIBILITY: restate hr_trait_pieces_land from the §0 image (1157's body with 1173's splice) and hr_world_notice_rare from
--   2026-11-24-rare-broadcast.sql, less this file's lines. Lines already posted stay ordinary System lines and age out with the trim.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PINS: each body the image this file was written over, or this file's own (a second apply) ──
do $mig$
declare r record; v_src text;
begin
  if to_regclass('public.trait_pieces') is null or to_regclass('public.hunt_session_events') is null
     or to_regclass('public.hr_world_notices') is null or to_regclass('public.hr_world_notice_rules') is null then
    raise exception 'PRECONDITION: 1071-trait-pieces.sql and 2026-11-24-rare-broadcast.sql first (trait_pieces, hunt_session_events, the world notices)'; end if;
  if not exists (select 1 from pg_trigger where tgrelid = 'public.hunt_session_events'::regclass and tgname = 'hr_world_notice_rare') then
    raise exception 'PRECONDITION: the hr_world_notice_rare trigger is not on hunt_session_events (2026-11-24-rare-broadcast.sql)'; end if;
  for r in select * from (values
    ('public.hr_trait_pieces_land(text,uuid,integer,uuid,uuid,jsonb,jsonb,timestamp with time zone,timestamp with time zone)', '366e64ace33b093a4d97fcaff67f3644'),
    ('public.hr_world_notice_rare()', 'be6b929ddff5c1dde5e7fe51bd7ccffd')) p(sig, pre) loop
    v_src := (select replace(prosrc, chr(13), '') from pg_proc where oid = to_regprocedure(r.sig));
    if v_src is null then raise exception 'PIN: % is missing', r.sig; end if;
    if md5(v_src) is distinct from r.pre and position('PIECE-NOTICE (1207-piece-drop-notice.sql)' in v_src) = 0 then
      raise exception 'PIN: % is neither the image this file was written over (%) nor its own: md5 % - another file moved it; re-derive', r.sig, r.pre, md5(v_src); end if;
  end loop;
end $mig$;

-- ── §1 THE LAND, RESTATED WHOLE (the image §0 pins; this file's lines: PIECE-NOTICE) ──
CREATE OR REPLACE FUNCTION public.hr_trait_pieces_land(p_hunt text, p_user uuid, p_slot integer, p_session uuid, p_instance uuid, p_traits jsonb, p_meta jsonb, p_from timestamp with time zone, p_to timestamp with time zone)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  r       public.hr_piece_rules%rowtype;
  g       public.hr_piece_grounds%rowtype;
  s       public.hr_signature_drops%rowtype;
  v_gid   text;
  v_win   jsonb;
  v_hi    bigint;
  v_kills bigint;
  v_n     int;
  v_named int;
  v_from  bigint; v_to bigint;
  v_pc    jsonb; v_tr jsonb;
  v_step  int; v_depth int; v_top int; v_rank int; v_at bigint; v_kill int;
  v_t     public.hr_piece_traits%rowtype; v_t1 public.hr_piece_traits%rowtype;
  v_ids   text[];
  v_id    uuid;
  v_out   jsonb := '[]'::jsonb;
  v_found text[] := '{}';
  v_mons  jsonb := '{}'::jsonb;
  v_halls int := 0;
  v_rar   text; v_before bigint; v_after bigint; v_pstep bigint;
  v_fuse  int; v_day bigint;  -- SIGNATURE-DAY-FUSE (1173-signature-day-fuse.sql)
  c_piece_keys constant text[] := array['rarity', 'slot', 'base', 'traits', 'ground', 'step', 'depth', 'il', 'at_ms', 'kill'];
  c_named_keys constant text[] := array['rarity', 'signature', 'slot', 'base', 'ground', 'mon', 'step', 'depth', 'il', 'at_ms', 'kill'];
  c_num constant text := '^[0-9]{1,15}$';
begin
  -- TRAIT-PIECES (1071-trait-pieces.sql): what this member's kills made this window, re-proved against the server's catalogue, clocks and
  -- the kill bound hr_hunt_apply_member already held its journal to, then written once. Any breach refuses the whole settle (hr_reject).
  -- SIGNATURE-DROPS (1157-signature-drops.sql): RESTATED WHOLE (1071's body). A piece of rarity 'signature' is proved against the server's
  -- hr_signature_drops and the member's journal (which monster its kills were); a window that found only Signatures and moved no pity is
  -- the `signatures` switch's alone, every other `traits` is trait_drops' as before.
  -- PIECE-NOTICE (1207-piece-drop-notice.sql): RESTATED WHOLE (1157's body with 1173-signature-day-fuse.sql's splice folded in). Every
  -- piece it lands is a `rare_drop` event of the member's session (the same journalled path a stack rare takes, hr_hunt_settle_session),
  -- so the frame carries it as news (hr_frame_news) and hr_world_notice_rare posts its System line from the piece's own row.
  v_named := case when jsonb_typeof(p_traits) = 'object' and jsonb_typeof(p_traits->'found') = 'array'
                  then (select count(*)::int from jsonb_array_elements(p_traits->'found') e where e.value->>'rarity' = 'signature') else 0 end;
  if not (case when v_named > 0 then v_named = jsonb_array_length(p_traits->'found') and coalesce(p_traits->'pity' = '{}'::jsonb, false) else false end) then
    if not public.hr_flag_on('trait_drops') then perform public.hr_reject('traits_dark'); end if;
  end if;
  if v_named > 0 and not public.hr_flag_on('signatures') then perform public.hr_reject('signatures_dark'); end if;
  if jsonb_typeof(p_traits) is distinct from 'object' or exists (select 1 from jsonb_object_keys(p_traits) k where k not in ('found', 'pity'))
     or jsonb_typeof(p_traits->'found') is distinct from 'array' or jsonb_typeof(p_traits->'pity') is distinct from 'object'
     or exists (select 1 from jsonb_object_keys(p_traits->'pity') k where k not in ('rare', 'very_rare')) then
    perform public.hr_reject('bad_traits', jsonb_build_object('why', 'shape')); end if;
  select * into r from public.hr_piece_rules where id;
  if r.id is null then perform public.hr_reject('catalogue_missing', jsonb_build_object('what', 'hr_piece_rules')); end if;
  -- THE COUNT: one piece a kill at most (trait-roll.js rollKillFor ends a kill's roll on a hit; signature-roll.js rolls no Signature for a
  -- hero whose Trait roll hit that kill), and the fuse
  v_kills := case when jsonb_typeof(p_meta->'kills') = 'number' and (p_meta->>'kills') ~ '^[0-9]{1,9}$' then (p_meta->>'kills')::bigint else 0 end;
  v_n := jsonb_array_length(p_traits->'found');
  if v_n > v_kills or v_n > r.found_max then
    perform public.hr_reject('traits_over', jsonb_build_object('found', v_n, 'kills', v_kills, 'max', r.found_max)); end if;
  -- THE GROUND: the instance's own, one the catalogue rolls a rank on, and this window on the scale (hr_danger_prove's proof of it); a
  -- Signature's ground is its own row's, proved below
  select hg.ground_id into v_gid from public.hr_hunt_grounds hg where hg.hunt_id = p_hunt;
  select * into g from public.hr_piece_grounds tg where tg.hunt_id = v_gid;
  v_win := nullif(current_setting('hr.danger_window', true), '')::jsonb;
  if v_n - v_named > 0 and (g.hunt_id is null or g.max_rank < 1 or v_win is null or v_win ? 'tier' or jsonb_typeof(v_win->'hi') <> 'number') then
    perform public.hr_reject('traits_ground', jsonb_build_object('hunt', p_hunt, 'ground', v_gid, 'max_rank', g.max_rank, 'window', v_win)); end if;
  v_hi := (v_win->>'hi')::bigint;
  v_from := floor(extract(epoch from p_from) * 1000)::bigint;
  v_to := ceil(extract(epoch from p_to) * 1000)::bigint;
  for v_pc in select e.value from jsonb_array_elements(p_traits->'found') e loop
    -- SIGNATURE-DROPS (1157-signature-drops.sql): A SIGNATURE, proved against its catalogue row and the member's own journal
    if jsonb_typeof(v_pc) = 'object' and v_pc->>'rarity' = 'signature' then
      if exists (select 1 from jsonb_object_keys(v_pc) k where k <> all (c_named_keys))
         or (select count(*) from jsonb_object_keys(v_pc)) <> array_length(c_named_keys, 1)
         or jsonb_typeof(v_pc->'signature') <> 'string' or jsonb_typeof(v_pc->'slot') <> 'string' or jsonb_typeof(v_pc->'base') <> 'string'
         or jsonb_typeof(v_pc->'ground') <> 'string' or jsonb_typeof(v_pc->'mon') <> 'string'
         or jsonb_typeof(v_pc->'step') <> 'number' or (v_pc->>'step') !~ '^[0-9]{1,6}$'
         or jsonb_typeof(v_pc->'depth') <> 'number' or (v_pc->>'depth') !~ '^[0-9]{1,3}$'
         or jsonb_typeof(v_pc->'il') <> 'number' or (v_pc->>'il') !~ '^[0-9]{1,6}$'
         or jsonb_typeof(v_pc->'at_ms') <> 'number' or (v_pc->>'at_ms') !~ c_num
         or jsonb_typeof(v_pc->'kill') <> 'number' or (v_pc->>'kill') !~ '^[0-9]{1,9}$' then
        perform public.hr_reject('bad_traits', jsonb_build_object('why', 'piece', 'piece', v_pc)); end if;
      v_step := (v_pc->>'step')::int; v_at := (v_pc->>'at_ms')::bigint; v_kill := (v_pc->>'kill')::int;
      -- WHICH: a Signature that drops (the catalogue's row), on its own hunt, of its own home monster, as the piece its row says
      s := null;
      select * into s from public.hr_signature_drops sd where sd.signature_id = v_pc->>'signature';
      if s.signature_id is null then perform public.hr_reject('piece_signature', jsonb_build_object('signature', v_pc->'signature')); end if;
      if s.hunt_id is distinct from p_hunt or v_pc->>'ground' is distinct from s.hunt_id or v_pc->>'mon' is distinct from s.monster_id then
        perform public.hr_reject('piece_home', jsonb_build_object('signature', s.signature_id, 'hunt', p_hunt, 'ground', v_pc->'ground', 'mon', v_pc->'mon')); end if;
      if v_pc->>'slot' is distinct from s.slot or v_pc->>'base' is distinct from s.base or (v_pc->>'il')::int <> s.item_level then
        perform public.hr_reject('piece_base', jsonb_build_object('signature', s.signature_id, 'slot', v_pc->'slot', 'base', v_pc->'base', 'il', v_pc->'il')); end if;
      if v_at < v_from or v_at > v_to then perform public.hr_reject('piece_when', jsonb_build_object('at_ms', v_at, 'from', v_from, 'to', v_to)); end if;
      -- THE KILL: the member's journal names at least as many kills of that monster this window as the window's pieces from it (meta.km,
      -- its sum held under the kills by hr_tally_count, the kills under the window by hr_hunt_apply_member, both in this settle)
      v_mons := jsonb_set(v_mons, array[s.monster_id], to_jsonb(coalesce((v_mons->>s.monster_id)::int, 0) + 1));
      if jsonb_typeof(p_meta->'km'->s.monster_id) is distinct from 'number' or (p_meta->'km'->>s.monster_id) !~ '^[0-9]{1,9}$'
         or (p_meta->'km'->>s.monster_id)::bigint < (v_mons->>s.monster_id)::bigint then
        perform public.hr_reject('piece_kill', jsonb_build_object('signature', s.signature_id, 'mon', s.monster_id, 'km', p_meta->'km'->s.monster_id)); end if;
      if s.hall then
        -- A KEYED HALL: with the boss's daily prize roll this member's window claims (journal.meta.prize) and THIS settle stamped (its
        -- player_boss_loot_day row written now, hr_boss_prize_take), once a window; off the scale: step 0, depth 1
        v_halls := v_halls + 1;
        if p_meta->'prize' is distinct from 'true'::jsonb or v_halls > 1
           or not exists (select 1 from public.player_boss_loot_day d where d.user_id = p_user and d.slot = p_slot and d.boss = s.monster_id
                           and d.day = (now() at time zone 'utc')::date and d.at = now() and d.session_id is not distinct from p_session) then
          perform public.hr_reject('piece_prize', jsonb_build_object('signature', s.signature_id, 'prize', p_meta->'prize', 'n', v_halls)); end if;
        if v_step <> 0 or (v_pc->>'depth')::int <> 1 then
          perform public.hr_reject('piece_where', jsonb_build_object('step', v_step, 'depth', v_pc->'depth', 'hall', true)); end if;
        v_depth := 1;
      else
        -- ON THE SCALE: this window, a step it could stand at, the depth the server reads from it
        if v_win is null or v_win ? 'tier' or jsonb_typeof(v_win->'hi') <> 'number' then
          perform public.hr_reject('signature_ground', jsonb_build_object('hunt', p_hunt, 'window', v_win)); end if;
        if v_step > v_hi then perform public.hr_reject('piece_where', jsonb_build_object('step', v_step, 'hi', v_hi)); end if;
        v_depth := public.hr_piece_depth_of(s.hunt_id, v_step);
        if v_depth is null or (v_pc->>'depth')::int <> v_depth then
          perform public.hr_reject('piece_depth', jsonb_build_object('step', v_step, 'depth', v_pc->'depth', 'is', v_depth)); end if;
      end if;
      -- SIGNATURE-DAY-FUSE (1173-signature-day-fuse.sql; Security 2026-12-06 R-3): this hero's Signatures the settle landed this UTC day
      -- (the land's own journal rows, meta.instance; a Hearth Chest's carry `chest`) and this window's so far, at most day_fuse; past it the
      -- whole settle is refused (an engine bug or compromise, never honest play)
      if v_fuse is null then
        select rl.day_fuse into v_fuse from public.hr_signature_rules rl where rl.id;
        if v_fuse is null then perform public.hr_reject('catalogue_missing', jsonb_build_object('what', 'hr_signature_rules')); end if;
        select count(*) into v_day from public.player_ledger l
         where l.user_id = p_user and l.slot = p_slot and l.at >= public.hr_utc_day_start(now())
           and l.kind = 'trait' and l.intent = 'signature_piece' and l.meta ? 'instance';
      end if;
      v_day := v_day + 1;
      if v_day > v_fuse then
        perform public.hr_reject('signature_day_cap', jsonb_build_object('day', v_day - 1, 'max', v_fuse, 'signature', s.signature_id)); end if;
      -- WRITE IT, ONCE A KILL (the unique key is the kill that made it, a Trait's or a Signature's)
      begin
        insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, signature, hunt_id, step, depth, instance_id, session_id, kill_unit, at_ms)
          values (p_user, p_slot, s.base, s.slot, s.item_level, 'signature', '[]'::jsonb, s.signature_id, s.hunt_id, v_step, v_depth, p_instance, p_session, v_kill, v_at)
          returning id into v_id;
      exception when unique_violation then
        perform public.hr_reject('piece_twice', jsonb_build_object('at_ms', v_at, 'kill', v_kill));
      end;
      -- THE JOURNAL: one row a piece (a value object, never a tick): no gold, no stack quantity
      insert into public.player_ledger (user_id, slot, kind, intent, item_id, meta, session_id)
        values (p_user, p_slot, 'trait', 'signature_piece', s.base,
                jsonb_build_object('reason', 'signature_piece', 'piece', v_id, 'rarity', 'signature', 'signature', s.signature_id, 'ground', s.hunt_id,
                                   'mon', s.monster_id, 'step', v_step, 'depth', v_depth, 'kill', v_kill, 'at_ms', v_at, 'instance', p_instance), p_session);
      v_found := v_found || 'signature'::text;
      v_out := v_out || jsonb_build_array(jsonb_build_object('id', v_id, 'rarity', 'signature', 'signature', s.signature_id, 'slot', s.slot,
                 'base', s.base, 'traits', '[]'::jsonb, 'depth', v_depth, 'at_ms', v_at));
      continue;
    end if;
    -- THE SHAPE: exactly the keys the edge sends (hunt-settle.js traitsFor), each of its type
    if jsonb_typeof(v_pc) <> 'object' or exists (select 1 from jsonb_object_keys(v_pc) k where k <> all (c_piece_keys))
       or (select count(*) from jsonb_object_keys(v_pc)) <> array_length(c_piece_keys, 1)
       or jsonb_typeof(v_pc->'rarity') <> 'string' or jsonb_typeof(v_pc->'slot') <> 'string' or jsonb_typeof(v_pc->'base') <> 'string'
       or jsonb_typeof(v_pc->'ground') <> 'string' or jsonb_typeof(v_pc->'traits') <> 'array'
       or jsonb_typeof(v_pc->'step') <> 'number' or (v_pc->>'step') !~ '^[0-9]{1,6}$'
       or jsonb_typeof(v_pc->'depth') <> 'number' or (v_pc->>'depth') !~ '^[0-9]{1,3}$'
       or jsonb_typeof(v_pc->'il') <> 'number' or (v_pc->>'il') !~ '^[0-9]{1,6}$'
       or jsonb_typeof(v_pc->'at_ms') <> 'number' or (v_pc->>'at_ms') !~ c_num
       or jsonb_typeof(v_pc->'kill') <> 'number' or (v_pc->>'kill') !~ '^[0-9]{1,9}$' then
      perform public.hr_reject('bad_traits', jsonb_build_object('why', 'piece', 'piece', v_pc)); end if;
    v_step := (v_pc->>'step')::int; v_at := (v_pc->>'at_ms')::bigint; v_kill := (v_pc->>'kill')::int;
    -- WHERE AND WHEN: this ground, inside this window, at a step this window could stand at
    if v_pc->>'ground' is distinct from v_gid then perform public.hr_reject('piece_who', jsonb_build_object('ground', v_pc->'ground', 'is', v_gid)); end if;
    if v_at < v_from or v_at > v_to then perform public.hr_reject('piece_when', jsonb_build_object('at_ms', v_at, 'from', v_from, 'to', v_to)); end if;
    if v_step > v_hi then perform public.hr_reject('piece_where', jsonb_build_object('step', v_step, 'hi', v_hi)); end if;
    -- THE DEPTH is the server's own reading of the step; the edge's must agree
    v_depth := public.hr_piece_depth_of(v_gid, v_step);
    if v_depth is null or (v_pc->>'depth')::int <> v_depth then
      perform public.hr_reject('piece_depth', jsonb_build_object('step', v_step, 'depth', v_pc->'depth', 'is', v_depth)); end if;
    -- THE BASE: a piece this ground drops in that slot at its base item Level (12-targets 3.3: the ground fixes the base)
    if (v_pc->>'il')::int <> g.gear_level
       or not exists (select 1 from public.hr_piece_bases b where b.hunt_id = v_gid and b.slot = v_pc->>'slot' and b.item_id = v_pc->>'base') then
      perform public.hr_reject('piece_base', jsonb_build_object('slot', v_pc->'slot', 'base', v_pc->'base', 'il', v_pc->'il')); end if;
    -- THE RARITY and its Traits: one on a Rare, two on a Very Rare, each a Trait of the slot at a whole rank
    if v_pc->>'rarity' not in ('rare', 'very_rare') then perform public.hr_reject('piece_rarity', jsonb_build_object('rarity', v_pc->'rarity')); end if;
    if jsonb_array_length(v_pc->'traits') <> (case v_pc->>'rarity' when 'rare' then r.rare_traits else r.very_rare_traits end) then
      perform public.hr_reject('piece_traits', jsonb_build_object('why', 'count', 'traits', v_pc->'traits')); end if;
    v_top := public.hr_piece_top_rank(v_gid, v_depth);
    v_ids := '{}';
    for v_tr in select e.value from jsonb_array_elements(v_pc->'traits') e loop
      if jsonb_typeof(v_tr) <> 'object' or exists (select 1 from jsonb_object_keys(v_tr) k where k not in ('id', 'rank'))
         or jsonb_typeof(v_tr->'id') <> 'string' or jsonb_typeof(v_tr->'rank') <> 'number' or (v_tr->>'rank') !~ '^[0-9]{1,2}$' then
        perform public.hr_reject('piece_traits', jsonb_build_object('why', 'shape', 'trait', v_tr)); end if;
      select * into v_t from public.hr_piece_traits t where t.trait_id = v_tr->>'id';
      if v_t.trait_id is null or v_t.slot is distinct from v_pc->>'slot' then
        perform public.hr_reject('piece_traits', jsonb_build_object('why', 'slot', 'trait', v_tr->'id', 'slot', v_pc->'slot')); end if;
      if cardinality(v_ids) = 0 then
        -- the FIRST Trait is of this ground's pool (the (ground, slot) cell): chasing a Trait means choosing its ground
        if v_t.source is distinct from v_gid then
          perform public.hr_reject('piece_traits', jsonb_build_object('why', 'pool', 'trait', v_t.trait_id, 'source', v_t.source)); end if;
        v_t1 := v_t;
      elsif v_t.key = v_t1.key or v_t.trait_id = v_t1.trait_id
            or least(v_t.trait_id, v_t1.trait_id) || '+' || greatest(v_t.trait_id, v_t1.trait_id) = any (r.very_rare_banned) then
        perform public.hr_reject('piece_traits', jsonb_build_object('why', 'pair', 'traits', v_pc->'traits'));
      end if;
      -- THE RANK: the top open at the server's depth, held to the ground's ceiling, or one under it (trait-roll.js rankRoll)
      v_rank := (v_tr->>'rank')::int;
      if v_top < 1 or v_rank > v_top or v_rank < greatest(1, v_top - 1) then
        perform public.hr_reject('piece_rank', jsonb_build_object('rank', v_rank, 'top', v_top, 'depth', v_depth)); end if;
      v_ids := v_ids || v_t.trait_id;
    end loop;
    -- WRITE IT, ONCE A KILL (the unique key is the kill that made it)
    begin
      insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, hunt_id, step, depth, instance_id, session_id, kill_unit, at_ms)
        values (p_user, p_slot, v_pc->>'base', v_pc->>'slot', g.gear_level, v_pc->>'rarity',
                (select jsonb_agg(jsonb_build_object('id', e.value->>'id', 'rank', (e.value->>'rank')::int) order by e.n)
                   from jsonb_array_elements(v_pc->'traits') with ordinality e(value, n)),
                v_gid, v_step, v_depth, p_instance, p_session, v_kill, v_at)
        returning id into v_id;
    exception when unique_violation then
      perform public.hr_reject('piece_twice', jsonb_build_object('at_ms', v_at, 'kill', v_kill));
    end;
    -- THE JOURNAL: one row a piece (a value object, never a tick): no gold, no stack quantity
    insert into public.player_ledger (user_id, slot, kind, intent, item_id, meta, session_id)
      values (p_user, p_slot, 'trait', 'trait_piece', v_pc->>'base',
              jsonb_build_object('reason', 'trait_piece', 'piece', v_id, 'rarity', v_pc->>'rarity', 'traits', v_pc->'traits', 'ground', v_gid,
                                 'step', v_step, 'depth', v_depth, 'kill', v_kill, 'at_ms', v_at, 'instance', p_instance), p_session);
    v_found := v_found || (v_pc->>'rarity');
    v_out := v_out || jsonb_build_array(jsonb_build_object('id', v_id, 'rarity', v_pc->>'rarity', 'slot', v_pc->>'slot', 'base', v_pc->>'base',
               'traits', v_pc->'traits', 'depth', v_depth, 'at_ms', v_at));
  end loop;
  -- THE PITY the roller carries: the finds owed (the one pity, 12-targets 8.6), so it grows by at most the ground's pity step a kill (the
  -- most one honest miss adds there, hr_piece_grounds; 0 where nothing rolls), and a find this window resets it under the kills' worth
  foreach v_rar in array array['rare', 'very_rare'] loop
    continue when not (p_traits->'pity' ? v_rar);
    if jsonb_typeof(p_traits->'pity'->v_rar) <> 'number' or (p_traits->'pity'->>v_rar) !~ '^[0-9]{1,12}$' then
      perform public.hr_reject('bad_traits', jsonb_build_object('why', 'pity', 'pity', p_traits->'pity')); end if;
    v_after := (p_traits->'pity'->>v_rar)::bigint;
    v_before := coalesce((select hp.misses from public.hero_pity hp where hp.user_id = p_user and hp.slot = p_slot and hp.rarity = v_rar), 0);
    v_pstep := coalesce(case v_rar when 'rare' then g.pity_step_rare else g.pity_step_very_rare end, 0);
    if v_after > v_before + v_kills * v_pstep or (v_rar = any (v_found) and v_after > v_kills * v_pstep) then
      perform public.hr_reject('pity_over', jsonb_build_object('rarity', v_rar, 'before', v_before, 'after', v_after, 'kills', v_kills, 'step', v_pstep)); end if;
    insert into public.hero_pity as hp (user_id, slot, rarity, misses) values (p_user, p_slot, v_rar, v_after)
      on conflict (user_id, slot, rarity) do update set misses = excluded.misses, updated_at = now() where hp.misses is distinct from excluded.misses;
  end loop;
  -- PIECE-NOTICE (1207-piece-drop-notice.sql): EACH PIECE LANDED IS NEWS, one `rare_drop` event a piece in the member's own session, at
  -- its kill's instant held inside the window, naming the trait_pieces row (its id, base and rarity: the server's own words above). The
  -- event is a hunt_session_events row (select-only to a client), so the line hr_world_notice_rare posts from it is the server's alone. A
  -- call with no session (a self-check's probe) names no session and writes no event.
  if p_session is not null and jsonb_array_length(v_out) > 0 then
    insert into public.hunt_session_events (session_id, user_id, slot, type, at, data)
      select p_session, p_user, p_slot, 'rare_drop', least(greatest(to_timestamp((o.value->>'at_ms')::bigint / 1000.0), p_from), p_to),
             jsonb_build_object('item', o.value->>'base', 'piece', o.value->>'id', 'rarity', o.value->>'rarity')
        from jsonb_array_elements(v_out) with ordinality o(value, n)
       order by o.n;
  end if;
  return v_out;
end $function$;
revoke all on function public.hr_trait_pieces_land(text, uuid, int, uuid, uuid, jsonb, jsonb, timestamptz, timestamptz) from public, anon, authenticated, service_role;
do $mig$
declare v_role text;
begin
  foreach v_role in array array['hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_role) then
      execute format('revoke all on function public.hr_trait_pieces_land(text, uuid, int, uuid, uuid, jsonb, jsonb, timestamptz, timestamptz) from %I', v_role); end if;
  end loop;
end $mig$;

-- ── §2 THE LINE, RESTATED WHOLE (2026-11-24-rare-broadcast.sql's body; this file's lines: PIECE-NOTICE) ──
create or replace function public.hr_world_notice_rare()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $$
declare
  v_rule  public.hr_world_notice_rules%rowtype;
  v_item  text := new.data->>'item';
  v_hunt  text;
  v_quiet boolean;
  v_n     int;
  v_status text;
  v_msg   uuid;
  v_jid   bigint;
  v_p     public.trait_pieces%rowtype;
  v_body  text;
begin
  -- PIECE-NOTICE (1207-piece-drop-notice.sql): RESTATED WHOLE (2026-11-24-rare-broadcast.sql's body). An event that names a piece
  -- (hr_trait_pieces_land's) is told from the piece's own trait_pieces row; every other rule is the stack rare's, as before.
  select * into v_rule from public.hr_world_notice_rules where kind = 'rare_drop';
  if not found then return null; end if;
  -- Only a catalogue item is announced (the line links it); only the event's own session names the place.
  if v_item is null or v_item !~ '^[a-z0-9_]{1,64}$'
     or not exists (select 1 from public.hr_items i where i.item_id = v_item) then return null; end if;
  select h.hunt_id into v_hunt from public.hunt_sessions h
   where h.id = new.session_id and h.user_id = new.user_id and h.slot = new.slot;
  if v_hunt is null then return null; end if;
  -- PIECE-NOTICE: A PIECE IS TOLD FROM ITS OWN ROW, the finder's (its account and the hero that found it), found in this session, of this
  -- base; an event naming any other row, or none, is not told. Its standing and Traits (or its Signature) are the row's, never the event's.
  if new.data ? 'piece' then
    if jsonb_typeof(new.data->'piece') is distinct from 'string'
       or new.data->>'piece' !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then return null; end if;
    select * into v_p from public.trait_pieces p
     where p.id = (new.data->>'piece')::uuid and p.user_id = new.user_id and p.found_slot = new.slot
       and p.session_id is not distinct from new.session_id and p.base = v_item;
    if v_p.id is null then return null; end if;
    v_body := 'found a ' || case v_p.rarity when 'rare' then 'Rare' when 'very_rare' then 'Very Rare' else 'Signature' end || ': '
      || case when v_p.rarity = 'signature' then '[[signature:' || v_p.signature || ']]'
              else '[[' || v_p.rarity || ':' || v_p.base || ']] ('
                   || (select string_agg('[[trait:' || (t.value->>'id') || ':' || (t.value->>'rank') || ']]', ' · ' order by t.n)
                         from jsonb_array_elements(v_p.traits) with ordinality t(value, n)) || ')' end
      || '.';
  else
    v_body := 'found [[item:' || v_item || ']] in [[hunt:' || v_hunt || ']].';
  end if;
  -- An event already announced (or journalled) is never announced again.
  if exists (select 1 from public.hr_world_notices w
              where w.event_id = new.id or (w.session_id = new.session_id and w.item_id = v_item and w.found_at = new.at)) then
    return null; end if;
  select coalesce(ps.presence_quiet, false) into v_quiet from public.player_state ps
   where ps.user_id = new.user_id and ps.slot = new.slot;
  select count(*) into v_n from public.hr_world_notices w
   where w.user_id = new.user_id and w.slot = new.slot and w.status = 'posted'
     and w.created_at >= date_trunc('day', now(), 'UTC');
  v_status := case when coalesce(v_quiet, false) then 'quiet'
                   when auth.uid() is not null and auth.uid() is distinct from new.user_id then 'refused'
                   when v_n >= v_rule.per_char_day then 'capped'
                   else 'posted' end;
  if v_status = 'posted' then v_msg := gen_random_uuid(); end if;
  insert into public.hr_world_notices (kind, event_id, session_id, user_id, slot, item_id, hunt_id, found_at, status, message_id)
  values ('rare_drop', new.id, new.session_id, new.user_id, new.slot, v_item, v_hunt, new.at, v_status, v_msg)
  on conflict do nothing
  returning id into v_jid;
  if v_jid is null or v_status <> 'posted' then return null; end if;
  -- from_name is stamped by hr_chat_name_authority (the character's name); the placeholder never shows.
  insert into public.chat_messages (id, channel, from_id, from_name, from_slot, body)
  values (v_msg, v_rule.channel, new.user_id, 'Adventurer', new.slot, v_body);
  return null;
end $$;
revoke execute on function public.hr_world_notice_rare() from public, anon, authenticated, service_role;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ─────────────
-- (a) the bodies carry PIECE-NOTICE once, no client role reaches either, the trigger is armed.
-- (b) A RARE, lit, in a session: one rare_drop event naming the piece (its base, its rarity) and ONE System line from the finder's row,
--     "found a Rare: [[rare:<base>]] ([[trait:<id>:<rank>]]).", journalled posted with its line.
-- (c) A SIGNATURE: its event, and "found a Signature: [[signature:<id>]].".
-- (d) NO SESSION (a probe's call): the piece lands, no event, no line.
-- (e) NOT THE ROW'S: an event naming an unknown piece, the finder's piece under another base, or a piece of another hero is not told.
-- (f) A STACK RARE still reads "found [[item:<id>]] in [[hunt:<id>]]."; (g) the rule's daily cap holds a fourth line back, journalled capped.
-- (h) no probe row leaked.
do $chk$
declare
  v_u    constant uuid := '000000c0-0000-4000-a000-000000001206';
  v_ins  constant uuid := '000000c0-0000-4000-a000-000000012060';
  v_hunt constant text := 'muster_barrows';
  c_mark constant text := 'PIECE-NOTICE (1207-piece-drop-notice.sql): EACH PIECE LANDED IS NEWS';
  c_land constant text := 'public.hr_trait_pieces_land(text,uuid,integer,uuid,uuid,jsonb,jsonb,timestamp with time zone,timestamp with time zone)';
  v_t0   timestamptz := now() - interval '10 minutes';
  v jsonb; v_src text; v_sid uuid; v_gid text; v_il int; v_step int; v_d int; v_top int; v_wpn text; v_tr text; v_at bigint;
  v_rare jsonb; v_sig jsonb; v_pid uuid; v_sigid text; v_mon text; v_stack text; v_lines int; v_cap int;
begin
  -- (a)
  v_src := (select replace(prosrc, chr(13), '') from pg_proc where oid = to_regprocedure(c_land));
  if (length(v_src) - length(replace(v_src, c_mark, ''))) / length(c_mark) <> 1
     or position('''rare_drop''' in v_src) = 0 or position('SIGNATURE-DAY-FUSE (1173' in v_src) = 0 then
    raise exception 'piece-drop-notice §4(a): the land does not carry PIECE-NOTICE once over 1173''s body'; end if;
  v_src := (select replace(prosrc, chr(13), '') from pg_proc where oid = 'public.hr_world_notice_rare()'::regprocedure);
  if position('PIECE-NOTICE (1207-piece-drop-notice.sql)' in v_src) = 0 or position('[[signature:' in v_src) = 0 then
    raise exception 'piece-drop-notice §4(a): hr_world_notice_rare does not tell a piece'; end if;
  if exists (select 1 from unnest(array['anon', 'authenticated', 'service_role']) g(r)
              where has_function_privilege(g.r, c_land, 'execute') or has_function_privilege(g.r, 'public.hr_world_notice_rare()', 'execute')) then
    raise exception 'piece-drop-notice §4(a): a client role may call the land or the trigger'; end if;
  if not exists (select 1 from pg_trigger where tgrelid = 'public.hunt_session_events'::regclass and tgname = 'hr_world_notice_rare' and tgenabled = 'O') then
    raise exception 'piece-drop-notice §4(a): the trigger is not armed'; end if;
  -- the probe's piece, from the catalogue: a Muster weapon base, the first Trait of its pool, the top rank at depth 3; its first Signature
  select hg.ground_id into v_gid from public.hr_hunt_grounds hg where hg.hunt_id = v_hunt;
  select g.gear_level into v_il from public.hr_piece_grounds g where g.hunt_id = v_gid;
  select min(b.item_id) into v_wpn from public.hr_piece_bases b where b.hunt_id = v_gid and b.slot = 'weapon';
  select min(t.trait_id) into v_tr from public.hr_piece_traits t where t.slot = 'weapon' and t.source = v_gid;
  select min(d.step_from) into v_step from public.hr_piece_depths d where d.hunt_id = v_gid and d.depth = 3;
  v_d := public.hr_piece_depth_of(v_gid, v_step);
  v_top := public.hr_piece_top_rank(v_gid, v_d);
  select s.signature_id, s.monster_id into v_sigid, v_mon from public.hr_signature_drops s where s.hunt_id = v_hunt and not s.hall order by s.signature_id limit 1;
  select min(i.item_id) into v_stack from public.hr_items i where i.item_id <> v_wpn
     and not exists (select 1 from public.hr_signature_drops s where s.base = i.item_id);
  select per_char_day into v_cap from public.hr_world_notice_rules where kind = 'rare_drop';
  if v_wpn is null or v_tr is null or v_step is null or v_d is null or coalesce(v_top, 0) < 1 or v_sigid is null or v_stack is null or v_cap is distinct from 3 then
    raise exception 'piece-drop-notice §4 CANNOT RUN: the catalogue has no Muster piece, Trait, depth, Signature or stack (or the cap is %)', v_cap; end if;
  v_at := floor(extract(epoch from now() - interval '1 minute') * 1000)::bigint;
  v_rare := jsonb_build_object('rarity', 'rare', 'slot', 'weapon', 'base', v_wpn, 'traits', jsonb_build_array(jsonb_build_object('id', v_tr, 'rank', v_top)),
                               'ground', v_gid, 'step', v_step, 'depth', v_d, 'il', v_il, 'at_ms', v_at, 'kill', 77);
  select jsonb_build_object('rarity', 'signature', 'signature', s.signature_id, 'slot', s.slot, 'base', s.base, 'ground', s.hunt_id, 'mon', s.monster_id,
                            'step', v_step, 'depth', v_d, 'il', s.item_level, 'at_ms', v_at + 1000, 'kill', 78)
    into v_sig from public.hr_signature_drops s where s.signature_id = v_sigid;
  begin
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    insert into auth.users (id) values (v_u) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (v_u, 'piece-drop-notice §4 probe') on conflict (user_id) do nothing;
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'piece-drop-notice §4: hr_create_character refused: %', v; end if;
    update public.player_state set presence_quiet = false where user_id = v_u and slot = 0;
    insert into public.hunt_sessions (user_id, slot, hunt_id, entered_at, hunt_from, settled_to, next_swing_at)
      values (v_u, 0, v_hunt, now() - interval '10 minutes', now() - interval '9 minutes', now() - interval '9 minutes', now() - interval '9 minutes')
      returning id into v_sid;
    update public.hr_flags set enabled = true where key in ('trait_drops', 'signatures', 'trait_pieces');
    perform set_config('hr.danger_window', jsonb_build_object('instance', v_ins, 'step', v_step, 'top', v_step, 'hi', v_step + 5)::text, true);
    select count(*) into v_lines from public.chat_messages;
    -- (b) a Rare
    v := public.hr_trait_pieces_land(v_hunt, v_u, 0, v_sid, v_ins, jsonb_build_object('found', jsonb_build_array(v_rare), 'pity', '{}'::jsonb),
                                     '{"kills": 5}'::jsonb, v_t0, now());
    v_pid := (v->0->>'id')::uuid;
    if jsonb_array_length(v) <> 1 or v_pid is null
       or (select count(*) from public.hunt_session_events e where e.session_id = v_sid) <> 1
       or (select count(*) from public.hunt_session_events e where e.session_id = v_sid and e.user_id = v_u and e.slot = 0 and e.type = 'rare_drop'
             and e.data = jsonb_build_object('item', v_wpn, 'piece', v_pid::text, 'rarity', 'rare')
             and e.at = to_timestamp(v_at / 1000.0)) <> 1 then
      raise exception 'piece-drop-notice §4(b): a landed Rare wrote events %', (select jsonb_agg(e.data) from public.hunt_session_events e where e.session_id = v_sid); end if;
    if (select count(*) from public.chat_messages) <> v_lines + 1
       or (select count(*) from public.chat_messages m where m.channel = 'system' and m.from_id = v_u and m.from_slot = 0
             and m.body = 'found a Rare: [[rare:' || v_wpn || ']] ([[trait:' || v_tr || ':' || v_top || ']]).') <> 1
       or (select count(*) from public.hr_world_notices w join public.chat_messages m on m.id = w.message_id
             where w.user_id = v_u and w.status = 'posted' and w.item_id = v_wpn and m.from_id = v_u) <> 1 then
      raise exception 'piece-drop-notice §4(b): a landed Rare''s line is %', (select jsonb_agg(m.body) from public.chat_messages m where m.from_id = v_u); end if;
    -- (c) a Signature
    v := public.hr_trait_pieces_land(v_hunt, v_u, 0, v_sid, v_ins, jsonb_build_object('found', jsonb_build_array(v_sig), 'pity', '{}'::jsonb),
                                     jsonb_build_object('kills', 5, 'km', jsonb_build_object(v_mon, 1)), v_t0, now());
    if jsonb_array_length(v) <> 1
       or (select count(*) from public.hunt_session_events e where e.session_id = v_sid and e.type = 'rare_drop' and e.data->>'rarity' = 'signature'
             and e.data->>'piece' = v->0->>'id' and e.data->>'item' = v_sig->>'base') <> 1
       or (select count(*) from public.chat_messages m where m.from_id = v_u and m.body = 'found a Signature: [[signature:' || v_sigid || ']].') <> 1 then
      raise exception 'piece-drop-notice §4(c): a landed Signature told %', (select jsonb_agg(m.body) from public.chat_messages m where m.from_id = v_u); end if;
    -- (d) no session: the piece lands, nothing is told
    v := public.hr_trait_pieces_land(v_hunt, v_u, 0, null, v_ins, jsonb_build_object('found', jsonb_build_array(v_rare || '{"kill": 79}'::jsonb), 'pity', '{}'::jsonb),
                                     '{"kills": 5}'::jsonb, v_t0, now());
    if jsonb_array_length(v) <> 1 or (select count(*) from public.hunt_session_events e where e.session_id = v_sid) <> 2
       or (select count(*) from public.chat_messages) <> v_lines + 2 then
      raise exception 'piece-drop-notice §4(d): a land with no session told it'; end if;
    -- (e) not the row's: an unknown piece, the finder's piece under another base, another hero's piece
    insert into public.hunt_session_events (session_id, user_id, slot, type, at, data) values
      (v_sid, v_u, 0, 'rare_drop', now() - interval '50 seconds', jsonb_build_object('item', v_wpn, 'piece', gen_random_uuid()::text, 'rarity', 'rare')),
      (v_sid, v_u, 0, 'rare_drop', now() - interval '49 seconds', jsonb_build_object('item', v_stack, 'piece', v_pid::text, 'rarity', 'rare'));
    update public.trait_pieces set found_slot = 1 where id = v_pid;
    insert into public.hunt_session_events (session_id, user_id, slot, type, at, data)
      values (v_sid, v_u, 0, 'rare_drop', now() - interval '48 seconds', jsonb_build_object('item', v_wpn, 'piece', v_pid::text, 'rarity', 'rare'));
    update public.trait_pieces set found_slot = 0 where id = v_pid;
    if (select count(*) from public.chat_messages) <> v_lines + 2 then
      raise exception 'piece-drop-notice §4(e): an event naming a piece the row does not prove was told: %', (select jsonb_agg(m.body) from public.chat_messages m where m.from_id = v_u); end if;
    -- (f) a stack rare: the line it always had (the third of the day)
    insert into public.hunt_session_events (session_id, user_id, slot, type, at, data)
      values (v_sid, v_u, 0, 'rare_drop', now() - interval '40 seconds', jsonb_build_object('item', v_stack));
    if (select count(*) from public.chat_messages m where m.from_id = v_u and m.body = 'found [[item:' || v_stack || ']] in [[hunt:' || v_hunt || ']].') <> 1 then
      raise exception 'piece-drop-notice §4(f): a stack rare''s line moved: %', (select jsonb_agg(m.body) from public.chat_messages m where m.from_id = v_u); end if;
    -- (g) the cap: a fourth piece today is journalled capped and posts nothing
    v := public.hr_trait_pieces_land(v_hunt, v_u, 0, v_sid, v_ins, jsonb_build_object('found', jsonb_build_array(v_rare || jsonb_build_object('kill', 80, 'at_ms', v_at + 2000)), 'pity', '{}'::jsonb),
                                     '{"kills": 5}'::jsonb, v_t0, now());
    if (select count(*) from public.chat_messages) <> v_lines + v_cap
       or (select count(*) from public.hr_world_notices w where w.user_id = v_u and w.status = 'capped' and w.item_id = v_wpn) <> 1 then
      raise exception 'piece-drop-notice §4(g): a fourth line of the day was posted, or not journalled capped'; end if;
    raise exception using errcode = 'HR206', message = 'piece-drop-notice §4 complete - rolling back';
  exception when sqlstate 'HR206' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('hr.danger_window', '', true);
  -- (h)
  if exists (select 1 from public.player_state where user_id = v_u) or exists (select 1 from public.trait_pieces where user_id = v_u)
     or exists (select 1 from public.hunt_sessions where user_id = v_u) or exists (select 1 from public.chat_messages where from_id = v_u)
     or exists (select 1 from public.hr_world_notices where user_id = v_u) then
    raise exception 'piece-drop-notice §4(h): a probe row leaked'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice 'piece-drop-notice: a landed Rare and Signature each write one event and one System line from their own row, no session tells nothing, a forged event is not told, a stack rare reads as before, the cap holds; all green';
end $chk$;
