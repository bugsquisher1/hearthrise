#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/training-forecast.mjs — THE TRAINING FORECAST IS WHAT THE SERVER WILL DO (src/core/training-forecast.js).
//
//   node tests/training-forecast.mjs            the rules
//   node tests/training-forecast.mjs --mutate   every planted defect must turn a rule RED
//
//   TF-1  AGAINST THE ENGINE: sessions played tick by tick (100 ms) by src/core/hunt/training.js trainingTick, an hour charged at its first
//         instant at the level the skill has there (the settle's rule, 2027-04-16-combat-training.sql), end at the same instant for the same
//         conditions, with the same XP, gold, item time and levels at every mark: item time on part hours, a running session part way
//         through an hour it has paid, each limit, and two and three met at once
//   TF-2  the window's reads: the time to the next level, a session nothing ends, a level past the item's hours, a purse short of the first hour
//   TF-3  the hunt bar's time left (src/session/training-sections.js runLeftOf) agrees with it for a run with limits and one with no longest session
// Exit: 0 green · 1 red · 2 harness.
// ci-step: client-guards | Training forecast - the window's figures against the engine's own ticks and fees
// ci-run: node tests/training-forecast.mjs
// ci-run: node tools/mutant-gate.mjs node tests/training-forecast.mjs --mutate
// mutant-anchors: src/core/training-forecast.js
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { trainingTick } from '../src/core/hunt/training.js';
import { skillLevelFromXp, skillXpForLevel } from '../src/core/xp.js';
import { trainingFee, trainingXpPerHour, TRAINING_RULES, TRAINING_GEAR } from '../src/data/training.js';
import { runLeftOf } from '../src/session/training-sections.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), FILE = 'src/core/training-forecast.js';
const H = TRAINING_RULES.hourMs, STEP = 100, SCALE = 1000000;
const midway = (skill, level, f) => { const a = skillXpForLevel(skill, level); return a + Math.floor((skillXpForLevel(skill, level + 1) - a) * f); };

/* THE SERVER, tick by tick: what it charges, pays and ends, at every 100 ms */
function played(o) {
  const stop = o.stop || {}, fee = o.fee !== false, marks = new Set(o.at || []), at = new Map(), ups = [], cap = o.capMs || 30 * H;
  let won = 0, spent = 0, ms = 0;
  const m = { hs: { swingIndex: Math.round((o.goneMs || 0) / STEP), trainBoostMs: o.boostMs || 0, tally: {} }, fx: { addFixedXp: (skill, n) => { won += Math.round(n * SCALE); } } };
  const xp = () => o.xp + Math.floor(won / SCALE + 1e-6), level = () => skillLevelFromXp(o.skill, xp()), snap = () => ({ ms, level: level(), gained: xp() - o.xp, spent, left: o.purse - spent, boostMs: m.hs.trainBoostMs });
  let was = level();
  for (;;) {
    if (marks.has(ms)) at.set(ms, snap());
    const gone = (o.goneMs || 0) + ms, end = [];
    if (stop.hours && gone >= stop.hours * H) end.push('hours'); else if (o.maxHours && gone >= o.maxHours * H) end.push('max');
    if (stop.level && level() >= stop.level) end.push('level');
    const paid = o.paidMs || 0;
    if (fee && ms >= paid && (ms - paid) % H === 0) {
      const f = trainingFee(level());
      if (o.purse - spent < f) end.push('gold'); else if (stop.reserve && o.purse - spent - f < stop.reserve) end.push('reserve');
      if (!end.length) spent += f;
    }
    if (end.length || ms >= cap) return { at: (o.at || []).map((x) => at.get(x) || snap()), last: snap(), ups, end };
    m.hs.swingIndex += 1;
    trainingTick(m, { skill: o.skill, place: fee ? 'yard' : 'house' }, STEP);
    ms += STEP;
    if (level() !== was) { was = level(); ups.push({ ms, level: was }); }
  }
}

