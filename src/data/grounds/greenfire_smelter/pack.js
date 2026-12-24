// src/data/grounds/greenfire_smelter/pack.js — THE GREENFIRE SMELTER, Levels 36-46, the second choice beside Coppercap Warrens (the designer,
// 2026-12-23). Shape: src/data/grounds/shape.js. Cut by `node tools/pack.mjs new greenfire_smelter --like quickthorn_maze --band 36,46`; the stat
// lines are the formula's (`node tools/pack.mjs propose greenfire_smelter --write`).
//
// WHY THIS GROUND (NG-0.2). From 36 to 39, after Bellstone Cut and before Hask's Ford, the Warrens were the only place to hunt. This one is out in the
// open: a goblin smelting yard round a pool of slag that glows green. It is the first ground the wand leads (the Warrens' lead is the sword, the Ford's
// the hammer), and the first where wands and staves drop about hourly at steel: the Warrens give one from the Chief alone, at 36 hours a hero.
// It is a PAIR with the Warrens, not a step past them, as Quickthorn Maze is with the Glade, so it pays what the Warrens pay.
//
// HOW IT PLAYS. The Crucibles wind up a throw of molten copper at whoever stands in front of them, so stun them or step out of it. The Coalers throw
// coal at the back row while the Slaglings pile onto the front, and a Turncoat keeps all of them going: kill him first. The Old Furnace is last.
// THE STORY: Chief Coppercap's goblins dig the copper in the Warrens and wash it at the Glade. This is where they melt it down. A burning copper fire is
// green, which is true of real copper. Goblins can't smelt, so a few turncoats out of Wickstead showed them how, and Krell's army buys the bars. They
// burn anything that will burn, and some of the slag got up and walked. So did the first furnace they built.
// WORLD RULE: copper worked wrong wakes up (the Lime Kilns' motes and golems are the same thing in lime).
// ROAD IN, ROAD OUT: over the hill from Coppercap Warrens, and down to Hask's Ford, where the bars cross the river.
// NAMING VOICE: a foundry's words (slag, crucible, coaler, furnace); a sentence a player reads is plain English.
//
// THE WAND'S GROUND, AND A JOB FOR THE SWORD. Elementals 14 of 24 heads (58%, the wand; frost cracks them), Goblins 6 (25%, the sword), Turncoats 3 (the
// bow), the Old Furnace 1 (the hammer). The sword is the most resisted axis, by the elementals, at 58% (under NG-3.5's 60%).
//
// THE LOOT (src/data/loot-bands.js). STEEL, SPLIT WITH THE WARRENS AND THE FORD (NG-2.6): every armor slot in all three weights, and the caster's half
// of the weapons (wand, staff, spellbook) with the longbow. THE GREENFIRE WAND, Bane: Undead, is the wand's answer at the Ford and the first named wand
// past Wickstead. THE SMELTER'S RING, off the Turncoats, is a ring that always carries one of the ground's own Traits (traits.js fixedOn). Five Traits of its own (traits.js).
import { definePack, box } from '../shape.js';
import map from './grid.js';

const S = 'slagling', G = 'goblin_coaler', T = 'turncoat_smelter', C = 'crucible', F = 'the_old_furnace';

