// tests/hunt-core/drop-tables.mjs — WHAT EVERY WALKED HUNT PAYS (Tyler 2026-10-14 loot ruling, 2026-10-20 drops +
// profit rulings, 2026-10-23 loot redesign). Run by run-all.mjs. Cases on the data, then plays on the real settle
// (play-ground.mjs: the hr-accrue accrueHunt the world tick runs, one fixed hunt seed, ten-minute windows), then mutants.
//
// EVERY WALKED GROUND IS ON THE LOOT BANDS (src/data/loot-bands.js; the Thicket the sample, Phase A, the other four in
// batches of 20 rows or fewer, Phase B, 2026-10-23). The old one-equipment-row model retired with its last ground.
//
//   loot-structure   every row names a band, in band order (Trophy last); at most 2 Commons over 15%, none on a boneless body with nothing a trade takes (COMMONS_PENDING monsters
//                    wait on the designer's trim), ONE Uncommon in (5%, 15%], every Scarce / Rare / Trophy row at 5% or
//                    less; a monster's Scarce armour is helmet / body / legs / boots in heavy, medium AND light, once each per
//                    slot it carries (weapons may join), wearable in the ground's band; a Trophy only on a boss. A REVEALED
//                    item (Rare, Trophy) is live (no dormant effect), has its pixel icon, is no Hearthfind, not
//                    'unique', not sold by a listed Shop row, a piece at its GROUND's base item Level (12-targets 8.3 b: the
//                    scale row's, or the scale grounds cut from an off-scale ground's rooms), and its
//                    dropper is no Hearthfind source (the checks lucky-finds and field-salvage make for their own rows)
//   slot-homes       each Scarce slot on a ground has ONE home a player can learn: one monster, or a named group of the
//                    ground's slow monsters (loot-bands.js LOOT_GROUPS); a monster carries at most two armour slots and one
//                    Scarce weapon (SLOT_LIMITS)
//   pending-rows     a row parked for an item not built yet (loot-bands.js PENDING_ROWS: the Kingsgrate) names a monster
//                    and a row it follows, sits in its band's odds, and its item does NOT exist (the day it does, the row moves)
//   sale-ladder      every armour line, weapon family and the spellbook sells tier by tier for no less than its lower twin
//   band-is-the-reveal  the roller (src/core/drops.js bandOf) reveals exactly the Rare and Trophy rows; Common, Uncommon and
//                    Scarce are standard drops; an unbanded old-roster row (a lucky or salvage find) reveals by its odds
//   build-coverage   each ground's Scarce rows cover helmet, body, legs and boots in all three weights (the tutorial excepted)
//   four-slots       no Common is an item nobody wants (a Common only the shop takes, or a retired drop: src/data/catalogue-coherence.js
//                    VENDOR_TRASH and RETIRED_DROPS; the junk cut, 2026-12-20), at most one bones row, and EXACTLY one
//                    part row (`part`, no other monster drops it, (5%, 15%], its book value from its Level: the imbuer's input
//                    once an imbuement row names it, src/data/imbue-rules.js; the old kind and tier left with lane/tp-im-steps)
//   gear-pace        (the floor hour, expected on its kills) each Scarce piece lands about once an hour per hero
//                    (BAND_TARGETS.scarce, Tyler 2026-10-23), for the reference group AND a party ground's second group
//                    (BAND_ALT); a fresh solo hero at the floor holds all four slots of EACH weight within GEAR_HOURS
//   rare-pace        each Rare item every 10-20 h per hero (a PENDING_ROWS row too, at the pace it will have);
//                    a named weapon only one hero of a four can hold (ONE_HOLDER) every 10-20 h for that hero, on the four's own floor hour
//   trophy-pace      each Trophy item every 125-150 h per hero, so a full Bestiary (x1.25) still waits 100 h
//   gear-faucet      the equipment's expected sale value (the trader's price, loot-bands.js VENDOR_GEAR_RATES by tier) per
//                    hero-hour is at most FAUCET of the coin
//   total-value      coin + commons + every Scarce / Rare / Trophy row's sale value per hero-hour is at most +25% over the
//                    group's value pinned before the conversion (TOTAL_TODAY, BAND_ALT.today)
//   reveal-path      (the real settle, a fresh GEAR_HOURS hunt) every Rare item credited rides the settle's rare-drop hint
//                    (the row the database journals as rare_drop and broadcasts), and no Scarce piece does; on a party
//                    ground every Rare unit a party of four gets also went through the party's rare roll
//   big-pull         (played at the pull that brings it) a Rare row on a monster only a bigger pull brings holds its band; the
//                    Keep's five Bear Pelts come within two played hours, wherever the bear stands (as built since lane/c-brook-bear)
//   floor-hour       at its band floor each non-starter ground's reference group plays its whole first hour (no death ends it)
//   warrens-floor    the Warrens' party of four at 32 and a lone own-tier Melee at the card's soloFrom live the hour on two seeds
//   caster-floor     the Sewer's party of four at its floor lives the hour and the Mage casts
//   ranger-floor     a crossbow Ranger in the party of four lives the hour at the Sewer and Warrens floors. Under the paid rung's
//                    gate (Ranged 9: the Sewer's floor) it shoots the free Bronze Arrows and buys none (09 4.18 call 5); at or over it
//                    (the Sewer in range, the Warrens) its shots are store Iron Bolts and it buys them. Margin and bill are printed
// NO PROFIT MOLDS (Tyler 2026-11-13): every margin here is PRINTED, never graded. The old +25% floors (profit-floor, and the
// warrens / caster / ranger margins) and their gold-only mutants are retired; a ground that pays badly is treated on its own.
//
// Prints the per-ground tables every run: the evidence. EVERY LOOT NUMBER IS PROVISIONAL (Tyler 2026-10-23): re-tuned
// after combat balance and the economy sims; a re-tune changes data, these rules stay.
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { readFileSync, existsSync } from 'node:fs';
import { makeReport, ROOT, plant } from './fixtures/h1.js';
import { sourceQuery } from '../../tools/lib/version-stamp.mjs';
import { caughtBy, missWhy } from '../_mutant-verdict.mjs';
import { casesDone } from '../_mutant-batch.mjs';

const V = sourceQuery(ROOT);
const imp = (root, p) => import(pathToFileURL(join(root, p)).href + V);

/* THE NUMBERS THE RULINGS NAME (the designer's picks inside them, stated once). */
const GEAR_HOURS = 6;           // "a few hours of hunting equips a new hero": every slot within 6 h at the floor
const FAUCET = 0.50;            // designer 2026-10-23, Tyler: gear's sale value at most half the coin
const TOTAL_RISE_MAX = 0.25;    // Tyler 2026-10-23: total value up to +25% over today's pinned numbers
/* TODAY'S PINNED VALUE: expected gold per hero-hour at the floor (coin as the settle rounds it, commons, and every row the
   band model puts at 5% or less, each at the trader's price with gear at full book), on the floor hour's kills, measured
   on next b7af6a9db before any ground converted. A conversion is held to +25% over its ground's row. RE-PINNED ONCE, by the formula
   (lane/b-ground-formula-2, Tyler 11-07 "nothing in the game is set in stone"; measured on its rows, the same method): the Glade 3834 -> 5043 (its
   coin x1.4 pays the food Tyler's x1.2 bite costs, so its floor nets over the Sewer party: forest-cave glade-between), the Warrens 4588 -> 7424
   and alone at 45 5226 -> 8427 (its coin x0.53 of its HP is the least that keeps harder-pays-more, Tyler 11-03, at 41 and 45: at the old pins the
   Warrens paid under the Glade for the same hero). Every other pin stands and every ground still reads under its +25%. */
/* mosslight_glade RE-PINNED 2026-11-12 (lane/d-solo-fifteen; was 5043): the Brook Bear became a heavy that stands in Vine Hollow as built and kept most of an
   elite's purse, so the Glade's value per hero-hour in the ladder kit read 6364, +26% on the old pin. RE-PINNED 2026-11-13 (lane/d-no-profit-molds; was 6364):
   the bear's hand-kept purse [13, 40] went back to the formula's [11, 32] when the +10% floor it served was retired (NO PROFIT MOLDS, Tyler 2026-11-13),
   so the same rule measures 6214 (-2%). The cause is that one row; the rest of the Glade is unchanged. */
/* mill_cellar RE-PINNED 2026-12-27 (was 1869): the four's rooms hold twice the rats (Tyler 2026-12-26, "Party of four fights first"), so an HOUR of it reads 5750. No hero
   plays that hour: the ground shuts at Level 5 and its boss sends the party home after one walk of about two minutes, some 480 gp a hero, once in its life
   (played 2026-12-26: 501, 503, 438 and 476), and security's read of 2026-12-27 found no way to farm it. */
const TOTAL_TODAY = Object.freeze({ mill_cellar: 5750, millrace_sewer: 3822, meadowbrook_thicket: 2707, coppercap_warrens: 7424, mosslight_glade: 6214,
  /* a NEW ground has no pre-conversion value: its pin is its neighbours' by floor, the Thicket (L5) to the Glade (L16)
     interpolated at Wickstead's L8 (lane b-greenhaven-6, designer 2026-10-28): 2285 + (3834 - 2285) x 3/11.
     RE-PINNED 2026-12-12 (was 2707): Wickstead's floor moved to Level 10 (the level curve's L8 -> 9 step, C6), so the same rule reads at L10:
     2285 + (3834 - 2285) x 5/11 = 2989. Its formula rows re-written for a Level 10 floor pay 3565 g a hero-hour, +19% on it.
     RE-PINNED 2026-12-22 (the early Levels: the Thicket's floor 5 -> 8, Wickstead's 10 -> 12), the same line read at each new floor: the Thicket
     2285 + 1549 x 3/11 = 2707 (it pays 3074, +14%), Wickstead 2285 + 1549 x 7/11 = 3271 */
  wickstead: 3271 });
const BUILD_SLOTS = Object.freeze(['helmet', 'body', 'pants', 'boots']);
const WEIGHTS = Object.freeze(['heavy', 'medium', 'light']);
const SLOT_WORD = Object.freeze({ helmet: 'helmet', body: 'body', pants: 'legs', boots: 'boots' });
const GEAR_TYPES = Object.freeze(['weapon', 'armor', 'offhand']);
const HOUR_BANDS = Object.freeze(['scarce', 'rare', 'trophy']);
/* The tutorial cellar teaches the pull with one slot: its Hive Wasp's helmets in three weights (build-coverage). */
const TUTORIAL = Object.freeze({ ground: 'mill_cellar' });
/* MOVED PARTS (2026-12-25): the Mill Cellar's slime and wasp left it for the tutorial's own five, and their two parts drop from the nearest kin on a ground people hunt,
   beside that monster's own part: these two rows by name, and no other monster may carry a second. */
const MOVED_PARTS = Object.freeze({ 'Sump Slime': 'sticky_core', 'Barn Wasp': 'hive_wasp_stinger' });
const movedPart = (m) => (m.drops || []).find((d) => d.id === MOVED_PARTS[m.name]);
/* ROOMS: a ground of rooms (hunt-grounds.js `rooms`: the Mill Cellar, Tyler 2026-12-25 "strictly for the tutorial") is one trip of about four minutes the server
   shuts behind the party, so the rules of a ground somebody farms by the hour (a part a kind, one home a slot, a band's pace) say nothing about it. */
/* NO TIER 8 (Tyler 2026-11-14: "after tier 7 we start getting unique with the itemization"; the board's "2026-11-14 The Morrow Hills"
   section 9). Dawnsteel is the last standard set: Krell's Hold drops tier 6 to its top, 110, and from there Carter's Rest's boots and
   legs (gloves and belts as Rares) and Lord Krell's bodies and helms finish tier 7 between them. A ground whose floor is 110 or more
   is past the standard ladder, so build-coverage does not ask it for a helmet, body, legs and boots in each weight. Every other band
   rule still reads it. */
const UNIQUE_GEAR_FROM = 110;
/* MONSTERS STILL OVER TWO COMMONS (the designer's trim, 2026-10-23): the Giant Rat's wheat, the Warrens' ore, ears
   and coal. SHRINK-ONLY: a monster leaves when its Commons are one product and at most one bones row. */
const COMMONS_PENDING = Object.freeze(['rat', 'goblin_scavenger', 'goblin_skulker', 'goblin_digger', 'hobgoblin_foreman', 'chief_coppercap']);
const BONES = Object.freeze(['bones', 'big_bones']);
const STARTER = Object.freeze(['mill_cellar', 'meadowbrook_thicket']);   // keep their gold (Tyler 10-20): printed, not floored
const PARTY = Object.freeze(['tank', 'ranger', 'mage', 'healer']);
/* WHO IS MEASURED AT THE FLOOR. The Sewer is the start flow's first real ground, entered from the cellar: a solo Melee
   in the smiths' ladder kit (weapon, helm, body) before anything here has dropped. The Warrens is a party ground whose
   floor kills the ladder kit in minutes, so its party of four wears the full own-tier set (play-ground fullSet). */
const REFERENCE = Object.freeze({
  mill_cellar: { roles: ['tank'], full: false },
  meadowbrook_thicket: { roles: ['tank'], full: false },
  millrace_sewer: { roles: ['tank'], full: false },
  coppercap_warrens: { roles: PARTY, full: true },
  /* the solo spring ground (lane c-ground-16-31): a solo Melee, PROPERLY EQUIPPED (Tyler 2026-11-07, "make it 20% harder": he took the
     measured cost that the ladder kit's helm and body drops to about +6% over its bill here, so the floor is judged in the full own-tier
     set, his 10-25 words; lane/b-ground-formula writes that 20%) */
  mosslight_glade: { roles: ['tank'], full: true,
    /* ...but its VALUE rules read the ladder kit TOTAL_TODAY was pinned in (3834, measured that way), like for like: the full kit kills faster and
       would read the same loot as a rise (lane/b-ground-formula). The pin is the formula's ladder-kit value (see TOTAL_TODAY). */
    valueFull: false },
  /* the farm ground (lane b-greenhaven-6): a solo Melee in the ladder kit at 8, the Thicket's second door */
  wickstead: { roles: ['tank'], full: false },
});
/* A LONE TANK IS THE RULER, NOT THE PLAYER (2026-12-22). The rows' chances were set on his kills on Balanced, so he measures on Balanced. His default stance
   is Defensive now, which slows him by a seventh, and nobody hunts as one hero: at the floors of the Sewer, Thicket, Glade, Ford, Icehouse, Warrens and
   Muster a four's pieces come at most 4% slower with the new defaults and up to 10% faster. The four-built grounds are judged on the four as it stands. */
