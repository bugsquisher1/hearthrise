// ════════════════════════════════════════════════════════════════════════
// src/shell/hunt-ground-facts.js — WHO LIVES ON A GROUND, AND WHAT IS WORTH CHASING THERE.
//
// PURE, from the data rows alone (a new ground or creature shows up here with
// nothing else to edit). The Hunts window's ground page draws both:
//   residentsOf(hunt)  every creature the ground spawns, with how common it is:
//                      its share of the kills at the ground's reference depth (src/core/drop-rate.js
//                      killShares, the rows its drops are written on), or of its spawn points on a
//                      ground with no depth. Until 2026-12-23 it counted `spawns` alone, two bodies a
//                      pocket, and named a third of the creatures wrong: the Maze's 18 Quickthorns were
//                      "uncommon" beside 5 "common" Rosehips, and the Cobalt Beetle waited for "a harder hunt" though
//                      Depth 1 brings it. Tyler 10-18: "Hunt card and bestiary show roughly how
//                      common each is": a word, never a percentage (the mix moves with the depth).
//   scarceSetOf(hunt, worn)  THE GROUND'S GEAR (the loot bands, Tyler 2026-10-23): one
//                      entry a tier, its armour lines' words in each weight (the hero's worn
//                      weight first), the slots they cover and the tier's Scarce weapons:
//                      "Iron, Studded, Adept: helmets, boots; Iron Sword", and `chance`: that a
//                      kill here drops any piece of it.
//   raresOf(hunt)       every Rare and Trophy item and the creature that carries it, Rares
//                      first, and `chance`: per kill of that creature. A row's band decides
//                      (src/core/drops.js bandOf, REVEAL_BANDS), never a server-revealed
//                      surprise (`lucky`, `salvage`).
//   wornWeightOf(eq)   the armour weight a hero wears most (heavy, medium, light), or null.
//   bigPullOf(hunt)    the creatures only a harder tier's bigger pull brings (a pocket's fill rows, hunt-grounds.js pullRows, the
//                      rows the engine spawns), with the smallest pull that does; bigPullLine(hunt) / bigPullParts(hunt, link) say
//                      so on the ground's page, the name a link to its facts (Tyler 2026-11-11: "just link the monster fact, don't
//                      do the parenthesis", "say summons"). Since one pack on Normal for every group (Tyler 2026-11-11) only a
//                      harder hunt brings one: no ground has such a creature today (the Brook Bear stands in Vine Hollow as built).
//   dropWhereWords(item)  the creatures on open grounds that drop it, and where: the one source line for a monster material
//   dropPlaceOf(item)     the place that line's link opens: the hunt it names first, or a summoned creature's facts
//                      (panel 2026-11-01: the House and the recipes named a shortage and never where to end it).
//   materialsOf(hunt)  what this ground drops that a recipe or the House spends, with its carriers and its chance.
//   THE ODDS (Tyler 2026-10-24: "either give like a % drop chance or nothing at all") are the
//   server's own: src/data/monsters.js is the catalogue the hr-accrue engine rolls (bundled
//   into it), and each row's chance on one kill is the roller's (drops.js effectiveDropChance) at the monster's own drop bonus
//   (combat.js weaknessInfo, what the settle hands the roller: hunt-rewards.js payKill), the same for every party size (Tyler 2026-11-08:
//   one difficulty for every group), before any hero's bonus. Never a number typed here (ART_DIRECTION §8).
//   THE HERO'S OWN WAY (lane/scarce-set-way, 2026-12-12; CLAUDE.md §6): under personal loot a roller lands only the gear its worn way
//   wears (src/core/prize-fit.js lootFitOf, the filter hunt-rewards.js payPersonal hands the roller). Every list here that names or prices
//   a drop (scarceSetOf, raresOf, materialsOf, lootOf) takes the hero's worn set `equipment` and reads through that same filter, so a piece
//   the server will never pay this hero is never shown with a chance; no `equipment` (or no weapon worn) narrows nothing, as the server.
//   THE GROUND'S OWN ROWS AND THE HERO'S DEPTH (systems audit 2026-12-22, items 2 and 10): every list reads the rows a hunt on this ground pays
//   from (ground-fight.js rowsOn: the catalogue's with the ground's cache and gear joined) and its Signatures; `at` ({ step, size }) is where
//   this hero hunts it, so a chance is its own at that depth in that company. No `at`: the row's own chance, before any depth or company.
// ════════════════════════════════════════════════════════════════════════
import { wornWeightOf } from '../core/upgrade-pick.js';
import { HUNT_GROUNDS, OPEN_GROUNDS, OPEN_HALL_GROUNDS, DENSITY_PICK, pullRows } from '../data/hunt-grounds.js';
import { hallOfHunt, hallBossOf } from '../data/boss-halls.js';
import { HUNT_INDEX } from '../data/hunts.js';
import { MONSTERS, shownLevelOf } from '../data/monsters.js';
import { rowsOn, fightersOn, dropMods, signaturesOn } from './ground-fight.js';
import { castsOf } from '../data/monster-spells.js';
import { isAttack } from '../data/foe-attacks.js';
import { nameOf as spellName } from '../render/source-names.js';
import { ITEMS } from '../data/items.js';
import { killShares } from '../core/drop-rate.js';
import { DANGER_GROUNDS } from '../data/danger.js';
import { dangerDial } from '../core/hunt/danger.js';
import { bandOf, effectiveDropChance } from '../core/drops.js';
import { lootFitOf, lootShareOf } from '../core/prize-fit.js';
import { weaknessInfo } from '../core/combat.js';
import { ARMOUR_WEIGHT } from '../data/core-model.js';
import { armourLineWord } from '../data/gear-tiers.js';
import { listWords } from '../render/format.js';
import { huntName } from '../session/party-sections.js';
import { isSpentMaterial, isRareRow, isRareItem, isRareOnly } from './bag-model.js';
import { t } from '../render/player-text.js';