export default definePack({
  id: 'greenfire_smelter',
  status: "open",
  sql: "1901-pack-greenfire_smelter.generated.sql",
  /* Weights are the pockets' head-count at density 4 (the first four of each box): 10 Slaglings, 6 Coalers, 4 Crucibles, 3 Turncoats, the Old Furnace */
  hunt: {
    region: 'greenhaven',
    name: 'Greenfire Smelter', theme: 'The goblins melt their copper down here, and burning copper turns the fires green. Some of the slag got up and walked.',
    band: [36, 46],
    spawns: [{ monster: S, w: 10, rarity: 'common' }, { monster: G, w: 6, rarity: 'uncommon' }, { monster: C, w: 4, rarity: 'uncommon' },
      { monster: T, w: 3, rarity: 'uncommon' }, { monster: F, w: 1, rarity: 'rare' }],
    family: 'Elemental', art: S, travelS: 0, pull: 4, respawnMs: 60000,
  },
  /* THE ROUTE: in by the Coal Yard, up past the Ore Sheds to Furnace Row, round the Casting Floor, down the Slag Tip, and back under the pool to the pit. */
  ground: {
    map: 'greenfire_smelter',
    start: [[1, 31], [1, 30], [2, 31], [1, 32]],
    pockets: [
      /* P0 the Coal Yard: goblins hauling coal in from the road */
      box([3, 26, 17, 36], [10, 31], [G, G], [S, S, G, S, G, S]),
      /* P1 the Ore Sheds: the ore off the Warrens' carts */
      box([3, 5, 17, 17], [10, 11], [G, S], [S, G, S, C, S, G]),
      /* P2 Furnace Row: the furnace that still works */
      box([21, 3, 38, 13], [29, 8], [C, T], [S, S, G, S, C, S]),
      /* P3 the Casting Floor: where the bars are poured for Krell's army */
      box([43, 3, 57, 15], [50, 9], [T, C], [G, S, S, G, S, G]),
      /* P4 the Slag Tip: where they threw it away */
      box([43, 23, 57, 36], [50, 30], [S, S], [S, C, S, S, C, S]),
      /* P5 the Pit: the first furnace they built stood here */
      box([22, 27, 38, 37], [30, 32], [F, T], [C, G, S, G, S, S]),
    ],
    route: [0, 1, 2, 3, 4, 5],
    respawnMs: 60000, pullDist: 1.5, groupFit: 'both',
    densityMax: [8, 8, 8, 8],
  },
  /* THE BODIES. Levels: the Slagling at the floor (36), the others +2, +4, +6 and +11. The stat lines are the formula's reference rows. */
  monsters: {
    slagling: {
      name: 'Slagling', icon: '🟢', tier: 3, level: 36, cls: 'elemental', family: 'Elemental', speed: 3400,
      elements: { ember: 50, frost: -15 },
      /* the common body: a lump of slag that rolled off the tip and grew legs. The boots, and the wands */
      role: 'swarm',
      drops: [{ id: 'magic_essence', everyHours: 0.0408, ch: 0.38, band: 'common' }, { id: 'slag_glass', everyHours: 0.1786, ch: 0.0868, band: 'uncommon' },
        { id: 'willow_wand', everyHours: 0.736, ch: 0.0211, band: 'scarce' },
        { id: 'steel_boots', everyHours: 0.734, ch: 0.0211, band: 'scarce' }, { id: 'boarhide_boots', everyHours: 0.734, ch: 0.0211, band: 'scarce' }, { id: 'scholar_boots', everyHours: 0.734, ch: 0.0211, band: 'scarce' }],
      hp: 55, atk: 24, aim: 52, evasion: 17, def: 1, xp: 331, gp: [8, 24], formula: true },
    goblin_coaler: {
      name: 'Goblin Coaler', icon: '👺', tier: 3, level: 38, cls: 'humanoid', family: 'Humanoid', speed: 3600,
      /* the glass: he throws the hot coal he is meant to be carrying. The helmets, and a stolen longbow */
      role: 'shooter',
      drops: [{ id: 'coal', everyHours: 0.066, ch: 0.434, band: 'common' }, { id: 'bones', everyHours: 0.0527, ch: 0.543, band: 'common' }, { id: 'coalers_scarf', everyHours: 0.3297, ch: 0.0868, band: 'uncommon' },
        { id: 'willow_longbow', everyHours: 1.36, ch: 0.021, band: 'scarce' },
        { id: 'steel_helm', everyHours: 1.36, ch: 0.021, band: 'scarce' }, { id: 'boarhide_helmet', everyHours: 1.36, ch: 0.021, band: 'scarce' }, { id: 'scholar_helmet', everyHours: 1.36, ch: 0.021, band: 'scarce' }],
      hp: 54, atk: 32, aim: 72, evasion: 18, def: 2, xp: 399, gp: [8, 24], formula: true },
    turncoat_smelter: {
      name: 'Turncoat Smelter', icon: '🔥', tier: 3, level: 40, cls: 'human', family: 'Human', speed: 3000,
      /* the warder: a Wickstead smith who sold the goblins his trade. The rest of the yard works while he stands. The bodies, the javelins he forged, and the Smelter's Ring */
      role: 'warder',
      drops: [{ id: 'coal', everyHours: 0.2286, ch: 0.543, band: 'common' }, { id: 'bones', everyHours: 0.2286, ch: 0.543, band: 'common' }, { id: 'smelters_tongs', everyHours: 1.14, ch: 0.109, band: 'uncommon' },
        { id: 'steel_platebody', everyHours: 5.85, ch: 0.0212, band: 'scarce' }, { id: 'boarhide_body', everyHours: 5.85, ch: 0.0212, band: 'scarce' }, { id: 'scholar_body', everyHours: 5.85, ch: 0.0212, band: 'scarce' },
        { id: 'steel_javelin', everyHours: 5.85, ch: 0.0212, band: 'scarce' }, { id: 'smelters_ring', everyHours: 61.2, ch: 0.00203, band: 'rare' }],
      hp: 90, atk: 24, aim: 46, evasion: 27, def: 10, xp: 622, gp: [13, 40], formula: true },
    crucible: {
      name: 'Crucible', icon: '🫕', tier: 3, level: 42, cls: 'elemental', family: 'Elemental', speed: 2800,
      elements: { ember: 50, frost: -15 },
      spells: ['smelter_slag_toss'],
      /* the caster: a pot of molten copper on three legs, and it throws what is in it. The legs, the staff and the spellbook */
      role: 'caster',
      drops: [{ id: 'magic_essence', everyHours: 0.0816, ch: 0.651, band: 'common' }, { id: 'copper_ore', everyHours: 0.098, ch: 0.542, band: 'common' }, { id: 'crucible_handle', everyHours: 0.49, ch: 0.108, band: 'uncommon' },
        { id: 'willow_staff', everyHours: 1.68, ch: 0.0316, band: 'scarce' },
        { id: 'steel_platelegs', everyHours: 1.68, ch: 0.0316, band: 'scarce' }, { id: 'boarhide_pants', everyHours: 1.68, ch: 0.0316, band: 'scarce' }, { id: 'scholar_pants', everyHours: 1.68, ch: 0.0316, band: 'scarce' },
        { id: 'willow_spellbook', everyHours: 20.8, ch: 0.00256, band: 'rare' }],
      hp: 95, atk: 25, aim: 47, evasion: 28, def: 10, xp: 669, gp: [14, 42], formula: true },
    the_old_furnace: {
      name: 'The Old Furnace', icon: '🏭', tier: 3, level: 47, cls: 'construct', family: 'Construct', speed: 2600,
      spells: ['smelter_slag_rain'],
      /* the brute and the rare carrier: the first furnace the goblins built, all copper, still lit. It climbed out of its pit */
      role: 'brute',
      drops: [{ id: 'magic_essence', ch: 1, band: 'common' }, { id: 'coal', everyHours: 0.4286, ch: 0.868, band: 'common' }, { id: 'furnace_hinge', everyHours: 2.86, ch: 0.13, band: 'uncommon' },
        { id: 'steel_gauntlets', everyHours: 77, ch: 0.00483, band: 'rare' }, { id: 'boarhide_gloves', everyHours: 77, ch: 0.00483, band: 'rare' }, { id: 'scholar_gloves', everyHours: 77, ch: 0.00483, band: 'rare' },
        { id: 'steel_belt', everyHours: 77, ch: 0.00483, band: 'rare' }, { id: 'boarhide_belt', everyHours: 77, ch: 0.00483, band: 'rare' }, { id: 'scholar_belt', everyHours: 77, ch: 0.00483, band: 'rare' },
        { id: 'greenfire_wand', everyHours: 60.4, ch: 0.00616, band: 'rare' }],
      hp: 140, atk: 34, aim: 66, evasion: 34, def: 15, xp: 1078, gp: [21, 61], formula: true },
  },
  gpFit: { k: 0.7, why: 'Monsters here drop 30% less gold than the base formula and their loot sells for 30% less, like every hunting ground from the Glade on' },
  roster: {
    slagling: 'swarm',          // the common body, slow and many
    goblin_coaler: 'glass',     // fragile, throws hard
    turncoat_smelter: 'heavy',  // he keeps the rest going
    crucible: 'heavy',          // the caster: slow, thick
    the_old_furnace: 'elite',   // the bruiser and the rare carrier
  },
  /* THE PARTS (src/data/imbuements.js's rule: one a body, its book value 2 gold a Level of its dropper, raw) */
  /* the ground's own rows, with the Chief's numbers and names (tools/pack.mjs: a pack's monster casts only its own pack's rows, so a change to
     the Warrens' Chief never moves the Smelter). The Crucible throws its molten copper; the Old Furnace's slag comes down on the whole party */
  spells: {
    smelter_slag_toss: { n: 'Slag Toss', shape: 'cone', len: 4, range: 1, windupMs: 1800, cdMs: 14000, hitPm: 1200, element: 'ember' },
    smelter_slag_rain: { n: 'Slag Rain', shape: 'group', range: 6, windupMs: 2000, cdMs: 20000, hitPm: 400, element: 'ember' },
  },
  items: {
    slag_glass: { n: 'Slag Glass', icon: '🟢', v: 72, raw: true, part: true },
    coalers_scarf: { n: 'Coaler\'s Scarf', icon: '🧣', v: 76, raw: true, part: true },
    smelters_tongs: { n: 'Smelter\'s Tongs', icon: '🗜️', v: 80, raw: true, part: true },
    crucible_handle: { n: 'Crucible Handle', icon: '⭕', v: 84, raw: true, part: true },
    furnace_hinge: { n: 'Furnace Hinge', icon: '🚪', v: 94, raw: true, part: true },
    /* THE GREENFIRE WAND: a named steel wand with Bane: Undead (+40%, core-model.js MAX_BANE_MULT, the Bramble Blade's grammar), the wand's answer at
       Hask's Ford, whose dead are weak to the hammer. Its stats are the wand's at steel (tools/gen-gear.mjs); never a Trait base */
    greenfire_wand: { n: 'Greenfire Wand', icon: '🪄', v: 450, type: 'weapon', slot: 'weapon', weaponType: 'magic', discipline: 'destruction', tier: 3, rarity: 'rare',
      reqSkill: 'level', reqLv: 30, step: 2, bane: { class: 'undead', mult: 1.4 }, effects: ['bane'] },
    /* THE SMELTER'S RING: a named steel ring that always carries one Trait (traits.js fixedOn), as the Cutter's Mitts carry their own rule */
    smelters_ring: { n: 'Smelter\'s Ring', icon: '💍', v: 1000, type: 'jewelry', slot: 'ring', tier: 3, rarity: 'rare', reqSkill: 'level', reqLv: 30, step: 2 },
  },
  itemText: {
    slag_glass: 'A lump of slag off a Slagling, melted smooth. It glows green in the dark',
    coalers_scarf: 'A red wool scarf, stiff with soot. Goblin Coalers tie them over their mouths',
    smelters_tongs: 'Iron tongs, still green at the tip. The turncoats brought them from the forge in Wickstead',
    crucible_handle: 'A copper ring, thick as a thumb. Two goblins used to carry the pot by it',
    furnace_hinge: 'A hinge off the Old Furnace\'s door. Verdigris has eaten the pins',
    greenfire_wand: 'A coal from the Old Furnace set in the head of a wand. It hasn\'t gone out',
    smelters_ring: 'Slag glass set in iron. A smelter wears it on the hammer hand',
  },
  /* THE BAG: the Warrens' tier-3 bag */
  bagGuide: { tier: 3,
    melee: { heal: { id: 'cooked_lobster', qty: 80 } },
    ranged: { heal: { id: 'cooked_lobster', qty: 100 }, ammo: { id: 'iron_arrows', qty: 5100 } },
    magic: { heal: { id: 'cooked_lobster', qty: 100 }, mana: { id: 'carrot_juice', qty: 45 }, ammo: { id: 'chalked_ice_rune', qty: 650 } } },
  checks: { dropRef: { roles: ['tank', 'ranger', 'mage', 'healer'], full: true }, valueToday: 8854 },
  map,
});
