#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/level-curve.mjs — THE LEVEL CURVE KEEPS TYLER'S PACE, MEASURED.
//
// Tyler's balance ruling 2026-10-25 §2 (src/data/core-model.js LEVEL_PACE): Level
// 10 in 6 hunting hours, 25 in 36, 50 in 168, 100 in 600 ... 1,000 in 23,520, of
// reasonably efficient hunting. LEVEL_CURVE (pace brackets) is fitted to it on the
// real engine by the balance simulator, whose measurement is committed as
// tools/balance-sim/level-pace.json (tools/balance-sim/pace.mjs --write): each
// Level's Level XP an hour of a company's first hero (a four from its recruits' Level) hunting where the game recommends, to the
// top of the highest ground, and past it LEVEL_PACE.contract (what a new ground
// must pay). Claims:
//   C0  src/core/xp.js is the data's curve: its rows are levelCurveRowsOf(LEVEL_CURVE)
//       and every total to Level 3,000 is the plain sum of the steps
//   C1  the measurement is THIS game's: taken on this LEVEL_CURVE, and the data a
//       ground's XP an hour is made of (monsters' xp/hp/level/atk/def, the open
//       grounds' bands, fits, respawns and pockets) is unchanged since
//   C2, C3, C5  RETIRED 2026-11-22 (lane/r6-release-plan; docs/design/redesign/12-targets.md 2.6): they held a lone
//       hero's careers to the old pace table and waited on FB-8, which the redesign REPLACED, so they could never go
//       green (known red T-02). Their exit is C7 below. The Level 10 promise stays held by tests/start-kit-pace.mjs.
//   C4  every Level costs more XP than the one before (to Level 5,000), the first 1+
//   C6  NO WALL (the 10-28 new-player walk: Level 6 took 7x Level 5's 5 minutes, just as
//       the hero reached the Thicket): from LEVEL_PACE.smooth.from to the ceiling, no
//       Level takes more than LEVEL_PACE.smooth.ratio times the hours of the Level before
//       it at the reference rate. Two Levels read otherwise since the careers are cut in 1 to 3 minute chunks (playtest loop 10, 2026-12-20;
//       a 15-minute chunk ran from Level 1 to 7 at one rate and hid both): the recruits' Level (LEVEL_HOURS.pauseAt) goes from one hero
//       in the Cellar to four in the Thicket, 2 minutes to 5, and is held at HANDOFF_MAX_H hours as early-pace EP-2c holds it; a Level
//       whose hours the table itself doubles (6 to 8) measured 1.78 to 2.16x over six curves, so it has DOUBLING_SLACK. Hours, not XP: a ground that pays three times more
//       (the Thicket over the Cellar) must charge three times the XP for the same minutes
//   C7  T-02 RE-AIMED (12-targets 2.6): on every scale ground (src/data/danger.js DANGER_GROUNDS), two ordinary Steady fours
//       (the pay rule's: a tank or a hammer with bow, mage, healer; MID kits; their mean) started at its held depth (the game's own start: refStep - startMargin)
//       earns C7_AT_DEPTH (1.4) times the hours table's Level XP a head an hour, +-20%, at the ground's reference Level and 10 Levels over it.
//       The real engine (tools/balance-program/redesign/held-four.mjs: 2 seeds x 2 h a four, 9-17 s a seed; 32 cells, 7.6-12.2 min
//       on a 4-core runner). Ground rows not on the scale are not judged. A scale ground with no reference Level in REF_LEVEL below
//       is red: name the Level its refStep was measured at.
//   C8  THE HOURS FORMULA KEEPS ITS DESIGN (lane/formula-overhaul, 2026-11-22; src/data/core-model.js LEVEL_HOURS, 27-formula-overhaul.md P-1):
//       the hours a Level takes is a formula, so a lever move is judged on what it promises the player, on the 10 h hunting day:
//         a  the first day: Level 10 within 10 hunted hours
//         b  Level 200 is a big deal: 120 to 240 days (1,200 to 2,400 hunted hours)
//         c  it levels off: no Level takes LEVEL_HOURS.ceiling or more, and Level 2,000 takes under 1.25x Level 400's hours
//         d  no wall: from Level 2 on, no Level takes more than twice the one before, and none takes less
//   C9  THE PACE'S CAREERS PLAY (lane/refhero-recut, 2026-11-27): a company career (tools/balance-sim/career.mjs, the one sim.mjs --plan pace
//       runs: the first hero alone, then its recruits' four, one kind of hunt 2026-12-12) records its chunks and the recruits join, so C1's
//       re-measure can run (retire-tier-chain left its trace reading a retired `tier`: every career threw)
// A red C1 is not a curve bug: the content moved. Re-measure (2-3 h on 4 workers:
// eight careers of ~170 h) and re-pin (C6 reads the reference rate it measured):
//   node tools/balance-sim/sim.mjs --plan pace --out tools/balance-sim/out/pace
//   node tools/balance-sim/sim.mjs --plan ladder --out tools/balance-sim/out/ladder
//   node tools/balance-sim/pace.mjs --fit --write
//
//   node tests/level-curve.mjs            run
//   node tests/level-curve.mjs --selftest each planted defect must turn its claim red
//   ... --shard=K/N                       C7 on every Nth cell from the Kth (cellsOf order), so N shards play every cell once;
//                                         every other claim, and every planted defect, is judged whole in each shard
//   ... --keep-world                      the run, and its measured cells written for the --selftest after it (worldFile)
//   ... --selftest --reuse-world          the planted defects on those cells, not a second measure of the same cells
//
// THREE SHARDS, ONE MEASURE EACH (lane/ci-db-replay-8, 2026-11-28). The step ran in db-replay-8 and measured C7 three times: the run,
// --selftest's shipped world (the run's exact cells again) and its engine defect (every cell from halfway to its held depth), 7.1-12.2 min each. While
// C7 was red the step stopped after the first (6.8-12.3 min); once it went green (fe4d7ee2a) the step took 22.3-29.6 min and the job
// 52-62 of its 62 (46075588494 and 46097542921 cancelled inside --selftest). The engine did not slow (the measure is 1.58-1.66x the
// same job's Core model step on all four green-era runs). Now the run hands its cells to the --selftest after it (--keep-world,
// --reuse-world: the same checkout, seconds apart, keyed by every byte a cell plays), the cells are cut three ways, one shard a
// light job, and the cells play on a worker a core. A shard is a third of the run plus a third of the engine defect.
// ci-step: economy-selftests-2 | Level hours, shard 1 of 3 - the Level curve, and a Steady four at its held depth earns the hours table (T-02 re-aimed)
// ci-run: node tests/level-curve.mjs --shard=1/3 --keep-world
// ci-run: node tools/mutant-gate.mjs node tests/level-curve.mjs --selftest --shard=1/3 --reuse-world
// ci-step: economy-selftests-3 | Level hours, shard 2 of 3 - the Level curve, and a Steady four at its held depth earns the hours table (T-02 re-aimed)
// ci-run: node tests/level-curve.mjs --shard=2/3 --keep-world
// ci-run: node tools/mutant-gate.mjs node tests/level-curve.mjs --selftest --shard=2/3 --reuse-world
// ci-step: db-replay-4 | Level hours, shard 3 of 3 - the Level curve, and a Steady four at its held depth earns the hours table (T-02 re-aimed)
// ci-run: node tests/level-curve.mjs --shard=3/3 --keep-world
// ci-run: node tools/mutant-gate.mjs node tests/level-curve.mjs --selftest --shard=3/3 --reuse-world
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync, renameSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cpus, tmpdir } from 'node:os';
import { createHash } from 'node:crypto';
import { isMain } from './_is-main.mjs';
import * as XP from '../src/core/xp.js';
import { LEVEL_CURVE, LEVEL_PACE, LEVEL_HOURS, levelHoursOf } from '../src/data/core-model.js';
import { DANGER_GROUNDS, DEPTHS, GEAR_STEPS, lateHealthPm } from '../src/data/danger.js';
import { insideOneTier } from '../src/core/bands.js';
import { paceFingerprint, loadPaceData, referenceRate } from '../tools/balance-sim/pace.mjs';
import { HANDOFF_MAX_H } from './early-pace.mjs';
import { RATE_RULE } from '../tools/lib/ground-rates.mjs';
import { playCells, tableRate } from '../tools/balance-program/redesign/held-four.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SNAP = JSON.parse(readFileSync(join(ROOT, 'tools/balance-sim/level-pace.json'), 'utf8'));