/* How common a creature is, by its share of the ground: at least `common` is common,
   under `rare` is rare, between is uncommon (Tyler 10-18: a common majority, some uncommon, one or two rare). */
export const SHARE_BANDS = Object.freeze({ common: 0.25, rare: 0.10 });

const groundOf = (hunt) => Object.values(HUNT_GROUNDS).find((g) => g.hunt === hunt) || null;

/** How common a share is: 'common' | 'uncommon' | 'rare'. */
function shareBand(share) {
  if (share >= SHARE_BANDS.common) return 'common';
  return share < SHARE_BANDS.rare ? 'rare' : 'uncommon';
}

/* Every creature a party meets on ground `g` from Depth 1 (the pull there), or as built on a ground with no depth. */
function metOn(g) {
  const row = DANGER_GROUNDS[g.id], n = row ? dangerDial(g, row.floorStep).pull[0] : 0;
  return new Set(g.pockets.flatMap((p, i) => (row ? pullRows(g, i, n) : p.spawns)).map((s) => s.monster));
}
/* Each of those creatures' share of the ground, { id: share }: its kills at the reference depth, else its spawn points as built. Worked out once
   a ground (its rows never change in a page): asked per monster, the Wiki and the Character window stood still for a second as they first
   opened (2026-12-24). */
const SHARES = new WeakMap();
function sharesOf(g) {
  if (!SHARES.has(g)) SHARES.set(g, Object.freeze(countShares(g)));
  return SHARES.get(g);
}
function countShares(g) {
  const met = metOn(g), kills = killShares(g);
  if (kills) return Object.fromEntries(Object.entries(kills).filter(([id]) => met.has(id)));
  const n = {}, spawns = g.pockets.flatMap((p) => p.spawns);
  for (const s of spawns) n[s.monster] = (n[s.monster] || 0) + 1 / spawns.length;
  return n;
}

/**
 * The ground's creatures, most common first (then lowest Level): [{ id, name, level, boss, share,
 * band, casts }]. `casts`: the names of the area spells it casts on this ground (monster-spells.js castsOf over the row the fight plays), so the page warns before the hunt does. An attack with a Counter (foe-attacks.js) is left out: the player finds it in the fight. [] for a ground the data does not know.
 */
