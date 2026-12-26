#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/gen-gold-estimate.mjs — GENERATE THE SERVER'S ANSWER TO "WHAT DOES AN HOUR HERE PAY THIS COMPANY" (the designer, lane/qa12-advice, 2026-12-03;
//   docs/design/redesign/12-targets.md 22.5; the Hunts window's line since lane/gold-per-hour, 2026-11-22).
//
// src/core/gold-estimate.js is the one rule and src/data/ground-pay.js its measured rows. This writes OUT_NAME whole:
//   hr_ground_pay_rows(hunt, shape)                          internal, the rows inline (no table)
//   hr_ground_pay(hunt, size, role, level, open, own)        internal, the twin of gold-estimate.js payPm and of estimate's pay: both hours off one read of the rows
//   hr_gold_estimate_view(user, slot)                        the `gold_estimate` section, restated: { level, grounds: { <hunt>: { open, pay, xp, gold, cost } } }
// with a self-check pinning the twin to the JS, executing the section on a probe hero, and comparing its opening step with hr_danger_freeze's.
// hr_gold_estimate(hunt, risk, level) (1060, the wage times a Risk and a veteran four's ground) has no reader left and is dropped.
//
// A ground opens, or a row is measured again -> --check is red until this is re-run.
// THE FORWARD-FILE RULE: OUT_NAME is regenerated in place only while its sidecar says STAGED; once applied, new rows are a new sequence file.
//
//   node tools/gen-gold-estimate.mjs            write OUT_NAME
//   node tools/gen-gold-estimate.mjs --check    exit 1 if OUT_NAME is not what it would write
//   node tools/gen-gold-estimate.mjs --selftest every refusal bites
//
// mutant-anchors: none — --selftest plants defects in an in-memory copy of the data; no tracked file is patched
//
// REFUSES (throws, nothing written): a ground id or a shape that is not a lower-case word, an open scale ground with no row or with a shape missing, a row that
// is not eight whole numbers (an own bar's seven), Levels that do not climb or start under the ground's floor, a hold under the ground's floor step, a permille outside
// [-1000, 4000], and a ground that is not on the scale.
// ════════════════════════════════════════════════════════════════════════
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { isMain } from '../tests/_is-main.mjs';
import { sourceQuery } from './lib/version-stamp.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
/* 1212 (lane/party-pay) is staged history; lane/pay-bands-v039's coin re-cut (12-targets 34) is this forward file */
/* 1227-wickstead-from-ten-ground-pay (claude/project-thread-2wizpg, 2026-12-12, v0.3.10): 1218 is APPLIED (v0.3.9); Wickstead's re-measured rows. */
/* 1240-ladder-fade-ground-pay (lane/ladder-10-30, 2026-12-13): the Thicket, the Sewer and Wickstead re-measured on their fade past the band; APPLIED history.
   1256-new-grounds-ground-pay (lane/v0312-grounds, 2026-12-14): the Ford re-cut 40-52 and the measured pay rows of Bellstone Cut, Hobb's Fell and the Saltings, on the
   fade (re-derived on v0.3.11 from claude/project-thread-iyvgdp's 1249). */
/* 1286-two-grounds-ground-pay is APPLIED history; 1303-six-grounds-ground-pay (v0.3.20, 2026-12-17): the Tanyards, the Lime Kilns, Sallow Moss, the Cobalt Delvings, the Charwood and Gallowgate open. */
/* 1303-six-grounds-ground-pay is APPLIED history (v0.3.20); 1337-bellstone-ground-pay (lane/levels-19-31, 2026-12-17, v0.3.21): Bellstone Cut opens. */
/* 1337-bellstone-ground-pay ships with v0.3.21; 1350-small-company-ground-pay (lane/small-company-pay, 2026-12-18, S-125): one to three heroes paid by their share
   of the four's pull, and the Warrens' first Levels (entrySteps); APPLIED history (2026-12-18). */
/* 1530-ground-supply-cost (claude/project-thread-w2po5k, 2026-12-22, S-155): the same rows; the section also says the store's bill an hour. */
/* 1603-climbing-hour (claude/project-thread-fshsik, 2026-12-22, S-194): 1530 ships in v0.3.37; the four early grounds re-measured, and `xp` counts the Levels climbed in the hour. */
/* 1608-ash-gardens-coin-estimate (systems audit item 19, 2026-12-22): the Ash Gardens' rows; ships after 1530. */
/* THE EARLY GROUND LEVELS (1642, owner 2026-12-22) are staged before it: the three grounds re-measured at their Levels and the gear-and-skill rule.
   Display and the Recommended tag only: no settle, purse or bound reads it. */
