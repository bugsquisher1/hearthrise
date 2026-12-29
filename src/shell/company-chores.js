// ════════════════════════════════════════════════════════════════════════
// src/shell/company-chores.js — THE END CARD'S CHORES FOR THE WHOLE COMPANY, AND WHAT RARES THE HUNT FOUND.
//
// QA pass 18 P1-1 (lane/bag-full-party, 2026-12-05): with personal loot every hero's bag fills from its own drops, the end card offered only
// the viewed hero's Equip and Sell junk, and a recruit's bag filled unseen in about five days, then (under All come home) ended the four's
// day. The card's Back in town rows (./back-in-town.js townSteps, one hero's) now fold in every other hero of the account home from the same
// party: one Equip, one Sell, one Always sell and one Deposit row for the company, each pressed once, each hero's own intent under it.
// QA pass 18 P2-5: a Trait piece dropped silently, one icon in the bag. The card names every Rare the hunt found, and what its Traits do.
//
//   crewOf(peers, cs)        the account's other heroes home from cs's party (open, seated in it, no hunt open), slot order
//   companyRows(heroes, townFor)  the card's rows: each hero's own (`townFor(hero, spent)`), folded by companyTown
//   companyTown(list)        one hero's rows with the crew's folded in: [{ slot, name, town }] -> { steps, primary }; pure
//   companyPress(ctx, cs, sc, repaint, s, leftOf)  a folded row's press: each hero's own intent for its own step, one after another
//   sellOut(send, leftOf, first)  one Sell press: sale after sale of what it named until it is gone (SALES_PER_PRESS at most)
//   raresOf(peers, cs, cur, newest)  the Rares the card tells: this hero's from its session, and on the newest card the crew's from theirs
// Display and presses only: every count, value and piece is the server's (the envelopes' sections); the server judges every intent.
// ════════════════════════════════════════════════════════════════════════
import { partyMembershipOf } from '../session/party-sections.js';
import { huntOf } from '../session/hunt-sections.js';
import { nameOf } from '../session/item-sections.js';
import { piecesFoundIn } from '../session/piece-sections.js';
import { RELIEF, covered, roomRow, reliefIntent } from './bag-relief.js';
export { RELIEF };
import { SALES_PER_PRESS, alwaysSell, depositPlanned } from './back-in-town.js';
import { runIntent } from './intent-words.js';
import { wearPlan } from './widgets/upgrade-line.js';
import { gold, whole, listWords } from '../render/format.js';
import { itemName } from './widgets/bits.js';
import { t } from '../render/player-text.js';
import { outHunting } from './training-words.js';
import { lateImport } from '../utils/late-import.js';

const ACROSS_URL = new URL('./equip-across.js', import.meta.url).href + new URL(import.meta.url).search;

/* The rows every hero of the company does in one press: each hero's own step, the counts and values summed. */
const FOLD = Object.freeze(['equip', 'choose', 'sell', 'spare', 'always', 'deposit', ...RELIEF]);
/* ...and the unit each hero's count is said in (qa-late-1211 c: "Hollis 18" beside a Level column read as a Level): Equip puts on pieces,
   Sell and Deposit move stacks, Always sell plans items */
const CREW_UNIT = Object.freeze({ equip: 'summary.crew_pieces', choose: 'summary.crew_pieces', sell: 'summary.crew_stacks', spare: 'summary.crew_pieces', always: 'summary.crew_items', deposit: 'summary.crew_stacks', materials: 'summary.crew_stacks' });
/* ...each hero's count kept whole on its line (a wrap never parts "Mirela" from "6 pieces"), the house's dot between them (format.js sepHtml) */
const NBSP = ' ';

/** THE ACCOUNT'S OTHER HEROES HOME FROM `cs`'S PARTY: open heroes (`peers`, the account's sessions) seated in the same party and not out
    hunting, in slot order; [] for a hero in no party. Pure over the sections. */
export function crewOf(peers, cs) {
  const p = partyMembershipOf(cs);
  if (!p || !Array.isArray(peers)) return [];
  return peers.filter((o) => o && o !== cs && (partyMembershipOf(o) || {}).id === p.id && !outHunting(o)).sort((a, b) => a.slot - b.slot);
}

