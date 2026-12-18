// src/data/grounds/charwood/pack.js — THE CHARWOOD, Levels 136-150, the First Flame's cobalt ground, the Cobalt Delvings' partner
// (the designer, 2026-12-15; /mnt/project-files/new-ground/next-grounds-2026-12-15.md section 1, the owner saw it the same day). Shape:
// src/data/grounds/shape.js. Cut from Cobalt Delvings by `node tools/pack.mjs new charwood --like cobalt_delvings --band 136,150`; the
// stat lines are the formula's (`node tools/pack.mjs propose charwood --write`).
//
// WHY THIS GROUND. A Hills ground opens only with a partner on the other side (NG-1.7, faction-ground-balance FG-EVEN), and Cobalt
// Delvings had none. The Charwood is the First Flame's at the same Levels: at 136 a four picks the Delvings or the Charwood, both pay
// the same, and both hand over to the Flooded Wing at 150.
//
// HOW IT PLAYS. The mage leads. The Soot Devils crowd in, the Dead Colliers slip round to the back row with their rakes, and the Reeks
// throw hot cinders from behind the Char Oaks. Smolder guards no one: at half his health he calls a fresh wave of Soot Devils out of the
// clamp, so the four kill him before the wood buries them.
// THE STORY: Gault's colliers burn this whole wood down to charcoal for his Coal Runners. The fire in the mounds is Gault's, and its soot
// and smoke get up and kill anyone who comes close.
// NAMING VOICE: a charcoal burner's words (collier, clamp, cord, reek, char); a sentence a player reads is plain English.
//
// THE MAGE'S GROUND, WITH THE HAMMER'S AND THE SWORD'S HALVES. Soot Devils and Reeks are Elementals (magic 12 of 24 heads, and Smolder
// is a Demon, 13), the Dead Colliers are Undead (the hammer, 7), the Char Oaks Plants (the sword, 4). The sword is the most resisted
// axis, by the elementals, 12 of 24 (50%, under NG-3.5's 60%).
//
// THE LOOT. THE COBALT BASE, WHOLE (gear-tiers.js: a home of the tier, with Wyvern Roost and the Delvings). A faction pair is never split
// by slot (NG-2.6 splits two grounds a four walks through in turn; a four on one side of a pair never sees the other's drops). Each body
// drops its own part. SMOLDER'S POKER, a named cobalt staff with a healing rule fixed on it (traits.js fixedOn), is the healer's chase;
// COLLIER'S HOOD, a named cobalt-tier cloth helmet off the Dead Collier, the second. STAGED until its art lands
// (art/briefs/ground-charwood.txt). The grid is the Ford's walk under the Charwood's names until the art lane draws the wood.
import { definePack, box, addRows } from '../shape.js';
import map from './grid.js';

const S = 'soot_devil', C = 'dead_collier', R = 'reek', O = 'char_oak', B = 'smolder';