/* 1679-coin-by-depth-estimate (systems audit, 2026-12-23, S-222): 1608 ships with v0.3.38; every open ground whose coin moved with the Depth fix. */
/* 1996-full-party-start (claude/party-start, 2026-12-24): 1944's rows as they stand, the opening step read from 1995's hr_danger_opens. */
/* one pay rule (claude/project-thread-66k4qs, 2026-12-24): every ground's gold by one rule, and the four measured again. */
/* the drop past a ground's last Level, solved (2026-12-25): the rows past each band. */
export const OUT_NAME = '3011-past-last-level-gold-estimate.generated.sql';
const OUT = join(ROOT, 'supabase', 'migrations', OUT_NAME);
export const SHAPES = Object.freeze(['four', 'pair', 'tank', 'melee_dps', 'ranger', 'mage', 'healer']);

async function load(root) {
  const q = sourceQuery(root);
  const imp = (p) => import(pathToFileURL(join(root, p)).href + q);
  const [est, data, danger, hunts, xp] = await Promise.all([imp('src/core/gold-estimate.js'), imp('src/data/ground-pay.js'), imp('src/data/danger.js'), imp('src/data/hunts.js'), imp('src/core/xp.js')]);
  const onScale = Object.keys(danger.DANGER_GROUNDS);
  return { pay: data.GROUND_PAY, own: data.GROUND_PAY_OWN, onScale, open: onScale.filter((g) => hunts.HUNT_INDEX[g] && hunts.HUNT_INDEX[g].staged !== true),
    floorStep: Object.fromEntries(onScale.map((g) => [g, danger.openStepOf(danger.DANGER_GROUNDS[g])])),
    floorLevel: Object.fromEntries(onScale.map((g) => [g, hunts.HUNT_INDEX[g] ? hunts.HUNT_INDEX[g].band[0] : null])), payPm: est.payPm, estimate: est.estimate, levelXpIn: est.levelXpIn, late: danger.LATE, xpFor: xp.charXpForLevel };
}

const whole = (v) => Number.isSafeInteger(v);
/* gold-estimate.js PAST_HOLD: the pick's second hour is read there, so no measured hold may stand past it (the twin reads the hold's own column) */
const PAST_HOLD = 4000;

/** The resolved rows and pins, refused on a defect. */
export function rowsOf(d) {
  const problems = [], out = [];
  for (const g of d.open) if (!d.pay[g]) problems.push('the open ground ' + g + ' has no measured row (tools/balance-program/redesign/ground-pay.mjs)');
  for (const g of Object.keys(d.pay).sort()) {
    if (!/^[a-z0-9_]{1,64}$/.test(g)) { problems.push('ground ' + JSON.stringify(g) + ' is not a lower-case word'); continue; }
    if (!d.onScale.includes(g) || !whole(d.floorLevel[g])) { problems.push('ground ' + g + ' is not on the scale'); continue; }
    for (const s of Object.keys(d.pay[g])) if (!SHAPES.includes(s)) problems.push(g + ': no shape ' + JSON.stringify(s));
    for (const s of SHAPES) {
      const rows = d.pay[g][s], own = d.own[g] && d.own[g][s];
      if (!Array.isArray(rows) || !rows.length) { problems.push(g + ' ' + s + ' has no row'); continue; }
      if (!Array.isArray(own) || !own.length || own.some((o, i) => !Array.isArray(o) || o.length !== 7 || o.some((v) => !whole(v) || v < -2000 || v > 4000) || (i > 0 && o[0] <= own[i - 1][0]))) problems.push(g + ' ' + s + ': its own bar is not seven whole numbers a Level');
      rows.forEach((r, i) => {
        if (!Array.isArray(r) || r.length !== 8 || r.some((v) => !whole(v))) { problems.push(g + ' ' + s + ': a row is not eight whole numbers: ' + JSON.stringify(r)); return; }
        if (r[0] < d.floorLevel[g] || (i > 0 && r[0] <= rows[i - 1][0])) problems.push(g + ' ' + s + ': Levels do not climb from the floor at ' + r[0]);
        if (r[7] < d.floorStep[g]) problems.push(g + ' ' + s + ' holds step ' + r[7] + ', under its floor ' + d.floorStep[g]);
        if (r[7] > PAST_HOLD) problems.push(g + ' ' + s + ' holds step ' + r[7] + ', past the step the pick reads its hold at (' + PAST_HOLD + ')');
        if (r.slice(1, 7).some((v) => v < -1000 || v > 4000)) problems.push(g + ' ' + s + ': a pay outside [-1000, 4000] permille: ' + JSON.stringify(r));
      });
      out.push({ hunt: g, shape: s, own: (own || []).flat(), flat: [d.floorLevel[g], d.floorStep[g], ...rows.flat()], levels: rows.map((r) => r[0]), hold: rows.map((r) => r[7]) });
    }
  }
  if (!out.length) problems.push('no ground is measured');
  if (problems.length) throw new Error('gen-gold-estimate: ' + problems.join('; '));
  const pins = [], wantOf = (hunt, c) => { const p = d.payPm(hunt, c); return p ? [p.xp, p.gold, p.net, p.sure ? 1 : 0, d.estimate(hunt, c).pay, p.costSure ? 1 : 0] : null; };
  for (const r of out) {
    const lo = r.flat[0], first = r.levels[0], last = r.levels[r.levels.length - 1], mid = Math.floor((first + last) / 2);
    for (const [L, open] of [[lo - 1, 0], [lo, r.flat[1]], [mid, r.hold[0] - 7], [last, 4000], [last + 1, 4000]]) if (L >= 1) {
      const c = r.shape === 'four' ? { size: 4, role: null, own: open > 3999 ? 3 : 0 } : r.shape === 'pair' ? { size: 2, role: null, own: 1 } : { size: 1, role: r.shape, own: open > 3999 ? 1 : 0 };
      pins.push({ hunt: r.hunt, ...c, L, open, want: wantOf(r.hunt, { ...c, level: L, open }) });
    }
    if (r.shape === 'pair') { const c = { size: 3, role: null, own: 2 }; pins.push({ hunt: r.hunt, ...c, L: mid, open: r.hold[0] - 7, want: wantOf(r.hunt, { ...c, level: mid, open: r.hold[0] - 7 }) }); }
  }
  /* the climb: from the start and the middle of a Level, an hour inside it and hours through several */
  const climbs = [1, 5, 6, 8, 10, 16, 40, 60, 100].flatMap((L) => { const a = d.xpFor(L), m = a + Math.floor((d.xpFor(L + 1) - a) / 2); return [[a, 700], [m, 900], [m, 1500]]; }).map(([xp, pm]) => ({ xp, pm, want: d.levelXpIn(xp, pm) }));
  return { rows: out, pins, climbs, late: d.late, grounds: [...new Set(out.map((r) => r.hunt))] };
}