const onRuler = (ref) => (ref.roles.length === 1 ? { options: () => ({ stance: 'balanced' }) } : {});
const GEAR_RUNS = Object.freeze(['meadowbrook_thicket', 'millrace_sewer', 'mosslight_glade', 'wickstead']);   // the fresh-hero grounds
/* THE PARTY GROUNDS' SECOND GROUP (a party ground is measured for a party at the floor AND solo): the Sewer's party of
   four at its floor in the full set, and the Warrens' lone hero at the card's soloFrom. `today` is that group's own
   pinned value (TOTAL_TODAY's method, next b7af6a9db). */
const BAND_ALT = Object.freeze({
  millrace_sewer: Object.freeze({ roles: PARTY, full: true, at: 'floor', today: 3422 }),
  coppercap_warrens: Object.freeze({ roles: Object.freeze(['tank']), full: true, at: 'soloFrom', today: 8427 }),
});
/* A NAMED WEAPON ONE HERO OF A FOUR CAN HOLD (2026-12-22). Loot is personal: each hero rolls a kill at 1/4, and gear of another way lands nothing
   (tests/named-finds.mjs NF-2 hunts it), so a lone tank's kills say nothing about how long its holder waits. Every account hunts as a four
   (Tyler 2026-12-12), so these rows are judged on the four's floor hour, per holder, in the same Rare band; the reference group's pace is not read. */
const ONE_HOLDER = Object.freeze({
  wickstead: Object.freeze({ wasp_sting: 'barn_wasp', farmhouse_crook: 'turncoat' }),
});
/* A GROUND WHOSE REFERENCE HOUR KILLS AT ANOTHER RATE THAN PLAYERS DO (2026-12-25). A row's chance is written for the kills a head an hour of the Danger
   scale, where every player hunts (danger.js refKillsHead; src/core/drop-rate.js). The lone tank below plays with no stance, off that scale, and on Hask's
   Ford he kills 235 a head an hour, not 150. So his hour reads the rows at refKillsHead / 235. Until 2026-12-25 the engine did it the other way round
   (rowsKillsHead: rows written for the 235, each kill on the scale paid 235 / 150 of them); a player's chance a kill is the same number, before and after. */
const OFF_SCALE_KILLS = Object.freeze({ hasks_ford: 235 });
const readChance = (M, gid, d) => (OFF_SCALE_KILLS[gid] && d.everyHours ? (d.ch * M.DG[gid].refKillsHead) / OFF_SCALE_KILLS[gid] : d.ch);
/* The party grounds whose Rare units must go through the party's rare roll (a GEAR_HOURS hunt at the floor). */
const PARTY_REVEAL = Object.freeze({
  millrace_sewer: Object.freeze({ roles: PARTY, full: true }),
  coppercap_warrens: Object.freeze({ roles: PARTY, full: true }),
});
/* The fresh hunt's seeds for reveal-path: the default first, then searched in this fixed order until a Rare drops. */
const FRESH_SEEDS = Object.freeze(['1234567890123', '987654321987', '424242424242']);
/* A TROPHY'S PACE is its boss's kill rate times its chance, and a boss dies about 20 times a played hour: one hour on one
   seed is quantized at about 5% a kill, a quarter of the band's width (the v0.2.38 merge, main's Follow fix, cost the
   Warrens party its 21st Chief at the default seed's hour mark: 154 h there, 146.5 h on every other seed). The Trophy
   band is judged on the boss's kills MEANED over the run's own seed and these (the same group, level and hour), never
   on one sample. Only a ground whose roster carries a Trophy row plays them. */
const TROPHY_SEEDS = Object.freeze(['12345', '987654321']);

async function load(root) {
  const SB = await imp(root, 'src/data/supply-basics.js');
  const art = await imp(root, 'src/data/item-art.js');
  return {
    MONSTERS: (await imp(root, 'src/data/monsters.js')).MONSTERS,
    ITEMS: (await imp(root, 'src/data/items.js')).ITEMS,
    HUNTS: (await imp(root, 'src/data/hunts.js')).HUNT_INDEX,
    G: await imp(root, 'src/data/hunt-grounds.js'),
    DG: (await imp(root, 'src/data/danger.js')).DANGER_GROUNDS,
    packs: (await imp(root, 'src/data/grounds/index.js')).GROUND_PACKS,
    IMB: await imp(root, 'src/data/imbuements.js'),
    LB: await imp(root, 'src/data/loot-bands.js'),
    GC: await imp(root, 'src/data/gear-cuts.js'),
    WEIGHT: (await imp(root, 'src/data/core-model.js')).ARMOUR_WEIGHT,
    live: (await imp(root, 'src/data/item-effects.js')).effectsAreLive,
    /* a boneless body's bones row (Tyler 10-25): its family's Hearth fuel */
    junk: await (async () => { const c = await imp(root, 'src/data/catalogue-coherence.js'); return new Set([...c.VENDOR_TRASH, ...c.RETIRED_DROPS]); })(),
    hfSources: new Set((await imp(root, 'src/data/hearthfind.js')).HEARTHFIND_TABLE.filter((r) => r.kind === 'monster').map((r) => r.id)),
    /* what a listed Shop row sells (catalogue-coherence: only a listed row is a door) */
    rungs: new Set((await imp(root, 'src/data/base-drops.js')).FIRST_WEAPON_IDS),
    shopSold: new Set(SB.SUPPLY_SHOP_OFFERS.filter((o) => SB.SHOP_SOLD_KINDS.includes(o.kind)).map((o) => o.item)),
    /* the pixel icon on disk, always read from the repo (a planted tree copies no images) */
    hasIcon: (id) => existsSync(join(ROOT, art.PIXEL_DIR + art.fileFor(id))),
    drops: await imp(root, 'src/core/drops.js'),
    vendor: (await imp(root, 'supabase/functions/hr-accrue/catalogue.js')).vendorPriceOf,
    ladders: (await imp(root, 'src/data/gear-tiers.js')).GEAR_LADDERS,
    scale: (await imp(root, 'src/data/danger.js')).DANGER_GROUNDS,
  };
}

/** The monster kinds a ground spawns at any density (every pocket's spawns and full pack). */
function rosterOf(ground) {
  const ids = new Set();
  for (const p of ground.pockets) for (const s of (p.pack || []).concat(p.spawns)) ids.add(s.monster);
  return [...ids].sort();
}
const weightOf = (M, it) => (it && it.type === 'armor' && BUILD_SLOTS.includes(it.slot) && M.WEIGHT[it.armourClass]) || null;

/* Why a revealed (Rare / Trophy) row's item may not be revealed, or null: the lucky-finds / field-salvage item rules. */
function revealWhy(M, tag, mid, d, gid) {
  const it = M.ITEMS[d.id];
  if (!M.live(it)) return tag + ' reveals ' + d.id + ', which declares a dormant effect';
  if (it.hearthfind) return tag + ' reveals ' + d.id + ', a Hearthfind (it has one door, hr_apply\'s hearthfind arm)';
  /* (a unique's sink is the forge. "Not tier 8" left with the uniques ladder past Dawnsteel, 12-targets 8.8: on 8.3 tier 8 is Cobalt, a
     standard tier, and the Roost's own base, lane/named-piece-drops) */
  if (it.rarity === 'unique') return tag + ' reveals ' + d.id + ', a unique (its sink is the forge, not a drop)';
  if (!M.hasIcon(d.id)) return tag + ' reveals ' + d.id + ', which has no pixel icon (the reveal shows it)';
  /* (a plain Level 10 rung is the Shop's on purpose since 2026-12-25, at its hours of wage, so a find is a saving, base-drops.js FIRST_WEAPONS) */
  if (M.shopSold.has(d.id) && !M.rungs.has(d.id)) return tag + ' reveals ' + d.id + ', which a listed Shop row sells (a drop it shortcuts)';
  if (M.hfSources.has(mid)) return tag + ' is a Hearthfind source and reveals ' + d.id + ' (two chase rolls on one kill)';
  /* ONE BASE A GROUND (12-targets 3.3 and 8.3 b; lane/scale-grounds-2): a revealed piece is its ground's base item Level, never the next
     tier's. The base is the GROUND'S, never its body's: a monster's `tier` is the old ladder's (tier 6 on Krell's Hold, the Roost and the
     Catacombs alike), so the old "its dropper's tier or one above" rule retired with that ladder (lane/named-piece-drops) */
  if (!it.slot) return null;
  const base = baseLevelOf(M, gid);
  if (base === null) return tag + ' reveals ' + d.id + ' on a ground with no base tier (off the Danger scale and cut into no scale ground, 12-targets 8.3 b)';
  return it.iL === base ? null : tag + ' reveals ' + d.id + ' at item Level ' + it.iL + ', not the ground base ' + base;
}
/* A GROUND'S BASE ITEM LEVEL (12-targets 8.3 b): its Danger scale row's `gearLevel`; for a ground off the scale whose rooms are cut into scale
   grounds (the Unmarked Catacombs, whose wings read its rows: catacomb-wings.js `rosterGround`), theirs, when they agree; else null. */
function baseLevelOf(M, gid) {
  const own = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);
  if (own(M.scale, gid)) return Number.isInteger(M.scale[gid].gearLevel) ? M.scale[gid].gearLevel : null;
  const cut = Object.entries(M.G.HUNT_GROUNDS).filter(([w, g]) => g.rosterGround === gid && own(M.scale, w)).map(([w]) => M.scale[w].gearLevel);
  return cut.length && cut.every((L) => Number.isInteger(L) && L === cut[0]) ? cut[0] : null;
}

