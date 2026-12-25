-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/2672-hearth-molds.sql — HEARTH MOLDS, FORGING AT THE GREAT HEARTH, AND THE THIRD TRAIT
--   (claude/project-thread-lzs1uo, 2026-12-24; docs/design/hearthforged.md; Tyler: "a next tier of rarity that has 3 traits", "you loot an item mold or something").
--
-- STATUS: supabase/migration-notes/2672-hearth-molds.sql.json (STAGED until the Coordinator applies it). DARK: the switch `hearth_molds` lands off.
-- ORDER: after 2670-hearth-molds-catalogue.generated.sql (its rows) and every file that last wrote a function §7 splices (each pinned by md5 there).
--   Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its self-check.
-- EDGE-ORDER: either. An engine that does not know `hearth_molds` rolls none; one that does, on a server without this file, reads no switch and rolls none.
--
-- ── WHAT A MOLD IS ──────────────────────────────────────────────────────────
-- A `trait_pieces` row of rarity 'mold': base 'hearth_mold' (no catalogue item, so nothing wears, stacks or trades it as goods), no Traits. So a mold is sealed and
-- opened, sold, listed, bought and given to a friend of the hunt by the verbs a Rare already has, under their locks, fees, bands and day fuses. Its recipe is a
-- `hearth_molds` row of the same id: drawn by the server where the mold lands, and never written again but for the parts in it.
-- A mold with parts in it changes no hands: §2's trigger refuses its listing, hr_piece_give and hr_piece_sell say so by name.
--
-- ── THE CONTRACT ────────────────────────────────────────────────────────────
-- §3 hr_mold_land (engine's settle only): what a member's kills found, re-proved against the catalogue, the window and the kill bound, one a kill, a day fuse.
-- §5 the four presses. authenticated, bucket `hunt`, a hero in town, one idempotency key each, answered with the envelope (rule 11):
--   hr_mold_fill(p_slot, p_mold, p_items {item: qty}, p_idem)   parts from the bag, then Storage, onto the mold. Every line proved against the recipe: wrong_part,
--                                                               too_many {item, room}. Never more than a pile has room for.
--   hr_mold_empty(p_slot, p_mold, p_idem)                       every part back into the hero's bag. Works with the switch off.
--   hr_forge(p_slot, p_mold, p_piece, p_fee, p_idem)            THE PAID PRESS: a full mold and one free Rare or Very Rare inside its item Level. The fee is the
--                                                               server's (what was shown is compared, quote_changed). The mold is spent, the item is held
--                                                               (escrow 'forge') and two Traits are drawn and kept, so a closed browser changes nothing.
--   hr_forge_pick(p_slot, p_piece, p_trait, p_idem)             THE FREE PRESS: one of the two, at the rank of the item's best Trait. A Rare is then a Very Rare,
--                                                               a Very Rare is Hearthforged and says who forged it. Works with the switch off.
--   Refusals, noted under the verb, nothing written: not_signed_in, not_open, bad_slot, bad_idem, intent_mismatch, rate_limited, no_character, hunt_open,
--     unknown_mold, piece_sealed, piece_escrowed, mold_empty, bad_parts, mold_not_full, mold_too_low {top}, unknown_piece, signature, piece_worn, piece_stored,
--     no_trait, fixed_trait, no_other_trait, quote_changed {fee}, no_offer, not_offered, hr_apply's own (insufficient_gold, bag_full).
--
-- ── EXPLOIT SURFACE ─────────────────────────────────────────────────────────
-- MONEY and ITEMS. In: a mold, from a proved kill alone. Out: parts (destroyed at the forging), gold (the fee), a mold (destroyed). Made: one Trait on one item.
-- A part is taken by hr_materials_take under the account's Storage lock and lands on the mold in the same transaction; it comes back once, through hr_apply.
-- The offer is drawn once a mold and never again: no press shows other Traits, so nothing is fished. The item is held while it is open: it can't be sold, listed,
-- given, carried over, broken down, worn or rerolled between the two presses. A recipe is read by its owner alone, and by a buyer on an open listing.
-- LOCK ORDER: the hero, the intent key, the account's Storage, the two rows by id, the mold's recipe, the bag and Storage rows, the purse (hr_apply) last.
-- COST: off, one flag read a settle. On, one count and one primary key read a hero a settle; one row, one journal row and one event a mold.
-- REVERSIBLE: the switch off stops drops, parts and new forgings; a waiting offer and parts already in a mold still come out.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS ─────────────────────────────────────────────────────────
do $mig$
begin
  if to_regclass('public.hr_mold_rules') is null or to_regclass('public.trait_pieces') is null or to_regclass('public.hr_reroll_only') is null
     or to_regprocedure('public.hr_materials_take(uuid,integer,jsonb,boolean)') is null or to_regprocedure('public.hr_reroll_fee(integer,integer)') is null
     or to_regprocedure('public.hr_carry_piece_refusal(public.trait_pieces)') is null or to_regprocedure('public.hr_piece_depth_of(text,integer)') is null then
    raise exception 'PRECONDITION: 2670-hearth-molds-catalogue.generated.sql, 2031-flat-rerolls.sql, 1144-carry-over.sql and the chain under them first'; end if;
end $mig$;

insert into public.hr_flags (key, enabled, note) values
  ('hearth_molds', false, '2672-hearth-molds.sql: hunts drop Hearth Molds, and molds are filled and forged at the Great Hearth. Off: no die is rolled, no mold filled, no forging begun.')
on conflict (key) do nothing;

-- ── §1 THE TWO NEW STANDINGS ─────────────────────────────────────────────────
alter table public.trait_pieces drop constraint if exists trait_pieces_rarity_check;
alter table public.trait_pieces add constraint trait_pieces_rarity_check check (rarity in ('rare', 'very_rare', 'signature', 'mold', 'hearthforged'));
alter table public.trait_pieces drop constraint if exists trait_pieces_traits_check;
alter table public.trait_pieces add constraint trait_pieces_traits_check check (jsonb_typeof(traits) = 'array' and jsonb_array_length(traits) <= 3);
alter table public.trait_pieces drop constraint if exists trait_pieces_rarity_shape;
alter table public.trait_pieces add constraint trait_pieces_rarity_shape check (
  (rarity = 'rare' and jsonb_array_length(traits) = 1 and signature is null)
  or (rarity = 'very_rare' and jsonb_array_length(traits) = 2 and signature is null)
  or (rarity = 'hearthforged' and jsonb_array_length(traits) = 3 and signature is null)
  or (rarity = 'signature' and jsonb_array_length(traits) = 0 and signature is not null)
  or (rarity = 'mold' and jsonb_array_length(traits) = 0 and signature is null and base = 'hearth_mold' and slot = 'mold' and worn_slot is null));
alter table public.market_piece_listings drop constraint if exists market_piece_listings_rarity_check;
alter table public.market_piece_listings add constraint market_piece_listings_rarity_check check (rarity in ('rare', 'very_rare', 'signature', 'mold', 'hearthforged'));
alter table public.hero_pity drop constraint if exists hero_pity_rarity_check;
alter table public.hero_pity add constraint hero_pity_rarity_check check (rarity in ('rare', 'very_rare', 'mold'));

-- a mold may be given to a friend of the hunt it dropped in, as a Rare may; and it is no Rare in the lifetime count
drop trigger if exists hr_piece_seats_note on public.trait_pieces;
create trigger hr_piece_seats_note after insert on public.trait_pieces
  for each row when (new.rarity in ('rare', 'very_rare', 'mold')) execute function public.hr_piece_seats_note();
drop trigger if exists hr_life_rare on public.trait_pieces;
create trigger hr_life_rare after insert on public.trait_pieces
  for each row when ((new.session_id is not null or new.rarity = 'signature') and new.rarity <> 'mold') execute function public.hr_life_rare();

-- ── §2 THE RECIPE AND THE FORGING ────────────────────────────────────────────
-- Neither names its trait_pieces row by a foreign key: a mold sold to the store and bought back finds its recipe, a Hearthforged item its maker.
create table if not exists public.hearth_molds (
  piece_id  uuid primary key,
  band      int  not null references public.hr_mold_bands (band),
  main      text not null check (main ~ '^[a-z]{1,24}$'),
  second    text not null check (second ~ '^[a-z]{1,24}$' and second <> main),
  named     text not null check (named ~ '^[a-z0-9_]{1,64}$'),
  parts     jsonb not null default '{}'::jsonb check (jsonb_typeof(parts) = 'object'),
  forged_at timestamptz,
  made_at   timestamptz not null default now()
);
comment on table public.hearth_molds is '2672-hearth-molds.sql: each Hearth Mold''s recipe, drawn once where it lands, and the parts in it. Kept after the forging as its record. Server only.';
create table if not exists public.hearth_forgings (
  piece_id    uuid primary key,
  user_id     uuid not null references auth.users (id) on delete cascade,
  slot        int  not null check (slot between 0 and 5),
  mold_id     uuid not null,
  from_rarity text not null check (from_rarity in ('rare', 'very_rare')),
  rank        int  not null check (rank >= 1),
  offer       text[] check (cardinality(offer) between 1 and 8),
  fee         bigint not null check (fee >= 1),
  at          timestamptz not null default now()
);
create index if not exists hearth_forgings_user_idx on public.hearth_forgings (user_id);
comment on table public.hearth_forgings is '2672-hearth-molds.sql: an item''s last forging: who forged it, for how much, and the Traits it still waits to be given (offer, null once picked). Server only.';
alter table public.hearth_molds enable row level security;
alter table public.hearth_forgings enable row level security;
revoke all on table public.hearth_molds, public.hearth_forgings from public, anon, authenticated, service_role;
insert into public.hr_account_data_map (tbl, col, purge, export, also, redact, why) values
  ('hearth_forgings', 'user_id', 'fk', 'own', '{}', '{}', 'The items their heroes forged at the Great Hearth. Goes with the account by its foreign key.'),
  ('hearth_forgings', 'piece_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('hearth_forgings', 'mold_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('hearth_molds', 'piece_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.')
  on conflict (tbl, col) do update set purge = excluded.purge, export = excluded.export, also = excluded.also, redact = excluded.redact, why = excluded.why;

create or replace function public.hr_mold_held()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
begin
  -- HEARTH-MOLDS (2672-hearth-molds.sql): a mold with parts in it changes no hands, by any verb there is or will be (its delete is not stopped: an account's own end)
  if exists (select 1 from public.hearth_molds m where m.piece_id = new.id and m.parts <> '{}'::jsonb) then
    perform public.hr_reject('mold_holds_parts', jsonb_build_object('piece', new.id)); end if;
  return new;
end $fn$;
revoke all on function public.hr_mold_held() from public, anon, authenticated, service_role;
drop trigger if exists hr_mold_held on public.trait_pieces;
create trigger hr_mold_held before update of user_id, escrow on public.trait_pieces
  for each row when (new.rarity = 'mold' and (new.user_id is distinct from old.user_id or (new.escrow is not null and new.escrow is distinct from old.escrow)))
  execute function public.hr_mold_held();

-- ── §3 THE DROP: what the roller reads, and what the settle lands ────────────
create or replace function public.hr_mold_read(p_user uuid, p_slot integer)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$
begin
  -- HEARTH-MOLDS (2672-hearth-molds.sql): what hero (p_user, p_slot)'s mold roll reads at the window's start (hunt-settle.js moldDropsOf). null while off.
  if not public.hr_flag_on('hearth_molds') then return null; end if;
  return jsonb_build_object(
    'pity', coalesce((select h.misses from public.hero_pity h where h.user_id = p_user and h.slot = p_slot and h.rarity = 'mold'), 0),
    'room', (select count(*) from public.trait_pieces p where p.user_id = p_user and p.rarity = 'mold') < (select r.held_max from public.hr_mold_rules r where r.id));
end $fn$;

create or replace function public.hr_mold_draw(p_hunt text, out band int, out main text, out second text, out named text)
returns record language plpgsql volatile set search_path = public, pg_catalog as $fn$
begin
  -- HEARTH-MOLDS (2672-hearth-molds.sql): one recipe of ground p_hunt, evenly by the server's cryptographic source: a type of the ground's own parts, another
  -- type, and a part to name from any ground of the band or an easier one but this. Nulls where the catalogue has none.
  select g.band into band from public.hr_mold_grounds g where g.hunt_id = p_hunt;
  select t.type into main from (select distinct p.type from public.hr_mold_parts p where p.hunt_id = p_hunt) t order by gen_random_uuid() limit 1;
  select t.type into second from (select distinct p.type from public.hr_mold_parts p where p.band <= hr_mold_draw.band and p.type <> main) t order by gen_random_uuid() limit 1;
  select p.item_id into named from public.hr_mold_parts p
   where p.named and p.hunt_id <> p_hunt and p.band = (select max(x.band) from public.hr_mold_parts x where x.named and x.hunt_id <> p_hunt and x.band <= hr_mold_draw.band)
   order by gen_random_uuid() limit 1;
end $fn$;

create or replace function public.hr_mold_land(p_hunt text, p_user uuid, p_slot integer, p_session uuid, p_instance uuid, p_mold jsonb, p_meta jsonb,
  p_from timestamptz, p_to timestamptz)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  c_keys constant text[] := array['ground', 'step', 'depth', 'at_ms', 'kill'];
  c_day  constant int := 12;     -- a fuse, never a balance number: honest play finds one in days (MOLD.everyHours)
  v_gid text; g public.hr_mold_grounds%rowtype; v_il int; v_win jsonb; v_kills bigint; v_n int; v_day bigint; v_from bigint; v_to bigint; v_e jsonb;
  v_step int; v_depth int; v_at bigint; v_r record; v_id uuid; v_shut boolean; v_out jsonb := '[]'::jsonb; v_before bigint; v_after bigint;
begin
  -- HEARTH-MOLDS (2672-hearth-molds.sql): the molds this member's kills dropped (hunt-settle.js moldFor), re-proved as hr_trait_pieces_land proves a Rare
  -- against the server's catalogue, clocks and journal; the recipe is drawn here. Any breach refuses the whole settle (hr_reject).
  if not public.hr_flag_on('hearth_molds') then perform public.hr_reject('molds_dark'); end if;
  if jsonb_typeof(p_mold) is distinct from 'object' or exists (select 1 from jsonb_object_keys(p_mold) k where k not in ('found', 'pity'))
     or jsonb_typeof(p_mold->'found') is distinct from 'array' or jsonb_typeof(p_mold->'pity') is distinct from 'number' or (p_mold->>'pity') !~ '^[0-9]{1,12}$' then
    perform public.hr_reject('bad_mold', jsonb_build_object('why', 'shape')); end if;
  v_kills := case when jsonb_typeof(p_meta->'kills') = 'number' and (p_meta->>'kills') ~ '^[0-9]{1,9}$' then (p_meta->>'kills')::bigint else 0 end;
  v_n := jsonb_array_length(p_mold->'found');
  select hg.ground_id into v_gid from public.hr_hunt_grounds hg where hg.hunt_id = p_hunt;
  select * into g from public.hr_mold_grounds x where x.hunt_id = v_gid;
  select x.gear_level into v_il from public.hr_piece_grounds x where x.hunt_id = v_gid;
  v_win := nullif(current_setting('hr.danger_window', true), '')::jsonb;
  if v_n > 0 then
    if g.hunt_id is null or v_il is null or v_win is null or v_win ? 'tier' or jsonb_typeof(v_win->'hi') <> 'number' then
      perform public.hr_reject('mold_ground', jsonb_build_object('hunt', p_hunt, 'ground', v_gid)); end if;
    select count(*) into v_day from public.player_ledger l where l.user_id = p_user and l.slot = p_slot and l.at >= public.hr_utc_day_start(now())
       and l.kind = 'trait' and l.intent = 'mold_found';
    if v_n > v_kills or v_day + v_n > c_day then
      perform public.hr_reject('mold_over', jsonb_build_object('found', v_n, 'kills', v_kills, 'day', v_day, 'max', c_day)); end if;
  end if;
  v_from := floor(extract(epoch from p_from) * 1000)::bigint;
  v_to := ceil(extract(epoch from p_to) * 1000)::bigint;
  for v_e in select e.value from jsonb_array_elements(p_mold->'found') e loop
    if jsonb_typeof(v_e) <> 'object' or (select count(*) from jsonb_object_keys(v_e)) <> array_length(c_keys, 1)
       or exists (select 1 from jsonb_object_keys(v_e) k where k <> all (c_keys)) or jsonb_typeof(v_e->'ground') <> 'string'
       or exists (select 1 from unnest(array['step', 'depth', 'at_ms', 'kill']) k where jsonb_typeof(v_e->k) <> 'number')
       or (v_e->>'step') !~ '^[0-9]{1,6}$' or (v_e->>'depth') !~ '^[0-9]{1,3}$' or (v_e->>'at_ms') !~ '^[0-9]{1,15}$' or (v_e->>'kill') !~ '^[0-9]{1,9}$' then
      perform public.hr_reject('bad_mold', jsonb_build_object('why', 'find', 'find', v_e)); end if;
    v_step := (v_e->>'step')::int; v_at := (v_e->>'at_ms')::bigint;
    if v_e->>'ground' is distinct from v_gid then perform public.hr_reject('mold_who', jsonb_build_object('ground', v_e->'ground', 'is', v_gid)); end if;
    if v_at < v_from or v_at > v_to then perform public.hr_reject('mold_when', jsonb_build_object('at_ms', v_at, 'from', v_from, 'to', v_to)); end if;
    v_depth := public.hr_piece_depth_of(v_gid, v_step);
    if v_step > (v_win->>'hi')::bigint or v_depth is null or (v_e->>'depth')::int <> v_depth then
      perform public.hr_reject('mold_where', jsonb_build_object('step', v_step, 'depth', v_e->'depth', 'is', v_depth, 'hi', v_win->'hi')); end if;
    select * into v_r from public.hr_mold_draw(v_gid);
    if v_r.main is null or v_r.second is null or v_r.named is null then perform public.hr_reject('catalogue_missing', jsonb_build_object('what', 'hr_mold_parts')); end if;
    -- ONCE A KILL (trait_pieces_kill_once, the key a Rare and a Signature share: hunt-rewards.js rolls no mold for a hero whose kill made one of them)
    begin
      insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, hunt_id, step, depth, instance_id, session_id, kill_unit, at_ms)
        values (p_user, p_slot, 'hearth_mold', 'mold', v_il, 'mold', '[]'::jsonb, v_gid, v_step, v_depth, p_instance, p_session, (v_e->>'kill')::int, v_at)
        returning id, unopened into v_id, v_shut;
    exception when unique_violation then
      perform public.hr_reject('piece_twice', jsonb_build_object('at_ms', v_at, 'kill', v_e->'kill'));
    end;
    insert into public.hearth_molds (piece_id, band, main, second, named) values (v_id, v_r.band, v_r.main, v_r.second, v_r.named);
    insert into public.player_ledger (user_id, slot, kind, intent, item_id, meta, session_id)
      values (p_user, p_slot, 'trait', 'mold_found', 'hearth_mold',
              jsonb_build_object('reason', 'mold_found', 'piece', v_id, 'ground', v_gid, 'step', v_step, 'depth', v_depth, 'kill', v_e->'kill', 'at_ms', v_at,
                                 'instance', p_instance, 'band', v_r.band, 'main', v_r.main, 'second', v_r.second, 'named', v_r.named), p_session);
    if p_session is not null then
      insert into public.hunt_session_events (session_id, user_id, slot, type, at, data)
        values (p_session, p_user, p_slot, 'rare_drop', least(greatest(to_timestamp(v_at / 1000.0), p_from), p_to),
                jsonb_build_object('piece', v_id, 'rarity', 'mold') || case when v_shut then jsonb_build_object('unopened', true) else jsonb_build_object('item', 'hearth_mold') end);
    end if;
    v_out := v_out || jsonb_build_array(jsonb_build_object('id', v_id, 'rarity', 'mold', 'at_ms', v_at)
      || case when v_shut then jsonb_build_object('unopened', true) else jsonb_build_object('slot', 'mold', 'base', 'hearth_mold', 'traits', '[]'::jsonb, 'depth', v_depth) end);
  end loop;
  -- THE PITY, held as hr_trait_pieces_land holds a Rare's: at most the ground's step a kill, and a find leaves only what its own window's kills could owe since
  v_after := (p_mold->>'pity')::bigint;
  v_before := coalesce((select h.misses from public.hero_pity h where h.user_id = p_user and h.slot = p_slot and h.rarity = 'mold'), 0);
  if v_after > v_before + v_kills * coalesce(g.pity_step, 0) or (v_n > 0 and v_after > v_kills * g.pity_step) then
    perform public.hr_reject('pity_over', jsonb_build_object('rarity', 'mold', 'before', v_before, 'after', v_after, 'kills', v_kills, 'step', g.pity_step)); end if;
  insert into public.hero_pity as h (user_id, slot, rarity, misses) values (p_user, p_slot, 'mold', v_after)
    on conflict (user_id, slot, rarity) do update set misses = excluded.misses, updated_at = now() where h.misses is distinct from excluded.misses;
  return v_out;
end $fn$;

-- ── §4 THE RULES ─────────────────────────────────────────────────────────────
-- A PILE COUNTS (src/core/hearth-mold.js moldPiles is its twin): the named part fills its own pile first, one for one; every other part, and the named part past its
-- pile, counts for its band's weight on the pile of its type.
create or replace function public.hr_mold_piles(p_mold public.hearth_molds)
returns table (kind text, what text, have bigint, need bigint) language sql stable set search_path = public, pg_catalog as $fn$
  with b as (select * from public.hr_mold_bands x where x.band = p_mold.band),
  q as (select e.key as item, e.value::bigint as qty from jsonb_each_text(p_mold.parts) e),
  n as (select coalesce((select qty from q where item = p_mold.named), 0) as held, (select named from b)::bigint as need),
  t as (select p.type, sum((case when q.item = p_mold.named then greatest(0, q.qty - n.need) else q.qty end) * w.weight) as have
          from q cross join n join public.hr_mold_parts p on p.item_id = q.item join public.hr_mold_bands w on w.band = p.band group by p.type)
  select 'main', p_mold.main, least(b.main, coalesce((select have from t where type = p_mold.main), 0))::bigint, b.main::bigint from b
  union all select 'second', p_mold.second, least(b.second, coalesce((select have from t where type = p_mold.second), 0))::bigint, b.second::bigint from b
  union all select 'named', p_mold.named, least(n.need, n.held), n.need from n;
$fn$;

create or replace function public.hr_mold_room(p_mold public.hearth_molds, p_item text)
returns bigint language sql stable set search_path = public, pg_catalog as $fn$
  -- how many more of p_item the mold takes; null for a part it has no pile for
  select case when p.item_id is null or (p.item_id <> p_mold.named and p.type not in (p_mold.main, p_mold.second)) then null
              else coalesce((select x.need - x.have from public.hr_mold_piles(p_mold) x where x.kind = 'named' and p.item_id = p_mold.named), 0)
                 + coalesce((select ceil((x.need - x.have)::numeric / w.weight)::bigint from public.hr_mold_piles(p_mold) x join public.hr_mold_bands w on w.band = p.band
                              where x.kind in ('main', 'second') and x.what = p.type), 0) end
    from (select 1) one left join public.hr_mold_parts p on p.item_id = p_item;
$fn$;

create or replace function public.hr_mold_recipe(p_piece uuid)
returns jsonb language sql stable set search_path = public, pg_catalog as $fn$
  select jsonb_build_object('band', m.band, 'top', b.top_level, 'parts', m.parts,
           'piles', (select jsonb_agg(jsonb_build_object('kind', x.kind, 'what', x.what, 'have', x.have, 'need', x.need)) from public.hr_mold_piles(m) x))
    from public.hearth_molds m join public.hr_mold_bands b on b.band = m.band where m.piece_id = p_piece;
$fn$;

create or replace function public.hr_forge_pool(p_piece public.trait_pieces)
returns text[] language sql stable set search_path = public, pg_catalog as $fn$
  -- what a forging may add to this item: hr_reroll_pool's rule (2031) beside every Trait it holds
  select coalesce(array_agg(t.trait_id order by t.trait_id), '{}'::text[]) from public.hr_piece_traits t
   where t.slot = p_piece.slot
     and not exists (select 1 from jsonb_array_elements(p_piece.traits) h left join public.hr_piece_traits k on k.trait_id = h->>'id' cross join public.hr_piece_rules r
                      where r.id and (h->>'id' = t.trait_id or k.key = t.key
                                      or r.very_rare_banned && array[(h->>'id') || '+' || t.trait_id, t.trait_id || '+' || (h->>'id')]))
     and exists (select 1 from public.hr_piece_grounds g where g.hunt_id = t.source)
     and (not exists (select 1 from public.hr_reroll_only o where o.trait_id = t.trait_id)
          or exists (select 1 from public.hr_reroll_only o join public.hr_hunt_weapons w on w.weapon_type = o.weapon_type
                      where o.trait_id = t.trait_id and w.item_id = p_piece.base));
$fn$;

create or replace function public.hr_forge_fee(p_rarity text, p_item_level integer, p_traits jsonb)
returns bigint language sql stable set search_path = public, pg_catalog as $fn$
  -- src/core/hearth-mold.js forgeFee: the rarity's rerolls at the price of the item's best Trait; null for an item no mold takes
  select (case p_rarity when 'rare' then r.rerolls_rare when 'very_rare' then r.rerolls_very_rare end)
         * public.hr_reroll_fee(p_item_level, (select max((t.value->>'rank')::int) from jsonb_array_elements(p_traits) t))
    from public.hr_mold_rules r where r.id;
$fn$;

create or replace function public.hr_mold_drops_on(p_hunt text)
returns boolean language plpgsql stable set search_path = public, pg_catalog as $fn$
begin   -- plpgsql: every settle asks, and PostgreSQL 17 plans a SQL body again on each call (tests/settle-budget.mjs SB-3)
  -- whether a hunt on p_hunt rolls molds: the switch, and a ground hr_mold_land can land one on. Anywhere else (a hall, the Tower, a ground whose rows are not in the
  -- catalogue yet) the engine is told no, so a roll the server would refuse, with the whole settle, is never made
  return (select public.hr_flag_on('hearth_molds') and exists (select 1 from public.hr_hunt_grounds hg join public.hr_mold_grounds m on m.hunt_id = hg.ground_id
           join public.hr_piece_grounds g on g.hunt_id = hg.ground_id where hg.hunt_id = p_hunt and g.gear_level is not null));
end $fn$;

create or replace function public.hr_mold_facts(p_piece public.trait_pieces)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$
declare v_f public.hearth_forgings%rowtype; v_fee bigint;
begin
  -- HEARTH-MOLDS (2672-hearth-molds.sql): what the `pieces` section adds to a row: a mold's recipe, the offer an item waits on, its maker, what forging it costs
  if p_piece.rarity = 'mold' then return jsonb_build_object('mold', public.hr_mold_recipe(p_piece.id)); end if;
  if p_piece.escrow = 'forge' or p_piece.rarity = 'hearthforged' then select * into v_f from public.hearth_forgings f where f.piece_id = p_piece.id; end if;
  if p_piece.escrow = 'forge' then return jsonb_build_object('forge', jsonb_build_object('offer', to_jsonb(v_f.offer), 'rank', v_f.rank)); end if;
  -- the maker's name as it is now, never a stored one; none for a hero kept off the lists that this owner is not told of (1653's rule), nor for one that is gone
  if p_piece.rarity = 'hearthforged' then
    return case when exists (select 1 from public.player_state ps where ps.user_id = v_f.user_id and ps.slot = v_f.slot)
                     and public.hr_hero_shows_to(p_piece.user_id, v_f.user_id, v_f.slot)
                then jsonb_build_object('forged_by', public.hr_character_name(v_f.user_id, v_f.slot)) else '{}'::jsonb end; end if;
  if p_piece.rarity not in ('rare', 'very_rare') or not public.hr_flag_on('hearth_molds') then return '{}'::jsonb; end if;
  v_fee := public.hr_forge_fee(p_piece.rarity, p_piece.item_level, p_piece.traits);
  return case when v_fee is null then '{}'::jsonb else jsonb_build_object('forge_fee', v_fee) end;
end $fn$;

create or replace function public.hr_mold_gate(p_verb text, p_key text, p_slot integer, p_idem uuid, p_open boolean)
returns jsonb language plpgsql set search_path = public, pg_catalog as $fn$
declare v_uid uuid := auth.uid(); v_r jsonb; v_try int;
begin
  -- HEARTH-MOLDS (2672-hearth-molds.sql): the four presses' one way in: who, whether it is open, the key, the hero's lock, the key again under it (a second
  -- press of one key that waited answers the first one's decision), a hero in town. null: go on, the hero locked. p_open: a press the switch does not shut.
  -- The rate is each press's own first line, where hr_assert_grant_hygiene reads it.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not public.hr_flag_on('trait_pieces') then return jsonb_build_object('ok', false, 'error', 'pieces_dark'); end if;
  if not p_open and not public.hr_flag_on('hearth_molds') then return jsonb_build_object('ok', false, 'error', 'not_open'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return public.hr_note_rejection(p_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(p_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  for v_try in 1 .. 2 loop
    v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, p_key);
    if v_r is not null then
      if coalesce(v_r->>'ok', 'false') = 'true' then return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true); end if;
      return public.hr_note_rejection(p_verb, p_slot, v_r || jsonb_build_object('replayed', true));
    end if;
    exit when v_try = 2;
    perform public.hr_hunt_lock(v_uid, p_slot);
  end loop;
  if not exists (select 1 from public.player_state where user_id = v_uid and slot = p_slot) then
    return public.hr_note_rejection(p_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  -- THE LEVER RULE (1130-lever-sweep.sql): a hero with a hunt open has its bag in the hunt
  return public.hr_hunt_open_refusal(p_verb, v_uid, p_slot);
end $fn$;

create or replace function public.hr_mold_refusal(p_piece public.trait_pieces)
returns jsonb language sql stable set search_path = public, pg_catalog as $fn$
  select case when p_piece.id is null or p_piece.rarity <> 'mold' or not exists (select 1 from public.hearth_molds m where m.piece_id = p_piece.id)
                then jsonb_build_object('ok', false, 'error', 'unknown_mold')
              when p_piece.unopened then jsonb_build_object('ok', false, 'error', 'piece_sealed')
              when p_piece.escrow is not null then jsonb_build_object('ok', false, 'error', 'piece_escrowed') end;
$fn$;

-- ── §5 THE FOUR PRESSES ──────────────────────────────────────────────────────
create or replace function public.hr_mold_fill(p_slot integer, p_mold uuid, p_items jsonb, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  c_verb constant text := 'mold_fill';
  v_uid uuid := auth.uid(); v_verb text := 'mold_fill:' || p_mold || ':' || md5(coalesce(p_items, '{}'::jsonb)::text);
  v_r jsonb; v_ver bigint; v_p public.trait_pieces%rowtype; v_m public.hearth_molds%rowtype; e record; v_room bigint; v_take jsonb; v_a jsonb;
begin
  -- HEARTH-MOLDS (2672-hearth-molds.sql §5): the parts named, from the bag then Storage, onto the mold. Contract: that file's header.
  if v_uid is not null and not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  v_r := public.hr_mold_gate(c_verb, v_verb, p_slot, p_idem, false);
  if v_r is not null then return v_r; end if;
  if p_mold is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'unknown_mold')); end if;
  if jsonb_typeof(p_items) is distinct from 'object' or p_items = '{}'::jsonb or (select count(*) from jsonb_object_keys(p_items)) > 40
     or exists (select 1 from jsonb_each(p_items) x where x.key !~ '^[a-z0-9_]{1,64}$' or jsonb_typeof(x.value) <> 'number' or x.value::text !~ '^[1-9][0-9]{0,5}$') then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_parts')); end if;
  perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || v_uid::text, 0));
  select * into v_p from public.trait_pieces where id = p_mold and user_id = v_uid for update;
  v_r := public.hr_mold_refusal(v_p);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  select * into v_m from public.hearth_molds where piece_id = v_p.id for update;
  -- EACH LINE against the mold as the lines before it left it, so two parts of one type never fill one pile twice
  for e in select x.key as item, x.value::text::bigint as qty from jsonb_each(p_items) x order by x.key loop
    v_room := public.hr_mold_room(v_m, e.item);
    if v_room is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'wrong_part', 'item', e.item)); end if;
    if e.qty > v_room then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'too_many', 'item', e.item, 'room', v_room)); end if;
    v_m.parts := v_m.parts || jsonb_build_object(e.item, coalesce((v_m.parts->>e.item)::bigint, 0) + e.qty);
  end loop;
  select version into v_ver from public.player_state where user_id = v_uid and slot = p_slot;
  begin
    v_take := public.hr_materials_take(v_uid, p_slot, p_items, true);
    if coalesce(v_take->>'ok', 'false') <> 'true' then raise exception using errcode = 'HRM01', message = 'mold_fill: the parts are not there'; end if;
    update public.hearth_molds set parts = v_m.parts where piece_id = v_p.id;
    v_a := public.hr_apply(v_uid, p_slot, v_ver, p_idem, jsonb_build_object('journal', jsonb_build_object('kind', 'equip', 'intent', v_verb,
             'meta', jsonb_build_object('reason', c_verb, 'piece', v_p.id, 'items', p_items, 'took', v_take->'from'))));
    if coalesce(v_a->>'ok', 'false') <> 'true' then raise exception using errcode = 'HRM02', message = 'mold_fill: hr_apply refused'; end if;
    if coalesce(v_a->>'replayed', 'false') = 'true' then raise exception using errcode = 'HRM03', message = 'mold_fill: replayed'; end if;
  exception
    when sqlstate 'HRM01' then return public.hr_note_rejection(c_verb, p_slot, v_take || jsonb_build_object('ok', false));
    when sqlstate 'HRM02' then return public.hr_note_rejection(c_verb, p_slot, v_a || jsonb_build_object('ok', false));
    when sqlstate 'HRM03' then return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true);
  end;
  return v_a;   -- hr_apply's envelope (rule 11): the parts gone, the mold fuller
