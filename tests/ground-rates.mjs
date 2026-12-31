#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/ground-rates.mjs — NO HUNTING GROUND'S PAY IS TYPED BY HAND (owner, 2026-12-24: "why are there still grounds with pay adjusted by hand")
//
// Every ground pays by one rule (tools/lib/ground-rates.mjs RATE_RULE), solved from played hunts by tools/ground-rates.mjs. A number typed on a ground
// would pay it more or less than the rest, and nobody would see it until players all hunted there. So:
//
//   GR-1  no row of src/data/danger.js names a pay number (refKillsHead, coinPm, rowsKillsHead, or any key ground-rates.js carries)
//   GR-2  src/data/ground-rates.js is exactly what the kept readings give, for every ground on the scale and no other
//   GR-3  a ground whose monsters changed since it was measured is refused until it is played again
//   GR-4  the rule itself: what it solves pays the rule when the same hunt is paid by it, no kill rate goes under the server's one ceiling a kill, a
//         kill rate stands while its Level XP is in band, and the start ground pays the most a kill may, its gold with its Level XP
//   GR-6  a ground leans to gold or to Level XP by who lives there and only beside an open ground of the other kind it shares Levels with; both move by the one
//         dial, its kill rate stands, and played on a lean it is solved back to the same numbers
//   GR-7  a ground pays its entry Level what it pays its reference Level: raised by the fewest whole steps where it reads under it by more than the band, by none elsewhere
//   GR-8  past its last Level a ground pays less by the fewest whole steps that leave the next open ground worth the rule's step up, spread over the Levels
//         before that ground opens; every open ground is measured against the ones that follow it now, and none keeps its pay for ever
//   GR-9  no ground drops faster past its last Level than it did before the rule
//   GR-10 a gentler drop never lowers an estimate past a ground's last Level where a kill pays no less (ground-pay.mjs refaded), and one lower play still shows where it pays less
//   GR-11 more monster Health on a later ground is never paid back: an hour that fell by it reads as the rule's, and solves to the numbers it was paid by
//   GR-5  (--play) each ground is played for an hour by each party and pays within 20% of the rule's gold: a change to combat, gear or monsters that
//         moved a ground's pay is refused here (one unlucky hour is played again over the rule's own hours first), and one command sets it right. A ground whose gold is ruled (HELD) is not judged by it: the Mill Cellar's never,
//         Coppercap Warrens' and The Slake's inside their own ceilings (HELD_MOST), and Cobalt Delvings' (Tyler, 2026-12-27) and the Sewer's (Tyler, 2026-12-29) round what each paid when it was ruled (RULED_HOUR),
//         so a later loss there is refused too
//   node tests/ground-rates.mjs             GR-1 to GR-4
//   node tests/ground-rates.mjs --play --shard=K/N   GR-5 on every Nth ground
//   node tests/ground-rates.mjs --mutate    every fault planted, each must be refused
// ci-step: economy-selftests-4 | Ground pay is solved, never typed - a pay number on a ground's row, a rate its played hunts do not give, a changed ground not played again
// ci-run: node tests/ground-rates.mjs
// ci-run: node tools/mutant-gate.mjs node tests/ground-rates.mjs --mutate
// ci-step: economy-selftests-6 | Ground pay as played, shard 1 of 2 - two parties hunt each ground and it pays the gold every ground pays
// ci-run: node tests/ground-rates.mjs --play --shard=1/2
// ci-step: economy-selftests-7 | Ground pay as played, shard 2 of 2 - two parties hunt each ground and it pays the gold every ground pays
// ci-run: node tests/ground-rates.mjs --play --shard=2/2
// Exit 0 green · 1 red · 2 harness.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DANGER_GROUNDS, PAY } from '../src/data/danger.js';
import { GROUND_RATES } from '../src/data/ground-rates.js';
import { HELD, HELD_MOST, RULED_HOUR, pastOf, problems, readings, strays } from '../tools/ground-rates.mjs';
import { refaded } from '../tools/balance-program/redesign/ground-pay.mjs';
import { RATE_RULE, againstRule, barePast, bareEntry, leansOf, nextPast, solveEntrySteps, solveFadeSteps, FADE_MOST, solveRates, isStart } from '../tools/lib/ground-rates.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = readFileSync(join(ROOT, 'src', 'data', 'danger.js'), 'utf8');

