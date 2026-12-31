// ============================================================
// src/data/arena.js — THE ARENA'S NUMBERS AND ITS LOANED GEAR (src/core/arena/fight.js plays them)
//
// THE EVEN ARENA. A party of four of one account against another's, or four parties each for itself (ARENA_MODES). Every
// hero fights at ARENA_LEVEL in the kit of its weapon type (ARENA_KITS), so a week-old account and a year-old one meet on the same ground: what decides is who comes, with which weapon, on which
// Talents and Action Bar, against whom. Nothing a hero owns is read or spent.
//
// PURE ESM. Data only.
// ============================================================

import { FIRST_ROAD, roadOf } from './roads.js';
import { SPIRIT_BLADES, SWORD_ALONE } from './spirit-blades.js';

/** The Level every hero fights at, with its Talent points and its skills. */
export const ARENA_LEVEL = 40;
/** Heroes in a party. */
export const ARENA_HEROES = 4;

/** THE FIGHT'S OWN RULES (src/core/arena/fight.js, src/core/hunt/amount.js rivalBlow, targeting.js). */
export const ARENA_FIGHT = Object.freeze({
  /* a hero's blow at a hero: its weapon's share of the target's reference health, times this */
  pressurePm: 2300,
  /* how long a Challenge, or a throw that turns, keeps an enemy hero on the hero that used it */
  challengeMs: 4000,
  /* healing and shields are worth `healPm` of a hunt's until `fadeFromMs`, then lose `fadePerSecPm` a second down to `fadeMostPm` gone. Whole, a healer
     undid more than a fighter did, and a party without one never won (0 of 64); at 170 it wins about
     four in ten, and two healers about one in four */
  healPm: 170, fadeFromMs: 45000, fadePerSecPm: 16, fadeMostPm: 1000,
  /* THREE PARTIES OR MORE (arena-step.js): what lands on a party, permille, by how many others are after it; and the share of its health each
     standing hero gets back when its party puts another party's last hero down;
     how often a party after the weakest or the strongest looks again, and how far off a party may stand to be chosen */
  surroundedPm: Object.freeze([1000, 1000, 750, 600]), spoilsPm: 250, markMs: 4000, markTiles: 12, weakPm: 350,
  /* ULTIMATE ABILITIES: none before a hero has stood this long, so a fight opens before they decide it; and the longest one Stun, fear or shape may
     hold a hero (a toad for 14 s was a hero out of a fight of 45) */
  ultimateMs: 8000, heldMs: 3000,
});

/** AN ULTIMATE ABILITY AGAINST HEROES. Many wait for what only a hunt has (a Brute, a pack of three, five kills, a monster's cast) and were never used here:
    `when` is what it waits for in the arena in place of its own words, `begins` what a hero already holds for it as it comes in (the engine's own notes on
    its cooldowns: src/core/hunt/pack-state.js FULL, ultimates.js KEPT). */
const near = (n) => Object.freeze([Object.freeze({ metric: 'enemies_in_range', op: 'gte', value: n })]);
const hits = (n) => Object.freeze([Object.freeze({ metric: 'enemies_in_aoe', op: 'gte', value: n })]);
const row = (when, begins) => Object.freeze({ when, ...(begins ? { begins: Object.freeze(begins) } : {}) });
export const ARENA_ULTIMATES = Object.freeze({
  battering_ram: row(hits(1)), give_it_back: row(near(1)), one_for_each: row(near(1)), topple: row(near(1)), all_together: row(near(1)), dead_center: row(near(1)), turned_to_a_toad: row(near(1)), thrown_back: row(near(1)),
  every_blade: row(near(1)), twice_the_size: row(near(1)), dont_let_go: row(near(1)), dead_weight: row(near(1)), let_fly: row(near(1)),
  /* one enemy down fills the supper; what a healer has saved is half its most */
  harvest_supper: row(near(1), { '~full': 4 }), nothing_wasted: row(near(1), { '~saved': 1500 }),
});

