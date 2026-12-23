// ════════════════════════════════════════════════════════════════════════
// src/shell/loot-for.js — WHAT A FIND IS FOR, AND WHO: THE END CARD'S SELL-OR-USE READ.
//
// Tyler 2026-12-12 (thread "Add real sell-or-use loot choices"): back from a hunt the player wants to see upgrades and real choices, never a
// bag of pieces whose fate was known before the hunt. A plain piece now drops in a cut (docs/design/redesign/30-gear-cuts.md: Reinforced,
// Fitted, True, Heavy, each a trade of one number for another), so a same-tier piece can be a SIDEGRADE: better at one thing, worse at another.
// This reads each find against every hero of the company (core/upgrade-pick.js judgePiece, the Equip upgrades rule) and names the use:
//   upgrade    Equip upgrades would put it on that hero
//   sidegrade  a cut that trades with the worn piece: the player's call, never swept by a sale
//   later      a higher tier the hero does not meet yet
// A piece no hero has one for is either FOR ANOTHER WEIGHT (plain armor of a weight its finder does not wear, core/prize-fit.js offWeightFor:
// every hero finds some, lane/hunt-drops 2026-12-20), which Sell spare gear leaves while it is of the finder's item Level or over, so it waits for a
// player who wears it, or it is SPARE:
// the Back in town Sell spare gear row (bag-model.js spareSale, with the sidegrades, the later and the other-weight pieces kept out). Display only: every piece, count and number is the server's (the envelope's sections); the server judges the sale.
// ════════════════════════════════════════════════════════════════════════
import { judgePiece, loadoutNeeds } from '../core/upgrade-pick.js';
import { offWeightFor } from '../core/prize-fit.js';
import { itemLevelOf } from '../core/hunt/danger.js';
import { CUT_IDS, baseOfCut } from '../data/gear-cuts.js';
import { ITEMS } from '../data/items.js';
import { wearInput, upgradeOf } from './widgets/upgrade-line.js';
import { spareSale, upgradeWanted, isRareOnly, kindOf } from './bag-model.js';
import { gainsOf } from './upgrade-plan.js';
import { equipmentOf, nameOf, presetsOf } from '../session/item-sections.js';
import { settingsOf } from '../session/hunt-sections.js';
import { itemName } from './widgets/bits.js';
import { t } from '../render/player-text.js';

/* The order a find's uses are told in: one that puts it on now first */
const RANK = Object.freeze({ upgrade: 0, sidegrade: 1, later: 2 });

/* ONE READ A PIECE WHILE THE HERO STAYS THE SAME: a read is about a third of a millisecond and the card repaints on every envelope, so each
   hero's answers are kept until its worn set, Level, skills or Trait pieces change (the input read whole, without the bag, is the key). Two sets
   are kept: the hero as it stands, and dressed from its bag (`equipment`, the Shop's shelves) */
const MEMO = new WeakMap();
/** One find read for one hero (judgePiece on the hero's own sections; `equipment` read as worn instead of its own), or null. */
export function judgeFor(cs, id, equipment) {
  const input = wearInput(cs, { bag: [], equipment });
  const key = JSON.stringify(input), kept = MEMO.get(cs) || [];
  let m = kept.find((x) => x.key === key);
  if (!m) { m = { key, at: new Map() }; MEMO.set(cs, [m, ...kept].slice(0, 2)); }
  if (!m.at.has(id)) m.at.set(id, judgePiece(input, id));
  return m.at.get(id);
}

/**
 * WHO A FIND IS FOR: the best use any hero of `heroes` (the viewed hero first) has for item `id`, with the hero's name, or null when none
 * has one. A tie in use goes to the hero listed first. Pure over the sections.
 * @returns {{verdict:string, name:string, slot:string, up?:string[], down?:string[]}|null}
 */
export function lootFor(heroes, id) {
  let best = null;
  for (const h of heroes || []) {
    const j = h ? judgeFor(h, id) : null;
    if (j && (!best || RANK[j.verdict] < RANK[best.verdict])) best = Object.assign({ name: nameOf(h) || '' }, j);
  }
  return best;
}

