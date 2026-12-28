// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/market/index.js — THE WEIGHHOUSE (loaded on its first open: ../market-door.js): THE PLAYER MARKET'S ONE WINDOW.
//
// Design: docs/planning/PRIORITY_BOARD.md "Marketplace design (2026-10-24)". Icon row
// "Market", key M, a window on desktop and the same component as a slide-out sheet on a
// phone (src/styles/market.css). Five tabs, for every hero, hunting or not (the market
// moves account goods):
//   Browse       one row per ITEM beside its page (browse.js): asks by price, last sales, Buy; its Rares kind is
//                the single pieces, one row a listing, cheapest first (rares.js, 1271-market-pieces.sql)
//   Sell         the bag or Storage beside the sheet that lists a stack (sell.js); Rares, one piece at a time (sell-pieces.js)
//   Trade        offers between players: a listing only the named player sees and takes (offers.js, 1092-market-reserved.sql)
//   My listings  each listing with Cancel; History 30 days of the account's trades (ledger.js)
// Anonymous: no seller or buyer name reaches this window; the server's reads hold listing
// ids only. Every number is the server's and every control is off until it has answered.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/market.js';
import { text, cls, attr, prop } from '../../../render/paint.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { gold } from '../../../render/format.js';
import { goldOf } from '../../../session/item-sections.js';
import { MARKET_TABS } from '../../market-model.js';
import { lockedWords } from '../../market-words.js';
import { hideTip } from '../item-tip.js';
import { uiIron } from '../../../render/ui-skin.js';
import { bodyLoader } from '../../body-loader.js';
import { lazySheet } from '../../lazy-sheet.js';
import { marketScratch, rereadAll, readTab, readItem, patchReads, endWaits, formOff, stackPick } from './state.js';
import { keepCurrent, lookedNow, pressedHere } from './current.js';
import { browseHtml, patchBrowse, actBrowse } from './browse.js';
import { sellHtml, patchSell, actSell } from './sell.js';
import { offersHtml, patchOffers, actOffers } from './offers.js';
import { ledgerHtml, patchLedger, actLedger, browseOn } from './ledger.js';
import { t } from '../../../render/player-text.js';
import { leaveAsks } from '../../armed-ask.js';

/* THE NEW INTERFACE'S WINDOW (?ui=iron): its drawing and its stylesheet, fetched the first time the window opens with the switch on */
const stamp = new URL(import.meta.url).search;
const IRON = bodyLoader(new URL('./iron.js', import.meta.url).href + stamp, 'controls.loading',
  lazySheet(new URL('../../../styles/iron-market.css', import.meta.url).href + stamp, 'iron-market'));

/** The skeleton (built once per opening). An opening reads the server again. */
export function renderMarket(ctx) {
  if (ctx && ctx.character) marketScratch(ctx.character).fresh = true;
  if (ctx && uiIron(ctx.doc)) return '<div class="hw-mk is-iron"></div>';
  return '<div class="hw-mk">'
    + '<p class="hw-mk-greet"><span>' + t('market.aldous_pell_weighmaster') + '</span><b class="hw-gold hw-mk-purse"></b></p>'
    + '<div class="hw-tabs" role="tablist">' + MARKET_TABS.map(([id, l], i) => '<button type="button" role="tab" class="hw-tab" data-hs-act="tab" data-tab="' + id + '" aria-selected="' + (i === 0) + '">' + esc(l) + '</button>').join('')
    + '<button type="button" class="hh-tool hw-mk-refresh" data-hs-act="refresh">' + t('controls.refresh') + '</button></div>'
    + '<p class="hs-note hw-mk-state" role="status"></p>'
    + browseHtml(ctx) + sellHtml() + offersHtml() + ledgerHtml()
    + '<p class="hh-intent-msg hw-mk-msg" role="status" aria-live="polite"></p></div>';
}

/* What stands between this account and a trade, in the server's own terms ('' = nothing). */
export function blockWords(sc) {
  if (sc.closed) return t('shop.market_paused_line');
  if (sc.locked && sc.rules && sc.rules.minLevel) return t('market.browse_is_open', { minLevel: lockedWords(sc.rules.minLevel, sc.rules.minSkillLevel) });
  return '';
}

