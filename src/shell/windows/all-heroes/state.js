// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/all-heroes/state.js — WHAT THE ALL HEROES SCREEN IS LOOKING AT (?ui=iron; owner-approved 2026-12-23).
//
// The full screen Inventory: every open hero's worn set and bag, the account's Storage and its Rares, on one screen.
// READ from the server's own sections (session/*-sections.js), never counted here. The rest is scratch: what is picked, typed and asked.
//
// AN ITEM ON THE SCREEN HAS ONE KEY, and `resolve` reads what it names now, or null once it is gone:
//   b:<slot>:<item>   a stack in that hero's bag        w:<slot>:<equip slot>   what that hero wears there
//   s:<item>          a stack in Storage                p:<piece id>            a Rare no hero wears (in hand, or `stored`)
// ════════════════════════════════════════════════════════════════════════
import { ITEMS } from '../../../data/items.js';
import { bagOf, bagCapOf, bagTakes, bankOf, equipmentOf, nameOf, rulesOf, shopOf } from '../../../session/item-sections.js';
import { freePiecesOf, storedPiecesOf, wornPieceOf, piecesOf } from '../../../session/piece-sections.js';
import { huntOf } from '../../../session/hunt-sections.js';
import { chestStoreOf, STARTER } from '../../../session/storage-chests.js';
import { gearLocked, huntGear } from '../../gear-gate.js';
import { kindOf } from '../../bag-model.js';
import { itemName } from '../../widgets/bits.js';
import { pieceName, traitWords } from '../../piece-words.js';
import { groupOf } from '../inventory/iron-kinds.js';
import { holdAsks } from '../../armed-ask.js';

/** The worn slots in the order a column draws them. */
export const WORN_ORDER = Object.freeze(['weapon', 'shield', 'ammo', 'helmet', 'cape', 'body', 'gloves', 'belt', 'pants', 'boots', 'necklace', 'earrings', 'ring1', 'ring2']);
export const SORTS = Object.freeze(['type', 'value', 'name', 'count']);

const SCRATCH = new WeakMap();
/** The screen's scratch, one an account: a hero switched under it keeps the pick. */
export function scratchOf(ctx) {
  const at = ctx.account || ctx.character;
  let s = SCRATCH.get(at);
  if (!s) {
    s = holdAsks('all-heroes', { tab: 'all', query: '', sort: 'type', chest: null, pick: null, amount: null, typed: null, sel: new Set(), many: false, anchor: null, drag: null, imSlot: 'all', imOwned: false, imAll: false, imSort: 'slot', imPick: null,
      carry: null, carryTo: null, pending: false, msg: '', undo: null, view: null, ask: null }, { ask: null });
    SCRATCH.set(at, s);
  }
  return s;
}

/** Every hero of the account this page has open, in slot order. */
export const heroesOf = (ctx) => (typeof ctx.peers === 'function' ? ctx.peers() : [ctx.character]).filter((c) => c && c.status !== 'closed' && c.record).sort((a, b) => a.slot - b.slot);
export const heroAt = (ctx, slot) => heroesOf(ctx).find((c) => c.slot === Number(slot)) || null;
export const heroName = (cs) => nameOf(cs) || '';

/** Is this hero out (a hunt or the Training Yard)? Nothing moves in or out of its bag then. */
export const isOut = (cs) => { const h = huntOf(cs); return !!h && !h.ended; };
export const atYard = (cs) => gearLocked(cs) && !huntGear(cs);

const own = (list, id) => (list || []).find((r) => r.id === id) || null;

/** What a key names now: { key, kind, cs, id, qty, piece, slot, locked }, or null once it is gone. `cs`: the hero whose it is, else null. */
export function resolve(ctx, key) {
  const [kind, a, b] = String(key || '').split(':'), base = { key, kind, cs: null, id: null, qty: 1, piece: null, slot: null, locked: false };
  if (kind === 'p') {
    const p = freePiecesOf(ctx.character).concat(storedPiecesOf(ctx.character)).find((x) => x.id === a);
    return p ? { ...base, id: p.base, piece: p } : null;
  }
  if (kind === 's') {
    const r = own(bankOf(ctx.character), a);
    return r ? { ...base, id: r.id, qty: r.qty, locked: lockedBy(ctx.character, r.id) } : null;
  }
  const cs = heroAt(ctx, a);
  if (!cs) return null;
  if (kind === 'w') {
    const id = (equipmentOf(cs) || {})[b];
    return id ? { ...base, cs, id, slot: b, piece: wornPieceOf(cs, b) || null } : null;
  }
  const r = kind === 'b' ? own(bagOf(cs), b) : null;
  return r ? { ...base, cs, id: r.id, qty: r.qty, locked: lockedBy(cs, r.id) } : null;
}
export const lockedBy = (cs, id) => { const r = rulesOf(cs); return !!r && r.locked.has(id); };

