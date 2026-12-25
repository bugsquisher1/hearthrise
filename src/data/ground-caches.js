// ════════════════════════════════════════════════════════════════════════
// src/data/ground-caches.js — THE GROUND CACHES: ONE SEALED CACHE A HUNTING GROUND, OPENED IN TOWN FOR A FEE (lane/hunt-drops-3, 2026-12-20;
// the approved drops redesign, Release 3; supabase/migrations/1438-ground-caches.sql).
//
// WHAT. Every open ground drops its own named cache about every `everyHours` hunted hours a hero (personal loot: each hero rolls its own), as
// one of the ground's OWN drop rows (src/data/hunt-grounds.js folds CACHE_DROPS last, so no earlier draw on the seeded stream moves). Opening
// one in town burns `feeHoursPm` of the ground's wage and shows `offers` things of different kinds; the hero keeps one:
//   gear   a Fine plain piece the ground drops, of the kind the opener wears (src/data/gear-cuts.js)
//   parts  `parts` of one of the ground's own parts (src/data/carry-parts.js)
//   bench  a Temper kit, an imbuement or Remains for the hearth flame (src/core/ground-caches.js benchOf)
//   coin   `coinHoursPm` of the ground's wage
// One cache in about `traitOneIn` shows a Trait piece of the ground in place of one of them, its slot and seat said before the pick, at the rank
// the ground's first depth rolls. Those pieces count in the Rare pace: found and opened together stay in DROP_HOURS.rarity.rare.band.
// EVERY NUMBER IS HOURS: the fee, the coin and the sealed cache's shop price are permille of an hour of src/data/wage.js at the ground's entry Level.
//
// A SEALED CACHE TRADES (no `bop`): the buyer opens it and the server rolls on the buyer's account. The shop buys one for `saleHoursPm`, less
// than the fee, so a cache is worth the most to a player who opens it.
//
// THE LOOT PLAN: Keep is Let me pick (the default); CACHE_PLANS open it in town and take the first kind the plan names that was offered; Sell
// sells it sealed. A Trait piece is always taken before any of them.
//
// Adding a ground: its name, line and art here (tools/gen-ground-caches.mjs --check and tests/ground-caches-db.mjs GC-4 are red while an open ground has none).
// PURE ESM. Data only.
// ════════════════════════════════════════════════════════════════════════
import { DANGER_GROUNDS, PAY } from './danger.js';
import { chanceOf, roundChance } from './drop-hours.js';
import { wageListPrice } from './wage.js';

export const CACHE = Object.freeze({
  /* hours a hero at the ground's reference kills; BAND_TARGETS.cache holds it to [1.5, 3]. A played four kills about a quarter faster than the
     reference (the Lab, six grounds, 288 hero hours: one every 1.6 h at an authored 2), so 2.4 is one about every two hunted hours */
  everyHours: 2.4,
  feeHoursPm: 100,      // what opening one burns (band 50 to 200)
  /* the coin offer. 333 -> 150 (security review 2026-12-20): at 333 a player taking coin from every cache added about 11% to a hunt's coin,
     against the drops design's 5% and a game already long on gold. At 150 coin on every cache nets about +2.5% (150 - 100 fee, every 2.4 h) */
  coinHoursPm: 150,
  saleHoursPm: 40,      // what the shop pays for a sealed one: under the coin offer's 50 over the fee, so opening pays best (was 70 with coin at 333)
  offers: 3,
  parts: 6,
  kitsFrom: 40,         // the ground Level a bench offer first holds Temper kits at
  kits: 3,              // Temper kits in a bench offer (TEMPER_STEPS.kitHoursPm: about a third of an hour's worth)
  remains: 100,         // Remains in a bench offer, about an hour and a half of a ground's
  traitOneIn: 15,       // one cache in so many offers a Trait piece (band 6 to 15)
  imbueAhead: 5,        // a bench offer may be an imbuement up to so many Levels over the ground's own
  imbues: 4,            // the imbuements nearest the ground a bench offer draws from, so a deep ground's cache never holds a shallow one's
  dayMax: 200,          // a server fuse, not a balance number: an account's caches in a UTC day (four heroes hunting all day find about 48)
  pressMax: 25,         // the most caches one planned press opens
});

/** The four kinds an offer may be, in the order a panel lists them. */
export const CACHE_KINDS = Object.freeze(['gear', 'parts', 'bench', 'coin']);
/** THE LOOT PLANS THAT OPEN (player_item_rules.loot_rule): the order each takes the offered kinds in. A Trait piece comes before any. */
export const CACHE_PLANS = Object.freeze({
  open_gear: Object.freeze(['gear', 'bench', 'parts', 'coin']),
  open_parts: Object.freeze(['parts', 'bench', 'gear', 'coin']),
  open_coin: Object.freeze(['coin', 'bench', 'parts', 'gear']),
});

