#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/sustain.mjs — SUSTAIN ON THE REFERENCE (lane/foundations-block, 2026-11-23; src/data/sustain.js, 04-math-strategy.md section 3).
//
//   node tests/sustain.mjs
//
//   SU-1  every lever's starting value sits inside its own band, the bands are shares (0 to 1000) or seconds, and the three shares'
//         starting values leave no more than the band's room unaccounted (they sum to 1000 +- 100: what the company takes, it gets back)
//   SU-2  THE MANA ECONOMY AT THE REFERENCE: the reference healer (all light armor, src/core/vitals.js maxManaFor) at Muster Barrows'
//         refLevel holds manaSeconds of casting its main heal (abilities.js greater_mend: mana a cast over its cooldown) back to back, in band
//   SU-3  THE KEPT READINGS (tools/balance-program/redesign/foundations/*-ref.json, the Steady reference four on each measured ground at its
//         refLevel): regeneration, heal spells and food each inside their band. A re-measured ground whose sustain leaves its band is red
//         until the levers or the heal rows move (a reading, so a lane that moves sustain re-runs foundations/run.mjs)
//   SU-4  THE READS' ANCHORS (tools/balance-sim/sustain-reads.mjs): both ends are the world's HP, so a held-Level window the settle clamped under
//         the held max closes (the Mill Cellar's Level 1 floor, lane/regen-throw); a window with no world for the hero is booked unread; any
//         window whose world moved HP with no event still stops the simulator
// ════════════════════════════════════════════════════════════════════════
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const imp = (p) => import(pathToFileURL(join(ROOT, p)).href);
const { SUSTAIN } = await imp('src/data/sustain.js');
const { DANGER_GROUNDS } = await imp('src/data/danger.js');
const { ABILITIES } = await imp('src/data/abilities.js');
const { ARMOUR_SLOTS } = await imp('src/data/core-model.js');
const { maxManaFor } = await imp('src/core/vitals.js');

const fails = [];
const ok = (cond, msg) => { if (!cond) fails.push(msg); };

/* SU-1 */
for (const [k, v] of Object.entries(SUSTAIN)) {
  const [lo, hi] = v.band;
  ok(Number.isFinite(v.at) && lo <= v.at && v.at <= hi, 'SU-1 ' + k + ' starts at ' + v.at + ', outside its band ' + lo + ' to ' + hi);
  ok(lo >= 0 && (k === 'manaSeconds' || hi <= 1000), 'SU-1 ' + k + ' band ' + lo + ' to ' + hi + ' is not a share');
}
const sum = SUSTAIN.freePm.at + SUSTAIN.healerPm.at + SUSTAIN.supplyPm.at;
ok(Math.abs(sum - 1000) <= 100, 'SU-1 the three shares start at ' + sum + ' permille of what the company takes');

/* SU-2 */
const mend = ABILITIES.greater_mend, L = DANGER_GROUNDS.muster_barrows.refLevel;
ok(mend && mend.mana > 0 && mend.cdMs > 0, 'SU-2 CONTROL: no Greater Mend row with a mana cost and a cooldown');
const pool = maxManaFor(L, ARMOUR_SLOTS.length), secs = pool / ((mend.mana * 1000) / mend.cdMs);
const [mlo, mhi] = SUSTAIN.manaSeconds.band;
ok(secs >= mlo && secs <= mhi, 'SU-2 the reference healer at Level ' + L + ' holds ' + secs.toFixed(1) + ' s of Greater Mend (pool ' + pool + '), the band is ' + mlo + ' to ' + mhi);

