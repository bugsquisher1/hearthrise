// tests/hunt-core/worn-effects.mjs — AN ITEM'S EFFECT REACHES EVERY SIDE OF A FIGHT, OR NONE (src/core/worn-effects.js, the one list). Run by run-all.mjs.
//
// The unit (combat-sim.js syncUnit) and a party mate's browser (member.js frozenOf) used to spell each effect by hand, so one of them could
// miss it. Every row of the list is asked here: born on a unit, written on it, taken off it, and sent.
//
// mutant-anchors: src/core/worn-effects.js src/core/member.js src/core/combat-sim.js src/core/hunt/world-state.js
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { suite } from './fixtures/h2.js';

const W = 'src/core/worn-effects.js';
const load = (M, p) => import(pathToFileURL(join(M.root, p)).href);
/* a value no default could be mistaken for, one a row */
const planted = (rows) => Object.fromEntries(rows.map((r, i) => [r.name, r.none === 'neutral' ? 'bow' : 101 + i]));
const member = (snap) => ({ hero: { role: 'tank', settings: {}, slots: [] }, state: { playerMaxHp: 10, playerMaxMana: 0, regenPm: 1000 }, snapshot: () => snap });
const SNAP = Object.freeze({ acc: 1, maxHit: 1, def: 1, level: 1 });

const cases = {
  'every-row-reaches-the-unit-and-leaves-it': async (M) => {
    const { WORN_EFFECTS: rows, HERO_NUMBERS } = await load(M, W), { syncUnit } = await load(M, 'src/core/combat-sim.js');
    const u = M.worldstate.makeUnit({ id: 1, side: 'hero', kind: 'hero' }), born = new Set(Object.keys(u));
    const on = { ...SNAP, ...planted(rows), ...Object.fromEntries(HERO_NUMBERS.map((k, i) => [k, 901 + i])) };
    syncUnit(u, member(on), ['tank'], 0, 0);
    for (const k of HERO_NUMBERS.concat(rows.filter((r) => r.unit !== false).map((r) => r.name))) {
      if (!born.has(k)) return 'a unit is born without ' + k;
      if (u[k] !== on[k]) return 'the unit reads ' + k + ' ' + u[k] + ', its snapshot ' + on[k];
    }
    syncUnit(u, member(SNAP), ['tank'], 0, 0);
    for (const r of rows) if (r.unit !== false && u[r.name] !== r.none) return r.name + ' stays on a hero that took it off: ' + u[r.name];
    return null;
  },
  'every-row-reaches-a-party-mates-browser': async (M) => {
    const { WORN_EFFECTS: rows } = await load(M, W), { frozenOf, frozenSide } = await load(M, 'src/core/member.js');
    const on = { ...SNAP, ...planted(rows) }, side = (snap) => ({ mi: {}, member: member(snap) });
    const back = frozenSide({ key: 'p', seat: 1, unitId: 2, frozen: JSON.parse(JSON.stringify(frozenOf(side(on), [], 0))) }).member.snapshot();
    for (const r of rows) if (back[r.name] !== on[r.name]) return 'the browser reads ' + r.name + ' ' + back[r.name] + ', the server ' + on[r.name];
    const bare = frozenOf(side(SNAP), [], 0).snap;
    for (const r of rows) if (bare[r.name] !== r.none || (r.name in bare) !== (r.none !== undefined)) return 'a hero that wears no ' + r.name + ' sends ' + bare[r.name];
    return null;
  },
  /* what the list says it holds is what a dressed hero's snapshot holds, and nothing beside it is an effect no row names */
  'the-snapshot-is-the-list': async (M) => {
    const { WORN_EFFECTS: rows, HERO_NUMBERS } = await load(M, W), { heroSnapshot, loadoutOf } = await load(M, 'src/core/member.js'), { ITEMS } = await load(M, 'src/data/items.js');
    const equipment = { weapon: 'iron_sword', shield: 'iron_shield_wall', helmet: 'iron_helm', body: 'iron_platebody', pants: 'iron_platelegs', boots: 'iron_boots' };
    const snap = heroSnapshot({ skills: {}, levelXp: 0 }, { ...loadoutOf(equipment, ITEMS), equipment, items: ITEMS, bonus: () => 0 });
    const named = new Set(['acc', 'maxHit', 'def', 'level'].concat(HERO_NUMBERS, rows.map((r) => r.name)));
    const odd = Object.keys(snap).filter((k) => !named.has(k));
    if (odd.length) return 'the snapshot carries ' + odd + ', which no row names';
    for (const r of rows) if (r.none !== undefined && snap[r.name] === undefined) return 'the snapshot lacks ' + r.name;
    return snap.armour && snap.armour.heavy > 0 ? null : 'plate armor reads ' + JSON.stringify(snap.armour);
  },
};

const mutants = [
  { name: 'a unit is born without what its items do', case: 'every-row-reaches-the-unit-and-leaves-it', edits: [['src/core/hunt/world-state.js', "if (part === 'unit') for (const name of CARRIED_FIELDS) entries.push([name, undefined]);", '']] },
  { name: 'an effect stays on after the item comes off', case: 'every-row-reaches-the-unit-and-leaves-it', edits: [[W, 'for (const r of ON_UNIT) u[r.name] = snap[r.name] || r.none;', 'for (const r of ON_UNIT) if (snap[r.name]) u[r.name] = snap[r.name];']] },
  { name: 'the boundary skips the list', case: 'every-row-reaches-the-unit-and-leaves-it', edits: [['src/core/combat-sim.js', '  carryOnto(u, snap);\n', '']] },
  { name: 'the browser gets the bare hero', case: 'every-row-reaches-a-party-mates-browser', edits: [['src/core/member.js', 'snap: { ...carriedOf(snap), ', 'snap: { ']] },
  { name: 'an effect added by hand beside the list', case: 'the-snapshot-is-the-list', edits: [['src/core/member.js', '...worn.effects }, c);', '...worn.effects, thornPm: 5 }, c);']] },
];

await suite('hunt-core/worn-effects', cases, mutants);