/* C7: the Level each scale ground's refStep was measured at (src/data/danger.js: muster_barrows 590, the Steady four at Level 60; lane/r10: Hask's
   Ford 590 at 45 to 55 in its own tier's kit (held 573 and 594; at 62 the four wears Muster's tier and holds deeper), each wing 480 / 440 at 175) */
export const REF_LEVEL = { muster_barrows: 60, catacomb_bone_wing: 175, catacomb_flooded_wing: 160 };   // Hask's Ford reads its row (refLevel 46, re-cut 40-52 2026-12-13)   // the Flooded Wing 150-170, reference 160 (12-targets 8.4)
const C7_BAND = 0.2, C7_OVER = 10, C7_SEEDS = 2, C7_HOURS = 2;
/* THE TABLE IS A WHOLE HUNT'S PACE, C7 PLAYS ITS BEST PART (2026-12-24). A cell's four starts at its held depth, in its own Level's gear, with the
   skills live heroes have (tools/balance-sim/skill-lines.mjs asLived; until then it played Melee 25 at Level 41, where live heroes have about 40, and
   that hid this gap: 1.0). Live hunts also climb from Depth 1, wear gear a tier old and stand in town. MEASURED: 20 live Steady hunts of three days, 1.5 h
   or longer, before the kill bonuses: 1.01 times the table in the middle (0.50 to 1.51); the same engine at held depth: 1.13 to 1.67 over all 58 cells, 1.4 in the
   middle, on the old skill rule and the new one alike. So the table's promise is kept by the game as played, and a cell is held both ways round
   1.4. Re-read BOTH when a kill rate or the hours table moves. */
/* PLAYED TO DEPTH 20 (`limit`, 2026-12-29), where every number here was read. Since one Depth rule stands on every ground (Tyler, 2026-12-29: "Yes, on every ground") a hunt starts with a
   Depth Limit of 25, and its five more Depths pay on top: 1.08 to 1.14 times the same four's hour on the Slake, Krell's Hold, the Wyvern Roost and Sallow Moss, the pay the rule was approved with. */
