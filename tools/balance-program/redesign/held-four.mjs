// ════════════════════════════════════════════════════════════════════════
// tools/balance-program/redesign/held-four.mjs — A COMPANY PLAYED AT ITS HELD DEPTH, ON THE REAL ENGINE (lane/r6-release-plan, 2026-11-22).
//
// The shared reader for two guards that judge the Danger scale from a HELD start, not from step 0 (12-targets section 2.6):
//   tests/level-curve.mjs C7   T-02 re-aimed: a Steady four at its held depth earns the hours table, +-20%
//   tests/lineup-v4.mjs        T-03 retired into V4: a four of one style loses to a mixed four; no lineup is best on every scale ground
// Every number comes off the same path v1-climb.mjs plays (tools/balance-sim/worker.mjs -> cell.mjs runCell -> hr-accrue accrueHunt ->
// src/core/combat-sim.js): the matrix's MID kits and played bars, a real hunt with the real death rule, one engine a process.
//
// THE HELD START is the game's own start rule (src/data/danger.js DANGER.startMargin): a company opens `startMargin` steps under the step it
// held before. The step it holds on a scale ground is that ground's reference step (DANGER_GROUNDS refStep: the band's middle, MEASURED
// as the Steady four's hold, 12-targets 2.5), so a held start is refStep - startMargin, unless a cell names another start.
//
//   import { playCells, tableRate } from './held-four.mjs';
//   const out = await playCells(ROOT, [{ id, ground, L, styles, risk, start, hours, seeds }], { workers });
//   out[id] = { xpHeadH, xpHeadHSeeds, deaths, held, killsH, killsBy, incomeHeadH, storeHeadH, heldSeeds, seats }  (killsBy: monster -> kills an hour)
// (a cell's slotsByRole { role: [slot] } adds slots to a starting bar; its fights: true answers each kind's kills, mean fight in seconds and damage
// dealt in one, played at a short windowMs)
// (seats: each seed's heroes, { style, incomePerH, buysPerH, eatsPerH }: the reads a supply band prices)
// PURE ESM; Node only (it forks the simulator's worker).
// ════════════════════════════════════════════════════════════════════════
import { fork } from 'node:child_process';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { cpus } from 'node:os';
import { FOE_ATTACK_SPELLS } from '../../../src/data/foe-attacks.js';

const imp = (root, p) => import(pathToFileURL(join(root, p)).href);

/** The hours table's Level XP a head an hour at Level L: the XP to the next Level over the hours that Level takes (danger.js hoursForLevel). */
export async function tableRate(root, L) {
  const { hoursForLevel } = await imp(root, 'src/core/hunt/danger.js');
  const XP = await imp(root, 'src/core/xp.js');
  return (XP.charXpForLevel(L + 1) - XP.charXpForLevel(L)) / hoursForLevel(L);
}

/** The step a company holds before (the ground's reference step) less the game's start margin. */
export async function heldStart(root, ground) {
  const { DANGER, DANGER_GROUNDS } = await imp(root, 'src/data/danger.js');
  const g = DANGER_GROUNDS[ground];
  if (!g) throw new Error(`held-four: ${ground} is not a scale ground (src/data/danger.js DANGER_GROUNDS)`);
  return Math.max(0, g.refStep - DANGER.startMargin);
}

function pool(root, jobs, n) {
  const queue = jobs.slice(), out = {}, errors = [];
  return new Promise((finish) => {
    let alive = Math.max(1, Math.min(n, queue.length));
    for (let i = 0, k = alive; i < k; i++) {
      const w = fork(join(root, 'tools', 'balance-sim', 'worker.mjs'), [root], { stdio: ['ignore', 'ignore', 'inherit', 'ipc'] });
      const feed = () => { const j = queue.shift(); if (!j) { w.kill(); return; } w.cur = j; w.send({ type: 'job', job: j.job }); };
      w.on('message', (m) => {
        if (m.type === 'ready') { feed(); return; }
        if (m.type === 'done') out[w.cur.key] = m.result; else errors.push(`${w.cur.key}: ${String(m.error).split('\n')[0]}`);
        w.cur = null; feed();
      });
      w.on('exit', () => { if (w.cur) errors.push(`${w.cur.key}: the worker exited`); if (--alive === 0) finish({ out, errors }); });
    }
  });
}

/**
 * Play every cell `seeds` times and read each one's Level XP a head an hour (the party's, over the whole hunt).
 * A cell: { id, ground, L, styles, risk, start?, limit?, hours, seeds, gear?, maxIl?, windowMs? }. limit: the hunt's Depth Limit. maxIl: no seat wears a piece over that item Level (a ground
 * inside one gear tier measured in its own kit, 29-tuning-pass.md 7.5, as v1-climb.mjs --max-il). windowMs: the settle's cut (cell.mjs windowOf;
 * absent, 10 s alone and 30 s in a party), so a guard plays one hunt viewed and closed. personalLoot: every seat rolls its own drops of its own
 * way (cell.mjs personalLoot; 12-targets 33), the hour a player is paid; absent, the party's one roll. learnedBySeat: each seat's learned Talents (cell.mjs). startBar: every seat plays the bar a new hero is given
 * (start-kit.js START_BAR and its way's own moves, no rune spell) and holds no Talents: what QA pass 12 found heroes on, where the played bar is a veteran's. Throws on any worker error (a harness fault, never a verdict).
 */
