// src/data/grounds/cobalt_delvings/pack.js — COBALT DELVINGS, Levels 136-150, the second cobalt ground, between Wyvern Roost and the Catacombs
// (the designer, 2026-12-15; /mnt/project-files/new-ground/one-hunt-ladder.md: a new ground every 5-10 Levels, each paying at least 1.10x
// the one before, built and measured for the company's four). Shape: src/data/grounds/shape.js. Cut from Hobb's Fell by
// `node tools/pack.mjs new cobalt_delvings --like hobbs_fell --band 133,145`, moved to 136-148 by the rules review (cobalt at the reference Level, no hole at 146-149); the stat lines are the formula's
// (`node tools/pack.mjs propose cobalt_delvings --write`).
//
// WHY THIS GROUND. From Wyvern Roost (128) a four met nothing new until the Catacombs' Flooded Wing (150), and from the Hills to the
// Catacombs every body was a dragon or the dead. The Delvings are the sword's ground there: kobolds and the cave's growths.
//
// HOW IT PLAYS. At 136 the four climbs down from the Roost's crags into the old cobalt workings. At 148 the deepest level breaks into the
// Catacombs under Havora.
// THE STORY (the arc of record, read forward): the miners named the blue ore cobalt, after the kobolds they blamed when a seam went bad.
// The kobolds were real. When the wyverns drove the miners off the crags, Gaffer Nibb's crew moved into the workings and the blue caps
// grew on the old props. They dig toward the Catacombs, and nobody knows what for.
// NAMING VOICE: a mine's words (delving, gaffer, prop, tub, seam, lamp); a sentence a player reads is plain English. People and
// kobolds get one short name (Nibb).
//
// THE SWORD'S GROUND, WITH THE HAMMER'S HALF. The kobolds are Humanoid and the caps and creepers are Plants, weak to the sword, as Sallow
// Moss is the Mage's. The Cobalt Beetles (the rules review, 2026-12-15: a second seat on every ground) are Vermin, weak to the hammer: 19
// heads to 5.
//
// THE LOOT. THE COBALT BASE (gear-tiers.js: a home of the tier, with Wyvern Roost): every armor piece, weapon family's rung, codex and
// shield rolls here as a plain row (src/data/base-drops.js). Each body drops its own part (imbuements.js rule). NIBB'S PICKBLADE, a named
// cobalt sword with Bane: Undead, is the sword's answer in the Catacombs, where the dead stand. STAGED until its art lands
// (art/briefs/ground-cobalt_delvings.txt). The grid is the Ford's walk under the Delvings' names until the art lane draws the workings.
import { definePack, box } from '../shape.js';
import map from './grid.js';

const A = 'kobold_delver', F = 'cobalt_beetle', B = 'blue_cap', C = 'kobold_lamper', D = 'vein_creeper', E = 'gaffer_nibb';

