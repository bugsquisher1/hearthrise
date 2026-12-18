// src/data/grounds/gallowgate/pack.js — GALLOWGATE, Levels 157-168, the second wolfram ground, between the Catacombs' Flooded Wing and Bone Wing
// (the designer, 2026-12-15; /mnt/project-files/new-ground/one-hunt-ladder.md: a new ground every 5-10 Levels, each paying at least 1.10x
// the one before, built and measured for the company's four). Shape: src/data/grounds/shape.js. Cut from Hobb's Fell by
// `node tools/pack.mjs new gallowgate --like hobbs_fell --band 152,163`, moved to 157-168 by the rules review (wolfram at the reference Level); the stat lines are the formula's
// (`node tools/pack.mjs propose gallowgate --write`).
//
// WHY THIS GROUND. From the Flooded Wing (150) to the Bone Wing (165) a four met nothing new, and both wings are the dead. Gallowgate is
// the bow's ground there, living people and the crows on the gibbets, with no undead.
//
// HOW IT PLAYS. At 157 the four comes up out of the Flooded Wing's shafts into Havora's old hanging field outside the north gate. At 168
// it goes back down the body-takers' shaft into the Bone Wing.
// THE STORY (the arc of record, read forward): the Keepers would not take the hanged into the Catacombs, so they were buried at the
// crossroads under the gibbets. Now body-takers dig them up and sell them down the shafts, and Hangman Crale, the last hangman Havora
// had, runs the trade.
// NAMING VOICE: a gallows field's words (gibbet, body-taker, drop, halter, shroud); a sentence a player reads is plain English.
// People get one short name (Crale).
//
// THE BOW'S GROUND, WITH THE HAMMER'S HALF. The body-takers and Crale are Human and the ox is a Mammal, weak to the bow, as the Delvings
// are the sword's. The Gibbet Crows are Vermin, weak to the hammer: 19 heads to 5. No dogs (the owner, 2026-12-15): the crows took the
// Gallows Dog's place.
//
// THE LOOT. THE WOLFRAM BASE (gear-tiers.js: a home of the tier, with the Catacomb wings): every armor piece, weapon family's rung, codex
// and shield rolls here as a plain row (src/data/base-drops.js). Each body drops its own part (imbuements.js rule). CRALE'S DROP, a named
// wolfram crossbow with Bane: Undead, is the bow's answer in the Bone Wing. STAGED until its art lands (art/briefs/ground-gallowgate.txt).
// The grid is the Ford's walk under Gallowgate's names until the art lane draws the crossroads.
import { definePack, box } from '../shape.js';
import map from './grid.js';

const A = 'body_taker', B = 'gibbet_crow', C = 'resurrection_woman', D = 'gravedigger_ox', E = 'hangman_crale';

