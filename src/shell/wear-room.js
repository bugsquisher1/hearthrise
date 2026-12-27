// ════════════════════════════════════════════════════════════════════════
// src/shell/wear-room.js — EQUIP UPGRADES WITH A FULL BAG, in town.
//
// The server puts every piece on in one step, and what comes off lands in the bag: with 99 of 100 places taken it refused all of it, and the button did
// nothing (the 50-party audit, 2026-12-26). Here the plan goes on in as many pieces a step as the bag has places, and what came off goes to Storage
// before the next. Loaded after such a refusal alone (widgets/upgrade-line.js). Every step is the server's to judge; the first refusal is the answer.
// ════════════════════════════════════════════════════════════════════════
import '../data/text/late/chests.js';
import { bagCapOf, bagOf } from '../session/item-sections.js';
import { moveStorageMany } from '../session/storage-intents.js';
import { depositChest } from './open-chest.js';
import { t } from '../render/player-text.js';

const idsIn = (cs) => (bagOf(cs) || []).map((r) => r.id);

/** The plan's slots in steps of at most `room` pieces; a weapon and the off hand go together, since the one can rule out the other. */
export function stepsOf(ops, room) {
  const hands = ['weapon', 'shield'].filter((s) => s in ops), out = hands.length ? [hands] : [];
  for (const s of Object.keys(ops)) {
    if (hands.includes(s)) continue;
    const last = out[out.length - 1];
    if (last && last.length < room) last.push(s); else out.push([s]);
  }
  return out;
}

/** @returns {Promise<object>} the last step's answer with `stored`, the stacks that went to Storage, and the line that says so; or the first refusal */
export async function wearInSteps(account, cs, ops) {
  const had = new Set(idsIn(cs)), steps = stepsOf(ops, Math.max(1, (bagCapOf(cs) || 0) - had.size));
  let r = { ok: false, error: 'bank_full' }, stored = 0;
  for (const slots of steps) {
    const a = await cs.edgeIntent('equip', { equip: Object.fromEntries(slots.map((s) => [s, ops[s]])) });
    if (!a || !a.ok) return a;
    r = a;
    const off = idsIn(cs).filter((id) => !had.has(id));
    if (!off.length) continue;
    const put = await moveStorageMany(account, cs, off, 'deposit', depositChest());
    if (!put.ok) return put;
    stored += off.length;
  }
  return Object.assign({}, r, { stored }, stored ? { storedLine: t('chests.deposited_n', { count: stored }) } : null);
}
