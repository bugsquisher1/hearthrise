#!/usr/bin/env node
// mutant-rule-functions: pure
// tests/rare-rounds.mjs — A GROUND'S OTHER RARES COME UP BEFORE ONE COMES AGAIN (claude/project-thread-e2i6wr, 2026-12-24; owner: "opened 12
// seals and this was the item spread?"). src/core/trait-roll.js unseenOf, hunt-settle.js traitDropsOf, 2320-rare-rounds.sql.
//
//   node tests/rare-rounds.mjs            the guard
//   node tests/rare-rounds.mjs --mutate   the proof: each planted defect turns its case red
//
//   RR-1 THE ROUND: on every open ground an account's first Rares are each a different slot until every slot has come, and no Rare is ever in the
//        slot of the one before it (a one-slot ground: the same of its Traits). Twelve in the Coppercap Warrens are its five, two or three each.
//   RR-2 NOTHING ELSE MOVES: with the memory and without it the same kills find, at the same rarity, rank and pity, and Very Rares are the same pieces.
//   RR-3 AS OFTEN AS BEFORE: over many accounts the first, fourth, sixth and ninth Rare is each slot evenly.
//   RR-4 ONE MEMORY AN ACCOUNT: the edge gives two heroes of one account one memory and another account its own; a server that sends none, none.
//   (The server's half, both paths, is tests/trait-pieces-db.mjs TP-2; the windows are tests/drop-formula.mjs DF-5.)
//
// mutant-anchors: src/core/trait-roll.js supabase/functions/hr-accrue/hunt-settle.js
// ci-step: client-guards | Rare rounds - a ground's other Rares come up before one comes again
// ci-run: node tests/rare-rounds.mjs
// ci-run: node tools/mutant-gate.mjs node tests/rare-rounds.mjs --mutate
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { runPureGuard } from './_pure-guard.mjs';

