// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/all-heroes/moves.js — WHAT A DRAG OR A PRESS ON THE ALL HEROES SCREEN SENDS: a move, a piece put on or taken off.
//
// Each step is one of the server's own intents (session/storage-intents.js, piece-intents.js, the `equip` intent), so every rule is the server's; a move
// that needs two (a worn helmet to another hero: off, then given) sends them in order and stops at the first refusal.
// UNDO: every step says how it is taken back, with the count it moved; the last move's steps run backwards. A step that failed is not taken back.
//
//   place: { cs } a hero's bag    { store: chest | null } Storage    { rares: true } the account's hands    { cs, wear: slot | null } worn by that hero
//   holdWhy(ctx, x, place)          why this thing can't go there, in words, or '' (what the server's sections already say)
//   move(ctx, sc, xs, place, repaint, qty)   the things, whole, or `qty` of the one; its words on the screen's line
//   undoLast(ctx, sc, repaint)
// ════════════════════════════════════════════════════════════════════════
import { ITEMS } from '../../../data/items.js';
import { t } from '../../../render/player-text.js';
import { whole } from '../../../render/format.js';
import { equipmentOf } from '../../../session/item-sections.js';
import { wornPiecesOf, pieceById } from '../../../session/piece-sections.js';
import { storePieces, wearPiece } from '../../../session/piece-intents.js';
import { giveItem, moveStorageMany, wearStored } from '../../../session/storage-intents.js';
import { giveMany } from '../../../session/give-many.js';
import { wearFrom } from '../../../session/wear-from.js';
import { putInChest, chestStoreOf } from '../../../session/storage-chests.js';
import { huntEquip } from '../../../session/hunt-equip-intents.js';
import { equipOps } from '../../bag-model.js';
import { wearBlock, huntGear, huntOps, huntBase } from '../../gear-gate.js';
import { itemOf, heroFacts, slotFor } from '../../item-verdicts.js';
import { runIntent } from '../../intent-words.js';
import { itemName } from '../../widgets/bits.js';
import { putOn } from '../inventory/piece-acts.js';
import { hasRoom, heroName, nameIt } from './state.js';
import { outHunting } from '../../training-words.js';
import '../../../data/text/late/allheroes.js';
import '../../../data/text/late/details.js';
import '../../../data/text/late/chests.js';

const FAIL = Object.freeze({ ok: false, error: 'bad_intent' });
const outWhy = () => t('allheroes.held_hunt');

/** The slot `x` goes in on hero `cs` (of two rings the empty one, then the weaker), or null. */
export function slotOn(cs, x) {
  const me = heroFacts(cs);
  return me ? slotFor(itemOf(x.piece || x.id), me) : null;
}

export function holdWhy(ctx, x, place) {
  const to = place.cs;
  if (place.wear !== undefined) {
    const slot = place.wear || slotOn(to, x);
    if (!slot || !(ITEMS[x.id] || {}).slot) return t('allheroes.why_worn_only');
    if (x.kind === 'w' && x.cs === to) return t('allheroes.why_same');
    if (x.cs && x.cs !== to && outHunting(x.cs)) return outWhy();
    /* a hunt lets on only what is in the hero's own bag, or a Rare in hand */
    if (outHunting(to) && (x.kind === 's' || (x.piece && x.piece.stored) || (x.cs && x.cs !== to))) return outWhy();
    return wearBlock(to, x.id, slot, x.piece ? x.piece.id : null);
  }
  if (x.cs && outHunting(x.cs)) return outWhy();
  if (place.rares) return x.piece && (x.piece.stored || x.kind === 'w') ? '' : t('allheroes.why_worn_only');
  if (to) {
    if (x.kind === 'p') return holdWhy(ctx, x, { cs: to, wear: null });   // a Rare lies in no bag: over a hero it goes on
    if (outHunting(to)) return outWhy();
    if (x.kind === 'b' && x.cs === to) return t('allheroes.why_same');
    if (x.piece) return x.cs === to ? '' : holdWhy(ctx, x, { cs: to, wear: null });
    return hasRoom(to, x.id) ? '' : t('allheroes.why_full');
  }
  if (outHunting(ctx.character) && !x.cs) return outWhy();
  if (x.kind === 's' || (x.piece && x.piece.stored)) {
    const store = chestStoreOf(ctx.character), at = x.piece ? x.piece.chest || 'starter_chest' : store && store.chestOf(x.id);
    return !place.store || at === place.store ? t('allheroes.why_same') : '';
  }
  return '';
}

/* ── the steps: each answers { r, back } ── */
const send = async (fn, back) => { const r = await fn(); return { r, back: r && r.ok ? back : null }; };
const bankStep = (ctx, cs, id, qty, dir, chest) => send(() => cs.moveStorage(id, qty, dir, chest || undefined), () => cs.moveStorage(id, qty, dir === 'deposit' ? 'withdraw' : 'deposit'));
const giveStep = (ctx, from, to, id, qty) => send(() => giveItem(ctx.account, from, id, qty, to), () => giveItem(ctx.account, to, id, qty, from));

