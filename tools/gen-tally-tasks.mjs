#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/gen-tally-tasks.mjs — GENERATE TAMSIN'S TALLY CATALOGUE.
//
// src/data/tally-tasks.js is the single source of the kill tasks (the monster,
// the ground, the count, the gold; their materials src/data/tally-materials.js) and their rules; the loot
// bands (src/data/monsters.js `band: 'scarce'` rows, src/data/loot-bands.js) are
// the single source of what Tamsin can pick. Postgres must know both to do what
// only it may: count the server's kills against a held task, pay it once, and
// pick the next piece the hero has not been given. Emitted here as:
//   hr_tally_config     the held / paid-per-day limits, the weights, her slot order
//   hr_tally_tasks      one row per task (upserted: held tasks point at it)
//   hr_tally_pieces     per ground, every Scarce ARMOUR piece its creatures drop,
//                       with its weight, slot and tier (weapons are not picked)
//   hr_tally_materials  per task, the materials she gives once every piece is given
//   hr_tally_tiers      every item a hero can wear in one of her slots, with its gear
//                       tier, so her pick skips a slot the hero already wears at the
//                       piece's tier or better (2027-04-08-tally-worn.sql)
//
//   Regenerate:  node tools/gen-tally-tasks.mjs
//   Verify:      node tools/gen-tally-tasks.mjs --check     (exit 1 on drift)
//   Selftest:    node tools/gen-tally-tasks.mjs --selftest  (every refusal bites)
//
// REFUSES (throws, nothing written): any problem validateTallyTasks() names; a task
// whose hunt has no ground, or whose monster does not spawn on that ground; a
// ground with no Scarce armour piece (the pick would be materials only: said
// loudly, never silently); a Scarce piece that is not an item, has no slot or
// no armour weight; a slot in her order that no item is worn in (the worn check
// would compare against nothing).
// ════════════════════════════════════════════════════════════════════════
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { isMain } from '../tests/_is-main.mjs';
import { wholeViewOrRerun, foldedPacks } from './pack/whole.mjs';
import { packIds, GROUNDS_DIR } from './pack/files.mjs';
import { guardLists } from './lib/whole-list.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
/* 2026-12-23-tally-catalogue.generated.sql, 2027-02-21-tally-glade-steel.generated.sql (the Wickstead task, then the
   Glade's Steel) and 2027-04-03-tally-first-rats.generated.sql (the Cellar's count of 25 with the held-row step,
   lane/b-first-ten-build, 2026-11-10) are history. The tier book her pick reads to skip a slot the hero already wears
   (lane/c-tally-reward-worn, 2026-11-11) lands in this forward file, which rewrites the same tables, keeps the held-row
   step and adds hr_tally_tiers; 2027-04-08-tally-worn.sql, the pick that reads it, applies right after.
   2027-04-08-tally-worn.generated.sql is APPLIED history too. TIER 7'S NAMES (lane/b-barrow-numbers, Tyler 2026-11-14: Dawnhide and
   Duskweave): hr_tally_tiers names every wearable item, so the twelve tier-7 leather and cloth ids move with the items catalogue
   (2027-04-17-barrow-data-items-catalogue) in 2027-04-21-tally-tier7-names.generated.sql, APPLIED history now. KRELL'S UNIQUE LEGS
   (lane/c-krell-uniques, 2026-11-15; Tyler 2026-11-14: "a pair of pally legs"): the Banded Legguards are a new wearable in one of her
   slots (tier 7 pants), so hr_tally_tiers gains their row in this forward file, the same full rewrite of the same tables: without it
   her pick would read a hero in them as wearing nothing on the legs and hand over pants under them. No function body moves.
   2027-04-25-tally-krell-uniques.generated.sql is APPLIED history now. THE CATACOMB ARMOR (lane/c-catacombs, 2026-11-18): the twelve
   Bronze and Silver helmets and boots the Hearth Chest's Catacomb keys pay (src/data/catacomb-armor.js, shipped by
   2027-05-08-catacombs-items-catalogue) are wearables in two of her slots, so hr_tally_tiers gains their twelve rows in this forward
   file, the same full rewrite of the same tables (167 worn tiers, was 155): without it her pick would read a hero in a Tinker's Kettle as
   wearing no helmet and hand over one under it. No function body moves; no task, piece, material or gold moves. It applies LAST of
   v0.2.140's staged files, after the jewelry sample's 2027-05-09 files (the Coordinator's order, 2026-11-18), so the tier book it
   writes is generated over every item those files serve. 2027-05-10-tally-catacomb-armor.generated.sql is APPLIED history now (v0.2.140).
   THE GOLD AND PLATINUM CATACOMB ARMOR (lane/d-catacomb-gold-platinum, 2026-11-18): the twelve Gold and Platinum pieces ship (shipped by
   2027-05-12-catacomb-gold-platinum-items-catalogue), so hr_tally_tiers gains their twelve rows in this forward file, the same full rewrite
   of the same tables, for the same reason. No function body moves; no task, piece, material or gold moves. ORDER: after this lane's items
   catalogue. */