/** The card's rows for `heroes` (the viewed one first). THE STORE'S DAY FOR TOWN GOODS IS THE ACCOUNT'S (1288-store-day-budget.sql), so each
    hero's Sell is planned on what the Sells before it leave: `townFor(hero, spent)` is its townSteps answer with `spent` gold of the day gone. */
export function companyRows(heroes, townFor) {
  let spent = 0;
  return companyTown(heroes.map((h) => {
    const town = townFor(h, spent);
    spent += (town.steps.find((s) => s.id === 'sell' && !s.done) || {}).storeGold || 0;
    return { slot: h.slot, name: nameOf(h) || '', town };
  }));
}

/**
 * ONE ROW A CHORE FOR THE COMPANY: `list` is [{ slot, name, town }] (each hero's townSteps answer), the viewed hero first. Equip, Sell,
 * Always sell and Deposit fold every hero's open step into one row: its count and value summed, its words naming each hero with its count,
 * `per` the heroes and their own step for the press. A row only one other hero has keeps that hero's words, named. Every other row is the
 * viewed hero's own. The gold press is the first open row, as townSteps picks it; the viewed hero's onward press (Recruit your party, a
 * ground outgrown) still leads. Pure.
 * @param {{slot:number, name:string, town:{steps:any[], primary:string}}[]} list
 */
export function companyTown(list) {
  const own = list[0].town;
  if (list.length < 2) return own;
  const out = [];
  for (const id of FOLD) {
    const per = list.map((h) => ({ slot: h.slot, name: h.name, step: h.town.steps.find((s) => s.id === id) })).filter((p) => p.step);
    if (!per.length) continue;
    const open = per.filter((p) => !p.step.done);
    if (!open.length) { out.push(Object.assign({}, (per.find((p) => p.slot === list[0].slot) || per[0]).step)); continue; }
    out.push(foldStep(id, id === 'room' ? covered(open) : open, list[0].slot));
  }
  for (const s of own.steps) if (!FOLD.includes(s.id)) out.push(s);
  if (own.primary === 'party' || own.primary === 'ground') return { steps: out, primary: own.primary };
  const first = out.find((s) => !s.done && !s.later && s.id !== 'buy' && s.id !== 'room' && s.id !== 'ground' && s.id !== 'choose');
  return { steps: out, primary: first ? first.id : 'again' };
}

/* One folded row from the heroes with something to do (`open`, each { slot, name, step }); `me` the viewed hero's slot. */
function foldStep(id, open, me) {
  const count = open.reduce((n, p) => n + p.step.count, 0), worth = open.reduce((n, p) => n + (Number(p.step.gold) || 0), 0);
  const solo = open.length === 1, per = open.map((p) => ({ slot: p.slot, name: p.name, step: p.step }));
  if (id === 'room') return Object.assign({}, open[0].step, solo && open[0].slot === me ? {} : roomRow(open), { count, done: false, per });
  /* SELL SPARE GEAR SAYS WHAT IT SELLS (playtest 2026-12-20: "Sell 13 spare pieces" named none): the pieces first, a few and how many more */
  const pieces = id === 'spare' ? open.flatMap((p) => (p.step.lines || []).map((l) => itemName(l.item))) : [], what = pieces.length ? [t('summary.spare_words', { names: listWords(pieces, 4) })] : [];
  const words = solo ? (open[0].slot === me ? open[0].step.words : t('summary.crew_row', { name: open[0].name, words: open[0].step.words }))
    : what.concat(open.map((p) => t(CREW_UNIT[id], { name: p.name, count: p.step.count, n: whole(p.step.count) }).replace(/ /g, NBSP)))
      .concat(open.map((p) => p.step.day).find(Boolean) || []).join(NBSP + '· ');
  const title = id === 'equip' ? t('summary.equip_n', { count })
    : id === 'choose' ? t('summary.choose_n', { count })
    : id === 'materials' ? t('summary.mats_n', { count })
    : id === 'spare' ? t('summary.spare_n', { count, total: gold(worth) })
    : id === 'sell' ? (open.every((p) => p.step.junk) ? t('summary.sell_junk', { total: gold(worth) }) : t('summary.sell_n', { count, total: gold(worth) }))
      : id === 'deposit' ? t(worth > 0 ? 'summary.deposit_worth' : 'summary.deposit_n', worth > 0 ? { count, worth: gold(worth) } : { count })
        : open[0].step.title;
  /* `pieces`: every hero's, for the sale's question and its tip (../back-in-town.js spareWords) */
  return Object.assign({}, open[0].step, { count, title, words, later: open.every((p) => p.step.later), pieces: id === 'spare' ? open.flatMap((p) => p.step.pieces || []) : undefined, gold: worth, done: false, per });
}

