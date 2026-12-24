// ════════════════════════════════════════════════════════════════════════
// src/session/hearth-forge.js — THE HEARTH MOLD'S FOUR PRESSES (2462-hearth-molds.sql, docs/design/hearthforged.md).
//   fillMold(account, cs, mold, items)       hr_mold_fill: `items` { item: how many }, taken from this hero's bag, then Storage
//   emptyMold(account, cs, mold)             hr_mold_empty: every part back in Storage
//   forgePiece(account, cs, mold, piece)     hr_forge at the fee the section showed (piece.forgeFee); the item is then held with two Traits to choose from
//   pickForged(account, cs, piece, trait)    hr_forge_pick: one of the two (piece.forge.offer)
// ONE PRESS, ONE KEY: a lost answer keeps its key, and the same press again asks with it, so nothing is taken or paid twice. An ok answer IS the
// character (rule 11). The server judges every part, Level, price and Trait again.
// ════════════════════════════════════════════════════════════════════════
import { askVia } from './intent-ledger.js';
import { afterRefusal } from './quoted-ask.js';
import { refusalOf } from './refusal.js';
import { answerLost } from './market-gesture.js';

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const good = (p) => !!p && ID.test(String(p.id));
const bad = () => Promise.resolve({ ok: false, error: 'bad_intent' });

/* the key of a press whose answer was lost, by what it asked: { sig, key } per character session */
const LOST = new WeakMap();

function press(account, cs, verb, send, sig) {
  if (!account || !account.server || !cs) return bad();
  return askVia(cs, verb, async () => {
    const held = LOST.get(cs), key = held && held.sig === verb + sig ? held.key : globalThis.crypto.randomUUID();
    const ans = await send(account.server, key), b = ans && ans.body && typeof ans.body === 'object' ? ans.body : {};
    if (ans && ans.ok && b.ok === true) { LOST.delete(cs); if (cs.status !== 'closed') await cs.load(b); return { ok: true }; }
    const r = { ...refusalOf(ans || {}), verb };
    if (answerLost(r)) LOST.set(cs, { sig: verb + sig, key }); else LOST.delete(cs);
    await afterRefusal(cs, ans);
    return r;
  });
}

export function fillMold(account, cs, mold, items) {
  const rows = Object.entries(items || {});
  if (!good(mold) || !rows.length || !rows.every(([, n]) => Number.isSafeInteger(n) && n > 0)) return bad();
  return press(account, cs, 'mold_fill', (server, key) => server.rpc('hr_mold_fill', { p_slot: cs.slot, p_mold: mold.id, p_items: Object.fromEntries(rows), p_idem: key }), mold.id + JSON.stringify(rows));
}
export function emptyMold(account, cs, mold) {
  return good(mold) ? press(account, cs, 'mold_empty', (server, key) => server.rpc('hr_mold_empty', { p_slot: cs.slot, p_mold: mold.id, p_idem: key }), mold.id) : bad();
}
export function forgePiece(account, cs, mold, piece) {
  if (!good(mold) || !good(piece) || !Number.isSafeInteger(piece.forgeFee) || piece.forgeFee <= 0) return bad();
  return press(account, cs, 'hearth_forge', (server, key) => server.rpc('hr_forge', { p_slot: cs.slot, p_mold: mold.id, p_piece: piece.id, p_fee: piece.forgeFee, p_idem: key }), mold.id + piece.id + piece.forgeFee);
}
export function pickForged(account, cs, piece, trait) {
  if (!good(piece) || !piece.forge || !piece.forge.offer.includes(trait)) return bad();
  return press(account, cs, 'forge_pick', (server, key) => server.rpc('hr_forge_pick', { p_slot: cs.slot, p_piece: piece.id, p_trait: trait, p_idem: key }), piece.id + trait);
}
