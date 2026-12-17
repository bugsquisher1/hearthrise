// ════════════════════════════════════════════════════════════════════════
// src/data/world/house-layouts.js — WHAT YOUR HOME LOOKS LIKE, FROM WHAT YOU OWN.
//
// HOUSE_TEMPLATES: which home map a property rung shows (the server's
// `property:` rung, HearthriseProperty.serverPropertyTier). The last row whose
// `fromTier` is at or below the rung wins; an unknown rung shows the first.
// Each rung past the cottage has its own home (lane/art-gen 2026-12-07, Tyler
// "upgrade the visual of the house when people do upgrades"): the cottage grown
// by ./home-stretch.js, bigger every rung, its layout the cottage's moved with
// the stretch so every piece keeps its painted cell.
//
// ROOM_LAYOUTS[map].rooms[roomId]: the furniture each rung of a room adds
// (`rungs[k]` is what rung k+1 adds; a room at rung r shows rungs 1..r). Rung 0
// shows a signpost on the first rung's first tile, pointing at the House
// screen. A rung beyond the authored list shows the whole list. Every room in
// the game's ROOMS table must have a row here with one entry per rung
// (tests/world-town-home.mjs), and the layout must lint as a map with every
// piece and every signpost placed at once (no overlap, nothing north of a
// south wall, every open tile still reachable).
//
// ROOM_LAYOUTS[map].bought: what the account bought outside the rooms (QA pass 11 F7, 12-targets section 13): the deed's signpost on the lane,
// its plate the deed's name; a stack of crates for each storage chest built, in the ladder's order; the house dummy once a skill of it is
// unlocked; and the hall's works (src/data/hall-works.js), one entry a work in its order, each with the pieces it stands in the yard. Each
// stands only on the server's word (home-scene.js boughtProps). A work is sold only once it has its entry here (tests/world-town-home.mjs).
//
// trophyMounts: the wall tiles where claimed bestiary trophies hang, highest
// stage first (HearthriseTrophies.wallRows), shown once the Trophy Room is
// built; TROPHY_MOUNT_SPRITES picks the mount by trophy stage.
// Display data only. Whole tiles, the map row's coordinates.
// ════════════════════════════════════════════════════════════════════════

import { HOME_STRETCH, homeTile } from './home-stretch.js';

const p = (id, x, y) => Object.freeze({ id, x, y });
const room = (rungs) => Object.freeze({ rungs: Object.freeze(rungs.map((r) => Object.freeze(r))) });
const work = (id, pieces) => Object.freeze({ id, pieces: Object.freeze(pieces) });

export const HOUSE_TEMPLATES = Object.freeze([
  Object.freeze({ id: 'cottage', map: 'home_cottage', fromTier: 0 }),
  Object.freeze({ id: 'homestead', map: 'home_homestead', fromTier: 1 }),
  Object.freeze({ id: 'farmstead', map: 'home_farmstead', fromTier: 2 }),
  Object.freeze({ id: 'manor', map: 'home_manor', fromTier: 3 }),
  Object.freeze({ id: 'keep', map: 'home_keep', fromTier: 4 }),
]);

export const TROPHY_MOUNT_SPRITES = Object.freeze({ 1: 'shield_wall', 2: 'banner', 3: 'swords_wall', 4: 'trophy_wolf' });

/* THE WINDOW A ROOM OPENS: a tap on one of its pieces or on its signpost (src/app/world-pane.js) opens the House screen, where rooms are
   built and improved, unless the room is the door to a window of its own: the Garden is the account's farm beds (src/data/perks.js), so it
   opens the Farm (audit 2026-11-18 A4: its signpost showed a hand and opened nothing). A room with no row here opens the House. */
export const ROOM_WINDOWS = Object.freeze({ garden: 'farm' });
/* ...and what was bought outside the rooms (ROOM_LAYOUTS bought): the crates the account's Storage, the dummy the Training window */
const BOUGHT_WINDOWS = Object.freeze({ chest: 'storage', dummy: 'training' });
/** The shell window a room's piece or signpost opens. */
export const roomWindowOf = (room) => (Object.hasOwn(ROOM_WINDOWS, room) ? ROOM_WINDOWS[room] : Object.hasOwn(BOUGHT_WINDOWS, room) ? BOUGHT_WINDOWS[room] : 'house');