export function residentsOf(hunt) {
  const g = groundOf(hunt);
  if (!g) return [];
  const fighters = fightersOn(g);
  return Object.entries(sharesOf(g)).map(([id, share]) => {
    const m = MONSTERS[id] || {};
    return { id, name: m.name || id, level: Number.isInteger(m.level) ? shownLevelOf(m) : null, boss: m.boss === true, share, band: shareBand(share),
      casts: castsOf(fighters[id] || m).filter((s) => !isAttack(s)).map((s) => spellName(s) || s) };
  }).sort((a, b) => b.share - a.share || (a.level || 0) - (b.level || 0) || (a.name < b.name ? -1 : 1));
}

/* The smallest pull on ground `g` that spawns `id` (the engine's own rows), or 0 if no pull does. */
function pullThatBrings(g, id) {
  for (let n = 1; n <= DENSITY_PICK.max; n++) {
    for (let p = 0; p < g.pockets.length; p++) if (pullRows(g, p, n).some((s) => s.monster === id)) return n;
  }
  return 0;
}

/** The creatures on a ground that Depth 1's pull never brings, only a deeper one: [{ id, name, pull }]. [] for none. */
export function bigPullOf(hunt) {
  const g = groundOf(hunt);
  if (!g) return [];
  const ids = new Set(g.pockets.flatMap((p) => (p.pack || []).map((s) => s.monster))), here = sharesOf(g);
  return [...ids].filter((id) => !here[id]).sort().map((id) => ({ id, name: (MONSTERS[id] || {}).name || id, pull: pullThatBrings(g, id) }));
}

/* THE SUMMONS LINE (Tyler 2026-11-11: "just link the monster fact, don't do the parenthesis", then 'or say "summons" the brook bear'): one plain
   sentence, every name a link to its facts, no drop list. No open ground has one today: each brings its whole pack from Depth 1. */
const SUMMONS = t('hunting.a_harder_hunt_summons') + ' ';
/** The ground page's line as words: "A harder hunt summons the Brook Bear.", or '' when no creature waits for a harder hunt. */
export function bigPullLine(hunt) {
  const said = bigPullOf(hunt).map((m) => t('hunting.the', { name: m.name }));
  return said.length ? SUMMONS + listWords(said, Infinity) + '.' : '';
}
/** The same line as patchParts pieces (src/shell/goto.js), each name { words, target: link(id) }: [] when there is none. */
export function bigPullParts(hunt, link) {
  const big = bigPullOf(hunt);
  if (!big.length) return [];
  /** @type {Array<string | { words: string, target: any }>} */ const out = [SUMMONS];
  big.forEach((m, i) => out.push((i ? (i === big.length - 1 ? ' ' + t('hunting.and_word') + ' ' : ', ') : '') + t('hunting.the', { name: '' }), { words: m.name, target: link ? link(m.id) : null }));
  return out.concat(['.']);
}

const groundName = (g) => huntName(g.hunt);
const groundFloor = (g) => { const b = (HUNT_INDEX[g.hunt] || {}).band; return b ? b[0] : 0; };

/* The open grounds where `item` drops: those a creature carrying it stands on, lowest floor first, else the cheapest pull that brings one. Read once an
   item: the tables are the page's own and a new language loads the page again, while the Hunt Report asked for every ground 24 ms at a time as it opened. */
const DROPS = new Map();
function dropsAt(item) {
  let at = DROPS.get(item);
  if (!at) DROPS.set(item, at = readDrops(item));
  return at;
}
function readDrops(item) {
  const standing = [], pulled = [];
  for (const g of Object.values(OPEN_GROUNDS)) {
    const here = new Set(g.pockets.flatMap((p) => (p.pack || p.spawns).concat(p.spawns).map((s) => s.monster)));
    const names = [], pays = rowsOn(g), lives = sharesOf(g);
    for (const id of here) {
      if (!((pays[id] || {}).drops || []).some((d) => d && d.id === item)) continue;
      if (lives[id]) names.push(MONSTERS[id].name);
      else pulled.push({ g, id, pull: pullThatBrings(g, id) });
    }
    if (names.length) standing.push({ g, names });
  }
  /* AN OPEN KEYED HALL'S BOSS (src/data/boss-halls.js): his rows are the hall's prize, so the hall is where the piece comes from
     ("Dropped by Lord Krell at Krell's Hall"). Before lane/c-krell-uniques every one of Krell's pieces read "grounds that aren't open yet". */
  for (const g of Object.values(OPEN_HALL_GROUNDS)) {
    const boss = hallBossOf(g);
    if (boss && ((rowsOn(g)[boss] || {}).drops || []).some((d) => d && d.id === item)) standing.push({ g, names: [MONSTERS[boss].name] });
  }
  return { standing: standing.sort((a, b) => groundFloor(a.g) - groundFloor(b.g)), best: pulled.sort((a, b) => a.pull - b.pull)[0] || null };
}

