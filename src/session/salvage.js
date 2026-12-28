// ════════════════════════════════════════════════════════════════════════
// src/session/salvage.js — SPARE RARES FOR GOLD, PARTS AND A SECOND TRAIT (3440-salvage.sql; Tyler, 2026-12-28: "Build Salvage").
//
//   salvages(cs, p)                      does this Rare or Very Rare salvage? A Signature, a Mold and a Hearthforged are sold, and so is everything
//                                        while the server's switch is off (the section then carries no `salvage`)
//   yieldOf(cs, pieces)                  what those would give: { gold, parts: [{ id, qty }], count }, the server's prices and rules
//   takeRares(account, cs, pieces)       Rares the player is done with, in one press: what salvages in ONE hr_piece_salvage (all or none), the rest sold.
//                                        { ok, gold, parts, count } with `stopped`, the refusal that ended it after something had gone
//   raisePiece(account, cs, piece)       hr_salvage_raise at the fee the section showed: the Rare is then held with two Traits to choose from
//                                        (piece-sections.js waitingPiecesOf), and hearth-forge.js pickForged puts one on it
// The answer IS the character (rule 11). The server judges every Rare, price, count and Trait again.
// ════════════════════════════════════════════════════════════════════════
import { breakParts } from '../core/break-down.js';
import { askVia } from './intent-ledger.js';
import { piecesOf } from './piece-sections.js';
import { goodIds, idsOf, newIdem, sellPiece, sellPieces, settled } from './piece-intents.js';

export const salvageOf = (cs) => { const sec = piecesOf(cs); return sec ? sec.salvage : null; };
const KINDS = new Set(['rare', 'very_rare']);
export const salvages = (cs, p) => !!p && KINDS.has(p.rarity) && p.sell !== null && !!salvageOf(cs) && !!breakParts(p);

export function yieldOf(cs, pieces) {
  const rule = salvageOf(cs), parts = new Map(), out = { gold: 0, count: 0 };
  for (const p of pieces) {
    out.gold += p.sell;
    if (!salvages(cs, p)) continue;
    out.count += rule[p.rarity];
    for (const x of breakParts(p)) parts.set(x.id, (parts.get(x.id) || 0) + x.qty);
  }
  return { ...out, parts: [...parts].map(([id, qty]) => ({ id, qty })), to: '' };
}

const MOST = 100;   // the most one press takes (3440)
const refused = (r, verb) => (r.ok ? r : { ...r, verb });

export async function takeRares(account, cs, pieces) {
  const list = pieces.filter((p) => salvages(cs, p)), rest = pieces.filter((p) => !list.includes(p)), got = yieldOf(cs, pieces);
  if (!list.length) { const r = await (rest.length === 1 ? sellPiece(account, cs, rest[0]) : sellPieces(account, cs, rest)); return r.ok ? { ok: true, ...got } : r; }
  const ids = idsOf(list);
  if (!account || !account.server || !cs || !goodIds(ids) || ids.length > MOST || list.some((p) => !Number.isSafeInteger(p.sell))) return { ok: false, error: 'bad_intent' };
  const r = refused(await askVia(cs, 'piece_salvage', async () => {
    const ans = await account.server.rpc('hr_piece_salvage', { p_slot: cs.slot, p_pieces: ids, p_gold: list.map((p) => p.sell), p_idem: newIdem() });
    got.to = ans && ans.body && ans.body.salvaged && ans.body.salvaged.to === 'bag' ? 'bag' : 'storage';   // where the parts are now
    return settled(cs, ans);
  }), 'piece_salvage');
  if (!r.ok || !rest.length) return r.ok ? { ok: true, ...got } : r;
  const sold = await sellPieces(account, cs, rest);
  return sold.ok ? { ok: true, ...got } : { ok: true, ...got, gold: list.reduce((n, p) => n + p.sell, 0), stopped: sold };
}

export async function raisePiece(account, cs, piece) {
  if (!account || !account.server || !cs || !goodIds(idsOf([piece])) || !Number.isSafeInteger(piece.forgeFee) || piece.forgeFee < 1) return { ok: false, error: 'bad_intent' };
  return refused(await askVia(cs, 'salvage_raise', async () => settled(cs, await account.server.rpc('hr_salvage_raise', { p_slot: cs.slot, p_piece: piece.id, p_fee: piece.forgeFee, p_idem: newIdem() }))), 'salvage_raise');
}
