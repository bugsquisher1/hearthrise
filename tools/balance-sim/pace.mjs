#!/usr/bin/env node
// tools/balance-sim/pace.mjs — THE LEVEL PACE: what the Level curve costs a player, in hunting hours, measured on the
// real engine (balance layer 1; Tyler's balance ruling 2026-10-25 §2, src/data/core-model.js LEVEL_PACE).
//
//   node tools/balance-sim/sim.mjs --plan pace   [--out tools/balance-sim/out/pace]     8 careers of ~170 h: 60-90 min each,
//                                                                                       2-3 h on 4 workers (measured 10-27)
//   node tools/balance-sim/sim.mjs --plan ladder [--out tools/balance-sim/out/ladder]   96 cells in band: ~25 min on 4 workers
//   node tools/balance-sim/sim.mjs --plan pacebounds                                    optional: full box (a career ~2 h),
//                                                                                       a party of four from Level 1
//   node tools/balance-sim/pace.mjs [--pace DIR] [--ladder DIR] [--bounds DIR] [--fit] [--write] [--dash DIR]
//
// THE REFERENCE ("reasonably efficient hunting", ruling §2): a company of four as an account grows one (one kind of hunt, Tyler
// 2026-12-12): each way's first hero from Level 1, alone until its recruits join at RECRUITS.atLevel (plans.mjs companyOf), hunting
// where the game recommends (the Hunts window's default pick, as built: the default density), wearing the best gear its Level may
// wear and can get, carrying its XP and skills hour to hour (career.mjs). Per Level the reference rate is the median
// company's first-hero Level XP an hour while at that Level; the measured hours to a Level are the median style's. Past the top of
// the highest ground (the CEILING: no content, nothing to measure) the rate is LEVEL_PACE.contract, a x Level^b, the
// trend of the grounds in their own bands (the 'ladder' plan): what a new ground must pay for the curve to hold.
//
//   --fit    the minimax fit of LEVEL_CURVE's brackets (their start Levels kept) to LEVEL_PACE.targets on the reference
//            rate (a small LP, lp.mjs), with the early Levels held where the tutorial says they are (LEVEL_PACE.early),
//            printed as the data rows to paste; the fit is never written into src/data by this tool
//   --fit-past  with --fit: hold `first` and every bracket starting under the ceiling as they are, re-fit only the
//            brackets past it (a new contract): the careers never pass the ceiling, so nothing needs re-measuring
//   --fit-from L  with --fit: the same hold from Level L, the floor of a new ground UNDER the ceiling (lane/b-ground-pack phase 3):
//            every bracket starting under its floor keeps what it costs, so a ground fits the curve from its own floor up and
//            never re-prices the Levels under it (re-measure first: the careers play it)
//   --late now.json --against was.json   no careers: a change that moved only the later grounds. Each Level whose recommended ground was sampled (ground-pay.mjs --measure --sample, the
//            starter four at its hold, in this checkout and in one without the change, on the same dice) takes its measured rate times what that ground now pays over what it paid; the hours to
//            a Level follow. A Level on any other ground stands. With --write. (An hour a company at each Level instead read half its pace: a company climbs to its hold over many hours)
//   --early DIR   a change that moved only the start (the Mill Cellar, the recruits): the careers of `sim.mjs --plan paceearly` in DIR give the Levels under
//            EARLY_JOIN, and every later total moves by the hours they save or add. A later ground that moved too needs --late or the whole plan. With --write
//   --write  the committed snapshot tools/balance-sim/level-pace.json that tests/level-curve.mjs judges the curve with
//   --dash   the Balance Dashboard's level data (level-pace.json, findings.json, balance-cells.csv) into DIR
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { simplex } from './lp.mjs';
import { isMain } from '../../tests/_is-main.mjs';
import { sourceQuery } from '../lib/version-stamp.mjs';
import { pairedLift } from '../balance-program/redesign/ground-pay.mjs';
import { RECRUITS } from '../../src/data/recruits.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..', '..');
export const SNAPSHOT = join(HERE, 'level-pace.json');
const u = (p) => pathToFileURL(join(ROOT, p)).href;

/* ── THE FINGERPRINT: the data a ground's Level XP an hour is made of, and where a company is sent. A change to any
   of it makes the measured pace stale (tests/level-curve.mjs C1). Monsters on the open grounds: xp, hp, level, atk,
   def (never loot); every open ground: its hunt, band, stat profile (groupFit), more monster Health (danger.js lateHealthPm), respawn and pockets (spawns and packs);
   and the Hunts window's default pick at every Level to the ceiling (its behaviour, not its source:
   a comment edit to the recommendation trips nothing, a new pick does).
   PER GROUND, UNDER THE CEILING (lane/b-ground-pack, phase 3): `ceiling` is the snapshot's (the top of the content it measured).
   Only the grounds whose floor sits under it are what the careers played, and the pick is read to it; a ground from the ceiling
   up (a new pack past the content, Level 50-65) moves neither, so it needs no re-measure and no re-fit below its floor (the pick
   is read to the Level under the ceiling: a career stops AT the ceiling, so where the window sends a hero of that Level is never
   played, and a pack from the ceiling up is exactly what it would send there): the
   brackets past the ceiling follow LEVEL_PACE.contract, which the pack's own check grades it against (tools/pack.mjs check). A
   ground under the ceiling still moves it, and a new pick at any Level to the ceiling does. With no ceiling, the top of every band. ── */
