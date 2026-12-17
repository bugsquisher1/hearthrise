// src/data/grounds/ash_gardens/pack.js — THE ASH GARDENS, Levels 90-99, the Barrow March's third rune ground, the walled gardens under Krell's
// Hold (the designer, 2026-12-15; /mnt/project-files/new-ground/next-grounds-2026-12-15.md section 3, the owner saw it the same day). Shape:
// src/data/grounds/shape.js. Cut from the Icehouse by `node tools/pack.mjs new ash_gardens --like the_icehouse --band 90,99`; the stat lines
// are the formula's (`node tools/pack.mjs propose ash_gardens --write`).
//
// WHY THIS GROUND. No ground from 70 to 104 led with the sword. The Ash Gardens open five Levels after Krell's Hold (85, NG-2.1), on the same
// rune tier, so they are fed by the rune grounds before them (tests/bands.mjs BD-7). Krell's Hold keeps its band.
//
// HOW IT PLAYS. The Ash Briars crowd the front, the Seed Spitters shoot from the beds, and the Ash Sowers, Krell's lay gardeners, cast from
// behind them, so the four kills the sowers first. The Fell's ogres carry the ash in on their backs and hit hard. Sister Marl guards her bed,
// and the growth around her rallies to her (the warder's mend).
// THE STORY: Krell's priests plant the Pyre Field's ashes in the walled gardens under his Hold. Whatever grows there grabs anyone who walks
// through.
// WORLD RULE: ash from dead who were burned with no rite is not at rest. Planted, it grows hungry. The road ties hold: the Fell's ogres cut the
// pyre wood, the Pyre Field burns the dead, the gardens take the ash.
// NAMING VOICE: a gardener's words (bed, briar, sower, billhook, apron); a sentence a player reads is plain English.
//
// THE SWORD'S GROUND, WITH THE BOW'S HALF. The Briars, the Spitters and Sister Marl are Plants and the Ash Carriers Humanoids (the sword, 18
// of 24 heads, 75%), the Ash Sowers Human (the bow, 6). The bow is the most resisted axis, by the plants, 14 of 24 (58%, under NG-3.5's 60%).
//
// THE LOOT. THE THIRD RUNE GROUND, SPLIT BY SLOT (NG-2.6): the Ash Gardens drop every armor slot in all three weights, the sword and the
// hatchets (tests/hunt-core/drop-tables.mjs build-coverage). The Saltings and Krell's Hold keep their rows. MARL'S BILLHOOKS, the first named hatchets, Bane: Vermin, are the sword seat's
// chase for the Tanyards' rats next on the road. SOWER'S APRON, a named rune-tier cloth body off the Ash Sower with the Pyre Field's healing
// rule fixed on it (traits.js fixedOn), the healer's. Two new Traits home here (traits.js). STAGED until its art lands
// (art/briefs/ground-ash_gardens.txt). The grid is the Ford's walk under the gardens' names until the art lane draws the beds.
import { definePack, box } from '../shape.js';
import map from './grid.js';

const A = 'ash_briar', S = 'seed_spitter', W = 'ash_sower', C = 'ash_carrier', M = 'sister_marl';