/* what hero `cs` wore in `slots`, put back: plain pieces in one equip, a Rare by its own verb */
async function wearBack(ctx, cs, slots, was, rares) {
  const ops = {};
  for (const k of slots) if (!rares[k]) ops[k] = was[k] || null;
  if (Object.keys(ops).length) { const r = await cs.edgeIntent('equip', { equip: ops }); if (!r || !r.ok) return r; }
  for (const k of slots) if (rares[k]) { const r = await wearPiece(ctx.account, cs, rares[k], k); if (!r || !r.ok) return r; }
  return { ok: true };
}
/* several stacks moved one by one, each by its own count; the first refusal ends it */
async function moveEach(cs, rows, dir) {
  for (const l of rows) { const r = await cs.moveStorage(l.item, l.qty, dir); if (!r || !r.ok) return r; }
  return { ok: true };
}
function wornNow(cs, slots) {
  const eq = Object.assign({}, equipmentOf(cs) || {}), rares = wornPiecesOf(cs);
  return { eq, rares: Object.fromEntries(slots.filter((k) => rares[k]).map((k) => [k, rares[k]])) };
}
function offStep(ctx, cs, slot) {
  const { eq, rares } = wornNow(cs, [slot]);
  return send(() => cs.edgeIntent('equip', { equip: { [slot]: null } }), () => wearBack(ctx, cs, [slot], eq, rares));
}
/* put on `x`, a stack of the hero's own bag or a Rare: in a hunt by the hunt's rules, with no way back */
function wearStep(ctx, cs, x, slot) {
  if (x.piece) {
    if (huntGear(cs)) return send(() => putOn(ctx.account, cs, x.piece, slot), null);
    const ops = Object.keys(equipOps(slot, x.id, equipmentOf(cs))), { eq, rares } = wornNow(cs, ops);
    return send(() => putOn(ctx.account, cs, x.piece, slot), () => wearBack(ctx, cs, ops, eq, rares));
  }
  if (huntGear(cs)) return send(() => huntEquip(ctx.account, cs, huntOps(slot, x.id, huntBase(cs))), null);
  const ops = equipOps(slot, x.id, equipmentOf(cs)), { eq, rares } = wornNow(cs, Object.keys(ops));
  return send(() => cs.edgeIntent('equip', { equip: ops }), () => wearBack(ctx, cs, Object.keys(ops), eq, rares));
}
/* a piece of hero `from`'s bag onto hero `to` in one ask; what came off to Storage is told by no step, so that move has no way back */
async function wearFromStep(ctx, from, to, id, slot) {
  const ops = equipOps(slot, id, equipmentOf(to)), { eq, rares } = wornNow(to, Object.keys(ops)), r = await wearFrom(ctx.account, from, id, ops, to);
  const back = async () => {
    const b = await wearBack(ctx, to, Object.keys(ops), eq, rares);
    if (!b || !b.ok) return b;
    return giveItem(ctx.account, to, id, 1, from);
  };
  return { r, back: r && r.ok && !(r.stored && r.stored.length) ? back : null };
}
const storeStep = (ctx, p, on) => send(() => storePieces(ctx.account, ctx.character, [p], on), () => storePieces(ctx.account, ctx.character, [p], !on));

/* The steps one thing takes to its place, each a function so the next reads what the last one left */
function moveSteps(ctx, x, place, qty) {
  const to = place.cs, chest = place.store || null, freed = () => pieceById(ctx.character, x.piece.id) || x.piece;
  if (place.wear !== undefined || (to && x.piece && !(x.kind === 'w' && x.cs === to))) {
    const slot = place.wear || slotOn(to, x), on = () => wearStep(ctx, to, x.piece ? Object.assign({}, x, { piece: freed() }) : x, slot);
    if (x.kind === 'w') return x.piece ? [() => offStep(ctx, x.cs, x.slot), on] : [() => offStep(ctx, x.cs, x.slot), () => wearFromStep(ctx, x.cs, to, x.id, slot)];
    if (x.piece || x.cs === to) return [on];
    /* no space for it to pass through: the server swaps the two in one ask, one piece for one */
    if (x.kind === 's' && !hasRoom(to, x.id) && Object.keys(equipOps(slot, x.id, equipmentOf(to))).length === 1) return [() => send(() => wearStored(ctx.account, to, x.id, slot), null)];
    return x.kind === 's' ? [() => bankStep(ctx, to, x.id, 1, 'withdraw'), on] : [() => wearFromStep(ctx, x.cs, to, x.id, slot)];
  }
  if (x.kind === 'w') {
    const off = () => offStep(ctx, x.cs, x.slot);
    if (to) return to === x.cs ? [off] : [off, () => giveStep(ctx, x.cs, to, x.id, 1)];
    if (place.rares) return [off];
    return [off, x.piece ? () => storeStep(ctx, freed(), true) : () => bankStep(ctx, x.cs, x.id, 1, 'deposit', chest)];
  }
  if (x.kind === 'p') {
    if (place.rares) return [() => storeStep(ctx, x.piece, false)];
    const has = !x.piece.stored ? [() => storeStep(ctx, x.piece, true)] : [];
    return chest ? has.concat(() => send(() => putInChest(ctx.account, ctx.character, chest, { pieces: [x.piece.id] }), null)) : has;
  }
  if (x.kind === 's') return to ? [() => bankStep(ctx, to, x.id, qty, 'withdraw')]
    : [() => { const was = chestStoreOf(ctx.character).chestOf(x.id); return send(() => putInChest(ctx.account, ctx.character, chest, { items: [x.id] }), () => putInChest(ctx.account, ctx.character, was, { items: [x.id] })); }];
  return to ? [() => giveStep(ctx, x.cs, to, x.id, qty)] : [() => bankStep(ctx, x.cs, x.id, qty, 'deposit', chest)];
}