const C7_AT_DEPTH = 1.4;
/* RULED BY TYLER (2026-12-27, 18:10Z, by card: "Let leveling at Muster Barrows go 6% faster at Level 70, for stronger Tempering?" "Yes, allow it"): this one cell reads
   1.89 with a Tempering rank at 4 Item Levels, 1.79 before, over the band's 1.83. It is judged, in the same band, round what it read before, so a rise past 2.15 is red. */
/* RULED BY TYLER (2026-12-27, on packs that rest about their rooms: "Yes, and leave gold and XP as they are"): a four with no tank kills slower on two late
   grounds and their Level XP is not raised for it. Each cell is judged, in the same band, round what it read at the ruling, so a further loss is still red.
   Cobalt Delvings at 142 read 0.75 then; stronger Tempering (v0.3.56) brings it to 0.91, inside the band every ground is held to, so it has no cell here any more.
   The same ruling, the other way: stronger Tempering and those packs together read 1.83 (1.85 over 8 seeds) at Muster Barrows, Level 60, and 1.86 at The Slake, Level 57, over the band's 1.83
   and 1.85, 1.81 and 1.77 before the packs. Real parties on Bold at Depth 25 earn 2 to 7% more Level XP on the two than on v0.3.56. The two are red past 1.87 and 1.88. */
/* RULED BY TYLER (2026-12-29, 18:21Z, by card: "Keep the tougher early fights, even though new parties level about 10% slower there?" "Yes, keep them tough"): monsters on the first three
   grounds hit harder from Depth 5 (danger.js EARLY_BLOWS), so a four holds less deep and is paid less. With no such blows the same cells read 1.15, 1.17, 1.27, 1.26 and 1.29. A new account
   still reaches Level 16 in its first night. Each cell is judged, in the same band, round what it read at the ruling, so a further loss is red. */
const C7_RULED = { millrace_sewer: { 7: 0.90, 9: 0.95 }, meadowbrook_thicket: { 10: 1.10, 14: 1.04 }, wickstead: { 13: 1.11 }, ash_gardens: { 95: 0.91, 99: 0.86 }, muster_barrows: { 60: 1.56, 70: 1.79 }, the_slake: { 57: 1.57 } };
/* A HUNT OF ROOMS HAS NO HELD DEPTH (`rooms`, src/data/hunt-grounds.js: the Mill Cellar since The First Adventure, 2026-12-25): its five rooms are cleared once and
   its boss ends the hunt, so nobody stands there at a depth for hours, which is all this claim measures. Its pace is a first hour's, and tests/early-pace.mjs holds
   that: Level 5 in 0.05 to 0.085 h, no Level cheaper than the one before. */
const holdsDepth = (g) => !(HUNT_GROUNDS[g] && HUNT_GROUNDS[g].rooms === true);
/* (lane/scale-early-grounds, 27 K-5: "REF_LEVEL ... then reads the row") a ground with no entry above reads its row's refLevel; the Level over
   it is C7_OVER higher, or the band's last Level where that is lower (the Mill Cellar's hunt ends at 5, the Thicket's band tops at 15), and
   each cell holds its Level (held-four.mjs holdLevel), so its pay reads that Level's table */
const { HUNT_INDEX } = await import('../src/data/hunts.js');
const { HUNT_GROUNDS } = await import('../src/data/hunt-grounds.js');
export const refLevelOf = (g) => (Number.isInteger(REF_LEVEL[g]) ? REF_LEVEL[g] : DANGER_GROUNDS[g] && DANGER_GROUNDS[g].refLevel);
const overLevelOf = (g, L0) => {
  const band = HUNT_INDEX[g] && HUNT_INDEX[g].band, ends = HUNT_GROUNDS[g] && HUNT_GROUNDS[g].endsAtLevel;
  const top = Array.isArray(band) ? (Number.isInteger(ends) ? Math.min(band[1], ends - 1) : band[1]) : Infinity;
  return Math.max(L0, Math.min(L0 + C7_OVER, top));
};
/* THE TWO ORDINARY FOURS EVERY GROUND'S PAY IS SET BY (tools/lib/ground-rates.mjs RATE_RULE), a cell their mean. Until 2026-12-25 it played the hammer's four alone
   (3 seeds), so the pay rule and this claim judged one ground by different parties: once Strength counted and critical hits were rolled the hammer's
   four alone read 1.24 and 1.25 of the aim on Krell's Hold and Muster Barrows, where the rule was met (1.12 and 1.18 on both fours). Carter's Rest was too
   rich on both, and the rule priced it again. The band is the same. */
const MIXED = RATE_RULE.parties;
/* one worker a core (tests/lineup-v4.mjs): the parent only waits on them, and held-four.mjs's default leaves a core of a 4-core runner idle */
const WORKERS = Math.max(1, Math.min(8, cpus().length));

/** C7's cells, in one fixed order: each of `grounds` with a reference Level, at it and C7_OVER over it (a ground with none has no cell; C7
    names it red). A shard { k, n } takes every nth from the kth, so the n shards hold every cell once. */
export function cellsOf(grounds, shard = null) {
  const all = [];
  for (const g of grounds) {
    const L0 = refLevelOf(g);
    if (!Number.isInteger(L0) || !holdsDepth(g)) continue;
    for (const L of [...new Set([L0, overLevelOf(g, L0)])]) all.push({ ground: g, L });
  }
  return shard ? all.filter((_, i) => i % shard.n === shard.k - 1) : all;
}