const spots = (list) => Object.freeze(list.map(Object.freeze));
/** A side's four spots turned round the sand, as its heroes read it (sides.js turnOf): bit 1 east and west, bit 2 north and south. */
const turned = (list, turn, [x0, y0, x1, y1]) => spots(list.map(([x, y]) => [turn & 1 ? x0 + x1 - x : x, turn & 2 ? y0 + y1 - y : y]));
const field = (map, room, first, turns) => Object.freeze({ map, room: Object.freeze(room), turns: Object.freeze(turns), starts: Object.freeze(turns.map((t) => turned(first, t, room))) });

/** THE FLOORS: a map (src/data/world/maps/), its sand as a room [x0, y0, x1, y1], and each party's four spots, the front hero first. Every party
    starts on the first one's spots turned round, so no start is better than another. */
export const ARENA_FIELDS = Object.freeze({
  pit: field('arena', [11, 8, 29, 18], [[15, 13], [14, 11], [14, 15], [13, 13]], [0, 1]),
  /* (`stands`: where each party's flag flies) */
  flag_yard: Object.freeze({ ...field('arena_flags', [11, 8, 41, 20], [[17, 14], [16, 11], [16, 17], [15, 14]], [0, 1]), stands: spots([[13, 14], [39, 14]]) }),
  great_pit: field('arena_great', [11, 8, 31, 20], [[15, 12], [13, 11], [15, 10], [13, 9]], [0, 3, 1, 2]),
});

/** THE MODES: how many parties, on which field, and how long before the party with the larger share of its health left has won. With `backMs` the fallen
    return after that long, and the first party to put `toKills` enemies down wins, or the one with more when time is up; healing never fades there. */
export const ARENA_MODES = Object.freeze({
  duel: Object.freeze({ parties: 2, field: 'pit', limitMs: 180000 }),
  /* a duel the server matches, for a rating (3201-arena-ladder.sql) */
  ranked: Object.freeze({ parties: 2, field: 'pit', limitMs: 180000, ranked: true }),
  deathmatch: Object.freeze({ parties: 2, field: 'pit', limitMs: 240000, backMs: 7000, toKills: 15 }),
  /* the first party to carry the enemy's flag home `toFlags` times wins, or the one with more when time is up */
  flag: Object.freeze({ parties: 2, field: 'flag_yard', limitMs: 300000, backMs: 7000, toFlags: 3 }),
  last_party: Object.freeze({ parties: 4, field: 'great_pit', limitMs: 300000 }),
});

/** WHAT A HERO DOES WHERE FLAGS ARE CARRIED (core/hunt/arena-flags.js). A pick that names no job has its weapon type's (ARENA_JOB_OF). */
export const ARENA_JOBS = Object.freeze(['run', 'guard', 'fight']);
const JOBS = Object.freeze({ shield: 'run', javelin: 'run', ranged: 'guard', crossbow: 'guard' });
export const ARENA_JOB_OF = (weapon) => JOBS[weapon] || 'fight';
/** WHAT EACH HERO OF A PARTY REALLY DOES there: its own job, but a party always has a runner. With none, the first that fights runs, else the first of the
    others, a healer last; and where all four guarded, one more fights (one runner alone never got past three guards: 0 of 18 decided, 12 of 18 with it).
    Four Crossbows all guard: against four more nobody met, and no party without a Shield or a Javelin could ever score. */
