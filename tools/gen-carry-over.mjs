#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/gen-carry-over.mjs — GENERATE CARRY-OVER'S CATALOGUE AND ITS TWO RULE TWINS (lane/carry-over, backend-architect, 2026-12-05;
// docs/design/redesign/21-flame-temper-imbue-loot.md section 2.3, 02-architecture.md package 2, ruling D-6).
//
// src/data is the one source. Carry-over moves EVERY Trait of a piece onto a plain base of the same slot and the same or a higher tier
// (src/data/gear-steps.js GEAR_STEPS.carryOver, traitSlots, tierSteps); each Trait takes CARRY.partsBase + rank rare parts of its home
// ground (TRAITS[id].source; the parts are that ground's pack rows marked `part`, src/data/grounds); the fee is the twin already pinned in
// 1069 (hr_carry_fee). The rule is src/core/carry-over.js carryQuote; this file writes what the server needs to state it again:
//   hr_carry_terms    one row: tier_steps, tier_min, day_max (CARRY_DAY below, a server safety fuse)
//   hr_carry_slots    (trait_slot, equip_slot): the equip slots a Trait slot fits (a ring Trait fits either ring)
//   hr_carry_parts    (hunt_id, item_id): the rare parts of every ground a Trait calls home
//   hr_carry_need(traits) -> { <ground>: parts }   internal, the twin of carryQuote's `parts`, pinned at every Trait x every rank and at pairs
//   hr_carry_steps(traits) -> int                  internal, the twin of carryQuote's `steps`, pinned the same
//   hr_carry_ranks    (rank, item_level): the item Level each rank starts at on carried gear (src/data/carry-ranks.js)
//   hr_carry_raised(traits, item_level) -> traits  internal: the Traits as a carry onto that item Level leaves them, ranks only ever up
//   hr_carry_gained(traits, item_level) -> int     internal: the ranks that carry adds
//   hr_carry_need_at(traits, item_level), hr_carry_fee_at(traits, item_level)   internal: the whole price, parts and gold, the raise in it;
//                     all four pinned at six homes' Traits x rank x rank start, and at pairs
//
// A GROUND'S PARTS. The ground's own pack (src/data/grounds/<id>), else the packs of the monsters it spawns (the Catacombs' two wings
// read the Unmarked Catacombs' rows: src/data/catacomb-wings.js), every item there marked `part` (src/data/imbuements.js's rule). A
// Trait whose home has no part is refused: its carry could never be paid.
//
// THE FORWARD-FILE RULE: an applied file is history and is never regenerated in place; new rows are a new sequence file (OUT_NAME).
//
//   node tools/gen-carry-over.mjs            write OUT_NAME
//   node tools/gen-carry-over.mjs --check    exit 1 if OUT_NAME is not what it would write
//   node tools/gen-carry-over.mjs --selftest every refusal bites
//
// REFUSES (throws, nothing written): a tier step that is not a positive whole number, a tierMin below 0, a slot rule other than 'same', a
// Trait slot with no equip slot, a Trait whose home ground has no part, a parts base below 0, a fuse under one carry, a core quote that
// disagrees with the rule it pins (parts or steps).
// ════════════════════════════════════════════════════════════════════════
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { isMain } from '../tests/_is-main.mjs';
import { sourceQuery } from './lib/version-stamp.mjs';
import { guardLists } from './lib/whole-list.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
/* 1143 is applied history: lane loot-choices (2026-12-12) moved it to 1230, the six grounds under Level 45 becoming Trait homes (their parts
   are their monsters' uncommon drops, src/data/carry-parts.js) */
/* 1285-two-grounds-carry-over-catalogue is APPLIED history; 1301-six-grounds-carry-over-catalogue (v0.3.20, 2026-12-17): the Tanyards, the Lime Kilns, Sallow Moss, the Cobalt Delvings, the Charwood and Gallowgate open. */
/* 1301-six-grounds-carry-over-catalogue is APPLIED history (v0.3.20); 1336-bellstone-carry-over-catalogue (lane/levels-19-31, 2026-12-17, v0.3.21): Bellstone Cut opens. */
/* 1336-bellstone-carry-over-catalogue is APPLIED history (v0.3.21); 1378-carry-ranks-carry-over-catalogue (lane/carry-rank, 2026-12-20): a carried
   Trait's rank rises to what the new base holds (src/data/carry-ranks.js): hr_carry_ranks, hr_carry_raised, two price columns, and a need
   and a fee that read the Traits before and after. */
/* 1378 is carry-rank's; 1407-hunt-drops-carry-over-catalogue (lane/hunt-drops, 2026-12-20): the 18 new Traits, one a seat on each of six grounds. */
/* 1407 is APPLIED history; 1698-capes-and-jewelry-carry-over-catalogue (claude/project-thread-m51mlm, 2026-12-23): Early Start is at the Slake and Bolting
   Team at the Icehouse until Hobb's Fell and the Ox Road open, so those grounds' rare parts pay their carry (the self-check's two rows). */
