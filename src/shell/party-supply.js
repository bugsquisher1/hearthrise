// ════════════════════════════════════════════════════════════════════════
// src/shell/party-supply.js — A FOOD OR DRINK FOR EVERY HERO IN ONE PRESS (Tyler, 2026-12-30: a player gave each hero 1,200 Tomato Juice by hand, and none
// of the four drank it, for their Supplies named only Turnip Juice).
//
//   usersOf(heroes, id)     who uses it now: a slot that is on names it, or the Shop's it stands in for
//   unusedOf(heroes, bank)  the one worth saying in Storage: plenty of it, and better than what a hero without it uses
//   barWith(cs, id)         that hero's bar with it on, before what the hero uses now and by the same rule
//   useForAll(heroes, id)   sends one bar a hero, the ones that lack it; the server decides each
//   shareSupplies(from, heroes)  every food and drink one hero uses, on for the others: the Supplies window's one press
//
// Pure readers over the sections but the last. Nothing here moves an item: a hunt takes a named supply from Storage by itself (1197, 1176).
// ════════════════════════════════════════════════════════════════════════
import { CONSUMABLES } from '../data/consumables.js';
import { settingsOf } from '../session/hunt-sections.js';
import { usableOf } from '../session/item-sections.js';
import { answerWithin, serverBar } from './bar-draft.js';
import { usedInHunts } from './widgets/iron-supplies.js';
import { setOn, withSupply } from './widgets/iron-draft.js';

/** Fewer than this in Storage is a leftover, not a supply for the party. */
export const PLENTY = 100;

const ownKind = (id) => (CONSUMABLES[id] && CONSUMABLES[id].source !== 'store' ? CONSUMABLES[id].kind : null);
/** Can `id` be set for a party: the player's own food or drink. */
export const isSupply = (id) => ownKind(id) !== null;

export const usersOf = (heroes, id) => heroes.filter((h) => usedInHunts([h], id));
/** The heroes whose bar is known and who don't use it. */
export const missingOf = (heroes, id) => heroes.filter((h) => settingsOf(h) && !usedInHunts([h], id));

/* what hero `h` uses of `kind` now, by what it restores: the strongest rule that is on with some left, the Shop's never out; null with no rule on */
function bestNow(h, kind) {
  const set = settingsOf(h), has = new Map((usableOf(h) || []).map((r) => [r.id, r.qty]));
  const on = set ? set.slots.filter((s) => !s.empty && s.enabled !== false && s.action.type === 'consume' && CONSUMABLES[s.action.id] && CONSUMABLES[s.action.id].kind === kind) : [];
  if (!on.length) return null;
  return Math.max(0, ...on.map((s) => { const c = CONSUMABLES[s.action.id], row = c.source === 'store' ? (set.store || []).find((r) => r.id === c.id) : null; return row ? (row.amount || c.amount || 0) - 1 : has.get(c.id) > 0 ? c.amount : 0; }));   // (its own at the same strength saves the Shop's price)
}

/** The strongest food or drink in Storage a hero would gain from and doesn't use: { id, qty, kind, amount, users, of } or null. `hidden`: ids the player closed. */
export function unusedOf(heroes, bank, hidden = []) {
  const known = heroes.filter((h) => settingsOf(h));
  const list = (bank || []).filter((r) => isSupply(r.id) && r.qty >= PLENTY && !hidden.includes(r.id)).map((r) => ({ id: r.id, qty: r.qty, kind: ownKind(r.id), amount: CONSUMABLES[r.id].amount }))
    .filter((r) => missingOf(known, r.id).some((h) => { const now = bestNow(h, r.kind); return now !== null && now < r.amount; }));
  const top = list.sort((a, b) => b.amount - a.amount || b.qty - a.qty)[0];
  return top ? { ...top, users: usersOf(known, top.id).length, of: known.length } : null;
}

/** Hero `cs`'s bar with `id` on: its own slot switched back on, else a new one before what the hero uses now, by the same rule. Null when the bar is full. Pure. */
export function barWith(cs, id, bar = serverBar(cs)) {
  const kind = CONSUMABLES[id] ? CONSUMABLES[id].kind : null;
  if (!bar) return null;
  const off = bar.findIndex((w) => w && w.action.type === 'consume' && w.action.id === id);
  if (off >= 0) { const out = bar.slice(); setOn(out, off, true); return out; }
  const first = bar.find((w) => w && w.enabled !== false && w.action.type === 'consume' && (CONSUMABLES[w.action.id] || {}).kind === kind), next = withSupply(bar, id, []);
  return next && first ? next.map((w) => (w && w.action.id === id ? { ...w, conditions: first.conditions.map((c) => ({ ...c })), join: first.join } : w)) : next;
}

/** Set `id` for every hero that lacks it, one intent each, in turn. Answers { set: [heroes], full: [heroes], error (the first refusal's code) or null }. */
export async function useForAll(heroes, id) {
  const out = { set: [], full: [], error: /** @type {string|null} */ (null) };
  for (const h of missingOf(heroes, id)) {
    const bar = barWith(h, id);
    if (!bar) { out.full.push(h); continue; }
    const r = await answerWithin(() => h.setHuntOptions(settingsOf(h).preset, { slots: bar }));
    if (r.ok) out.set.push(h); else out.error = out.error || r.error || 'refused';
  }
  return out;
}

/** The foods and drinks hero `cs` has switched on, the last used first: put on in turn, each before the one before it, another hero ends in the same order. */
export const usedBy = (cs) => (serverBar(cs) || []).filter((w) => w && w.enabled !== false && w.action.type === 'consume' && CONSUMABLES[w.action.id]).map((w) => w.action.id).reverse();

/** Every food and drink `from` uses, on for the other `heroes` that lack it: ONE bar a hero, what it had stays behind it. Answers as useForAll does. */
export async function shareSupplies(from, heroes) {
  const ids = usedBy(from), out = { set: [], full: [], error: /** @type {string|null} */ (null) };
  for (const h of heroes.filter((x) => x !== from && settingsOf(x))) {
    const lacks = ids.filter((id) => !usedInHunts([h], id));
    if (!lacks.length) continue;
    let bar = serverBar(h), added = 0;
    for (const id of lacks) { const next = barWith(h, id, bar); if (next) { bar = next; added++; } }
    if (added < lacks.length) out.full.push(h);
    if (!added) continue;
    const r = await answerWithin(() => h.setHuntOptions(settingsOf(h).preset, { slots: bar }));
    if (r.ok) out.set.push(h); else out.error = out.error || r.error || 'refused';
  }
  return out;
}