end $fn$;

create or replace function public.hr_mold_empty(p_slot integer, p_mold uuid, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  c_verb constant text := 'mold_empty';
  v_uid uuid := auth.uid(); v_verb text := 'mold_empty:' || p_mold; v_r jsonb; v_ver bigint; v_p public.trait_pieces%rowtype; v_m public.hearth_molds%rowtype; v_a jsonb;
begin
  -- HEARTH-MOLDS (2672-hearth-molds.sql §5): every part in the mold back into hero p_slot's bag, whole or not at all.
  if v_uid is not null and not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  v_r := public.hr_mold_gate(c_verb, v_verb, p_slot, p_idem, true);
  if v_r is not null then return v_r; end if;
  select * into v_p from public.trait_pieces where id = p_mold and user_id = v_uid for update;
  v_r := public.hr_mold_refusal(v_p);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  select * into v_m from public.hearth_molds where piece_id = v_p.id for update;
  if v_m.parts = '{}'::jsonb then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'mold_empty')); end if;
  select version into v_ver from public.player_state where user_id = v_uid and slot = p_slot;
  begin
    update public.hearth_molds set parts = '{}'::jsonb where piece_id = v_p.id;
    v_a := public.hr_apply(v_uid, p_slot, v_ver, p_idem, jsonb_build_object('items', v_m.parts, 'journal', jsonb_build_object('kind', 'equip', 'intent', v_verb,
             'meta', jsonb_build_object('reason', c_verb, 'piece', v_p.id, 'items', v_m.parts))));
    if coalesce(v_a->>'ok', 'false') <> 'true' then raise exception using errcode = 'HRM02', message = 'mold_empty: hr_apply refused'; end if;
    if coalesce(v_a->>'replayed', 'false') = 'true' then raise exception using errcode = 'HRM03', message = 'mold_empty: replayed'; end if;
  exception
    when sqlstate 'HRM02' then return public.hr_note_rejection(c_verb, p_slot, v_a || jsonb_build_object('ok', false));
    when sqlstate 'HRM03' then return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true);
  end;
  return v_a;