/** --shard=K/N as { k, n }, or null with none. Malformed, or a shard that would hold no cell: exit 2 (a harness fault, never a verdict). */
export function shardOf(argv) {
  const sh = argv.find((a) => a.startsWith('--shard'));
  if (!sh) return null;
  const m = /^--shard=(\d+)\/(\d+)$/.exec(sh);
  const s = m && { k: +m[1], n: +m[2] };
  if (!s || s.k < 1 || s.k > s.n) { console.error(`level-curve: HARNESS: bad ${sh} (want --shard=K/N, 1 <= K <= N)`); process.exit(2); }
  if (!cellsOf(Object.keys(DANGER_GROUNDS), s).length) { console.error(`level-curve: HARNESS: ${sh} holds no C7 cell (${cellsOf(Object.keys(DANGER_GROUNDS)).length} cells in all)`); process.exit(2); }
  return s;
}

/* THE RUN HANDS ITS CELLS TO THE --selftest AFTER IT (tests/lineup-v4.mjs --keep-world). Both measure the same cells on the same checkout,
   seconds apart, so --reuse-world reads the run's measure, and only when its key matches: the cells, C7's seeds and hours, and every byte
   under the code and data a cell plays (KEY_PATHS, sim output dirs aside), so an edit between the two is a fresh measure. */
const KEY_PATHS = ['src', 'supabase/functions', 'tools', 'tests/hunt-core', 'tests/level-curve.mjs'];
export function worldKey(cells) {
  const h = createHash('sha256').update(JSON.stringify({ cells, C7_SEEDS, C7_HOURS, MIXED }));
  const walk = (rel) => {
    const st = statSync(join(ROOT, rel), { throwIfNoEntry: false });
    if (st && st.isFile()) { h.update(rel + '\0'); h.update(readFileSync(join(ROOT, rel))); }
    else if (st && st.isDirectory()) for (const e of readdirSync(join(ROOT, rel)).sort()) if (!/^(?:out|node_modules)$|^\./.test(e)) walk(rel + '/' + e);
  };
  for (const p of KEY_PATHS) walk(p);
  return h.digest('hex');
}
export const worldFile = (shard) => join(tmpdir(), `hr-level-curve-world-${shard ? `${shard.k}of${shard.n}` : 'whole'}.json`);
function keepWorld(shard, cells, held) {
  const f = worldFile(shard), tmp = `${f}.${process.pid}`;
  writeFileSync(tmp, JSON.stringify({ key: worldKey(cells), held }));
  renameSync(tmp, f);
}
/** The run's measured cells, or null: no file, another key (cells, code or data), or not a measure. */
function keptHeld(shard, cells) {
  try {
    const k = JSON.parse(readFileSync(worldFile(shard), 'utf8'));
    return k && typeof k.held === 'object' && k.held && k.key === worldKey(cells) ? k.held : null;
  } catch { return null; }
}

