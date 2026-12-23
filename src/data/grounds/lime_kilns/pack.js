// src/data/grounds/lime_kilns/pack.js — THE LIME KILNS, Levels 104-112, the second Emberforged ground, between the Tanyards and Carter's
// Rest (the designer, 2026-12-15; /mnt/project-files/new-ground/one-hunt-ladder.md: a new ground every 5-10 Levels, each paying at least
// 1.10x the one before, built and measured for the company's four). Shape: src/data/grounds/shape.js. Cut from Hobb's Fell by
// `node tools/pack.mjs new lime_kilns --like hobbs_fell --band 101,110`, moved to 104-112 by the rules review (base tier at the reference Level); the stat lines are the formula's
// (`node tools/pack.mjs propose lime_kilns --write`).
//
// WHY THIS GROUND. The second step of the 85-110 gap (the Tanyards are the first), and the Mage's ground after the Tanyards' hammer and bow.
//
// HOW IT PLAYS. At 104 the four follows the lime carts out of the Tanyards and up the chalk road toward the Morrow Hills, to a row of old
// kilns cut into the scarp. At 112 the road tops the scarp at Carter's Rest.
// THE STORY (the arc of record, read forward): the kilns burned the lime for Krell's walls and the Tanyards' pits. The burners walled
// their own dead into the kiln mouths for luck. When Krell's Hold fell the fires went out; now they are lit again, and what walks out of
// them is lime and slag and old burners. The Burnmaster, who ran the kilns, never left.
// NAMING VOICE: a lime works' words (burner, draw kiln, slag, quicklime, slake, tally); a sentence a player reads is plain English.
//
// THE MAGE'S GROUND, WITH THE HAMMER'S HALF (the rules review, 2026-12-15: no mage ground stood between the Saltings at 77 and Sallow Moss
// at 118). The motes and the golems are Elementals with opposed elements (the slag is fire, the chalk is cold), weak to magic, and the
// burners and the wights are Undead, weak to the hammer: 14 heads to 10. Brannock's Hornbow (Bane: Elemental) gives the bow a job here.
//
// THE LOOT. THE EMBERFORGED BASE (gear-tiers.js: a home of the tier, with Carter's Rest and the Tanyards): every armor piece, weapon
// family's rung, codex and shield rolls here as a plain row (src/data/base-drops.js). Each body drops its own part (imbuements.js rule).
// THE BURNMASTER'S MAUL, a named Emberforged warhammer with Bane: Humanoid, is the hammer's answer at Carter's Rest, where the trolls
// are Humanoid and weak to the sword. STAGED until its art lands (art/briefs/ground-lime_kilns.txt). The grid is the Ford's walk under
// the Kilns' names until the art lane draws the scarp.
import { definePack, box } from '../shape.js';
import map from './grid.js';

const LB = 'lime_burner', KM = 'kiln_mote', QW = 'quicklime_wight', CG = 'chalk_golem', BM = 'the_burnmaster';