/* SU-3 */
/* SU-4 */
{
  const TALLY = await imp('src/core/hunt/tally.js'), SR = await imp('tools/balance-sim/sustain-reads.mjs'), WS = await imp('src/core/hunt/world-state.js');
  /* one window of a lone bow (unit 1, a rat 9): its HP in the world at the start (the unit book, beside the world's max) and in the world the
     window left (`end`; null: no world for it), the settle's HP (delta.hp, clamped under the state's max `maxHp`) and the window's events */
  const read = ({ from, end, worldMax = 160, maxHp = 160, settled = Math.min(maxHp, end ?? maxHp), events = [] }) => {
    const h = { key: 'bow', ...SR.sustainTotals(TALLY) };
    const world = end === null ? null
      : JSON.stringify(WS.encode(WS.makeWorld({ ground: 'mill_cellar', units: [{ id: 1, side: 'hero', kind: 'ranger', alive: true, hp: end, maxHp: worldMax }] })));
    SR.readSustainWindow(TALLY, { units: { 1: ['ranger', worldMax, from], 9: ['giant_rat', 30, 30] }, world, events,
      members: [{ key: 'bow', maxHp, summary: { unitIdEver: 1, deathLog: [] }, hunt: { paid_ms: 10000 }, delta: { hp: settled } }] },
    { heroes: [h], byKey: { bow: h }, live: {}, unitKey: { 1: 'bow' }, winFrom: 0 });
    return h;
  };
  /* THE MILL CELLAR'S WINDOW (lane/regen-throw): the LOW four held at Level 1 grew to Level 2 inside an earlier window, so the world stands the bow
     at 160 max while the held state's is 150. It took 6 and healed 15 and the world ended it at 160; the settle clamped it to 150, and read off
     that, 3 HP moved with no event and new-ground stopped on every floor seed */
  const blows = [{ type: 'dmg', atMs: 100, u: 9, t: 1, amount: 6, ability: 'basic', element: null }, { type: 'heal', atMs: 100, u: 1, t: 1, amount: 15, ability: 'mend' }];
  let cellar = null, opened = null, moved = false;
  try { cellar = read({ from: 144, end: 160, maxHp: 150, events: blows }); } catch (e) { fails.push('SU-4 the Cellar\'s held window stopped the simulator: ' + e.message); }
  ok(cellar && cellar.regenUnreadMs === 0 && cellar.sus.healIn.regen === 7, 'SU-4 the Cellar\'s held window read ' + JSON.stringify(cellar && cellar.sus.healIn) + ' (regeneration 7, none unread)');
  try { opened = read({ from: 156, end: 160, maxHp: 150 }); } catch (e) { fails.push('SU-4 a held window opened over the held max stopped the simulator: ' + e.message); }
  ok(opened && opened.regenUnreadMs === 0 && opened.sus.healIn.regen === 4, 'SU-4 a held window opened over the held max read ' + JSON.stringify(opened && opened.sus.healIn));
  try { read({ from: 156, end: 150 }); } catch (e) { moved = /6 HP moved with no event/.test(e.message); }
  ok(moved, 'SU-4 6 HP moved in the world with no event and nothing stopped');
  ok(read({ from: 140, end: 150 }).sus.healIn.regen === 10, 'SU-4 a plain window reads no regeneration');
  const gone = read({ from: 140, end: null });
  ok(gone.regenUnreadMs === 10000 && gone.sus.healIn.regen === 0, 'SU-4 a window with no world for the hero was read: ' + JSON.stringify(gone.sus.healIn));
}

const DIR = join(ROOT, 'tools', 'balance-program', 'redesign', 'foundations');
let read = 0;
for (const [name, ground] of [['muster-ref', 'muster_barrows'], ['hasks-ref', 'hasks_ford'], ['wing-ref', 'catacomb_bone_wing']]) {
  const f = join(DIR, name + '.json');
  if (!existsSync(f)) { fails.push('SU-3 no kept reading ' + f); continue; }
  const rep = JSON.parse(readFileSync(f, 'utf8')), c = rep.cells && rep.cells['base:steady'];
  ok(rep.ground === ground && rep.levels[0] === DANGER_GROUNDS[ground].refLevel, 'SU-3 ' + name + ' is not ' + ground + ' at its refLevel');
  ok(c && c.sustain, 'SU-3 ' + name + ' has no sustain reading');
  if (!c || !c.sustain) continue;
  read++;
  for (const [k, have] of [['freePm', c.sustain.freePm], ['healerPm', c.sustain.spellPm], ['supplyPm', c.sustain.foodPm]]) {
    const [lo, hi] = SUSTAIN[k].band;
    ok(have >= lo && have <= hi, 'SU-3 ' + ground + ' ' + k + ' reads ' + have + ' at the reference, its band is ' + lo + ' to ' + hi);
  }
}

if (fails.length) { console.error('✗ sustain: ' + fails.length + ' failing\n  ' + fails.join('\n  ')); process.exit(1); }
console.log('✓ sustain: SU-1..4 (' + Object.keys(SUSTAIN).length + ' levers in band, ' + secs.toFixed(1) + ' s of mana at the reference, ' + read + ' reference readings in band)');
