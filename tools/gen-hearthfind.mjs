#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/gen-hearthfind.mjs — GENERATE THE SERVER HEARTHFIND CATALOGUE.
//
// hr_apply's `hearthfind` arm (2026-09-08-hearthfind.sql) grants the trophy,
// journals it and broadcasts it. To do that it must re-derive, server-side,
// three facts the engine is NOT trusted for:
//   • which item ids are hearthfind trophies at all   → bad_hearthfind
//   • which (source_kind, source_id) pairs exist       → bad_hearthfind
//   • which trophy each pair pays, and at what odds    → the journal + the floor
//
// Source of truth is src/data/hearthfind.js and src/data/items.js — the SAME
// modules the engine's roll (src/core/hearthfind.js) reads. Copying game DATA
// into SQL by hand is the src/main.js `unifyObject` failure, and here the copy
// would be the CLAMP, so drift would silently widen the rarest odds in the game.
//
//   Regenerate:  node tools/gen-hearthfind.mjs
//   Verify:      node tools/gen-hearthfind.mjs --check   (run in run-smoke)
//
// ⚠ THE BAND IS EXPECTED HOURS (100-400, Designer ruling 2026-09-08), NOT a
//   per-roll oneIn: roll rates span >12x across the shipped sources, so one
//   oneIn band expressed no rarity a player could feel. `hours` is authored;
//   `one_in` and `expected_hours` are DERIVED here and stored, and the band is
//   asserted THREE times from ONE constant: here (build failure), in
//   src/core/hearthfind.js (indexHearthfind throws), and in the emitted SQL's
//   own self-check (executed SQL against `expected_hours`, not a marker). The
//   migration also holds a CHECK constraint, so a hand-INSERTed out-of-band row
//   is rejected by Postgres even if every generator in the repo were bypassed.
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job economy-selftests-4, step "Hearthfind catalogue - generated from src/data, never hand-typed"):
//  THE HEARTHFIND (Feature Slate 2) -- the super-rare drop moment.
//  THE CATALOGUE IS GENERATED, NEVER HAND-TYPED. hr_hearthfind_items /
//  hr_hearthfind_sources are machine-written from src/data/hearthfind.js +
//  src/data/items.js; a hand edit to the .sql is reverted by the next
//  generation, and here the copy would be the CLAMP on the rarest odds in the
//  game, so drift would silently widen them.
// ════════════════════════════════════════════════════════════════════════
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { basename, dirname, join } from 'node:path';
import {
  HEARTHFIND_TABLE, HEARTHFIND_ITEMS, HEARTHFIND_TROPHIES, HEARTHFIND_SOURCE_KINDS,
  HEARTHFIND_HOURS_MIN, HEARTHFIND_HOURS_MAX,
  HEARTHFIND_SET_NAME, HEARTHFIND_SET_TITLE, HEARTHFIND_PLINTH,
} from '../src/data/hearthfind.js';
/* THE DERIVATION IS IMPORTED, NOT RE-TYPED. `oneIn` is round(rate x hours) in
   exactly one place (src/core/hearthfind.js) — the function the ENGINE rolls
   from — so the catalogue the server clamps against and the odds the engine
   uses are one expression evaluated twice, never two numbers that can drift. */
import { deriveOneIn, derivedHours, HEARTHFIND_ROLLED_KINDS } from '../src/core/hearthfind.js';
import { ITEMS } from '../src/data/items.js';
/* THE HELD TROPHIES (the bench cut, 09-crafting.md 4.18 call 2): a trophy no rolled source pays, typed by the designer in ONE list. */
import { UNREACHABLE } from '../src/data/catalogue-coherence.js';
import { guardLists } from './lib/whole-list.mjs';
import { MONSTERS } from '../src/data/monsters.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
/* THE FORWARD FILE. 2026-09-08-, 2026-10-22- and 2026-10-23-hearthfind-catalogue.generated.sql
   are APPLIED history and are never regenerated; the boss odds re-measured on the
   core rebuild (Level HP, per-tier monster damage; designer 2026-10-19) land in this
   forward file, which rewrites the same tables. */
/* 1022-tohit-ratio-hearthfind-catalogue (lane/c-tohit-ratio, 2026-11-20): 2026-10-27 is APPLIED history; three boss kill rates re-measured on the
   to-hit ratio move their one_in (hours as ruled). */