const cases = {
  'loot-structure'(M) {
    for (const [gid, ground] of Object.entries(M.G.HUNT_GROUNDS)) {
      if (ground.rooms === true) continue;   // walked once, never farmed (ROOMS below)
      const band = M.HUNTS[ground.hunt].band;
      for (const id of rosterOf(ground)) {
        const m = M.MONSTERS[id], drops = m.drops || [], tag = gid + ': ' + id;
        if (!(Array.isArray(m.gp) && m.gp[1] > 0)) return tag + ' pays no gold';
        let last = -1, commons = 0, uncommons = 0, trophies = 0;
        const armour = [];
        for (let i = 0; i < drops.length; i++) {
          const d = drops[i], it = M.ITEMS[d.id];
          if (!M.LB.LOOT_BANDS.includes(d.band)) return tag + ' row ' + d.id + ' names band ' + JSON.stringify(d.band) + ', not one of ' + M.LB.LOOT_BANDS.join(', ');
          if (d.gear || d.lucky || d.salvage || d.champion) return tag + ' row ' + d.id + ' keeps an old-model flag';
          if (!it) return tag + ' drops unknown item ' + d.id;
          const bi = M.LB.LOOT_BANDS.indexOf(d.band);
          if (bi < last) return tag + ' lists ' + d.id + ' (' + d.band + ') after a ' + M.LB.LOOT_BANDS[last] + ' row: rows go in band order';
          last = bi;
          const T = M.LB.BAND_TARGETS[d.band];
          const ch = readChance(M, gid, d);
          if (T.odds ? !(ch > T.odds[0] && ch <= T.odds[1]) : !(ch > 0 && ch <= T.oddsMax)) return tag + ' ' + d.band + ' row ' + d.id + ' at ' + d.ch + ', outside the band\'s odds';
          if (d.band === 'common') commons++;
          if (d.band === 'uncommon') uncommons++;
          if (d.band === 'scarce') {
            if (!GEAR_TYPES.includes(it.type)) return tag + ' Scarce row ' + d.id + ' is not equipment';
            if (!(Number(it.reqLv) <= band[1])) return tag + ' drops ' + d.id + ' (req ' + it.reqLv + ') nobody in ' + band.join('-') + ' can wear';
            if (it.type === 'armor') {
              if (!weightOf(M, it)) return tag + ' Scarce armour ' + d.id + ' is not a helmet, body, legs or boots of one weight';
              armour.push(it);
            }
          }
          if (d.band === 'trophy') {
            trophies++;
            if (m.boss !== true) return tag + ' carries a Trophy row (' + d.id + ') and is no boss';
          }
          if (M.LB.REVEAL_BANDS.includes(d.band)) { const why = revealWhy(M, tag, id, d, gid); if (why) return why; }
        }
        if (commons > 2 && !COMMONS_PENDING.includes(id)) return tag + ' has ' + commons + ' Common rows, the rule is at most 2';
        if (uncommons !== 1 + (movedPart(m) ? 1 : 0)) return tag + ' has ' + uncommons + ' Uncommon rows, the rule is one (its part)';
        if (trophies > 1) return tag + ' has ' + trophies + ' Trophy rows, the rule is one per boss';
        /* every slot a monster carries comes in heavy, medium AND light, once each (one slot where the kills allow it;
           a fast-dying swarm may carry two, a slow trio may share one, to hold the hourly pace: gear-pace) */
        for (const slot of new Set(armour.map((it) => it.slot))) {
          const weights = armour.filter((it) => it.slot === slot).map((it) => weightOf(M, it)).sort().join(', ');
          if (weights !== [...WEIGHTS].sort().join(', ')) return tag + ' Scarce ' + SLOT_WORD[slot] + ' come in ' + weights + ': the rule is heavy, medium and light, once each';
        }
      }
    }
    return null;
  },
  'band-is-the-reveal'(M) {
    const sure = { chance: () => true, int: (a) => a };
    const rows = [{ id: 'c', ch: 0.5, band: 'common' }, { id: 'u', ch: 0.1, band: 'uncommon' }, { id: 's', ch: 0.01, band: 'scarce' },
      { id: 'r', ch: 0.01, band: 'rare' }, { id: 't', ch: 0.001, band: 'trophy' }, { id: 'o', ch: 0.01 }, { id: 'n', ch: 0.5 }];
    const want = { c: [false, 'common'], u: [false, 'uncommon'], s: [false, 'scarce'], r: [true, 'rare'], t: [true, 'trophy'], o: [true, 'rare'], n: [false, 'common'] };
    const out = M.drops.rollDropTable(rows, {}, sure);
    for (const [id, [rare, band]] of Object.entries(want)) {
      const ev = out.events.find((e) => e.id === id);
      if (!ev || ev.rare !== rare || ev.band !== band) return 'a ' + band + ' row rolled as ' + JSON.stringify(ev) + ', the rule is band ' + band + (rare ? ', revealed' : ', no reveal');
    }
    return null;
  },
  'build-coverage'(M) {
    for (const [gid, ground] of Object.entries(M.G.HUNT_GROUNDS)) {
      /* the tutorial room teaches the pull with one slot (the Hive Wasp's helmets, designer 2026-10-23) */
      if (gid === TUTORIAL.ground) continue;
      /* past the last standard tier a ground covers no build (UNIQUE_GEAR_FROM) */
      if (M.HUNTS[ground.hunt].band[0] >= (M.uniqueGearFrom ?? UNIQUE_GEAR_FROM)) continue;
      const have = new Set();
      for (const id of rosterOf(ground)) for (const d of M.MONSTERS[id].drops || []) {
        const w = d.band === 'scarce' && weightOf(M, M.ITEMS[d.id]);
        if (w) have.add(M.ITEMS[d.id].slot + ':' + w);
      }
      const miss = WEIGHTS.flatMap((w) => BUILD_SLOTS.filter((s) => !have.has(s + ':' + w)).map((s) => w + ' ' + SLOT_WORD[s]));
      if (miss.length) return gid + ': no Scarce row for ' + miss.join(', ');
    }
    return null;
  },
  'slot-homes'(M) {
    const groups = M.LB.LOOT_GROUPS, max = M.LB.SLOT_LIMITS;
    for (const [gid, ground] of Object.entries(M.G.HUNT_GROUNDS)) {
      if (ground.rooms === true) continue;   // walked once, never farmed (ROOMS below)
      const homes = {}, named = (groups[gid] || []).map((g) => [...g.monsters].sort().join());
      for (const id of rosterOf(ground)) {
        const rows = (M.MONSTERS[id].drops || []).filter((d) => d.band === 'scarce');
        const slots = new Set(rows.map((d) => weightOf(M, M.ITEMS[d.id]) && M.ITEMS[d.id].slot).filter(Boolean));
        const weapons = rows.filter((d) => M.ITEMS[d.id] && M.ITEMS[d.id].type !== 'armor').length;
        if (slots.size > max.armourSlots) return gid + ': ' + id + ' carries ' + slots.size + ' armour slots, the rule is ' + max.armourSlots;
        if (weapons > max.weapons) return gid + ': ' + id + ' carries ' + weapons + ' Scarce weapons, the rule is ' + max.weapons;
        for (const sl of slots) (homes[sl] = homes[sl] || []).push(id);
      }
      for (const [sl, at] of Object.entries(homes)) {
        if (at.length > 1 && !named.includes([...at].sort().join())) return gid + ': ' + SLOT_WORD[sl] + ' drop from ' + at.join(', ') + ', two homes and no named group (loot-bands.js LOOT_GROUPS)';
      }
      const used = new Set(Object.values(homes).filter((at) => at.length > 1).map((at) => [...at].sort().join()));
      const stale = (groups[gid] || []).find((g) => !used.has([...g.monsters].sort().join()));
      if (stale) return gid + ': the group "' + stale.name + '" is the home of no slot (its monsters do not carry one together)';
    }
    return null;
  },
  'pending-rows'(M) {
    for (const r of M.LB.PENDING_ROWS) {
      const m = M.MONSTERS[r.monster];
      if (!m) return r.id + ': its monster ' + r.monster + ' does not exist';
      if (M.ITEMS[r.id]) return r.id + ' exists now: move its row onto ' + r.monster + ' after ' + r.after + ' and out of PENDING_ROWS';
      if (!(m.drops || []).some((d) => d.id === r.after)) return r.id + ': ' + r.monster + ' has no ' + r.after + ' row to follow';
      const T = M.LB.BAND_TARGETS[r.band];
      if (!T || !(r.ch > 0 && r.ch <= (T.oddsMax || 0))) return r.id + ': band ' + r.band + ' at ' + r.ch + ', outside its odds';
    }
    return null;
  },
  'sale-ladder'(M) {
    for (const l of M.ladders) {
      let prev = null;
      for (const id of l.ids) {
        if (!id || !M.ITEMS[id]) continue;
        const p = M.vendor(M.ITEMS, id);
        if (prev && p < prev.p) return l.key + ': ' + id + ' sells for ' + p + ', under its lower-tier twin ' + prev.id + ' (' + prev.p + ')';
        prev = { id, p };
      }
    }
    return null;
  },
  'four-slots'(M) {
    const droppers = {};
    /* (a called boss is his ground boss again, stronger: his win drops that boss's own table, src/data/boss-calls.js, so he is not a second dropper) */
    for (const [mid, m] of Object.entries(M.MONSTERS)) if (m.called !== true) for (const d of m.drops || []) (droppers[d.id] = droppers[d.id] || new Set()).add(mid);
    for (const [gid, ground] of Object.entries(M.G.HUNT_GROUNDS)) {
      if (ground.rooms === true) continue;   // walked once, never farmed (ROOMS below)
      for (const id of rosterOf(ground)) {
        const m = M.MONSTERS[id], drops = m.drops || [];
        const parts = drops.filter((d) => M.ITEMS[d.id] && M.ITEMS[d.id].part === true && d !== movedPart(m));
        if (parts.length !== 1) return gid + ': ' + id + ' has ' + parts.length + ' part rows, the ruling is one';
        const d = parts[0], it = M.ITEMS[d.id];
        if (it.v !== M.IMB.imbueValueFor(m.level) || it.raw !== true) return gid + ': ' + d.id + ' book value ' + it.v + ' (raw ' + it.raw + '), the rule is ' + M.IMB.imbueValueFor(m.level) + ', raw';
        if (!(d.ch > M.IMB.IMBUE_DROP.above && d.ch <= M.IMB.IMBUE_DROP.max)) return gid + ': ' + id + ' part row at ' + d.ch + ', not in the uncommon band';
        if (droppers[d.id].size !== 1) return gid + ': ' + d.id + ' is dropped by ' + [...droppers[d.id]].join(', ') + ', the ruling is one monster';
        const boneRow = (x) => BONES.includes(x.id);
        if (drops.filter(boneRow).length > 1) return gid + ': ' + id + ' has two bones rows';
        /* an open ground only: a staged one answers the day it opens */
        const junk = !!M.G.OPEN_GROUNDS[gid] && drops.find((x) => x.band === 'common' && M.junk.has(x.id));
        if (junk) return gid + ': ' + id + ' drops ' + junk.id + ', a Common no trade, bench or flame takes';
      }
    }
    return null;
  },
};

/* ── THE PLAYS ─────────────────────────────────────────────────────────── */
const H = 3600000;
const pct = (n) => (n >= 0 ? '+' : '') + Math.round(n) + '%';
function marginOf(x) {
  const T = x.totals;
  return T.store > 0 ? ((T.coin + T.commons) / T.store - 1) * 100 : Infinity;
}
/* THE EXPECTED loot per hero-hour on the run's kills (the loot stream never moves a kill, so it is exact for the seed
   and stable under any drop-row change): coin as the settle rounds each kill's roll (hunt-rewards.js payKill), each
   row at the engine's own chance (drops.js effectiveDropChance, the whole kill for any party size since 2026-11-08) and the trader's price.
   `items` = band:id -> pieces per hero-hour; `gearBook` = the equipment at full book (the sell factor's evidence). */
function expectedLoot(M, P, monsters, x, n, bossKills, gid) {
  const per = 1 / n / (x.playedMs / H || 1);
  const out = { coin: 0, commons: 0, gear: 0, gearBook: 0, other: 0, items: {} };
  for (const [id, k] of Object.entries(x.killsBy)) {
    const m = monsters[id] || {};
    if (Array.isArray(m.gp)) {
      let t = 0;
      for (let v = m.gp[0]; v <= m.gp[1]; v++) t += v;
      out.coin += k * t / (m.gp[1] - m.gp[0] + 1) * per;
    }
    for (const d of m.drops || []) {
      const c = M.drops.effectiveDropChance({ ...d, ch: readChance(M, gid, d) }, { dropMult: m.dropBonus || 1 }), it = M.ITEMS[d.id] || {};
      const sold = k * c * P.vendorPriceOf(M.ITEMS, d.id) * per;
      if (!HOUR_BANDS.includes(d.band)) { out.commons += sold; continue; }
      const key = d.band + ':' + d.id;
      out.items[key] = out.items[key] || { id: d.id, band: d.band, perH: 0, from: [] };
      /* a Trophy row's pace on its boss's meaned kills (TROPHY_SEEDS), when they were played */
      const kp = d.band === 'trophy' && bossKills && Number.isFinite(bossKills[id]) ? bossKills[id] : k;
      out.items[key].perH += kp * c * per;
      out.items[key].from.push(id);
      if (M.LB.VENDOR_GEAR_TYPES.includes(it.type)) { out.gear += sold; out.gearBook += k * c * (Number(it.v) || 0) * per; } else out.other += sold;
    }
  }
  return out;
}

/* THE BANDS' RULES on one played floor hour (`label` names a party ground's second group). Answers the evidence. */
/* THE BOSS KILLS A TROPHY IS PACED ON: each roster boss carrying a Trophy row, its kills in `x`'s played time meaned
   with the same group's hour on each TROPHY_SEEDS seed (`rerun(secret)`), or null when the roster has no Trophy row. */
function bossKillsOf(M, monsters, gid, x, rerun) {
  const bosses = rosterOf(M.G.HUNT_GROUNDS[gid]).filter((id) => ((monsters[id] || {}).drops || []).some((d) => d.band === 'trophy'));
  if (!bosses.length) return null;
  const runs = [x, ...TROPHY_SEEDS.map((secret) => rerun(secret))];
  const hx = x.playedMs / H || 1;
  return Object.fromEntries(bosses.map((b) => [b, hx * runs.reduce((a, r) => a + (r.killsBy[b] || 0) / (r.playedMs / H || 1), 0) / runs.length]));
}

/* ONE DROP CHANCE A KILL FOR EVERYONE (Tyler 2026-11-09: "base drop chances should be the same all around"; a ruled contract change): a row's pace is
   judged at ONE sample point, the ground's reference group. A second group (BAND_ALT: the Sewer's party, the Warrens' lone hero at 45) reads the same
   chance at its own kill speed: its paces are printed, never judged (`judge` false), so a lone 45 who kills the Chief faster sees the Cauldron sooner. */
/* A BODY SEVERAL GROUNDS SHARE (the Unmarked Catacombs and its two wings stand the same five bodies, catacomb-wings.js): its row has ONE chance
   a kill everywhere (the ruling above), and the grounds kill it at their own speed (the Shrouded Pauper about 97 times a hero-hour at the Bone
   Wing's floor, 22 at the Flooded Wing's), so no one chance holds every ground's band. Such a row is judged at ONE sample point, the ground that
   pays it fastest (where a player farms it): there it holds the whole band, and everywhere it holds the band's floor (never faster than
   its band; every other ground is slower, so its pace is printed). `shared` = { '<band>:<id>': [{ gid, h, line }] }, filled here and judged by
   sharedPaces once every ground has played (lane/named-piece-drops). */
