#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/gen-group-sinks.mjs — GENERATE THE TRAIT REROLL'S AND THE PARTY GUIDE'S CATALOGUE (lane/trait-reroll, 2026-12-19).
//
// src/data/group-sinks.js is the one source, src/core/group-sinks.js the two prices; this file writes what the server states them with:
//   hr_reroll_terms   one row: the hours of wage by rank, the growth, where it stops, the offers, the day fuse
//   hr_reroll_only    (trait_id, weapon_type): the weapon types a weapon Trait needs to do anything
//   hr_guides         one row a guide: what one share gives (Rare luck, Level XP), permille
//   hr_guide_terms    one row: the shares, their price, the party, the grace, the flame's luck ceiling (src/data/inner-flame.js FLAME)
//   hr_reroll_fee(item_level, rank, times) -> bigint, hr_guide_fee(level, n) -> bigint   internal, pinned to the core at item Levels and
//                     Levels across the scale
//
// THE FORWARD-FILE RULE: an applied file is history and is never regenerated in place; new rows are a new sequence file (OUT_NAME).
//
//   node tools/gen-group-sinks.mjs            write OUT_NAME
//   node tools/gen-group-sinks.mjs --check    exit 1 if OUT_NAME is not what it would write
//   node tools/gen-group-sinks.mjs --selftest every refusal bites
//
// REFUSES (throws, nothing written): a rank of the Trait table with no price, a price or growth of nothing, a reroll that could pass the
// purse's per-call clamp, offers or a fuse under one, a weapon rule on a Trait that is no weapon's, a ranged or healing weapon Trait with
// no weapon rule, a guide that gives nothing or both things, a share past the last, a Tracker over the flame's ceiling on his own.
// ════════════════════════════════════════════════════════════════════════
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { isMain } from '../tests/_is-main.mjs';
import { sourceQuery } from './lib/version-stamp.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
/* 1934-weapon-abilities-group-sinks-catalogue (claude/project-thread-b3aj5x, 2026-12-23): 1367 is APPLIED history and this forward file carries it whole.
   One row joins hr_reroll_only: Long Draw helps a crossbow as it helps a bow, and a crossbow is a weapon type of its own (1931). */
/* 2049-traits-that-act-group-sinks-catalogue (feat/traits-eight, 2026-12-24): the file before it is staged and this forward file carries it whole:
   Spare Bolt is offered in a reroll only to a bow or a crossbow. */