/* 1030-spell-rule-hearthfind-catalogue (lane/c-spell-rule, 2026-11-21): 1022 (STAGED) is carried; three boss kill rates re-measured under the spell rule
   move their one_in (hours as ruled). */
const OUT = join(ROOT, 'supabase', 'migrations', '3319-tempered-boss-hearthfind-catalogue.generated.sql');
const ID_RE = /^[a-z0-9_]+$/;

const die = (msg) => { throw new Error(`gen-hearthfind: ${msg}`); };

function rows() {
  // ── The trophies. Every one must be a real item, flagged, BoP and worthless
  //    to a vendor. These are not style points: `bop` is what keeps a find off
  //    the market (no gold bridge) and `v:0` is what keeps it out of the vendor
  //    (a find mints zero gold). Both are the mint-leak property the Feature
  //    Slate's "must NOT" asks for, so both FAIL THE BUILD rather than warn.
  const items = [];
  for (const id of HEARTHFIND_ITEMS) {
    if (!ID_RE.test(id)) die(`trophy id ${id} is not [a-z0-9_]`);
    const it = ITEMS[id];
    if (!it) die(`trophy ${id} is not in src/data/items.js — hr_apply would refuse an unknown item`);
    if (it.hearthfind !== true) die(`trophy ${id} is missing hearthfind:true in items.js — the two lists must agree`);
    if (it.bop !== true) die(`trophy ${id} must be bop:true — a tradeable hearthfind is a second gold bridge`);
    if (Number(it.v || 0) !== 0) die(`trophy ${id} must have v:0 — a vendorable hearthfind mints gold`);
    const t = HEARTHFIND_TROPHIES.find((x) => x.item === id);
    if (!t || !ID_RE.test(t.title) || !t.titleName) die(`trophy ${id} has no title in HEARTHFIND_TROPHIES`);
    items.push({ item: id, name: String(it.n ?? id), title: t.title, titleName: String(t.titleName) });
  }
  // The reverse direction, so the flag cannot be added to an item that no source
  // pays (an un-findable "hearthfind" that hr_apply would nonetheless accept).
  for (const id of Object.keys(ITEMS)) {
    if (ITEMS[id] && ITEMS[id].hearthfind === true && !HEARTHFIND_ITEMS.includes(id)) {
      die(`item ${id} is hearthfind:true but is not in HEARTHFIND_ITEMS — the allowlist would accept an item nothing drops`);
    }
  }
  items.sort((a, b) => a.item.localeCompare(b.item));

  // ── The sources. Every id must be a real monster (the one kind the engine
  //    rolls), or the catalogue advertises a source nothing can ever roll.
  const seen = new Set();
  const sources = HEARTHFIND_TABLE.map((r) => {
    if (!HEARTHFIND_SOURCE_KINDS.includes(r.kind) || !HEARTHFIND_ROLLED_KINDS.includes(r.kind)) {
      die(`source kind ${JSON.stringify(r.kind)} has no roll site in src/core — see HEARTHFIND_ROLLED_KINDS`);
    }
    if (!ID_RE.test(r.id)) die(`source id ${r.id} is not [a-z0-9_]`);
    const key = `${r.kind}:${r.id}`;
    if (seen.has(key)) die(`source ${key} appears twice — (kind,id) is the primary key`);
    seen.add(key);
    if (r.kind === 'monster' && !MONSTERS[r.id]) die(`source ${key} is not in src/data/monsters.js`);
    if (!HEARTHFIND_ITEMS.includes(r.item)) die(`source ${key} pays ${r.item}, which is not a hearthfind trophy`);
    if (r.oneIn !== undefined) die(`source ${key} authors oneIn — author \`hours\` and let the generator derive it`);
    if (!Number.isFinite(r.hours) || r.hours < HEARTHFIND_HOURS_MIN || r.hours > HEARTHFIND_HOURS_MAX) {
      die(`source ${key} hours ${r.hours} is outside [${HEARTHFIND_HOURS_MIN},${HEARTHFIND_HOURS_MAX}]`);
    }
    const oneIn = deriveOneIn(r);
    if (!Number.isInteger(oneIn) || oneIn <= 0) die(`source ${key} derived a non-positive oneIn`);
    /* THE STORED HOURS, derived BACK from the stored odds — not the authored
       number echoed. Rounding oneIn moves the real expectation by <0.01 h; what
       matters is that the column the self-check reads is a function of the
       column the clamp reads, so the two cannot disagree. */
    const hours = derivedHours(r, oneIn);
    if (hours < HEARTHFIND_HOURS_MIN - 1 || hours > HEARTHFIND_HOURS_MAX + 1) {
      die(`source ${key} derives ${hours.toFixed(2)} h from oneIn ${oneIn}, outside the band`);
    }
    return { kind: r.kind, id: r.id, item: r.item, oneIn, hours: +hours.toFixed(4) };
  });
  if (!sources.length) {
    die('HEARTHFIND_TABLE is empty — hr_apply\'s allowlist would accept nothing and the feature would be inert');
  }
  sources.sort((a, b) => (a.kind + a.id).localeCompare(b.kind + b.id));
  /* EVERY TROPHY STAYS IN hr_hearthfind_items, WITH A SOURCE OR HELD (backend, lane/bench-cut-assembled 2026-11-28). That table is the
     trophy catalogue, not the allowlist: hr_apply pays only a (source, item) PAIR of hr_hearthfind_sources, counts the full set
     (Wonderkeeper) against count(*) of the trophies, and refuses any trophy minted through the items delta. Dropping a sourceless trophy
     would grant Wonderkeeper on fewer finds than the set has and lift its one-door wall; a sourceless trophy kept is unpayable by
     construction. So a trophy with no source is legal only when the data HOLDS it (catalogue-coherence UNREACHABLE.jobFind), and the
     held list and the sourceless list must be the same set: a source lost by accident fails here, and so does a held trophy that
     gained one. */
  const held = new Set(UNREACHABLE.jobFind || []);
  for (const i of items) {
    const sourced = sources.some((x) => x.item === i.item);
    if (!sourced && !held.has(i.item)) die(`trophy ${i.item} has no source and is not held (catalogue-coherence UNREACHABLE.jobFind)`);
    if (sourced && held.has(i.item)) die(`trophy ${i.item} is held (UNREACHABLE.jobFind) but a source pays it: release the hold`);
    i.held = !sourced;
  }
  for (const id of held) if (!items.some((i) => i.item === id)) die(`held trophy ${id} is not a Hearthfind trophy`);
  return { items, sources };
}

