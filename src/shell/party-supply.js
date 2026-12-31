// ════════════════════════════════════════════════════════════════════════
// src/shell/party-supply.js — A FOOD OR DRINK FOR EVERY HERO IN ONE PRESS (Tyler, 2026-12-30: a player gave each hero 1,200 Tomato Juice by hand, and none
// of the four drank it, for their Supplies named only Turnip Juice).
//
//   usersOf(heroes, id)     who uses it now: a slot that is on names it, or the Shop's it stands in for
//   unusedOf(heroes, bank)  the one worth saying in Storage: plenty of it, and better than what a hero without it uses
//   barWith(cs, id)         that hero's bar with it on, before what the hero uses now and by the same rule
//   useForAll(heroes, id)   sends one bar a hero, the ones that lack it; the server decides each
//   sharedBy(cs, heroes)    the hero's own foods and drinks in use that another hero lacks, in their order: what the Supplies window's press gives them all
//   shareAll(heroes, ids)   those, each before the next; the words said after it
//
// Pure readers over the sections but the last. Nothing here moves an item: a hunt takes a named supply from Storage by itself (1197, 1176).
// ════════════════════════════════════════════════════════════════════════
import '../data/text/late/chests.js';
import { CONSUMABLES } from '../data/consumables.js';
import { settingsOf } from '../session/hunt-sections.js';
import { nameOf, usableOf } from '../session/item-sections.js';
import { answerWithin, serverBar } from './bar-draft.js';
import { usedInHunts } from './widgets/iron-supplies.js';
import { setOn, withSupply } from './widgets/iron-draft.js';
import { itemName } from './widgets/bits.js';
import { listWords } from '../render/format.js';
import { outHunting } from './training-words.js';
import { refusalWords } from './intent-words.js';
import { t } from '../render/player-text.js';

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
export function barWith(cs, id) {
  const bar = serverBar(cs), kind = ownKind(id);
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

/** What came of `r` (useForAll's answer) for `item`, in the player's words. */
export function usedWords(r, item) {
  const out = [];
  if (r.set.length) out.push(t('chests.use_done', { item: itemName(item), count: r.set.length }) + (r.set.some(outHunting) ? ' ' + t('chests.use_next') : ''));
  if (r.full.length) out.push(t('chests.use_full', { names: listWords(r.full.map((h) => nameOf(h) || ''), 4) }));
  if (r.error) out.push(refusalWords(r.error));
  return out.join(' ');
}

export function sharedBy(cs, heroes) {
  const set = settingsOf(cs);
  return set ? [...new Set(set.slots.filter((s) => !s.empty && s.enabled !== false && s.action.type === 'consume' && isSupply(s.action.id)).map((s) => s.action.id))].filter((id) => missingOf(heroes, id).length) : [];
}
/* the last first, for each goes before what the hero uses by then (barWith) */
export async function shareAll(heroes, ids) {
  const said = [];
  for (const id of ids.slice().reverse()) said.unshift(usedWords(await useForAll(heroes, id), id));
  return [...new Set(said)].filter(Boolean).join(' ');
}