const MIN = 60000, MARKS = [H, 4 * H, 8 * H, 12 * H];
const base = (o) => ({ boostPm: TRAINING_GEAR.boostPermille, maxHours: 12, at: MARKS, purse: 1e9, xpH: trainingXpPerHour(false, o.skill), ...o });
/* a purse that pays for exactly `hours` from `o`, and `spare` more */
const purseFor = (o, hours, spare) => played({ ...o, purse: 1e9, stop: { hours }, maxHours: null }).last.spent + spare;
/* the instant the skill reaches `level` made to fall on an hour: the XP to start from (100 ms pay a whole number of a weapon skill's XP) */
const levelOnHour = (skill, level, hours) => skillXpForLevel(skill, level) - trainingXpPerHour(false, skill) * hours;
export const CASES = Object.freeze([
  ['a yard night', base({ skill: 'melee', xp: midway('melee', 24, 0.38) })],
  ['an item for 4 h 20 m', base({ skill: 'melee', xp: midway('melee', 24, 0.38), boostMs: 260 * MIN })],
  ['an item that runs out at 7 h 13 m 20.1 s', base({ skill: 'magic', xp: midway('magic', 10, 0.5), boostMs: 26000100 })],
  ['Defense, 15% of the rate, on an item for 90 minutes', base({ skill: 'defense', xp: midway('defense', 12, 0.7), boostMs: 90 * MIN })],
  ['gold for five hours', base({ skill: 'ranged', xp: midway('ranged', 10, 0.12), purse: 7300 })],
  ['no gold for the first hour', base({ skill: 'ranged', xp: midway('ranged', 10, 0.12), purse: 1200 })],
  ['the home dummy', base({ skill: 'melee', xp: midway('melee', 24, 0.38), fee: false, boostMs: 130 * MIN })],
  ['a Duration of 8 h', base({ skill: 'melee', xp: midway('melee', 24, 0.38), stop: { hours: 8 } })],
  ['a Duration as long as the longest session', base({ skill: 'melee', xp: midway('melee', 24, 0.38), stop: { hours: 12 } })],
  ['a Target Level in the middle of an hour', base({ skill: 'melee', xp: midway('melee', 24, 0.38), boostMs: 260 * MIN, stop: { hours: 24, level: 27, reserve: 500000 }, maxHours: null, purse: 612400 })],
  ['a Gold Reserve', base({ skill: 'melee', xp: midway('melee', 24, 0.38), stop: { reserve: 100000 }, maxHours: null, purse: 122000 })],
  ['a Gold Reserve over the purse', base({ skill: 'melee', xp: midway('melee', 24, 0.38), stop: { reserve: 100000 }, purse: 100500 })],
  ['no longest session, the gold ends it', base({ skill: 'melee', xp: midway('melee', 14, 0.2), maxHours: null, purse: 40000 })],
  ['running: 3 h 24 m gone, 36 m of a paid hour left', base({ skill: 'melee', xp: midway('melee', 24, 0.38), boostMs: 260 * MIN, goneMs: 204 * MIN, paidMs: 36 * MIN, purse: 612400 })],
  ['running, on the hour, the next not paid', base({ skill: 'melee', xp: midway('melee', 24, 0.38), goneMs: 3 * H, paidMs: 0, purse: 9000 })],
  ['running with limits', base({ skill: 'ranged', xp: midway('ranged', 20, 0.9), goneMs: 90 * MIN, paidMs: 30 * MIN, purse: 60000, stop: { hours: 10, level: 22, reserve: 40000 }, maxHours: null })],
  ['two at once: the Duration and the gold', (() => { const o = base({ skill: 'melee', xp: midway('melee', 24, 0.38), stop: { hours: 8 }, boostMs: 260 * MIN }); return { ...o, purse: purseFor(o, 8, 900) }; })()],
  ['two at once: the Duration and the Target Level', base({ skill: 'melee', xp: levelOnHour('melee', 25, 2), stop: { hours: 2, level: 25 } })],
  ['three at once', (() => { const o = base({ skill: 'melee', xp: levelOnHour('melee', 25, 2), stop: { hours: 2, level: 25, reserve: 50000 } }); return { ...o, purse: purseFor(o, 2, 50100) }; })()],
]);

