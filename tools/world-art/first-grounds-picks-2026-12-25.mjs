// tools/world-art/first-grounds-picks-2026-12-25.mjs — WHICH DRAWINGS THE FIRST GROUNDS' CREATURES WEAR (import-first-grounds-2026-12-25.mjs lays them).
//   from    the folder under moves/ · set, cls  its atlas set and size class (src/data/world/art-budget.js) · hover  a flier's height
//   takes   { clip: { facing | all: take } }, the second or third drawing where the first went wrong
//   clips   { clip: { lay, by: { facing: lay }, fps, hit } }, over the importer's own defaults · extra  clips past the five every creature has
//   also    palette colours its stills don't wear and its clips may (the inside of a mouth) · crumb  the smallest loose piece kept, a share of the body

export const PICKS = Object.freeze({
  cellar_rat: { from: 'cellar_rat', set: 'cellarfolk', cls: 'small_vermin' },
  giant_rat: { from: 'giant_rat', set: 'cellarfolk', cls: 'hound' },
  grain_beetle: { from: 'grain_beetle', set: 'cellarfolk', cls: 'small_vermin' },
  cellar_spider: { from: 'cellar_spider', set: 'cellarfolk', cls: 'hound' },
  gnawler: { from: 'gnawler_s', set: 'cellarfolk', cls: 'miniboss', extra: ['windup', 'lunge', 'stagger'] },
  rat_king_clan: { from: 'rat_king_clan', set: 'clanboss', cls: 'boss', crumb: 0.004, holdLegs: true,
    takes: { attack: { all: 3, e: 2, ne: 2 }, death: { all: 3, n: 2 }, walk: { all: 2 } } },
});
