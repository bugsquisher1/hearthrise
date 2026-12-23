// src/data/grounds/sallow_moss/pack.js — SALLOW MOSS, Levels 118-127, the second Dawnsteel ground, between the Ox Road and Wyvern Roost
// (the designer, 2026-12-15; /mnt/project-files/new-ground/one-hunt-ladder.md: a new ground every 5-10 Levels, each paying at least 1.10x
// the one before, built and measured for the company's four). Shape: src/data/grounds/shape.js. Cut from Hobb's Fell by
// `node tools/pack.mjs new sallow_moss --like hobbs_fell --band 118,127`; the stat lines are the formula's
// (`node tools/pack.mjs propose sallow_moss --write`).
//
// WHY THIS GROUND. From the Ox Road (112) a four met nothing new until Wyvern Roost (128). Sallow Moss is the Mage's ground at the March's north edge:
// elementals in opposed pairs and demons, the first demons on the ladder.
//
// HOW IT PLAYS. At 118 the four leaves the Ox Road onto the high swamp. At 127 the bog gives out on
// the crags under Wyvern Roost.
// THE STORY (the owner's call, 2026-12-15: one or two plain sentences with a clear threat): after Krell's Hold fell, his soldiers dumped
// their dead in this swamp. Old Sallow, a rotting bog spirit, grew out of them, and he drags travelers under.
// NAMING VOICE: plain swamp words (bog, moss, marsh, hag); a sentence a player reads is plain English.
//
// THE MAGE'S GROUND, WITH THE HAMMER'S HALF. The marsh lights and the peat brutes are Elementals with opposed elements (a light is cold
// and breaks to fire, a brute is wet peat and cracks in frost), and the imps, the hag and Sallow are Demons: weak to magic. The Bog
// Soldiers, Krell's dumped dead (the rules review, 2026-12-15: a second seat on every ground), are Undead and weak to the hammer: 19 heads
// to 5. The Moss Hag casts from range, so a melee seat has work.
//
// THE LOOT. THE DAWNSTEEL BASE (gear-tiers.js: a home of the tier, with the Ox Road): every armor piece, weapon family's rung, codex and
// shield rolls here as a plain row (src/data/base-drops.js). Each body drops its own part (imbuements.js rule). SALLOW'S LANTERN, a named
// Dawnsteel staff with Bane: Dragon, is the healer's answer at Wyvern Roost: no named healer staff dropped anywhere before it.
// STAGED until its art lands (art/briefs/ground-sallow_moss.txt). The grid is the Ford's walk under the Moss's names until the art
// lane draws the bog.
import { definePack, box } from '../shape.js';
import map from './grid.js';

const TI = 'turf_imp', BS = 'bog_soldier', ML = 'marsh_light', MH = 'moss_hag', PB = 'peat_brute', OS = 'old_sallow';

