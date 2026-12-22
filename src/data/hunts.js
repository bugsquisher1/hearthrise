// ════════════════════════════════════════════════════════════════════════
// src/data/hunts.js — HUNTS AS NAMED AREAS (lane C1, game designer spec)
//
// A hunt is a place with a weighted monster mix. It is the ONE source: the
// engine reads it (src/core/hunt-spawn.js), the edge imports it literally, and
// Postgres gets `hr_hunts` / `hr_hunt_spawns` GENERATED from it by
// `node tools/gen-hunts.mjs` (`--check` fails the build on drift).
//
// ROW SHAPE (the client lane builds the picker from exactly this):
//   { id, name, theme, band: [min, max], spawns: [{ monster, w }], family, art }
//     id      [a-z0-9_]; NEVER a monster id (the server pointer is
//             active_kind='combat', active_id=<hunt id or monster id>)
//     band    Level band (CORE_NUMBERS Q9); band[0] is the floor: under it the hunt
//             warns; nothing refuses a Level and no monster's stats move for one
//             (Tyler 2026-11-04); band[1] is advisory
//     spawns  positive integer weights; every monster must exist in
//             src/data/monsters.js (the generator refuses unknown ids).
//             UNEVEN ON PURPOSE (Tyler 10-18, the Huntera model): a common majority,
//             a couple of uncommon creatures, one or two rare ones, so the bestiary of
//             a whole hunt takes longer than its commons. On a walked ground the weight
//             IS the head-count of its packs (at density 4 where it has the slider),
//             tests/hunt-core/forest-cave.mjs. A boss holds its room and is no weight.
//     rarity  'common' | 'uncommon' | 'rare' per spawn: the label the hunt card and
//             the bestiary show (RARITY_LABEL), never above a commoner spawn's weight
//     family  the dominant monster family, for the picker's grouping
//     art     the monster id whose art represents the area
//     region  the region it stands in (src/data/grounds/shape.js REGIONS); every row has one. A called room and the yard are Greenhaven's
//     standingFor  (post-Krell grounds only) the faction its hunting minutes pay standing to (src/data/factions.js)
//     travelS seconds of walking from town (Hunt Sessions, HR-2026-10-14): the
//             session earns and spends nothing while walking. A multiple of
//             the 10 s world tick, 0..300. EVERY ONE IS 0 (Tyler 2026-10-19:
//             "walk time needs to be there when we have destinations to walk
//             to through the town; until then no time needed"): the fight
//             starts the moment the hunt is entered (tests/supplies-catalogue.mjs H1).
//     staged  (optional) true = BUILT BUT NOT OPEN (§3.5: half-built stays hidden): its data,
//             ground, map grid and drop tables are done and fitted, its style-1 art is not
//             (the painted ground, the creatures' walks). The Hunts window never lists it
//             (src/shell/hunt-list.js), its map is STAGED_MAPS (no client draws it), and
//             gen-hunts / gen-hunt-sessions leave it out of the server catalogue, so
//             hr_hunt_enter refuses it. Opening it = art lands + this flag goes
//             (tests/hunt-core/forest-cave.mjs staged-until-art holds the pairing).
//     pull    how many foes the ground shows at once (its MOB density, 1..8)
//     respawnMs  the ground's SPAWN LIMIT: a pull is back this long after it
//             STARTED, whatever the hero does (Security design review
//             2026-10-14 item 1: the kill cap is a stateful cycle, never a
//             per-settle rate). Sized as pull x the reference hero's kill time
//             x 1.1, so a reference hero barely waits and a strong one is
//             capped by the ground. A smaller effective pull respawns sooner
//             in proportion (rule-subjects.js PULL_CAP). Generated into
//             hr_hunt_travel with the walk (tools/gen-hunt-sessions.mjs).
//             MILL CELLAR IS SPARSE ON PURPOSE (gather review finding 5): every
//             tier-1 foe lands a 1-point blow on half its swings (maxHit =
//             floor(atk x 0.45) = 1), so a level-1 hero loses ~12 HP a minute it
//             FIGHTS whichever foe it faces, and the kit's 20 Cooked Shrimp feed
//             about 12 minutes of fighting. The spawn mix cannot change that; the
//             time between foes can. At 60 s a fresh kit hero hunts ~35 minutes
//             on the kit with no fall (tests/hunt-sessions-settle.mjs FRESH),
//             and the ground is the review's "cheapest, best at gathering" row.
//
// TRAINING: a single-monster fight is the one-spawn hunt `trainingHunt(id)`
// below — same shape, generated, never stored. Its pointer is the monster id
// itself, which is why every fight that existed before this file prices
// byte-identically (a one-spawn pick draws nothing from the RNG).
//
// GROUND PACKS (lane/b-ground-pack): a new ground is a folder under src/data/grounds, not a row here. HUNTS is the rows below
// and then every pack's hunt (src/data/grounds/index.js), its id the pack's and `staged` while the pack is.
// ════════════════════════════════════════════════════════════════════════
import { GROUND_PACKS } from './grounds/index.js';
import { CATACOMB_WING_HUNTS } from './catacomb-wings.js';
import { TRAINING_PLACES, TRAINING_SKILLS, trainingHuntId } from './training.js';
import { SKILLS_DEF } from './skills.js';
import { TOWER_RULES, CATACOMB_RULES, CATACOMB_WINGS } from './tower.js';
import { WORLD_BOSS_HUNTS } from './world-boss.js';
import { say } from './lang.js';

