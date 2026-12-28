// ════════════════════════════════════════════════════════════════════════
// src/shell/loot-for.js — WHAT A FIND IS FOR, AND WHO: THE END CARD'S SELL-OR-USE READ.
//
// Tyler 2026-12-12 (thread "Add real sell-or-use loot choices"): back from a hunt the player wants to see upgrades and real choices, never a
// bag of pieces whose fate was known before the hunt. A plain piece now drops in a cut (docs/design/redesign/30-gear-cuts.md: Reinforced,
// Fitted, True, Heavy, each a trade of one number for another), so a same-tier piece can be a SIDEGRADE: better at one thing, worse at another.
// This reads each find against every hero of the company (core/upgrade-pick.js judgePiece, the Equip upgrades rule) and names the use:
//   upgrade    Equip upgrades would put it on that hero
//   sidegrade  a cut that trades with the worn piece: the player's call, so a sale leaves one of it (keepsOf)
//   later      a higher tier the hero does not meet yet
// A piece no hero has one for is either FOR ANOTHER HERO'S KIT (plain armor of a weight its finder does not wear, or a plain weapon, shield or spellbook of another kind, core/prize-fit.js offWayFor:
// every hero finds some, lane/hunt-drops 2026-12-20), which Sell spare gear leaves while it is of the finder's item Level or over, so it waits for a
// player who wears it, or it is SPARE:
// the Back in town Sell spare gear row (bag-model.js spareSale, over what keepsOf leaves). Display only: every piece, count and number is the server's (the envelope's sections); the server judges the sale.
// ════════════════════════════════════════════════════════════════════════
import { DIMS, EPS, judgePiece, loadoutNeeds, perkOf, perksIn } from '../core/upgrade-pick.js';
import { offWayFor } from '../core/prize-fit.js';
import { kindOf as pieceKind } from '../core/drop-rate.js';
import { itemLevelOf } from '../core/hunt/danger.js';
import { CUT_IDS, MASTERWORK_BASES, baseOfCut, masterworkOf } from '../data/gear-cuts.js';
import { disciplineOf, roleKeyOf } from '../data/hunt-roles.js';
import { ITEMS } from '../data/items.js';
import { wearInput, upgradeOf } from './widgets/upgrade-line.js';
import { KIT_SPARE_LEVEL, aboveWorn, isStartKit, spareSale, upgradeWanted, isRareOnly, kindOf } from './bag-model.js';
import { expandItemSlot } from '../data/gathering.js';
import { gainsOf } from './upgrade-plan.js';
import { equipmentOf, nameOf, presetsOf } from '../session/item-sections.js';
import { settingsOf } from '../session/hunt-sections.js';
import { isShutItem } from '../session/open-jobs.js';
import { levelOf as heroLevelOf } from '../session/character-sections.js';
import { itemName } from './widgets/bits.js';
import { itemTraits } from '../render/source-names.js';
import { t } from '../render/player-text.js';

/* The order a find's uses are told in: one that puts it on now first */
const RANK = Object.freeze({ upgrade: 0, sidegrade: 1, later: 2 });

/* ONE READ A PIECE WHILE THE HERO STAYS THE SAME: a read is about a third of a millisecond and the card repaints on every envelope, so each
   hero's answers are kept until its worn set, Level, skills or Trait pieces change (the input read whole, without the bag, is the key). Two sets
   are kept: the hero as it stands, and dressed from its bag (`equipment`, the Shop's shelves) */
const MEMO = new WeakMap();
/* ...and that input itself is read once a record (every envelope and residue write replaces it whole): sixty finds for four heroes read it 240 times, half of what
   opened the Hunt Report (2026-12-27) */
const READS = new WeakMap();
function readFor(cs, equipment) {
  const kept = (READS.get(cs) || []).filter((r) => r.record === cs.record), had = cs.record && kept.find((r) => r.equipment === equipment);
  if (had) return had;
  const input = wearInput(cs, { bag: [], equipment }), r = { record: cs.record, equipment, input, key: JSON.stringify(input) };
  if (cs.record) READS.set(cs, [r, ...kept].slice(0, 2));
  return r;
}
/** One find read for one hero (judgePiece on the hero's own sections; `equipment` read as worn instead of its own), or null. */
export function judgeFor(cs, id, equipment) {
  const { input, key } = readFor(cs, equipment), kept = MEMO.get(cs) || [];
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
  if (f.verdict === 'kind') return t('summary.for_weapon');
  if (f.verdict === 'spare') return t('summary.for_spare');
  if (f.verdict === 'upgrade') return t('summary.for_upgrade', { name: f.name });
  if (f.verdict === 'later') return t('summary.for_later', { name: f.name });
  const trade = tradeWords(f);
  return trade ? t('summary.for_side_trade', { name: f.name, trade }) : t('summary.for_side', { name: f.name });
}

