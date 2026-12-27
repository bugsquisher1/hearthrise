// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/shop-iron/spare-rares.js — WHICH RARES NO HERO OF THE ACCOUNT HAS A USE FOR (the Shop's Select Spare Rares, 2026-12-27: a player
// held 78 of them, many alike, and sold each on its own).
//
// Pure over the server's sections, and it only marks: a Rare is never sold unasked, so the player sees every one picked before the question.
// Spare is a free, unlocked Rare the Shop pays for, that is not
//   a Signature or a Very Rare · a pick of Equip Upgrades (gear-use.js) · in a saved loadout
//   one of the copies a hero could wear: an upgrade, an even or better trade-off, another weapon type at its worn Item Level or higher, or one its Level
//   or skill is short of. A hero counts one copy, two of a ring.
// With a hero this page has not opened, or one the server has not said the gear of, nothing is called spare.
// ════════════════════════════════════════════════════════════════════════
import { ITEMS } from '../../../data/items.js';
import { expandItemSlot } from '../../../data/gathering.js';
import { offRoleWeight } from '../../../core/upgrade-pick.js';
import { presetsOf } from '../../../session/item-sections.js';
import { freePiecesOf } from '../../../session/piece-sections.js';
import { gearRead } from '../../gear-use.js';
import { itemOf, ledTo, rowsFor } from '../../item-verdicts.js';
import { wields } from '../../piece-suits.js';
import { stackPieces } from '../inventory/doll.js';

/** Could the hero of `row` (item-verdicts.js) come to wear Rare `p`? Pure. */
export function couldWear(row, p) {
  if (row.verdict === 'upgrade' || row.verdict === 'best') return true;
  if (row.verdict === 'tradeoff') return ledTo(row);
  if (row.verdict === 'build') return !row.worn || itemOf(p).il >= row.worn.il;
  return !!row.need && wields(row.hero.cs, p.base) !== false && !offRoleWeight(p.base, row.hero.role);
}

/** The account's spare Rares, as the bag lists them. */
export function spareRares(ctx) {
  const read = gearRead(ctx);
  if (!read.all) return [];
  const saved = new Set(read.heroes.flatMap((h) => (presetsOf(h) || []).flatMap((s) => Object.values(s.pieces)))), out = [];
  const taken = (p) => saved.has(p.id) || read.heroes.some((h) => read.picks.get(h).has(p.id));
  for (const alike of stackPieces(freePiecesOf(ctx.character)).of.values()) {
    const p = alike[0];
    if (p.locked || p.sell === null || p.rarity !== 'rare' || p.signature) continue;
    const rows = rowsFor(p, read.heroes);
    if (rows.length < read.heroes.length) return [];
    const places = expandItemSlot(ITEMS[p.base].slot).length, keep = rows.filter((r) => couldWear(r, p)).length * places;
    const loose = alike.filter((x) => !taken(x));
    out.push(...loose.slice(Math.max(0, keep - (alike.length - loose.length))));
  }
  return out;
}