end $fn$;

create or replace function public.hr_forge(p_slot integer, p_mold uuid, p_piece uuid, p_fee bigint, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  c_verb constant text := 'hearth_forge';
  v_uid uuid := auth.uid(); v_verb text := 'hearth_forge:' || p_mold || ':' || p_piece; v_r jsonb; v_ver bigint;
  v_o public.trait_pieces%rowtype; v_p public.trait_pieces%rowtype; v_m public.hearth_molds%rowtype; v_top int; v_fee bigint; v_rank int; v_offer text[]; v_a jsonb;
begin
  -- HEARTH-MOLDS (2672-hearth-molds.sql §5): THE PAID PRESS. Contract: that file's header.
  if v_uid is not null and not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  v_r := public.hr_mold_gate(c_verb, v_verb, p_slot, p_idem, false);
  if v_r is not null then return v_r; end if;
  if p_fee is null or p_fee < 1 or p_fee > 1000000000000 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_quote')); end if;
  -- BOTH ROWS, by id, then the recipe
  perform 1 from public.trait_pieces where id in (p_mold, p_piece) and user_id = v_uid order by id for update;
  select * into v_o from public.trait_pieces where id = p_mold and user_id = v_uid;
  select * into v_p from public.trait_pieces where id = p_piece and user_id = v_uid;
  v_r := public.hr_mold_refusal(v_o);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  select * into v_m from public.hearth_molds where piece_id = v_o.id for update;
  if exists (select 1 from public.hr_mold_piles(v_m) x where x.have < x.need) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'mold_not_full')); end if;
  if v_p.id is null or v_p.rarity = 'mold' then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'unknown_piece')); end if;
  if v_p.unopened then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'piece_sealed')); end if;
  v_r := public.hr_carry_piece_refusal(v_p);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  if v_p.rarity not in ('rare', 'very_rare') then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_other_trait')); end if;
  if exists (select 1 from public.hr_piece_fixed f where f.item_id = v_p.base) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'fixed_trait')); end if;
  select b.top_level into v_top from public.hr_mold_bands b where b.band = v_m.band;
  if v_p.item_level > v_top then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'mold_too_low', 'top', v_top)); end if;
  -- THE PRICE IS THE SERVER'S; FAIL CLOSED on one it cannot state
  v_fee := public.hr_forge_fee(v_p.rarity, v_p.item_level, v_p.traits);
  if v_fee is null or v_fee < 1 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_quote')); end if;
  if v_fee <> p_fee then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'quote_changed', 'fee', v_fee)); end if;
  -- THE DRAW: distinct, uniform, the server's cryptographic source, once a mold
  select array_agg(d.t) into v_offer from (select x.t from unnest(public.hr_forge_pool(v_p)) x(t) order by gen_random_uuid() limit (select r.offers from public.hr_mold_rules r where r.id)) d;
  if v_offer is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_other_trait')); end if;
  v_rank := (select max((t.value->>'rank')::int) from jsonb_array_elements(v_p.traits) t);
  select version into v_ver from public.player_state where user_id = v_uid and slot = p_slot;
  begin
    insert into public.hearth_forgings as f (piece_id, user_id, slot, mold_id, from_rarity, rank, offer, fee, at)
      values (v_p.id, v_uid, p_slot, v_o.id, v_p.rarity, v_rank, v_offer, v_fee, now())
      on conflict (piece_id) do update set user_id = excluded.user_id, slot = excluded.slot, mold_id = excluded.mold_id, from_rarity = excluded.from_rarity,
        rank = excluded.rank, offer = excluded.offer, fee = excluded.fee, at = excluded.at;
    update public.hearth_molds set forged_at = now() where piece_id = v_o.id;
    delete from public.trait_pieces where id = v_o.id;
    update public.trait_pieces set escrow = 'forge' where id = v_p.id;
    v_a := public.hr_apply(v_uid, p_slot, v_ver, p_idem, jsonb_build_object('gold', -v_fee, 'journal', jsonb_build_object('kind', 'shop', 'intent', v_verb,
             'meta', jsonb_build_object('reason', c_verb, 'piece', v_p.id, 'base', v_p.base, 'il', v_p.item_level, 'rarity', v_p.rarity, 'traits', v_p.traits,
                                        'mold', v_o.id, 'band', v_m.band, 'parts', v_m.parts, 'offer', to_jsonb(v_offer), 'rank', v_rank, 'fee', v_fee))));
    if coalesce(v_a->>'ok', 'false') <> 'true' then raise exception using errcode = 'HRM02', message = 'hearth_forge: hr_apply refused'; end if;
    if coalesce(v_a->>'replayed', 'false') = 'true' then raise exception using errcode = 'HRM03', message = 'hearth_forge: replayed'; end if;
  exception
    when sqlstate 'HRM02' then return public.hr_note_rejection(c_verb, p_slot, v_a || jsonb_build_object('ok', false));
    when sqlstate 'HRM03' then return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true);
  end;
  return v_a;   -- hr_apply's envelope (rule 11): the mold spent, the purse paid, the item holding its two offers