export default definePack({
  id: 'ash_gardens',
  status: "open",
  sql: "1276-pack-ash_gardens.generated.sql",
  /* Weights are the pockets' head-count at density 4 (the first four of each box): 9 Briars, 4 Spitters, 6 Sowers, 4 Carriers, Sister Marl */
  hunt: {
    region: 'barrow_march',
    name: 'The Ash Gardens', theme: 'Krell\'s priests plant the Pyre Field\'s ashes in the walled gardens under his Hold. Whatever grows there grabs anyone who walks through.',
    band: [90, 99],
    spawns: [{ monster: A, w: 9, rarity: 'common' }, { monster: W, w: 6, rarity: 'common' }, { monster: S, w: 4, rarity: 'uncommon' },
      { monster: C, w: 4, rarity: 'uncommon' }, { monster: M, w: 1, rarity: 'rare' }],
    family: 'Plant', art: A, travelS: 0, pull: 4, respawnMs: 60000,
  },
  /* THE ROUTE: in at the Ash Gate, along the Briar Walk, through the Seed Beds, round the Ash Heap, past the Sowing Chapel, and to Marl's Bed. */
  ground: {
    map: 'ash_gardens',
    start: [[1, 30], [1, 29], [2, 30], [1, 31]],
    pockets: [
      /* P0 the Ash Gate: the carriers come in with the ash */
      box([3, 25, 18, 37], [10, 31], [A, A], [W, C, A, S, A, W]),
      /* P1 the Briar Walk: the thorns close over the path */
      box([19, 25, 37, 35], [28, 30], [A, A], [A, S, W, A, C, A]),
      /* P2 the Seed Beds: the spitters in the rows */
      box([40, 23, 56, 37], [49, 29], [S, A], [W, A, S, A, C, W]),
      /* P3 the Ash Heap: where the carriers tip their baskets */
      box([22, 3, 38, 15], [29, 9], [C, W], [A, S, A, W, A, C]),
      /* P4 the Sowing Chapel: the sowers wake the beds */
      box([40, 3, 57, 11], [48, 7], [W, W], [C, A, S, A, W, A]),
      /* P5 Marl's Bed: the first bed, and the gardener grown into it */
      box([6, 4, 20, 11], [15, 8], [M, C, W], [S, A, A, W, A]),
    ],
    route: [0, 1, 2, 3, 4, 5],
    respawnMs: 60000, pullDist: 1.5, groupFit: 'both',
    densityMax: [8, 8, 8, 8],
  },
  /* THE BODIES. Levels: the common body at the floor (90), the others +2, +4, +6 and +12 (NG-3.1). On the Danger scale the stat lines below
     are the formula's reference rows; what a four meets is the formula at its step. */
  monsters: {
    ash_briar: {
      name: 'Ash Briar', icon: '🌿', tier: 5, level: 90, cls: 'plant', family: 'Plant', speed: 3400,
      /* the common majority: a creeping thorn bush on root legs, grey stems and grey-green leaves, red hooked thorns. The legs */
      role: 'swarm',
      drops: [{ id: 'pithwood', everyHours: 0.03, ch: 0.544, band: 'common' }, { id: 'grave_dust', everyHours: 0.08, ch: 0.204, band: 'common' }, { id: 'briar_hook', everyHours: 0.2, ch: 0.0816, band: 'uncommon' },
        { id: 'rune_platelegs', everyHours: 1.5, ch: 0.0109, band: 'scarce' }, { id: 'wyvernhide_pants', everyHours: 1.5, ch: 0.0109, band: 'scarce' }, { id: 'sorcerer_pants', everyHours: 1.5, ch: 0.0109, band: 'scarce' }],
      hp: 131, atk: 65, aim: 91, evasion: 33, def: 4, xp: 1138, gp: [19, 58], formula: true },
    seed_spitter: {
      name: 'Seed Spitter', icon: '🌰', tier: 5, level: 92, cls: 'plant', family: 'Plant', speed: 2800,
      /* the glass: a fat grey-green gourd plant that spits hard seeds from the beds. The swords and the helmets */
      role: 'shooter',
      drops: [{ id: 'pithwood', everyHours: 0.04, ch: 1, band: 'common' }, { id: 'magic_essence', everyHours: 0.163, ch: 0.3, band: 'common' }, { id: 'spitter_seed', everyHours: 0.4, ch: 0.122, band: 'uncommon' },
        { id: 'rune_sword', everyHours: 1, ch: 0.049, band: 'scarce' },
        { id: 'rune_helm', everyHours: 1.1, ch: 0.0445, band: 'scarce' }, { id: 'wyvernhide_helmet', everyHours: 1.1, ch: 0.0445, band: 'scarce' }, { id: 'sorcerer_helmet', everyHours: 1.1, ch: 0.0445, band: 'scarce' }],
      hp: 125, atk: 86, aim: 126, evasion: 34, def: 4, xp: 1315, gp: [18, 56], formula: true },
    ash_sower: {
      name: 'Ash Sower', icon: '🧑‍🌾', tier: 5, level: 94, cls: 'human', family: 'Human', speed: 3200,
      /* the caster the bow answers: one of Krell's lay gardeners in a grey smock dusted with ash, a seed bag on the hip. He scatters the ash
         and the beds wake (the caster's Hex, its wind-up). The bodies, and his apron */
      role: 'caster',
      drops: [{ id: 'bones', everyHours: 0.05, ch: 0.571, band: 'common' }, { id: 'grave_dust', everyHours: 0.095, ch: 0.301, band: 'common' }, { id: 'sowers_bag', everyHours: 0.25, ch: 0.114, band: 'uncommon' },
        { id: 'rune_platebody', everyHours: 2.7, ch: 0.0106, band: 'scarce' }, { id: 'wyvernhide_body', everyHours: 2.7, ch: 0.0106, band: 'scarce' }, { id: 'sorcerer_body', everyHours: 2.7, ch: 0.0106, band: 'scarce' },
        { id: 'sowers_apron', everyHours: 34, ch: 0.00084, band: 'rare' }],
      hp: 128, atk: 88, aim: 129, evasion: 34, def: 4, xp: 1358, gp: [19, 56], formula: true },
    ash_carrier: {
      name: 'Ash Carrier', icon: '🧺', tier: 5, level: 96, cls: 'humanoid', family: 'Humanoid', speed: 2400,
      /* the tank: one of the Fell's hill ogres with a wicker ash basket on his back, grey to the elbows. Slow and heavy. The hatchets and the boots */
      role: 'brute',
      drops: [{ id: 'big_bones', everyHours: 0.06, ch: 0.816, band: 'common' }, { id: 'coal', everyHours: 0.16, ch: 0.306, band: 'common' }, { id: 'carrier_strap', everyHours: 0.5, ch: 0.098, band: 'uncommon' },
        { id: 'rune_hatchets', everyHours: 2.8, ch: 0.0175, band: 'scarce' },
        { id: 'rune_boots', everyHours: 2.8, ch: 0.0175, band: 'scarce' }, { id: 'wyvernhide_boots', everyHours: 2.8, ch: 0.0175, band: 'scarce' }, { id: 'sorcerer_boots', everyHours: 2.8, ch: 0.0175, band: 'scarce' }],
      hp: 209, atk: 65, aim: 82, evasion: 51, def: 23, xp: 2049, gp: [31, 92], formula: true },
    sister_marl: {
      name: 'Sister Marl', icon: '🥀', tier: 5, level: 102, cls: 'plant', family: 'Plant', speed: 3000,
      /* THE BOSS: the gardener who planted the first ashes, now more root than woman, a thorn crown and two billhooks grown into her hands.
         THE WARDER (monster-roles.js; the scale only): the growth around her rallies to her (the role's mend on her own pack). Kill her first.
         Her crown and, rarely, her billhooks */
      role: 'warder',
      drops: [{ id: 'pithwood', ch: 1, band: 'common' }, { id: 'magic_essence', everyHours: 0.68, ch: 0.504, band: 'common' }, { id: 'marls_thorn_crown', everyHours: 2.6, ch: 0.132, band: 'uncommon' },
        { id: 'marls_billhooks', everyHours: 82, ch: 0.00418, band: 'rare' }],
      hp: 295, atk: 86, aim: 114, evasion: 61, def: 33, xp: 3098, gp: [43, 130], formula: true },
  },
  gpFit: { k: 0.7, why: 'Monsters here drop 30% less gold than the base formula and their loot sells for 30% less, like every hunting ground from the Glade on' },
  roster: {
    ash_briar: 'swarm',        // the common majority
    ash_sower: 'glass',        // the caster on the back row
    seed_spitter: 'glass',     // fragile, spits hard
    ash_carrier: 'heavy',      // the tank: slow, thick
    sister_marl: 'elite',      // the warder and the rare carrier
  },
  /* THE PARTS (src/data/imbuements.js's rule: one a body, its book value 2 gold a Level of its dropper, raw) */
  items: {
    briar_hook: { n: 'Briar Hook', icon: '🌹', v: 180, raw: true, part: true },
    spitter_seed: { n: 'Spitter Seed', icon: '🌰', v: 184, raw: true, part: true },
    sowers_bag: { n: 'Sower\'s Bag', icon: '👝', v: 188, raw: true, part: true },
    carrier_strap: { n: 'Carrier\'s Strap', icon: '🧺', v: 192, raw: true, part: true },
    marls_thorn_crown: { n: 'Marl\'s Thorn Crown', icon: '👑', v: 204, raw: true, part: true },
    /* MARL'S BILLHOOKS (the designer, 2026-12-15): the first named hatchets, Bane: Vermin (+40%, core-model.js MAX_BANE_MULT) for the
       Tanyards' Pit Rats next on the road, where the sword seat has no mark. Its stats are the rune hatchets' (tools/gen-gear.mjs); never a
       Trait base (a named piece) */
    marls_billhooks: { n: 'Marl\'s Billhooks', icon: '⚔️', v: 4500, type: 'weapon', slot: 'weapon', weaponType: 'axe', twoHanded: true, tier: 5,
      rarity: 'legendary', reqSkill: 'level', reqLv: 70, step: 4, bane: { class: 'vermin', mult: 1.4 }, effects: ['bane'] },
    /* SOWER'S APRON (each second chase has a fixed rule): a named rune-tier cloth body off the Ash Sower, the Pyre Field's healing rule fixed
       on it at rank II (traits.js fixedOn, 28-named-pieces.md section 9) */
    sowers_apron: { n: 'Sower\'s Apron', icon: '🥻', v: 9450, type: 'armor', slot: 'body', armourClass: 'cloth', tier: 5, rarity: 'legendary',
      reqSkill: 'level', reqLv: 70, step: 4 },
  },
  itemText: {
    briar_hook: 'A red hooked thorn off an Ash Briar. It still catches on your sleeve',
    spitter_seed: 'A hard grey-green seed. A Seed Spitter can put one through a shield',
    sowers_bag: 'A small cloth bag of pyre ash. The sowers scatter it on the beds',
    carrier_strap: 'A leather strap off an ogre\'s ash basket, grey with ash',
    marls_thorn_crown: 'A crown of thorns that grew on Sister Marl\'s head',
    marls_billhooks: 'Sister Marl\'s two billhooks. They grew into her hands, and she cut the briars back with them for years',
    sowers_apron: 'A gardener\'s grey apron with deep pockets full of seed. It smells of smoke',
  },
  /* THE BAG (supplies.js BAG_GUIDE_BY_HUNT's shape): the Saltings' tier-4 bag, the rune ground before it */
  bagGuide: { tier: 4,
    melee: { heal: { id: 'cooked_lobster', qty: 100 } },
    ranged: { heal: { id: 'cooked_lobster', qty: 80 }, ammo: { id: 'iron_arrows', qty: 5100 } },
    magic: { heal: { id: 'cooked_lobster', qty: 100 }, mana: { id: 'carrot_juice', qty: 40 }, ammo: { id: 'chalked_fire_rune', qty: 650 } } },
  /* THE PACK'S TEST FACTS. bridge: the walk's narrowest row (the Ford's grid). dropRef: the reference group (a four). */
  /* valueToday is COMPUTED the Saltings' way, not a pre-conversion pin: the reference hour's expected coin (11,887 g/h) and commons (1,850) plus the
     gear-faucet's half of the coin, the most the hour's worn gear may sell for */
  checks: { bridge: [[22, 21], [23, 21], [24, 21], [25, 21], [26, 21], [27, 21], [28, 21], [29, 21], [30, 21], [31, 21], [32, 21], [33, 21], [34, 21], [35, 21], [36, 21]],
    dropRef: { roles: ['tank'], full: true }, valueToday: 19680 },
  map,
});
