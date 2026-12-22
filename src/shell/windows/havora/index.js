// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/havora/index.js — THE HAVORA WINDOW: WHAT GOLD BUYS IN TOWN.
//
// Three tabs:
//   Hearth   a powder on the Great Hearth (the designer's gold sinks section). The window opens on the color this account threw last, from the server.
//   Round    a round at the Tavern: fireworks over Hearth Square.
//   Works    what the whole server is building (./works.js, which keeps its own reads and answers).
// While it's open the window reads the server's quotes (hr_town_sinks_view: never in the envelope, so an idle hero costs no read), on opening, after each press
// and every ASK_MS. Every price, count and word about the queue is the server's; a stale price only earns quote_changed, and the answer is said and re-read.
// Every control is off while an intent is in flight. Nothing here ever computes a price (CLAUDE.md §1, §6). A price the purse can't pay is off before the press and the
// line under it says by how much: the purse is the envelope's, the price the server's read, and the server still judges (v0.2.97 gate, the Works tab's same class).
// ════════════════════════════════════════════════════════════════════════
import { readSinks, throwPowder, standRound } from '../../../session/town-intents.js';
import { goldOf } from '../../../session/item-sections.js';
import { huntOf } from '../../../session/hunt-sections.js';
import { SHOW_FLAMES, SINK_RULES } from '../../../data/gold-sinks.js';
import { TOWN_NAME } from '../../../data/world/town/plan.js';
import { ITEMS } from '../../../data/items.js';
import { towerOf } from '../../../session/tower-sections.js';
import { towerDoorHtml } from '../../tower-words.js';
import { text, cls, attr, prop } from '../../../render/paint.js';
import { whole, gold, hoursMinutes } from '../../../render/format.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { runIntent, refusalText, refusalWords, paysFirst, payWord } from '../../intent-words.js';
import { holdAsks } from '../../armed-ask.js';
import { busyWords } from '../../training-words.js';
import { WORKS_TAB, worksHtml, patchWorks, actWorks } from './works.js';
import { fireHtml, patchFire } from '../../hearth-fire.js';
import { t } from '../../../render/player-text.js';

const ASK_MS = 15000;
const RETRY_MS = 5000;
const TABS = Object.freeze([{ id: 'hearth', label: t('town.hearth') }, { id: 'round', label: t('town.round') }].concat(WORKS_TAB.shown ? [WORKS_TAB] : []));
const SCRATCH = new WeakMap();
/* Display scratch per CharacterSession: the tab, the server's last read, the powder picked (null: the server's last), the read in flight. */
const scratchOf = (cs) => {
  let s = SCRATCH.get(cs);
  if (!s) { s = holdAsks('havora', { tab: 'hearth', sinks: null, pick: null, asking: false, askedAt: -Infinity, stale: true, pending: false, msg: '' }); SCRATCH.set(cs, s); }
  return s;
};

/** The powder on the button: the one picked here, else the one the server says this account threw last, else the catalogue's first. */
const pickedOf = (sc) => {
  const offers = SINK_RULES.powder.offers;
  const last = sc.sinks && sc.sinks.powder.last;
  return sc.pick || (last && offers.includes(last) ? last : offers[0]);
};

/** "Throw Emberdust: 2,000 gp". Pure. */
export function throwWords(show, price) {
  return t('town.throw', { label: SHOW_FLAMES[show].label, gold: Number.isSafeInteger(price) ? ': ' + gold(price) : '' });
}
/** What the purse the envelope states is short of a price: 0 when it covers it, or when either isn't known (the server judges). Pure. */
export const shortOf = (price, purse) => (Number.isSafeInteger(price) && Number.isSafeInteger(purse) && purse < price ? price - purse : 0);
const needWords = (short) => (short ? t('town.need_more', { short: gold(short) }) : '');
/** Why a show's buy is off before the press (QA pass 11 B: Throw and Stand a round stayed on while hunting, then refused): a hero out (the server's
    open session: hr_town_show answers `hunting`), said in that refusal's own words, then what the purse is short of. Pure. */