end $fn$;

create or replace function public.hr_forge_pick(p_slot integer, p_piece uuid, p_trait text, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  c_verb constant text := 'forge_pick';
  v_uid uuid := auth.uid(); v_verb text := 'forge_pick:' || p_piece || ':' || left(coalesce(p_trait, '-'), 64); v_r jsonb; v_ver bigint;
  v_p public.trait_pieces%rowtype; v_f public.hearth_forgings%rowtype; v_to text; v_traits jsonb; v_a jsonb;
begin
  -- HEARTH-MOLDS (2672-hearth-molds.sql §5): THE FREE PRESS: one of the two Traits onto the item, which climbs one rarity and is free again.
  if v_uid is not null and not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  v_r := public.hr_mold_gate(c_verb, v_verb, p_slot, p_idem, true);
  if v_r is not null then return v_r; end if;
  select * into v_p from public.trait_pieces where id = p_piece and user_id = v_uid for update;
  if v_p.id is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'unknown_piece')); end if;
  select * into v_f from public.hearth_forgings where piece_id = v_p.id for update;
  if v_p.escrow is distinct from 'forge' or v_f.offer is null or v_f.user_id is distinct from v_uid or v_p.rarity <> v_f.from_rarity then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_offer')); end if;
  if p_trait is null or not (p_trait = any (v_f.offer)) then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'not_offered')); end if;
  v_to := case v_p.rarity when 'rare' then 'very_rare' else 'hearthforged' end;
  v_traits := v_p.traits || jsonb_build_array(jsonb_build_object('id', p_trait, 'rank', v_f.rank));
  select version into v_ver from public.player_state where user_id = v_uid and slot = p_slot;
  begin
    update public.hearth_forgings set offer = null where piece_id = v_p.id and user_id = v_uid;
    update public.trait_pieces set traits = v_traits, rarity = v_to, escrow = null where id = v_p.id;
    v_a := public.hr_apply(v_uid, p_slot, v_ver, p_idem, jsonb_build_object('journal', jsonb_build_object('kind', 'equip', 'intent', v_verb,
             'meta', jsonb_build_object('reason', c_verb, 'piece', v_p.id, 'base', v_p.base, 'from', v_p.rarity, 'to', v_to, 'traits', v_traits,
                                        'offer', to_jsonb(v_f.offer)))));
    if coalesce(v_a->>'ok', 'false') <> 'true' then raise exception using errcode = 'HRM02', message = 'forge_pick: hr_apply refused'; end if;
    if coalesce(v_a->>'replayed', 'false') = 'true' then raise exception using errcode = 'HRM03', message = 'forge_pick: replayed'; end if;
  exception
    when sqlstate 'HRM02' then return public.hr_note_rejection(c_verb, p_slot, v_a || jsonb_build_object('ok', false));
    when sqlstate 'HRM03' then return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true);
  end;
  -- THE SYSTEM LINE: a Hearthforged item is told to everyone, where a found one would be (hr_world_notice_rare); a hero kept off the lists is not named
  if v_to = 'hearthforged' and not coalesce((select ps.presence_quiet from public.player_state ps where ps.user_id = v_uid and ps.slot = p_slot), false) then
    insert into public.chat_messages (id, channel, from_id, from_name, from_slot, body)
      select gen_random_uuid(), r.channel, v_uid, 'Adventurer', p_slot, 'forged a Hearthforged [[hearthforged:' || v_p.base || ']] at the Great Hearth.'
        from public.hr_world_notice_rules r where r.kind = 'rare_drop';
  end if;
  return v_a;
