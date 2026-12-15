// src/data/grounds/hobbs_fell/pack.js — HOBB'S FELL, Levels 62-70, the mithril weapon ground between the Muster Barrows and the Pyre
// Field (the designer, 2026-12-14; /mnt/project-files/new-ground/one-hunt-ladder.md: a new ground every 5-10 Levels, each paying at
// least 1.10x the one before, built and measured for the company's four). Shape: src/data/grounds/shape.js. Cut from Bellstone Cut by
// `node tools/pack.mjs new hobbs_fell --like bellstone_cut --band 62,73` (re-cut 62-70); the stat lines are the formula's
// (`node tools/pack.mjs propose hobbs_fell --write`).
//
// WHY THIS GROUND. From Level 40 to 85 the March was four grounds of undead soldiers led by a pikeman (the Ford, the Slake, the Muster
// Barrows, the Pyre Field), all of them weak to the hammer, and a four entered a new ground at 55 and then not until 70. The Fell
// fills that gap with living enemies in a place that looks like none of them: a pine slope, stumps, sawdust and log stacks.
//
// HOW IT PLAYS. At 62 the four leaves the barrows by the skid road into the pines on the March's high edge. Hill ogres cut timber
// here for Lord Krell's pyres, with their hogs and the pitch pines that walk when the sap runs. At 70 the four follows the wood
// carts down to the Pyre Field, where the timber goes.
// THE STORY (the arc of record, read forward): there were too many of Hask's dead to bury, so Krell's priests burn them on the Pyre
// Field, and a pyre eats a forest. Krell pays Hobb, a hill ogre, in salt to fell the pines above the barrows. Hobb's crew cut by day
// and roll the logs down the flume to the carts. Where they tapped the pines for pitch, the trees got up and walked. Hobb doesn't
// care, as long as they keep to the stacks.
// NAMING VOICE: a timber camp's working words for names (feller, bucker, skid, flume, stack, pitch, crosscut); a sentence a player
// reads is plain English. People get one short name (Hobb).
//
// THE SWORD'S GROUND. The ogres and Hobb are Humanoid and the pines are Plants, both weak to swords, as the Ford is the hammer's and
// Bellstone Cut the bow's. The Camp Boars (Mammal) give the bow a job, so no four is shut out.
//
// THE LOOT (src/data/loot-bands.js). THE MITHRIL WEAPON GROUND: every mithril weapon family's rung and the mithril shield about
// hourly, the helmets and boots in all three weights about every 1.5 h, gloves and belts as Rares. The Muster Barrows keep the bodies
// and legs hourly, so the two mithril grounds split mithril the way the Slake and the Ford split steel. Each body drops its own part
// (imbuements.js rule). HOBB'S CROSSCUT, a named mithril sword with Bane: Undead, is the sword's answer at the Pyre Field, as Brill's
// Crossbow is the bow's at the Ford. Hobb's Rares also carry the Warlord's Necklace, which no ground dropped.
// TRAIT HOMES (traits.js; the list is its header): one from the Ox Road on the necklace (the crew starts at first light) and one from
// Krell's Hold on the shield (the camp's stockade), two seats (melee and tank). The Ox Road keeps two seats, Krell's Hold two.
// STAGED until its art lands (the pine-slope tileset, the flume and the sawpit, four new bodies: art/briefs/ground-hobbs_fell.txt).
// The grid is the Ford's walk under the Fell's names until the art lane draws the slope.
import { definePack, box } from '../shape.js';
import map from './grid.js';

const BK = 'ogre_bucker', PP = 'pitch_pine', FH = 'camp_boar', HU = 'ogre_hurler', HB = 'foreman_hobb';