const sharedBodies = (M) => {
  const seen = {};
  for (const g of Object.values(M.G.HUNT_GROUNDS)) for (const id of rosterOf(g)) seen[id] = (seen[id] || 0) + 1;
  return new Set(Object.keys(seen).filter((id) => seen[id] > 1));
};
function bandRules(M, P, monsters, R, gid, x, n, today, label, bossKills, judge = true, shared = null) {
  const E = expectedLoot(M, P, monsters, x, n, bossKills, gid), list = Object.values(E.items), at = gid + (label ? ' (' + label + ')' : '');
  const bodies = shared ? sharedBodies(M) : null;
  const range = (band) => list.filter((p) => p.band === band && !p.pending).map((p) => 1 / p.perH);
  /* A parked row (PENDING_ROWS) is measured at the pace it will have on this run's kills. */
  const per = 1 / n / (x.playedMs / H || 1);
  for (const r of M.LB.PENDING_ROWS) {
    const k = x.killsBy[r.monster] || 0;
    if (k) list.push({ id: r.id, band: r.band, perH: k * Math.min(0.95, r.ch) * per, from: [r.monster + ', pending'], pending: true });
  }
  for (const band of HOUR_BANDS) {
    const T = M.LB.BAND_TARGETS[band], lo = T.hours[0] * (T.boostMax || 1), hi = T.hours[1];
    const rule = band === 'scarce' ? 'gear-pace' : band === 'rare' ? 'rare-pace' : 'trophy-pace';
    for (const p of list.filter((q) => q.band === band)) {
      const h = 1 / p.perH;
      const line = rule + ': ' + at + ' ' + (p.pending ? 'pending ' : '') + band + ' ' + p.id + ' (' + p.from.join(', ') + ') every ' + h.toFixed(2) + ' h per hero, outside ' + lo + '-' + hi + ' h';
      if (!judge || M.G.HUNT_GROUNDS[gid].rooms === true || (ONE_HOLDER[gid] || {})[p.id]) continue;   // ONE_HOLDER: judged by holderPaces
      /* a shared body's row: the band's floor here, its top where it is farmed (sharedPaces) */
      if (bodies && !p.pending && p.from.every((m) => bodies.has(m))) { R.ok(h >= lo, line); (shared[band + ':' + p.id] = shared[band + ':' + p.id] || []).push({ gid, h, hi, line }); continue; }
      R.ok(h >= lo && h <= hi, line);
    }
  }
  R.ok(E.gear <= FAUCET * E.coin, 'gear-faucet: ' + at + ' equipment sells for ' + Math.round(E.gear) + ' g/h, over ' + FAUCET + ' of the coin (' + Math.round(E.coin) + ' g/h)');
  const total = E.coin + E.commons + E.gear + E.other;
  R.ok(today > 0 && total <= (1 + TOTAL_RISE_MAX) * today, 'total-value: ' + at + ' pays ' + Math.round(total) + ' g per hero-hour, over +' + Math.round(TOTAL_RISE_MAX * 100) + '% on today\'s ' + today);
  /* THE SELL FACTOR the caps allow, measured: the largest share of book this ground's equipment could sell at. */
  const fmax = E.gearBook > 0 ? Math.min(FAUCET * E.coin, (1 + TOTAL_RISE_MAX) * today - E.coin - E.commons - E.other) / E.gearBook : Infinity;
  return { E, total, today, fmax, label: label || '', scarce: range('scarce'), rare: range('rare'), trophy: range('trophy'), pieces: list,
    pending: list.filter((q) => q.pending).map((q) => q.id + ' ' + (1 / q.perH).toFixed(1) + ' h') };
}
/* ONE_HOLDER's rows on the four's floor hour, meaned over the default seed and TROPHY_SEEDS: hours of hunting until the holder finds one.
   On the Danger scale at the ground's reference step, as a real hunt is: with no plan the pockets are pulled evenly and the kills by monster read wrong. */
function holderPaces(M, P, monsters, R, gid, level) {
  const rows = ONE_HOLDER[gid], out = [], [lo, hi] = M.LB.BAND_TARGETS.rare.hours;
  const runs = [undefined, ...TROPHY_SEEDS].map((secret) => P.run(gid, level, PARTY, { spanMs: H, fullSet: false, monsters, plan: { risk: 'steady', danger: M.DG[gid].refStep }, ...(secret ? { secret } : {}) }));
  for (const [item, mon] of Object.entries(rows)) {
    const row = (monsters[mon].drops || []).find((d) => d.id === item);
    const kills = runs.reduce((a, r) => a + (r.killsBy[mon] || 0) / (r.playedMs / H || 1), 0) / runs.length;
    const h = row ? PARTY.length / (kills * M.drops.effectiveDropChance(row, { dropMult: monsters[mon].dropBonus || 1 })) : Infinity;
    R.ok(h >= lo && h <= hi, 'rare-pace: ' + gid + ' (a four) rare ' + item + ' (' + mon + ') every ' + h.toFixed(2) + ' h for its holder, outside ' + lo + '-' + hi + ' h');
    out.push(item + ' ' + h.toFixed(1) + ' h');
  }
  return out;
}
/* A shared body's row holds its band's top on the ground that pays it fastest (bandRules' `shared`); answers each one's farm ground. */
function sharedPaces(R, shared) {
  const out = [];
  for (const [key, at] of Object.entries(shared)) {
    const best = at.reduce((a, b) => (b.h < a.h ? b : a));
    R.ok(best.h <= best.hi, best.line + ' (a body ' + at.map((a) => a.gid).join(', ') + ' share, judged where it is farmed)');
    out.push(key.split(':')[1] + ' ' + best.gid + ' ' + best.h.toFixed(1) + ' h (' + at.filter((a) => a !== best).map((a) => a.gid + ' ' + a.h.toFixed(1)).join(', ') + ')');
  }
  return out;
}

/* THE FRESH HERO: all four slots of each weight within GEAR_HOURS (realized on the real settle). A slot the run's own seed missed is
   played again on every FRESH_SEEDS hunt (`rerun(secret)`, the same hero, ground and hours) and must be held on EACH of them: one sample is
   a tail, as the Trophy's (TROPHY_SEEDS), never a verdict. lane/newcomer-pace (2026-12-11): the Thicket's own seed realized 0 Apprentice
   Robes of an expected 5.5 (168 Dire Grays at 0.033) once the first Levels' ramp moved the draw stream, where FRESH_SEEDS realize 4, 8
   and 7 and the base's curve 6, 7, 6 and 6. A slot with no source (the heavy boots mutant) or one a fresh hero meets about once misses
   on a re-run and stays red. */
function freshWeights(M, R, gid, x, rerun) {
  const heldOf = (run) => {
    const have = {};
    for (const [id, q] of Object.entries(run.heroItems[run.heroes[0]] || {})) { const it = M.ITEMS[id], w = weightOf(M, it); if (w && q > 0) (have[w] = have[w] || new Set()).add(it.slot); }
    return have;
  };
  const have = heldOf(x);
  let again = null;
  for (const w of WEIGHTS) {
    const miss = BUILD_SLOTS.filter((s) => !(have[w] && have[w].has(s)));
    if (miss.length && rerun && !again) again = FRESH_SEEDS.map((secret) => heldOf(rerun(secret)));
    const still = miss.filter((s) => !again || again.some((h) => !(h[w] && h[w].has(s))));
    R.ok(!still.length, 'gear-pace: a fresh hero at the ' + gid + ' floor has no ' + w + ' ' + still.map((s) => SLOT_WORD[s]).join(', ') + ' after ' + GEAR_HOURS + ' h'
      + (again ? ' (missed on its own seed and on ' + still.map((s) => again.filter((h) => !(h[w] && h[w].has(s))).length).join('/') + ' of ' + FRESH_SEEDS.length + ' more)' : ''));
  }
  return WEIGHTS.map((w) => w + ' ' + BUILD_SLOTS.filter((s) => have[w] && have[w].has(s)).length + '/4').join(', ') + (again ? ' (a miss re-played on ' + FRESH_SEEDS.length + ' seeds)' : '');
}
/* What a ground reveals: `only` the items only Rare / Trophy rows drop, `never` the items only standard rows drop. */
function revealSets(M, monsters, gid) {
  const reveal = new Set(), plain = new Set(), scarce = new Set();
  /* a plain piece's row lands as the piece or one of its cuts (src/data/gear-cuts.js landsAs, 30-gear-cuts.md): each is the row's */
  const g = M.G.HUNT_GROUNDS[gid];   // with the ground's own rows, which every creature on it carries (base-drops.js)
  for (const d of rosterOf(g).flatMap((id) => monsters[id].drops || []).concat(g.drops || [])) for (const x of M.GC.landsAs(d.id)) {
    (M.LB.REVEAL_BANDS.includes(d.band) ? reveal : plain).add(x);
    if (d.band === 'scarce') scarce.add(x);
  }
  return { reveal, scarce, only: [...reveal].filter((id) => !plain.has(id)), never: [...plain].filter((id) => !reveal.has(id)) };
}
/* REVEAL-PATH, A PARTY (Tyler 2026-10-14: the party's rare roll): every Rare unit a party of four is credited in a
   GEAR_HOURS hunt at the floor went through the rare roll and rides its winner's rare-drop hint; no standard drop does. */
function partyReveal(M, P, monsters, R, gid, L, roles, full) {
  const S = revealSets(M, monsters, gid), at = gid + ' (party of ' + roles.length + ')';
  const x = P.run(gid, L, roles, { spanMs: GEAR_HOURS * H, fullSet: full, monsters });
  const got = {}, hints = [];
  for (const k of x.heroes) { for (const [id, q] of Object.entries(x.heroItems[k] || {})) got[id] = (got[id] || 0) + q; hints.push(...(x.heroRares[k] || [])); }
  const count = (list, id) => list.filter((h) => h === id).length;
  R.ok(S.only.some((id) => got[id] > 0), 'reveal-path: ' + at + ' credited no Rare item in a ' + GEAR_HOURS + ' h hunt');
  for (const id of S.only) {
    R.ok((got[id] || 0) === count(hints, id), 'reveal-path: ' + at + ' credited ' + (got[id] || 0) + ' ' + id + ' with ' + count(hints, id) + ' rare-drop hint(s)');
    R.ok((got[id] || 0) === count(x.rareRolls, id), 'reveal-path: ' + at + ' credited ' + (got[id] || 0) + ' ' + id + ' through ' + count(x.rareRolls, id) + ' rare roll(s)');
  }
  for (const id of S.never) R.ok(count(hints, id) === 0 && count(x.rareRolls, id) === 0, 'reveal-path: ' + at + ' revealed or rolled ' + id + ', a standard drop');
  return S.only.filter((id) => got[id] > 0).map((id) => id + ' x' + got[id]).join(', ') + ' (' + x.rareRolls.length + ' rare rolls)';
}
/* REVEAL-PATH: a fresh hunt on the real settle (seeds searched in a fixed order until a Rare item is credited). */
function revealPath(M, P, monsters, R, gid, first) {
  const floor = M.HUNTS[M.G.HUNT_GROUNDS[gid].hunt].band[0];
  const { reveal, scarce, only, never } = revealSets(M, monsters, gid);
  const gotOf = (x) => x.heroItems[x.heroes[0]] || {};
  let x = first, n = 1;
  for (const secret of FRESH_SEEDS) {
    if (only.some((id) => gotOf(x)[id] > 0)) break;
    x = P.run(gid, floor, ['tank'], { spanMs: GEAR_HOURS * H, monsters, secret }); n++;
  }
  const got = gotOf(x), hints = x.heroRares[x.heroes[0]] || [], count = (id) => hints.filter((h) => h === id).length;
  R.ok(only.some((id) => got[id] > 0), 'reveal-path: ' + gid + ' credited no Rare item in ' + n + ' fresh ' + GEAR_HOURS + ' h hunts');
  for (const h of hints) R.ok(reveal.has(h), 'reveal-path: ' + gid + ' revealed ' + h + ', which no Rare or Trophy row drops');
  for (const id of only) R.ok((got[id] || 0) === count(id), 'reveal-path: ' + gid + ' credited ' + (got[id] || 0) + ' ' + id + ' with ' + count(id) + ' rare-drop hint(s)');
  for (const id of never) R.ok(count(id) === 0, 'reveal-path: ' + gid + ' revealed ' + id + ', a standard drop');
  R.ok([...scarce].some((id) => got[id] > 0), 'reveal-path: ' + gid + ' credited no Scarce piece in a fresh ' + GEAR_HOURS + ' h hunt');
  return n + ' hunt(s): ' + only.filter((id) => got[id] > 0).map((id) => id + ' x' + got[id] + ' (' + count(id) + ' hint)').join(', ');
}

/* A GROUND PACK'S OWN FACTS (lane/b-ground-pack phase 2): `key` of its checks, or the pack itself (key null) when it is one; undefined for a base ground. */
const packCheck = (M, gid, key) => {
  const p = (M.packs || []).find((x) => x.id === gid);
  if (p) return key ? (p.checks || {})[key] : p;
  /* a ground cut from a pack's rooms (the Catacombs' wings, src/data/catacomb-wings.js) states the same facts on its own row */
  const g = M.G.HUNT_GROUNDS[gid];
  return g && g.checks ? (key ? g.checks[key] : g) : undefined;
};

/* `only` (a mutant's ground list) plays just those grounds' floor hours; `fresh` adds their fresh-hero and party
   hunts (the realized gear-pace and the reveal-path). */
