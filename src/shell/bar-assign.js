// ════════════════════════════════════════════════════════════════════════
// src/shell/bar-assign.js — PUT AN ITEM ON THE ACTION BAR (the bag's menu and drag).
//
// One intent: the whole bar restated (hr_action_set_options { slots }, the
// same wire the slot editor sends) with the item in the chosen slot, or the
// first empty one. A food slot starts as "eat when my HP is below 50%", a
// drink "when my mana is below 30%" (bar-draft.js startConditions), ammo with no test; the
// slot editor changes any of it. The bar on screen changes only when the
// server's re-read envelope says so.
//
// OWN STOCK BEFORE THE STORE (Tyler 2026-10-16; a slot names ONE item and the first slot that can fire, fires: 2026-10-21).
// With no slot named, the hero's own food or drink goes in front of the first store slot of its kind, on that slot's own
// conditions, and the rest shift down. The first empty slot sits behind the store's Thin Turnip Juice, and the engine would
// buy that for ever while the hero's own juice waited (crafter's panel 2026-11-01: 78 Turnip Juice untouched through a 160 min
// hunt). A slot the player names (a drag, `at`) is the player's order and is never moved.
// ════════════════════════════════════════════════════════════════════════
import { BAR_SLOTS } from '../data/hunt-hud.js';
import { CONSUMABLES } from '../data/consumables.js';
import { attackItem } from '../core/hunt/conditions.js';
import { rivalsOf } from '../data/abilities.js';
import { settingsOf, settingsView, wireSlot } from '../session/hunt-sections.js';
import { treesOf } from '../session/played-slot.js';
import { kindOf } from './bag-model.js';
import { startConditions, moveOffWeapon } from './bar-draft.js';
import { roomAtEnd } from './bar-groups.js';
import { basicMoves, moveReady, moveSlot } from './basic-setup.js';
import { skillsOf } from '../session/item-sections.js';

const SLOTS = BAR_SLOTS.rows * BAR_SLOTS.cols;

/** Can this item go on a bar slot at all? */
export function barKind(id) {
  const k = kindOf(id);
  /* Only an ammo some weapon can shoot (conditions.js attackItem, the server's hr_hunt_action_ids): a rune fuels spells
     only (Tyler 2026-10-23, chosen on a spell's slot) and a whetstone sharpens a Melee weapon from the ammo slot (Andy
     a41: no one's shot), so neither has a bar slot of its own. */
  if (k === 'ammo' && !attackItem(id)) return null;
  return k === 'food' || k === 'drink' || k === 'ammo' ? k : null;
}

/** The slot index (0-based) the item already sits in on the server's bar, or -1. */
export function barIndexOf(cs, id) {
  const s = settingsOf(cs);
  return s ? s.slots.findIndex((sl) => !sl.empty && sl.item === id) : -1;
}

/** The key that fires a bar slot, as the bar labels it: 1..9, 0, then Shift+1..0. */
export function barKeyLabel(i) {
  if (!(i >= 0)) return '';
  const k = String((i % 10) + 1 === 10 ? 0 : (i % 10) + 1);
  return i < 10 ? k : '⇧' + k;
}

/**
 * Send the intent that puts `id` on the bar. Resolves to the session's answer,
 * or { ok:false, error } when there is no bar to put it on.
 * @param {object} cs     the CharacterSession
 * @param {string} id     the item
 * @param {number} [at]   the slot index; the first empty slot when omitted
 */
export async function assignToBar(cs, id, at) {
  const s = settingsOf(cs);
  const kind = barKind(id);
  if (!s) return { ok: false, error: 'no_bar' };
  if (!kind) return { ok: false, error: 'not_for_bar' };
  const wire = putOnBar(Array.from({ length: SLOTS }, (_, i) => wireSlot(s.slots[i])), id, at);
  if (!wire) return { ok: false, error: 'bar_full' };
  return cs.setHuntOptions(s.preset, { slots: wire });
}

/** A TALENT TREE'S BIG MOVE ON THE BAR (abilities.js `tree`; the Talents window's press), as it starts: in the place of the first of the two abilities it
    stands instead of, any other of them off the bar, else under every ability already there. Null with no room. Pure. */
