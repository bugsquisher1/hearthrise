// tools/world-art/clip-picks-2026-12-09-morrow.mjs — the kept rolls of lane/art-gen-1209-morrow (see clip-facings-2026-12-09.mjs).
// The Morrow Hills' bodies' missing swings, falls and flinches, and the Barrow Knight's north-east fall (the Provost re-pours it).
// Each rolled from the body's shipped idle frame 0 (art/world-src/gen-2026-12-09/morrow/plan.mjs, v3), cleaned of the generator's
// sparks and flecks by morrow/clean.mjs (off-palette pixels and detached islands dropped, nothing moved), ranked by rank.mjs, read at x2.
// [set, sprite id, clip, facing, frames folder relative to art/world-src/gen-2026-12-09/m-hits/, lay (raw frame indices in play order)].
const M = '../morrow/clean/';
const A = [0, 2, 3, 4, 5, 8], D = [0, 2, 4, 6, 7, 8], H = [0, 1, 2, 3, 4];
export const M9_PICKS = Object.freeze([
  ['muster', 'barrow_knight', 'death', 'ne', M + 'sample/barrow_knight/death/north-east-r1', [0, 2, 3, 4, 5, 7, 8]],
  ['oxroadfolk', 'coal_runner', 'attack', 'ne', M + 'c2/coal_runner/attack/north-east-r1', A],
  ['oxroadfolk', 'coal_runner', 'attack', 'sw', M + 'r2/coal_runner/attack/south-west-r5', A],
  ['oxroadfolk', 'dead_teamster', 'attack', 'ne', M + 'c3/dead_teamster/attack/north-east-r2', A],
  ['oxroadfolk', 'dead_teamster', 'attack', 'sw', M + 'r2/dead_teamster/attack/south-west-r6', A],
  ['oxroadfolk', 'drover', 'attack', 'ne', M + 'c3/drover/attack/north-east-r1', A],
  ['oxroadfolk', 'drover', 'attack', 'sw', M + 'c3/drover/attack/south-west-r2', A],
  ['morrowfolk', 'slate_thrower', 'attack', 'ne', M + 'c1/slate_thrower/attack/north-east-r1', A],
  ['morrowfolk', 'slate_thrower', 'attack', 'sw', M + 'r2/slate_thrower/attack/south-west-r5', A],
  ['morrowfolk', 'stable_troll', 'attack', 'ne', M + 'c1/stable_troll/attack/north-east-r1', A],
  ['morrowfolk', 'stable_troll', 'attack', 'se', M + 'r2/stable_troll/attack/south-east-r4', A],
  ['morrowfolk', 'stable_troll', 'attack', 'sw', M + 'r2/stable_troll/attack/south-west-r4', A],
  ['morrowfolk', 'the_landlord', 'attack', 'ne', M + 'r2/the_landlord/attack/north-east-r4', A],
  ['morrowfolk', 'the_landlord', 'attack', 'sw', M + 'r2/the_landlord/attack/south-west-r5', A],
  ['morrowfolk', 'troll_brewer', 'attack', 'ne', M + 'r2/troll_brewer/attack/north-east-r4', A],
  ['morrowfolk', 'troll_brewer', 'attack', 'sw', M + 'c2/troll_brewer/attack/south-west-r1', A],
  ['morrowfolk', 'troll_picker', 'attack', 'ne', M + 'c2/troll_picker/attack/north-east-r2', A],
  ['morrowfolk', 'troll_picker', 'attack', 'sw', M + 'r2/troll_picker/attack/south-west-r4', A],
  ['oxroadfolk', 'yoke_ox', 'attack', 'ne', M + 'sample/yoke_ox/attack/north-east-r2', A],
  ['oxroadfolk', 'yoke_ox', 'attack', 'sw', M + 'c5/yoke_ox/attack/south-west-r1', A],
  ['oxroadfolk', 'wagonmaster', 'attack', 'ne', M + 'c3/wagonmaster/attack/north-east-r1', A],
  ['oxroadfolk', 'wagonmaster', 'attack', 'nw', M + 'c4/wagonmaster/attack/north-west-r3', A],
  ['oxroadfolk', 'wagonmaster', 'attack', 'se', M + 'c3/wagonmaster/attack/south-east-r1', A],
  ['oxroadfolk', 'wagonmaster', 'attack', 'sw', M + 'sample/wagonmaster/attack/south-west-r1', A],
  ['oxroadfolk', 'wagonmaster', 'death', 'ne', M + 'sample/wagonmaster/death/north-east-r1', D],
  ['oxroadfolk', 'wagonmaster', 'death', 'nw', M + 'c4/wagonmaster/death/north-west-r1', D],
  ['oxroadfolk', 'wagonmaster', 'death', 'se', M + 'c4/wagonmaster/death/south-east-r1', D],
  ['oxroadfolk', 'wagonmaster', 'death', 'sw', M + 'c4/wagonmaster/death/south-west-r2', D],
  ['oxroadfolk', 'wagonmaster', 'hit', 'e', M + 'c4/wagonmaster/hit/east-r1', H],
  ['oxroadfolk', 'wagonmaster', 'hit', 'n', M + 'c4/wagonmaster/hit/north-r1', H],
  ['oxroadfolk', 'wagonmaster', 'hit', 'ne', M + 'c5/wagonmaster/hit/north-east-r1', H],
  ['oxroadfolk', 'wagonmaster', 'hit', 'nw', M + 'c5/wagonmaster/hit/north-west-r2', H],
  ['oxroadfolk', 'wagonmaster', 'hit', 's', M + 'sample/wagonmaster/hit/south-r2', H],
  ['oxroadfolk', 'wagonmaster', 'hit', 'se', M + 'c5/wagonmaster/hit/south-east-r2', H],
  ['oxroadfolk', 'wagonmaster', 'hit', 'sw', M + 'c5/wagonmaster/hit/south-west-r3', H],
  ['oxroadfolk', 'wagonmaster', 'hit', 'w', M + 'c4/wagonmaster/hit/west-r1', H],
]);