/* what a later Level keeps of a kill's Level XP: the twin of danger.js lateXpOf */
const lateSql = (late, level) => `(1 - ${1000 - late.xpPm} * greatest(0, least(${late.to - late.from}, ${level} - ${late.from})) / ${1000 * (late.to - late.from)}.0)`;

export function buildSql(r) {
  const rowCase = r.rows.flatMap((x) => [`    when '${x.hunt} ${x.shape}' then '{${x.flat.join(',')}}'::int[]`, `    when '${x.hunt} ${x.shape} own' then '{${x.own.join(',')}}'::int[]`]).join('\n');
  const pinValues = r.pins.map((p) => `    ('${p.hunt}', ${p.size}, ${p.role ? `'${p.role}'` : 'null'}, ${p.L}, ${p.open}, ${p.own}, ${p.want ? `'{${p.want.join(',')}}'` : 'null'}::int[])`).join(',\n');
  const climbValues = r.climbs.map((c) => `    (${c.xp}::bigint, ${c.pm}, ${c.want}::bigint)`).join(',\n');
  return `-- ════════════════════════════════════════════════════════════════════════
-- Hearthrise — WHAT AN HOUR OF A GROUND PAYS THIS COMPANY  (GENERATED — DO NOT EDIT)
--
--   Generated by tools/gen-gold-estimate.mjs from src/core/gold-estimate.js (payPm, estimate) and src/data/ground-pay.js (the measured rows).
--   Any hand edit FAILS \`node tools/gen-gold-estimate.mjs --check\`.
--
-- STATUS: supabase/migration-notes/${OUT_NAME}.json (STAGED until the Coordinator applies it).
-- WHAT (lane/qa12-advice, designer, 2026-12-03; docs/design/redesign/12-targets.md 22.5, RC-1 to RC-4): the Hunts window's Level XP and gold an hour, and
-- the number every recommendation picks by, for THIS company: its heroes, its lowest Level, the bar it plays, and the step the server would open its hunt at.
--   hr_ground_pay_rows(hunt, shape)                    internal: the measured rows (${r.grounds.length} grounds x ${SHAPES.length} shapes), flat: the floor Level, the floor step, then eight
--                                                      numbers a measured Level; <shape> own: seven a Level, what a recorded player's bar adds
--   hr_ground_pay(hunt, size, role, level, open, own)  internal, the twin of payPm and of estimate's pay: { xp, gold, net, sure, pay, costSure } permille of a reference hour, or
--                                                      null where nobody measured. Pinned at ${r.pins.length} values (§3)
--   hr_level_xp_in(xp, pm)                             internal, the twin of levelXpIn: the Level XP an hour at pm permille of the hours table pays from xp, each Level it
--                                                      climbs at its own rate (claude/project-thread-fshsik, 2026-12-22: a Level 6 four was told 100,000 and paid 63,000)
--   SECTION \`gold_estimate\` (hr_gold_estimate_view, RESTATED from 1060): { level, grounds: { <hunt>: { open, pay, xp, gold, cost } } }: the step the hunt would
--                                                      open at (hr_danger_freeze's own rule: the least over the seats), the pick's permille, and about
--                                                      the Level XP and the gold before supplies an hour a head, two figures, null on a
--                                                      bar of its own nobody could be sure of. null with no hero or no ground. cost (1530): about the
--                                                      supplies an hour a head, gold less net, left out where a bar of its own makes it anyone's guess
--   hr_gold_estimate(hunt, risk, level)                DROPPED (1060's; nothing reads it)
-- READERS: the client's src/session/gold-estimate-sections.js (the Hunts window, Next ground, Needs you, the coach), and hr_keep_going_ground (1219), which picks the next ground of a hunt with Keep going on. Nothing that moves value.
-- ORDER: its sequence name (1119 first, this forward file after 1189 and every Cellar lever), after 1060-gold-estimate-catalogue.generated.sql (the section it restates), 1061 (floor_step, hr_danger_hours_for), 1105 and
-- 1117-boss-room-risk.sql (hr_danger_freeze's start rule, executed here). Idempotent: functions restated, a second apply is byte-identical. No begin/commit.
-- EDGE: none. CLIENT: rides this release; before it applies the section has no \`xp\`, so the window draws no line and recommends nothing.
-- EXPLOIT SURFACE: none added. Internal functions revoked from every client role; the section reads the hero's own party's Levels, weapons, moves and
-- held steps and answers permille and rounded figures of them. No value moves, nothing a client typed reaches another player.
-- COST: per envelope, the party's seats (at most 5: a Level, a role and a set each), one pass of hr_danger_grounds and one array read a ground (a second, the own bar's,
-- on a ground its Level is measured on and only where a hero plays a bar of its own). Every function is plpgsql: PostgreSQL 17 re-plans a SET-clause SQL body on every call
-- (tests/settle-budget.mjs SB-3). No row written.
-- REVERSIBLE: re-apply 1944-weapon-abilities-gold-estimate.generated.sql, before anything 1995-full-party-start.sql made is dropped.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS ─────────────────────────────────────────────────────────
do $mig$
begin
  if to_regprocedure('public.hr_gold_estimate_view(uuid,integer)') is null or not exists (select 1 from public.hr_state_sections where key = 'gold_estimate' and fn = 'hr_gold_estimate_view') then
    raise exception 'PRECONDITION: the section first (1060-gold-estimate-catalogue.generated.sql)'; end if;
  if to_regprocedure('public.hr_wage(integer)') is null or to_regprocedure('public.hr_danger_hours_for(integer)') is null or to_regprocedure('public.hr_char_xp_for_level(integer)') is null
     or to_regprocedure('public.hr_level_of(uuid,integer)') is null or to_regprocedure('public.hr_hunt_role_of(uuid,integer)') is null
     or to_regprocedure('public.hr_hunt_party_of(uuid,integer)') is null or to_regprocedure('public.hr_hunt_active_set(uuid,integer)') is null then
    raise exception 'PRECONDITION: a helper this file calls is missing'; end if;
  if to_regclass('public.hr_hunt_role_rules') is null or to_regclass('public.hunt_density') is null or to_regclass('public.hunt_party_members') is null
     or not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'hr_danger_grounds' and column_name = 'floor_step') then
    raise exception 'PRECONDITION: a table this file reads is missing (hr_hunt_role_rules, hunt_density, hunt_party_members, hr_danger_grounds.floor_step: 1061)'; end if;
end $mig$;

-- ── §1 THE ROWS AND THE TWIN (internal) ──────────────────────────────────────
create or replace function public.hr_ground_pay_rows(p_hunt text, p_shape text)
returns int[] language plpgsql immutable parallel safe set search_path = public, pg_catalog as $fn$
begin
  -- GROUND PAY (${OUT_NAME}; src/data/ground-pay.js): [floor Level, floor step], then [Level, xp, gold, net from Depth 1, xp, gold, net from its own
  -- hold, the step that opens at] a measured Level; own: [Level, the six a recorded player''s bar adds] a Level. Permille of a reference hour (xp: the hours table's; gold: the wage's).
  return case p_hunt || ' ' || p_shape
${rowCase}
    end;
end $fn$;

create or replace function public.hr_ground_pay(p_hunt text, p_size int, p_role text, p_level int, p_open int, p_own int)
returns int[] language plpgsql immutable set search_path = public, pg_catalog as $fn$
declare
  v_shape text; v_shapes text[]; r int[]; o int[]; n int; i int; a int; b int; k int; d int; m int; c int; e int; w int; v int; v_span int; v_deep int; f int; g int; v_more int; v_own int; v_fs int[] := '{0,0,0}'; v_ms int[] := '{0,0,0}'; v_bill int := 1; v_sum int[] := '{0,0,0}'; v_hold int[] := '{0,0,0}'; v_sure int := 1;
begin
  -- GROUND PAY (${OUT_NAME}; src/core/gold-estimate.js payPm, and estimate's pay: the hour it opens at and the hour at its hold): the Level straight between two measured ones, the depth straight between a company that
  -- opens at the floor and one at its own hold, a bar of its own half way to the played one a hero, sure where that is within a quarter of both. Whole
  -- integers throughout, as the JS.
  v_shapes := case when p_size >= 4 then array['four'] when p_size = 3 then array['pair', 'four'] when p_size = 2 then array['pair'] else array[p_role] end;
  foreach v_shape in array v_shapes loop
    r := public.hr_ground_pay_rows(p_hunt, v_shape);
    if r is null or p_level < r[1] or p_level > r[array_length(r, 1) - 7] then return null; end if;
    n := (array_length(r, 1) - 2) / 8; i := 0;
    while i < n - 1 and r[2 + 8 * (i + 1) + 1] <= p_level loop i := i + 1; end loop;
    a := 2 + 8 * i; b := 2 + 8 * least(i + 1, n - 1);
    k := greatest(0, p_level - r[a + 1]); d := greatest(1, r[b + 1] - r[a + 1]);
    if p_own > 0 then
      o := public.hr_ground_pay_rows(p_hunt, v_shape || ' own');
      m := array_length(o, 1) / 7; i := 0;
      while i < m - 1 and o[7 * (i + 1) + 1] <= p_level loop i := i + 1; end loop;
      c := 7 * i; e := 7 * least(i + 1, m - 1);
      w := greatest(0, p_level - o[c + 1]); v := greatest(1, o[e + 1] - o[c + 1]);
    end if;
    v_span := greatest(1, r[a + 8] + (r[b + 8] - r[a + 8]) * k / d - r[2]);
    v_deep := least(v_span, greatest(0, p_open - r[2]));
    for j in 1..3 loop
      f := r[a + 1 + j] + (r[b + 1 + j] - r[a + 1 + j]) * k / d;
      g := r[a + 4 + j] + (r[b + 4 + j] - r[a + 4 + j]) * k / d;
      f := f + (g - f) * v_deep / v_span;
      v_more := 0; v_own := 0;
      if p_own > 0 then
        v_more := o[c + 1 + j] + (o[e + 1 + j] - o[c + 1 + j]) * w / v;
        v_own := o[c + 4 + j] + (o[e + 4 + j] - o[c + 4 + j]) * w / v;
        v_more := (v_more + (v_own - v_more) * v_deep / v_span) * p_own / p_size;
        v_own := v_own * p_own / p_size;
      end if;
      if j < 3 and not (5 * v_more <= 2 * f and -4 * v_more <= f) then v_sure := 0; end if;
      v_fs[j] := f; v_ms[j] := v_more;
      v_sum[j] := v_sum[j] + f + v_more / 2;
      v_hold[j] := v_hold[j] + g + v_own / 2;
    end loop;
    -- the store's bill and what is left after it, each asked on its own (gold-estimate.js nearBoth)
    if v_sure = 0 or 2 * abs(v_ms[3]) > least(abs(v_fs[3]), abs(v_fs[3] + v_ms[3]))
       or 2 * abs(v_ms[2] - v_ms[3]) > least(abs(v_fs[2] - v_fs[3]), abs(v_fs[2] - v_fs[3] + v_ms[2] - v_ms[3])) then v_bill := 0; end if;
  end loop;
  n := array_length(v_shapes, 1);
  return array[v_sum[1] / n, v_sum[2] / n, v_sum[3] / n, v_sure, (v_sum[1] / n + v_sum[3] / n + v_hold[1] / n + v_hold[3] / n) / 4, v_bill];
end $fn$;

-- Whole gold or XP to two significant figures, halves up (src/core/gold-estimate.js roundAbout).
create or replace function public.hr_round_about(p_n bigint)
returns bigint language plpgsql immutable set search_path = public, pg_catalog as $fn$
declare v_h bigint := 1;
begin
  if p_n < 100 then return greatest(0, p_n); end if;
  while p_n >= v_h * 100 loop v_h := v_h * 10; end loop;
  return (p_n + v_h / 2) / v_h * v_h;
end $fn$;

-- What an hour at p_pm permille of the hours table pays a hero from p_xp, climbing through its Levels (src/core/gold-estimate.js levelXpIn).
create or replace function public.hr_level_xp_in(p_xp bigint, p_pm int)
returns bigint language plpgsql stable set search_path = public, pg_catalog as $fn$
declare v_left numeric := p_pm / 1000.0; v_at bigint := p_xp; v_l int := public.hr_char_level(p_xp); v_from bigint; v_next bigint; v_hours numeric; v_rest numeric;
begin
  loop
    v_from := public.hr_char_xp_for_level(v_l); v_next := public.hr_char_xp_for_level(v_l + 1); v_hours := public.hr_danger_hours_for(v_l) / ${lateSql(r.late, 'v_l')};
    if v_hours is null then return null; end if;
    v_rest := v_hours * (v_next - v_at) / (v_next - v_from);
    if v_left <= v_rest then return floor(v_at - p_xp + v_left * (v_next - v_from) / v_hours + 0.000001); end if;
    v_left := v_left - v_rest; v_at := v_next; v_l := v_l + 1;
  end loop;
end $fn$;

-- ── §2 THE SECTION ───────────────────────────────────────────────────────────
create or replace function public.hr_gold_estimate_view(p_user uuid, p_slot int)
returns jsonb language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
declare v_pid uuid; v_lv int; v_low int; v_n int; v_own int; v_role text; v_xp bigint; v_rate numeric; v_rest numeric; v_wage bigint; v_out jsonb := '{}'::jsonb; g record; p int[];
begin
  -- THE SECTION \`gold_estimate\` (${OUT_NAME}; 12-targets 22.5): what an hour of each ground pays THIS company. Its heroes: the party's seats, or this one. Its
  -- Level: the lowest. Its bar: how many heroes play a move their role's given bar (hr_hunt_role_rules) does not hold. Its depth: the step hr_danger_freeze
  -- would open at with every seat in (1995 hr_danger_opens). The client computes nothing.
  select ps.level_xp into v_xp from public.player_state ps where ps.user_id = p_user and ps.slot = p_slot;
  if not found then return null; end if;
  v_xp := greatest(0, coalesce(v_xp, 0));
  v_pid := public.hr_hunt_party_of(p_user, p_slot);
  v_lv := greatest(1, coalesce(public.hr_level_of(p_user, p_slot), 1));
  v_role := public.hr_hunt_role_of(p_user, p_slot);
  select count(*), min(greatest(1, coalesce(public.hr_level_of(s.user_id, s.slot), 1))),
         count(*) filter (where exists (
           select 1 from public.player_action_sets a cross join lateral jsonb_array_elements(a.slots) e
            where a.user_id = s.user_id and a.slot = s.slot and a.preset = public.hr_hunt_active_set(s.user_id, s.slot) and e->'action'->>'type' = 'ability'
              and not exists (select 1 from public.hr_hunt_role_rules q where q.role = s.role and q.slot->'action'->>'id' = e->'action'->>'id')))
    into v_n, v_low, v_own
    from (select m.user_id, m.slot, public.hr_hunt_role_of(m.user_id, m.slot) as role from public.hunt_party_members m where m.party_id = v_pid
          union select p_user, p_slot, v_role) s;
  v_rate := (public.hr_char_xp_for_level(v_lv + 1) - public.hr_char_xp_for_level(v_lv))::numeric / (public.hr_danger_hours_for(v_lv) * 1000) * ${lateSql(r.late, 'v_lv')};
  -- the hours left in this Level: an hour that ends inside it is one rate, one that climbs past it walks the Levels (hr_level_xp_in)
  v_rest := (public.hr_char_xp_for_level(v_lv + 1) - v_xp) / (v_rate * 1000);
  v_wage := public.hr_wage(v_low);
  for g in
    select o.hunt_id, o.open from public.hr_danger_opens(p_user, p_slot, v_pid) o order by o.hunt_id
  loop
    p := public.hr_ground_pay(g.hunt_id, v_n, v_role, v_low, g.open, v_own);
    continue when p is null;
    v_out := v_out || jsonb_build_object(g.hunt_id, jsonb_build_object('open', g.open, 'pay', p[5],
      'xp', case when p[4] = 1 then public.hr_round_about(case when p[1] <= v_rest * 1000 then floor(v_rate * p[1])::bigint else public.hr_level_xp_in(v_xp, p[1]) end) end, 'gold', case when p[4] = 1 then public.hr_round_about(v_wage * p[2] / 1000) end)
      || case when p[6] = 1 then jsonb_build_object('cost', public.hr_round_about(v_wage * (p[2] - p[3]) / 1000)) else '{}'::jsonb end);
  end loop;
  return case when v_out = '{}'::jsonb then null else jsonb_build_object('level', v_lv, 'grounds', v_out) end;
end $fn$;
drop function if exists public.hr_gold_estimate(text, text, int);
do $mig$
declare v_sig text; v_role text;
begin
  foreach v_sig in array array['public.hr_ground_pay_rows(text,text)', 'public.hr_ground_pay(text,integer,text,integer,integer,integer)', 'public.hr_round_about(bigint)', 'public.hr_level_xp_in(bigint,integer)',
                               'public.hr_gold_estimate_view(uuid,integer)'] loop
    execute format('revoke execute on function %s from public, anon, authenticated, service_role', v_sig);
    foreach v_role in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke execute on function %s from %I', v_sig, v_role); end if;
    end loop;
  end loop;
end $mig$;
update public.hr_state_sections set note = '${OUT_NAME}: what an hour of each Danger scale ground pays this company, { level, grounds: { <hunt_id>: { open, pay, xp, gold, cost } } }'
 where key = 'gold_estimate';

-- ── §3 SELF-CHECK (CLAUDE.md §4) ──────────────────────────────────────────────
-- The twin answers the JS at every pin and null off the scale; no client role runs a function; the section, executed on a probe hero, opens every ground at
-- the step hr_danger_freeze does, reads its own company and nobody else's, and says nothing at a Level nobody measured. Every probe row rolled back.
do $mig$
declare v_r record; v_p int[]; v_f text; v_u constant uuid := '000000c0-0000-4000-a000-00000001f119'; v jsonb; v2 jsonb; v_g text; v_floor int; v_margin int; v_top int;
begin
  for v_r in select * from (values
${pinValues}) p(hunt, size, role, l, open, own, want) loop
    v_p := public.hr_ground_pay(v_r.hunt, v_r.size, v_r.role, v_r.l, v_r.open, v_r.own);
    if v_p is distinct from v_r.want then
      raise exception 'VERIFY(a): % for % (%) at Level % from step %, % own: % in SQL, % in src/core/gold-estimate.js', v_r.hunt, v_r.size, v_r.role, v_r.l, v_r.open, v_r.own, v_p, v_r.want; end if;
  end loop;
  if public.hr_ground_pay('the_burning_tower', 4, null, 60, 0, 0) is not null or public.hr_ground_pay('${r.rows[0].hunt}', 1, 'nobody', ${r.rows[0].levels[0]}, 0, 0) is not null then
    raise exception 'VERIFY(b): a pay off the scale or for no role'; end if;
  if public.hr_round_about(4886) <> 4900 or public.hr_round_about(640) <> 640 or public.hr_round_about(12345) <> 12000 or public.hr_round_about(99) <> 99 or public.hr_round_about(4850) <> 4900 then
    raise exception 'VERIFY(c): two figures read wrong'; end if;
  for v_r in select * from (values
${climbValues}) c(xp, pm, want) loop
    if abs(public.hr_level_xp_in(v_r.xp, v_r.pm) - v_r.want) > 1 then
      raise exception 'VERIFY(j): an hour at % permille from % XP pays % in SQL, % in src/core/gold-estimate.js', v_r.pm, v_r.xp, public.hr_level_xp_in(v_r.xp, v_r.pm), v_r.want; end if;
  end loop;
  if to_regprocedure('public.hr_gold_estimate(text,text,integer)') is not null then raise exception 'VERIFY(d): the old estimate still stands'; end if;
  foreach v_f in array array['public.hr_ground_pay_rows(text,text)', 'public.hr_ground_pay(text,integer,text,integer,integer,integer)', 'public.hr_round_about(bigint)', 'public.hr_level_xp_in(bigint,integer)', 'public.hr_gold_estimate_view(uuid,integer)'] loop
    if exists (select 1 from unnest(array['anon', 'authenticated']) g(r) where has_function_privilege(g.r, v_f, 'execute')) then raise exception 'VERIFY(e): a client role runs %', v_f; end if;
  end loop;
  begin
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    insert into auth.users (id) values (v_u) on conflict (id) do nothing;
    insert into public.profiles (id, display_name) values (v_u, 'Probe Pay') on conflict (id) do update set display_name = excluded.display_name;
    insert into public.hr_access_allowlist (user_id, note) values (v_u, '${OUT_NAME} probe') on conflict (user_id) do nothing;
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY(f): hr_create_character refused: %', v; end if;
    v_g := 'wickstead';
    select d.floor_step into v_floor from public.hr_danger_grounds d where d.hunt_id = v_g;
    select r.start_margin into v_margin from public.hr_danger_rules r where r.id;
    update public.player_state set level_xp = public.hr_char_xp_for_level(12) where user_id = v_u and slot = 0;
    v := public.hr_gold_estimate_view(v_u, 0);
    v_p := public.hr_ground_pay(v_g, 1, public.hr_hunt_role_of(v_u, 0), 12, v_floor, 0);
    if v_p is null or (v->>'level')::int is distinct from 12 or (v->'grounds'->v_g->>'open')::int is distinct from v_floor
       or (v->'grounds'->v_g->>'gold')::bigint is distinct from public.hr_round_about(public.hr_wage(12) * v_p[2] / 1000) or not (v->'grounds'->v_g->>'xp')::bigint > 0
       or (v->'grounds'->v_g->>'pay')::int is distinct from v_p[5]
       or v_p[6] <> 1 or (v->'grounds'->v_g->>'cost')::bigint is distinct from public.hr_round_about(public.hr_wage(12) * (v_p[2] - v_p[3]) / 1000) or v->'grounds' ? 'muster_barrows' then
      raise exception 'VERIFY(f): a new Level 12 hero reads % (the twin %)', v, v_p; end if;
    insert into public.hunt_density (user_id, slot, hunt_id, density, danger_held) values (v_u, 0, v_g, 0, v_floor + v_margin + 60)
      on conflict (user_id, slot, hunt_id) do update set danger_held = excluded.danger_held;
    v2 := public.hr_gold_estimate_view(v_u, 0);
    if (v2->'grounds'->v_g->>'open')::int is distinct from v_floor + 60 then raise exception 'VERIFY(g): a hold of % opens at % (margin %)', v_floor + v_margin + 60, v2->'grounds'->v_g->>'open', v_margin; end if;
    if not (v2->'grounds'->v_g->>'xp')::bigint >= (v->'grounds'->v_g->>'xp')::bigint then raise exception 'VERIFY(g): a deeper opening pays less: % then %', v->'grounds'->v_g, v2->'grounds'->v_g; end if;
    select max(x.lv) into v_top from (values ${[...new Set(r.rows.map((x) => x.levels[x.levels.length - 1]))].map((L) => `(${L})`).join(', ')}) x(lv);
    update public.player_state set level_xp = public.hr_char_xp_for_level(v_top + 1) where user_id = v_u and slot = 0;
    if public.hr_gold_estimate_view(v_u, 0) is not null then raise exception 'VERIFY(h): a Level nobody measured reads %', public.hr_gold_estimate_view(v_u, 0); end if;
    if public.hr_gold_estimate_view(v_u, 3) is not null then raise exception 'VERIFY(h): an empty slot reads an estimate'; end if;
    raise exception 'ROLLBACK_PROBE';
  exception when others then
    if sqlerrm <> 'ROLLBACK_PROBE' then raise; end if;
  end;
  if exists (select 1 from auth.users where id = v_u) then raise exception 'VERIFY(i): the probe stayed'; end if;
  raise notice 'gen-gold-estimate: % rows, % pins; all green', ${r.rows.length}, ${r.pins.length};
end $mig$;
`;
}