const same = (a, b) => ['ms', 'level', 'gained', 'spent', 'left', 'boostMs'].filter((k) => a[k] !== b[k]);
function rules({ trainingForecast, msToNextLevel }) {
  const fails = [], no = (s) => fails.push(s);
  for (const [name, o] of CASES) {
    const want = played(o), got = trainingForecast({ ...o, capMs: 30 * H });
    if (got.end.join() !== want.end.join()) no('TF-1 ' + name + ': ends by [' + got.end + '], the server by [' + want.end + ']');
    const d = same(got.last, want.last);
    if (d.length) no('TF-1 ' + name + ' at the end: ' + d.map((k) => k + ' ' + got.last[k] + ', the server ' + want.last[k]).join('; '));
    got.at.forEach((g, i) => { const e = same(g, want.at[i]); if (e.length) no('TF-1 ' + name + ' at mark ' + i + ': ' + e.map((k) => k + ' ' + g[k] + ', the server ' + want.at[i][k]).join('; ')); });
    if (JSON.stringify(got.ups) !== JSON.stringify(want.ups)) no('TF-1 ' + name + ': levels at ' + JSON.stringify(got.ups) + ', the server ' + JSON.stringify(want.ups));
  }
  /* the cases do what their names say, or they prove nothing */
  const ends = CASES.map(([, o]) => played(o).end.join('+'));
  for (const e of ['max', 'hours', 'level', 'reserve', 'gold', 'hours+gold', 'hours+level', 'hours+level+reserve']) if (!ends.includes(e)) no('TF-1 CONTROL: no session ends by ' + e);

  const melee = { skill: 'melee', xp: midway('melee', 24, 0.38), xpH: 36000, boostPm: TRAINING_GEAR.boostPermille }, need = skillXpForLevel('melee', 25) - melee.xp, whole = Math.ceil(need * H / 36000 / STEP) * STEP;
  if (msToNextLevel(melee) !== whole) no('TF-2 the next level comes in ' + msToNextLevel(melee) + ' ms, want ' + whole);
  if (msToNextLevel({ ...melee, boostMs: 10 * H }) !== Math.ceil(need * H / 108000 / STEP) * STEP) no('TF-2 the next level on an item is not at three times the rate');
  if (msToNextLevel({ ...melee, boostMs: 30 * MIN }) !== Math.ceil((need * H - 108000 * 30 * MIN) / 36000 / STEP) * STEP + 30 * MIN) no('TF-2 the next level past an item\'s hours is not at both rates');
  const open = trainingForecast({ ...melee, purse: 0, fee: false, maxHours: null, at: [24 * H] });
  if (open.end.length || open.at[0].ms !== 24 * H || open.at[0].gained !== 36000 * 24 || open.at[0].spent !== 0) no('TF-2 a session nothing ends reads ' + JSON.stringify({ end: open.end, at: open.at[0] }));
  const poor = trainingForecast({ ...melee, purse: 100, maxHours: 12 });
  if (poor.end.join() !== 'gold' || poor.last.ms !== 0 || poor.last.spent !== 0) no('TF-2 a purse short of the first hour reads ' + JSON.stringify(poor.last));
  const half = trainingForecast({ ...melee, purse: 1e6, maxHours: null, stop: { level: 25 } });
  if (half.last.unusedMs !== H - (half.last.ms % H)) no('TF-2 the last hour\'s unused part reads ' + half.last.unusedMs);

  for (const [name, stop, maxHours, purse] of [['a Duration', { hours: 5 }, null, 1e8], ['a Target Level', { level: 26 }, 12, 1e8], ['a Gold Reserve', { reserve: 50000 }, null, 70000], ['the gold, no longest session', null, null, 20000], ['the longest session', null, 12, 1e8]]) {
    const gone = 90 * MIN, tr = { maxHours, quotes: [{ skill: 'melee', xpH: 36000 }], run: { skill: 'melee', where: 'yard', since: 0, stop } };
    const f = trainingForecast({ ...melee, purse, maxHours, stop: stop || {}, goneMs: gone, paidMs: 30 * MIN }), bar = runLeftOf(tr, { xp: melee.xp, purse, paidHours: 2 }, gone);
    /* the bar rounds a level to its instant, the forecast to the engine's step */
    if (!bar || Math.abs(bar.ms - f.last.ms) > STEP || bar.gold !== f.end.includes('gold')) no('TF-3 the hunt bar ends the run by ' + name + ' in ' + JSON.stringify(bar) + ', the forecast in ' + f.last.ms + ' [' + f.end + ']');
  }
  const free = runLeftOf({ maxHours: null, quotes: [{ skill: 'melee', xpH: 36000 }], run: { skill: 'melee', where: 'house', since: 0, stop: null } }, { xp: melee.xp, purse: 0 }, H);
  if (free !== null) no('TF-3 a home session nothing ends has ' + JSON.stringify(free) + ' left');
  return fails;
}

