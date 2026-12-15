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
//   companyTown(list)        one hero's rows with the crew's folded in: [{ slot, name, town }] -> { steps, primary }; pure
//   companyPress(ctx, cs, sc, repaint, s, leftOf)  a folded row's press: each hero's own intent for its own step, one after another
//   pickPress(ctx, cs, sc, repaint, s, key)  a Choose row's piece: ONE `equip` on the hero whose tie it is
//   sellOut(send, leftOf, first)  one Sell press: sale after sale of what it named until it is gone (SALES_PER_PRESS at most)
//   raresOf(peers, cs, cur, newest)  the Rares the card tells: this hero's from its session, and on the newest card the crew's from theirs
// Display and presses only: every count, value and piece is the server's (the envelopes' sections); the server judges every intent.
// ════════════════════════════════════════════════════════════════════════
import { partyMembershipOf } from '../session/party-sections.js';
import { huntOf } from '../session/hunt-sections.js';
import { nameOf } from '../session/item-sections.js';
import { piecesFoundIn } from '../session/piece-sections.js';
import { SALES_PER_PRESS, POINTS, alwaysSell, depositPlanned } from './back-in-town.js';
import { runIntent } from './intent-words.js';
import { wearPlan } from './widgets/upgrade-line.js';
import { gold, whole } from '../render/format.js';
import { t } from '../render/player-text.js';

/* The rows every hero of the company does in one press: each hero's own step, the counts and values summed. */
const FOLD = Object.freeze(['equip', 'choose', 'compare', 'sell', 'spare', 'always', 'deposit']);
/* ...and the unit each hero's count is said in (qa-late-1211 c: "Hollis 18" beside a Level column read as a Level): Equip puts on pieces,
   Sell and Deposit move stacks, Always sell plans items */
const CREW_UNIT = Object.freeze({ equip: 'summary.crew_pieces', choose: 'summary.crew_pieces', compare: 'summary.crew_pieces', sell: 'summary.crew_stacks', spare: 'summary.crew_stacks',
  always: 'summary.crew_items', deposit: 'summary.crew_stacks' });
/* ...each hero's count kept whole on its line (a wrap never parts "Mirela" from "6 pieces"), the house's dot between them (format.js sepHtml) */
const NBSP = ' ';

/** THE ACCOUNT'S OTHER HEROES HOME FROM `cs`'S PARTY: open heroes (`peers`, the account's sessions) seated in the same party, with no hunt
    open, in slot order; [] for a hero in no party. Pure over the sections. */
export function crewOf(peers, cs) {
  const p = partyMembershipOf(cs);
  if (!p || !Array.isArray(peers)) return [];
  return peers.filter((o) => o && o !== cs && (partyMembershipOf(o) || {}).id === p.id && !(huntOf(o) && !huntOf(o).ended)).sort((a, b) => a.slot - b.slot);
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
    out.push(foldStep(id, open, list[0].slot));
  }
  for (const s of own.steps) if (!FOLD.includes(s.id)) out.push(s);
  if (own.primary === 'party' || own.primary === 'ground') return { steps: out, primary: own.primary };
  const first = out.find((s) => !s.done && !POINTS.has(s.id));
  return { steps: out, primary: first ? first.id : 'again' };
}