export function withTreeSkill(bar, id, discipline) {
  const mine = (w) => !!w && w.action.type === 'ability' && rivalsOf(id).includes(w.action.id), at = bar.findIndex(mine), slot = moveSlot(id, discipline);
  if (at >= 0) return bar.map((w, i) => (i === at ? slot : mine(w) ? null : w));
  const room = roomAtEnd(bar);
  return room && room.bar.map((w, i) => (i === room.slot ? slot : w));
}
/** Send it: one intent, the whole bar restated. */
export async function putTreeSkill(cs, id) {
  const s = settingsOf(cs);
  if (!s || !s.discipline) return { ok: false, error: 'no_bar' };
  if (!moveReady(id, s.discipline, skillsOf(cs), treesOf(cs))) return { ok: false, error: 'not_for_bar' };
  const bar = withTreeSkill(Array.from({ length: SLOTS }, (_, i) => wireSlot(s.slots[i])), id, s.discipline);
  if (!bar) return { ok: false, error: 'bar_full' };
  return cs.setHuntOptions(s.preset, { slots: bar });
}

/** `bar` (the wire shape) with `id` on it: at slot `at`, else before the store's supply of its kind, else in the first empty slot. Null when it is full. Pure. */
export function putOnBar(bar, id, at) {
  const wire = bar.slice();
  const named = Number.isInteger(at) && at >= 0 && at < SLOTS;
  const free = named ? at : wire.findIndex((w) => !w);
  if (free < 0) return null;
  const action = { type: barKind(id) === 'ammo' ? 'attack_with_item' : 'consume', id };
  const store = named ? -1 : storeSlotFor(wire, id);
  if (store < 0) wire[free] = { action, conditions: startConditions(action), join: 'and' };
  else {
    const { conditions, join } = wire[store];
    /* an empty slot already in front of the store's needs nothing moved; else the store's and everything up to the gap step down */
    if (free > store) { wire.splice(free, 1); wire.splice(store, 0, null); }
    wire[Math.min(free, store)] = { action, conditions: conditions.map((c) => Object.assign({}, c)), join };
  }
  return wire;
}

/**
 * THE AMMO PRESSED IS THE AMMO USED (Tyler 2026-12-20; conditions.js attackOrder: the bar's ammo with no condition fires before the worn): `bar` (the wire
 * shape) with `id` in the place of the ammo it uses first. The same `bar` when that is `id` already, or is the worn ammo's own slot and `id` is being worn
 * (`add` false). One the bar holds further down trades places with it. A slot with a condition, or turned off, is the player's and stays. With no such
 * slot: `add` puts it in as putOnBar does (null when the bar is full), else the bar stays. Pure.
 */
export function pickShot(bar, id, add) {
  const plain = (w) => !!w && w.enabled !== false && w.action.type === 'attack_with_item' && !(w.conditions || []).length;
  const at = bar.findIndex(plain);
  if (at < 0) return add ? putOnBar(bar, id) : bar;
  const was = bar[at].action.id;
  if (was === id || (was === 'loaded' && !add)) return bar;
  const next = bar.slice(), named = (i, x) => { next[i] = { ...bar[i], action: { ...bar[i].action, id: x } }; }, other = bar.findIndex((w) => plain(w) && w.action.id === id);
  if (other >= 0) named(other, was);
  named(at, id);
  return next;
}

/**
 * PUT NEW MOVES ON THE BAR (the new spell prompt's Add to bar, spell-news.js): each move `ids` names that the server's bar
 * does not hold yet goes in an empty slot under every ability already there, written as the basic setup writes it (basic-setup.js moveSlot: its role
 * rule set's trigger and Plain store rune). ONE intent, the whole bar restated, like assignToBar. Nothing to add answers
 * ok with no intent; fewer empty slots than moves answers { ok:false, error:'bar_full' } and sends nothing (the caller
 * opens Hunt prep instead).
 */
async function assignMoves(cs, ids) {
  const s = settingsOf(cs);
  if (!s || !s.discipline) return { ok: false, error: 'no_bar' };
  const wire = Array.from({ length: SLOTS }, (_, i) => wireSlot(s.slots[i]));
  const held = new Set(wire.filter((w) => w && w.action.type === 'ability').map((w) => w.action.id));
  /* Only a move the worn weapon plays at the levels the server states (a prompt never names another, but a stale one might). */
  const skills = skillsOf(cs);
  const todo = (Array.isArray(ids) ? ids : []).filter((id, i, all) => all.indexOf(id) === i && !held.has(id) && moveReady(id, s.discipline, skills));
  if (!todo.length) return { ok: true };
  /* one of a pair the bar already plays the other of is the player's choice (Hunt prep), never added beside it (abilities.js `pair`) */
  const add = todo.filter((id, i) => !rivalsOf(id).some((o) => held.has(o) || todo.slice(0, i).includes(o)));
  if (!add.length) return { ok: false, error: 'bar_full' };
  const free = wire.map((w, i) => (w ? -1 : i)).filter((i) => i >= 0);
  if (free.length < add.length) return { ok: false, error: 'bar_full' };
  let bar = wire;
  for (const id of add) { const room = roomAtEnd(bar); bar = room.bar.slice(); bar[room.slot] = moveSlot(id, s.discipline); }
  return cs.setHuntOptions(s.preset, { slots: bar });
}