const BASE_HUNTS = Object.freeze([
  {
    id: 'mill_cellar', region: 'greenhaven', name: 'Mill Cellar', theme: 'Rats, slimes and wasps live in the damp cellar under the mill.',
    band: [1, 8],
    spawns: [{ monster: 'rat', w: 3, rarity: 'common' }, { monster: 'slime', w: 1, rarity: 'uncommon' },
      { monster: 'hive_wasp', w: 1, rarity: 'rare' }],
    family: 'Vermin', art: 'rat', travelS: 0, pull: 1, respawnMs: 60000,
  },
  {
    id: 'bramble_edge', region: 'greenhaven', name: 'Bramble Edge', theme: 'Wolf cubs, boars and mandrakes live where the fields meet the brambles.',
    band: [0, 15],
    spawns: [{ monster: 'small_wolf', w: 4 }, { monster: 'wild_boar', w: 3 }, { monster: 'mandrake', w: 3 }],
    family: 'Mammal', art: 'small_wolf', travelS: 0, pull: 3, respawnMs: 42000,
  },
  {
    id: 'goblin_warren', region: 'greenhaven', name: 'Goblin Warren', theme: 'Goblins and kobolds hide down here with all the pots they stole.',
    band: [0, 15],
    spawns: [{ monster: 'goblin', w: 6 }, { monster: 'kobold', w: 4 }],
    family: 'Humanoid', art: 'goblin', travelS: 0, pull: 5, respawnMs: 60000,
  },
  {
    id: 'ridge_camp', region: 'greenhaven', name: 'Ridge Camp', theme: 'Hobgoblins and gnolls camp on the ridge, and stags graze right past them.',
    band: [15, 99],
    spawns: [{ monster: 'hobgoblin', w: 4 }, { monster: 'gnoll', w: 4 }, { monster: 'stag', w: 2 }],
    family: 'Humanoid', art: 'hobgoblin', travelS: 0, pull: 5, respawnMs: 54000,
  },
  /* THE FIRST PARTY GROUND (week plan item 17, 2026-10-18). The mill race runs
     under the town here; its rats are the ones that climb into the Mill Cellar.
     A walked ground: its rooms, packs and route are src/data/hunt-grounds.js
     `millrace_sewer`, and its map is src/data/world/maps/millrace_sewer.js. The
     weights below are the pockets' head-count (the Rat King, a boss, is never a
     weighted spawn; he holds the last room). Its floor is 5, the Thicket's (lane/d-party-pace;
     Tyler 2026-11-18 "Yes, open at 5"): a four at 5-7 here earns about 1.6x the same heroes alone in the
     Thicket, so a party is sent below from 5 while a hero alone still starts in the Thicket. Its top 25 -> 19 (12-targets 8.3, lane/scale-grounds-sweep):
     inside tier 0, bronze its one base, so its Levels sit in one gear tier (29 7.5). */
  {
    id: 'millrace_sewer', region: 'greenhaven', name: 'The Sewer', theme: 'The mill race runs under town, and its rats follow the Rat King.',
    band: [5, 19],
    spawns: [{ monster: 'drain_rat', w: 6, rarity: 'common' }, { monster: 'culvert_bat', w: 4, rarity: 'uncommon' },
      { monster: 'sump_slime', w: 3, rarity: 'uncommon' }, { monster: 'kobold_tosher', w: 3, rarity: 'uncommon' },
      { monster: 'cistern_spider', w: 2, rarity: 'rare' }],
    family: 'Vermin', art: 'drain_rat', travelS: 0, pull: 4, respawnMs: 90000,
  },
  /* THE WOOD GROUND (Tyler 10-18; workbook H-001): a ring of clearings round the
     Meadowbrook, crossed once by a log bridge and once at the ford. Solo first (a
     friend may come along). Floor 5, not the workbook's 1: a walked ground loops through
     every pocket, so its floor is set by the den, and a fresh kit hero fell 3 times in its
     first minutes (tests/hunt-core/forest-cave.mjs --play); the Mill Cellar teaches 1-5. Walked: src/data/hunt-grounds.js `meadowbrook_thicket`.
     Weights are the pockets' head-count at density 1; Old Grayjaw holds the den. */
  {
    id: 'meadowbrook_thicket', region: 'greenhaven', name: 'Meadowbrook Thicket', theme: 'Gray wolves den in the thicket along the brook.',
    band: [5, 15],
    spawns: [{ monster: 'gray_wolf', w: 10, rarity: 'common' }, { monster: 'gray_whelp', w: 8, rarity: 'common' },
      { monster: 'briarcoat_wolf', w: 4, rarity: 'uncommon' }, { monster: 'dire_gray', w: 1, rarity: 'rare' }],
    family: 'Mammal', art: 'gray_wolf', travelS: 0, pull: 3, respawnMs: 60000,
  },
  /* THE ORE GROUND (Tyler 10-18; workbook H-005): the goblins' copper diggings,
     down over the Drop on a plank bridge and back up the ore-cart ramp. A party
     ground. Walked: src/data/hunt-grounds.js `coppercap_warrens`. Weights are the
     pockets' head-count at density 1; Chief Coppercap holds the last hall. */
  {
    id: 'coppercap_warrens', region: 'greenhaven', name: 'Coppercap Warrens', theme: 'Goblins dig copper here, and the pots on their heads are stolen.',
    band: [32, 50],
    spawns: [{ monster: 'goblin_scavenger', w: 10, rarity: 'common' }, { monster: 'goblin_digger', w: 7, rarity: 'uncommon' },
      { monster: 'goblin_skulker', w: 5, rarity: 'uncommon' }, { monster: 'hobgoblin_foreman', w: 1, rarity: 'rare' }],
    family: 'Humanoid', art: 'goblin_scavenger', travelS: 0, pull: 4, respawnMs: 90000,
  },
  /* THE SPRING GROUND (lane c-ground-16-31, designer 2026-10-21; Tyler's workbook H-003 place, levels 16-31):
     upstream of the Thicket, where the Meadowbrook rises from springs under the Warrens' copper hill. Solo
     first (up to three more may come). Between the Thicket's top (15) and the Warrens' floor (32), the band
     no ground served. Walked: src/data/hunt-grounds.js `mosslight_glade`. Weights are the pockets'
     head-count at density 4; Rook the Poacher holds the ruined spring-house. OPEN since its style-1 art
     landed (lane b-mosslight-art, 2026-10-22: the painted ground and the five creatures). */
  {
    id: 'mosslight_glade', region: 'greenhaven', name: 'Mosslight Glade', theme: 'The Meadowbrook rises here, and the copper water makes the moss glow.',
    band: [16, 31],
    spawns: [{ monster: 'carrion_crow', w: 10, rarity: 'common' }, { monster: 'walking_vine', w: 5, rarity: 'uncommon' },
      { monster: 'glade_poacher', w: 4, rarity: 'uncommon' }, { monster: 'brook_bear', w: 2, rarity: 'uncommon' }, { monster: 'goblin_sluicer', w: 2, rarity: 'rare' }],
    family: 'Vermin', art: 'carrion_crow', travelS: 0, pull: 4, respawnMs: 60000,
  },
  /* THE FARM GROUND (lane b-greenhaven-6, designer 2026-10-28; Greenhaven's sixth, Tyler 10-15): a burned farmstead on
     the Thicket road, where the Meadowbrook leaves the wood. Solo first (up to three more may come). The second solo
     ground for 8-18, where the Thicket was the only one (the 10-28 new-player walk: "one solo ground L6-15"), and the
     first door to tier-2 gloves, belts and jewellery. Walked: src/data/hunt-grounds.js `wickstead`. Weights are the
     pockets' head-count at density 4; the Turncoats, the rare spawn, carry the jewellery. STAGED until its painted
     ground lands (its creatures reuse shipped units: src/data/world/maps/wickstead.js). */
  {
    id: 'wickstead', region: 'greenhaven', name: 'Wickstead', theme: 'The Turncoats burned this farm and moved in. Rats took the granary.',
    band: [10, 18],
    spawns: [{ monster: 'granary_rat', w: 13, rarity: 'common' }, { monster: 'barn_spider', w: 4, rarity: 'uncommon' },
      { monster: 'barn_wasp', w: 3, rarity: 'uncommon' }, { monster: 'orchard_boar', w: 2, rarity: 'uncommon' }, { monster: 'turncoat', w: 2, rarity: 'rare' }],
    family: 'Vermin', art: 'granary_rat', travelS: 0, pull: 4, respawnMs: 60000,
  },
]);