/** What it is called: a Rare by its own name. */
export const nameIt = (x) => (x.piece ? pieceName(x.piece) : itemName(x.id));

/* ── what a tab, the search and the sort leave ── */
const fold = (s) => String(s || '').toLowerCase().trim();
const inTab = (id, tab) => tab === 'all' || (ITEMS[id] && ITEMS[id].tag === 'imbue' ? false : groupOf(kindOf(id)) === tab);
/** Does a stack or a Rare stand under the open tab and the words typed? */
export function shows(sc, id, piece) {
  const q = fold(sc.query);
  if (!inTab(id, piece ? 'gear' : sc.tab) || (piece && sc.tab !== 'all' && sc.tab !== 'gear')) return false;
  return !q || fold(itemName(id) + ' ' + (piece ? pieceName(piece) + ' ' + traitWords(piece) : '')).includes(q);
}

const KINDS = ['gear', 'food', 'material', 'rare'];
/** `list` in the picked order; `bids`: the server's store prices for them. */
export function sorted(list, sort, bids) {
  const name = (a, b) => itemName(a.id).localeCompare(itemName(b.id)), worth = (r) => (bids && bids.has(r.id) ? bids.get(r.id) * r.qty : -1), kind = (r) => { const i = KINDS.indexOf(groupOf(kindOf(r.id))); return i < 0 ? KINDS.length : i; };
  const by = { type: (a, b) => kind(a) - kind(b) || name(a, b), value: (a, b) => worth(b) - worth(a) || name(a, b), name, count: (a, b) => b.qty - a.qty || name(a, b) };
  return list.slice().sort(by[sort] || by.type);
}

/** A hero's bag as its column shows it: { list, used, cap, room }. */
export function bagView(cs, sc) {
  const all = bagOf(cs) || [], shop = shopOf(cs), cap = bagCapOf(cs);
  return { list: sorted(all.filter((r) => shows(sc, r.id)), sc.sort, shop && shop.bids), used: all.length, cap, all };
}
/** Can this hero's bag take the stack `id` (item-sections.js)? */
export { bagTakes as hasRoom };
/** Can Storage: a stack it already holds, or a free space? Unknown never blocks. */
export function storeTakes(cs, id) {
  const store = chestStoreOf(cs);
  return !store || !store.cap || store.used < store.cap || (bankOf(cs) || []).some((r) => r.id === id);
}

/** Storage as the shelf shows it: { store, chests, at, list, used, cap }. */
export function storeView(ctx, sc) {
  const cs = ctx.character, store = chestStoreOf(cs), chests = store && store.apart ? store.chests.filter((c) => c.built) : [], at = chests.some((c) => c.id === sc.chest) ? sc.chest : null, shop = shopOf(cs);
  const list = (bankOf(cs) || []).filter((r) => shows(sc, r.id) && (!at || store.chestOf(r.id) === at));
  const rares = storedPiecesOf(cs).filter((p) => shows(sc, p.base, p) && (!at || (p.chest || STARTER) === at));
  return { store, chests, at, list: sorted(list, sc.sort, shop && shop.bids), rares, used: store ? store.used : list.length, cap: store ? store.cap : null };
}

/** Free Rares as the shelf shows them. */
export const raresView = (ctx, sc) => (piecesOf(ctx.character) ? freePiecesOf(ctx.character).filter((p) => shows(sc, p.base, p)) : []);

/** The things picked now: the selection where one stands, else the one item open. A thing that is gone leaves it. */
export function pickedOf(ctx, sc) {
  for (const k of sc.sel) if (!resolve(ctx, k)) sc.sel.delete(k);
  return [...sc.sel].map((k) => resolve(ctx, k)).filter(Boolean);
}
