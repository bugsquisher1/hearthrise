// ════════════════════════════════════════════════════════════════════════
// src/session/salvage.js — A SPARE RARE FOR PARTS, AND THE SECOND TRAIT THEY BUY (3690-salvage.sql; Tyler, 2026-12-30: "salvage gives weapon/armor parts,
// sell gives gold. one or the other").
//
//   partKind(p)                          'weapon' for a Rare weapon, 'armor' for any other: which parts it gives, and which its second Trait takes
//   salvageOf(cs)                        the server's rule, { need, weapon: { have, rare, very_rare }, armor: the same }, or null while the switch is off
//   salvages(cs, p)                      does this Rare or Very Rare salvage? A Signature, a Mold and a Hearthforged never do
//   yieldOf(cs, pieces)                  the parts those would give: { weapon, armor }
//   salvageRares(account, cs, pieces)    ONE hr_piece_salvage, all or none: the Rares gone, their parts counted
//   raisePiece(account, cs, piece)       hr_salvage_raise at the fee the section showed: the Rare is then held with two Traits to choose from
//                                        (piece-sections.js waitingPiecesOf), and hearth-forge.js pickForged puts one on it
// The answer IS the character (rule 11). The server judges every Rare, count, fee and Trait again.
// ════════════════════════════════════════════════════════════════════════
import { askVia } from './intent-ledger.js';
import { piecesOf } from './piece-sections.js';
import { goodIds, idsOf, newIdem, settled } from './piece-intents.js';

export const partKind = (p) => (p.slot === 'weapon' ? 'weapon' : 'armor');
export const salvageOf = (cs) => { const sec = piecesOf(cs); return sec ? sec.salvage : null; };
const KINDS = new Set(['rare', 'very_rare']);
export const salvages = (cs, p) => !!p && KINDS.has(p.rarity) && !!salvageOf(cs);

export function yieldOf(cs, pieces) {
  const rule = salvageOf(cs), out = { weapon: 0, armor: 0 };
  for (const p of pieces) if (salvages(cs, p)) out[partKind(p)] += rule[partKind(p)][p.rarity];
  return out;
}

export const MOST = 100;   // the most one press takes (3690)
const refused = (r, verb) => (r.ok ? r : { ...r, verb });

export async function salvageRares(account, cs, pieces) {
  const ids = idsOf(pieces);
  if (!account || !account.server || !cs || !goodIds(ids) || ids.length > MOST || !pieces.every((p) => salvages(cs, p))) return { ok: false, error: 'bad_intent' };
  return refused(await askVia(cs, 'piece_salvage', async () => settled(cs, await account.server.rpc('hr_piece_salvage', { p_slot: cs.slot, p_pieces: ids, p_idem: newIdem() }))), 'piece_salvage');
}

export async function raisePiece(account, cs, piece) {
  if (!account || !account.server || !cs || !goodIds(idsOf([piece])) || !Number.isSafeInteger(piece.forgeFee) || piece.forgeFee < 1) return { ok: false, error: 'bad_intent' };
  return refused(await askVia(cs, 'salvage_raise', async () => settled(cs, await account.server.rpc('hr_salvage_raise', { p_slot: cs.slot, p_piece: piece.id, p_fee: piece.forgeFee, p_idem: newIdem() }))), 'salvage_raise');
}