/** A pack's hunt row: its id, and `staged` while the pack is. */
const packHunt = (p) => Object.freeze({ id: p.id, ...p.hunt, ...(p.status === 'staged' ? { staged: true } : {}) });
const taken = new Set(BASE_HUNTS.map((h) => h.id));
export const HUNTS = Object.freeze([...BASE_HUNTS, ...GROUND_PACKS.map((p) => {
  if (taken.has(p.id)) throw new Error('ground pack ' + p.id + ': hunt id ' + p.id + ' is already taken; a pack only adds');
  taken.add(p.id);
  return packHunt(p);
}), ...CATACOMB_WING_HUNTS.map((h) => {
  /* the Catacombs' two wings (src/data/catacomb-wings.js), staged with their pack */
  if (taken.has(h.id)) throw new Error('catacomb wing ' + h.id + ': hunt id is already taken');
  taken.add(h.id);
  return h;
})]);

/** The hunts a player can see and enter: every row not `staged`. */
export const OPEN_HUNTS = Object.freeze(HUNTS.filter((h) => h.staged !== true));

/* THE CALLED ROOMS (Call out, Tyler 2026-11-04; src/data/boss-calls.js): one room each, reached by one verb, hr_boss_call, and never listed: not in HUNTS, so no picker,
   advice line, tally task or spawn table reads them; only HUNT_INDEX below names them, for the top bar and the end card. The band is the ground's, so a server read
   ordered by floor finds the ground first. `spawns` names the called row for the facts; gen-hunts writes hr_hunts but no hr_hunt_spawns for it (a boss is never a spawn). */