/* The Hunts page a ground's line opens: its own, or for a keyed hall the ground its door is on (the hall is a page of that ground). */
const pageOf = (g) => { const h = hallOfHunt(g.hunt); return h && HUNT_GROUNDS[h.id] ? HUNT_GROUNDS[h.id].hunt : g.hunt; };

/**
 * WHERE A MONSTER MATERIAL COMES FROM, the one answer the tip, the House and the recipe rows give. Only creatures on grounds
 * a player can walk today, the lowest ground first: "Dropped by Briarcoat Wolf and Old Grayjaw at Meadowbrook Thicket, and at
 * Wickstead and Mosslight Glade". A creature only a harder hunt brings says that, in Tyler's verb: "Only a harder hunt at Mosslight
 * Glade summons the Brook Bear" (its link opens the creature's facts: dropPlaceOf). '' when no open ground has it (the catalogue keeps
 * rows for creatures no open ground spawns).
 */
/** "Dropped by <names> at <place>": the one wording of a creature drop's source (dropWhereWords below; item-lore.js signatureSourceOf). */
export const droppedByWords = (names, place) => t('hunting.dropped_by_at', { names: listWords(names), place });

export function dropWhereWords(item) {
  const { standing, best } = dropsAt(item);
  if (standing.length) {
    const [first, ...more] = standing;
    return droppedByWords(first.names, groundName(first.g)) + (more.length ? t('hunting.and_at', { more: listWords(more.map((x) => groundName(x.g))) }) : '');
  }
  if (!best) return '';
  return t('hunting.only_a_harder_hunt_at_summons_the', { hunt: groundName(best.g), name: MONSTERS[best.id].name });
}

/** Where dropWhereWords' link goes (src/shell/goto.js targetOf): the hunt it names first, { kind: 'hunt', hunt }; for a creature only a harder
    hunt summons, its facts, { kind: 'monster', id }; null with no line. */
export function dropPlaceOf(item) {
  const { standing, best } = dropsAt(item);
  return standing.length ? { kind: 'hunt', hunt: pageOf(standing[0].g) } : best ? { kind: 'monster', id: best.id } : null;
}

/** The ground dropWhereWords names first, by name; '' for an item no open ground has standing. */
export function dropGroundName(item) { const [first] = dropsAt(item).standing; return first ? groundName(first.g) : ''; }

/** The hunts whose open grounds `item` drops on from a standing creature, lowest floor first (dropWhereWords' grounds, as hunt ids). */
export function dropHuntsOf(item) {
  return dropsAt(item).standing.map((x) => x.g.hunt);
}

/* A Rare row, and the items that are Rares somewhere or everywhere: bag-model.js's (the bag files a Rare as Rare, never Junk: audit 2026-11-18
   A16), the one test this page and the bag share. */
const isRare = isRareRow;
export { isRareItem, isRareOnly };
const nameOf = (id) => (ITEMS[id] && ITEMS[id].n) || id;
const WEIGHTS = Object.freeze(['heavy', 'medium', 'light']);
const SLOT_WORDS = Object.freeze({ helmet: t('hunting.slot_helmets'), body: t('hunting.slot_bodies'), pants: t('hunting.slot_legs'), boots: t('hunting.slot_boots') });

/** The armour weight an equipment map (slot -> item id) wears most among helmet, body, legs and boots; the heavier on a tie; null for none. */
export { wornWeightOf };

/* One row's chance on ONE kill of `monster` (its id): the roller's own, at the monster's own drop bonus and before any hero's (2026-11-10: the page left
   the bonus out, so the Cellar's Slime read its Slime Gel 13% under what the server rolls). */
