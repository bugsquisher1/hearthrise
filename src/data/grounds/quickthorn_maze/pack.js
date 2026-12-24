// src/data/grounds/quickthorn_maze/pack.js — QUICKTHORN MAZE, Levels 18-27, the second choice beside the Mosslight Glade (the designer,
// 2026-12-23). Shape: src/data/grounds/shape.js. Cut from Bellstone Cut by `node tools/pack.mjs new quickthorn_maze --like bellstone_cut
// --band 18,27`; the stat lines are the formula's (`node tools/pack.mjs propose quickthorn_maze --write`).
//
// WHY THIS GROUND (NG-0.2). From 19 to 23 the Glade was the only place to hunt. It looks like nothing else on the road: a clipped hedge maze with
// lawns, rose arches and a fountain. Its fight is led by the sword, where Wickstead leads with the hammer and the Cut with the bow. And a four
// comes home with the game's first blue rings and necklaces, hourly hatchets and wands (25 to 31 hours each at the Glade), and a sword for the Cut.
// It is a PAIR with the Glade, not a step past it: two grounds on one tier at one Level, as a faction pair is (NG-2.1), so it pays what the Glade pays.
//
// HOW IT PLAYS. The Lost Visitors walk past the shields to whoever is weakest, so the tank has to call them back. The Quickthorns grab the front
// row, the Rosehips spit seeds at the back row, and the Topiary Bulls hit hard. Sir Yew stands in the middle of the maze and the hedges rally to him.
// THE STORY: Havora's Keepers planted this maze outside the walls, and people paid a penny to walk it. Sister Marl was its gardener. She dug ash from
// the dead into the beds, ash burned with no rite, and the hedges woke up. She left for Krell and grew the Ash Gardens the same way. The visitors
// who were inside that day never got out, and nobody burned them, so they walk too.
// WORLD RULE (NG-1.4): ash burned with no rite is not at rest, and planted it grows hungry (the Ash Gardens' rule); the unburned dead walk.
// ROAD IN, ROAD OUT: past Wickstead's fields, and on to Bellstone Cut, whose deserters Sir Yew's sword answers.
// NAMING VOICE: a gardener's words (quickthorn is hedging hawthorn, topiary, yew, rosehip); a sentence a player reads is plain English.
//
// THE SWORD'S GROUND, WITH THE HAMMER'S HALF. Plants 14 of 24 heads (58%, the sword), Undead 10 (42%, the hammer). The bow is the most resisted axis,
// by the plants, at 58% (under NG-3.5's 60%).
//
// THE LOOT (src/data/loot-bands.js). IRON, SPLIT WITH THE GLADE AND THE CUT (NG-2.6): every armor slot in all three weights, the hatchets and the wand
// about hourly. SIR YEW'S SWORD, Bane: Human, is the sword's answer at the Cut. THE ROSE WREATH, off the Rosehip, is a cloth helmet for the healer
// that always carries the Flooded Wing's healing Trait (traits.js fixedOn). Five Traits of its own (traits.js), three of them on jewelry.
import { definePack, box } from '../shape.js';
import map from './grid.js';

const V = 'lost_visitor', Q = 'quickthorn', R = 'rosehip', B = 'topiary_bull', Y = 'sir_yew';

