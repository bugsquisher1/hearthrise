#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/gen-hearth-molds.mjs — GENERATE THE HEARTH MOLD'S CATALOGUE (docs/design/hearthforged.md, 2026-12-24).
//
// src/data/hearth-molds.js is the one source, src/core/hearth-mold.js reads it against the monsters and grounds; this file writes the server's rows:
//   hr_mold_rules    one row: the Traits a forging shows, what it costs in rerolls by rarity, the most unspent molds an account holds
//   hr_mold_bands    each item Level band: its first and top item Level, what one part of it counts for, its three piles
//   hr_mold_parts    every part a pile takes: its type, band and home ground, and whether a recipe may name it
//   hr_piece_value_hours  two rows of its own: what the store and the Market price a mold and a Hearthforged item on (piece-value.js)
//   hr_mold_grounds  every ground a mold drops on: its band, and the most one missed roll may add to a hero's bad-luck help there
//
// THE FORWARD-FILE RULE: an applied file is history and is never regenerated in place; new rows are a new sequence file (OUT_NAME).
//
//   node tools/gen-hearth-molds.mjs            write OUT_NAME
//   node tools/gen-hearth-molds.mjs --check    exit 1 if OUT_NAME is not what it would write
//   node tools/gen-hearth-molds.mjs --selftest every refusal bites
//
// REFUSES (throws, nothing written): bands that do not start at 0, climb and leave no gap, a last band with a top, a pile or a weight under one, a ground
// with no part of its own, a band whose grounds leave a recipe with no second type or no part to name, a fee past the purse's clamp.
// ════════════════════════════════════════════════════════════════════════
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { isMain } from '../tests/_is-main.mjs';
import { sourceQuery } from './lib/version-stamp.mjs';
import { guardLists } from './lib/whole-list.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
/* 2813 (claude/project-thread-49qmae, 2026-12-24): Hobb's Fell opens after 2670 is applied: its five parts and its ground join the lists. A mold a player
   holds names its band, so from here on a row is written over in place and only a row gone from the data is deleted (2670 emptied each list first). */
/* 3129-first-adventure-hearth-molds-catalogue (The First Adventure, 2026-12-25): 2813 is history by then and this forward file carries it whole. */
export const OUT_NAME = '3129-first-adventure-hearth-molds-catalogue.generated.sql';
const OUT = join(ROOT, 'supabase', 'migrations', OUT_NAME);
/* hr_apply's c_max_gold_delta: no price may reach it */
const PURSE_CLAMP = 50000000;

async function load(root) {
  const v = sourceQuery(root);
  const imp = (p) => import(pathToFileURL(join(root, p)).href + v);
  const [data, core, grounds, danger, dr, dh, party, flame, sinks] = await Promise.all([imp('src/data/hearth-molds.js'), imp('src/core/hearth-mold.js'), imp('src/data/hunt-grounds.js'),
    imp('src/data/danger.js'), imp('src/core/drop-rate.js'), imp('src/data/drop-hours.js'), imp('src/data/party.js'), imp('src/data/inner-flame.js'), imp('src/data/group-sinks.js')]);
  return { MOLD: data.MOLD, BANDS: data.MOLD_BANDS, parts: core.moldParts(), OPEN: grounds.OPEN_GROUNDS, DANGER: danger.DANGER_GROUNDS, dr, dh, party, FLAME: flame.FLAME, REROLL: sinks.REROLL };
}

const whole = (n, min = 1) => Number.isInteger(n) && n >= min;

/** The most one honest miss adds to a hero's bad-luck help on `g`: a hero alone at its top Depth on the fullest flame (src/core/mold-roll.js). */
export function pityStep(src, g) {
  const ch = src.dh.chanceOf(src.MOLD.everyHours, src.dr.killsHeadHour(g));
  const p = ch * (src.dr.depthRarePm(g.id, src.DANGER[g.id].topStep) / 1000) * ((1000 + src.FLAME.luckMaxPm) / 1000);
  return Math.ceil((p * src.party.PERSONAL_LOOT.pityBasePm / 1000) * src.party.PITY_UNIT);
}

