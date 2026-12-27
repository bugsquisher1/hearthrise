// ════════════════════════════════════════════════════════════════════════
// src/session/piece-intents.js — WEARING, SELLING AND BREAKING DOWN A TRAIT PIECE (1072-piece-verbs.sql, 1408-break-down.sql).
//
// Each verb is ONE intent naming this character's slot, the piece's id (a row the server owns) and, for a sale, the price the `pieces`
// section showed (its `sell`). The server locks the piece and re-proves every property (the account's, free, not escrowed, the slot it
// fits, the hero's Level, in town and idle), re-prices a sale and answers quote_changed when it moved. ON OK THE ANSWER IS THE ENVELOPE
// (rule 11): it is taken as the character, so the piece shows worn, or gone and the purse paid, only from the server's word.
// Taking a piece off is the equip intent (`{ <slot>: null }`, actions.js wear): the server frees the piece and puts nothing in the bag.
//   wearPiece(account, cs, piece, equipSlot)   hr_piece_wear (equipSlot null: the base's only slot; a ring names which)
//   sellPiece(account, cs, piece)              hr_piece_sell at piece.sell
//   sellPieces(account, cs, pieces)            hr_piece_sell_many (3266-sell-many-rares.sql): all of them or none, each at its own `sell`
//   breakPiece(account, cs, piece)             hr_piece_break: the piece gone, its home ground's parts in this hero's bag (what they are is the
//                                              server's: core/break-down.js words the ask)
//   upgradeSignature(account, cs, piece, to)   hr_signature_upgrade (2833-signature-upgrade.sql): weapon `to.base` used up, its item Level and stats the Signature's
//   givePiece(account, cs, piece, to)          hr_piece_give (1267-piece-give.sql) to `to`, one of the heroes the section names under the
//                                              piece's `give` ({ user, slot }); the server re-proves the seat, the friendship, the 48 h, once ever
//                                              and the day's three, and the answer is the giver's envelope
//   lockPieces(account, cs, pieces, locked)   hr_piece_lock (2950-rare-lock.sql): the account's pieces locked or unlocked, any time
//   storePieces(account, cs, pieces, stored)   hr_piece_store (1512-rare-storage.sql): free pieces into Storage (true) or stored ones out of it, in town only
//                                              (1627-rare-storage-town.sql)
// ════════════════════════════════════════════════════════════════════════
import { askVia } from './intent-ledger.js';
import { afterRefusal } from './quoted-ask.js';
import { refusalOf } from './refusal.js';

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const BASE = /^[a-z0-9_]{1,64}$/;
const SLOT = /^[a-z0-9_]{1,32}$/;
const newIdem = () => globalThis.crypto.randomUUID();

/* The server's answer: on ok its envelope is the character (taken like a load, read again only when it would not land). */
async function settled(cs, ans) {
  const b = ans && ans.body && typeof ans.body === 'object' ? ans.body : {};
  if (ans && ans.ok && b.ok === true) { if (cs.status !== 'closed') await cs.load(b); return { ok: true }; }
  const r = refusalOf(ans);
  await afterRefusal(cs, ans);   // the screen was behind the server: re-read once (A20)
  return r;
}

function ask(account, cs, verb, send) {
  if (!account || !account.server || !cs) return Promise.resolve({ ok: false, error: 'bad_intent' });
  return askVia(cs, verb, async () => settled(cs, await send(account.server)));
}

/** Put one of the account's pieces on this hero, in `equipSlot` (null: the slot its base fits). */
export function wearPiece(account, cs, piece, equipSlot) {
  if (!piece || !ID.test(String(piece.id)) || (equipSlot !== null && equipSlot !== undefined && !SLOT.test(String(equipSlot)))) return Promise.resolve({ ok: false, error: 'bad_intent' });
  return ask(account, cs, 'piece_wear', (server) => server.rpc('hr_piece_wear', { p_slot: cs.slot, p_piece: piece.id, p_equip_slot: equipSlot || null, p_idem: newIdem() }));
}