async function plays(M, P, monsters, R, print, only, fresh = !only) {
  const rows = [], shared = {};
  for (const gid of Object.keys(M.G.HUNT_GROUNDS)) {
    if (only && !only.includes(gid)) continue;
    /* a ground pack states its own reference group and value pin (src/data/grounds/<id>/pack.js checks.dropRef, checks.valueToday) */
    const ref = REFERENCE[gid] || packCheck(M, gid, 'dropRef');
    if (!ref) { R.ok(false, 'floor-hour: ' + gid + ' has no REFERENCE group' + (packCheck(M, gid, null) ? ' (its pack\'s checks.dropRef: { roles, full })' : '')); continue; }
    const floor = M.HUNTS[M.G.HUNT_GROUNDS[gid].hunt].band[0];
    const n = ref.roles.length;
    const x = P.run(gid, Math.max(1, floor), ref.roles, { spanMs: H, fullSet: ref.full, monsters, ...onRuler(ref) });
    const m = marginOf(x), T = x.totals, h = x.playedMs / H || 1;
    const row = { gid, floor, n, h, coin: T.coin / h / n, commons: T.commons / h / n, store: T.store / h / n, m, deaths: T.falls };
    rows.push(row);
    /* the margin is printed below, never graded (NO PROFIT MOLDS, Tyler 2026-11-13) */
    if (!STARTER.includes(gid)) R.ok(x.playedMs >= H && T.falls === 0, 'floor-hour: ' + gid + ' ended after ' + (x.playedMs / 60000).toFixed(0) + ' min at its floor, ' + T.falls + ' death(s) (' + T.ended.join(', ') + ')');
    /* the value and band rules read the kit the pin was measured in (REFERENCE valueFull), the floor hour the reference kit */
    const vFull = ref.valueFull === undefined ? ref.full : ref.valueFull;
    const xv = vFull === ref.full ? x : P.run(gid, Math.max(1, floor), ref.roles, { spanMs: H, fullSet: vFull, monsters, ...onRuler(ref) });
    const refKills = bossKillsOf(M, monsters, gid, xv, (secret) => P.run(gid, Math.max(1, floor), ref.roles, { spanMs: H, fullSet: vFull, monsters, secret, ...onRuler(ref) }));
    row.bands = bandRules(M, P, monsters, R, gid, xv, n, TOTAL_TODAY[gid] ?? packCheck(M, gid, 'valueToday'), '', refKills, true, shared);
    if (ONE_HOLDER[gid]) row.holders = holderPaces(M, P, monsters, R, gid, Math.max(1, floor));
    /* A PARTY GROUND's second group (the Sewer's party at the floor, the Warrens' lone hero at soloFrom) holds the bands too. */
    const alt = BAND_ALT[gid];
    if (alt) {
      const lv = alt.at === 'soloFrom' ? M.G.HUNT_GROUNDS[gid].soloFrom : floor;
      const xa = P.run(gid, lv, alt.roles, { spanMs: H, fullSet: alt.full, monsters });
      const altKills = bossKillsOf(M, monsters, gid, xa, (secret) => P.run(gid, lv, alt.roles, { spanMs: H, fullSet: alt.full, monsters, secret }));
      row.alt = bandRules(M, P, monsters, R, gid, xa, alt.roles.length, alt.today, alt.roles.length > 1 ? 'party of ' + alt.roles.length : 'alone at ' + lv, altKills, false);
      row.altLevel = lv;
    }
  }
  const farmed = sharedPaces(R, shared);
  const freshB = {}, partyB = {};
  if (fresh) {
    for (const [gid, pr] of Object.entries(PARTY_REVEAL)) {
      if (only && !only.includes(gid)) continue;
      partyB[gid] = partyReveal(M, P, monsters, R, gid, M.HUNTS[M.G.HUNT_GROUNDS[gid].hunt].band[0], pr.roles, pr.full);
    }
    /* THE FRESH HERO: a solo Melee in the ladder kit at the floor, GEAR_HOURS long; the hero levels as it plays. */
    for (const gid of GEAR_RUNS) {
      if (only && !only.includes(gid)) continue;
      const fl = M.HUNTS[M.G.HUNT_GROUNDS[gid].hunt].band[0];
      const x = P.run(gid, fl, ['tank'], { spanMs: GEAR_HOURS * H, monsters });
      const rerun = (secret) => P.run(gid, fl, ['tank'], { spanMs: GEAR_HOURS * H, monsters, secret });
      freshB[gid] = { held: freshWeights(M, R, gid, x, rerun), reveal: revealPath(M, P, monsters, R, gid, x) };
    }
  }
  if (!print) return;
  const span = (a) => (a.length ? Math.min(...a).toFixed(2) + '-' + Math.max(...a).toFixed(2) + ' h' : '-');
  console.log('  per hero per hour at the band floor, first hour | coin | commons | store | margin');
  for (const r of rows) {
    console.log('  ' + r.gid.padEnd(20) + ' L' + String(r.floor).padEnd(3) + (r.n > 1 ? 'party of ' + r.n : 'solo').padEnd(11) + String(Math.round(r.coin)).padStart(5)
      + String(Math.round(r.commons)).padStart(6) + String(Math.round(r.store)).padStart(6) + (Number.isFinite(r.m) ? pct(r.m) : 'no bill').padStart(9));
  }
  for (const B of rows.flatMap((q) => [Object.assign(q.bands, { gid: q.gid, floor: q.floor }), q.alt && Object.assign(q.alt, { gid: q.gid, floor: q.altLevel })]).filter(Boolean)) {
    const E = B.E, someRare = B.rare.length ? 1 / B.rare.reduce((s, hh) => s + 1 / hh, 0) : Infinity;
    const weight = (w) => w + ' ' + span(B.pieces.filter((pc) => pc.band === 'scarce' && weightOf(M, M.ITEMS[pc.id]) === w).map((pc) => 1 / pc.perH));
    console.log('  LOOT BANDS ' + B.gid + ' L' + B.floor + (B.label ? ' ' + B.label : ' (reference)') + ', expected per hero-hour: Scarce piece every ' + span(B.scarce) + ' (' + B.scarce.length + ' pieces: ' + WEIGHTS.map(weight).join(', ') + ')'
      + ' | Rare item every ' + span(B.rare) + ' (' + B.rare.length + ' items; some Rare every ' + someRare.toFixed(1) + ' h)' + (B.pending.length ? ' + pending ' + B.pending.join(', ') : '') + (B.trophy.length ? ' | Trophy every ' + span(B.trophy) : '')
      + ' | coin ' + Math.round(E.coin) + ' commons ' + Math.round(E.commons) + ' gear ' + Math.round(E.gear) + ' (' + Math.round(100 * E.gear / E.coin) + '% of coin) other ' + Math.round(E.other)
      + ' | total ' + Math.round(B.total) + ' vs today ' + B.today + ' (' + pct((B.total / B.today - 1) * 100) + ')'
      + ' | gear sells at ' + JSON.stringify(M.LB.VENDOR_GEAR_RATES) + ' of book by tier (tier 2\'s hourly armor ' + M.LB.VENDOR_HOURLY_ARMOR_T2_RATE + '); this ground\'s caps hold up to ' + B.fmax.toFixed(2));
  }
  for (const [gid, b] of Object.entries(freshB)) console.log('  fresh solo hero, ' + gid + ', ' + GEAR_HOURS + ' h: slots held ' + b.held + ' | reveals on the settle: ' + b.reveal);
  for (const [gid, b] of Object.entries(partyB)) console.log('  party of four, ' + gid + ', ' + GEAR_HOURS + ' h at the floor: Rare units ' + b);
  for (const r of rows) if (r.holders) console.log('  a named weapon for one hero of a four, ' + r.gid + ' L' + r.floor + ', hours for its holder: ' + r.holders.join(', '));
  if (farmed.length) console.log('  rows on a body several grounds share, judged where farmed (that ground, then the others): ' + farmed.join(' ; '));
}

/* THE BIG PULL (lane c-house-pelts, 2026-10-31). A monster standing only in a pocket's FILL rows is never met in the floor
   hours above, which play the pull as built: its Rare rows were measured on zero kills. So a Rare row on such a monster
   holds its band on a played hour, for a solo hero at the floor, at the smallest pull that brings it and at the ground's
   solo cap. A monster that stands as built has its Rare rows judged by the floor hours' rare-pace instead.
   THE KEEP'S PELTS are held wherever the bear stands: KEEP_PELTS within PELT_MAX_HOURS, not a wall and not free either way, at the
   pull that brings it (the room as built, 0, once it stands there: the designer's ruling 3, 2026-11-10, the Brook Bear in Vine
   Hollow's as-built rows) and at the solo cap. */
const KEEP_PELTS = 5;
const PELT_MAX_HOURS = 2;       // the Keep's pelts within two played hours, whichever pull brings the bear
const asBuiltOf = (ground) => new Set(ground.pockets.flatMap((p) => p.spawns.map((s) => s.monster)));
const bigPullMonsters = (M, ground) => {
  const asBuilt = asBuiltOf(ground);
  return rosterOf(ground).filter((id) => !asBuilt.has(id));
};
const carriesPelt = (m) => (m.drops || []).some((d) => d.id === 'bear_pelt');
function bigPull(M, P, monsters, R, print) {
  const out = [];
  for (const [gid, ground] of Object.entries(M.G.HUNT_GROUNDS)) {
    const asBuilt = asBuiltOf(ground);
    const fill = bigPullMonsters(M, ground).filter((id) => (monsters[id].drops || []).some((d) => d.band === 'rare') || carriesPelt(monsters[id]));
    const standing = rosterOf(ground).filter((id) => asBuilt.has(id) && carriesPelt(monsters[id]));
    if (!fill.length && !standing.length) continue;
    const floor = M.HUNTS[ground.hunt].band[0];
    /* THE PULL THAT FIRST BRINGS IT (the room as built, or the first pack size that fields it): the old tiers' bigger pulls left with them
       (lane/retire-tier-chain); on the Danger scale a pull grows with the step, read by the scale's own drop guards */
    for (const id of [...fill, ...standing]) {
      const built = asBuilt.has(id);
      const first = built ? 0 : Math.min(...ground.pockets.map((p) => (p.pack || []).findIndex((s) => s.monster === id)).filter((i) => i >= 0)) + 1;
      for (const density of [first]) {
        const x = P.run(gid, floor, ['tank'], { spanMs: H, density, monsters });
        const kills = (x.killsBy[id] || 0) / (x.playedMs / H || 1);
        R.ok(kills > 0, 'big-pull: ' + gid + ' at density ' + density + ' met no ' + id + ' in a played hour');
        for (const d of monsters[id].drops) {
          /* THE YIELD IT REALLY PAYS (designer 2026-11-03): this read 1, so a Claw measured every 11-19 h came every 20-37 h on the real settle: a lone hero's scaled monster pays 0.55 of every chance (hunt-grounds.js). */
          const perH = kills * M.drops.effectiveDropChance(d, { dropMult: monsters[id].dropBonus || 1 });
          if (d.band === 'rare' && !built) {
            const [lo, hi] = M.LB.BAND_TARGETS.rare.hours;
            R.ok(1 / perH >= lo && 1 / perH <= hi, 'big-pull: ' + gid + ' rare ' + d.id + ' (' + id + ', density ' + density + ') every ' + (1 / perH).toFixed(1) + ' h, outside ' + lo + '-' + hi + ' h');
          }
          if (d.id === 'bear_pelt') {
            R.ok(KEEP_PELTS / perH <= PELT_MAX_HOURS, 'big-pull: ' + gid + ' the Keep\'s ' + KEEP_PELTS + ' pelts take ' + (KEEP_PELTS / perH).toFixed(1) + ' h at density ' + density + ', over ' + PELT_MAX_HOURS + ' h');
            out.push((density ? 'density ' + density : 'as built') + ': ' + kills.toFixed(0) + ' bears/h, ' + perH.toFixed(1) + ' pelts/h, the Keep\'s ' + KEEP_PELTS + ' in ' + (KEEP_PELTS / perH).toFixed(2) + ' h');
          }
        }
      }
    }
  }
  if (print) console.log('  the big pull, solo at the Glade floor: ' + out.join(' ; '));
}

/* THE CASTER FLOOR (designer pass 2026-10-21): the party lives the hour and the Mage casts. Income is split evenly and each hero pays
   its own store bill (ruling 10-16), so each role's printed margin is its share of coin + commons over its own bill. */
function casterFloor(M, P, R, print) {
  const gid = 'millrace_sewer', floor = M.HUNTS[M.G.HUNT_GROUNDS[gid].hunt].band[0];
  /* the Mage's SPELLS, counted from the casts (its mana basic trains Magic too since lane b-spell-core) */
  const spells = {};
  const onWindow = (out) => {
    const keyOf = {};
    for (const p of out.members) keyOf[p.hunt.unit_id] = p.key;
    for (const e of out.events) if (e.type === 'cast' && keyOf[e.u]) spells[keyOf[e.u]] = (spells[keyOf[e.u]] || 0) + 1;
  };
  const x = P.run(gid, floor, PARTY, { spanMs: H, onWindow });
  const T = x.totals, h = x.playedMs / H || 1, share = (T.coin + T.commons) / h / PARTY.length;
  R.ok(x.playedMs >= H && T.falls === 0, 'caster-floor: the ' + gid + ' party of four (ladder kit) ended after ' + (x.playedMs / 60000).toFixed(1)
    + ' min with ' + T.falls + ' death(s) (' + T.ended.join(', ') + ')');
  const mage = x.heroes[PARTY.indexOf('mage')];
  R.ok((spells[mage] || 0) > 0, 'caster-floor: the Mage (wand + book) cast no spell in ' + (x.playedMs / 60000).toFixed(1) + ' min');
  const bills = x.heroes.map((k) => [k, Object.entries(T.buys[k] || {}).reduce((s, [id, q]) => s + q * ((P.basics[id] || {}).price || 0), 0) / h]);
  /* each role's margin is printed, never graded (NO PROFIT MOLDS, Tyler 2026-11-13) */
  if (print) console.log('  ' + gid.padEnd(20) + ' L' + floor + '  party of 4 (ladder kit): ' + (x.playedMs / 60000).toFixed(0) + ' min, ' + T.falls + ' deaths, share ' + Math.round(share)
    + ' g/h; bill per hero/h ' + bills.map(([k, b]) => k + ' ' + Math.round(b) + (b > 0 ? ' (' + pct((share / b - 1) * 100) + ')' : '')).join(', '));
}

/* THE WARRENS FLOOR (CONFLICTS item 2): the party at 32 and a lone hero at the card's soloFrom live the hour, two seeds. */
const WARRENS_SEEDS = Object.freeze(['-4611686018427387904', '1234567890123']);
function warrensFloor(M, P, R, print) {
  const gid = 'coppercap_warrens', row = M.G.HUNT_GROUNDS[gid], floor = M.HUNTS[row.hunt].band[0];
  const margins = (x) => {
    const T = x.totals, h = x.playedMs / H || 1, share = (T.coin + T.commons) / h / x.heroes.length;
    return x.heroes.map((k) => { const bill = Object.entries(T.buys[k] || {}).reduce((s2, [id, q]) => s2 + q * ((P.basics[id] || {}).price || 0), 0) / h;
      return [k, bill > 0 ? (share / bill - 1) * 100 : Infinity]; });
  };
  const out = [];
  for (const secret of WARRENS_SEEDS) {
    const party = P.run(gid, floor, PARTY, { spanMs: H, secret });
    R.ok(party.playedMs >= H && party.totals.falls === 0, 'warrens-floor: the party of four (ladder kit) at ' + floor + ' ended after ' + (party.playedMs / 60000).toFixed(1) + ' min, ' + party.totals.falls + ' death(s)');
    /* the margins are printed, never graded (NO PROFIT MOLDS, Tyler 2026-11-13) */
    const lone = Number.isInteger(row.soloFrom) ? row.soloFrom : floor;
    const solo = P.run(gid, lone, ['tank'], { spanMs: H, secret, fullSet: true });
    const [, sm] = margins(solo)[0];
    R.ok(solo.playedMs >= H && solo.totals.falls === 0, 'warrens-floor: a lone Melee at ' + lone + ' (the card\'s alone-from Level) ended after ' + (solo.playedMs / 60000).toFixed(0) + ' min, ' + solo.totals.falls + ' death(s) (' + solo.totals.ended.join(', ') + ')');
    out.push(margins(party).map(([k, m]) => k + ' ' + pct(m)).join(', ') + ' | alone at ' + lone + ' ' + (Number.isFinite(sm) ? pct(sm) : 'no bill'));
  }
  if (print) console.log('  ' + gid.padEnd(20) + ' L' + floor + '  party of 4 (ladder kit) per seed: ' + out.join(' ; '));
}