/* The rows of a drop table this hero can land (lootFitOf over its worn set; every row with no way known). */
const fitRows = (equipment) => { const fit = lootFitOf(equipment); return fit ? (d) => fit(d) === true : () => true; };
/* The share of a row's chance this hero lands (lootShareOf, the roller's own): 1 for its way's, part of it for another weight's plain armor or another kind of plain weapon, 0 for the rest. */
const shareRows = (equipment) => lootShareOf(equipment) || (() => 1);
const rowChance = (g, monster, d, at) => effectiveDropChance(d, at ? dropMods(g, monster, at) : { dropMult: weaknessInfo(MONSTERS[monster], null).dropMult });
/* That one kill of `monster` drops ANY of `rows` (every row rolls on its own: drops.js rollDropTable). */
const anyOf = (g, monster, rows, at) => 1 - rows.reduce((p, d) => p * (1 - rowChance(g, monster, d, at)), 1);

/* THE KILLS A HUNT MAKES HERE: each creature's share of the spawn points on the route (every pocket, for every party size), the ground as built. */
function killMixOf(g) {
  const n = new Map();
  for (const i of g.route) for (const s of g.pockets[i].spawns) n.set(s.monster, (n.get(s.monster) || 0) + 1);
  const all = Array.from(n.values()).reduce((tt, k) => tt + k, 0);
  return new Map(Array.from(n, ([id, k]) => [id, k / all]));
}

/**
 * The ground's Scarce gear, one entry a tier (lowest first): { tier, lines: ['Iron', 'Studded', 'Adept'] (the worn
 * weight's first), slots: ['helmets', 'boots'], weapons: ['Iron Sword'], what: 'helmets, boots and Iron Sword' (the page's words), chance } where `chance` is that one kill here,
 * drops any piece of the tier, for any party size. [] for a ground with none. `equipment` (the server's worn set): only the pieces its way
 * wears (lootFitOf); a tier with none of them is left out.
 */
export function scarceSetOf(hunt, worn, equipment, at = null) {
  const g = groundOf(hunt), fits = fitRows(equipment), pays = rowsOn(g);
  const order = worn && WEIGHTS.includes(worn) ? [worn, ...WEIGHTS.filter((w) => w !== worn)] : WEIGHTS;
  const tiers = new Map();
  const tierOf = (tt) => { if (!tiers.has(tt)) tiers.set(tt, { tier: tt, weights: new Set(), slots: new Set(), weapons: [], rows: new Map() }); return tiers.get(tt); };
  for (const r of residentsOf(hunt)) {
    for (const d of (pays[r.id] || {}).drops || []) {
      const it = d && d.band === 'scarce' && fits(d) && ITEMS[d.id];
      if (!it) continue;
      const e = tierOf(Number(it.tier) || 1), w = ARMOUR_WEIGHT[it.armourClass];
      if (!e.rows.has(r.id)) e.rows.set(r.id, []);
      e.rows.get(r.id).push(d);
      if (it.type === 'armor' && w && SLOT_WORDS[it.slot]) { e.weights.add(it.armourClass); e.slots.add(it.slot); }
      else if (!e.weapons.includes(nameOf(d.id))) e.weapons.push(nameOf(d.id));
    }
  }
  const mix = g ? killMixOf(g) : new Map();
  return [...tiers.values()].sort((a, b) => a.tier - b.tier).map((e) => { const slots = Object.keys(SLOT_WORDS).filter((sl) => e.slots.has(sl)).map((sl) => SLOT_WORDS[sl]); return {
    tier: e.tier,
    item: [...e.rows.values()][0][0].id,   // one of them: a tier asks one Level
    lines: order.map((w) => [...e.weights].find((c) => ARMOUR_WEIGHT[c] === w)).filter(Boolean).map((c) => armourLineWord(c, e.tier)),
    slots,
    weapons: e.weapons,
    /* one list, never "bodies, legs; Bramble Blade" (v0.2.100 played on Wickstead) */
    what: listWords([...slots, ...e.weapons], Infinity),
    chance: Array.from(e.rows, ([id, rows]) => (mix.get(id) || 0) * anyOf(g, id, rows, at)).reduce((tt, c) => tt + c, 0),
  }; });
}