export default definePack({
  id: 'hobbs_fell',
  status: 'staged',
  sql: null,
  /* Weights are the pockets' head-count at density 4 (the first four of each box): 12 Buckers, 5 Boars, 4 Hurlers, 2 Pines, Hobb */
  hunt: {
    region: 'barrow_march',
    name: 'Hobb\'s Fell', theme: 'Hill ogres cut pine here for Lord Krell\'s pyres, and the trees they tapped for pitch walk.',
    band: [62, 70],
    spawns: [{ monster: BK, w: 12, rarity: 'common' }, { monster: FH, w: 5, rarity: 'common' }, { monster: HU, w: 4, rarity: 'uncommon' },
      { monster: PP, w: 2, rarity: 'uncommon' }, { monster: HB, w: 1, rarity: 'rare' }],
    family: 'Humanoid', art: BK, travelS: 0, pull: 4, respawnMs: 60000,
  },
  /* THE ROUTE: up the Skid Road to the Sawpit, east along the Flume, over to the Pitch Kilns where the tapped pines stand, up to the
     Stacks where the hurlers work, and back west to Hobb's Bunkhouse at the top of the slope. */
  ground: {
    map: 'hobbs_fell',
    start: [[1, 30], [1, 29], [2, 30], [1, 31]],
    pockets: [
      /* P0 the Skid Road: the buckers cut the logs to length where the road comes in */
      box([3, 25, 18, 37], [10, 31], [BK, BK], [FH, BK, HU, BK, FH, BK]),
      /* P1 the Sawpit: the long saw over the pit, and the hogs that root in the sawdust */
      box([19, 25, 37, 35], [28, 30], [FH, BK], [BK, FH, BK, HU, FH, BK]),
      /* P2 the Flume: the log chute down to the carts */
      box([40, 23, 56, 37], [49, 29], [HU, BK], [PP, BK, HU, BK, FH, BK]),
      /* P3 the Pitch Kilns: the tapped pines walk out of the smoke */
      box([22, 3, 38, 15], [29, 9], [PP, BK], [BK, FH, PP, HU, BK, FH]),
      /* P4 the Stacks: the hurlers throw split logs down off the stacks */
      box([40, 3, 57, 11], [48, 7], [HU, HU], [BK, FH, BK, BK, HU, FH]),
      /* P5 Hobb's Bunkhouse: the foreman, at the top of the slope */
      box([6, 4, 20, 11], [15, 8], [HB, BK, HU], [BK, FH, BK, FH, HU]),
    ],
    route: [0, 1, 2, 3, 4, 5],
    respawnMs: 60000, pullDist: 1.5, groupFit: 'both',
    densityMax: [8, 8, 8, 8],
  },
  /* THE BODIES. Levels: the Bucker at the floor (62), as the Cut's Deserter and the Ford's Pikeman stand, the others +2, +4, +6 and +11.
     On the Danger scale the stat lines below are the formula's reference rows; what a four meets is the formula at its step. */
  monsters: {
    ogre_bucker: {
      name: 'Ogre Bucker', icon: '🪓', tier: 4, level: 62, cls: 'humanoid', family: 'Humanoid', speed: 3400,
      /* the common majority: a young hill ogre with a felling axe who cuts the logs to length. The axes and swords, and the shield */
      role: 'swarm',
      drops: [{ id: 'big_bones', everyHours: 0.03, ch: 0.601, band: 'common' }, { id: 'buckers_wedge', everyHours: 0.2, ch: 0.0902, band: 'uncommon' },
        { id: 'mithril_hatchets', everyHours: 1, ch: 0.018, band: 'scarce' }, { id: 'mithril_sword', everyHours: 1, ch: 0.018, band: 'scarce' }, { id: 'mithril_faced_shield', everyHours: 1, ch: 0.018, band: 'scarce' },
        { id: 'mithril_helm', everyHours: 1.5, ch: 0.012, band: 'scarce' }, { id: 'snakeskin_helmet', everyHours: 1.5, ch: 0.012, band: 'scarce' }, { id: 'warlock_helmet', everyHours: 1.5, ch: 0.012, band: 'scarce' }],
      hp: 91, atk: 36, aim: 69, evasion: 24, def: 2, xp: 681, gp: [13, 41], formula: true },
    pitch_pine: {
      name: 'Pitch Pine', icon: '🌲', tier: 4, level: 64, cls: 'plant', family: 'Plant', speed: 2400,
      /* the tank: a pine the crew tapped for pitch, which got up and walked. Slow and thick, and the pitch burns. The staves, wands and books */
      role: 'brute',
      drops: [{ id: 'pithwood', everyHours: 0.06, ch: 1, band: 'common' }, { id: 'pitch_knot', everyHours: 0.5, ch: 0.264, band: 'uncommon' },
        { id: 'maple_staff', everyHours: 1, ch: 0.132, band: 'scarce' }, { id: 'maple_wand', everyHours: 1, ch: 0.132, band: 'scarce' }, { id: 'maple_spellbook', everyHours: 1, ch: 0.132, band: 'scarce' }],
      hp: 141, atk: 35, aim: 60, evasion: 37, def: 15, xp: 1176, gp: [21, 62], formula: true },
    camp_boar: {
      name: 'Camp Boar', icon: '🐗', tier: 4, level: 66, cls: 'mammal', family: 'Mammal', speed: 4400,
      /* the swarm that runs: the ogres' half-wild camp hogs, quick enough to run down a kiter (no dogs, the owner 2026-12-15: the Fell Hound
         is gone). The boots, trampled off whoever came up the road */
      role: 'stalker',
      drops: [{ id: 'bones', everyHours: 0.04, ch: 1, band: 'common' }, { id: 'camp_boar_tusk', everyHours: 0.25, ch: 0.132, band: 'uncommon' },
        { id: 'mithril_boots', everyHours: 1.5, ch: 0.022, band: 'scarce' }, { id: 'snakeskin_boots', everyHours: 1.5, ch: 0.022, band: 'scarce' }, { id: 'warlock_boots', everyHours: 1.5, ch: 0.022, band: 'scarce' }],
      hp: 97, atk: 38, aim: 73, evasion: 26, def: 3, xp: 744, gp: [14, 43], formula: true },
    ogre_hurler: {
      name: 'Ogre Hurler', icon: '🪵', tier: 4, level: 68, cls: 'humanoid', family: 'Humanoid', speed: 3400,
      /* the glass: throws split logs down off the stacks and goes down fast once reached. The bows, crossbows and warhammer */
      role: 'shooter',
      drops: [{ id: 'big_bones', everyHours: 0.08, ch: 0.496, band: 'common' }, { id: 'hurlers_splinter', everyHours: 0.4, ch: 0.0992, band: 'uncommon' },
        { id: 'maple_bow', everyHours: 1, ch: 0.0397, band: 'scarce' }, { id: 'maple_crossbow', everyHours: 1, ch: 0.0397, band: 'scarce' }, { id: 'mithril_warhammer', everyHours: 1, ch: 0.0397, band: 'scarce' }],
      hp: 93, atk: 50, aim: 102, evasion: 27, def: 3, xp: 867, gp: [14, 41], formula: true },
    foreman_hobb: {
      name: 'Hobb', icon: '🪚', tier: 5, level: 73, cls: 'humanoid', family: 'Humanoid', speed: 3000,
      /* the warder and the rare carrier: the old ogre who runs the camp for Krell's salt. His crew rallies to him. Kill him first.
         The gloves and belts, the Warlord's Necklace he wears, and his own crosscut saw */
      role: 'warder',
      drops: [{ id: 'big_bones', ch: 1, band: 'common' }, { id: 'hobbs_salt', everyHours: 2, ch: 0.198, band: 'uncommon' },
        { id: 'mithril_gauntlets', everyHours: 20, ch: 0.0198, band: 'rare' }, { id: 'snakeskin_gloves', everyHours: 20, ch: 0.0198, band: 'rare' }, { id: 'warlock_gloves', everyHours: 20, ch: 0.0198, band: 'rare' },
        { id: 'mithril_belt', everyHours: 20, ch: 0.0198, band: 'rare' }, { id: 'snakeskin_belt', everyHours: 20, ch: 0.0198, band: 'rare' }, { id: 'warlock_belt', everyHours: 20, ch: 0.0198, band: 'rare' },
        { id: 'hobbs_crosscut', everyHours: 15, ch: 0.0264, band: 'rare' },
        { id: 'warlords_torc', everyHours: 20, ch: 0.0198, band: 'rare' }],
      hp: 213, atk: 65, aim: 89, evasion: 49, def: 23, xp: 1957, gp: [31, 94], formula: true },
  },
  gpFit: { k: 0.7, why: 'Monsters here drop 30% less gold than the base formula and their loot sells for 30% less, like every hunting ground from the Glade on' },
  roster: {
    ogre_bucker: 'swarm',     // the common majority
    camp_boar: 'swarm',       // the hogs, many and quick
    ogre_hurler: 'glass',     // fragile, throws hard
    pitch_pine: 'heavy',      // the tank: slow, thick
    foreman_hobb: 'elite',    // the bruiser and the rare carrier
  },
  /* THE PARTS (src/data/imbuements.js's rule: one a body, its book value 2 gold a Level of its dropper, raw) */
  items: {
    buckers_wedge: { n: 'Bucker\'s Wedge', icon: '🪓', v: 124, raw: true, part: true },
    pitch_knot: { n: 'Pitch Knot', icon: '🟤', v: 128, raw: true, part: true },
    camp_boar_tusk: { n: 'Camp Boar Tusk', icon: '🦷', v: 132, raw: true, part: true },
    hurlers_splinter: { n: 'Hurler\'s Splinter', icon: '🪵', v: 136, raw: true, part: true },
    hobbs_salt: { n: 'Hobb\'s Salt', icon: '🧂', v: 146, raw: true, part: true },
    /* HOBB'S CROSSCUT (the designer, 2026-12-14): a named mithril sword with Bane: Undead (+40%, core-model.js MAX_BANE_MULT, the Bramble
       Blade's and Brill's Crossbow's grammar), the sword's answer at the Pyre Field, where every body but the wolves is Undead and a plain
       sword has no mark. Its stats are the sword's at mithril (tools/gen-gear.mjs); never a Trait base (a named piece) */
    hobbs_crosscut: { n: 'Hobb\'s Crosscut', icon: '🗡️', v: 1500, type: 'weapon', slot: 'weapon', weaponType: 'sword', tier: 4, rarity: 'epic',
      reqSkill: 'level', reqLv: 50, step: 3, bane: { class: 'undead', mult: 1.4 }, effects: ['bane'] },
  },
  itemText: {
    buckers_wedge: 'An iron splitting wedge, worn flat on top from an ogre\'s hammer',
    pitch_knot: 'A knot of pine soaked through with pitch. It burns for an hour',
    camp_boar_tusk: 'A yellow tusk off one of Hobb\'s camp hogs',
    hurlers_splinter: 'A long splinter of split pine. The Ogre Hurlers throw whole logs of it',
    hobbs_salt: 'A bag of the salt Lord Krell pays Hobb in. Hobb counts every grain',
    hobbs_crosscut: 'Hobb\'s saw, cut down to a sword. The dead on the Pyre Field burn on the wood it cut',
  },
  /* THE BAG (supplies.js BAG_GUIDE_BY_HUNT's shape): the Muster Barrows' tier-4 bag */
  bagGuide: { tier: 4,
    melee: { heal: { id: 'cooked_lobster', qty: 100 } },
    ranged: { heal: { id: 'cooked_lobster', qty: 80 }, ammo: { id: 'iron_arrows', qty: 5100 } },
    magic: { heal: { id: 'cooked_lobster', qty: 100 }, mana: { id: 'carrot_juice', qty: 40 }, ammo: { id: 'chalked_fire_rune', qty: 650 } } },
  /* THE PACK'S TEST FACTS. bridge: the walk's narrowest row (the Ford's grid). dropRef: the reference group (a four). */
  checks: { bridge: [[22, 21], [23, 21], [24, 21], [25, 21], [26, 21], [27, 21], [28, 21], [29, 21], [30, 21], [31, 21], [32, 21], [33, 21], [34, 21], [35, 21], [36, 21]],
    dropRef: { roles: ['tank'], full: true } },
  map,
});
