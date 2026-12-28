#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/gen-ground-caches.mjs — GENERATE THE GROUND CACHES' CATALOGUE (lane/hunt-drops-3, 2026-12-20).
//
// src/data/ground-caches.js holds the numbers, src/core/ground-caches.js cacheRowsOf the rows; this file writes what the server rolls on:
//   hr_cache_terms    one row: the offers an opening shows, one in how many offers a Trait piece, the day fuse, the most one press opens
//   hr_cache_grounds  (cache item, ground, fee, coin): what opening it costs and what its coin offer pays
//   hr_cache_rows     (cache item, kind, item, qty, keys): a gear row's `keys` are the role keys (hunt-roles.js ROLE_KEYS) that wear it
//   hr_cache_traits   (cache item, trait, slot, base, item_level, step): the Trait pieces it may offer, rank 1
//   hr_cache_plans    (plan, n, kind): the order a loot plan takes the offers in
//
// THE FORWARD-FILE RULE: an applied file is history and is never regenerated in place; new rows are a new sequence file (OUT_NAME).
//
//   node tools/gen-ground-caches.mjs            write OUT_NAME
//   node tools/gen-ground-caches.mjs --check    exit 1 if OUT_NAME is not what it would write
//   node tools/gen-ground-caches.mjs --selftest every refusal bites
//
// REFUSES (throws, nothing written): an open ground with no cache, a cache of no open ground, a coin offer no better than the fee, any offer the
// store would pay more for than the coin offer, a cache whose sale beats opening it for coin, a ground with under three kinds of offer, a role
// with no gear row it wears on a ground whose gear has one for it, a Trait on a base of another slot or a weapon it cannot use, a plan that
// skips a kind, terms under one.
// ════════════════════════════════════════════════════════════════════════
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { isMain } from '../tests/_is-main.mjs';
import { sourceQuery } from './lib/version-stamp.mjs';
import { guardLists } from './lib/whole-list.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
/* 1437-ground-caches-catalogue is APPLIED history; 1697-capes-and-jewelry-ground-caches-catalogue (claude/project-thread-m51mlm, 2026-12-23): capes and
   jewelry drop from monsters (owner), so the caches of the six grounds that have one of their Traits may offer it too. No fee, coin or other offer moves. */
/* 1925-own-conditions-ground-caches-catalogue (claude/project-thread-it94d5, 2026-12-23): 1697 is staged before it and this forward file carries it whole.
   Floodmark is the tank's and Tarred Through the ranger's, so the Millrace Sewer's cache offers each on the gear that hero wears. */
/* 1935-weapon-abilities-ground-caches-catalogue (claude/project-thread-b3aj5x, 2026-12-23): 1925 is STAGED
   before it and this forward file carries it whole. A crossbow row's key is the crossbow's own (1931), so it is an upgrade for a hero who fights with one. */
/* 1935-weapon-abilities-ground-caches-catalogue is staged before the Trait list; 1949-eight-traits-ground-caches-catalogue (claude/project-thread-m51mlm,
   2026-12-24): the eight Traits of Levels 32 to 50 are in their grounds' caches, so it stands after 1938 (a cache offers only what a hunt can drop). */
/* 2758-traits-that-act-ground-caches-catalogue (feat/imbuements-first-nine and feat/traits-eight joined for v0.3.49, 2026-12-24): 2626 is staged before it and this forward file carries it
   whole: the made imbuements take the retired ones' places, and eight Traits join their grounds' caches, so it stands after 2750 and 2756. */
/* 2802-fuller-grounds-ground-caches-catalogue (claude/project-thread-49qmae, 2026-12-24): the file before it is staged and this forward file carries it whole:
   the sixteen are in their grounds' caches, so it stands after 2800. */
/* 2823-early-weapons-ground-caches-catalogue.generated.sql (claude/project-thread-pff25g, 2026-12-25): the file before it carried whole, with the first weapons of Meadowbrook Thicket and Wickstead (src/data/base-drops.js FIRST_WEAPONS). ORDER: any. EDGE: before the engine that drops them. */
/* 3125-first-adventure-ground-caches-catalogue (The First Adventure, 2026-12-25): 2823 is history by then and this forward file carries it whole. */
/* 3196-plain-gear-ground-caches-catalogue (claude/project-thread-jubq88, 2026-12-26; Tyler: plain pieces stack): the file before it carried whole; a cache's
   gear offer is the plain piece, where it was the Fine one. EDGE-ORDER: either (no engine reads it). */