/* Several stacks one way are one ask a hero (all of them or none); Rares, worn pieces and a stack that splits go one by one. */
function bulkSteps(ctx, xs, place) {
  const steps = [], bags = new Map(), rest = [];
  for (const x of xs) {
    if (x.kind === 'b' && place.wear === undefined) { if (!bags.has(x.cs)) bags.set(x.cs, []); bags.get(x.cs).push(x); } else rest.push(x);
  }
  for (const [from, list] of bags) {
    const lines = list.map((x) => ({ item: x.id, qty: x.qty })), ids = list.map((x) => x.id), to = place.cs;
    if (list.length === 1) rest.push(list[0]);
    else if (to) steps.push(() => send(() => giveMany(ctx.account, from, lines, to), () => giveMany(ctx.account, to, lines, from)));
    /* Storage may have held some of these kinds before, so each count goes back by itself */
    else steps.push(() => send(() => moveStorageMany(ctx.account, from, ids, 'deposit', place.store || undefined), () => moveEach(from, lines, 'withdraw')));
  }
  const stored = rest.filter((x) => x.kind === 's' && place.cs), ids = stored.map((x) => x.id);
  if (stored.length > 1) steps.push(() => send(() => moveStorageMany(ctx.account, place.cs, ids, 'withdraw'), () => moveEach(place.cs, stored.map((x) => ({ item: x.id, qty: x.qty })), 'deposit')));
  const free = rest.filter((x) => x.kind === 'p' && !x.piece.stored && place.store === null), done = new Set((stored.length > 1 ? stored : []).concat(free));
  if (free.length) steps.push(() => send(() => storePieces(ctx.account, ctx.character, free.map((x) => x.piece), true), () => storePieces(ctx.account, ctx.character, free.map((x) => x.piece), false)));
  return steps.concat(rest.filter((x) => !done.has(x)).flatMap((x) => moveSteps(ctx, x, place, x.qty)));
}

const placeName = (place) => (place.cs ? heroName(place.cs) : place.rares ? t('allheroes.rares') : t('allheroes.storage'));
const times = (x, qty) => (qty > 1 ? t('chests.times', { item: itemName(x.id), n: whole(qty) }) : nameIt(x));

async function run(steps, backs) {
  let r = FAIL;
  for (const step of steps) {
    const a = await step();
    r = a.r || FAIL;
    if (!r.ok) return r;
    if (a.back) backs.push(a.back);
  }
  return r;
}

/** Move things to a place. More than one: a locked stack stays (told in the panel before the press). Answers the server's last word. */
export async function move(ctx, sc, xs, place, repaint, qty = null) {
  const go = xs.length > 1 ? xs.filter((x) => !x.locked && !holdWhy(ctx, x, place)) : xs;
  if (sc.pending || !go.length) return FAIL;
  const x = go[0], why = go.length === 1 ? holdWhy(ctx, x, place) : '';
  if (why) { sc.msg = why; repaint(); return FAIL; }
  const n = go.length === 1 ? Math.max(1, Math.min(x.qty, qty || x.qty)) : 0, backs = [], on = place.wear !== undefined || (!!place.cs && !!x.piece && x.cs !== place.cs);
  const done = go.length > 1 ? t('allheroes.moved_many', { count: go.length, place: placeName(place) })
    : on ? t('details.said_equipped', { item: nameIt(x), hero: heroName(place.cs) })
      : x.kind === 'w' && (place.rares || place.cs === x.cs) ? t('allheroes.taken_off', { item: nameIt(x) }) : t('allheroes.moved', { item: times(x, n), place: placeName(place) });
  sc.undo = null;
  const steps = go.length > 1 ? bulkSteps(ctx, go, place) : moveSteps(ctx, x, place, n);
  const r = await runIntent(sc, repaint, () => run(steps, backs), t('allheroes.moving'), () => done, place.cs || x.cs || ctx.character);
  /* a move that stopped half way can be taken back as far as it went */
  if (backs.length) { sc.undo = backs; repaint(); }
  if (r.ok) sc.sel.clear();
  return r;
}

/** The last move taken back, its steps in reverse. */
export function undoLast(ctx, sc, repaint) {
  const backs = sc.undo;
  if (!backs || sc.pending) return null;
  sc.undo = null;
  return runIntent(sc, repaint, async () => { let r = { ok: true }; for (const b of backs.slice().reverse()) { r = await b(); if (!r || !r.ok) return r || FAIL; } return r; }, t('allheroes.undoing'), () => t('allheroes.undone'), ctx.character);
}
