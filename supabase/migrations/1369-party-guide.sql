-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1369-party-guide.sql — A PARTY HIRES ONE GUIDE FOR ITS NEXT HUNT, SHARE BY SHARE: A TRACKER FOR MORE RARES OR A
--   DRILLMASTER FOR MORE LEVEL XP (lane/trait-reroll, 2026-12-19; Tyler the same day: "We need gold sinks that are fun and give players a
--   real decision to make with their group."; 13-security-list.md S-132; the catalogue is 1367-group-sinks-catalogue.generated.sql).
--
-- STATUS: supabase/migration-notes/1369-party-guide.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name, after 1367. RESTATES THREE BODIES, each pinned in §0 to the image it was written over:
--   hr_trait_drops_of (1074's), hr_live_xp_max_pm (2027-03-22's), hr_hunt_instance_read (1157's). Applied as ONE transaction by the apply
--   tool; never begin/commit here. Ends with its §7 self-check.
--
-- ── THE SWITCH ───────────────────────────────────────────────────────────────
-- `party_guide` (this file's), read by both verbs and by the freeze. LIVE AT APPLY: inserted true (on conflict do nothing). Off, the verbs
--   answer not_open and no new hunt takes a guide along; a hunt already out with one keeps him, so a flip never changes a hunt half way.
--
-- ── THE RULE ─────────────────────────────────────────────────────────────────
-- WHAT. A party of hr_guide_terms.party_min heroes or more, with nobody out hunting, hires ONE guide. The first share bought names him, so
--   the party has to agree; every later share is his, up to `shares`, and any member may buy any of them from their own purse. Each share
--   gives every hero of the party the guide's row (hr_guides): luck_pm on the Rare roll, or xp_pm on each kill's Level XP. Each share is
--   dearer than the one before (hr_guide_fee at the party's highest hero Level). Gold is burned at the press; nothing is ever given back.
-- WHEN. The party's next hunt on a ground that rolls Rares (hr_piece_grounds, max_rank 1 or more; a hall, a tower or a training ground takes
--   no guide and spends none). The first hero to walk in starts his clock (party_guides.started_at); each session of the party that opens
--   within grace_min of it takes him along, so a hunt that ends in its first minutes does not lose him, and so does one that joins a hunt
--   he is out on. A session FREEZES what it took (hunt_guides), so every window of it plays the same numbers however the settles cut it,
--   viewed or with the browser closed. Past the grace he is gone, and the party may hire again once nobody is out.
-- THE CEILING. The Tracker's luck joins the hearth flame's and the two never pass luck_max_pm, the flame's own ceiling: the pity bound the
--   settle checks (hr_piece_grounds.pity_step_*) assumes it. The Drillmaster's joins the live event windows, after their own cap; the
--   settle's Level XP bound (hr_live_xp_max_pm) counts him, so an honest hunt is never refused and a forged one still is.
--
-- ── THE CONTRACT ─────────────────────────────────────────────────────────────
-- INTERNAL (owner only): hr_guide_quote_of(user, slot) -> { ok, party, size, why, state none | waiting | out, guide, shares, share_max, fee,
--   guides [{ guide, luck_pm, xp_pm }], paid [{ name, n }] } · hr_guide_freeze() trigger · hr_hunt_xp_windows(session, user, ground, from, to).
--   why: no_party · small_party · party_hunting · guide_full, or null when a share may be bought.
-- hr_guide_quote(p_slot int) -> jsonb   authenticated, read-only but its rate counter (60 a minute an account). || { at, version }.
--   Refusals: not_signed_in · not_open · bad_slot · rate_limited · no_character.
-- hr_guide_hire(p_slot int, p_guide text, p_fee bigint, p_idem uuid) -> jsonb   authenticated, MONEY. p_fee is the share's fee the player
--   was shown: another (a friend bought it first, a hero leveled) is quote_changed and moves nothing. Refusals: the read's, and bad_idem ·
--   bad_guide · bad_quote · intent_in_flight / intent_mismatch · no_party · small_party · party_hunting · guide_locked (another guide is
--   hired) · guide_full · quote_changed · insufficient_gold and hr_apply's own. Ok: hr_apply's envelope (rule 11) || { guide: the fresh quote }.
-- JOURNAL: one player_ledger row a share, through hr_apply: kind shop, intent party_guide:<party>:<guide>, gold -fee, meta { reason, party,
--   guide, share, level, fee }.
--
-- ── CONCURRENCY / IDEMPOTENCY ────────────────────────────────────────────────
-- LOCK ORDER: the party row (for update) -> the hero (hr_hunt_lock) -> the party_guides row -> the purse (hr_apply): the house's (Leave, Start
--   and hr_hunt_enter_for all take party -> hero). Start and Enter hold the party row while the freeze writes, so a share and a walk-in
--   never cross: a share is in before the hunt or refused party_hunting. Two heroes' presses meet at the party row; the second sees the
--   next share's fee and is refused quote_changed.
-- The key: hr_intent_replay before the gate and again under the locks; hr_apply claims it on party_guide:<party>:<guide>. The share and the
--   payment are ONE subtransaction.
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────
-- Two authenticated verbs naming a slot, a guide and a gold figure. The figure only refuses. Gold crosses to nobody: it is destroyed. What
--   it buys is a frozen, capped permille on rolls the engine already makes and the settle already bounds. A member can pay and then be
--   kicked, or the party can close before it hunts: the gold is gone, and the confirm says so. Names shown are the party's own members'.
--   A Rare sells to the Store for about 1 to 1.4 hours of wage (hr_piece_store_bid) and lands once in about 15 hunted hours a hero: five
--   heroes on a 14 hour day find about one more with four shares (8.1 hours of wage), so the Tracker never pays for himself in Store gold.
--   ON THE PRE-EA SECURITY LIST (S-132).
--
-- ── COST ─────────────────────────────────────────────────────────────────────
-- A hunt start: one primary-key read of party_guides (none: a solo session's instance is its own id) and one row when a guide goes. A settle:
--   one primary-key read of hunt_guides in each of three functions it already calls. No write a settle, no ledger row.
-- EDGE: none (the engine reads luck_pm and live_xp as it does now). CLIENT: src/session/party-guide.js, src/shell/windows/party-guide.js.
-- REVERSIBLE: restate the three bodies from the images §0 pins, drop the trigger, the four functions, the three tables, their baseline rows and
--   the switch row.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PINS: each body the image this file was written over, or this file's own (a second apply) ──
do $mig$
declare r record; v_src text;
begin
  if to_regclass('public.hr_guides') is null or to_regclass('public.hr_guide_terms') is null or to_regprocedure('public.hr_guide_fee(integer,integer)') is null then
    raise exception 'PRECONDITION: the catalogue first (1367-group-sinks-catalogue.generated.sql)'; end if;
  if to_regclass('public.hunt_parties') is null or to_regclass('public.hunt_party_members') is null or to_regclass('public.hunt_flame') is null
     or to_regclass('public.hr_piece_grounds') is null or to_regprocedure('public.hr_hunt_party_of(uuid,integer)') is null
     or to_regprocedure('public.hr_party_nudge(uuid,integer)') is null or to_regprocedure('public.hr_character_name(uuid,integer)') is null
     or to_regprocedure('public.hr_level_of(uuid,integer)') is null then
    raise exception 'PRECONDITION: the party and the flame first (2026-10-28-party-flow.sql, 1074-inner-flame-luck.sql)'; end if;
  for r in select * from (values
    ('public.hr_trait_drops_of(uuid,integer)', 'e1e3d92618386f4980a31340f46c0875'),
    ('public.hr_live_xp_max_pm(uuid,text,timestamp with time zone,timestamp with time zone)', 'bc788966791c46558e08adf1fcf3aebe'),
    ('public.hr_hunt_instance_read(uuid,integer)', '6c0db62db6c1f33b7849334815997fe5')) p(sig, pre) loop
    v_src := (select replace(prosrc, chr(13), '') from pg_proc where oid = to_regprocedure(r.sig));
    if v_src is null then raise exception 'PIN: % is missing', r.sig; end if;
    if md5(v_src) is distinct from r.pre and position('PARTY-GUIDE (1369-party-guide.sql)' in v_src) = 0 then
      raise exception 'PIN: % is neither the image this file was written over (%) nor its own: md5 % - another file moved it; re-derive', r.sig, r.pre, md5(v_src); end if;
  end loop;
end $mig$;

-- ── §1 THE SWITCH AND THE TABLES ─────────────────────────────────────────────
insert into public.hr_flags (key, enabled, note) values
  ('party_guide', true, '1369-party-guide.sql: the party guide (hr_guide_quote, hr_guide_hire, the hunt''s freeze). LIVE AT APPLY. Off holds the verbs at not_open and no new hunt takes a guide; one already out keeps him.')
  on conflict (key) do nothing;

create table if not exists public.party_guides (
  party_id   uuid primary key references public.hunt_parties (id) on delete cascade,
  guide      text not null references public.hr_guides (guide) on update cascade,
  shares     int not null check (shares between 1 and 20),
  hired_at   timestamptz not null default now(),
  started_at timestamptz
);
-- who paid, a hero a row and never an id inside a json: an account's deletion takes its own rows and the party keeps the shares it bought
create table if not exists public.party_guide_shares (
  party_id   uuid not null references public.party_guides (party_id) on delete cascade,
  user_id    uuid not null references auth.users (id) on delete cascade,
  slot       int not null,
  n          int not null check (n >= 1),
  primary key (party_id, user_id, slot)
);
create index if not exists party_guide_shares_user on public.party_guide_shares (user_id);
create table if not exists public.hunt_guides (
  session_id uuid primary key references public.hunt_sessions (id) on delete cascade,
  user_id    uuid not null references auth.users (id) on delete cascade,
  guide      text not null,
  shares     int not null check (shares >= 1),
  luck_pm    int not null check (luck_pm >= 0),
  xp_pm      int not null check (xp_pm >= 0)
);
create index if not exists hunt_guides_user on public.hunt_guides (user_id);
alter table public.party_guides enable row level security;
alter table public.party_guide_shares enable row level security;
alter table public.hunt_guides enable row level security;
revoke all on table public.party_guides from public, anon, authenticated, service_role;
revoke all on table public.party_guide_shares from public, anon, authenticated, service_role;
revoke all on table public.hunt_guides from public, anon, authenticated, service_role;
comment on table public.party_guides is '1369-party-guide.sql: the guide a party hired: who, how many shares, and when he set out (null: waiting for the next hunt). Server only.';
comment on table public.party_guide_shares is '1369-party-guide.sql: the shares each hero paid of its party''s guide. Server only.';
comment on table public.hunt_guides is '1369-party-guide.sql: what a hunt session''s guide gives it, frozen as it began. Server only.';

-- WHAT AN ACCOUNT'S DELETION AND EXPORT DO WITH THEM (1322-account-privacy.sql: an unlisted uuid column stops every deletion)
insert into public.hr_account_data_map (tbl, col, purge, export, also, redact, why) values
  ('party_guides', 'party_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('party_guide_shares', 'party_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('party_guide_shares', 'user_id', 'fk', 'own', '{}', '{}', 'The guide shares they paid for. Go with the account by its foreign key. The party keeps the guide.'),
  ('hunt_guides', 'session_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('hunt_guides', 'user_id', 'fk', 'own', '{}', '{}', 'The guide on a hunt of theirs. Goes with the account by its foreign key.')
  on conflict (tbl, col) do update set purge = excluded.purge, export = excluded.export, also = excluded.also, redact = excluded.redact, why = excluded.why;

-- ── §2 THE FREEZE (a trigger beside the flame's) ─────────────────────────────
create or replace function public.hr_guide_freeze()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_g text; v_n int;
begin
  -- PARTY-GUIDE (1369-party-guide.sql): a party's session on a ground that rolls Rares takes the party's guide along, at what he gives now.
  -- A solo session's instance is its own id: no party, one read, nothing written.
  if new.instance_id is null or new.instance_id = new.id or not public.hr_flag_on('party_guide') then return null; end if;
  if not exists (select 1 from public.hr_piece_grounds g where g.hunt_id = new.hunt_id and g.max_rank >= 1) then return null; end if;
  update public.party_guides p set started_at = coalesce(p.started_at, new.entered_at)
   where p.party_id = new.instance_id
     and (p.started_at is null or new.entered_at <= p.started_at + make_interval(mins => (select t.grace_min from public.hr_guide_terms t where t.id)))
   returning p.guide, p.shares into v_g, v_n;
  -- a hero who joins a hunt he is already out on
  if v_g is null then
    select g.guide, g.shares into v_g, v_n from public.hunt_sessions s join public.hunt_guides g on g.session_id = s.id
     where s.instance_id = new.instance_id and s.ended_at is null and s.id <> new.id order by s.entered_at, s.id limit 1;
  end if;
  if v_g is null then return null; end if;
  insert into public.hunt_guides (session_id, user_id, guide, shares, luck_pm, xp_pm)
    select new.id, new.user_id, r.guide, v_n, r.luck_pm * v_n, r.xp_pm * v_n from public.hr_guides r where r.guide = v_g
    on conflict (session_id) do nothing;
  return null;
end $fn$;
drop trigger if exists hr_guide_freeze on public.hunt_sessions;
create trigger hr_guide_freeze after insert on public.hunt_sessions for each row execute function public.hr_guide_freeze();

-- ── §3 WHAT THE SETTLE READS: the luck, the Level XP windows and their bound ──
create or replace function public.hr_hunt_xp_windows(p_session uuid, p_user uuid, p_ground text, p_from timestamptz, p_to timestamptz)
returns jsonb language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
declare v_w jsonb := public.hr_live_xp_windows(p_user, p_ground, p_from, p_to); v_x int; v_out jsonb := '[]'::jsonb; w jsonb; v_at bigint; v_end bigint;
begin
  -- PARTY-GUIDE (1369-party-guide.sql): a session's Level XP windows: the live events', and its Drillmaster's permille added over the whole
  -- span, the gaps between events included. No Drillmaster: the events' own windows, untouched.
  select g.xp_pm into v_x from public.hunt_guides g where g.session_id = p_session;
  if coalesce(v_x, 0) = 0 or p_from is null or p_to is null or p_to <= p_from then return v_w; end if;
  v_at := floor(extract(epoch from p_from) * 1000)::bigint;
  v_end := floor(extract(epoch from p_to) * 1000)::bigint;
  for w in select value from jsonb_array_elements(v_w) order by (value->>0)::bigint loop
    if (w->>0)::bigint > v_at then v_out := v_out || jsonb_build_array(jsonb_build_array(v_at, (w->>0)::bigint, 1000 + v_x)); end if;
    v_out := v_out || jsonb_build_array(jsonb_build_array((w->>0)::bigint, (w->>1)::bigint, (w->>2)::int + v_x));
    v_at := greatest(v_at, (w->>1)::bigint);
  end loop;
  if v_end > v_at then v_out := v_out || jsonb_build_array(jsonb_build_array(v_at, v_end, 1000 + v_x)); end if;
  return v_out;
end $fn$;

create or replace function public.hr_live_xp_max_pm(p_user uuid, p_ground text, p_from timestamp with time zone, p_to timestamp with time zone)
returns integer language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
begin
  -- PARTY-GUIDE (1369-party-guide.sql): RESTATED WHOLE. The most a kill's Level XP may be multiplied by over this window: the largest live
  -- event dial, and the largest Drillmaster any of the account's sessions on this ground took that was not over before the window.
  return greatest(1000, coalesce((select max((w->>2)::int) from jsonb_array_elements(public.hr_live_xp_windows(p_user, p_ground, p_from, p_to)) w), 1000))
       + coalesce((select max(g.xp_pm) from public.hunt_guides g join public.hunt_sessions s on s.id = g.session_id
                    where g.user_id = p_user and s.hunt_id = p_ground and (s.ended_at is null or s.ended_at >= p_from)), 0);
end $fn$;

CREATE OR REPLACE FUNCTION public.hr_trait_drops_of(p_user uuid, p_slot integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare v_l int; v_g int;
begin
  -- TRAIT-PIECES (1071-trait-pieces.sql): what the roller reads for this hero at the window's start: its pity by rarity (hero_pity, 0 for
  -- none) and its company's flame luck (21 section 1.2: after depth, before pity). null while trait_drops is off.
  -- INNER-FLAME (1074-inner-flame-luck.sql): the luck is the one its open hunt session froze when it began (hunt_flame), so every window
  -- of one hunt rolls at the same luck however the settles cut it; 0 while inner_flame is off or the hunt began dark.
  -- PARTY-GUIDE (1369-party-guide.sql): RESTATED WHOLE. Its party's Tracker, frozen the same way (hunt_guides), adds his luck to the flame's;
  -- the two never pass the flame's own ceiling (hr_guide_terms.luck_max_pm), which the settle's pity bound assumes.
  if not public.hr_flag_on('trait_drops') then return null; end if;
  if public.hr_flag_on('inner_flame') then
    select f.luck_pm into v_l from public.hunt_sessions s join public.hunt_flame f on f.session_id = s.id
     where s.user_id = p_user and s.slot = p_slot and s.ended_at is null order by s.hunt_from desc limit 1;
  end if;
  select g.luck_pm into v_g from public.hunt_sessions s join public.hunt_guides g on g.session_id = s.id
   where s.user_id = p_user and s.slot = p_slot and s.ended_at is null order by s.hunt_from desc limit 1;
  if coalesce(v_g, 0) > 0 then v_l := least(coalesce(v_l, 0) + v_g, greatest(coalesce(v_l, 0), (select t.luck_max_pm from public.hr_guide_terms t where t.id))); end if;
  return jsonb_build_object(
    'pity', jsonb_build_object(
      'rare', coalesce((select misses from public.hero_pity where user_id = p_user and slot = p_slot and rarity = 'rare'), 0),
      'very_rare', coalesce((select misses from public.hero_pity where user_id = p_user and slot = p_slot and rarity = 'very_rare'), 0)),
    'luck_pm', coalesce(v_l, 0));
end $function$;

CREATE OR REPLACE FUNCTION public.hr_hunt_instance_read(p_user uuid, p_slot integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  v_role text;
  v_s    public.hunt_sessions%rowtype;
  v_i    public.hunt_instances%rowtype;
begin
  -- PARTY-LEADER (2026-11-01-party-leader-density.sql): each member says whether it leads the instance's party.
  -- DENSITY-BOUNDS (2026-11-16-hunt-density-bounds.sql): every member plays the density frozen on the instance
  -- (its options.density overlaid), the one the settle bounds count; NULL (opened before the freeze) = as stored.
  -- SETTLE-COST (2027-02-02-settle-cost.sql): each member's `state` is its ENGINE INPUTS (hr_hunt_member_state),
  -- never its whole envelope: the engine reads eleven fields of it, and nine envelopes a settle were its cost.
  -- RETIRE-TIER-CHAIN (1072-retire-tier-chain.sql): no tier and no scale; off the Danger scale a member plays the ground's rows as written.
  -- TARGET-KIND (2027-04-22-target-kind.sql): RESTATED WHOLE (the two splices below folded in). Each member's options carry its own
  -- First target on this ground (options.target_kind, hunt-spawn.js heroSetup), read afresh every settle, never frozen.
  -- SESSION-MODES (2027-04-23-session-modes.sql): the instance carries the session mode the server froze at its start (session_mode),
  -- the engine's only source of it (hunt-settle.js; none, or one it has no row for, and it proposes nothing).
  -- TOWER-CLIMB (2027-04-24-tower-climb.sql): the instance carries the Burning Tower's floor whose room stands or stands next (tower_floor:
  -- hr_tower_floor_of, the server's own record), the engine's only source of it; null on every other ground.
  -- LEVER-HORIZON (1005-lever-horizon.sql): RESTATED WHOLE. The First target is the member read's (the window's setup, held past a
  -- lever inside the seed horizon), still only a kind the ground fields; its key is dropped from the session, which is byte-identical.
  -- TRAIT-PIECES (1071-trait-pieces.sql): RESTATED WHOLE (1053-lever-gates.sql's body and 1056-danger-scale.sql's splice folded in). Each
  -- member carries the pieces it wears (worn_traits, worn_signature) and what its Trait roll reads (drops); the instance whether the roll
  -- is on (trait_drops). Each is null or false while its switch is off, so the engine plays and rolls exactly what it always did.
  -- PERSONAL-LOOT (1076-personal-loot.sql): RESTATED WHOLE (1071's body with 1074-inner-flame-luck.sql's splice folded in). The instance
  -- carries its own loot rule (personal_loot: hunt_instances.personal_loot, frozen from the switch when its hunt began on its ground by the
  -- trigger hr_hunt_loot_freeze), the engine's only source of it (hunt-settle.js); false while the switch is off: every kill rolls as before.
  -- WORN-IMBUES (1077-worn-imbues.sql): RESTATED WHOLE (1076's body). Each member carries the imbuements it wears (worn_imbues:
  -- hr_worn_imbues_of, the server's own hero_worn_imbue rows on a worn piece, msLeft at its session's settled_to); the engine plays each
  -- to settled_to + msLeft, one instant on both doors. Null while the switch imbuements is off: the engine plays none, as before.
  -- SIGNATURE-DROPS (1157-signature-drops.sql): RESTATED WHOLE (1077's body with 1117-boss-room-risk.sql's splice folded in). The instance
  -- carries whether its kills roll Signatures (signature_drops: the switch signatures); false while it is off, so the engine rolls none.
  -- PARTY-GUIDE (1369-party-guide.sql): RESTATED WHOLE (1157's body). A member's Level XP windows are its session's (hr_hunt_xp_windows): the
  -- live events', and its party's Drillmaster's beside them.
  v_role := coalesce(nullif(current_setting('role', true), 'none'), session_user);
  if v_role in ('anon', 'authenticated', 'service_role') then
    raise exception 'hr_hunt_instance_read: not callable by %', v_role using errcode = '42501';
  end if;
  if p_user is null or p_slot is null then return null; end if;
  select * into v_s from public.hunt_sessions h where h.user_id = p_user and h.slot = p_slot and h.ended_at is null;
  if not found then return jsonb_build_object('open', false); end if;
  select * into v_i from public.hunt_instances i where i.id = v_s.instance_id;
  if not found then return jsonb_build_object('open', false); end if;
  return jsonb_build_object(
    'open', true,
    'instance', jsonb_build_object(
      'id', v_i.id, 'hunt', v_i.hunt_id, 'kind', v_i.kind, 'world', v_i.world, 'world_swing', v_i.world_swing,
      'density', v_i.density,
      'session_mode', v_i.session_mode,
      'tower_floor', public.hr_tower_floor_of(v_i.id),
      -- PARTY-HOLD (2026-12-08-party-hold.sql): the seat whose tank holds every lap (hunt_parties.hold_seat), null = take turns.
      'hold_seat', (select public.hr_party_hold_played(p, v_i.settled_to) from public.hunt_parties p where p.id = v_i.id and p.closed_at is null),
      -- DEPLOY-NO-FORFEIT (2026-12-11-hunt-deploy-no-forfeit.sql): the catalogue's world shape; an engine of another proposes nothing.
      'world_shape', (select jsonb_build_object('v', w.version, 's', w.shape) from public.hr_hunt_world_shape w where w.id),
      'settled_to_ms', ceil(extract(epoch from v_i.settled_to) * 1000)::bigint,
      'next_swing_at_ms', ceil(extract(epoch from v_i.next_swing_at) * 1000)::bigint,
      'enabled', coalesce((select c.enabled from public.hr_hunt_config c where c.id), false),
      -- TRAIT-PIECES (1071-trait-pieces.sql): whether this window's kills roll Traits (the switch trait_drops; hunt-settle.js traitDropsOf).
      'trait_drops', public.hr_flag_on('trait_drops'),
      -- SIGNATURE-DROPS (1157-signature-drops.sql): whether this window's kills roll Signatures (the switch signatures; hunt-settle.js
      -- signatureDropsOf).
      'signature_drops', public.hr_flag_on('signatures'),
      -- INNER-FLAME (1074-inner-flame-luck.sql): the Remains items the company fires burn (hr_flame_fuel), null while the switch inner_flame
      -- is off (hunt-settle.js flameDropsOf): the edge names each one a hero picks up only then, and only these. TRADE-SPARE (lane/sig-flame,
      -- the Coordinator's playtest: Keep full burned the Bones a rune job needs): a Remains a trade recipe makes things from (hr_trade_recipes
      -- inputs: Bones, Big Bones, Grave Dust) never goes on the fire by the stoke rule; the Hearth's Burn (hr_flame_burn) still takes it by hand.
      'flame', case when public.hr_flag_on('inner_flame') then (select coalesce(jsonb_agg(f.item_id order by f.item_id), '[]'::jsonb) from public.hr_flame_fuel f
                                                                where not exists (select 1 from public.hr_trade_recipes r where r.inputs ? f.item_id)) end,
      -- PERSONAL-LOOT (1076-personal-loot.sql): whether this instance's kills roll personal loot (its frozen rule; hunt-settle.js personalLoot).
      'personal_loot', v_i.personal_loot,
      -- THE INSTANCE'S KEYED SEED SECRET (hunt-seed.js): reachable by the engine only.
      'secret', public.hr_seed(null, 0, 'hunt:' || v_i.id::text)::text),
    'members', coalesce((select jsonb_agg(jsonb_build_object(
                 'user', h.user_id, 'slot', h.slot, 'seat', h.seat, 'unit_id', h.unit_id,
                 -- LEAVE-TOGETHER (2026-12-18-party-leave-together.sql): the member's own box (combat-sim.js cascadeFrom).
                 'leave_together', public.hr_party_leave_together_of(h.user_id, h.slot, v_i.id),
                 -- KICKED: still hunting in its party's instance but no longer seated in that party: only the leader's
                 -- hr_hunt_party_kick does that (Leave party and Disband refuse while hunting, the sweep skips
                 -- hunters). Its end sends nobody home (Coordinator ruling 2026-10-23).
                 'kicked', exists (select 1 from public.hunt_parties p where p.id = v_i.id)
                           and not exists (select 1 from public.hunt_party_members pm
                                            where pm.party_id = v_i.id and pm.user_id = h.user_id and pm.slot = h.slot),
                 -- THE PARTY LEADER (hunt_parties.leader_*; a party instance's id is its party's): its density sets the pull.
                 'leads', exists (select 1 from public.hunt_parties p where p.id = v_i.id and p.closed_at is null
                                    and p.leader_user = h.user_id and p.leader_slot = h.slot),
                 'session', case when v_i.density is null then mr.r
                                 else jsonb_set(mr.r, '{options}', coalesce(mr.r->'options', '{}'::jsonb) || jsonb_build_object('density', v_i.density)
                                   -- DANGER-SCALE (1056-danger-scale.sql): the stance and start step the instance froze, null on a tier hunt (overlaid last)
                                   -- BOSS-ROOM-RISK (1117-boss-room-risk.sql): a boss room's frozen Risk, its step null
                                   || jsonb_build_object('risk', coalesce(v_i.risk, v_i.room_risk), 'danger', v_i.danger)) end,
                 -- LIVE-EVENTS (2027-03-22-live-events.sql): the member's own Level XP windows from the instance's clock to an hour past now
                 -- (hr_live_xp_windows: its switches, its ground, summed and capped); [] when none, so the engine sets no hook.
                 'live_xp', public.hr_hunt_xp_windows(h.id, h.user_id, v_i.hunt_id, v_i.settled_to, now() + interval '1 hour'),
                 -- BOSS-DAILY (2027-04-25-boss-daily.sql): in a keyed hall, whether this hero's daily prize is still to take today
                 -- (hr_boss_prize_left: no player_boss_loot_day row of today's); null on every other hunt. The engine rolls only on true.
                 'prize_left', public.hr_boss_prize_left(h.user_id, h.slot, v_i.hunt_id),
                 -- ...and whether that roll is this hero's FIRST on the boss, ever (hr_boss_prize_first): the engine makes it a sure one.
                 'prize_first', public.hr_boss_prize_first(h.user_id, h.slot, v_i.hunt_id),
                 -- TRAIT-PIECES (1071-trait-pieces.sql): the Traits of the pieces this hero wears ([{ id, rank }]) and the Signature of the first
                 -- one it put on, the server's own rows only; and what its Trait roll reads at this window's start (pity, luck). Null while dark.
                 'worn_traits', public.hr_worn_traits_of(h.user_id, h.slot),
                 'worn_signature', public.hr_worn_signature_of(h.user_id, h.slot),
                 -- WORN-IMBUES (1077-worn-imbues.sql): the imbuements this hero wears ([{ id, band, msLeft }], hr_worn_imbues_of). Null while dark.
                 'worn_imbues', public.hr_worn_imbues_of(h.user_id, h.slot),
                 'drops', public.hr_trait_drops_of(h.user_id, h.slot),
                 'state', public.hr_hunt_member_state(h.user_id, h.slot))
                 order by h.user_id, h.slot)
               from public.hunt_sessions h cross join lateral (select public.hr_hunt_member_read(h) as r0 offset 0) m0
               -- TARGET-KIND: the member's OWN First target on this ground (LEVER-HORIZON: the window's, from the member read), only a kind
               -- the catalogue holds there; none, no key. Any options.target_kind is dropped first (hr_action_set_options refuses the key;
               -- this read does not lean on that alone), and so is the member read's own target_kind key.
               cross join lateral (select jsonb_set(m0.r0 - 'target_kind', '{options}', (coalesce(m0.r0->'options', '{}'::jsonb) - 'target_kind') || coalesce(
                   (select jsonb_build_object('target_kind', g.monster_id) from public.hr_hunt_ground_spawns g
                     where g.hunt_id = v_i.hunt_id and g.monster_id = m0.r0->>'target_kind'), '{}'::jsonb)) as r offset 0) mr
              where h.instance_id = v_i.id and h.ended_at is null), '[]'::jsonb),
    'now_ms', floor(extract(epoch from now()) * 1000)::bigint);
end $function$;

do $mig$
declare v_sig text;
begin
  foreach v_sig in array array['public.hr_guide_freeze()', 'public.hr_hunt_xp_windows(uuid,uuid,text,timestamp with time zone,timestamp with time zone)',
                               'public.hr_live_xp_max_pm(uuid,text,timestamp with time zone,timestamp with time zone)', 'public.hr_trait_drops_of(uuid,integer)'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_sig);
  end loop;
end $mig$;

-- ── §4 THE RULE AND THE READ ─────────────────────────────────────────────────
create or replace function public.hr_guide_quote_of(p_user uuid, p_slot int)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$
declare
  v_pid uuid := public.hr_hunt_party_of(p_user, p_slot); t public.hr_guide_terms%rowtype; v_p public.party_guides%rowtype;
  v_size int := 0; v_lv int; v_out boolean := false; v_g text; v_n int := 0; v_state text := 'none'; v_why text; v_paid jsonb := '[]'::jsonb;
begin
  -- PARTY-GUIDE (1369-party-guide.sql): the one statement of a party's guide, for the read and the press: who is hired, for how many shares,
  -- what the next one costs, and why none can be bought now. A guide past his grace is gone: the next share hires afresh.
  select * into t from public.hr_guide_terms where id;
  if v_pid is not null then
    select count(*)::int, max(public.hr_level_of(m.user_id, m.slot)) into v_size, v_lv from public.hunt_party_members m where m.party_id = v_pid;
    v_out := exists (select 1 from public.hunt_sessions s where s.instance_id = v_pid and s.ended_at is null);
    if v_out then
      select g.guide, g.shares into v_g, v_n from public.hunt_sessions s join public.hunt_guides g on g.session_id = s.id
       where s.instance_id = v_pid and s.ended_at is null order by s.entered_at, s.id limit 1;
      if v_g is not null then v_state := 'out'; end if;
    end if;
    select * into v_p from public.party_guides g where g.party_id = v_pid;
    if v_g is null and v_p.party_id is not null and (v_p.started_at is null or now() <= v_p.started_at + make_interval(mins => t.grace_min)) then
      v_state := 'waiting'; v_g := v_p.guide; v_n := v_p.shares;
    end if;
    if v_g is not null and v_p.guide = v_g then
      select coalesce(jsonb_agg(jsonb_build_object('name', public.hr_character_name(m.user_id, m.slot), 'n', x.n) order by m.seat), '[]'::jsonb) into v_paid
        from public.hunt_party_members m join public.party_guide_shares x on x.party_id = m.party_id and x.user_id = m.user_id and x.slot = m.slot where m.party_id = v_pid;
    end if;
  end if;
  v_n := coalesce(v_n, 0);
  v_why := case when v_pid is null then 'no_party' when v_out then 'party_hunting' when v_size < t.party_min then 'small_party' when v_n >= t.shares then 'guide_full' end;
  return jsonb_build_object('ok', true, 'party', v_pid, 'size', v_size, 'why', v_why, 'state', v_state, 'guide', v_g, 'shares', v_n, 'share_max', t.shares,
    'fee', case when v_pid is not null then public.hr_guide_fee(v_lv, v_n + 1) end, 'level', v_lv,
    'guides', (select jsonb_agg(jsonb_build_object('guide', r.guide, 'luck_pm', r.luck_pm, 'xp_pm', r.xp_pm) order by r.n) from public.hr_guides r), 'paid', v_paid);
end $fn$;
revoke all on function public.hr_guide_quote_of(uuid, integer) from public, anon, authenticated, service_role;

create or replace function public.hr_guide_quote(p_slot int)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare c_limit constant int := 60; v_uid uuid := auth.uid(); v_ver bigint;
begin
  -- PARTY-GUIDE (1369-party-guide.sql §4): the caller's own hero's party's guide; writes only its rate counter.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  perform public.hr_access_check();
  if not public.hr_flag_on('party_guide') then return jsonb_build_object('ok', false, 'error', 'not_open'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return jsonb_build_object('ok', false, 'error', 'bad_slot'); end if;
  if not public.hr_rate_ok(v_uid, 'guide_quote', c_limit, interval '1 minute') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  select ps.version into v_ver from public.player_state ps where ps.user_id = v_uid and ps.slot = p_slot;
  if not found then return jsonb_build_object('ok', false, 'error', 'no_character'); end if;
  return public.hr_guide_quote_of(v_uid, p_slot) || jsonb_build_object('at', now(), 'version', v_ver);
end $fn$;

-- ── §5 THE PRESS ─────────────────────────────────────────────────────────────
create or replace function public.hr_guide_hire(p_slot int, p_guide text, p_fee bigint, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  c_verb constant text := 'party_guide';
  v_uid uuid := auth.uid(); v_r jsonb; v_verb text; v_pid uuid; v_p public.hunt_parties%rowtype; v_st public.player_state%rowtype; v_q jsonb; v_fee bigint;
  v_a jsonb; v_m record;
begin
  -- PARTY-GUIDE (1369-party-guide.sql §5): ONE SHARE of the party's guide, paid by hero p_slot's account. Contract: this file's header.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not public.hr_flag_on('party_guide') then return jsonb_build_object('ok', false, 'error', 'not_open'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_guide is null or not exists (select 1 from public.hr_guides g where g.guide = p_guide) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_guide')); end if;
  if p_fee is null or p_fee < 0 or p_fee > 1000000000000 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_quote')); end if;
  v_pid := public.hr_hunt_party_of(v_uid, p_slot);
  v_verb := 'party_guide:' || coalesce(v_pid::text, '-') || ':' || p_guide;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then
    if coalesce(v_r->>'ok', 'false') = 'true' then return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true, 'guide', public.hr_guide_quote_of(v_uid, p_slot)); end if;
    return public.hr_note_rejection(c_verb, p_slot, v_r || jsonb_build_object('replayed', true));
  end if;
  if not public.hr_rpc_gate('party') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if v_pid is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_party')); end if;
  -- THE PARTY, then THE HERO (the house's order), and the seat read again under them
  select * into v_p from public.hunt_parties where id = v_pid for update;
  perform public.hr_hunt_lock(v_uid, p_slot);
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then
    if coalesce(v_r->>'ok', 'false') = 'true' then return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true, 'guide', public.hr_guide_quote_of(v_uid, p_slot)); end if;
    return public.hr_note_rejection(c_verb, p_slot, v_r || jsonb_build_object('replayed', true));
  end if;
  select * into v_st from public.player_state where user_id = v_uid and slot = p_slot;
  if not found then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  if v_p.closed_at is not null or public.hr_hunt_party_of(v_uid, p_slot) is distinct from v_pid then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_party')); end if;
  perform 1 from public.party_guides where party_id = v_pid for update;
  -- THE SHARE AND ITS PRICE ARE THE SERVER'S, HERE: what the player saw is compared and never used
  v_q := public.hr_guide_quote_of(v_uid, p_slot);
  if v_q->>'why' is not null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', v_q->>'why', 'quote', v_q)); end if;
  if v_q->>'state' = 'waiting' and v_q->>'guide' <> p_guide then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'guide_locked', 'quote', v_q)); end if;
  v_fee := (v_q->>'fee')::bigint;
  -- FAIL CLOSED: a fee the server cannot state, or of nothing, hires nobody
  if v_fee is null or v_fee < 1 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_quote')); end if;
  if v_fee is distinct from p_fee then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'quote_changed', 'fee', v_fee, 'quote', v_q)); end if;
  begin
    if v_q->>'state' = 'waiting' then
      update public.party_guides g set shares = g.shares + 1 where g.party_id = v_pid;
    else
      insert into public.party_guides as g (party_id, guide, shares, hired_at, started_at) values (v_pid, p_guide, 1, now(), null)
        on conflict (party_id) do update set guide = excluded.guide, shares = 1, hired_at = excluded.hired_at, started_at = null;
      delete from public.party_guide_shares where party_id = v_pid;
    end if;
    insert into public.party_guide_shares as x (party_id, user_id, slot, n) values (v_pid, v_uid, p_slot, 1) on conflict (party_id, user_id, slot) do update set n = x.n + 1;
    v_a := public.hr_apply(v_uid, p_slot, v_st.version, p_idem, jsonb_build_object(
             'gold', -v_fee,
             'journal', jsonb_build_object('kind', 'shop', 'intent', v_verb,
                                           'meta', jsonb_build_object('reason', 'party_guide', 'party', v_pid, 'guide', p_guide, 'share', (v_q->>'shares')::int + 1,
                                                                      'level', (v_q->>'level')::int, 'fee', v_fee))));
    if coalesce(v_a->>'ok', 'false') <> 'true' then raise exception using errcode = 'CHG01', message = 'party_guide: hr_apply refused'; end if;
    if coalesce(v_a->>'replayed', 'false') = 'true' then raise exception using errcode = 'CHG02', message = 'party_guide: replayed'; end if;
  exception
    when sqlstate 'CHG01' then
      return public.hr_note_rejection(c_verb, p_slot, v_a || jsonb_build_object('ok', false))
        || case when v_a->>'error' = 'insufficient_gold' then jsonb_build_object('quote', v_q) else '{}'::jsonb end;
    when sqlstate 'CHG02' then
      return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true, 'guide', public.hr_guide_quote_of(v_uid, p_slot));
  end;
  -- the rest of the party reads the new share
  for v_m in select m.user_id, m.slot from public.hunt_party_members m where m.party_id = v_pid and (m.user_id, m.slot) is distinct from (v_uid, p_slot) order by m.seat loop
    perform public.hr_party_nudge(v_m.user_id, v_m.slot);
  end loop;
  return v_a || jsonb_build_object('guide', public.hr_guide_quote_of(v_uid, p_slot));
