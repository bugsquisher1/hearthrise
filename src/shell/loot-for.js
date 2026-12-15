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
// and the rest of the bag's outgrown gear is SPARE, the Back in town Sell spare gear row (bag-model.js spareSale, with the sidegrades and
// the later pieces kept out). Display only: every piece, count and number is the server's (the envelope's sections); the server judges the sale.
// ════════════════════════════════════════════════════════════════════════
import { judgePiece } from '../core/upgrade-pick.js';
import { wearInput, upgradeOf } from './widgets/upgrade-line.js';
import { spareSale, upgradeWanted, isRareOnly, kindOf } from './bag-model.js';
import { gainsOf } from './upgrade-plan.js';
import { equipmentOf, nameOf } from '../session/item-sections.js';
import { itemName } from './widgets/bits.js';
import { t } from '../render/player-text.js';

/* The order a find's uses are told in: one that puts it on now first */
const RANK = Object.freeze({ upgrade: 0, sidegrade: 1, later: 2 });

/* ONE READ A PIECE WHILE THE HERO STAYS THE SAME: a read is about a third of a millisecond and the card repaints on every envelope, so each
   hero's answers are kept until its worn set, Level, skills or Trait pieces change (the input read whole, without the bag, is the key) */
const MEMO = new WeakMap();
/** One find read for one hero (judgePiece on the hero's own sections), or null. */
export function judgeFor(cs, id) {
  const input = wearInput(cs, { bag: [] });
  const key = JSON.stringify(input);
  let m = MEMO.get(cs);
  if (!m || m.key !== key) { m = { key, at: new Map() }; MEMO.set(cs, m); }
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

/* A sidegrade's trade in Equip upgrades' own words (upgrade-plan.js gainsOf), the first of each side: "+3 Defense, -2 Melee accuracy", or ''. */
function tradeWords(f) {
  return f.before && f.after ? [gainsOf(f.before, f.after)[0], gainsOf(f.before, f.after, true)[0]].filter(Boolean).map((g) => g.text).join(', ') : '';
}

/** The words a find's use reads in under its name: "Upgrade for Mirela", "Sidegrade for Hollis · +3 Defense, −2 Melee accuracy",
    "Hollis grows into it". The trade in Equip upgrades' own words (upgrade-plan.js gainsOf), the first of each side. */
export function lootForWords(f) {
  if (!f) return '';
  if (f.verdict === 'upgrade') return t('summary.for_upgrade', { name: f.name });
  if (f.verdict === 'later') return t('summary.for_later', { name: f.name });
  const trade = tradeWords(f);
  return trade ? t('summary.for_side_trade', { name: f.name, trade }) : t('summary.for_side', { name: f.name });
}

/**
 * TOP LOOT, AS THE END CARD LISTS IT: each find `[item, count]` of the card (its own order, best first: summary-model.js rankLoot) with who
 * it is for (lootFor, the viewed hero first in `heroes`; none on an older card), the finds a hero can use first (an upgrade, a sidegrade,
 * one it grows into), then the rest in the card's order, and Junk last, never at the head (blind playthrough 2026-12-13, C1-F17: a 7 gp
 * Junk drop led Top loot; C2-F22: a sell-only drop sat above the Iron pieces). Stable. Pure over the sections.
 * @returns {{it:string, n:number, use:string}[]}
 */
export function topLoot(heroes, loot) {
  const rows = (loot || []).map(([it, n], i) => {
    const f = heroes && heroes.length ? lootFor(heroes, it) : null;
    return { it, n, use: lootForWords(f), i, r: f ? RANK[f.verdict] : kindOf(it) === 'junk' ? 4 : 3 };
  });
  return rows.sort((a, b) => a.r - b.r || a.i - b.i).map(({ it, n, use }) => ({ it, n, use }));
}

/** The bag's pieces this hero has a use for that Equip upgrades would not put on: its sidegrades and what it grows into. A Set of ids. */
export function keptChoices(cs, bag) {
  const out = new Set();
  for (const r of bag || []) { const j = r && r.id ? judgeFor(cs, r.id) : null; if (j && j.verdict !== 'upgrade') out.add(r.id); }
  return out;
}

/**
 * THE SIDEGRADES WAITING IN THE BAG (live playthrough v0.3.12: the Back in town card read all Done while "Sidegrade for Hollis" sat in the
 * bag): each stack of `bag` this hero reads as a sidegrade (judgeFor), never a locked stack (the player kept it: the plan section's `locked`)
 * and never a piece the Choose row already names (`skip`). [{ id, words }], `words` the piece and its trade. Pure over the sections.
 */
export function sidegradesOf(cs, bag, rules, skip) {
  const out = [];
  for (const r of bag || []) {
    if (!r || !r.id || (rules && rules.locked && rules.locked.has(r.id)) || (skip && skip.has(r.id))) continue;
    const j = judgeFor(cs, r.id);
    if (!j || j.verdict !== 'sidegrade') continue;
    const trade = tradeWords(j);
    out.push({ id: r.id, words: trade ? t('summary.side_piece', { name: itemName(r.id), trade }) : itemName(r.id) });
  }
  return out;
}

/**
 * SELL SPARE GEAR, the one rule the Shop's button and the end card's row both read: the outgrown gear (bag-model.js spareSale), never what
 * Equip upgrades would put on, a sidegrade or a piece the hero grows into (keptChoices), a Rare or a locked stack. One sale's plan.
 */
export function spareOf(cs, bag, rules, shop) {
  const wanted = new Set([...upgradeWanted(upgradeOf(cs)), ...keptChoices(cs, bag)]);
  return spareSale(bag, equipmentOf(cs) || {}, rules, shop, { wanted, isRare: isRareOnly });
}
