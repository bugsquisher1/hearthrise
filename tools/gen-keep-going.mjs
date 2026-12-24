#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/gen-keep-going.mjs — GENERATE THE SERVER'S COPY OF KEEP GOING AND OF THE ROAD THE HUNTS LIST RECOMMENDS FROM
// (lane/keep-going, backend-architect, 2026-12-08; Tyler 2026-12-07 KEEP GOING SWITCH).
//
// Keep going sends a company back out with no press, to the ground the end card's own forward press names: the Hunts list's
// recommendation off the ground it left (src/shell/hunt-list.js recommendation, nextGroundFrom, adviceLevel). Postgres runs that pick
// itself (1186-keep-going.sql hr_road_pick / hr_keep_going_ground), so it needs the rows and the constants the pick reads, from their one
// source, never typed twice:
//   hr_keep_going_ends   src/data/keep-going.js KEEP_GOING.ends (follows false) and .follows (true)
//   hr_keep_going_rule   KEEP_GOING.minHuntMin (as ms), and hunt-list.js TIE_PM, MOVE_ON_PM, NEXT_BAND_PM, NEAR_LEVEL_S
//   hr_road_grounds      hunt-list.js huntRows(): hunt, its order, name, the band every screen shows (shownBand), endsAt. No party or
//                        solo_from column: one kind of hunt, the company's four (Tyler 2026-12-12; 1219-one-hunt-road-pick.sql dropped
//                        them and the pick's size). A staged hunt is not a row
// tests/keep-going.mjs KG-PICK plays the SQL pick against hunt-list.js on the same inputs; this file's --check holds the rows.
//
//   Regenerate:  node tools/gen-keep-going.mjs
//   Verify:      node tools/gen-keep-going.mjs --check     (exit 1 on drift)
//   Selftest:    node tools/gen-keep-going.mjs --selftest  (every refusal bites)
//
// mutant-anchors: none — the selftest plants into rows it builds itself
// REFUSES (throws, nothing written): keep-going.js validateKeepGoing's problems, a road row with no band or a band upside down, a road
// with no row, and a constant that is not a whole number.
// ════════════════════════════════════════════════════════════════════════
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { isMain } from '../tests/_is-main.mjs';
import { KEEP_GOING, validateKeepGoing } from '../src/data/keep-going.js';
import { huntRows, TIE_PM, MOVE_ON_PM, NEXT_BAND_PM, NEAR_LEVEL_S } from '../src/shell/hunt-list.js';
import { guardLists } from './lib/whole-list.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
/* Once this file is APPLIED it is history: a changed row moves OUT_NAME to a forward file, like every generated catalogue. */
/* 1221-keep-going-one-hunt-catalogue is APPLIED history; 1257-new-grounds-keep-going-catalogue (lane/v0312-grounds, 2026-12-14): Bellstone Cut and the Ford's re-cut
   (re-derived on v0.3.11 from claude/project-thread-iyvgdp's 1250). */
/* 1282-two-grounds-keep-going-catalogue is APPLIED history; 1298-six-grounds-keep-going-catalogue (v0.3.20, 2026-12-17): the Tanyards, the Lime Kilns, Sallow Moss, the Cobalt Delvings, the Charwood and Gallowgate open. */
/* 1298-six-grounds-keep-going-catalogue is APPLIED history (v0.3.20); 1334-bellstone-keep-going-catalogue (lane/levels-19-31, 2026-12-17, v0.3.21): Bellstone Cut opens. */
/* THE EARLY GROUND LEVELS (owner 2026-12-22): 1334-bellstone-keep-going-catalogue.generated.sql is history; the road order whole: Cellar, Sewer, Thicket, Wickstead. */
export const OUT_NAME = '1903-open-quickthorn-maze-keep-going-catalogue.generated.sql';
const OUT = join(ROOT, 'supabase', 'migrations', OUT_NAME);
const HUNT = /^[a-z0-9_]{1,64}$/;

/** The catalogue's rows, or a throw naming every problem. Pure. */
export function catalogueRows({ keep = KEEP_GOING, rows = huntRows(), pick = { tiePm: TIE_PM, moveOnPm: MOVE_ON_PM, nextBandPm: NEXT_BAND_PM, nearLevelS: NEAR_LEVEL_S } } = {}) {
  const problems = [...validateKeepGoing(keep)];
  if (!rows.length) problems.push('the road has no row');
  const seen = new Set();
  rows.forEach((r) => {
    if (!HUNT.test(String(r.hunt))) problems.push('a road row has no hunt id: ' + JSON.stringify(r.hunt));
    if (seen.has(r.hunt)) problems.push(r.hunt + ' is on the road twice');
    seen.add(r.hunt);
    if (!Array.isArray(r.band) || r.band.length !== 2 || !r.band.every(Number.isInteger) || r.band[0] > r.band[1]) problems.push(r.hunt + ' has no band ' + JSON.stringify(r.band));
    if (r.endsAt !== null && !Number.isInteger(r.endsAt)) problems.push(r.hunt + ' endsAt is ' + r.endsAt);
    if (typeof r.name !== 'string' || !r.name.trim()) problems.push(r.hunt + ' has no name');
  });
  for (const [k, v] of Object.entries(pick)) if (!Number.isInteger(v) || v < 0) problems.push('the pick constant ' + k + ' is ' + v);
  if (problems.length) throw new Error('gen-keep-going: ' + problems.join('; '));
  return {
    ends: [...keep.ends.map((r) => ({ reason: r, follows: false })), ...keep.follows.map((r) => ({ reason: r, follows: true }))],
    minHuntMs: keep.minHuntMin * 60000, pick,
    road: rows.map((r, ord) => ({ hunt: r.hunt, ord, name: r.name, lo: r.band[0], hi: r.band[1], endsAt: r.endsAt })),
  };
}

