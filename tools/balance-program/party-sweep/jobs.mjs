#!/usr/bin/env node
// tools/balance-program/party-sweep/jobs.mjs — the paired hunts worth playing after a sweep: the same party on the same
// dice with one thing changed. Each weapon type in the tank's place, Talents / Traits / Rares' effects off, Basic setup,
// each gear tier and stance, every ability off the bar, every Talent pick flipped to its pair and every Vow left out.
//
//   node tools/balance-program/party-sweep/jobs.mjs base.jsonl jobs.json
//   node tools/balance-program/party-sweep/sweep.mjs <the base run's --n --seed --hours> --jobs jobs.json --out pairs.jsonl
//   node tools/balance-program/party-sweep/report.mjs --pairs base.jsonl pairs.jsonl
//
// 8 to 24 parties a change finds what is loud. Replay a loud one on other parties and dice before calling it real: of six
// Talent results past two standard errors on Dec 24, three did not come back.
// Ground swaps are not made here: add rows { i, dice, over: { ground: '<id>' }, tag } to the list by hand.
import { readFileSync, writeFileSync } from 'node:fs';
import { ROADS } from '../../../src/data/roads.js';

const [from, to] = process.argv.slice(2);
if (!from || !to) { console.error('usage: jobs.mjs base.jsonl jobs.json'); process.exit(2); }
const all = readFileSync(from, 'utf8').trim().split('\n').map((l) => JSON.parse(l)).filter((l) => l.out && l.party.level >= 8);
// A party at either end of the Depth range, or on Careful, has no room to show a change.
const roomy = all.filter((l) => l.party.risk !== 'careful' && l.out.depth >= 3 && l.out.depth <= 19 && !l.out.heroes.some((h) => h.deaths));
const some = (l, f) => l.party.heroes.some(f);
const jobs = [];
/** `n` of the parties, spread evenly over Level. */
const add = (parties, n, over, tag) => {
  const xs = [...parties].sort((a, b) => a.party.level - b.party.level);
  const take = xs.length <= n ? xs : Array.from({ length: n }, (_, k) => xs[Math.floor((k + 0.5) * xs.length / n)]);
  for (const l of take) jobs.push({ i: l.i, dice: l.dice, over, tag });
};

const oneTank = all.filter((l) => l.party.size === 4 && l.party.risk !== 'careful' && l.party.heroes.filter((h) => h.style === 'tank').length === 1 && some(l, (h) => h.style === 'healer'));
const styles = [...new Set(all.flatMap((l) => l.party.heroes.map((h) => h.style)))].filter((s) => s !== 'tank' && s !== 'healer').sort();
for (const s of styles) add(oneTank, 24, { swap: { tank: s } }, `tank -> ${s}`);
add(roomy, 45, { without: 'talents' }, 'without talents');
add(roomy.filter((l) => l.party.level >= 20), 45, { without: 'traits' }, 'without traits');
add(roomy.filter((l) => some(l, (h) => h.signature)), 45, { without: 'signatures' }, 'without signatures');
add(roomy, 45, { basic: true }, 'Basic setup');
for (const gear of ['low', 'mid', 'bis']) add(roomy, 45, { gear }, `gear ${gear}`);
for (const risk of ['careful', 'steady', 'bold']) add(all, 45, { risk }, `stance ${risk}`);
for (const m of [...new Set(all.flatMap((l) => l.party.heroes.flatMap((h) => h.moves)))].sort()) add(roomy.filter((l) => some(l, (h) => h.moves.includes(m))), 12, { without: `move:${m}` }, `without ${m}`);
for (const r of ROADS) {
  const on = (h) => h.learned.weapons[r.weapon];
  for (const c of ['c1', 'c2']) {
    const [a, b] = r[c];
    add(roomy.filter((l) => some(l, (h) => on(h)?.picks[`${r.id}.${c}`] === a.id)), 8, { without: `talent:${a.id}` }, `${r.id}: ${a.id} -> ${b.id}`);
  }
  add(roomy.filter((l) => some(l, (h) => on(h)?.steps[r.id] === 12)), 10, { without: `talent:${r.vow.id}` }, `${r.id}: no Vow ${r.vow.id}`);
}
writeFileSync(to, JSON.stringify(jobs));
console.log(`${jobs.length} paired hunts from ${all.length} parties (${roomy.length} with room to move) -> ${to}`);