export function showBlock(cs, verb, price) {
  const h = huntOf(cs);
  if (h && !h.ended) return busyWords(cs, refusalWords('hunting', verb));
  return needWords(shortOf(price, goldOf(cs)));
}

/** "Stand a round: 5,000 gp". Pure. */
export function roundWords(price) {
  return t('town.stand_a_round', { gold: Number.isSafeInteger(price) ? ': ' + gold(price) : '' });
}

/** A round's party damage, as the server's read says it: [label, value] rows, none while it sends no bonus. Pure. */
export function bonusRows(s) {
  const b = s && s.bonus;
  if (!b) return [];
  const adds = s.round.price === null ? null : b.hours[s.round.n];
  return [[t('town.party_damage'), '+' + whole(Math.round((b.pm - 1000) / 10)) + '%'],
    [t('town.bonus_time_left'), b.leftMs > 0 ? hoursMinutes(b.leftMs) : t('town.bonus_not_active')]]
    .concat(adds ? [[t('town.next_round_adds'), t('town.bonus_hours', { n: whole(adds) })]] : []);
}

const countLine = (q, noun) => (q.perDay === null ? '' : t('town.today_resets_at_midnight_utc', { n: whole(q.n), perDay: whole(q.perDay), noun }));

/* "Queued after: Rat King's Knot" while a named flame holds the fire; what's booked otherwise. */
function queueLine(sinks) {
  const m = sinks.mine;
  if (m && m.behind) return t('town.queued_after', { items: (ITEMS[m.behind] && ITEMS[m.behind].n) || t('town.named_fuel') });
  if (m) return t('town.booked', { label: SHOW_FLAMES[m.show].label });
  const q = sinks.powder;
  return q.bookedS > 0 ? t('town.the_hearths_powders_are_booked_for', { count: Math.ceil(q.bookedS / 60), bookedS: whole(Math.ceil(q.bookedS / 60)) }) : '';
}

/** The skeleton (built once per opening): the quotes are asked for afresh. */
export function renderHavora(ctx) {
  if (ctx && ctx.character) { const sc = scratchOf(ctx.character); sc.stale = true; sc.msg = ''; sc.pick = null; }
  const offers = SINK_RULES.powder.offers;
  return '<div class="hw-havora">'
    /* the purse shares the tabs' row: a window's height is the first thing a short screen runs out of */
    + '<div class="hv-top"><div class="hw-tabs" role="tablist">' + TABS.map((tt, i) => '<button type="button" role="tab" class="hw-tab" data-hs-act="tab" data-tab="' + esc(tt.id) + '" aria-selected="' + (i === 0) + '">' + esc(tt.label) + '</button>').join('') + '</div>'
    + '<span class="hv-gold"></span></div>'
    + '<section class="hw-pane hv-pane" data-pane="hearth">'
    + '<p class="hv-lead">' + t('town.lights_the_great_hearth_for_s_thrower', { seconds: whole(SINK_RULES.powder.seconds) }) + '</p>'
    + '<div class="hv-powders" role="radiogroup" aria-label="' + t('town.which_powder') + '">' + offers.map((id) => '<button type="button" role="radio" class="hv-powder is-' + esc(id) + '" data-hs-act="pick" data-show="' + esc(id) + '" aria-checked="false"><i class="hv-swatch" aria-hidden="true"></i>' + esc(SHOW_FLAMES[id].label) + '</button>').join('') + '</div>'
    /* why the buy is off stands over it: under it, a phone sheet's foot lay on the line */
    + '<p class="hw-why hv-why" data-of="hearth"></p>'
    + '<button type="button" class="hh-tool is-primary hv-buy" data-hs-act="powder"></button>'
    /* THE BURNING TOWER is the Hearth's chimney (Tyler 2026-11-14): a second door to its window, only while the server sends its section */
    + towerDoorHtml()
    /* THE HEARTHRISE'S FIRE (D-7): its marks, when it lights and how big, the server's (../../hearth-fire.js) */
    + fireHtml()
    + '</section>'
    + '<section class="hw-pane hv-pane" data-pane="round">'
    + '<p class="hv-lead">' + t('town.fireworks_over_hearth_square_for_s', { seconds: whole(SINK_RULES.round.seconds) }) + '</p>'
    + '<dl class="hcl-facts hv-bonus" title="' + esc(t('town.bonus_tip', { pct: whole((SINK_RULES.round.bonusPm - 1000) / 10) })) + '" hidden>' + '<dt></dt><dd></dd>'.repeat(3) + '</dl>'
    + '<p class="hw-why hv-why" data-of="round"></p>'
    + '<button type="button" class="hh-tool is-primary hv-buy" data-hs-act="round"></button>'
    + '</section>'
    + (WORKS_TAB.shown ? '<section class="hw-pane hv-pane" data-pane="works">' + worksHtml() + '</section>' : '')
    + '<div class="hv-foot">' + TABS.map((tt) => '<p class="hw-cap hv-count" data-of="' + esc(tt.id) + '"></p>').join('') + '<p class="hw-cap hv-queue"></p>'
    + '<p class="hh-intent-msg" role="status" aria-live="polite"></p></div></div>';
}