export function arenaJobs(heroes) {
  const jobs = heroes.map((h) => (ARENA_JOBS.includes(h.job) ? h.job : ARENA_JOB_OF(h.weapon)));
  if (jobs.includes('run')) return jobs;
  const late = (n) => (heroes[n].weapon === 'restoration' ? 2 : 0) + (jobs[n] === 'fight' ? 0 : 1), order = heroes.map((_, n) => n).sort((a, b) => late(a) - late(b) || a - b);
  if (!jobs.includes('fight') && order.length > 2) jobs[order[1]] = 'fight';
  jobs[order[0]] = 'run';
  return jobs;
}
/** A FIGHT NOBODY IS HAVING ENDS after this long without a blow, a cast or a flag moved, as if its time were up. The longest lull of a real one is about 5 s. */
export const ARENA_QUIET_MS = 30000;
/** THE FLAGS: how fast a carrier runs beside its own pace, how long a dropped flag lies before it goes home by itself, how far a hero leaves its fight to
    send its own home, and how far from its stand a guard follows. */
export const ARENA_FLAG = Object.freeze({ carryPm: 800, lieMs: 12000, saveTiles: 6, guardTiles: 6 });

/** WHICH PARTY A PARTY GOES FOR when there is more than one to choose (arena-step.js). */
export const ARENA_AFTER = Object.freeze(['nearest', 'weakest']);

const HEAVY = { helmet: 'steel_helm', body: 'steel_platebody', pants: 'steel_platelegs', boots: 'steel_boots', gloves: 'steel_gauntlets', belt: 'steel_belt' };
const MEDIUM = { helmet: 'boarhide_helmet', body: 'boarhide_body', pants: 'boarhide_pants', boots: 'boarhide_boots', gloves: 'boarhide_gloves', belt: 'boarhide_belt' };
const LIGHT = { helmet: 'scholar_helmet', body: 'scholar_body', pants: 'scholar_pants', boots: 'scholar_boots', gloves: 'scholar_gloves', belt: 'scholar_belt' };
const kit = (role, armor, held) => Object.freeze({ role, equipment: Object.freeze({ ...armor, ...held }) });

/** THE LOANED KITS, one a weapon type (abilities.js DISCIPLINES): steel and what goes with it, no Trait, no Rare. */
export const ARENA_KITS = Object.freeze({
  shield: kit('tank', HEAVY, { weapon: 'steel_sword', shield: 'coppercap_shield' }),
  ...(SWORD_ALONE.archived ? {} : { sword: kit('melee_dps', HEAVY, { weapon: 'steel_sword' }) }),
  club: kit('melee_dps', HEAVY, { weapon: 'steel_warhammer' }),
  dual_axe: kit('melee_dps', HEAVY, { weapon: 'steel_hatchets' }),
  scythe: kit('melee_dps', HEAVY, { weapon: 'steel_scythe' }),
  javelin: kit('skirmisher', MEDIUM, { weapon: 'steel_javelin', shield: 'coppercap_shield' }),
  ranged: kit('ranger', MEDIUM, { weapon: 'willow_longbow', ammo: 'bronze_arrows' }),
  crossbow: kit('ranger', MEDIUM, { weapon: 'willow_crossbow', ammo: 'bronze_bolts' }),
  destruction: kit('mage', LIGHT, { weapon: 'willow_wand', shield: 'willow_spellbook' }),
  grimoire: kit('mage', LIGHT, { weapon: 'willow_grimoire' }),
  ...(SPIRIT_BLADES.live ? { [SPIRIT_BLADES.key]: kit('melee_dps', LIGHT, { weapon: 'steel_spirit_blades' }) } : {}),
  restoration: kit('healer', LIGHT, { weapon: 'willow_staff' }),
});
/** ARENA DAMAGE, permille of what the same blow is worth on a hunt: hunts pay weapons for packs, four heroes are no pack, so each weapon type has its own, and
    each mode its own row (where the fallen come back a Bow never stops shooting; where flags are carried a melee hero meets every carrier).
    Set by tools/arena/table.mjs --best and --weapons with each mode: every damage weapon wins about half its fights. The page shows it beside the weapon. */
