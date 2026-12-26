// ════════════════════════════════════════════════════════════════════════
// src/shell/cache-queue.js — THE PARTY'S CACHES AS ONE LINE TO OPEN (the Cache window, ./windows/cache.js).
//
// andyklappa 2026-12-25: the caches land on all four heroes, and each took a hero to choose, a press to open, a press to confirm and a press to keep. The
// window now shows every own hero's, and one press opens them one after another, a choice at a time. This file says which comes next; it sends nothing.
//   stacksOf(heroes)            every cache stack: [{ cs, item, qty }], hero by hero
//   offerOf(heroes, first)      the opened cache still to choose from: { cs, item, offers, id } or null; `first`, the hero in hand, before the others
//   stackAt(stacks, at)         the stack `at` ({ slot, item }) names, else the next one that can open, else the first
//   nextStack(stacks, at, purse)   the next to open: the same stack, then that hero's others, then the other heroes'; null with none that can open
//   openAllOf(stacks)           { count, gold } of every cache that can open now, each at its hero's own quoted fee
// Every fee and offer is the server's (src/session/ground-caches.js). Pure over the sections.
// ════════════════════════════════════════════════════════════════════════
import { cacheGroundOf } from '../data/ground-caches.js';
import { bagOf } from '../session/item-sections.js';
import { cachesOf } from '../session/ground-caches.js';
import { outHunting } from './training-words.js';

export const stacksOf = (heroes) => heroes.flatMap((cs) => (bagOf(cs) || []).filter((r) => cacheGroundOf(r.id) && r.qty > 0).map((r) => ({ cs, item: r.id, qty: r.qty })));

/** What opening one of a stack costs, or null before its hero's quote has come. */
export const feeOf = (s) => { const q = s ? cachesOf(s.cs).q : null; return q && q.caches[s.item] ? q.caches[s.item].fee : null; };

/* a hero on a hunt opens nothing, and the account opens only so many a day */
const opens = (s) => { const q = cachesOf(s.cs).q; return feeOf(s) !== null && !q.offer && !outHunting(s.cs) && !(q.day.max !== null && q.day.done >= q.day.max); };

export function offerOf(heroes, first = null) {
  const own = heroes.filter((h) => { const q = cachesOf(h).q; return !!q && !!q.offer; }), cs = own.find((h) => h === first) || own[0];
  return cs ? { cs, ...cachesOf(cs).q.offer } : null;
}

const same = (s, at) => !!at && s.cs.slot === at.slot && s.item === at.item;
/* the order after `at`: the stack itself, its hero's others, then hero by hero from the next one round */
const after = (stacks, at) => {
  const slots = [...new Set(stacks.map((s) => s.cs.slot))].sort((a, b) => a - b), n = at ? slots.findIndex((x) => x >= at.slot) : 0, from = n < 0 ? 0 : n;
  const place = (s) => (slots.indexOf(s.cs.slot) - from + slots.length) % slots.length;
  return stacks.slice().sort((a, b) => Number(same(b, at)) - Number(same(a, at)) || place(a) - place(b));
};

export const nextStack = (stacks, at, purse) => after(stacks, at).find((s) => opens(s) && (purse === null || purse >= feeOf(s))) || null;
export const stackAt = (stacks, at) => stacks.find((s) => same(s, at)) || nextStack(stacks, at, null) || stacks[0] || null;

export const openAllOf = (stacks) => stacks.filter(opens).reduce((sum, s) => ({ count: sum.count + s.qty, gold: sum.gold + s.qty * feeOf(s) }), { count: 0, gold: 0 });