export async function generate(root = ROOT) { return buildSql(rowsOf(await load(root))); }

async function selftest() {
  const base = await load(ROOT);
  const bites = [];
  const plant = (name, patch) => {
    const d = { ...base, pay: JSON.parse(JSON.stringify(base.pay)), own: JSON.parse(JSON.stringify(base.own)), open: base.open.slice(), onScale: base.onScale.slice() };
    patch(d);
    try { rowsOf(d); bites.push(name + ': NOT refused'); } catch { /* refused */ }
  };
  plant('an open ground with no row', (d) => { delete d.pay.wickstead; });
  plant('a shape missing', (d) => { delete d.pay.wickstead.ranger; });
  plant('a shape nobody plays', (d) => { d.pay.wickstead.archer = d.pay.wickstead.ranger; });
  plant('a row of seven', (d) => { d.pay.wickstead.four[0].pop(); });
  plant('a row that is not whole', (d) => { d.pay.wickstead.four[0][1] = 670.5; });
  plant('Levels that fall', (d) => { d.pay.wickstead.four[1][0] = d.pay.wickstead.four[0][0]; });
  plant('a Level under the floor', (d) => { d.pay.wickstead.four[0][0] = 7; });
  plant('a hold under the floor step', (d) => { d.pay.muster_barrows.four[0][7] = 1; });
  plant('a hold past the step the pick reads', (d) => { d.pay.muster_barrows.four[0][7] = 4001; });
  plant('a pay past the bound', (d) => { d.pay.wickstead.four[0][1] = 9000; });
  plant('an own bar of six numbers', (d) => { d.own.wickstead.four[0].pop(); });
  plant('a ground off the scale', (d) => { d.pay.the_burning_tower = d.pay.wickstead; });
  plant("a ground that is no word", (d) => { d.pay["x';--"] = d.pay.wickstead; });
  const sql = buildSql(rowsOf(base));
  if (!/VERIFY\(a\)/.test(sql) || !/hr_gold_estimate_view/.test(sql)) bites.push('the twin is not pinned or the section is not restated');
  if (/language sql\b/.test(sql)) bites.push('a LANGUAGE sql function (settle-budget SB-3: PostgreSQL 17 re-plans it every call)');
  if (bites.length) { console.error('gen-gold-estimate --selftest FAILED:\n  ' + bites.join('\n  ')); process.exit(1); }
  console.log('gen-gold-estimate --selftest: 13 refusals bite, the twin is pinned, the section restated, every function plpgsql');
}

if (isMain(import.meta.url)) {
  if (process.argv.includes('--selftest')) await selftest();
  else {
    const sql = await generate();
    if (process.argv.includes('--check')) {
      const have = await readFile(OUT, 'utf8').catch(() => '');
      if (have.replace(/\r/g, '') !== sql) { console.error('gen-gold-estimate --check FAILED: ' + OUT_NAME + ' is stale. Run: node tools/gen-gold-estimate.mjs'); process.exit(1); }
      console.log('gen-gold-estimate --check: the estimate matches src/core and src/data');
    } else {
      await writeFile(OUT, sql);
      console.log('wrote ' + OUT);
    }
  }
}