/**
 * ADD ABILITIES, the press on the line that says the bar is another weapon type's (bar-draft.js barForAnother): the worn weapon's basic abilities the hero can
 * cast now, each in an empty slot. Nothing on the bar moves or goes, so the loadout is whole again the day its own weapon is worn. A full bar sends nothing.
 */
export const addWeaponMoves = (cs) => assignMoves(cs, basicMoves((settingsOf(cs) || { discipline: null }).discipline, skillsOf(cs)));

/** The prompt's Add to bar: assignMoves, and with the bar full `openPrep()` (Hunt prep on that hero) in place of an intent, which answers ok. */
export async function addMovesOrOpen(cs, ids, openPrep) {
  const r = await assignMoves(cs, ids);
  if (r.error !== 'bar_full') return r;
  openPrep();
  return { ok: true };
}

/**
 * THE BAR AFTER A WEAPON SWAP: the moves the worn weapon can use step to the front of the bar's move slots, and the moves it
 * can't use wait behind them, in their order; null when the order already holds. Bow to club on an edited bar left Hunter's
 * Mark, Flame Volley and Precision Shot struck in slots 1-3 and Power Strike in 7 (QA 2026-11-04). NOTHING COMES OFF: a swap
 * that deleted them took a Healer's four staff spells for good, and wearing the staff again brought none back (report #79,
 * 2026-11-09). Swapping back puts the first weapon's moves in front again, in their old order. Food, drink and ammo never
 * move, and the moves keep the slots moves held. Pure, over the server's settings (`set.discipline`).
 */
export function barAfterSwap(set) {
  if (!set || !set.discipline) return null;
  const wire = Array.from({ length: SLOTS }, (_, i) => wireSlot(set.slots[i]));
  const at = [];
  for (let i = 0; i < SLOTS; i++) if (wire[i] && wire[i].action.type === 'ability') at.push(i);
  const moves = at.map((i) => wire[i]);
  const off = (w) => moveOffWeapon(set.discipline, w.action.id);
  const order = moves.filter((w) => !off(w)).concat(moves.filter(off));
  if (order.every((w, k) => w === moves[k])) return null;
  at.forEach((i, k) => { wire[i] = order[k]; });
  return wire;
}

/**
 * After an equip's yes that put a weapon or a shield in hand (the two set the discipline): restate the bar when the swap put a move it can't use in front, one more
 * intent, read back from the server. Its answer, or null with nothing to do: the caller's runIntent says a refusal.
 */
export function tidyBarAfterSwap(cs, ops) {
  const s = settingsOf(cs);
  const next = s && (ops.weapon || ops.shield) ? barFromOwn(cs, s) : null;
  if (!next) return null;
  return cs.setHuntOptions(s.preset, { slots: next });
}

/* THE PLAYER'S OWN ORDER COMES BACK WITH THE WEAPON (the third party audit, 134: a weapon tried and put back left the abilities every weapon can use in front
   of its own): what a swap reordered is worked out from the order before the first swap for as long as the bar is as the swaps left it. An edit makes that the
   order. Each weapon reads the bar as its own abilities (hunt-sections.js playedSlot), so both are read as the worn one's. By character and preset, this session only. */
const OWN = new WeakMap();
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
export function barFromOwn(cs, s) {
  const read = (slots) => { const v = settingsView({ preset: s.preset, discipline: s.discipline, slots }, treesOf(cs)); return Array.from({ length: SLOTS }, (_, i) => wireSlot(v.slots[i])); };
  const now = Array.from({ length: SLOTS }, (_, i) => wireSlot(s.slots[i])), kept = OWN.get(cs) || OWN.set(cs, new Map()).get(cs), k = kept.get(s.preset);
  const own = k && same(read(k.left), now) ? read(k.own) : now, left = barAfterSwap({ discipline: s.discipline, slots: own }) || own;   // `own` is kept as the player had it, never as another weapon reads it
  kept.set(s.preset, { own: own === now ? now : k.own, left });
  return same(left, now) ? null : left;
}

/* The first working store slot of the kind this own stack is, whose place it takes; -1 with none on the bar. (A store row is no bag item: barKind holds it off this path.) */
function storeSlotFor(wire, id) {
  const c = CONSUMABLES[id];
  if (!c) return -1;
  return wire.findIndex((w) => w && w.enabled !== false && w.action.type === 'consume' && CONSUMABLES[w.action.id]
    && CONSUMABLES[w.action.id].kind === c.kind && CONSUMABLES[w.action.id].source === 'store');
}