export default definePack({
  id: 'cobalt_delvings',
  status: "open",
  sql: "1293-pack-cobalt_delvings.generated.sql",
  /* Weights are the pockets' head-count at density 4 (the first four of each box): 8 Delvers, 5 Beetles, 4 Blue Caps, 4 Lampers, 2 Creepers, Nibb */
  hunt: {
    region: 'morrow_hills', standingFor: 'last_ember',   // the Last Ember's (Venn wants the seams for the people who dig them); its First Flame partner is the Charwood (designed 2026-12-15, NG-1.7)
    name: 'Cobalt Delvings', theme: 'Kobolds took the cobalt mines back, and blue fungus grows on the old mine timbers.',
    band: [136, 150],   // 148 -> 150 (bands BD-7, 2026-12-15): the Roost now tops at 141, so the Delvings hand the cobalt tier to wolfram; at 150 the strong four wears wolfram
    spawns: [{ monster: A, w: 8, rarity: 'common' }, { monster: F, w: 5, rarity: 'common' }, { monster: B, w: 4, rarity: 'common' }, { monster: C, w: 4, rarity: 'uncommon' },
      { monster: D, w: 2, rarity: 'uncommon' }, { monster: E, w: 1, rarity: 'rare' }],
    family: 'Humanoid', art: A, travelS: 0, pull: 4, respawnMs: 60000,
  },
  /* THE ROUTE: in at the Adit, down the Tram Line, through the Prop Hall, into the Cap Garden, along the Seam Face, and to Nibb's Shrine at the bottom of the workings. */
  ground: {
    map: 'cobalt_delvings',
    start: [[1, 30], [1, 29], [2, 30], [1, 31]],
    pockets: [
      /* P0 the Adit: the delvers at the mine mouth */
      box([3, 25, 18, 37], [10, 31], [A, A], [F, B, C, A, F, A]),
      /* P1 the Tram Line: the caps grow along the rails */
      box([19, 25, 37, 35], [28, 30], [B, A], [F, A, C, B, A, F]),
      /* P2 the Prop Hall: the lampers on the plank walks above */
      box([40, 23, 56, 37], [49, 29], [C, A], [D, F, A, C, B, A]),
      /* P3 the Cap Garden: one creeper drags the old props (two killed the best four's bow on Steady, 12-targets C-3) */
      box([22, 3, 38, 15], [29, 9], [D, A], [F, B, F, C, A, B]),
      /* P4 the Seam Face: the lampers light the face for the diggers */
      box([40, 3, 57, 11], [48, 7], [C, C], [A, B, A, F, C, B]),
      /* P5 Nibb's Shrine: the old gaffer, at the bottom of the workings */
      box([6, 4, 20, 11], [15, 8], [E, A, C], [F, B, A, B, C]),
    ],
    route: [0, 1, 2, 3, 4, 5],
    respawnMs: 60000, pullDist: 1.5, groupFit: 'both',
    densityMax: [8, 8, 8, 8],
  },
  /* THE BODIES. Levels: the common body at the floor (136), the others +2, +4, +6 and +11. On the Danger scale the stat lines below
     are the formula's reference rows; what a four meets is the formula at its step. The cobalt base drops on the ground's own rows. */
  monsters: {
    kobold_delver: {
      name: 'Kobold Delver', icon: '⛏️', tier: 6, level: 136, cls: 'humanoid', family: 'Humanoid', speed: 3400,
      /* the common majority: a blue-gray kobold miner with a candle stub on his cap and a short pick */
      role: 'swarm',
      drops: [{ id: 'bones', everyHours: 0.03, ch: 0.8, band: 'common' }, { id: 'iron_ore', everyHours: 0.0833, ch: 0.288, band: 'common' }, { id: 'candle_cap', everyHours: 0.2, ch: 0.12, band: 'uncommon' }],
      hp: 195, atk: 128, aim: 128, evasion: 47, def: 5, xp: 1998, gp: [29, 86], formula: true },
    cobalt_beetle: {
      name: 'Cobalt Beetle', icon: '🪲', tier: 6, level: 137, cls: 'vermin', family: 'Vermin', speed: 4400,
      /* the swarm the hammer breaks: a beetle as long as a man's arm with a shell of blue ore. It eats the seams, and the kobolds follow it */
      role: 'stalker',
      drops: [{ id: 'bone_chips', everyHours: 0.04, ch: 1, band: 'common' }, { id: 'iron_ore', everyHours: 0.167, ch: 0.255, band: 'common' }, { id: 'beetle_shell', everyHours: 0.417, ch: 0.102, band: 'uncommon' }],
      hp: 197, atk: 129, aim: 129, evasion: 48, def: 5, xp: 2024, gp: [29, 87], formula: true },
    blue_cap: {
      name: 'Blue Cap', icon: '🍄', tier: 6, level: 138, cls: 'plant', family: 'Plant', speed: 4400,
      /* the swarm that runs: a glowing blue toadstool on root legs, spores at its gills */
      role: 'stalker',
      drops: [{ id: 'pithwood', everyHours: 0.04, ch: 1, band: 'common' }, { id: 'magic_essence', everyHours: 0.133, ch: 0.289, band: 'common' }, { id: 'spore_sac', everyHours: 0.333, ch: 0.115, band: 'uncommon' }],
      hp: 198, atk: 130, aim: 129, evasion: 48, def: 6, xp: 2041, gp: [29, 87], formula: true },
    kobold_lamper: {
      name: 'Kobold Lamper', icon: '🏮', tier: 6, level: 140, cls: 'humanoid', family: 'Humanoid', speed: 3400,
      /* the glass: a kobold with a hooded lamp on a pole, throwing burning oil. Goes down fast once reached */
      role: 'shooter',
      drops: [{ id: 'bones', everyHours: 0.08, ch: 0.48, band: 'common' }, { id: 'coal', everyHours: 0.133, ch: 0.289, band: 'common' }, { id: 'lamp_oil_flask', everyHours: 0.4, ch: 0.096, band: 'uncommon' }],
      hp: 189, atk: 171, aim: 178, evasion: 48, def: 6, xp: 2351, gp: [28, 83], formula: true },
    vein_creeper: {
      name: 'Vein Creeper', icon: '🌿', tier: 6, level: 142, cls: 'plant', family: 'Plant', speed: 2400,
      /* the tank: pale roots and blue fungus grown round a mine prop, dragging it. Slow and thick */
      role: 'brute',
      drops: [{ id: 'pithwood', everyHours: 0.06, ch: 1, band: 'common' }, { id: 'iron_ore', everyHours: 0.445, ch: 0.431, band: 'common' }, { id: 'prop_root', everyHours: 1.67, ch: 0.115, band: 'uncommon' }],
      hp: 306, atk: 126, aim: 112, evasion: 73, def: 34, xp: 3509, gp: [45, 135], formula: true },
    gaffer_nibb: {
      name: 'Gaffer Nibb', icon: '🪓', tier: 6, level: 147, cls: 'humanoid', family: 'Humanoid', speed: 3000,
      /* the warder and the rare carrier: the old kobold foreman, as big as a man, in a cobalt-studded helmet. His crew
         rallies to him. Kill him first */
      role: 'warder',
      drops: [{ id: 'bones', ch: 1, band: 'common' }, { id: 'gold_ore', everyHours: 0.8, ch: 0.48, band: 'common' }, { id: 'nibbs_ore', everyHours: 3.33, ch: 0.115, band: 'uncommon' },
        { id: 'nibbs_pickblade', everyHours: 96, ch: 0.004, band: 'rare' }],
      hp: 422, atk: 162, aim: 154, evasion: 83, def: 47, xp: 5130, gp: [62, 186], formula: true },
  },
  gpFit: { k: 0.7, why: 'Monsters here drop 30% less gold than the base formula and their loot sells for 30% less, like every hunting ground from the Glade on' },
  roster: {
    kobold_delver: 'swarm',  // the common majority
    cobalt_beetle: 'swarm',  // the ore eaters, quick
    blue_cap: 'swarm',       // the caps, many and quick
    kobold_lamper: 'glass',  // fragile, throws hard
    vein_creeper: 'heavy',   // the tank: slow, thick
    gaffer_nibb: 'elite',    // the bruiser and the rare carrier
  },
  /* THE PARTS (src/data/imbuements.js's rule: one a body, its book value 2 gold a Level of its dropper, raw) */
  items: {
    candle_cap: { n: 'Candle Cap', icon: '🕯️', v: 272, raw: true, part: true },
    beetle_shell: { n: 'Blue Beetle Shell', icon: '🪲', v: 274, raw: true, part: true },
    spore_sac: { n: 'Spore Sac', icon: '🫧', v: 276, raw: true, part: true },
    lamp_oil_flask: { n: 'Lamp Oil Flask', icon: '🧴', v: 280, raw: true, part: true },
    prop_root: { n: 'Prop Root', icon: '🪵', v: 284, raw: true, part: true },
    nibbs_ore: { n: 'Nibb\'s Ore', icon: '🔷', v: 294, raw: true, part: true },
    /* NIBB'S PICKBLADE (the designer, 2026-12-15): a named cobalt sword with Bane: Undead (+40%, core-model.js MAX_BANE_MULT), the sword's
       answer in the Catacombs, where the dead stand and a plain sword has no mark. Its stats are the sword's at cobalt (tools/gen-gear.mjs);
       never a Trait base (a named piece) */
    nibbs_pickblade: { n: 'Nibb\'s Pickblade', icon: '🗡️', v: 39000, type: 'weapon', slot: 'weapon', weaponType: 'sword', tier: 8, rarity: 'mythic',
      reqSkill: 'level', reqLv: 130, step: 7, bane: { class: 'undead', mult: 1.4 }, effects: ['bane'] },
  },
  itemText: {
    candle_cap: 'A kobold\'s leather cap with a candle stub stuck on top',
    beetle_shell: 'A beetle\'s wing case, blue with the ore it ate',
    spore_sac: 'A soft sac of blue spores. Do not squeeze it',
    lamp_oil_flask: 'A flask of lamp oil. The lampers throw them lit',
    prop_root: 'A pale root that grew through a mine prop',
    nibbs_ore: 'A lump of blue cobalt ore. Nibb keeps the best for himself',
    nibbs_pickblade: 'Gaffer Nibb\'s blade, cut from a saw. It goes through bone like a seam of soft ore',
  },
  /* THE BAG (supplies.js BAG_GUIDE_BY_HUNT's shape): Wyvern Roost's tier-4 bag */
  bagGuide: { tier: 4,
    melee: { heal: { id: 'cooked_lobster', qty: 320 } },
    ranged: { heal: { id: 'cooked_lobster', qty: 75 }, ammo: { id: 'iron_arrows', qty: 5100 } },
    magic: { heal: { id: 'cooked_lobster', qty: 10 }, mana: { id: 'carrot_juice', qty: 40 }, ammo: { id: 'chalked_ice_rune', qty: 650 } } },
  /* THE PACK'S TEST FACTS. bridge: the walk's narrowest row (the Ford's grid). dropRef: the reference group (a four). */
  /* valueToday is COMPUTED the Saltings' way, not a pre-conversion pin: the reference hour's expected coin (17,001 g/h) and commons (2,191) plus the
     gear-faucet's half of the coin, the most the hour's worn gear may sell for */
  checks: { bridge: [[22, 21], [23, 21], [24, 21], [25, 21], [26, 21], [27, 21], [28, 21], [29, 21], [30, 21], [31, 21], [32, 21], [33, 21], [34, 21], [35, 21], [36, 21]],
    dropRef: { roles: ['tank'], full: true }, valueToday: 27693 },
  map,
});
