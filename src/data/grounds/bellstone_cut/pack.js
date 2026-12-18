// src/data/grounds/bellstone_cut/pack.js — BELLSTONE CUT, Levels 24-35, the iron weapon ground between the Glade and the Warrens
// (the designer, 2026-12-13; /mnt/project-files/new-ground/one-hunt-ladder.md section 4, "one kind of hunt": every ground is built
// and measured for the company's four). Shape: src/data/grounds/shape.js. Cut from Hask's Ford by `node tools/pack.mjs new
// bellstone_cut --like hasks_ford --band 24,35`; the stat lines are the formula's (`node tools/pack.mjs propose bellstone_cut --write`).
//
// HOW IT PLAYS. At 24 the four climbs out of the Glade to the old stone quarry above the springs, where Havora cut its hearthstones.
// Deserters from the Banded Company hold it with the company's spare weapons, and their bowmen shoot down from the ledges. At 32 the
// Warrens' steel pulls the four on, and at 40 the Ford, where the company the deserters left behind died.
// THE STORY (the arc of record, Tyler 2026-11-09, read forward): Havora hired the Banded Company to hold the March. Before Hask sold
// the crossing to Lord Krell, some of the company ran. They took the spare weapons up to Bellstone Cut. Sergeant Brill leads them now.
// Some drowned when the pit flooded, and nobody burned them, so they came back. Wickstead's Turncoats are the same band's stragglers.
// NAMING VOICE: the Barrow March's soldier words for names only (banded, sergeant, tally); a sentence a player reads is plain English.
//
// THE BOW'S GROUND. Deserters, Bowmen and Brill are Human (weak to bows), as the Ford is the hammer's (all Undead). The Jackdaws
// (Vermin) and the Pit Drowned (Undead) give the hammer a job too, so no four is shut out.
//
// THE LOOT (src/data/loot-bands.js). THE IRON WEAPON GROUND: the iron weapons the Shop does not sell, the hatchets and the wand about
// hourly beside the longbow, the shield and the spellbook as Rares (the Shop sells the iron sword, the warhammer, the oak staff and
// crossbow, so a Rare of them would be a drop it shortcuts). The boots, helmets, legs and bodies in all three weights about hourly,
// gloves and belts and Brill's Crossbow as Brill's Rares. Each body drops one Scarce weapon at most (loot-bands.js SLOT_LIMITS), and only a body the reference four kills about 13 times an hour can
// carry a Scarce row at a 5% chance or under (lane/v0312-grounds-design, the designer 2026-12-14). Each body drops its own part and
// a Common of its own (imbuements.js rule).
// TRAIT HOMES (traits.js movesTo; Rares roll from Level 1): three of Muster Barrows' six move here THE DAY THE CUT OPENS, on the
// shield, a ring made with the Cut's parts and a weapon, two seats (tank and melee); until then they roll on the Muster
// (tests/content-coherence.mjs CC-9). The Cut drops the shield and weapons, and its parts make the ring. The list is traits.js's header.
// STAGED until its art lands (the cut-stone tileset, the treadwheel crane, three new bodies: `node tools/pack.mjs art bellstone_cut`).
// The grid is the Ford's walk under the Cut's names until the art lane draws the quarry (art/briefs/ground-bellstone_cut.txt).
import { definePack, box } from '../shape.js';
import map from './grid.js';

const DS = 'banded_deserter', JD = 'cut_jackdaw', BW = 'turncoat_bowman', DD = 'pit_drowned', BR = 'sergeant_brill';