export default definePack({
  id: 'charwood',
  status: "open",
  sql: "1294-pack-charwood.generated.sql",
  /* Weights are the pockets' head-count at density 4 (the first four of each box): 9 Soot Devils, 7 Colliers, 3 Reeks, 4 Char Oaks, Smolder */
  hunt: {
    region: 'morrow_hills', standingFor: 'first_flame',   // Holly carries the Hearth's fire north to put Gault's coal out; the Delvings are the Last Ember's
    name: 'Charwood', theme: 'Gault\'s colliers burn the wood to charcoal, and the soot and smoke get up and kill.',
    band: [136, 150],
    spawns: [{ monster: S, w: 9, rarity: 'common' }, { monster: C, w: 7, rarity: 'common' }, { monster: R, w: 3, rarity: 'rare' },
      { monster: O, w: 4, rarity: 'uncommon' }],   // Smolder stands in his Pit only (P5's pack), as Captain Hask does: a boss with lines is never a spawn row
    family: 'Elemental', art: S, travelS: 0, pull: 4, respawnMs: 60000,
  },
  /* THE ROUTE: in at the Cord Stacks, past the Wood Edge, through the Stump Rows, along the Ash Path, round the Great Clamp, and down to
     Smolder's Pit. */
  ground: {
    map: 'charwood',
    start: [[1, 30], [1, 29], [2, 30], [1, 31]],
    pockets: [
      /* P0 the Cord Stacks: the devils whirl off the stacked wood */
      box([3, 25, 18, 37], [10, 31], [S, S], [C, R, S, C, O, S]),
      /* P1 the Wood Edge: the colliers come out of the standing trees */
      box([19, 25, 37, 35], [28, 30], [C, S], [O, S, C, R, S, C]),
      /* P2 the Stump Rows: the oaks that would not burn */
      box([40, 23, 56, 37], [49, 29], [O, C], [S, R, S, C, O, S]),
      /* P3 the Ash Path: the colliers rake the cooling mounds */
      box([22, 3, 38, 15], [29, 9], [C, S], [C, O, S, R, C, S]),
      /* P4 the Great Clamp: the reeks stand in its smoke */
      box([40, 3, 57, 11], [48, 7], [R, S], [C, O, S, R, C, S]),
      /* P5 Smolder's Pit: the demon in the mound, who calls the devils out of it */
      { ...box([6, 4, 20, 11], [15, 8], [B, C, S], [S, R, C, S, O]), adds: addRows([S, 13, 6], [S, 17, 6], [S, 13, 10]) },
    ],
    route: [0, 1, 2, 3, 4, 5],
    respawnMs: 60000, pullDist: 1.5, groupFit: 'both',
    densityMax: [8, 8, 8, 8],
  },
  /* THE BODIES. Levels: the common body at the floor (136), the others +2, +4, +6 and +11, the Delvings' ladder. On the Danger scale the
     stat lines below are the formula's reference rows; what a four meets is the formula at its step. An Elemental states its own element
     profile (monster-classes.js: elementPerMonster): soot will not burn twice and smoke cannot be poisoned, and frost settles both. */
  monsters: {
    soot_devil: {
      name: 'Soot Devil', icon: '🌪️', tier: 6, level: 136, cls: 'elemental', family: 'Elemental', speed: 4400,
      elements: { ember: 50, frost: -15 },
      /* the common majority: a whirl of soot and sparks off the mounds, a dust devil, grey-black, not a flame */
      role: 'swarm',
      drops: [{ id: 'coal', everyHours: 0.0673, ch: 0.3, band: 'common' }, { id: 'soot_knot', everyHours: 0.2, ch: 0.101, band: 'uncommon' }],
      hp: 195, atk: 128, aim: 128, evasion: 47, def: 5, xp: 1998, gp: [29, 86], formula: true },
    dead_collier: {
      name: 'Dead Collier', icon: '🧟', tier: 6, level: 138, cls: 'undead', family: 'Undead', speed: 4000,
      /* the stalker the hammer breaks: one of Gault's dead charcoal burners, soot-black, with a long rake. He goes round to the back row */
      role: 'stalker',
      drops: [{ id: 'bone_chips', everyHours: 0.04, ch: 1, band: 'common' }, { id: 'coal', everyHours: 0.0917, ch: 0.299, band: 'common' }, { id: 'collier_rake_tine', everyHours: 0.25, ch: 0.11, band: 'uncommon' },
        { id: 'colliers_hood', everyHours: 22, ch: 0.00125, band: 'rare' }],
      hp: 198, atk: 130, aim: 129, evasion: 48, def: 6, xp: 2041, gp: [29, 87], formula: true },
    reek: {
      name: 'Reek', icon: '💨', tier: 6, level: 140, cls: 'elemental', family: 'Elemental', speed: 3400,
      elements: { poison: 50, frost: -15 },
      /* the glass: a hunched shape of thick smoke with two red glints, throwing hot cinders from behind the oaks */
      role: 'shooter',
      drops: [{ id: 'magic_essence', everyHours: 0.183, ch: 0.3, band: 'common' }, { id: 'reek_jar', everyHours: 0.4, ch: 0.137, band: 'uncommon' }],
      hp: 189, atk: 171, aim: 178, evasion: 48, def: 6, xp: 2351, gp: [28, 83], formula: true },
    char_oak: {
      name: 'Char Oak', icon: '🌳', tier: 6, level: 142, cls: 'plant', family: 'Plant', speed: 2400,
      /* the tank: a burned oak walking, split with orange cracks. Slow and thick, weak to the sword */
      role: 'brute',
      drops: [{ id: 'pithwood', everyHours: 0.06, ch: 1, band: 'common' }, { id: 'coal', everyHours: 0.183, ch: 0.3, band: 'common' }, { id: 'char_oak_knot', everyHours: 0.5, ch: 0.11, band: 'uncommon' }],
      hp: 306, atk: 126, aim: 112, evasion: 73, def: 34, xp: 3509, gp: [45, 135], formula: true },
    smolder: {
      name: 'Smolder', icon: '🔥', tier: 6, level: 147, cls: 'demon', family: 'Demon', speed: 3000, boss: true,
      /* THE BOSS: the demon in the great charcoal mound, a hunched giant of charcoal and turf with a smoking vent on his back, no horns.
         HIS TWO LINES (src/core/hunt/boss-phases.js): at half his health he calls a wave of Soot Devils out of the clamp (the pocket's
         `adds`), and under a quarter he hits 15% harder (Captain Hask's lines). No guard: the four must reach him through the wave */
      role: 'brute',
      drops: [{ id: 'big_bones', ch: 1, band: 'common' }, { id: 'coal', everyHours: 0.768, ch: 0.5, band: 'common' }, { id: 'smolder_coal', everyHours: 3.2, ch: 0.12, band: 'uncommon' },
        { id: 'smolders_poker', everyHours: 60, ch: 0.0064, band: 'rare' }],
      hp: 1318, atk: 178, aim: 154, evasion: 83, def: 47, xp: 16718, gp: [194, 581], formula: true,
      phases: { addsPm: 500, enragePm: 250, enrageAtkPm: 1150 } },
  },
  gpFit: { k: 0.7, why: 'Monsters here drop 30% less gold than the base formula and their loot sells for 30% less, like every hunting ground from the Glade on' },
  roster: {
    soot_devil: 'swarm',    // the common majority, quick
    dead_collier: 'swarm',  // the stalkers on the back row
    reek: 'glass',          // fragile, throws hard
    char_oak: 'heavy',      // the tank: slow, thick
    smolder: 'boss',        // the wave caller and the rare carrier
  },
  /* THE PARTS (src/data/imbuements.js's rule: one a body, its book value 2 gold a Level of its dropper, raw) */
  items: {
    soot_knot: { n: 'Soot Knot', icon: '⚫', v: 272, raw: true, part: true },
    collier_rake_tine: { n: 'Rake Tine', icon: '🔩', v: 276, raw: true, part: true },
    reek_jar: { n: 'Reek Jar', icon: '🫙', v: 280, raw: true, part: true },
    char_oak_knot: { n: 'Char Oak Knot', icon: '🪵', v: 284, raw: true, part: true },
    smolder_coal: { n: 'Smolder\'s Coal', icon: '🔥', v: 294, raw: true, part: true },
    /* SMOLDER'S POKER (the designer, 2026-12-15, review row 11): a named cobalt staff. No bane: a healer feels a heal, so a healing rule is
       fixed on it (traits.js fixedOn, 28-named-pieces.md (b)). Its stats are the staff's at cobalt; never a Trait base (a named piece) */
    smolders_poker: { n: 'Smolder\'s Poker', icon: '🪄', v: 39000, type: 'weapon', slot: 'weapon', weaponType: 'magic', discipline: 'restoration', twoHanded: true,
      tier: 8, rarity: 'mythic', reqSkill: 'level', reqLv: 130, step: 7 },
    /* COLLIER'S HOOD (review row 12: each second chase has a fixed rule): a named cobalt-tier cloth helmet off the Dead Collier, a
       healing rule fixed on it (traits.js fixedOn) */
    colliers_hood: { n: 'Collier\'s Hood', icon: '🪖', v: 32760, type: 'armor', slot: 'helmet', armourClass: 'cloth', tier: 8, rarity: 'mythic',
      reqSkill: 'level', reqLv: 130, step: 7 },
  },
  itemText: {
    soot_knot: 'A hard black knot of soot and ash, still warm',
    collier_rake_tine: 'A bent, sooty iron tine off a collier\'s rake',
    reek_jar: 'A stoppered jar of thick smoke. It pushes at the lid',
    char_oak_knot: 'A burned knot of oak with an orange crack still glowing in it',
    smolder_coal: 'A coal from Smolder\'s back. It never goes out',
    smolders_poker: 'An iron poker with a coal caught in its hook. It keeps a healer\'s hands warm',
    colliers_hood: 'A collier\'s sooty hood, pulled low against the smoke',
  },
  /* THE BAG (supplies.js BAG_GUIDE_BY_HUNT's shape): Wyvern Roost's tier-4 bag, as the Delvings */
  bagGuide: { tier: 4,
    melee: { heal: { id: 'cooked_lobster', qty: 320 } },
    ranged: { heal: { id: 'cooked_lobster', qty: 75 }, ammo: { id: 'iron_arrows', qty: 5100 } },
    magic: { heal: { id: 'cooked_lobster', qty: 10 }, mana: { id: 'carrot_juice', qty: 40 }, ammo: { id: 'chalked_ice_rune', qty: 650 } } },
  /* THE PACK'S TEST FACTS. bridge: the walk's narrowest row (the Ford's grid). dropRef: the reference group (a four). */
  /* valueToday is COMPUTED the Saltings' way, not a pre-conversion pin: the reference hour's expected coin (15,436 g/h) and commons (1,442) plus the
     gear-faucet's half of the coin, the most the hour's worn gear may sell for */
  checks: { bridge: [[22, 21], [23, 21], [24, 21], [25, 21], [26, 21], [27, 21], [28, 21], [29, 21], [30, 21], [31, 21], [32, 21], [33, 21], [34, 21], [35, 21], [36, 21]],
    holders: [B], dropRef: { roles: ['tank'], full: true }, valueToday: 24596 },
  map,
});
