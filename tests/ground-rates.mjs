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
//   GR-5  (--play) each ground is played for an hour by each party and pays within 20% of the rule's gold: a change to combat, gear or monsters that
//         moved a ground's pay is refused here, and one command sets it right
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
import { problems, readings } from '../tools/ground-rates.mjs';
import { RATE_RULE, againstRule, solveRates, isStart } from '../tools/lib/ground-rates.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = readFileSync(join(ROOT, 'src', 'data', 'danger.js'), 'utf8');

/* GR-1: read off the source, since the rows a reader imports carry the solved numbers */
function typed(src) {
  const a = src.indexOf('\nconst ROWS = {\n'), b = src.indexOf('\n};\n', a);
  if (a < 0 || b < 0) return ['GR-1 HARNESS: src/data/danger.js has no ROWS block'];
  const rows = src.slice(a, b).replace(/\/\*[\s\S]*?\*\//g, ''), ids = [...rows.matchAll(/^ {2}([a-z_]+): ground\(/gm)].map((m) => m[1]);
  const out = ids.length === Object.keys(DANGER_GROUNDS).length ? [] : ['GR-1 HARNESS: ' + ids.length + ' rows read of ' + Object.keys(DANGER_GROUNDS).length];
  const keys = new Set(['refKillsHead', 'coinPm', 'rowsKillsHead', ...Object.values(GROUND_RATES).flatMap((r) => Object.keys(r))]);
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

const judge = ({ src = SRC, solve, ...w } = {}) => [...typed(src), ...problems(w).map((p) => 'GR-2 ' + p), ...ruleHolds(solve)];

const argv = process.argv.slice(2);
if (argv.includes('--play')) {
  const shard = (argv.find((a) => a.startsWith('--shard=')) || '--shard=1/1').slice(8);
  const r = spawnSync(process.execPath, [join(ROOT, 'tools', 'ground-rates.mjs'), '--play', '--shard', shard], { cwd: ROOT, stdio: 'inherit' });
  process.exit(r.status === null ? 2 : r.status);
}
const base = judge();
if (argv.includes('--mutate')) {
  if (base.length) { console.log('ground-rates: CONTROL red on the tree as it stands:\n  ' + base.join('\n  ')); process.exit(2); }
  const kept = readings(), one = Object.keys(DANGER_GROUNDS).find((g) => !isStart(DANGER_GROUNDS[g])), row = SRC.match(new RegExp('^  ' + one + ': ground\\(\\{ ', 'm'))[0];
  const rates = (r) => ({ rates: { ...GROUND_RATES, [one]: { ...GROUND_RATES[one], ...r } } });
  const without = (o, k) => Object.fromEntries(Object.entries(o).filter(([x]) => x !== k));
  const planted = [
    ['a coin level typed on a row', { src: SRC.replace(row, row + 'coinPm: 9000, ') }, 'GR-1'],
    ['a kill rate typed on a row', { src: SRC.replace(row, row + 'refKillsHead: 130, ') }, 'GR-1'],
    ['the old rows rate typed on a row', { src: SRC.replace(row, row + 'rowsKillsHead: 130, ') }, 'GR-1'],
    ['a solved coin level nudged by hand', rates({ coinPm: GROUND_RATES[one].coinPm + 10 }), 'GR-2'],
    ['a solved kill rate nudged by hand', rates({ refKillsHead: GROUND_RATES[one].refKillsHead + 1 }), 'GR-2'],
    ['a third pay number beside the two', rates({ bonusPm: 1100 }), 'GR-2'],
    ['a ground never measured', { kept: without(kept, one) }, 'GR-2'],
    ['a ground with no solved numbers', { rates: without(GROUND_RATES, one) }, 'GR-2'],
    ['a reading of a ground that is gone', { kept: { ...kept, old_field: kept[one] } }, 'GR-2'],
    ['a ground\'s monsters changed since it was played', { kept: { ...kept, [one]: { ...kept[one], print: '0' } } }, 'GR-2'],
    ['the loot left out of the hour', { solve: (r, w, g, f) => solveRates({ ...r, lootH: 0 }, w, g, f) }, 'GR-4'],
    ['a kill rate under the server\'s ceiling', { solve: (r, w, g) => solveRates(r, w, g, 10) }, 'GR-4'],
    ['a kill rate that moves inside its band', { solve: (r, w, g, f) => solveRates(r, w, g, f, { ...RATE_RULE, xpBand: 0 }) }, 'GR-4'],
  ];
  let missed = 0;
  for (const [name, w, id] of planted) { const hit = judge(w).some((x) => x.startsWith(id)); if (!hit) missed++; console.log((hit ? '  ok   ' : '  MISS ') + id + ' ' + name); }
  console.log(`ground-rates --mutate: ${planted.length - missed} of ${planted.length} refused`);
  process.exit(missed ? 1 : 0);
}
for (const p of base) console.log('  ✗ ' + p);
console.log(base.length ? `ground-rates: ${base.length} red` : `ground-rates: green, ${Object.keys(DANGER_GROUNDS).length} grounds pay by one rule and none types its own`);
process.exit(base.length ? 1 : 0);
