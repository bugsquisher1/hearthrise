// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/inventory/rare-picks.js — RARES IN THE BAG'S SELECTION (?ui=iron; owner 2026-12-23: "Rares can be multi-selected to deposit or sell").
//
// A Rare's cell is selected as a stack is (selection.js: Ctrl+press, Shift's range, Space, Ctrl+A) under the key 'rare:' + the piece its cell names, in
// the same `sel` set. A cell of identical Rares is one pick and stands for all of them, as a stack does.
//   rareShown(st)          the free Rares the open tab shows, as the bag draws them (iron.js), one with a Trait to choose first: { all, n, list }
//   orderOf(st)            what a gesture ranges over, in the grid's order: the Rares' cells, then the stacks (today's look: the stacks)
//   copiesOf(free, p)      `p` and the Rares of its cell, `p` last: a sale stopped half way leaves the cell where it stands
//   pickedRares(st)        { cells, pieces }: the picked cells still in the bag, and every piece they stand for
//   rarePlan(st)           what a sale of them comes to: { list, total, unpriced, over, locked } (the server's prices, its sales left today; a locked one is
//                          never in it, 2950-rare-lock.sql)
//   allLocked(st, ids, pieces)   is everything picked locked: the Lock tool then unlocks
//   lockPicked(st, ids, pieces, on)   the stacks not there yet (ONE hr_item_lock_many), then the Rares (ONE hr_piece_lock), the first refusal ending it
//   planStands(st, plan)   is every Rare of a sale still free at the price it was asked at?
//   putAway(...)           the whole selection into Storage: the stacks (ONE hr_bank_move_many), then the Rares (ONE ask)
//   sellPicked(...)        the stacks (ONE sale), then the Rares (ONE hr_piece_sell_many, all or none); `salvage`: the Rares alone, for parts (ONE hr_piece_salvage)
// Only the server's answer moves anything on screen, and it judges each ask again.
// ════════════════════════════════════════════════════════════════════════
import { t } from '../../../render/player-text.js';
import { refusalText } from '../../intent-words.js';
import { gotWords } from '../../salvage-words.js';
import { itemName } from '../../widgets/bits.js';
import { pieceName, traitWords, titleOf } from '../../piece-words.js';
import { piecesOf, freePiecesOf, waitingPiecesOf } from '../../../session/piece-sections.js';
import { sellPieces, storePieces, lockPieces } from '../../../session/piece-intents.js';
import { MOST, salvageRares, salvages, yieldOf } from '../../../session/salvage.js';
import { moveStorageMany, lockItems } from '../../../session/storage-intents.js';
import { stackPieces } from './doll.js';
import { chestVerbs } from './piece-acts.js';
import { selectedIds } from './selection.js';
import { IRON_CATS } from './iron-kinds.js';

const RARE = 'rare:', PUT_MAX = 200;   // the most Rares one ask names (piece-intents.js storePieces, storage-chests.js)

/** The selection's key for the cell that names piece `id`. */
export const rareKey = (id) => RARE + id;

const free = (st) => (piecesOf(st.cs) ? freePiecesOf(st.cs) : []);

/** THE TABS (Tyler 2026-12-31, a bag of 1 / 180 slots drawn with 40 items: "if i just sold and deposited all this shit why do i still see this?"): a free
    Rare is the account's and takes no slot, so it has its own tab, second as in Storage, and All and Gear hold what the hero carries. */
export const BAG_TABS = Object.freeze([IRON_CATS[0], ['rares', t('bag.piece_strip')], ...IRON_CATS.slice(1)]);

/** The free Rares the open tab shows: the Rares tab's own, and on All and Gear only what a search finds, before the stacks. They are the account's and
    take no slot, so a bag with nothing in it reads empty. */
export function rareShown(st) {
  const { list: loose, n } = stackPieces(free(st)), waits = waitingPiecesOf(st.cs), list = waits.concat(loose);
  for (const p of waits) n.set(p.id, 1);
  const q = st.sc.query.trim().toLowerCase(), on = st.group === 'rares' || (!!q && (st.group === 'all' || st.group === 'gear'));
  return { all: list.length, n, list: on ? list.filter((p) => !q || (titleOf(p) + ' ' + itemName(p.base) + ' ' + traitWords(p)).toLowerCase().includes(q)) : [] };
}

export const orderOf = (st) => (st.group ? rareShown(st).list.map((p) => ({ id: rareKey(p.id) })).concat(st.shown) : st.shown);

export function copiesOf(free, p) {
  const l = Array.from(stackPieces(free).of.values()).find((x) => x.some((y) => y.id === p.id)) || [];
  return l.filter((x) => x.id !== p.id).concat(p);
}

export function pickedRares(st) {
  if (!st.group || !Array.from(st.sc.sel).some((k) => k.startsWith(RARE))) return { cells: 0, pieces: [] };
  const { of } = stackPieces(free(st)), cells = Array.from(of.values()).filter((l) => st.sc.sel.has(rareKey(l[0].id)));
  /* the piece a cell is named by goes last: a sale stopped half way leaves the rest of it picked */
  return { cells: cells.length, pieces: cells.flatMap((l) => l.slice(1).concat(l[0])) };
}