const lit = (s) => (s === null || s === undefined ? 'null' : "'" + String(s).replace(/'/g, "''") + "'");
const int = (n) => (n === null || n === undefined ? 'null' : String(n));

export function build(...a) { return guardLists(buildRaw(...a), OUT_NAME); }
function buildRaw(input) {
  const r = catalogueRows(input);
  const ends = r.ends.map((e) => `  (${lit(e.reason)}, ${e.follows})`).join(',\n');
  const road = r.road.map((g) => `  (${lit(g.hunt)}, ${g.ord}, ${lit(g.name)}, ${g.lo}, ${g.hi}, ${int(g.endsAt)})`).join(',\n');
  return `-- ════════════════════════════════════════════════════════════════════════
-- ${OUT_NAME} — KEEP GOING: THE ENDS IT CARRIES ON AFTER, ITS FLOOR, AND THE ROAD THE HUNTS LIST RECOMMENDS FROM.
-- Generated by tools/gen-keep-going.mjs from src/data/keep-going.js and src/shell/hunt-list.js (huntRows, TIE_PM, MOVE_ON_PM,
-- NEXT_BAND_PM, NEAR_LEVEL_S). Any hand edit FAILS \`node tools/gen-keep-going.mjs --check\`.
-- STATUS: supabase/migration-notes/${OUT_NAME}.json (STAGED until the Coordinator applies it).
-- No function, no player row, no client grant. ORDER: the forward file after applied 1185, 1186-keep-going.sql (reads these rows; its §0
-- refuses without them) and 1219-one-hunt-road-pick.sql (dropped the road's party columns). Rows are UPSERTED and the rest deleted (nothing points at them): a second apply is byte-identical.
-- ════════════════════════════════════════════════════════════════════════
create table if not exists public.hr_keep_going_ends (
  reason  text primary key check (reason ~ '^[a-z_]{1,32}$'),
  follows boolean not null
);
create table if not exists public.hr_keep_going_rule (
  id           boolean primary key default true check (id),
  min_hunt_ms  bigint not null check (min_hunt_ms between 60000 and 7200000),
  tie_pm       int    not null check (tie_pm >= 0),
  move_on_pm   int    not null check (move_on_pm >= 0),
  next_band_pm int    not null check (next_band_pm >= 0),
  near_level_s int    not null check (near_level_s >= 0)
);
create table if not exists public.hr_road_grounds (
  hunt_id   text primary key check (hunt_id ~ '^[a-z0-9_]{1,64}$'),
  ord       int  not null unique,
  name      text not null,
  band_lo   int  not null,
  band_hi   int  not null check (band_hi >= band_lo),
  ends_at   int
);
do $$
declare t text;
begin
  foreach t in array array['hr_keep_going_ends', 'hr_keep_going_rule', 'hr_road_grounds'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from public, anon, authenticated, service_role', t);
  end loop;
end $$;
comment on table public.hr_keep_going_ends is '${OUT_NAME}: the automatic ends Keep going carries on after (follows false) and the party end that goes out beside one of them (follows true); src/data/keep-going.js.';
comment on table public.hr_keep_going_rule is '${OUT_NAME}: the shortest hunt that goes out again to the same ground, and the Hunts list''s pick constants (src/shell/hunt-list.js TIE_PM, MOVE_ON_PM, NEXT_BAND_PM, NEAR_LEVEL_S).';
comment on table public.hr_road_grounds is '${OUT_NAME}: the grounds the Hunts list recommends from, in its order (src/shell/hunt-list.js huntRows): the band every screen shows, the exit Level. One kind of hunt (the company''s four): no party or solo column.';

-- the road's order is unique: park every kept row past the end first, so a reorder never collides with itself
update public.hr_road_grounds set ord = ord + 100000 where ord < 100000;
insert into public.hr_keep_going_ends (reason, follows) values
${ends}
on conflict (reason) do update set follows = excluded.follows;
delete from public.hr_keep_going_ends where reason <> all (array[${r.ends.map((e) => lit(e.reason)).join(', ')}]::text[]);
insert into public.hr_keep_going_rule (id, min_hunt_ms, tie_pm, move_on_pm, next_band_pm, near_level_s) values
  (true, ${r.minHuntMs}, ${r.pick.tiePm}, ${r.pick.moveOnPm}, ${r.pick.nextBandPm}, ${r.pick.nearLevelS})
on conflict (id) do update set min_hunt_ms = excluded.min_hunt_ms, tie_pm = excluded.tie_pm, move_on_pm = excluded.move_on_pm,
  next_band_pm = excluded.next_band_pm, near_level_s = excluded.near_level_s;
delete from public.hr_road_grounds where hunt_id <> all (array[${r.road.map((g) => lit(g.hunt)).join(', ')}]::text[]);
insert into public.hr_road_grounds (hunt_id, ord, name, band_lo, band_hi, ends_at) values
${road}
on conflict (hunt_id) do update set ord = excluded.ord, name = excluded.name, band_lo = excluded.band_lo, band_hi = excluded.band_hi,
  ends_at = excluded.ends_at;

do $$
declare t text; v_role text;
begin
  if (select count(*) from public.hr_keep_going_ends) <> ${r.ends.length} or (select count(*) from public.hr_road_grounds) <> ${r.road.length} then
    raise exception 'keep-going-catalogue: the rows are not the data''s (${r.ends.length} ends, ${r.road.length} grounds)'; end if;
  if exists (select 1 from public.hr_keep_going_ends where reason in ('died', 'stamina', 'hours', 'gold_out', 'left', 'changed', 'server')) then
    raise exception 'keep-going-catalogue: an end it may never carry on after is listed'; end if;
  if exists (select 1 from public.hr_keep_going_ends e where not exists (select 1 from public.hr_hunt_end_reasons r where r.reason = e.reason and r.resumes)) then
    raise exception 'keep-going-catalogue: a listed end is no automatic end of hr_hunt_end_reasons'; end if;
  if exists (select 1 from public.hr_road_grounds g where not exists (select 1 from public.hr_hunt_grounds h where h.hunt_id = g.hunt_id)) then
    raise exception 'keep-going-catalogue: a road ground is no hunt ground of the server''s'; end if;
  foreach t in array array['hr_keep_going_ends', 'hr_keep_going_rule', 'hr_road_grounds'] loop
    if exists (select 1 from pg_policies where schemaname = 'public' and tablename = t) then
      raise exception 'keep-going-catalogue: a policy opens % to a client', t; end if;
    foreach v_role in array array['anon', 'authenticated'] loop
      if has_table_privilege(v_role, 'public.' || t, 'select') or has_table_privilege(v_role, 'public.' || t, 'insert,update,delete') then
        raise exception 'keep-going-catalogue: % holds a grant on %', v_role, t; end if;
    end loop;
  end loop;
end $$;
`;
}

/** The refusals, each planted into rows built here; the names of the ones that did not bite. Pure. */
export function selftestMisses() {
  const base = huntRows();
  const cases = [
    ['an end that may never keep going', { keep: { ...KEEP_GOING, ends: [...KEEP_GOING.ends, 'stamina'] } }, /may never keep going/],
    ['a reason that is no end', { keep: { ...KEEP_GOING, ends: [...KEEP_GOING.ends, 'nap'] } }, /no END_ORDER reason/],
    ['a hand end that resumes nothing', { keep: { ...KEEP_GOING, follows: ['left'] } }, /not an automatic end|may never/],
    ['a floor of no minutes', { keep: { ...KEEP_GOING, minHuntMin: 0 } }, /minHuntMin/],
    ['a band upside down', { rows: base.map((r, i) => (i ? r : { ...r, band: [9, 2] })) }, /has no band/],
    ['a ground twice', { rows: [...base, base[0]] }, /on the road twice/],
    ['no road', { rows: [] }, /no row/],
    ['a pick constant that is no number', { pick: { tiePm: TIE_PM, moveOnPm: 1.1, nextBandPm: NEXT_BAND_PM, nearLevelS: NEAR_LEVEL_S } }, /pick constant/],
  ];
  const miss = [];
  for (const [name, input, want] of cases) {
    let said = null;
    try { build(input); } catch (e) { said = String(e.message); }
    if (!(said && want.test(said))) miss.push(name + ': ' + (said || 'built'));
  }
  return miss;
}

async function main() {
  if (process.argv.includes('--selftest')) {
    try { catalogueRows(); } catch (e) { console.error('gen-keep-going --selftest: the tree is not clean: ' + e.message); process.exit(2); }
    const miss = selftestMisses();
    for (const m of miss) console.error('MISS  ' + m);
    console.log(miss.length ? `gen-keep-going --selftest: ${miss.length} refusal(s) did not bite` : 'gen-keep-going --selftest: every refusal bites');
    process.exit(miss.length ? 1 : 0);
  }
  if (process.argv.includes('--check')) {
    const was = await readFile(OUT, 'utf8').catch(() => '');
    if (was.replace(/\r/g, '') !== build()) { console.error(`gen-keep-going --check: ${OUT_NAME} is stale; run node tools/gen-keep-going.mjs`); process.exit(1); }
    console.log('gen-keep-going --check: OK');
    return;
  }
  await writeFile(OUT, build());
  console.log('wrote ' + OUT_NAME);
}

if (isMain(import.meta.url)) main().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(1); });