end $fn$;

-- ── §6 THE GRANTS ────────────────────────────────────────────────────────────
do $mig$
declare f text;
begin
  foreach f in array array['hr_mold_read(uuid,integer)', 'hr_mold_draw(text)', 'hr_mold_land(text,uuid,integer,uuid,uuid,jsonb,jsonb,timestamptz,timestamptz)',
    'hr_mold_piles(public.hearth_molds)', 'hr_mold_room(public.hearth_molds,text)', 'hr_mold_recipe(uuid)', 'hr_forge_pool(public.trait_pieces)',
    'hr_forge_fee(text,integer,jsonb)', 'hr_mold_drops_on(text)', 'hr_mold_facts(public.trait_pieces)', 'hr_mold_gate(text,text,integer,uuid,boolean)', 'hr_mold_refusal(public.trait_pieces)'] loop
    execute 'revoke all on function public.' || f || ' from public, anon, authenticated, service_role';
  end loop;
  foreach f in array array['hr_mold_fill(integer,uuid,jsonb,uuid)', 'hr_mold_empty(integer,uuid,uuid)', 'hr_forge(integer,uuid,uuid,bigint,uuid)',
    'hr_forge_pick(integer,uuid,text,uuid)'] loop
    execute 'revoke all on function public.' || f || ' from public, anon, service_role';
    execute 'grant execute on function public.' || f || ' to authenticated';
  end loop;