const C = (name, text) => Object.freeze({ name, text });
/* ground id -> its cache's name and line */
export const GROUND_CACHES = Object.freeze({
  mill_cellar: C('Miller\'s Savings Jar', 'The miller hid it behind the flour and the rats found it first'),
  millrace_sewer: C('Tosher\'s Strongbox', 'A tosher wades the sewers for lost coin. This one never came back for the box'),
  meadowbrook_thicket: C('Lost Traveler\'s Trunk', 'Somebody dropped it running from the wolves'),
  coppercap_warrens: C('Foreman\'s Crate', 'The goblins keep the good finds away from the diggers'),
  mosslight_glade: C('Poacher\'s Sack', 'Tied shut and hung up where the bears can\'t reach'),
  quickthorn_maze: C('Visitor\'s Picnic Basket', 'Packed for one afternoon in the maze. Nobody ever opened it'),
  greenfire_smelter: C('Smelter\'s Firebox', 'The coals on top are still green. Whatever is under them hasn\'t melted'),
  hobbs_fell: C('Hobb\'s Pay Chest', 'Hobb pays his cutters out of it. He hasn\'t paid them in a while'),
  wickstead: C('Granary Barrel', 'The turncoats hid things under the flour'),
  ash_gardens: C('Sower\'s Urn', 'It\'s heavy for an urn that should hold nothing but ash'),
  bellstone_cut: C('Deserters\' Arms Crate', 'The company stamp is scratched off the side'),
  charwood: C('Collier\'s Coal Sack', 'There\'s coal on top and something else under it'),
  cobalt_delvings: C('Delver\'s Powder Keg', 'No powder left in it. The kobolds store things in the empties'),
  gallowgate: C('Body-Taker\'s Coffin', 'Nobody\'s in it. The body-takers move their loot in coffins'),
  hasks_ford: C('Hask\'s Toll Chest', 'Hask\'s men took a toll from everyone who crossed'),
  krells_hold: C('Gatekeeper\'s Chest', 'Krell\'s gatekeeper kept a share of whatever came in'),
  lime_kilns: C('Lime Burner\'s Barrel', 'There\'s something at the bottom, wrapped in oilcloth'),
  muster_barrows: C('Barrow Urn', 'The dead company was buried with its pay'),
  pyre_field: C('Provost\'s Chest', 'The Provost kept what the pyres didn\'t burn'),
  sallow_moss: C('Turf Cutter\'s Basket', 'Pulled out of the bog, still packed and tied shut'),
  the_icehouse: C('Frozen Barrel', 'Frozen solid. You can hear something move when you shake it'),
  the_slake: C('Bargeman\'s Crate', 'It washed up off one of the barges, still nailed shut'),
  the_tanyards: C('Brannock\'s Hide Chest', 'Mother Brannock kept the best hides and the money in here'),
});

const own = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);
export const cacheItemOf = (ground) => 'cache_' + ground;
/** The ground a cache item is of, or null for any other item. */
export const cacheGroundOf = (item) => { const g = typeof item === 'string' && item.startsWith('cache_') ? item.slice(6) : null; return g && own(GROUND_CACHES, g) ? g : null; };
/** The wage step a ground's cache is priced at: its entry Level. */
export const cacheStepOf = (ground) => DANGER_GROUNDS[ground].entryLevel;

/* the kills a head an hour the ground's rows are written at (src/core/drop-rate.js killsHeadHour reads the same row) */
const killsOf = (d) => [d.refKillsHead, PAY.refKillsHead].find((n) => Number(n) > 0);

/** ground id -> its one cache drop row (frozen). */
export const CACHE_DROPS = Object.freeze(Object.fromEntries(Object.keys(GROUND_CACHES).map((g) => [g, Object.freeze([Object.freeze({
  id: cacheItemOf(g), everyHours: CACHE.everyHours, ch: roundChance(chanceOf(CACHE.everyHours, killsOf(DANGER_GROUNDS[g]))), band: 'cache' })])])));

/** The cache item rows (src/data/items.js): `v` is the sealed price. */
export const CACHE_ITEMS = Object.freeze(Object.fromEntries(Object.entries(GROUND_CACHES).map(([g, c]) => [cacheItemOf(g),
  Object.freeze({ n: c.name, v: wageListPrice(CACHE.saleHoursPm, cacheStepOf(g)), type: 'cache', tag: 'cache', cacheOf: g })])));
/** The cache item lines (src/data/item-descriptions.js). */
export const CACHE_ITEM_DESC = Object.freeze(Object.fromEntries(Object.entries(GROUND_CACHES).map(([g, c]) => [cacheItemOf(g), c.text])));
