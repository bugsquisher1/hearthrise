// tests/hunt-core/fast-units.mjs — THE ENGINE'S UNITS KEEP V8'S FAST PROPERTIES (lane/tick-cost, 2026-12-08). Run by run-all.mjs.
//
// WHY. world-state.js built every unit field by field under a computed name, and combat-sim.js syncUnit wrote a hero's boundary
// fields the same way. V8 turns an object that grows past a dozen fields by computed-name stores into a DICTIONARY, so every read of
// a unit's x, y, hp or target in every sub-step was a hash lookup. Built whole (Object.fromEntries) and written by name, units stay
// fast: the same settles ran in about 45% less engine time (60 four-hero settles captured on the five Trait grounds, the base and
// this tree run in turn, every output byte-identical), where the nightly load test's engine body p50 had read 801 to 825 ms against
// its 800 ms budget. Nothing a hunt does moves: tests/hunt-core/engine-parity.mjs holds its pins.
//
// THE CHECK. V8 is asked (%HasFastProperties, natives syntax lit for this process) about every unit and the world:
//   decoded           decode answers fast objects (read FIRST in its process: a builder that adds a field V8 has never seen
//                     by computed name is the one that turns a dictionary, so `made` reads after it in the clean run)
//   made              makeUnit and makeWorld answer fast objects (read first in its own mutants' processes)
//   span-stays-fast   a party plays a span cut into windows, the world JSON-decoded at every cut as the settle stores it, and at the
//                     end of every window each unit and the world are still fast. The tank has Talents that write every field
//                     they own (road-rows.js) and a Signature that plays no reaction (signature-rules.js, which wrote `reacts` and
//                     deleted it at every boundary: a dictionary on this V8, though no mutant holds that, since a V8 that undoes the
//                     last field's transition on a delete would read it fast), so both boundary writes run.
//   one-shape         at the end of the same span every unit is ONE object shape to V8 (%HaveSameMap): a hero with Talents and a
//                     Signature, a bare hero and a monster. Every unit is born with the boundary's fields (world-state.js oneShape)
//                     and none is deleted; five shapes in one party made every read of a unit slow (Dec 31: 8 to 19% of a save)
// A dictionary is sticky, so a window's last answer covers every write in it. ONE PROCESS A MUTANT (judgeMutants per 1): once one
// copy of the engine has built a field chain by name, a second copy's computed-name builder follows it and stays fast, so a shared
// batch would hide every mutant after the first. Each mutant puts one old write back.
import { setFlagsFromString } from 'node:v8';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { makeReport, ROOT, plant, loadCore, spanFixture, member, T0, judgeMutants, inMutantBatch } from './fixtures/h1.js';
import { caughtBy, missWhy } from '../_mutant-verdict.mjs';
import { casesDone } from '../_mutant-batch.mjs';

setFlagsFromString('--allow-natives-syntax');
const sameShape = /** @type {(a: object, b: object) => boolean} */ (new Function('a', 'b', 'return %HaveSameMap(a, b)'));
const fastProps = /** @type {(o: object) => boolean} */ (new Function('o', 'return %HasFastProperties(o)'));

/* The objects of `w` V8 holds as a dictionary, named. */
const slowIn = (w) => [...(fastProps(w) ? [] : ['the world']), ...w.units.filter((u) => !fastProps(u)).map((u) => u.side + ' ' + u.id)];

/* Talents that write every field the boundary gives them (road-rows.js syncRoads: `roads`, and `moveMods` for the Counters' cooldown) */
const TALENTS = Object.freeze({ weapons: { shield: { steps: { shieldwall: 12 }, picks: { 'shieldwall.c1': 'ready_guard' } } }, hearth: { health: 5 }, favored: 'swarm' });
/* a Signature that plays no reaction (signature-rules.js: its `reacts` is never written) */
const QUIET_SIGNATURE = 'throwers_ring';

async function load(root) {
  const imp = (p) => import(pathToFileURL(join(root, p)).href);
  return Object.assign(await loadCore(root), { RC: await imp('src/core/roads.js') });
}