/* THE RANGER FLOOR (designer 2026-10-23, the spell-release balance, PROVISIONAL: a store shot is 1 g at tiers 1-3,
   supply-basics.js BASIC_AMMO_PREMIUM). A crossbow fills both hands (the owner, 2026-12-23)
   and past the free rung's gate a store-fed one buys every shot. The Ranger wears the crossbow of its Level
   (the Practice Crossbow under 15, Oak under 30, then Willow) beside the measured party, its bag empty (one free Bronze Bolt under the gate), its ammo slot on Iron Bolts, or under
   their gate (the item row's reqLv, Ranged 9) on the free Bronze Bolts (a crossbow fires bolts only, Tyler 2026-12-23; the
   hour a new Ranger paid 125% of its coin for shots, the Sewer at 5, costs it nothing).
   MEASURED (1 h, the fixture seed): at 2 g a shot the floors read -30% (Sewer 8) and -30% (Warrens 32), in range +13%
   (Sewer 20) and +4% (Warrens 50), the shots 96-180% of the coin share; at 1 g +32% / +39% at the floors and +125% /
   +107% in range, the shots 48% / 59% of coin in range.
   NO PROFIT MOLDS (Tyler 2026-11-13): the +25% bar on the mean of twelve dice is retired, so the floor plays two dice a ground (lives the
   hour, buys its shots) and the mean margin is printed. */
const RANGER_AT = Object.freeze({ millrace_sewer: 20, coppercap_warrens: 50 });   // in range: printed, not floored
const RANGER_SEEDS = Object.freeze(['', '1234567890123']);   // '': the fixture's own
const RANGER_FLOOR_DICE = Object.freeze({ millrace_sewer: 2, coppercap_warrens: 2 });
const paidShots = (M, L) => L >= M.ITEMS.iron_bolts.reqLv;
const crossbowSet = (M, L, kit) => ({ ...kit, ammo: paidShots(M, L) ? 'iron_bolts' : 'bronze_bolts',
  weapon: L < 15 ? 'practice_crossbow' : L < 30 ? 'oak_crossbow' : 'willow_crossbow' });
function rangerFloor(M, P, R, print, dice = RANGER_FLOOR_DICE) {
  const out = [];
  const hour = (gid, L, secret) => {
    const x = P.run(gid, L, PARTY, { spanMs: H, bag: (role, i, LL) => (role === 'ranger' && !paidShots(M, LL) ? { bronze_bolts: { loaded: 1 } } : {}), ...(secret ? { secret } : {}),
      equipment: (role, i, LL) => (role === 'ranger' ? crossbowSet(M, LL, P.kitFor(LL, role, false)) : P.kitFor(LL, role, false)) });
    const T = x.totals, h = x.playedMs / H || 1, coin = T.coin / h / PARTY.length, share = (T.coin + T.commons) / h / PARTY.length;
    const rk = x.heroes[PARTY.indexOf('ranger')], buys = Object.entries(T.buys[rk] || {});
    const gold = (rows) => rows.reduce((s, [id, q]) => s + q * ((P.basics[id] || {}).price || 0), 0) / h;
    const bolts = buys.filter(([id]) => id === 'plain_iron_bolts' ), bill = gold(buys), shots = gold(bolts), m = bill > 0 ? (share / bill - 1) * 100 : Infinity;
    return { x, T, rk, coin, share, bolts, bill, shots, m };
  };
  const mean = (rows, k) => rows.reduce((s, r) => s + r[k], 0) / rows.length;
  for (const [gid, inRange] of Object.entries(RANGER_AT)) {
    const floor = M.HUNTS[M.G.HUNT_GROUNDS[gid].hunt].band[0];
    const rows = RANGER_SEEDS.slice(0, dice[gid]).map((secret) => hour(gid, floor, secret));
    for (const { x, T, rk, bolts } of rows) {
      R.ok(x.playedMs >= H && T.falls === 0, 'ranger-floor: the ' + gid + ' party with a crossbow Ranger at ' + floor + ' ended after ' + (x.playedMs / 60000).toFixed(1) + ' min, ' + T.falls + ' death(s) (' + T.ended.join(', ') + ')');
      R.ok((bolts.length > 0) === paidShots(M, floor), 'ranger-floor: the crossbow Ranger at the ' + gid + ' floor bought ' + (bolts.length ? 'store shots under their gate' : 'no store shots') + ' (' + JSON.stringify(T.buys[rk] || {}) + ')');
    }
    /* the mean margin is printed, never graded (NO PROFIT MOLDS, Tyler 2026-11-13) */
    const m = mean(rows, 'm'), bill = mean(rows, 'bill');
    out.push(gid + ' L' + floor + ' (floor, ' + rows.length + ' dice): shots ' + Math.round(mean(rows, 'shots')) + ' g/h = ' + Math.round(100 * mean(rows, 'shots') / mean(rows, 'coin')) + '% of coin ' + Math.round(mean(rows, 'coin')) + ', bill ' + Math.round(bill) + ', mean ' + pct(m));
    const y = hour(gid, inRange, RANGER_SEEDS[0]);
    R.ok(y.bolts.length > 0, 'ranger-floor: the ' + gid + ' party at ' + inRange + ': its crossbow Ranger bought no store shots (' + JSON.stringify(y.T.buys[y.rk] || {}) + ')');
    out.push(gid + ' L' + inRange + ': shots ' + Math.round(y.shots) + ' g/h = ' + Math.round(100 * y.shots / y.coin) + '% of coin ' + Math.round(y.coin) + ', bill ' + Math.round(y.bill) + ', ' + pct(y.m));
  }
  if (print) console.log('  crossbow Ranger on store shots (Bronze Bolts under their gate, then Iron Bolts), party of 4, per hero per hour: ' + out.join(' ; '));
}

