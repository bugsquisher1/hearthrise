// src/data/grounds/the_icehouse/pack.js — THE ICEHOUSE, Levels 45-54, the Barrow March's third steel ground, downriver from Hask's Ford
// (the designer, 2026-12-15; /mnt/project-files/new-ground/next-grounds-2026-12-15.md section 2, the owner saw it the same day). Shape:
// src/data/grounds/shape.js. Made by `node tools/pack.mjs new`; the stat lines
// are the formula's (`node tools/pack.mjs propose the_icehouse --write`).
//
// WHY THIS GROUND. From the Ford (40) to the Pyre Field (70) four of five grounds lead with the hammer, and the mage seat never led a
// ground before Level 77 (NG-3.6). The Icehouse is the first where the mage leads. It sits between the Ford (40) and the Slake (50), five
// Levels from each (NG-2.1). Same steel tier as both, so it is fed by the Ford beside it (tests/bands.mjs BD-7). The Ford keeps its band.
//
// HOW IT PLAYS. The Ice Blocks are slow and many. The Sleet Sprites throw from behind them, the Ice Cutters slip round the side to the
// back row, and a Frozen Pikeman walks the front. Coldwell winds up a freezing breath on the whole four (the caster's Hex, its wind-up).
// THE STORY: Krell's men cut ice for his cellars from the river where Hask's soldiers died. That ice never melts, and it gets up and
// freezes anyone who comes near.
// WORLD RULE (NG-1.4): Hask's soldiers were never burned, so the water that held them holds something. The Ice Cutters died of the cold
// and were never burned either, so they walk.
// NAMING VOICE: an ice cutter's words (pond, block, saw, tongs, stack, cellar); a sentence a player reads is plain English.
//
// THE MAGE'S GROUND, WITH THE HAMMER'S HALF. Ice Blocks and Sleet Sprites are Elementals (magic 14 of 24 heads, 58%), the Ice Cutters,
// the Frozen Pikeman and Coldwell Undead (the hammer, 10). The sword is the most resisted axis, by the elementals, 14 of 24 (58%, under
// NG-3.5's 60%).
//
// THE LOOT. THE THIRD STEEL GROUND, SPLIT BY SLOT (NG-2.6): the Icehouse drops every armor slot in all three weights, the wand, the
// spellbook and the hammer (tests/hunt-core/drop-tables.mjs build-coverage). The Ford and the Slake keep their rows as they are. COLDWELL'S DAYBOOK, the game's first named spellbook, Bane:
// Undead, is the mage's chase for the Slake next on the road. CUTTER'S MITTS, named steel-tier leather gloves off the Ice Cutter with
// the caster-hunting rule fixed on them (traits.js fixedOn), the ranger's. Two new Traits home here (traits.js). Art: art/briefs/ground-the_icehouse.txt.
import { definePack, box } from '../shape.js';
import map from './grid.js';

const B = 'ice_block', C = 'ice_cutter', S = 'sleet_sprite', F = 'frozen_pikeman', W = 'coldwell';

