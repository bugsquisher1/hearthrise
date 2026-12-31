// ════════════════════════════════════════════════════════════════════════
// src/shell/time-offer-card.js — THE BLOCK RULE'S ONE OFFER, AS A COACH CARD (designer, lane/designer-text-1126; 12-targets section 9.3).
//
// When the company's purse first holds 3 days of its pay, the server puts `time_blocks.offer` in the envelope (1071-work-blocks.sql
// hr_time_offer_of; src/session/time-sections.js timeOfferOf). The coach shows ONE card in the coach's own box (src/shell/launcher-
// coach.js pointerFor draws it before any tip): "Your purse is filling up", then [Open Services] [Not now]. THE CARD NEVER SETS A SPENDING
// RULE (new-player playthrough 2026-12-18: one press on "Up to 1 a day" bought every hero a block daily, 219,664 gp the next day): its press
// opens the place the rule is set (the Shop's Services, "Blocks to buy daily"; the works card: the House, "Save for the next work"). Either
// press sends ONE hr_time_offer_answer of 0 naming the card's kind (src/session/time-intents.js answerTimeOffer; 1102-hall-works-plan.sql),
// so a stale card never answers the one that replaced it, and 0 sets no rule. The works card is answered once. The block card comes back, reading as it did, when the server offers
// it again (12-targets 26.5 SG-2, 1174-block-card-again.sql: an answer under the top choice, 7 server days on, the purse doubled); the card
// shows whatever the envelope offers, so nothing here decides that.
//
// EVERY STATE IS THE SERVER'S. The card shows only while the envelope carries the offer, its choices are the server's, and it goes when
// the answer's envelope (rule 11) no longer carries it, never on the press. While the answer is in flight every button is off. A refusal
// says why and the buttons come back (a refused answer re-reads the hero first, so an offer already answered elsewhere just goes).
// The card is a DECISION, not a tip: it shows with tips off too, and it has no Got it (Not now is its way out). Only the hunting offer
// has words (the one 9.3 designs) and the hall's works (9.5: Open House or Not now, the next work's price from the server's
// `hall_works` quote): an offer of another kind shows nothing. Display only: the answer is the server's.
// ════════════════════════════════════════════════════════════════════════
import { escapeHtml as esc } from '../utils/dom.js';
import { timeOfferOf } from '../session/time-sections.js';
import { huntBlockOf, goldOf } from '../session/item-sections.js';
import { homeOf } from '../session/home-sections.js';
import { huntOf, staminaOf, serverNowOf } from '../session/hunt-sections.js';
import { townFree, workDayAt } from '../session/trade-sections.js';
import { nextWorkPrice, worksOpen } from './windows/house-works.js';
import { answerTimeOffer } from '../session/time-intents.js';
import { hoursWords, gold, shortTime } from '../render/format.js';
import { runIntent } from './intent-words.js';
import { targetOf } from './goto.js';
import { t } from '../render/player-text.js';
import { uiIron } from '../render/ui-skin.js';

/** The card's id on screen (data-tutorial): never a tutorial card's. */
export const OFFER_CARD = 'time_offer';

/* The press in flight and what the last answer said, per character (display scratch: the offer itself is the server's). */
const SCRATCH = new WeakMap();
/* ?ui=iron says it in the words of Services and the House (coach.io_*); off, the live card's own */
const inIron = () => uiIron(globalThis.document);
const scratchOf = (cs) => { let s = SCRATCH.get(cs); if (!s) { s = { pending: false, msg: '' }; SCRATCH.set(cs, s); } return s; };
/* A NEW CARD TAKES NO PRESS AT ONCE (HANDOFFS 2026-11-30 sw4): the works card replaces the block card in the same place when the answer
   lands, so a fast double press on "Up to 1 a day" would answer the works card with its second click. For SWAP_GUARD_MS after an answer
   lands, a press on a card of ANOTHER kind is dropped (nothing sent). Display timing only: the answer is the server's. */
const SWAP_GUARD_MS = 700;

/** The offer the card answers, or null: the server's offer while the envelope carries it. Never in a hunt, where it lay on the fight and its
    windows wait for town (audit 2026-12-18): the envelope still carries it at the gate. The hunting card waits for a hero who has less
    Stamina than the block it sells (outside audit 2026-12-25: "+2h per Hero, 236,140 gp" the first morning, every hero at a full 12h). */