/* 1905-open-quickthorn-maze-carry-over-catalogue ships in v0.3.41; 1948-trait-tops-carry-over-catalogue (claude/project-thread-m51mlm, 2026-12-24): a Trait
   that stops growing before rank III (gear-steps.js traitSizes `top`) is carried, and charged for, no higher: hr_carry_tops. */
/* 2757-traits-that-act-carry-over-catalogue (feat/traits-eight, 2026-12-24): the file before it is staged and this forward file carries it whole:
   eight Traits can be carried, each paid in its own ground's parts. */
/* 2801-fuller-grounds-carry-over-catalogue (claude/project-thread-49qmae, 2026-12-24): the file before it is staged and this forward file carries it whole:
   the sixteen can be carried, each paid in its own ground's parts. */
/* 3126-first-adventure-carry-over-catalogue (The First Adventure, 2026-12-25): 2807 is history by then and this forward file carries it whole. */
export const OUT_NAME = '3126-first-adventure-carry-over-catalogue.generated.sql';
const OUT = join(ROOT, 'supabase', 'migrations', OUT_NAME);
/* THE FUSE (a server safety clamp, not a balance number): the most carries one account may make in a UTC day. Honest play is about one
   a tier a slot (21 section 4: "it happens about once a tier a slot"), so a company of four moving up a tier with a Trait on every slot
   is 52; each carry also spends a work-hour of its hero's town day, so four heroes reach about 48 on their own. Sixty sits above both
   and caps what a defect upstream (a forged piece) could turn over in a day. */
export const CARRY_DAY = 60;
const NAME = /^[a-z0-9_]{1,64}$/;

async function load(root) {
  const v = sourceQuery(root);
  const imp = (p) => import(pathToFileURL(join(root, p)).href + v);
  const [danger, grounds, hunts, wings, co, parts, ranks] = await Promise.all([imp('src/data/danger.js'), imp('src/data/grounds/index.js'), imp('src/data/hunts.js'),
    imp('src/data/catacomb-wings.js'), imp('src/core/carry-over.js'), imp('src/data/carry-parts.js'),
    imp('src/data/carry-ranks.js')]);
  return { danger, grounds, hunts, wings, co, parts, ranks };
}

/** The part items of ground `id` (src/data/carry-parts.js carryPartsOfGround, the one rule the bag reads too: its own pack's, else the
    packs of the monsters it spawns, else those monsters' uncommon drops). Sorted, distinct. */
export function partsOfGround(id, { grounds, hunts, wings, parts }) {
  return parts.carryPartsOfGround(id, { packs: grounds.GROUND_PACKS, huntIndex: hunts.HUNT_INDEX, wings: wings.CATACOMB_WING_HUNTS });
}