export default definePack({
  id: 'lime_kilns',
  status: "open",
  sql: "1291-pack-lime_kilns.generated.sql",
  /* Weights are the pockets' head-count at density 4 (the first four of each box): 12 Motes, 5 Burners, 4 Wights, 2 Golems, the Burnmaster */
  hunt: {
    region: 'barrow_march',
    name: 'Lime Kilns', theme: 'The old lime kilns are lit again, and the dead burners walled up inside them walk out.',
    band: [104, 112],
    spawns: [{ monster: KM, w: 12, rarity: 'common' }, { monster: LB, w: 5, rarity: 'common' }, { monster: QW, w: 4, rarity: 'uncommon' },
      { monster: CG, w: 2, rarity: 'uncommon' }, { monster: BM, w: 1, rarity: 'rare' }],
    family: 'Elemental', art: KM, travelS: 0, pull: 4, respawnMs: 60000,
  },
  /* THE ROUTE: up the Chalk Road, past the Slaking Pans, under the Draw Kilns, along the Firing Tunnels, up to the Chalk Stacks, and
     to the Burnmaster's Kiln at the head of the row. */
  ground: {
    map: 'lime_kilns',
    start: [[1, 30], [1, 29], [2, 30], [1, 31]],
    pockets: [
      /* P0 the Chalk Road: the slag rolls down the road from the kilns */
      box([3, 25, 18, 37], [10, 31], [KM, KM], [LB, KM, QW, KM, LB, KM]),
      /* P1 the Slaking Pans: the burners stand in the slaking water */
      box([19, 25, 37, 35], [28, 30], [LB, KM], [KM, LB, KM, QW, LB, KM]),
      /* P2 the Draw Kilns: the wights throw quicklime down from the kiln tops */
      box([40, 23, 56, 37], [49, 29], [QW, KM], [CG, KM, QW, KM, LB, KM]),
      /* P3 the Firing Tunnels: the golems stand in the tunnels where the chalk was stacked */
      box([22, 3, 38, 15], [29, 9], [CG, KM], [KM, LB, CG, QW, KM, LB]),
      /* P4 the Chalk Stacks: the wights on the stacks */
      box([40, 3, 57, 11], [48, 7], [QW, QW], [KM, LB, KM, KM, QW, LB]),
      /* P5 the Burnmaster's Kiln: the old master, at the head of the row */
      box([6, 4, 20, 11], [15, 8], [BM, KM, QW], [KM, LB, KM, LB, QW]),
    ],
    route: [0, 1, 2, 3, 4, 5],
    respawnMs: 60000, pullDist: 1.5, groupFit: 'both',
    densityMax: [8, 8, 8, 8],
  },
  /* THE BODIES. Levels: the Mote at the floor (104), the others +2, +4, +6 and +11. On the Danger scale the stat lines below are the
     formula's reference rows; what a four meets is the formula at its step. The Emberforged base drops on the ground's own rows. */
  monsters: {
    lime_burner: {
      name: 'Lime Burner', icon: '🧑‍🚒', tier: 6, level: 106, cls: 'undead', family: 'Undead', speed: 4400,
      /* the swarm that runs: a dead burner bleached white by the lime, with his long iron rake. The hammer's half of the ground */
      role: 'stalker',
      drops: [{ id: 'bones', everyHours: 0.03, ch: 1, band: 'common' }, { id: 'coal', everyHours: 0.106, ch: 0.288, band: 'common' }, { id: 'burners_rake_tine', everyHours: 0.265, ch: 0.115, band: 'uncommon' },
        { id: 'ember_platelegs', everyHours: 0.615, ch: 0.0496, band: 'scarce' }, { id: 'dragonhide_pants', everyHours: 0.615, ch: 0.0496, band: 'scarce' }, { id: 'archmage_pants', everyHours: 0.615, ch: 0.0496, band: 'scarce' }],
      hp: 153, atk: 103, aim: 104, evasion: 40, def: 4, xp: 1419, gp: [22, 68], formula: true },
    kiln_mote: {
      name: 'Kiln Mote', icon: '🔥', tier: 6, level: 104, cls: 'elemental', family: 'Elemental', speed: 3400,
      elements: { ember: 50, frost: -15 },
      /* the common majority: a lump of living slag that rolls out of the kiln mouths and flares. Frost cracks it */
      role: 'swarm',
      drops: [{ id: 'coal', everyHours: 0.04, ch: 0.416, band: 'common' }, { id: 'slag_core', everyHours: 0.25, ch: 0.0666, band: 'uncommon' },
        { id: 'ember_boots', everyHours: 1.5, ch: 0.0111, band: 'scarce' }, { id: 'dragonhide_boots', everyHours: 1.5, ch: 0.0111, band: 'scarce' }, { id: 'archmage_boots', everyHours: 1.5, ch: 0.0111, band: 'scarce' }],
      hp: 150, atk: 101, aim: 102, evasion: 39, def: 4, xp: 1381, gp: [22, 66], formula: true },
    quicklime_wight: {
      name: 'Quicklime Wight', icon: '💀', tier: 6, level: 108, cls: 'undead', family: 'Undead', speed: 3400,
      /* the glass: a dead man in a lime-stained shroud who throws handfuls of quicklime. It burns */
      role: 'shooter',
      drops: [{ id: 'bones', everyHours: 0.08, ch: 0.458, band: 'common' }, { id: 'grave_dust', everyHours: 0.127, ch: 0.289, band: 'common' }, { id: 'lime_shroud', everyHours: 0.4, ch: 0.0916, band: 'uncommon' },
        { id: 'ember_helm', everyHours: 2.4, ch: 0.0153, band: 'scarce' }, { id: 'dragonhide_helmet', everyHours: 2.4, ch: 0.0153, band: 'scarce' }, { id: 'archmage_helmet', everyHours: 2.4, ch: 0.0153, band: 'scarce' }],
      hp: 146, atk: 135, aim: 144, evasion: 41, def: 4, xp: 1637, gp: [21, 65], formula: true },
    chalk_golem: {
      name: 'Chalk Golem', icon: '🗿', tier: 6, level: 110, cls: 'elemental', family: 'Elemental', speed: 2400,
      elements: { frost: 50, ember: -15 },
      /* the tank: a man-shape of stacked chalk blocks with a kiln mouth burning in its chest. Slow and thick, cold chalk outside; fire breaks it */
      role: 'brute',
      drops: [{ id: 'coal', everyHours: 0.06, ch: 1, band: 'common' }, { id: 'chalk_heart', everyHours: 1.06, ch: 0.115, band: 'uncommon' },
        { id: 'ember_platebody', everyHours: 4, ch: 0.0305, band: 'scarce' }, { id: 'dragonhide_body', everyHours: 4, ch: 0.0305, band: 'scarce' }, { id: 'archmage_body', everyHours: 4, ch: 0.0305, band: 'scarce' }],
      hp: 238, atk: 100, aim: 91, evasion: 62, def: 26, xp: 2464, gp: [35, 105], formula: true },
    the_burnmaster: {
      name: 'The Burnmaster', icon: '🔨', tier: 6, level: 115, cls: 'undead', family: 'Undead', speed: 3000,
      /* the warder and the rare carrier: the kilns' old master, half lime and half cinder, a firing door chained to his arm. His burners
         rally to him. Kill him first */
      role: 'warder',
      drops: [{ id: 'bones', ch: 1, band: 'common' }, { id: 'coal', everyHours: 0.76, ch: 0.482, band: 'common' }, { id: 'kiln_door_hinge', everyHours: 3.17, ch: 0.116, band: 'uncommon' },
        { id: 'burnmasters_maul', everyHours: 80, ch: 0.00458, band: 'rare' }],
      hp: 332, atk: 130, aim: 126, evasion: 71, def: 37, xp: 3658, gp: [49, 146], formula: true },
  },
  gpFit: { k: 0.7, why: 'Monsters here drop 30% less gold than the base formula and their loot sells for 30% less, like every hunting ground from the Glade on' },
  roster: {
    kiln_mote: 'swarm',        // the common majority
    lime_burner: 'swarm',      // the burners, quick with the rake
    quicklime_wight: 'glass',  // fragile, throws hard
    chalk_golem: 'heavy',      // the tank: slow, thick
    the_burnmaster: 'elite',   // the bruiser and the rare carrier
  },
  /* THE PARTS (src/data/imbuements.js's rule: one a body, its book value 2 gold a Level of its dropper, raw) */
  items: {
    burners_rake_tine: { n: 'Burner\'s Rake Tine', icon: '🪮', v: 212, raw: true, part: true },
    slag_core: { n: 'Slag Core', icon: '🟠', v: 208, raw: true, part: true },
    lime_shroud: { n: 'Lime Shroud', icon: '🧻', v: 216, raw: true, part: true },
    chalk_heart: { n: 'Chalk Heart', icon: '🧱', v: 220, raw: true, part: true },
    kiln_door_hinge: { n: 'Kiln Door Hinge', icon: '🔩', v: 230, raw: true, part: true },
    /* THE BURNMASTER'S MAUL (the designer, 2026-12-15): a named Emberforged warhammer with Bane: Humanoid (+40%, core-model.js
       MAX_BANE_MULT), the hammer's answer at Carter's Rest, where the trolls are Humanoid and a plain hammer has no mark. Its stats are
       the warhammer's at Emberforged (tools/gen-gear.mjs); never a Trait base (a named piece) */
    burnmasters_maul: { n: 'Burnmaster\'s Maul', icon: '🔨', v: 14300, type: 'weapon', slot: 'weapon', weaponType: 'hammer', twoHanded: true, tier: 6, rarity: 'legendary',
      reqSkill: 'level', reqLv: 90, step: 5, bane: { class: 'humanoid', mult: 1.4 }, effects: ['bane'] },
  },
  itemText: {
    burners_rake_tine: 'A tine off a lime burner\'s rake, white with lime',
    slag_core: 'The hot heart of a Kiln Mote. It glows for a day',
    lime_shroud: 'A burial cloth stiff with burning lime. Do not touch your eyes',
    chalk_heart: 'A carved chalk block from a golem\'s chest, still warm in the middle',
    kiln_door_hinge: 'The iron hinge of an oven door, the one the Burnmaster wore',
    burnmasters_maul: 'The Burnmaster\'s coal hammer. It cracks troll hide like chalk',
  },
  /* THE BAG (supplies.js BAG_GUIDE_BY_HUNT's shape): Krell's Hold's tier-4 bag */
  bagGuide: { tier: 4,
    melee: { heal: { id: 'cooked_lobster', qty: 100 } },
    ranged: { heal: { id: 'cooked_lobster', qty: 80 }, ammo: { id: 'iron_arrows', qty: 5100 } },
    magic: { heal: { id: 'cooked_lobster', qty: 100 }, mana: { id: 'carrot_juice', qty: 40 }, ammo: { id: 'chalked_ice_rune', qty: 650 } } },
  /* THE PACK'S TEST FACTS. bridge: the walk's narrowest row (the Ford's grid). dropRef: the reference group (a four). */
  /* valueToday is COMPUTED the Saltings' way, not a pre-conversion pin: the reference hour's expected coin (11,615 g/h) and commons (1,326) plus the
     gear-faucet's half of the coin, the most the hour's worn gear may sell for */
  checks: { bridge: [[22, 21], [23, 21], [24, 21], [25, 21], [26, 21], [27, 21], [28, 21], [29, 21], [30, 21], [31, 21], [32, 21], [33, 21], [34, 21], [35, 21], [36, 21]],
    dropRef: { roles: ['tank'], full: true }, valueToday: 18749 },
  map,
});