export const OUT_NAME = '3374-spirit-blades-ground-caches-catalogue.generated.sql';
const OUT = join(ROOT, 'supabase', 'migrations', OUT_NAME);
const NAME = /^[a-z0-9_]{1,64}$/;

async function load(root) {
  const v = sourceQuery(root);
  const imp = (p) => import(pathToFileURL(join(root, p)).href + v);
  const [data, core, items, roles, grounds, traits, sinks, cat] = await Promise.all([imp('src/data/ground-caches.js'), imp('src/core/ground-caches.js'), imp('src/data/items.js'),
    imp('src/data/hunt-roles.js'), imp('src/data/hunt-grounds.js'), imp('src/data/traits.js'), imp('src/data/group-sinks.js'), imp('supabase/functions/hr-accrue/catalogue.js')]);
  const danger = await imp('src/data/danger.js');
  return { CACHE: data.CACHE, KINDS: data.CACHE_KINDS, PLANS: data.CACHE_PLANS, CACHES: data.GROUND_CACHES, rowsFor: core.cacheRowsOf, keysOf: core.gearKeysOf, ITEMS: items.ITEMS,
    ROLE_KEYS: roles.ROLE_KEYS, roleWeaponOf: roles.roleWeaponOf, open: Object.keys(grounds.HUNT_GROUNDS).filter((g) => grounds.OPEN_GROUNDS[g] && danger.DANGER_GROUNDS[g]),
    levelOf: (g) => danger.DANGER_GROUNDS[g].gearLevel, TRAITS: traits.TRAITS, ONLY: sinks.REROLL.only, bid: (id) => cat.vendorPriceOf(items.ITEMS, id) };
}
const whole = (n, min = 1) => Number.isInteger(n) && n >= min;

/** The resolved rows of the data, refused on a defect. */
export function rowsOf(src) {
  const { CACHE: C, KINDS, PLANS, CACHES, rowsFor, ITEMS, ROLE_KEYS, roleWeaponOf, open, levelOf, TRAITS, ONLY, bid } = src;
  const bad = (m) => { throw new Error('gen-ground-caches: ' + m); };
  if (!(whole(C.offers, 2) && C.offers < KINDS.length && whole(C.traitOneIn, 2) && whole(C.dayMax) && whole(C.pressMax) && C.pressMax <= C.dayMax)) bad('the terms are no terms');
  for (const g of open) if (!CACHES[g]) bad('the open ground ' + g + ' has no cache');
  for (const g of Object.keys(CACHES)) if (!open.includes(g)) bad(g + ' has a cache and is no open ground');
  for (const [p, kinds] of Object.entries(PLANS)) if (!NAME.test(p) || [...kinds].sort().join() !== [...KINDS].sort().join()) bad('the plan ' + p + ' skips a kind');
  const grounds = [], rows = [], traits = [];
  for (const g of Object.keys(CACHES).sort()) {
    const r = rowsFor(g, bid);
    if (!ITEMS[r.item] || ITEMS[r.item].cacheOf !== g) bad(r.item + ' is no cache of ' + g);
    if (!whole(r.fee) || !whole(r.coin) || r.coin <= r.fee) bad(g + ': the coin offer is no better than the fee');
    if (bid(r.item) >= r.coin - r.fee) bad(g + ': the sealed cache sells for more than its coin offer clears');
    if (new Set(r.rows.map((x) => x.kind)).size + 1 < C.offers) bad(g + ' has too few kinds of offer');
    grounds.push(r);
    for (const x of r.rows) {
      if (!ITEMS[x.item] || !KINDS.includes(x.kind) || x.kind === 'coin' || !whole(x.qty)) bad(g + ': ' + x.item + ' is no offer');
      if (bid(x.item) * x.qty >= r.coin) bad(g + ': ' + x.qty + ' ' + x.item + ' sell for more than the coin offer');
      if ((x.kind === 'gear') !== Array.isArray(x.keys) || (x.keys && (!x.keys.length || !x.keys.every((k) => ROLE_KEYS[k])))) bad(g + ': ' + x.item + ' is worn by nobody');
      rows.push({ cache: r.item, ...x });
    }
    for (const t of r.traits) {
      const b = ITEMS[t.base], def = TRAITS[t.trait];
      if (!b || !def || def.slot !== t.slot || def.source !== g) bad(g + ': ' + t.trait + ' is no Trait of its own');
      if (ONLY[t.trait] && !ONLY[t.trait].includes(roleWeaponOf(b)) && !ONLY[t.trait].includes(b.weaponType)) bad(g + ': ' + t.trait + ' does nothing on ' + t.base);
      traits.push({ cache: r.item, ...t, il: levelOf(g), step: r.step });
    }
  }
  return { C, plans: Object.entries(PLANS).flatMap(([p, ks]) => ks.map((k, i) => [p, i + 1, k])), grounds, rows, traits };
}