const COTTAGE_LAYOUTS = Object.freeze({
  home_cottage: Object.freeze({
    building: 'cottage',
    bought: Object.freeze({ deed: p('signpost', 14, 8), chests: Object.freeze([p('crates', 3, 5), p('crates', 4, 8), p('crates', 5, 8), p('crates', 6, 8)]), dummy: p('dummy', 21, 7),
      /* the hall's works (src/data/hall-works.js HALL_WORKS.rows, the same order): work n stands once the server says n works are owned */
      works: Object.freeze([
        work('lamp_row', [p('lamppost', 5, 11), p('lamppost', 11, 11)]),
        work('woodpile', [p('woodpile', 1, 3)]),
        work('hall_well', [p('well', 1, 9)]),
        work('hen_coop', [p('wk_hen_coop', 20, 4)]),
        work('banner_poles', [p('ty_banner', 7, 11), p('ty_banner', 9, 11)]),
        work('notice_board', [p('noticeboard', 13, 12)]),
        work('scarecrow', [p('wk_scarecrow', 18, 5)]),
        work('archery_butt', [p('ty_archery_butt', 21, 4)]),
        work('gate_braziers', [p('hearth_brazier', 22, 11), p('hearth_brazier', 22, 13)]),
        work('bread_oven', [p('havora_bread_oven', 2, 12)]),
      ]) }),
    trophyMounts: Object.freeze([[5, 1], [6, 1], [4, 1], [3, 1], [11, 1], [12, 1]]),
    rooms: Object.freeze({
      kitchen: room([[p('hearth', 7, 2)], [p('bucket', 9, 2)], [p('herbs_hanging', 9, 1)], [p('counter', 5, 2)], [p('basket', 6, 3)]]),
      library: room([[p('bookshelf', 11, 2)], [p('desk', 11, 4)], [p('chair_side', 10, 4)], [p('candelabra', 12, 3)], [p('bookshelf', 10, 2)]]),
      trophy: room([[p('weapon_rack', 4, 2)], [p('armour_stand', 3, 6)], [p('display_case', 5, 6)], [p('dummy', 3, 8)], [p('swords_wall', 10, 1)]]),
      cellar: room([[p('barrels', 12, 8)], [p('apple_crate', 11, 8)], [p('flour_sack', 10, 8)], [p('sack_pile', 12, 7)], [p('sack_tall', 12, 6)]]),
      garden: room([[p('flower_bed', 17, 6)], [p('flower_bed', 18, 6)], [p('hedge', 19, 6)], [p('barrel_planter', 20, 6)], [p('bush', 21, 6)]]),
      forge: room([[p('forge', 16, 8)], [p('bellows', 17, 8)], [p('anvil', 18, 8)], [p('grindstone', 20, 8)], [p('barrel_stack', 19, 8)]]),
      workshop: room([[p('workbench', 16, 10)], [p('crates', 17, 10)], [p('chopping_block', 18, 10)], [p('cabbage_crate', 19, 10)], [p('cart_wheel', 15, 10)]]),
      shrine: room([[p('altar', 17, 13)], [p('candelabra', 16, 13)], [p('candelabra', 18, 13)], [p('candle', 17, 12)], [p('statue', 19, 13)]]),
    }),
  }),
});

/* A bigger home's layout is the cottage's, every piece and mount moved with the stretch (./home-stretch.js homeTile). */
const moved = (spec, q) => { const [x, y] = spec.tile(q.x, q.y); return p(q.id, x, y); };
function stretchedLayout(spec, c) {
  return Object.freeze({
    building: spec.building || c.building,
    bought: Object.freeze({ deed: moved(spec, c.bought.deed), chests: Object.freeze(c.bought.chests.map((q) => moved(spec, q))), dummy: moved(spec, c.bought.dummy),
      /* the hall's works move with the stretch too, unless the home names its own cells for a work (spec.works: { workId: [[x, y], ...] }) */
      works: Object.freeze(c.bought.works.map((w) => work(w.id, spec.works && spec.works[w.id] ? spec.works[w.id].map(([x, y], i) => p(w.pieces[i].id, x, y)) : w.pieces.map((q) => moved(spec, q))))) }),
    trophyMounts: Object.freeze(c.trophyMounts.map(([x, y]) => Object.freeze(spec.tile(x, y)))),
    rooms: Object.freeze(Object.fromEntries(Object.entries(c.rooms).map(([id, r]) => [id, room(r.rungs.map((rung) => rung.map((q) => moved(spec, q))))]))),
  });
}