end $fn$;

-- ── §6 THE GRANTS AND THE CLIENT SURFACE ─────────────────────────────────────
do $mig$
declare v_sig text; v_role text;
begin
  foreach v_sig in array array['public.hr_guide_quote(integer)', 'public.hr_guide_hire(integer,text,bigint,uuid)'] loop
    execute format('revoke execute on function %s from public, anon, service_role', v_sig);
    execute format('grant execute on function %s to authenticated', v_sig);
    foreach v_role in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function %s from %I', v_sig, v_role); end if;
    end loop;
  end loop;
  if to_regclass('public.hr_gm_wall_allow') is not null then
    insert into public.hr_gm_wall_allow (rpc, why) values ('hr_guide_quote', 'its own party'), ('hr_guide_hire', 'its own party')
      on conflict (rpc) do update set why = excluded.why;
  end if;
end $mig$;
delete from public.hr_client_rpc_baseline where grantee = 'authenticated' and proname in ('hr_guide_quote', 'hr_guide_hire');
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_guide_quote', 'p_slot integer', 'authenticated',
   'added 1369-party-guide.sql (lane/trait-reroll): read-only - the guide the caller''s own hero''s party hired and what the next share costs, 60 a minute'),
  ('hr_guide_hire', 'p_slot integer, p_guide text, p_fee bigint, p_idem uuid', 'authenticated',
   'added 1369-party-guide.sql (lane/trait-reroll): MONEY - burns the server''s fee for one share of the party''s guide; refuses quote_changed, guide_locked, party_hunting');

