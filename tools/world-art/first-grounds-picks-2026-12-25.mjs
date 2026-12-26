// tools/world-art/first-grounds-picks-2026-12-25.mjs — WHICH DRAWINGS THE FIRST GROUNDS' CREATURES WEAR (import-first-grounds-2026-12-25.mjs lays them).
//   from    the folder under moves/ · set, cls  its atlas set and size class (src/data/world/art-budget.js) · hover  a flier's height
//   takes   { clip: { facing | all: take } }, the second or third drawing where the first went wrong
//   newest  every facing lays the last take drawn of it, unless `takes` names one · shrink  a drawing made too large for its kind, brought to this share of it · strand  a thin tail keeps its colour through a shrink
//   clips   { clip: { lay, by: { facing: lay }, fps, hit } }, over the importer's own defaults · extra  clips past the five every creature has
//   swap    { clip: { facing: other clip } } · mirror  { clip: { facing: facing } }, for a creature the same on both sides
//   turn    { clip: { facing: facing } }, another facing's drawing as it is · melt  a body of ooze that sinks in these steps in place of a drawn death
//   lift    whole value steps up its ramps, for a body that sinks into its dark floor (build.mjs lockOf)
//   stir    how few pixels of its idle may move (idle-clip.mjs MIN_MOTION asks 12) · spindly  legs too thin to be read as feet: how far their tips may reach under the contact row
//   mark    [dx, dy]: the creature was drawn without its mark; moves/<from>/mark.json holds it on the still, whose corner sits here on the clips' canvas
//   also    palette colours its stills don't wear and its clips may (the inside of a mouth) · crumb  the smallest loose piece kept, a share of the body

/* a wide body fighting up and across turns its side to the fight, so its face and teeth show: from behind he was a brown back over the heroes */
const SIDE_ON = Object.freeze({ ne: 'e', nw: 'w' });

