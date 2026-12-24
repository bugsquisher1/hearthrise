#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/gen-group-sinks.mjs — GENERATE THE TRAIT REROLL'S AND THE PARTY GUIDE'S CATALOGUE (lane/trait-reroll, 2026-12-19).
//
// src/data/group-sinks.js is the one source, src/core/group-sinks.js the two prices; this file writes what the server states them with:
//   hr_reroll_rules   one row: the offers, the day fuse
//   hr_reroll_prices  (from_level, rank): the gold a reroll costs from that item Level up
//   hr_reroll_only    (trait_id, weapon_type): the weapon types a weapon Trait needs to do anything
//   hr_guides         one row a guide: what one share gives (Rare luck, Level XP), permille
//   hr_guide_terms    one row: the shares, their price, the party, the grace, the flame's luck ceiling (src/data/inner-flame.js FLAME)
//   hr_reroll_fee(item_level, rank) -> bigint, hr_guide_fee(level, n) -> bigint   internal, pinned to the core at item Levels and
//                     Levels across the scale
//
// THE FORWARD-FILE RULE: an applied file is history and is never regenerated in place; new rows are a new sequence file (OUT_NAME).
//
//   node tools/gen-group-sinks.mjs            write OUT_NAME
//   node tools/gen-group-sinks.mjs --check    exit 1 if OUT_NAME is not what it would write
//   node tools/gen-group-sinks.mjs --selftest every refusal bites
//
// REFUSES (throws, nothing written): a rank of the Trait table with no price, a price of nothing, bands that do not start at 0 and climb, a
// price that falls as the rank or the item Level climbs, a guide's price that does not grow, a reroll past the purse's per-call clamp, offers or a fuse under one, a weapon rule on a Trait that is no weapon's, a ranged or healing weapon Trait with
// no weapon rule, a guide that gives nothing or both things, a share past the last, a Tracker over the flame's ceiling on his own.
// ════════════════════════════════════════════════════════════════════════
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { isMain } from '../tests/_is-main.mjs';
import { sourceQuery } from './lib/version-stamp.mjs';
import { guardLists } from './lib/whole-list.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
/* 2030-flat-rerolls-group-sinks-catalogue (claude/flat-rerolls, 2026-12-24) carries 1367 and 1934 whole. The reroll's price is flat gold by item Level
   and rank: hr_reroll_terms gives way to hr_reroll_rules and hr_reroll_prices, and hr_reroll_fee loses its count. */
/* 2759-traits-that-act-group-sinks-catalogue (feat/traits-eight, 2026-12-24): the file before it is staged and this forward file carries it whole:
   Spare Bolt is offered in a reroll only to a bow or a crossbow. */
export const OUT_NAME = '2759-traits-that-act-group-sinks-catalogue.generated.sql';
const OUT = join(ROOT, 'supabase', 'migrations', OUT_NAME);
const NAME = /^[a-z0-9_]{1,64}$/;
/* hr_apply's c_max_gold_delta: no price may reach it */
const PURSE_CLAMP = 50000000;
const PIN_LEVELS = [1, 10, 20, 40, 60, 80, 140, 200, 400];   // the guide's; the reroll's are its bands' edges

async function load(root) {
  const v = sourceQuery(root);
  const imp = (p) => import(pathToFileURL(join(root, p)).href + v);
  const [data, core, traits, steps, flame] = await Promise.all([imp('src/data/group-sinks.js'), imp('src/core/group-sinks.js'), imp('src/data/traits.js'),
    imp('src/data/gear-steps.js'), imp('src/data/inner-flame.js')]);
  return { REROLL: data.REROLL, GUIDES: data.GUIDES, GUIDE_TERMS: data.GUIDE_TERMS, core, TRAITS: traits.TRAITS, GEAR_STEPS: steps.GEAR_STEPS, FLAME: flame.FLAME };
}

const whole = (n, min = 1) => Number.isInteger(n) && n >= min;