export async function playCells(root, cells, { workers = Math.max(1, Math.min(8, cpus().length - 1)) } = {}) {
  const { loadGridData, buildCell } = await imp(root, 'tools/balance-program/progression-grid.mjs');
  const { loadKits } = await imp(root, 'tools/balance-program/grid-kit.mjs');
  const D = await loadGridData(root), K = await loadKits(root);
  const { ITEMS } = await imp(root, 'src/data/items.js');
  const over = (maxIl) => Object.keys(ITEMS).filter((id) => { const it = ITEMS[id]; return it && typeof it.slot === 'string' && it.slot !== 'ammo' && Number.isInteger(it.iL) && it.iL > maxIl; });
  const jobs = [];
  for (const c of cells) {
    const start = Number.isInteger(c.start) ? c.start : await heldStart(root, c.ground);
    const b = buildCell(D, K, { L: c.L, gear: c.gear || 'mid', styles: c.styles, tier: 'normal', ground: c.ground, ...(Number.isInteger(c.maxIl) ? { exclude: over(c.maxIl) } : {}) });
    /* c.holdLevel (lane/scale-early-grounds): the four stays at Level L all the cell (tools/balance-sim/cell.mjs holdLevel), so its pay is read
       against Level L's table exactly; a Level 3 four on the Mill Cellar would otherwise be outgrown within the hour */
    const cell = { ...b.cell, options: { risk: c.risk, danger: start, ...(Number.isInteger(c.limit) ? { depth_limit: c.limit } : {}) }, hours: c.hours, seeds: 1, ...(c.holdLevel ? { holdLevel: true } : {}),
      ...(Number.isInteger(c.windowMs) ? { windowMs: c.windowMs } : {}), ...(c.startBar ? { startBar: true, talentsBySeat: c.styles.map(() => null) } : {}), ...(c.slotsByRole ? { slotsByRole: c.slotsByRole } : {}),
      ...(c.personalLoot === true ? { personalLoot: true } : {}), ...(c.attacks ? { attacks: true } : {}), ...(c.fights ? { fights: true } : {}), ...(c.broken ? { broken: c.broken } : {}),
      ...(c.addSlots ? { addSlots: c.addSlots, dropSlotsBySeat: c.dropSlotsBySeat } : {}), ...(Array.isArray(c.learnedBySeat) ? { learnedBySeat: c.learnedBySeat } : {}) };
    for (let s = 0; s < c.seeds; s++) jobs.push({ key: `${c.id}#${s}`, job: { ...cell, id: `HELD:${c.id}#${s}`, seedBase: 1000 + (c.seedBase || 0) + s } });
  }
  const { out, errors } = await pool(root, jobs, workers);
  if (errors.length) throw new Error('held-four: the simulator failed:\n  ' + errors.join('\n  '));
  const res = {};
  for (const c of cells) {
    const seeds = [];
    for (let s = 0; s < c.seeds; s++) seeds.push(out[`${c.id}#${s}`]);
    const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
    const xs = seeds.map((r) => r.party.levelXpPerHeroPerH);
    res[c.id] = {
      xpHeadH: mean(xs), xpHeadHSeeds: xs.map(Math.round),
      killsH: mean(seeds.map((r) => r.party.killsPerH)),
      killsBy: Object.fromEntries([...new Set(seeds.flatMap((r) => Object.keys(r.party.killsByPerH)))].map((k) => [k, mean(seeds.map((r) => r.party.killsByPerH[k] || 0))])),
      /* gold a head an hour: coin and sold loot in, the store out (cell.mjs incomePerH, storePerH), over the seats */
      incomeHeadH: mean(seeds.map((r) => r.heroes.reduce((a, h) => a + h.incomePerH, 0) / r.heroes.length)),
      coinHeadH: mean(seeds.map((r) => r.heroes.reduce((a, h) => a + h.coinPerH, 0) / r.heroes.length)),
      storeHeadH: mean(seeds.map((r) => r.heroes.reduce((a, h) => a + h.storePerH, 0) / r.heroes.length)),
      deaths: seeds.reduce((a, r) => a + r.heroes.reduce((b, h) => b + h.deaths, 0), 0),
      held: mean(seeds.map((r) => { const d = r.party.danger || []; return d.length ? d[d.length - 1][3] : NaN; })),
      /* each kind's kills, mean fight and what it dealt the party in one (cell.fights) */
      ...(c.fights ? { fights: Object.fromEntries([...new Set(seeds.flatMap((r) => Object.keys(r.party.fights || {})))].map((k) => { const f = seeds.map((r) => (r.party.fights || {})[k]).filter(Boolean), n = f.reduce((a, x) => a + x.n, 0);
        return [k, { n, s: f.reduce((a, x) => a + x.ms, 0) / n / 1000, took: f.reduce((a, x) => a + x.took, 0) / n }]; })) } : {}),
      /* the attacks with a Counter an hour, met and countered (cell.attacks) */
      ...(c.attacks ? { attacks: Object.fromEntries(['met', 'countered'].map((k) => [k, Object.fromEntries(Object.keys(FOE_ATTACK_SPELLS)
        .map((id) => [id, mean(seeds.map((r) => ((r.party.attacks || {})[k] || {})[id] || 0)) / c.hours]).filter(([, n]) => n > 0))])) } : {}),
      /* each seed's last held step and its heroes' store uses an hour (cell.mjs buysPerH: id -> uses), the reads a supply band prices
         (supply-basics.js storeUsePrice at the held depth's store step) */
      heldSeeds: seeds.map((r) => { const d = r.party.danger || []; return d.length ? d[d.length - 1][3] : NaN; }),
      seats: seeds.map((r) => r.heroes.map((h) => ({ style: h.style, incomePerH: h.incomePerH, buysPerH: h.buysPerH || {}, eatsPerH: h.eatsPerH, items: h.items || {}, rareItems: h.rareItems }))),
    };
  }
  return res;
}