renderHavora.patch = function patchHavora(body, ctx) {
  const cs = ctx.character;
  const root = body.querySelector('.hw-havora');
  if (!cs || !root) return;
  const sc = scratchOf(cs);
  const want = ctx.wm && typeof ctx.wm.takeTab === 'function' ? ctx.wm.takeTab('havora') : null;
  if (want && TABS.some((tt) => tt.id === want)) { sc.tab = want; sc.msg = ''; }
  for (const b of root.querySelectorAll('.hw-tab')) attr(b, 'aria-selected', String(b.getAttribute('data-tab') === sc.tab));
  for (const p of root.querySelectorAll('.hv-pane')) cls(p, 'is-on', p.getAttribute('data-pane') === sc.tab);
  prop(root.querySelector('.hv-tower'), 'hidden', !towerOf(cs));
  patchFire(root, cs);
  const purse = goldOf(cs);
  text(root.querySelector('.hv-gold'), purse === null ? '' : t('town.purse', { gold: gold(purse) }));
  const s = sc.sinks;
  const picked = pickedOf(sc);
  for (const b of root.querySelectorAll('.hv-powder')) attr(b, 'aria-checked', String(b.getAttribute('data-show') === picked));
  const buyPowder = root.querySelector('[data-hs-act="powder"]');
  const buyRound = root.querySelector('[data-hs-act="round"]');
  const pPrice = s ? s.powder.price : null, rPrice = s ? s.round.price : null;
  text(buyPowder, s && pPrice === null ? t('town.no_more_powders_today') : payWord(sc, 'powder', pPrice, throwWords(picked, pPrice)));
  text(buyRound, s && rPrice === null ? t('town.no_more_rounds_today') : payWord(sc, 'round', rPrice, roundWords(rPrice)));
  const rows = bonusRows(s);
  prop(root.querySelector('.hv-bonus'), 'hidden', !rows.length);
  root.querySelectorAll('.hv-bonus dt').forEach((d, i) => { prop(d, 'hidden', !rows[i]); text(d, rows[i] ? rows[i][0] : ''); });
  root.querySelectorAll('.hv-bonus dd').forEach((d, i) => { prop(d, 'hidden', !rows[i]); text(d, rows[i] ? rows[i][1] : ''); });
  const pWhy = showBlock(cs, 'town_powder', pPrice), rWhy = showBlock(cs, 'town_round', rPrice);
  prop(buyPowder, 'disabled', sc.pending || pPrice === null || !!pWhy);
  prop(buyRound, 'disabled', sc.pending || rPrice === null || !!rWhy);
  attr(buyPowder, 'data-off-why', pWhy || null);
  attr(buyRound, 'data-off-why', rWhy || null);
  text(root.querySelector('.hv-why[data-of="hearth"]'), pWhy);
  text(root.querySelector('.hv-why[data-of="round"]'), rWhy);
  for (const b of root.querySelectorAll('.hv-powder')) prop(b, 'disabled', sc.pending);
  text(root.querySelector('.hv-count[data-of="hearth"]'), s ? countLine(s.powder, t('town.noun_powders')) : '');
  text(root.querySelector('.hv-count[data-of="round"]'), s ? countLine(s.round, t('town.noun_rounds')) : '');
  for (const l of root.querySelectorAll('.hv-count')) cls(l, 'is-on', l.getAttribute('data-of') === sc.tab);
  text(root.querySelector('.hv-queue'), s && sc.tab === 'hearth' ? queueLine(s) : '');
  /* the answer to a press: the Works tab writes its own (./works.js) */
  if (sc.tab !== WORKS_TAB.id) text(root.querySelector('.hh-intent-msg'), sc.msg);
  if (WORKS_TAB.shown && sc.tab === WORKS_TAB.id) patchWorks(root.querySelector('[data-pane="works"]'), ctx);
  /* THE READ: once per opening, after a press, and every ASK_MS while open (a read, never the record). */
  const due = sc.stale || ctx.now() - sc.askedAt >= ASK_MS;
  if (due && !sc.asking && ctx.account) {
    sc.asking = true; sc.stale = false; sc.askedAt = ctx.now();
    readSinks(ctx.account, cs).then((r) => {
      sc.asking = false;
      if (r.ok) sc.sinks = r.sinks;
      else { sc.askedAt = ctx.now() - ASK_MS + RETRY_MS; if (!sc.sinks) sc.msg = refusalText(r, cs); }
      ctx.refresh('havora');
    });
  }
};