/* A sidegrade's trade, the first of each side (gainsOf), or ''. */
function tradeWords(f) {
  return f.before && f.after ? [gainsOf(f.before, f.after)[0], gainsOf(f.before, f.after, true)[0]].filter(Boolean).map((g) => g.text).join(', ') : '';
}

/** The words a find's use reads in under its name: "Upgrade for Mirela", "Trade-off for Hollis: +3 Defense, −2 Melee accuracy",
    "Hollis grows into it". The trade in Equip upgrades' own words (upgrade-plan.js gainsOf), the first of each side. */
export function lootForWords(f) {
  if (!f) return '';
  if (f.verdict === 'weight') return t('summary.for_weight');
  if (f.verdict === 'spare') return t('summary.for_spare');
  if (f.verdict === 'upgrade') return t('summary.for_upgrade', { name: f.name });
  if (f.verdict === 'later') return t('summary.for_later', { name: f.name });
  const trade = tradeWords(f);
  return trade ? t('summary.for_side_trade', { name: f.name, trade }) : t('summary.for_side', { name: f.name });
}

/* What a find no hero has a use for is: another weight's armor for its finder `cs`, else spare plain gear, else nothing to say */
/** @returns {{verdict: string, name?: string} | null} */
function noUse(cs, id) {
  if (offWeightFor(equipmentOf(cs) || {}, id)) return { verdict: 'weight' };
  return Object.prototype.hasOwnProperty.call(CUT_IDS, baseOfCut(id)) ? { verdict: 'spare' } : null;
}

const TOP_FINDS = 6;
/**
 * TOP LOOT, AS THE END CARD LISTS IT: each find `[item, count]` of the card (its own order, best first: summary-model.js rankLoot) with who
 * it is for (lootFor, the viewed hero first in `heroes`; none on an older card), the finds a hero can use first (an upgrade, a sidegrade,
 * one it grows into), then another weight's armor, then the rest in the card's order (plain gear nobody wants says Spare), and Junk last, never at the head (blind playthrough 2026-12-13, C1-F17: a 7 gp
 * Junk drop led Top loot; C2-F22: a sell-only drop sat above the Iron pieces). Stable. Pure over the sections.
 * A PARTY'S CARD TELLS EVERY OWN HERO'S FINDS (playtest 2026-12-20: only the hero on screen): `mates` [{ hero, name, loot }] (party-result.js
 * mateCardsOf) join this hero's (`self` its name), each row then saying who found it, "Found by Mirela", its `by`; another weight's armor is
 * read for its finder; `what` is a named row's use without its finder (the iron report's best find labels the finder itself).
 * `at`: the slot of the hero on screen: finds of one worth then keep the account's own order of heroes, whoever that is (?ui=iron; town review
 * 2026-12-23: Loot Kept came in another order each time the report opened). None: this hero's own finds first.
 * With no `at` the list is a TOP list, each hero's best TOP_FINDS; with one it is all that was kept (the new UI's Loot Kept), and a rare
 * drop stands before the everyday finds, whoever can use it (H171: the boss's Kingsgrate, one in 25 hours, was 22nd of 26, after 130 Bones and every trade-off).
 * A use another hero has keeps its hero, `to`: the iron report says who holds the piece on a line of its own (hunting review H135).
 * @returns {{it:string, n:number, use:string, by?:string, what?:string, to?:string}[]}
 */