/** The hero whose bag a folded Choose row opens: the viewed one when it has a pick (listed first), else the first that does; null on an
    unfolded row or for the viewed hero (Tyler 2026-12-20: Pellow's platebody, another hero's bag). Pure. */
export function bagHeroOf(s, me) {
  const at = s && s.id === 'choose' && Array.isArray(s.per) && s.per.length ? s.per[0].slot : me;
  return at === me ? null : at;
}

/* A CHOICE OPENS ON ITS PIECES (?ui=iron, the Tasks list; hunting review 2026-12-23 H39: nothing named it, and a 6 px dot on the weapon was the only sign):
   the worn slot it is about, asked by the press and taken by the next Inventory drawn, on the hero whose bag it opens (another hero's opens a moment later). */
let askedSlot = null;
export const takeAskedSlot = () => { const s = askedSlot; askedSlot = null; return s; };
/** Open the Choose row `s` of the hero on screen, or of the hero at `at` (bagHeroOf). */
export function openChoice(ctx, s, at) {
  const row = Array.isArray(s.per) && s.per.length ? s.per[0].step : s;
  askedSlot = (row.place && row.place.slot) || null;
  if (at !== null) { if (ctx.goTo) ctx.goTo(at, 'inventory'); return; }
  if (ctx.wm.goTo('inventory', {}) && typeof ctx.refresh === 'function') ctx.refresh('inventory');
}

/* ONE SALE TAKES 1,000 OF A STACK (bag-model.js sellQty; QA pass 11 F8: "Sell junk for 7,209" left another 345), so one press sells on, one
   vendor_sell_many at a time on the bag the server answered, only what the press named, until none of it is left or a sale is refused.
   `send(lines)` one sale, `leftOf()` the lines still to sell. Pure over the two. */
export async function sellOut(send, leftOf, first) {
  const named = new Set(first.map((l) => l.item));
  let lines = first, paid = 0, r = null;
  for (let i = 0; i < SALES_PER_PRESS && lines.length; i++) {
    const a = await send(lines);
    if (!a || !a.ok) return r ? Object.assign({}, r, { paid }) : a;
    r = a;
    paid += Number.isSafeInteger(a.paid) ? a.paid : 0;
    lines = (leftOf() || []).filter((l) => named.has(l.item));
  }
  return r ? Object.assign({}, r, Number.isSafeInteger(r.paid) ? { paid } : {}) : { ok: false, error: 'nothing_to_sell' };
}

/**
 * A FOLDED ROW'S PRESS: each hero of the row (`s.per`) runs the existing intent for its own step on its own session, one hero after another:
 * Equip its `equip` and then what lies in another hero's bag or in Storage (equip-across.js; review 2026-12-29: Equip read Done over "Upgrade for Bren"), Sell and Sell spare gear its sale (sellOut on that hero's bag as the server answers it: `leftOf(hero, id)` the lines its own row still holds),
 * Always sell its plans, Deposit and Deposit materials its stacks, Expand its bag's next rung (bag-relief.js). The first refusal stops the round and is the answer (what went before it stands, and the rows
 * re-read the bags); else the answer sums what the server said it did. `fresh`: each hero's sold junk with no plan, by slot (its own next
 * "Always sell these"). The window's scratch `sc` carries the press (runIntent).
 * @returns {Promise<any>}
 */