export default definePack({
  id: 'bellstone_cut',
  status: "open",
  sql: "1331-pack-bellstone_cut.generated.sql",
  /* Weights are the pockets' head-count at density 4 (the first four of each box): 9 Deserters, 6 Jackdaws, 5 Bowmen, 3 Drowned, Brill */
  hunt: {
    region: 'greenhaven',
    name: 'Bellstone Cut', theme: 'Deserters from the Banded Company hid in this old quarry with the company\'s spare weapons.',
    band: [24, 35],
    spawns: [{ monster: DS, w: 9, rarity: 'common' }, { monster: JD, w: 6, rarity: 'common' }, { monster: BW, w: 5, rarity: 'uncommon' },
      { monster: DD, w: 3, rarity: 'uncommon' }, { monster: BR, w: 1, rarity: 'rare' }],
    family: 'Human', art: DS, travelS: 0, pull: 4, respawnMs: 60000,
  },
  /* THE ROUTE: in off the Glade path to the Lower Cut, east to the Weapon Wagon and the Treadwheel, over the pit's edge to the
     Flooded Pit, up the Ledges, and back west to Brill's camp at the top of the cut. */
  ground: {
    map: 'bellstone_cut',
    start: [[1, 30], [1, 29], [2, 30], [1, 31]],
    pockets: [
      /* P0 the Lower Cut: the deserters' lookouts at the quarry mouth */
      box([3, 25, 18, 37], [10, 31], [DS, DS], [JD, DS, BW, DS, JD, DS]),
      /* P1 the Weapon Wagon: the company's spare weapons, still on the wagon */
      box([19, 25, 37, 35], [28, 30], [BW, DS], [DS, JD, DS, BW, DD, DS]),
      /* P2 the Treadwheel: the crane over the pit, where the jackdaws nest */
      box([40, 23, 56, 37], [49, 29], [JD, JD], [DD, BW, JD, DS, DD, DS]),
      /* P3 the Flooded Pit: the drowned come up out of the black water */
      box([22, 3, 38, 15], [29, 9], [DD, DS], [DD, JD, DS, BW, DS, JD]),
      /* P4 the Ledges: the bowmen shoot down from the cut faces */
      box([40, 3, 57, 11], [48, 7], [BW, BW], [DS, JD, DS, DD, BW, DS]),
      /* P5 Brill's Camp: the sergeant at the top of the cut */
      box([6, 4, 20, 11], [15, 8], [BR, DS, BW], [DS, JD, DS, DD, BW]),
    ],
    route: [0, 1, 2, 3, 4, 5],
    respawnMs: 60000, pullDist: 1.5, groupFit: 'both',
    densityMax: [8, 8, 8, 8],
  },
  /* THE BODIES. Levels: the Deserter at the floor (24), as the Ford's Pikeman and the Glade's Crow stand, the others +2, +5, +6 and +11.
     On the Danger scale the stat lines below are the formula's reference rows; what a four meets is the formula at its step. */
  monsters: {
    banded_deserter: {
      name: 'Banded Deserter', icon: '🗡️', tier: 2, level: 24, cls: 'human', family: 'Human', speed: 3400,
      /* the common majority: a pikeman in a steel cap who ran with the spare weapons. The hatchets off the wagon, the boots and helmets, and the odd shield */
      role: 'swarm',
      drops: [{ id: 'bones', everyHours: 0.0325, ch: 0.615, band: 'common' }, { id: 'wolf_pelt', everyHours: 0.065, ch: 0.308, band: 'common' }, { id: 'deserters_buckle', everyHours: 0.2167, ch: 0.0923, band: 'uncommon' },
        { id: 'iron_hatchets', everyHours: 1.24, ch: 0.0161, band: 'scarce' },
        { id: 'iron_boots', everyHours: 1.24, ch: 0.0161, band: 'scarce' }, { id: 'studded_boots', everyHours: 1.24, ch: 0.0161, band: 'scarce' }, { id: 'adept_boots', everyHours: 1.24, ch: 0.0161, band: 'scarce' },
        { id: 'iron_helm', everyHours: 1.24, ch: 0.0161, band: 'scarce' }, { id: 'studded_helmet', everyHours: 1.24, ch: 0.0161, band: 'scarce' }, { id: 'adept_helmet', everyHours: 1.24, ch: 0.0161, band: 'scarce' },
        { id: 'ironbound_shield', everyHours: 15.9, ch: 0.00126, band: 'rare' }],
      hp: 38, atk: 14, aim: 45, evasion: 13, def: 1, xp: 173, gp: [6, 16], formula: true },
    cut_jackdaw: {
      name: 'Cut Jackdaw', icon: '🐦', tier: 2, level: 26, cls: 'vermin', family: 'Vermin', speed: 4400,
      /* the swarm in the air: they nest in the treadwheel and steal anything that shines. The deserters' wands, and the odd spellbook, stolen back */
      role: 'swarm',
      drops: [{ id: 'bone_chips', everyHours: 0.04334, ch: 0.923, band: 'common' }, { id: 'jackdaw_hoard', everyHours: 0.27, ch: 0.148, band: 'uncommon' },
        { id: 'oak_wand', everyHours: 1.028, ch: 0.0389, band: 'scarce' },
        { id: 'oak_spellbook', everyHours: 12.9, ch: 0.0031, band: 'rare' }],
      hp: 41, atk: 14, aim: 46, evasion: 14, def: 1, xp: 193, gp: [6, 18], formula: true },
    turncoat_bowman: {
      name: 'Turncoat Bowman', icon: '🏹', tier: 2, level: 29, cls: 'human', family: 'Human', speed: 3400,
      /* the glass: shoots down from the ledges and falls fast. The longbows, the legs and the bodies */
      role: 'shooter',
      drops: [{ id: 'bones', everyHours: 0.0866, ch: 0.462, band: 'common' }, { id: 'wolf_pelt', everyHours: 0.13, ch: 0.308, band: 'common' }, { id: 'bowmans_fletching', everyHours: 0.4334, ch: 0.0923, band: 'uncommon' },
        { id: 'longbow', everyHours: 1.95, ch: 0.0205, band: 'scarce' },
        { id: 'iron_platelegs', everyHours: 1.95, ch: 0.0205, band: 'scarce' }, { id: 'studded_pants', everyHours: 1.95, ch: 0.0205, band: 'scarce' }, { id: 'adept_pants', everyHours: 1.95, ch: 0.0205, band: 'scarce' },
        { id: 'iron_platebody', everyHours: 1.95, ch: 0.0205, band: 'scarce' }, { id: 'studded_body', everyHours: 1.95, ch: 0.0205, band: 'scarce' }, { id: 'adept_body', everyHours: 1.95, ch: 0.0205, band: 'scarce' }],
      hp: 42, atk: 20, aim: 65, evasion: 15, def: 1, xp: 248, gp: [6, 19], formula: true },
    pit_drowned: {
      name: 'Pit Drowned', icon: '🧟', tier: 2, level: 30, cls: 'undead', family: 'Undead', speed: 2400,
      /* the tank: deserters who drowned when the pit flooded. Slow and heavy. The road's first grave dust */
      role: 'stalker',
      drops: [{ id: 'bones', everyHours: 0.065, ch: 0.879, band: 'common' }, { id: 'grave_dust', everyHours: 0.1623, ch: 0.352, band: 'common' }, { id: 'pit_silt', everyHours: 0.544, ch: 0.105, band: 'uncommon' }],
      hp: 69, atk: 15, aim: 41, evasion: 23, def: 7, xp: 378, gp: [10, 31], formula: true },
    sergeant_brill: {
      name: 'Sergeant Brill', icon: '🚩', tier: 3, level: 35, cls: 'human', family: 'Human', speed: 3000,
      /* the warder and the rare carrier: the sergeant who led the deserters up here. His men rally to him. Kill him first.
         The gloves and belts, his company's iron, and his own crossbow */
      role: 'warder',
      drops: [{ id: 'big_bones', ch: 1, band: 'common' }, { id: 'iron_bar', everyHours: 0.813, ch: 0.492, band: 'common' }, { id: 'brills_tally', everyHours: 3.25, ch: 0.123, band: 'uncommon' },
        { id: 'iron_gauntlets', everyHours: 62.8, ch: 0.00637, band: 'rare' }, { id: 'studded_gloves', everyHours: 62.8, ch: 0.00637, band: 'rare' }, { id: 'adept_gloves', everyHours: 62.8, ch: 0.00637, band: 'rare' },
        { id: 'iron_belt', everyHours: 62.8, ch: 0.00637, band: 'rare' }, { id: 'studded_belt', everyHours: 62.8, ch: 0.00637, band: 'rare' }, { id: 'adept_belt', everyHours: 62.8, ch: 0.00637, band: 'rare' },
        { id: 'brills_crossbow', everyHours: 54.2, ch: 0.00738, band: 'rare' }],
      hp: 106, atk: 28, aim: 58, evasion: 28, def: 11, xp: 646, gp: [16, 46], formula: true },
  },
  gpFit: { k: 0.7, why: 'Monsters here drop 30% less gold than the base formula and their loot sells for 30% less, like every hunting ground from the Glade on' },
  roster: {
    banded_deserter: 'swarm',   // the common majority
    cut_jackdaw: 'swarm',       // the birds, many and quick
    turncoat_bowman: 'glass',   // fragile, shoots hard
    pit_drowned: 'heavy',       // the tank: slow, thick
    sergeant_brill: 'elite',    // the bruiser and the rare carrier
  },
  /* THE PARTS (src/data/imbuements.js's rule: one a body, its book value 2 gold a Level of its dropper, raw) */
  items: {
    deserters_buckle: { n: 'Deserter\'s Buckle', icon: '🔗', v: 48, raw: true, part: true },
    jackdaw_hoard: { n: 'Jackdaw Hoard', icon: '🪙', v: 52, raw: true, part: true },
    bowmans_fletching: { n: 'Bowman\'s Fletching', icon: '🪶', v: 58, raw: true, part: true },
    pit_silt: { n: 'Pit Silt', icon: '🟫', v: 60, raw: true, part: true },
    brills_tally: { n: 'Brill\'s Tally', icon: '📜', v: 70, raw: true, part: true },
    /* BRILL'S CROSSBOW (the designer, 2026-12-13; one-hunt-ladder.md section 4): a named iron crossbow with Bane: Undead (+40%, core-model.js
       MAX_BANE_MULT, the Bramble Blade's grammar), the bow's answer at the Ford, as the Bramble Blade is the sword's on the Glade's vines. Its
       stats are the crossbow's at iron (tools/gen-gear.mjs); never a Trait base (a named piece) */
    brills_crossbow: { n: 'Brill\'s Crossbow', icon: '🏹', v: 130, type: 'weapon', slot: 'weapon', weaponType: 'ranged', tier: 2, rarity: 'uncommon',
      reqSkill: 'level', reqLv: 10, step: 1, bane: { class: 'undead', mult: 1.4 }, effects: ['bane'] },
  },
  itemText: {
    deserters_buckle: 'A belt buckle stamped with the Banded Company\'s mark. The deserters filed the mark half off',
    jackdaw_hoard: 'A clump of buttons, rings and nails that a Cut Jackdaw stole for its nest',
    bowmans_fletching: 'Gray goose feathers a Turncoat Bowman keeps for his arrows',
    pit_silt: 'Black silt from the bottom of the flooded pit. The Pit Drowned are covered in it',
    brills_crossbow: 'Sergeant Brill\'s own crossbow. He shot the drowned with it when they came up out of the pit',
    brills_tally: 'Sergeant Brill\'s tally of the weapons his men took. He still counts them every night',
  },
  /* THE BAG (supplies.js BAG_GUIDE_BY_HUNT's shape): the Glade's tier-2 bag */
  bagGuide: { tier: 2,
    melee: { heal: { id: 'cooked_trout', qty: 90 } },
    ranged: { heal: { id: 'cooked_trout', qty: 100 }, ammo: { id: 'bronze_arrows', qty: 0 } },
    magic: { heal: { id: 'cooked_trout', qty: 100 }, mana: { id: 'carrot_juice', qty: 45 }, ammo: { id: 'chalked_fire_rune', qty: 600 } } },
  /* THE PACK'S TEST FACTS. bridge: the walk's narrowest row (the Ford's grid). dropRef: the four the ground is built for (one-hunt-ladder.md),
     at the floor in the harness's own-tier set, as the Muster's (lane/v0312-grounds-design, the designer 2026-12-14). valueToday is COMPUTED
     the Muster's way, not a pre-conversion pin: that four's expected coin a head (2,053 g/h) and commons (587) plus the
     gear-faucet's half of the coin (1,027), the most the hour's worn gear may sell for. */
  checks: { bridge: [[22, 21], [23, 21], [24, 21], [25, 21], [26, 21], [27, 21], [28, 21], [29, 21], [30, 21], [31, 21], [32, 21], [33, 21], [34, 21], [35, 21], [36, 21]],
    dropRef: { roles: ['tank', 'ranger', 'mage', 'healer'], full: true }, valueToday: 3667 },
  map,
});
