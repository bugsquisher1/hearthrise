#!/usr/bin/env node
// ═════════════════════════════════════════════════════════════════════════
// tools/balance-program/redesign/sinks/town-benches.mjs — TOWN WORK WITH NO JOB FEE: WORKBENCHES AND TOOLS ON THE GOLD LEDGER
//   (2026-12-22; Tyler: "scrap the gold sink entirely for it, and charge an arm and a leg for workbench upgrades"). READ-ONLY, a proposal's
//   measurement: nothing in src/ reads it. shippedReading is the rule as src/data/trades.js now states it (WORK_BENCHES, WORK_TOOL), held by
//   tests/econ-levers.mjs EL-WORK, so the job fee can only go to 0 with a sink in its place.
//
//   node tools/balance-program/redesign/sinks/town-benches.mjs [--json <out.json>]
//
// It runs ledger.mjs's own companies of four with the job fee at 0 and two new lines:
//   bench   a tier bought when its trade Level is reached and the purse keeps the plan's reserve, before the hall (it opens recipes)
//   tools   each worked hour wears a tool of `toolHours` h. `crafted` share is made by the company (`toolWork` h of its labor each, no gold); the
//           rest is bought at the Shop for `shopHours` hours of the top hero's wage
// ASSUMED: the kit's labor falls on the trades by TRADE_SHARE (src/data/trades.js line and stage shares, a four of one melee, one bow, two
// casters); idle hours train the trades evenly. The company's own Level speed is left out, as ledger.mjs leaves it out.
// ═════════════════════════════════════════════════════════════════════════
import { writeFileSync } from 'node:fs';
import { isMain } from '../../../../tests/_is-main.mjs';
import { PRICING, PROFILES, MIX, runAccount, readOf, companyReading, earlyReading, referenceReading } from './ledger.mjs';
import { tradeXpTable, jobRecipes } from '../../../../src/core/trades.js';
import { wage } from '../../../../src/data/wage.js';
import { TRADE_LEVERS, WORK_BENCHES, WORK_TOOL } from '../../../../src/data/trades.js';

const XP_H = tradeXpTable().map((x) => x / 3600);
export const levelAt = (h) => { let n = 1; while (n < 99 && XP_H[n] <= h) n++; return n; };
/* share of a kit's labor on each trade, and the part of it that is made at a bench */
export const TRADE_SHARE = Object.freeze({ cooking: 0.219, fishing: 0.109, farming: 0.109, mining: 0.191, woodcutting: 0.028, smithing: 0.082, woodcrafting: 0.028, runecutting: 0.109, artificing: 0.125 });
export const TIER_LEVEL = Object.freeze([1, 21, 41, 61, 81]);
/* how many bench tiers past the first open a recipe, read off the job recipes: a tier that opens nothing is never sold */
export const LADDER = (() => {
  const out = {};
  for (const r of jobRecipes()) if (r.stage === 'make') out[r.trade] = Math.max(out[r.trade] || 0, TIER_LEVEL.filter((L) => L <= r.R).length - 1);
  return Object.freeze(out);
})();
export const MAKERS = Object.freeze(Object.keys(LADDER).filter((t) => LADDER[t] > 0));

/** The town rule for runAccount. `benches` hours of wage a tier (tier 1 free), `trades` who has one, `speedPm` a tier's speed over none. */
export function townOf({ jobFee = 0, benches = [], trades = MAKERS, speedPm = 0, toolHours = 0, madeHours = toolHours, toolWork = 1, crafted = 1, shopHours = 0 } = {}) {
  const wear = toolHours ? 1 / toolHours : 0;
  const pace = (T, t) => (trades.includes(t) ? 1 + (speedPm * (T.tier[t] || 0)) / 1000 : 1);
  return {
    jobFee,
    laborX: (T) => Object.entries(TRADE_SHARE).reduce((s, [t, x]) => s + x / pace(T, t), 0) * (1 + (madeHours ? 1 / madeHours : 0) * toolWork * crafted),
    day({ T, day, worked, idle, top, reserve, purse, burn }) {
      const ids = Object.keys(TRADE_SHARE);
      for (const t of ids) T.hours[t] = (T.hours[t] || 0) + worked * TRADE_SHARE[t] + idle / ids.length;
      if (wear) burn('tools', (worked + idle) * wear * (1 - crafted) * shopHours * wage(top));
      const open = trades.map((t) => ({ t, k: (T.tier[t] || 0) + 1 })).filter((o) => o.k <= Math.min(benches.length, LADDER[o.t] ?? benches.length) && levelAt(T.hours[o.t]) >= TIER_LEVEL[o.k]).sort((a, b) => a.k - b.k);
      for (const o of open) {
        const g = benches[o.k - 1] * wage(20 * (2 * o.k)); /* priced at the first band the tier opens */
        if (purse() - g < reserve) break;
        burn('bench', g); T.tier[o.t] = o.k; T.bought.push(o.t.slice(0, 5) + (o.k + 1) + '@' + day);
      }
    },
  };
}

