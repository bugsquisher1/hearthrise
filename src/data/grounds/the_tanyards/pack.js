// src/data/grounds/the_tanyards/pack.js — THE TANYARDS, Levels 95-104, the first Emberforged ground, between Krell's Hold and Carter's
// Rest (the designer, 2026-12-15; /mnt/project-files/new-ground/one-hunt-ladder.md: a new ground every 5-10 Levels, each paying at least
// 1.10x the one before, built and measured for the company's four). Shape: src/data/grounds/shape.js. Cut from Hobb's Fell by
// `node tools/pack.mjs new the_tanyards --like hobbs_fell --band 92,101`, moved to 95-104 by the rules review (base tier at the reference Level); the stat lines are the formula's
// (`node tools/pack.mjs propose the_tanyards --write`).
//
// WHY THIS GROUND. Past Krell's Hold (85) a four met nothing new until Carter's Rest at 110, twenty-five Levels on one ground. The
// Tanyards and the Lime Kilns (104-112) fill that gap.
//
// HOW IT PLAYS. At 95 the four comes down from Krell's gate to the river, where the tanners soak hides in stone pits. Since the Hold's
// gates shut they hold the crossing and skin whatever comes through. At 104 the four follows the lime carts up the chalk to the Lime Kilns.
// THE STORY (the arc of record, read forward): the tanners cured the hides and boiled the glue for Krell's company. When the Hold fell
// the company stopped paying, and Mother Brannock, who ran the yards, stopped asking. Her people flesh hides, her boys sling lime, the
// yard dogs and the bulls are hers. She keeps the toll in tallow.
// NAMING VOICE: a tannery's working words (flesher, liquor, bark, lime, tack, beam); a sentence a player reads is plain English.
// People get one short name (Brannock).
//
// THE HAMMER'S AND THE BOW'S GROUND (the rules review, 2026-12-15: Krell's Hold before it is the bow's, and the first cut was Gallowgate's
// line-up). The pit rats are Vermin, weak to the hammer, and the tanners, Brannock and the bulls are Human and Mammal, weak to the bow: 12
// heads to 12. No dogs (the owner, 2026-12-15): the Bark Mastiff of the first cut is gone; the Pit Rats took its place.
//
// THE LOOT. THE EMBERFORGED BASE (gear-tiers.js: the Tanyards are a home of the tier, with Carter's Rest): every armor piece, weapon
// family's rung, codex and shield rolls here as a plain row (src/data/base-drops.js). Each body drops its own part (imbuements.js rule).
// BRANNOCK'S HORNBOW, a named Emberforged bow with Bane: Elemental, is the bow's answer at the Lime Kilns, where the motes and the
// golems are slag and chalk. STAGED until its art lands (art/briefs/ground-the_tanyards.txt). The grid is the Ford's walk under the
// Tanyards' names until the art lane draws the yards.
import { definePack, box } from '../shape.js';
import map from './grid.js';

const PR = 'pit_rat', FL = 'tanyard_flesher', SL = 'hide_slinger', BU = 'yard_bull', MB = 'mother_brannock';