export function rarePlan(st) {
  const { pieces: all } = pickedRares(st), pieces = all.filter((p) => !p.locked), priced = pieces.filter((p) => p.sell !== null);
  const list = priced.slice(0, pieces.length ? piecesOf(st.cs).sellLeft : 0);
  return { list, total: list.reduce((n, p) => n + p.sell, 0), unpriced: pieces.length - priced.length, over: priced.length - list.length, locked: all.filter((p) => p.locked) };
}
/** What a press on Salvage Selected takes: the picked Rares that salvage, unlocked; none while a stack or a Signature is picked with them. */
export function salvagePlan(st) {
  const { pieces } = pickedRares(st);
  return selectedIds(st.sc, st.items).length || !pieces.length || !pieces.every((p) => salvages(st.cs, p)) ? [] : pieces.filter((p) => !p.locked).slice(0, MOST);
}
export const allLocked = (st, ids, pieces) => ids.every((id) => !!st.rules && st.rules.locked.has(id)) && pieces.every((p) => p.locked);

/** Lock or unlock the picked stacks and Rares that are not there yet. @returns {Promise<{ok: boolean, count?: number}>} */
export async function lockPicked(st, ids, pieces, on) {
  const stacks = ids.filter((id) => st.rules.locked.has(id) !== on), rares = pieces.filter((p) => p.locked !== on);
  if (!rares.length) return lockItems(st.account, st.cs, stacks, on);
  if (stacks.length) {
    const r = await lockItems(st.account, st.cs, stacks, on);
    if (!r.ok) return r;
  }
  return lockPieces(st.account, st.cs, rares.slice(0, PUT_MAX), on);
}

export function planStands(st, plan) {
  if (!plan || !plan.list.length) return true;
  if (plan.salvage) { const free2 = new Set(salvagePlan(st).map((p) => p.id)); return plan.list.length === free2.size && plan.list.every((p) => free2.has(p.id)); }
  const now = new Map(free(st).filter((p) => !p.locked).map((p) => [p.id, p.sell]));
  return plan.list.length <= piecesOf(st.cs).sellLeft && plan.list.every((p) => now.get(p.id) === p.sell);
}

/* a Signature or a Very Rare is never counted as a Rare: "2 Rares" sold a Signature for 27,154 gp unseen (playtest 2026-12-24) */
const KINDS = Object.freeze([['signature', 'bag.signatures_n'], ['hearthforged', 'bag.hearthforged_n'], ['very_rare', 'bag.very_rares_n'], ['rare', 'bag.rares_n']]);
const kindOf = (p) => (p.rarity === 'signature' || p.signature ? 'signature' : p.rarity === 'very_rare' || p.rarity === 'hearthforged' ? p.rarity : 'rare');

/** "3 stacks, 1 Signature, 5 Rares", the best first, or one piece by its name. */
export function pickWords(stacks, pieces) {
  if (!stacks && pieces.length === 1) return pieceName(pieces[0]);
  return [stacks ? t(stacks === 1 ? 'bag.stacks_one' : 'satchel.stacks', { n: stacks }) : '', ...KINDS.map(([k, key]) => { const count = pieces.filter((p) => kindOf(p) === k).length; return count ? t(key, { count }) : ''; })].filter(Boolean).join(', ');
}

async function putRares(st, part, chest) {
  if (chest) return (await chestVerbs()).putInChest(st.account, st.cs, chest, { pieces: part.map((p) => p.id) });
  return storePieces(st.account, st.cs, part, true);
}

/** Stacks first: they are refused whole when Storage is full, and then nothing has moved. Answers { ok, count, pieces }, the stacks and Rares that went
    in, with `stopped`, the refusal that ended it after something had; a refusal of the first ask is the answer. */
export async function putAway(st, ids, pieces, chest) {
  let count = 0;
  const put = [];
  if (ids.length) {
    const r = await moveStorageMany(st.account, st.cs, ids, 'deposit', chest);
    if (!r.ok || !pieces.length) return r;
    count = r.count;
  }
  for (let i = 0; i < pieces.length; i += PUT_MAX) {
    const part = pieces.slice(i, i + PUT_MAX);
    const r = await putRares(st, part, chest);
    if (!r.ok) return count || put.length ? { ok: true, count, pieces: put, stopped: r } : r;
    put.push(...part);
  }
  return { ok: true, count, pieces: put };
}

/** The line after a deposit with Rares in it: what moved, and why the rest didn't. */
export const putWords = (r, cs) => t('bag.put_away_all', { what: pickWords(r.count, r.pieces) }) + (r.stopped ? '. ' + refusalText(r.stopped, cs) : '');

/** `lines`: the stacks' sale. Answers { ok, paid } with `stopped`, the refusal that ended it after something was sold; a refusal of the first ask is the answer. */
export async function sellPicked(st, lines, rares, salvage = false) {
  if (salvage) { const got = yieldOf(st.cs, rares), r = await salvageRares(st.account, st.cs, rares); return r.ok ? { ok: true, said: gotWords(got, st.cs) } : r; }
  let paid = 0, sold = false;
  if (lines.length) {
    const r = await st.cs.edgeIntent('vendor_sell_many', { lines });
    if (!r || !r.ok || !rares.length) return r;
    paid = Number.isSafeInteger(r.paid) ? r.paid : 0; sold = true;
  }
  const r = await sellPieces(st.account, st.cs, rares);
  if (!r.ok) return sold ? { ok: true, paid, stopped: r } : r;
  return { ok: true, paid: rares.reduce((n, p) => n + p.sell, paid) };
}

/** The selection's size as the bar counts it: stacks and Rares' cells. */
export const pickCount = (st) => selectedIds(st.sc, st.items).length + pickedRares(st).cells;
