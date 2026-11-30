#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/balance-program/redesign/kill-gaps.mjs — THE GAPS BETWEEN KILLS OF A HUNT LEFT TO RUN, ON THE REAL ENGINE (lane/no-kills, 2026-11-29).
//
//   node tools/balance-program/redesign/kill-gaps.mjs [--hours 3] [--seeds 1] [--workers 4] [--only id,id] [--parties four,tank,...]
//        [--risks careful,steady,bold] [--gear low] [--json <file>] [--shipped]
//
// The game designer's B-08 rule (CONFLICTS.md 2026-11-29): a hunt ends `no_kills` after NO_KILL_END_MIN with no monster dying in its world,
// and the dial sits well over the longest gap between kills of a hunt that is still killing (every ground at its floor, solo and a four,
// each stance); a real gap that reaches it raises the dial, never a ground. Each cell is the matrix's (progression-grid.mjs buildCell:
// played bars, real shopping) at the ground's floor: its hunt's bottom Level in the LOW kit (the fresh company the band's floor is cut on,
// src/data/danger.js THE FLOOR RE-CUT), from the start a company that held the floor is given (floorStep less DANGER.startMargin), one hunt
// the whole span (tools/balance-sim/worker.mjs -> cell.mjs runCell, cell.killGaps -> hr-accrue accrueHunt -> src/core/combat-sim.js).
// The parties: the standard mixed four (hammer, bow, mage, healer) and each style alone.
// THE END OFF: the cells play a planted copy (src, the play-ground fixture, the hr-accrue settle) whose NO_KILL_END_MIN is a million
// minutes, so a gap is measured whole; --shipped plays the repo as it is.
// Per cell: the five longest gaps (seconds, seed, the minute each ended) and the longest tail since a hunt's last kill. The summary names
// the longest gap that kills came after, against the shipped span. tests/hunt-core/no-kills.mjs quiet-gaps is the standing, lighter guard.
//
// Exit 0 ran (a reading is printed, never a verdict) · 2 harness.
// ════════════════════════════════════════════════════════════════════════
import { fork } from 'node:child_process';
import { writeFileSync, readFileSync, mkdtempSync, cpSync, rmSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const argv = process.argv.slice(2);
const arg = (k, d = null) => { const i = argv.indexOf('--' + k); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : d; };
const HOURS = Number(arg('hours', 3)), SEEDS = Number(arg('seeds', 1)), WORKERS = Number(arg('workers', 4));
if (!(HOURS > 0) || !(SEEDS >= 1) || !(WORKERS >= 1)) { console.error('kill-gaps: --hours, --seeds and --workers want positive numbers'); process.exit(2); }
const ONLY = arg('only') ? arg('only').split(',') : null;
const FOUR = ['hammer', 'bow', 'mage', 'healer'];
const PARTIES = arg('parties') ? arg('parties').split(',') : ['four', 'tank', 'hammer', 'bow', 'mage', 'healer'];
const GEAR = arg('gear', 'low');
const SHIPPED = argv.includes('--shipped');
const JSON_OUT = arg('json');
const imp = (p) => import(pathToFileURL(join(ROOT, p)).href);

const H0 = await imp('src/data/hunt-sessions.js');
const SPAN_S = H0.NO_KILL_END_MIN * 60;
/* THE PLANTED COPY: what a worker loads from its root (cell.mjs: src, the play-ground fixture, the settle), the dial a million minutes */
let at = ROOT, tmp = null;
if (!SHIPPED) {
  tmp = mkdtempSync(join(tmpdir(), 'kill-gaps-'));
  const noImages = (f) => !/\.(png|webp|gif|jpg)$/i.test(f);
  for (const d of ['src', 'tests/hunt-core/fixtures', 'supabase/functions/hr-accrue']) cpSync(join(ROOT, d), join(tmp, d), { recursive: true, filter: noImages });
  const f = join(tmp, 'src/data/hunt-sessions.js');
  const anchor = 'export const NO_KILL_END_MIN = ' + H0.NO_KILL_END_MIN + ';';
  const text = readFileSync(f, 'utf8');
  if (text.split(anchor).length !== 2) { console.error('kill-gaps: NO_KILL_END_MIN is not written as `' + anchor + '`'); process.exit(2); }
  writeFileSync(f, text.replace(anchor, 'export const NO_KILL_END_MIN = 1000000;'));
  at = tmp;
}

function pool(jobs, n) {
  const queue = jobs.slice(), out = {}, errors = [];
  return new Promise((finish) => {
    let alive = Math.max(1, Math.min(n, queue.length));
    for (let i = 0, k = alive; i < k; i++) {
      const w = fork(join(ROOT, 'tools', 'balance-sim', 'worker.mjs'), [at], { stdio: ['ignore', 'ignore', 'inherit', 'ipc'] });
      const feed = () => { const j = queue.shift(); if (!j) { w.kill(); return; } w.cur = j; w.send({ type: 'job', job: j.job }); };
      w.on('message', (m) => {
        if (m.type === 'ready') { feed(); return; }
        if (m.type === 'done') { out[w.cur.key] = m.result; console.log(JSON.stringify(rowOf(w.cur, m.result))); } else errors.push(`${w.cur.key}: ${String(m.error).split('\n')[0]}`);
        w.cur = null; feed();
      });
      w.on('exit', () => { if (w.cur) errors.push(`${w.cur.key}: the worker exited`); if (--alive === 0) finish({ out, errors }); });
    }
  });
}
const rowOf = (j, r) => ({ ...j.meta, kills: Math.round(r.party.killsPerH * r.party.hours), killGaps: r.party.killGaps,
  deaths: r.heroes.reduce((a, h) => a + h.deaths, 0), ended: [...new Set(r.heroes.flatMap((h) => Object.keys(h.ended || {})))] });

let rows = [];
try {
  const { loadGridData, buildCell } = await imp('tools/balance-program/progression-grid.mjs');
  const { loadKits } = await imp('tools/balance-program/grid-kit.mjs');
  const D = await loadGridData(ROOT), K = await loadKits(ROOT);
  const G = await imp('src/data/hunt-grounds.js');
  const DG = await imp('src/data/danger.js');
  const H = await imp('src/data/hunts.js');
  const RISKS = arg('risks') ? arg('risks').split(',') : Object.keys(DG.RISKS);
  const jobs = [];
  for (const id of Object.keys(G.OPEN_GROUNDS)) {
    if (ONLY && !ONLY.includes(id)) continue;
    const L = H.HUNT_INDEX[id].band[0];
    const row = DG.DANGER_GROUNDS[id];
    const start = Math.max(0, ((row && row.floorStep) || 0) - DG.DANGER.startMargin);
    for (const party of PARTIES) for (const risk of RISKS) {
      const styles = party === 'four' ? FOUR : [party];
      const b = buildCell(D, K, { L, gear: GEAR, styles, tier: 'normal', ground: id });
      const cell = { ...b.cell, options: { risk, danger: start }, hours: HOURS, seeds: SEEDS, segmentH: HOURS, killGaps: true };
      jobs.push({ key: id + ':' + party + ':' + risk, meta: { ground: id, L, party, risk, start }, job: { ...cell, id: 'GAPS:' + id + ':' + party + ':' + risk, seedBase: 1000 } });
    }
  }
  const { out, errors } = await pool(jobs, WORKERS);
  if (errors.length) { console.error('kill-gaps: the simulator failed:\n  ' + errors.join('\n  ')); process.exitCode = 2; }
  rows = jobs.filter((j) => out[j.key]).map((j) => rowOf(j, out[j.key]));
  if (JSON_OUT) writeFileSync(JSON_OUT, JSON.stringify(rows, null, 1));
} finally { if (tmp) rmSync(tmp, { recursive: true, force: true }); }
const real = rows.filter((r) => r.killGaps && r.killGaps.top.length).sort((a, b) => b.killGaps.top[0][0] - a.killGaps.top[0][0]);
console.log('kill-gaps: ' + rows.length + ' cells, ' + HOURS + ' h x ' + SEEDS + ' seed(s), ' + GEAR + ' kits, the no-kill end ' + (SHIPPED ? 'as shipped' : 'off') + ', the shipped span ' + SPAN_S + ' s');
if (real.length) console.log('  the longest gap kills came after: ' + real[0].killGaps.top[0][0] + ' s (' + real[0].ground + ' L' + real[0].L + ' ' + real[0].party + ' ' + real[0].risk + ')');
console.log('  a gap at or past the span: ' + (real.filter((r) => r.killGaps.top[0][0] >= SPAN_S).map((r) => r.ground + ' ' + r.party + ' ' + r.risk + ' ' + r.killGaps.top[0][0] + ' s').join(' | ') || 'none'));