export default definePack({
  id: 'sallow_moss',
  status: "open",
  sql: "1292-pack-sallow_moss.generated.sql",
  /* Weights are the pockets' head-count at density 4 (the first four of each box): 8 Imps, 5 Bog Soldiers, 4 Lights, 4 Hags, 2 Brutes, Sallow */
  hunt: {
    region: 'barrow_march',   // Krell's dead fill it and his Hold is the March's, so it pays no side (faction-ground-balance FG-EVEN: the Hills open the Delvings and the Charwood, one a side)
    name: 'Sallow Moss', theme: 'Krell\'s soldiers dumped their dead in this swamp. Old Sallow grew out of them, and he drags travelers under.',
    band: [118, 127],
    spawns: [{ monster: TI, w: 8, rarity: 'common' }, { monster: BS, w: 5, rarity: 'common' }, { monster: ML, w: 4, rarity: 'common' }, { monster: MH, w: 4, rarity: 'uncommon' },
      { monster: PB, w: 2, rarity: 'uncommon' }, { monster: OS, w: 1, rarity: 'rare' }],
    family: 'Demon', art: TI, travelS: 0, pull: 4, respawnMs: 60000,
  },
  /* THE ROUTE: up the Turf Track, along the Cuttings, past the Black Water, over the Cotton Flats to the Turf Stacks, and to the Drowned
     Stone where Sallow stands. */
  ground: {
    map: 'sallow_moss',
    start: [[1, 30], [1, 29], [2, 30], [1, 31]],
    pockets: [
      /* P0 the Turf Track: the imps sit in the cut bricks by the track, and the drowned soldiers stand up out of the ditch */
      box([3, 25, 18, 37], [10, 31], [TI, TI], [BS, ML, MH, TI, BS, TI]),
      /* P1 the Cuttings: the cold lights over the cut walls */
      box([19, 25, 37, 35], [28, 30], [ML, TI], [BS, TI, MH, ML, TI, BS]),
      /* P2 the Black Water: the hags at the pools' edge */
      box([40, 23, 56, 37], [49, 29], [MH, TI], [PB, BS, TI, MH, ML, TI]),
      /* P3 the Cotton Flats: the peat gets up and walks */
      box([22, 3, 38, 15], [29, 9], [PB, TI], [BS, ML, PB, MH, TI, ML]),
      /* P4 the Turf Stacks: the hags on the stacks */
      box([40, 3, 57, 11], [48, 7], [MH, MH], [TI, ML, TI, BS, MH, ML]),
      /* P5 the Drowned Stone: Old Sallow, at the heart of the moss */
      box([6, 4, 20, 11], [15, 8], [OS, TI, MH], [BS, ML, TI, ML, MH]),
    ],
    route: [0, 1, 2, 3, 4, 5],
    respawnMs: 60000, pullDist: 1.5, groupFit: 'both',
    densityMax: [8, 8, 8, 8],
  },
  /* THE BODIES. Levels: the Imp at the floor (118), the others +2, +4, +6 and +11. On the Danger scale the stat lines below are the
     formula's reference rows; what a four meets is the formula at its step. An Elemental states its own element profile (monster-classes.js:
     elementPerMonster), so the two are opposed. The Dawnsteel base drops on the ground's own rows. */
  monsters: {
    turf_imp: {
      name: 'Turf Imp', icon: '👺', tier: 6, level: 118, cls: 'demon', family: 'Demon', speed: 3400,
      /* the common majority: a squat demon made of a peat brick, moss on its back and two ember eyes */
      role: 'swarm',
      drops: [{ id: 'bones', everyHours: 0.03, ch: 0.73, band: 'common' }, { id: 'coal', everyHours: 0.0833, ch: 0.263, band: 'common' }, { id: 'peat_brick', everyHours: 0.2, ch: 0.109, band: 'uncommon' }],
      hp: 170, atk: 113, aim: 114, evasion: 43, def: 5, xp: 1646, gp: [25, 75], formula: true },
    bog_soldier: {
      name: 'Bog Soldier', icon: '🪖', tier: 6, level: 119, cls: 'undead', family: 'Undead', speed: 3400,
      /* the swarm the hammer breaks: one of Krell's soldiers, dumped in the swamp after the Hold fell, black with bog water and still in
         his rusted helmet. The undead half of the ground */
      role: 'swarm',
      drops: [{ id: 'bones', everyHours: 0.04, ch: 1, band: 'common' }, { id: 'grave_dust', everyHours: 0.167, ch: 0.262, band: 'common' }, { id: 'soldiers_badge', everyHours: 0.417, ch: 0.105, band: 'uncommon' }],
      hp: 172, atk: 114, aim: 114, evasion: 44, def: 5, xp: 1671, gp: [25, 76], formula: true },
    marsh_light: {
      name: 'Marsh Light', icon: '✨', tier: 6, level: 120, cls: 'elemental', family: 'Elemental', speed: 4400,
      elements: { frost: 50, ember: -15 },
      /* the swarm that runs: a floating cold flame that leads cutters off the track. Fire breaks it */
      role: 'stalker',
      drops: [{ id: 'magic_essence', everyHours: 0.04, ch: 1, band: 'common' }, { id: 'wisp_glass', everyHours: 0.333, ch: 0.105, band: 'uncommon' }],
      hp: 173, atk: 115, aim: 115, evasion: 44, def: 5, xp: 1686, gp: [25, 77], formula: true },
    moss_hag: {
      name: 'Moss Hag', icon: '🧙', tier: 6, level: 122, cls: 'demon', family: 'Demon', speed: 3400,
      /* the glass: a bent demon of wet moss and cotton grass, a cutting spade for a staff. She casts from the stacks */
      role: 'shooter',
      drops: [{ id: 'bones', everyHours: 0.08, ch: 0.438, band: 'common' }, { id: 'magic_essence', everyHours: 0.133, ch: 0.263, band: 'common' }, { id: 'hag_spade_head', everyHours: 0.4, ch: 0.0876, band: 'uncommon' }],
      hp: 165, atk: 151, aim: 159, evasion: 44, def: 5, xp: 1943, gp: [24, 73], formula: true },
    peat_brute: {
      name: 'Peat Brute', icon: '🟫', tier: 6, level: 124, cls: 'elemental', family: 'Elemental', speed: 2400,
      elements: { ember: 50, frost: -15 },
      /* the tank: a great slab of wet peat walking, bog oak roots for arms. Fire won't take; frost cracks it */
      role: 'brute',
      drops: [{ id: 'magic_essence', everyHours: 0.06, ch: 1, band: 'common' }, { id: 'bog_oak_root', everyHours: 1.11, ch: 0.105, band: 'uncommon' }],
      hp: 268, atk: 111, aim: 101, evasion: 67, def: 30, xp: 2911, gp: [39, 119], formula: true },
    old_sallow: {
      name: 'Old Sallow', icon: '🦌', tier: 6, level: 129, cls: 'demon', family: 'Demon', speed: 3000,
      /* the warder and the rare carrier: the bog's master, black peat and red moss with antlers of bog oak, a marsh light caught in a
         lantern at his belt. The moss rallies to him. Kill him first */
      role: 'warder',
      drops: [{ id: 'bones', ch: 1, band: 'common' }, { id: 'grave_dust', everyHours: 0.8, ch: 0.438, band: 'common' }, { id: 'sallows_cotton', everyHours: 3.33, ch: 0.105, band: 'uncommon' },
        { id: 'sallows_lantern', everyHours: 84, ch: 0.00417, band: 'rare' }],
      hp: 371, atk: 144, aim: 139, evasion: 77, def: 41, xp: 4280, gp: [55, 163], formula: true },
  },
  gpFit: { k: 0.7, why: 'Monsters here drop 30% less gold than the base formula and their loot sells for 30% less, like every hunting ground from the Glade on' },
  roster: {
    turf_imp: 'swarm',      // the common majority
    bog_soldier: 'swarm',   // Krell's drowned dead
    marsh_light: 'swarm',   // the lights, many and quick
    moss_hag: 'glass',      // fragile, casts hard
    peat_brute: 'heavy',    // the tank: slow, thick
    old_sallow: 'elite',    // the bruiser and the rare carrier
  },
  /* THE PARTS (src/data/imbuements.js's rule: one a body, its book value 2 gold a Level of its dropper, raw) */
  items: {
    peat_brick: { n: 'Peat Brick', icon: '🟫', v: 236, raw: true, part: true },
    soldiers_badge: { n: 'Soldier\'s Badge', icon: '🎖️', v: 238, raw: true, part: true },
    wisp_glass: { n: 'Wisp Glass', icon: '🫙', v: 240, raw: true, part: true },
    hag_spade_head: { n: 'Hag\'s Spade Head', icon: '🪏', v: 244, raw: true, part: true },
    bog_oak_root: { n: 'Bog Oak Root', icon: '🪵', v: 248, raw: true, part: true },
    sallows_cotton: { n: 'Sallow\'s Cotton', icon: '☁️', v: 258, raw: true, part: true },
    /* SALLOW'S LANTERN (the designer, 2026-12-15): a named Dawnsteel staff (the healer's) with Bane: Dragon (+40%, core-model.js
       MAX_BANE_MULT), the healer's answer at Wyvern Roost. No named healer staff dropped anywhere before it. Its stats are the staff's at
       Dawnsteel (tools/gen-gear.mjs); never a Trait base (a named piece) */
    sallows_lantern: { n: 'Sallow\'s Lantern', icon: '🏮', v: 36000, type: 'weapon', slot: 'weapon', weaponType: 'magic', discipline: 'restoration', twoHanded: true, tier: 7, rarity: 'mythic',
      reqSkill: 'level', reqLv: 110, step: 6, bane: { class: 'dragon', mult: 1.4 }, effects: ['bane'] },
  },
  itemText: {
    peat_brick: 'A block of dried bog with two scorch marks where the eyes were',
    soldiers_badge: 'A tin badge of Krell\'s company, green with bog water',
    wisp_glass: 'A glass with a cold green light still in it',
    hag_spade_head: 'The iron head of a digging spade, worn to a crescent',
    bog_oak_root: 'A root of bog oak, black and hard as iron',
    sallows_cotton: 'A tuft of white swamp grass off Old Sallow\'s back',
    sallows_lantern: 'Old Sallow\'s lantern on a bog oak pole. The light in it does not like wyverns',
  },
  /* THE BAG (supplies.js BAG_GUIDE_BY_HUNT's shape): the Ox Road's tier-4 bag */
  bagGuide: { tier: 4,
    melee: { heal: { id: 'cooked_lobster', qty: 155 } },
    ranged: { heal: { id: 'cooked_lobster', qty: 15 }, ammo: { id: 'iron_arrows', qty: 5100 } },
    magic: { heal: { id: 'cooked_lobster', qty: 10 }, mana: { id: 'carrot_juice', qty: 40 }, ammo: { id: 'chalked_fire_rune', qty: 650 } } },
  /* THE PACK'S TEST FACTS. bridge: the walk's narrowest row (the Ford's grid). dropRef: the reference group (a four). */
  /* valueToday is COMPUTED the Saltings' way, not a pre-conversion pin: the reference hour's expected coin (12,801 g/h) and commons (1,973) plus the
     gear-faucet's half of the coin, the most the hour's worn gear may sell for */
  checks: { bridge: [[22, 21], [23, 21], [24, 21], [25, 21], [26, 21], [27, 21], [28, 21], [29, 21], [30, 21], [31, 21], [32, 21], [33, 21], [34, 21], [35, 21], [36, 21]],
    dropRef: { roles: ['tank'], full: true }, valueToday: 21175 },
  map,
});