/* ...but the grindstone keeps beside the barrels: the yard grows between their two columns. */
const stretchedTile = (spec, x, y) => { if (x !== 20 || y !== 8) return homeTile(spec, x, y); const [bx, by] = homeTile(spec, 19, 8); return [bx + 1, by]; };

/* A PAINTED HOME (the Manor, the Keep: their own grounds) moves the cottage's layout by its own rule: the indoor rooms keep their tiles in
   the home's first wing (laid out the cottage's size from the same corner), the yard's rooms move by the home's yard offset.
   The Manor's yard is a garden of gravel walks, so its pieces take cells of their own: the Garden's in the garden's beds, the Forge and
   the Workshop on the south lawn between the two door paths, the Shrine on the lawn before the rose arch. */
const MANOR_YARD = Object.freeze({
  '14,8': [27, 10], '21,7': [34, 13],
  '17,6': [29, 8], '18,6': [30, 8], '19,6': [34, 8], '20,6': [31, 8], '21,6': [36, 8],
  '16,8': [11, 18], '17,8': [12, 18], '18,8': [13, 18], '19,8': [14, 18], '20,8': [15, 18],
  '15,10': [10, 20], '16,10': [11, 20], '17,10': [12, 20], '18,10': [13, 20], '19,10': [14, 20],
  '16,13': [29, 15], '17,13': [30, 15], '18,13': [31, 15], '17,12': [30, 14], '19,13': [28, 15],
});
/* THE HALL'S WORKS IN A PAINTED HOME (lane/levels-homes 2026-12-17): cells of their own, each piece in its work's order (house-layouts
   COTTAGE_LAYOUTS works). The Manor: lamps by the hall's door, banners by the wing's, the braziers where the road leaves, the coop, butt and
   oven on the lawns, the scarecrow in a garden bed. The Keep: the braziers on the bailey's walk to the gate (the gatehouse hides its own cells), the rest in the bailey. */
const MANOR_WORKS = Object.freeze({
  lamp_row: [[18, 16], [20, 16]], woodpile: [[11, 16]], hall_well: [[22, 19]], hen_coop: [[37, 18]], banner_poles: [[7, 16], [9, 16]],
  notice_board: [[24, 21]], scarecrow: [[31, 11]], archery_butt: [[2, 17]], gate_braziers: [[38, 21], [36, 21]], bread_oven: [[4, 17]],
});
const KEEP_WORKS = Object.freeze({
  lamp_row: [[21, 17], [23, 17]], woodpile: [[2, 8]], hall_well: [[12, 19]], hen_coop: [[38, 19]], banner_poles: [[9, 17], [11, 17]],
  notice_board: [[14, 18]], scarecrow: [[42, 10]], archery_butt: [[41, 15]], gate_braziers: [[19, 19], [25, 19]], bread_oven: [[5, 20]],
});
/* ...and a grown home's own cells for the works the stretch would put by its own scenery: the Homestead's coop off its stone well, the
   Farmstead's well out from behind the oak and its coop, scarecrow and butt in the open field, clear of the farm's own coop and scarecrow */
const STRETCH_WORKS = Object.freeze({
  homestead: Object.freeze({ hen_coop: [[24, 2]] }),
  farmstead: Object.freeze({ hall_well: [[1, 9]], hen_coop: [[26, 11]], scarecrow: [[32, 11]], archery_butt: [[35, 11]] }),
});
const PAINTED_TILES = Object.freeze({
  home_manor: { building: 'manor_wing', tile: (x, y) => (x < 14 ? [x, y + 2] : MANOR_YARD[x + ',' + y]), works: MANOR_WORKS },
  home_keep: { building: 'keep_wing', tile: (x, y) => (x < 14 ? [x + 2, y + 4] : [x + 17, y + 4]), works: KEEP_WORKS },
});

export const ROOM_LAYOUTS = Object.freeze(Object.assign({}, COTTAGE_LAYOUTS,
  Object.fromEntries(HOME_STRETCH.map((spec) => ['home_' + spec.tier, stretchedLayout({ tile: (x, y) => stretchedTile(spec, x, y), works: STRETCH_WORKS[spec.tier] }, COTTAGE_LAYOUTS.home_cottage)])),
  Object.fromEntries(Object.entries(PAINTED_TILES).map(([map, spec]) => [map, stretchedLayout(spec, COTTAGE_LAYOUTS.home_cottage)]))));
