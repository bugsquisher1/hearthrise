// ════════════════════════════════════════════════════════════════════════
// src/shell/widgets/iron-draft.js — THE SUPPLIES WINDOW'S UNSAVED CHANGES (?ui=iron; owner 2026-12-22: "should be a save button here, clicking
// the x isn't intuitive").
//
//   while the window is open every press edits a copy of the bar; the bar itself, and the fight, keep the server's
//   Save          sends the whole bar as ONE intent and closes the window on the server's yes
//   Closing       with nothing changed it closes; with changes it stays, and Save and Discard stand beside Unsaved Changes (mayClose)
//
// The copy is in the wire shape (bar-draft.js serverBar) and lives in memory only: a reload, another setup or another hero starts from the
// server's bar again.
// ════════════════════════════════════════════════════════════════════════
import { CONSUMABLES } from '../../data/consumables.js';
import { settingsOf } from '../../session/hunt-sections.js';
import { serverBar, sendBar, swapPlan, startConditions } from '../bar-draft.js';
import { putOnBar } from '../bar-assign.js';
import { belowOf } from '../bar-groups.js';

const STEP = 5, LEAST = 5, MOST = 95;   // the percent's press, and its ends
const DRAFTS = new WeakMap();           // the CharacterSession -> { preset, was, bar }

/* The percent, one press: to the next multiple of five. */
export const stepPct = (v, by) => Math.max(LEAST, Math.min(MOST, by < 0 ? Math.ceil(v / STEP) * STEP - STEP : Math.floor(v / STEP) * STEP + STEP));
export const atLeast = (v) => v <= LEAST, atMost = (v) => v >= MOST;

/** A fresh copy, as the window opens. */
export function startDraft(cs) {
  const bar = serverBar(cs), set = settingsOf(cs);
  if (bar) DRAFTS.set(cs, { preset: set.preset, was: JSON.stringify(bar), bar }); else DRAFTS.delete(cs);
}
export const dropDraft = (cs) => { DRAFTS.delete(cs); };

const held = (cs) => { const d = DRAFTS.get(cs), set = settingsOf(cs); return d && set && d.preset === set.preset ? d : null; };
/** Does the copy differ from the bar it started from? */
export const isChanged = (cs) => { const d = held(cs); return !!d && JSON.stringify(d.bar) !== d.was; };
/** May the window close now? Not with unsaved changes. */
export const mayClose = (cs) => !isChanged(cs);

/** The settings with the copy's slots in the server's place, for the window's plans; `set` itself with no copy. Each keeps the server's count of its item. */
export function draftSet(cs, set) {
  const d = held(cs);
  if (!d) return set;
  const counts = new Map(set.slots.filter((s) => !s.empty && Number.isInteger(s.count)).map((s) => [s.action.id, s.count]));
  return { ...set, slots: d.bar.map((w) => (w ? { ...w, count: counts.get(w.action.id) } : { empty: true })) };
}

/* own stock that restores more is used before own stock that restores less: the Roast Rat a player just cooked, not the last of the shrimp */
function strongFirst(bar, id) {
  const c = CONSUMABLES[id], own = (w) => !!w && w.action.type === 'consume' && !!CONSUMABLES[w.action.id] && CONSUMABLES[w.action.id].kind === c.kind && CONSUMABLES[w.action.id].source !== 'store';
  const at = bar.map((w, i) => (own(w) ? i : -1)).filter((i) => i >= 0), mine = at.findIndex((i) => bar[i].action.id === id), to = at.findIndex((i) => CONSUMABLES[bar[i].action.id].amount < c.amount);
  if (mine < 0 || to < 0 || to >= mine) return bar;
  const order = at.map((i) => bar[i]), out = bar.slice();
  order.splice(to, 0, order.splice(mine, 1)[0]);
  at.forEach((i, k) => { out[i] = order[k]; });
  return out;
}

/** Put `id` where its kind's rules read it: own stock before the shop's (bar-assign.js), the stronger first, a shop food or drink after the kind's last rule. The new bar, or null when it is full. Pure. */
export function withSupply(bar, id, rules) {
  const c = CONSUMABLES[id];
  if (!c) return putOnBar(bar, id);
  if (c.source !== 'store') { const on = putOnBar(bar, id); return on && strongFirst(on, id); }
  const action = { type: 'consume', id }, last = rules.length ? rules[rules.length - 1] : -1;
  const after = bar.findIndex((w, i) => !w && i > last), free = after >= 0 ? after : bar.findIndex((w) => !w);
  if (free < 0) return null;
  const out = bar.slice();
  out[free] = { action, conditions: startConditions(action), join: 'and' };
  return out;
}

/** The bar after press `x` on `slot`, one of the kind's `rules` in order; null when it changes nothing. Pure. */
export function withPress(bar, x, slot, rules) {
  const w = bar[slot], at = rules.indexOf(slot), out = bar.slice();
  if (!w) return null;
  if (x === 'up' || x === 'down') return swapPlan(bar, slot, rules[at + (x === 'up' ? -1 : 1)]);
  if (x === 'remove') out[slot] = null;
  else if (x === 'toggle') setOn(out, slot, w.enabled === false);
  else if ((x === 'less' || x === 'more') && belowOf(w) !== null) out[slot] = { ...w, conditions: [{ ...w.conditions[0], value: stepPct(belowOf(w), x === 'less' ? -1 : 1) }] };
  else return null;
  return out;
}

/** Turn a slot of a bar in the wire shape on or off. */
export function setOn(bar, slot, on) {
  bar[slot] = { ...bar[slot] };
  if (on) delete bar[slot].enabled; else bar[slot].enabled = false;
}

/** Edit the copy: `make(bar)` answers the new bar, or null. True when it took. */
export function editDraft(cs, make) {
  if (!held(cs)) startDraft(cs);
  const d = held(cs), next = d && make(d.bar);
  if (!next) return false;
  d.bar = next;
  return true;
}

/** Save the copy as ONE intent. The server's answer; { ok: true } with nothing to send. */
export function saveDraft(cs, repaint) {
  const d = held(cs);
  if (!d || !isChanged(cs)) return Promise.resolve({ ok: true });
  return sendBar(cs, d.bar, repaint);
}