/* C6's room on a Level the table doubles: what the measured reads moved by (2.16 / 2), and no more than a tenth */
const DOUBLING_SLACK = 1.1;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** Every failed claim for one world: { xpFor, rows, curve, snap, fingerprint, pace, scaleGrounds, held }. */
function judge(w) {
  const out = [];
  const { xpFor, snap, pace } = w;
  /* C0 */
  if (!same(w.rows, XP.levelCurveRowsOf(w.curve))) out.push('C0: src/core/xp.js rows are not levelCurveRowsOf(LEVEL_CURVE)');
  else {
    /* the plain walk: Level L -> L+1 costs first + rise m + bend m^2 of L's bracket; a new bracket's first step is the
       bracket before it one Level further */
    let total = 0, first = w.curve.first, bi = 0;
    const bs = w.curve.brackets;
    for (let L = 1; L <= 3000; L++) {
      if (xpFor(L) !== total) { out.push(`C0: Level ${L} totals ${xpFor(L)} XP, the steps sum to ${total}`); break; }
      while (bi + 1 < bs.length && bs[bi + 1].from <= L) {
        const len = bs[bi + 1].from - bs[bi].from;
        first += bs[bi].rise * len + bs[bi].bend * len * len;
        bi += 1;
      }
      const m = L - bs[bi].from;
      total += first + bs[bi].rise * m + bs[bi].bend * m * m;
    }
  }
  /* C1: the careers end at the ceiling, so only the curve below it (the first step and every bracket starting under
     it) is what they measured; a bracket from the ceiling on is judged by C6 alone */
  const below = (c) => ({ first: c.first, brackets: c.brackets.filter((b) => b.from < snap.ceiling) });
  if (!same(below(snap.curve), below(w.curve))) out.push('C1: tools/balance-sim/level-pace.json was measured on another LEVEL_CURVE below Level ' + snap.ceiling + ': re-measure (see the header)');
  if (snap.fingerprint !== w.fingerprint) out.push(`C1: the grounds or monsters changed since the pace was measured (${snap.fingerprint} -> ${w.fingerprint}): re-measure (see the header)`);
  const R = referenceRate(snap, pace.contract);
  /* C4 */
  if (!(xpFor(2) - xpFor(1) >= 1)) out.push('C4: Level 2 costs no XP');
  let prev = 0;
  for (let L = 1; L < 5000; L++) {
    const step = xpFor(L + 1) - xpFor(L);
    if (!(step > prev)) { out.push(`C4: Level ${L + 1} costs ${step} XP, no more than Level ${L} (${prev})`); break; }
    prev = step;
  }
  /* C6 */
  if (!pace.smooth) out.push('C6: LEVEL_PACE.smooth is missing');
  else {
    const hrs = (L) => (xpFor(L + 1) - xpFor(L)) / R(L);
    for (let L = pace.smooth.from; L + 1 < snap.ceiling; L++) {
      const k = hrs(L + 1) / hrs(L), table = levelHoursOf(L + 1) / levelHoursOf(L);
      /* the recruits' Level is held on its own hours; a Level the table itself doubles is measured with DOUBLING_SLACK of room (header) */
      if (L + 1 === LEVEL_HOURS.pauseAt && hrs(L + 1) <= HANDOFF_MAX_H) continue;
      if (!(k <= pace.smooth.ratio * (table > pace.smooth.ratio - 0.01 ? DOUBLING_SLACK : 1))) {
        out.push(`C6: Level ${L + 1} -> ${L + 2} takes ${(hrs(L + 1) * 60).toFixed(1)} min, ${k.toFixed(2)}x Level ${L} -> ${L + 1}'s ${(hrs(L) * 60).toFixed(1)} min (at most ${pace.smooth.ratio}x)`);
        break;
      }
    }
  }
  /* C7: every scale ground names its reference Level; every cell of this run (all of them, or its shard's: cellsOf, read from the scale
     grounds here, never from what was measured), judged from the held start (12-targets 2.6) */
  for (const g of w.scaleGrounds) if (!Number.isInteger(refLevelOf(g))) out.push(`C7: scale ground ${g} has no reference Level (tests/level-curve.mjs REF_LEVEL): name the Level its refStep was measured at`);
  for (const { ground: g, L } of cellsOf(w.scaleGrounds, w.shard)) {
    const m = w.held && w.held[g] && w.held[g][L];
    if (!m || !Number.isFinite(m.ratio)) { out.push(`C7: ${g} at Level ${L} was not measured`); continue; }
    /* a ground that leans teaches its lean more or less, and one with more monster Health is asked that much less of its hour (tools/lib/ground-rates.mjs) */
    const want = C7_RULED[g]?.[L] ?? (C7_AT_DEPTH * (DANGER_GROUNDS[g].xpPm ?? 1000)) / lateHealthPm(refLevelOf(g));
    if (!(Math.abs(m.ratio / want - 1) <= C7_BAND)) out.push(`C7: a Steady four at its held depth on ${g}, Level ${L}, earns ${m.ratio.toFixed(2)}x the hours table (${Math.round(m.xpHeadH)} of ${Math.round(m.table)} Level XP a head an hour; band ${1 - C7_BAND}-${1 + C7_BAND} of ${want.toFixed(2)}x)`);
  }
  /* C8: the hours formula's promises (w.hours: the engine's hours a Level, src/core/hunt/danger.js hoursForLevel) */
  {
    const H = w.hours, cum = (L) => { let t = 0; for (let l = 1; l < L; l++) t += H(l); return t; };
    if (!(cum(10) <= 10)) out.push('C8a: Level 10 takes ' + cum(10).toFixed(1) + ' hunted hours, more than the first 10 h day');
    const h200 = cum(200);
    if (!(h200 >= 1200 && h200 <= 2400)) out.push('C8b: Level 200 takes ' + Math.round(h200) + ' hunted hours (' + Math.round(h200 / 10) + ' days at 10 h), outside 120 to 240 days');
    for (let L = 1; L <= 5000; L++) if (!(H(L) < w.levelHours.ceiling)) { out.push('C8c: Level ' + L + ' takes ' + H(L) + ' h, at or over the ceiling ' + w.levelHours.ceiling); break; }
    if (!(H(2000) < 1.25 * H(400))) out.push('C8c: Level 2,000 takes ' + H(2000).toFixed(2) + ' h, 1.25x or more Level 400\'s ' + H(400).toFixed(2) + ': it does not level off');
    for (let L = 2; L < 3000; L++) { const k = H(L + 1) / H(L); if (!(k >= 1 && k <= 2)) { out.push('C8d: Level ' + (L + 1) + ' takes ' + k.toFixed(2) + 'x Level ' + L + '\'s hours'); break; } }
  }
  /* C9: the careers C1's re-measure plays can play (a company career records its chunks and its recruits join) */
  if (!w.career || !w.career.ok) out.push('C9: the pace plan\'s career cannot play, so C1 cannot be re-measured (tools/balance-sim/career.mjs: ' + ((w.career && w.career.why) || 'no probe') + ')');
  return { out, R };
}

/** C7's measurement: each of `cells` (cellsOf: every scale ground at its reference Level and C7_OVER over it, or a shard's), from the held
    start unless `start` names one, in its own kit unless `behind` keeps it under gear three tiers old. */
