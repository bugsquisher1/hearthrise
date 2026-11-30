#!/usr/bin/env node
// tools/balance-program/redesign/econ/supply-bands.mjs — THE STORE KIT'S SHARE OF THE HOUR'S PAY BY BAND, ALONE AND IN A FOUR
// (lane/b-econ2, game designer, 2026-11-29; the 2026-11-29b audit's B-01). The real engine (held-four's path: worker.mjs -> cell.mjs
// -> accrueHunt), each use priced as the server charges it (supply-basics.js storeUsePrice at the buyer's store step, wage.js depthStep
// of the held depth), against coin plus sold loot. The band is 09 2.5's store kit, 0.2 to 0.3 (tests/econ-levers.mjs KIT_BAND).
//   node tools/balance-program/redesign/econ/supply-bands.mjs [--gear low|mid] [--hours 1] [--seeds 2] [--json out.json]
import { fork } from 'node:child_process';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { writeFileSync } from 'node:fs';
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..');
const imp = (p) => import(pathToFileURL(join(ROOT, p)).href);
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const GEAR = arg('gear', 'mid'), HOURS = Number(arg('hours', '1')), SEEDS = Number(arg('seeds', '2'));
export const ROWS = [[10, 'meadowbrook_thicket'], [20, 'mosslight_glade'], [32, 'coppercap_warrens'], [44, 'coppercap_warrens']];
const LINEUPS = { four: ['hammer', 'bow', 'mage', 'healer'], hammer: ['hammer'], bow: ['bow'], mage: ['mage'] };

const { loadGridData, buildCell } = await imp('tools/balance-program/progression-grid.mjs');
const { loadKits } = await imp('tools/balance-program/grid-kit.mjs');
const { heldStart } = await imp('tools/balance-program/redesign/held-four.mjs');
const { storeUsePrice } = await imp('src/data/supply-basics.js');
const { depthStep } = await imp('src/core/wage.js');
const D = await loadGridData(ROOT), K = await loadKits(ROOT);
const jobs = [];
for (const [L, ground] of ROWS) for (const [name, styles] of Object.entries(LINEUPS)) {
  const b = buildCell(D, K, { L, gear: GEAR, styles, tier: 'normal', ground });
  const start = await heldStart(ROOT, ground);
  for (let s = 0; s < SEEDS; s++) jobs.push({ key: `${L}:${name}#${s}`, job: { ...b.cell, options: { risk: 'steady', danger: start }, hours: HOURS, seeds: 1, holdLevel: true, id: `SB:${L}:${name}#${s}`, seedBase: 1000 + s } });
}
const out = {}, errors = [];
await new Promise((done) => {
  let alive = Math.min(6, jobs.length);
  for (let i = 0, k = alive; i < k; i++) {
    const w = fork(join(ROOT, 'tools', 'balance-sim', 'worker.mjs'), [ROOT], { stdio: ['ignore', 'ignore', 'inherit', 'ipc'] });
    const feed = () => { const j = jobs.shift(); if (!j) { w.kill(); return; } w.cur = j; w.send({ type: 'job', job: j.job }); };
    w.on('message', (m) => { if (m.type === 'ready') return feed(); if (m.type === 'done') out[w.cur.key] = m.result; else errors.push(w.cur.key + ': ' + String(m.error).split('\n')[0]); w.cur = null; feed(); });
    w.on('exit', () => { if (--alive === 0) done(); });
  }
});
if (errors.length) { console.error(errors.join('\n')); process.exit(2); }
const rows = [];
for (const [L, ground] of ROWS) for (const name of Object.keys(LINEUPS)) {
  const by = {}; let pay = 0, bill = 0, held = 0, deaths = 0, n = 0, eats = 0;
  for (let s = 0; s < SEEDS; s++) {
    const r = out[`${L}:${name}#${s}`]; if (!r) continue;
    const d = r.party.danger || []; const h = d.length ? d[d.length - 1][3] : NaN;
    const step = depthStep(ground, h) ?? L;
    for (const hero of r.heroes) {
      pay += hero.incomePerH; deaths += hero.deaths; eats += (hero.eatsPerH.own + hero.eatsPerH.store);
      for (const [id, k] of Object.entries(hero.buysPerH || {})) { const g = k * (storeUsePrice(id, step) || 0); bill += g; by[id] = (by[id] || 0) + g; }
    }
    held += h; n++;
  }
  const seats = LINEUPS[name].length * n;
  rows.push({ L, ground, lineup: name, payH: Math.round(pay / seats), billH: Math.round(bill / seats), share: +(bill / pay).toFixed(3), held: Math.round(held / n), eatsH: +(eats / seats).toFixed(1), deaths, by: Object.fromEntries(Object.entries(by).map(([k, v]) => [k, Math.round(v / seats)])) });
}
console.log('gear ' + GEAR + ', Steady, ' + SEEDS + ' seeds x ' + HOURS + ' h, a head an hour');
console.log('L   ground               lineup   pay/h   kit/h  share  held  eats/h deaths');
for (const r of rows) console.log(String(r.L).padEnd(4) + r.ground.padEnd(21) + r.lineup.padEnd(8) + String(r.payH).padStart(7) + String(r.billH).padStart(8) + String(r.share).padStart(7) + String(r.held).padStart(6) + String(r.eatsH).padStart(8) + String(r.deaths).padStart(6) + '  ' + JSON.stringify(r.by));
if (arg('json')) writeFileSync(arg('json'), JSON.stringify(rows, null, 1));
