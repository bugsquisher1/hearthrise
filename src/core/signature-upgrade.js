// ════════════════════════════════════════════════════════════════════════
// src/core/signature-upgrade.js — A SIGNATURE WEAPON TAKES A BETTER WEAPON'S LEVEL AND STATS (Tyler, 2026-12-24: every Signature weapon, for
// gold; supabase/migrations/2833-signature-upgrade.sql).
//
// The weapon put in is used up. The Signature keeps its name, look and effect, and takes that weapon's item: its item Level, its stats and the
// hero Level it asks. A Signature has no Trait, so none is lost, and tempering is the hero's weapon slot's, so it stays with the hero.
// What may go in: a plain weapon of the same kind (hunt-roles.js roleWeaponOf) with a HIGHER item Level. Not plain: another Signature's own item,
// and a weapon that always carries a Trait (the Tower's). A Rare, Very Rare or Hearthforged is a piece, never an item in a bag, so it cannot go in.
//
// The screen reads the price and the rule here; hr_signature_upgrade runs its own twin and refuses a price that differs
// (tests/signature-upgrade-db.mjs holds the two equal over every pair). THE PRICE IS upgradeFee AND NOTHING ELSE.
//
// PURE ESM. No DOM, no clock, no RNG.
// ════════════════════════════════════════════════════════════════════════
import { SIGNATURE_UPGRADE } from '../data/carry-ranks.js';
import { fixedTraitsOf } from '../data/danger.js';
import { SIGNATURES } from '../data/signatures.js';
import { roleWeaponOf } from '../data/hunt-roles.js';
import { ITEMS } from '../data/items.js';
import { carryFee } from './carry-over.js';

const own = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);

/** The gold an upgrade burns, by the item Level of the weapon used up. */
export const upgradeFee = (itemLevel) => carryFee(SIGNATURE_UPGRADE.steps, itemLevel);

/** Is `piece` a Signature weapon, the only kind of piece an upgrade takes? */
export const upgrades = (piece) => !!piece && piece.rarity === 'signature' && piece.slot === 'weapon' && own(ITEMS, piece.base);

/** Can Signature weapon `piece` ({ rarity, slot, base, il }) take item `base`? { ok: true, il, fee }, or { ok: false, error } in the server's word. */
export function upgradeTo(piece, base, items = ITEMS) {
  if (!upgrades(piece)) return { ok: false, error: 'not_signature' };
  if (!own(items, base)) return { ok: false, error: 'unknown_item' };
  const it = items[base];
  if (it.slot !== 'weapon' || roleWeaponOf(it) !== roleWeaponOf(items[piece.base])) return { ok: false, error: 'wrong_kind' };
  if (own(SIGNATURES, base) || fixedTraitsOf(base).length) return { ok: false, error: 'not_plain' };
  if (!Number.isInteger(it.iL)) return { ok: false, error: 'no_item_level' };
  if (!(it.iL > piece.il)) return { ok: false, error: 'not_higher', il: it.iL };
  return { ok: true, il: it.iL, fee: upgradeFee(it.iL) };
}

/** Every weapon among `ids` the Signature can take, the highest item Level first: [{ base, il, fee }]. */
export const upgradesAmong = (piece, ids) => [...new Set(ids)].map((base) => ({ base, ...upgradeTo(piece, base) })).filter((x) => x.ok)
  .sort((a, b) => b.il - a.il || (a.base < b.base ? -1 : 1)).map(({ base, il, fee }) => ({ base, il, fee }));
