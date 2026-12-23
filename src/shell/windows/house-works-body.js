// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/house-works-body.js — THE HALL'S WORKS, DRAWN AND BOUGHT (the House's works section, loaded by its door
//   ./house-works.js the first time the server says the hall is whole; lane/sw3-works-client, 12-targets 9.5, 11-build-audit SW-3).
//
// The works as ledger lines (built, the next with the server's price, the later ones by name) and one Buy: Buy asks first (the work and
// its price), Pay sends ONE hr_hall_work_buy at the price the player SAW (src/session/hall-works-intents.js), every control off until
// the server answers, and the list changes only from the answer's envelope (rule 11). A refusal is said in plain words
// (src/data/refusal-words.js `hall_work_buy`). This module and the works' rows (src/data/hall-works.js) stay off the town's boot path.
// It wears the House's own classes (the deed's ledger lines, the chest count, the dummy's next line), so no stylesheet grows for it.
// ════════════════════════════════════════════════════════════════════════
import { HALL_WORKS } from '../../data/hall-works.js';
import { hallWorksOf } from '../../session/hall-works-sections.js';
import { buyHallWork } from '../../session/hall-works-intents.js';
import { answerTimeOffer } from '../../session/time-intents.js';
import { goldOf } from '../../session/item-sections.js';
import { serverNowOf } from '../../session/hunt-sections.js';
import { text, cls, prop, rows, element } from '../../render/paint.js';
import { whole, gold, dayLeft } from '../../render/format.js';
import { t } from '../../render/player-text.js';
import '../../data/text/late/house.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { runIntent } from '../intent-words.js';
import { holdAsks } from '../armed-ask.js';

const NAMES = Object.freeze(HALL_WORKS.rows.map((r) => r.name));
/** The name of work `n` (from 0), or null past the last row (the door's workName, ./house-works.js). */
export const workName = (n) => (Number.isSafeInteger(n) && NAMES[n]) || null;

/* The section's skeleton, built once into the door's box. */
const SKELETON = '<h3 class="hs-sub">' + esc(t('house.works_head')) + ' <small class="hw-chest-n hk-count"></small></h3>'
  + '<p class="hs-note">' + esc(t('house.works_lead')) + '</p>'
  + '<ol class="hw-ledger hk-list" aria-label="' + esc(t('house.works_head')) + '"></ol>'
  + '<p class="hd-next hk-next"></p><p class="hw-why hk-why"></p>'
  + '<p class="hd-next hk-rule" hidden><span>' + esc(t('house.works_rule')) + '</span> '
  + '<button type="button" class="hh-tool" data-hs-act="works-rule" aria-pressed="false"></button></p>'
  + '<div class="hk-confirm" hidden><p class="hk-confirm-q"></p><div class="hw-confirm-do">'
  + '<button type="button" class="hw-primary" data-hs-act="works-yes"></button>'
  + '<button type="button" class="hh-tool" data-hs-act="works-no">' + esc(t('controls.cancel')) + '</button></div></div>'
  + '<p class="hh-intent-msg hk-msg" role="status" aria-live="polite"></p>';
const SCRATCH = new WeakMap();
const scratchOf = (cs) => { let s = SCRATCH.get(cs); if (!s) { s = holdAsks('house', { ask: null, pending: false, msg: '' }, { ask: null }); SCRATCH.set(cs, s); } return s; };
/** The question that stands and the last answer, for the new interface's drawing (./house-iron.js). */
export const worksScratch = scratchOf;

/**
 * What the section shows, from the server's section `w` (hallWorksOf), the works' names, the purse (null unknown) and whether a press
 * is out, at the server's `nowMs`. Pure. `shown` false hides the section; `canBuy` is the Buy's state; `why` why it is off ('' when the server is to judge).
 */
export function worksView(w, names, purse, pending, nowMs) {
  if (!w || !w.open || !names) return { shown: false, lines: [], canBuy: false, why: '', next: '', count: '' };
  const lines = names.slice(0, w.count || names.length).map((name, n) => ({
    n, name, state: n < w.owned ? 'built' : w.next && n === w.next.work ? 'next' : 'later',
  }));
  const nx = w.next;
  const short = !!nx && purse !== null && purse < nx.price;
  const why = !nx ? '' : w.why === 'work_daily_cap' ? t('house.works_day_cap', { n: whole(w.perDay || 0), left: dayLeft(nowMs) })
    : short ? t('house.works_short', { price: gold(nx.price), purse: whole(purse) }) : '';
  return {
    shown: true, lines, why,
    canBuy: !!nx && w.available && !short && !pending,
    next: !nx ? t('house.works_all') : t('house.works_next', { name: names[nx.work] || '', price: gold(nx.price) }),
    count: t('house.works_count', { owned: whole(w.owned), count: whole(w.count) }),
  };
}

