// ════════════════════════════════════════════════════════════════════════
// src/shell/widgets/stamina-buy.js — THE "+" BESIDE THE BAR'S STAMINA (Tyler 2026-10-25).
//
// "add a 'plus' button to the right of Stamina, it is an option to purchase more
// stamina": the gold "+" after the hub's stamina timer (vitals-hub.js) opens a
// small panel from the bar with what ONE hunting block gives and its price, both the
// SERVER's quote (the `time_blocks` section, item-sections.js huntBlockOf; Tyler
// 2026-11-22: 2 h blocks, each x1.5 the one before that day, 2 a day), and a Buy that
// sends ONE hr_time_buy carrying that quoted price (CharacterSession.buyTime, the Services
// window's own path; the server refuses quote_changed rather than charge another sum, and the
// refusal re-reads the hero, so the next press is at the server's price). The quote is read
// again when the panel opens and before the question is asked: a level gained or a block bought
// in another window moves it. Buy asks first, in the Shop's words (both read this one quote,
// which rises with Level and with each block today). Buy stays off until the server
// answers (press-keys.js asks until it does); the stamina shown changes
// only with the re-read envelope (CLAUDE.md §6). When it cannot be bought (a full
// day banked, today's blocks bought, not enough gold) Buy is off and the panel says why in the
// server's refusal words; the "+" itself always shows.
// The panel says Premium either way (fit bar D7, ../premium-words.js): a Premium hero reads
// its day and the time left, a free one "Premium: +2 h stamina cap". Nothing here
// prices or adds stamina.
// THE PARTY'S BLOCK (audit R-06, 1090-party-hunting-blocks.sql): a hero seated with others of its
// account buys for every one of them that can take one. The panel says exactly that: who it is
// for and at what price each (the server's), who it does not cover and why (another player's
// hero, a hero with its two bought, a full bank), and how many hours of ITS OWN hunting pay the
// price is (12-targets 22.5: the server's estimate for the ground the Hunts window recommends it).
// ════════════════════════════════════════════════════════════════════════
import { staminaOf, premiumOf, serverNowOf } from '../../session/hunt-sections.js';
import { premiumStaminaLine } from '../premium-words.js';
import { huntBlockOf, goldOf } from '../../session/item-sections.js';
import { text, cls, attr, prop } from '../../render/paint.js';
import { whole, gold, hoursWords, listWords } from '../../render/format.js';
import { estimateOf } from '../../session/gold-estimate-sections.js';
import { adviceOf, pickOf } from '../hunt-list.js';
import { refusalWords } from '../intent-words.js';
import { answerWithin } from '../bar-draft.js';
import { holdAsks } from '../armed-ask.js';
import { t } from '../../render/player-text.js';
import { tabRound } from '../window-focus.js';

const STATE = new WeakMap();   // the bar element -> { open, pending, msg, off }
const stateOf = (el) => { let s = STATE.get(el); if (!s) { s = holdAsks('stamina', { open: false, pending: false, msg: '', off: null, asking: null }, { asking: null }); STATE.set(el, s); } return s; };

const SEATS = 5;
const heroName = (h) => h.name || t('hud.stam_hero');
const covers = (q) => (q && q.party ? q.heroes : []);
const SKIP_KEY = Object.freeze({ other_player: 'hud.stam_skip_other', stamina_full: 'hud.stam_skip_full', block_limit: 'hud.stam_skip_limit' });

/** "Buy 2 h of stamina for 1,750 gp?" (a hero alone), "Buy 2 h of stamina each for Wren and Bryn for 3,500 gp?" (the party's block):
    the one question before a hunting block, here and in the Shop's Services tab. */
export function staminaAskWords(q) {
  const hours = hoursWords(q.blockMs), price = gold(q.price);
  if (!q.party) return t('hud.stam_ask', { hours, price });
  const ask = t(covers(q).length > 1 ? 'hud.stam_ask_party' : 'hud.stam_ask_for', { hours, price, names: listWords(covers(q).map(heroName), SEATS) });
  const skip = skipWords(q);
  return skip ? ask + ' ' + skip : ask;
}

/** Who a party's block covers and who it does not ("For Ashwin · Not covered: Brenna (another player)"), '' for a hero alone:
    the Shop's Services quote line says it as the bar's panel does. */
export function staminaWhoWords(q) {
  return q && q.party ? [forWords(q), skipWords(q)].filter(Boolean).join(' · ') : '';
}

/* Who the press buys for: "For Wren and Bryn · 55,356 gp each", or each with its own price when they differ. */
function forWords(q) {
  const hs = covers(q);
  if (!hs.length) return '';
  if (hs.length > 1 && hs.every((h) => h.price === hs[0].price)) return t('hud.stam_for_each', { list: listWords(hs.map(heroName), SEATS), price: gold(hs[0].price) });
  return t('hud.stam_for', { list: listWords(hs.map((h) => (hs.length > 1 ? heroName(h) + ' ' + gold(h.price) : heroName(h))), SEATS) });
}