function renderRaw() {
  const { items, sources } = rows();
  const nI = items.length;
  const heldIds = items.filter((i) => i.held).map((i) => i.item);
  const heldSql = heldIds.length ? heldIds.join(', ') : 'none';
  const heldArr = `array[${heldIds.map((id) => `'${id}'`).join(', ')}]::text[]`;
  const nS = sources.length;
  const meta = [
    ['set_name',       HEARTHFIND_SET_NAME],
    ['set_title_code', HEARTHFIND_SET_TITLE.code],
    ['set_title_name', HEARTHFIND_SET_TITLE.name],
    ['plinth_code',    HEARTHFIND_PLINTH],
  ];
  const digest = createHash('sha256')
    .update(JSON.stringify({ items, sources, meta, min: HEARTHFIND_HOURS_MIN, max: HEARTHFIND_HOURS_MAX }))
    .digest('hex');
  const q = (v) => `'${String(v).replace(/'/g, "''")}'`;
  const iVals = items.map((i) => `  (${q(i.item)}, ${q(i.name)}, ${q(i.title)}, ${q(i.titleName)})`).join(',\n');
  const sVals = sources.map((s) => `  (${q(s.kind)}, ${q(s.id)}, ${q(s.item)}, ${s.oneIn}, ${s.hours})`).join(',\n');
  const mVals = meta.map(([k, v]) => `  (${q(k)}, ${q(v)})`).join(',\n');
  const shortest = Math.min(...sources.map((s) => s.oneIn));
  const longest = Math.max(...sources.map((s) => s.oneIn));

  return `-- ════════════════════════════════════════════════════════════════════════
-- Hearthrise — THE SERVER HEARTHFIND CATALOGUE  (GENERATED — DO NOT EDIT)
--
-- ⚠⚠⚠ REVIEW ONLY — NOT AUTO-APPLIED. Applied by the Coordinator after the
--     Security GO, in apply order: THIS FILE, then 2026-09-08-hearthfind.sql
--     (which fails closed without these tables).
--
--   Generated by tools/gen-hearthfind.mjs from src/data/hearthfind.js +
--   src/data/items.js, with one_in and expected_hours DERIVED by
--   src/core/hearthfind.js deriveOneIn — the same function the engine rolls
--   from. Any hand edit is reverted by the next generation and FAILS
--   \`node tools/gen-hearthfind.mjs --check\`.
--
--   hearthfind digest: ${digest}
--   ${nI} trophies · ${nS} sources · odds 1 in ${shortest} … 1 in ${longest}
--   band: EXPECTED HOURS ${HEARTHFIND_HOURS_MIN}–${HEARTHFIND_HOURS_MAX} at the source
--
-- Read by hr_apply's hearthfind arm to re-derive the trophy, the source, the
-- odds and the cosmetic unlocks under the character lock. Numbers and ids only;
-- no client value crosses. Idempotent: delete+insert inside the transaction.
-- ════════════════════════════════════════════════════════════════════════

do $$
begin
  if to_regclass('public.hr_items') is null then
    raise exception 'hr_items is absent — apply 2026-08-11-catalogue.generated.sql first';
  end if;
end $$;

-- ── hr_hearthfind_items: the trophy allowlist + the title each one unlocks ──
create table if not exists public.hr_hearthfind_items (
  item_id text primary key,
  name    text not null
);
-- Additive on a database that already holds the pre-ruling shape.
alter table public.hr_hearthfind_items add column if not exists title_code text;
alter table public.hr_hearthfind_items add column if not exists title_name text;

-- ── hr_hearthfind_meta: the set name, the set title, the plinth code ───────
-- Generated from HEARTHFIND_SET_NAME / HEARTHFIND_SET_TITLE / HEARTHFIND_PLINTH
-- so hr_apply reads the cosmetic codes from the catalogue instead of carrying
-- hand-typed string literals in its body (the data double-copy rule).
create table if not exists public.hr_hearthfind_meta (
  key   text primary key,
  value text not null
);

-- ── hr_hearthfind_sources: one row per source, carrying the odds ───────────
-- ⚠ THE CHECK IS THE LAST LINE OF DEFENCE ON THE BAND, and it is stated in the
--   unit the Designer ruled in: EXPECTED HOURS. The generator refuses an
--   out-of-band row and src/core/hearthfind.js throws on one, but both of those
--   are JavaScript. This constraint is Postgres refusing to STORE the number,
--   so even a hand-typed INSERT by an operator cannot make a find common —
--   nor, at the 1-in-420,000 end, make one unreachable.
create table if not exists public.hr_hearthfind_sources (
  source_kind text   not null check (source_kind in ('monster','node')),
  source_id   text   not null,
  item_id     text   not null references public.hr_hearthfind_items(item_id) on delete cascade,
  one_in      bigint not null check (one_in > 0),
  primary key (source_kind, source_id)
);
alter table public.hr_hearthfind_sources add column if not exists expected_hours numeric;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'hr_hearthfind_sources_hours_band') then
    alter table public.hr_hearthfind_sources
      add constraint hr_hearthfind_sources_hours_band
      check (expected_hours is not null
             and expected_hours >= ${HEARTHFIND_HOURS_MIN} and expected_hours <= ${HEARTHFIND_HOURS_MAX});
  end if;
end $$;

-- Engine-only reads, exactly like the dungeon catalogue. RLS on, and every
-- grant revoked — INCLUDING service_role, which bypasses RLS: a leaked service
-- key must not be able to retune the rarest odds in the game.
alter table public.hr_hearthfind_items   enable row level security;
alter table public.hr_hearthfind_sources enable row level security;
alter table public.hr_hearthfind_meta    enable row level security;
do $$
begin
  revoke all on public.hr_hearthfind_items   from public, anon, authenticated, service_role;
  revoke all on public.hr_hearthfind_sources from public, anon, authenticated, service_role;
  revoke all on public.hr_hearthfind_meta    from public, anon, authenticated, service_role;
end $$;

delete from public.hr_hearthfind_sources;
delete from public.hr_hearthfind_items;
delete from public.hr_hearthfind_meta;
insert into public.hr_hearthfind_items (item_id, name, title_code, title_name) values
${iVals};
insert into public.hr_hearthfind_meta (key, value) values
${mVals};
insert into public.hr_hearthfind_sources (source_kind, source_id, item_id, one_in, expected_hours) values
${sVals};

-- ── Self-verification ──────────────────────────────────────────────────────
do $$
declare v_i int; v_s int; v_bad int; v_lo numeric; v_hi numeric;
begin
  select count(*) into v_i from public.hr_hearthfind_items;
  if v_i <> ${nI} then raise exception 'hr_hearthfind_items has % rows, expected ${nI}', v_i; end if;
  select count(*) into v_s from public.hr_hearthfind_sources;
  if v_s <> ${nS} then raise exception 'hr_hearthfind_sources has % rows, expected ${nS}', v_s; end if;
  if (select count(*) from public.hr_hearthfind_meta) <> ${meta.length} then
    raise exception 'hr_hearthfind_meta has the wrong row count';
  end if;

  -- (a) THE BAND, IN HOURS, asserted against the stored rows and not merely
  --     constrained. This is the ruling's clamp: every source must sit between
  --     ${HEARTHFIND_HOURS_MIN} and ${HEARTHFIND_HOURS_MAX} expected hours at
  --     its own action rate — never a per-roll number, which says nothing
  --     comparable across a 12x spread of roll rates.
  select min(expected_hours), max(expected_hours) into v_lo, v_hi from public.hr_hearthfind_sources;
  if v_lo < ${HEARTHFIND_HOURS_MIN} or v_hi > ${HEARTHFIND_HOURS_MAX} then
    raise exception 'hearthfind hours span % .. % - outside the ${HEARTHFIND_HOURS_MIN}-${HEARTHFIND_HOURS_MAX} band', v_lo, v_hi;
  end if;
  select count(*) into v_bad from public.hr_hearthfind_sources where one_in <= 0 or expected_hours is null;
  if v_bad > 0 then raise exception '% hearthfind sources have no usable odds', v_bad; end if;

  -- (b) Every trophy is a real, untradeable, worthless-to-a-vendor item in the
  --     MAIN catalogue, and unlocks exactly one title.
  select count(*) into v_bad from public.hr_hearthfind_items h
   where not exists (select 1 from public.hr_items i where i.item_id = h.item_id);
  if v_bad > 0 then raise exception '% hearthfind trophies are not in hr_items', v_bad; end if;
  select count(*) into v_bad from public.hr_hearthfind_items h
    join public.hr_items i on i.item_id = h.item_id
   where i.tradeable or i.value <> 0;
  if v_bad > 0 then
    raise exception '% hearthfind trophies are tradeable or vendorable — a find would mint gold or reach the market', v_bad;
  end if;
  select count(*) into v_bad from public.hr_hearthfind_items
   where title_code is null or title_name is null;
  if v_bad > 0 then raise exception '% hearthfind trophies unlock no title', v_bad; end if;
  select count(*) into v_bad from (
    select title_code from public.hr_hearthfind_items group by title_code having count(*) > 1) x;
  if v_bad > 0 then raise exception 'two hearthfind trophies share a title code'; end if;

  -- (c) A trophy no source pays is exactly a HELD one (the bench cut, 09-crafting.md 4.18 call 2: ${heldSql}). It stays in
  --     hr_hearthfind_items, where hr_apply counts the full set and walls the items delta; hr_apply pays only a pair of
  --     hr_hearthfind_sources, so a held trophy is unpayable by its join, and a source lost by accident is refused here.
  select count(*) into v_bad from (
    (select h.item_id from public.hr_hearthfind_items h
      where not exists (select 1 from public.hr_hearthfind_sources s where s.item_id = h.item_id)
     except select unnest(${heldArr}))
    union all
    (select unnest(${heldArr})
     except select h.item_id from public.hr_hearthfind_items h
      where not exists (select 1 from public.hr_hearthfind_sources s where s.item_id = h.item_id))) x;
  if v_bad > 0 then raise exception '% hearthfind trophies are sourceless and not held, or held and not sourceless', v_bad; end if;
  -- (c2) The full set is every trophy, held ones included (the Wonderkeeper count is hr_hearthfind_items' own).
  if (select count(*) from public.hr_hearthfind_items) <> ${nI} then
    raise exception 'the full set counts % trophies, the data has ${nI}', (select count(*) from public.hr_hearthfind_items); end if;

  -- (d) No client write policy, and no client grant of any kind — service_role
  --     INCLUDED (it bypasses RLS, so a leaked key is a retune of the odds).
  select count(*) into v_bad from pg_policies
   where schemaname = 'public'
     and tablename in ('hr_hearthfind_items','hr_hearthfind_sources','hr_hearthfind_meta');
  if v_bad > 0 then raise exception '% policies on the hearthfind catalogue — it is engine-only', v_bad; end if;
  select count(*) into v_bad from information_schema.role_table_grants
   where table_schema = 'public'
     and table_name in ('hr_hearthfind_items','hr_hearthfind_sources','hr_hearthfind_meta')
     and grantee in ('anon','authenticated','service_role','PUBLIC');
  if v_bad > 0 then raise exception '% client grants on the hearthfind catalogue', v_bad; end if;
end $$;
`;
}