export const PICKS = Object.freeze({
  /* its flinch grew ears like a hare's from the third drawing on */
  cellar_rat: { from: 'cellar_rat', set: 'cellarfolk', cls: 'small_vermin', clips: { hit: { by: { s: [1, 2, 2, 1, 0], e: [1, 2, 3, 2, 1], ne: [1, 1, 0, 1, 0] } } } },
  /* a standing rat seen from behind threw its head back, and its bite turned it round (attack.2 is drawn again for that facing) */
  giant_rat: { from: 'giant_rat', set: 'cellarfolk', cls: 'hound', swap: { idle: { n: 'walk' } }, mirror: { death: { e: 'w' } } },
  /* it grew a horn at rest, a mouth of teeth in its south bite, and stood through its death on five facings: the same on both sides, it lays its west drawings there */
  grain_beetle: { from: 'grain_beetle', set: 'cellarfolk', cls: 'small_vermin', spindly: 5, swap: { idle: { s: 'walk', n: 'walk', nw: 'walk' }, attack: { s: 'hit' } },
    mirror: { idle: { se: 'sw', e: 'w', ne: 'nw' }, walk: { se: 'sw', e: 'w', ne: 'nw' }, attack: { se: 'sw' }, death: { s: 'sw', se: 'sw', n: 'w', ne: 'w', nw: 'e' } } },
  /* seen from behind its bite put a mouth on the wrong end, so it rears there instead; its south-east walk grew a hat */
  cellar_spider: { from: 'cellar_spider', set: 'cellarfolk', cls: 'hound', spindly: 6, takes: { death: { all: 2 } }, swap: { attack: { n: 'hit', ne: 'hit', nw: 'hit' } }, mirror: { walk: { se: 'sw' }, death: { ne: 'nw' } } },
  /* the boss a new hero learns the interrupt on. Seen from behind his strikes grew sparks and a second tail: there he rears (his own idle) and drops. His west bites
     blew fire and his front rear-up stood up as another beast, so those lay the other side's. */
  gnawler: { from: 'gnawler_s', set: 'cellarfolk', cls: 'miniboss', extra: ['windup', 'lunge', 'stagger'],
    takes: { windup: { s: 2 }, lunge: { s: 2 }, stagger: { s: 2 } },
    swap: { attack: { n: 'idle' }, hit: { n: 'idle' }, windup: { n: 'idle' }, lunge: { n: 'idle' }, stagger: { n: 'idle' } },
    mirror: { attack: { w: 'e', sw: 'se' }, hit: { e: 'w' }, lunge: { sw: 'se' }, stagger: { sw: 'se' } }, turn: { idle: SIDE_ON, attack: SIDE_ON, hit: SIDE_ON, windup: SIDE_ON, lunge: SIDE_ON, stagger: SIDE_ON },
    clips: { attack: { by: { n: [1, 2, 3, 2, 1, 0] } }, hit: { by: { n: [1, 2, 2, 1, 0] } }, windup: { lay: [1, 2, 3, 4, 5, 6], by: { s: [2, 3, 4, 5, 6, 7], n: [1, 2, 3, 4, 3, 4] } },
      lunge: { hit: 3, by: { s: [1, 2, 2, 4, 5, 6, 7, 8], n: [4, 3, 2, 1, 0, 0, 0, 1] } }, stagger: { by: { n: [4, 3, 2, 1, 0, 1, 0, 0] } } } },
  /* Tyler, 2026-12-25: "All the tails are disgusting let's remove that everything else is great". A plain red cloak falls down his back in every view. */
  rat_king_clan: { from: 'rat_king_plain', set: 'clanboss', cls: 'boss', crumb: 0.01, holdLegs: true,
    takes: { idle: { all: 3, e: '', n: '', w: '', se: '' }, walk: { all: 2, s: 3, sw: 3 }, attack: { all: 3 }, hit: { e: 3, nw: 3 }, death: { all: 2, s: 3, sw: 3 } },
    mirror: { attack: { e: 'w' } } },   // facing east the mace came out of his mouth
  /* THE SEWER. Eyes opened on the Drain Rat's back when it walked away, and a moon rose over two of its deaths. */
  sewer_rat: { from: 'drain_rat', set: 'sewerfolk', cls: 'hound', lift: 1, swap: { attack: { n: 'hit' } }, mirror: { idle: { ne: 'nw' } },
    clips: { walk: { by: { n: [1, 1, 0, 0, 1, 1, 0, 0] } }, attack: { by: { se: [1, 2, 3, 5, 6, 0] } }, death: { by: { n: [1, 2, 3, 4, 5, 6], se: [1, 2, 3, 4, 5, 6], sw: [1, 2, 3, 4, 5, 6] } } } },
  /* its wings turned brown from the side, and it never fell seen from behind */
  sewer_bat: { from: 'culvert_bat', set: 'sewerfolk', cls: 'great_flier', hover: 8, swap: { attack: { e: 'walk' } }, mirror: { attack: { w: 'e' }, hit: { w: 'e' }, death: { se: 'sw', nw: 'sw' } }, turn: { death: { ne: 'e', n: 's' } } },
  /* its death flashed blue and grew horns: it sinks into its own puddle instead */
  sewer_slime: { from: 'sump_slime', set: 'sewerfolk', cls: 'hound', lift: 1, melt: [0.94, 0.8, 0.64, 0.5, 0.38, 0.3, 0.24], swap: { idle: { ne: 'walk', nw: 'walk' } },
    mirror: { idle: { sw: 'se' }, walk: { sw: 'se' }, attack: { w: 'e' }, hit: { sw: 'se' } }, clips: { attack: { by: { nw: [1, 2, 2, 6, 7, 8] } }, hit: { by: { s: [4, 4, 5, 6, 0] } } } },
  /* three facings lost the lantern or the pole: each lays its other side's */
  sewer_kobold: { from: 'sewer_kobold', set: 'sewerfolk', cls: 'poled', mirror: Object.fromEntries(['idle', 'walk', 'attack', 'death', 'hit'].map((c) => [c, { sw: 'se', e: 'w', ...(c === 'attack' ? {} : { ne: 'nw' }) }])),
    turn: { attack: { nw: 'w', ne: 'e' } }, clips: { attack: { by: { n: [1, 2, 4, 8, 8, 0], se: [1, 2, 2, 5, 5, 8], w: [1, 2, 3, 6, 7, 8] } } } },
  /* drawn without the green glass on its back, which no clip could hold still, and marked again here; a flash burst from its flinch, so it ducks as its bite starts */
  sewer_spider: { from: 'cistern_plain', set: 'sewerfolk', cls: 'hound', spindly: 6, mark: [8, 12], mirror: Object.fromEntries(['idle', 'walk', 'attack', 'death', 'hit'].map((c) => [c, { se: 'sw', e: 'w', ne: 'nw' }])),
    swap: { hit: { s: 'attack' } }, clips: { walk: { by: { s: [1, 2, 3, 4, 4, 3, 2, 1], sw: [0, 4, 4, 5, 6, 7, 8, 8] } }, attack: { by: { w: [1, 2, 3, 5, 7, 8], sw: [1, 3, 4, 5, 5, 8] } }, hit: { by: { s: [1, 2, 2, 1, 0], sw: [1, 2, 2, 1, 0] } } } },
  /* MEADOWBROOK THICKET. */
  gray_whelp: { from: 'gray_whelp_b', set: 'forest', cls: 'vermin', newest: true, shrink: 2 / 3 },
  gray_wolf: { from: 'gray_wolf', set: 'forest', cls: 'beast', newest: true, shrink: 3 / 4 },
  briarcoat_wolf: { from: 'briarcoat_b', set: 'forest', cls: 'beast', newest: true, shrink: 3 / 4 },
  dire_gray: { from: 'dire_gray_b', set: 'forest', cls: 'beast_wide', newest: true, shrink: 7 / 8, lift: 2, mirror: { idle: { se: 'sw' } } },
  /* puffs of breath and a second tusk grew on three facings, and her harness came off as she bit: each of those lays its other side's */
  grayjaw: { from: 'grayjaw', set: 'forest', cls: 'miniboss', newest: true, mirror: Object.fromEntries(['idle', 'walk', 'attack', 'death', 'hit'].map((c) => [c, { se: 'sw', e: 'w', nw: 'ne' }])) },
  /* a plain wild boar, drawn beside the one with apple boughs on its back (moves/orchard_boar); from straight behind an ear grew into a paddle */
  orchard_boar: { from: 'orchard_boar_b', set: 'forest', cls: 'beast_wide', newest: true, shrink: 7 / 8, turn: Object.fromEntries(['idle', 'walk', 'attack', 'death', 'hit'].map((c) => [c, { n: 'ne' }])) },
  /* WICKSTEAD. */
  granary_rat: { from: 'granary_rat_b', set: 'stead', cls: 'hound', newest: true, shrink: 3 / 4, strand: true, spindly: 4 },
  barn_wasp: { from: 'barn_wasp', set: 'stead', cls: 'vermin_flier', newest: true, shrink: 5 / 8, hover: 6, mirror: { hit: { ne: 'nw' } } },
  barn_spider: { from: 'barn_spider', set: 'stead', cls: 'hound', newest: true, shrink: 3 / 4, spindly: 6, mirror: { hit: { se: 'sw' } } },
  turncoat: { from: 'turncoat_b', set: 'stead', cls: 'brute', newest: true, shrink: 3 / 4 },
});
