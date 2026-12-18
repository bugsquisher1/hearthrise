// src/data/grounds/the_saltings/pack.js — THE SALTINGS, Levels 77-88, the rune caster's ground between the Pyre Field and Krell's
// Hold (the designer, 2026-12-14; /mnt/project-files/new-ground/one-hunt-ladder.md: a new ground every 5-10 Levels, each paying at
// least 1.10x the one before, built and measured for the company's four). Shape: src/data/grounds/shape.js. Cut from Hobb's Fell by
// `node tools/pack.mjs new the_saltings --like hobbs_fell --band 77,88`; the stat lines are the formula's
// (`node tools/pack.mjs propose the_saltings --write`).
//
// WHY THIS GROUND. A four left the Pyre Field (70) for Krell's Hold (85) with nothing between, and from 40 to 85 the March gave the
// Mage no ground built for it. The Saltings is a white salt flat of brine pans and boiling sheds, a look no other ground has.
//
// HOW IT PLAYS. At 77 the four climbs from the Pyre Field to the salt flat under Krell's Hold. Krell's priests boil brine here in
// iron pans over the pyres' coals, and the spirits the fire and the cold brine woke walk the pans: brine that freezes what it touches
// and pan fires that spit boiling salt. A Mage who swaps fire for frost between them clears the flat. At 85 the Hold's gate is up the
// road.
// THE STORY (the arc of record, read forward): Lord Krell pays Hobb's ogres in salt, and the salt comes from the Saltings, a brine
// spring below the Hold that only Krell's priests may work. They boil it on the coals they rake off the Pyre Field. The spirits came
// with the fires. Ancel, the priest who keeps the pans, says they work harder than men. The men he has left boil the brine anyway.
// NAMING VOICE: a salt works' words for names (pan, brine, crust, boiler, rake); a sentence a player reads is plain English. People
// get one short name (Ancel).
//
// THE MAGE'S GROUND. The Brine Spirits and Pan Fires are Elementals (weak to magic, each to its opposite element), as the Fell is the
// sword's and Bellstone Cut the bow's. The Salt Boilers and Ancel are Human (an arrow's mark) and the Pan Gulls Vermin (a hammer's),
// so no four is shut out.
//
// THE LOOT (src/data/loot-bands.js). THE RUNE CASTER'S GROUND: the yew wand, spellbook and staff, which the Pyre Field and Krell's
// Hold drop only as Rares or slowly, about hourly, the yew crossbow and the rune hatchets as Rares; the boots, helmets, legs and bodies
// in all three weights about hourly; gloves and belts as Ancel's Rares. Each body drops one Scarce weapon at most (loot-bands.js SLOT_LIMITS), and only a body the reference four kills about 13 times an hour can carry a Scarce row at a 5% chance or under (lane/v0312-grounds-design, the designer 2026-12-14): the
// Gulls carry only a part, a Common and the hatchets. Each body drops its own part (imbuements.js rule). ANCEL'S CENSER, a named yew wand with Bane:
// Human, is the Mage's answer at Krell's Hold, where the men resist magic, as Brill's Crossbow is the bow's at the Ford.
// TRAIT HOMES (traits.js movesTo; the list is its header): one from the Muster Barrows on a weapon and one from Hask's Ford on the
// legs, two seats (mage and melee), moving here THE DAY THE SALTINGS OPENS (tests/content-coherence.mjs CC-9); the Pyre Field's kill
// rate moves with it (danger.js OPENING_MOVES). The Muster keeps two seats, the Ford two.
// STAGED until its art lands (the salt-flat tileset, the boiling shed and the brine pans, four new bodies:
// art/briefs/ground-the_saltings.txt). The grid is the Ford's walk under the Saltings' names until the art lane draws the flat.
import { definePack, box } from '../shape.js';
import map from './grid.js';

const BS = 'brine_spirit', PG = 'pan_gull', PF = 'pan_fire', SB = 'salt_boiler', AN = 'pan_priest_ancel';