export function paceFingerprint(D, ceiling = null) {
  const all = Object.values(D.OPEN_GROUNDS).sort((a, b) => (a.id < b.id ? -1 : 1));
  const cap = ceiling == null ? Math.max(...all.map((x) => D.HUNT_INDEX[x.hunt].band[1])) : ceiling;
  const grounds = all.filter((x) => D.HUNT_INDEX[x.hunt].band[0] < cap);
  const ids = new Set();
  const g = grounds.map((x) => {
    for (const p of x.pockets) for (const s of [...(p.pack || []), ...(p.spawns || [])]) ids.add(s.monster);
    return { id: x.id, hunt: x.hunt, band: D.HUNT_INDEX[x.hunt].band, groupFit: x.groupFit, respawnMs: x.respawnMs, ...(D.healthPm(x.hunt) > 1000 ? { healthPm: D.healthPm(x.hunt) } : {}),
      pockets: x.pockets.map((p) => ({ pack: (p.pack || []).map((s) => [s.monster, s.n]), spawns: (p.spawns || []).map((s) => [s.monster, s.n]) })) };
  });
  const m = [...ids].sort().map((id) => { const r = D.MONSTERS[id] || {}; return [id, r.xp, r.hp, r.level, r.atk, r.def]; });
  const pick = Array.from({ length: cap - 1 }, (_, i) => D.recommend(i + 1));
  return createHash('sha256').update(JSON.stringify({ g, m, pick })).digest('hex').slice(0, 16);
}
export async function loadPaceData(root = ROOT) {
  const v = (p) => pathToFileURL(join(root, p)).href;
  const G = await import(v('src/data/hunt-grounds.js'));
  const { HUNT_INDEX } = await import(v('src/data/hunts.js'));
  const { MONSTERS } = await import(v('src/data/monsters.js'));
  const { BUILD } = await import(v('src/build-info.js'));
  const { recommendedHunt } = await import(v('src/shell/hunt-list.js') + sourceQuery(root));
  const { DANGER_GROUNDS, lateHealthPm } = await import(v('src/data/danger.js'));
  const healthPm = (g) => (DANGER_GROUNDS[g] ? lateHealthPm(DANGER_GROUNDS[g].refLevel) : 1000);
  return { OPEN_GROUNDS: G.OPEN_GROUNDS, HUNT_INDEX, MONSTERS, healthPm, recommend: (L) => { const r = recommendedHunt([L, L, L, L]); return r ? r.hunt : null; } };
}

/** The targets the CAREERS are held to: LEVEL_PACE.targets less the one LEVEL_PACE.newPlayer holds on the start-kit hero
    (Tyler 2026-11-20, 27-2: Level 10 in 6 hours is the new player's, tests/start-kit-pace.mjs), so the fit and level-curve
    C2/C3 never pull the careers' Level 10 back to 6 hours. */
export const careerTargets = (pace) => pace.targets.filter(([L]) => !(pace.newPlayer && L === pace.newPlayer.level));

/* ── HOURS on a curve at a rate ── */
/** Hours from Level 1 to each Level in `levels` on `xpFor` (total XP to reach a Level) at `rate(L)` Level XP an hour. */
export function hoursTo(xpFor, rate, levels) {
  const out = {};
  let h = 0, L = 1;
  for (const m of [...levels].sort((a, b) => a - b)) { for (; L < m; L++) h += (xpFor(L + 1) - xpFor(L)) / Math.max(1, rate(L)); out[m] = h; }
  return out;
}
/** The reference rate: measured per Level to the ceiling (a Level with no sample takes the nearest one below), the
    contract a L^b past it. */
export function referenceRate(snap, contract) {
  const known = Object.keys(snap.rate).map(Number).sort((a, b) => a - b);
  return (L) => {
    if (L >= snap.ceiling) return contract.a * L ** contract.b;
    let r = snap.rate[known[0]];
    for (const k of known) if (k <= L) r = snap.rate[k];
    return r;
  };
}