export function topLoot(heroes, loot, mates = [], self = '', at = null) {
  const top = (list) => (at === null ? (list || []).slice(0, TOP_FINDS) : list || []);
  const own = { hero: heroes && heroes[0], name: self, loot }, finds = [own, ...(mates || [])], place = (h) => (h === own ? at : h.hero ? h.hero.slot : finds.length);
  if (at !== null) finds.sort((a, b) => place(a) - place(b));
  const named = finds.length > 1;
  const rows = finds.flatMap((h) => top(h.loot).map(([it, n]) => ({ it, n, h }))).map(({ it, n, h }, i) => {
    const f = heroes && heroes.length ? lootFor(heroes, it) || noUse(h.hero || heroes[0], it) : null;
    const by = named ? h.name || '' : '', sealed = !!(ITEMS[it] && ITEMS[it].type === 'cache');
    /* a sealed cache first, saying what it is for (blind player 2026-12-20: it sat unseen in Valuables) */
    const what = sealed ? t('summary.cache_found') : lootForWords(f);
    /* the find sits in its finder's bag: a use another hero has says who holds it, since Equip upgrades puts on only what a hero's own bag holds
       (critic iron-play P1-6: "Upgrade for Yeva" stood under an Equip that read Done); a named row's "Found by" already says it */
    const holder = h.hero ? nameOf(h.hero) || h.name || '' : h.name || '';
    const to = !sealed && f && f.name && holder && f.name !== holder && f.verdict in RANK ? f.name : '';
    const held = to && !by ? t('summary.for_held', { use: what, holder }) : what;
    return { it, n, by, what, to, use: [by ? t('summary.found_by', { name: by }) : '', held].filter(Boolean).join(' · '), i,
      r: sealed ? -1 : at !== null && isRareOnly(it) ? -0.5 : f && f.verdict in RANK ? RANK[f.verdict] : f && f.verdict === 'weight' ? 3 : kindOf(it) === 'junk' ? 5 : 4 };
  });
  return rows.sort((a, b) => a.r - b.r || a.i - b.i).map(({ it, n, use, by, what, to }) => Object.assign({ it, n, use }, named ? { by, what } : to ? { what } : null, to ? { to } : null));
}

/* Another weight's armor worth its place in the bag: of the best armor `equipment` wears, or over. An older piece is nobody's find at that
   hero's hunts, and every kind holds a bag space (the review, 2026-12-20: the bag filled with pieces no sale ever took). BY ITEM LEVEL, never by
   tier: the Shop's Banded pieces (30) share Iron's tier (20), so from Level 20 to 30 every Iron, Studded and Adept find stayed for good (played
   2026-12-23: 57 of the four bags' 400 spaces, after every Sell press). Each piece by its BASE: a True cut reads 3 Levels over it, and one True
   Mithril piece sold every plain Level 60 leather and cloth find (the safety review, 2026-12-23). */
const levelOf = (id) => itemLevelOf(ITEMS[baseOfCut(id)]);
export function offWeightKept(equipment, id) {
  const worn = Object.values(equipment).filter((x) => (ITEMS[x] || {}).type === 'armor').map(levelOf);
  return offWeightFor(equipment, id) && levelOf(id) >= Math.max(0, ...worn);
}

/**
 * SELL SPARE GEAR, the one rule the Shop's button and the end card's row both read: the outgrown gear (bag-model.js spareSale), never what
 * Equip upgrades would put on, a sidegrade or a piece the hero grows into, armor of another weight of the hero's item Level or over, a Rare or a locked stack. One sale's plan.
 * `heroes`: the account's open heroes, `cs` among them (a hood the mage would wear is no spare of the tank's: 2026-12-18): a piece any of them has a use for
 * stays. A hero the page does not have open is not read.
 */
export function spareOf(cs, bag, rules, shop, heroes) {
  return spareSale(bag, equipmentOf(cs) || {}, rules, shop, { wanted: wantedOf(cs, bag, heroes), isRare: isRareOnly });
}

/* What this hero's saved loadouts wear and the hero does not wear now (played 2026-12-23: the sale took Loadout 3's helm, and Equip Loadout then refused
   the whole set), by the rule the company's Start leaves them by (core/upgrade-pick.js loadoutNeeds). */
const loadoutPieces = (cs) => Object.keys(loadoutNeeds(presetsOf(cs), (settingsOf(cs) || { discipline: null }).discipline, equipmentOf(cs)));

/** The pieces of `bag` a hero of the company has a use for, a saved loadout's among them: what neither Sell spare gear nor the bag's Select outgrown takes. */
export function wantedOf(cs, bag, heroes) {
  const wanted = upgradeWanted(upgradeOf(cs));
  for (const id of loadoutPieces(cs)) wanted.add(id);
  for (const { id } of bag) if ((heroes || [cs]).some((h) => { const j = judgeFor(h, id); return j && (h !== cs || RANK[j.verdict]); })) wanted.add(id);
  for (const { id } of bag) if (offWeightKept(equipmentOf(cs) || {}, id)) wanted.add(id);
  return wanted;
}