export const CALLED_HUNTS = Object.freeze([
  Object.freeze({ id: 'millrace_sewer_called', region: 'greenhaven', name: 'The Rat King\'s Hall', theme: 'It\'s just you, the Rat King and a few of his rats in here.', called: true,
    band: Object.freeze([8, 25]), spawns: Object.freeze([Object.freeze({ monster: 'rat_king_called', w: 1 }), Object.freeze({ monster: 'drain_rat_called', w: 1 })]), family: 'Vermin', art: 'rat_king_called', travelS: 0, pull: 1, respawnMs: 600000 }),
  Object.freeze({ id: 'coppercap_warrens_called', region: 'greenhaven', name: 'Chief Coppercap\'s Hall', theme: 'Chief Coppercap sent his crew away so he can fight you himself.', called: true,
    band: Object.freeze([32, 50]), spawns: Object.freeze([Object.freeze({ monster: 'chief_coppercap_called', w: 1 }), Object.freeze({ monster: 'goblin_digger_called', w: 1 })]), family: 'Humanoid', art: 'chief_coppercap_called', travelS: 0, pull: 1, respawnMs: 600000 }),
]);

/* THE KEYED HALLS (src/data/boss-halls.js; the Krell's Hold design's engine piece 5): one room each, opened by one verb, hr_boss_hall_enter, with a
   Hall Key, and never listed: not in HUNTS, so no picker, advice line, tally task or spawn table reads them; HUNT_INDEX names them for the top bar
   and the end card. A hall's id is its ground's id and `_hall` (the close trigger's cheap test). A HALL PAYS like any ground: `hall: true`, never
   `called`. The rows are a ground pack's `hall` (src/data/grounds/shape.js), folded here: its hunt row, its `spawns` the room's boss and each
   kind of add once (for the facts: a hall's rows are never a spawn table), and `staged` while the pack is (Krell's Hall, krells_hold). */
