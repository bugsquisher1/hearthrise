// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/inventory/piece-acts.js — A FREE TRAIT PIECE ON THE SLOT LINE: WEAR, WEAR ON THE HERO IT SUITS, STORAGE, SELL, SALVAGE
// (1072-piece-verbs.sql; moved out of ./actions.js, v0.3.36). The slot line's presses (doll.js pieceFitHtml) reach these through
// actions.js onDoll, which hands in its own `send` (the window's runIntent on the line `at`) and `say` (words with no intent behind them).
//   freePiece(st, id)                                 the account's free piece `id` as the server's `pieces` section holds it now, or null
//   putOn(account, cs, p, slot)                       the one intent that puts free piece `p` on hero `cs` (the Hunt Report's Equip sends it too)
//   actPiece(st, action, el, repaint, send, say)      one of PIECE_ACTS on the piece the press names; true when it was one
// Each sends ONE intent, or says why the server's sections already refuse it (gear-gate.js). The piece moves on screen only with the
// answer's envelope.
// ════════════════════════════════════════════════════════════════════════
import { t } from '../../../render/player-text.js';
import { gold } from '../../../render/format.js';
import { pieceSlotOf, stackPieces, suitOf } from './doll.js';
import { wearBlock, huntGear, huntBase, huntOps } from '../../gear-gate.js';
import { huntEquip } from '../../../session/hunt-equip-intents.js';
import { freePiecesOf, storedPiecesOf } from '../../../session/piece-sections.js';
import { wearPiece, sellPiece, storePieces, lockPieces } from '../../../session/piece-intents.js';
import { depositChest } from '../../open-chest.js';
import { lateImport } from '../../../utils/late-import.js';
import { withBagRoom } from '../../widgets/upgrade-line.js';
import { pieceName } from '../../piece-words.js';
import { asksFirst } from '../../armed-ask.js';
import { wearAsk } from '../../arm-change.js';
import { handsKey } from './state.js';
import { storeOffWhy } from '../../storage-model.js';
import { salvageRares, salvages, yieldOf } from '../../../session/salvage.js';
import { busyWords, gotWords } from '../../salvage-words.js';

/* The chest verbs load on need: a Rare goes into a chosen chest only while the new interface's Storage stands open on one, and that window
   has loaded them already (src/session/storage-chests.js; tools/lib/site-delivery.mjs RUNTIME_MODULES). Off the town's load (SITE-10). */
export const chestVerbs = () => lateImport(new URL('../../../session/storage-chests.js', import.meta.url).href + new URL(import.meta.url).search);

/** The slot line's piece presses (data-hs-act). */
export const PIECE_ACTS = new Set(['wear-piece', 'wear-piece-on', 'sell-piece', 'salvage-piece', 'store-piece', 'lock-piece']);

/* A TRAIT PIECE (1072-piece-verbs.sql): one of the account's free pieces, as the server's `pieces` section holds it now. */
export const freePiece = (st, id) => freePiecesOf(st.cs).find((p) => p.id === id) || null;

/* The same, or one in Storage: a stored piece can be worn, and comes out by itself (1512-rare-storage.sql). */
const heldPiece = (st, id) => freePiece(st, id) || storedPiecesOf(st.cs).find((p) => p.id === id) || null;

/* The one intent that puts free piece `p` on hero `cs`: the town's hr_piece_wear, or in a hunt hr_hunt_equip by the hunt's rules (Tyler
   2026-12-21), which goes on at the seed horizon. */
export async function putOn(account, cs, p, slot) {
  if (!huntGear(cs)) return withBagRoom(account, cs, () => wearPiece(account, cs, p, slot));
  const r = await huntEquip(account, cs, huntOps(slot, p.base, huntBase(cs), p.id));
  if (r.ok === true || r.error !== 'hunt_leaving') return r;
  return homeThenOn(account, cs, p, slot, r);
}

/* On its way home a hero takes nothing on, and "Your First Rare" stands in town by then: the press waits for the return and goes on there
   (played 2026-12-31: Equip said "Already heading back to town" and did nothing). Still out after HOME_TRIES reads: the refusal `no`. */
const HOME_TRIES = 30, HOME_MS = 1500;
async function homeThenOn(account, cs, p, slot, no, pause = (ms) => new Promise((r) => setTimeout(r, ms))) {
  for (let i = 0; i < HOME_TRIES && cs.status !== 'closed'; i++) {
    await cs.hello();
    if (!huntGear(cs)) return withBagRoom(account, cs, () => wearPiece(account, cs, p, slot));
    await pause(HOME_MS);
  }
  return no;
}

/* A Rare of another weapon type locks abilities of the bar, and may change the hero's role: the first press says so, the second puts it on, as a plain
   weapon's does (review 2026-12-31, on a phone: a tank's sword gave way to a bow at one press of Equip). True when it only asked. */
function asksOnce(st, cs, p, slot, repaint) {
  const words = wearAsk(cs, p, slot);
  if (!asksFirst(st.sc, words ? { key: handsKey(slot, p.id), words } : null, 'slot')) return false;
  repaint();
  return true;
}

/** Wear a free piece in `slot`: ONE intent (putOn), unless the server's sections already say it would be refused (gear-gate.js). The slot
    carries the pending mark until the answer's envelope lands; the doll shows the piece only from it.
    @returns {undefined} */