export async function companyPress(ctx, cs, sc, repaint, s, leftOf) {
  const heroAt = (slot) => (slot === cs.slot ? cs : ctx.peers().find((o) => o.slot === slot) || null);
  const per = s.per.map((p) => ({ h: heroAt(p.slot), step: p.step })).filter((p) => p.h);
  const busy = { equip: t('summary.equipping'), sell: t('summary.selling'), spare: t('summary.selling'), always: t('summary.always_busy'), deposit: t('summary.depositing'), materials: t('summary.depositing'), room: t('bag.store_expanding') }[s.id];
  const fresh = {};
  /* every hero's intent runs inside the one runIntent, whose words say the first refusal (say-why SW-1) */
  const r = await runIntent(sc, repaint, async () => { const sum = { ok: true, paid: 0, moved: 0, set: 0, worn: 0, room: 0 };
    for (const { h, step } of per) { const a = await heroIntent(ctx, s.id, h, step, leftOf);
      if (!a || !(a.ok || a.moved > 0)) return a || { ok: false, error: 'network' };
      sum.paid += Number.isSafeInteger(a.paid) ? a.paid : 0;
      sum.moved += Number.isSafeInteger(a.moved) ? a.moved : 0;
      sum.set += Number.isSafeInteger(a.set) ? a.set : 0;
      sum.room += Number.isSafeInteger(a.room) ? a.room : 0;
      sum.worn += s.id === 'equip' ? step.count : 0;
      if (s.id === 'sell' && Array.isArray(step.fresh) && step.fresh.length) fresh[h.slot] = step.fresh.slice();
    }
    if (s.id === 'equip') { const x = await lateImport(ACROSS_URL).then((m) => m.equipAcross(ctx), () => null); sum.worn += x ? x.on : 0; }   // what it could not hand over stays marked in the list
    return sum;
  }, busy, (a) => (s.id === 'equip' ? t('summary.equipped', { count: a.worn }) : s.id === 'sell' || s.id === 'spare' ? t('summary.sold', { gold: gold(a.paid) })
    : s.id === 'always' ? t('summary.always_done', { count: a.set }) : s.id === 'room' ? t('summary.room_done', { count: a.room }) : t('summary.deposited', { count: a.moved })), cs);
  return Object.assign({}, r, { fresh });
}

/* ONE HERO'S OWN INTENT for its own step of a folded row, its answer handed up to companyPress's runIntent. */
function heroIntent(ctx, id, h, step, leftOf) {
  if (id === 'equip') return wearPlan(ctx.account, h, step.ops, step.wear);
  if (id === 'sell' || id === 'spare') return sellOut((ls) => h.edgeIntent('vendor_sell_many', { lines: ls }), () => leftOf(h, id), step.lines);
  if (id === 'always') return alwaysSell(h, step.items || []);
  if (id === 'room') return reliefIntent(h, step);
  /* Storage has one room for them all: what this hero's row holds now, after the heroes before it */
  if (id === 'materials') return depositPlanned(ctx.account, h, leftOf(h, id) || step.lines);
  return depositPlanned(ctx.account, h, step.lines);
}

/**
 * THE RARES THE CARD TELLS (QA pass 18 P2-5): this hero's pieces from the card's session (`cur.id`), and on the newest card (`newest`) every
 * Rare the crew found in its own hunt on the same ground, which ended (a party's heroes each hold a session of their own). [{ p, by }], `by`
 * the finder's name, '' for this hero. Pure over the sections.
 */
export function raresOf(peers, cs, cur, newest) {
  const own = piecesFoundIn(cs, cur.id).map((p) => ({ p, by: '' }));
  if (!newest) return own;
  return own.concat(crewOf(peers, cs).flatMap((o) => {
    const h = huntOf(o);
    return h && h.ended && h.huntId === cur.hunt && h.sessionId ? piecesFoundIn(o, h.sessionId).map((p) => ({ p, by: nameOf(o) || '' })) : [];
  }));
}