export default definePack({
  id: 'the_saltings',
  status: 'staged',
  sql: null,
  /* Weights are the pockets' head-count at density 4 (the first four of each box): 10 Brine Spirits, 6 Gulls, 4 Pan Fires, 3 Boilers, Ancel */
  hunt: {
    region: 'barrow_march',
    name: 'The Saltings', theme: 'Krell\'s priests boil salt here on the Pyre Field\'s coals, and the spirits in the pans woke up.',
    band: [77, 88],
    spawns: [{ monster: BS, w: 10, rarity: 'common' }, { monster: PG, w: 6, rarity: 'common' }, { monster: PF, w: 4, rarity: 'uncommon' },
      { monster: SB, w: 3, rarity: 'uncommon' }, { monster: AN, w: 1, rarity: 'rare' }],
    family: 'Elemental', art: BS, travelS: 0, pull: 4, respawnMs: 60000,
  },
  /* THE ROUTE: in off the Pyre road to the Cold Pans, east to the Boiling Shed, along the Crust where the gulls pick the drying salt,
     over to the Spring, up to the Coal Stack, and back west to Ancel's Chapel at the head of the flat. */
  ground: {
    map: 'the_saltings',
    start: [[1, 30], [1, 29], [2, 30], [1, 31]],
    pockets: [
      /* P0 the Cold Pans: the brine spirits stand in the settling pans */
      box([3, 25, 18, 37], [10, 31], [BS, BS], [PG, BS, PF, BS, PG, BS]),
      /* P1 the Boiling Shed: the boilers rake the pans, the fires spit */
      box([19, 25, 37, 35], [28, 30], [SB, PF], [BS, PG, BS, PF, SB, BS]),
      /* P2 the Crust: the gulls pick the drying salt */
      box([40, 23, 56, 37], [49, 29], [PG, BS], [PG, BS, PF, BS, SB, PG]),
      /* P3 the Spring: the brine comes up cold out of the rock */
      box([22, 3, 38, 15], [29, 9], [BS, BS], [SB, PG, BS, PF, BS, PG]),
      /* P4 the Coal Stack: the Pyre Field's coals, raked up here to fire the pans */
      box([40, 3, 57, 11], [48, 7], [PF, PF], [BS, PG, SB, BS, PF, BS]),
      /* P5 Ancel's Chapel: the pan priest, at the head of the flat */
      box([6, 4, 20, 11], [15, 8], [AN, SB, PF], [BS, PG, BS, SB, PF]),
    ],
    route: [0, 1, 2, 3, 4, 5],
    respawnMs: 60000, pullDist: 1.5, groupFit: 'both',
    densityMax: [8, 8, 8, 8],
  },
  /* THE BODIES. Levels: the Brine Spirit at the floor (77), as the Fell's Bucker and the Cut's Deserter stand, the others +1, +3, +5
     and +11. On the Danger scale the stat lines below are the formula's reference rows; what a four meets is the formula at its step.
     An Elemental states its own element profile (monster-classes.js: elementPerMonster), so each pair is opposed. */
  monsters: {
    brine_spirit: {
      name: 'Brine Spirit', icon: '🧊', tier: 5, level: 77, cls: 'elemental', family: 'Elemental', speed: 3400,
      elements: { frost: 50, ember: -15 },
      /* the common majority: cold brine standing up out of a pan, crusted white. Fire breaks it. The wands, the boots and helmets, the odd crossbow */
      role: 'swarm',
      drops: [{ id: 'magic_essence', everyHours: 0.06, ch: 0.288, band: 'common' }, { id: 'brine_crust', everyHours: 0.2, ch: 0.0863, band: 'uncommon' },
        { id: 'yew_wand', everyHours: 1.1, ch: 0.0157, band: 'scarce' },
        { id: 'rune_boots', everyHours: 1.1, ch: 0.0157, band: 'scarce' }, { id: 'wyvernhide_boots', everyHours: 1.1, ch: 0.0157, band: 'scarce' }, { id: 'sorcerer_boots', everyHours: 1.1, ch: 0.0157, band: 'scarce' },
        { id: 'rune_helm', everyHours: 1.1, ch: 0.0157, band: 'scarce' }, { id: 'wyvernhide_helmet', everyHours: 1.1, ch: 0.0157, band: 'scarce' }, { id: 'sorcerer_helmet', everyHours: 1.1, ch: 0.0157, band: 'scarce' },
        { id: 'yew_crossbow', everyHours: 13.9, ch: 0.00124, band: 'rare' }],
      hp: 112, atk: 57, aim: 81, evasion: 30, def: 3, xp: 914, gp: [16, 50], formula: true },
    pan_gull: {
      name: 'Pan Gull', icon: '🕊️', tier: 5, level: 78, cls: 'vermin', family: 'Vermin', speed: 4400,
      /* the swarm in the air: they steal the drying salt and anything that shines. The odd rune hatchet the boilers lost */
      role: 'swarm',
      drops: [{ id: 'bone_chips', everyHours: 0.04, ch: 0.863, band: 'common' }, { id: 'gull_quill', everyHours: 0.25, ch: 0.138, band: 'uncommon' },
        { id: 'rune_hatchets', everyHours: 5.56, ch: 0.00621, band: 'rare' }],
      hp: 114, atk: 58, aim: 82, evasion: 30, def: 3, xp: 935, gp: [17, 50], formula: true },
    pan_fire: {
      name: 'Pan Fire', icon: '🔥', tier: 5, level: 80, cls: 'elemental', family: 'Elemental', speed: 3400,
      elements: { ember: 50, frost: -15 },
      /* the glass: the fire under a pan, walking, and it spits boiling salt. Frost puts it out. The spellbooks, and the legs */
      role: 'shooter',
      drops: [{ id: 'coal', everyHours: 0.08, ch: 0.432, band: 'common' }, { id: 'scald_salt', everyHours: 0.4, ch: 0.0863, band: 'uncommon' },
        { id: 'yew_spellbook', everyHours: 1.75, ch: 0.0197, band: 'scarce' },
        { id: 'rune_platelegs', everyHours: 1.75, ch: 0.0197, band: 'scarce' }, { id: 'wyvernhide_pants', everyHours: 1.75, ch: 0.0197, band: 'scarce' }, { id: 'sorcerer_pants', everyHours: 1.75, ch: 0.0197, band: 'scarce' }],
      hp: 109, atk: 77, aim: 114, evasion: 31, def: 3, xp: 1084, gp: [16, 48], formula: true },
    salt_boiler: {
      name: 'Salt Boiler', icon: '🧂', tier: 5, level: 82, cls: 'human', family: 'Human', speed: 2800,
      /* the tank: one of Krell's men, rake in hand, scalded and stubborn. The bodies, and the staves */
      role: 'brute',
      drops: [{ id: 'bones', everyHours: 0.06, ch: 0.822, band: 'common' }, { id: 'coal', everyHours: 0.16, ch: 0.308, band: 'common' }, { id: 'boilers_rake', everyHours: 0.5, ch: 0.0987, band: 'uncommon' },
        { id: 'yew_staff', everyHours: 1.25, ch: 0.0395, band: 'scarce' },
        { id: 'rune_platebody', everyHours: 1.25, ch: 0.0395, band: 'scarce' }, { id: 'wyvernhide_body', everyHours: 1.25, ch: 0.0395, band: 'scarce' }, { id: 'sorcerer_body', everyHours: 1.25, ch: 0.0395, band: 'scarce' }],
      hp: 179, atk: 57, aim: 72, evasion: 47, def: 20, xp: 1648, gp: [26, 79], formula: true },
    pan_priest_ancel: {
      name: 'Ancel', icon: '📿', tier: 6, level: 88, cls: 'human', family: 'Human', speed: 3000,
      /* the warder and the rare carrier: the Pyre Priest who keeps the pans and the spirits in them. The spirits rally to him. Kill him
         first. The gloves and belts, and his own censer */
      role: 'warder',
      drops: [{ id: 'big_bones', ch: 1, band: 'common' }, { id: 'magic_essence', everyHours: 0.7, ch: 0.493, band: 'common' }, { id: 'ancels_ladle', everyHours: 3, ch: 0.115, band: 'uncommon' },
        { id: 'rune_gauntlets', everyHours: 54.5, ch: 0.00634, band: 'rare' }, { id: 'wyvernhide_gloves', everyHours: 54.5, ch: 0.00634, band: 'rare' }, { id: 'sorcerer_gloves', everyHours: 54.5, ch: 0.00634, band: 'rare' },
        { id: 'rune_belt', everyHours: 54.5, ch: 0.00634, band: 'rare' }, { id: 'wyvernhide_belt', everyHours: 54.5, ch: 0.00634, band: 'rare' }, { id: 'sorcerer_belt', everyHours: 54.5, ch: 0.00634, band: 'rare' },
        { id: 'ancels_censer', everyHours: 47, ch: 0.00735, band: 'rare' }],
      hp: 256, atk: 103, aim: 101, evasion: 57, def: 28, xp: 2534, gp: [38, 113], formula: true },
  },
  gpFit: { k: 0.7, why: 'Monsters here drop 30% less gold than the base formula and their loot sells for 30% less, like every hunting ground from the Glade on' },
  roster: {
    brine_spirit: 'swarm',     // the common majority
    pan_gull: 'swarm',         // the birds, many and quick
    pan_fire: 'glass',         // fragile, spits hard
    salt_boiler: 'heavy',      // the tank: slow, thick
    pan_priest_ancel: 'elite', // the bruiser and the rare carrier
  },
  /* THE PARTS (src/data/imbuements.js's rule: one a body, its book value 2 gold a Level of its dropper, raw) */
  items: {
    brine_crust: { n: 'Brine Crust', icon: '🧊', v: 154, raw: true, part: true },
    gull_quill: { n: 'Gull Quill', icon: '🪶', v: 156, raw: true, part: true },
    scald_salt: { n: 'Scald Salt', icon: '🧂', v: 160, raw: true, part: true },
    boilers_rake: { n: 'Boiler\'s Rake Head', icon: '🪮', v: 164, raw: true, part: true },
    ancels_ladle: { n: 'Ancel\'s Ladle', icon: '🥄', v: 176, raw: true, part: true },
    /* ANCEL'S CENSER (the designer, 2026-12-14): a named yew wand with Bane: Human (+40%, core-model.js MAX_BANE_MULT, Brill's Crossbow's
       and Hobb's Crosscut's grammar), the Mage's answer at Krell's Hold, where the men resist magic. Its stats are the wand's at rune
       (tools/gen-gear.mjs); never a Trait base (a named piece) */
    ancels_censer: { n: 'Ancel\'s Censer', icon: '🪄', v: 4050, type: 'weapon', slot: 'weapon', weaponType: 'magic', discipline: 'destruction', tier: 5, rarity: 'legendary',
      reqSkill: 'level', reqLv: 70, step: 4, bane: { class: 'human', mult: 1.4 }, effects: ['bane'] },
  },
  itemText: {
    brine_crust: 'A plate of white salt off a Brine Spirit. It is cold enough to hurt',
    gull_quill: 'A gray quill from a Pan Gull, stiff with salt',
    scald_salt: 'Salt a Pan Fire spat out. It is still hot',
    boilers_rake: 'The iron head of a salt rake, worn thin on one side',
    ancels_ladle: 'Ancel\'s brass ladle. He tastes every pan',
    ancels_censer: 'The censer Ancel swings over the pans. The smoke burns Krell\'s men as well as the spirits',
  },
  /* THE BAG (supplies.js BAG_GUIDE_BY_HUNT's shape): the Pyre Field's bag */
  bagGuide: { tier: 4,
    melee: { heal: { id: 'cooked_lobster', qty: 100 } },
    ranged: { heal: { id: 'cooked_lobster', qty: 80 }, ammo: { id: 'iron_arrows', qty: 5100 } },
    magic: { heal: { id: 'cooked_lobster', qty: 100 }, mana: { id: 'carrot_juice', qty: 40 }, ammo: { id: 'chalked_fire_rune', qty: 650 } } },
  /* THE PACK'S TEST FACTS. bridge: the walk's narrowest row (the Ford's grid). dropRef: the four the ground is built for (one-hunt-ladder.md),
     at the floor in the harness's own-tier set, as the Muster's (lane/v0312-grounds-design, the designer 2026-12-14). valueToday is COMPUTED
     the Muster's way, not a pre-conversion pin: that four's expected coin a head (5,791 g/h) and commons (700) plus the
     gear-faucet's half of the coin (2,896), the most the hour's worn gear may sell for. */
  checks: { bridge: [[22, 21], [23, 21], [24, 21], [25, 21], [26, 21], [27, 21], [28, 21], [29, 21], [30, 21], [31, 21], [32, 21], [33, 21], [34, 21], [35, 21], [36, 21]],
    dropRef: { roles: ['tank', 'ranger', 'mage', 'healer'], full: true }, valueToday: 9387 },
  map,
});