end $mig$;
delete from public.hr_client_rpc_baseline where grantee = 'authenticated' and proname in ('hr_mold_fill', 'hr_mold_empty', 'hr_forge', 'hr_forge_pick');
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_mold_fill', 'p_slot integer, p_mold uuid, p_items jsonb, p_idem uuid', 'authenticated', '2672-hearth-molds.sql: ITEMS - the caller''s own parts, bag then Storage, onto the caller''s own mold; every line proved against its recipe; dark (hearth_molds)'),
  ('hr_mold_empty', 'p_slot integer, p_mold uuid, p_idem uuid', 'authenticated', '2672-hearth-molds.sql: ITEMS - every part in the caller''s own mold back into the hero''s bag'),
  ('hr_forge', 'p_slot integer, p_mold uuid, p_piece uuid, p_fee bigint, p_idem uuid', 'authenticated', '2672-hearth-molds.sql: MONEY - burns the server''s fee and one full mold, holds the item and draws its Traits once; refuses quote_changed; dark (hearth_molds)'),
  ('hr_forge_pick', 'p_slot integer, p_piece uuid, p_trait text, p_idem uuid', 'authenticated', '2672-hearth-molds.sql: ITEMS - one of the drawn Traits onto the held item, which climbs one rarity; no gold');

-- ── §7 THE SPLICES: ten live functions, each pinned, each old line found exactly once ──
-- What each gains and nothing else: (1) the hunt's read says whether molds drop and what each hero's roll reads; (2) the settle lands them; (3) the pieces section shows
-- them; (4) a Hearthforged item's Traits reroll one at a time; (5) the Market's browser finds both standings and shows a listed mold's recipe, (6) as its seller sees it;
-- (7) a mold is given as a Rare is, (8) and sold, never with parts in it; (9) a mold found is told in System.
do $mig$
declare
  c_mark constant text := 'HEARTH-MOLDS (2672-hearth-molds.sql)';
  v_edits jsonb := jsonb_build_array(
    jsonb_build_object('f', 'hr_hunt_instance_read(uuid,integer)', 'md5', 'fe2a0cc8c6278866f8e4971ced09fa73', 'or', '57a679af446aae98db62b5d0525f1aae' /* after 2580-hunt-loot-to-storage.sql */, 'e', jsonb_build_array(
      jsonb_build_array($o$      'signature_drops', public.hr_flag_on('signatures'),$o$,
$n$      'signature_drops', public.hr_flag_on('signatures'),
      -- HEARTH-MOLDS (2672-hearth-molds.sql): whether this window's kills roll Hearth Molds (the switch hearth_molds, on a ground that lands them;
      -- hunt-settle.js moldDropsOf).
      'hearth_molds', public.hr_mold_drops_on(v_i.hunt_id),$n$),
      jsonb_build_array($o$                 'drops', public.hr_trait_drops_of(h.user_id, h.slot),$o$,
$n$                 'drops', public.hr_trait_drops_of(h.user_id, h.slot),
                 'mold', public.hr_mold_read(h.user_id, h.slot),$n$))),
    jsonb_build_object('f', 'hr_hunt_apply_instance(uuid,bigint,jsonb,jsonb,uuid,integer)', 'md5', '07632e174fd6fe28b9430dbcce3c9c3b', 'e', jsonb_build_array(
      jsonb_build_array($o$'analyzer', 'traits', 'flame'))) then$o$, $n$'analyzer', 'traits', 'flame', 'mold'))) then$n$),
      jsonb_build_array($o$        if jsonb_array_length(v_tp) > 0 then v_h := v_h || jsonb_build_object('found', v_tp); end if;
      end if;$o$,
$n$        if jsonb_array_length(v_tp) > 0 then v_h := v_h || jsonb_build_object('found', v_tp); end if;
      end if;
      -- HEARTH-MOLDS (2672-hearth-molds.sql): the molds its kills dropped, landed after its pieces and beside them in the answer.
      if v_m ? 'mold' and jsonb_typeof(v_m->'mold') <> 'null' and not coalesce((v_h->>'replayed')::boolean, false) then
        v_tp := public.hr_mold_land(v_i.hunt_id, (v_m->>'user')::uuid, (v_m->>'slot')::int, (v_m->>'session')::uuid, p_instance,
          v_m->'mold', v_m->'delta'->'journal'->'meta', v_i.settled_to, v_to);
        if jsonb_array_length(v_tp) > 0 then v_h := v_h || jsonb_build_object('found', coalesce(v_h->'found', '[]'::jsonb) || v_tp); end if;
      end if;$n$))),
    jsonb_build_object('f', 'hr_trait_pieces_view(uuid,integer)', 'md5', 'e82857d65657c56d1c7e51044c33d892', 'e', jsonb_build_array(
      jsonb_build_array($o$      'given', v_given -> (p.id::text)) || case$o$,
$n$      'given', v_given -> (p.id::text)) || public.hr_mold_facts(p) /* HEARTH-MOLDS (2672-hearth-molds.sql) */ || case$n$),
      jsonb_build_array($o$    'auto_open', (select c.rares_auto_open from public.company_plans c where c.user_id = p_user));$o$,
$n$    'auto_open', (select c.rares_auto_open from public.company_plans c where c.user_id = p_user))
    || case when public.hr_flag_on('hearth_molds') then jsonb_build_object('molds', true) else '{}'::jsonb end;$n$))),
    jsonb_build_object('f', 'hr_reroll_refusal(public.trait_pieces,integer)', 'md5', 'a9a5ffc4243579a52bb3eca5acf91157', 'e', jsonb_build_array(
      jsonb_build_array($o$  if p_piece.rarity not in ('rare', 'very_rare') or$o$,
$n$  -- HEARTH-MOLDS (2672-hearth-molds.sql): a Hearthforged item may be, each of its three at that Trait's own price
  if p_piece.rarity not in ('rare', 'very_rare', 'hearthforged') or$n$))),
    jsonb_build_object('f', 'hr_market_pieces(uuid,integer,text,text,text,integer,text,integer)', 'md5', '0d178f90e8440e481e429525b3025b94', 'e', jsonb_build_array(
      jsonb_build_array($o$p_rarity not in ('rare', 'very_rare', 'signature') then$o$, $n$p_rarity not in ('rare', 'very_rare', 'signature', 'mold', 'hearthforged') then$n$),
      jsonb_build_array($o$                                       'signature', p.signature, 'ground', p.hunt_id, 'depth', p.depth))
$o$,
$n$                                       'signature', p.signature, 'ground', p.hunt_id, 'depth', p.depth)
                    -- HEARTH-MOLDS (2672-hearth-molds.sql): a mold is its recipe. A Hearthforged item's maker is not told: it is often the seller
                    || case when p.rarity = 'mold' then jsonb_build_object('mold', public.hr_mold_recipe(p.id)) else '{}'::jsonb end)
$n$))),
    jsonb_build_object('f', 'hr_market_mine(uuid,integer)', 'md5', '38e6411353bc2af1e6023be8f17ae73d', 'e', jsonb_build_array(
      jsonb_build_array($o$                                              'signature', p.signature, 'il', p.item_level, 'ground', p.hunt_id, 'depth', p.depth))
$o$,
$n$                                              'signature', p.signature, 'il', p.item_level, 'ground', p.hunt_id, 'depth', p.depth)
                    -- HEARTH-MOLDS (2672-hearth-molds.sql)
                    || case when p.rarity = 'mold' then jsonb_build_object('mold', public.hr_mold_recipe(p.id)) else '{}'::jsonb end)