const DEALT = Object.freeze({
  duel: Object.freeze({ shield: 1000, sword: 1190, club: 1340, dual_axe: 1250, scythe: 1050, spirit_blades: 1235, javelin: 1065, ranged: 1015, crossbow: 835, destruction: 690, grimoire: 790, restoration: 500 }),
  deathmatch: Object.freeze({ shield: 1000, sword: 1185, club: 1405, dual_axe: 1260, scythe: 1095, spirit_blades: 1400, javelin: 1070, ranged: 930, crossbow: 830, destruction: 615, grimoire: 785, restoration: 500 }),
  flag: Object.freeze({ shield: 1000, sword: 1080, club: 1195, dual_axe: 1100, scythe: 970, spirit_blades: 1085, javelin: 1120, ranged: 1055, crossbow: 915, destruction: 790, grimoire: 860, restoration: 500 }),
});
/** THREE OR FOUR OF ONE WEAPON deal less, permille by how many the party brings: four Bows won nine deathmatches in ten. */
const ALIKE = Object.freeze([1000, 1000, 1000, 950, 850]);
/** A TALENT TREE'S OWN SHARE of that, permille: a tree for packs meets four heroes, a tree for one enemy meets a healer. Set by tools/arena/table.mjs --trees. */
export const ARENA_TREES = Object.freeze({
});
/** What the hero at `i` of the party `heroes` ({ weapon, road }) deals in `mode`, permille. */
export function arenaDealt(mode, heroes, i) {
  const { weapon, road } = heroes[i], own = roadOf(road);
  return Math.round((DEALT[mode] || DEALT.duel)[weapon] * (ARENA_TREES[own && own.weapon === weapon ? road : FIRST_ROAD[weapon]] || 1000) / 1000 * ALIKE[heroes.filter((h) => h.weapon === weapon).length] / 1000);
}
export const ARENA_WEAPONS = Object.freeze(Object.keys(ARENA_KITS));

/** WHO A HERO GOES FOR FIRST: `tmode` the Target setting it plays (rule-subjects.js TARGET_MODES), `first` the role it takes before any other. */
export const ARENA_TARGETS = Object.freeze({
  leader: Object.freeze({ tmode: 'follow' }),
  nearest: Object.freeze({ tmode: 'nearest' }),
  weakest: Object.freeze({ tmode: 'weakest' }),
  healer: Object.freeze({ tmode: 'nearest', first: 'healer' }),
});

const foe = (id, rating, list, after = 'nearest') => Object.freeze({ id, rating, after, heroes: Object.freeze(list.map(([weapon, name, target = 'leader']) => Object.freeze({ weapon, name, target }))) });
/** THE HOUSE PARTIES: opponents that are always there, whoever else has saved a party. Their names are the page's (arena.house_<id>), their heroes' are here. `rating` is what beating one
    is worth on the ladder: it never moves. */
export const ARENA_HOUSE = Object.freeze([
  /* no healer: the one to beat first */
  foe('tollkeepers', 800, [['shield', 'Stannard'], ['club', 'Merrick'], ['crossbow', 'Isolt', 'weakest'], ['destruction', 'Quill']], 'weakest'),
  foe('weighhouse', 950, [['shield', 'Osk'], [SWORD_ALONE.archived ? SPIRIT_BLADES.key : 'sword', 'Pell'], ['crossbow', 'Dorrit'], ['restoration', 'Wynn']]),
  foe('fletchers', 1000, [['shield', 'Garrow'], ['ranged', 'Linnet', 'healer'], ['ranged', 'Tamsel', 'healer'], ['restoration', 'Hob']]),
  foe('ferrymen', 1050, [['javelin', 'Marl'], ['club', 'Bracken'], ['javelin', 'Reed'], ['restoration', 'Sedge']], 'weakest'),
  foe('chandlers', 1150, [['shield', 'Tallow'], ['destruction', 'Wick'], ['grimoire', 'Ashby'], ['restoration', 'Cerys']]),
  foe('woodcutters', 1100, [['shield', 'Birk'], ['dual_axe', 'Hollin', 'weakest'], ['scythe', 'Corrow'], ['restoration', 'Fenn']]),
]);
