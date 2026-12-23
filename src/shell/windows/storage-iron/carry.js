// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/storage-iron/carry.js — WHAT A PRESS OR A DRAG IN THE NEW STORAGE SENDS (?ui=iron): a stack or a Rare to another chest, out to the
// Inventory or in from it, the next chest bought, a chest named, a stored Rare put on a hero.
//
// Each is ONE intent of the server's (session/storage-chests.js, storage-intents.js, piece-intents.js, home-intents.js), and the grids change only from its
// answer. A stack from the Inventory dropped on another chest than its own is two: the stored stack moves first, so a full chest stops both.
// THE DRAG: a chest and the open grid take what is dropped on them; while something of Storage's is dragged, the Inventory window takes it too.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/chests.js';
import { t } from '../../../render/player-text.js';
import { whole } from '../../../render/format.js';
import { bagOf, bankOf, nameOf } from '../../../session/item-sections.js';
import { freePiecesOf, storedPiecesOf } from '../../../session/piece-sections.js';
import { storePieces } from '../../../session/piece-intents.js';
import { moveStorageMany } from '../../../session/storage-intents.js';
import { STARTER, chestStoreOf, nameChest, putInChest } from '../../../session/storage-chests.js';
import { buildChest } from '../../../session/home-intents.js';
import { runIntent } from '../../intent-words.js';
import { pieceName } from '../../piece-words.js';
import { storeOffWhy } from '../../storage-model.js';
import { itemName } from '../../widgets/bits.js';
import { DRAG_TYPE, DRAG_PIECE } from '../../drag-types.js';
import { rowsFor } from '../../item-verdicts.js';
import { pieceSlotOf } from '../inventory/doll.js';
import { putOn } from '../inventory/piece-acts.js';
import { press } from '../storage.js';
import { fillOf, shortName } from './model.js';

/* a stack and a Rare move in town only (1627-rare-storage-town.sql): during a hunt the press answers with the reason */
const refused = (cs, sc, repaint) => { const why = storeOffWhy(cs); if (why) say(sc, repaint, why); return !!why; };
const say = (sc, repaint, words) => { sc.msg = words; repaint(); };
const nameIt = (cs, x) => { const p = x.piece ? storedPiecesOf(cs).concat(freePiecesOf(cs)).find((q) => q.id === x.piece) : null; return p ? pieceName(p) : itemName(x.item); };

/* the chest named, and whether it takes one more kind */
function room(cs, id) {
  const store = chestStoreOf(cs), c = store && store.chests.find((x) => x.id === id && x.built);
  return c ? { store, chest: c, full: (fillOf(store, bankOf(cs) || []).get(id) || 0) >= c.cap } : null;
}

/** What is stored, to chest `id`: a Rare always fits, a stack needs a slot there. `thing`: { item } | { piece }. */
export function moveTo(ctx, sc, repaint, id, thing) {
  const cs = ctx.character, r = room(cs, id);
  if (sc.pending || !r) return;
  if (refused(cs, sc, repaint)) return;
  const p = thing.piece ? storedPiecesOf(cs).find((x) => x.id === thing.piece) : null, here = p ? p.chest || STARTER : r.store.chestOf(thing.item);
  if (here === id) return;
  if (thing.item && r.full) { say(sc, repaint, t('chests.chest_full', { chest: shortName(r.chest) })); return; }
  const words = t('chests.moved', { item: nameIt(cs, thing), chest: shortName(r.chest) });
  runIntent(sc, repaint, () => putInChest(ctx.account, cs, id, thing.piece ? { pieces: [thing.piece] } : { items: [thing.item] }), t('chests.moving'), () => words, cs);
}

/** A stack or a Rare from the Inventory into chest `id` (null: the server's pick). */
export function bringIn(ctx, sc, repaint, id, thing) {
  const cs = ctx.character;
  if (sc.pending || refused(cs, sc, repaint)) return;
  if (thing.piece) {
    const p = freePiecesOf(cs).find((x) => x.id === thing.piece);
    if (p) runIntent(sc, repaint, () => (id ? putInChest(ctx.account, cs, id, { pieces: [p.id] }) : storePieces(ctx.account, cs, [p], true)), t('bag.store_putting'), () => t('chests.deposited', { item: pieceName(p) }), cs);
    return;
  }
  const row = (bagOf(cs) || []).find((x) => x.id === thing.item), r = id ? room(cs, id) : null;
  if (!row) return;
  const held = (bankOf(cs) || []).some((x) => x.id === row.id), move = !!r && held && r.store.chestOf(row.id) !== id;
  if (r && r.full && (move || !held)) { say(sc, repaint, t('chests.chest_full', { chest: shortName(r.chest) })); return; }
  runIntent(sc, repaint, async () => {
    const first = move ? await putInChest(ctx.account, cs, id, { items: [row.id] }) : { ok: true };
    return first.ok ? moveStorageMany(ctx.account, cs, [row.id], 'deposit', id) : first;
  }, t('bag.store_putting'), () => t('chests.deposited', { item: row.qty > 1 ? t('chests.times', { item: itemName(row.id), n: whole(row.qty) }) : itemName(row.id) }), cs);
}

