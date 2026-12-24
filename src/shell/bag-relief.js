// ════════════════════════════════════════════════════════════════════════
// src/shell/bag-relief.js — THE BAG'S MATERIALS TO STORAGE, AND ROOM IN A NEARLY FULL BAG, ON THE HUNT SUMMARY AND THE TASKS LIST.
//
// The live game, 2026-12-23: hunts had begun to end on a full bag, and none of 37 heroes had ever bought a bag space (3,000 gp for 20, their
// accounts holding 500,000 gp and more), nor knew that Storage takes the 30 to 44 hunting parts and materials each full bag held. Both presses
// stood in the Storage window, Expand under its Details. The card (./back-in-town.js townSteps) offers materials
// whenever a bag holds some (Tyler 2026-12-23: a faster way to deposit), and the space from the server's near-full line (session/item-sections.js bagRoomOf, 80 of 100):
//   materials   Storage's own "Deposit all materials" (storage-model.js materialsToStore), less every stack the loot plan speaks for: Sell and
//               Deposit have their own rows and Keep stays in the bag
//               With room left the row waits (`later`): Hunt again keeps the gold press
//   room        the bag's next rung at the server's price (hr_bag_expand_view), ONE `unlock_buy` a hero, asked once at its price like Bless.
//               Once bought it is Done on this card: a second rung is Storage's to sell
// Pure but for `reliefIntent`. Every count and price is the server's, and the server judges both presses.
// ════════════════════════════════════════════════════════════════════════
import { materialsToStore } from './storage-model.js';
import { itemName } from './widgets/bits.js';
import { gold, listWords, whole } from '../render/format.js';
import { t } from '../render/player-text.js';

/** The two rows' ids, in the card's order. */
export const RELIEF = Object.freeze(['materials', 'room']);

/**
 * The two rows for one hero, for townSteps' own `add` (a row with nothing to do has count 0).
 * @param {{ bag: {id:string,qty:number}[], rules: {locked:Set<string>, loot:object}|null, near: {used:number, cap:number, near:boolean}|null,
 *           bank?: {id:string}[]|null, depot?: {used:number, cap:number, reserved?:number}|null, grow?: {next: {offer:string, gold:number, adds:number}|null}|null,
 *           purse: number|null, did: Map<string,string> }} o
 */
export function reliefSteps(o) {
  const near = !!(o.near && o.near.near), at = near ? t('summary.room_used', { used: whole(o.near.used), cap: whole(o.near.cap) }) : '';
  const plans = o.rules ? o.rules.loot : {};
  /* never before the plans and the locks are read: a stack the player keeps in the bag is not known to be one until then */
  const ids = o.rules ? new Set(materialsToStore(o.bag.filter((r) => !plans[r.id]), o.bank || null, o.depot || null, o.rules.locked).ids) : new Set();
  const lines = o.bag.filter((r) => ids.has(r.id)).map((r) => ({ item: r.id, qty: r.qty }));
  const next = near && !o.did.has('room') && o.grow ? o.grow.next : null;
  const buys = !!next && Number.isSafeInteger(o.purse) && next.gold <= o.purse;
  return [
    { id: 'materials', count: lines.length, title: t('summary.mats_n', { count: lines.length }), words: lines.length ? t('summary.mats_words', { count: lines.length, names: listWords(lines.map((l) => itemName(l.item)), 3) }) : '',
      verb: t('controls.deposit'), icon: lines.length ? lines[0].item : null, lines, later: !near },
    { id: 'room', count: buys ? 1 : 0, title: buys ? t('summary.room_one', { n: whole(next.adds), price: gold(next.gold) }) : '', words: buys ? at : '',
      verb: t('controls.expand'), icon: null, glyph: 'navInventory', cost: buys ? next.gold : 0, adds: buys ? next.adds : 0, offer: buys ? next.offer : null,
      used: buys ? o.near.used : 0, cap: buys ? o.near.cap : 0, purse: o.purse },
  ];
}

/** THE ACCOUNT'S ONE PURSE PAYS FOR EVERY BAG on a folded row: the heroes (`open`, each { step }) it covers, in the card's order. Pure. */
export function covered(open) {
  let left = open.length ? open[0].step.purse : 0;
  return open.filter((p) => { if (p.step.cost > left) return false; left -= p.step.cost; return true; });
}

/** A folded `room` row's title, words and price. Pure. */
export function roomRow(open) {
  const cost = open.reduce((n, p) => n + p.step.cost, 0);
  return { cost, title: open.length > 1 ? t('summary.room_all', { count: open.length, n: whole(open[0].step.adds), price: gold(cost) }) : open[0].step.title,
    words: open.map((p) => t('summary.room_crew', { name: p.name, used: whole(p.step.used), cap: whole(p.step.cap) })).join(' · ') };
}

/** One hero's own buy: ONE unlock_buy naming the server's offer and the gold shown (another price refuses). `room` the spaces it added. */
export async function reliefIntent(h, step) {
  const r = await h.edgeIntent('unlock_buy', { offer: step.offer, shown: step.cost });
  return Object.assign({ room: r && r.ok ? step.adds : 0 }, r || { ok: false, error: 'network' });
}