/**
 * WHAT THIS GROUND'S CREATURES DROP THAT A RECIPE OR THE HOUSE SPENDS (panel 2026-11-01: Drops listed gear only, so Wolf Pelt and
 * Silk Thread had no page to be found on): [{ id, name, carriers: [names], chance }], likeliest first, `chance` that one kill here,
 * drops it, for any party size (the same mix and roller as the gear's). A Rare row stays on the Rare list. [] for a ground with none.
 */
export function materialsOf(hunt, equipment, at = null) { const share = shareRows(equipment); return dropTally(hunt, (d) => (isSpentMaterial(d.id) ? share(d) : 0), at); }

/**
 * EVERY OTHER DROP TOO (QA audit 2026-11-18 N9: the Mill Cellar's card left out Rat Tail, Venom Sac, Stinger, Hide and Sticky Core, most of what
 * ten minutes there dropped): every row a kill here can roll that is not gear (the Drops list) or a Rare, materials and sell loot alike, in
 * materialsOf's shape and order. The engine's own rows and roller, never a list typed here.
 */
export function lootOf(hunt, equipment, at = null) { return dropTally(hunt, shareRows(equipment), at); }

/** THE GEAR A KILL HERE CAN DROP, one row an item (the new Hunts page's Equipment; scarceSetOf says the same rows a line a tier), in materialsOf's
    shape and order: the pieces this hero can find, each at the share it lands. */
export function gearOf(hunt, equipment, at = null) { return dropTally(hunt, shareRows(equipment), at, true); }

/* A ground's kill-mix drop rows at the share `landed` says of each (0 leaves it out), past Rares (their own list), tallied per item, likeliest first: the gear (`gear`), or all but the gear. */
function dropTally(hunt, landed, at, gear = false) {
  const g = groundOf(hunt);
  if (!g) return [];
  const mix = killMixOf(g), found = new Map(), pays = rowsOn(g);
  for (const [id, share] of mix) {
    for (const d of (pays[id] || {}).drops || []) {
      if (!d || !d.id || (d.band === 'scarce') !== gear || d.lucky === true || d.salvage === true || isRare(d) || !(landed(d) > 0)) continue;
      if (!found.has(d.id)) found.set(d.id, { id: d.id, name: nameOf(d.id), carriers: [], chance: 0 });
      const e = found.get(d.id);
      e.carriers.push(MONSTERS[id].name);
      e.chance += share * rowChance(g, id, d, at) * landed(d);
    }
  }
  return [...found.values()].filter((e) => e.chance > 0).sort((a, b) => b.chance - a.chance || (a.name < b.name ? -1 : 1));
}

/**
 * Every Rare and Trophy item here and its carrier, Rares first, then the Signatures whose home is a creature here (signature-roll.js), then Trophies:
 * [{ id, name, trophy, signature, carrier: { id, name }, chance }], `chance` per kill of the carrier. `equipment`: only the ones this
 * hero can find, at the share it lands (lootShareOf); a Signature by the piece it is made on, its own way's alone.
 */
export function raresOf(hunt, equipment, at = null) {
  const g = groundOf(hunt), out = [], share = shareRows(equipment), pays = rowsOn(g);
  /* A creature only a bigger pull brings carries its Rares too (the Brook Bear's Claw). */
  for (const r of [...residentsOf(hunt), ...bigPullOf(hunt)]) {
    for (const d of ((pays[r.id] || {}).drops || []).filter((d) => isRare(d) && share(d) > 0)) {
      if (!out.some((x) => x.id === d.id && x.carrier.id === r.id)) {
        out.push({ id: d.id, name: nameOf(d.id), trophy: bandOf(d) === 'trophy', signature: false, carrier: { id: r.id, name: r.name }, chance: rowChance(g, r.id, d, at) * share(d) });
      }
    }
    for (const s of signaturesOn(g, r.id, at)) if (share({ id: s.base }) === 1) out.push({ id: s.id, name: s.name, trophy: false, signature: true, carrier: { id: r.id, name: r.name }, chance: s.chance });
  }
  const rank = (x) => (x.signature ? 1 : x.trophy ? 2 : 0);
  return out.sort((a, b) => rank(a) - rank(b));
}
