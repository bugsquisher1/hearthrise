// tools/world-art/first-grounds-picks-2026-12-25.mjs — WHICH DRAWINGS THE FIRST GROUNDS' CREATURES WEAR (import-first-grounds-2026-12-25.mjs lays them).
//   from    the folder under moves/ · set, cls  its atlas set and size class (src/data/world/art-budget.js) · hover  a flier's height
//   takes   { clip: { facing | all: take } }, the second or third drawing where the first went wrong
//   clips   { clip: { lay, by: { facing: lay }, fps, hit } }, over the importer's own defaults · extra  clips past the five every creature has
//   swap    { clip: { facing: other clip } } · mirror  { clip: { facing: facing } }, for a creature the same on both sides
//   stir    how few pixels of its idle may move (idle-clip.mjs MIN_MOTION asks 12) · spindly  legs too thin to be read as feet: how far their tips may reach under the contact row
//   also    palette colours its stills don't wear and its clips may (the inside of a mouth) · crumb  the smallest loose piece kept, a share of the body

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
    swap: { idle: { n: 'walk', nw: 'walk' }, attack: { n: 'idle' }, hit: { n: 'idle' }, windup: { n: 'idle' }, lunge: { n: 'idle' }, stagger: { n: 'idle' } },
    mirror: { idle: { ne: 'nw' }, attack: { w: 'e', sw: 'se', ne: 'nw' }, hit: { e: 'w', ne: 'nw' }, windup: { s: 'sw', nw: 'ne' }, lunge: { s: 'se', sw: 'se', nw: 'ne' }, stagger: { s: 'se', sw: 'se', nw: 'ne' } },
    clips: { attack: { by: { n: [1, 2, 3, 2, 1, 0] } }, hit: { by: { n: [1, 2, 2, 1, 0] } }, windup: { lay: [1, 2, 3, 4, 5, 6], by: { n: [1, 2, 3, 4, 3, 4] } },
      lunge: { hit: 3, by: { n: [4, 3, 2, 1, 0, 0, 0, 1] } }, stagger: { by: { n: [4, 3, 2, 1, 0, 1, 0, 0] } } } },
  rat_king_clan: { from: 'rat_king_clan', set: 'clanboss', cls: 'boss', crumb: 0.004, holdLegs: true,
    takes: { attack: { all: 3, e: 2, ne: 2 }, death: { all: 3, n: 2 }, walk: { all: 2 } } },
});
