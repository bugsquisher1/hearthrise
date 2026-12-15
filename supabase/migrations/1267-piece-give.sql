-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1267-piece-give.sql — A RARE FOUND TOGETHER CAN BE HANDED TO A FRIEND WHO WAS THERE: WHO SAT IN THE HUNT IS
--   RECORDED AT THE DROP, A PIECE IS GIVEN ONCE EVER, AND THE `pieces` SECTION NAMES WHO EACH CAN GO TO (lane/k9778z-give,
--   backend-architect, 2026-12-14; critic audit 2026-12-13 fixes.md "Design: handing a piece to a friend", 13-security-list.md S-114).
--
-- STATUS: supabase/migration-notes/1267-piece-give.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): it runs after every file on its base (set/v0.3.12, 1266 the last; renumbered
--   from 1250 on merge, 1251-1260 held for a grounds lane). It restates ONE body, hr_trait_pieces_view (§0 pins 1072-piece-verbs.sql's
--   image); every other function and both tables are new. 1268-leave-then.sql shares no function with it.
--   Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §7 self-check.
--
-- ── HOW IT PLAYS ─────────────────────────────────────────────────────────────
-- Back in town after a hunt with a friend, a Rare's row says "Give to Annika" for each friend who had a hero in that hunt when it
-- dropped. One press and a confirm, and it is theirs: it lands in their account's pieces, unworn, and their screen says who gave it.
--
-- ── THE RULE (the design's, all server side) ─────────────────────────────────
-- A give moves ONE piece of the caller's account to another account, and only when every one of these holds under the locks:
--   · a free Rare or Very Rare (not worn, not escrowed, never a Signature), the account's own;
--   · the receiving hero had a session in the SAME hunt instance whose window covered the drop (trait_pieces.instance_id / at_ms), as
--     recorded AT THE DROP (below), and the caller's account is the one it dropped for;
--   · within window_h (48) hours of the drop;
--   · the piece is still what dropped: the base and item Level the seat recorded at the drop (a carry-over rewrites both in place,
--     1144-carry-over.sql, onto a base from the giver's own bag or Storage, with the giver's fee and parts: Security S-114 C-1);
--   · the two accounts are friends now (friend_links, accepted);
--   · the piece was never given before, by anyone (trait_piece_gifts: one row a piece, ever);
--   · at most day_max (3) gives a UTC day an account, counted under the account's give key.
--   · at most day_max (3) gifts RECEIVED a UTC day an account, from all givers, counted under the receiver's key 'piece_got:<user>'
--     (coordinator's ruling 2026-12-15). It caps what an account receives at 3 a day; it does not stop alts: one alt account can
--     still roughly double a main's Rare intake (Security S-114, accepted).
-- The piece is the row: user_id := the receiver, found_slot := the receiving hero, unworn. Nothing is created and nothing is priced:
-- no gold, no stack, no third party, no piece from another hunt.
--
-- ── THE CONTRACT ─────────────────────────────────────────────────────────────
-- TABLE trait_piece_seats (server only: RLS on, no policy, every client role revoked): who a piece may go to.
--   piece_id -> trait_pieces (on delete cascade: a sold piece takes its seats) · user_id (the OWNER: the account the piece dropped for,
--   its finder) · to_user -> auth.users (on delete cascade), to_slot (a hero of ANOTHER account in the piece's instance at the drop; the
--   account, never the hero row: see LOCK ORDER) · until_at (the drop + window_h) · base, item_level (the piece AS IT DROPPED: a give
--   of a piece that no longer reads them is piece_changed). PK (piece_id, to_user, to_slot). Written ONLY by the
--   trigger below; a give empties its piece's rows (bound to the caller, the owner); the finder's rows past until_at go at the finder's
--   next drop (bound to the new row's owner), passing over any row another transaction holds. hunt_sessions keeps each hero's last ~20
--   sessions only (hr_hunt_open_session RETENTION), so who was there is recorded when the piece lands, never read back at the give.
-- TABLE trait_piece_gifts (server only, APPEND-ONLY: no function updates or deletes a row): one row a give, piece_id the PRIMARY KEY (a
--   piece is given once, ever) · from_user, from_slot · to_user, to_slot · at. NO foreign key to the piece: a piece sold after its give
--   keeps its row, so the giver's day count never falls and the piece id is never given twice. Accounts cascade (an account purge).
-- hr_piece_give_rules() -> (window_h 48, day_max 3)   internal: the two clamps, read by the trigger, the verb and the section. Server
--   safety rules, not balance numbers: the client never states them, it reads the section's `until_ms` and `give_left`.
-- TRIGGER hr_piece_seats_note AFTER INSERT ON trait_pieces, a Rare or a Very Rare: every hero of ANOTHER account with a session in
--   new.instance_id entered at or before the drop and not ended before it becomes a seat. The one place every landing passes (the
--   settle's hr_trait_pieces_land on both doors, viewed and closed; any future writer), so no land body is restated. A solo instance, a
--   chest's piece (its instance is the chest key: no session) or a Signature records nothing.
-- hr_piece_give(p_slot int, p_piece uuid, p_to_user uuid, p_to_slot int, p_idem uuid) -> jsonb   NEW, authenticated, MONEY-ADJACENT:
--   moves a tradeable piece to another account; journalled through hero p_slot. THE ARGUMENTS: the receiving hero by (user, slot), as
--   hr_hunt_party_invite_player names one: the press sends back exactly a target the section listed and the server re-proves it against
--   the seats (a name is renamable and could name two heroes). Refusals, in the order decided:
--     not_signed_in · pieces_dark (the trait_pieces switch) · bad_slot · bad_idem · bad_piece · bad_target (no receiver, the caller's own
--     account, a slot out of range) · intent_in_flight / intent_mismatch (the key's) · rate_limited · no_character · unknown_piece (not
--     the account's) · not_giftable (a Signature) · piece_worn {worn} · piece_escrowed · piece_given (given once already) · not_shared
--     (that hero was not in the instance at the drop, the caller's account is not the finder, or no such hero) · give_expired {until_ms} ·
--     piece_changed (its base or item Level is not what dropped: carried over since) · not_friend ·
--     piece_twin (that hero holds a piece of the very same kill: trait_pieces_kill_once, checked and then fenced by the index) ·
--     give_day_cap {given, max}, receive_day_cap {got, max}. Each refusal after the gate is noted (hr_note_rejection 'piece_give'); none moves anything.
--   OK: the piece moves; the seats of the piece go; one gift row; ONE player_ledger row on EACH account (kind 'trait', no gold, no
--   stack quantity, item_id the base): the giver's intent piece_give:<piece> on hero p_slot, the receiver's piece_got:<piece> on the
--   receiving hero, each meta { reason, piece: the piece as it was, to | from: the other side }; the giver's hero version moves; the
--   receiver's open heroes are nudged to read themselves (hr_hero_nudge, a courtesy: no state in it). The answer is hr_state_of of the
--   giver's hero (rule 11): the piece gone from its section.
-- THE SECTION `pieces` (hr_trait_pieces_view, RESTATED WHOLE from 1072's image, lines PIECE-GIVE): each piece also carries
--   `give` { until_ms, to: [{ user, slot, name }] } while it can be given NOW (free, a live seat, still what dropped, no twin; one hero an account, its
--     lowest seated slot), else null; the press renders only what this lists AND only for an account the client's friend list (the
--     server's hr_social_state, src/social/friends.js) names, failing safe to none. Friendship is NOT read here: friend_links stays off
--     the envelope, so the friend verbs keep answering their own result (rule 11, tests/write-answers-state.mjs); the verb re-reads it;
--   `given` { by, at_ms } on a piece this account received (the giver hero's name, the server clock), else null;
--   and the section `give_left` (gives the account has left today). Every number the screen acts on is the server's.
--
-- ── CONCURRENCY / IDEMPOTENCY ────────────────────────────────────────────────
-- LOCK ORDER: the giving hero (hr_hunt_lock: its advisory key and player_state row) -> the account's give key ('piece_give:<user>': the
--   day count is exact across the account's heroes, and two heroes cannot give one piece) -> the piece row (for update) -> the seats,
--   the gift, the ledger (inserts and the piece's own seat rows). No depot, no purse, no other account's hero row: the receiver's side is
--   an UPDATE of the already-locked piece and INSERTs, so a give holds nothing another account's verb waits on in reverse. The house's
--   other piece verbs take hero -> their own account key -> (carry: depot) -> piece, so none meets this order backwards
--   (hr_piece_wear and hr_piece_sell: hero -> piece; hr_carry_over: hero -> carry key -> depot -> piece; the company's wear: heroes ->
--   depot -> hr_apply's equip op -> piece). Two accounts giving to each other at once share no lock.
-- THE SETTLE NEVER WAITS ON THE SEATS (lane/k9778z-give review, 2026-12-15). The trigger runs inside the settle AFTER it has taken every
--   member's hero and every member account's purse (hr_hunt_apply_instance: hr_hunt_lock each, then hr_purse_lock each, then the land).
--   A sale of an old piece runs the other way: hero -> sale key -> the piece, whose DELETE cascades to its seat rows (locked to commit) ->
--   hr_apply's purse. So a prune that WAITED on a seat row a sale holds would close a cycle (settle: purse -> seat; sale: seat -> purse):
--   a deadlock between an account's settle and its own sale of a Rare whose 48 h had passed. The prune therefore takes only the rows no
--   other transaction holds (FOR UPDATE SKIP LOCKED): a row it passes over is the sale's or the give's to delete, or the next drop's.
--   And a new seat names its receiver's ACCOUNT (auth.users), never the hero row: a foreign key to player_state would take a key-share
--   lock on a hero the settle does not hold (one that sat in the instance at the drop and is gone from it at the land), and hr_hunt_lock
--   holds that row FOR UPDATE in any of its verbs. The give proves the receiving hero exists with a plain read.
-- The key: hr_intent_replay before the gate and again under the hero lock (it holds the key's own lock to the end: a second press of
--   one key in flight answers intent_in_flight), then claimed in player_intents on the verb name piece_give:<piece>, so a key replayed for
--   another piece is intent_mismatch and a replayed success answers the envelope and moves nothing. The give's writes are ONE
--   subtransaction with its piece update (a twin the index finds rolls it back).
-- The trigger runs inside the land's own subtransaction (hr_hunt_apply_instance, under the instance lock and every member's hunt lock):
--   a refused settle records no seat; a replayed settle stops at the world CAS before the land, and the PK fences a second insert.
-- A second apply restates the same bodies and the same baseline row; the tables and the trigger are made only when absent: byte-identical.
--
-- ── EXPLOIT SURFACE DELTA (ON THE PRE-EA SECURITY LIST: 13-security-list.md S-114) ──
-- One authenticated verb naming a hero slot, a piece id, a receiving hero and a key. It reaches only the caller's own pieces
-- (auth.uid()); the receiver is proved by a row the server wrote at the drop, never by the request. It CREATES NOTHING: one row changes
-- owner, journalled on both sides. Why it is safe before the Market: a party is four seats whoever owns them and each drop goes to one
-- seat; a give only moves a piece between accounts that sat in that hunt when it dropped, within 48 h, once, three a day, between
-- friends, so it cannot carry value out of the party that made it. No price, no gold, no third party, no piece of another hunt. What the
-- reviewer should try: a Game Master's walled account giving or receiving (the door refuses the verb: it is not on hr_gm_wall_allow; the
-- gift row carries hr_gm_wall_guard; a walled account can be in no party and no friendship with a real one), a give to a hero that was
-- not in the instance (or joined after the drop, or left before it), a second give of a
-- given piece (back to the giver, or onward), a give of a piece bought or carried from elsewhere, a piece carried over onto another
-- base after the drop (piece_changed), a fourth give in a UTC day from four
-- heroes at once, a replayed key for another piece or target, a give racing a sale, a wear or a carry of the same piece.
--
-- ── COST (100x: 2,000 accounts x 4 heroes x 12 h) ───────────────────────────
-- The settle path: only a window that lands a Rare pays, one indexed read of the instance's sessions (hunt_sessions_instance_idx) and
--   at most three seat rows (~80 B each) a piece, plus one indexed delete of the finder's expired seats. At the Rare's 15 h about 6,400
--   pieces a day, ~1.5 MB a day of seats at most, pruned to the last 48 h of drops a finder (~3 MB live). Gifts: at most 3 an account a
--   day, ~100 B, append-only (~0.6 MB a day at the worst; a real friend pair gives far fewer). Ledger: two rows a give, never a tick.
-- The section: one index range read of the account's live seats (finder, until_at) and one of its received gifts (to_user) a read, both
--   empty for an account that hunts alone; per target one probe of the kill index; ~120 B a giveable
--   piece in the envelope. The verb: the hero lock, one advisory key, one piece row, a handful of primary-key reads and five writes.
--
-- EDGE: none (the engine proposes the same pieces; the trigger records the seats). CLIENT: src/session/piece-sections.js (give, given,
--   give_left), src/session/piece-intents.js givePiece, src/shell/windows/inventory/doll.js and actions.js (the Give press, two presses),
--   src/shell/piece-words.js (the receiver's "From Annika" alert). Either order is safe: an older client ignores the new keys.
-- REVERSIBLE: restate hr_trait_pieces_view from 1072's image (md5 422d8207cfd0273905870a380a2c4a57); drop the verb, its baseline row,
--   the trigger, hr_piece_seats_note, hr_piece_give_rules and the two tables. A piece given while this stood stays where the ledger says.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PIN ─────────────────────────────────────────────
do $mig$
declare v_src text;
begin
  if to_regclass('public.trait_pieces') is null or to_regprocedure('public.hr_trait_pieces_view(uuid,integer)') is null
     or to_regprocedure('public.hr_piece_store_bid(text,integer,integer)') is null or to_regclass('public.hr_piece_value_rules') is null then
    raise exception 'PRECONDITION: 1071-trait-pieces.sql and 1072-piece-verbs.sql first (trait_pieces, the pieces section, the price)'; end if;
  if to_regclass('public.hunt_sessions') is null or to_regclass('public.friend_links') is null or to_regclass('public.player_intents') is null
     or to_regclass('public.player_ledger') is null or to_regclass('public.player_state') is null or to_regclass('public.hr_client_rpc_baseline') is null
     or to_regprocedure('public.hr_intent_replay(uuid,integer,uuid,text)') is null or to_regprocedure('public.hr_hunt_lock(uuid,integer)') is null
     or to_regprocedure('public.hr_rpc_gate(text)') is null or to_regprocedure('public.hr_note_rejection(text,integer,jsonb)') is null
     or to_regprocedure('public.hr_flag_on(text)') is null or to_regprocedure('public.hr_state_of(uuid,integer)') is null
     or to_regprocedure('public.hr_utc_day_start(timestamp with time zone)') is null or to_regprocedure('public.hr_character_name(uuid,integer)') is null
     or to_regprocedure('public.hr_hero_nudge(uuid,integer)') is null or to_regprocedure('public.hr_assert_grant_hygiene(boolean)') is null then
    raise exception 'PRECONDITION: a helper or table this file calls is missing'; end if;
  if not exists (select 1 from pg_constraint where conrelid = 'public.trait_pieces'::regclass and conname = 'trait_pieces_kill_once') then
    raise exception 'PRECONDITION: trait_pieces_kill_once (the kill key a twin is read by) is missing'; end if;
  -- THE PIN: hr_trait_pieces_view is 1072-piece-verbs.sql's image, or this file's own (a second apply)
  v_src := (select replace(prosrc, chr(13), '') from pg_proc where oid = 'public.hr_trait_pieces_view(uuid,integer)'::regprocedure);
  if md5(v_src) is distinct from '422d8207cfd0273905870a380a2c4a57' and position('PIECE-GIVE (1267-piece-give.sql)' in v_src) = 0 then
    raise exception 'PIN: hr_trait_pieces_view is neither 1072-piece-verbs.sql''s image (422d8207) nor this file''s own (md5 %): another file moved it; re-derive this restatement', md5(v_src); end if;
end $mig$;

-- ── §1 THE TWO TABLES (server only) ──────────────────────────────────────────
create table if not exists public.trait_piece_seats (
  piece_id uuid not null references public.trait_pieces (id) on delete cascade,
  user_id  uuid not null references auth.users (id) on delete cascade,
  to_user  uuid not null references auth.users (id) on delete cascade,
  to_slot  int  not null check (to_slot >= 0),
  until_at timestamptz not null,
  base       text not null,
  item_level int  not null,
  primary key (piece_id, to_user, to_slot),
  constraint trait_piece_seats_other check (to_user <> user_id)
);
create index if not exists trait_piece_seats_by_finder on public.trait_piece_seats (user_id, until_at);
create index if not exists trait_piece_seats_by_hero on public.trait_piece_seats (to_user, to_slot);
comment on table public.trait_piece_seats is '1267-piece-give.sql: the heroes of OTHER accounts that sat in a Rare''s or Very Rare''s hunt instance when it dropped (the give''s receivers), until the drop + 48 h, with the piece''s base and item Level as it dropped (a piece carried over since is not given). Written only by the trigger hr_piece_seats_note at the drop; a give empties its piece''s rows. Server only; no client read.';

create table if not exists public.trait_piece_gifts (
  piece_id  uuid primary key,
  from_user uuid not null references auth.users (id) on delete cascade,
  from_slot int  not null check (from_slot >= 0),
  to_user   uuid not null references auth.users (id) on delete cascade,
  to_slot   int  not null check (to_slot >= 0),
  at        timestamptz not null default now(),
  constraint trait_piece_gifts_other check (to_user <> from_user)
);
create index if not exists trait_piece_gifts_by_giver on public.trait_piece_gifts (from_user, at desc);
drop index if exists public.trait_piece_gifts_by_receiver;
create index if not exists trait_piece_gifts_by_receiver_day on public.trait_piece_gifts (to_user, at desc);
comment on table public.trait_piece_gifts is '1267-piece-give.sql: one row a piece given (the primary key: a piece is given once, ever), append-only (no function updates or deletes it; no foreign key to the piece, so a later sale never lowers the giver''s day count). Written only by hr_piece_give. Server only; no client read.';

do $mig$
declare t text;
begin
  foreach t in array array['trait_piece_seats', 'trait_piece_gifts'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from public, anon, authenticated, service_role', t);
  end loop;
end $mig$;

-- ── §2 THE TWO CLAMPS ────────────────────────────────────────────────────────
create or replace function public.hr_piece_give_rules(out window_h int, out day_max int)
language sql immutable set search_path = public, pg_catalog as $fn$
  -- PIECE-GIVE (1267-piece-give.sql): a give is open for window_h hours from the drop, and an account gives at most day_max pieces a
  -- UTC day. Server safety clamps: the client reads the section's until_ms and give_left, never these.
  select 48, 3
$fn$;
revoke all on function public.hr_piece_give_rules() from public, anon, authenticated, service_role;

-- ── §3 WHO WAS THERE, RECORDED AT THE DROP ───────────────────────────────────
create or replace function public.hr_piece_seats_note()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  v_at timestamptz := to_timestamp(new.at_ms / 1000.0);
  v_h  int;
begin
  -- PIECE-GIVE (1267-piece-give.sql): a Rare or a Very Rare just landed. Every hero of ANOTHER account with a session in its instance
  -- that had entered by the drop and had not ended before it may receive it until the drop + window_h, while the piece still reads the
  -- base and item Level it dropped with (both recorded on the seat: a carry-over rewrites them in place). The instance's sessions are read
  -- NOW, inside the land, because hunt_sessions keeps only a hero's last ~20. The finder's seats past their time go first (pruning), but
  -- only the rows no other transaction holds: the settle holds its accounts' purses here, and a sale holds its piece's seats until it
  -- reaches the purse, so a prune that waited would deadlock the settle against that sale (the header's LOCK ORDER).
  select r.window_h into v_h from public.hr_piece_give_rules() r;
  delete from public.trait_piece_seats s
   where s.user_id = new.user_id and (s.piece_id, s.to_user, s.to_slot) in (
     select e.piece_id, e.to_user, e.to_slot from public.trait_piece_seats e
      where e.user_id = new.user_id and e.until_at < now()
        for update skip locked);
  insert into public.trait_piece_seats (piece_id, user_id, to_user, to_slot, until_at, base, item_level)
    select distinct new.id, new.user_id, h.user_id, h.slot, v_at + make_interval(hours => v_h), new.base, new.item_level
      from public.hunt_sessions h
     where h.instance_id = new.instance_id and h.user_id <> new.user_id
       and h.entered_at <= v_at and (h.ended_at is null or h.ended_at >= v_at)
    on conflict do nothing;
  return null;
end $fn$;
revoke all on function public.hr_piece_seats_note() from public, anon, authenticated, service_role;
do $mig$
begin
  if not exists (select 1 from pg_trigger where tgrelid = 'public.trait_pieces'::regclass and tgname = 'hr_piece_seats_note') then
    create trigger hr_piece_seats_note after insert on public.trait_pieces
      for each row when (new.rarity in ('rare', 'very_rare')) execute function public.hr_piece_seats_note();
  end if;
end $mig$;

-- ── §4 THE SECTION `pieces`, RESTATED WHOLE (1072's image + each piece's give and given, and the gives left today) ──
create or replace function public.hr_trait_pieces_view(p_user uuid, p_slot int)
returns jsonb language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
declare v_left int; v_give_left int; v_give jsonb; v_given jsonb;
begin
  -- THE SECTION `pieces` (1071-trait-pieces.sql): the account's Trait and Signature pieces as the server holds them, newest first. Each
  -- names its session (the return card's line: what that hunt found), where it was found and who wears it. null while trait_pieces is off.
  -- PIECE-VERBS (1072-piece-verbs.sql): RESTATED WHOLE. Each piece also carries `sell`, what the store pays for it now (hr_piece_store_bid,
  -- null where it buys none: the Sell press sends exactly this back), and the section `sell_left`, the sales the account has left today.
  -- PIECE-GIVE (1267-piece-give.sql): RESTATED WHOLE. Each piece also carries `give` { until_ms, to: [{ user, slot, name }] } while it
  -- can be given now (free, a live seat of another account's hero, the piece still the base and item Level it dropped with, no piece of the
  -- same kill on that hero; one hero an account, its
  -- lowest seated slot), else null, and `given` { by, at_ms } on a piece this account received; the section `give_left`, the gives left
  -- today. Friendship is the verb's to check and the client's friend list's to show (friend_links stays off the envelope: rule 11).
  if not public.hr_flag_on('trait_pieces') then return null; end if;
  if exists (select 1 from public.trait_pieces p where p.user_id = p_user) then
    v_left := greatest(0, coalesce((select r.sell_day from public.hr_piece_value_rules r where r.id), 0)
      - (select count(*) from public.player_ledger l
          where l.user_id = p_user and l.gold <> 0 and l.at >= public.hr_utc_day_start(now()) and l.kind = 'shop' and l.intent like 'piece_sell:%')::int);
    v_give_left := greatest(0, (select r.day_max from public.hr_piece_give_rules() r)
      - (select count(*) from public.trait_piece_gifts g where g.from_user = p_user and g.at >= public.hr_utc_day_start(now()))::int);
    -- WHO EACH PIECE CAN GO TO NOW: the account's live seats (trait_piece_seats_by_finder), no twin on the hero
    select jsonb_object_agg(t.piece_id::text, t.give) into v_give from (
      select x.piece_id, jsonb_build_object(
               'until_ms', floor(extract(epoch from min(x.until_at)) * 1000)::bigint,
               'to', jsonb_agg(jsonb_build_object('user', x.to_user, 'slot', x.to_slot, 'name', public.hr_character_name(x.to_user, x.to_slot))
                               order by x.to_slot, x.to_user)) as give
        from (select distinct on (s.piece_id, s.to_user) s.piece_id, s.to_user, s.to_slot, s.until_at
                from public.trait_piece_seats s
                join public.trait_pieces p on p.id = s.piece_id and p.user_id = p_user and p.base = s.base and p.item_level = s.item_level
               where s.user_id = p_user and s.until_at > now() and p.worn_slot is null and p.escrow is null
                 and not exists (select 1 from public.trait_pieces q
                                  where q.instance_id = p.instance_id and q.user_id = s.to_user and q.found_slot = s.to_slot
                                    and q.at_ms = p.at_ms and q.kill_unit = p.kill_unit)
               order by s.piece_id, s.to_user, s.to_slot) x
       group by x.piece_id) t;
    -- WHO GAVE THIS ACCOUNT A PIECE IT STILL HOLDS (trait_piece_gifts_by_receiver)
    select jsonb_object_agg(g.piece_id::text, jsonb_build_object('by', public.hr_character_name(g.from_user, g.from_slot),
             'at_ms', floor(extract(epoch from g.at) * 1000)::bigint)) into v_given
      from public.trait_piece_gifts g join public.trait_pieces p on p.id = g.piece_id and p.user_id = p_user
     where g.to_user = p_user;
  end if;
  return jsonb_build_object('pieces', coalesce((select jsonb_agg(jsonb_build_object(
      'id', p.id, 'base', p.base, 'slot', p.slot, 'rarity', p.rarity, 'traits', p.traits, 'signature', p.signature, 'il', p.item_level,
      'ground', p.hunt_id, 'depth', p.depth, 'found_by', p.found_slot, 'session', p.session_id, 'at_ms', p.at_ms,
      'worn', case when p.worn_slot is null then null else jsonb_build_object('slot', p.worn_slot, 'equip_slot', p.worn_equip_slot) end,
      'escrow', p.escrow,
      'sell', public.hr_piece_store_bid(p.rarity, p.item_level,
                (select coalesce(max((t.value->>'rank')::int), 1) from jsonb_array_elements(p.traits) t)),
      'give', v_give -> (p.id::text),
      'given', v_given -> (p.id::text)) order by p.at_ms desc, p.id)
    from public.trait_pieces p where p.user_id = p_user), '[]'::jsonb),
    'sell_left', coalesce(v_left, 0),
    'give_left', coalesce(v_give_left, 0));
end $fn$;
revoke execute on function public.hr_trait_pieces_view(uuid, integer) from public, anon, authenticated, service_role;

-- ── §5 THE GIVE ──────────────────────────────────────────────────────────────
create or replace function public.hr_piece_give(p_slot int, p_piece uuid, p_to_user uuid, p_to_slot int, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  v_uid uuid := auth.uid(); v_r jsonb; v_verb text; v_p public.trait_pieces%rowtype; v_seat public.trait_piece_seats%rowtype;
  v_max int; v_n int; v_was jsonb; v_s int;
begin
  -- PIECE-GIVE (1267-piece-give.sql): one free Rare or Very Rare of the caller's account to a friend's hero that sat in the hunt when it
  -- dropped (the seats the trigger recorded then), the piece still as it dropped, within 48 h, once ever, three a day an account (and
  -- three received a day). Nothing is created or priced.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not public.hr_flag_on('trait_pieces') then return jsonb_build_object('ok', false, 'error', 'pieces_dark'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return public.hr_note_rejection('piece_give', p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection('piece_give', p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_piece is null then return public.hr_note_rejection('piece_give', p_slot, jsonb_build_object('ok', false, 'error', 'bad_piece')); end if;
  if p_to_user is null or p_to_user = v_uid or p_to_slot is null or p_to_slot < 0 or p_to_slot > 5 then
    return public.hr_note_rejection('piece_give', p_slot, jsonb_build_object('ok', false, 'error', 'bad_target')); end if;
  v_verb := 'piece_give:' || p_piece;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then
    if coalesce(v_r->>'ok', 'false') = 'true' then return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true); end if;
    return public.hr_note_rejection('piece_give', p_slot, v_r || jsonb_build_object('replayed', true));
  end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  perform public.hr_hunt_lock(v_uid, p_slot);
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then
    if coalesce(v_r->>'ok', 'false') = 'true' then return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true); end if;
    return public.hr_note_rejection('piece_give', p_slot, v_r || jsonb_build_object('replayed', true));
  end if;
  if not exists (select 1 from public.player_state where user_id = v_uid and slot = p_slot) then
    return public.hr_note_rejection('piece_give', p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  -- THE ACCOUNT'S GIVE KEY: the day's count below is exact across the account's heroes (taken after the hero, before the piece)
  perform pg_advisory_xact_lock(hashtextextended('piece_give:' || v_uid::text, 0));
  select * into v_p from public.trait_pieces where id = p_piece and user_id = v_uid for update;
  if v_p.id is null then return public.hr_note_rejection('piece_give', p_slot, jsonb_build_object('ok', false, 'error', 'unknown_piece')); end if;
  if v_p.rarity not in ('rare', 'very_rare') then
    return public.hr_note_rejection('piece_give', p_slot, jsonb_build_object('ok', false, 'error', 'not_giftable', 'rarity', v_p.rarity)); end if;
  if v_p.worn_slot is not null then
    return public.hr_note_rejection('piece_give', p_slot, jsonb_build_object('ok', false, 'error', 'piece_worn',
      'worn', jsonb_build_object('slot', v_p.worn_slot, 'equip_slot', v_p.worn_equip_slot))); end if;
  if v_p.escrow is not null then
    return public.hr_note_rejection('piece_give', p_slot, jsonb_build_object('ok', false, 'error', 'piece_escrowed')); end if;
  -- ONCE, EVER: a piece given before is never given again, by anyone
  if exists (select 1 from public.trait_piece_gifts g where g.piece_id = v_p.id) then
    return public.hr_note_rejection('piece_give', p_slot, jsonb_build_object('ok', false, 'error', 'piece_given')); end if;
  -- THE SEAT: that hero sat in the piece's instance at the drop, and the piece dropped for this account (the trigger's row)
  select * into v_seat from public.trait_piece_seats s
   where s.piece_id = v_p.id and s.to_user = p_to_user and s.to_slot = p_to_slot and s.user_id = v_uid;
  if v_seat.piece_id is null or not exists (select 1 from public.player_state ps where ps.user_id = p_to_user and ps.slot = p_to_slot) then
    return public.hr_note_rejection('piece_give', p_slot, jsonb_build_object('ok', false, 'error', 'not_shared')); end if;
  if v_seat.until_at <= now() then
    return public.hr_note_rejection('piece_give', p_slot, jsonb_build_object('ok', false, 'error', 'give_expired',
      'until_ms', floor(extract(epoch from v_seat.until_at) * 1000)::bigint)); end if;
  -- STILL WHAT DROPPED (Security S-114 C-1): a carry-over rewrites base and item Level in place, onto a base the giver bought or made
  -- and paid to carry; only the piece the hunt found may cross to another account
  if v_p.base is distinct from v_seat.base or v_p.item_level is distinct from v_seat.item_level then
    return public.hr_note_rejection('piece_give', p_slot, jsonb_build_object('ok', false, 'error', 'piece_changed')); end if;
  if not exists (select 1 from public.friend_links f where f.user_lo = least(v_uid, p_to_user) and f.user_hi = greatest(v_uid, p_to_user)) then
    return public.hr_note_rejection('piece_give', p_slot, jsonb_build_object('ok', false, 'error', 'not_friend')); end if;
  if exists (select 1 from public.trait_pieces q where q.instance_id = v_p.instance_id and q.user_id = p_to_user and q.found_slot = p_to_slot
                and q.at_ms = v_p.at_ms and q.kill_unit = v_p.kill_unit) then
    return public.hr_note_rejection('piece_give', p_slot, jsonb_build_object('ok', false, 'error', 'piece_twin')); end if;
  -- THE DAY FUSE: the account's gives since the UTC day began, from the append-only gift rows, under the give key
  select r.day_max into v_max from public.hr_piece_give_rules() r;
  select count(*)::int into v_n from public.trait_piece_gifts g where g.from_user = v_uid and g.at >= public.hr_utc_day_start(now());
  if v_max is null or v_n >= v_max then
    return public.hr_note_rejection('piece_give', p_slot, jsonb_build_object('ok', false, 'error', 'give_day_cap', 'given', v_n, 'max', v_max)); end if;
  -- THE RECEIVER'S DAY FUSE: an account takes at most day_max gifts a UTC day from everyone (it caps receiving; one alt can still
  -- roughly double a main's Rares). The receiver's own key, taken after the giver's: 'piece_got:' never nests a 'piece_give:' key, so
  -- two friends giving each other never wait in a ring
  perform pg_advisory_xact_lock(hashtextextended('piece_got:' || p_to_user::text, 0));
  select count(*)::int into v_n from public.trait_piece_gifts g where g.to_user = p_to_user and g.at >= public.hr_utc_day_start(now());
  if v_n >= v_max then
    return public.hr_note_rejection('piece_give', p_slot, jsonb_build_object('ok', false, 'error', 'receive_day_cap', 'got', v_n, 'max', v_max)); end if;
  -- THE GIVE: the row changes owner (the kill index fences a twin the probe above missed), the seats go, the gift and both journals
  v_was := jsonb_build_object('piece', v_p.id, 'base', v_p.base, 'slot', v_p.slot, 'rarity', v_p.rarity, 'traits', v_p.traits, 'il', v_p.item_level,
                              'ground', v_p.hunt_id, 'depth', v_p.depth, 'found_by', v_p.found_slot, 'at_ms', v_p.at_ms, 'instance', v_p.instance_id);
  begin
    update public.trait_pieces set user_id = p_to_user, found_slot = p_to_slot where id = v_p.id;
  exception when unique_violation then
    return public.hr_note_rejection('piece_give', p_slot, jsonb_build_object('ok', false, 'error', 'piece_twin'));
  end;
  delete from public.trait_piece_seats where user_id = v_uid and piece_id = v_p.id;
  insert into public.trait_piece_gifts (piece_id, from_user, from_slot, to_user, to_slot) values (v_p.id, v_uid, p_slot, p_to_user, p_to_slot);
  insert into public.player_ledger (user_id, slot, kind, intent, item_id, meta) values
    (v_uid, p_slot, 'trait', v_verb, v_p.base,
     v_was || jsonb_build_object('reason', 'piece_give', 'to', jsonb_build_object('user', p_to_user, 'slot', p_to_slot))),
    (p_to_user, p_to_slot, 'trait', 'piece_got:' || v_p.id, v_p.base,
     v_was || jsonb_build_object('reason', 'piece_got', 'from', jsonb_build_object('user', v_uid, 'slot', p_slot)));
  update public.player_state set version = version + 1, updated_at = now() where user_id = v_uid and slot = p_slot;
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, v_verb, jsonb_build_object('ok', true, 'piece', v_p.id, 'to', jsonb_build_object('user', p_to_user, 'slot', p_to_slot)), now())
    on conflict (user_id, intent_id) do nothing;
  -- THE RECEIVER'S OPEN SCREENS read themselves (a courtesy: no state in it; a closed one reads the piece at its next load)
  for v_s in select ps.slot from public.player_state ps where ps.user_id = p_to_user order by ps.slot loop
    perform public.hr_hero_nudge(p_to_user, v_s);
  end loop;
  return public.hr_state_of(v_uid, p_slot);   -- rule 11: the giver's hero, the piece gone from its section
end $fn$;

-- ── §6 THE GRANTS AND THE CLIENT SURFACE ─────────────────────────────────────
do $mig$
declare v_role text;
begin
  revoke execute on function public.hr_piece_give(integer, uuid, uuid, integer, uuid) from public, anon, service_role;
  grant execute on function public.hr_piece_give(integer, uuid, uuid, integer, uuid) to authenticated;
  foreach v_role in array array['hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_role) then
      execute format('revoke all on function public.hr_piece_give(integer, uuid, uuid, integer, uuid) from %I', v_role);
      execute format('revoke all on function public.hr_piece_seats_note() from %I', v_role);
      execute format('revoke all on function public.hr_piece_give_rules() from %I', v_role);
    end if;
  end loop;
  -- THE GAME MASTER'S WALL (2027-03-13-gm-tools.sql): a give moves a piece to ANOTHER account, so it is no row of the door's list (a row
  -- there is a decision that the RPC touches no other player: default deny) and the gift table, which names two accounts, carries the
  -- wall's row lock, whatever path writes it (tests/gm-tools.mjs GM-W-FUTURE's rule for a shared table landed later).
  if to_regclass('public.hr_gm_wall_allow') is not null then
    delete from public.hr_gm_wall_allow where rpc = 'hr_piece_give';
  end if;
  if to_regprocedure('public.hr_gm_wall_guard()') is not null then
    create or replace trigger hr_gm_wall before insert on public.trait_piece_gifts
      for each row execute function public.hr_gm_wall_guard('from_user', 'to_user');
  end if;
end $mig$;
delete from public.hr_client_rpc_baseline where grantee = 'authenticated' and proname = 'hr_piece_give';
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_piece_give', 'p_slot integer, p_piece uuid, p_to_user uuid, p_to_slot integer, p_idem uuid', 'authenticated',
   'added 1267-piece-give.sql (lane/k9778z-give): MONEY-ADJACENT - one free Rare or Very Rare of the account to a friend''s hero that sat in its hunt instance at the drop (seats recorded then), within 48 h, once ever, 3 a day an account; nothing created or priced; journalled both sides; dark (trait_pieces)');

-- ── §7 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──────────
-- (a) WHO WAS THERE: a party instance of four across two accounts (the finder's two heroes, a friend's two) and a stranger's hero in
--     another instance: a Rare landed in it seats the friend's two heroes only (never the finder's own, never the stranger, never a hero
--     that entered after the drop or ended before it); a Signature and a solo piece seat nobody.
-- (b) THE SECTION: the Rare's `give` names the friend's lowest seated hero once, by name, with the deadline; give_left is day_max; dark,
--     the section is null and the verb answers pieces_dark.
-- (c) THE REFUSALS, each moving nothing: bad_target (own account), unknown_piece, not_giftable, piece_worn, piece_escrowed, not_shared (the
--     stranger), not_friend (the section still naming the seat: friendship stays off the envelope, rule 11), give_expired, piece_twin,
--     piece_changed (a Rare carried over onto another base after the drop, as hr_carry_over writes it: the section offers it to nobody).
-- (d) THE GIVE: the piece is the friend's, found by the receiving hero, unworn; its seats are gone; one gift row; one `trait` ledger row
--     on each side; the giver's version moved and its envelope no longer lists the piece; the receiver's section says who gave it; a
--     replayed key moves nothing; the receiver giving it back (or on) is piece_given; the fourth give of a day is give_day_cap.
-- (e) THE BODIES AND THE GRANTS: the verb is the client's and no other role's; the helpers, the trigger function and both tables are no
--     client's; no seat key reaches player_state and the prune skips held rows (LOCK ORDER); the Game Master's wall holds (no door row,
--     the gift table's row lock); the baseline names the verb; grant hygiene is quiet; no probe row leaked; the switches as they were.
do $$
declare
  v_u   constant uuid := '000000c0-0000-4000-a000-000000125001';   -- the finder's account (heroes 0, 1)
  v_o   constant uuid := '000000c0-0000-4000-a000-000000125002';   -- the friend's account (heroes 0, 1)
  v_x   constant uuid := '000000c0-0000-4000-a000-000000125003';   -- a friend who hunted elsewhere
  v_ins constant uuid := '000000c0-0000-4000-a000-000000125010';
  v_alt constant uuid := '000000c0-0000-4000-a000-000000125011';
  v_hunt constant text := 'muster_barrows';
  v_flags jsonb; v jsonb; v_t0 timestamptz := now() - interval '1 hour';
  v_drop  bigint := floor(extract(epoch from now() - interval '30 minutes') * 1000)::bigint;   -- the first drops: t0 + 30 min
  v_drop2 bigint := floor(extract(epoch from now() - interval '10 minutes') * 1000)::bigint;   -- the later ones: t0 + 50 min
  v_p uuid; v_late uuid; v_sig uuid; v_worn uuid; v_esc uuid; v_twin uuid; v_carry uuid; v_more uuid[] := '{}'; v_ver bigint; v_base text; v_q uuid; i int;
  ins constant text := 'insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, signature, hunt_id, step, depth, instance_id, kill_unit, at_ms) values ($1, $2, $3, ''body'', 60, $4, $5::jsonb, $6, $7, 0, 1, $8, $9, $10) returning id';
begin
  select jsonb_object_agg(key, enabled) into v_flags from public.hr_flags where key in ('trait_pieces', 'signatures', 'trait_drops');
  begin
    insert into auth.users (id) values (v_u), (v_o), (v_x) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (v_u, 'piece-give §7 probe'), (v_o, 'piece-give §7 probe'), (v_x, 'piece-give §7 probe')
      on conflict (user_id) do nothing;
    foreach v_q in array array[v_u, v_o, v_x] loop
      perform set_config('request.jwt.claim.sub', v_q::text, true);
      for i in 0 .. case when v_q = v_x then 0 else 1 end loop
        v := public.hr_create_character(i);
        if coalesce(v->>'ok', '') <> 'true' and coalesce(v->>'created', '') <> 'true' then raise exception 'VERIFY(a): hr_create_character(%) refused: %', i, v; end if;
      end loop;
    end loop;
    insert into public.friend_links (user_lo, user_hi) values (least(v_u, v_o), greatest(v_u, v_o)), (least(v_u, v_x), greatest(v_u, v_x)) on conflict do nothing;
    select min(b.item_id) into v_base from public.hr_item_slots b where b.equip_slot = 'body';
    -- the instance: the finder's two and the friend's hero 0 entered at t0; the friend's hero 1 left at t0 + 10 min, before the first
    -- drops; the stranger (a friend too) hunts another instance
    insert into public.hunt_instances (id, hunt_id, kind) values (v_ins, v_hunt, 'party'), (v_alt, v_hunt, 'solo');
    insert into public.hunt_sessions (user_id, slot, hunt_id, entered_at, hunt_from, settled_to, next_swing_at, instance_id, ended_at, end_reason) values
      (v_u, 0, v_hunt, v_t0, v_t0, v_t0, v_t0, v_ins, null, null),
      (v_u, 1, v_hunt, v_t0, v_t0, v_t0, v_t0, v_ins, null, null),
      (v_o, 0, v_hunt, v_t0, v_t0, v_t0, v_t0, v_ins, null, null),
      (v_o, 1, v_hunt, v_t0, v_t0, v_t0, v_t0, v_ins, v_t0 + interval '10 minutes', 'left'),
      (v_x, 0, v_hunt, v_t0, v_t0, v_t0, v_t0, v_alt, null, null);
    update public.hr_flags set enabled = true where key in ('trait_pieces', 'signatures');

    -- (a) who was there: at the first drops only the friend's hero 0 (hero 1 had left)
    execute ins into v_p using v_u, 0, v_base, 'rare', '[{"id": "first_rank", "rank": 1}]', null::text, v_hunt, v_ins, 1, v_drop;
    if (select string_agg(s.to_user::text || ':' || s.to_slot, ',' order by s.to_user, s.to_slot) from public.trait_piece_seats s where s.piece_id = v_p)
       is distinct from v_o::text || ':0' then
      raise exception 'VERIFY(a): the Rare''s seats are % (want only the friend''s hero 0: hero 1 had left before the drop)',
        (select jsonb_agg(s) from public.trait_piece_seats s where s.piece_id = v_p); end if;
    -- hero 1 comes back at t0 + 40 min: a piece that dropped at t0 + 30 still seats hero 0 only (hero 1 entered after it), one that
    -- dropped at t0 + 50 seats both
    insert into public.hunt_sessions (user_id, slot, hunt_id, entered_at, hunt_from, settled_to, next_swing_at, instance_id) values
      (v_o, 1, v_hunt, v_t0 + interval '40 minutes', v_t0 + interval '40 minutes', v_t0 + interval '40 minutes', v_t0 + interval '40 minutes', v_ins);
    execute ins into v_late using v_u, 0, v_base, 'rare', '[{"id": "first_rank", "rank": 1}]', null::text, v_hunt, v_ins, 7, v_drop;
    execute ins into v_twin using v_u, 0, v_base, 'rare', '[{"id": "first_rank", "rank": 1}]', null::text, v_hunt, v_ins, 2, v_drop2;
    if (select count(*) from public.trait_piece_seats s where s.piece_id = v_late) <> 1
       or (select count(*) from public.trait_piece_seats s where s.piece_id = v_twin and s.to_user = v_o) <> 2
       or exists (select 1 from public.trait_piece_seats s where s.piece_id = v_twin and s.to_user in (v_u, v_x)) then
      raise exception 'VERIFY(a): the later Rares'' seats are %', (select jsonb_agg(s) from public.trait_piece_seats s where s.piece_id in (v_late, v_twin)); end if;
    execute ins into v_sig using v_u, 0, v_base, 'signature', '[]', 'cairn_belt', v_hunt, v_ins, 3, v_drop;
    execute ins into v_q using v_x, 0, v_base, 'rare', '[{"id": "first_rank", "rank": 1}]', null::text, v_hunt, v_alt, 4, v_drop;
    if exists (select 1 from public.trait_piece_seats s where s.piece_id in (v_sig, v_q)) then
      raise exception 'VERIFY(a): a Signature or a solo piece seated someone'; end if;
    execute ins into v_worn using v_u, 0, v_base, 'rare', '[{"id": "first_rank", "rank": 1}]', null::text, v_hunt, v_ins, 5, v_drop;
    execute ins into v_esc using v_u, 0, v_base, 'rare', '[{"id": "first_rank", "rank": 1}]', null::text, v_hunt, v_ins, 6, v_drop;
    update public.trait_pieces set worn_slot = 1, worn_equip_slot = 'body', worn_at = now() where id = v_worn;
    update public.trait_pieces set escrow = 'market' where id = v_esc;
    -- the friend's hero 0 found a piece of the twin's very kill (personal loot)
    execute ins into v_q using v_o, 0, v_base, 'rare', '[{"id": "first_rank", "rank": 1}]', null::text, v_hunt, v_ins, 2, v_drop2;

    -- (b) the section
    v := (select p from jsonb_array_elements(public.hr_trait_pieces_view(v_u, 0)->'pieces') p where p->>'id' = v_p::text);
    if v->'give'->'to' is distinct from jsonb_build_array(jsonb_build_object('user', v_o, 'slot', 0, 'name', public.hr_character_name(v_o, 0)))
       or (v->'give'->>'until_ms')::bigint <> v_drop + 48 * 3600 * 1000 or v->'given' <> 'null'::jsonb then
      raise exception 'VERIFY(b): the Rare''s give reads %', v; end if;
    v := (select p from jsonb_array_elements(public.hr_trait_pieces_view(v_u, 0)->'pieces') p where p->>'id' = v_twin::text);
    if v->'give'->'to' is distinct from jsonb_build_array(jsonb_build_object('user', v_o, 'slot', 1, 'name', public.hr_character_name(v_o, 1))) then
      raise exception 'VERIFY(b): the twin''s give reads % (hero 0 holds a piece of that kill: hero 1 is the friend''s target)', v; end if;
    if exists (select 1 from jsonb_array_elements(public.hr_trait_pieces_view(v_u, 0)->'pieces') p
                where p->>'id' in (v_sig::text, v_worn::text, v_esc::text) and p->'give' <> 'null'::jsonb) then
      raise exception 'VERIFY(b): a Signature, a worn or an escrowed piece offers a give'; end if;
    if (public.hr_trait_pieces_view(v_u, 0)->>'give_left')::int <> (select r.day_max from public.hr_piece_give_rules() r) then
      raise exception 'VERIFY(b): give_left reads %', public.hr_trait_pieces_view(v_u, 0)->'give_left'; end if;
    update public.hr_flags set enabled = false where key = 'trait_pieces';
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    if public.hr_piece_give(0, v_p, v_o, 0, gen_random_uuid())->>'error' is distinct from 'pieces_dark' or public.hr_trait_pieces_view(v_u, 0) is not null then
      raise exception 'VERIFY(b): the dark give or section answered'; end if;
    update public.hr_flags set enabled = true where key = 'trait_pieces';

    -- (c) the refusals
    if public.hr_piece_give(0, v_p, v_u, 1, gen_random_uuid())->>'error' is distinct from 'bad_target'
       or public.hr_piece_give(0, v_q, v_o, 0, gen_random_uuid())->>'error' is distinct from 'unknown_piece'
       or public.hr_piece_give(0, v_sig, v_o, 0, gen_random_uuid())->>'error' is distinct from 'not_giftable'
       or public.hr_piece_give(0, v_worn, v_o, 0, gen_random_uuid())->>'error' is distinct from 'piece_worn'
       or public.hr_piece_give(0, v_esc, v_o, 0, gen_random_uuid())->>'error' is distinct from 'piece_escrowed'
       or public.hr_piece_give(0, v_p, v_x, 0, gen_random_uuid())->>'error' is distinct from 'not_shared'
       or public.hr_piece_give(0, v_p, v_o, 1, gen_random_uuid())->>'error' is distinct from 'not_shared'
       or public.hr_piece_give(0, v_twin, v_o, 0, gen_random_uuid())->>'error' is distinct from 'piece_twin' then
      raise exception 'VERIFY(c): a refusal answered otherwise'; end if;
    delete from public.friend_links where user_lo = least(v_u, v_o) and user_hi = greatest(v_u, v_o);
    -- refused by the verb; the section still names the seat (friendship is the client's friend list's to show: friend_links stays off
    -- the envelope, rule 11)
    if public.hr_piece_give(0, v_p, v_o, 0, gen_random_uuid())->>'error' is distinct from 'not_friend'
       or (select p->'give'->'to'->0->>'user' from jsonb_array_elements(public.hr_trait_pieces_view(v_u, 0)->'pieces') p where p->>'id' = v_p::text)
          is distinct from v_o::text then
      raise exception 'VERIFY(c): a give to a hero no longer a friend''s, or the section hid the seat by friendship'; end if;
    insert into public.friend_links (user_lo, user_hi) values (least(v_u, v_o), greatest(v_u, v_o));
    update public.trait_piece_seats set until_at = now() - interval '1 second' where user_id = v_u and piece_id = v_p;
    if public.hr_piece_give(0, v_p, v_o, 0, gen_random_uuid())->>'error' is distinct from 'give_expired' then
      raise exception 'VERIFY(c): a give past its 48 h answered otherwise'; end if;
    update public.trait_piece_seats set until_at = to_timestamp(v_drop / 1000.0) + interval '48 hours' where user_id = v_u and piece_id = v_p;
    -- carried over since the drop (hr_carry_over's own statement, 1144-carry-over.sql: base and item Level in place): offered to nobody, refused
    execute ins into v_carry using v_u, 0, v_base, 'rare', '[{"id": "first_rank", "rank": 1}]', null::text, v_hunt, v_ins, 8, v_drop;
    if (select count(*) from public.trait_piece_seats s where s.piece_id = v_carry and s.base = v_base and s.item_level = 60) <> 1 then
      raise exception 'VERIFY(c): the seat does not record the piece as it dropped: %', (select jsonb_agg(s) from public.trait_piece_seats s where s.piece_id = v_carry); end if;
    update public.trait_pieces set base = (select max(b.item_id) from public.hr_item_slots b where b.equip_slot = 'body' and b.item_id <> v_base), item_level = 80
     where id = v_carry;
    if (select p->'give' from jsonb_array_elements(public.hr_trait_pieces_view(v_u, 0)->'pieces') p where p->>'id' = v_carry::text) <> 'null'::jsonb
       or public.hr_piece_give(0, v_carry, v_o, 0, gen_random_uuid())->>'error' is distinct from 'piece_changed'
       or (select user_id from public.trait_pieces where id = v_carry) <> v_u then
      raise exception 'VERIFY(c): a piece carried over since the drop was offered or given (Security S-114 C-1)'; end if;
    if exists (select 1 from public.trait_piece_gifts g where g.from_user = v_u)
       or exists (select 1 from public.player_ledger l where l.user_id in (v_u, v_o) and l.kind = 'trait' and l.intent like 'piece_g%') then
      raise exception 'VERIFY(c): a refusal moved something'; end if;

    -- (d) the give
    select version into v_ver from public.player_state where user_id = v_u and slot = 0;
    v := public.hr_piece_give(0, v_p, v_o, 0, '000000c0-0000-4000-a000-000000125020');
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY(d): the give refused %', v->>'error'; end if;
    if (select user_id::text || ':' || found_slot || ':' || coalesce(worn_slot::text, '-') from public.trait_pieces where id = v_p) <> v_o::text || ':0:-'
       or exists (select 1 from public.trait_piece_seats where piece_id = v_p)
       or (select count(*) from public.trait_piece_gifts where piece_id = v_p and from_user = v_u and from_slot = 0 and to_user = v_o and to_slot = 0) <> 1 then
      raise exception 'VERIFY(d): the piece, its seats or its gift row read wrong'; end if;
    if (select count(*) from public.player_ledger where user_id = v_u and slot = 0 and kind = 'trait' and intent = 'piece_give:' || v_p
          and meta->>'piece' = v_p::text and meta->'to'->>'user' = v_o::text and gold is null) <> 1
       or (select count(*) from public.player_ledger where user_id = v_o and slot = 0 and kind = 'trait' and intent = 'piece_got:' || v_p
          and meta->>'piece' = v_p::text and meta->'from'->>'user' = v_u::text) <> 1 then
      raise exception 'VERIFY(d): the journal does not hold one row a side'; end if;
    if (select version from public.player_state where user_id = v_u and slot = 0) <> v_ver + 1
       or exists (select 1 from jsonb_array_elements(v->'pieces'->'pieces') p where p->>'id' = v_p::text) then
      raise exception 'VERIFY(d): the giver''s envelope still lists the piece, or its version did not move'; end if;
    v := (select p from jsonb_array_elements(public.hr_trait_pieces_view(v_o, 0)->'pieces') p where p->>'id' = v_p::text);
    if v->'given'->>'by' is distinct from public.hr_character_name(v_u, 0) or v->'give' <> 'null'::jsonb or (v->>'found_by')::int <> 0 then
      raise exception 'VERIFY(d): the receiver''s section reads %', v; end if;
    v := public.hr_piece_give(0, v_p, v_o, 0, '000000c0-0000-4000-a000-000000125020');
    if coalesce(v->>'replayed', '') <> 'true' or (select version from public.player_state where user_id = v_u and slot = 0) <> v_ver + 1
       or (select count(*) from public.trait_piece_gifts where from_user = v_u) <> 1 then
      raise exception 'VERIFY(d): a replayed give moved something (replayed %)', v->>'replayed'; end if;
    perform set_config('request.jwt.claim.sub', v_o::text, true);
    if public.hr_piece_give(0, v_p, v_u, 0, gen_random_uuid())->>'error' is distinct from 'piece_given' then
      raise exception 'VERIFY(d): a given piece was given again'; end if;
    -- the day fuse: two more gives land (from the finder's other hero, to either seat), the fourth is refused
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    for i in 1 .. 3 loop
      execute ins into v_q using v_u, 1, v_base, 'rare', '[{"id": "first_rank", "rank": 1}]', null::text, v_hunt, v_ins, 10 + i, v_drop2;
      v_more := v_more || v_q;
    end loop;
    if public.hr_piece_give(1, v_more[1], v_o, 0, gen_random_uuid())->>'ok' is distinct from 'true'
       or public.hr_piece_give(0, v_more[2], v_o, 1, gen_random_uuid())->>'ok' is distinct from 'true' then
      raise exception 'VERIFY(d): a second or third give of the day refused'; end if;
    if (public.hr_trait_pieces_view(v_u, 0)->>'give_left')::int <> 0 then raise exception 'VERIFY(d): give_left did not count down to 0'; end if;
    v := public.hr_piece_give(1, v_more[3], v_o, 0, gen_random_uuid());
    if v->>'error' is distinct from 'give_day_cap' or (v->>'given')::int <> 3
       or (select user_id from public.trait_pieces where id = v_more[3]) <> v_u then
      raise exception 'VERIFY(d): the fourth give of a day answered ok % error % given %', v->>'ok', v->>'error', v->>'given'; end if;
    raise exception using errcode = 'HRG50', message = 'piece-give §7 complete - rolling back';
  exception when sqlstate 'HRG50' then
    null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  -- (e) the bodies, the grants, nothing leaked, the switches as they were
  if position('PIECE-GIVE (1267-piece-give.sql)' in (select prosrc from pg_proc where oid = 'public.hr_trait_pieces_view(uuid,integer)'::regprocedure)) = 0 then
    raise exception 'VERIFY(e): the pieces section does not carry the give'; end if;
  if exists (select 1 from unnest(array['anon', 'service_role']) g(r) where has_function_privilege(g.r, 'public.hr_piece_give(integer,uuid,uuid,integer,uuid)', 'execute'))
     or not has_function_privilege('authenticated', 'public.hr_piece_give(integer,uuid,uuid,integer,uuid)', 'execute')
     or exists (select 1 from unnest(array['anon', 'authenticated', 'service_role']) g(r)
                 where has_function_privilege(g.r, 'public.hr_piece_give_rules()', 'execute')
                    or has_function_privilege(g.r, 'public.hr_piece_seats_note()', 'execute')
                    or has_function_privilege(g.r, 'public.hr_trait_pieces_view(uuid,integer)', 'execute')
                    or has_table_privilege(g.r, 'public.trait_piece_seats', 'select, insert, update, delete')
                    or has_table_privilege(g.r, 'public.trait_piece_gifts', 'select, insert, update, delete')) then
    raise exception 'VERIFY(e): the verb, a helper or a table is reachable by the wrong role'; end if;
  if exists (select 1 from pg_roles where rolname = 'hr_engine') and has_function_privilege('hr_engine', 'public.hr_piece_give(integer,uuid,uuid,integer,uuid)', 'execute') then
    raise exception 'VERIFY(e): the engine reaches a client verb'; end if;
  if not exists (select 1 from pg_class where oid = 'public.trait_piece_seats'::regclass and relrowsecurity)
     or not exists (select 1 from pg_class where oid = 'public.trait_piece_gifts'::regclass and relrowsecurity)
     or exists (select 1 from pg_policies where schemaname = 'public' and tablename in ('trait_piece_seats', 'trait_piece_gifts')) then
    raise exception 'VERIFY(e): a table without RLS, or with a policy'; end if;
  if not exists (select 1 from pg_trigger where tgrelid = 'public.trait_pieces'::regclass and tgname = 'hr_piece_seats_note' and tgenabled <> 'D') then
    raise exception 'VERIFY(e): the seats trigger is not armed'; end if;
  -- the settle never waits on a seat (LOCK ORDER): no seat key reaches a hero row, and the prune passes over a held row
  if exists (select 1 from pg_constraint where conrelid = 'public.trait_piece_seats'::regclass and contype = 'f' and confrelid = 'public.player_state'::regclass)
     or position('for update skip locked' in (select prosrc from pg_proc where oid = 'public.hr_piece_seats_note()'::regprocedure)) = 0 then
    raise exception 'VERIFY(e): a seat key-shares a hero row, or the prune waits on a held seat'; end if;
  if (select count(*) from public.hr_client_rpc_baseline where grantee = 'authenticated' and proname = 'hr_piece_give') <> 1 then
    raise exception 'VERIFY(e): the client surface does not name the verb'; end if;
  -- the Game Master's wall: the door never lets a walled account give, and a gift row naming one is refused
  if (to_regclass('public.hr_gm_wall_allow') is not null and exists (select 1 from public.hr_gm_wall_allow where rpc = 'hr_piece_give'))
     or (to_regprocedure('public.hr_gm_wall_guard()') is not null and not exists (select 1 from pg_trigger
          where tgrelid = 'public.trait_piece_gifts'::regclass and tgname = 'hr_gm_wall' and not tgisinternal)) then
    raise exception 'VERIFY(e): the Game Master''s wall lets a give through (the door''s list, or no row lock on trait_piece_gifts)'; end if;
  perform public.hr_assert_grant_hygiene(true);
  if exists (select 1 from public.player_state where user_id in (v_u, v_o, v_x)) or exists (select 1 from public.trait_pieces where user_id in (v_u, v_o, v_x))
     or exists (select 1 from public.trait_piece_seats where user_id in (v_u, v_o, v_x)) or exists (select 1 from public.trait_piece_gifts where from_user in (v_u, v_o, v_x))
     or exists (select 1 from public.player_ledger where user_id in (v_u, v_o, v_x)) or exists (select 1 from public.hunt_instances where id in (v_ins, v_alt)) then
    raise exception 'VERIFY(e): §7 LEAKED a probe row'; end if;
  if (select jsonb_object_agg(key, enabled) from public.hr_flags where key in ('trait_pieces', 'signatures', 'trait_drops')) is distinct from v_flags then
    raise exception 'VERIFY(e): a switch moved'; end if;
  raise notice 'piece-give: the seats are recorded at the drop, the give proves every rule under the locks, once ever, three a day, journalled both sides, replay-safe; all green';
end $$;