export function offerShown(cs) {
  const h = cs ? huntOf(cs) : null, o = cs && !(h && !h.ended) ? timeOfferOf(cs) : null;
  if (!o || (o.kind !== 'hunt' && o.kind !== 'works')) return null;
  const left = o.kind === 'hunt' ? staminaOf(cs) : null, block = o.kind === 'hunt' ? huntBlockOf(cs) : null;
  return left && block && left.shownMs >= block.blockMs ? null : o;
}

/* a hero with less Stamina than this is out of it; with less Work Time than this it has no job worth the walk */
const OUT_MS = 15 * 60000, WORK_MS = 30 * 60000;

/** WORK COMES BEFORE THE PURSE (third party audit 67: two new parties ran out of Stamina the morning after sign-up, and the one tip was
    "238,032 gp" with 10h of free Work Time unsaid on all four heroes). While the hero of the hunting offer stands free in town with Work Time
    left, the card says so and opens Work; the extra time is its second sentence, and its own card once a job runs. { leftMs, out }, or null. */
export function workFirst(cs, o) {
  if (!o || o.kind !== 'hunt' || !townFree(cs)) return null;
  const st = staminaOf(cs), srv = serverNowOf(cs), day = workDayAt(cs, Number.isFinite(srv) ? srv : Date.now());
  return st && day && day.leftMs >= WORK_MS ? { leftMs: day.leftMs, out: st.shownMs < OUT_MS } : null;
}

/** THE GOLD'S FIRST ANSWER (critic 2026-12-13 C1-F26: "+2 h for 222,304 gp · Your purse is filling up" while the House sat unbought): the
    hunting card's sentence names the House deed the purse covers (gold alone, its tier reached) or, the works open, the next work it covers,
    so the block is never pushed as what the gold is for. Words only: every price and gate is the server's section. Null for none. Pure over cs. */
export function goldFirstWords(cs) {
  const purse = goldOf(cs), home = homeOf(cs);
  if (!Number.isSafeInteger(purse)) return null;
  const deed = home ? home.tiers.find((x) => !x.owned) : null;
  if (deed && deed.need <= home.tier && !deed.items.length && deed.gold <= purse) return inIron() ? t('coach.io_goal', { name: deed.name, price: gold(deed.gold) }) : t('coach.offer_goal', { name: deed.name });
  const wp = worksOpen(cs) ? nextWorkPrice(cs) : null;
  /* a House step that also asks for materials is still the next one: a dearer Hall Work was named over it (town review T137) */
  if (inIron() && deed && deed.need <= home.tier && deed.gold <= purse && wp && deed.gold <= wp) return t('coach.io_goal', { name: deed.name, price: gold(deed.gold) });
  return wp && wp <= purse ? (inIron() ? t('coach.io_goal_work', { price: gold(wp) }) : t('coach.offer_goal_work')) : null;
}

/** The card's markup in the coach's own box (.hs-pointer), or '' when the server offers nothing. Buttons off while an answer is out. */
export function offerCardHtml(cs) {
  const o = offerShown(cs);
  if (!o) return '';
  const sc = scratchOf(cs);
  const off = sc.pending ? ' disabled' : '';
  const works = o.kind === 'works', iron = inIron();
  const q = works ? null : huntBlockOf(cs);
  const wp = works ? nextWorkPrice(cs) : null;
  const priced = !!q && q.available && !!q.price, said = q ? { hours: hoursWords(q.blockMs), price: gold(q.price) } : null;
  const block = said ? (iron ? t(!priced ? 'coach.io_time_each' : q.party ? 'coach.io_time_party' : 'coach.io_time', said) : t(priced ? 'coach.offer_block_price' : 'coach.offer_block', said))
    : wp ? t(iron ? 'coach.io_works_price' : 'coach.offer_works_price', { price: gold(wp) }) : '';
  const work = workFirst(cs, o);
  const title = t(works ? 'coach.offer_works_title' : !work ? 'coach.offer_title' : work.out ? 'coach.stamina_out_title' : 'coach.stamina_low_title');
  const sub = work ? t('coach.pg_work_time_t') + ': ' + shortTime(work.leftMs) : block;
  /* THE PRICE IS NEVER A SCROLL AWAY (fast-forward QA 2026-12-11, 750x342 under the hunt bar: the block's price line sat in the words'
     46 px scroll box, under the offer's sentence): it stands under the title, outside the box that scrolls (shell.css .hs-coach-price). */
  return '<p class="hs-pointer is-offer" role="note" data-tutorial="' + OFFER_CARD + '" data-coach="' + OFFER_CARD + (sc.pending ? ':wait' : work ? ':work' : '') + '">'
    + '<b class="hs-coach-title">' + esc(title) + '</b> ' + (sub ? '<small class="hs-coach-sub hs-coach-price">' + esc(sub) + '</small>' : '')
    + '<span class="hs-coach-text">' + esc(works ? t(iron ? 'coach.io_works' : 'coach.offer_works') : work ? t('coach.stamina_out') + ' ' + t('coach.offer') : goldFirstWords(cs) || t('coach.offer'))
    + (works || work || iron ? '' : '<small class="hs-coach-sub">' + esc(t('coach.offer_later')) + '</small>')
    + (sc.msg ? '<small class="hs-coach-sub hs-coach-say" role="status">' + esc(sc.msg) + '</small>' : '') + '</span>'
    + '<span class="hs-coach-foot hs-coach-answers" role="group" aria-label="' + esc(title) + '">'
    + '<button type="button" class="hs-coach-got" data-hs-act="time-offer" ' + (work ? 'data-work' : 'data-go') + '="1"' + off + '>' + esc(t(works ? 'coach.offer_works_open' : work ? 'coach.open_work' : 'coach.offer_open')) + '</button>'
    + '<button type="button" class="hs-coach-off" data-hs-act="time-offer"' + off + '>' + esc(t('coach.offer_not_now')) + '</button>'
    + '</span></p>';
}

