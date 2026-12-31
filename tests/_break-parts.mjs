// ════════════════════════════════════════════════════════════════════════
// tests/_break-parts.mjs — WHAT A RARE BREAKS DOWN INTO (lane/hunt-drops, 2026-12-20; supabase/migrations/1408-break-down.sql).
//
// A free Rare can be destroyed for parts of the ground its Trait calls home: partsBase + its rank (CARRY), the same count carrying it over
// would spend, so one spare Rare pays the parts of one carry. Every part is one kind: the home's parts in byte order, the one at the piece
// id's last 24 bits mod their count. The server minted that id when the piece dropped, so the player never picks, and the screen can say
// the exact part before the press. hr_piece_break_parts is the one the server runs, and tests/break-down.mjs holds it to this. No page offers Break Down since
// Salvage (3690-salvage.sql), so the rule's second copy stands with its test.
//
// PURE ESM. No DOM, no clock, no RNG.
// ════════════════════════════════════════════════════════════════════════
import { CARRY, TRAITS } from '../src/data/danger.js';
import { carryPartsOfGround } from '../src/data/carry-parts.js';

/** The parts `piece` ({ id, traits: [{ id, rank }] }) breaks into, [{ id, qty }], or null when a Trait or its home's parts are unknown. */
export function breakParts(piece) {
  const tail = parseInt(String((piece && piece.id) || '').replace(/-/g, '').slice(-6), 16);
  const traits = (piece && piece.traits) || [];
  if (!Number.isInteger(tail) || !traits.length) return null;
  const out = new Map();
  for (const t of traits) {
    const row = TRAITS[t.id], ids = row ? carryPartsOfGround(row.source) : [];
    if (!ids.length || !Number.isInteger(t.rank) || t.rank < 1) return null;
    const it = ids[tail % ids.length];
    out.set(it, (out.get(it) || 0) + CARRY.partsBase + t.rank);
  }
  return [...out].map(([id, qty]) => ({ id, qty }));
}