$n$))),
    jsonb_build_object('f', 'hr_piece_give(integer,uuid,uuid,integer,uuid)', 'md5', '7bc9b24e58c3e1cfa68727560ef8636f', 'e', jsonb_build_array(
      jsonb_build_array($o$  if v_p.rarity not in ('rare', 'very_rare') then
    return public.hr_note_rejection('piece_give', p_slot, jsonb_build_object('ok', false, 'error', 'not_giftable', 'rarity', v_p.rarity)); end if;$o$,
$n$  if v_p.rarity not in ('rare', 'very_rare', 'mold') then
    return public.hr_note_rejection('piece_give', p_slot, jsonb_build_object('ok', false, 'error', 'not_giftable', 'rarity', v_p.rarity)); end if;
  -- HEARTH-MOLDS (2672-hearth-molds.sql): an empty mold is given as a Rare is; one with parts in it is not
  if exists (select 1 from public.hearth_molds m where m.piece_id = v_p.id and m.parts <> '{}'::jsonb) then
    return public.hr_note_rejection('piece_give', p_slot, jsonb_build_object('ok', false, 'error', 'mold_holds_parts')); end if;$n$))),
    jsonb_build_object('f', 'hr_piece_sell(integer,uuid,bigint,uuid)', 'md5', '7b33307abdce3cd832b06c01e97a2919', 'e', jsonb_build_array(
      jsonb_build_array($o$  v_bid := public.hr_piece_store_bid(v_p.rarity, v_p.item_level,$o$,
$n$  -- HEARTH-MOLDS (2672-hearth-molds.sql): the parts in a mold are never sold with it
  if exists (select 1 from public.hearth_molds m where m.piece_id = v_p.id and m.parts <> '{}'::jsonb) then
    return public.hr_note_rejection('piece_sell', p_slot, jsonb_build_object('ok', false, 'error', 'mold_holds_parts')); end if;
  v_bid := public.hr_piece_store_bid(v_p.rarity, v_p.item_level,$n$))),
    jsonb_build_object('f', 'hr_store_buyback(integer,bigint,text,uuid)', 'md5', '4f33497969252d0ff9f9591406402222', 'e', jsonb_build_array(
      jsonb_build_array($o$  if not exists (select 1 from public.hr_items i where i.item_id = p_item) then$o$,
$n$  -- HEARTH-MOLDS (2672-hearth-molds.sql): a mold is no catalogue item; its line is found on the seller's own sales below
  if p_item is distinct from 'hearth_mold' and not exists (select 1 from public.hr_items i where i.item_id = p_item) then$n$))),
    jsonb_build_object('f', 'hr_world_notice_rare()', 'md5', '40ae001f662f67aa03ed735782390c2a', 'e', jsonb_build_array(
      jsonb_build_array($o$     or not exists (select 1 from public.hr_items i where i.item_id = v_item) then return null; end if;$o$,
$n$     -- HEARTH-MOLDS (2672-hearth-molds.sql): a mold is no catalogue item; its event is hr_mold_land's, told from its own row below
     or (not exists (select 1 from public.hr_items i where i.item_id = v_item) and not (v_item = 'hearth_mold' and new.data ? 'piece')) then return null; end if;$n$),
      jsonb_build_array($o$    v_body := 'found a ' || case v_p.rarity$o$,
$n$    v_body := case when v_p.rarity = 'mold' then 'found a Hearth Mold in [[hunt:' || v_hunt || ']].' else 'found a ' || case v_p.rarity$n$),
      jsonb_build_array($o$      || '.';
  else$o$,
$n$      || '.' end;
  else$n$))));
  v_f jsonb; v_e jsonb; v_oid oid; v_src text; v_def text; v_n int;
begin
  for v_f in select e.value from jsonb_array_elements(v_edits) e loop
    v_oid := to_regprocedure('public.' || (v_f->>'f'));
    if v_oid is null then raise exception 'PIN: % is missing', v_f->>'f'; end if;
    v_src := (select replace(prosrc, chr(13), '') from pg_proc where oid = v_oid);
    continue when position(c_mark in v_src) > 0;
    if md5(v_src) is distinct from v_f->>'md5' and md5(v_src) is distinct from v_f->>'or' then raise exception 'PIN: % is not the image this file splices (md5 %): another file moved it; re-derive', v_f->>'f', md5(v_src); end if;
    v_def := replace(pg_get_functiondef(v_oid), chr(13), '');
    for v_e in select e.value from jsonb_array_elements(v_f->'e') e loop
      v_n := (length(v_def) - length(replace(v_def, v_e->>0, ''))) / length(v_e->>0);
      if v_n <> 1 then raise exception 'SPLICE: % holds the line % times: %', v_f->>'f', v_n, left(v_e->>0, 120); end if;
      v_def := replace(v_def, v_e->>0, v_e->>1);
    end loop;
    execute v_def;
  end loop;
end $mig$;

-- ── §8 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──────────
-- (a) the switch is off, and off: the roller reads nothing, no press but the two that give back answers. (b) a landed mold has a recipe its ground can give, and its
--     proofs refuse a find out of its window, off its ground, past its kills, a twin and a pity past the bound. (c) parts: a wrong one and one too many refused, a full
--     mold full, the parts back whole, and no hand-over while it holds any. (d) a Very Rare forged Hearthforged for the fee, once, holding its two Traits between.
-- (e) grants.
do $$
declare
  v_u constant uuid := '000000c0-0000-4000-a000-000024620001'; v_i constant uuid := '000000c0-0000-4000-a000-000024620002'; v_k uuid;
  v_hunt text; v_from timestamptz := now() - interval '1 hour'; v_ms bigint := floor(extract(epoch from now()) * 1000)::bigint - 60000;
  v jsonb; v_id uuid; v_p uuid; v_m public.hearth_molds%rowtype; v_row public.trait_pieces%rowtype; v_b public.hr_mold_bands%rowtype; r record; v_items jsonb; v_n bigint; v_fee bigint; v_g bigint;
  v_find jsonb; v_t text[]; v_bad text;
begin
  if (select f.enabled from public.hr_flags f where f.key = 'hearth_molds') and not exists (select 1 from public.hearth_molds) then
    raise exception 'VERIFY(a): the switch is on before a mold was ever found'; end if;
  begin
    select g.hunt_id into v_hunt from public.hr_mold_grounds g join public.hr_hunt_grounds h on h.hunt_id = g.hunt_id and h.ground_id = g.hunt_id order by g.band, g.hunt_id limit 1;
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    insert into auth.users (id) values (v_u);
    insert into public.hr_access_allowlist (user_id, note) values (v_u, 'hearth-molds probe') on conflict (user_id) do nothing;
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY: hr_create_character refused: %', v; end if;
    update public.hr_flags set enabled = true where key in ('trait_pieces', 'trait_reroll');
    update public.hr_flags set enabled = false where key = 'hearth_molds';
    if public.hr_mold_read(v_u, 0) is not null or public.hr_mold_fill(0, v_i, '{"x": 1}', gen_random_uuid())->>'error' is distinct from 'not_open'
       or public.hr_forge(0, v_i, v_i, 1, gen_random_uuid())->>'error' is distinct from 'not_open' then raise exception 'VERIFY(a): off, a read or a press answered'; end if;
    update public.hr_flags set enabled = true where key = 'hearth_molds';
    if not public.hr_mold_drops_on(v_hunt) or exists (select 1 from public.hr_hunt_grounds h where public.hr_mold_drops_on(h.hunt_id)
         and not exists (select 1 from public.hr_mold_grounds g join public.hr_piece_grounds p on p.hunt_id = g.hunt_id where g.hunt_id = h.ground_id)) then
      raise exception 'VERIFY(a): the engine is told to roll where no mold lands'; end if;
    if public.hr_mold_read(v_u, 0) is distinct from '{"pity": 0, "room": true}'::jsonb then raise exception 'VERIFY(a): the roller reads %', public.hr_mold_read(v_u, 0); end if;

    perform set_config('hr.danger_window', '{"hi": 0}', true);
    v_find := jsonb_build_object('ground', v_hunt, 'step', 0, 'depth', public.hr_piece_depth_of(v_hunt, 0), 'at_ms', v_ms, 'kill', 7);
    foreach v_bad in array array['kills', 'when', 'ground', 'step', 'keys', 'pity'] loop
      begin
        perform public.hr_mold_land(v_hunt, v_u, 0, null, v_i, jsonb_build_object('pity', case v_bad when 'pity' then 999999999999 else 0 end, 'found', jsonb_build_array(case v_bad
            when 'when' then v_find || jsonb_build_object('at_ms', 5) when 'ground' then v_find || jsonb_build_object('ground', 'nowhere')
            when 'step' then v_find || jsonb_build_object('step', 3) when 'keys' then v_find || jsonb_build_object('main', 'beast') else v_find end)),
          jsonb_build_object('kills', case v_bad when 'kills' then 0 else 1 end), v_from, now());
        raise exception 'VERIFY(b): a bad find landed: %', v_bad;
      exception when sqlstate 'HR000' then null; end;
    end loop;
    v := public.hr_mold_land(v_hunt, v_u, 0, null, v_i, jsonb_build_object('pity', 0, 'found', jsonb_build_array(v_find)), '{"kills": 1}', v_from, now());
    v_id := (v->0->>'id')::uuid;
    select * into v_m from public.hearth_molds where piece_id = v_id;
    select * into v_b from public.hr_mold_bands where band = v_m.band;
    if v_m.piece_id is null or not exists (select 1 from public.hr_mold_parts p where p.hunt_id = v_hunt and p.type = v_m.main) or v_m.second = v_m.main
       or not exists (select 1 from public.hr_mold_parts p where p.item_id = v_m.named and p.named and p.hunt_id <> v_hunt) then raise exception 'VERIFY(b): the recipe reads %', to_jsonb(v_m); end if;
    begin
      perform public.hr_mold_land(v_hunt, v_u, 0, null, v_i, jsonb_build_object('pity', 0, 'found', jsonb_build_array(v_find)), '{"kills": 1}', v_from, now());
      raise exception 'VERIFY(b): one kill dropped two molds';
    exception when sqlstate 'HR000' then null; end;

    -- (c) the easiest part of each pile, in Storage and not in the bag
    v_items := jsonb_build_object(v_m.named, v_b.named);
    for r in select t.what, t.need, (select p.item_id from public.hr_mold_parts p where p.type = t.what and p.item_id <> v_m.named and p.band = 0 order by p.item_id limit 1) as item
               from public.hr_mold_piles(v_m) t where t.kind <> 'named' loop
      if r.item is not null then v_items := v_items || jsonb_build_object(r.item, r.need); end if;
    end loop;
    if (select count(*) from jsonb_object_keys(v_items)) = 3 then
      insert into public.account_bank (user_id, item_id, qty) select v_u, x.key, x.value::bigint + 5 from jsonb_each_text(v_items) x;
      if public.hr_mold_fill(0, v_id, '{"gold_bar_of_nothing": 1}', gen_random_uuid())->>'error' is distinct from 'wrong_part' then raise exception 'VERIFY(c): a stranger''s part went in'; end if;
      if public.hr_mold_fill(0, v_id, (select jsonb_object_agg(x.key, x.value::bigint + 1) from jsonb_each_text(v_items) x), gen_random_uuid())->>'error' is distinct from 'too_many' then
        raise exception 'VERIFY(c): a pile took more than it asks for'; end if;
      v_k := gen_random_uuid();
      v := public.hr_mold_fill(0, v_id, v_items, v_k);
      if coalesce(v->>'ok', '') <> 'true' or exists (select 1 from public.hr_mold_piles((select m from public.hearth_molds m where m.piece_id = v_id)) x where x.have <> x.need) then
        raise exception 'VERIFY(c): the fill answered %, the mold holds %', left(v::text, 200), (select parts from public.hearth_molds where piece_id = v_id); end if;
      if public.hr_mold_fill(0, v_id, v_items, v_k)->>'replayed' is distinct from 'true' or (select sum(b.qty) from public.account_bank b where b.user_id = v_u and v_items ? b.item_id) <> 15 then
        raise exception 'VERIFY(c): a replay took parts again'; end if;
      begin
        update public.trait_pieces set escrow = 'market' where id = v_id;
        raise exception 'VERIFY(c): a mold with parts in it was held for a sale';
      exception when sqlstate 'HR000' then null; end;
      if public.hr_piece_sell(0, v_id, 1, gen_random_uuid())->>'error' is distinct from 'mold_holds_parts' then raise exception 'VERIFY(c): a mold with parts was sold'; end if;

      -- (d) a Very Rare
      select array_agg(x.trait_id) into v_t from (select t.trait_id from public.hr_piece_traits t where t.slot = 'body' and exists (select 1 from public.hr_piece_grounds g where g.hunt_id = t.source)
         and not exists (select 1 from public.hr_piece_traits k, public.hr_piece_rules pr where k.slot = 'body' and k.trait_id < t.trait_id
                          and (k.key = t.key or pr.very_rare_banned && array[k.trait_id || '+' || t.trait_id, t.trait_id || '+' || k.trait_id]))
         order by t.trait_id limit 2) x;
      insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, hunt_id, step, depth, instance_id, kill_unit, at_ms)
        values (v_u, 0, (select min(s.item_id) from public.hr_item_slots s where s.equip_slot = 'body'), 'body', 20, 'very_rare',
                jsonb_build_array(jsonb_build_object('id', v_t[1], 'rank', 1), jsonb_build_object('id', v_t[2], 'rank', 2)), v_hunt, 0, 1, v_i, 8, 8) returning id into v_p;
      select * into v_row from public.trait_pieces where id = v_p;
      v_fee := public.hr_forge_fee('very_rare', 20, v_row.traits);
      perform public.hr_purse_move(v_u, v_fee, 0);
      v_g := public.hr_purse_of(v_u);
      v := public.hr_forge(0, v_id, v_p, v_fee - 1, gen_random_uuid());
      if v->>'error' is distinct from 'quote_changed' then raise exception 'VERIFY(d): another price was taken: %', left(v::text, 200); end if;
      v := public.hr_forge(0, v_id, v_p, v_fee, gen_random_uuid());
      if coalesce(v->>'ok', '') <> 'true' or public.hr_purse_of(v_u) <> v_g - v_fee or exists (select 1 from public.trait_pieces where id = v_id) then
        raise exception 'VERIFY(d): the forging answered %', left(v::text, 300); end if;
      select f.offer into v_t from public.hearth_forgings f where f.piece_id = v_p;
      if cardinality(v_t) <> 2 or not (v_t <@ public.hr_forge_pool(v_row)) then raise exception 'VERIFY(d): the offer is %', v_t; end if;
      if public.hr_forge_pick(0, v_p, v_row.traits->0->>'id', gen_random_uuid())->>'error' is distinct from 'not_offered'
         or public.hr_piece_break(0, v_p, gen_random_uuid())->>'error' is distinct from 'piece_escrowed' then raise exception 'VERIFY(d): a held item moved'; end if;
      update public.hr_flags set enabled = false where key = 'hearth_molds';
      v := public.hr_forge_pick(0, v_p, v_t[2], gen_random_uuid());
      select * into v_row from public.trait_pieces where id = v_p;
      if coalesce(v->>'ok', '') <> 'true' or v_row.rarity <> 'hearthforged' or v_row.escrow is not null or v_row.traits->2 is distinct from jsonb_build_object('id', v_t[2], 'rank', 2)
         or public.hr_mold_facts(v_row)->>'forged_by' is distinct from public.hr_character_name(v_u, 0) or public.hr_character_name(v_u, 0) is null then raise exception 'VERIFY(d): the item reads % after %', to_jsonb(v_row), left(v::text, 200); end if;
      if public.hr_forge_pick(0, v_p, v_t[1], gen_random_uuid())->>'error' is distinct from 'no_offer' then raise exception 'VERIFY(d): the other Trait was taken too'; end if;
    else
      raise notice 'hearth-molds: the drawn recipe names a part with no easy partner; (c) and (d) are tests/hearth-molds-db.mjs''s';
    end if;
    raise exception using errcode = 'HRP62', message = 'probe done';
  exception when sqlstate 'HRP62' then null;
  end;
  if exists (select 1 from auth.users where id = v_u) or exists (select 1 from public.hearth_forgings where user_id = v_u) then raise exception 'VERIFY(e): a probe leaked'; end if;
  if exists (select 1 from unnest(array['anon', 'authenticated']) g(r), unnest(array['hearth_molds', 'hearth_forgings']) t(n) where has_table_privilege(g.r, 'public.' || t.n, 'select'))
     or has_function_privilege('authenticated', 'public.hr_mold_land(text,uuid,integer,uuid,uuid,jsonb,jsonb,timestamptz,timestamptz)', 'execute')
     or has_function_privilege('authenticated', 'public.hr_mold_gate(text,text,integer,uuid,boolean)', 'execute')
     or has_function_privilege('anon', 'public.hr_forge(integer,uuid,uuid,bigint,uuid)', 'execute')
     or not has_function_privilege('authenticated', 'public.hr_forge(integer,uuid,uuid,bigint,uuid)', 'execute') then raise exception 'VERIFY(e): the grants are wrong'; end if;
  if exists (select 1 from public.hr_account_unmapped()) then raise exception 'VERIFY: a uuid column no account deletion knows: %', (select jsonb_agg(to_jsonb(u)) from public.hr_account_unmapped() u); end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice 'hearth-molds: the drop, the parts, the forging and the dark presses all green';
end $$;
