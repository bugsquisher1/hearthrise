// ════════════════════════════════════════════════════════════════════════
// src/core/signature-upgrade.js — A SIGNATURE TAKES A BETTER ITEM'S LEVEL AND STATS (Tyler, 2026-12-24: every Signature weapon, for gold;
// 2026-12-27: armor and shields too; supabase/migrations/2833-signature-upgrade.sql and 3330-signature-armor-upgrade.sql).
//
// The item put in is used up. The Signature keeps its name, look and effect, and takes that item: its item Level, its stats and the hero Level it
// asks. A Signature has no Trait, so none is lost, and tempering is the hero's slot's, so it stays with the hero.
// What may go in: a plain item of the same kind (upgradeKindOf) with a HIGHER item Level. The kind is a weapon's type (hunt-roles.js roleWeaponOf), a
// shield or a spellbook, or armor's slot and weight; a cape has no weight. Not plain: another Signature's own item, and an item that always carries a
// Trait (the Tower's). A Rare, Very Rare or Hearthforged is a piece, never an item in a bag, so it cannot go in. A Fine or a Masterwork is plain.
//
// The screen reads the price and the rule here; hr_signature_upgrade runs its own twin and refuses a price that differs
// (tests/signature-upgrade-db.mjs holds the two equal over every pair). THE PRICE IS upgradeFee AND NOTHING ELSE.
//
// PURE ESM. No DOM, no clock, no RNG.
// ════════════════════════════════════════════════════════════════════════
import { SIGNATURE_UPGRADE } from '../data/carry-ranks.js';
import { ARMOUR_WEIGHT } from '../data/core-model.js';
import { fixedTraitsOf } from '../data/danger.js';
import { SIGNATURES } from '../data/signatures.js';
import { isShield } from '../data/shields.js';
import { roleWeaponOf } from '../data/hunt-roles.js';
import { ITEMS } from '../data/items.js';
import { carryFee } from './carry-over.js';

const own = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);

/** The gold an upgrade burns, by the Signature's slot and the item Level of the item used up. */
export const upgradeFee = (slot, itemLevel) => carryFee(own(SIGNATURE_UPGRADE.steps, slot) ? SIGNATURE_UPGRADE.steps[slot] : 0, itemLevel);

/** What an item must share with the Signature's own: 'weapon:sword', 'shield:shield', 'body:heavy', 'cape:'; null for a slot with no upgrade. */
export function upgradeKindOf(it) {
  if (!it || !own(SIGNATURE_UPGRADE.steps, it.slot)) return null;
  return it.slot + ':' + (it.slot === 'weapon' ? roleWeaponOf(it) : it.slot === 'shield' ? (isShield(it) ? 'shield' : 'spellbook') : ARMOUR_WEIGHT[it.armourClass] || '');
}

/** Is `piece` a Signature an upgrade takes? */
export const upgrades = (piece) => !!piece && piece.rarity === 'signature' && own(SIGNATURE_UPGRADE.steps, piece.slot) && own(ITEMS, piece.base);

/** Can Signature `piece` ({ rarity, slot, base, il }) take item `base`? { ok: true, il, fee }, or { ok: false, error } in the server's word. */
export function upgradeTo(piece, base, items = ITEMS) {
  if (!upgrades(piece)) return { ok: false, error: 'not_signature' };
  if (!own(items, base)) return { ok: false, error: 'unknown_item' };
  const it = items[base];
  if (upgradeKindOf(it) !== upgradeKindOf(items[piece.base])) return { ok: false, error: 'wrong_kind' };
  if (own(SIGNATURES, base) || fixedTraitsOf(base).length) return { ok: false, error: 'not_plain' };
  if (!Number.isInteger(it.iL)) return { ok: false, error: 'no_item_level' };
  if (!(it.iL > piece.il)) return { ok: false, error: 'not_higher', il: it.iL };
  return { ok: true, il: it.iL, fee: upgradeFee(piece.slot, it.iL) };
}

/** Every item among `ids` the Signature can take, the highest item Level first: [{ base, il, fee }]. */
export const upgradesAmong = (piece, ids) => [...new Set(ids)].map((base) => ({ base, ...upgradeTo(piece, base) })).filter((x) => x.ok)
  .sort((a, b) => b.il - a.il || (a.base < b.base ? -1 : 1)).map(({ base, il, fee }) => ({ base, il, fee }));