export default definePack({
  id: 'the_tanyards',
  status: "open",
  sql: "1290-pack-the_tanyards.generated.sql",
  /* Weights are the pockets' head-count at density 4 (the first four of each box): 12 Pit Rats, 5 Fleshers, 4 Slingers, 2 Bulls, Brannock */
  hunt: {
    region: 'barrow_march',
    name: 'The Tanyards', theme: 'Leather tanners hold the river crossing under Krell\'s Hold, and they skin whatever comes through.',
    band: [95, 104],
    spawns: [{ monster: PR, w: 12, rarity: 'common' }, { monster: FL, w: 5, rarity: 'common' }, { monster: SL, w: 4, rarity: 'uncommon' },
      { monster: BU, w: 2, rarity: 'uncommon' }, { monster: MB, w: 1, rarity: 'rare' }],
    family: 'Vermin', art: PR, travelS: 0, pull: 4, respawnMs: 60000,
  },
  /* THE ROUTE: in by the Crossing, along the Soaking Pits, up to the Bark Mill, round the Lime Yard, across the Drying Frames, and to
     Brannock's Yard at the top of the village. */
  ground: {
    map: 'the_tanyards',
    start: [[1, 30], [1, 29], [2, 30], [1, 31]],
    pockets: [
      /* P0 the Crossing: the pit rats swarm up off the bridge's piers */
      box([3, 25, 18, 37], [10, 31], [PR, PR], [FL, PR, SL, PR, FL, PR]),
      /* P1 the Soaking Pits: the stone pits of bark liquor, and the fleshers who work them */
      box([19, 25, 37, 35], [28, 30], [FL, PR], [PR, FL, PR, SL, FL, PR]),
      /* P2 the Bark Mill: the bull on the sweep arm broke its tether */
      box([40, 23, 56, 37], [49, 29], [SL, PR], [BU, PR, SL, PR, FL, PR]),
      /* P3 the Lime Yard: the bulls are kept among the lime pits */
      box([22, 3, 38, 15], [29, 9], [BU, PR], [PR, FL, BU, SL, PR, FL]),
      /* P4 the Drying Frames: the slingers on the frames, over the hides */
      box([40, 3, 57, 11], [48, 7], [SL, SL], [PR, FL, PR, PR, SL, FL]),
      /* P5 Brannock's Yard: the head of the tanyard, at the top of the village */
      box([6, 4, 20, 11], [15, 8], [MB, PR, SL], [PR, FL, PR, FL, SL]),
    ],
    route: [0, 1, 2, 3, 4, 5],
    respawnMs: 60000, pullDist: 1.5, groupFit: 'both',
    densityMax: [8, 8, 8, 8],
  },
  /* THE BODIES. Levels: the Pit Rat at the floor (95), as the Fell's Bucker and the Cut's Deserter stand, the others +2, +4, +6 and +11.
     On the Danger scale the stat lines below are the formula's reference rows; what a four meets is the formula at its step. The
     Emberforged base drops on the ground's own rows (base-drops.js), so a body carries its bones, its part and nothing else. */
  monsters: {
    tanyard_flesher: {
      name: 'Tanyard Flesher', icon: '🔪', tier: 6, level: 97, cls: 'human', family: 'Human', speed: 4400,
      /* the swarm that runs: a tanner in a stained apron with a two-handled fleshing knife, arms like a smith's from the scraping */
      role: 'stalker',
      drops: [{ id: 'bones', everyHours: 0.03, ch: 1, band: 'common' }, { id: 'oak_bark', everyHours: 0.06, ch: 0.533, band: 'common' }, { id: 'flesher_blade', everyHours: 0.257, ch: 0.125, band: 'uncommon' },
        { id: 'ember_platelegs', everyHours: 0.65, ch: 0.0492, band: 'scarce' }, { id: 'dragonhide_pants', everyHours: 0.65, ch: 0.0492, band: 'scarce' }, { id: 'archmage_pants', everyHours: 0.65, ch: 0.0492, band: 'scarce' }],
      hp: 141, atk: 95, aim: 97, evasion: 36, def: 4, xp: 1262, gp: [21, 62], formula: true },
    pit_rat: {
      name: 'Pit Rat', icon: '🐀', tier: 6, level: 95, cls: 'vermin', family: 'Vermin', speed: 4400,
      /* the common majority: a rat the size of a calf, fat on hide scraps from the pits. Quick, and there are always more */
      role: 'swarm',
      drops: [{ id: 'bone_chips', everyHours: 0.03, ch: 0.582, band: 'common' }, { id: 'oak_bark', everyHours: 0.0559, ch: 0.312, band: 'common' }, { id: 'pit_rat_tail', everyHours: 0.2, ch: 0.0873, band: 'uncommon' },
        { id: 'ember_boots', everyHours: 1.5, ch: 0.0116, band: 'scarce' }, { id: 'dragonhide_boots', everyHours: 1.5, ch: 0.0116, band: 'scarce' }, { id: 'archmage_boots', everyHours: 1.5, ch: 0.0116, band: 'scarce' }],
      hp: 138, atk: 93, aim: 96, evasion: 36, def: 4, xp: 1225, gp: [20, 61], formula: true },
    hide_slinger: {
      name: 'Hide Slinger', icon: '🪨', tier: 6, level: 99, cls: 'human', family: 'Human', speed: 3400,
      /* the glass: a young tanner with a sling and a pouch of lime balls. Hits hard from the frames, goes down fast once reached */
      role: 'shooter',
      drops: [{ id: 'bones', everyHours: 0.08, ch: 0.48, band: 'common' }, { id: 'coal', everyHours: 0.123, ch: 0.312, band: 'common' }, { id: 'lime_ball', everyHours: 0.4, ch: 0.096, band: 'uncommon' },
        { id: 'ember_helm', everyHours: 2.4, ch: 0.016, band: 'scarce' }, { id: 'dragonhide_helmet', everyHours: 2.4, ch: 0.016, band: 'scarce' }, { id: 'archmage_helmet', everyHours: 2.4, ch: 0.016, band: 'scarce' }],
      hp: 134, atk: 125, aim: 133, evasion: 37, def: 4, xp: 1451, gp: [20, 59], formula: true },
    yard_bull: {
      name: 'Yard Bull', icon: '🐂', tier: 6, level: 101, cls: 'mammal', family: 'Mammal', speed: 2400,
      /* the tank: a huge dun bull with a ring through its nose and a broken tether. Slow and thick */
      role: 'brute',
      drops: [{ id: 'big_bones', everyHours: 0.06, ch: 1, band: 'common' }, { id: 'oak_bark', everyHours: 0.41, ch: 0.312, band: 'common' }, { id: 'nose_ring', everyHours: 1.03, ch: 0.124, band: 'uncommon' },
        { id: 'ember_platebody', everyHours: 4, ch: 0.032, band: 'scarce' }, { id: 'dragonhide_body', everyHours: 4, ch: 0.032, band: 'scarce' }, { id: 'archmage_body', everyHours: 4, ch: 0.032, band: 'scarce' }],
      hp: 219, atk: 93, aim: 84, evasion: 56, def: 24, xp: 2191, gp: [32, 97], formula: true },
    mother_brannock: {
      name: 'Mother Brannock', icon: '🏹', tier: 6, level: 106, cls: 'human', family: 'Human', speed: 3000,
      /* the warder and the rare carrier: the head of the tanyard, with a bow of horn and sinew. Her people rally to her. Kill her first */
      role: 'warder',
      drops: [{ id: 'bones', ch: 1, band: 'common' }, { id: 'gold_bar', everyHours: 0.74, ch: 0.519, band: 'common' }, { id: 'brannocks_tallow', everyHours: 3.08, ch: 0.125, band: 'uncommon' },
        { id: 'brannocks_hornbow', everyHours: 80, ch: 0.0048, band: 'rare' }],
      hp: 306, atk: 121, aim: 118, evasion: 66, def: 34, xp: 3264, gp: [45, 135], formula: true },
  },
  gpFit: { k: 0.7, why: 'Monsters here drop 30% less gold than the base formula and their loot sells for 30% less, like every hunting ground from the Glade on' },
  roster: {
    pit_rat: 'swarm',          // the common majority
    tanyard_flesher: 'swarm',  // the tanners, quick to the knife
    hide_slinger: 'glass',     // fragile, slings hard
    yard_bull: 'heavy',        // the tank: slow, thick
    mother_brannock: 'elite',  // the bruiser and the rare carrier
  },
  /* THE PARTS (src/data/imbuements.js's rule: one a body, its book value 2 gold a Level of its dropper, raw), and the bark the yards run on */
  items: {
    oak_bark: { n: 'Oak Bark', icon: '🪵', v: 30, raw: true },
    flesher_blade: { n: 'Flesher\'s Blade', icon: '🔪', v: 194, raw: true, part: true },
    pit_rat_tail: { n: 'Pit Rat Tail', icon: '🐀', v: 190, raw: true, part: true },
    lime_ball: { n: 'Lime Ball', icon: '⚪', v: 198, raw: true, part: true },
    nose_ring: { n: 'Nose Ring', icon: '⭕', v: 202, raw: true, part: true },
    brannocks_tallow: { n: 'Brannock\'s Tallow', icon: '🕯️', v: 212, raw: true, part: true },
    /* BRANNOCK'S HORNBOW (the designer, 2026-12-15): a named Emberforged bow with Bane: Elemental (+40%, core-model.js MAX_BANE_MULT, Brill's
       Crossbow's and Hobb's Crosscut's grammar), the bow's answer at the Lime Kilns, where the motes and the golems are Elementals and a
       plain bow has no mark. Its stats are the bow's at Emberforged (tools/gen-gear.mjs); never a Trait base (a named piece) */
    brannocks_hornbow: { n: 'Brannock\'s Hornbow', icon: '🏹', v: 13650, type: 'weapon', slot: 'weapon', weaponType: 'ranged', twoHanded: true, tier: 6, rarity: 'legendary',
      reqSkill: 'level', reqLv: 90, step: 5, bane: { class: 'elemental', mult: 1.4 }, effects: ['bane'] },
  },
  itemText: {
    oak_bark: 'Oak bark, stripped and dried. Tanners soak skins in it to make leather',
    flesher_blade: 'A curved knife with a handle at each end, for scraping animal skins clean',
    pit_rat_tail: 'A pit rat\'s tail, bald and stained brown with tan liquor',
    lime_ball: 'A ball of hard lime. The slingers dip them in the pits',
    nose_ring: 'A heavy iron ring pulled out of a bull\'s nose',
    brannocks_tallow: 'A bundle of tallow candles. Brannock takes her toll in them',
    brannocks_hornbow: 'Mother Brannock\'s bow, horn and sinew. Its arrows put out the kiln fires',
  },
  /* THE BAG (supplies.js BAG_GUIDE_BY_HUNT's shape): Krell's Hold's tier-4 bag */
  bagGuide: { tier: 4,
    melee: { heal: { id: 'cooked_lobster', qty: 100 } },
    ranged: { heal: { id: 'cooked_lobster', qty: 80 }, ammo: { id: 'iron_arrows', qty: 5100 } },
    magic: { heal: { id: 'cooked_lobster', qty: 100 }, mana: { id: 'carrot_juice', qty: 40 }, ammo: { id: 'chalked_fire_rune', qty: 650 } } },
  /* THE PACK'S TEST FACTS. bridge: the walk's narrowest row (the Ford's grid). dropRef: the reference group (a four). */
  /* valueToday is COMPUTED the Saltings' way, not a pre-conversion pin: the reference hour's expected coin (10,612 g/h) and commons (1,466) plus the
     gear-faucet's half of the coin, the most the hour's worn gear may sell for */
  checks: { bridge: [[22, 21], [23, 21], [24, 21], [25, 21], [26, 21], [27, 21], [28, 21], [29, 21], [30, 21], [31, 21], [32, 21], [33, 21], [34, 21], [35, 21], [36, 21]],
    dropRef: { roles: ['tank'], full: true }, valueToday: 17384 },
  map,
});