/* What a find no hero has a use for is: another weight's armor or another kind of weapon for its finder `cs`, else spare plain gear, else nothing to say */
/** @returns {{verdict: string, name?: string} | null} */
function noUse(cs, id) {
  if (offWayFor(equipmentOf(cs) || {}, id)) return { verdict: (ITEMS[id] || {}).type === 'armor' ? 'weight' : 'kind' };
  return Object.prototype.hasOwnProperty.call(CUT_IDS, baseOfCut(id)) ? { verdict: 'spare' } : null;
}

const TOP_FINDS = 6;
/**
 * TOP LOOT, AS THE END CARD LISTS IT: each find `[item, count]` of the card (its own order, best first: summary-model.js rankLoot) with who
 * it is for (lootFor, the viewed hero first in `heroes`; none on an older card), the finds a hero can use first (an upgrade, a sidegrade,
 * one it grows into), then another weight's armor and another kind of weapon, then the rest in the card's order (plain gear nobody wants says Spare), and Junk last, never at the head (blind playthrough 2026-12-13, C1-F17: a 7 gp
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
      r: sealed ? -1 : at !== null && isRareOnly(it) ? -0.5 : f && f.verdict in RANK ? RANK[f.verdict] : f && (f.verdict === 'weight' || f.verdict === 'kind') ? 3 : kindOf(it) === 'junk' ? 5 : 4 };
  });
  return rows.sort((a, b) => a.r - b.r || a.i - b.i).map(({ it, n, use, by, what, to }) => Object.assign({ it, n, use }, named ? { by, what } : to ? { what } : null, to ? { to } : null));
}

/* Another weight's armor worth its place in the bag: of the best armor `equipment` wears, or over; another kind of weapon, shield or spellbook: of the weapon worn, or over. An older piece is nobody's find at that
   hero's hunts, and every kind holds a bag space (the review, 2026-12-20: the bag filled with pieces no sale ever took). BY ITEM LEVEL, never by
   tier: the Shop's Banded pieces (30) share Iron's tier (20), so from Level 20 to 30 every Iron, Studded and Adept find stayed for good (played
   2026-12-23: 57 of the four bags' 400 spaces, after every Sell press). Each piece by its BASE: a True cut reads 3 Levels over it, and one True
   Mithril piece sold every plain Level 60 leather and cloth find (the safety review, 2026-12-23). */
const levelOf = (id) => itemLevelOf(ITEMS[baseOfCut(id)]);
export function offWayKept(equipment, id) {
  const armor = (ITEMS[id] || {}).type === 'armor';
  const worn = Object.values(equipment).filter((x) => (ITEMS[x] || {}).type === (armor ? 'armor' : 'weapon')).map(levelOf);
  return offWayFor(equipment, id) && levelOf(id) >= Math.max(0, ...worn);
}

/**
 * SELL SPARE GEAR, the one rule the Shop's button and the end card's row both read: the outgrown gear (bag-model.js spareSale) over what
 * keepsOf leaves of each stack, never a Rare or a locked one. One sale's plan. `heroes`: the account's open heroes, `cs` among them (a hood
 * the mage would wear is no spare of the tank's: 2026-12-18). A piece Equip upgrades wants, or one of a higher tier than the one worn, leaves a copy for
 * each place it fills, never the stack: a mage in a Rare Apprentice Robe Bottom kept 11 of one Scholar one, press after press (played 2026-12-25). From KIT_SPARE_LEVEL on the practice gear goes too; what a loadout wears stays. A hero the page does not have open is not read.
 */
export function spareOf(cs, bag, rules, shop, heroes) {
  const keeps = keepsOf(cs, bag, heroes), worn = equipmentOf(cs) || {}, wanted = upgradeWanted(upgradeOf(cs));
  const one = (id) => (kindOf(id) === 'gear' && (wanted.has(id) || aboveWorn(id, worn)) ? expandItemSlot(ITEMS[id].slot).length : 0);
  const over = bag.map((r) => ({ id: r.id, qty: r.qty - Math.max(keeps.get(r.id) || 0, one(r.id)) })).filter((r) => r.qty > 0);
  return spareSale(over, worn, rules, shop, { over: true, isRare: isRareOnly, kit: ((heroLevelOf(cs) || {}).level || 0) >= KIT_SPARE_LEVEL });
}

/* Is a worn set with numbers `a` no better than one with `b` anywhere, and worse somewhere? Perks, banes and resistances count. */
function worse(a, b) {
  let less = false;
  const least = (x, y) => { if (x < y - EPS) less = true; return x <= y + EPS; };
  return DIMS.every((k) => least(a[k], b[k])) && perksIn(a, b).every((p) => least(perkOf(a, p), perkOf(b, p)))
    && Object.keys(a.banes).every((c) => least(a.banes[c], b.banes[c]))
    && Object.keys({ ...a.resist, ...b.resist }).every((k) => least(a.resist[k] || 0, b.resist[k] || 0)) && less;
}

/* What a weapon is to change to: { is: its discipline ("scythe"), skill: melee, ranged or magic }, or null for anything else. */
function weaponKind(id) {
  const it = ITEMS[id], is = it && it.type === 'weapon' ? disciplineOf(roleKeyOf(it, null)) : null;
  return is ? { is, skill: it.weaponType === 'ranged' || it.weaponType === 'magic' ? it.weaponType : 'melee' } : null;
}