function wearPieceIn(st, slot, id, send, say, repaint) {
  const sc = st.sc, p = heldPiece(st, id);
  if (sc.pending || !p) return;
  const why = wearBlock(st.cs, p.base, slot, p.id);
  if (why) { say(why, 'slot'); return; }
  sc.sellPiece = null; sc.givePiece = null; sc.salvPiece = null;
  if (asksOnce(st, st.cs, p, slot, repaint)) return;
  const hunt = huntGear(st.cs);
  sc.wearing = { slots: [slot], items: [] };
  send(async () => { try { return await putOn(st.account, st.cs, p, slot); } finally { sc.wearing = null; } }, t('bag.equipping'), hunt ? () => t('bag.hunt_goes_on') : null, 'slot');
}

/** EQUIP ON THE HERO IT SUITS (doll.js pieceSuitWords): the same ONE intent (putOn), sent for that hero of the account; the server's refusal is said as its own. The viewed hero's row answers.
    @returns {undefined} */
function wearPieceOn(st, id, send, say, repaint) {
  const sc = st.sc, p = heldPiece(st, id);
  const suit = p ? suitOf(st, p) : null;
  if (sc.pending || !suit || suit.mine) return;
  const slot = suit.slot || pieceSlotOf(p);
  const why = wearBlock(suit.cs, p.base, slot, p.id);
  const hunt = huntGear(suit.cs);
  if (why) { say(why, 'slot'); return; }
  sc.sellPiece = null; sc.givePiece = null; sc.salvPiece = null;
  if (asksOnce(st, suit.cs, p, slot, repaint)) return;
  send(() => putOn(st.account, suit.cs, p, slot), t('bag.equipping'), () => (hunt ? t('bag.hunt_goes_on') : t('bag.piece_worn_on', { name: suit.name })), 'slot');
}

/** Sell a free piece to the store: the first press says the server's price, the second sends ONE hr_piece_sell at it (a Rare is never
    sold unasked, Tyler 2026-10-14). The piece leaves the screen only with the answer's envelope.
    @returns {undefined} */
function sellPieceAt(st, repaint, id, send) {
  const sc = st.sc, p = freePiece(st, id);
  if (sc.pending || !p || p.sell === null) return;
  sc.givePiece = null; sc.salvPiece = null;
  if (sc.sellPiece !== p.id) { sc.sellPiece = p.id; repaint(); return; }
  sc.sellPiece = null;
  send(() => sellPiece(st.account, st.cs, p), t('bag.selling'), () => t('bag.piece_sold', { gold: gold(p.sell) }), 'slot');
}

/** Salvage a free Rare: the first press asks (there is no buying it back), the second sends ONE hr_piece_salvage. The piece leaves and the parts are
    counted only with the answer's envelope.
    @returns {undefined} */
function salvagePieceAt(st, repaint, id, send) {
  const sc = st.sc, p = freePiece(st, id);
  if (sc.pending || !salvages(st.cs, p) || p.locked) return;
  sc.sellPiece = null; sc.givePiece = null;
  if (sc.salvPiece !== p.id) { sc.salvPiece = p.id; repaint(); return; }
  sc.salvPiece = null;
  const got = yieldOf(st.cs, [p]);
  send(() => salvageRares(st.account, st.cs, [p]), busyWords(), () => gotWords(got, st.cs), 'slot');
}

/** Deposit a free piece in Storage, or withdraw a stored one: ONE hr_piece_store, in town only (the server refuses hunt_open).
    @returns {undefined} */
function storePieceAt(st, id, send, say) {
  const sc = st.sc, p = heldPiece(st, id), why = storeOffWhy(st.cs);
  if (sc.pending || !p) return;
  if (why) { say(why, 'slot'); return; }
  sc.sellPiece = null; sc.givePiece = null; sc.salvPiece = null;
  const chest = p.stored ? null : depositChest();   // the Storage chest open beside the bag (?ui=iron)
  send(chest ? async () => (await chestVerbs()).putInChest(st.account, st.cs, chest, { pieces: [p.id] }) : () => storePieces(st.account, st.cs, [p], !p.stored),
    t(p.stored ? 'bag.store_taking' : 'bag.store_putting'), () => t(p.stored ? 'bag.store_took_rare' : 'bag.store_put_rare', { item: pieceName(p) }), 'slot');
}

/** Lock a piece of the slot line, or unlock it (2950-rare-lock.sql): ONE hr_piece_lock over the Rares its row stands for.
    @returns {undefined} */
function lockPieceAt(st, id, send) {
  const sc = st.sc, p = heldPiece(st, id);
  if (sc.pending || !p) return;
  const row = Array.from(stackPieces(freePiecesOf(st.cs).concat(storedPiecesOf(st.cs)).filter((x) => x.stored === p.stored)).of.values()).find((l) => l.some((x) => x.id === id)) || [p];
  sc.sellPiece = null; sc.givePiece = null; sc.salvPiece = null;
  send(() => lockPieces(st.account, st.cs, row, !p.locked), t(p.locked ? 'satchel.unlocking' : 'satchel.locking'), null, 'slot');
}

/** One piece press: the piece the button names (data-piece), on the slot the line is open on; true when it was one (each answer is the
    caller's `send`, handed up). */
export function actPiece(st, action, el, repaint, send, say) {
  const id = el.getAttribute('data-piece');
  if (action === 'wear-piece') return wearPieceIn(st, st.sc.slot, id, send, say, repaint) || true;
  if (action === 'wear-piece-on') return wearPieceOn(st, id, send, say, repaint) || true;
  if (action === 'sell-piece') return sellPieceAt(st, repaint, id, send) || true;
  if (action === 'lock-piece') return lockPieceAt(st, id, send) || true;
  if (action === 'store-piece') return storePieceAt(st, id, send, say) || true;
  if (action === 'salvage-piece') return salvagePieceAt(st, repaint, id, send) || true;
  return false;
}