export default definePack({
  id: 'quickthorn_maze',
  status: "open",
  sql: "1900-pack-quickthorn_maze.generated.sql",
  /* Weights are the pockets' head-count at density 4 (the first four of each box): 10 Visitors, 8 Quickthorns, 3 Rosehips, 2 Bulls, Sir Yew */
  hunt: {
    region: 'greenhaven',
    name: 'Quickthorn Maze', theme: 'Sister Marl fed this hedge maze the ashes of the dead. Now the hedges walk, and the visitors never left.',
    band: [18, 27],
    spawns: [{ monster: V, w: 10, rarity: 'common' }, { monster: Q, w: 8, rarity: 'common' }, { monster: R, w: 3, rarity: 'uncommon' },
      { monster: B, w: 2, rarity: 'uncommon' }, { monster: Y, w: 1, rarity: 'rare' }],
    family: 'Plant', art: Q, travelS: 0, pull: 4, respawnMs: 60000,
  },
  /* THE ROUTE: in at the Gate Lawn, up the Rose Walk, along the top to the Sundial Court, down to the Fountain, round by the Bull Ring, and up to
     Sir Yew's Green in the middle. */
  ground: {
    map: 'quickthorn_maze',
    start: [[1, 19], [1, 18], [2, 19], [1, 20]],
    pockets: [
      /* P0 the Gate Lawn: the ticket booth, and the first visitors still looking for the gate */
      box([2, 14, 15, 24], [9, 19], [V, V], [Q, V, Q, V, Q, V]),
      /* P1 the Rose Walk: two rose arches between the herb beds */
      box([5, 2, 21, 9], [13, 6], [R, Q], [V, Q, V, Q, V, R]),
      /* P2 the Sundial Court */
      box([38, 2, 54, 9], [46, 6], [V, R], [Q, V, Q, V, Q, V]),
      /* P3 the Fountain: it still runs */
      box([44, 14, 57, 24], [51, 19], [Q, V], [V, Q, V, R, Q, V]),
      /* P4 the Bull Ring: the clipped bulls broke their fence */
      box([23, 29, 42, 36], [33, 33], [B, B], [Q, V, Q, V, Q, V]),
      /* P5 Sir Yew's Green, the middle of the maze: his plinth is empty */
      box([23, 14, 39, 24], [31, 19], [Y, R], [Q, V, Q, B, Q, V]),
    ],
    route: [0, 1, 2, 3, 4, 5],
    respawnMs: 60000, pullDist: 1.5, groupFit: 'both',
    densityMax: [8, 8, 8, 8],
  },
  /* THE BODIES. Levels: the Visitor at the floor (18), the others +2, +4, +6 and +10. The stat lines are the formula's reference rows. */
  monsters: {
    lost_visitor: {
      name: 'Lost Visitor', icon: '🎫', tier: 2, level: 18, cls: 'undead', family: 'Undead', speed: 3000,
      /* the common body, and the stalker: he bought a ticket and never got out. The boots, and the wands they came in with */
      role: 'stalker',
      drops: [{ id: 'silk_thread', everyHours: 0.0415, ch: 0.459, band: 'common' }, { id: 'maze_ticket', everyHours: 0.204, ch: 0.0934, band: 'uncommon' },
        { id: 'oak_wand', everyHours: 1.14, ch: 0.0167, band: 'scarce' },
        { id: 'iron_boots', everyHours: 1.14, ch: 0.0167, band: 'scarce' }, { id: 'studded_boots', everyHours: 1.14, ch: 0.0167, band: 'scarce' }, { id: 'adept_boots', everyHours: 1.14, ch: 0.0167, band: 'scarce' }],
      hp: 29, atk: 11, aim: 41, evasion: 12, def: 1, xp: 107, gp: [4, 13], formula: true },
    quickthorn: {
      name: 'Quickthorn', icon: '🌿', tier: 2, level: 20, cls: 'plant', family: 'Plant', speed: 3200,
      /* the swarm: hedging hawthorn that pulls itself up and grabs the front row. The helmets, and the hatchets left in the hedge */
      role: 'swarm',
      drops: [{ id: 'magic_essence', everyHours: 0.0635, ch: 0.35, band: 'common' }, { id: 'hawthorn_sprig', everyHours: 0.238, ch: 0.0934, band: 'uncommon' },
        { id: 'iron_hatchets', everyHours: 0.664, ch: 0.0335, band: 'scarce' },
        { id: 'iron_helm', everyHours: 0.665, ch: 0.0334, band: 'scarce' }, { id: 'studded_helmet', everyHours: 0.665, ch: 0.0334, band: 'scarce' }, { id: 'adept_helmet', everyHours: 0.665, ch: 0.0334, band: 'scarce' }],
      hp: 32, atk: 12, aim: 43, evasion: 12, def: 1, xp: 123, gp: [5, 14], formula: true },
    rosehip: {
      name: 'Rosehip', icon: '🌹', tier: 2, level: 22, cls: 'plant', family: 'Plant', speed: 3400,
      /* the glass: a rosehip as big as a barrel, and it spits its seeds at the back row. The legs, a grimoire a visitor dropped, and the Rose Wreath */
      role: 'shooter',
      drops: [{ id: 'magic_essence', everyHours: 0.1714, ch: 0.467, band: 'common' }, { id: 'split_rosehip', everyHours: 0.686, ch: 0.117, band: 'uncommon' },
        { id: 'iron_platelegs', everyHours: 3.57, ch: 0.0224, band: 'scarce' }, { id: 'studded_pants', everyHours: 3.57, ch: 0.0224, band: 'scarce' }, { id: 'adept_pants', everyHours: 3.57, ch: 0.0224, band: 'scarce' },
        { id: 'oak_grimoire', everyHours: 3.57, ch: 0.0224, band: 'scarce' },
        { id: 'rose_wreath', everyHours: 37.4, ch: 0.00214, band: 'rare' }],
      hp: 33, atk: 17, aim: 60, evasion: 12, def: 1, xp: 158, gp: [5, 14], formula: true },
    topiary_bull: {
      name: 'Topiary Bull', icon: '🐂', tier: 2, level: 24, cls: 'plant', family: 'Plant', speed: 2600,
      /* the heavy: a bull clipped out of boxwood. The bodies */
      role: 'brute',
      drops: [{ id: 'magic_essence', everyHours: 0.1905, ch: 0.7, band: 'common' }, { id: 'boxwood_horn', everyHours: 0.95, ch: 0.14, band: 'uncommon' },
        { id: 'iron_platebody', everyHours: 3.99, ch: 0.0334, band: 'scarce' }, { id: 'studded_body', everyHours: 3.99, ch: 0.0334, band: 'scarce' }, { id: 'adept_body', everyHours: 3.99, ch: 0.0334, band: 'scarce' },
        { id: 'iron_scythe', everyHours: 3.7, ch: 0.036, band: 'scarce' }],
      hp: 57, atk: 13, aim: 38, evasion: 19, def: 6, xp: 259, gp: [8, 26], formula: true },
    sir_yew: {
      name: 'Sir Yew', icon: '🌲', tier: 3, level: 28, cls: 'plant', family: 'Plant', speed: 3000,
      /* the warder and the rare carrier: a knight clipped out of yew with a real sword in his hand. The hedges rally to him. Kill him first */
      role: 'warder',
      drops: [{ id: 'magic_essence', ch: 1, band: 'common' }, { id: 'iron_bar', everyHours: 0.857, ch: 0.467, band: 'common' }, { id: 'yew_plume', everyHours: 2.86, ch: 0.14, band: 'uncommon' },
        { id: 'iron_gauntlets', everyHours: 78.4, ch: 0.0051, band: 'rare' }, { id: 'studded_gloves', everyHours: 78.4, ch: 0.0051, band: 'rare' }, { id: 'adept_gloves', everyHours: 78.4, ch: 0.0051, band: 'rare' },
        { id: 'iron_belt', everyHours: 78.4, ch: 0.0051, band: 'rare' }, { id: 'studded_belt', everyHours: 78.4, ch: 0.0051, band: 'rare' }, { id: 'adept_belt', everyHours: 78.4, ch: 0.0051, band: 'rare' },
        { id: 'sir_yews_sword', everyHours: 61.5, ch: 0.0065, band: 'rare' }],
      hp: 87, atk: 24, aim: 54, evasion: 24, def: 9, xp: 440, gp: [13, 38], formula: true },
  },
  gpFit: { k: 0.7, why: 'Monsters here drop 30% less gold than the base formula and their loot sells for 30% less, like every hunting ground from the Glade on' },
  roster: {
    lost_visitor: 'swarm',      // the common body, slow and many
    quickthorn: 'swarm',        // the hedges that grab
    rosehip: 'glass',           // fragile, shoots hard
    topiary_bull: 'heavy',      // the tank: slow, thick
    sir_yew: 'elite',           // the bruiser and the rare carrier
  },
  /* THE PARTS (src/data/imbuements.js's rule: one a body, its book value 2 gold a Level of its dropper, raw) */
  items: {
    maze_ticket: { n: 'Maze Ticket', icon: '🎫', v: 36, raw: true, part: true },
    hawthorn_sprig: { n: 'Hawthorn Sprig', icon: '🌿', v: 40, raw: true, part: true },
    split_rosehip: { n: 'Split Rosehip', icon: '🔴', v: 44, raw: true, part: true },
    boxwood_horn: { n: 'Boxwood Horn', icon: '📯', v: 48, raw: true, part: true },
    yew_plume: { n: 'Yew Plume', icon: '🪶', v: 56, raw: true, part: true },
    /* SIR YEW'S SWORD: a named iron sword with Bane: Human (+40%, core-model.js MAX_BANE_MULT, the Bramble Blade's grammar), the sword's answer at
       Bellstone Cut, whose deserters are weak to the bow alone. Its stats are the sword's at iron (tools/gen-gear.mjs); never a Trait base */
    sir_yews_sword: { n: 'Sir Yew\'s Sword', icon: '🗡️', v: 130, type: 'weapon', slot: 'weapon', weaponType: 'sword', tier: 2, rarity: 'uncommon',
      reqSkill: 'level', reqLv: 10, step: 1, bane: { class: 'human', mult: 1.4 }, effects: ['bane'] },
    /* THE ROSE WREATH: a named cloth helmet at iron that always carries one Trait (traits.js fixedOn), as the Sower's Apron does */
    rose_wreath: { n: 'Rose Wreath', icon: '🌹', v: 90, type: 'armor', slot: 'helmet', armourClass: 'cloth', tier: 2, rarity: 'uncommon', reqSkill: 'level', reqLv: 10, step: 1 },
  },
  itemText: {
    maze_ticket: 'A ticket for one walk around Quickthorn Maze. The Lost Visitor who bought it never found the way out',
    hawthorn_sprig: 'A sprig broken off a Quickthorn. It still bends toward anyone who comes close',
    split_rosehip: 'The red husk of a Rosehip, split open where the seeds shot out',
    boxwood_horn: 'A horn from a Topiary Bull. The boxwood grew as hard as bone',
    yew_plume: 'The plume from Sir Yew\'s helmet. It needs clipping again',
    sir_yews_sword: 'A real sword. A gardener put it in the hand of a yew hedge clipped to look like a knight',
    rose_wreath: 'Roses from the maze, woven into a ring. They haven\'t wilted',
  },
  /* THE BAG: the Glade's tier-2 bag */
  bagGuide: { tier: 2,
    melee: { heal: { id: 'cooked_trout', qty: 90 } },
    ranged: { heal: { id: 'cooked_trout', qty: 100 }, ammo: { id: 'bronze_arrows', qty: 0 } },
    magic: { heal: { id: 'cooked_trout', qty: 100 }, mana: { id: 'carrot_juice', qty: 45 }, ammo: { id: 'chalked_fire_rune', qty: 600 } } },
  checks: { dropRef: { roles: ['tank', 'ranger', 'mage', 'healer'], full: true }, valueToday: 4116 },
  map,
});