/* RULED (2026-12-22, 09-crafting 4.19): a bench on each making trade with a recipe ladder, tier 2 to 5; a tool holds half a work-hour of goods, and the Shop asks 1.5x that */
export const BENCH_HOURS = Object.freeze([10, 30, 75, 150]);
const RULED = { benches: BENCH_HOURS, speedPm: 50, toolHours: 12, toolWork: 0.5, shopHours: 0.1875 };
const NINE = Object.keys(TRADE_SHARE);
export const CASES = {
  'today: 25% job fee': null,
  'no fee, nothing instead': {},
  'tools only, all made by the company (1 work-hour each)': { toolHours: 12, crafted: 1 },
  'tools only, all bought (0.375 h of wage each)': { toolHours: 12, crafted: 0, shopHours: 0.375 },
  'nine benches at 5/12/30/60 h, tools made': { benches: [5, 12, 30, 60], trades: NINE, speedPm: 50, toolHours: 12, crafted: 1 },
  'RULED, every tool bought': { ...RULED, crafted: 0 },
  'RULED, half the tools made': { ...RULED, madeHours: 15, crafted: 0.5 },
  'RULED, every tool made': { ...RULED, madeHours: 15, crafted: 1 },
};

/** The rule the server is built to (1500 to 1523), read from src/data: `crafted` the share of its tools a company makes. `plant` a defect (tests). */
export const shippedTown = (crafted, plant = {}) => townOf({ benches: WORK_BENCHES.hours.slice(1), trades: Object.keys(WORK_BENCHES.trades), speedPm: WORK_BENCHES.speedStep * 1000,
  toolHours: WORK_TOOL.hours, madeHours: WORK_TOOL.madeHours, toolWork: TRADE_LEVERS.tool.work, shopHours: WORK_TOOL.shopHours, crafted, ...plant });
/* THE COMPANIES' BAND WITH NO FEE (09 4.19). The top is 0.985, half a point over COMPANY_BAND's: a full day with its hall burned 0.978 with the
   fee and burns 0.982 to 0.983 with the benches, which are bought once in its first months where the fee was paid daily. The floor is COMPANY_BAND's. */
export const WORK_TOP = 0.985;
/** EL-WORK's reading: every company of the ledger under the shipped rule, making none of its tools and making them all. */
export function shippedReading(plant) {
  const o = {};
  for (const [tag, crafted] of [['buys its tools', 0], ['makes its tools', 1]]) {
    const pricing = { ...PRICING, town: shippedTown(crafted, plant) };
    o[tag] = { ref: referenceReading(pricing).reference, day180: companyReading(pricing), day60: earlyReading(pricing) };
  }
  return o;
}

if (isMain(import.meta.url)) {
  const out = {};
  const p1 = (x) => (100 * x).toFixed(1).padStart(5);
  for (const [name, c] of Object.entries(CASES)) {
    const pricing = c ? { ...PRICING, town: townOf(c) } : PRICING;
    const co = companyReading(pricing), ea = earlyReading(pricing), ref = referenceReading(pricing).reference;
    console.log('\n' + name + '\n  day 180: reference ' + p1(ref) + '  with hall ' + p1(co.withHall) + '  6 h ' + p1(co['6 h']) + '  2 h ' + p1(co['2 h']) + '   day 60: hall ' + p1(ea.withHall) + '  6 h ' + p1(ea['6 h']) + '  2 h ' + p1(ea['2 h']));
    out[name] = { ref, co, ea };
    for (const prof of ['reference', 'mix 6 h', 'mix 2 h', 'reference, no rule']) for (const d of [30, 180, 360]) {
      const s = runAccount(PROFILES[prof], Math.max(d, 60), pricing)[d]; const r = readOf(s);
      const all = r.share;
      console.log('    ' + (prof + ' d' + d).padEnd(26) + 'sinks ' + p1(r.ratio) + '  fee ' + p1(all.jobFee) + '  store ' + p1(all.storeKit) + '  bench ' + p1(all.bench) + '  tools ' + p1(all.tools) + '  works+glow+hall ' + p1(all.hall + all.works + all.glow) + '  purse ' + (s.purse / s.dayMinted).toFixed(1) + 'd' + (s.benches && d === 180 ? '  ' + s.benches.join(' ') : ''));
    }
  }
  const i = process.argv.indexOf('--json');
  if (i > 0) writeFileSync(process.argv[i + 1], JSON.stringify(out, null, 1) + '\n');
}