/* A hall counts with its ground: its region, and the side its ground pays standing to (the board's Morrow Hills §5, "Counts with ground 6"). */
const placeOf = (h) => Object.freeze({ region: h.region, ...(h.standingFor ? { standingFor: h.standingFor } : {}) });
const hallSpawns = (g) => Object.freeze([...new Set(g.pockets.flatMap((p) => p.spawns.concat(p.adds)).map((s) => s.monster))].map((monster) => Object.freeze({ monster, w: 1 })));
export const HALL_HUNTS = Object.freeze(GROUND_PACKS.filter((p) => p.hall).map((p) => Object.freeze({ id: p.id + '_hall', ...p.hall.hunt, ...placeOf(p.hunt), hall: true,
  spawns: hallSpawns(p.hall.ground), ...(p.status === 'staged' ? { staged: true } : {}) })));
/** The halls a player can open: every row not `staged` (its pack is open). The server catalogue reads these. */
export const OPEN_HALL_HUNTS = Object.freeze(HALL_HUNTS.filter((h) => h.staged !== true));

/* THE TRAINING GROUNDS (src/data/training.js; Tyler 2026-11-08): one hunt per place and skill, reached by one verb, hr_training_start, and never listed:
   not in HUNTS, so no picker, advice line, tally task or spawn table reads them; HUNT_INDEX names them for the top bar and the end card. `train` says
   what the hunt trains; the ground (hunt-grounds.js TRAINING_GROUNDS) carries the same. The band is every Level, from 1 (a dummy keeps pace with its hero). */
const TRAINING_WORDS = Object.freeze({
  yard: Object.freeze({ name: 'Training Yard', theme: (s) => 'Train ' + s + ' on a yard dummy, paid by the hour' }),
  house: Object.freeze({ name: 'House Dummy', theme: (s) => 'Train ' + s + ' on the house dummy for free' }),
});
export const TRAINING_HUNTS = Object.freeze(Object.keys(TRAINING_PLACES).flatMap((place) => TRAINING_SKILLS.map((skill) => Object.freeze({
  id: trainingHuntId(place, skill), region: 'greenhaven', name: TRAINING_WORDS[place].name, theme: TRAINING_WORDS[place].theme(SKILLS_DEF[skill].name),
  train: Object.freeze({ place, skill }), band: Object.freeze([1, 200]), spawns: Object.freeze([Object.freeze({ monster: 'yard_dummy', w: 1 })]),
  family: 'Dummy', art: 'yard_dummy', travelS: 0, pull: 1, respawnMs: 10000 }))));