/** The resolved rows of the data, refused on a defect. */
export function rowsOf(src) {
  const { GEAR_STEPS: G, CARRY, TRAITS, traitSizeOf } = src.danger;
  const co = G.carryOver || {};
  if (!(Number.isInteger(G.tierSteps) && G.tierSteps > 0)) throw new Error('gen-carry-over: tierSteps ' + G.tierSteps + ' is not a positive whole number');
  if (!(Number.isInteger(co.tierMin) && co.tierMin >= 0)) throw new Error('gen-carry-over: carryOver.tierMin ' + co.tierMin + ' lets a Trait travel down a tier');
  if (co.slot !== 'same') throw new Error('gen-carry-over: carryOver.slot ' + JSON.stringify(co.slot) + ' is not the same-slot rule the server states');
  if (!(Number.isInteger(CARRY.partsBase) && CARRY.partsBase >= 0)) throw new Error('gen-carry-over: CARRY.partsBase ' + CARRY.partsBase + ' is not a whole count');
  if (!(Number.isInteger(CARRY_DAY) && CARRY_DAY >= 1)) throw new Error('gen-carry-over: the day fuse ' + CARRY_DAY + ' is under one carry');
  const from = src.ranks.CARRY_RANK_FROM, raise = src.ranks.CARRY_RAISE;
  if (from.length !== G.traitSteps.length || from[0] !== 0 || !from.every((l, i) => Number.isInteger(l) && (i === 0 || l > from[i - 1]))) {
    throw new Error('gen-carry-over: the ranks start at item Levels ' + JSON.stringify(from) + ', which do not rise from 0 one a rank');
  }
  if (!(Number.isInteger(raise.hoursPm) && raise.hoursPm > 0 && Number.isInteger(raise.parts) && raise.parts > 0)) throw new Error('gen-carry-over: a rank gained costs nothing');
  const slots = [];
  for (const [ts, eqs] of Object.entries(G.traitSlots).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) {
    if (!NAME.test(ts) || !Array.isArray(eqs) || !eqs.length) throw new Error('gen-carry-over: the Trait slot ' + ts + ' fits no equip slot');
    for (const e of [...eqs].sort()) { if (!NAME.test(e)) throw new Error('gen-carry-over: a bad equip slot ' + e); slots.push({ ts, e }); }
  }
  const homes = [...new Set(Object.values(TRAITS).map((t) => t.source))].sort();
  const parts = [];
  for (const g of homes) {
    const list = partsOfGround(g, src);
    if (!list.length) throw new Error('gen-carry-over: ' + g + ' is a Trait\'s home and has no part to pay its carry');
    for (const it of list) { if (!NAME.test(it)) throw new Error('gen-carry-over: a bad part id ' + it); parts.push({ g, it }); }
  }
  /* the Traits that stop growing before the last rank (gear-steps.js traitSizes `top`): a carry raises one no higher */
  const topOf = (id) => traitSizeOf(TRAITS[id]).top || G.traitSteps.length;
  const tops = Object.keys(TRAITS).filter((id) => topOf(id) < G.traitSteps.length).sort().map((id) => ({ id, top: topOf(id) }));
  /* THE PINS: every Trait at every rank alone, and pairs (one of the same home, one of two homes): the core's quote is the rule */
  const ranks = G.traitSteps.length;
  const ids = Object.keys(TRAITS).sort();
  const pins = [];
  const pin = (traits) => {
    const slot = TRAITS[traits[0].id].slot;
    const q = src.co.carryQuote({ slot, tier: 1, traits }, { slot, tier: 1, traits: [], itemLevel: 20 });
    if (!q || q.ok !== true) throw new Error('gen-carry-over: the core refuses ' + JSON.stringify(traits) + ': ' + JSON.stringify(q));
    let steps = 0; const want = {};
    for (const t of traits) { want[TRAITS[t.id].source] = (want[TRAITS[t.id].source] || 0) + CARRY.partsBase + t.rank; steps += G.traitSteps[t.rank - 1]; }
    if (JSON.stringify(Object.entries(q.parts).sort()) !== JSON.stringify(Object.entries(want).sort()) || q.steps !== steps) {
      throw new Error('gen-carry-over: the core quotes ' + JSON.stringify(traits) + ' as ' + JSON.stringify({ parts: q.parts, steps: q.steps }) + ', the rule says ' + JSON.stringify({ parts: want, steps }));
    }
    pins.push({ traits, parts: q.parts, steps: q.steps });
  };
  for (const id of ids) for (let r = 1; r <= ranks; r++) pin([{ id, rank: r }]);
  const bySource = new Map();
  for (const id of ids) { const s = TRAITS[id].source; if (!bySource.has(s)) bySource.set(s, []); bySource.get(s).push(id); }
  const same = [...bySource.values()].find((l) => l.length >= 2);
  if (same) pin([{ id: same[0], rank: 1 }, { id: same[1], rank: ranks }]);
  const two = [...bySource.values()].filter((l) => l.length).map((l) => l[0]);
  if (two.length >= 2) pin([{ id: two[0], rank: ranks }, { id: two[1], rank: 2 <= ranks ? 2 : 1 }]);
  /* THE RAISE'S PINS: each rank of one Trait of six homes (every Trait's own need is pinned above), and the pairs, onto each rank's first item Level, the last one under it, and the top */
  const raises = [];
  const levels = [...new Set([...from, ...from.slice(1).map((l) => l - 1), 160])].sort((a, b) => a - b);
  const sample = [...bySource.values()].slice(0, 6).map((l) => l[0]).concat(tops.map((x) => x.id));
  const lists = [...sample.flatMap((id) => G.traitSteps.map((_, i) => [{ id, rank: i + 1 }])), ...pins.filter((p) => p.traits.length > 1).map((p) => p.traits)];
  for (const traits of lists) for (const il of levels) {
    const slot = TRAITS[traits[0].id].slot;
    const qt = src.co.carryQuote({ slot, tier: 0, traits }, { slot, tier: Math.floor(il / G.tierSteps), traits: [], itemLevel: il });
    if (!qt || qt.ok !== true) throw new Error('gen-carry-over: the core refuses ' + JSON.stringify(traits) + ' onto ' + il);
    const top = from.filter((l) => il >= l).length;
    if (!qt.traits.every((x, i) => x.id === traits[i].id && x.rank === Math.max(traits[i].rank, Math.min(top, topOf(x.id))))) throw new Error('gen-carry-over: the core carries ' + JSON.stringify(traits) + ' onto ' + il + ' as ' + JSON.stringify(qt.traits));
    raises.push({ traits, il, after: qt.traits, parts: qt.parts, fee: qt.fee });
  }
  return { from, raise, raises, tops, tierSteps: G.tierSteps, tierMin: co.tierMin, dayMax: CARRY_DAY, slots, parts, homes, pins };
}