export default definePack({
  id: 'the_icehouse',
  status: "open",
  sql: "1278-pack-the_icehouse.generated.sql",
  /* Weights are the pockets' head-count at density 4 (the first four of each box): 10 Ice Blocks, 6 Cutters, 4 Sprites, 3 Pikemen, Coldwell */
  hunt: {
    region: 'barrow_march',
    name: 'The Icehouse', theme: 'Krell\'s men cut ice from the river where Hask\'s soldiers died. That ice never melts, and it gets up and freezes anyone who comes near.',
    band: [45, 54],
    spawns: [{ monster: B, w: 10, rarity: 'common' }, { monster: C, w: 6, rarity: 'common' }, { monster: S, w: 4, rarity: 'uncommon' },
      { monster: F, w: 3, rarity: 'uncommon' }, { monster: W, w: 1, rarity: 'rare' }],
    family: 'Elemental', art: B, travelS: 0, pull: 4, respawnMs: 60000,
  },
  /* THE ROUTE: in off the river road to the Cutting Pond, through the Sawdust Yard, up the Ice Ramp past the plough, across the Stacking
     Floor, down the Long Cellar, and to the Ice House, where Coldwell keeps his book. */
  ground: {
    map: 'the_icehouse',
    start: [[1, 30], [1, 29], [2, 30], [1, 31]],
    pockets: [
      /* P0 the Cutting Pond: the blocks climb out of the saw lines */
      box([3, 25, 18, 37], [10, 31], [B, B], [C, S, B, C, B, F]),
      /* P1 the Sawdust Yard: the cutters' sheds, a pikeman in the yard */
      box([19, 25, 37, 35], [28, 30], [C, B], [B, F, B, S, C, B]),
      /* P2 the Ice Ramp: the blocks slide down past the plough */
      box([40, 23, 56, 37], [49, 29], [B, C], [S, B, C, B, F, S]),
      /* P3 the Stacking Floor: the stacks walk */
      box([22, 3, 38, 15], [29, 9], [F, B], [C, B, S, B, C, B]),
      /* P4 the Long Cellar: the sprites throw from the dark */
      box([40, 3, 57, 11], [48, 7], [C, S], [B, C, B, F, S, B]),
      /* P5 the Ice House: Coldwell and his book */
      box([6, 4, 20, 11], [15, 8], [W, F, B], [S, C, B, B, C]),
    ],
    route: [0, 1, 2, 3, 4, 5],
    respawnMs: 60000, pullDist: 1.5, groupFit: 'both',
    densityMax: [8, 8, 8, 8],
  },
  /* THE BODIES. Levels: the common body at the floor (45), the others +2, +4, +6 and +12 (NG-3.1). On the Danger scale the stat lines below
     are the formula's reference rows; what a four meets is the formula at its step. */
  monsters: {
    ice_block: {
      name: 'Ice Block', icon: '🧊', tier: 4, level: 45, cls: 'elemental', family: 'Elemental', speed: 2800,
      elements: { frost: 50, ember: -15 },
      /* the common majority: a cut block of river ice walking on stubby legs, straw stuck to it. Slow and many. The boots */
      role: 'swarm',
      drops: [{ id: 'magic_essence', everyHours: 0.0635, ch: 0.3, band: 'common' }, { id: 'ice_shard', everyHours: 0.2, ch: 0.0952, band: 'uncommon' },
        { id: 'steel_boots', everyHours: 2.7, ch: 0.00705, band: 'scarce' }, { id: 'boarhide_boots', everyHours: 2.7, ch: 0.00705, band: 'scarce' }, { id: 'scholar_boots', everyHours: 2.7, ch: 0.00705, band: 'scarce' },
        { id: 'steel_spirit_blades', everyHours: 2.7, ch: 0.00705, band: 'scarce' }],
      hp: 67, atk: 28, aim: 57, evasion: 19, def: 2, xp: 441, gp: [10, 29], formula: true },
    ice_cutter: {
      name: 'Ice Cutter', icon: '🪚', tier: 4, level: 47, cls: 'undead', family: 'Undead', speed: 4000,
      /* the stalker the hammer breaks: one of Krell's workmen who died of the cold on the pond, rimed white, a saw and tongs. He goes
         round to the back row. The helmets, and his own mitts */
      role: 'stalker',
      drops: [{ id: 'bone_chips', everyHours: 0.04, ch: 0.833, band: 'common' }, { id: 'willow_log', everyHours: 0.11, ch: 0.303, band: 'common' }, { id: 'cutters_tongs', everyHours: 0.25, ch: 0.133, band: 'uncommon' },
        { id: 'steel_helm', everyHours: 1.5, ch: 0.0222, band: 'scarce' }, { id: 'boarhide_helmet', everyHours: 1.5, ch: 0.0222, band: 'scarce' }, { id: 'scholar_helmet', everyHours: 1.5, ch: 0.0222, band: 'scarce' },
        { id: 'steel_scythe', everyHours: 1.5, ch: 0.0222, band: 'scarce' }, { id: 'cutters_mitts', everyHours: 25, ch: 0.00133, band: 'rare' }],
      hp: 70, atk: 29, aim: 59, evasion: 20, def: 2, xp: 469, gp: [10, 31], formula: true },
    sleet_sprite: {
      name: 'Sleet Sprite', icon: '❄️', tier: 4, level: 49, cls: 'elemental', family: 'Elemental', speed: 3400,
      elements: { frost: 50, ember: -15 },
      /* the glass: a hunched figure of packed grey snow with an icicle beard, throwing ice from behind the blocks. The wands and books */
      role: 'shooter',
      drops: [{ id: 'magic_essence', everyHours: 0.167, ch: 0.299, band: 'common' }, { id: 'sleet_ball', everyHours: 0.4, ch: 0.125, band: 'uncommon' },
        { id: 'willow_wand', everyHours: 1.03, ch: 0.0485, band: 'scarce' }, { id: 'willow_spellbook', everyHours: 10, ch: 0.005, band: 'rare' }],
      hp: 68, atk: 39, aim: 81, evasion: 21, def: 2, xp: 556, gp: [10, 30], formula: true },
    frozen_pikeman: {
      name: 'Frozen Pikeman', icon: '🗿', tier: 4, level: 51, cls: 'undead', family: 'Undead', speed: 2400,
      /* the tank: one of Hask's pikemen frozen inside a walking block of river ice, his pike out through the top. Slow and thick. The
         warhammer that breaks him out, the bodies and the legs */
      role: 'brute',
      drops: [{ id: 'bones', everyHours: 0.06, ch: 1, band: 'common' }, { id: 'iron_bar', everyHours: 0.27, ch: 0.247, band: 'common' }, { id: 'pikemans_tabard', everyHours: 0.5, ch: 0.133, band: 'uncommon' },
        { id: 'steel_warhammer', everyHours: 4.3, ch: 0.0155, band: 'scarce' },
        { id: 'steel_platebody', everyHours: 4.3, ch: 0.0155, band: 'scarce' }, { id: 'boarhide_body', everyHours: 4.3, ch: 0.0155, band: 'scarce' }, { id: 'scholar_body', everyHours: 4.3, ch: 0.0155, band: 'scarce' },
        { id: 'steel_platelegs', everyHours: 4.3, ch: 0.0155, band: 'scarce' }, { id: 'boarhide_pants', everyHours: 4.3, ch: 0.0155, band: 'scarce' }, { id: 'scholar_pants', everyHours: 4.3, ch: 0.0155, band: 'scarce' }],
      hp: 114, atk: 29, aim: 52, evasion: 33, def: 12, xp: 868, gp: [17, 50], formula: true },
    coldwell: {
      name: 'Coldwell', icon: '📓', tier: 4, level: 57, cls: 'undead', family: 'Undead', speed: 3000,
      /* THE BOSS: Krell's ice-house keeper, dead, rimed white in a heavy fur coat, a black book chained to his belt. THE CASTER (monster-
         roles.js; the scale only): he winds up a freezing breath on the whole four, and the four spreads out or takes it together. His key
         and, rarely, his daybook */
      role: 'caster',
      drops: [{ id: 'big_bones', ch: 1, band: 'common' }, { id: 'coal', everyHours: 0.8, ch: 0.5, band: 'common' }, { id: 'coldwell_key', everyHours: 3, ch: 0.133, band: 'uncommon' },
        { id: 'coldwells_daybook', everyHours: 100, ch: 0.004, band: 'rare' }],
      hp: 168, atk: 40, aim: 75, evasion: 39, def: 18, xp: 1398, gp: [25, 74], formula: true },
  },
  gpFit: { k: 0.7, why: 'Monsters here drop 30% less gold than the base formula and their loot sells for 30% less, like every hunting ground from the Glade on' },
  roster: {
    ice_block: 'swarm',        // the common majority, slow
    ice_cutter: 'swarm',       // the stalkers on the back row
    sleet_sprite: 'glass',     // fragile, throws hard
    frozen_pikeman: 'heavy',   // the tank: slow, thick
    coldwell: 'elite',         // the caster boss and the rare carrier
  },
  /* THE PARTS (src/data/imbuements.js's rule: one a body, its book value 2 gold a Level of its dropper, raw) */
  items: {
    ice_shard: { n: 'Ice Shard', icon: '🧊', v: 90, raw: true, part: true },
    cutters_tongs: { n: 'Cutter\'s Tongs', icon: '🔧', v: 94, raw: true, part: true },
    sleet_ball: { n: 'Sleet Ball', icon: '⚪', v: 98, raw: true, part: true },
    pikemans_tabard: { n: 'Frozen Tabard', icon: '🟥', v: 102, raw: true, part: true },
    coldwell_key: { n: 'Coldwell\'s Key', icon: '🗝️', v: 114, raw: true, part: true },
    /* COLDWELL'S DAYBOOK (the designer, 2026-12-15): the game's first named spellbook, the off-hand's, with Bane: Undead (+40%, core-model.js
       MAX_BANE_MULT; bane.js reads every worn slot) for the Slake next on the road, where the mage has no mark. Its stats are the steel
       spellbook's (tools/gen-gear.mjs); never a Trait base (a named piece) */
    coldwells_daybook: { n: 'Coldwell\'s Daybook', icon: '📓', v: 400, type: 'offhand', slot: 'shield', offhand: 'spellbook', discipline: 'destruction',
      tier: 3, rarity: 'rare', reqSkill: 'level', reqLv: 30, step: 2, bane: { class: 'undead', mult: 1.4 }, effects: ['bane'] },
    /* CUTTER'S MITTS (each second chase has a fixed rule): named steel-tier leather gloves off the Ice Cutter, the caster-hunting rule fixed on them at
       rank I (traits.js fixedOn, 28-named-pieces.md section 8) */
    cutters_mitts: { n: 'Cutter\'s Mitts', icon: '🧤', v: 290, type: 'armor', slot: 'gloves', armourClass: 'leather', tier: 3, rarity: 'rare',
      reqSkill: 'level', reqLv: 30, step: 2 },
  },
  itemText: {
    ice_shard: 'A clear wedge of river ice. It doesn\'t melt in your hand',
    cutters_tongs: 'An ice cutter\'s iron tongs, frozen half shut',
    sleet_ball: 'A packed ball of gray snow. It\'s always cold',
    pikemans_tabard: 'A scrap of red tabard cut out of the ice. Hask\'s mark is still on it',
    coldwell_key: 'The iron key to Krell\'s ice house, white with frost',
    coldwells_daybook: 'Coldwell\'s daybook, chained shut. He wrote down every block his men cut, and every man the ice took',
    cutters_mitts: 'Thick wool mitts with leather palms, worn smooth by the saw',
  },
  /* THE BAG (supplies.js BAG_GUIDE_BY_HUNT's shape): Hask's Ford's tier-4 bag, next door */
  bagGuide: { tier: 4,
    melee: { heal: { id: 'cooked_lobster', qty: 100 } },
    ranged: { heal: { id: 'cooked_lobster', qty: 80 }, ammo: { id: 'iron_arrows', qty: 5100 } },
    magic: { heal: { id: 'cooked_lobster', qty: 100 }, mana: { id: 'carrot_juice', qty: 40 }, ammo: { id: 'chalked_fire_rune', qty: 650 } } },
  /* THE PACK'S TEST FACTS. bridge: the walk's narrowest row (the Ford's grid). dropRef: the reference group (a four). */
  /* valueToday is COMPUTED the Saltings' way, not a pre-conversion pin: the reference hour's expected coin (6,624 g/h) and commons (1,196) plus the
     gear-faucet's half of the coin, the most the hour's worn gear may sell for */
  checks: { bridge: [[22, 21], [23, 21], [24, 21], [25, 21], [26, 21], [27, 21], [28, 21], [29, 21], [30, 21], [31, 21], [32, 21], [33, 21], [34, 21], [35, 21], [36, 21]],
    dropRef: { roles: ['tank'], full: true }, valueToday: 11132 },
  map,
});