/* THE APPROVED CUTS (lane/c-approved-cuts, 2026-11-20; build plan L10): the three boss-forged body pieces leave hr_items
   (1033-approved-cuts-items-catalogue), so the tier book loses their rows in this forward file, the same full rewrite of the same
   tables. No task, piece, material or gold moves. ORDER: after 1033. */
/* THE NAMED PIECES CUT (lane/named-pieces, 2026-11-23, 28-named-pieces.md): the cut named pieces leave hr_items and hr_item_slots
   (1065-named-pieces-items-catalogue), so the tier book loses their rows in this forward file, the same full rewrite of the same tables.
   No task, piece, material or gold moves. ORDER: after 1065. */
/* TL-1 (lane/qa11-server, 2026-12-02; 12-targets section 17): three counts (Gray Wolves 200 -> 60, Turncoats 50 -> 20, Glade Poachers 60 -> 35) so a
   lone hero finishes in about 2 h. 1066 is history from here. The held-row step is GONE with it: 1066 and before brought a held copy down to a cut
   count, and TL-1 rules an open task keeps the count it was taken at (the first take after the cut reads the row). No file after this one writes
   hero_tally_tasks. No gold, piece or material moves. */
/* TL-2 (lane/qa12-design, 2026-12-03; 12-targets section 22): eight counts again (the slowest lone way to fight finishes in 2.5 h, so three fit in a 10 h
   day), read by a hero at its ground's floor in its floor kit. 1113 is history from here, still STAGED ahead of this file. No gold, piece or material moves. */
/* lane/levers-1208 (2026-12-08): the first rat task's count 15 -> 30 (the Cellar's rats die about twice as fast). 1118 is applied history. */
/* THE THICKET LADDER (lane/d-tally-pacing, 2026-12-09): two new Thicket tasks (Gray Wolf Pups 10, Briarcoat Wolves 12) and the Gray Wolves 45 -> 20, with their
   gold and materials. 1188 is applied history. No function body moves. */
/* GEAR CUTS (thread "Add real sell-or-use loot choices", 2026-12-13, 30-gear-cuts.md): every cut armor piece is a wearable in her slots at its
   base's tier, so hr_tally_tiers gains their rows in this forward file (without it her pick reads a hero in a Reinforced Iron Helm as wearing no
   helmet). 1193 is applied history. No task, piece, material or gold moves. ORDER: after 1232. */
/* 1248-gear-cuts-tally-catalogue is APPLIED history (v0.3.11); 1254-new-grounds-tally-catalogue (lane/v0312-grounds, 2026-12-14): Hask's Ford re-cut
   40-52 and the staged rows of Bellstone Cut, Hobb's Fell and the Saltings, on top of the gear cuts (re-derived from claude/project-thread-iyvgdp's 1247). */
/* THE FIRST TASK FITS ITS HUNT AGAIN (lane/newcomer-1217, 2026-12-17): Tamsin's Giant Rats 30 -> 18. 1254 is applied history. No gold, piece or material moves. */
/* THE FIRST TASK FITS THE QUICK CELLAR (lane/cellar-pace, 2026-12-19): Tamsin's Giant Rats 18 -> 9. 1277 is applied history. No gold, piece or material moves. */
/* 1397-banded-armor-tally-catalogue (lane/playtest-loop, 2026-12-20; src/data/banded-armor.js): 1354 is staged before it and this forward file carries it
   whole. The eighteen banded armor pieces are added; no row moves. */
/* THE DAILY BOARD (2026-12-22, backlog brief 2): 1405 is applied history. Nine tasks from Wickstead to the Warrens, Bellstone Cut's first, and five
   new columns: what each task does on the daily board (src/data/tally-tasks.js boardFacts). 1555-tally-daily-board.sql reads them, behind its switch. */
/* THE EARLY GROUND LEVELS (owner 2026-12-22): 1554-tally-daily-catalogue.generated.sql is history; Tamsin's catalogue whole: the Sewer comes before the Thicket, the Rat King pays 4600 gp (was 4700). */
/* TWO GIANT RATS (2026-12-25): the Cellar's one walk holds three. */
/* MASTERWORK (2026-12-27): 3128 is applied history; the Masterwork Steel Platebody gets its tier, before the job that makes it (3318). */
/* THE GROUNDS WITH NO TASK (2026-12-27): 3316 comes before it. Nineteen tasks on the eleven open grounds that had none, with their pieces and
   materials; no function body moves and no older task's count, gold, piece or material does. */
/* MASTERWORK (2026-12-27): 3360 is staged before it; every Masterwork armor piece has its tier, before the jobs that make them (3385). */
export const OUT_FILE = '3383-masterwork-level-30-tally-catalogue.generated.sql';
const OUT = join(ROOT, 'supabase', 'migrations', OUT_FILE);

/**
 * AN ITEM'S GEAR TIER, the one rule both sides of "at that tier or better" read: its `tier`, the rung of the material
 * ladder it is made on (src/data/gear-tiers.js MATERIAL_TIERS); a named piece with no `tier` takes the rung its Level
 * requirement is worn at (gear is worn by Level, Tyler 2026-10-24: the highest rung whose level it meets); else 1.
 * @param {object} it      an src/data/items.js row
 * @param {object[]} [ladder]  MATERIAL_TIERS (absent: the Level fallback is skipped)
 */
