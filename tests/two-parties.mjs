#!/usr/bin/env node
// tests/two-parties.mjs — TWO PARTIES IN ONE HUNT, the pure rules (src/core/hunt/two-parties.js; Tyler 2026-12-29)
//   TP-1  one party, of any size, draws and pays by the one-party rule: no parts, one holder, the pull of four
//   TP-2  two parties: a kill is split by what each party dealt, evenly inside it, and the parts sum to one
//   TP-3  coins split whole: they sum to the kill's, and over many kills each hero's come to its part
//   TP-4  eight heroes draw twice the pull of four
// ci-step: in-page-9 | Two parties in one hunt - the pull, the holders and the split between the parties
// ci-run: node tests/two-parties.mjs
// ci-run: node tools/mutant-gate.mjs node tests/two-parties.mjs --mutate
// mutant-anchors: none — every mutant is a planted rule in memory, never a file
// Exit: 0 green · 1 red.
import * as live from '../src/core/hunt/two-parties.js';
import { formulaBasePull } from '../src/core/hunt/danger.js';
import { DANGER_GROUNDS } from '../src/data/danger.js';
import { PARTY } from '../src/data/party.js';

const hero = (id, acct, dealt) => ({ id, kind: 'hero', side: 'hero', acct, dealt, alive: true });
const near = (a, b, e = 1e-9) => Math.abs(a - b) <= e;
const { isHero } = await import('../src/core/hunt/sides.js');

/** [why] for each broken arm. */
export function breaks({ twoParties, partsOf, splitParts, basePull } = { ...live, basePull: formulaBasePull }) {
  const out = [], bad = (arm, why) => out.push(arm + ': ' + why);
  const four = [1, 2, 3, 4].map((i) => hero(i, 'a', 100 * i));
  const both = [...four, ...[5, 6, 7, 8].map((i) => hero(i, 'b', 750))];   // a dealt 1,000 and b 3,000
  if (!both.every(isHero)) bad('TP-0', 'the test\'s heroes are not heroes to the engine');
  if (twoParties({ units: four }) || partsOf({ units: four }, four) !== null) bad('TP-1', 'four heroes of one player are two parties');
  const mixed = [...four.slice(0, 2), hero(5, 'b', 10), hero(6, 'b', 10)];
  if (twoParties({ units: mixed }) || partsOf({ units: mixed }, mixed) !== null) bad('TP-1', 'a party of four shared by two players is two parties');
  const p = partsOf({ units: both }, both);
  if (!p) bad('TP-2', 'eight heroes of two players are one party');
  else {
    if (!near(Object.values(p).reduce((x, y) => x + y, 0), 1)) bad('TP-2', 'the parts do not sum to one');
    if (!near(p[1], 0.25 / 4) || !near(p[1], p[4]) || !near(p[5], 0.75 / 4)) bad('TP-2', 'a party of a quarter of the damage is paid ' + (p[1] * 4));
    const ids = both.map((h) => h.id), got = ids.map(() => 0);
    for (let k = 0; k < 970; k++) { const c = splitParts(7, ids, p, k); if (c.reduce((x, y) => x + y, 0) !== 7) { bad('TP-3', 'coins lost or made'); break; } c.forEach((n, i) => { got[i] += n; }); }
    ids.forEach((id, i) => { if (!near(got[i] / (7 * 970), p[id], 0.01)) bad('TP-3', 'hero ' + id + ' took ' + (got[i] / 6790).toFixed(3) + ' of ' + p[id].toFixed(3)); });
  }
  const fresh = both.map((h) => ({ ...h, dealt: h.acct === 'b' ? 0 : h.dealt })), q = partsOf({ units: fresh }, fresh);
  if (!q || !near(q[1], 1 / 8)) bad('TP-2', 'a party that has just walked in is not counted by its heroes');
  for (const id of PARTY.twoPartyGrounds) {
    const g = DANGER_GROUNDS[id], a = basePull(g, 4), b = basePull(g, 8);
    if (!g || !near(b, 2 * a, 1e-6)) bad('TP-4', id + ': eight draw ' + b + ', four ' + a);
  }
  return out;
}

const red = breaks();
if (!process.argv.includes('--mutate')) {
  for (const r of red) console.log('RED ' + r);
  if (!red.length) console.log('PASS two-parties: TP-1 to TP-4');
  process.exit(red.length ? 1 : 0);
}
const base = { ...live, basePull: formulaBasePull };
const cases = [
  ['the even split for two parties (TP-2)', { partsOf: (w, hs) => (live.twoParties(w) ? Object.fromEntries(hs.map((h) => [h.id, 1 / hs.length])) : null) }],
  ['two players in a party of four count as two (TP-1)', { twoParties: (w) => new Set(w.units.map((u) => u.acct)).size > 1 }],
  ['a coin lost to rounding (TP-3)', { splitParts: (t, ids, parts) => ids.map((id) => Math.floor(t * parts[id])) }],
  ['the pull stops at four (TP-4)', { basePull: (g, n) => formulaBasePull(g, Math.min(4, n)) }],
];
let missed = red.length;
for (const [name, m] of cases) { const caught = breaks({ ...base, ...m }).length > 0; console.log((caught ? 'caught ' : 'MISSED ') + name); if (!caught) missed++; }
process.exit(missed ? 1 : 0);