/** A stored Rare back to the account's hands. */
export function moveRareOut(ctx, sc, repaint, p) {
  if (sc.pending || refused(ctx.character, sc, repaint)) return;
  runIntent(sc, repaint, () => storePieces(ctx.account, ctx.character, [p], false), t('bag.store_taking'), () => t('chests.withdrawn', { item: pieceName(p) }), ctx.character);
}

/** A stored Rare onto hero `h`: it comes out by itself (1512-rare-storage.sql). */
export function equipOn(ctx, sc, repaint, h, id) {
  const p = h && storedPiecesOf(ctx.character).find((x) => x.id === id);
  if (sc.pending || !p) return;
  const [row] = rowsFor(p, [h]), slot = (row && row.slot) || pieceSlotOf(p);   // of two rings, the empty finger or the weaker one
  sc.form = null;
  runIntent(sc, repaint, () => putOn(ctx.account, h, p, slot), t('bag.equipping'), () => t('chests.equipped', { name: nameOf(h) || '', item: pieceName(p) }), h);
}

/** The next chest at the price asked; `then` opens it once it stands. */
export function buyChest(ctx, sc, repaint, ask, then) {
  const cs = ctx.character;
  runIntent(sc, repaint, async () => { const r = await buildChest(ctx.account, cs, ask.id, ask.gold); if (r.ok) then(ask.id); return r; }, t('chests.growing'),
    () => { const s = chestStoreOf(cs); return t('chests.grown', { n: whole(s ? s.cap : 0) }); }, cs);
}

/** A chest's name, or its own again (null). */
export function saveName(ctx, sc, repaint, id, name) {
  runIntent(sc, repaint, () => nameChest(ctx.account, ctx.character, id, name), t('chests.renaming'), () => t('chests.renamed'), ctx.character);
}

/* ── THE DRAG ── */
const STORED = 'application/x-hearthrise-stored';
const typesOf = (ev) => Array.from((ev.dataTransfer && ev.dataTransfer.types) || []);

/** Something of Storage's is picked up: the chests take it, and so does the Inventory window until it is let go. */
export function startDrag(ctx, sc, ev, thing, repaint) {
  const cs = ctx.character, doc = ctx.doc;
  if (sc.pending || (storeOffWhy(cs))) { ev.preventDefault(); return; }
  ev.dataTransfer.setData(STORED, JSON.stringify(thing));
  ev.dataTransfer.setData('text/plain', nameIt(cs, thing));
  ev.dataTransfer.effectAllowed = 'move';
  const over = (e) => { if (e.target.closest && e.target.closest('.hs-win[data-hs-win="inventory"]')) { e.preventDefault(); e.stopPropagation(); } };
  const drop = (e) => {
    if (!e.target.closest || !e.target.closest('.hs-win[data-hs-win="inventory"]')) return;
    e.preventDefault(); e.stopPropagation();
    const p = thing.piece ? storedPiecesOf(cs).find((x) => x.id === thing.piece) : null;
    if (p) moveRareOut(ctx, sc, repaint, p); else if (thing.item) press(ctx.account, cs, sc, repaint, { id: thing.item, dir: 'withdraw', qty: 'all' });
  };
  const end = () => { doc.removeEventListener('dragover', over, true); doc.removeEventListener('drop', drop, true); doc.removeEventListener('dragend', end, true); };
  doc.addEventListener('dragover', over, true); doc.addEventListener('drop', drop, true); doc.addEventListener('dragend', end, true);
}

const thingOf = (ev) => {
  const stored = ev.dataTransfer.getData(STORED), piece = ev.dataTransfer.getData(DRAG_PIECE), item = ev.dataTransfer.getData(DRAG_TYPE);
  try { return stored ? Object.assign({ stored: true }, JSON.parse(stored)) : piece ? { piece } : item ? { item } : null; } catch (e) { return null; }
};

/** A drag over chest `id`, or over the open grid (null: no one chest): lit while it can land, and taken on the drop. True when it was one. */
export function dropOn(ctx, sc, ev, el, id, repaint) {
  if (ev.type === 'dragleave') { if (!el.contains(ev.relatedTarget)) el.classList.remove('is-drop'); return false; }
  if (ev.type !== 'dragover' && ev.type !== 'drop') return false;
  const kinds = typesOf(ev);
  if (!kinds.includes(STORED) && !kinds.includes(DRAG_TYPE) && !kinds.includes(DRAG_PIECE)) return false;
  ev.preventDefault();
  el.classList.toggle('is-drop', ev.type === 'dragover');
  if (ev.type === 'dragover') return true;
  const x = thingOf(ev);
  if (x && x.stored) { if (id) moveTo(ctx, sc, repaint, id, x); } else if (x) bringIn(ctx, sc, repaint, id, x);
  return true;
}