export function gearTier(it, ladder) {
  if (Number.isInteger(it.tier)) return it.tier;
  let t = 1;
  for (const m of ladder || []) if (Number.isFinite(it.reqLv) && it.reqLv >= m.level && m.tier > t) t = m.tier;
  return t;
}

/**
 * HER TIER BOOK: every item a hero can wear in one of her slots (slotOrder), with its gear tier, sorted by id. Her pick
 * skips a piece when the hero's worn item in that piece's slot is in this book at the piece's tier or higher, whatever
 * its weight (designer 2026-11-11, fun re-read #3: "skips a slot the hero already wears at that tier or better").
 */
export function wornTiers(refs) {
  const { items, slotOrder, ladder } = refs;
  const slots = new Set(slotOrder);
  const out = Object.keys(items).filter((id) => items[id] && slots.has(items[id].slot)).sort()
    .map((id) => ({ item: id, slot: items[id].slot, tier: gearTier(items[id], ladder) }));
  for (const s of slotOrder) if (!out.some((r) => r.slot === s)) throw new Error(`gen-tally-tasks: no item is worn in her slot ${s}`);
  return out;
}

const lit = (s) => "'" + String(s).replace(/'/g, "''") + "'";
const arr = (xs) => 'array[' + xs.map(lit).join(', ') + ']::text[]';

/** The monsters that stand on a ground (every pocket's spawns and pack), sorted. */
export function groundMonsters(ground) {
  const out = new Set();
  for (const p of ground.pockets || []) for (const s of [...(p.spawns || []), ...(p.pack || [])]) if (s && s.monster) out.add(s.monster);
  return Array.from(out).sort();
}

/**
 * TAMSIN'S PIECES on a ground: every Scarce drop of its monsters that is worn
 * armour with a weight and a slot, once each, ordered weight, slot (her default
 * order), tier (highest first), id.
 */
export function groundPieces(ground, refs) {
  const { monsters, items, armourWeight, slotOrder, ladder } = refs;
  const seen = new Map();
  for (const m of groundMonsters(ground)) {
    for (const d of (monsters[m] && monsters[m].drops) || []) {
      if (!d || d.band !== 'scarce') continue;
      const it = items[d.id];
      if (!it) throw new Error(`gen-tally-tasks: ${m} drops a Scarce ${d.id}, which is no item`);
      if (it.type !== 'armor') continue;            // weapons and off-hands are not hers to give
      const weight = armourWeight[it.armourClass];
      if (!weight || !it.slot) throw new Error(`gen-tally-tasks: the Scarce armour ${d.id} has no weight or slot`);
      if (!seen.has(d.id)) seen.set(d.id, { item: d.id, weight, slot: it.slot, tier: gearTier(it, ladder) });
    }
  }
  const W = ['heavy', 'medium', 'light'];
  const at = (s) => { const i = slotOrder.indexOf(s); return i < 0 ? 99 : i; };
  return Array.from(seen.values()).sort((a, b) => W.indexOf(a.weight) - W.indexOf(b.weight) || at(a.slot) - at(b.slot)
    || b.tier - a.tier || (a.item < b.item ? -1 : a.item > b.item ? 1 : 0));
}

/** The generated SQL for the data. Throws on anything the server would have to guess about. */
export function buildSql(...a) { return guardLists(buildSqlRaw(...a), OUT_FILE); }
function buildSqlRaw(D) {
  const { tally, monsters, items, hunts, grounds, armourWeight, ladder } = D;
  const { TALLY_TASKS, TALLY_RULES, validateTallyTasks, boardFacts } = tally;
  const problems = validateTallyTasks({ monsters, items, hunts }, TALLY_TASKS, TALLY_RULES);
  if (problems.length) throw new Error('gen-tally-tasks: ' + problems.join('; '));
  for (const w of TALLY_RULES.weights) if (!Object.values(armourWeight).includes(w)) throw new Error('gen-tally-tasks: weight ' + w + ' is no armour weight');
  const groundOf = (hunt) => Object.values(grounds).find((g) => g.hunt === hunt) || null;
  const pieces = [];
  const huntsDone = new Set();
  for (const t of TALLY_TASKS) {
    const g = groundOf(t.hunt);
    if (!g) throw new Error(`gen-tally-tasks: task ${t.id} names ${t.hunt}, which has no ground`);
    if (!groundMonsters(g).includes(t.monster)) throw new Error(`gen-tally-tasks: task ${t.id}: ${t.monster} does not spawn on ${t.hunt}`);
    if (huntsDone.has(t.hunt)) continue;
    huntsDone.add(t.hunt);
    /* A task may pay another ground's Scarce set (piecesFrom): the Glade's Steel, worn at 30. */
    const from = t.piecesFrom ? groundOf(t.piecesFrom) : g;
    if (!from) throw new Error(`gen-tally-tasks: task ${t.id} takes its pieces from ${t.piecesFrom}, which has no ground`);
    const ps = groundPieces(from, { monsters, items, armourWeight, slotOrder: TALLY_RULES.slotOrder, ladder });
    if (!ps.length) throw new Error(`gen-tally-tasks: ${t.hunt} drops no Scarce armour: Tamsin could only pick materials there`);
    for (const p of ps) pieces.push({ hunt: t.hunt, ...p });
  }
  const tiers = wornTiers({ items, slotOrder: TALLY_RULES.slotOrder, ladder });
  /* THE DAILY BOARD'S COLUMNS (boardFacts): the turns, and the ground's own sealed cache */
  const facts = boardFacts(TALLY_TASKS);
  const num = (n) => (n === null ? 'null' : String(n));
  const cacheOf = (t) => {
    if (!facts[t.id].cache) return 'null';
    const g = groundOf(t.hunt), item = 'cache_' + g.id;
    if (!items[item] || items[item].cacheOf !== g.id) throw new Error(`gen-tally-tasks: ${t.hunt} has no sealed cache for her to pay (${item})`);
    return lit(item);
  };
  const tasks = TALLY_TASKS.map((t, i) => `  (${lit(t.id)}, ${i + 1}, ${lit(t.hunt)}, ${lit(t.monster)}, ${t.count}, ${t.gold}, ${t.party}, ${num(facts[t.id].turns)}, ${num(facts[t.id].sits)}, ${facts[t.id].groundOrd}, ${cacheOf(t)}, ${t.daily === true})`);
  const mats = [];
  for (const t of TALLY_TASKS) t.materials.forEach((m, i) => mats.push(`  (${lit(t.id)}, ${i + 1}, ${lit(m.item)}, ${m.qty})`));
  const prow = pieces.map((p) => `  (${lit(p.hunt)}, ${lit(p.item)}, ${lit(p.weight)}, ${lit(p.slot)}, ${p.tier})`);
  const trow = tiers.map((r) => `  (${lit(r.item)}, ${lit(r.slot)}, ${r.tier})`);
  const tierSum = tiers.reduce((a, r) => a + r.tier, 0);
  const goldSum = TALLY_TASKS.reduce((a, t) => a + t.gold, 0);
  return `-- ════════════════════════════════════════════════════════════════════════
-- Generated by tools/gen-tally-tasks.mjs from src/data/tally-tasks.js (the tasks,
-- the rules, the materials) and the loot bands (src/data/monsters.js Scarce rows on
-- each ground of src/data/hunt-grounds.js). Do not hand-edit:
--   Any hand edit FAILS \`node tools/gen-tally-tasks.mjs --check\`.
-- Tamsin's tally: the kill tasks, her limits, the pieces each ground can give, the
-- materials after them, and the gear tier of every item a hero can wear in one of
-- her slots (hr_tally_tiers: her pick skips a slot the hero already wears at the
-- piece's tier or better, 2027-04-08-tally-worn.sql). Read by 2026-12-23-tally-tasks.sql
-- and the pick that 2027-04-08-tally-worn.sql restates, which applies AFTER this file.
-- hr_tally_tasks rows are UPSERTED (held tasks point at them; a removed task REFUSES
-- while a hero holds it, loudly, by design); pieces, materials and tiers are replaced
-- whole. AN OPEN TASK KEEPS THE COUNT IT WAS TAKEN AT, cut or raised (TL-1, 12-targets
-- section 17): this file writes no held row (hero_tally_tasks), and the next take, or
-- "Keep this task" when it pays, reads the row. Executed below. Touches no function
-- body, grant or policy. MONEY SURFACE (gold and an item per claim; a lower count pays
-- sooner, three pays a day cap it), on the pre-EA Security list. No begin/commit.
-- COST: these tables are ${TALLY_TASKS.length + pieces.length + mats.length + tiers.length + 1} catalogue rows (a task 87 B, a piece
-- 70, a material 62, a tier 50, measured) at any player count, read by key on a take or a pay and
-- never by a settle that kills nothing. No held row moves, so nothing a hero holds is
-- written by the apply.
-- ════════════════════════════════════════════════════════════════════════

create table if not exists public.hr_tally_config (
  only_row     boolean primary key default true check (only_row),
  held_max     int     not null check (held_max between 1 and 3),
  paid_per_day int     not null check (paid_per_day between 1 and 3),
  weights      text[]  not null check (cardinality(weights) between 1 and 3),
  slot_order   text[]  not null check (cardinality(slot_order) between 1 and 8)
);
create table if not exists public.hr_tally_tasks (
  task_id    text    primary key check (task_id ~ '^[a-z0-9_]{1,40}$'),
  ord        int     not null unique check (ord >= 1),
  hunt_id    text    not null check (hunt_id ~ '^[a-z0-9_]{1,40}$'),
  monster_id text    not null check (monster_id ~ '^[a-z0-9_]{1,48}$'),
  target     int     not null check (target between 1 and 100000),
  gold       bigint  not null check (gold between 1 and 1000000),
  party      boolean not null,
  unique (hunt_id, monster_id)
);
-- THE DAILY BOARD (src/data/tally-tasks.js boardFacts; read by hr_tally_today, 1555-tally-daily-board.sql): turns = how many tasks of the
-- ground take turns (null: posted every day), sits = its place among them, ground_ord = the ground's place in Level order, cache_item = the
-- ground's sealed cache, daily = a row never posted while the switch tally_daily is off.
alter table public.hr_tally_tasks add column if not exists turns      int;
alter table public.hr_tally_tasks add column if not exists sits       int;
alter table public.hr_tally_tasks add column if not exists ground_ord int     not null default 0;
alter table public.hr_tally_tasks add column if not exists cache_item text;
alter table public.hr_tally_tasks add column if not exists daily      boolean not null default false;
alter table public.hr_tally_tasks drop constraint if exists hr_tally_tasks_turns_check;
alter table public.hr_tally_tasks add constraint hr_tally_tasks_turns_check
  check ((turns is null and sits is null) or (turns >= 2 and sits >= 0 and sits < turns));
create table if not exists public.hr_tally_pieces (
  hunt_id    text not null check (hunt_id ~ '^[a-z0-9_]{1,40}$'),
  item_id    text not null check (item_id ~ '^[a-z0-9_]{1,64}$'),
  weight     text not null check (weight in ('heavy', 'medium', 'light')),
  equip_slot text not null check (equip_slot ~ '^[a-z0-9_]{1,24}$'),
  tier       int  not null check (tier between 1 and 20),
  primary key (hunt_id, item_id)
);
create table if not exists public.hr_tally_materials (
  task_id text not null references public.hr_tally_tasks (task_id) on delete cascade,
  ord     int  not null check (ord between 1 and 6),
  item_id text not null check (item_id ~ '^[a-z0-9_]{1,64}$'),
  qty     int  not null check (qty between 1 and 100),
  primary key (task_id, ord)
);
create table if not exists public.hr_tally_tiers (
  item_id    text primary key check (item_id ~ '^[a-z0-9_]{1,64}$'),
  equip_slot text not null check (equip_slot ~ '^[a-z0-9_]{1,24}$'),
  tier       int  not null check (tier between 1 and 20)
);
do $mig$
declare v_t text;
begin
  foreach v_t in array array['hr_tally_config', 'hr_tally_tasks', 'hr_tally_pieces', 'hr_tally_materials', 'hr_tally_tiers'] loop
    execute format('alter table public.%I enable row level security', v_t);
    execute format('revoke all on public.%I from public, anon, authenticated, service_role', v_t);
  end loop;
end $mig$;

insert into public.hr_tally_config (only_row, held_max, paid_per_day, weights, slot_order)
  values (true, ${TALLY_RULES.heldMax}, ${TALLY_RULES.paidPerDay}, ${arr(TALLY_RULES.weights)}, ${arr(TALLY_RULES.slotOrder)})
  on conflict (only_row) do update set held_max = excluded.held_max, paid_per_day = excluded.paid_per_day,
    weights = excluded.weights, slot_order = excluded.slot_order;

-- ord is unique: park the old order out of the way before the upsert re-numbers it.
update public.hr_tally_tasks set ord = ord + 1000000;
insert into public.hr_tally_tasks (task_id, ord, hunt_id, monster_id, target, gold, party, turns, sits, ground_ord, cache_item, daily) values
${tasks.join(',\n')}
  on conflict (task_id) do update set ord = excluded.ord, hunt_id = excluded.hunt_id, monster_id = excluded.monster_id,
    target = excluded.target, gold = excluded.gold, party = excluded.party, turns = excluded.turns, sits = excluded.sits,
    ground_ord = excluded.ground_ord, cache_item = excluded.cache_item, daily = excluded.daily;
delete from public.hr_tally_tasks where task_id <> all (${arr(TALLY_TASKS.map((t) => t.id))});

delete from public.hr_tally_pieces;
insert into public.hr_tally_pieces (hunt_id, item_id, weight, equip_slot, tier) values
${prow.join(',\n')};

delete from public.hr_tally_materials;
insert into public.hr_tally_materials (task_id, ord, item_id, qty) values
${mats.join(',\n')};

delete from public.hr_tally_tiers;
insert into public.hr_tally_tiers (item_id, equip_slot, tier) values
${trow.join(',\n')};

-- SELF-CHECK (CLAUDE.md §4): the rows are exactly the data's; every task stands on its ground; every piece and
-- material is a real item, every piece worn in its slot at its weight; the tier book is every item hr_item_slots
-- lets a hero wear in one of her slots, and each piece's tier is its book tier (one rule); no client reaches the catalogue;
-- EXECUTED, every probe rolled back: a task taken before a cut counts on past the new count to the one it was taken at,
-- pays the row's gold once, and "Keep this task" takes it again at the row's count; a first take reads the row.
do $$
declare
  v_role text; v_bad text; v jsonb; v_t public.hr_tally_tasks%rowtype; v_s uuid; v_i uuid; v_g bigint;
  c_u constant uuid := '000000c0-0000-4000-a000-0000071a1101';
begin
  if (select count(*) from public.hr_tally_tasks) <> ${TALLY_TASKS.length}
     or (select sum(gold) from public.hr_tally_tasks) <> ${goldSum}
     or (select count(*) from public.hr_tally_pieces) <> ${pieces.length}
     or (select count(*) from public.hr_tally_materials) <> ${mats.length}
     or (select held_max from public.hr_tally_config) <> ${TALLY_RULES.heldMax}
     or (select paid_per_day from public.hr_tally_config) <> ${TALLY_RULES.paidPerDay}
     or (select count(*) from public.hr_tally_tiers) <> ${tiers.length}
     or (select sum(tier) from public.hr_tally_tiers) <> ${tierSum} then
    raise exception 'tally-catalogue: the rows are not the generated set'; end if;
  select t.task_id into v_bad from public.hr_tally_tasks t
   where not exists (select 1 from public.hr_hunt_grounds g where g.hunt_id = t.hunt_id)
      or not exists (select 1 from public.hr_hunt_ground_spawns s where s.hunt_id = t.hunt_id and s.monster_id = t.monster_id)
   limit 1;
  if v_bad is not null then raise exception 'tally-catalogue: task % names a ground or a monster the hunt catalogue does not field', v_bad; end if;
  select p.item_id into v_bad from public.hr_tally_pieces p
   where not exists (select 1 from public.hr_items i where i.item_id = p.item_id and i.armour_weight = p.weight)
      or not exists (select 1 from public.hr_item_slots s where s.item_id = p.item_id and s.equip_slot = p.equip_slot)
      or not exists (select 1 from public.hr_tally_tasks t where t.hunt_id = p.hunt_id)
   limit 1;
  if v_bad is not null then raise exception 'tally-catalogue: piece % is not worn armour of its weight and slot in hr_items', v_bad; end if;
  select m.item_id into v_bad from public.hr_tally_materials m
   where not exists (select 1 from public.hr_items i where i.item_id = m.item_id) limit 1;
  if v_bad is not null then raise exception 'tally-catalogue: material % is not in hr_items', v_bad; end if;
  select coalesce(s.item_id, w.item_id) into v_bad
    from (select s.item_id, s.equip_slot from public.hr_item_slots s, public.hr_tally_config c
           where c.only_row and s.equip_slot = any (c.slot_order)) s
    full join public.hr_tally_tiers w on w.item_id = s.item_id and w.equip_slot = s.equip_slot
   where s.item_id is null or w.item_id is null limit 1;
  if v_bad is not null then raise exception 'tally-catalogue: % is worn in one of her slots by hr_item_slots or her tier book, not both', v_bad; end if;
  select p.item_id into v_bad from public.hr_tally_pieces p
   where not exists (select 1 from public.hr_tally_tiers w where w.item_id = p.item_id and w.equip_slot = p.equip_slot and w.tier = p.tier) limit 1;
  if v_bad is not null then raise exception 'tally-catalogue: piece % has a tier her tier book does not', v_bad; end if;
  select h.task_id into v_bad from public.hero_tally_tasks h
   where h.kills > h.target or ((h.done_at is null) <> (h.kills < h.target)) limit 1;
  if v_bad is not null then raise exception 'tally-catalogue: a held % counts past the count it was taken at', v_bad; end if;
  select t.task_id into v_bad from public.hr_tally_tasks t
   where (t.cache_item is not null and not exists (select 1 from public.hr_items i where i.item_id = t.cache_item))
      or (t.turns is not null and (select count(distinct x.sits) from public.hr_tally_tasks x where x.hunt_id = t.hunt_id and x.turns is not null) <> t.turns) limit 1;
  if v_bad is not null then raise exception 'tally-catalogue: task % pays a cache that is no item, or its ground''s turns are not 0 to n-1', v_bad; end if;
  foreach v_role in array array['anon', 'authenticated'] loop
    if has_table_privilege(v_role, 'public.hr_tally_tasks', 'select,insert,update,delete')
       or has_table_privilege(v_role, 'public.hr_tally_pieces', 'select,insert,update,delete')
       or has_table_privilege(v_role, 'public.hr_tally_materials', 'select,insert,update,delete')
       or has_table_privilege(v_role, 'public.hr_tally_config', 'select,insert,update,delete')
       or has_table_privilege(v_role, 'public.hr_tally_tiers', 'select,insert,update,delete') then
      raise exception 'tally-catalogue: % reaches the catalogue', v_role; end if;
  end loop;
  begin
    select * into v_t from public.hr_tally_tasks where turns is null and not daily order by target desc, ord limit 1;   -- one posted every day, whatever the daily board's switch says
    update public.hr_hunt_config set enabled = true where id;
    insert into auth.users (id) values (c_u) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (c_u, 'tally-catalogue probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', c_u::text, true);
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'tally-catalogue: CONTROL: hr_create_character answered %', v; end if;
    update public.player_state set active_kind = 'idle', active_id = null where user_id = c_u and slot = 0;
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_tally_accept(0, v_t.task_id, 'light', '000000c0-0000-4000-b000-071a00001101'::uuid);
    if coalesce(v->>'ok', '') <> 'true' or (select h.target from public.hero_tally_tasks h where h.user_id = c_u) is distinct from v_t.target then
      raise exception 'tally-catalogue: a first take of % answered % (its count is not the row''s)', v_t.task_id, v; end if;
    -- as if it was taken before a cut, at one kill under today's count
    update public.hero_tally_tasks set target = v_t.target + 140, kills = v_t.target - 1, keep = true where user_id = c_u;
    v_i := gen_random_uuid();
    insert into public.hunt_instances (id, hunt_id, settled_to, next_swing_at) values (v_i, v_t.hunt_id, now(), now());
    insert into public.hunt_sessions (id, user_id, slot, hunt_id, entered_at, hunt_from, settled_to, next_swing_at, instance_id)
      values (gen_random_uuid(), c_u, 0, v_t.hunt_id, now(), now(), now(), now(), v_i) returning id into v_s;
    perform public.hr_tally_count(c_u, 0, v_s, jsonb_build_object('kills', 3, 'km', jsonb_build_object(v_t.monster_id, 3)));
    if not exists (select 1 from public.hero_tally_tasks h where h.user_id = c_u and h.kills = v_t.target + 2 and h.target = v_t.target + 140 and h.done_at is null) then
      raise exception 'tally-catalogue: an open % did not keep the count it was taken at: %', v_t.task_id, (select to_jsonb(h) from public.hero_tally_tasks h where h.user_id = c_u); end if;
    perform public.hr_tally_count(c_u, 0, v_s, jsonb_build_object('kills', 500, 'km', jsonb_build_object(v_t.monster_id, 500)));
    update public.hunt_sessions set ended_at = now(), end_reason = 'left' where id = v_s;
    v_g := public.hr_purse_of(c_u);
    v := public.hr_tally_claim(c_u, 0, v_s);
    if jsonb_array_length(v->'paid') <> 1 or public.hr_purse_of(c_u) <> v_g + v_t.gold then
      raise exception 'tally-catalogue: an open % at its old count paid % (purse % to %, want %)', v_t.task_id, v, v_g, public.hr_purse_of(c_u), v_t.gold; end if;
    if not exists (select 1 from public.hero_tally_tasks h where h.user_id = c_u and h.kills = 0 and h.target = v_t.target and h.done_at is null) then
      raise exception 'tally-catalogue: % kept and taken again does not read the row''s count', v_t.task_id; end if;
    raise exception using errcode = 'HRTL1', message = 'tally-catalogue probe complete - rolling back';
  exception when sqlstate 'HRTL1' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from auth.users where id = c_u) or exists (select 1 from public.hero_tally_tasks where user_id = c_u)
     or exists (select 1 from public.hunt_sessions where user_id = c_u) then raise exception 'tally-catalogue: a probe row leaked'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice 'tally-catalogue: ${TALLY_TASKS.length} tasks (${goldSum} g in all), ${pieces.length} pieces on ${huntsDone.size} grounds, ${mats.length} materials, ${tiers.length} worn tiers; all green';
end $$;
`;
}

/** The data, read from a tree (the repo, or a mutant copy). */
export async function inputs(root) {
  const u = (p) => pathToFileURL(join(root, ...p.split('/'))).href;
  const { tallyRows } = await import(u('src/data/tally-materials.js'));
  const tally = { ...await import(u('src/data/tally-tasks.js')), TALLY_TASKS: tallyRows() };
  const { MONSTERS } = await import(u('src/data/monsters.js'));
  const { ITEMS } = await import(u('src/data/items.js'));
  const { HUNTS } = await import(u('src/data/hunts.js'));
  const { HUNT_GROUNDS } = await import(u('src/data/hunt-grounds.js'));
  const { ARMOUR_WEIGHT } = await import(u('src/data/core-model.js'));
  const { MATERIAL_TIERS } = await import(u('src/data/gear-tiers.js'));
  return { tally, monsters: MONSTERS, items: ITEMS, hunts: HUNTS, grounds: HUNT_GROUNDS, armourWeight: ARMOUR_WEIGHT, ladder: MATERIAL_TIERS };
}

async function selftest() {
  const D = await inputs(ROOT);
  let bad = 0;
  const expectThrow = (name, fn) => { try { fn(); console.error('  MISSED  ' + name); bad++; } catch { console.log('  caught  ' + name); } };
  const withTask = (patch) => ({ ...D, tally: { ...D.tally, TALLY_TASKS: D.tally.TALLY_TASKS.map((t, i) => (i === 1 ? { ...t, ...patch } : t)) } });
  expectThrow('a monster that does not spawn on the ground', () => buildSql(withTask({ monster: 'rat_king' })));
  expectThrow('a hunt with no ground', () => buildSql(withTask({ hunt: 'ridge_camp', monster: 'gnoll' })));
  expectThrow('a material that is not an item', () => buildSql(withTask({ materials: [{ item: 'moonstone_dust', qty: 2 }] })));
  expectThrow('a count of 0', () => buildSql(withTask({ count: 0 })));
  expectThrow('pieces from a hunt with no ground', () => buildSql(withTask({ piecesFrom: 'ridge_camp' })));
  expectThrow('a duplicate id', () => buildSql(withTask({ id: D.tally.TALLY_TASKS[0].id })));
  expectThrow('a second task for one ground and monster', () => buildSql(withTask({ hunt: D.tally.TALLY_TASKS[0].hunt, monster: D.tally.TALLY_TASKS[0].monster, id: 'twin_task' })));
  const noScarce = { ...D, monsters: Object.fromEntries(Object.entries(D.monsters).map(([k, m]) => [k, { ...m, drops: (m.drops || []).filter((d) => d.band !== 'scarce') }])) };
  expectThrow('a ground with no Scarce armour', () => buildSql(noScarce));
  const withOrder = (slotOrder) => ({ ...D, tally: { ...D.tally, TALLY_RULES: { ...D.tally.TALLY_RULES, slotOrder } } });
  expectThrow('a slot in her order that nothing is worn in', () => buildSql(withOrder([...D.tally.TALLY_RULES.slotOrder, 'tail'])));
  const sql = buildSql(D);
  if (!/on conflict \(task_id\) do update/.test(sql)) { console.error('  MISSED  the tasks are not upserted'); bad++; }
  if (/'iron_sword'|'longbow'|'steel_sword'/.test(sql.split('insert into public.hr_tally_pieces')[1].split(';')[0])) { console.error('  MISSED  a weapon is a piece'); bad++; }
  /* THE TIER BOOK: every item worn in her slots at its gear tier, nothing worn elsewhere; a named piece with no tier at its Level's rung. */
  const book = sql.split('insert into public.hr_tally_tiers')[1].split(';')[0];
  if (!/\('bronze_helm', 'helmet', 1\)/.test(book) || !/\('steel_platebody', 'body', 3\)/.test(book)) { console.error('  MISSED  a worn piece is not in her tier book at its tier'); bad++; }
  if (/'iron_sword'|'practice_shield'|'ring1'|'cape'/.test(book)) { console.error('  MISSED  an item worn outside her slots is in her tier book'); bad++; }
  /* the whole view: a pack this file does not fold (staged, or not shipped before it) puts no row in her book */
  const folded = foldedPacks(OUT_FILE);
  for (const id of packIds().filter((p) => !folded.includes(p))) {
    const pack = (await import(pathToFileURL(join(GROUNDS_DIR(), id, 'pack.js')).href)).default;
    const leak = Object.keys((pack && pack.items) || {}).find((it) => book.includes(`(${lit(it)}, `));
    if (leak) { console.error(`  MISSED  ${leak} of the unfolded pack ${id} is in her tier book (no hr_item_slots row serves it)`); bad++; }
  }
  /* read off the ladder, never typed: a re-stamp moves every rung's Level (gear-phase-b's 12-targets 8.3 moved Level 95 from tier 7 to 6) */
  const rungs = [...D.ladder].sort((a, b) => a.level - b.level), mid = rungs[rungs.length - 2], top = rungs[rungs.length - 1];
  const between = Math.floor((mid.level + top.level) / 2);
  if (!(mid.tier > 1 && between > mid.level && between < top.level)
    || gearTier({ reqLv: between }, D.ladder) !== mid.tier || gearTier({ reqLv: top.level }, D.ladder) !== top.tier
    || gearTier({ tier: top.tier, reqLv: rungs[1].level }, D.ladder) !== top.tier || gearTier({}, D.ladder) !== 1) {
    console.error('  MISSED  an untiered piece does not take its Level\'s rung'); bad++;
  }
  /* TL-1: an open task keeps the count it was taken at. No held row is written outside the rolled-back probe (its own hero's, by c_u). */
  const held = sql.split('\n').filter((l) => /\b(update|insert into|delete from)\s+public\.hero_tally/.test(l) && !/where user_id = c_u;$/.test(l));
  if (held.length) { console.error('  MISSED  the file writes a held task: ' + held[0].trim().slice(0, 120)); bad++; }
  if (!/h\.kills = v_t\.target \+ 2 and h\.target = v_t\.target \+ 140 and h\.done_at is null/.test(sql)) { console.error('  MISSED  the self-check does not execute an open task past a cut count'); bad++; }
  if (bad) { console.error('gen-tally-tasks --selftest: ' + bad + ' refusal(s) did not bite'); process.exit(1); }
  console.log('gen-tally-tasks --selftest: every refusal bites');
}

async function main() {
  if (process.argv.includes('--selftest')) return selftest();
  const wanted = buildSql(await inputs(ROOT));
  if (process.argv.includes('--check')) {
    const have = await readFile(OUT, 'utf8').catch(() => '');
    if (have.replace(/\r\n/g, '\n') !== wanted) {
      console.error('gen-tally-tasks --check FAILED: ' + OUT_FILE + ' is stale. Run: node tools/gen-tally-tasks.mjs');
      process.exit(1);
    }
    console.log('gen-tally-tasks --check: catalogue matches src/data/tally-tasks.js and the loot bands');
    return;
  }
  await writeFile(OUT, wanted);
  console.log('gen-tally-tasks: wrote ' + OUT_FILE);
}

/* THE WHOLE VIEW (lane/ci-reds-1127b, 2026-11-27): hr_tally_tiers is a whole rewrite, so its book names the base and the FOLDED ground
   packs only (tools/pack/whole.mjs), the item set the items catalogue serves. Read off every pack, a staged pack's wearables (the
   Catacomb and Roost named pieces lane/retire-dawnsteel-lines re-homed, PENDING_SOURCE) entered the book with no hr_item_slots row
   under them: --check went stale, and a regenerated file would refuse its own full-join self-check on the replay. */
if (isMain(import.meta.url) && wholeViewOrRerun(import.meta.url, OUT_FILE)) main();