async function measureHeld({ start, behind, cells: picked }) {
  const cells = picked.map(({ ground: g, L }) => {
    /* A GROUND INSIDE ONE GEAR TIER (29-tuning-pass.md 7.5, lane/scale-grounds-2): its companies wear its own tier, as its band was cut; at the
       Thicket's top Level the Lab's MID kit is iron (item Level 20 since the Glade stamps it), a company that has outgrown the ground */
    const own = behind ? { maxIl: DANGER_GROUNDS[g].gearLevel - 3 * GEAR_STEPS.tierSteps - 1 } : insideOneTier(g) ? { maxIl: DANGER_GROUNDS[g].gearLevel + GEAR_STEPS.tierSteps - 1 } : {};
    return MIXED.map((styles) => ({ id: `${g}:${L}:${styles[0]}`, ground: g, L, styles, risk: 'steady', limit: DEPTHS, hours: C7_HOURS, seeds: C7_SEEDS, holdLevel: true, ...own, ...(Number.isInteger(start) ? { start } : {}) }));
  });
  const res = await playCells(ROOT, cells.flat(), { workers: WORKERS });
  const held = {};
  for (const fours of cells) {
    const c = fours[0], table = await tableRate(ROOT, c.L), r = fours.map((f) => res[f.id]), xpHeadH = r.reduce((a, x) => a + x.xpHeadH, 0) / r.length;
    (held[c.ground] ||= {})[c.L] = { xpHeadH, table, ratio: xpHeadH / table, seeds: r.flatMap((x) => x.xpHeadHSeeds), deaths: r.reduce((a, x) => a + x.deaths, 0) };
  }
  return held;
}

/* C9's probe: a company career across the recruits' Level in short chunks, on the career the pace plan plays (tools/balance-sim/career.mjs, the
   game's own hunt advice). { ok, why } */
async function careerProbe() {
  try {
    const { loadCellRunner } = await import('../tools/balance-sim/cell.mjs');
    const { runCareer } = await import('../tools/balance-sim/career.mjs');
    const { recommendedHunt } = await import('../src/shell/hunt-list.js');
    const { companyOf } = await import('../tools/balance-sim/plans.mjs');
    const { RECRUITS } = await import('../src/data/recruits.js');
    const R = await loadCellRunner(ROOT);
    /* the pace plan's company: its first hero alone from the Level under the recruits' to the one past it, so the recruits join and hunt; recruits from Level 1
       start with it, and the probe goes two Levels past the Cellar's end */
    const at = RECRUITS.atLevel;
    const out = runCareer(R, { id: 'C9', party: companyOf('hammer'), recruits: RECRUITS, startLevel: Math.max(1, at - 1), targetLevel: at > 1 ? at + 1 : LEVEL_PACE.early.level + 2, maxHours: 1, chunkH: 0.1, seed: 0, root: ROOT,
      recommend: (levels) => recommendedHunt(levels).hunt });
    const ok = !!out && Array.isArray(out.trace) && out.trace.length >= 2 && out.hours > 0;
    if (!ok) return { ok, why: 'it recorded no chunk' };
    const four = out.trace.some((t) => t.levels.length === companyOf('hammer').length);
    return { ok: four, why: four ? '' : 'the recruits never joined the first hero' };
  } catch (e) { return { ok: false, why: String((e && e.message) || e) }; }
}

/** The judged world. `shard`: C7 on that shard's cells. `held`: a measure already taken of exactly those cells (the run's, keptHeld). */
async function world({ shard = null, held = null } = {}) {
  const D = await loadPaceData(ROOT);
  const scaleGrounds = Object.keys(DANGER_GROUNDS);
  return { xpFor: XP.charXpForLevel, rows: XP.levelCurveRows(), curve: JSON.parse(JSON.stringify(LEVEL_CURVE)), snap: SNAP, career: await careerProbe(),
    fingerprint: paceFingerprint(D, SNAP.ceiling), pace: LEVEL_PACE, D, scaleGrounds, shard, held: held || await measureHeld({ cells: cellsOf(scaleGrounds, shard) }),
    hours: (await import('../src/core/hunt/danger.js')).hoursForLevel, levelHours: LEVEL_HOURS };
}
/* a new ground on the data: a copy of the Glade under a new id, at `band` (a ground pack's shape, src/data/grounds) */
const withGround = (w, band) => {
  const g = w.D.OPEN_GROUNDS.mosslight_glade;
  /* the window sends a company there across its band, as recommendation() does for the highest floor that holds a Level */
  return paceFingerprint({ ...w.D, OPEN_GROUNDS: { ...w.D.OPEN_GROUNDS, probe_ground: { ...g, id: 'probe_ground', hunt: 'probe_hunt' } },
    HUNT_INDEX: { ...w.D.HUNT_INDEX, probe_hunt: { ...w.D.HUNT_INDEX[g.hunt], id: 'probe_hunt', band } },
    recommend: (L) => (L >= band[0] && L <= band[1] ? 'probe_hunt' : w.D.recommend(L)) }, w.snap.ceiling);
};
/* the fingerprint of the data with one monster row or the Hunts window's pick changed */
const withMonster = (w, id, field, k) => paceFingerprint({ ...w.D, MONSTERS: { ...w.D.MONSTERS, [id]: { ...w.D.MONSTERS[id], [field]: w.D.MONSTERS[id][field] * k } } }, w.snap.ceiling);
const firstGlade = (w) => Object.values(w.D.OPEN_GROUNDS).find((g) => g.id === 'mosslight_glade').pockets[0].spawns[0].monster;
/* C7's measurement with every Level XP an hour times k, or only the cells `on` names */
const isRuled = ({ ground, L }) => C7_RULED[ground]?.[L] !== undefined;
const scaleHeld = (w, k, on = () => true) => Object.fromEntries(Object.entries(w.held).map(([g, byL]) => [g, Object.fromEntries(Object.entries(byL).map(([L, m]) => [L, on({ ground: g, L }) ? { ...m, xpHeadH: m.xpHeadH * k, ratio: m.ratio * k } : m]))]));

