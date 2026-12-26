// tools/balance-program/seat-swap.mjs — ONE DAMAGE HERO OF A REAL PARTY PUT ON ANOTHER WEAPON: a change file for tools/real-parties/run.mjs (2026-12-25).
//
//   SEAT_WAY=axes SEAT_BAR=basic node tools/real-parties/run.mjs --change tools/balance-program/seat-swap.mjs --out axes.json
//   SEAT_WAY   a damage weapon of weapon-seats.mjs (DAMAGE_WAYS) · SEAT_BAR its bar (basic, all, basic+<ability>, basic-<ability>)
//
// The other three heroes stay exactly as their players had them. The seat's hero keeps its Level and its best combat skill, moved to the weapon's own
// skill; it wears the middle kit of its Level for that weapon, follows its first Road, and packs the same store food. So every weapon is judged alike:
// compare one weapon's reading with another's, never with the party as it was recorded.
import { builder, DAMAGE_WAYS } from './weapon-seats.mjs';
import { wornRoleKey } from '../../src/data/hunt-roles.js';

/** the damage hero whose weapon changes, by party (tools/real-parties/parties.json): its axes, else its first damage hero */
export const SEAT = Object.freeze({ P1: 0, P2: 0, P3: 0, P4: 0, P5: 3, P6: 1, P7: 0 });
const MAIN = { bow: 'ranged', crossbow: 'ranged', javelin: 'ranged', mage: 'magic', grimoire: 'magic' };
const way = process.env.SEAT_WAY, bar = process.env.SEAT_BAR || 'basic';
if (!DAMAGE_WAYS.includes(way)) throw new Error('seat-swap: SEAT_WAY is one of ' + DAMAGE_WAYS.join(', '));
const { heroOf } = await builder();

export default {
  member(m, { ITEMS, seat, party }) {
    if (seat !== SEAT[party.id]) return;
    const h = heroOf(way, seat, { ground: party.hunt, level: party.levels[seat], comp: 'mage4', gear: 'mid', bar, road: 'first' }, true), s = h.seat, best = Math.max(m.skills.melee || 0, m.skills.ranged || 0, m.skills.magic || 0);
    m.equipment = s.equipment; m._weaponType = wornRoleKey(s.equipment, ITEMS); m._options = { ...m._options, ...s.options };
    m.skills = { ...m.skills, melee: 0, ranged: 0, [MAIN[way] || 'melee']: best, ...(MAIN[way] === 'magic' ? {} : { magic: 0 }) };
    m._bar = s.bar; m._roads = { ...h.learned, live: true }; m._wornTraits = null; m._wornSignature = null; m._wornImbues = null;
    m.perks = { ...m.perks, wornRarity: {}, temperSteps: h.temper || {} };
    const ammo = s.equipment.ammo;
    m.huntSession = { ...m.huntSession, bag: ammo ? { [ammo]: { left: 1e6, loaded: 1e6, essential: false } } : {} };
  },
};