/* ── READING THE RUNS ── */
const readRows = (dir) => (dir && existsSync(join(dir, 'cells.jsonl')) ? readFileSync(join(dir, 'cells.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) : []);
const median = (v) => { const x = v.filter((y) => Number.isFinite(y)).sort((a, b) => a - b); if (!x.length) return null; return x.length % 2 ? x[(x.length - 1) / 2] : (x[x.length / 2 - 1] + x[x.length / 2]) / 2; };

/** Per Level, each company career's first-hero mean Level XP an hour over the chunks that STARTED at that Level (a chunk hunts the
    ground the game recommends at its start, so this is the pay of that Level's ground); a Level no chunk started at (passed
    inside one chunk) takes the chunks that spanned it. The median over styles. (Until 2026-10-28 every spanning chunk
    counted, so the Level a ground opens at read part of the ground before it: L5 at 15.8k, the Cellar's 7.7k blended into
    the Thicket's 24k.) */
function ratesOf(careers) {
  const per = {};
  for (const c of careers) {
    const t = c.trace;
    const started = {}, spanned = {};
    for (let i = 0; i < t.length; i++) {
      const from = t[i].levels[0], to = i + 1 < t.length ? t[i + 1].levels[0] : (c.reached ? c.reached[0] : from);
      (started[from] = started[from] || []).push(t[i].xpPerH[0]);
      for (let L = from; L <= to; L++) (spanned[L] = spanned[L] || []).push(t[i].xpPerH[0]);
    }
    for (const L of Object.keys(spanned)) ((per[L] = per[L] || {})[c.id] = started[L] || spanned[L]);
  }
  const out = {};
  for (const L of Object.keys(per).map(Number).sort((a, b) => a - b)) out[L] = Math.round(median(Object.values(per[L]).map((a) => a.reduce((s, x) => s + x, 0) / a.length)));
  return out;
}

/** The ladder: each ground's mean Level XP an hour in its own band (the median style per Level, then the Levels'
    mean), at its band's middle; a x L^b fitted log-log. */
function ladderOf(cells) {
  const by = {};
  for (const c of cells) {
    if (!/x=LAD/.test(c.id)) continue;
    ((by[c.ground] = by[c.ground] || { band: c.hunt.band, at: {} }).at[c.cell.level] = by[c.ground].at[c.cell.level] || []).push(c.heroes[0].levelXpPerH);
  }
  const points = Object.entries(by).map(([g, v]) => {
    const levels = Object.keys(v.at).map(Number);
    const mid = (Math.min(...levels) + Math.max(...levels)) / 2;
    return [mid, Math.round(levels.reduce((s, L) => s + median(v.at[L]), 0) / levels.length), g];
  }).sort((a, b) => a[0] - b[0]);
  if (points.length < 2) return null;
  const xs = points.map((p) => Math.log(p[0])), ys = points.map((p) => Math.log(p[1]));
  const mx = xs.reduce((s, x) => s + x, 0) / xs.length, my = ys.reduce((s, y) => s + y, 0) / ys.length;
  const b = xs.reduce((s, x, i) => s + (x - mx) * (ys[i] - my), 0) / xs.reduce((s, x) => s + (x - mx) ** 2, 0);
  return { points, a: Math.round(Math.exp(my - b * mx)), b: Math.round(b * 1000) / 1000 };
}

function careerSummary(c, levels) {
  return { party: c.party, density: Number.isInteger(c.density) ? c.density : null, hours: c.hours, reached: c.reached,
    hoursTo: Object.fromEntries(levels.map((L) => [L, c.milestones['0:' + L] ?? null])),
    deaths: c.trace.reduce((s, t) => s + t.deaths.reduce((a, b) => a + b, 0), 0), grounds: [...new Set(c.trace.map((t) => t.ground))],
    skillsAt: Object.fromEntries([10, 25, 49].map((L) => { const t = c.trace.find((x) => Math.min(...x.levels) >= L); return [L, t ? t.skills[0] : null]; })) };
}

/* ── THE FIT: LEVEL_CURVE's brackets (start Levels kept) by minimax relative error, as an LP ── */
/**
 * froms: bracket start Levels; rate(L); targets [[L, h]]; early { level, hours: [lo, hi] }; minFirst (XP of Level 1->2);
 * firstMinutes (the first Level-up at most this many minutes). Answers { curve, err } with whole-number rows.
 */
export function fitCurve({ froms, rate, targets, early, minFirst = 60, firstMinutes = 1, maxLevel = 1001, hold = null, holdFrom = null, smooth = null }) {
  /* variables: first, then per bracket rise and bend; the step at each Level is a linear combination of them */
  const NV = 1 + 2 * froms.length;
  const iRise = (b) => 1 + 2 * b, iBend = (b) => 2 + 2 * b;
  const steps = [];
  let cur = null, bi = -1;
  for (let L = 1; L <= maxLevel; L++) {
    while (bi + 1 < froms.length && froms[bi + 1] <= L) {
      bi += 1;
      if (bi === 0) { cur = new Array(NV).fill(0); cur[0] = 1; continue; }
      /* the bracket's first step: the previous bracket's step one Level further */
      const pm = L - froms[bi - 1];
      const last = steps[L - 2];
      cur = last.slice(); cur[iRise(bi - 1)] += 1; cur[iBend(bi - 1)] += pm * pm - (pm - 1) * (pm - 1);
    }
    const m = L - froms[bi];
    const v = cur.slice(); v[iRise(bi)] += m; v[iBend(bi)] += m * m;
    steps.push(v);
  }
  const hoursVec = (M) => { const h = new Array(NV).fill(0); for (let l = 1; l < M; l++) { const r = Math.max(1, rate(l)); for (let j = 0; j < NV; j++) h[j] += steps[l - 1][j] / r; } return h; };
  const H = targets.map(([M]) => hoursVec(M));
  const sc = new Array(NV).fill(0).map((_, j) => Math.max(1e-12, ...H.map((h) => Math.abs(h[j]))));
  const A = [], B = [];
  const add = (coef, t, rhs) => { A.push(coef.map((x, j) => x / sc[j]).concat([t])); B.push(rhs); };
  targets.forEach(([, h], i) => { add(H[i].map((x) => x / h), -1, 1); add(H[i].map((x) => -x / h), -1, -1); });
  froms.forEach((_, b) => { const c = new Array(NV).fill(0); c[iRise(b)] = -1; c[iBend(b)] = -1; add(c, 0, -1); });
  { const c = new Array(NV).fill(0); c[0] = -1; add(c, 0, -minFirst); }
  add(hoursVec(2), 0, firstMinutes / 60);
  if (hold) {
    /* `hold` (a curve): its `first` and every bracket starting below hold.below keep their values, so a re-fit past the
       ceiling leaves the measured part of the curve as it was measured */
    const fix = (j, v) => { const c = new Array(NV).fill(0); c[j] = 1; add(c, 0, v); add(c.map((x) => -x), 0, -v); };
    fix(0, hold.first);
    froms.forEach((from, b) => { const hb = hold.brackets.find((x) => x.from === from); if (hb && from < hold.below) { fix(iRise(b), hb.rise); fix(iBend(b), hb.bend); } });
  }
  if (holdFrom) {
    /* `holdFrom` { level, curve, step }: every bracket from `level` on keeps its rise and bend, and the step at `level`
       (which the brackets below it hand on) stays `step`, so every Level from there costs what it did */
    const fix = (j, v) => { const c = new Array(NV).fill(0); c[j] = 1; add(c, 0, v); add(c.map((x) => -x), 0, -v); };
    froms.forEach((from, b) => { const hb = holdFrom.curve.brackets.find((x) => x.from === from); if (hb && from >= holdFrom.level) { fix(iRise(b), hb.rise); fix(iBend(b), hb.bend); } });
    const s = steps[holdFrom.level - 1];
    add(s, 0, holdFrom.step); add(s.map((x) => -x), 0, -holdFrom.step);
  }
  if (smooth) {
    /* THE CLIMB'S SMOOTHNESS: `smooth` is a list of bands { from, to, lo, hi }: for every Level L from `from` to `to`, the
       hours Level L+1 takes (its step over the reference rate) are between lo and hi times the hours Level L takes (lo 0:
       no floor) — a smooth climb, no flat run and then a wall */
    const tv = (L) => steps[L - 1].map((x) => x / Math.max(1, rate(L)));
    for (const band of smooth) {
      for (let L = band.from; L <= band.to; L++) {
        const a = tv(L), b = tv(L + 1);
        if (band.hi) add(b.map((x, j) => x - band.hi * a[j]), 0, 0);
        if (band.lo) add(b.map((x, j) => band.lo * a[j] - x), 0, 0);
      }
    }
  }
  if (early && !(hold && early.level < hold.below)) {
    /* the early Level lands at its aim (a 2% band, so the LP keeps room), never outside the window the guard checks */
    const e = hoursVec(early.level);
    const lo = Number.isFinite(early.aim) ? early.aim * 0.99 : early.hours[0], hi = Number.isFinite(early.aim) ? early.aim * 1.01 : early.hours[1];
    add(e, 0, hi); add(e.map((x) => -x), 0, -lo);
  }
  const res = simplex(new Array(NV).fill(0).concat([1]), A, B);
  if (!res) { if (process.env.PACE_DEBUG) console.error("LP infeasible"); return null; }
  const x = res.x.slice(0, NV).map((v, j) => v / sc[j]);
  const curve = { first: Math.max(minFirst, Math.round(x[0])), brackets: froms.map((from, b) => {
    let rise = Math.round(x[iRise(b)]), bend = Math.round(x[iBend(b)]);
    if (rise + bend < 1) rise = 1;
    return { from, rise, bend };
  }) };
  if (holdFrom && !exactStepAt(curve, holdFrom.level, holdFrom.step)) { if (process.env.PACE_DEBUG) console.error("exactStepAt failed", JSON.stringify(curve)); return null; }
  return { curve, lpErr: res.x[NV] };
}

/** The XP the step from Level L to L+1 costs on a curve shaped like LEVEL_CURVE (the plain walk of its brackets). */
function stepOf(curve, L) {
  const bs = curve.brackets;
  let first = curve.first, bi = 0;
  while (bi + 1 < bs.length && bs[bi + 1].from <= L) { const len = bs[bi + 1].from - bs[bi].from; first += bs[bi].rise * len + bs[bi].bend * len * len; bi++; }
  const m = L - bs[bi].from;
  return first + bs[bi].rise * m + bs[bi].bend * m * m;
}
/* After rounding, make the step at `level` exactly `step` (so every Level from there costs what it did): the last bracket
   below `level` takes the whole-number rise that lands it, its bend (and the bracket before's rise, which moves where it
   starts) nudged by a few XP when that rise would not be whole. Edits `curve` in place; false when no nudge lands it. */
function exactStepAt(curve, level, step) {
  const b = curve.brackets.filter((x) => x.from < level).length - 1;
  const br = curve.brackets[b], prev = b > 0 ? curve.brackets[b - 1] : null, len = level - br.from;
  const prevRise = prev ? prev.rise : 0;
  for (const j of prev ? [0, 1, -1, 2, -2, 3, -3, 4, -4] : [0]) {
    if (prev) { if (prevRise + j < 0 || prevRise + j + prev.bend < 1) continue; prev.rise = prevRise + j; }
    const firstB = stepOf(curve, br.from);
    for (let k = 0; k <= 8; k++) for (const bend of [br.bend + k, br.bend - k]) {
      const rise = (step - firstB - bend * len * len) / len;
      if (bend >= 0 && Number.isInteger(rise) && rise >= 0 && rise + bend >= 1) { br.rise = rise; br.bend = bend; return stepOf(curve, level) === step; }
    }
  }
  if (prev) prev.rise = prevRise;
  return false;
}

/* ── RUN ── */
/** `old` with the Levels on a ground in `lift` (ground-pay.mjs pairedLift) paid what it now pays of what it did: { snap, was }. */
export function lateSnapshot(old, lift, { D, XP, BUILD, LEVEL_PACE, BLESSING }) {
  const was = old.rate, rate = { ...was }, moved1 = [];
  for (const L of Object.keys(was).map(Number)) { const x = lift[D.recommend(L)]; if (x && x.four) { rate[L] = Math.round(was[L] * x.four.xp); moved1.push(L); } }
  if (!moved1.length) throw new Error('pace --late: no Level is sent to a sampled ground');
  const from = Math.min(...moved1);
  const step = (L) => XP.charXpForLevel(L + 1) - XP.charXpForLevel(L), before = referenceRate(old, LEVEL_PACE.contract), now = referenceRate({ ...old, rate }, LEVEL_PACE.contract);
  const more = (M) => { let h = 0; for (let L = from; L < M; L++) h += step(L) / now(L) - step(L) / before(L); return h; };
  const moved = (o, dp) => Object.fromEntries(Object.entries(o).map(([M, h]) => [M, Number(M) <= from || h === null ? h : Math.round((h + more(Number(M))) * dp) / dp]));
  const ref = hoursTo(XP.charXpForLevel, now, LEVEL_PACE.targets.map((t) => t[0])), measuredHours = moved(old.measuredHours, 1000);
  const snap = { ...old, generated: new Date().toISOString(), commit: (() => { try { return execSync('git rev-parse --short HEAD', { cwd: ROOT }).toString().trim(); } catch { return null; } })(), version: BUILD.version,
    fingerprint: paceFingerprint(D, old.ceiling), reference: old.reference.replace(/; Level \d+ on: .*$/, '') + '; Level ' + from + ' on: times what the ground now pays of what it did (pace.mjs --late)', rate, measuredHours,
    careers: Object.fromEntries(Object.entries(old.careers).map(([s, c]) => [s, { ...c, hours: Math.round((c.hours + more(old.ceiling)) * 100) / 100, hoursTo: moved(c.hoursTo, 100) }])),
    table: Object.fromEntries(LEVEL_PACE.targets.map(([L, T]) => [L, { ...old.table[L], target: T, hours: Math.round(ref[L] * 10) / 10, err: Math.round((ref[L] / T - 1) * 1000) / 1000, measured: measuredHours[L] != null ? Math.round(measuredHours[L] * 10) / 10 : null }])),
    death: old.death.map((d) => { const hrs = d.xpLost / now(d.level); return d.level < from ? d : { ...d, unblessedHours: Math.round(hrs * 100) / 100, blessedHours: Math.round(hrs * (1 - BLESSING.cutPm / 1000) * 100) / 100 }; }) };
  return { snap, was };
}

/** The Level the first Levels' own careers (sim.mjs --plan paceearly) meet the snapshot's long ones. */
export const EARLY_JOIN = 10;
/** `old` with the Levels under EARLY_JOIN read from `careers`, the first Levels played alone: { snap, was, saved }. */
export function earlySnapshot(old, careers, { D, XP, BUILD, LEVEL_PACE }) {
  const missing = old.styles.filter((s) => !careers.some((c) => c.id === 'P:pace:' + s + ':s0' && Number.isFinite(c.milestones['0:' + EARLY_JOIN])));
  if (missing.length) throw new Error('pace --early: no career to Level ' + EARLY_JOIN + ' for ' + missing.join(', '));
  const fresh = ratesOf(careers), was = old.rate, rate = { ...was };
  for (let L = 1; L < EARLY_JOIN; L++) if (fresh[L] !== undefined) rate[L] = fresh[L];
  const at = (L) => median(careers.map((c) => c.milestones['0:' + L] ?? null)), saved = at(EARLY_JOIN) - old.measuredHours[EARLY_JOIN];
  const moved = (o, own, by, dp) => Object.fromEntries(Object.entries(o).map(([M, h]) => [M, h === null ? h : Math.round((Number(M) <= EARLY_JOIN ? own(M) ?? h : h + by) * dp) / dp]));
  const now = referenceRate({ ...old, rate }, LEVEL_PACE.contract), ref = hoursTo(XP.charXpForLevel, now, LEVEL_PACE.targets.map((t) => t[0]));
  const measuredHours = moved(old.measuredHours, at, saved, 1000);
  const snap = { ...old, generated: new Date().toISOString(), commit: (() => { try { return execSync('git rev-parse --short HEAD', { cwd: ROOT }).toString().trim(); } catch { return null; } })(), version: BUILD.version,
    fingerprint: paceFingerprint(D, old.ceiling), rate, measuredHours,
    reference: old.reference.replace(/its three recruits from Level \d+/, 'its three recruits from Level ' + RECRUITS.atLevel).replace(/; Levels under \d+: [^;]*/, '') + '; Levels under ' + EARLY_JOIN + ': played alone (pace.mjs --early)',
    careers: Object.fromEntries(Object.entries(old.careers).map(([s, c]) => { const e = careers.find((x) => x.id === 'P:pace:' + s + ':s0'), by = e.milestones['0:' + EARLY_JOIN] - c.hoursTo[EARLY_JOIN];
      return [s, { ...c, hours: Math.round((c.hours + by) * 100) / 100, hoursTo: moved(c.hoursTo, (M) => e.milestones['0:' + M], by, 100) }]; })),
    table: Object.fromEntries(LEVEL_PACE.targets.map(([L, T]) => [L, { ...old.table[L], target: T, hours: Math.round(ref[L] * 10) / 10, err: Math.round((ref[L] / T - 1) * 1000) / 1000, measured: measuredHours[L] != null ? Math.round(measuredHours[L] * 10) / 10 : null }])) };
  return { snap, was, saved };
}

async function main() {
  const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 && process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : d; };
  const flag = (k) => process.argv.includes('--' + k);
  const { BUILD } = await import(u('src/build-info.js'));
  const XP = await import(u('src/core/xp.js') + sourceQuery(ROOT));
  const AR = await import(u('src/core/action-rules.js') + sourceQuery(ROOT));
  const { LEVEL_CURVE, LEVEL_PACE } = await import(u('src/data/core-model.js'));
  const { BLESSING } = await import(u('src/data/blessings.js'));
  const HS = await import(u('src/data/hunt-sessions.js') + sourceQuery(ROOT));
  const D = await loadPaceData();
  const PACE = resolve(arg('pace', join(HERE, 'out', 'pace')));
  if (arg('late', null)) { const s = lateSnapshot(JSON.parse(readFileSync(SNAPSHOT, 'utf8')), pairedLift(...['late', 'against'].map((k) => JSON.parse(readFileSync(resolve(arg(k)), 'utf8')))), { D, XP, BUILD, LEVEL_PACE, BLESSING });
    for (const L of [50, 60, 80, 100, 120, 140, 160]) console.log('Level ' + L + ': ' + s.was[L] + ' -> ' + s.snap.rate[L]);
    console.log('hours to a Level: ' + JSON.stringify(s.snap.measuredHours) + '\n' + JSON.stringify(s.snap.table));
    if (flag('write')) { writeFileSync(SNAPSHOT, JSON.stringify(s.snap, null, 1) + '\n'); console.log('pace: wrote ' + SNAPSHOT.replace(ROOT, '.')); }
    return; }
  if (arg('early', null)) { const s = earlySnapshot(JSON.parse(readFileSync(SNAPSHOT, 'utf8')), readRows(resolve(arg('early'))).filter((r) => r.kind === 'career'), { D, XP, BUILD, LEVEL_PACE });
    for (let L = 1; L <= EARLY_JOIN; L++) console.log('Level ' + L + ': ' + s.was[L] + ' -> ' + s.snap.rate[L]);
    console.log('Level ' + EARLY_JOIN + ' comes ' + Math.round(s.saved * 60) + ' minutes later than it did\nhours to a Level: ' + JSON.stringify(s.snap.measuredHours) + '\n' + JSON.stringify(s.snap.table));
    if (flag('write')) { writeFileSync(SNAPSHOT, JSON.stringify(s.snap, null, 1) + '\n'); console.log('pace: wrote ' + SNAPSHOT.replace(ROOT, '.')); }
    return; }
  /* THE FOUR'S PACE (one kind of hunt, Tyler 2026-12-12): each career is a company as an account grows one (plans.mjs companyOf: the first
     hero of a way alone to RECRUITS.atLevel, then its three recruits), read on the first hero (seat 0, keyed by its way) */
  const careers = readRows(PACE).filter((r) => r.kind === 'career' && /^P:pace:/.test(r.id) && !Number.isInteger(r.density));
  if (!careers.length) { console.error('pace: no company careers in ' + PACE + ' (run: node tools/balance-sim/sim.mjs --plan pace)'); process.exit(1); }
  const ceiling = Math.max(...Object.values(D.OPEN_GROUNDS).map((g) => D.HUNT_INDEX[g.hunt].band[1]));
  const targetLevels = LEVEL_PACE.targets.map((t) => t[0]);
  const measuredLevels = [...new Set([2, 5, 10, 15, 20, 25, 30, 40, 50, ...targetLevels])].filter((L) => L <= ceiling).sort((a, b) => a - b);
  const rate = ratesOf(careers);
  for (const k of Object.keys(rate)) if (Number(k) >= ceiling) delete rate[k];
  /* A CAREER THAT NEVER REACHED A LEVEL COUNTS AS SLOWER THAN EVERY ONE THAT DID (lane/d-open-march-balance): dropping it made Level 100's
     "median" the two fastest of eight (406 h) while six careers were still short of it at 500 h. Past the middle style: no measurement. */
  const censored = (v) => { const x = v.map((y) => (Number.isFinite(y) ? y : Infinity)).sort((a, b) => a - b); const m = x.length % 2 ? x[(x.length - 1) / 2] : (x[x.length / 2 - 1] + x[x.length / 2]) / 2; return Number.isFinite(m) ? m : null; };
  const measured = Object.fromEntries(measuredLevels.map((L) => { const m = censored(careers.map((c) => c.milestones['0:' + L])); return [L, m === null ? null : Math.round(m * 1000) / 1000]; }));
  const ladderCells = readRows(resolve(arg('ladder', join(HERE, 'out', 'ladder'))));
  const ladder = ladderCells.length ? ladderOf(ladderCells) : null;
  const old = existsSync(SNAPSHOT) ? JSON.parse(readFileSync(SNAPSHOT, 'utf8')) : null;
  const snap = {
    schema: 'hearthrise.level-pace/1',
    generated: new Date().toISOString(),
    commit: (() => { try { return execSync('git rev-parse --short HEAD', { cwd: ROOT }).toString().trim(); } catch { return null; } })(),
    version: BUILD.version,
    curve: JSON.parse(JSON.stringify(LEVEL_CURVE)),
    fingerprint: paceFingerprint(D, ceiling),
    ceiling,
    reference: 'median of ' + careers.length + ' companies of four (each way\'s first hero, its three recruits from Level ' + RECRUITS.atLevel + '), read on the first hero, Level 1 to ' + ceiling + ', where the Hunts window recommends, as built (tools/balance-sim plan pace)',
    styles: careers.map((c) => c.party[0]),
    rate,
    measuredHours: measured,
    careers: Object.fromEntries(careers.map((c) => [c.party[0], careerSummary(c, measuredLevels)])),
    ladder: ladder || (old && old.ladder) || null,
  };
  const boundsRows = readRows(resolve(arg('bounds', join(HERE, 'out', 'pacebounds')))).filter((r) => r.kind === 'career');
  if (boundsRows.length) snap.bounds = Object.fromEntries(boundsRows.map((c) => [c.id.replace(/^P:/, '').replace(/:s0$/, ''), careerSummary(c, measuredLevels)]));
  else if (old && old.bounds) snap.bounds = old.bounds;

  /* the table: every target Level, the curve's hours at the reference rate (measured to the ceiling, the contract
     past it), the careers' own hours where they reach, and the 10-19 quartic's for the record */
  const R = referenceRate(snap, LEVEL_PACE.contract);
  const ref = hoursTo(XP.charXpForLevel, R, targetLevels);
  const before = (L) => { const n = L - 1; return n ** 4 + 20 * n ** 3 + 50 * n; };
  const beforeH = hoursTo(before, R, targetLevels);
  console.log('LEVEL PACE: ' + snap.reference + '; past L' + ceiling + ': ' + LEVEL_PACE.contract.a + ' x L^' + LEVEL_PACE.contract.b
    + (ladder ? ' (measured ladder: ' + ladder.a + ' x L^' + ladder.b + ' over ' + ladder.points.map((p) => p[2] + '@' + p[0] + ' ' + p[1]).join(', ') + ')' : ''));
  console.log('Level   target h   curve h (ref)   err     careers h   10-19 curve h   per-Level h   XP to reach');
  let prevL = 1, prevH = 0;
  for (const [L, T] of LEVEL_PACE.targets) {
    const h = ref[L], e = h / T - 1;
    const per = (h - prevH) / (L - prevL);
    console.log(String(L).padStart(5) + String(T).padStart(11) + h.toFixed(1).padStart(16) + ((e >= 0 ? '+' : '') + (e * 100).toFixed(1) + '%').padStart(8)
      + (measured[L] != null ? measured[L].toFixed(1) : (L <= ceiling ? 'n/a' : 'extrap.')).padStart(12) + beforeH[L].toFixed(0).padStart(16) + per.toFixed(2).padStart(14) + String(XP.charXpForLevel(L)).padStart(16));
    prevL = L; prevH = h;
  }
  console.log('measured (median of styles): ' + Object.entries(measured).map(([L, h]) => 'L' + L + ' ' + (h == null ? '-' : h.toFixed(2) + ' h')).join(', '));
  /* WHAT AN UNBLESSED DEATH COSTS mid-Level (DEATH_XP_LOSS of the total Level XP, which can take a Level), in hours at the
     reference rate, and with each Blessing */
  const death = [10, 25, 50, 100, 200, 500, 1000].map((L) => {
    const x0 = XP.charXpForLevel(L), mid = x0 + Math.floor((XP.charXpForLevel(L + 1) - x0) / 2);
    const lost = AR.levelDeathLoss(mid), hrs = lost / R(L);
    return { level: L, xpLost: lost, shareOfLevel: Math.round((lost / (XP.charXpForLevel(L + 1) - x0)) * 1000) / 1000, unblessedHours: Math.round(hrs * 100) / 100,
      blessedHours: Math.round(hrs * (1 - BLESSING.cutPm / 1000) * 100) / 100, extrapolated: L >= ceiling };
  });
  console.log('unblessed death at mid-Level: ' + death.map((d) => 'L' + d.level + ' ' + d.unblessedHours + ' h (' + Math.round(d.shareOfLevel * 100) + '% of the Level)').join(', '));
  snap.table = Object.fromEntries(LEVEL_PACE.targets.map(([L, T]) => [L, { target: T, hours: Math.round(ref[L] * 10) / 10, err: Math.round((ref[L] / T - 1) * 1000) / 1000,
    measured: measured[L] != null ? Math.round(measured[L] * 10) / 10 : null, before: Math.round(beforeH[L]) }]));
  snap.death = death;

  if (flag('fit')) {
    /* --hold-from L --froms 1,3,5,7: re-shape only the brackets below Level L (start Levels --froms), every Level from L
       on costing what it does now; --smooth-hi / --smooth-lo bound how much longer one Level takes than the one before
       (LEVEL_PACE.smooth by default) */
    const holdLevel = Number(arg('hold-from', 0)) || null;
    const froms = holdLevel ? [...arg('froms', '1').split(',').map(Number), ...LEVEL_CURVE.brackets.filter((b) => b.from >= holdLevel).map((b) => b.from)]
      : LEVEL_CURVE.brackets.map((b) => b.from);
    /* --fit-past: re-fit only the brackets from the ceiling on (a new contract, no re-measure: the careers never pass it) */
    const fitFrom = Number(arg('fit-from', 0)) || null;
    if (fitFrom && flag('fit-past')) { console.error('pace --fit: --fit-past and --fit-from are one hold, pick one'); process.exit(2); }
    const hold = flag('fit-past') ? { ...LEVEL_CURVE, below: ceiling } : fitFrom ? { ...LEVEL_CURVE, below: fitFrom } : null;
    const holdFrom = holdLevel ? { level: holdLevel, curve: LEVEL_CURVE, step: XP.charXpForLevel(holdLevel + 1) - XP.charXpForLevel(holdLevel) } : null;
    /* the guard's rule (LEVEL_PACE.smooth: no Level below the ceiling more than `ratio` times the hours of the one before)
       plus --bands "from:to:lo:hi,..." (e.g. "5:9:1.4:1.8": Levels 5-10 each 1.4-1.8x the one before) */
    const smooth = [{ from: (LEVEL_PACE.smooth && LEVEL_PACE.smooth.from) || 1, to: ceiling - 2, lo: 0, hi: (LEVEL_PACE.smooth && LEVEL_PACE.smooth.ratio) || 2 },
      ...arg('bands', '').split(',').filter(Boolean).map((s) => { const [from, to, lo, hi] = s.split(':').map(Number); return { from, to, lo, hi }; })];
    const f = fitCurve({ froms, rate: R, targets: careerTargets(LEVEL_PACE), early: LEVEL_PACE.early, hold, holdFrom, smooth, firstMinutes: Number(arg('first-minutes', 1)) });
    if (!f) { console.error('pace --fit: no curve meets the constraints'); process.exit(1); }
    const rows = XP.levelCurveRowsOf(f.curve);
    const xpOn = (L) => XP.xpForLevelOn(rows, L);
    const fh = hoursTo(xpOn, R, [2, ...(LEVEL_PACE.early ? [LEVEL_PACE.early.level] : []), ...targetLevels]);
    console.log('\nFIT (minimax ' + (f.lpErr * 100).toFixed(1) + '% before rounding): ' + JSON.stringify(f.curve));
    console.log('  ' + LEVEL_PACE.targets.map(([L, T]) => 'L' + L + ' ' + fh[L].toFixed(1) + ' h (' + ((fh[L] / T - 1) * 100).toFixed(1) + '%)').join(', ')
      + '; Level 2 in ' + (fh[2] * 60).toFixed(1) + ' min' + (LEVEL_PACE.early ? ', Level ' + LEVEL_PACE.early.level + ' in ' + fh[LEVEL_PACE.early.level].toFixed(2) + ' h' : ''));
    const per = (L, f2) => (f2(L + 1) - f2(L)) / R(L) * 60;
    console.log('  Level -> next: XP step / minutes (ratio to the Level before), fit vs today:');
    for (let L = 1; L <= 16; L++) {
      console.log('   L' + L + ': ' + (xpOn(L + 1) - xpOn(L)) + ' XP / ' + per(L, xpOn).toFixed(1) + ' min' + (L > 1 ? ' (x' + (per(L, xpOn) / per(L - 1, xpOn)).toFixed(2) + ')' : '')
        + '   | today ' + (XP.charXpForLevel(L + 1) - XP.charXpForLevel(L)) + ' XP / ' + per(L, XP.charXpForLevel).toFixed(1) + ' min');
    }
  }
  if (flag('write')) { writeFileSync(SNAPSHOT, JSON.stringify(snap, null, 1) + '\n'); console.log('pace: wrote ' + SNAPSHOT.replace(ROOT, '.')); }
  const dash = arg('dash', null);
  if (dash) {
    const dir = resolve(dash);
    mkdirSync(dir, { recursive: true });
    /* the dashboard's level chart, in its first file's keys (level, target, proposed = the curve this run measured,
       measuredLow/High = the styles' range, todayCurve = the curve live before it, at the same reference), plus the
       median, the error, the one Level's own hours and the XP to reach it */
    const one = (L) => (XP.charXpForLevel(L + 1) - XP.charXpForLevel(L)) / R(L);
    const lp = LEVEL_PACE.targets.map(([L, T]) => ({ level: L, target: T, proposed: snap.table[L].hours,
      measuredLow: L <= ceiling ? Math.round(Math.min(...careers.map((c) => c.milestones['0:' + L] ?? Infinity)) * 10) / 10 : null,
      measuredHigh: L <= ceiling ? Math.round(Math.max(...careers.map((c) => c.milestones['0:' + L] ?? -Infinity)) * 10) / 10 : null,
      todayCurve: snap.table[L].before, measured: snap.table[L].measured, errPct: Math.round(snap.table[L].err * 1000) / 10, extrapolated: L > ceiling,
      levelHours: Math.round(one(L) * 100) / 100, xpToReach: XP.charXpForLevel(L) }));
    writeFileSync(join(dir, 'level-pace.json'), '[\n' + lp.map((r) => ' ' + JSON.stringify(r)).join(',\n') + '\n]\n');
    console.log('pace: wrote ' + join(dir, 'level-pace.json').replace(ROOT, '.'));
    /* the findings: the earlier run's (--findings-base) with the Level pace (D3) and the death cost (D9) re-measured */
    const base = arg('findings-base', null);
    if (base) {
      const f = JSON.parse(readFileSync(resolve(base), 'utf8'));
      const n = (x) => Math.round(x).toLocaleString('en-US');
      const tgt = (L) => snap.table[L];
      const d3 = f.find((x) => x.id === 'D3');
      if (d3) Object.assign(d3, { measured: 'On the new curve (pace brackets, lane/b-level-curve): ' + careers.length + ' styles reach L10 in ' + measured[10].toFixed(1) + ' h, L25 in '
        + measured[25].toFixed(1) + ' h, L50 in ' + measured[50].toFixed(1) + ' h (median; the 10-19 curve at the same rates: ' + [10, 25, 50].map((L) => n(tgt(L).before)).join(' / ') + ' h). Past L50 at the ground contract ('
        + LEVEL_PACE.contract.a + ' x L^' + LEVEL_PACE.contract.b + ' XP/h): L100 ' + n(tgt(100).hours) + ', L200 ' + n(tgt(200).hours) + ', L500 ' + n(tgt(500).hours) + ', L1000 ' + n(tgt(1000).hours) + ' h.',
      gap: careerTargets(LEVEL_PACE).every(([L]) => Math.abs(tgt(L).err) <= LEVEL_PACE.tolerance) ? 'OK' : 'Major',
      proposal: 'Shipped: every target within ' + Math.round(Math.max(...careerTargets(LEVEL_PACE).map(([L]) => Math.abs(tgt(L).err))) * 1000) / 10 + '% (tests/level-curve.mjs pins it). New grounds past L50 must pay the contract.',
      decides: 'Done (layer 1); grounds past L50 are the designer\'s' });
      /* the first Level where a mid-Level death's share of the total is more than the Level's own progress (it takes a Level; Tyler 2026-11-09) */
      let takesFrom = null;
      for (let L = 2; L <= 1000 && takesFrom === null; L++) {
        const x0 = XP.charXpForLevel(L), mid = x0 + Math.floor((XP.charXpForLevel(L + 1) - x0) / 2);
        if (AR.levelDeathLoss(mid) > mid - x0) takesFrom = L;
      }
      const d9 = f.find((x) => x.id === 'D9');
      const dc = (L) => death.find((x) => x.level === L);
      if (d9) Object.assign(d9, { measured: 'Unblessed death mid-Level: L10 ' + dc(10).unblessedHours + ' h, L50 ' + dc(50).unblessedHours + ' h, L100 ' + dc(100).unblessedHours + ' h, L200 '
        + dc(200).unblessedHours + ' h, L500 ' + dc(500).unblessedHours + ' h. A death takes ' + Math.round(HS.DEATH_XP_LOSS * 100) + '% of the total Level XP and can take a Level'
        + (takesFrom ? ' (mid-Level, from L' + takesFrom + ')' : '') + ', never below Level 1.' });
      /* what the slower curve does to the systems tied to Level (measured on the same careers) */
      const main = (c, L) => { const s = (snap.careers[c.party[0]].skillsAt || {})[L]; return s ? Math.max(s.melee, s.ranged, s.magic) : null; };
      const skillAt = (L) => median(careers.map((c) => main(c, L)));
      const oldH = (L) => { const old = (x) => { const k = x - 1; return k ** 4 + 20 * k ** 3 + 50 * k; }; return hoursTo(old, R, [L])[L]; };
      const ladderLine = snap.ladder ? snap.ladder.points.map((p) => p[2].replace(/_.*/, '') + ' ' + n(p[1]) + ' at L' + p[0]).join(', ') : 'not measured';
      const add = (row) => { const i = f.findIndex((x) => x.id === row.id); if (i >= 0) f[i] = row; else f.push(row); };
      add({ id: 'L1', topic: 'Skills against Level', measured: 'A hero\'s weapon skill on the new curve: ' + skillAt(10) + ' at L10, ' + skillAt(25) + ' at L25, ' + skillAt(49)
        + ' at L49 (median style). The skill curve was fitted to keep skill near Level through L25.', target: 'Not ruled (13.2)', gap: 'Minor',
        proposal: 'Skills run a little ahead of Level early; no change in this layer.', decides: 'Tyler (13.2)' });
      add({ id: 'L2', topic: 'Grounds past L50 (the contract)', measured: 'The grounds in band, a company of four: ' + ladderLine + ' Level XP/h' + (snap.ladder ? ' = ' + snap.ladder.a + ' x L^' + snap.ladder.b : '') + '.',
        target: 'L100 600 h ... L1000 23,520 h', gap: 'Major', proposal: 'A new ground must pay about ' + LEVEL_PACE.contract.a + ' x L^' + LEVEL_PACE.contract.b + ' Level XP/h at its Level (L75 '
        + n(LEVEL_PACE.contract.a * 75 ** LEVEL_PACE.contract.b) + ', L150 ' + n(LEVEL_PACE.contract.a * 150 ** LEVEL_PACE.contract.b) + ') or the hours past L50 drift.', decides: 'Designer' });
      add({ id: 'L3', topic: 'The L32-50 stretch', measured: 'A company of four: one Level takes ' + one(31).toFixed(1) + ' h at L31 and '
        + one(49).toFixed(1) + ' h at L49 on the curve, ' + one(50).toFixed(1) + ' h at L50 at the contract rate.', target: 'Steady progression', gap: 'Major',
        proposal: 'The one-hunt ladder (new-ground/one-hunt-ladder.md: Bellstone Cut 24-35 before the Warrens) shortens the stretch; re-measure the pace when it lands.', decides: 'Designer' });
      add({ id: 'L4', topic: 'Inner Flame fuelling', measured: 'The Hearth\'s fuel rate (FLAME_FUEL) was fitted to Inner Flame 15 by L25 at the old pace (12 h). On the new curve 12 h of hunting is Level '
        + median(careers.map((c) => { const t = c.trace.find((x) => x.hours >= 12); return t ? t.levels[0] : null; })) + '.', target: 'Inner Flame about 0.6 x Level', gap: 'Minor',
        proposal: 'Re-fit in the skill layer (with 13.2).', decides: 'Designer' });
      add({ id: 'L5', topic: 'Gold priced by Level', measured: 'Blessings are free below L30: ' + measured[30].toFixed(0) + ' h of hunting now, ' + oldH(30).toFixed(0)
        + ' h on the old curve. Blessing, stamina-refill and rename prices scale with Level, so they take a smaller share of the gold earned by a Level.', target: 'Economy phase (§12)', gap: 'Minor',
        proposal: 'Re-price in the economy layer.', decides: 'Designer, Tyler (money)' });
      writeFileSync(join(dir, 'findings.json'), '[\n' + f.map((r) => ' ' + JSON.stringify(r)).join(',\n') + '\n]\n');
      console.log('pace: wrote ' + join(dir, 'findings.json').replace(ROOT, '.'));
    }
  }
}

if (isMain(import.meta.url)) main().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(1); });