/* Planted defects: each must turn its claim red. */
const MUTANTS = [
  ['C0', 'xp.js reads its brackets one Level late', { xpFor: (L) => XP.charXpForLevel(Math.max(1, L - 1)) }],
  ['C0', 'xp.js totals one XP short past Level 60', { xpFor: (L) => (L > 60 ? XP.charXpForLevel(L) - 1 : XP.charXpForLevel(L)) }],
  ['C1', 'the curve was re-tuned without re-measuring', { curve: (w) => { const c = JSON.parse(JSON.stringify(w.curve)); c.brackets[2].bend += 1; return c; }, rowsFollow: true }],
  ['C1', 'a Glade monster pays double XP since the measurement', { fingerprint: (w) => withMonster(w, firstGlade(w), 'xp', 2) }],
  ['C1', 'a Glade monster has 20% more HP since the measurement', { fingerprint: (w) => withMonster(w, firstGlade(w), 'hp', 1.2) }],
  ['C1', 'the Slake has more monster Health since the measurement', { fingerprint: (w) => paceFingerprint({ ...w.D, healthPm: (g) => w.D.healthPm(g) + (g === 'the_slake' ? 100 : 0) }, w.snap.ceiling) }],
  ['C1', 'the Hunts window sends a company to the Warrens from Level 41', { fingerprint: (w) => paceFingerprint({ ...w.D, recommend: (L) => (L >= 41 ? 'coppercap_warrens' : w.D.recommend(L)) }, w.snap.ceiling) }],
  ['C1', 'a new ground opens under the ceiling (Levels 25-40)', { fingerprint: (w) => withGround(w, [25, 40]) }],
  ['C1', 'a new ground opens one Level under the ceiling', { fingerprint: (w) => withGround(w, [w.snap.ceiling - 1, w.snap.ceiling + 15]) }],
  ['C4', 'a flat Level (the same XP as the one before)', { xpFor: (L) => (L <= 40 ? XP.charXpForLevel(L) : XP.charXpForLevel(L) - (XP.charXpForLevel(41) - XP.charXpForLevel(40)) + (XP.charXpForLevel(40) - XP.charXpForLevel(39))) }],
  ['C6', 'the 10-27 first Levels back (Level 6 a 7x wall over Level 5)', { xpFor: (L) => XP.xpForLevelOn(XP.levelCurveRowsOf({ first: 60,
    brackets: [{ from: 1, rise: 0, bend: 122 }, { from: 5, rise: 12591, bend: 0 }, ...LEVEL_CURVE.brackets.filter((b) => b.from >= 10)] }), L) }],
  ['C6', 'the recruits\' Level three times as long', { xpFor: (L) => XP.charXpForLevel(L) + (L > LEVEL_HOURS.pauseAt ? 2 * (XP.charXpForLevel(LEVEL_HOURS.pauseAt + 1) - XP.charXpForLevel(LEVEL_HOURS.pauseAt)) : 0) }],
  ['C6', 'Level 7 a third longer', { xpFor: (L) => XP.charXpForLevel(L) + (L > 7 ? (XP.charXpForLevel(8) - XP.charXpForLevel(7)) / 3 : 0) }],
  ['C6', 'a wall at Level 30 (one Level three times the one before)', { xpFor: (L) => XP.charXpForLevel(L) + (L > 30 ? 2 * (XP.charXpForLevel(31) - XP.charXpForLevel(30)) : 0) }],
  /* C7 planted on the measurement (the engine's own mutant, the opening climb counted, runs in main below) */
  ['C7', 'a kill pays double at depth', { held: (w) => scaleHeld(w, 2) }],
  ['C7', 'a kill pays a quarter short at depth', { held: (w) => scaleHeld(w, 0.75) }],
  ['C7', 'the ruled cells alone lose two fifths', { held: (w) => scaleHeld(w, 0.6, cellsOf(w.scaleGrounds, w.shard).some(isRuled) ? isRuled : undefined) }],
  ['C7', 'a scale ground never measured', { held: (w) => ({ ...w.held, [cellsOf(w.scaleGrounds, w.shard)[0].ground]: undefined }) }],
  ['C7', 'a second scale ground opens with no reference Level', { scaleGrounds: (w) => [...w.scaleGrounds, 'probe_ground'] }],
  /* C8 planted on the hours function (a lever move the design would not make) */
  ['C8', 'the first Levels as slow as Level 50', { hours: () => () => levelHoursOf(50) }],
  ['C8', 'the ceiling doubled (Level 200 in about 330 days)', { hours: () => (L) => levelHoursOf(L, { ...LEVEL_HOURS, ceiling: 2 * LEVEL_HOURS.ceiling }) }],
  ['C8', 'the retired hand table back (40 h a Level at 1,000, still rising)', { hours: () => (L) => Math.min(40.32, 0.6 + L * 0.0397) }],
  ['C8', 'a half point of 1 (full ceiling by Level 2: a wall in the first hour)', { hours: () => (L) => levelHoursOf(L, { ...LEVEL_HOURS, half: 1 }) }],
  /* C9 planted on the probe's answer (the defect it was written for: retire-tier-chain left the trace reading a retired `tier`, and every career threw) */
  ['C9', 'a career that throws (a field the tier rows took with them)', { career: () => ({ ok: false, why: 'ReferenceError: tier is not defined' }) }],
];

