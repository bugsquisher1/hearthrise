#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/lineup-v4.mjs — PROBE V4 AS A GUARD: A MIXED FOUR BEATS A FOUR OF ONE STYLE, AND NO LINEUP IS BEST EVERYWHERE (lane/r6-release-plan, 2026-11-22).
//
// docs/design/redesign/12-targets.md 2.6: T-03 ("Party class XP", tests/party-class-xp-line.mjs) enforced the 10-31 rule that a party
// beats solo only with mixed classes. The redesign drops that rule: a four earns more because it HOLDS DEEPER on the Danger scale. T-03 is
// retired with that reason and V4 takes its place, on the real engine, on every scale ground (src/data/danger.js DANGER_GROUNDS):
//   V4-1  a four of ONE style (hammer x4, bow x4, mage x4, healer x4) earns less Level XP a head an hour than the mixed four (hammer, bow,
//         mage, healer), each a Steady four from its held start (refStep - startMargin) at the ground's reference Level
//         (tests/level-curve.mjs REF_LEVEL), MID kits, 3 seeds x 2 h (tools/balance-program/redesign/held-four.mjs), on every scale
//         ground but at most one, and there by at most V4_ANSWER_MAX (restated 2026-11-23, below); the Greenfire Smelter by 3% beside it (V4_1_ALLOWED)
//         THE GIVEN FOUR IS A MIXED FOUR (the designer, lane/v0313-depth 2026-12-15; 12-targets 35): every account hunts as a four with a shield
//         (src/data/recruits.js; src/data/danger.js DEPTH_FOUR, the tank_mixed lineup below), and the depth reading's middle and top are now cut on
//         it. V4-1 reads a one-style four against the BETTER of the two mixed fours it measures, the one of each and the given four (refOf). The
//         re-cut tops let a four of healers, which never dies and parks at the top, climb 20 to 65 steps further: it then earned 1.00 to 1.02 of the
//         one of each on five grounds (Muster, the Warrens, the Saltings, Carter's Rest, Wyvern Roost) and 0.89 to 0.996 of the given four there
//   V4-2  no lineup of LINEUPS is the best on every scale ground. Judged since R10 opened more scale grounds (lane/r10-more-grounds);
//         with one ground it is printed as not judged, and the rule itself is proven on planted grounds in --mutate. LINEUPS holds the
//         frontless fours too (three mages and a healer, three bows and a healer: 12-targets 8.9.1).
//   V4-3  THE FRONT SEAT (12-targets 8.9.1, lane/front-seat 2026-11-27; on real parties since 2026-12-28): a real player's party out-earns the same
//         party with every front hero swapped for its own ranged damage hero, on every judged ground but at most one, and there by at most
//         V4_ANSWER_MAX (V4-1's one-ground rule: "the frontless four is a real build for a ground that asks for it"). Read on Bold at Depth 25,
//         3 seeds x 2 h, the party set to the ground's reference Level (tools/real-parties/front-seat.mjs).
//         WHY REAL PARTIES: this file's made-up fours (MID kits, Steady at the held depth) stopped reading this one when packs came (v0.3.58): three
//         mages and a healer led on ten grounds, by up to 12%, where real parties on those same ten earned 1.3 to 3.2x with their front heroes (24 of the 25 grounds; Bellstone Cut
//         pays its party 6% more with nobody in front: the one ground). The
//         made-up reading is still printed beside it, and still judged by V4-1 and V4-2.
// JUDGED ONLY ON A GROUND OF BASE TIER 1 OR MORE (the designer's ruling 29-tuning-pass.md 7.5, read for V4 as it reads for C-2;
// lane/scale-grounds-2, 2026-11-23): a ground whose base is tier 0 (DANGER_GROUNDS gearLevel under GEAR_STEPS.tierSteps: the Mill Cellar,
// Meadowbrook Thicket) is the starting kit, where a Level 3 hero has no style yet to mix, so a lineup reading there is not a lineup
// question (the Cellar's mage four read 1.04 of the mixed four, its healers 1.02). Those grounds are not measured, and printed as not
// judged; every ground of base tier 1 or more is, both claims (judgedOf, its boundary held by two cases in --mutate).
// Measured 2026-11-22 on muster_barrows, Level 60, 3 seeds x 2 h: mixed 0.88x the hours table; healer x4 0.58x, mage x4 0.43x,
// hammer x4 0.19x, bow x4 0.19x.
//
//   node tests/lineup-v4.mjs                 the guard (12 grounds x 12 cells x 3 seeds: the one_each lineup is the mixed four's own cell, read
//                                            once; the two tank fours, 2026-12-11, are two more; 28-43 min on a 4-core runner before them)
//   node tests/lineup-v4.mjs --mutate        planted readings, and two engine mutants: the one-style fours 40 Levels over the mixed one must win
//                                            (V4-1), and the frontless real parties 40 Levels over the fronted must win (V4-3)
//   node tests/lineup-v4.mjs --keep-world    the guard, and its measured world written for the --mutate after it (WORLD_FILE)
//   node tests/lineup-v4.mjs --mutate --reuse-world   the planted readings on that world, not a second measure of the same cells
//   node tests/lineup-v4.mjs --measure --shard=K/N    every Nth judged ground from the Kth, measured and written, nothing judged
//   node tests/lineup-v4.mjs --joined=N               the guard on those N parts
// THE PROOF COSTS ONE MEASURE, NOT THREE (lane/ci-reds-1127): --mutate measured the shipped world again (the plain run's exact cells, 39 min)
// and then the whole world again with the one-style fours 40 Levels up (39 min more, though only the mono cells move), 78 min past client-guards-6's
// 79 once V4-1 is green. CI hands the plain run's world over in the one step (--keep-world, --reuse-world: the same checkout, seconds
// apart), and the engine mutant plays only the one-style fours, 40 Levels up, on two grounds where none wins (two wins are red whatever
// the shipped game's one answer is). Run alone, --mutate measures its own world as before.
// THE MEASURE IS THREE JOBS' (2026-12-23): 59 of client-guards-6's 73 minutes were the first readings of every cell, the longest job of the
// night. client-guards-8, -9 and -10 each measure every third ground and hand it on as an artifact (`--measure --shard=K/3`, PARTS_DIR);
// client-guards-6 waits for them, judges the whole world and proves it (--joined). No claim is judged on a
// part: V4-1, V4-2 and V4-3 each read every ground. A part that never came, or is not of this game's grounds, is measured there instead.
// ci-step: client-guards-8 | Lineups, every third ground from the first - measured for client-guards-6 to judge
// ci-run: node tools/mutant-gate.mjs node tests/lineup-v4.mjs --measure --shard=1/3
// ci-step: client-guards-9 | Lineups, every third ground from the second - measured for client-guards-6 to judge
// ci-run: node tools/mutant-gate.mjs node tests/lineup-v4.mjs --measure --shard=2/3
// ci-step: client-guards-10 | Lineups, every third ground from the third - measured for client-guards-6 to judge
// ci-run: node tools/mutant-gate.mjs node tests/lineup-v4.mjs --measure --shard=3/3
// ci-step: client-guards-6 | Lineups (V4, T-03 retired) - a mixed four beats a four of one style at its held depth
// ci-run: node tools/mutant-gate.mjs node tests/lineup-v4.mjs --joined=3 --keep-world
// ci-run: node tools/mutant-gate.mjs node tests/lineup-v4.mjs --mutate --reuse-world
// mutant-anchors: none — every mutant is a planted reading or an engine cell played in memory, never a file
// ════════════════════════════════════════════════════════════════════════
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cpus, tmpdir } from 'node:os';
import { mkdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { isMain } from './_is-main.mjs';
import { DANGER_GROUNDS, GEAR_STEPS, DEPTH_FOUR } from '../src/data/danger.js';
import { HUNT_GROUNDS } from '../src/data/hunt-grounds.js';
import { rowOf } from '../src/core/hunt/monster-roles.js';
import { STYLES as STYLE_ROWS } from '../tools/balance-sim/styles.mjs';
import { playCells } from '../tools/balance-program/redesign/held-four.mjs';
import { frontSeat } from '../tools/real-parties/front-seat.mjs';
import { refLevelOf } from './level-curve.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const MIXED = ['hammer', 'bow', 'mage', 'healer'];
export const STYLES = ['hammer', 'bow', 'mage', 'healer'];
/* V4-2's lineups: mixed fours of different shapes (one of each, and each with one seat doubled), and the FRONTLESS FOURS (12-targets
   8.9.1): a healer behind three of one ranged style, no seat in the front row.
   THE TANK FRONTS TWO (designer, lane/d-tower-dials 2026-12-11; 12-targets 8.9.1 "A tank and a healer are how a four goes deep"): the
   tank's mixed four and the tank with two mages. V4-3 asks whether the FRONT SEAT beats no front, and the front seat 8.9.1 names is a tank,
   not a hammer (a damage seat in plate with no Challenge). After one claim a tile (lane/ring-dance) a tank four holds deeper than every
   hammer or frontless four on all twelve grounds (Muster 649 and 664 against the frontless mages' 618), while the best hammer-fronted
   four fell under the frontless mage four on Muster (1.137x) and Wyvern Roost (1.017x). PRIORITY_BOARD 2026-12-11 item 5 */
export const LINEUPS = {
  one_each: MIXED,
  two_hammers: ['hammer', 'hammer', 'mage', 'healer'],
  two_bows: ['hammer', 'bow', 'bow', 'healer'],
  two_mages: ['hammer', 'mage', 'mage', 'healer'],
  tank_mixed: ['tank', 'bow', 'mage', 'healer'],
  tank_mages: ['tank', 'mage', 'mage', 'healer'],
  frontless_mages: ['mage', 'mage', 'mage', 'healer'],
  frontless_bows: ['bow', 'bow', 'bow', 'healer'],
};

/* the given four's lineup (danger.js DEPTH_FOUR, a shield, a bow, a mage and a healer): V4-1's second mixed four */
export const GIVEN_ID = Object.keys(LINEUPS).find((id) => LINEUPS[id].join() === DEPTH_FOUR.join());
if (!GIVEN_ID) throw new Error('lineup-v4: no lineup is the given four (src/data/danger.js DEPTH_FOUR ' + DEPTH_FOUR.join(', ') + ')');
/** V4-1's reference on ground `g`: the better of the mixed four (one of each) and the given four, as { name, xp }. Pure. */
export const refOf = (w, g) => {
  const mx = w.mixed[g], gv = w.lineups && w.lineups[g] ? w.lineups[g][GIVEN_ID] : undefined;
  return Number.isFinite(gv) && gv > mx ? { name: 'the given four (' + DEPTH_FOUR.join(', ') + ')', xp: gv } : { name: 'the mixed four', xp: mx };
};

/** Does a four of `styles` seat a hero in the FRONT ROW (the engine's own row rule, monster-roles.js rowOf, on each style's role)? Pure. */
export const frontedOf = (styles) => styles.some((s) => rowOf({ role: STYLE_ROWS[s].role }) === 'front');
/** ...and a healer? Pure. */
const healedOf = (styles) => styles.some((s) => STYLE_ROWS[s].role === 'healer');
/** Every four the world measured on ground `g`, as [name, styles, Level XP a head an hour]: the mixed four, the one-style fours and
    V4-2's lineups (one_each is the mixed four's own cell). Pure. */
const foursOf = (w, g) => [['the mixed four', MIXED, w.mixed[g]], ...STYLES.map((s) => ['the four of ' + s, [s, s, s, s], w.mono[g] && w.mono[g][s]]),
  ...(w.lineups ? Object.entries(LINEUPS).filter(([id]) => id !== 'one_each').map(([id, st]) => [id, st, w.lineups[g] && w.lineups[g][id]]) : [])];
const SEEDS = 3, HOURS = 2;
/* one worker a core: the parent only waits on them (held-four.mjs's default leaves a core idle, a quarter of a 4-core runner) */
const WORKERS = Math.max(1, Math.min(8, cpus().length));
/* the plain run's measured world, handed to the --mutate after it in the same CI step; older than this is never read */
export const WORLD_FILE = join(tmpdir(), 'hr-lineup-v4-world.json');
const WORLD_MAX_AGE_MS = 6 * 3600 * 1000;
/* where --measure leaves its part and --joined finds them (smoke.yml's artifact steps name this folder) */
export const PARTS_DIR = join(tmpdir(), 'hr-lineup-v4-parts');
const partFile = (k, n) => join(PARTS_DIR, `${k}-of-${n}.json`);
/** The grounds of part `k` of `n`: every nth judged ground from the kth. N parts hold each ground once. Pure. */
export const groundsOfPart = (grounds, k, n) => grounds.filter((_, i) => i % n === k - 1);
/** Why `part` is not part k of n of this game's judged world, or null. A part holds a finite reading of every cell of its own grounds. Pure. */
export function badPart(part, base, k, n) {
  if (!part || typeof part !== 'object' || !part.mixed || !part.mono || !part.lineups || !part.seats) return 'it holds no world';
  if (JSON.stringify(part.base) !== JSON.stringify(base)) return 'it was measured on other grounds than this game\'s';
  const mine = groundsOfPart(judgedOf(base), k, n);
  for (const key of ['mixed', 'mono', 'lineups', 'seats']) if (Object.keys(part[key]).join() !== mine.join()) return `its ${key} are not ${mine.join(', ')}`;
  const gap = mine.find((g) => ![part.mixed[g], ...STYLES.map((s) => part.mono[g][s]), ...Object.keys(LINEUPS).map((id) => part.lineups[g][id]), part.seats[g].front, part.seats[g].nofront].every(Number.isFinite));
  return gap ? `${gap} was not measured whole` : null;
}
/** The parts as one world, its grounds in the game's own order. Pure. */
export function joinParts(base, parts) {
  const all = (key) => Object.assign({}, ...parts.map((p) => p[key]));
  const inOrder = (o) => Object.fromEntries(judgedOf(base).map((g) => [g, o[g]]));
  return { base, mixed: inOrder(all('mixed')), mono: inOrder(all('mono')), lineups: inOrder(all('lineups')), seats: inOrder(all('seats')) };
}
/* V4-1's one ground (the designer, lane/designer-reads-1123 2026-11-23, 29-tuning-pass.md 7.3): a four of one style that wins ONE scale
   ground is that ground's answer, a theorycrafted build Tyler's rulings never squeeze (the healer four on the Bone Wing, 1.105: it holds
   the band's top with no death). It may win there by at most this much. Winning a second ground, or one by more, is a monoculture */
export const V4_ANSWER_MAX = 1.15;
/* ONE GROUND MORE, BY NAME (Tyler 2026-12-23, "Yes it's totally fine"): four mages earn 1.4% over the given four in the Greenfire Smelter (12 seeds,
   175,547 against 173,045), beside Wyvern Roost's four healers. A win there by this much or less is not counted as a ground won; by more, it is.
   The tank with two mages and a healer still earns 8% over the four mages there. No other ground has a row here without the owner's word */
export const V4_1_ALLOWED = Object.freeze({ greenfire_smelter: 1.03 });

/** The grounds V4 judges, of `base` ({ ground: its base item Level, DANGER_GROUNDS gearLevel }): base tier 1 or more (29 7.5). Pure. */
export const judgedOf = (base) => Object.keys(base).filter((g) => Number.isInteger(base[g]) && base[g] >= GEAR_STEPS.tierSteps);

/** Every failed claim. w = { base: {g: gearLevel}, mixed: {g: xp}, mono: {g: {style: xp}}, lineups: {g: {id: xp}} | null,
    seats: {g: {party, front, nofront}} | null (a planted world that asks another claim) }, read on the
    grounds judgedOf(w.base) keeps. Pure. */
export function judge(w) {
  const out = [];
  const wins = [];
  const grounds = judgedOf(w.base);
  for (const g of grounds) {
    const mx = w.mixed[g];
    if (!Number.isFinite(mx)) { out.push(`V4-1: ${g}: the mixed four was not measured`); continue; }
    for (const s of STYLES) {
      const x = w.mono[g] && w.mono[g][s];
      if (!Number.isFinite(x)) { out.push(`V4-1: ${g}: the four of ${s} was not measured`); continue; }
      const ref = refOf(w, g);
      if (!(x < ref.xp) && !(Object.hasOwn(V4_1_ALLOWED, g) && x <= ref.xp * V4_1_ALLOWED[g])) wins.push({ g, s, x, mx: ref.xp, rn: ref.name });
    }
  }
  /* one ground may have its one-style answer, inside V4_ANSWER_MAX; a second ground, or a wider win, is red (every win is named) */
  const winGrounds = new Set(wins.map((v) => v.g));
  for (const v of wins) {
    const why = winGrounds.size > 1 ? `one-style fours win ${winGrounds.size} grounds (at most one)` : `over ${V4_ANSWER_MAX}x on its one ground`;
    if (winGrounds.size > 1 || !(v.x <= v.mx * V4_ANSWER_MAX)) out.push(`V4-1: ${v.g}: four of ${v.s} earns ${Math.round(v.x)} Level XP a head an hour, ${v.rn} ${Math.round(v.mx)}: ${why}`);
  }
  if (grounds.length >= 2) {
    const tops = grounds.map((g) => {
      const row = (w.lineups && w.lineups[g]) || {};
      const ids = Object.keys(LINEUPS).filter((id) => Number.isFinite(row[id]));
      if (ids.length < Object.keys(LINEUPS).length) { out.push(`V4-2: ${g}: not every lineup was measured`); return null; }
      return ids.reduce((a, b) => (row[b] > row[a] ? b : a));
    });
    if (tops.every((t) => t && t === tops[0])) out.push(`V4-2: ${tops[0]} is the best lineup on every scale ground (${grounds.join(', ')}): no lineup may be best everywhere`);
  }
  /* V4-3 (the front seat): the real party out-earns itself with nobody in front. A win without is that ground's answer under V4-1's one-ground
     rule: on one ground, by at most V4_ANSWER_MAX; a second ground, or a wider win, is red. A tie is a win without */
  const fl = [];
  if (w.seats) for (const g of grounds) {
    const s = w.seats[g] || {};
    if (!Number.isFinite(s.front) || !Number.isFinite(s.nofront)) out.push(`V4-3: ${g}: the real party was not measured`);
    else if (!(s.front > s.nofront)) fl.push([g, s]);
  }
  for (const [g, s] of fl) if (fl.length > 1 || !(s.nofront <= s.front * V4_ANSWER_MAX)) {
    out.push(`V4-3: ${g}: ${s.party} earns ${Math.round(s.nofront)} Level XP an hour with nobody in front, ${Math.round(s.front)} with its front heroes: `
      + (fl.length > 1 ? `it wins ${fl.length} grounds (at most one)` : `over ${V4_ANSWER_MAX}x on its one ground`));
  }
  return out;
}

/** The world on the engine. The engine mutant plays only the one-style fours, `levelUp` Levels over the rest, on grounds `only.grounds`, returned
    as { mono: { g: { style: xp } } } and read into a measured world. The one_each lineup is the mixed four's own cell (the same styles on the same seeds), read once. */
const baseNow = () => Object.fromEntries(Object.entries(DANGER_GROUNDS).map(([g, row]) => [g, row.gearLevel]));
const levelsOf = (grounds) => Object.fromEntries(grounds.map((g) => [g, refLevelOf(g)]));
async function measure({ levelUp = 0, only = null, part = null } = {}) {
  const base = baseNow();
  const judged = judgedOf(base);
  const grounds = only ? only.grounds : part ? groundsOfPart(judged, ...part) : judged;
  const cells = [];
  for (const g of grounds) {
    const L = refLevelOf(g);
    if (!Number.isInteger(L)) throw new Error(`lineup-v4: scale ground ${g} has no reference Level (tests/level-curve.mjs REF_LEVEL)`);
    /* A GROUND WHOSE HUNT ENDS AT A LEVEL (hunt-grounds.js endsAtLevel: the Mill Cellar's at 5) holds every four at its Level (held-four.mjs
       holdLevel, as tests/level-curve.mjs C7 does): a Level 3 four is outgrown inside the window, so every four would read the same XP, the
       XP to the exit over two hours (4,574 a head an hour, mixed and mage alike), and V4 would judge the exit, not the lineup */
    const hold = Number.isInteger(HUNT_GROUNDS[g] && HUNT_GROUNDS[g].endsAtLevel) ? { holdLevel: true } : {};
    const cell = (id, styles, up = 0) => cells.push({ id, ground: g, L: L + up, styles, risk: 'steady', hours: HOURS, seeds: SEEDS, ...hold });
    if (!only) cell(`${g}:mixed`, MIXED);
    for (const s of STYLES) cell(`${g}:mono:${s}`, [s, s, s, s], levelUp);
    if (!only && judged.length >= 2) for (const [id, st] of Object.entries(LINEUPS)) {
      if (id !== 'one_each') cell(`${g}:line:${id}`, st);
    }
  }
  const r = await playCells(ROOT, cells, { workers: WORKERS });
  if (only) return { mono: Object.fromEntries(grounds.map((g) => [g, Object.fromEntries(STYLES.map((s) => [s, r[`${g}:mono:${s}`].xpHeadH]))])) };
  const w = { base, mixed: {}, mono: {}, lineups: judged.length >= 2 ? {} : null, seats: await frontSeat(ROOT, levelsOf(grounds), { seeds: SEEDS, hours: HOURS, jobs: WORKERS }) };
  for (const g of grounds) {
    w.mixed[g] = r[`${g}:mixed`].xpHeadH;
    w.mono[g] = Object.fromEntries(STYLES.map((s) => [s, r[`${g}:mono:${s}`].xpHeadH]));
    if (w.lineups) w.lineups[g] = Object.fromEntries(Object.keys(LINEUPS).map((id) => [id, id === 'one_each' ? w.mixed[g] : r[`${g}:line:${id}`].xpHeadH]));
  }
  return w;
}

/** What the made-up fours say of the front seat, printed and not judged (V4-3's header): the grounds their best frontless four leads. Pure. */
const madeUpFront = (w) => judgedOf(w.base).flatMap((g) => {
  const best = (keep) => Math.max(...foursOf(w, g).filter(([, st]) => keep(st)).map(([, , x]) => x)), k = best((st) => !frontedOf(st)) / best((st) => frontedOf(st) && healedOf(st));
  return k >= 1 ? [`${g} ${k.toFixed(2)}x`] : [];
});

/** The plain run's world (--reuse-world), or null: no file, a file this old, or one that is not a world. */
function keptWorld() {
  try {
    if (Date.now() - statSync(WORLD_FILE).mtimeMs > WORLD_MAX_AGE_MS) return null;
    const w = JSON.parse(readFileSync(WORLD_FILE, 'utf8'));
    return w && w.base && w.mixed && w.mono && w.seats ? w : null;
  } catch { return null; }
}

/** The world from its N parts. One that is missing, old, or not this game's is measured here: it takes its time, and nothing is judged without it. */
async function joined(n) {
  const base = baseNow(), parts = [];
  for (let k = 1; k <= n; k++) {
    let part = null, why;
    try {
      if (Date.now() - statSync(partFile(k, n)).mtimeMs > WORLD_MAX_AGE_MS) throw new Error('it is over 6 hours old');
      part = JSON.parse(readFileSync(partFile(k, n), 'utf8'));
      why = badPart(part, base, k, n);
    } catch (e) { why = e.code === 'ENOENT' ? 'no job handed it over' : e.message; }
    if (why) console.log(`${process.env.GITHUB_ACTIONS ? '::warning::' : ''}lineup-v4 --joined: part ${k} of ${n} is measured here: ${why}`);
    parts.push(why ? await measure({ part: [k, n] }) : part);
  }
  return joinParts(base, parts);
}

async function mutate(argv) {
  const kept = argv.includes('--reuse-world') ? keptWorld() : null;
  console.log(kept ? `lineup-v4 --mutate: the plain run's measured world (${WORLD_FILE})` : 'lineup-v4 --mutate: measuring the world');
  const w = kept || await measure();
  if (judge(w).length) { console.error('lineup-v4 --mutate: the shipped game already fails (run the guard)'); process.exit(1); }
  const G = judgedOf(w.base);
  const g = G[0];
  /* the grounds where a one-style four already wins (at most one on the shipped game) are left as measured; plants go on the others */
  const clean = G.filter((x) => STYLES.every((s) => w.mono[x][s] < refOf(w, x).xp));
  const [c1, c2] = clean;
  const monoAt = (gg, s, k) => ({ ...w, mono: { ...w.mono, [gg]: { ...w.mono[gg], [s]: refOf(w, gg).xp * k } } });
  const both = (s, k) => { const a = monoAt(c1, s, k); return { ...a, mono: { ...a.mono, [c2]: { ...a.mono[c2], [s]: refOf(w, c2).xp * k } } }; };
  /* THE GIVEN FOUR IS V4-1's SECOND MIXED FOUR (lane/v0313-depth): on c1 and c2 the given four earns 1.2x the one of each and a four of healers
     `k` of the one of each. Under the given four it is green (the one-style four lost to a mixed four); over it too, two grounds, red */
  const givenOver = (k) => {
    let m = w;
    for (const gg of [c1, c2]) m = { ...m, lineups: { ...m.lineups, [gg]: { ...m.lineups[gg], [GIVEN_ID]: w.mixed[gg] * 1.2 } }, mono: { ...m.mono, [gg]: { ...m.mono[gg], healer: w.mixed[gg] * k } } };
    return m;
  };
  const flat = { hammer: 1, bow: 1, mage: 1, healer: 1 };
  /* a planted ground's lineups: every V4-2 lineup at `fill`, the named ones over it */
  const lines = (fill, over = {}) => ({ ...Object.fromEntries(Object.keys(LINEUPS).map((id) => [id, fill])), ...over });
  const two = (topA, topB) => ({ base: { g1: 20, g2: 20 }, mixed: { g1: 10, g2: 10 }, mono: { g1: flat, g2: flat },
    lineups: { g1: lines(5, { [topA]: 9 }), g2: lines(5, { [topB]: 9 }) } });
  /* THE BASE-TIER BOUNDARY (29 7.5): a one-style four 5% over the mixed four on a ground of base `b`, beside the same answer on a tier 8
     ground (one judged answer). Judged at item Level 20 (tier 1) it is a second ground's win, red; at 0 (tier 0) it is not judged, green */
  const beside = (b) => ({ base: { g0: b, g8: 160 }, mixed: { g0: 10, g8: 10 }, mono: { g0: { ...flat, mage: 10.5 }, g8: { ...flat, healer: 10.5 } },
    lineups: { g0: lines(5, { two_mages: 9 }), g8: lines(5, { two_bows: 9 }) } });
  /* THE OWNER'S ONE GROUND (V4_1_ALLOWED): mages at `k` of the mixed four on ground `id`, beside another ground's one-style answer */
  const allowed = (id, k) => ({ base: { [id]: 40, g8: 160 }, mixed: { [id]: 100, g8: 10 }, mono: { [id]: { ...flat, mage: 100 * k }, g8: { ...flat, healer: 10.5 } },
    lineups: { [id]: lines(5, { two_mages: 9 }), g8: lines(5, { two_bows: 9 }) } });
  /* V4-3's plants go on the grounds where no party wins with nobody in front (the shipped game may have one such answer, left as measured) */
  const cleanF = G.filter((x) => w.seats[x].nofront < w.seats[x].front), [f1, f2] = cleanF;
  const seatsAt = (k, ...on) => ({ ...w, seats: { ...w.seats, ...Object.fromEntries(on.map((x) => [x, { ...w.seats[x], nofront: w.seats[x].front * k }])) } });
  /* [name, the world, red?, the claim it judges (its own lines only; null: every claim)] */
  const cases = [
    ['V4-1 a four of healers ties the mixed four on two grounds', both('healer', 1), true, 'V4-1'],
    ['V4-1 a four of mages beats the mixed four by 20% on one ground', monoAt(c1, 'mage', 1.2), true, 'V4-1'],
    ['V4-1 a one-style answer on a second ground beside the shipped one', clean.length < G.length ? monoAt(c1, 'bow', 1.05) : both('bow', 1.05), true, 'V4-1'],
    ['control: a four of mages beats the mixed four by 10% on one ground', clean.length === G.length ? monoAt(c1, 'mage', 1.1) : w, false, 'V4-1'],
    ['V4-1 a one-style answer on a ground of base tier 1 beside another ground\'s (tier 1 is judged)', beside(GEAR_STEPS.tierSteps), true, 'V4-1'],
    ['control: a four of healers over the one of each but under the given four on two grounds (V4-1 reads the better mixed four)', w.lineups ? givenOver(1.1) : w, false, 'V4-1'],
    ['V4-1 a four of healers over the given four too, on two grounds', w.lineups ? givenOver(1.25) : both('healer', 1), true, 'V4-1'],
    ['control: a one-style answer on a ground of base tier 0 beside another ground\'s (tier 0 is not judged, 29 7.5)', beside(0), false, null],
    ['control: four mages 3% over in the Greenfire Smelter beside another ground\'s answer', allowed('greenfire_smelter', 1.03), false, 'V4-1'],
    ['V4-1 four mages 4% over in the Greenfire Smelter beside another ground\'s answer', allowed('greenfire_smelter', 1.04), true, 'V4-1'],
    ['V4-1 four mages 1% over on a ground the owner never named', allowed('quickthorn_maze', 1.01), true, 'V4-1'],
    ['V4-1 one style never measured', { ...w, mono: { ...w.mono, [g]: { ...w.mono[g], bow: undefined } } }, true, 'V4-1'],
    ['V4-1 the mixed four never measured', { ...w, mixed: { ...w.mixed, [g]: undefined } }, true, 'V4-1'],
    ['V4-2 one lineup tops both of two grounds', two('two_mages', 'two_mages'), true, 'V4-2'],
    ['V4-2 a ground with a lineup unmeasured', { ...two('two_mages', 'two_bows'), lineups: { ...two('two_mages', 'two_bows').lineups, g2: { one_each: 5 } } }, true, 'V4-2'],
    ['control: two grounds, two different best lineups', two('two_mages', 'two_bows'), false, null],
    ['V4-2 the frontless four tops both of two grounds', two('frontless_mages', 'frontless_mages'), true, 'V4-2'],
    /* one ground cut from the measured world: V4-2 is not judged with a single ground (R10 opened more, so the cut is explicit) */
    ['control: one scale ground, V4-2 not judged', { ...w, base: { [g]: w.base[g] }, lineups: null }, false, null],
    ['V4-2 every ground measured but one lineup missing on the real world', w.lineups ? { ...w, lineups: { ...w.lineups, [g]: { ...w.lineups[g], two_bows: undefined } } } : { ...two('two_mages', 'two_bows'), lineups: { g1: two('two_mages', 'two_bows').lineups.g1, g2: {} } }, true, 'V4-2'],
    ['V4-3 the party ties itself with nobody in front on two grounds', seatsAt(1, f1, f2), true, 'V4-3'],
    ['V4-3 the party earns 20% more with nobody in front on one ground', seatsAt(1.2, f1), true, 'V4-3'],
    ['control: the party earns 10% more with nobody in front on one ground', cleanF.length === G.length ? seatsAt(1.1, f1) : w, false, 'V4-3'],
    ['V4-3 a second ground beside the shipped game\'s one answer', cleanF.length < G.length ? seatsAt(1.05, f1) : seatsAt(1.05, f1, f2), true, 'V4-3'],
    ['V4-3 the party with nobody in front never measured', seatsAt(NaN, f1), true, 'V4-3'],
  ];
  let miss = 0;
  for (const [name, m, wantRed, claim] of cases) {
    const red = judge(m).filter((x) => !claim || x.startsWith(claim)).length > 0;
    const ok = red === wantRed;
    console.log(`  ${ok ? 'ok  ' : 'MISS'} ${name}`);
    if (!ok) miss += 1;
  }
  /* THE ENGINE: every one-style four 40 Levels over the mixed four must out-earn it at least once (the measure can see a winner) */
  {
    const two = clean.length >= 2 ? [c1, c2] : G;
    const played = await measure({ levelUp: 40, only: { grounds: two } });
    const up = { ...w, mono: { ...w.mono, ...played.mono } };
    const red = judge(up).filter((x) => x.startsWith('V4-1'));
    console.log(`  ${red.length ? 'ok  ' : 'MISS'} V4-1 on the engine: one-style fours 40 Levels over the mixed four on ${two.join(', ')}${red.length ? ` (${red.length} red)` : ''}`);
    if (!red.length) miss += 1;
  }
  /* ...and the real party with nobody in front, 40 Levels over the one with its front heroes, must out-earn it (the measure can see such a win) */
  {
    const two = cleanF.length >= 2 ? [f1, f2] : G;
    const red = judge({ ...w, seats: { ...w.seats, ...await frontSeat(ROOT, levelsOf(two), { seeds: 1, hours: 1, jobs: WORKERS, frontlessUp: 40 }) } }).filter((x) => x.startsWith('V4-3'));
    console.log(`  ${red.length ? 'ok  ' : 'MISS'} V4-3 on the engine: the parties with nobody in front 40 Levels up on ${two.join(', ')}${red.length ? ` (${red.length} red)` : ''}`);
    if (!red.length) miss += 1;
  }
  /* THE PARTS (2026-12-23): cut in three and joined, the world is the one that was cut; a part that is not whole, or not this game's, is
     refused (and measured again), so no ground is judged on a reading nobody took */
  if (w.lineups) {
    const base = w.base, cut = (k, n, at = w) => ({ base: at.base, ...Object.fromEntries(['mixed', 'mono', 'lineups', 'seats'].map((key) => [key, Object.fromEntries(groundsOfPart(judgedOf(base), k, n).map((x) => [x, at[key][x]]))])) });
    const three = [1, 2, 3].map((k) => cut(k, 3)), p1 = three[0], first = Object.keys(p1.mixed)[0];
    for (const [name, ok] of [
      ['three parts joined are the world they were cut from', JSON.stringify(joinParts(base, three)) === JSON.stringify({ base, mixed: w.mixed, mono: w.mono, lineups: w.lineups, seats: w.seats }) && three.every((p, i) => badPart(p, base, i + 1, 3) === null)],
      ['every ground is in one part', G.every((x) => three.filter((p) => x in p.mixed).length === 1)],
      ['a part under another part\'s number is refused', /its mixed are not/.test(badPart(p1, base, 2, 3))],
      ['a part of a game with another ground is refused', /other grounds/.test(badPart({ ...p1, base: { ...base, moved: 20 } }, base, 1, 3))],
      ['a part with a cell nobody played is refused', /not measured whole/.test(badPart({ ...p1, mono: { ...p1.mono, [first]: { ...p1.mono[first], bow: null } } }, base, 1, 3))],
      ['a part with a lineup missing is refused', /not measured whole/.test(badPart({ ...p1, lineups: { ...p1.lineups, [first]: { one_each: 1 } } }, base, 1, 3))],
      ['a part with no real party on a ground is refused', /not measured whole/.test(badPart({ ...p1, seats: { ...p1.seats, [first]: { front: 1 } } }, base, 1, 3))],
      ['an empty part is refused', badPart(null, base, 1, 3) !== null && badPart({}, base, 1, 3) !== null]]) {
      console.log(`  ${ok ? 'ok  ' : 'MISS'} ${name}`);
      if (!ok) miss += 1;
    }
  }
  if (miss) { console.error(`\nlineup-v4 --mutate: ${miss} case(s) wrong`); process.exit(1); }
  console.log(`\nlineup-v4 --mutate: all ${cases.length + 2} cases judged as they must be`);
}

async function main(argv) {
  if (argv.includes('--mutate')) return mutate(argv);
  const num = (re) => argv.map((a) => re.exec(a)).find(Boolean)?.slice(1).map(Number);
  if (argv.includes('--measure')) {
    const part = num(/^--shard=(\d+)\/(\d+)$/);
    if (!part || part[0] < 1 || part[0] > part[1]) { console.error('lineup-v4 --measure: want --shard=K/N, 1 <= K <= N'); process.exit(2); }
    const got = await measure({ part }), why = badPart(got, got.base, ...part);
    if (why) { console.error(`lineup-v4 --measure: HARNESS: ${why}`); process.exit(2); }
    mkdirSync(PARTS_DIR, { recursive: true });
    writeFileSync(partFile(...part), JSON.stringify(got));
    console.log(`lineup-v4 --measure: part ${part.join(' of ')} (${Object.keys(got.mixed).join(', ')}) -> ${partFile(...part)}`);
    return;
  }
  const parts = num(/^--joined=(\d+)$/);
  if (!parts && argv.some((a) => a.startsWith('--joined'))) { console.error('lineup-v4: want --joined=N'); process.exit(2); }
  const w = parts ? await joined(parts[0]) : await measure();
  if (argv.includes('--keep-world')) writeFileSync(WORLD_FILE, JSON.stringify(w));
  const out = judge(w);
  for (const x of out) console.error('✗ ' + x);
  const G = judgedOf(w.base), skipped = Object.keys(w.base).filter((g) => !G.includes(g));
  const line = G.map((g) => `${g}: mixed ${Math.round(w.mixed[g])}${w.lineups ? `, given ${Math.round(w.lineups[g][GIVEN_ID])}` : ''}, ${STYLES.map((s) => `${s} x4 ${Math.round(w.mono[g][s])}`).join(', ')}`).join('; ');
  console.log('the front seat on real parties, Level XP an hour with nobody in front over with: ' + G.map((g) => `${g} ${(w.seats[g].nofront / w.seats[g].front).toFixed(2)}`).join(', '));
  console.log('the made-up fours\' frontless best leads, not judged: ' + (madeUpFront(w).join(', ') || 'nowhere'));
  if (out.length) { console.error(`lineup-v4: ${out.length} claim(s) red`); process.exit(1); }
  console.log(`lineup-v4: green (${line} Level XP a head an hour${G.length < 2 ? '; V4-2 not judged: one judged ground' : ''}${skipped.length ? `; not judged, base tier 0 (29 7.5): ${skipped.join(', ')}` : ''})`);
}

if (isMain(import.meta.url)) main(process.argv.slice(2)).catch((e) => { console.error(e); process.exit(2); });