async function pure(root) {
  const out = [], must = (ok, why) => { if (!ok) out.push(why); };
  const imp = (p) => import(pathToFileURL(join(root, p)).href);
  const TR = await imp('src/core/trait-roll.js'), { createRng, hashSeed } = await imp('src/core/rng.js'), HS = await imp('supabase/functions/hr-accrue/hunt-settle.js');
  const { HUNT_GROUNDS, OPEN_GROUNDS } = await imp('src/data/hunt-grounds.js'), { DANGER_GROUNDS } = await imp('src/data/danger.js');
  /* one account's finds on a ground, `seen` its memory or none, at a pace a guard can wait for */
  const hunt = (id, seed, n, seen, hours = { rare: 0.005, very_rare: 1e9 }) => {
    const drops = { luckPm: {}, pity: {}, found: [], hours, ...(seen ? { seen: { h: seen } } : {}) }, rng = createRng(hashSeed('rr', id, seed));
    const sw = TR.traitSwing(drops, HUNT_GROUNDS[id], DANGER_GROUNDS[id].refStep, () => rng);
    for (let k = 1; drops.found.length < n && k < 200000; k++) TR.rollKillFor(sw, 'h', 1, 1, rng, k, k);
    return drops;
  };
  const fresh = () => ({ n: 0, last: [] }), grounds = Object.keys(OPEN_GROUNDS).filter((id) => DANGER_GROUNDS[id] && DANGER_GROUNDS[id].maxRank >= 1);
  must(grounds.length > 15, 'CONTROL: ' + grounds.length + ' grounds');
  for (const id of grounds) {
    const cells = TR.rollableCells(HUNT_GROUNDS[id]), slots = Object.keys(cells), units = slots.length > 1 ? slots : cells[slots[0]];
    const of = (p) => (slots.length > 1 ? p.slot : p.traits[0].id);
    for (let s = 0; s < 5; s++) {
      const got = hunt(id, s, 40, fresh()).found.map(of);
      if (new Set(got.slice(0, units.length)).size !== units.length) { must(false, 'RR-1 ' + id + ' repeats before its ' + units.length + ' have come: ' + got.slice(0, units.length).join()); break; }
      if (units.length > 1 && got.some((x, i) => i > 0 && x === got[i - 1])) { must(false, 'RR-1 ' + id + ' gives one twice running: ' + got.join()); break; }
    }
    const a = hunt(id, 7, 40, fresh(), { rare: 0.005, very_rare: 0.02 }), b = hunt(id, 7, 40, null, { rare: 0.005, very_rare: 0.02 });
    const line = (d) => JSON.stringify([d.pity, d.found.map((p) => [p.kill, p.rarity, p.traits.map((t) => t.rank), p.rarity === 'rare' ? 0 : p])]);
    must(line(a) === line(b), 'RR-2 ' + id + ': the memory moved more than which Rare it was');
  }
  const tally = {};
  for (const p of hunt('coppercap_warrens', 3, 12, fresh()).found) tally[p.slot] = (tally[p.slot] || 0) + 1;
  must(Object.keys(tally).length === 5 && Object.values(tally).every((n) => n >= 2 && n <= 4), 'RR-1 twelve in the Warrens: ' + JSON.stringify(tally));
  /* evenly: 3,000 accounts, five slots, 600 each and four standard deviations about 88 */
  const at = [0, 3, 5, 8].map(() => ({}));
  for (let s = 0; s < 3000; s++) { const f = hunt('coppercap_warrens', 1000 + s, 9, fresh()).found; [0, 3, 5, 8].forEach((n, i) => { at[i][f[n].slot] = (at[i][f[n].slot] || 0) + 1; }); }
  at.forEach((x, i) => must(Object.values(x).length === 5 && Object.values(x).every((n) => Math.abs(n - 600) < 95), 'RR-3 Rare ' + [1, 4, 6, 9][i] + ' is by slot ' + JSON.stringify(x)));
  /* the edge */
  const seen = { n: 3, last: ['rams_head', 'barred_door', 'red_vein'] }, m = (key, s) => ({ key, _drops: { pity: {}, luck_pm: 0, ...(s ? { seen: JSON.parse(JSON.stringify(s)) } : {}) } });
  const d = HS.traitDropsOf({ trait_drops: true }, [m('u1:0', seen), m('u1:2', seen), m('u2:0', { n: 0, last: [] })]);
  must(d.seen && d.seen['u1:0'] === d.seen['u1:2'] && d.seen['u1:0'].n === 3 && d.seen['u2:0'] !== d.seen['u1:0'] && d.seen['u2:0'].n === 0, 'RR-4 the edge hands ' + JSON.stringify(d.seen));
  must(!('seen' in HS.traitDropsOf({ trait_drops: true }, [m('u1:0')])), 'RR-4 a server with no memory hands one');
  return out;
}

const R = 'src/core/trait-roll.js', E = 'supabase/functions/hr-accrue/hunt-settle.js';
const MUTANTS = [
  ['RR-1 the memory is never read', R, 'if (!seen || !(seen.n > 0) || units.length < 2) return units;', 'return units;'],
  ['RR-1 the memory is never written', R, 'if (seen) { seen.n += 1;', 'if (false) { seen.n += 1;'],
  ['RR-1 a round opens with nothing remembered', R, '-(1 + ((seen.n - 1) % (units.length - 1)))', '-((seen.n % units.length) || 99)'],
  ['RR-2 a Very Rare counts in the round', R, "rarity === 'rare' && tr.seen", 'tr.seen'],
  ['RR-3 the first left is always taken', R, 'const left = units.filter((u) => !out.has(u));', 'const left = units.filter((u) => !out.has(u)).slice(0, 1);'],
  ['RR-4 each hero its own memory', E, 'accounts[who] || (accounts[who] =', '(accounts[who] ='],
];

process.exitCode = await runPureGuard({ guard: 'tests/rare-rounds.mjs', green: 'a ground\'s other Rares come up before one comes again, and nothing else moves', pure, mutants: MUTANTS, mutate: process.argv.includes('--mutate'), copy: ['supabase/functions'] });
