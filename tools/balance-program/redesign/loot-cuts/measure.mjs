#!/usr/bin/env node
// tools/balance-program/redesign/loot-cuts/measure.mjs — WHAT A FOUR COMES HOME TO (loot sidegrades, 2026-12-13; 30-gear-cuts.md section 4).
// A held four (tank, bow, mage, healer; Steady, personal loot, the matrix's MID kits) on each ground for `hours`, `seeds` times: per hero the
// plain gear pieces landed, the distinct kinds, how many are a cut, and the Rares. Real engine (held-four.mjs).
//   node tools/balance-program/redesign/loot-cuts/measure.mjs [--hours 4] [--seeds 2] [--grounds a,b] [--out file.json]
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { writeFileSync } from 'node:fs';
import { playCells } from '../held-four.mjs';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const hours = Number(arg('--hours', 4)), seeds = Number(arg('--seeds', 2));
const { DANGER_GROUNDS } = await import(join(ROOT, 'src/data/danger.js'));
const { ITEMS } = await import(join(ROOT, 'src/data/items.js'));
const grounds = arg('--grounds', 'millrace_sewer,meadowbrook_thicket,wickstead,mosslight_glade,coppercap_warrens,hasks_ford').split(',');
const styles = ['tank', 'bow', 'mage', 'healer'];
const cells = grounds.map((g) => ({ id: g, ground: g, L: DANGER_GROUNDS[g].refLevel, styles, risk: 'steady', hours, seeds, holdLevel: true, windowMs: 30000, personalLoot: true }));
const res = await playCells(ROOT, cells);
const gear = (id) => { const it = ITEMS[id]; return !!it && (it.type === 'armor' || it.type === 'weapon' || it.type === 'offhand'); };
const out = {};
for (const g of grounds) {
  const rows = [];
  for (const [s, seats] of res[g].seats.entries()) for (const [i, h] of seats.entries()) {
    const ids = Object.entries(h.items).filter(([id]) => gear(id));
    rows.push({ seed: s, seat: styles[i], pieces: ids.reduce((a, [, n]) => a + n, 0), kinds: ids.length, cutPieces: ids.filter(([id]) => ITEMS[id].cut).reduce((a, [, n]) => a + n, 0),
      cutKinds: ids.filter(([id]) => ITEMS[id].cut).length, rares: h.rareItems, kindsAll: Object.keys(h.items).length });
  }
  const mean = (k) => rows.reduce((a, r) => a + r[k], 0) / rows.length;
  out[g] = { L: DANGER_GROUNDS[g].refLevel, hours, seeds, perHero: { pieces: mean('pieces'), kinds: mean('kinds'), cutPieces: mean('cutPieces'), cutKinds: mean('cutKinds'), kindsAll: mean('kindsAll'), rares: mean('rares') },
    incomeHeadH: Math.round(res[g].incomeHeadH), coinHeadH: Math.round(res[g].coinHeadH), xpHeadH: Math.round(res[g].xpHeadH), rows };
  console.log(g.padEnd(22), 'L' + out[g].L, JSON.stringify(out[g].perHero, (k, v) => (typeof v === 'number' ? Math.round(v * 10) / 10 : v)), 'income/h', out[g].incomeHeadH, 'coin/h', out[g].coinHeadH);
}
const file = arg('--out', null);
if (file) writeFileSync(file, JSON.stringify(out, null, 1));