/* Every copy of the card on the page follows the scratch at once (the icon row and the hunt bar redraw it from the same string on
   their next paint; the answer's envelope repaints them anyway). */
function repaintCards(doc, cs) {
  if (!doc) return;
  for (const p of doc.querySelectorAll('.hs-pointer[data-tutorial="' + OFFER_CARD + '"]')) {
    const html = offerCardHtml(cs);
    if (html) p.outerHTML = html; else p.remove();
  }
}

/**
 * The card's one answer, 0 (no rule): ONE hr_time_offer_answer while none is out, the card's buttons off until it lands. `go`: the window
 * the rule is set in opens first. Resolves with the answer; a press the card cannot take resolves { ok: false }, opens and sends nothing.
 * @returns {Promise<{ ok: boolean, error?: string }>}
 */
export function answerOffer(ctx, go = false, doc = null) {
  const cs = ctx.character, o = offerShown(cs);
  if (!o) return Promise.resolve({ ok: false, error: 'bad_intent' });
  const sc = scratchOf(cs);
  if (sc.pending) return Promise.resolve({ ok: false, error: 'busy' });
  if (sc.answered && sc.answered.kind !== o.kind && Date.now() - sc.answered.at < SWAP_GUARD_MS) return Promise.resolve({ ok: false, error: 'busy' });
  if (go) {
    const at = targetOf(o.kind === 'works' ? { kind: 'house', tab: 'works' } : { kind: 'services' });   // the offer is a Hall Work: the House opens on Hall Works, not on its next property
    if (ctx.wm.goTo(at.win, at) && typeof ctx.refresh === 'function') ctx.refresh(at.win);
  }
  return runIntent(sc, () => repaintCards(doc, cs), () => answerTimeOffer(ctx.account, cs, 0, o.kind), t('coach.offer_saving'), () => '', cs)
    .then((r) => { if (r && r.ok) sc.answered = { kind: o.kind, at: Date.now() }; return r; });
}

/** A press on the card (from the coach's own act, wherever the card is drawn). True when the action was the card's. `markRead` marks a tip read
    for the account: the work card says what the tip `stamina_out` does, so its Not Now is that tip's too. */
export function actTimeOffer(ctx, el, action, ev, markRead = null) {
  if (action !== 'time-offer') return false;
  if (ev.type !== 'click') return true;
  const b = ev.target && ev.target.closest ? ev.target.closest('[data-hs-act="time-offer"]') : null;
  /* Work opens and answers nothing: the offer stands until its own Services or Not Now */
  if (b && b.hasAttribute('data-work')) { const at = { win: 'skills-trade', tab: 'jobs', find: null }; if (ctx.wm.goTo(at.win, at) && typeof ctx.refresh === 'function') ctx.refresh(at.win); }
  else if (b && markRead && workFirst(ctx.character, offerShown(ctx.character))) { markRead('stamina_out'); answerOffer(ctx, false, (el && el.ownerDocument) || ctx.doc || null); }
  else if (b) answerOffer(ctx, b.hasAttribute('data-go'), (el && el.ownerDocument) || ctx.doc || null);
  return true;
}