/** The resolved rows of the data, refused on a defect. */
export function rowsOf(src) {
  const { MOLD: M, BANDS, parts, OPEN, DANGER, REROLL } = src;
  const bad = (m) => { throw new Error('gen-hearth-molds: ' + m); };
  if (BANDS[0].from !== 0 || !BANDS.every((b, i) => (i === BANDS.length - 1 ? b.top === null : b.top === BANDS[i + 1].from - 1) && (i === 0 || b.from > BANDS[i - 1].from))) bad('the bands do not cover every item Level once');
  if (!BANDS.every((b) => whole(b.weight) && b.piles.length === 3 && b.piles.every((n) => whole(n)))) bad('a pile or a weight is under one');
  if (!whole(M.offers) || !whole(M.heldMax) || !Object.values(M.rerolls).every((n) => whole(n))) bad('the offers, the fuse or a fee is under one');
  if (!['mold', 'hearthforged'].every((r) => M.valueHours[r] > 0)) bad('a mold or a Hearthforged item is worth nothing');
  const top = Math.max(...REROLL.prices.flatMap((p) => p.gold)) * Math.max(...Object.values(M.rerolls));
  if (top >= PURSE_CLAMP) bad('a forging costs ' + top + ', past the purse\'s clamp');
  const grounds = Object.values(OPEN).filter((g) => DANGER[g.id] && parts.some((p) => p.ground === g.id)).map((g) => ({ id: g.id, band: parts.find((p) => p.ground === g.id).band, pity: pityStep(src, g) })).sort((a, b) => (a.id < b.id ? -1 : 1));
  for (const g of Object.values(OPEN)) if (DANGER[g.id] && !grounds.some((x) => x.id === g.id)) bad(g.id + ' has no part of its own');
  for (const g of grounds) {
    if (!whole(g.pity)) bad(g.id + ' has no pity step');
    const near = parts.filter((p) => p.band <= g.band);
    for (const main of new Set(parts.filter((p) => p.ground === g.id).map((p) => p.type))) if (!near.some((p) => p.type !== main)) bad('a ' + main + ' mold of ' + g.id + ' has no second type');
    if (!near.some((p) => p.named && p.ground !== g.id)) bad('a mold of ' + g.id + ' has no part to name');
  }
  return { M, BANDS, parts, grounds };
}