const q = (s) => "'" + String(s).replace(/'/g, "''") + "'";
const chunk = (rows, n) => { const out = []; for (let i = 0; i < rows.length; i += n) out.push(rows.slice(i, i + n).join(', ')); return out.join(',\n  '); };
const TABLES = ['hr_cache_terms', 'hr_cache_grounds', 'hr_cache_rows', 'hr_cache_traits', 'hr_cache_plans'];

export function buildSql(...a) { return guardLists(buildSqlRaw(...a), OUT_NAME); }
function buildSqlRaw(r) {
  const { C } = r, arr = `array[${TABLES.map(q).join(', ')}]`;
  return `-- ════════════════════════════════════════════════════════════════════════
-- Hearthrise — THE GROUND CACHES' CATALOGUE  (GENERATED — DO NOT EDIT)
--
--   Generated by tools/gen-ground-caches.mjs from src/data/ground-caches.js through src/core/ground-caches.js.
--   Any hand edit FAILS \`node tools/gen-ground-caches.mjs --check\`.
--
-- WHAT (lane/hunt-drops-3, 2026-12-20): what 1438-ground-caches.sql rolls on, so nothing is typed twice: hr_cache_terms, hr_cache_grounds
-- (${r.grounds.length}), hr_cache_rows (${r.rows.length}), hr_cache_traits (${r.traits.length}), hr_cache_plans, rewritten whole. A fee and a coin offer are whole gold, hours of hr_wage at the
-- ground's entry step (checked against hr_wage in §3).
-- NEW IN THIS FILE (2026-12-23, over 1437-ground-caches-catalogue, APPLIED): a crossbow's gear row names the crossbow's own key, a weapon type since
--   1931-weapon-abilities-hunt-sessions-catalogue. No fee, coin, row, Trait or plan moves.
-- ORDER: the sequence in its name: after the items catalogue that names the caches (1435) and after 1931. Idempotent: the tables are made if
--   missing, their rows rewritten whole. No begin/commit (CLAUDE.md §2).
-- EXPLOIT SURFACE: none added. Catalogue tables, RLS on, no policy, no grant to any client role. No value moves here. ON THE PRE-EA SECURITY
--   LIST as what an opened cache may hold (13-security-list.md S-140).
-- REVERSIBLE: drop the five tables (after 1438's readers are gone).
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS ─────────────────────────────────────────────────────────
do $mig$
begin
  if to_regclass('public.hr_piece_traits') is null or to_regclass('public.hr_hunt_weapon_roles') is null or to_regprocedure('public.hr_wage(integer)') is null then
    raise exception 'PRECONDITION: the Trait catalogue, the weapon roles and the wage first'; end if;
  if (select count(*) from public.hr_items i where i.item_id like 'cache\\_%') < ${r.grounds.length} then
    raise exception 'PRECONDITION: the items catalogue that names the caches first (1435)'; end if;
end $mig$;

-- ── §1 THE TABLES ────────────────────────────────────────────────────────────
create table if not exists public.hr_cache_terms (
  id           boolean primary key default true check (id),
  offers       int not null check (offers between 2 and 8),
  trait_one_in int not null check (trait_one_in >= 2),
  day_max      int not null check (day_max >= 1),
  press_max    int not null check (press_max >= 1)
);
create table if not exists public.hr_cache_grounds (
  item_id text primary key check (item_id ~ '^[a-z0-9_]{1,64}$'),
  hunt_id text not null unique check (hunt_id ~ '^[a-z0-9_]{1,64}$'),
  step    int not null check (step >= 1),
  fee     bigint not null check (fee >= 1),
  coin    bigint not null check (coin > fee)
);
create table if not exists public.hr_cache_rows (
  cache   text not null references public.hr_cache_grounds (item_id) on delete cascade,
  kind    text not null check (kind in ('gear', 'parts', 'bench')),
  item_id text not null check (item_id ~ '^[a-z0-9_]{1,64}$'),
  qty     int not null check (qty >= 1),
  keys    text[] check ((kind = 'gear') = (keys is not null)),
  primary key (cache, item_id)
);
create table if not exists public.hr_cache_traits (
  cache      text not null references public.hr_cache_grounds (item_id) on delete cascade,
  trait_id   text not null check (trait_id ~ '^[a-z0-9_]{1,64}$'),
  slot       text not null check (slot ~ '^[a-z0-9_]{1,32}$'),
  base       text not null check (base ~ '^[a-z0-9_]{1,64}$'),
  item_level int not null check (item_level >= 0),
  step       int not null check (step >= 0),
  primary key (cache, trait_id, base)
);
create table if not exists public.hr_cache_plans (
  plan text not null check (plan ~ '^open_[a-z]{1,16}$'),
  n    int not null check (n >= 1),
  kind text not null,
  primary key (plan, n)
);
do $mig$
declare t text;
begin
  foreach t in array ${arr} loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from public, anon, authenticated, service_role', t);
  end loop;
end $mig$;
comment on table public.hr_cache_terms is '${OUT_NAME}: the offers an opened cache shows, one in how many offers a Trait piece, the day fuse, the most one press opens. Generated; no client read.';
comment on table public.hr_cache_grounds is '${OUT_NAME}: each ground''s cache, what opening it costs and what its coin offer pays. Generated; no client read.';
comment on table public.hr_cache_rows is '${OUT_NAME}: the gear, parts and bench goods a cache may offer; keys, the role keys that wear a gear row. Generated; no client read.';
comment on table public.hr_cache_traits is '${OUT_NAME}: the rank 1 Trait pieces a cache may offer. Generated; no client read.';
comment on table public.hr_cache_plans is '${OUT_NAME}: the order each loot plan takes a cache''s offers in. Generated; no client read.';

-- ── §2 THE ROWS (rewritten whole) ────────────────────────────────────────────
insert into public.hr_cache_terms (id, offers, trait_one_in, day_max, press_max) values (true, ${C.offers}, ${C.traitOneIn}, ${C.dayMax}, ${C.pressMax})
on conflict (id) do update set offers = excluded.offers, trait_one_in = excluded.trait_one_in, day_max = excluded.day_max, press_max = excluded.press_max;
delete from public.hr_cache_traits;
delete from public.hr_cache_rows;
delete from public.hr_cache_grounds;
insert into public.hr_cache_grounds (item_id, hunt_id, step, fee, coin) values
  ${chunk(r.grounds.map((g) => `(${q(g.item)}, ${q(g.hunt)}, ${g.step}, ${g.fee}, ${g.coin})`), 3)};
insert into public.hr_cache_rows (cache, kind, item_id, qty, keys) values
  ${chunk(r.rows.map((x) => `(${q(x.cache)}, ${q(x.kind)}, ${q(x.item)}, ${x.qty}, ${x.keys ? q('{' + x.keys.join(',') + '}') : 'null'})`), 2)};
insert into public.hr_cache_traits (cache, trait_id, slot, base, item_level, step) values
  ${chunk(r.traits.map((t) => `(${q(t.cache)}, ${q(t.trait)}, ${q(t.slot)}, ${q(t.base)}, ${t.il}, ${t.step})`), 3)};
delete from public.hr_cache_plans;
insert into public.hr_cache_plans (plan, n, kind) values
  ${chunk(r.plans.map(([p, n, k]) => `(${q(p)}, ${n}, ${q(k)})`), 4)};

-- ── §3 SELF-CHECK (CLAUDE.md §4) ─────────────────────────────────────────────
do $mig$
declare v text;
begin
  if (select count(*) from public.hr_cache_terms) <> 1 or (select count(*) from public.hr_cache_grounds) <> ${r.grounds.length} or (select count(*) from public.hr_cache_rows) <> ${r.rows.length}
     or (select count(*) from public.hr_cache_traits) <> ${r.traits.length} or (select count(*) from public.hr_cache_plans) <> ${r.plans.length} then
    raise exception 'VERIFY(a): the catalogue holds the wrong counts'; end if;
  select string_agg(x.id, ', ') into v from (select g.item_id from public.hr_cache_grounds g union select c.item_id from public.hr_cache_rows c union select t.base from public.hr_cache_traits t) x(id)
    where not exists (select 1 from public.hr_items i where i.item_id = x.id);
  if v is not null then raise exception 'VERIFY(b): the server does not know %', v; end if;
  select string_agg(g.item_id, ', ') into v from public.hr_cache_grounds g
    where g.fee <> div(${C.feeHoursPm} * public.hr_wage(g.step) + 999, 1000) or g.coin <> div(${C.coinHoursPm} * public.hr_wage(g.step) + 999, 1000);
  if v is not null then raise exception 'VERIFY(c): a fee or a coin offer is not its hours of wage: %', v; end if;
  select string_agg(g.hunt_id, ', ') into v from public.hr_piece_grounds g where not exists (select 1 from public.hr_cache_grounds c where c.hunt_id = g.hunt_id);
  if v is not null then raise exception 'VERIFY(d): an open ground has no cache: %', v; end if;
  select string_agg(distinct t.trait_id, ', ') into v from public.hr_cache_traits t join public.hr_cache_grounds g on g.item_id = t.cache
    where not exists (select 1 from public.hr_piece_traits p where p.trait_id = t.trait_id and p.slot = t.slot and p.source = g.hunt_id)
       or not exists (select 1 from public.hr_piece_bases b where b.hunt_id = g.hunt_id and b.slot = t.slot and b.item_id = t.base);
  if v is not null then raise exception 'VERIFY(e): no hunt on the ground could drop this Trait piece: %', v; end if;
  if exists (select 1 from public.hr_cache_rows c, unnest(c.keys) k(w) where not exists (select 1 from public.hr_hunt_weapon_roles w where w.weapon_type = k.w)) then
    raise exception 'VERIFY(f): a gear row names a role key the server does not know'; end if;
  if exists (select 1 from unnest(array['anon', 'authenticated', 'service_role']) g(r), unnest(${arr}) t(n) where has_table_privilege(g.r, 'public.' || t.n, 'select')) then
    raise exception 'VERIFY(g): a client role reads the catalogue'; end if;
  raise notice 'gen-ground-caches: % caches, % goods, % Trait pieces; all green', ${r.grounds.length}, ${r.rows.length}, ${r.traits.length};
end $mig$;
`;
}

export async function generate(root = ROOT) { return buildSql(rowsOf(await load(root))); }

async function selftest() {
  const base = await load(ROOT);
  const bites = [];
  let n = 0;
  const bite = (name, patch) => { n++; try { rowsOf({ ...base, ...patch }); bites.push(name + ': NOT refused'); } catch (e) { if (!/^gen-ground-caches: /.test(e.message)) bites.push(name + ': ' + e.message); } };
  const C = base.CACHE, spoil = (f) => ({ rowsFor: (g, bid) => { const r = base.rowsFor(g, bid); return { ...r, ...f(r) }; } });
  rowsOf(base);
  bite('one offer', { CACHE: { ...C, offers: 1 } });
  bite('every cache a Trait', { CACHE: { ...C, traitOneIn: 1 } });
  bite('no day fuse', { CACHE: { ...C, dayMax: 0 } });
  bite('an open ground with no cache', { open: [...base.open, 'somewhere'] });
  bite('a cache of a shut ground', { open: base.open.slice(1) });
  bite('a plan that skips a kind', { PLANS: { open_gear: ['gear', 'coin'] } });
  bite('a fee past the coin offer', spoil((r) => ({ fee: r.coin })));
  bite('a sealed sale past the coin offer', { bid: (id) => (id.startsWith('cache_') ? 1e6 : base.bid(id)) });
  bite('parts worth more than the coin offer', { bid: (id) => (id.startsWith('cache_') ? base.bid(id) : 1e5) });
  bite('gear and coin alone', spoil((r) => ({ rows: r.rows.filter((x) => x.kind === 'gear') })));
  bite('gear nobody wears', spoil((r) => ({ rows: r.rows.map((x) => (x.kind === 'gear' ? { ...x, keys: [] } : x)) })));
  bite('another ground\'s Trait', spoil((r) => ({ traits: r.traits.map((t) => ({ ...t, trait: 'long_draw' })) })));
  bite('a bow\'s Trait on a sword', spoil((r) => ({ traits: r.traits.map((t) => (t.trait === 'long_draw' ? { ...t, base: 'bronze_sword' } : t)) })));
  if (bites.length) { console.error('gen-ground-caches --selftest FAILED:\n  ' + bites.join('\n  ')); process.exit(1); }
  console.log('gen-ground-caches --selftest: ' + n + ' refusals bite');
}

if (isMain(import.meta.url)) {
  if (process.argv.includes('--selftest')) await selftest();
  else {
    const sql = await generate();
    if (process.argv.includes('--check')) {
      const have = await readFile(OUT, 'utf8').catch(() => '');
      if (have.replace(/\r/g, '') !== sql) { console.error('gen-ground-caches --check FAILED: ' + OUT_NAME + ' is stale. Run: node tools/gen-ground-caches.mjs'); process.exit(1); }
      console.log('gen-ground-caches --check: catalogue matches src/data');
    } else {
      await writeFile(OUT, sql);
      console.log('wrote ' + OUT);
    }
  }
}
