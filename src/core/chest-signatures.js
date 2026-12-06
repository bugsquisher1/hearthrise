// ============================================================
// src/core/chest-signatures.js — THE HEARTH CHEST'S SIGNATURES: WHICH LOCK FINDS WHICH NAMED PIECE, AS WHAT, AND HOW OFTEN
// (systems as the designer, lane/cloud-chest-signatures, 2026-12-05; 20-v030-the-roads.md 1.3 "The Tower, Hearth Chest: 16, 19, 37",
// 15-signature-candidates.md "How Signatures work" and "Drops by place"; the rows are src/data/signatures.js SIGNATURE_DROPS { chest, base },
// the locks src/data/chests.js HEARTH_CHEST_KEYS; the server's twin is the generated chest catalogue (tools/gen-signature-drops.mjs) and
// hr_chest_open, which rolls it. Nothing here runs in the hunt engine: the edge never imports this file).
//
// THE DESIGNER'S RULES (the chest's half of src/core/signature-roll.js's):
//   WHERE   a Signature whose drop row is { chest: <lock> } rolls only when a key of that lock is opened at the Hearth Chest: the key row whose
//           id is the lock (the Tower's Bronze, Silver, Gold and Platinum). A Catacomb key of the same metal is another lock and rolls none.
//           No row, no roll: #30 (the Silver lock) and #40 Hearth Mason's Cloak (the Platinum lock) have none and never drop.
//   RATE    one given Signature in DROP_HOURS.rarity.signature.everyHours hunted hours for a hero who opens that lock as often as its key
//           comes. The Tower mints keys faster than they can be used (a key a landing a climb, no earn cap), so what binds is the family's
//           week: KEY_FAMILIES[family].opensPerWeek opens a hero, over a week of hunting at the free hunting day (STAMINA_MAX_MS.free, seven
//           days). One key is worth those hours over those opens (KEY HOURS: 7 x 10 h / 6 = 11.67 h), and a key of the lock finds each of its
//           Signatures at keyHours / everyHours (45 h: 25.9%). This is signature-roll.js hallChance's rule (a key's hours over the
//           Signature's) with the chest's week as the key's source. A Premium day (12 h) reads one in 54 h, inside the band (30 to 60); a
//           hero who buys hunting blocks on top hunts more hours on the same six keys (16 h a day: one in 72 h). A lock's rows together are
//           never past a sure thing (the generator refuses).
//   ONE A KEY  one draw on the key's own server stream (seed 'chest:<n>:signature', n the hero's lifetime key index, beside the weapon's
//           and the outfit's streams), the lock's rows stacked in id order, each exactly its chance: a key finds at most one Signature, and
//           the weapon's and the outfit's odds never move.
//   NO WARMTH, NO STOKE, NO LUCK, NO PITY  the Hearth's warmth and the stokes buy the weapon's odds only; the flame's luck never moves a
//           chest prize or a Signature (21 D-5); the unlucky hero's answer is the market, as on a ground. DUPLICATES allowed (signature-roll.js).
//   THE BASE  the item of the key's own weapon tier (the items' `tier` is the key row's weaponTier) in the Signature's slot, of the kind
//           its seat wears there (the mage's and the healer's cloth, hunt-roles.js WEIGHT_FOR_ROLE); a jewelry slot the slot ladder's rung
//           of that tier. A Bronze lock's piece is a Bronze key's tier, as its weapons are (tests/signature-drop.mjs SD-8 holds each row).
//   THE PIECE  a trait_pieces row of rarity 'signature' (the drop's one table), found where the chest stands (its hunt_id the chest id,
//           step 0, depth 1), its kill the key (instance the press's key, kill_unit the key index), journalled once (kind 'trait', intent
//           'signature_piece'), only while the server's `signatures` switch is on.
//
// PURE ESM, dual-runtime. No DOM, no clock, no Math.random.
// ============================================================

import { SIGNATURES, SIGNATURE_DROPS } from '../data/signatures.js';
import { DROP_HOURS } from '../data/drop-hours.js';
import { HEARTH_CHEST_KEYS, KEY_FAMILIES } from '../data/chests.js';
import { STAMINA_MAX_MS } from '../data/hunt-sessions.js';
import { ITEMS } from '../data/items.js';

const own = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);
/* a week of hunting: the free hunting day (CLAUDE.md section 1, 10 h) seven times */
const WEEK_DAYS = 7;
const HOUR_MS = 3600000;

/** A LOCK'S KEY HOURS: the hunted hours one key of lock `lock` is worth to a hero who opens its family's week in full (a week of the free
    hunting day over the family's opens a week), or null for a lock that is no key row or a family with no week. */
export function lockKeyHours(lock, keys = HEARTH_CHEST_KEYS, families = KEY_FAMILIES) {
  const k = (keys || []).find((x) => x && x.id === lock);
  const f = k && own(families, k.family) ? families[k.family] : null;
  return f && f.opensPerWeek > 0 ? (WEEK_DAYS * STAMINA_MAX_MS.free) / HOUR_MS / f.opensPerWeek : null;
}

/** A key of lock `lock`'s chance at each one of its Signatures: its key hours over the Signature's, never over 1. Null with no key hours. */
export function lockChance(lock, hours = DROP_HOURS.rarity.signature.everyHours, keys = HEARTH_CHEST_KEYS, families = KEY_FAMILIES) {
  const kh = lockKeyHours(lock, keys, families);
  return kh && hours > 0 ? Math.min(1, kh / hours) : null;
}

/**
 * THE CHEST'S HOMES: { lock: [{ id, n, slot, base, iL, ppm }] } sorted by id within a lock (the order the server stacks them), one entry a
 * drop row { chest, base } whose Signature is homed on that very lock (home.kind 'chest', home.id the lock), whose lock is a key row, and
 * whose base is an item; `ppm` the chance in parts per million (lockChance, rounded). {} for none.
 */
export function chestHomes(drops = SIGNATURE_DROPS, sigs = SIGNATURES, keys = HEARTH_CHEST_KEYS, families = KEY_FAMILIES) {
  const out = {};
  for (const id of Object.keys(drops || {}).sort()) {
    const d = drops[id], s = sigs[id];
    if (!d || !own(d, 'chest') || !s || !s.home || s.home.kind !== 'chest' || s.home.id !== d.chest || !own(ITEMS, d.base)) continue;
    const p = lockChance(d.chest, undefined, keys, families);
    if (!p) continue;
    (out[d.chest] || (out[d.chest] = [])).push(Object.freeze({ id, n: s.n, slot: s.slot, base: d.base, iL: ITEMS[d.base].iL, ppm: Math.round(p * 1e6) }));
  }
  return out;
}