/** Paint the works into the door's section box from the server's section; hidden while the hall is not whole. */
export function patchWorks(box, ctx) {
  const cs = ctx.character;
  const w = hallWorksOf(cs);
  const sc = scratchOf(cs);
  const v = worksView(w, NAMES, goldOf(cs), sc.pending, serverNowOf(cs));
  prop(box, 'hidden', !v.shown);
  if (!v.shown) return;
  if (!box.querySelector('.hk-list')) box.innerHTML = SKELETON;
  text(box.querySelector('.hk-count'), v.count);
  rows(box.querySelector('.hk-list'), v.lines, {
    key: (l) => String(l.n),
    build: () => element(ctx.doc, '<li class="hw-line hw-estate hk-work"><span class="hw-estate-n"></span><span class="hw-line-name"><b></b><small></small></span>'
      + '<button type="button" class="hh-tool" data-hs-act="works-ask"></button></li>'),
    patch: (li, l) => {
      text(li.querySelector('.hw-estate-n'), String(l.n + 1));
      text(li.querySelector('b'), l.name);
      text(li.querySelector('small'), l.state === 'built' ? t('house.chest_built') : l.state === 'next' ? gold(w.next.price) : '');
      const btn = li.querySelector('[data-hs-act="works-ask"]');
      text(btn, t('controls.buy'));
      cls(btn, 'is-on', l.state === 'next');
      prop(btn, 'disabled', l.state !== 'next' || !v.canBuy);
      cls(li, 'is-held', l.state === 'built');
      cls(li, 'is-next', l.state === 'next');
      cls(li, 'is-locked', l.state === 'later');
    },
  });
  text(box.querySelector('.hk-next'), v.next);
  text(box.querySelector('.hk-why'), v.why);
  /* THE WORKS RULE'S SWITCH (1103-works-rule-switch.sql): the server's rule from the section, never a client flag; off while a press is out */
  const rl = box.querySelector('.hk-rule');
  prop(rl, 'hidden', w.rule === null);
  const sw = rl.querySelector('[data-hs-act="works-rule"]');
  text(sw, t(w.rule ? 'house.works_rule_on' : 'house.works_rule_off'));
  sw.setAttribute('aria-pressed', w.rule ? 'true' : 'false');
  cls(sw, 'is-on', w.rule === true);
  prop(sw, 'disabled', sc.pending);
  /* a quote never outlives the envelope it came from: an ask whose work or price the server has moved goes */
  if (sc.ask && !(w.next && w.next.work === sc.ask.work && w.next.price === sc.ask.price)) sc.ask = null;
  const cf = box.querySelector('.hk-confirm');
  prop(cf, 'hidden', !sc.ask);
  const yes = cf.querySelector('[data-hs-act="works-yes"]');
  if (sc.ask) {
    text(cf.querySelector('.hk-confirm-q'), t('house.confirm_build', { name: NAMES[sc.ask.work] || '' }));
    text(yes, t('house.pay', { price: gold(sc.ask.price) }));
  }
  prop(yes, 'disabled', sc.pending);
  text(box.querySelector('.hk-msg'), sc.msg);
}

/** A press in the section. True when the action was the section's. */
export function actWorks(ctx, action, repaint) {
  const cs = ctx.character;
  const sc = scratchOf(cs);
  if (action === 'works-ask') {
    const w = hallWorksOf(cs);
    if (w && w.next && w.available && !sc.pending) { sc.ask = { work: w.next.work, price: w.next.price }; sc.msg = ''; }
    repaint();
    return true;
  }
  if (action === 'works-rule') {
    const w = hallWorksOf(cs);
    if (!w || w.rule === null) { repaint(); return true; }
    /* the flip of the rule the server last said; the section changes only from the answer's envelope */
    runIntent(sc, repaint, () => answerTimeOffer(ctx.account, cs, w.rule ? 0 : 1, 'works'), t('house.works_rule_saving'), () => '', cs);
    return true;
  }
  if (action === 'works-no') { sc.ask = null; repaint(); return true; }
  if (action === 'works-yes') {
    const ask = sc.ask;
    sc.ask = null;
    if (!ask) { repaint(); return true; }
    const name = NAMES[ask.work] || '';
    runIntent(sc, repaint, () => buyHallWork(ctx.account, cs, ask.work, ask.price), t('house.building'), () => t('house.built', { name }), cs);
    return true;
  }
  return false;
}