/* ── MUTANTS: every case and every play rule must bite ─────────────────── */
const clone = (MONSTERS, edit) => {
  const out = {};
  for (const [id, m] of Object.entries(MONSTERS)) out[id] = { ...m, drops: (m.drops || []).map((d) => ({ ...d })) };
  edit(out);
  return out;
};
/* A data mutant's copy of M: the monsters cloned, the item map and the Hearthfind sources shallow-copied for its edit. */
const mutated = (M, edit) => {
  const M2 = { ...M, ITEMS: { ...M.ITEMS }, hfSources: new Set(M.hfSources) };
  M2.MONSTERS = clone(M.MONSTERS, (ms) => edit(ms, M2));
  return M2;
};
const rowOf = (ms, id, item) => ms[id].drops.find((d) => d.id === item);
const scarceOf = (ms, id) => ms[id].drops.filter((d) => d.band === 'scarce');
const dataMutants = [
  /* the four slots */
  { name: 'the part row dropped', case: 'four-slots', edit: (ms) => { ms.drain_rat.drops = ms.drain_rat.drops.filter((d) => d.id !== 'rat_incisor'); } },
  { name: 'one part on two monsters', case: 'four-slots', edit: (ms) => { ms.sump_slime.drops.find((d) => d.id === 'sump_membrane').id = 'rat_incisor'; } },
  { name: 'a part row at rare odds', case: 'four-slots', edit: (ms) => { ms.gray_wolf.drops.find((d) => d.id === 'gray_dewclaw').ch = 0.02; } },
  { name: 'a third Common (the old free-form list)', case: 'loot-structure', edit: (ms) => { ms.gray_wolf.drops.splice(1, 0, { id: 'wolf_pelt', ch: 0.3, band: 'common' }); } },
  { name: 'the Sump Slime\'s own part back at 2% (an hourly "Rare")', case: 'four-slots', edit: (ms) => { Object.assign(rowOf(ms, 'sump_slime', 'sump_membrane'), { ch: 0.02, band: 'rare' }); } },
  { name: 'a Common nobody wants back on a body', case: 'four-slots', edit: (ms) => { ms.drain_rat.drops.push({ id: 'rat_tail', ch: 0.891, band: 'common' }); } },
  { name: 'a second bones row on a body', case: 'four-slots', edit: (ms) => { ms.drain_rat.drops.push({ id: 'big_bones', ch: 0.3, band: 'common' }); } },
  { name: 'a part whose book value is not its dropper\'s Level', case: 'four-slots', edit: (ms) => { ms.rat_king.level = 30; } },
  /* the loot bands */
  /* (lane/scale-grounds-2) a scale ground's Rare off its base: Rook's tier-3 helmet back on the Glade, the next tier's piece the one-base rule removed */
  { name: 'a scale ground reveals the next tier', case: 'loot-structure', edit: (ms) => { rowOf(ms, 'rook_poacher', 'iron_helm').id = 'steel_helm'; } },
  { name: 'a band row loses its band', case: 'loot-structure', edit: (ms) => { delete rowOf(ms, 'gray_wolf', 'bones').band; } },
  { name: 'a misspelt band', case: 'loot-structure', edit: (ms) => { rowOf(ms, 'gray_whelp', 'bronze_boots').band = 'scarse'; } },
  { name: 'an old-model flag on a banded row', case: 'loot-structure', edit: (ms) => { rowOf(ms, 'briarcoat_wolf', 'leather_pants').gear = true; } },
  { name: 'a Warrens row with no band', case: 'loot-structure', edit: (ms) => { delete rowOf(ms, 'goblin_digger', 'coal').band; } },
  { name: 'rows out of band order', case: 'loot-structure', edit: (ms) => { const d = ms.gray_whelp.drops; d.push(d.splice(2, 1)[0]); } },
  { name: 'a Scarce row at common odds', case: 'loot-structure', edit: (ms) => { rowOf(ms, 'briarcoat_wolf', 'leather_pants').ch = 0.2; } },
  { name: 'a Common under 15%', case: 'loot-structure', edit: (ms) => { rowOf(ms, 'gray_wolf', 'bones').ch = 0.1; } },
  { name: 'a second Uncommon', case: 'loot-structure', edit: (ms) => { ms.gray_wolf.drops.splice(3, 0, { id: 'wolf_pelt', ch: 0.1, band: 'uncommon' }); } },
  { name: 'a weight missing from a Scarce slot', case: 'loot-structure', edit: (ms) => { ms.gray_whelp.drops = ms.gray_whelp.drops.filter((d) => d.id !== 'apprentice_boots'); } },
  { name: 'two slots on one monster, each short a weight', case: 'loot-structure', edit: (ms) => { rowOf(ms, 'gray_whelp', 'apprentice_boots').id = 'apprentice_helmet'; } },
  { name: 'a swarm\'s second slot short a weight', case: 'loot-structure', edit: (ms) => { rowOf(ms, 'goblin_scavenger', 'scholar_pants').id = 'boarhide_pants'; } },
  { name: 'Scarce gear nobody in range can wear', case: 'loot-structure', edit: (ms) => { rowOf(ms, 'gray_wolf', 'bronze_helm').id = 'steel_helm'; } },
  { name: 'a Trophy on a monster that is no boss', case: 'loot-structure', edit: (ms) => { ms.grayjaw.drops.push({ id: 'war_crown', ch: 0.0005, band: 'trophy' }); } },
  { name: 'a boss\'s Trophy before its Rare rows', case: 'loot-structure', edit: (ms) => { ms.grayjaw.boss = true; ms.grayjaw.drops.splice(3, 0, { id: 'war_crown', ch: 0.0005, band: 'trophy' }); } },
  { name: 'a revealed item with a dormant effect', case: 'loot-structure', edit: (ms, M2) => { M2.ITEMS.grayjaws_ruff = { ...M2.ITEMS.grayjaws_ruff, effects: ['not_an_engine_effect'] }; } },
  { name: 'a revealed Hearthfind', case: 'loot-structure', edit: (ms) => { rowOf(ms, 'grayjaw', 'grayjaws_ruff').id = 'emberheart'; } },
  { name: 'a revealed unique', case: 'loot-structure', edit: (ms, M2) => { M2.ITEMS.grayjaws_ruff = { ...M2.ITEMS.grayjaws_ruff, rarity: 'unique' }; } },
  { name: 'a revealed item with no icon', case: 'loot-structure', edit: (ms, M2) => { M2.ITEMS.no_icon_relic = { n: 'No Icon Relic', v: 100 }; rowOf(ms, 'grayjaw', 'alpha_fang').id = 'no_icon_relic'; } },
  { name: 'a revealed item the Shop sells', case: 'loot-structure', edit: (ms) => { rowOf(ms, 'grayjaw', 'alpha_fang').id = 'traveler_cape'; } },
  /* (lane/scale-early-grounds: the Thicket drops one base, so Grayjaw's tier-2 helms left her rows; her fang stands in for the reveal) */
  { name: 'a revealed item two tiers up', case: 'loot-structure', edit: (ms) => { rowOf(ms, 'grayjaw', 'alpha_fang').id = 'mithril_helm'; } },
  { name: 'a Hearthfind source that reveals', case: 'loot-structure', edit: (ms, M2) => { M2.hfSources.add('grayjaw'); } },
  /* (lane/named-piece-drops) the ground's base, never the body's: the whole Catacombs (off the scale) reads its wings' Wolfram 160 */
  { name: 'the whole Catacombs reveals a Cobalt piece', case: 'loot-structure', edit: (ms) => { rowOf(ms, 'keeper_dunn', 'dunns_mallet').id = 'cobalt_warhammer'; } },
  { name: 'a ground off the scale cut into no scale ground reveals a piece', case: 'loot-structure', edit: (ms, M2) => {
    M2.G = { ...M2.G, HUNT_GROUNDS: Object.fromEntries(Object.entries(M2.G.HUNT_GROUNDS).map(([k, g]) => [k, g.rosterGround ? { ...g, rosterGround: 'nowhere' } : g])) }; } },
  /* slot homes */
  { name: 'a slot with two homes and no group', case: 'slot-homes', edit: (ms) => { ms.carrion_crow.drops.push(...['iron_helm', 'studded_helmet', 'adept_helmet'].map((id) => ({ id, ch: 0.01, band: 'scarce' }))); } },
  { name: 'a monster with three armour slots', case: 'slot-homes', edit: (ms) => {
    const moved = ms.goblin_digger.drops.filter((d) => d.band === 'scarce' && d.id !== 'steel_warhammer');
    ms.goblin_digger.drops = ms.goblin_digger.drops.filter((d) => !moved.includes(d));
    ms.goblin_scavenger.drops.splice(ms.goblin_scavenger.drops.findIndex((d) => d.band === 'scarce'), 0, ...moved);
  } },
  { name: 'two Scarce weapons on one monster', case: 'slot-homes', edit: (ms) => {
    const hammer = rowOf(ms, 'goblin_digger', 'steel_warhammer');
    ms.goblin_digger.drops = ms.goblin_digger.drops.filter((d) => d !== hammer);
    ms.goblin_scavenger.drops.splice(ms.goblin_scavenger.drops.findIndex((d) => d.band === 'scarce'), 0, hammer);
  } },
  { name: 'the Chief\'s crew loses its foremen (the group no longer the home)', case: 'slot-homes', edit: (ms) => { ms.hobgoblin_foreman.drops = ms.hobgoblin_foreman.drops.filter((d) => d.band !== 'scarce'); } },
  /* pending rows and the sale ladder */
  { name: 'a row still parked for an item that exists (the Kingsgrate)', case: 'pending-rows', edit: (ms, M2) => {
    M2.LB = { ...M2.LB, PENDING_ROWS: [{ monster: 'rat_king', id: 'kingsgrate', ch: 0.017, band: 'rare', after: 'crown_shard' }] }; } },
  { name: 'Leather Boots back at 90 (outselling Studded Boots)', case: 'sale-ladder', edit: (ms, M2) => { M2.ITEMS.leather_boots = { ...M2.ITEMS.leather_boots, v: 90 }; } },
  /* (lane/scale-grounds-sweep: the iron pieces drop only in the Glade now, so they sell at its dial; the plant sits under Iron's bid again) */
  { name: 'Steel Boots cheaper than Iron Boots', case: 'sale-ladder', edit: (ms, M2) => { M2.ITEMS.steel_boots = { ...M2.ITEMS.steel_boots, v: 150 }; } },
  /* build coverage */
  { name: 'the Dire Grays drop helmets, not bodies', case: 'build-coverage', edit: (ms) => {
    rowOf(ms, 'dire_gray', 'bronze_platebody').id = 'bronze_helm'; rowOf(ms, 'dire_gray', 'leather_body').id = 'leather_helmet'; rowOf(ms, 'dire_gray', 'apprentice_body').id = 'apprentice_helmet';
  } },
  { name: 'the Sewer\'s kobolds drop helmets, not boots', case: 'build-coverage', edit: (ms) => {
    rowOf(ms, 'kobold_tosher', 'apprentice_boots').id = 'apprentice_helmet'; rowOf(ms, 'kobold_tosher', 'leather_boots').id = 'leather_helmet'; rowOf(ms, 'kobold_tosher', 'bronze_boots').id = 'bronze_helm';
  } },
  /* the standard ladder's end is a Level, not a pass for everything: moved past the Morrow Hills, their grounds owe a build again */
  { name: 'the standard ladder runs on past Level 110 (a tier 8 nobody built)', case: 'build-coverage', edit: (ms, M2) => { M2.uniqueGearFrom = 999; } },
];
/* Played on the monsters' copy: the expected loot on the floor hours' kills (and, with `fresh`, the fresh and party hunts). */
const playMutants = [
  { name: 'the Kingsgrate at 5% (a Rare every 4 h)', rule: 'rare-pace: millrace_sewer rare kingsgrate', edit: (ms) => { rowOf(ms, 'rat_king', 'kingsgrate').ch = 0.05; } },
  { name: 'the Thicket\'s heavy boots five times rarer', rule: 'gear-pace: meadowbrook_thicket', edit: (ms) => { rowOf(ms, 'gray_whelp', 'bronze_boots').ch /= 5; } },
  { name: 'the Thicket\'s bodies twice as common', rule: 'gear-pace: meadowbrook_thicket', edit: (ms) => { for (const d of scarceOf(ms, 'dire_gray')) d.ch *= 2; } },
  { name: 'the Sewer\'s bodies too slow (the one sample point)', rule: 'gear-pace: millrace_sewer', edit: (ms) => { for (const d of scarceOf(ms, 'sump_slime')) d.ch = 0.03; } },
  { name: 'the Glade\'s bodies too slow', rule: 'gear-pace: mosslight_glade', edit: (ms) => { for (const d of scarceOf(ms, 'goblin_sluicer')) d.ch = 0.02; } },
  { name: 'the Warrens bodies on the Chief alone (a party too slow)', rule: 'gear-pace: coppercap_warrens', edit: (ms) => {
    for (const id of ['goblin_skulker', 'hobgoblin_foreman']) ms[id].drops = ms[id].drops.filter((d) => d.band !== 'scarce');
  } },
  { name: 'the Warrens boots too slow (the one sample point)', rule: 'gear-pace: coppercap_warrens', edit: (ms) => { for (const d of scarceOf(ms, 'goblin_scavenger')) d.ch = 0.01; } },
  { name: 'the den mother\'s fang back to 1%', rule: 'rare-pace: meadowbrook_thicket', edit: (ms) => { rowOf(ms, 'grayjaw', 'alpha_fang').ch = 0.01; } },
  /* (lane/scale-early-grounds: the Dire Gray's Studded Leather Body left with the one-base rule; its Den Knot is the Thicket's other Rare) */
  { name: 'the Den Knot ten times rarer', rule: 'rare-pace: meadowbrook_thicket', edit: (ms) => { rowOf(ms, 'dire_gray', 'den_knot').ch /= 10; } },
  /* (lane/scale-grounds-sweep: the Sewer is bronze and its spider drops no bow, so the plant is the Rat King's grate) */
  { name: 'the Rat King\'s Kingsgrate too common for a solo hero', rule: 'rare-pace: millrace_sewer rare kingsgrate', edit: (ms) => { for (const d of ms.rat_king.drops) if (d.id === 'kingsgrate') d.ch = 0.08; } },
  { name: 'the Farmhouse Crook twice as common for a four\'s healer', rule: 'rare-pace: wickstead (a four) rare farmhouse_crook', edit: (ms) => { rowOf(ms, 'turncoat', 'farmhouse_crook').ch *= 2; } },
  { name: 'the Wasp Sting three times rarer for a four\'s mage', rule: 'rare-pace: wickstead (a four) rare wasp_sting', edit: (ms) => { rowOf(ms, 'barn_wasp', 'wasp_sting').ch /= 3; } },
  { name: 'Rook\'s Whistle at 1%', rule: 'rare-pace: mosslight_glade rare rooks_whistle', edit: (ms) => { rowOf(ms, 'rook_poacher', 'rooks_whistle').ch = 0.01; } },
  { name: 'the War Crown at 4%', rule: 'rare-pace: coppercap_warrens rare war_crown', edit: (ms) => { rowOf(ms, 'chief_coppercap', 'war_crown').ch = 0.04; } },
  { name: 'a boss Trophy every 44 h', rule: 'trophy-pace: meadowbrook_thicket', edit: (ms) => { ms.grayjaw.boss = true; ms.grayjaw.drops.push({ id: 'war_crown', ch: 0.001, band: 'trophy' }); } },
  { name: 'the Rat King\'s Crown at 0.3% (a full Bestiary under 100 h)', rule: 'trophy-pace: millrace_sewer', edit: (ms) => { rowOf(ms, 'rat_king', 'rat_kings_crown').ch = 0.003; } },
  /* the Trophy pace on the Chief's meaned kills (TROPHY_SEEDS) still bites both ways */
  /* (0.19%, was 0.17%: on the to-hit ratio, 2026-11-20, the Chief dies a little slower, so 0.17% read 130.7 h, inside the band's 125 h floor with its boost) */
  { name: 'the Chief\'s Cauldron at 0.19% (a full Bestiary under 125 h)', rule: 'trophy-pace: coppercap_warrens', edit: (ms) => { rowOf(ms, 'chief_coppercap', 'coppercaps_cauldron').ch = 0.0019; } },
  { name: 'the Chief\'s Cauldron at 0.10% (the party waits over 150 h)', rule: 'trophy-pace: coppercap_warrens', edit: (ms) => { rowOf(ms, 'chief_coppercap', 'coppercaps_cauldron').ch = 0.001; } },
  /* THE NAMED PIECES PAST DAWNSTEEL (lane/named-piece-drops, 28-named-pieces 2.7): the Roost's, and a body the Catacombs' three grounds share,
     judged where it is farmed (its top) and everywhere (its floor). `grounds` plays those grounds together */
  { name: 'the Burnt Crag Leg Plates at 1% (a Rare every 3 h)', rule: 'rare-pace: wyvern_roost rare burnt_crag_leg_plates', grounds: ['wyvern_roost'], edit: (ms) => { rowOf(ms, 'crag_wyvern', 'burnt_crag_leg_plates').ch = 0.01; } },
  { name: 'the Pauper\'s Shroud three times rarer where the Paupers are farmed', rule: 'rare-pace: catacomb_bone_wing rare paupers_shroud',
    grounds: ['unmarked_catacombs', 'catacomb_bone_wing', 'catacomb_flooded_wing'], edit: (ms) => { rowOf(ms, 'shrouded_pauper', 'paupers_shroud').ch /= 3; } },
  { name: 'Dunn\'s Mallet three times commoner (under the band where he is farmed)', rule: 'rare-pace: catacomb_flooded_wing rare dunns_mallet',
    grounds: ['unmarked_catacombs', 'catacomb_bone_wing', 'catacomb_flooded_wing'], edit: (ms) => { rowOf(ms, 'keeper_dunn', 'dunns_mallet').ch *= 3; } },
  { name: 'the den mother\'s fang a War Crown at 2% (value, not gear)', rule: 'total-value: meadowbrook_thicket', edit: (ms) => { Object.assign(rowOf(ms, 'grayjaw', 'alpha_fang'), { id: 'war_crown', ch: 0.02 }); } },
  { name: 'a fresh hero\'s heavy boots gone', rule: 'gear-pace: a fresh hero at the meadowbrook_thicket', fresh: true, edit: (ms) => { ms.gray_whelp.drops = ms.gray_whelp.drops.filter((d) => d.id !== 'bronze_boots'); } },
  /* a slot met about once in a fresh hunt (the light body at a tenth, 0.55 expected in 6 h): missed on the run's own seed, the re-plays
     on FRESH_SEEDS still find it missing (lane/newcomer-pace: the re-play is a tail's second look, never a pass for a thin row) */
  { name: 'a fresh hero\'s light body ten times rarer', rule: 'gear-pace: a fresh hero at the meadowbrook_thicket', fresh: true, edit: (ms) => { rowOf(ms, 'dire_gray', 'apprentice_body').ch /= 10; } },
];
/* THE BEAR STANDS AS BUILT (lane/c-brook-bear; the designer's ruling 3, 2026-11-10): the floor hours meet it, so its Claw is judged by their rare-pace, not
   the big pull's. Each Claw mutant is the same row moved as before, caught on the rule that now reads it; the Pelt mutant stays on the big pull (the Keep's
   pelts are held wherever the bear stands). */