renderHavora.act = function actHavora(ctx, body, action, ev, tt) {
  if (ev.type !== 'click' || !ctx.character) return false;
  const cs = ctx.character;
  const sc = scratchOf(cs);
  const repaint = () => ctx.refresh('havora');
  if (action === 'tower') { if (towerOf(cs)) ctx.show('tower'); return true; }
  if (action === 'tab') { sc.tab = tt.getAttribute('data-tab'); sc.msg = ''; body.scrollTop = 0; repaint(); return true; }
  if (WORKS_TAB.shown && actWorks(ctx, body, action, ev, tt)) return true;
  if (action === 'pick') {
    const id = tt.getAttribute('data-show');
    if (SINK_RULES.powder.offers.includes(id)) { sc.pick = id; sc.msg = ''; repaint(); }
    return true;
  }
  if (sc.pending || !ctx.account || !sc.sinks) return false;
  const after = (r) => { sc.stale = true; return r; };
  if (action === 'powder' && sc.sinks.powder.price !== null) {
    const show = pickedOf(sc);
    const price = sc.sinks.powder.price;
    if (paysFirst(sc, cs, 'powder', price)) { repaint(); return true; }
    runIntent(sc, repaint, () => throwPowder(ctx.account, cs, show, price).then(after), t('town.throwing_it'),
      (r) => (r.behind ? t('town.paid_queued_after', { price: gold(r.price), items: (ITEMS[r.behind] && ITEMS[r.behind].n) || t('town.named_fuel') }) : t('town.paid_heading_to_the_fire', { price: gold(r.price) })), cs);
    return true;
  }
  if (action === 'round' && sc.sinks.round.price !== null) {
    const price = sc.sinks.round.price;
    if (paysFirst(sc, cs, 'round', price)) { repaint(); return true; }
    runIntent(sc, repaint, () => standRound(ctx.account, cs, price).then(after), t('town.calling_for_drinks'),
      (r) => t('town.paid_look_up_over_hearth_square', { price: gold(r.price) }), cs);
    return true;
  }
  return false;
};