const q = (s) => "'" + String(s).replace(/'/g, "''") + "'";
const chunk = (rows, n) => { const out = []; for (let i = 0; i < rows.length; i += n) out.push(rows.slice(i, i + n).join(', ')); return out.join(',\n  '); };
const jsonOf = (o) => q(JSON.stringify(o)) + '::jsonb';

export function buildSql(...a) { return guardLists(buildSqlRaw(...a), OUT_NAME); }
function buildSqlRaw(r) {
  return `-- ════════════════════════════════════════════════════════════════════════
-- Hearthrise — CARRY-OVER'S CATALOGUE: THE TIER RULE, THE SLOTS, EVERY HOME GROUND'S PARTS  (GENERATED — DO NOT EDIT)
--
--   Generated by tools/gen-carry-over.mjs from src/data/gear-steps.js (GEAR_STEPS.tierSteps, carryOver, traitSlots, traitSteps, CARRY),
--   src/data/traits.js (each Trait's home, through danger.js), src/data/grounds (each home's parts) and src/core/carry-over.js (the rule the
--   twins are pinned to). Any hand edit FAILS \`node tools/gen-carry-over.mjs --check\`.
--
-- WHAT (lane/carry-over, backend-architect, 2026-12-05; 21-flame-temper-imbue-loot.md section 2.3, D-6): what 1144-carry-over.sql states the
-- rule with, so none is typed twice: hr_carry_terms (one row: tier_steps ${r.tierSteps}, tier_min ${r.tierMin}, day_max ${r.dayMax}), hr_carry_slots
-- (${r.slots.length} rows), hr_carry_parts (${r.parts.length} parts of ${r.homes.length} home grounds), rewritten whole; hr_carry_need(traits) and
-- hr_carry_steps(traits), internal (no client grant), the twins of carry-over.js carryQuote's parts and steps, pinned at ${r.pins.length} quotes
-- (§3). The fee's twin is 1069's hr_carry_fee; the levers it reads (hr_carry_rules) are 1069's.
-- A CARRIED TRAIT GROWS (lane/carry-rank, 2026-12-20): hr_carry_ranks (${r.from.length} rows), the two raise prices on hr_carry_terms, and
-- hr_carry_tops (${r.tops.length} rows: the Traits that stop growing), and hr_carry_raised, hr_carry_gained, hr_carry_need_at and hr_carry_fee_at, internal, pinned at ${r.raises.length} quotes of the core.
-- ORDER: before 1379-carry-ranks.sql (the reader of the four new functions); after 1071 (hr_piece_traits, each Trait's home) and 1069
--   (hr_carry_rules). Idempotent: the tables are made if missing and their rows rewritten whole, the functions restated, so a second apply
--   is byte-identical. No begin/commit (CLAUDE.md §2).
-- EXPLOIT SURFACE: none added. Catalogue tables, RLS on, no policy, no grant to any client role; two internal functions revoked from every
-- client role. No value moves here. ON THE PRE-EA SECURITY LIST as the price and the parts of carry-over (13-security-list.md S-73).
-- REVERSIBLE: drop the two functions and the three tables (after 1144-carry-over.sql's readers are gone).
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS ─────────────────────────────────────────────────────────
do $mig$
begin
  if to_regclass('public.hr_piece_traits') is null then
    raise exception 'PRECONDITION: the Trait catalogue first (1071-trait-pieces-catalogue.generated.sql: hr_piece_traits)'; end if;
  if to_regclass('public.hr_carry_rules') is null or to_regprocedure('public.hr_carry_fee(integer,integer)') is null then
    raise exception 'PRECONDITION: the carry levers first (1069-gear-phase-b-flame-temper-catalogue.generated.sql: hr_carry_rules, hr_carry_fee)'; end if;
end $mig$;

-- ── §1 THE TABLES ────────────────────────────────────────────────────────────
create table if not exists public.hr_carry_terms (
  id         boolean primary key default true check (id),
  tier_steps int not null check (tier_steps > 0),
  tier_min   int not null check (tier_min >= 0),
  day_max    int not null check (day_max >= 1)
);
create table if not exists public.hr_carry_slots (
  trait_slot text not null check (trait_slot ~ '^[a-z0-9_]{1,32}$'),
  equip_slot text not null check (equip_slot ~ '^[a-z0-9_]{1,32}$'),
  primary key (trait_slot, equip_slot)
);
create table if not exists public.hr_carry_parts (
  hunt_id text not null check (hunt_id ~ '^[a-z0-9_]{1,64}$'),
  item_id text not null check (item_id ~ '^[a-z0-9_]{1,64}$'),
  primary key (hunt_id, item_id)
);
alter table public.hr_carry_terms add column if not exists raise_hours_pm int not null default ${r.raise.hoursPm} check (raise_hours_pm > 0);
alter table public.hr_carry_terms add column if not exists raise_parts int not null default ${r.raise.parts} check (raise_parts > 0);
create table if not exists public.hr_carry_ranks (
  rank       int primary key check (rank >= 1),
  item_level int not null unique check (item_level >= 0)
);
create table if not exists public.hr_carry_tops (
  trait_id text primary key check (trait_id ~ '^[a-z0-9_]{1,32}$'),
  top_rank int not null check (top_rank >= 1)
);
do $mig$
declare t text;
begin
  foreach t in array array['hr_carry_terms', 'hr_carry_slots', 'hr_carry_parts', 'hr_carry_ranks', 'hr_carry_tops'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from public, anon, authenticated, service_role', t);
  end loop;
end $mig$;
comment on table public.hr_carry_terms is '${OUT_NAME}: carry-over''s tier rule (a tier is tier_steps item Levels; the new base at least tier_min tiers over the piece''s) and its day fuse an account; raise_hours_pm and raise_parts are what each Trait rank a carry adds costs. Generated; no client read.';
comment on table public.hr_carry_ranks is '${OUT_NAME}: the item Level each Trait rank starts at on carried gear (src/data/carry-ranks.js). Generated; no client read.';
comment on table public.hr_carry_tops is '${OUT_NAME}: the Traits a carry raises no higher than top_rank, for a higher rank adds nothing (src/data/gear-steps.js traitSizes). Generated; no client read.';
comment on table public.hr_carry_slots is '${OUT_NAME}: the equip slots a Trait slot fits (gear-steps.js traitSlots). Generated; no client read.';
comment on table public.hr_carry_parts is '${OUT_NAME}: the rare parts of each ground a Trait calls home, any mix of which pays its carry. Generated; no client read.';

-- ── §2 THE ROWS (rewritten whole) ────────────────────────────────────────────
insert into public.hr_carry_terms (id, tier_steps, tier_min, day_max, raise_hours_pm, raise_parts) values (true, ${r.tierSteps}, ${r.tierMin}, ${r.dayMax}, ${r.raise.hoursPm}, ${r.raise.parts})
on conflict (id) do update set tier_steps = excluded.tier_steps, tier_min = excluded.tier_min, day_max = excluded.day_max,
  raise_hours_pm = excluded.raise_hours_pm, raise_parts = excluded.raise_parts;
delete from public.hr_carry_ranks;
insert into public.hr_carry_ranks (rank, item_level) values ${r.from.map((l, i) => `(${i + 1}, ${l})`).join(', ')};
delete from public.hr_carry_tops;
insert into public.hr_carry_tops (trait_id, top_rank) values ${r.tops.map((x) => `(${q(x.id)}, ${x.top})`).join(', ')};
delete from public.hr_carry_slots s where (s.trait_slot, s.equip_slot) not in (values
  ${chunk(r.slots.map((s) => `(${q(s.ts)}, ${q(s.e)})`), 6)});
insert into public.hr_carry_slots (trait_slot, equip_slot) values
  ${chunk(r.slots.map((s) => `(${q(s.ts)}, ${q(s.e)})`), 6)}
on conflict (trait_slot, equip_slot) do nothing;
delete from public.hr_carry_parts p where (p.hunt_id, p.item_id) not in (values
  ${chunk(r.parts.map((p) => `(${q(p.g)}, ${q(p.it)})`), 4)});
insert into public.hr_carry_parts (hunt_id, item_id) values
  ${chunk(r.parts.map((p) => `(${q(p.g)}, ${q(p.it)})`), 4)}
on conflict (hunt_id, item_id) do nothing;

-- ── §2b THE TWINS (internal; plpgsql, so a call is plan-cached) ──────────────
create or replace function public.hr_carry_need(p_traits jsonb)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$
declare v jsonb := '{}'::jsonb; t jsonb; v_base int; v_ranks int; v_src text; v_rank int;
begin
  -- CARRY-OVER (${OUT_NAME}; src/core/carry-over.js carryQuote \`parts\`): parts_base + rank rare parts of each Trait's home ground, summed
  -- by ground. null for a list that is not one: an unknown Trait, a rank outside 1..the ranks, no Trait at all.
  select c.parts_base, array_length(c.trait_steps, 1) into v_base, v_ranks from public.hr_carry_rules c where c.id = 1;
  if v_base is null or jsonb_typeof(p_traits) is distinct from 'array' or jsonb_array_length(p_traits) = 0 then return null; end if;
  for t in select value from jsonb_array_elements(p_traits) loop
    if jsonb_typeof(t) <> 'object' or coalesce(t->>'rank', '') !~ '^[0-9]{1,2}$' then return null; end if;
    v_rank := (t->>'rank')::int;
    select pt.source into v_src from public.hr_piece_traits pt where pt.trait_id = t->>'id';
    if v_src is null or v_rank < 1 or v_rank > v_ranks then return null; end if;
    v := v || jsonb_build_object(v_src, coalesce((v->>v_src)::int, 0) + v_base + v_rank);
  end loop;
  return v;
end $fn$;
revoke execute on function public.hr_carry_need(jsonb) from public, anon, authenticated, service_role;

create or replace function public.hr_carry_steps(p_traits jsonb)
returns int language plpgsql stable set search_path = public, pg_catalog as $fn$
declare v int := 0; t jsonb; v_steps int[]; v_rank int;
begin
  -- CARRY-OVER (${OUT_NAME}; src/core/carry-over.js carryQuote \`steps\`): the sum of each Trait's traitSteps at its rank, the steps the fee
  -- (hr_carry_fee) prices. null for a list hr_carry_need refuses.
  if public.hr_carry_need(p_traits) is null then return null; end if;
  select c.trait_steps into v_steps from public.hr_carry_rules c where c.id = 1;
  for t in select value from jsonb_array_elements(p_traits) loop
    v_rank := (t->>'rank')::int;
    v := v + v_steps[v_rank];
  end loop;
  return v;
end $fn$;
revoke execute on function public.hr_carry_steps(jsonb) from public, anon, authenticated, service_role;

create or replace function public.hr_carry_raised(p_traits jsonb, p_item_level int)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$
declare v jsonb := '[]'::jsonb; t jsonb; v_top int;
begin
  -- CARRY-OVER (${OUT_NAME}; src/core/carry-over.js carryQuote \`traits\`): the Traits as a carry onto item Level p_item_level leaves them, in
  -- their order: each at the highest rank that gear holds (hr_carry_ranks) and that adds anything (hr_carry_tops), never under the rank it has. Every other key of a Trait stays.
  -- null for a list hr_carry_need refuses, or no item Level.
  if p_item_level is null or public.hr_carry_need(p_traits) is null then return null; end if;
  select max(r.rank) into v_top from public.hr_carry_ranks r where r.item_level <= p_item_level;
  if v_top is null then return null; end if;
  for t in select value from jsonb_array_elements(p_traits) with ordinality e(value, n) order by e.n loop
    v := v || jsonb_build_array(t || jsonb_build_object('rank', greatest((t->>'rank')::int, least(v_top, coalesce((select p.top_rank from public.hr_carry_tops p where p.trait_id = t->>'id'), v_top)))));
  end loop;
  return v;
end $fn$;

create or replace function public.hr_carry_gained(p_traits jsonb, p_item_level int)
returns int language sql stable set search_path = public, pg_catalog as $fn$
  -- CARRY-OVER (${OUT_NAME}): the ranks a carry onto item Level p_item_level adds, all Traits together; null where hr_carry_raised is.
  select (select sum((a.value->>'rank')::int) from jsonb_array_elements(x.after) a)::int - (select sum((b.value->>'rank')::int) from jsonb_array_elements(p_traits) b)::int
    from (select public.hr_carry_raised(p_traits, p_item_level) as after) x where x.after is not null
$fn$;

create or replace function public.hr_carry_need_at(p_traits jsonb, p_item_level int)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$
declare v_after jsonb; v jsonb; b record; v_more int;
begin
  -- CARRY-OVER (${OUT_NAME}; src/core/carry-over.js carryQuote \`parts\`): hr_carry_need at the ranks the Traits end with, and raise_parts more
  -- of a Trait's home for each rank it gains. null where hr_carry_raised is.
  v_after := public.hr_carry_raised(p_traits, p_item_level);
  if v_after is null then return null; end if;
  v := public.hr_carry_need(v_after);
  select t.raise_parts into v_more from public.hr_carry_terms t where t.id;
  for b in select pt.source, sum((a.value->>'rank')::int - (o.value->>'rank')::int)::int as gained
             from jsonb_array_elements(p_traits) with ordinality o(value, n)
             join jsonb_array_elements(v_after) with ordinality a(value, n) on a.n = o.n
             join public.hr_piece_traits pt on pt.trait_id = o.value->>'id' group by pt.source loop
    v := v || jsonb_build_object(b.source, (v->>b.source)::int + b.gained * v_more);
  end loop;
  return v;
end $fn$;

create or replace function public.hr_carry_fee_at(p_traits jsonb, p_item_level int)
returns bigint language plpgsql stable set search_path = public, pg_catalog as $fn$
declare v_after jsonb;
begin
  -- CARRY-OVER (${OUT_NAME}; src/core/carry-over.js carryQuote \`fee\`): hr_carry_fee at the ranks the Traits end with, and raise_hours_pm
  -- milli-hours of the new base's wage for each rank gained, rounded up (raiseFee). null where hr_carry_raised is.
  v_after := public.hr_carry_raised(p_traits, p_item_level);
  if v_after is null then return null; end if;
  return public.hr_carry_fee(public.hr_carry_steps(v_after), p_item_level)
       + (select ceil(public.hr_carry_gained(p_traits, p_item_level)::numeric * t.raise_hours_pm * public.hr_wage(greatest(1, p_item_level)) / 1000)::bigint
            from public.hr_carry_terms t where t.id);
end $fn$;
do $mig$
declare v_fn text;
begin
  foreach v_fn in array array['hr_carry_raised', 'hr_carry_gained', 'hr_carry_need_at', 'hr_carry_fee_at'] loop
    execute format('revoke all on function public.%I(jsonb,integer) from public, anon, authenticated, service_role', v_fn);
  end loop;
end $mig$;

-- ── §3 SELF-CHECK (CLAUDE.md §4) ─────────────────────────────────────────────
do $mig$
declare v_r record;
begin
  if (select count(*) from public.hr_carry_terms) <> 1 or (select count(*) from public.hr_carry_slots) <> ${r.slots.length}
     or (select count(*) from public.hr_carry_parts) <> ${r.parts.length} then
    raise exception 'VERIFY(a): the catalogue holds the wrong counts'; end if;
  /* every Trait's home has a part to pay its carry, and every Trait slot fits an equip slot */
  if exists (select 1 from public.hr_piece_traits t where not exists (select 1 from public.hr_carry_parts p where p.hunt_id = t.source))
     or exists (select 1 from public.hr_piece_traits t where not exists (select 1 from public.hr_carry_slots s where s.trait_slot = t.slot)) then
    raise exception 'VERIFY(a): a Trait whose home has no part, or whose slot fits nothing'; end if;
  if exists (select 1 from unnest(array['anon', 'authenticated']) g(r)
              where has_table_privilege(g.r, 'public.hr_carry_terms', 'select') or has_table_privilege(g.r, 'public.hr_carry_slots', 'select')
                 or has_table_privilege(g.r, 'public.hr_carry_parts', 'select')
                 or has_function_privilege(g.r, 'public.hr_carry_need(jsonb)', 'execute') or has_function_privilege(g.r, 'public.hr_carry_steps(jsonb)', 'execute')
                 or has_table_privilege(g.r, 'public.hr_carry_ranks', 'select')
                 or has_function_privilege(g.r, 'public.hr_carry_raised(jsonb,integer)', 'execute') or has_function_privilege(g.r, 'public.hr_carry_gained(jsonb,integer)', 'execute')
                 or has_function_privilege(g.r, 'public.hr_carry_need_at(jsonb,integer)', 'execute') or has_function_privilege(g.r, 'public.hr_carry_fee_at(jsonb,integer)', 'execute')) then
    raise exception 'VERIFY(b): a client role reads the carry catalogue'; end if;
  for v_r in select * from (values
  ${chunk(r.pins.map((p) => `(${jsonOf(p.traits)}, ${jsonOf(p.parts)}, ${p.steps})`), 3)}) p(traits, parts, steps) loop
    if public.hr_carry_need(v_r.traits) is distinct from v_r.parts or public.hr_carry_steps(v_r.traits) is distinct from v_r.steps then
      raise exception 'VERIFY(c): % carries as % parts and % steps in SQL, % and % in the core', v_r.traits, public.hr_carry_need(v_r.traits),
        public.hr_carry_steps(v_r.traits), v_r.parts, v_r.steps; end if;
  end loop;
  if public.hr_carry_need('[]'::jsonb) is not null or public.hr_carry_need('[{"id": "no_such_trait", "rank": 1}]'::jsonb) is not null
     or public.hr_carry_need('[{"id": "file_breaker", "rank": 9}]'::jsonb) is not null or public.hr_carry_need('[{"id": "file_breaker", "rank": "1.5"}]'::jsonb) is not null
     or public.hr_carry_steps('[{"id": "file_breaker", "rank": 0}]'::jsonb) is not null then
    raise exception 'VERIFY(c): a list that is no Trait list was priced'; end if;
  for v_r in select * from (values
  ${chunk(r.raises.map((p) => `(${jsonOf(p.traits)}, ${p.il}, ${jsonOf(p.after)}, ${jsonOf(p.parts)}, ${p.fee}::bigint)`), 2)}) p(traits, il, after, parts, fee) loop
    if public.hr_carry_raised(v_r.traits, v_r.il) is distinct from v_r.after or public.hr_carry_need_at(v_r.traits, v_r.il) is distinct from v_r.parts
       or public.hr_carry_fee_at(v_r.traits, v_r.il) is distinct from v_r.fee then
      raise exception 'VERIFY(d): % onto item Level % carries as %, % parts, % gold in SQL; %, % and % in the core', v_r.traits, v_r.il, public.hr_carry_raised(v_r.traits, v_r.il),
        public.hr_carry_need_at(v_r.traits, v_r.il), public.hr_carry_fee_at(v_r.traits, v_r.il), v_r.after, v_r.parts, v_r.fee; end if;
  end loop;
  if public.hr_carry_raised('[{"id": "no_such_trait", "rank": 1}]'::jsonb, 80) is not null or public.hr_carry_fee_at('[]'::jsonb, 80) is not null
     or public.hr_carry_need_at('[{"id": "file_breaker", "rank": 1}]'::jsonb, null) is not null then
    raise exception 'VERIFY(d): a list that is no Trait list, or no item Level, was raised'; end if;
  raise notice 'gen-carry-over: % slots, % parts of % homes, the twins pinned at % quotes and % raises; all green', ${r.slots.length}, ${r.parts.length}, ${r.homes.length}, ${r.pins.length}, ${r.raises.length};
end $mig$;
`;
}

export async function generate(root = ROOT) { return buildSql(rowsOf(await load(root))); }

async function selftest() {
  const base = await load(ROOT);
  const bites = [];
  const tryRows = (name, patch) => {
    try { rowsOf({ ...base, ...patch(base) }); bites.push(name + ': NOT refused'); } catch { /* refused */ }
  };
  const D = base.danger, G = D.GEAR_STEPS;
  const withG = (g) => ({ danger: { ...D, GEAR_STEPS: { ...G, ...g } } });
  tryRows('a tier of no steps', () => withG({ tierSteps: 0 }));
  tryRows('a carry onto a lower tier', () => withG({ carryOver: { slot: 'same', tierMin: -1 } }));
  tryRows('a carry across slots', () => withG({ carryOver: { slot: 'any', tierMin: 0 } }));
  tryRows('a Trait slot that fits nothing', () => withG({ traitSlots: { ...G.traitSlots, ring: [] } }));
  tryRows('a negative parts base', () => ({ danger: { ...D, CARRY: { ...D.CARRY, partsBase: -1 } } }));
  tryRows('a rank that starts under the one before it', (b) => ({ ranks: { ...b.ranks, CARRY_RANK_FROM: [0, 80, 40] } }));
  tryRows('a rank gained for nothing', (b) => ({ ranks: { ...b.ranks, CARRY_RAISE: { ...b.ranks.CARRY_RAISE, hoursPm: 0 } } }));
  tryRows('a core that raises no rank', () => ({ co: { ...base.co, carryQuote: (f, t) => { const r = base.co.carryQuote(f, t); return r.ok ? { ...r, traits: f.traits } : r; } } }));
  tryRows('a Trait whose home has no part', () => ({ danger: { ...D, TRAITS: { ...D.TRAITS, x_trait: { ...Object.values(D.TRAITS)[0], source: 'nowhere_at_all' } } } }));
  tryRows('a core that quotes other parts', () => ({ co: { ...base.co, carryQuote: (f, t) => { const r = base.co.carryQuote(f, t); return r.ok ? { ...r, parts: Object.fromEntries(Object.entries(r.parts).map(([k, n]) => [k, n + 1])) } : r; } } }));
  tryRows('a core that quotes other steps', () => ({ co: { ...base.co, carryQuote: (f, t) => { const r = base.co.carryQuote(f, t); return r.ok ? { ...r, steps: r.steps + 1 } : r; } } }));
  /* the pins reach every Trait, every rank, and a pair of each kind */
  { const r = rowsOf(base); const ids = Object.keys(D.TRAITS);
    if (!ids.every((id) => r.pins.some((p) => p.traits.length === 1 && p.traits[0].id === id && p.traits[0].rank === G.traitSteps.length))) bites.push('the twins are not pinned at every Trait');
    if (r.pins.filter((p) => p.traits.length === 2).length < 2) bites.push('the twins are not pinned at a pair of one home and a pair of two');
    if (!r.homes.every((h) => r.parts.some((p) => p.g === h))) bites.push('a home ground carries no part row'); }
  /* the Catacombs' wings read their pack's parts through the monsters they spawn */
  { const wing = Object.values(D.TRAITS).map((t) => t.source).find((s) => /^catacomb_/.test(s));
    if (wing && !partsOfGround(wing, base).length) bites.push('a wing reads no part from the pack its monsters live in'); }
  if (bites.length) { console.error('gen-carry-over --selftest FAILED:\n  ' + bites.join('\n  ')); process.exit(1); }
  console.log('gen-carry-over --selftest: 11 refusals bite, the twins pinned at every Trait, rank and pair kind, every home carries parts');
}

if (isMain(import.meta.url)) {
  if (process.argv.includes('--selftest')) await selftest();
  else {
    const sql = await generate();
    if (process.argv.includes('--check')) {
      const have = await readFile(OUT, 'utf8').catch(() => '');
      if (have.replace(/\r/g, '') !== sql) { console.error('gen-carry-over --check FAILED: ' + OUT_NAME + ' is stale. Run: node tools/gen-carry-over.mjs'); process.exit(1); }
      console.log('gen-carry-over --check: catalogue matches src/data');
    } else {
      await writeFile(OUT, sql);
      console.log('wrote ' + OUT);
    }
  }
}