const bearClawMutants = [
  { name: 'the Bear Claw at 2% (a reveal every hour or so)', rule: 'rare-pace: mosslight_glade rare bear_claw', edit: (ms) => { rowOf(ms, 'brook_bear', 'bear_claw').ch = 0.02; } },
  { name: 'the Bear Claw back at 0.15% (past 20 h a hero)', rule: 'rare-pace: mosslight_glade rare bear_claw', edit: (ms) => { rowOf(ms, 'brook_bear', 'bear_claw').ch = 0.0015; } },
];
playMutants.push(...bearClawMutants);
const bigPullMutants = [
  { name: 'the Bear Pelt at 1% (the Keep a long grind again)', rule: 'big-pull: mosslight_glade the Keep', edit: (ms) => { rowOf(ms, 'brook_bear', 'bear_pelt').ch = 0.01; } },
];
/* Planted trees (src/data, src/core, the settle), played on the ground the rule names. */
const plantMutants = [
  /* the floor hour (NO PROFIT MOLDS, Tyler 2026-11-13: the old coin-cut mutants of the +25% floor are retired with it). Planted, since the
     clone's monsters feed only the loot stream: the Drain Rat at ten times its bite ends the Sewer's floor hour in a death. */
  { name: 'the Drain Rat hits ten times as hard (the Sewer floor hour ends in a death)', rule: 'floor-hour: millrace_sewer',
    edits: [['src/data/monsters.js', 'hp: 45, atk: 6, aim: 11, evasion: 10, def: 0, xp: 78, gp: [6, 17]', 'hp: 45, atk: 60, aim: 11, evasion: 10, def: 0, xp: 78, gp: [6, 17]']] },
  { name: 'worn gear sells at full book again', rule: 'gear-faucet: meadowbrook_thicket', edits: [['src/data/loot-bands.js', 'export const VENDOR_GEAR_RATES = Object.freeze([0.5, 0.5, 0.14, 0.075, 0.033, 0.015, 0.007]);', 'export const VENDOR_GEAR_RATES = Object.freeze([1, 1, 1, 1, 1, 1, 1]);']] },
  { name: 'tier-3 gear sells at the tier-1 rate', rule: 'gear-faucet: coppercap_warrens', edits: [['src/data/loot-bands.js', 'export const VENDOR_GEAR_RATES = Object.freeze([0.5, 0.5, 0.14, 0.075, 0.033, 0.015, 0.007]);', 'export const VENDOR_GEAR_RATES = Object.freeze([0.5, 0.5, 0.5, 0.075, 0.033, 0.015, 0.007]);']] },
  { name: 'the roller reveals nothing (a Rare credited with no hint)', rule: 'reveal-path: meadowbrook_thicket', fresh: true,
    edits: [['src/core/drops.js', 'rare: REVEAL_BANDS.includes(band) });', 'rare: false });']] },
  { name: 'a party\'s Rare skips the rare roll (round-robin instead)', rule: 'reveal-path: millrace_sewer (party of 4)', fresh: true,
    edits: [['src/core/hunt-rewards.js', '    if (ev.rare && present.length > 1) {', '    if (false) {']] },
];
/* The caster floor's levers live in src/data the engine imports: each mutant plays on a planted copy. */
const casterMutants = [
  /* (the old-grain drinks mutant, a bill-only change the +25% bar caught, is retired with it: NO PROFIT MOLDS, Tyler 2026-11-13) */
  /* Fireball is a Fire rune spell (Tyler 2026-10-23): a Mage with no runes casts it on the store's rune. Since RUNE SUPPLY
     PER SLOT (Tyler 2026-11-08) a slot that says nothing buys from the shop when its runes run out (conditions.js
     runeSupplyOf; one naming no store rune buys the family's tier-1 one), so dropping the default slots' store rune
     changes nothing. The defect that leaves the floor Mage casting nothing is the default turning off the shop. */
  { name: 'the default rune spells buy nothing when their runes run out (the Mage casts nothing)', edits: [
    ['src/core/hunt/conditions.js', "  const onEmpty = RUNE_ON_EMPTY.includes(action.onEmpty) ? action.onEmpty : 'store';",
      "  const onEmpty = RUNE_ON_EMPTY.includes(action.onEmpty) ? action.onEmpty : 'leave';"]] },
];
/* The Warrens floor's levers (src/data + the tier table in src/core/combat.js): each plays on a planted copy. */
const warrensMutants = [
  /* NO PROFIT MOLDS (Tyler 2026-11-13): the tier-4 food, the doubled tier-3 blows and alone-from 32 were caught only by the +25% bar (the
     party and the lone Melee lived the hour on both seeds), so they retire with it. The floor still bites on a Warrens that kills. */
  { name: 'tier-3 blows ten times as hard (the Warrens kills its floor party)', edits: [['src/core/combat.js', 'monsterDamageScaleByTier: Object.freeze({ 3: 4.0, 4: 4.0,', 'monsterDamageScaleByTier: Object.freeze({ 3: 40.0, 4: 4.0,']] },
];
/* The Ranger floor's lever: the store shot's price (src/data/supply-basics.js), played on a planted copy. */
/* NO PROFIT MOLDS (Tyler 2026-11-13): the shot-price and Drain Rat coin mutants (gold only) are retired with the +25% bar; the floor still
   bites on a party that does not live the hour. */
const rangerMutants = [
  { name: 'the Drain Rat hits ten times as hard (the Sewer party dies)', dice: { millrace_sewer: 1, coppercap_warrens: 1 }, edits: [['src/data/monsters.js', 'hp: 45, atk: 6, aim: 11, evasion: 10, def: 0, xp: 78, gp: [6, 17]', 'hp: 45, atk: 60, aim: 11, evasion: 10, def: 0, xp: 78, gp: [6, 17]']] },
  { name: 'the store stops selling Iron Bolts (a crossbow over their gate buys none)', dice: { millrace_sewer: 1, coppercap_warrens: 1 },
    edits: [['src/data/supply-basics.js', "  shot('plain_iron_bolts', 'Plain Iron Bolts', 'iron_bolts'),\n", ''], ['src/data/supply-basics.js', "  sellSupply('iron_bolts', 'ammo', 'plain_iron_bolts'),\n", '']] },
];
const engineMutants = [
  { name: 'the row\'s band ignored (the odds decide the reveal again)', case: 'band-is-the-reveal',
    edits: [['src/core/drops.js', '  if (row && LOOT_BANDS.includes(row.band)) return row.band;\n', '']] },
  { name: 'a Trophy is no reveal', case: 'band-is-the-reveal',
    edits: [['src/data/loot-bands.js', "export const REVEAL_BANDS = Object.freeze(['rare', 'trophy']);", "export const REVEAL_BANDS = Object.freeze(['rare']);"]] },
  /* THE SALE LADDER FROM TIER 4 UP (lane/b-phase0-tier4, designer 2026-11-08): each new rate one notch under the floor its twin rule sets
     (0.0747 the Mithril Sword over the Steel, 0.025 the Rune Helm over the Mithril, 0.0127 the Ember Sword over the Rune). The high side is
     gold-intents G1's pin on the whole ladder, and the faucet cap of each ground that drops the tier.
     RE-AIMED (lane/c-hollow-proofs 2026-11-20): these four were "caught" only by a missing hr-accrue/catalogue.js in their plant. Loaded,
     none bit: since the ground income dial (src/data/loot-sale.js, catalogue.js vendorPriceOf) a dialed piece is floored at its lower twin's
     bid, so the floor each rate must stay over is the twin's DIALED bid. MEASURED on this tree: 0.0667 (Mithril Sword, book 1500, over the
     Steel Sword's 100), 0.0200 (Rune Sword 5000 over the Mithril's 100), 0.0088 (Ember Sword 13000 over the Rune's 115), 0.0038 (Dawnsteel
     Platelegs 79200 over the Ember ones' 300). Each mutant is one notch under its floor again. */
  { name: 'tier-4 gear sells at 0.05 of book (a Mithril Sword under the Steel one)', case: 'sale-ladder',
    edits: [['src/data/loot-bands.js', 'export const VENDOR_GEAR_RATES = Object.freeze([0.5, 0.5, 0.14, 0.075, 0.033, 0.015, 0.007]);', 'export const VENDOR_GEAR_RATES = Object.freeze([0.5, 0.5, 0.14, 0.05, 0.033, 0.015, 0.007]);']] },
  { name: 'tier-5 gear sells at 0.015 of book (a Rune Sword under the Mithril one)', case: 'sale-ladder',
    edits: [['src/data/loot-bands.js', 'export const VENDOR_GEAR_RATES = Object.freeze([0.5, 0.5, 0.14, 0.075, 0.033, 0.015, 0.007]);', 'export const VENDOR_GEAR_RATES = Object.freeze([0.5, 0.5, 0.14, 0.075, 0.015, 0.015, 0.007]);']] },
  { name: 'tier-6 gear sells at 0.0085 of book (an Ember Sword under the Rune one)', case: 'sale-ladder',
    edits: [['src/data/loot-bands.js', 'export const VENDOR_GEAR_RATES = Object.freeze([0.5, 0.5, 0.14, 0.075, 0.033, 0.015, 0.007]);', 'export const VENDOR_GEAR_RATES = Object.freeze([0.5, 0.5, 0.14, 0.075, 0.033, 0.0085, 0.007]);']] },
  /* tier 7 (lane/d-barrow-data, designer 2026-11-13; floor re-measured above) */
  { name: 'tier-7 gear sells at 0.0035 of book (a Dawnsteel piece under its Emberforged twin)', case: 'sale-ladder',
    edits: [['src/data/loot-bands.js', 'export const VENDOR_GEAR_RATES = Object.freeze([0.5, 0.5, 0.14, 0.075, 0.033, 0.015, 0.007]);', 'export const VENDOR_GEAR_RATES = Object.freeze([0.5, 0.5, 0.14, 0.075, 0.033, 0.015, 0.0035]);']] },
];

const R = makeReport('hunt-core/drop-tables');
const M = await load(ROOT);
for (const [cn, fn] of Object.entries(cases)) {
  let why = null;
  try { why = fn(M); } catch (e) { why = 'threw ' + (e && e.stack || e); }
  R.ok(!why, cn + ': ' + why);
}
const { loadPlay, PLAY_TREES } = await import(pathToFileURL(join(ROOT, 'tests/hunt-core/fixtures/play-ground.mjs')).href);
const P = await loadPlay(ROOT);
await plays(M, P, M.MONSTERS, R, true);
bigPull(M, P, M.MONSTERS, R, true);
casterFloor(M, P, R, true);
warrensFloor(M, P, R, true);
rangerFloor(M, P, R, true);
casesDone(R);
/* --no-mutate: the rules alone, a few minutes (the whole sweep is hours on a loaded PC; GitHub runs it) */
if (process.argv.includes('--no-mutate')) { R.finish(); process.exit(R.fails.length ? 1 : 0); }

for (const mu of dataMutants) {
  let why = null;
  try { why = cases[mu.case](mutated(M, mu.edit)); } catch (e) { why = 'threw ' + e.message; }
  R.ok(caughtBy(why), 'mutant "' + mu.name + '" was NOT caught by ' + mu.case + missWhy(why));
}
for (const mu of engineMutants) {
  /* load() reads the server catalogue (supabase/functions/hr-accrue): without it every engine mutant threw Cannot find module (lane/c-hollow-proofs) */
  const p = plant(mu.edits, PLAY_TREES);
  try {
    let why = null;
    try { why = cases[mu.case](await load(p.root)); } catch (e) { why = 'threw ' + e.message; }
    R.ok(caughtBy(why), 'mutant "' + mu.name + '" was NOT caught by ' + mu.case + missWhy(why));
  } finally { p.done(); }
}
const groundOf = (rule) => /meadowbrook_thicket|millrace_sewer|mosslight_glade|coppercap_warrens|mill_cellar|wickstead/.exec(rule)[0];
for (const mu of playMutants) {
  const MR = { fails: [], ok(c, msg) { if (!c) this.fails.push(msg); } };
  await plays(M, P, clone(M.MONSTERS, mu.edit), MR, false, mu.grounds || [groundOf(mu.rule)], mu.fresh === true);
  R.ok(MR.fails.some((f) => f.startsWith(mu.rule)), 'mutant "' + mu.name + '" was NOT caught by ' + mu.rule + ' (fails: ' + (MR.fails.join(' | ') || 'none') + ')');
}
/* The big pull: what the floor hours cannot see (a Bear Claw at 2% passes them untouched). */
for (const mu of bigPullMutants) {
  const MR = { fails: [], ok(c, msg) { if (!c) this.fails.push(msg); } };
  bigPull(M, P, clone(M.MONSTERS, mu.edit), MR, false);
  R.ok(MR.fails.some((f) => f.startsWith(mu.rule)), 'mutant "' + mu.name + '" was NOT caught by ' + mu.rule + ' (fails: ' + (MR.fails.join(' | ') || 'none') + ')');
}
for (const mu of plantMutants) {
  const p = plant(mu.edits, PLAY_TREES);
  try {
    const MR = { fails: [], ok(c, msg) { if (!c) this.fails.push(msg); } };
    await plays(await load(p.root), await loadPlay(p.root), M.MONSTERS, MR, false, [groundOf(mu.rule)], mu.fresh === true);
    R.ok(MR.fails.some((f) => f.startsWith(mu.rule)), 'mutant "' + mu.name + '" was NOT caught by ' + mu.rule + ' (fails: ' + (MR.fails.join(' | ') || 'none') + ')');
  } finally { p.done(); }
}
for (const mu of casterMutants) {
  const p = plant(mu.edits, PLAY_TREES);
  try {
    const MR = { fails: [], ok(c, msg) { if (!c) this.fails.push(msg); } };
    casterFloor(M, await loadPlay(p.root), MR, false);
    /* judged by the rule's own lines, never by the list's length (tests/_mutant-verdict.mjs, lane/c-hollow-proofs-browser) */
    const named = MR.fails.filter((f) => f.startsWith('caster-floor: '));
    R.ok(named.length > 0, 'mutant "' + mu.name + '" was NOT caught by caster-floor');
    if (named.length) console.log('  caster mutant "' + mu.name + '" caught: ' + named[0].slice(0, 140));
  } finally { p.done(); }
}
for (const mu of warrensMutants) {
  const p = plant(mu.edits, PLAY_TREES);
  try {
    const MR = { fails: [], ok(c, msg) { if (!c) this.fails.push(msg); } };
    warrensFloor({ ...M, G: await imp(p.root, 'src/data/hunt-grounds.js') }, await loadPlay(p.root), MR, false);
    const named = MR.fails.filter((f) => f.startsWith('warrens-floor: '));
    R.ok(named.length > 0, 'mutant "' + mu.name + '" was NOT caught by warrens-floor');
    if (named.length) console.log('  warrens mutant "' + mu.name + '" caught: ' + named[0].slice(0, 140));
  } finally { p.done(); }
}
for (const mu of rangerMutants) {
  const p = plant(mu.edits, PLAY_TREES);
  try {
    const MR = { fails: [], ok(c, msg) { if (!c) this.fails.push(msg); } };
    rangerFloor(M, await loadPlay(p.root), MR, false, mu.dice);
    const named = MR.fails.filter((f) => f.startsWith('ranger-floor: the millrace_sewer party'));
    R.ok(named.length > 0, 'mutant "' + mu.name + '" was NOT caught by ranger-floor (fails: ' + (MR.fails.join(' | ') || 'none') + ')');
    if (named.length) console.log('  ranger mutant "' + mu.name + '" caught: ' + named[0].slice(0, 160));
  } finally { p.done(); }
}
if (!R.fails.length) console.log('  ' + Object.keys(cases).length + ' cases + the plays, ' + (dataMutants.length + engineMutants.length + playMutants.length + bigPullMutants.length + plantMutants.length + casterMutants.length + warrensMutants.length + rangerMutants.length) + ' mutants caught');
R.finish();