export const OUT_NAME = '2049-traits-that-act-group-sinks-catalogue.generated.sql';
const OUT = join(ROOT, 'supabase', 'migrations', OUT_NAME);
const NAME = /^[a-z0-9_]{1,64}$/;
/* hr_apply's c_max_gold_delta: no price may reach it (at the scale's last step a wage is past it alone, so the pins stop at PIN_TOP) */
const PURSE_CLAMP = 50000000;
const PIN_LEVELS = [1, 10, 20, 40, 60, 80, 140, 200, 400];
const PIN_TOP = 400;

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
  if (R.rankHoursPm.length !== ranks || !R.rankHoursPm.every((h) => whole(h))) bad('a Trait rank has no reroll price (' + R.rankHoursPm.length + ' of ' + ranks + ')');
  if (!R.rankHoursPm.every((h, i) => i === 0 || h > R.rankHoursPm[i - 1])) bad('a higher rank rerolls for no more than the one under it');
  for (const [w, t] of [['reroll', R], ['guide share', G]]) if (!(whole(t.growthNum) && whole(t.growthDen) && t.growthNum > t.growthDen)) bad('the ' + w + ' price does not grow');
  if (!(whole(R.growthMax) && whole(R.offers) && whole(R.dayMax))) bad('offers, growthMax or the day fuse is under one');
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
  for (const il of PIN_LEVELS) {
    for (let rank = 1; rank <= ranks; rank++) for (const times of [0, 1, 2, 5, R.growthMax, R.growthMax + 3]) {
      const fee = core.rerollFee({ itemLevel: il, rank, times }, R);
      if (!whole(fee)) bad('a reroll at item Level ' + il + ' rank ' + rank + ' has no price');
      if (il <= PIN_TOP && fee >= PURSE_CLAMP) bad('a reroll at item Level ' + il + ' rank ' + rank + ' after ' + times + ' costs ' + fee + ', past the purse\'s clamp');
      rerolls.push([il, rank, times, fee]);
    }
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

export function buildSql(r) {
  const { R, G } = r;
  return `-- ════════════════════════════════════════════════════════════════════════
-- Hearthrise — THE TRAIT REROLL'S AND THE PARTY GUIDE'S CATALOGUE  (GENERATED — DO NOT EDIT)
--
--   Generated by tools/gen-group-sinks.mjs from src/data/group-sinks.js and src/data/inner-flame.js (the luck ceiling); the two fees are
--   src/core/group-sinks.js, pinned in §3. Any hand edit FAILS \`node tools/gen-group-sinks.mjs --check\`.
--
-- WHAT (lane/trait-reroll, 2026-12-19): the rows 1368-trait-reroll.sql and 1369-party-guide.sql state their rules with, so none is typed
-- twice: hr_reroll_terms, hr_reroll_only, hr_guides, hr_guide_terms, rewritten whole; hr_reroll_fee and hr_guide_fee, internal, the SQL
-- twins of the core's two prices (hours of hr_wage, grown, rounded up), pinned at ${r.rerolls.length} rerolls and ${r.shares.length} shares.
-- NEW IN THIS FILE (2026-12-23, over 1367-group-sinks-catalogue, APPLIED): Long Draw's weapon types are the bow and the crossbow, two keys since
--   1931-weapon-abilities-hunt-sessions-catalogue; before it a crossbow's key was the bow's, so the offer a crossbow is shown does not move.
-- ORDER: the sequence in its name, after 1931; after 1072 (hr_wage) and the Trait catalogue (hr_piece_traits). Idempotent: the tables are
--   made if missing, their rows rewritten whole, the functions restated. No begin/commit (CLAUDE.md §2).
-- EXPLOIT SURFACE: none added. Catalogue tables, RLS on, no policy, no grant to any client role; two internal functions revoked from every
--   client role. No value moves here. ON THE PRE-EA SECURITY LIST as the prices of both sinks (13-security-list.md).
-- REVERSIBLE: drop the two functions and the four tables (after 1368's and 1369's readers are gone).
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
create table if not exists public.hr_reroll_terms (
  id            boolean primary key default true check (id),
  rank_hours_pm int[] not null,
  growth_num    int not null check (growth_num > 0),
  growth_den    int not null check (growth_den > 0),
  growth_max    int not null check (growth_max >= 1),
  offers        int not null check (offers >= 1),
  day_max       int not null check (day_max >= 1)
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
  foreach t in array array['hr_reroll_terms', 'hr_reroll_only', 'hr_guides', 'hr_guide_terms'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from public, anon, authenticated, service_role', t);
  end loop;
end $mig$;
comment on table public.hr_reroll_terms is '${OUT_NAME}: what a Trait reroll costs (hours of wage by rank, growth a reroll of one piece), how many Traits it shows, the day fuse. Generated; no client read.';
comment on table public.hr_reroll_only is '${OUT_NAME}: the weapon types a weapon Trait needs; a Trait with no row fits every piece of its slot. Generated; no client read.';
comment on table public.hr_guides is '${OUT_NAME}: each party guide and what one share of him gives, permille. Generated; no client read.';
comment on table public.hr_guide_terms is '${OUT_NAME}: the guide''s shares, their price, the smallest party, the grace, the flame''s luck ceiling. Generated; no client read.';

-- ── §2 THE ROWS (rewritten whole) ────────────────────────────────────────────
insert into public.hr_reroll_terms (id, rank_hours_pm, growth_num, growth_den, growth_max, offers, day_max)
  values (true, array[${R.rankHoursPm.join(', ')}], ${R.growthNum}, ${R.growthDen}, ${R.growthMax}, ${R.offers}, ${R.dayMax})
on conflict (id) do update set rank_hours_pm = excluded.rank_hours_pm, growth_num = excluded.growth_num, growth_den = excluded.growth_den,
  growth_max = excluded.growth_max, offers = excluded.offers, day_max = excluded.day_max;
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
create or replace function public.hr_reroll_fee(p_item_level int, p_rank int, p_times int)
returns bigint language plpgsql stable set search_path = public, pg_catalog as $fn$
declare t public.hr_reroll_terms%rowtype; v_h int; v_n int;
begin
  -- GROUP-SINKS (${OUT_NAME}; src/core/group-sinks.js rerollFee): ceil(hours by rank x wage(item Level) x growth ^ times), whole numbers
  -- throughout; null for a rank with no price, so the press fails closed.
  select * into t from public.hr_reroll_terms where id;
  if not found or p_item_level is null or p_rank is null or p_times is null or p_times < 0 then return null; end if;
  v_h := t.rank_hours_pm[p_rank];
  if v_h is null then return null; end if;
  v_n := least(p_times, t.growth_max);
  return div(v_h::numeric * public.hr_wage(p_item_level) * power(t.growth_num::numeric, v_n)::numeric(60, 0) + (1000 * power(t.growth_den::numeric, v_n)::numeric(60, 0) - 1),
                  1000 * power(t.growth_den::numeric, v_n)::numeric(60, 0))::bigint;
end $fn$;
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
revoke all on function public.hr_reroll_fee(integer, integer, integer) from public, anon, authenticated, service_role;
revoke all on function public.hr_guide_fee(integer, integer) from public, anon, authenticated, service_role;

-- ── §3 SELF-CHECK (CLAUDE.md §4) ─────────────────────────────────────────────
do $mig$
declare v_r record;
begin
  if (select count(*) from public.hr_reroll_terms) <> 1 or (select count(*) from public.hr_guide_terms) <> 1
     or (select count(*) from public.hr_reroll_only) <> ${r.only.length} or (select count(*) from public.hr_guides) <> ${r.guides.length} then
    raise exception 'VERIFY(a): the catalogue holds the wrong counts'; end if;
  if exists (select 1 from public.hr_reroll_only o where not exists (select 1 from public.hr_piece_traits t where t.trait_id = o.trait_id and t.slot = 'weapon')) then
    raise exception 'VERIFY(a): a weapon rule on a Trait that is no weapon''s'; end if;
  if exists (select 1 from unnest(array['anon', 'authenticated']) g(r), unnest(array['hr_reroll_terms', 'hr_reroll_only', 'hr_guides', 'hr_guide_terms']) t(n)
              where has_table_privilege(g.r, 'public.' || t.n, 'select'))
     or exists (select 1 from unnest(array['anon', 'authenticated']) g(r)
                 where has_function_privilege(g.r, 'public.hr_reroll_fee(integer,integer,integer)', 'execute') or has_function_privilege(g.r, 'public.hr_guide_fee(integer,integer)', 'execute')) then
    raise exception 'VERIFY(b): a client role reads the catalogue'; end if;
  for v_r in select * from (values
  ${chunk(r.rerolls.map((p) => `(${p.join(', ')})`), 6)}) p(il, rank, times, fee) loop
    if public.hr_reroll_fee(v_r.il, v_r.rank, v_r.times) is distinct from v_r.fee::bigint then
      raise exception 'VERIFY(c): a reroll at item Level % rank % after % costs % in SQL, % in the core', v_r.il, v_r.rank, v_r.times, public.hr_reroll_fee(v_r.il, v_r.rank, v_r.times), v_r.fee; end if;
  end loop;
  for v_r in select * from (values
  ${chunk(r.shares.map((p) => `(${p.join(', ')})`), 8)}) p(lv, n, fee) loop
    if public.hr_guide_fee(v_r.lv, v_r.n) is distinct from v_r.fee::bigint then
      raise exception 'VERIFY(d): share % at Level % costs % in SQL, % in the core', v_r.n, v_r.lv, public.hr_guide_fee(v_r.lv, v_r.n), v_r.fee; end if;
  end loop;
  if public.hr_reroll_fee(20, ${r.ranks + 1}, 0) is not null or public.hr_reroll_fee(20, 0, 0) is not null or public.hr_reroll_fee(20, 1, -1) is not null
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
  bite('a rank with no price', { REROLL: { ...R, rankHoursPm: R.rankHoursPm.slice(1) } });
  bite('a free rank', { REROLL: { ...R, rankHoursPm: [0, 1, 2] } });
  bite('a rank cheaper than the one under it', { REROLL: { ...R, rankHoursPm: [2000, 1000, 3500] } });
  bite('a price that never grows', { REROLL: { ...R, growthNum: 2, growthDen: 2 } });
  bite('a price past the purse\'s clamp', { REROLL: { ...R, growthMax: 24 } });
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