async function main(argv) {
  const shard = shardOf(argv), selftest = argv.includes('--selftest'), cells = cellsOf(Object.keys(DANGER_GROUNDS), shard);
  const tag = shard ? ` (shard ${shard.k}/${shard.n}: ${cells.length} of ${cellsOf(Object.keys(DANGER_GROUNDS)).length} C7 cells)` : '';
  const kept = selftest && argv.includes('--reuse-world') ? keptHeld(shard, cells) : null;
  if (selftest && argv.includes('--reuse-world')) console.log(kept ? `level-curve --selftest${tag}: the run's measured cells (${worldFile(shard)})` : `level-curve --selftest${tag}: no matching run's cells, measuring`);
  const w = await world({ shard, held: kept });
  if (!selftest && argv.includes('--keep-world')) keepWorld(shard, cells, w.held);
  if (selftest) {
    if (judge(w).out.length) { console.error('level-curve --selftest: the shipped curve already fails:\n  ' + judge(w).out.join('\n  ')); process.exit(1); }
    let miss = 0;
    /* CONTROL: the shards hold every C7 cell once (the cut cellsOf makes, at this run's N): a cell no shard holds is never judged */
    if (shard) {
      const key = (c) => `${c.ground}:${c.L}`, all = cellsOf(w.scaleGrounds).map(key);
      const parts = Array.from({ length: shard.n }, (_, i) => cellsOf(w.scaleGrounds, { k: i + 1, n: shard.n }).map(key)).flat();
      const once = parts.length === all.length && new Set(parts).size === all.length && all.every((x) => parts.includes(x));
      console.log(`  ${once ? 'ok  ' : 'MISS'} control: the ${shard.n} shards hold each of the ${all.length} C7 cells once`);
      if (!once) miss++;
    }
    /* CONTROL: a bracket past the ceiling re-fitted by one bend is no reason to re-measure (C1 stays quiet) */
    {
      const c = JSON.parse(JSON.stringify(w.curve));
      c.brackets[c.brackets.length - 1].bend += 1;
      const quiet = !judge({ ...w, curve: c, rows: XP.levelCurveRowsOf(c), xpFor: (L) => XP.xpForLevelOn(XP.levelCurveRowsOf(c), L) }).out.some((s) => s.startsWith('C1'));
      console.log(`  ${quiet ? 'ok  ' : 'MISS'} control: a bracket past Level ${w.snap.ceiling} re-fitted needs no re-measure`);
      if (!quiet) miss++;
    }
    /* CONTROL: a new ground from the ceiling up (a ground pack past the content) moves nothing the careers measured (C1 stays quiet) */
    {
      const quiet = !judge({ ...w, fingerprint: withGround(w, [w.snap.ceiling, w.snap.ceiling + 15]) }).out.some((s) => s.startsWith('C1'));
      console.log(`  ${quiet ? 'ok  ' : 'MISS'} control: a new ground from Level ${w.snap.ceiling} up needs no re-measure`);
      if (!quiet) miss++;
    }
    /* C7 ON THE ENGINE: the scale's reference four sent in at step 0 in gear three tiers behind must read short, played in every shard. (Step 0
       alone was the defect until the default styles moved, 2026-12-22: the four now climbs so fast that Muster reads 0.89 and 0.93 after an hour from step
       0, inside the band, at every other ground too. One tier behind read 0.75 then, and 0.81 and 0.82 on v0.3.44's abilities
       (run 51590994229), a hair inside the band; three tiers behind reads 0.38 at 60 and 70.) */
    {
      const REF = 'muster_barrows';
      const cells0 = cellsOf([REF]), H0 = await measureHeld({ start: 0, behind: true, cells: cells0 });
      const red = judge({ ...w, scaleGrounds: [REF], shard: null, held: H0 }).out.filter((s) => s.startsWith('C7'));
      console.log(`  ${red.length ? 'ok  ' : 'MISS'} C7 the four at step 0 in gear three tiers behind (the real engine: ${red.length} of ${cells0.length} ${REF} cells read short)`);
      if (!red.length) miss++;
    }
    for (const [claim, name, over] of MUTANTS) {
      const m = { ...w };
      for (const [k, v] of Object.entries(over)) if (k !== 'rowsFollow') m[k] = typeof v === 'function' && k !== 'xpFor' ? v(w) : v;
      if (over.rowsFollow) m.rows = XP.levelCurveRowsOf(m.curve);
      const red = judge(m).out.filter((s) => s.startsWith(claim));
      console.log(`  ${red.length ? 'ok  ' : 'MISS'} ${claim} ${name}`);
      if (!red.length) miss++;
    }
    console.log(miss ? `level-curve --selftest${tag}: ${miss} defect(s) not caught` : `level-curve --selftest${tag}: all ${MUTANTS.length + 1} defects caught`);
    process.exit(miss ? 1 : 0);
  }
  const { out } = judge(w);
  for (const x of out) console.error('✗ ' + x);
  const line = Object.entries(w.held).flatMap(([g, byL]) => Object.entries(byL).map(([L, m]) => `${g} L${L} ${m.ratio.toFixed(2)}x`)).join(', ');
  console.log(out.length ? `level-curve${tag}: ${out.length} claim(s) red` : `level-curve${tag}: green (C7: ${line} the hours table, a Steady four at its held depth)`);
  process.exit(out.length ? 1 : 0);
}

if (isMain(import.meta.url)) main(process.argv.slice(2));