/**
 * HOW MANY OF EACH STACK THE COMPANY HAS A USE FOR: { item: copies }, all that Sell spare gear leaves of the plain gear a hero's tier has reached.
 * It kept the whole stack of every piece any hero could trade for, so a live four with 60 kinds of gear was offered none to sell (Tyler
 * 2026-12-23, "junk gear is not being sold": 5 Reinforced Platelegs, 4 True Swords). Now:
 *   a saved loadout   the copies it wears and the hero does not (core/upgrade-pick.js loadoutNeeds: played 2026-12-23, the sale took Loadout 3's helm)
 *   each hero         one of each piece it has a use for (two of a ring), the viewed hero first, a copy never counted for two heroes; never one
 *                     better pieces beat on every number and fill its places (a plain Iron Helm beside a True one). A sidegrade counts for the hero that
 *                     holds it alone: two tanks each kept the other's too, in both bags
 *   another way       offWayKept: armor of another weight at the hero's item Level or over, a plain weapon, shield or spellbook of another kind at the worn
 *                     weapon's or over: the best one of a slot and kind
 *   another weapon    the best of each other kind the hero's own skill swings, of any Level
 *   a Masterwork's    one plain piece whose Masterwork is an upgrade for a hero (data/gear-cuts.js MASTERWORK_BASES), while its job is open
 */
export function keepsOf(cs, bag, heroes) {
  const keeps = new Map(), left = new Map(bag.map((r) => [r.id, r.qty]));
  const claim = (id, n) => { const k = Math.min(n, left.get(id) || 0); if (k > 0) { keeps.set(id, (keeps.get(id) || 0) + k); left.set(id, left.get(id) - k); } };
  for (const [id, n] of Object.entries(loadoutNeeds(presetsOf(cs), (settingsOf(cs) || { discipline: null }).discipline, equipmentOf(cs)))) claim(id, n);
  const picked = upgradeWanted(upgradeOf(cs)), list = heroes || [cs];
  for (const h of [cs, ...list.filter((x) => x !== cs)]) {
    if (!list.includes(h)) continue;
    const uses = bag.filter((r) => left.get(r.id) > 0).map((r) => ({ id: r.id, j: judgeFor(h, r.id) }))
      .filter((u) => u.j && (h === cs ? u.j.verdict !== 'upgrade' || picked.has(u.id) : u.j.verdict !== 'sidegrade'));
    /* beaten: better pieces fill every place it has, two for a ring; one with a Trait of its own never is, since no number here holds its rule */
    const places = (u) => expandItemSlot(ITEMS[u.id].slot).length;
    const beaten = (u) => u.j.after && !itemTraits(u.id).length
      && uses.filter((o) => o !== u && o.j.after && o.j.slot === u.j.slot && worse(u.j.after, o.j.after)).reduce((n, o) => n + left.get(o.id), 0) >= places(u);
    for (const u of uses.filter((x) => !beaten(x))) claim(u.id, places(u));
  }
  const best = new Map();
  for (const { id } of bag) {
    if (!offWayKept(equipmentOf(cs) || {}, id)) continue;
    const key = ITEMS[id].slot + ':' + pieceKind(ITEMS[id]), had = best.get(key);
    if (!had || itemLevelOf(ITEMS[id]) > itemLevelOf(ITEMS[had])) best.set(key, id);
  }
  /* ...and the best weapon of each other kind the hero's own skill swings (a hammer hero's scythe): the sale offered one just bought for 21,000 gp at 46 (played
     2026-12-25). Another skill's weapon and the practice ones still go */
  const now = weaponKind((equipmentOf(cs) || {}).weapon);
  for (const { id } of bag) {
    const k = isStartKit(id) ? null : weaponKind(id), key = k && now && k.skill === now.skill && k.is !== now.is ? 'weapon:' + k.is : null, had = best.get(key);
    if (key && (!had || itemLevelOf(ITEMS[id]) > itemLevelOf(ITEMS[had]))) best.set(key, id);
  }
  for (const id of best.values()) if (!keeps.has(id)) claim(id, 1);
  /* ...and one plain piece whose Masterwork a hero would put on, though the plain one is an upgrade for nobody (Tyler 2026-12-27: so a good base is not sold unread) */
  for (const { id } of bag) if (!keeps.has(id) && MASTERWORK_BASES.includes(id) && !isShutItem(masterworkOf(id)) && list.some((h) => (judgeFor(h, masterworkOf(id)) || {}).verdict === 'upgrade')) claim(id, 1);
  return keeps;
}

/** The pieces of `bag` a hero of the company has a use for: what the bag's Select outgrown and a tab's Sell All never take, as each takes whole stacks. */
export const wantedOf = (cs, bag, heroes) => new Set([...upgradeWanted(upgradeOf(cs)), ...keepsOf(cs, bag, heroes).keys()]);