/** Sell one free piece to the store at the price the server showed for it. */
export function sellPiece(account, cs, piece) {
  if (!piece || !ID.test(String(piece.id)) || !Number.isSafeInteger(piece.sell) || piece.sell < 0) return Promise.resolve({ ok: false, error: 'bad_intent' });
  return ask(account, cs, 'piece_sell', (server) => server.rpc('hr_piece_sell', { p_slot: cs.slot, p_piece: piece.id, p_gold: piece.sell, p_idem: newIdem() }));
}

/** Break one free piece down into parts of its Trait's home ground. */
export function breakPiece(account, cs, piece) {
  if (!piece || !ID.test(String(piece.id))) return Promise.resolve({ ok: false, error: 'bad_intent' });
  if (!account || !account.server || !cs) return Promise.resolve({ ok: false, error: 'bad_intent' });
  return askVia(cs, 'piece_break', async () => settled(cs, await account.server.rpc('hr_piece_break', { p_slot: cs.slot, p_piece: piece.id, p_idem: newIdem() })));
}

/** Put weapon `to.base` into Signature weapon `piece` at the price shown (`to.fee`, core/signature-upgrade.js): the weapon is used up. */
export function upgradeSignature(account, cs, piece, to) {
  if (!piece || !ID.test(String(piece.id)) || !to || !BASE.test(String(to.base)) || !Number.isSafeInteger(to.fee) || to.fee < 0) return Promise.resolve({ ok: false, error: 'bad_intent' });
  return ask(account, cs, 'signature_upgrade', (server) => server.rpc('hr_signature_upgrade', { p_slot: cs.slot, p_piece: piece.id, p_base: to.base, p_fee: to.fee, p_idem: newIdem() }));
}

/** Give one free Rare to a friend's hero that sat in the hunt it dropped in (one the section's `give` names). */
export function givePiece(account, cs, piece, to) {
  if (!piece || !ID.test(String(piece.id)) || !to || !ID.test(String(to.user)) || !Number.isInteger(to.slot) || to.slot < 0 || to.slot > 5) return Promise.resolve({ ok: false, error: 'bad_intent' });
  return ask(account, cs, 'piece_give', (server) => server.rpc('hr_piece_give', { p_slot: cs.slot, p_piece: piece.id, p_to_user: to.user, p_to_slot: to.slot, p_idem: newIdem() }));
}

const idsOf = (pieces) => (Array.isArray(pieces) ? pieces.map((p) => String(p && p.id)) : []);
const goodIds = (ids) => ids.length > 0 && ids.length <= 200 && ids.every((id) => ID.test(id)) && new Set(ids).size === ids.length;
/** Sell free pieces to the store in one press, each at the price the server showed for it: all of them or none. */
export function sellPieces(account, cs, pieces) {
  const ids = idsOf(pieces);
  if (!goodIds(ids) || ids.length > 100 || pieces.some((p) => !Number.isSafeInteger(p.sell) || p.sell < 0)) return Promise.resolve({ ok: false, error: 'bad_intent' });
  return ask(account, cs, 'piece_sell', (server) => server.rpc('hr_piece_sell_many', { p_slot: cs.slot, p_pieces: ids, p_gold: pieces.map((p) => p.sell), p_idem: newIdem() }));
}
/** Lock pieces, or unlock them (2950-rare-lock.sql): all of them or none, and again is no change, so no key. */
export function lockPieces(account, cs, pieces, locked) {
  const ids = idsOf(pieces);
  if (!goodIds(ids)) return Promise.resolve({ ok: false, error: 'bad_intent' });
  return ask(account, cs, 'piece_lock', (server) => server.rpc('hr_piece_lock', { p_slot: cs.slot, p_pieces: ids, p_locked: locked === true }))
    .then((r) => (r.ok ? r : Object.assign(r, { verb: 'piece_lock' })));
}

/** Put the account's free pieces in Storage, or take them out (1512-rare-storage.sql): all of them or none, and again is no change, so no key. */
export function storePieces(account, cs, pieces, stored) {
  const ids = idsOf(pieces);
  if (!goodIds(ids)) return Promise.resolve({ ok: false, error: 'bad_intent' });
  return ask(account, cs, 'piece_store', (server) => server.rpc('hr_piece_store', { p_slot: cs.slot, p_pieces: ids, p_stored: stored === true }))
    .then((r) => (r.ok ? r : Object.assign(r, { verb: 'piece_store' })));
}