/* THE CHECK'S VERDICT, one pure function so --selftest grades the code --check runs. */
export function isStale(have, wanted) {
  return have.replace(/\r\n/g, '\n') !== wanted.replace(/\r\n/g, '\n');
}

/* the file with the guard that keeps a whole list from erasing another branch's rows */
export const render = () => guardLists(renderRaw(), basename(OUT));

/* --selftest (2026-11-13, audit lane/a-audit-guards): each mutant is a hand edit of the COMMITTED
   catalogue — the clamp hr_apply reads — derived from its own rows rather than a typed id, so a data
   change cannot strand an anchor. Each must make --check's verdict STALE; the CRLF control must not. */
function selftest(have, wanted) {
  const N = have.replace(/\r\n/g, '\n');
  const srcAt = N.indexOf('insert into public.hr_hearthfind_sources');
  const firstRow = srcAt < 0 ? null : N.slice(N.indexOf('\n', srcAt) + 1, N.indexOf('\n', N.indexOf('\n', srcAt) + 1));
  const oneIn = firstRow && /, (\d+), [\d.]+\)[,;]$/.exec(firstRow);
  const mutants = [
    ['odds_widened_tenfold', oneIn && N.replace(firstRow, firstRow.replace(`, ${oneIn[1]}, `, `, ${Math.max(1, Math.floor(oneIn[1] / 10))}, `))],
    ['source_row_dropped', firstRow && N.replace(firstRow + '\n', '')],
    ['band_widened_in_the_check', N.includes('expected_hours <= 400') && N.replace('expected_hours <= 400', 'expected_hours <= 4000')],
    ['file_emptied', ''],
  ];
  let bad = 0;
  if (isStale(have, wanted)) { bad++; console.log('  ✗ CONTROL: the committed catalogue is already stale — the mutants prove nothing'); }
  else console.log('  ✓ CONTROL: the committed catalogue matches src/data/hearthfind.js');
  if (isStale(N.replace(/\n/g, '\r\n'), wanted)) { bad++; console.log('  ✗ CRLF-only control read STALE — a checkout line ending would redden CI'); }
  else console.log('  ✓ CRLF-only control stays fresh');
  for (const [id, text] of mutants) {
    if (typeof text !== 'string' || (id !== 'file_emptied' && text === N)) { bad++; console.log(`  ✗ ${id}: anchor not found — fix the anchor, never the check`); continue; }
    const caught = isStale(text, wanted);
    if (!caught) bad++;
    console.log(`  ${caught ? '✓' : '✗'} ${id} ${caught ? 'caught' : 'SLIPPED'}`);
  }
  console.log(bad ? `gen-hearthfind --selftest: ${bad} failure(s)` : `gen-hearthfind --selftest: all ${mutants.length} mutants caught, both controls green`);
  return bad ? 1 : 0;
}

const wanted = render();
if (process.argv.includes('--selftest')) {
  process.exit(selftest(await readFile(OUT, 'utf8').catch(() => ''), wanted));
}
if (process.argv.includes('--check')) {
  const have = await readFile(OUT, 'utf8').catch(() => '');
  if (isStale(have, wanted)) {
    console.error('gen-hearthfind --check FAILED: ' + OUT.split(/[\/]/).pop() + ' '
      + 'is stale. Run: node tools/gen-hearthfind.mjs');
    process.exit(1);
  }
  console.log(`gen-hearthfind --check: catalogue matches src/data/hearthfind.js`);
} else {
  await writeFile(OUT, wanted);
  console.log(`wrote ${OUT}`);
}