const q = (s) => "'" + String(s).replace(/'/g, "''") + "'";
const chunk = (rows, n) => { const out = []; for (let i = 0; i < rows.length; i += n) out.push(rows.slice(i, i + n).join(', ')); return out.join(',\n  '); };

export function buildSql(...a) { return guardLists(buildSqlRaw(...a), OUT_NAME); }
function buildSqlRaw({ M, BANDS, parts, grounds }) {
  const T = ['hr_mold_rules', 'hr_mold_bands', 'hr_mold_parts', 'hr_mold_grounds'];
  return `-- ════════════════════════════════════════════════════════════════════════
-- Hearthrise — THE HEARTH MOLD'S CATALOGUE  (GENERATED — DO NOT EDIT)
--
--   Generated by tools/gen-hearth-molds.mjs from src/data/hearth-molds.js through src/core/hearth-mold.js. Any hand edit FAILS
--   \`node tools/gen-hearth-molds.mjs --check\`.
--
-- WHAT: the rows 2672-hearth-molds.sql draws a recipe from, takes parts by and prices a forging with: hr_mold_rules, hr_mold_bands, hr_mold_parts,
--   hr_mold_grounds, each row written over in place: a mold held keeps its band. Nothing gives a mold until its switch is on.
-- ORDER: the sequence in its name; after the Trait catalogue (hr_piece_grounds) and the items (hr_items). Idempotent. No begin/commit (CLAUDE.md §2).
-- EXPLOIT SURFACE: none added. Catalogue tables, RLS on, no policy, no grant to any client role. ON THE PRE-EA SECURITY LIST with 2672.
-- REVERSIBLE: drop the four tables once nothing reads them.
-- ════════════════════════════════════════════════════════════════════════

-- ── §1 THE TABLES ────────────────────────────────────────────────────────────
create table if not exists public.hr_mold_rules (
  id                boolean primary key default true check (id),
  offers            int not null check (offers >= 1),
  rerolls_rare      int not null check (rerolls_rare >= 1),
  rerolls_very_rare int not null check (rerolls_very_rare >= 1),
  held_max          int not null check (held_max >= 1)
);
create table if not exists public.hr_mold_bands (
  band       int primary key check (band >= 0),
  from_level int not null unique check (from_level >= 0),
  top_level  int check (top_level > from_level),
  weight     int not null check (weight >= 1),
  main       int not null check (main >= 1),
  second     int not null check (second >= 1),
  named      int not null check (named >= 1)
);
create table if not exists public.hr_mold_parts (
  item_id text primary key check (item_id ~ '^[a-z0-9_]{1,64}$'),
  type    text not null check (type ~ '^[a-z]{1,24}$'),
  band    int not null check (band >= 0),
  hunt_id text not null check (hunt_id ~ '^[a-z0-9_]{1,64}$'),
  named   boolean not null
);
create table if not exists public.hr_mold_grounds (
  hunt_id   text primary key check (hunt_id ~ '^[a-z0-9_]{1,64}$'),
  band      int not null check (band >= 0),
  pity_step int not null check (pity_step >= 1)
);
do $mig$
declare t text;
begin
  foreach t in array array[${T.map(q).join(', ')}] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from public, anon, authenticated, service_role', t);
  end loop;
end $mig$;
comment on table public.hr_mold_rules is '${OUT_NAME}: the Traits a forging shows, its fee in rerolls, the most unspent molds an account holds. Generated; no client read.';
comment on table public.hr_mold_bands is '${OUT_NAME}: each item Level band: what a mold of it fits, what one of its parts counts for, its three piles. Generated; no client read.';
comment on table public.hr_mold_parts is '${OUT_NAME}: every monster part a pile takes, its type, band and home ground, and whether a recipe may name it. Generated; no client read.';
comment on table public.hr_mold_grounds is '${OUT_NAME}: every ground a mold drops on, and the most one missed roll may add to a hero''s pity there. Generated; no client read.';

-- ── §2 THE ROWS (written over in place) ────────────────────────────────────────────
insert into public.hr_mold_rules (id, offers, rerolls_rare, rerolls_very_rare, held_max) values (true, ${M.offers}, ${M.rerolls.rare}, ${M.rerolls.very_rare}, ${M.heldMax})
on conflict (id) do update set offers = excluded.offers, rerolls_rare = excluded.rerolls_rare, rerolls_very_rare = excluded.rerolls_very_rare, held_max = excluded.held_max;
delete from public.hr_mold_bands where band <> all (array[${BANDS.map((b, i) => i).join(', ')}]);
insert into public.hr_mold_bands (band, from_level, top_level, weight, main, second, named) values
  ${chunk(BANDS.map((b, i) => `(${i}, ${b.from}, ${b.top === null ? 'null' : b.top}, ${b.weight}, ${b.piles.join(', ')})`), 2)}
on conflict (band) do update set from_level = excluded.from_level, top_level = excluded.top_level, weight = excluded.weight, main = excluded.main, second = excluded.second, named = excluded.named;
delete from public.hr_mold_parts where item_id <> all (array[${parts.map((p) => q(p.item)).join(', ')}]);
insert into public.hr_mold_parts (item_id, type, band, hunt_id, named) values
  ${chunk(parts.map((p) => `(${q(p.item)}, ${q(p.type)}, ${p.band}, ${q(p.ground)}, ${p.named})`), 3)}
on conflict (item_id) do update set type = excluded.type, band = excluded.band, hunt_id = excluded.hunt_id, named = excluded.named;
delete from public.hr_mold_grounds where hunt_id <> all (array[${grounds.map((g) => q(g.id)).join(', ')}]);
insert into public.hr_mold_grounds (hunt_id, band, pity_step) values
  ${chunk(grounds.map((g) => `(${q(g.id)}, ${g.band}, ${g.pity})`), 4)}
on conflict (hunt_id) do update set band = excluded.band, pity_step = excluded.pity_step;

-- ── §3 WHAT THEY ARE WORTH (piece-value.js; the rows of 1655-very-rares-piece-value-catalogue.generated.sql are not touched) ──
alter table public.hr_piece_value_hours drop constraint if exists hr_piece_value_hours_rarity_check;
alter table public.hr_piece_value_hours add constraint hr_piece_value_hours_rarity_check check (rarity in ('rare', 'very_rare', 'signature', 'mold', 'hearthforged'));
insert into public.hr_piece_value_hours (rarity, hours_pm) values ${['hearthforged', 'mold'].map((r) => `(${q(r)}, ${Math.round(M.valueHours[r] * 1000)})`).join(', ')}
on conflict (rarity) do update set hours_pm = excluded.hours_pm;

-- ── §4 SELF-CHECK (CLAUDE.md §4) ─────────────────────────────────────────────
do $mig$
begin
  if (select count(*) from public.hr_mold_rules) <> 1 or (select count(*) from public.hr_mold_bands) <> ${BANDS.length} or (select count(*) from public.hr_mold_parts) <> ${parts.length}
     or (select count(*) from public.hr_mold_grounds) <> ${grounds.length} then raise exception 'VERIFY(a): the catalogue holds the wrong counts'; end if;
  if exists (select 1 from public.hr_mold_parts p where not exists (select 1 from public.hr_items i where i.item_id = p.item_id)) then
    raise exception 'VERIFY(b): a part that is no item'; end if;
  if exists (select 1 from public.hr_mold_grounds g where not exists (select 1 from public.hr_piece_grounds x where x.hunt_id = g.hunt_id)
              or not exists (select 1 from public.hr_mold_parts p where p.hunt_id = g.hunt_id and p.band = g.band)) then
    raise exception 'VERIFY(c): a ground that is not open, or has no part of its own'; end if;
  if exists (select 1 from unnest(array['anon', 'authenticated']) g(r), unnest(array[${T.map(q).join(', ')}]) t(n) where has_table_privilege(g.r, 'public.' || t.n, 'select')) then
    raise exception 'VERIFY(d): a client role reads the catalogue'; end if;
  if (select count(*) from public.hr_piece_value_hours h where h.rarity in ('mold', 'hearthforged')) <> 2 or public.hr_piece_store_bid('hearthforged', 20, 1) is null then
    raise exception 'VERIFY(e): a mold or a Hearthforged item has no price'; end if;
  raise notice 'gen-hearth-molds: % parts on % grounds; all green', ${parts.length}, ${grounds.length};
end $mig$;
`;
}

export async function generate(root = ROOT) { return buildSql(rowsOf(await load(root))); }

async function selftest() {
  const base = await load(ROOT), bites = [];
  let n = 0;
  const bite = (name, patch) => { n++; try { rowsOf({ ...base, ...patch }); bites.push(name + ': NOT refused'); } catch { /* refused */ } };
  const band = (i, p) => ({ BANDS: base.BANDS.map((b, k) => (k === i ? { ...b, ...p } : b)) });
  bite('bands that start past 0', band(0, { from: 1 }));
  bite('a gap between two bands', band(1, { from: 45 }));
  bite('a last band with a top', band(3, { top: 200 }));
  bite('an empty pile', band(2, { piles: [1750, 0, 100] }));
  bite('a part that counts for nothing', band(1, { weight: 0 }));
  bite('a free forging', { MOLD: { ...base.MOLD, rerolls: { rare: 0, very_rare: 4 } } });
  bite('a forging past the purse\'s clamp', { MOLD: { ...base.MOLD, rerolls: { rare: 2, very_rare: 4000 } } });
  bite('a mold worth nothing', { MOLD: { ...base.MOLD, valueHours: { mold: 0, hearthforged: 90 } } });
  bite('a ground with no part', { parts: base.parts.filter((p) => p.ground !== 'mill_cellar') });
  bite('no part to name', { parts: base.parts.map((p) => ({ ...p, named: false })) });
  bite('one type alone', { parts: base.parts.map((p) => ({ ...p, type: 'vermin' })) });
  if (bites.length) { console.error('gen-hearth-molds --selftest FAILED:\n  ' + bites.join('\n  ')); process.exit(1); }
  console.log('gen-hearth-molds --selftest: ' + n + ' refusals bite');
}

if (isMain(import.meta.url)) {
  if (process.argv.includes('--selftest')) await selftest();
  else {
    const sql = await generate();
    if (process.argv.includes('--check')) {
      const have = await readFile(OUT, 'utf8').catch(() => '');
      if (have.replace(/\r/g, '') !== sql) { console.error('gen-hearth-molds --check FAILED: ' + OUT_NAME + ' is stale. Run: node tools/gen-hearth-molds.mjs'); process.exit(1); }
      console.log('gen-hearth-molds --check: catalogue matches src/data');
    } else {
      await writeFile(OUT, sql);
      console.log('wrote ' + OUT);
    }
  }
}