/** The resolved rows of the data, refused on a defect. */
export function rowsOf(src) {
  const { REROLL: R, GUIDES, GUIDE_TERMS: G, core, TRAITS, GEAR_STEPS, FLAME } = src;
  const bad = (m) => { throw new Error('gen-group-sinks: ' + m); };
  const ranks = GEAR_STEPS.traitSteps.length;
  if (!R.prices.length || R.prices[0].from !== 0 || !R.prices.every((p, i) => whole(p.from, 0) && (i === 0 || p.from > R.prices[i - 1].from))) bad('the price bands do not start at item Level 0 and climb');
  for (const [i, p] of R.prices.entries()) {
    if (p.gold.length !== ranks || !p.gold.every((g) => whole(g))) bad('a Trait rank has no reroll price from item Level ' + p.from);
    if (!p.gold.every((g, k) => (k === 0 || g > p.gold[k - 1]) && (i === 0 || g >= R.prices[i - 1].gold[k]))) bad('a reroll from item Level ' + p.from + ' costs no more than a lower rank, or less than a lower item Level');
    if (!p.gold.every((g) => g < PURSE_CLAMP)) bad('a reroll from item Level ' + p.from + ' passes the purse\'s clamp');
  }
  if (!(whole(G.growthNum) && whole(G.growthDen) && G.growthNum > G.growthDen)) bad('the guide share price does not grow');
  if (!(whole(R.offers) && whole(R.dayMax))) bad('offers or the day fuse is under one');
  for (const [id, types] of Object.entries(R.only)) {
    if (!TRAITS[id] || TRAITS[id].slot !== 'weapon' || !types.length || !types.every((t) => NAME.test(t))) bad('the weapon rule of ' + id + ' is no weapon Trait\'s');
  }
  /* a weapon Trait that only helps one kind of weapon says so, or a sword would be offered a bow's Trait */
  for (const [id, t] of Object.entries(TRAITS)) {
    if (t.slot === 'weapon' && (t.move === 'ranged' || t.raises === 'heal') && !R.only[id]) bad(id + ' helps one kind of weapon and has no weapon rule');
  }
  const guides = Object.entries(GUIDES).map(([id, g]) => ({ id, ...g })).sort((a, b) => a.n - b.n);
  if (!guides.length) bad('no guide');
  for (const g of guides) {
    if (!NAME.test(g.id) || !whole(g.n) || !whole(g.luckPm, 0) || !whole(g.xpPm, 0) || (g.luckPm > 0) === (g.xpPm > 0)) bad('guide ' + g.id + ' gives nothing, or both things');
    if (g.luckPm * G.shares > FLAME.luckMaxPm) bad('guide ' + g.id + ' alone passes the flame\'s luck ceiling');
  }
  if (!(whole(G.shares) && whole(G.shareHoursPm) && whole(G.partyMin, 2) && whole(G.graceMin, 0))) bad('the guide terms are no terms');
  const rerolls = [], shares = [];
  for (const il of [...new Set(R.prices.flatMap((p, i) => (i ? [p.from - 1, p.from] : [p.from, 1])).concat(400))]) {
    for (let rank = 1; rank <= ranks; rank++) {
      const fee = core.rerollFee({ itemLevel: il, rank }, R);
      if (!whole(fee)) bad('a reroll at item Level ' + il + ' rank ' + rank + ' has no price');
      rerolls.push([il, rank, fee]);
    }
  }
  for (const il of PIN_LEVELS) {
    for (let n = 1; n <= G.shares; n++) {
      const fee = core.guideFee({ level: il, n }, G);
      if (!whole(fee) || fee >= PURSE_CLAMP) bad('share ' + n + ' at Level ' + il + ' has no price');
      shares.push([il, n, fee]);
    }
  }
  return { R, G, guides, only: Object.entries(R.only).flatMap(([id, ts]) => ts.map((t) => [id, t])).sort(), ranks, luckMaxPm: FLAME.luckMaxPm, rerolls, shares };
}