/* Who it does not cover, and why: another player's hero, a hero with its blocks bought today, a full bank. */
function skipWords(q) {
  const sk = q && q.party ? q.skipped : [];
  return sk.length ? t('hud.stam_skip', { list: listWords(sk.map((x) => t(SKIP_KEY[x.why], { name: heroName(x), max: whole(q.perDay) })), SEATS) }) : '';
}

/* "Price: About 6 h of hunting pay in Wickstead": the price over this company's own gold an hour on the ground the advice sends it to, both the server's; '' with
   no estimate to say it by. */
function costWords(cs, q) {
  const n = !q || !q.available ? 0 : q.party ? covers(q).length : 1, a = n ? adviceOf(cs) : null, est = a && a.said ? estimateOf(cs, pickOf(a).hunt) : null;
  return a && est && est.gold > 0 ? t('hud.stam_cost', { hours: hoursWords(Math.max(1, Math.round(q.price / (est.gold * n))) * 3600000), ground: pickOf(a).name }) : '';
}

/** The "+" after the stamina timer (inside the hub's stamina line). */
export function staminaPlusHtml() {
  return '<button type="button" class="hb-stam-buy" data-hs-act="stam-buy" data-coach-hook="stamina-buy" aria-expanded="false" aria-label="' + t('hud.stam_buy') + '" title="' + t('hud.stam_buy') + '"><i></i></button>';
}

/** The panel it opens (inside the bar, beside its tooltip). */
export function staminaBuyHtml() {
  return '<div class="hb-buy" role="dialog" aria-label="' + t('hud.stam_buy') + '">'
    + '<div class="hb-buy-head"><b>' + t('hud.stam_head') + '</b><span class="hb-buy-now"></span><button type="button" class="hh-tool" data-hs-act="stam-close" aria-label="' + t('controls.close') + '">×</button></div>'
    + '<p class="hb-buy-quote"></p><p class="hb-buy-for"></p><p class="hb-buy-cost"></p><p class="hb-buy-day"></p><p class="hb-buy-why"></p>'
    + '<p class="hb-buy-why hb-buy-skip"></p>'
    + '<p class="hb-buy-premium"></p>'
    + '<div class="hb-buy-do"><button type="button" class="hh-tool is-primary hb-buy-go" data-hs-act="stam-go"></button>'
    + '<button type="button" class="hh-tool hb-buy-no" data-hs-act="stam-no" hidden>' + t('controls.cancel') + '</button></div>'
    + '<p class="hh-intent-msg hb-buy-msg" role="status" aria-live="polite"></p></div>';
}

/** THE STAMINA NOW, OUT OF THE DAY IT HAS (QA pass 15: "13 h 17 m of 12 h"): a bought block lifts the pool past the day's cap, so the line
    reads stamina past the cap out of the cap plus today's bought blocks, both the server's ("13 h 17 m of 14 h"); under the cap, out of the cap. Stamina past even that (a block bought on an
    earlier day still unspent) says the cap it rests over: "13 h 17 m · Day: 12 h + bought". '' with no stamina read. */
export function staminaNowWords(st, q) {
  if (!st) return '';
  /* under the cap the pool refills to the cap, so that is its "of"; only stamina past it is read against the bought day */
  const day = st.shownMs <= st.capMs ? st.capMs : st.capMs + (q && q.boughtToday > 0 ? q.boughtToday * q.blockMs : 0);
  return st.shownMs <= day ? t('hud.stam_now', { left: hoursWords(st.shownMs), cap: hoursWords(day) })
    : t('hud.stam_now_over', { left: hoursWords(st.shownMs), cap: hoursWords(st.capMs) });
}

/* Why the next block cannot be bought, in the server's refusal words, or null. */
function whyNot(q, purse) {
  if (!q) return t('hud.stam_unpriced');
  if (!q.available) return refusalWords(q.why);
  if (purse !== null && purse < q.price) return refusalWords('gold_short');
  return null;
}