/* GR-1: read off the source, since the rows a reader imports carry the solved numbers */
function typed(src) {
  const a = src.indexOf('\nconst ROWS = {\n'), b = src.indexOf('\n};\n', a);
  if (a < 0 || b < 0) return ['GR-1 HARNESS: src/data/danger.js has no ROWS block'];
  const rows = src.slice(a, b).replace(/\/\*[\s\S]*?\*\//g, ''), ids = [...rows.matchAll(/^ {2}([a-z_]+): ground\(/gm)].map((m) => m[1]);
  const out = ids.length === Object.keys(DANGER_GROUNDS).length ? [] : ['GR-1 HARNESS: ' + ids.length + ' rows read of ' + Object.keys(DANGER_GROUNDS).length];
  const keys = new Set(['refKillsHead', 'coinPm', 'rowsKillsHead', 'entrySteps', 'fadeSteps', ...Object.values(GROUND_RATES).flatMap((r) => Object.keys(r))]);
  for (const k of keys) for (const m of rows.matchAll(new RegExp('\\b' + k + '\\b', 'g'))) out.push('GR-1 ' + (rows.slice(0, m.index).match(/^ {2}([a-z_]+): ground\(/gm) || ['  a row']).pop().trim().split(':')[0] + ' types its own ' + k + ': node tools/ground-rates.mjs sets it');
  return out;
}

/* GR-4 */
function ruleHolds(solve = solveRates) {
  const out = [], W = 20000, row = { refLevel: 40 }, start = { refLevel: 3, openStep: 0 }, floor = PAY.refKillsHead;
  const at = (xp, coinH, lootH, refKillsHead, coinPm) => ({ xp, coinH, lootH, played: { refKillsHead, coinPm } });
  /* the same fights paid by what was solved: coin by the coin level, Level XP and loot by the kill rate */
  const paid = (r, s) => ({ ...r, xp: (r.xp * r.played.refKillsHead) / s.refKillsHead, coinH: (r.coinH * s.coinPm) / r.played.coinPm, lootH: (r.lootH * r.played.refKillsHead) / s.refKillsHead });
  for (const [r, who] of [[at(1.2, 9000, 1500, 130, 4000), row], [at(1.9, 40000, 3000, 130, 9000), row], [at(0.5, 5000, 100, 150, 2000), row], [at(2.6, 30000, 900, 250, 120000), start]]) {
    const s = solve(r, who, W, floor), a = againstRule(paid(r, s), who, W);
    if (Math.abs(a.gold - 1) > 0.005) out.push('GR-4 a ground solved from ' + JSON.stringify(r) + ' pays ' + a.gold.toFixed(3) + ' of the rule\'s gold');
    if (!(s.refKillsHead >= floor)) out.push('GR-4 a kill rate of ' + s.refKillsHead + ' stands under the server\'s ' + floor);
    if (isStart(who) && s.refKillsHead !== floor) out.push('GR-4 the start ground is split over ' + s.refKillsHead + ' kills');
  }
  if (solve(at(RATE_RULE.xp * (1 + RATE_RULE.xpBand) - 0.01, 9000, 0, 130, 4000), row, W, floor).refKillsHead !== 130) out.push('GR-4 a kill rate moved inside its band');
  if (solve(at(RATE_RULE.xp * 1.5, 9000, 0, 130, 4000), row, W, floor).refKillsHead !== 195) out.push('GR-4 a ground at 1.5 of the rule\'s Level XP kept its kill rate');
  for (const bad of [at(1, 0, 10, 130, 4000), at(1, 9000, W * 2, 130, 4000), at(NaN, 9000, 0, 130, 4000)]) { let threw = false; try { solve(bad, row, W, floor); } catch { threw = true; } if (!threw) out.push('GR-4 a number was solved from ' + JSON.stringify(bad)); }
  return out;
}

/* GR-11: a ground on the rule, played again with a quarter more Health on its monsters: a fifth fewer kills, so a fifth less of everything */
function healthHolds(solve = solveRates, against = againstRule) {
  const out = [], W = 20000, row = { refLevel: 100 }, was = { xp: RATE_RULE.xp, coinH: W * RATE_RULE.gold - 1500, lootH: 1500, played: { refKillsHead: 150, coinPm: 4000 } };
  const now = { xp: was.xp * 0.8, coinH: was.coinH * 0.8, lootH: was.lootH * 0.8, played: { ...was.played, healthPm: 1250 } };
  const a = against(now, row, W), s = solve(now, row, W, PAY.refKillsHead);
  if (Math.abs(a.gold - 1) > 0.005 || Math.abs(a.xp - 1) > 0.005) out.push('GR-11 an hour a quarter more Health took a fifth of reads ' + a.gold.toFixed(2) + ' of the gold and ' + a.xp.toFixed(2) + ' of the Level XP');
  if (s.refKillsHead !== 150 || Math.abs(s.coinPm - 4000) > 10) out.push('GR-11 more monster Health is paid back: ' + JSON.stringify(s));
  return out;
}

/* GR-6: four grounds of the test's own */
function leanHolds(leans = leansOf, solve = solveRates) {
  const out = [], M = { thief: { family: 'Human' }, wolf: { family: 'Mammal' }, ghoul: { family: 'Undead' } }, pack = (band, thief, wolf) => ({ band, spawns: [{ monster: 'thief', w: thief }, { monster: 'wolf', w: wolf }] });
  const hunts = { camp: pack([20, 30], 9, 1), wood: pack([25, 35], 1, 9), far: pack([35, 45], 0, 10), shut: pack([36, 44], 10, 0), first: pack([1, 26], 0, 10) };
  const rows = Object.fromEntries(Object.keys(hunts).map((g) => [g, { refLevel: 25, ...(g === 'first' ? { openStep: 0 } : {}) }])), want = { camp: 1, wood: -1, far: 0, shut: 0, first: 0 };
  const got = leans(rows, hunts, ['camp', 'wood', 'far', 'first'], M);
  for (const g of Object.keys(want)) if (got[g] !== want[g]) out.push('GR-6 ' + g + ' leans ' + got[g] + ', not ' + want[g]);
  const opened = leans(rows, hunts, Object.keys(hunts), M);
  if (opened.far !== -1 || opened.shut !== 1) out.push('GR-6 a ground that opens beside one of the other kind gives neither a lean');
  const W = 20000, row = { refLevel: 40 }, r = { xp: RATE_RULE.xp, coinH: 24000, lootH: 1500, played: { refKillsHead: 130, coinPm: 4000 } }, even = solve(r, row, W, PAY.refKillsHead, 0);
  for (const side of [1, -1]) {
    const s = solve(r, row, W, PAY.refKillsHead, side), x = 1 - RATE_RULE.lean * side, hour = (r.coinH * s.coinPm) / 4000 + r.lootH;
    if (s.refKillsHead !== even.refKillsHead) out.push('GR-6 a lean moved the kill rate, and every drop chance with it');
    if (Math.abs((s.xpPm ?? 1000) / 1000 - x) > 1e-9 || Math.abs(hour / (W * RATE_RULE.gold) - (2 - x)) > 0.005) out.push('GR-6 a lean of ' + side + ' pays ' + (hour / (W * RATE_RULE.gold)).toFixed(3) + ' gold and ' + (s.xpPm ?? 1000) + ' Level XP');
    const again = solve({ ...r, xp: (r.xp * (s.xpPm ?? 1000)) / 1000, coinH: (r.coinH * s.coinPm) / 4000, played: s }, row, W, PAY.refKillsHead, side);
    if (again.refKillsHead !== s.refKillsHead || again.xpPm !== s.xpPm || Math.abs(again.coinPm - s.coinPm) > 10) out.push('GR-6 a leaning ground played again is solved to other numbers: ' + JSON.stringify([s, again]));
  }
  return out;
}

/* GR-7: a ground whose entry Level pays 0.7 of its reference, one inside the band, and the start ground */
function entryHolds(solve = solveEntrySteps) {
  const out = [], row = { entryLevel: 8, refLevel: 10 }, paid = (x, steps) => x * (1 + PAY.payStepXp) ** ((steps - PAY.levelSteps) * 2);
  const steps = solve(0.7, row, PAY);
  if (!(Number.isInteger(steps) && paid(0.7, steps) >= 1 && paid(0.7, steps - 1) < 1)) out.push('GR-7 an entry Level at 0.7 of the reference is raised to ' + paid(0.7, steps ?? PAY.levelSteps).toFixed(3));
  if (Math.abs(bareEntry(paid(0.7, steps), { ...row, entrySteps: steps }, PAY) - 0.7) > 1e-9) out.push('GR-7 a raised entry Level measured again reads another number');
  for (const [entry, who] of [[1 - RATE_RULE.goldBand + 0.001, row], [1.4, row], [0.5, { entryLevel: 1, refLevel: 3, openStep: 0 }], [0.5, { entryLevel: 9, refLevel: 9 }]]) if (solve(entry, who, PAY) !== null) out.push('GR-7 a ground was given steps of its own at ' + entry + ' on ' + JSON.stringify(who));
  return out;
}

/* GR-8: a road of the test's own, its fourth ground closed */
function pastHolds(solve = solveFadeSteps, follows = nextPast) {
  const out = [], row = { topLevel: 20 }, worth = ({ level, stay, best }, steps) => best / (stay * (1 + PAY.payStepXp) ** (-(steps - PAY.levelSteps) * (level - 20)));
  for (const past of [[{ level: 21, stay: 1000, best: 1000 }], [{ level: 26, stay: 1000, best: 1000 }], [{ level: 21, stay: 1000, best: 1090 }, { level: 23, stay: 1300, best: 1100 }, { level: 24, stay: 1200, best: 1100 }]]) {
    const steps = solve(past, row, PAY), least = (n) => Math.min(...past.map((x) => worth(x, n)));
    if (!(Number.isInteger(steps) && least(steps) >= RATE_RULE.stepUp - 1e-9 && (least(steps - 1) < RATE_RULE.stepUp || steps === RATE_RULE.fadeLeast))) out.push('GR-8 the next ground pays ' + least(steps).toFixed(3) + ' of staying from Level ' + past[0].level + ', by ' + steps + ' steps a Level');
  }
  if (solve([{ level: 21, stay: 500, best: 1000 }], row, PAY) !== RATE_RULE.fadeLeast || solve([], row, PAY) !== RATE_RULE.fadeLeast) out.push('GR-8 a ground well under the next, or with none, does not drop by the least');
  if (solve([{ level: 21, stay: 1000, best: 1000 }], row, PAY, RATE_RULE, 4) !== 4 || solve([], row, PAY, RATE_RULE, 3) !== 3) out.push('GR-8 a ground drops faster than it did before the rule');
  if (solve([], {}, PAY) !== null) out.push('GR-8 a ground with no last Level drops');
  if (Math.abs(barePast(1000 * (1 + PAY.payStepXp) ** (-(9 - PAY.levelSteps) * 3), 9, 23, row, PAY) - 1000) > 1e-9) out.push('GR-8 a ground played on its own steps reads another number');
  const rows = { low: { topLevel: 20, gearLevel: 10 }, twin: { topLevel: 25, gearLevel: 10 }, far: { topLevel: 40, gearLevel: 20 }, shut: { topLevel: 30, gearLevel: 20 } }, hunts = { low: { band: [10, 20] }, twin: { band: [15, 25] }, far: { band: [27, 40] }, shut: { band: [18, 30] } };
  const at = (g, open) => { const l = follows(g, rows, hunts, open); return l.length ? [l[0].level, l[l.length - 1].level, l[0].next.join('+')].join(' ') : 'none'; }, road = ['low', 'twin', 'far'];
  if (at('low', road) !== '27 40 far' || at('low', [...road, 'shut']) !== '21 40 shut' || at('far', road) !== 'none' || at('shut', road) !== 'none') out.push('GR-8 a ground is judged against the wrong next one: ' + [at('low', road), at('low', [...road, 'shut']), at('far', road), at('shut', road)].join(', '));
  return out;
}

/* GR-10: one ground of the test's own, told 400 before and played low, at 300, by one unlucky hour */
function estimates(settle = refaded) {
  const rows = (v) => ({ pay: { a: { four: [[10, 900, 900, 800, 900, 900, 800, 50], [21, v, v, v - 100, v, v, v - 100, 50], [40, v, v, v - 100, v, v, v - 100, 50]] } }, own: { a: { four: [[10, 0, 0, 0, 0, 0, 0], [40, 0, 0, 0, 0, 0, 0]] } } });
  const at = (x) => settle(rows(400), rows(300), () => ({ xp: x, coin: x }), () => 1, undefined, { a: { topLevel: 20, floorStep: 0 } }).pay.a.four.find((r) => r[0] === 21).slice(1, 4).join(' ');
  return [...(at(1.2) === '400 400 300' ? [] : ['GR-10 a kill pays more and the estimate went to ' + at(1.2) + ' from 400']), ...(at(0.7) === '300 300 200' ? [] : ['GR-10 a kill pays less and the estimate stayed at ' + at(0.7)])];
}
const slower = (rates = GROUND_RATES) => Object.entries(FADE_MOST).filter(([g, most]) => rates[g]?.fadeSteps > most).map(([g, most]) => `GR-9 ${g} takes ${rates[g].fadeSteps} steps a Level past its last, over the ${most} it took before the rule`);

const judge = ({ src = SRC, solve, leans, leanSolve, entrySolve, pastSolve, follows, settle, healthSolve, healthAgainst, ...w } = {}) => [...healthHolds(healthSolve, healthAgainst), ...pastHolds(pastSolve, follows), ...slower(w.rates), ...estimates(settle), ...entryHolds(entrySolve), ...typed(src), ...problems(w).map((p) => 'GR-2 ' + p), ...ruleHolds(solve), ...leanHolds(leans, leanSolve)];

const argv = process.argv.slice(2);
if (argv.includes('--play')) {
  const shard = (argv.find((a) => a.startsWith('--shard=')) || '--shard=1/1').slice(8);
  const r = spawnSync(process.execPath, [join(ROOT, 'tools', 'ground-rates.mjs'), '--play', '--shard', shard], { cwd: ROOT, stdio: 'inherit' });
  process.exit(r.status === null ? 2 : r.status);
}
/* GR-5's own verdict, with no hunt played: a ground over or under the band is refused, the Cellar is not, a ruled ground with an hour is held to it, and no other ground is ruled */
const RULED = 'mill_cellar,coppercap_warrens,cobalt_delvings,the_slake,millrace_sewer';
const playedHolds = (strays_ = strays, held = HELD, hours = RULED_HOUR) => {
  const out = [], warrens = 'coppercap_warrens', other = Object.keys(DANGER_GROUNDS).find((g) => !HELD[g]), cobalt = (gold) => strays_('cobalt_delvings', gold, held, hours), sewer = (gold) => strays_('millrace_sewer', gold, held, hours);
  if (Object.keys(held).join() !== RULED) out.push('GR-5 the grounds with ruled pay are ' + Object.keys(held).join(', ') + ': only ' + RULED + ' are');
  if (Object.keys(hours).join() !== 'cobalt_delvings,millrace_sewer') out.push('GR-5 the ruled hours are ' + Object.keys(hours).join(', ') + ': only Cobalt Delvings and the Sewer have one');
  if (!strays_(other, 1.68, held, hours) || !strays_(other, 0.5, held, hours) || !strays_(other, 0.76, held, hours) || strays_(other, 1.1, held, hours)) out.push('GR-5 a ground that strays from the rule is not told from one that keeps it');
  if (strays_('mill_cellar', 1.68, held, hours)) out.push('GR-5 the Mill Cellar\'s ruled gold is refused');
  if (strays_(warrens, 1.24, held, hours) || !strays_(warrens, HELD_MOST[warrens] + 0.01, held, hours) || !strays_(warrens, 0.5, held, hours)) out.push('GR-5 Coppercap Warrens\' ruled gold is not held between its own ceiling and the band');
  if (strays_('the_slake', 1.23, held, hours) || !strays_('the_slake', 1.26, held, hours) || !strays_('the_slake', 0.79, held, hours)) out.push('GR-5 The Slake\'s ruled gold is not held between its own ceiling and the band');
  if (cobalt(0.76)) out.push('GR-5 Cobalt Delvings is refused at what it paid when Tyler ruled');
  if (!cobalt(0.55) || !cobalt(1)) out.push('GR-5 Cobalt Delvings strays from what it paid when Tyler ruled and nothing says so');
  if (sewer(0.72) || !sewer(0.55) || !sewer(0.98)) out.push('GR-5 the Sewer is not held round what it paid when Tyler ruled on its tougher fights');
  return out;
};
const base = [...judge(), ...playedHolds()];
if (argv.includes('--mutate')) {
  if (base.length) { console.log('ground-rates: CONTROL red on the tree as it stands:\n  ' + base.join('\n  ')); process.exit(2); }
  const kept = readings(), one = Object.keys(DANGER_GROUNDS).find((g) => !isStart(DANGER_GROUNDS[g])), row = SRC.match(new RegExp('^  ' + one + ': ground\\(\\{ ', 'm'))[0];
  const rates = (r) => ({ rates: { ...GROUND_RATES, [one]: { ...GROUND_RATES[one], ...r } } });
  const without = (o, k) => Object.fromEntries(Object.entries(o).filter(([x]) => x !== k));
  const planted = [
    ['a coin level typed on a row', { src: SRC.replace(row, row + 'coinPm: 9000, ') }, 'GR-1'],
    ['first Levels typed on a row', { src: SRC.replace(row, row + 'entrySteps: 7, ') }, 'GR-1'],
    ['an entry Level left under the reference', { entrySolve: () => null }, 'GR-7'],
    ['steps of its own for every ground', { entrySolve: (e, r, p) => solveEntrySteps(e, r, p) ?? p.levelSteps + 5 }, 'GR-7'],
    ['a drop past the last Level typed on a row', { src: SRC.replace(row, row + 'fadeSteps: 20, ') }, 'GR-1'],
    ['the whole drop taken at the first Level past', { pastSolve: (p, r, pay) => solveFadeSteps(p.map((x) => ({ ...x, level: r.topLevel + 1 })), r, pay) }, 'GR-8'],
    ['only the first Level past is judged', { pastSolve: (p, r, pay) => solveFadeSteps(p.slice(0, 1), r, pay) }, 'GR-8'],
    ['a ground that keeps its pay past its last Level', { pastSolve: () => PAY.levelSteps }, 'GR-8'],
    ['a ground that drops faster than it did', { pastSolve: (p, r, pay) => solveFadeSteps(p, r, pay) }, 'GR-8'],
    ['twenty steps a Level for every ground', { pastSolve: (p, r) => (Number.isInteger(r.topLevel) ? 20 : null) }, 'GR-8'],
    ['a closed ground counted as the next one', { follows: (g, r, h) => nextPast(g, r, h, Object.keys(r)) }, 'GR-8'],
    ['another ground opened since it was measured', { past: (g) => (g === one ? [{ level: 76, next: ['the_saltings'] }] : pastOf(g)) }, 'GR-2'],
    ['an open ground with no last Level', { grounds: { ...DANGER_GROUNDS, [one]: without(DANGER_GROUNDS[one], 'topLevel') } }, 'GR-2'],
    ['a ground never measured at its entry Level', { kept: { ...kept, muster_barrows: without(kept.muster_barrows, 'entry') } }, 'GR-2'],
    ['a shipped drop faster than before the rule', rates({ fadeSteps: FADE_MOST[one] + 1 }), 'GR-9'],
    ['one low play told as it came', { settle: (was, now) => now }, 'GR-10'],
    ['the old estimate kept where a kill pays less', { settle: (was, now, paid, ...z) => refaded(was, now, () => ({ xp: 1, coin: 1 }), ...z) }, 'GR-10'],
    ['a kill rate typed on a row', { src: SRC.replace(row, row + 'refKillsHead: 130, ') }, 'GR-1'],
    ['the old rows rate typed on a row', { src: SRC.replace(row, row + 'rowsKillsHead: 130, ') }, 'GR-1'],
    ['a solved coin level nudged by hand', rates({ coinPm: GROUND_RATES[one].coinPm + 10 }), 'GR-2'],
    ['a ruled number nudged by hand', { rates: { ...GROUND_RATES, mill_cellar: { ...GROUND_RATES.mill_cellar, coinPm: GROUND_RATES.mill_cellar.coinPm + 10 } } }, 'GR-2'],
    ['a solved kill rate nudged by hand', rates({ refKillsHead: GROUND_RATES[one].refKillsHead + 1 }), 'GR-2'],
    ['a third pay number beside the two', rates({ bonusPm: 1100 }), 'GR-2'],
    ['a ground never measured', { kept: without(kept, one) }, 'GR-2'],
    ['a ground with no solved numbers', { rates: without(GROUND_RATES, one) }, 'GR-2'],
    ['a reading of a ground that is gone', { kept: { ...kept, old_field: kept[one] } }, 'GR-2'],
    ['a ground\'s monsters changed since it was played', { kept: { ...kept, [one]: { ...kept[one], print: '0' } } }, 'GR-2'],
    ['the loot left out of the hour', { solve: (r, w, g, f) => solveRates({ ...r, lootH: 0 }, w, g, f) }, 'GR-4'],
    ['a kill rate under the server\'s ceiling', { solve: (r, w, g) => solveRates(r, w, g, 10) }, 'GR-4'],
    ['a kill rate that moves inside its band', { solve: (r, w, g, f) => solveRates(r, w, g, f, 0, { ...RATE_RULE, xpBand: 0 }) }, 'GR-4'],
    ['a lean typed on a row', { src: SRC.replace(row, row + 'xpPm: 1150, ') }, 'GR-1'],
    ['a ground that leans with no other kind in reach', { leans: (rows, h, o, m) => Object.fromEntries(Object.entries(leansOf(rows, h, o, m)).map(([g, x]) => [g, x || (g === 'far' ? -1 : 0)])) }, 'GR-6'],
    ['a closed ground that counts', { leans: (rows, h, o, m) => leansOf(rows, h, Object.keys(h), m) }, 'GR-6'],
    ['nobody carries money', { leans: (rows, h, o, m) => leansOf(rows, h, o, m, { ...RATE_RULE, purse: [] }) }, 'GR-6'],
    ['a lean that moves gold alone', { leanSolve: (r, w, g, f, l) => { const { xpPm: _, ...s } = solveRates(r, w, g, f, l); return s; } }, 'GR-6'],
    ['a lean read into the kill rate', { leanSolve: (r, w, g, f, l) => { const s = solveRates(r, w, g, f, l); return { ...s, refKillsHead: s.refKillsHead - 10 * l }; } }, 'GR-6'],
    ['more monster Health paid back in gold', { healthSolve: (r, w, g, f) => solveRates({ ...r, played: { ...r.played, healthPm: undefined } }, w, g, f) }, 'GR-11'],
    ['an hour more Health took read as a poor ground', { healthAgainst: (r, w, g) => againstRule({ ...r, played: { ...r.played, healthPm: undefined } }, w, g) }, 'GR-11'],
  ];
  let missed = 0;
  for (const [name, w] of [['every ground passes as played', [() => null]], ['the ruled gold judged by the hour', [(g, x) => strays(g, x, {})]], ['a second ground ruled', [strays, { ...HELD, [one]: { coinPm: 1 } }]],
    ['a ruled ground judged by nothing', [strays, HELD, {}]], ['a ruled ground judged by the rule', [strays, HELD, { ...RULED_HOUR, cobalt_delvings: 1 }]], ['the Sewer judged by the rule', [strays, HELD, { ...RULED_HOUR, millrace_sewer: 1 }]], ['Coppercap Warrens pays anything at all', [(g, x, ...r) => (g === 'coppercap_warrens' ? null : strays(g, x, ...r))]], ['a second ruled hour', [strays, HELD, { ...RULED_HOUR, [one]: 0.7 }]]]) {
    const hit = playedHolds(...w).length > 0; if (!hit) missed++; console.log((hit ? '  ok   ' : '  MISS ') + 'GR-5 ' + name);
  }
  for (const [name, w, id] of planted) { const hit = judge(w).some((x) => x.startsWith(id)); if (!hit) missed++; console.log((hit ? '  ok   ' : '  MISS ') + id + ' ' + name); }
  console.log(`ground-rates --mutate: ${planted.length + 8 - missed} of ${planted.length + 8} refused`);
  process.exit(missed ? 1 : 0);
}
for (const p of base) console.log('  ✗ ' + p);
console.log(base.length ? `ground-rates: ${base.length} red` : `ground-rates: green, ${Object.keys(DANGER_GROUNDS).length} grounds pay by one rule and none types its own`);
process.exit(base.length ? 1 : 0);