renderMarket.patch = function patchMarket(body, ctx) {
  const cs = ctx.character;
  const sc = marketScratch(cs), opening = sc.fresh;
  patchReads(ctx, cs, sc, ctx.wm && typeof ctx.wm.takeTab === 'function' ? ctx.wm.takeTab('market') : null);
  if (opening) lookedNow(ctx, sc); else keepCurrent(ctx, cs, sc);
  /* a link's item (goto.js; the Ammo window's Market): Browse on it, for sale or not, as Buy Again opens one */
  const find = ctx.wm && typeof ctx.wm.takeFind === 'function' ? ctx.wm.takeFind('market') : null;
  if (find) browseOn(ctx, cs, sc, find);
  const root = body.querySelector('.hw-mk');
  if (root.classList.contains('is-iron')) {
    if (!IRON.body) { text(root, IRON.words()); IRON.load(() => ctx.refresh('market')); return; }
    if (!root.firstElementChild) IRON.body.buildIron(root, ctx);
    IRON.body.patchIron({ cs, sc, root, ctx, off: formOff(sc), offWhy: blockWords(sc) });
    return;
  }
  for (const b of root.querySelectorAll('.hw-tab')) attr(b, 'aria-selected', String(b.getAttribute('data-tab') === sc.tab));
  for (const p of root.querySelectorAll('.hw-pane')) cls(p, 'is-on', p.getAttribute('data-pane') === sc.tab);
  const purse = goldOf(cs);
  text(root.querySelector('.hw-mk-purse'), purse === null ? '' : t('town.purse', { gold: gold(purse) }));
  const why = blockWords(sc);
  const state = root.querySelector('.hw-mk-state');
  /* on Browse a closed Weighhouse is the page's own empty state (browse.js): the line would say it twice */
  const said = (sc.tab === 'browse' && sc.closed ? '' : why) || sc.readMsg;
  text(state, said);
  prop(state, 'hidden', !said);
  prop(root.querySelector('.hw-mk-refresh'), 'disabled', sc.pending);
  const v = { cs, sc, root, ctx, off: formOff(sc), offWhy: why };
  if (sc.tab === 'browse') patchBrowse(v);
  else if (sc.tab === 'sell') patchSell(v);
  else if (sc.tab === 'offers') patchOffers(v);
  else patchLedger(v);
  text(root.querySelector('.hw-mk-msg'), sc.msg);
  cls(root, 'is-pending', sc.pending);
};

renderMarket.events = Object.freeze(['input', 'mouseover', 'mouseout']);

renderMarket.act = function actMarket(ctx, body, action, ev, el) {
  const cs = ctx.character;
  const sc = marketScratch(cs);
  const repaint = () => ctx.refresh('market');
  if (ev.type === 'click') pressedHere(sc);
  if (ev.type === 'click' && action === 'tab') {
    sc.tab = el.getAttribute('data-tab');
    sc.msg = '';
    leaveAsks('market');
    hideTip(ctx.doc);
    repaint();
    readTab(ctx, cs, sc);
    /* One page is held at a time (Browse's pick or Sell's): a tab shows its own again. */
    const id = sc.tab === 'sell' ? stackPick(sc) : sc.tab === 'browse' ? sc.pick : null;
    if (id && (!sc.page || sc.page.id !== id)) readItem(ctx, cs, sc, id);
    return true;
  }
  if (ev.type === 'click' && action === 'refresh') {
    if (!sc.pending) {
      sc.known.clear(); sc.knownAt.clear(); endWaits(sc);
      /* the press answers on the window's line: with nothing new to show, Refresh looked dead */
      sc.msg = t('market.refreshing');
      repaint();
      lookedNow(ctx, sc);
      const done = () => { if (sc.msg === t('market.refreshing')) { sc.msg = sc.readMsg ? '' : t('market.refreshed'); repaint(); } };
      rereadAll(ctx, cs, sc).then(done, done);
    }
    return true;
  }
  const o = { ctx, cs, sc, body, repaint };
  if (IRON.body && IRON.body.actIron(o, action, ev, el)) return true;
  return actBrowse(o, action, ev, el) || actSell(o, action, ev, el) || actOffers(o, action, ev, el) || actLedger(o, action, ev, el) || false;
};

/* The header's Back (src/shell/window-head.js): on a phone, a listing or a stack's page goes back to its list. */
renderMarket.inner = (ctx, body) => {
  const p = ctx.isPhone() ? body.querySelector('.hw-pane.is-on.is-paged') : null;
  return p ? (p.getAttribute('data-pane') === 'sell' ? 'ms-back' : 'mk-back') : null;
};