-- ── §7 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──────────
-- (a) the rule: one hero alone has no party, a share names the guide, another guide is refused guide_locked, a friend buys the next at its
--     own price, the fifth is guide_full; a replayed key burns nothing; another fee, an empty purse: refused, nothing moved.
-- (b) the freeze: a party session takes the Tracker's luck, its drops read carries it under the ceiling; a hall takes none; a second session
--     inside the grace takes him, one past it does not; nobody buys while a hero is out.
-- (c) the Drillmaster: the windows cover the whole span at his permille, beside an event's; the settle's bound counts him; a solo hunt reads
--     what it always did. (d) dark, the grants, nothing leaked.
do $$
declare
  v_u uuid := gen_random_uuid(); v_o uuid := gen_random_uuid(); v_pid uuid := gen_random_uuid(); v jsonb; v_k uuid := gen_random_uuid(); v_f1 bigint; v_f2 bigint;
  v_hunt text; v_other text; v_s uuid; v_s2 uuid; v_solo uuid; v_on boolean; v_max int; v_luck int; t public.hr_guide_terms%rowtype; v_from timestamptz := date_trunc('second', now());
begin
  select g.hunt_id into v_hunt from public.hr_piece_grounds g where g.max_rank >= 1 order by g.hunt_id limit 1;
  select h.hunt_id into v_other from public.hr_hunts h where not exists (select 1 from public.hr_piece_grounds g where g.hunt_id = h.hunt_id) and right(h.hunt_id, 7) <> '_called' order by h.hunt_id limit 1;
  select f.enabled into v_on from public.hr_flags f where f.key = 'party_guide';
  select * into t from public.hr_guide_terms where id;
  begin
    insert into auth.users (id) values (v_u), (v_o);
    insert into public.player_state (user_id, slot) values (v_u, 0), (v_o, 0), (v_u, 1);
    update public.hr_flags set enabled = true where key in ('party_guide', 'trait_drops', 'inner_flame');
    update public.hr_feature_switches set scope = 'off' where switch_id = 'event_xp_bonus';
    insert into public.account_wallet (user_id, gold) values (v_u, 5000000), (v_o, 5000000) on conflict (user_id) do update set gold = excluded.gold;
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    -- (a)
    if public.hr_guide_quote(0)->>'why' is distinct from 'no_party' or public.hr_guide_hire(0, 'tracker', 1, gen_random_uuid())->>'error' is distinct from 'no_party' then
      raise exception 'VERIFY(a): a hero with no party was quoted'; end if;
    insert into public.hunt_parties (id, hunt_id, leader_user, leader_slot, max_size) values (v_pid, v_hunt, v_u, 0, 5);
    insert into public.hunt_party_members (party_id, user_id, slot, seat) values (v_pid, v_u, 0, 0);
    if public.hr_guide_quote(0)->>'why' is distinct from 'small_party' then raise exception 'VERIFY(a): a party of one was sold a guide'; end if;
    insert into public.hunt_party_members (party_id, user_id, slot, seat) values (v_pid, v_o, 0, 1);
    v := public.hr_guide_quote(0);
    v_f1 := (v->>'fee')::bigint;
    if v->>'why' is not null or v->>'state' <> 'none' or v_f1 is distinct from public.hr_guide_fee(public.hr_level_of(v_u, 0), 1) then raise exception 'VERIFY(a): the quote answered %', v; end if;
    if public.hr_guide_hire(0, 'tracker', v_f1 + 1, gen_random_uuid())->>'error' is distinct from 'quote_changed' then raise exception 'VERIFY(a): another price was taken'; end if;
    v := public.hr_guide_hire(0, 'tracker', v_f1, v_k);
    if coalesce(v->>'ok', 'false') <> 'true' or v->'guide'->>'guide' <> 'tracker' or (v->'guide'->>'shares')::int <> 1 or v->'guide'->>'state' <> 'waiting' or public.hr_purse_of(v_u) <> 5000000 - v_f1 then
      raise exception 'VERIFY(a): the first share answered % (%)', v->'guide', v->>'error'; end if;
    if public.hr_guide_hire(0, 'tracker', v_f1, v_k)->>'replayed' is distinct from 'true' or public.hr_purse_of(v_u) <> 5000000 - v_f1
       or (select shares from public.party_guides where party_id = v_pid) <> 1 then raise exception 'VERIFY(a): a replayed key bought again'; end if;
    perform set_config('request.jwt.claim.sub', v_o::text, true);
    v := public.hr_guide_quote(0); v_f2 := (v->>'fee')::bigint;
    if v_f2 <= v_f1 or public.hr_guide_hire(0, 'drillmaster', v_f2, gen_random_uuid())->>'error' is distinct from 'guide_locked' then raise exception 'VERIFY(a): a second guide, or a share at no more: %', v; end if;
    if public.hr_guide_hire(0, 'tracker', v_f1, gen_random_uuid())->>'error' is distinct from 'quote_changed' then raise exception 'VERIFY(a): the second share sold at the first''s price'; end if;
    v := public.hr_guide_hire(0, 'tracker', v_f2, gen_random_uuid());
    if coalesce(v->>'ok', 'false') <> 'true' or jsonb_array_length(v->'guide'->'paid') <> 2 or public.hr_purse_of(v_o) <> 5000000 - v_f2 or public.hr_purse_of(v_u) <> 5000000 - v_f1 then
      raise exception 'VERIFY(a): a friend''s share answered %', v->'guide'; end if;
    update public.account_wallet set gold = 1 where user_id = v_o;
    if public.hr_guide_hire(0, 'tracker', public.hr_guide_fee(public.hr_level_of(v_u, 0), 3), gen_random_uuid())->>'error' is distinct from 'insufficient_gold'
       or (select shares from public.party_guides where party_id = v_pid) <> 2 then raise exception 'VERIFY(a): an empty purse bought a share'; end if;
    update public.party_guides set shares = t.shares where party_id = v_pid;
    if public.hr_guide_hire(0, 'tracker', 1, gen_random_uuid())->>'error' is distinct from 'guide_full' then raise exception 'VERIFY(a): a share past the last'; end if;
    -- (b)
    insert into public.hunt_instances (id, hunt_id, kind, settled_to, next_swing_at) values (v_pid, v_hunt, 'party', v_from, v_from);
    if v_other is not null then
      insert into public.hunt_sessions (user_id, slot, hunt_id, entered_at, hunt_from, settled_to, next_swing_at, instance_id) values (v_o, 0, v_other, v_from, v_from, v_from, v_from, v_pid) returning id into v_s;
      if exists (select 1 from public.hunt_guides where session_id = v_s) or (select started_at from public.party_guides where party_id = v_pid) is not null then
        raise exception 'VERIFY(b): a ground that rolls no Rares took the guide'; end if;
      delete from public.hunt_sessions where id = v_s;
    end if;
    insert into public.hunt_sessions (user_id, slot, hunt_id, entered_at, hunt_from, settled_to, next_swing_at, instance_id) values (v_u, 0, v_hunt, v_from, v_from, v_from, v_from, v_pid) returning id into v_s;
    if (select luck_pm from public.hunt_guides where session_id = v_s) is distinct from t.shares * (select g.luck_pm from public.hr_guides g where g.guide = 'tracker') then raise exception 'VERIFY(b): the hunt froze no Tracker'; end if;
    v_luck := (public.hr_trait_drops_of(v_u, 0)->>'luck_pm')::int;
    if v_luck is distinct from t.shares * (select g.luck_pm from public.hr_guides g where g.guide = 'tracker') + coalesce((select f.luck_pm from public.hunt_flame f where f.session_id = v_s), 0) then
      raise exception 'VERIFY(b): the roll reads luck %', v_luck; end if;
    update public.hunt_flame set luck_pm = t.luck_max_pm - 10 where session_id = v_s;
    if (public.hr_trait_drops_of(v_u, 0)->>'luck_pm')::int <> t.luck_max_pm then raise exception 'VERIFY(b): the two lucks pass the ceiling'; end if;
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    if public.hr_guide_quote(0)->>'state' <> 'out' or public.hr_guide_hire(0, 'tracker', 1, gen_random_uuid())->>'error' is distinct from 'party_hunting' then raise exception 'VERIFY(b): a share sold mid-hunt'; end if;
    update public.party_guides set started_at = v_from - make_interval(mins => t.grace_min + 1) where party_id = v_pid;
    insert into public.hunt_sessions (user_id, slot, hunt_id, entered_at, hunt_from, settled_to, next_swing_at, instance_id) values (v_o, 0, v_hunt, v_from, v_from, v_from, v_from, v_pid) returning id into v_s2;
    if not exists (select 1 from public.hunt_guides where session_id = v_s2) then raise exception 'VERIFY(b): a hero who joined his hunt went without him'; end if;
    delete from public.hunt_sessions where id in (v_s, v_s2);
    insert into public.hunt_sessions (user_id, slot, hunt_id, entered_at, hunt_from, settled_to, next_swing_at, instance_id) values (v_u, 0, v_hunt, v_from, v_from, v_from, v_from, v_pid) returning id into v_s;
    if exists (select 1 from public.hunt_guides where session_id = v_s) then raise exception 'VERIFY(b): a guide past his grace went again'; end if;
    delete from public.hunt_sessions where id = v_s;
    if public.hr_guide_quote(0)->>'state' <> 'none' then raise exception 'VERIFY(b): a guide past his grace is still hired'; end if;
    -- (c)
    v := public.hr_guide_hire(0, 'drillmaster', v_f1, gen_random_uuid());
    if coalesce(v->>'ok', 'false') <> 'true' or (v->'guide'->>'shares')::int <> 1 then raise exception 'VERIFY(c): a fresh hire answered % (%)', v->'guide', v->>'error'; end if;
    insert into public.hunt_sessions (user_id, slot, hunt_id, entered_at, hunt_from, settled_to, next_swing_at, instance_id) values (v_u, 0, v_hunt, v_from, v_from, v_from, v_from, v_pid) returning id into v_s;
    insert into public.hunt_sessions (user_id, slot, hunt_id, entered_at, hunt_from, settled_to, next_swing_at) values (v_u, 1, v_hunt, v_from, v_from, v_from, v_from) returning id into v_solo;
    select 1000 + g.xp_pm into v_max from public.hr_guides g where g.guide = 'drillmaster';
    v := public.hr_hunt_xp_windows(v_s, v_u, v_hunt, v_from, v_from + interval '1 hour');
    if jsonb_array_length(v) <> 1 or (v->0->>2)::int <> v_max or (v->0->>1)::bigint - (v->0->>0)::bigint <> 3600000 then raise exception 'VERIFY(c): the Drillmaster''s windows are %', v; end if;
    if public.hr_live_xp_max_pm(v_u, v_hunt, v_from, v_from + interval '1 hour') <> v_max then raise exception 'VERIFY(c): the settle''s bound does not count him'; end if;
    if public.hr_live_xp_max_pm(v_o, v_hunt, v_from, v_from + interval '1 hour') <> 1000 or public.hr_hunt_xp_windows(v_solo, v_u, v_hunt, v_from, v_from + interval '1 hour') <> '[]'::jsonb then
      raise exception 'VERIFY(c): a hunt with no guide reads one'; end if;
    if (select m->'live_xp'->0->>2 from jsonb_array_elements(public.hr_hunt_instance_read(v_u, 0)->'members') m limit 1) is distinct from v_max::text
       or jsonb_array_length(public.hr_hunt_instance_read(v_u, 1)->'members'->0->'live_xp') <> 0 then raise exception 'VERIFY(c): the engine is handed other windows'; end if;
    -- (d)
    update public.hr_flags set enabled = false where key = 'party_guide';
    if public.hr_guide_quote(0)->>'error' is distinct from 'not_open' or public.hr_guide_hire(0, 'tracker', 1, gen_random_uuid())->>'error' is distinct from 'not_open' then raise exception 'VERIFY(d): a dark verb answered'; end if;
    raise exception using errcode = 'HRT63', message = 'party-guide §7 complete - rolling back';
  exception when sqlstate 'HRT63' then
    null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from unnest(array['anon', 'service_role']) g(r), unnest(array['public.hr_guide_quote(integer)', 'public.hr_guide_hire(integer,text,bigint,uuid)']) f(s) where has_function_privilege(g.r, f.s, 'execute'))
     or exists (select 1 from unnest(array['anon', 'authenticated', 'service_role']) g(r), unnest(array['public.hr_guide_quote_of(uuid,integer)', 'public.hr_hunt_xp_windows(uuid,uuid,text,timestamp with time zone,timestamp with time zone)', 'public.hr_hunt_instance_read(uuid,integer)', 'public.hr_trait_drops_of(uuid,integer)']) f(s)
                 where has_function_privilege(g.r, f.s, 'execute'))
     or has_table_privilege('authenticated', 'public.party_guides', 'select') or has_table_privilege('authenticated', 'public.hunt_guides', 'select') or has_table_privilege('authenticated', 'public.party_guide_shares', 'select') then
    raise exception 'VERIFY(d): a verb, a helper or a table is reachable by the wrong role'; end if;
  if (select count(*) from public.hr_client_rpc_baseline where grantee = 'authenticated' and proname in ('hr_guide_quote', 'hr_guide_hire')) <> 2 then
    raise exception 'VERIFY(d): the client surface does not name both verbs'; end if;
  perform public.hr_assert_grant_hygiene(true);
  if exists (select 1 from public.player_state where user_id in (v_u, v_o)) or exists (select 1 from public.party_guides where party_id = v_pid)
     or exists (select 1 from public.player_ledger where user_id in (v_u, v_o)) or exists (select 1 from public.hunt_guides where user_id in (v_u, v_o)) then
    raise exception 'VERIFY(d): §7 LEAKED a probe row'; end if;
  if (select f.enabled from public.hr_flags f where f.key = 'party_guide') is distinct from v_on then raise exception 'VERIFY(d): the switch moved'; end if;
  raise notice 'party-guide: one guide a party, each share dearer, frozen per hunt under the ceiling, the settle''s bound counts him; all green';
end $$;