/** Patch the panel under `el` (the bar widget) from the character's envelope. */
export function patchStaminaBuy(el, ctx) {
  const s = stateOf(el);
  const cs = ctx.character;
  const box = el.querySelector('.hb-buy');
  cls(box, 'is-on', s.open);
  attr(el.querySelector('.hb-stam-buy'), 'aria-expanded', String(s.open));
  if (!s.open) return;
  const st = staminaOf(cs), q = huntBlockOf(cs), purse = goldOf(cs);
  const why = whyNot(q, purse);
  text(box.querySelector('.hb-buy-now'), staminaNowWords(st, q));
  /* the question is the one asked: another price or another hero covered takes it back (QA pass 10 F4) */
  if (s.asking && (why || staminaAskWords(q) !== s.asking)) s.asking = null;
  const each = covers(q).length > 1;
  text(box.querySelector('.hb-buy-quote'), !(q && q.available) ? '' : s.asking ? s.asking
    : t(each ? 'hud.stam_quote_party' : q.party ? 'hud.stam_quote_one' : 'hud.stam_quote', { hours: hoursWords(q.blockMs), price: gold(q.price) }));
  text(box.querySelector('.hb-buy-for'), q && q.available && !s.asking ? forWords(q) : '');
  text(box.querySelector('.hb-buy-cost'), s.asking ? '' : costWords(cs, q));
  text(box.querySelector('.hb-buy-day'), q ? t('hud.stam_day', { n: whole(q.boughtToday), max: whole(q.perDay) }) : '');
  text(box.querySelector('.hb-buy-why'), why || '');
  text(box.querySelector('.hb-buy-skip'), skipWords(q));
  /* PREMIUM SAID EITHER WAY (fit bar D7): on, its day and the time left; off, the hours it adds (../premium-words.js) */
  const prem = premiumStaminaLine(premiumOf(cs), serverNowOf(cs));
  text(box.querySelector('.hb-buy-premium'), prem);
  cls(box.querySelector('.hb-buy-premium'), 'is-on', !!prem);
  const go = box.querySelector('.hb-buy-go');
  text(go, !(q && q.available) ? t('hud.stam_go') : s.asking ? t('hud.stam_go_for', { price: gold(q.price) })
    : t(each ? 'hud.stam_go_each' : 'hud.stam_go_plus', { hours: hoursWords(q.blockMs), price: gold(q.price) }));
  prop(box.querySelector('.hb-buy-no'), 'hidden', !s.asking);
  prop(go, 'disabled', !!why || s.pending);
  attr(go, 'title', why);
  text(box.querySelector('.hb-buy-msg'), s.msg);
  /* Over the stamina line, kept inside what holds it. */
  const bar = box.parentElement.getBoundingClientRect(), plus = el.querySelector('.hb-stam-buy').getBoundingClientRect();
  box.style.left = Math.round(Math.max(0, Math.min(bar.width - box.offsetWidth, plus.left - bar.left + plus.width / 2 - box.offsetWidth / 2))) + 'px';
}

/* `key`: a key opened it (keys-2: Tab left it open behind, its Buy out of reach): its first control takes the focus, Tab goes round
   its own, and however it closes with the focus in it the + has it again. */
function setOpen(ctx, el, open, repaint, key) {
  const s = stateOf(el), plus = el.querySelector('.hb-stam-buy'), box = el.querySelector('.hb-buy');
  if (!open && box.contains(ctx.doc.activeElement)) plus.focus({ preventScroll: true });
  if (s.off) { s.off(); s.off = null; }
  s.open = open;
  s.asking = null;
  if (open) {
    s.msg = '';
    /* the quote is the hero's last read, and town rest lowers it by the minute: opening reads it again (one hr_load, single-flight) */
    if (ctx.character && typeof ctx.character.load === 'function') answerWithin(() => ctx.character.load()).then(() => { if (s.open) repaint(); });
    const doc = ctx.doc;
    const onKey = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setOpen(ctx, el, false, repaint); }
      else if (e.key === 'Tab' && (key || box.contains(doc.activeElement)) && tabRound(box, e)) e.stopPropagation();
    };
    const onDown = (e) => { if (!box.contains(e.target) && !plus.contains(e.target)) setOpen(ctx, el, false, repaint); };
    doc.addEventListener('keydown', onKey, true);
    doc.addEventListener('pointerdown', onDown, true);
    s.off = () => { doc.removeEventListener('keydown', onKey, true); doc.removeEventListener('pointerdown', onDown, true); };
  }
  repaint();
  const go = box.querySelector('.hb-buy-go');
  if (open && key) (go.disabled ? box.querySelector('[data-hs-act="stam-close"]') : go).focus({ preventScroll: true });
}

/** The bar's stam-* actions; true when handled. */
export function actStaminaBuy(ctx, el, action, ev, repaint) {
  if (ev.type !== 'click') return action.startsWith('stam-');
  const s = stateOf(el);
  if (action === 'stam-buy') { setOpen(ctx, el, !s.open, repaint, ev.isTrusted && !ev.detail); return true; }
  if (action === 'stam-close') { setOpen(ctx, el, false, repaint); return true; }
  if (action === 'stam-no') { s.asking = null; repaint(); return true; }
  if (action !== 'stam-go') return false;
  const cs = ctx.character, q = huntBlockOf(cs);
  if (s.pending || whyNot(q, goldOf(cs))) { repaint(); return true; }
  /* The question is asked at the price the server quotes NOW: town rest moves it while the panel sits open (QA 2026-11-14) */
  if (!s.asking) {
    s.pending = true; s.msg = ''; repaint();
    answerWithin(() => cs.load()).then(() => { const now = huntBlockOf(cs); s.pending = false; s.asking = s.open && now ? staminaAskWords(now) : null; repaint(); });
    return true;
  }
  if (staminaAskWords(q) !== s.asking) { s.asking = null; repaint(); return true; }
  s.asking = null;
  s.pending = true;
  s.msg = t('hud.stam_buying');
  repaint();
  /* gold: the line waits for what the server did, however long (press-keys.js bounds it), never a guess at 10 s */
  cs.buyTime('hunt', q.price).then((r) => {
    s.pending = false;
    s.msg = r.ok ? t('hud.stam_done') : refusalWords(r.error);
    repaint();
  });
  return true;
}