export default definePack({
  id: 'gallowgate',
  status: "open",
  sql: "1295-pack-gallowgate.generated.sql",
  /* Weights are the pockets' head-count at density 4 (the first four of each box): 13 Body-takers, 4 Crows, 4 Resurrection Women, 2 Oxen, Crale */
  hunt: {
    region: 'greenhaven',
    name: 'Gallowgate', theme: 'Body-takers dig up the hanged outside Havora\'s north gate and sell them down the Catacombs\' shafts.',
    band: [157, 168],
    spawns: [{ monster: A, w: 13, rarity: 'common' }, { monster: B, w: 4, rarity: 'common' }, { monster: C, w: 4, rarity: 'uncommon' },
      { monster: D, w: 2, rarity: 'uncommon' }, { monster: E, w: 1, rarity: 'rare' }],
    family: 'Human', art: A, travelS: 0, pull: 4, respawnMs: 60000,
  },
  /* THE ROUTE: up out of the Shaft Head, along the Grave Rows, past the Kennels, round the Body Carts, over the Gibbet Mound, and to the Hangman's Crossroads. */
  ground: {
    map: 'gallowgate',
    start: [[1, 30], [1, 29], [2, 30], [1, 31]],
    pockets: [
      /* P0 the Shaft Head: the body-takers bring the dead to the shaft */
      box([3, 25, 18, 37], [10, 31], [A, A], [B, A, C, A, B, A]),
      /* P1 the Grave Rows: the dogs find the graves */
      box([19, 25, 37, 35], [28, 30], [B, A], [A, B, A, C, B, A]),
      /* P2 the Kennels: the resurrection women watch from the wall */
      box([40, 23, 56, 37], [49, 29], [C, A], [D, A, C, A, B, A]),
      /* P3 the Body Carts: the oxen pull the carts to the shaft */
      box([22, 3, 38, 15], [29, 9], [D, A], [A, B, D, C, A, B]),
      /* P4 the Gibbet Mound: the resurrection women on the mound */
      box([40, 3, 57, 11], [48, 7], [C, C], [A, A, B, A, C, B]),
      /* P5 the Hangman's Crossroads: Crale, under the last gibbet */
      box([6, 4, 20, 11], [15, 8], [E, A, C], [A, B, A, B, C]),
    ],
    route: [0, 1, 2, 3, 4, 5],
    respawnMs: 60000, pullDist: 1.5, groupFit: 'both',
    densityMax: [8, 8, 8, 8],
  },
  /* THE BODIES. Levels: the common body at the floor (157), the others +2, +4, +6 and +11. On the Danger scale the stat lines below
     are the formula's reference rows; what a four meets is the formula at its step. The wolfram base drops on the ground's own rows. */
  monsters: {
    body_taker: {
      name: 'Body-Taker', icon: '⚰️', tier: 6, level: 157, cls: 'human', family: 'Human', speed: 3400,
      /* the common majority: a gaunt man in a long oilskin coat, a scarf over his face and a short spade */
      role: 'swarm',
      drops: [{ id: 'bones', everyHours: 0.03, ch: 0.539, band: 'common' }, { id: 'grave_dust', everyHours: 0.0539, ch: 0.3, band: 'common' }, { id: 'oilskin_scarf', everyHours: 0.2, ch: 0.0808, band: 'uncommon' }],
      hp: 225, atk: 146, aim: 143, evasion: 52, def: 6, xp: 2442, gp: [33, 99], formula: true },
    gibbet_crow: {
      name: 'Gibbet Crow', icon: '🐦‍⬛', tier: 6, level: 159, cls: 'vermin', family: 'Vermin', speed: 4400,
      /* the swarm that runs: the big black crows that sit on the gibbets and go for the eyes. The hammer's half of the ground */
      role: 'stalker',
      drops: [{ id: 'bone_chips', everyHours: 0.04, ch: 0.741, band: 'common' }, { id: 'grave_dust', everyHours: 0.0988, ch: 0.3, band: 'common' }, { id: 'gibbet_feather', everyHours: 0.25, ch: 0.119, band: 'uncommon' }],
      hp: 228, atk: 148, aim: 144, evasion: 52, def: 6, xp: 2487, gp: [34, 100], formula: true },
    resurrection_woman: {
      name: 'Resurrection Woman', icon: '🏹', tier: 6, level: 161, cls: 'human', family: 'Human', speed: 3400,
      /* the glass: a lookout with a crossbow, on the wall over the graves. Goes down fast once reached */
      role: 'shooter',
      drops: [{ id: 'bones', everyHours: 0.08, ch: 0.444, band: 'common' }, { id: 'gold_ore', everyHours: 0.118, ch: 0.301, band: 'common' }, { id: 'crossbow_bolt_bundle', everyHours: 0.4, ch: 0.0889, band: 'uncommon' }],
      hp: 216, atk: 194, aim: 198, evasion: 52, def: 6, xp: 2841, gp: [32, 95], formula: true },
    gravedigger_ox: {
      name: 'Gravedigger Ox', icon: '🐂', tier: 6, level: 163, cls: 'mammal', family: 'Mammal', speed: 2400,
      /* the tank: a great black ox that pulls the body carts. Slow and thick */
      role: 'brute',
      drops: [{ id: 'big_bones', everyHours: 0.06, ch: 1, band: 'common' }, { id: 'grave_dust', everyHours: 0.395, ch: 0.3, band: 'common' }, { id: 'ox_yoke_pin', everyHours: 0.987, ch: 0.12, band: 'uncommon' }],
      hp: 350, atk: 142, aim: 125, evasion: 79, def: 39, xp: 4241, gp: [51, 155], formula: true },
    hangman_crale: {
      name: 'Hangman Crale', icon: '🪢', tier: 6, level: 168, cls: 'human', family: 'Human', speed: 3000,
      /* the warder and the rare carrier: the last hangman of Havora, in a black leather hood, a coil of rope on his shoulder.
         His people rally to him. Kill him first */
      role: 'warder',
      drops: [{ id: 'bones', ch: 1, band: 'common' }, { id: 'gold_bar', everyHours: 0.712, ch: 0.499, band: 'common' }, { id: 'crales_noose', everyHours: 2.97, ch: 0.12, band: 'uncommon' },
        { id: 'crales_drop', everyHours: 70, ch: 0.00508, band: 'rare' }],
      hp: 481, atk: 183, aim: 170, evasion: 90, def: 54, xp: 6168, gp: [71, 212], formula: true },
  },
  gpFit: { k: 0.7, why: 'Monsters here drop 30% less gold than the base formula and their loot sells for 30% less, like every hunting ground from the Glade on' },
  roster: {
    body_taker: 'swarm',          // the common majority
    gibbet_crow: 'swarm',         // the crows, many and quick
    resurrection_woman: 'glass',  // fragile, shoots hard
    gravedigger_ox: 'heavy',      // the tank: slow, thick
    hangman_crale: 'elite',       // the bruiser and the rare carrier
  },
  /* THE PARTS (src/data/imbuements.js's rule: one a body, its book value 2 gold a Level of its dropper, raw) */
  items: {
    oilskin_scarf: { n: 'Oilskin Scarf', icon: '🧣', v: 314, raw: true, part: true },
    gibbet_feather: { n: 'Gibbet Feather', icon: '🪶', v: 318, raw: true, part: true },
    crossbow_bolt_bundle: { n: 'Bundle of Bolts', icon: '🏹', v: 322, raw: true, part: true },
    ox_yoke_pin: { n: 'Ox Yoke Pin', icon: '📌', v: 326, raw: true, part: true },
    crales_noose: { n: 'Crale\'s Noose', icon: '➰', v: 336, raw: true, part: true },
    /* CRALE'S DROP (the designer, 2026-12-15): a named wolfram crossbow with Bane: Undead (+40%, core-model.js MAX_BANE_MULT, Brill's
       Crossbow's grammar), the bow's answer in the Bone Wing. Its stats are the crossbow's at wolfram (tools/gen-gear.mjs); never a Trait
       base (a named piece) */
    crales_drop: { n: 'Crale\'s Drop', icon: '🏹', v: 42200, type: 'weapon', slot: 'weapon', weaponType: 'ranged', tier: 9, rarity: 'mythic',
      reqSkill: 'level', reqLv: 150, step: 8, bane: { class: 'undead', mult: 1.4 }, effects: ['bane'] },
  },
  itemText: {
    oilskin_scarf: 'A body-taker\'s oilskin scarf. It smells of the grave',
    gibbet_feather: 'A long, oily black feather off a gibbet crow',
    crossbow_bolt_bundle: 'A bundle of crossbow bolts tied with grave twine',
    ox_yoke_pin: 'A worn iron pin out of a body cart\'s yoke',
    crales_noose: 'A hangman\'s noose. Crale tied it himself',
    crales_drop: 'Hangman Crale\'s crossbow. The dead it puts down stay down',
  },
  /* THE BAG (supplies.js BAG_GUIDE_BY_HUNT's shape): Wyvern Roost's tier-4 bag */
  bagGuide: { tier: 4,
    melee: { heal: { id: 'cooked_lobster', qty: 320 } },
    ranged: { heal: { id: 'cooked_lobster', qty: 75 }, ammo: { id: 'iron_arrows', qty: 5100 } },
    magic: { heal: { id: 'cooked_lobster', qty: 10 }, mana: { id: 'carrot_juice', qty: 40 }, ammo: { id: 'chalked_fire_rune', qty: 650 } } },
  /* THE PACK'S TEST FACTS. bridge: the walk's narrowest row (the Ford's grid). dropRef: the reference group (a four). */
  /* valueToday is COMPUTED the Saltings' way, not a pre-conversion pin: the reference hour's expected coin (16,518 g/h) and commons (2,401) plus the
     gear-faucet's half of the coin, the most the hour's worn gear may sell for */
  checks: { bridge: [[22, 21], [23, 21], [24, 21], [25, 21], [26, 21], [27, 21], [28, 21], [29, 21], [30, 21], [31, 21], [32, 21], [33, 21], [34, 21], [35, 21], [36, 21]],
    dropRef: { roles: ['tank'], full: true }, valueToday: 27178 },
  map,
});
