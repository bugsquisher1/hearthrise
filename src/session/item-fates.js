// ════════════════════════════════════════════════════════════════════════
// src/session/item-fates.js — WHERE THE LAST OF AN ITEM WENT, for the hunt report's Loot Kept (src/shell/windows/report-side.js; 2026-12-25: a hat sold
// at the Shop still stood there like one in the bag).
//
// The account's intent ledger names every press and its answer. A stack that was in a hero's bag before one and is in it no more after it was sold, stored,
// given or listed by it, from whichever window. The hero holding one again forgets it. Kept in memory: after a reload the report says the item is in no bag.
//   followFates(session)      hear one hero (src/app/game-half.js hands every new session here)
//   fateOf(sessions, item)    { how: 'sold' | 'stored' | 'given' | 'listed', to: the slot it was given to or null }, the latest among them, or null
// ════════════════════════════════════════════════════════════════════════
import { bagOf, equipmentOf } from './item-sections.js';

const HOW = Object.freeze({ vendor_sell_many: 'sold', bank_move: 'stored', bank_move_many: 'stored', item_give: 'given', item_give_many: 'given', item_wear: 'given', market_list: 'listed', loot_dispatch: 'stored' });
const heard = new WeakMap(), fates = new WeakMap();
let seq = 0;

const countsOf = (cs) => new Map((bagOf(cs) || []).map((r) => [r.id, r.qty]));
/* Use Loot Plan sells some stacks and stores the rest: its answer names what it sold */
const soldBy = (r) => (r.dispatch && r.dispatch.sold && r.dispatch.sold.items) || {};

function settle(crew, verb, before, r) {
  const how = HOW[verb];
  const after = new Map(crew.map((cs) => [cs, countsOf(cs)]));
  for (const cs of crew) for (const item of (before.get(cs) || new Map()).keys()) {
    if (after.get(cs).has(item)) continue;
    const to = how === 'given' ? crew.find((o) => o !== cs && ((after.get(o).get(item) || 0) > ((before.get(o) || new Map()).get(item) || 0)
      || (verb === 'item_wear' && Object.values(equipmentOf(o) || {}).includes(item)))) : null;
    fates.get(cs).set(item, { how: item in soldBy(r) ? 'sold' : how, to: to ? to.slot : null, at: ++seq });
  }
}

export function followFates(cs) {
  if (!cs.intents || typeof cs.intents.subscribe !== 'function') return;
  fates.set(cs, new Map());
  cs.subscribe(() => { const mine = fates.get(cs); if (mine.size) for (const { id } of bagOf(cs) || []) mine.delete(id); });
  const crew = heard.get(cs.intents);
  if (crew) { crew.add(cs); return; }
  const all = new Set([cs]), open = new Map();
  heard.set(cs.intents, all);
  cs.intents.subscribe((kind, e) => {
    if (!Object.hasOwn(HOW, e.verb)) return;
    for (const o of all) if (o.status === 'closed') all.delete(o);
    if (kind === 'begin') { open.set(e.id, new Map([...all].map((o) => [o, countsOf(o)]))); return; }
    const before = open.get(e.id);
    open.delete(e.id);
    if (before && e.result && e.result.ok) settle([...all], e.verb, before, e.result);
  });
}

/** @returns {{ how: string, to: number|null, at: number }|null} */
export const fateOf = (sessions, item) => sessions.map((cs) => (fates.get(cs) || new Map()).get(item)).filter(Boolean).sort((a, b) => b.at - a.at)[0] || null;