const MUTANTS = [
  ['TF-1 the fee of every hour is the first one\'s', 'const f = trainingFee(level);', 'const f = trainingFee(skillLevelFromXp(skill, xp));'],
  ['TF-1 an item counts to the hour', 'boost > 0 ? boost : Infinity', 'boost > 0 ? Math.max(boost, HOUR) : Infinity'],
  ['TF-1 the reserve is judged after the fee is paid', 'purse - spent - f < stop.reserve', 'purse - spent < stop.reserve'],
  ['TF-1 only the first condition is named', "end.push('level')", "end.length || end.push('level')"],
  ['TF-1 a running session pays at the press', 'ms >= paid && (ms - paid) % HOUR === 0', 'ms % HOUR === 0'],
  ['TF-1 what a session has run is forgotten', 'gone = o.goneMs || 0', 'gone = 0'],
  ['TF-1 a level loses the XP past it', 'ups.push(Object.freeze({ ms, level })); }', 'ups.push(Object.freeze({ ms, level })); won = (skillXpForLevel(skill, level) - xp) * HOUR; }'],
  ['TF-2 the unused time of the last hour is not said', 'unusedMs: !fee || edge() ? 0', 'unusedMs: true ? 0'],
];

async function mutate() {
  const src = readFileSync(join(ROOT, FILE), 'utf8'), dir = mkdtempSync(join(tmpdir(), 'tf-'));
  let bad = 0;
  try {
    for (const [i, [name, from, to]] of MUTANTS.entries()) {
      if (!src.includes(from)) { console.log('  ✗ ' + name + ' — HARNESS: anchor not found'); bad++; continue; }
      const file = join(dir, 'm' + i + '.mjs');
      writeFileSync(file, src.replace(from, to).replace(/from '(\.\.?\/[^']+)'/g, (_, p) => "from '" + pathToFileURL(join(ROOT, dirname(FILE), p)).href + "'"));
      const fails = rules(await import(pathToFileURL(file).href)), rule = name.slice(0, 4), hit = fails.find((f) => f.startsWith(rule));
      console.log(hit ? '  ✓ caught: ' + name + ' — ' + hit.slice(0, 120) : '  ✗ ESCAPED: ' + name);
      if (!hit) bad++;
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
  console.log('training-forecast --mutate: ' + (MUTANTS.length - bad) + '/' + MUTANTS.length + ' caught');
  return bad ? 1 : 0;
}

const real = await import('../' + FILE), fails = rules(real);
for (const f of fails) console.log('  ✗ ' + f);
if (fails.length) { console.log('training-forecast: ' + fails.length + ' RED'); process.exit(1); }
console.log('training-forecast: ' + CASES.length + ' sessions end, pay and charge as the engine and the settle do, to the tick');
process.exit(process.argv.includes('--mutate') ? await mutate() : 0);
