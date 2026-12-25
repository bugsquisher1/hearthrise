// ════════════════════════════════════════════════════════════════════════
// src/data/base-drops.js — EVERY STEP TIER'S BASE DROPS ON ITS HOME GROUNDS (systems, lane/gear-phase-b, 2026-11-23).
//
// docs/design/redesign/12-targets.md 3.3 ("the gear base is fixed by the ground", drops with a home), 27-formula-overhaul.md G-2 phase B,
// src/data/drop-hours.js (drops authored in hunted hours). A tier with homes (src/data/gear-tiers.js STEP_MATERIALS) names them; each home drops
// the tier's whole plain base, every armor piece of the three weights, every weapon family's rung, the codex and the shield, as the ground's
// OWN drop rows (src/data/hunt-grounds.js folds them onto the ground row's `drops`, after any rows it already has, so no earlier draw on the
// seeded stream moves: src/core/hunt/play-rows.js groundDropsOn). The jewels and the cloak never drop plain (slot-ladders.js TRAIT_LADDER).
//
// A ROW is { id, everyHours, ch, band: 'scarce' }: one in about `everyHours` hunted hours a hero of the reference party at the ground's
// reference step (drop-hours.js chanceOf over the ground's DANGER_GROUNDS refKillsHead; a home off the scale reads PAY.refKillsHead, the
// server's one ceiling a kill, until R10 gives it its own). The plain rung of the rarity ladder is the Scarce band (DROP_HOURS.rarity.plain).
//
// STARTING VALUE, NOT A RULING (the designer's lever; in band is enough): EVERY_HOURS 1.5, the plain band's slowest end, so a home's base
// arrives about a piece a slot a weight every hour and a half and its hourly gold stays inside the ground's value rules (the lane's report).
//
// PURE ESM. Data only.
// ════════════════════════════════════════════════════════════════════════
import { MATERIAL_TIERS, STEP_MATERIALS, GEAR_LADDERS } from './gear-tiers.js';
import { SHIELD_LADDER } from './shields.js';
import { DANGER_GROUNDS, PAY } from './danger.js';
import { DROP_HOURS, chanceOf, roundChance } from './drop-hours.js';
import { GROUND_PACKS } from './grounds/index.js';
import { MONSTERS } from './monsters.js';

/* STATED: hunted hours a hero to one plain base piece, per piece (the header) */
export const EVERY_HOURS = 1.5;

const own = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);

/** The dropped pieces of step tier `mat`, in ladder order (every GEAR_LADDERS rung at its tier, then its plain shield). */
export function basePiecesOf(mat) {
  const i = MATERIAL_TIERS.indexOf(mat);
  return [...GEAR_LADDERS.map((l) => l.ids[i]), SHIELD_LADDER[i]].filter(Boolean);
}

/** THE PLAIN LADDER (systems, lane/no-named-trait-bases, 2026-11-27; 12-targets 8.9 item 8, 8.6.1): every piece a ground's plain base can
    be, at any tier: each GEAR_LADDERS rung (the armor lines, the weapon families, the spellbook) and each tier's plain shield (shields.js
    SHIELD_LADDER), sorted. A Trait piece lands only on one of these (src/core/drop-rate.js traitBasesOf, the server's hr_piece_bases). A
    piece off it is a NAMED piece whose one door is its own row: a `statsAs` twin, a ground's own `pieces` (danger.js), a drop row's
    one-off (a Rat King's grate, a bane blade), and every cape and jewel (no ground drops a plain one of its tier: a Trait's comes from slot-ladders.js TRAIT_LADDER). */
export const PLAIN_PIECES = Object.freeze([...new Set([...GEAR_LADDERS.flatMap((l) => l.ids), ...SHIELD_LADDER].filter(Boolean))].sort());

/** The pieces the bodies of a home ground's pack drop on their own rows (empty for a ground cut from another pack's rooms, the wings). */
function ownDrops(ground) {
  const pack = GROUND_PACKS.find((x) => x.id === ground);
  const out = new Set();
  if (!pack || !pack.ground) return out;
  for (const pk of pack.ground.pockets || []) for (const sp of (pk.pack || []).concat(pk.spawns || [], pk.adds || [])) {
    for (const d of ((pack.monsters || {})[sp.monster] || MONSTERS[sp.monster] || {}).drops || []) out.add(d.id);
  }
  return out;
}

/** The kills a head an hour a home's rows are converted at: its scale row's reference, else the server's one ceiling. */
const killsOf = (ground) => (own(DANGER_GROUNDS, ground) && Number(DANGER_GROUNDS[ground].refKillsHead) > 0 ? DANGER_GROUNDS[ground].refKillsHead : PAY.refKillsHead);

/** THE FIRST REAL WEAPONS (Tyler, 2026-12-24: "make sure all weapons are lootable"): the two grounds a hero hunts between the practice kit and the
    Glade dropped no weapon of any ladder, so no hero under Level 16 found one. Each drops every kind's Iron rung (worn from Level 10), the
    spellbook and the shield, one in this many hunted hours a hero, in the Rare band's hours: the Shop sells the same rung from Level 10, so a find is a
    saving and a moment, never the pace. The Mill Cellar and the Sewer end before Level 10 and have none */
export const FIRST_WEAPONS = Object.freeze({ meadowbrook_thicket: 16, wickstead: 10 });
/** The Level 10 rungs those grounds drop, each on the Shop's shelf too (supply-basics.js SHOP_ARMORY). */
export const FIRST_WEAPON_IDS = Object.freeze([...GEAR_LADDERS.filter((l) => l.key.startsWith('weapon:') || l.key === 'spellbook').map((l) => l.ids[1]), SHIELD_LADDER[1]]);

/** ground id -> its base drop rows (frozen), for every step tier that names it a home, and the first weapons' two grounds. */
export const BASE_DROPS = Object.freeze((() => {
  const out = {};
  for (const [g, everyHours] of Object.entries(FIRST_WEAPONS)) {
    out[g] = Object.freeze(FIRST_WEAPON_IDS.map((id) => Object.freeze({ id, everyHours, ch: roundChance(chanceOf(everyHours, killsOf(g))), band: 'rare' })));
  }
  for (const mat of STEP_MATERIALS) for (const g of mat.homes) {
    /* a piece one of the home's own bodies already drops keeps that row alone (the Ox Road's Dawnsteel weapons, Carter's Rest's Emberforged
       boots, gloves, legs and belts): one source a ground, never two rates for one piece */
    const own = ownDrops(g);
    const rows = basePiecesOf(mat).filter((id) => !own.has(id)).map((id) => {
      const everyHours = Number(EVERY_HOURS.toPrecision(DROP_HOURS.chDigits));
      return Object.freeze({ id, everyHours, ch: roundChance(chanceOf(everyHours, killsOf(g))), band: 'scarce' });
    });
    out[g] = Object.freeze([...(out[g] || []), ...rows]);
  }
  return out;
})());

/** Every item a home drops as its base (item-authority.js counts them as combat drops). */
export const BASE_DROP_IDS = Object.freeze([...new Set(Object.values(BASE_DROPS).flat().map((d) => d.id))]);