/* THE BURNING TOWER (src/data/tower.js; Tyler 2026-11-14): one hunt, reached by one verb, hr_tower_start, and never listed: not in HUNTS, so no picker,
   advice line, tally task or spawn table reads it; HUNT_INDEX names it for the top bar and the end card. `tower` marks it; the ground (hunt-grounds.js
   TOWER_GROUNDS) carries the same. Its `spawns` are the catalogue's placeholder (the engine fields each floor's own room: src/core/hunt/tower.js), and
   its band is every Level, from 1 (a floor reads like a Level, and nothing reads the hero's Level against it). The name and the theme are drafts (the
   board's §8 card line), not through the reader gate. */
export const TOWER_HUNTS = Object.freeze([Object.freeze({
  id: TOWER_RULES.hunt, region: 'greenhaven', name: 'The Burning Tower',
  theme: 'Every floor is harder than the last. The Hearth spits you out before anything can kill you, and it costs you nothing.',
  tower: true, band: Object.freeze([1, 200]), spawns: Object.freeze([Object.freeze({ monster: 'rat', w: 1 })]),
  family: 'Vermin', art: 'rat', travelS: 0, pull: TOWER_RULES.roomSize, respawnMs: TOWER_RULES.stairMs }),
  /* THE UNMARKED CATACOMBS' WINGS (src/data/tower.js CATACOMB_WINGS; Tyler 2026-11-16): the descent's two run grounds, each reached by one verb,
     hr_catacomb_start, and never listed, on the Tower's model (placeholder spawns, every Level from 1: the room is the dial). STAGED until the
     Catacombs' map ships to the client (src/data/world/maps STAGED_MAPS: the 165-185 hunting ground's pack is staged), so a scene routes a
     wing to the map it is fought on; the server serves them regardless (gen-hunts, gen-hunt-sessions read every run hunt). The theme is a
     draft, not through the reader gate. */
  ...CATACOMB_WINGS.map((w) => Object.freeze({
    id: w.hunt, region: 'greenhaven', name: 'Unmarked Catacombs, ' + w.name, staged: true,
    theme: 'Every room is deeper than the last. Keeper Dunn carries you up before anything can kill you, and it costs you nothing.',
    tower: true, band: Object.freeze([1, 200]), spawns: Object.freeze([Object.freeze({ monster: 'rat', w: 1 })]),
    family: 'Vermin', art: 'rat', travelS: 0, pull: CATACOMB_RULES.roomSize, respawnMs: CATACOMB_RULES.stairMs })),
]);

/** Null-prototype index by id: `HUNT_INDEX['constructor']` is undefined. */
export const HUNT_INDEX = Object.freeze([...HUNTS, ...CALLED_HUNTS, ...HALL_HUNTS, ...TRAINING_HUNTS, ...TOWER_HUNTS, ...WORLD_BOSS_HUNTS].reduce((acc, h) => { acc[h.id] = h; return acc; },
  Object.create(null)));

/* A single-monster fight's walk, by the foe's tier: 0 for every tier until the
   town has destinations to walk through (Tyler 2026-10-19; see travelS above). */
export const TRAINING_TRAVEL_S = Object.freeze({ 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 });

/* A single foe is back this long after it was engaged: one foe at a time, the
   same spawn limit for every tier (a training fight is a kill-time cap, not a
   farm). */
export const TRAINING_RESPAWN_MS = 10000;

/** The one-spawn hunt a single-monster fight is. Same shape as a HUNTS row. */
export function trainingHunt(monsterId, monster) {
  const m = monster || {};
  return {
    id: monsterId, name: m.name || monsterId, theme: say('Training'),
    band: [0, 99], spawns: [{ monster: monsterId, w: 1 }], family: m.family || null, art: monsterId,
    travelS: TRAINING_TRAVEL_S[m.tier] ?? TRAINING_TRAVEL_S[1],
    pull: 1, respawnMs: TRAINING_RESPAWN_MS,
  };
}