/* One folded row from the heroes with something to do (`open`, each { slot, name, step }); `me` the viewed hero's slot. */
function foldStep(id, open, me) {
  const count = open.reduce((n, p) => n + p.step.count, 0), worth = open.reduce((n, p) => n + (Number(p.step.gold) || 0), 0);
  const solo = open.length === 1;
  /* A CHOOSE ROW'S PRESSES (back-in-town.js `opts`, one a piece): the first hero's tie that has them, each press naming that hero (`hero`); the
     words name that tie first, then the other heroes' counts */
  const pick = id === 'choose' ? open.find((p) => Array.isArray(p.step.opts) && p.step.opts.length) || null : null;
  const own = (p) => (p.slot === me && solo ? p.step.words : t('summary.crew_one', { name: p.name, words: p.step.words }));
  const words = solo ? own(open[0])
    : (pick ? [own(pick)] : []).concat(open.filter((p) => p !== pick).map((p) => t(CREW_UNIT[id], { name: p.name, count: p.step.count, n: whole(p.step.count) }).replace(/ /g, NBSP))).join(NBSP + '· ');
  const title = id === 'equip' ? t('summary.equip_n', { count })
    : id === 'choose' ? t('summary.choose_n', { count })
    : id === 'compare' ? t('summary.compare_n', { count })
    : id === 'spare' ? t('summary.spare_n', { count, total: gold(worth) })
    : id === 'sell' ? (open.every((p) => p.step.junk) ? t('summary.sell_junk', { total: gold(worth) }) : t('summary.sell_n', { count, total: gold(worth) }))
      : id === 'deposit' ? t(worth > 0 ? 'summary.deposit_worth' : 'summary.deposit_n', worth > 0 ? { count, worth: gold(worth) } : { count })
        : open[0].step.title;
  return Object.assign({}, open[0].step, { count, title, words, gold: worth, done: false, per: open.map((p) => ({ slot: p.slot, name: p.name, step: p.step })) },
    id === 'choose' ? { opts: pick ? pick.step.opts.map((o) => Object.assign({}, o, { hero: pick.slot })) : [], icon: pick ? pick.step.icon : open[0].step.icon } : {});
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
 * Equip its `equip`, Sell and Sell spare gear its sale (sellOut on that hero's bag as the server answers it: `leftOf(hero, id)` the lines its own row still holds),
 * Always sell its plans, Deposit its stacks. The first refusal stops the round and is the answer (what went before it stands, and the rows
 * re-read the bags); else the answer sums what the server said it did. `fresh`: each hero's sold junk with no plan, by slot (its own next
 * "Always sell these"). The window's scratch `sc` carries the press (runIntent).
 * @returns {Promise<any>}
 */
export async function companyPress(ctx, cs, sc, repaint, s, leftOf) {
  const heroAt = (slot) => (slot === cs.slot ? cs : ctx.peers().find((o) => o.slot === slot) || null);
  const per = s.per.map((p) => ({ h: heroAt(p.slot), step: p.step })).filter((p) => p.h);
  const busy = { equip: t('summary.equipping'), sell: t('summary.selling'), spare: t('summary.selling'), always: t('summary.always_busy'), deposit: t('summary.depositing') }[s.id];
  const fresh = {};
  /* every hero's intent runs inside the one runIntent, whose words say the first refusal (say-why SW-1) */
  const r = await runIntent(sc, repaint, async () => { const sum = { ok: true, paid: 0, moved: 0, set: 0, worn: 0 };
    for (const { h, step } of per) { const a = await heroIntent(ctx, s.id, h, step, leftOf);
      if (!a || !(a.ok || a.moved > 0)) return a || { ok: false, error: 'network' };
      sum.paid += Number.isSafeInteger(a.paid) ? a.paid : 0;
      sum.moved += Number.isSafeInteger(a.moved) ? a.moved : 0;
      sum.set += Number.isSafeInteger(a.set) ? a.set : 0;
      sum.worn += s.id === 'equip' ? step.count : 0;
      if (s.id === 'sell' && Array.isArray(step.fresh) && step.fresh.length) fresh[h.slot] = step.fresh.slice();
    }
    return sum;
  }, busy, (a) => (s.id === 'equip' ? t('summary.equipped', { count: a.worn }) : s.id === 'sell' || s.id === 'spare' ? t('summary.sold', { gold: gold(a.paid) })
    : s.id === 'always' ? t('summary.always_done', { count: a.set }) : t('summary.deposited', { count: a.moved })), cs);
  return Object.assign({}, r, { fresh });
}

/**
 * ONE PIECE OF A TIE PUT ON (a Choose row's press, back-in-town.js `opts`; live playthrough 2026-12-15 #2): `key` names the hero, the slot and the
 * piece as the row drew it; only a press the row still offers goes, as ONE `equip` on that hero (wearPlan), the first refusal its words.
 * @returns {Promise<any>}
 */
export function pickPress(ctx, cs, sc, repaint, s, key) {
  const o = (s.opts || []).find((x) => x.hero + ':' + x.equip + ':' + x.id === key);
  const h = !o ? null : o.hero === undefined || o.hero === cs.slot ? cs : ctx.peers().find((p) => p.slot === o.hero) || null;
  if (!h) return Promise.resolve(null);
  return runIntent(sc, repaint, () => wearPlan(ctx.account, h, { [o.equip]: o.id }, []), t('summary.equipping'), () => t('summary.equipped', { count: 1 }), cs);
}

/* ONE HERO'S OWN INTENT for its own step of a folded row, its answer handed up to companyPress's runIntent. */
function heroIntent(ctx, id, h, step, leftOf) {
  if (id === 'equip') return wearPlan(ctx.account, h, step.ops, step.wear);
  if (id === 'sell' || id === 'spare') return sellOut((ls) => h.edgeIntent('vendor_sell_many', { lines: ls }), () => leftOf(h, id), step.lines);
  if (id === 'always') return alwaysSell(h, step.items || []);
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
