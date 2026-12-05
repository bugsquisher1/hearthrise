#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/balance-program/redesign/drops/no-flood.mjs — LAB RUN L1, "NO FLOOD" (lane/cloud-balance-checks, 2026-12-05;
// docs/design/redesign/21-flame-temper-imbue-loot.md section 4.7 L1: drops an hour a head within 5% between a party of four and the same
// heroes apart, at the same held depth).
//
//   node tools/balance-program/redesign/drops/no-flood.mjs --ground muster_barrows --level 60 [--hours 4] [--seeds 2] [--risk steady] [--json out.json]
//
// THE REAL SETTLE (tests/hunt-core/fixtures/play-ground.mjs -> hr-accrue accrueHunt), full sets, one hunt a run:
//   four+personal   tank, healer, ranger, mage with the instance's personal loot rule on
//   four+party      the same four, the same seed, the rule off (the party roll v0.3.0 plays): the SAME fights, so the same kills and depth
//   alone           each of the four heroes hunting the ground alone, the same seed, the rule on (a lone hero's roll is the whole row)
// Every run starts at the ground's reference step (DANGER_GROUNDS refStep; off the scale there is no depth).
// READ: item units a head an hour, vendor value a head an hour, kills a head an hour, and THE ROLL'S YIELD, which reads a four and a lone
// hero at one depth though they hold different steps: the units the rolled rows gave (every unit less the guaranteed rows', one a kill
// each) over what those rows state for the kills made (each killed kind's rows under 1 summed, x the kill-weighted drop dial,
// src/core/hunt/danger.js dangerDial dropPm at the step each kill fell on for the party's size). A yield near 1 is the table as written;
// NO FLOOD is the four's yield within 5% of the lone heroes'.
// Exit 0 ran (a verdict is printed, never an exit code) · 2 harness.
// ════════════════════════════════════════════════════════════════════════
import { writeFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..', '..', '..', '..');
const argv = process.argv.slice(2);
const arg = (k, d = null) => { const i = argv.indexOf('--' + k); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : d; };
const imp = (p) => import(pathToFileURL(join(ROOT, p)).href);

const GROUND = arg('ground', 'muster_barrows'), L = Number(arg('level', 60)), HOURS = Number(arg('hours', 4)), SEEDS = Number(arg('seeds', 2));
const RISK = arg('risk', 'steady');
const FOUR = ['tank', 'healer', 'ranger', 'mage'];

const { loadPlay } = await imp('tests/hunt-core/fixtures/play-ground.mjs');
const P = await loadPlay(ROOT);
const DG = await imp('src/core/hunt/danger.js');
const { HUNT_GROUNDS } = await imp('src/data/hunt-grounds.js');
const { DANGER_GROUNDS } = await imp('src/data/danger.js');
const CAT = await imp('supabase/functions/hr-accrue/catalogue.js');
const { ITEMS } = await imp('src/data/items.js');
const ground = HUNT_GROUNDS[GROUND];
if (!ground) { console.error('no-flood: no ground ' + GROUND); process.exit(2); }
const onScale = Object.prototype.hasOwnProperty.call(DANGER_GROUNDS, GROUND);
const START = onScale ? DANGER_GROUNDS[GROUND].refStep : 0;

function play(roles, personalLoot, seed) {
  let step = null, kills = 0, dialSum = 0, stepSum = 0;
  const dialAt = (s, n) => { try { const d = DG.dangerDial(ground, s, n); return Number.isFinite(d.dropPm) ? d.dropPm : 1000; } catch { return 1000; } };
  const r = P.run(GROUND, L, roles, { spanMs: HOURS * 3600000, fullSet: true, gold: 50000000, plan: { risk: RISK, danger: START }, personalLoot,
    secret: String(-4611686018427387904n + BigInt(seed) * 7919n),
    onWindow: (out) => {
      for (const e of out.events || []) {
        if (!e) continue;
        if (e.type === 'danger' && Number.isFinite(e.to)) step = e.to;
        if (e.type === 'kill') { kills++; if (onScale) { const s = step === null ? START : step; dialSum += dialAt(s, roles.length); stepSum += s; } }
      }
    } });
  const heads = roles.length, hours = (r.playedMs || r.spanMs) / 3600000;
  const units = Object.values(r.items).reduce((a, n) => a + n, 0);
  const value = Object.entries(r.items).reduce((a, [id, n]) => a + n * CAT.vendorPriceOf(ITEMS, id), 0);
  const K = r.totals.kills;
  /* the guaranteed rows' units (one a kill of each kind carrying one, dealt or rolled at 1) and what the rolled rows state for these kills */
  let sure = 0, stated = 0;
  for (const [kind, n] of Object.entries(r.killsBy)) for (const d of (P.MONSTERS[kind] || {}).drops || []) { if (d.ch >= 1) sure += n; else stated += n * d.ch; }
  const dialMean = kills && onScale ? dialSum / kills : 1000;
  return { sure, stated, rolled: units - sure, yield: stated > 0 ? (units - sure) / (stated * dialMean / 1000) : null, heads, hours, kills: K, units, value, falls: r.falls, ended: r.totals.ended, dial: kills && onScale ? dialSum / kills : 1000, step: kills && onScale ? stepSum / kills : null,
    unitsHeadHour: units / heads / hours, valueHeadHour: value / heads / hours, killsHeadHour: K / heads / hours, unitsKill: K ? units / K : 0, valueKill: K ? value / K : 0,
    bySeat: r.heroes.map((k) => Object.values(r.heroItems[k] || {}).reduce((a, n) => a + n, 0)) };
}

const mean = (v) => v.reduce((a, x) => a + x, 0) / Math.max(1, v.length);
const rows = [];
for (let s = 0; s < SEEDS; s++) {
  const fp = play(FOUR, true, s), fr = play(FOUR, false, s);
  const lone = FOUR.map((role) => play([role], true, s));
  rows.push({ seed: s, fp, fr, lone });
  console.error(`[${GROUND} seed ${s}] four ${fp.kills} kills, alone ${lone.map((x) => x.kills).join('/')}`);
}
const agg = (pickRun) => {
  const runs = rows.flatMap(pickRun);
  const tot = (f) => runs.reduce((a, x) => a + f(x), 0);
  const headHours = tot((x) => x.heads * x.hours), K = tot((x) => x.kills);
  return { runs: runs.length, headHours, kills: K, unitsHeadHour: tot((x) => x.units) / headHours, valueHeadHour: tot((x) => x.value) / headHours, killsHeadHour: K / headHours,
    unitsKill: tot((x) => x.units) / K, valueKill: tot((x) => x.value) / K, dial: tot((x) => x.dial * x.kills) / K, step: onScale ? tot((x) => (x.step || 0) * x.kills) / K : null, falls: tot((x) => x.falls),
    rolled: tot((x) => x.rolled), yield: tot((x) => x.rolled) / tot((x) => x.stated * x.dial / 1000) };
};
const A = { fourPersonal: agg((r) => [r.fp]), fourParty: agg((r) => [r.fr]), alone: agg((r) => r.lone) };
const pct = (a, b) => ((100 * (a - b)) / b).toFixed(1) + '%';
const f = (n, d = 2) => (Number.isFinite(n) ? n.toFixed(d) : '-');
console.log(`L1 no flood: ${GROUND}, Level ${L}, ${RISK}, ${SEEDS} seeds x ${HOURS} h (the real settle, full sets)`);
console.log('  arm              kills  kills/head-h  units/head-h  value/head-h  units/kill  value/kill  mean step  drop dial  rolled units  yield  falls');
for (const [name, a] of Object.entries(A)) {
  console.log('  ' + name.padEnd(15) + String(a.kills).padStart(7) + f(a.killsHeadHour, 1).padStart(14) + f(a.unitsHeadHour, 1).padStart(14) + f(a.valueHeadHour, 0).padStart(14)
    + f(a.unitsKill, 3).padStart(12) + f(a.valueKill, 1).padStart(12) + f(a.step, 1).padStart(11) + f(a.dial / 1000, 3).padStart(11) + String(a.rolled).padStart(14) + f(a.yield, 3).padStart(7) + String(a.falls).padStart(7));
}
console.log(`  the switch (same fights): personal against the party roll, units a head an hour ${pct(A.fourPersonal.unitsHeadHour, A.fourParty.unitsHeadHour)}, value ${pct(A.fourPersonal.valueHeadHour, A.fourParty.valueHeadHour)}`);
const se = (a, b) => (100 * Math.sqrt(1 / a.rolled + 1 / b.rolled)).toFixed(1);
console.log(`  four against apart, at one depth (the roll's yield): ${pct(A.fourPersonal.yield, A.alone.yield)} (counting noise about +-${se(A.fourPersonal, A.alone)}%, one sigma); the party roll against apart ${pct(A.fourParty.yield, A.alone.yield)}`);
console.log(`  four against apart, as played (a head an hour, each at the step it held): units ${pct(A.fourPersonal.unitsHeadHour, A.alone.unitsHeadHour)}, value ${pct(A.fourPersonal.valueHeadHour, A.alone.valueHeadHour)}, kills ${pct(A.fourPersonal.killsHeadHour, A.alone.killsHeadHour)}`);
console.log('  seats, units a seat (personal): ' + rows.map((r) => r.fp.bySeat.join('/')).join('  ') + '   (party roll): ' + rows.map((r) => r.fr.bySeat.join('/')).join('  '));
const out = arg('json');
if (out) writeFileSync(out, JSON.stringify({ ground: GROUND, level: L, risk: RISK, hours: HOURS, seeds: SEEDS, agg: A, rows }, null, 1) + '\n');