const q = (s) => "'" + String(s).replace(/'/g, "''") + "'";
const chunk = (rows, n) => { const out = []; for (let i = 0; i < rows.length; i += n) out.push(rows.slice(i, i + n).join(', ')); return out.join(',\n  '); };

export function buildSql(...a) { return guardLists(buildSqlRaw(...a), OUT_NAME); }
function buildSqlRaw(r) {
  const { R, G } = r;
  return `-- ════════════════════════════════════════════════════════════════════════
-- Hearthrise — THE TRAIT REROLL'S AND THE PARTY GUIDE'S CATALOGUE  (GENERATED — DO NOT EDIT)
--
--   Generated by tools/gen-group-sinks.mjs from src/data/group-sinks.js and src/data/inner-flame.js (the luck ceiling); the two fees are
--   src/core/group-sinks.js, pinned in §3. Any hand edit FAILS \`node tools/gen-group-sinks.mjs --check\`.
--
-- WHAT (lane/trait-reroll, 2026-12-19): the rows 1368-trait-reroll.sql and 1369-party-guide.sql state their rules with, so none is typed
-- twice: hr_reroll_rules, hr_reroll_prices, hr_reroll_only, hr_guides, hr_guide_terms, rewritten whole; hr_reroll_fee and
-- hr_guide_fee, internal, the SQL twins of the core's two prices (the reroll's flat gold, the guide's hours of hr_wage grown), pinned at ${r.rerolls.length} rerolls and ${r.shares.length} shares.
-- NEW IN THIS FILE (2026-12-24, over 1367 and 1934; owner: a flat price by item Level and Trait rank): hr_reroll_prices and hr_reroll_rules take
--   hr_reroll_terms's place; hr_reroll_fee(item Level, rank) stands beside the one that also reads a count. Nothing reads them until 2031-flat-rerolls.sql, which drops the old
--   table and the old fee, so a reroll works at the old price between the two.
-- ORDER: the sequence in its name, after 1934 and before 2031; after 1072 (hr_wage) and the Trait catalogue (hr_piece_traits). Idempotent:
--   the tables are made if missing, their rows rewritten whole, the functions restated. No begin/commit (CLAUDE.md §2).
-- EXPLOIT SURFACE: none added. Catalogue tables, RLS on, no policy, no grant to any client role; two internal functions revoked from every
--   client role. No value moves here. ON THE PRE-EA SECURITY LIST as the prices of both sinks (13-security-list.md).
-- REVERSIBLE: drop the two functions and the five tables, re-apply 1934 (after 1368's and 1369's readers are gone).
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS ─────────────────────────────────────────────────────────
do $mig$
begin
  if to_regclass('public.hr_piece_traits') is null then
    raise exception 'PRECONDITION: the Trait catalogue first (hr_piece_traits)'; end if;
  if to_regprocedure('public.hr_wage(integer)') is null then
    raise exception 'PRECONDITION: the wage first (1072-work-blocks-catalogue.generated.sql: hr_wage)'; end if;
end $mig$;

-- ── §1 THE TABLES ────────────────────────────────────────────────────────────
create table if not exists public.hr_reroll_rules (
  id      boolean primary key default true check (id),
  offers  int not null check (offers >= 1),
  day_max int not null check (day_max >= 1)
);
create table if not exists public.hr_reroll_prices (
  from_level int not null check (from_level >= 0),
  rank       int not null check (rank >= 1),
  gold       bigint not null check (gold >= 1),
  primary key (rank, from_level)
);
create table if not exists public.hr_reroll_only (
  trait_id    text not null check (trait_id ~ '^[a-z0-9_]{1,64}$'),
  weapon_type text not null check (weapon_type ~ '^[a-z0-9_]{1,64}$'),
  primary key (trait_id, weapon_type)
);
create table if not exists public.hr_guides (
  guide   text primary key check (guide ~ '^[a-z0-9_]{1,64}$'),
  n       int not null unique,
  luck_pm int not null check (luck_pm >= 0),
  xp_pm   int not null check (xp_pm >= 0)
);
create table if not exists public.hr_guide_terms (
  id             boolean primary key default true check (id),
  shares         int not null check (shares >= 1),
  share_hours_pm int not null check (share_hours_pm >= 1),
  growth_num     int not null check (growth_num > 0),
  growth_den     int not null check (growth_den > 0),
  party_min      int not null check (party_min >= 2),
  grace_min      int not null check (grace_min >= 0),
  luck_max_pm    int not null check (luck_max_pm >= 0)
);
do $mig$
declare t text;
begin
  foreach t in array array['hr_reroll_rules', 'hr_reroll_prices', 'hr_reroll_only', 'hr_guides', 'hr_guide_terms'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from public, anon, authenticated, service_role', t);
  end loop;
end $mig$;
comment on table public.hr_reroll_rules is '${OUT_NAME}: how many Traits a reroll shows, the day fuse. Generated; no client read.';
comment on table public.hr_reroll_prices is '${OUT_NAME}: the gold one Trait reroll costs from an item Level up, by the Trait''s rank. Generated; no client read.';
comment on table public.hr_reroll_only is '${OUT_NAME}: the weapon types a weapon Trait needs; a Trait with no row fits every piece of its slot. Generated; no client read.';
comment on table public.hr_guides is '${OUT_NAME}: each party guide and what one share of him gives, permille. Generated; no client read.';
comment on table public.hr_guide_terms is '${OUT_NAME}: the guide''s shares, their price, the smallest party, the grace, the flame''s luck ceiling. Generated; no client read.';

-- ── §2 THE ROWS (rewritten whole) ────────────────────────────────────────────
insert into public.hr_reroll_rules (id, offers, day_max) values (true, ${R.offers}, ${R.dayMax})
on conflict (id) do update set offers = excluded.offers, day_max = excluded.day_max;
delete from public.hr_reroll_prices;
insert into public.hr_reroll_prices (from_level, rank, gold) values
  ${chunk(R.prices.flatMap((p) => p.gold.map((g, i) => `(${p.from}, ${i + 1}, ${g})`)), r.ranks)};
delete from public.hr_reroll_only;
insert into public.hr_reroll_only (trait_id, weapon_type) values
  ${chunk(r.only.map(([t, w]) => `(${q(t)}, ${q(w)})`), 6)};
delete from public.hr_guides;
insert into public.hr_guides (guide, n, luck_pm, xp_pm) values
  ${chunk(r.guides.map((g) => `(${q(g.id)}, ${g.n}, ${g.luckPm}, ${g.xpPm})`), 4)};
insert into public.hr_guide_terms (id, shares, share_hours_pm, growth_num, growth_den, party_min, grace_min, luck_max_pm)
  values (true, ${G.shares}, ${G.shareHoursPm}, ${G.growthNum}, ${G.growthDen}, ${G.partyMin}, ${G.graceMin}, ${r.luckMaxPm})
on conflict (id) do update set shares = excluded.shares, share_hours_pm = excluded.share_hours_pm, growth_num = excluded.growth_num,
  growth_den = excluded.growth_den, party_min = excluded.party_min, grace_min = excluded.grace_min, luck_max_pm = excluded.luck_max_pm;

-- ── §2b THE TWINS (internal) ─────────────────────────────────────────────────
create or replace function public.hr_reroll_fee(p_item_level int, p_rank int)
returns bigint language sql stable set search_path = public, pg_catalog as $fn$
  -- GROUP-SINKS (${OUT_NAME}; src/core/group-sinks.js rerollFee): the rank's gold in the highest band at or under the item Level; null with
  -- no price, so the press fails closed.
  select p.gold from public.hr_reroll_prices p where p.rank = p_rank and p.from_level <= p_item_level order by p.from_level desc limit 1;
$fn$;
create or replace function public.hr_guide_fee(p_level int, p_n int)
returns bigint language plpgsql stable set search_path = public, pg_catalog as $fn$
declare t public.hr_guide_terms%rowtype;
begin
  -- GROUP-SINKS (${OUT_NAME}; src/core/group-sinks.js guideFee): share n of a guide for a party whose highest hero is at p_level; null
  -- past the last share.
  select * into t from public.hr_guide_terms where id;
  if not found or p_level is null or p_n is null or p_n < 1 or p_n > t.shares then return null; end if;
  return div(t.share_hours_pm::numeric * public.hr_wage(p_level) * power(t.growth_num::numeric, p_n - 1)::numeric(60, 0) + (1000 * power(t.growth_den::numeric, p_n - 1)::numeric(60, 0) - 1),
             1000 * power(t.growth_den::numeric, p_n - 1)::numeric(60, 0))::bigint;
end $fn$;
revoke all on function public.hr_reroll_fee(integer, integer) from public, anon, authenticated, service_role;
revoke all on function public.hr_guide_fee(integer, integer) from public, anon, authenticated, service_role;

-- ── §3 SELF-CHECK (CLAUDE.md §4) ─────────────────────────────────────────────
do $mig$
declare v_r record;
begin
  if (select count(*) from public.hr_reroll_rules) <> 1 or (select count(*) from public.hr_reroll_prices) <> ${R.prices.length * r.ranks} or (select count(*) from public.hr_guide_terms) <> 1
     or (select count(*) from public.hr_reroll_only) <> ${r.only.length} or (select count(*) from public.hr_guides) <> ${r.guides.length} then
    raise exception 'VERIFY(a): the catalogue holds the wrong counts'; end if;
  if exists (select 1 from public.hr_reroll_only o where not exists (select 1 from public.hr_piece_traits t where t.trait_id = o.trait_id and t.slot = 'weapon')) then
    raise exception 'VERIFY(a): a weapon rule on a Trait that is no weapon''s'; end if;
  if exists (select 1 from unnest(array['anon', 'authenticated']) g(r), unnest(array['hr_reroll_rules', 'hr_reroll_prices', 'hr_reroll_only', 'hr_guides', 'hr_guide_terms']) t(n)
              where has_table_privilege(g.r, 'public.' || t.n, 'select'))
     or exists (select 1 from unnest(array['anon', 'authenticated']) g(r)
                 where has_function_privilege(g.r, 'public.hr_reroll_fee(integer,integer)', 'execute') or has_function_privilege(g.r, 'public.hr_guide_fee(integer,integer)', 'execute')) then
    raise exception 'VERIFY(b): a client role reads the catalogue'; end if;
  for v_r in select * from (values
  ${chunk(r.rerolls.map((p) => `(${p.join(', ')})`), 6)}) p(il, rank, fee) loop
    if public.hr_reroll_fee(v_r.il, v_r.rank) is distinct from v_r.fee::bigint then
      raise exception 'VERIFY(c): a reroll at item Level % rank % costs % in SQL, % in the core', v_r.il, v_r.rank, public.hr_reroll_fee(v_r.il, v_r.rank), v_r.fee; end if;
  end loop;
  for v_r in select * from (values
  ${chunk(r.shares.map((p) => `(${p.join(', ')})`), 8)}) p(lv, n, fee) loop
    if public.hr_guide_fee(v_r.lv, v_r.n) is distinct from v_r.fee::bigint then
      raise exception 'VERIFY(d): share % at Level % costs % in SQL, % in the core', v_r.n, v_r.lv, public.hr_guide_fee(v_r.lv, v_r.n), v_r.fee; end if;
  end loop;
  if public.hr_reroll_fee(20, ${r.ranks + 1}) is not null or public.hr_reroll_fee(20, 0) is not null or public.hr_reroll_fee(-1, 1) is not null or public.hr_reroll_fee(null, 1) is not null
     or public.hr_guide_fee(20, 0) is not null or public.hr_guide_fee(20, ${G.shares + 1}) is not null then
    raise exception 'VERIFY(e): something with no price was priced'; end if;
  raise notice 'gen-group-sinks: the reroll pinned at % prices, the guide at %; all green', ${r.rerolls.length}, ${r.shares.length};
end $mig$;
`;
}

export async function generate(root = ROOT) { return buildSql(rowsOf(await load(root))); }

async function selftest() {
  const base = await load(ROOT);
  const bites = [];
  let n = 0;
  const bite = (name, patch) => { n++; try { rowsOf({ ...base, ...patch }); bites.push(name + ': NOT refused'); } catch { /* refused */ } };
  const R = base.REROLL, G = base.GUIDE_TERMS;
  const band = (i, p) => ({ REROLL: { ...R, prices: R.prices.map((x, k) => (k === i ? { ...x, ...p } : x)) } });
  bite('a rank with no price', band(1, { gold: [25000, 50000] }));
  bite('a free rank', band(0, { gold: [0, 50000, 100000] }));
  bite('a rank cheaper than the one under it', band(0, { gold: [20000, 10000, 100000] }));
  bite('a band cheaper than the one under it', band(1, { gold: [10000, 50000, 100000] }));
  bite('bands out of order', band(2, { from: 10 }));
  bite('no price from item Level 0', band(0, { from: 5 }));
  bite('a price past the purse\'s clamp', band(3, { gold: [40000, 80000, 60000000] }));
  bite('no offer', { REROLL: { ...R, offers: 0 } });
  bite('no day fuse', { REROLL: { ...R, dayMax: 0 } });
  bite('a weapon rule on a belt\'s Trait', { REROLL: { ...R, only: { ...R.only, numbed: ['staff'] } } });
  bite('a bow\'s Trait with no weapon rule', { REROLL: { ...R, only: { damped_down: ['staff'] } } });
  bite('a guide that gives nothing', { GUIDES: { tracker: { n: 1, luckPm: 0, xpPm: 0 } } });
  bite('a guide that gives both', { GUIDES: { tracker: { n: 1, luckPm: 60, xpPm: 40 } } });
  bite('a Tracker over the flame\'s ceiling', { GUIDES: { tracker: { n: 1, luckPm: 200, xpPm: 0 } } });
  bite('shares that never grow', { GUIDE_TERMS: { ...G, growthNum: 1, growthDen: 1 } });
  bite('a guide for one hero', { GUIDE_TERMS: { ...G, partyMin: 1 } });
  bite('a core with no price', { core: { ...base.core, rerollFee: () => null } });
  if (bites.length) { console.error('gen-group-sinks --selftest FAILED:\n  ' + bites.join('\n  ')); process.exit(1); }
  console.log('gen-group-sinks --selftest: ' + n + ' refusals bite');
}

if (isMain(import.meta.url)) {
  if (process.argv.includes('--selftest')) await selftest();
  else {
    const sql = await generate();
    if (process.argv.includes('--check')) {
      const have = await readFile(OUT, 'utf8').catch(() => '');
      if (have.replace(/\r/g, '') !== sql) { console.error('gen-group-sinks --check FAILED: ' + OUT_NAME + ' is stale. Run: node tools/gen-group-sinks.mjs'); process.exit(1); }
      console.log('gen-group-sinks --check: catalogue matches src/data');
    } else {
      await writeFile(OUT, sql);
      console.log('wrote ' + OUT);
    }
  }
}
