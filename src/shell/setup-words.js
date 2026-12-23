// ════════════════════════════════════════════════════════════════════════
// src/shell/setup-words.js — WHEN EVERY SETUP SLOT IS USED, AND WHEN A SETUP'S GEAR IS NOT AT HAND, IN WORDS. PURE.
//
// Saving a setup is free (redesign direction 9, 1049-setups-free.sql): every hero holds the whole limit and nothing sells another.
// The count comes from `setup_slots` or hr_setup_locked's answer; nothing here knows the limit.
// ════════════════════════════════════════════════════════════════════════

import { ITEMS } from '../data/items.js';
import { nameOf } from '../session/item-sections.js';
import { pieceById } from '../session/piece-sections.js';
import { t } from '../render/player-text.js';
import { pieceName } from './piece-words.js';

/** "Setup Limit Reached (5 / 5)": a label beside the Save it turns off (§11); nothing is for sale. */
export function setupFullWords(count) {
  return t('shell.setup_limit_reached', { vcount: count });
}

/** The account's hero in place `slot`, by name: open here, else as the roster last read it. `ctx`: a window's. */
export function heroNameAt(ctx, slot) {
  const row = ctx.account && typeof ctx.account.lastRoster === 'function' ? (ctx.account.lastRoster() || []).find((h) => h.slot === slot) : null;
  return nameOf(ctx.peers().find((h) => h.slot === slot)) || (row && row.name) || t('shell.character', { slot: slot + 1 });
}

/** A refused answer with the name of the hero that wears the piece it is about (`wornBy`, that hero's slot): what setupGearWords says. Any other
    answer as it came. */
export const heldBy = (r, ctx) => (r && Number.isInteger(r.wornBy) ? { ...r, hero: heroNameAt(ctx, r.wornBy) } : r);

/** A saved setup the server would not put on, with the piece it named: the bag lacks it, or a Rare is worn by another hero (heldBy names it)
    or listed for sale (one in Storage comes out by itself, 1512-rare-storage.sql). '' for any other refusal. `r`: src/session/refusal.js. */
export function setupGearWords(r, cs) {
  if (!r || r.ok) return '';
  if (r.error === 'missing_item') return r.item && Object.hasOwn(ITEMS, r.item) ? t('shell.setup_not_in_bag', { item: ITEMS[r.item].n }) : '';
  const p = r.piece && cs ? pieceById(cs, r.piece) : null;
  if (!p) return '';
  if (r.error === 'piece_worn') return r.hero ? t('shell.setup_worn_by', { item: pieceName(p), name: r.hero }) : '';
  return r.error === 'piece_escrowed' && p.escrow === 'market' ? t('shell.setup_listed', { item: pieceName(p) }) : '';
}