const cases = {
  'decoded': (M) => {
    /* an encoding written straight from plain rows, so nothing builds a unit before decode does */
    const units = [{ id: 1, side: 'hero', kind: 'hero' }, { id: 2, side: 'mon', kind: 'rat' }];
    const enc = JSON.parse(JSON.stringify(M.worldstate.encode({ ground: 'h1_fixture', swing: 0, units, packs: [{}] })));
    const slow = slowIn(M.worldstate.decode(enc));
    return slow.length ? 'decode answered a dictionary: ' + slow.join(', ') : null;
  },
  'made': (M) => {
    const w = M.worldstate.makeWorld({ ground: 'h1_fixture', units: [{ id: 1, side: 'hero', kind: 'hero' }, { id: 2, side: 'mon', kind: 'rat' }], packs: [{}] });
    const slow = slowIn(w);
    if (slow.length) return 'makeWorld answered a dictionary: ' + slow.join(', ');
    return fastProps(M.worldstate.makeUnit({ id: 3, side: 'mon' })) ? null : 'makeUnit answered a dictionary';
  },
  'one-shape': (M) => cases['span-stays-fast'](M, true),
  'span-stays-fast': (M, oneShape = false) => {
    const tank = member(M, 'a', { unitId: 1, seat: 0, role: 'tank', hp: 400, maxHp: 400 });
    Object.assign(tank.hero, { roads: M.RC.buildOn(TALENTS, 'shield'), wornSignature: QUIET_SIGNATURE });
    const fx = spanFixture(M, 7, { spanMs: 60000, members: [tank, member(M, 'b', { unitId: 2, seat: 1, hp: 400, maxHp: 400 })] });
    const { inst, ctx } = fx;
    let world = inst.world; let next = inst.nextSwingAtMs; let monsters = 0;
    for (let at = T0 + 10000; at <= T0 + fx.spanMs; at += 10000) {
      /* the world as the settle stores it between windows */
      world = M.worldstate.decode(JSON.parse(JSON.stringify(M.worldstate.encode(world))));
      const r = M.cs.simulateHuntInstance({ world, nextSwingAtMs: next, members: inst.members }, Object.assign({}, ctx, { toMs: at }));
      world = r.world; next = r.nextSwingAtMs;
      const slow = slowIn(world);
      if (slow.length) return 'after the window ending at +' + (at - T0) + ' ms these are dictionaries: ' + slow.join(', ');
      const [first] = world.units, other = oneShape ? world.units.filter((u) => !sameShape(first, u)) : [];
      if (other.length) return 'after the window ending at +' + (at - T0) + ' ms these have another shape than ' + first.id + ': ' + other.map((u) => u.side + ' ' + u.id).join(', ');
      monsters = Math.max(monsters, world.units.filter((u) => u.side === 'mon').length);
    }
    const t = world.units.find((u) => u.id === 1);
    if (!t || !t.roads || !t.moveMods || t.signature !== QUIET_SIGNATURE) return 'the tank never took its Talents and Signature: the test would prove nothing';
    return monsters ? null : 'no monster stood in the world: the test would prove nothing';
  },
};

const WS = 'src/core/hunt/world-state.js';
const mutants = [
  { name: 'a unit is born without its Talent fields', case: 'one-shape', edits: [[WS, ' u.roads = undefined; u.moveMods = undefined;', '']] },
  { name: 'the boundary deletes a field again', case: 'one-shape',
    edits: [['src/core/combat-sim.js', 'if (snap.focusPm) u.focusPm = snap.focusPm; else if (u.focusPm) u.focusPm = undefined;', 'if (snap.focusPm) u.focusPm = snap.focusPm; else delete u.focusPm;']] },
  { name: 'decode builds a unit field by field', case: 'decoded',
    edits: [[WS, 'const unrow = (part, arr) => Object.fromEntries(FIELDS[part].map(([name], i) => [name, copy(arr[i])]));',
      'const unrow = (part, arr) => { const out = {}; FIELDS[part].forEach(([name], i) => { out[name] = copy(arr[i]); }); return out; };']] },
  { name: 'makeUnit builds a unit field by field', case: 'made',
    edits: [[WS, '  return Object.fromEntries(FIELDS[part].map(([name, kind]) => [name, o && o[name] !== undefined ? copy(o[name]) : KINDS[kind].blank()]));',
      '  const out = {};\n  for (const [name, kind] of FIELDS[part]) out[name] = o && o[name] !== undefined ? copy(o[name]) : KINDS[kind].blank();\n  return out;']] },
  /* (on units born without the boundary's fields: a field that stands from birth takes a computed write without a dictionary) */
  { name: 'the boundary writes the pipeline fields by computed name', case: 'span-stays-fast',
    edits: [[WS, "=> oneShape(unrow('unit', r)));", "=> unrow('unit', r));"], [WS, "=> oneShape(blank('unit', o));", "=> blank('unit', o);"],
      ['src/core/combat-sim.js', "  u.armorGearPm = pipeOf(snap, 'armorGearPm'); u.wardPm = pipeOf(snap, 'wardPm'); u.blowBp = pipeOf(snap, 'blowBp'); u.weaponType = typeof snap.weaponType === 'string' ? snap.weaponType : 'neutral'; u.critPm = pipeOf(snap, 'critPm'); u.buffDmgPm = pipeOf(snap, 'buffDmgPm');",
      "  for (const k of ['armorGearPm', 'wardPm', 'blowBp', 'critPm', 'buffDmgPm']) u[k] = pipeOf(snap, k); u.weaponType = typeof snap.weaponType === 'string' ? snap.weaponType : 'neutral';"]] },
];

const R = makeReport('hunt-core/fast-units');
if (!inMutantBatch()) {
  const M = await load(ROOT);
  for (const [name, fn] of Object.entries(cases)) {
    let why = null;
    try { why = fn(M); } catch (e) { why = 'threw ' + ((e && e.stack) || e); }
    R.ok(!why, name + ': ' + why);
  }
}
casesDone(R);
const whys = await judgeMutants(mutants, async (mu) => {
  const p = plant(mu.edits);
  try { return await cases[mu.case](await load(p.root)); } finally { p.done(); }
}, { per: 1 });
mutants.forEach((mu, i) => R.ok(caughtBy(whys[i]), 'mutant "' + mu.name + '" was NOT caught by ' + mu.case + missWhy(whys[i])));
if (!R.fails.length) console.log('  ' + Object.keys(cases).length + ' cases, ' + mutants.length + ' mutants caught (one process each)');
R.finish();
