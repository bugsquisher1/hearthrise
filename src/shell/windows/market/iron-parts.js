// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/market/iron-parts.js — THE PIECES EVERY TAB OF THE NEW MARKET IS BUILT FROM (?ui=iron; iron.js puts them together).
//
// The ledger's leaf (a ruled page: a head row and rows on one grid), the deal panel (controls, the terms as label and value rows, one large
// figure over the press), the market at a glance with its asks and its price chart, and the short times the columns use. Markup is built once
// a view and patched; a press is never redrawn under a pointer. Every number is the caller's, from the server's last answer.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/market.js';
import { rows, text, attr, prop, cls, markup, element } from '../../../render/paint.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { whole } from '../../../render/format.js';
import { IK } from '../../../render/iron-kit.js';
import { t } from '../../../render/player-text.js';
import { itemIconHtml, itemNameFor } from '../../widgets/bits.js';
import { shopOf, goldOf, nameOf } from '../../../session/item-sections.js';
import { huntOf, settingsOf } from '../../../session/hunt-sections.js';
import { goldWords as gp, priceSample } from '../../market-model.js';
import { rowNeed } from '../../gear-gate.js';
import { cancelWord } from './state.js';
import { chartDays, drawChart, chartDayAt } from './iron-art.js';

export { gp };
export const whole0 = (raw) => { const n = Math.floor(Number(raw)); return Number.isSafeInteger(n) && n > 0 ? n : 0; };
export const heroesOf = (ctx, cs) => (ctx.account && typeof ctx.account.characters === 'function' ? ctx.account.characters() : [cs]);
/** What the Shop pays for one, or null. The hero's shop section names only what its bag holds; for the rest, the Market's own answer about the
    item (`s`) carries the same number as its lowest price (hr_market_items reads hr_hunt_vendor_value for both). */
export const shopBid = (cs, id, s) => { const shop = shopOf(cs); return shop && shop.bids.has(id) ? shop.bids.get(id) : s && s.floor !== null ? s.floor : null; };

/* ── SHORT TIMES: a column's, "3h ago", "6d" ── */
const MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR;
export function agoShort(at, now) {
  if (!Number.isFinite(at)) return '–';
  const d = Math.max(0, now - at);
  return d < MIN ? t('market.just_now') : d < HOUR ? t('market.mi_ago_m', { d: Math.floor(d / MIN) }) : d < DAY ? t('market.mi_ago_h', { d: Math.floor(d / HOUR) }) : t('market.mi_ago_d', { d: Math.floor(d / DAY) });
}
export function leftShort(at, now) {
  if (!Number.isFinite(at)) return '–';
  const d = at - now;
  return d <= 0 ? t('market.mi_returning') : d < 2 * DAY ? t('market.mi_left_h', { d: Math.max(1, Math.ceil(d / HOUR)) }) : t('market.mi_left_d', { d: Math.round(d / DAY) });
}

/* ── THE LEDGER'S LEAF ── */
/** A head row over ruled rows. `kind` names the column grid (iron-market.css .mk-g-<kind>); heads: [[label, class]]; the first column is the icon's.
 * @param {{ cls?: string, pick?: boolean, label?: string, more?: string }} [o] */
export const leafHtml = (kind, heads, list, o = {}) => '<div class="mk-lh mk-g-' + kind + '"><span></span>' + heads.map(([l, c]) => '<span class="' + (c || '') + '">' + esc(l) + '</span>').join('') + '</div>'
  + '<div class="mk-rows' + (o.cls ? ' ' + o.cls : '') + '"><ul data-l="' + list + '"' + (o.pick ? ' role="listbox"' : '') + ' aria-label="' + esc(o.label || heads[0][0]) + '"></ul><div class="mk-none" data-none="' + list + '" hidden><b></b></div>' + (o.more || '') + '</div>';

/** One ledger row's element: its icon, its name over a small line, then its cells. `a` its attributes; cells: [[key, class, html]].
 * @param {{ two?: boolean, plain?: boolean, rarity?: string, wanted?: boolean, art?: string }} [o] `art`: its icon's own drawing, for a row that is no one item (a Rare Wanted's slot). */
export const rowEl = (ctx, kind, icon, a, cells, o = {}) => element(ctx.doc, '<li class="mk-lr mk-g-' + kind + (o.two ? ' is-two' : '') + (o.two && o.wanted ? ' is-want' : '') + (o.plain ? ' is-plain' : '') + '"' + (o.plain ? '' : ' role="option" tabindex="-1"')
  + Object.entries(a || {}).map(([k, v]) => ' ' + k + '="' + esc(String(v)) + '"').join('') + '><span class="mk-ic">' + (o.art || itemIconHtml(ctx.glyphs, icon)) + '</span><span class="mk-nm' + (o.rarity ? ' is-' + o.rarity : '')
  + '"><b></b>' + (o.two ? '<small></small>' : '') + '</span>' + cells.map(([k, c, h]) => '<span class="' + (c || '') + '" data-c="' + k + '">' + (h || '') + '</span>').join('') + '</li>');
export const cell = (li, k) => li.querySelector('[data-c="' + k + '"]');
const LONG = 20;   // letters a name holds on one line over its small line; a longer one takes that line's place (iron-market.css .is-long)
export function setRow(li, name, small, on, dim) {
  text(li.querySelector('.mk-nm > b'), name);
  const s = li.querySelector('.mk-nm > small');
  if (s) { text(s, small); cls(li, 'is-long', name.length > LONG); }
  if (on !== undefined) { cls(li, 'is-sel', on); attr(li, 'aria-selected', String(on)); }
  cls(li, 'is-dim', !!dim);
}
/** What an empty list says ('' hides it); a press under it stays the view's own. */
export function noneIn(root, list, words) {
  const n = root.querySelector('[data-none="' + list + '"]');
  prop(n, 'hidden', !words);
  text(n.querySelector('b'), words);
}

/* ── LABEL AND VALUE ROWS ── */
/** terms: [label, value, tone]; tone 'gold' | 'warn'; no value: the label alone. Falsy entries are skipped. */
export const rowsHtml = (list) => list.filter(Boolean).map(([label, value, tone]) => (value === undefined || value === null
  ? '<div class="ik-row mk-line' + (tone === 'warn' ? ' is-warn' : '') + '"><b>' + esc(label) + '</b></div>'
  : IK.row(label, value, { tone: tone === 'gold' ? 'gold' : '', cls: tone === 'warn' ? 'is-warn' : '' }))).join('');

/** Why no hero of this account may trade yet, as a row; null when one may. */
export const gateRow = (sc) => (sc.locked && sc.rules && sc.rules.minLevel ? [t('market.mi_requires'), t('market.mi_gate', { level: whole(sc.rules.minLevel), skill: whole(sc.rules.minSkillLevel) }), 'warn'] : null);
export const closedRow = (sc) => (sc.closed ? [t('market.mi_closed'), null, 'warn'] : null);
export const lostRows = (what) => [[t('market.mi_conn_lost'), null, 'warn'], [what, t('market.mi_not_confirmed')]];
/** "Requires Level 10" when the hero on screen is under what `id` asks, as a warning row, or null: buying stays allowed, wearing waits. */
export const needRow = (cs, id) => { const need = rowNeed(cs, id); return need ? [need, null, 'warn'] : null; };
/** "Below Gold Reserve | Brannoc, 2,000 gp" for a hero of the account whose running hunt stops buying food above what is left, or null. */
export function reserveRow(ctx, left) {
  for (const c of heroesOf(ctx, null)) {
    const h = c ? huntOf(c) : null, s = h && !h.ended ? settingsOf(c) : null;
    if (s && Number.isSafeInteger(s.goldFloor) && s.goldFloor > left) return [t('market.mi_reserve'), t('market.mi_named', { name: nameOf(c) || t('market.hero'), value: gp(s.goldFloor) }), 'warn'];
  }
  return null;
}
/** What the purse keeps after `cost`, or what it lacks. */
export function purseRows(ctx, cs, cost) {
  const purse = goldOf(cs);
  if (purse === null) return [];
  const left = purse - cost;
  return left < 0 ? [[t('market.mi_not_enough'), t('market.mi_short', { gold: gp(-left) }), 'warn']] : [[t('market.mi_remaining'), gp(left), 'gold'], reserveRow(ctx, left)];
}

/* ── THE DEAL PANEL ── */
/** One number or word box. @param {{ cls?: string, type?: string, label?: string, max?: number }} [o] */
export const well = (act, o = {}) => '<label class="ik-search mk-well' + (o.cls ? ' ' + o.cls : '') + '"><input type="' + (o.type || 'number') + '"' + (o.type ? '' : ' min="1" step="1" inputmode="numeric"') + ' autocomplete="off" data-hs-act="' + act + '" aria-label="' + esc(o.label || '') + '"'
  + (o.max ? ' maxlength="' + o.max + '"' : '') + '></label>';
/** One labeled line. @param {{ cls?: string, f?: string }} [o] */
export const field = (label, html, o = {}) => '<div class="mk-fr' + (o.cls ? ' ' + o.cls : '') + '"' + (o.f ? ' data-f="' + o.f + '"' : '') + '><span class="mk-fl">' + esc(label) + '</span>' + html + '</div>';
export const press = (label, act, a = {}) => IK.btn(label, { act, attrs: a });
export const dealHtml = (controls = '') => '<section class="mk-deal ik-panel">' + (controls ? '<div class="mk-ctl">' + controls + '</div>' : '')
  + '<div class="mk-sum"><div class="mk-terms"></div><div class="mk-pay"><div class="mk-tot"><span></span><b class="ik-gold"></b></div><div class="mk-btns"><button type="button" class="hh-tool" data-b="back" hidden></button>'
  + '<button type="button" class="hh-tool mk-big" data-b="go"></button></div></div></div></section>';
function patchPress(b, o) {
  prop(b, 'hidden', !o);
  if (!o) return;
  attr(b, 'data-hs-act', o.act);
  for (const k of ['listing', 'wanted']) attr(b, 'data-' + k, (o.data && o.data[k]) || null);
  text(b, o.label);
  prop(b, 'disabled', !!o.off);
  attr(b, 'data-off-why', (o.off && o.why) || null);
  attr(b, 'aria-pressed', o.sel ? 'true' : null);
}
/** The panel's lower half: { terms, note, label, amount, back, go }. */
export function patchDeal(root, o) {
  const d = root.querySelector('.mk-deal');
  markup(d.querySelector('.mk-terms'), rowsHtml(o.terms) + (o.note ? '<p class="mk-note">' + esc(o.note) + '</p>' : ''));
  text(d.querySelector('.mk-tot > span'), o.label);
  text(d.querySelector('.mk-tot > b'), o.amount);
  patchPress(d.querySelector('[data-b="back"]'), o.back);
  patchPress(d.querySelector('[data-b="go"]'), o.go);
}
/** A typed field: the caller's value unless the player is in it. */
export function patchWell(root, doc, act, value, off) {
  const el = root.querySelector('[data-hs-act="' + act + '"]');
  if (doc.activeElement !== el) prop(el, 'value', String(value));
  prop(el, 'disabled', !!off);
}
export function patchChoice(root, act, name, picked, off) {
  for (const b of root.querySelectorAll('[data-hs-act="' + act + '"]')) { attr(b, 'aria-pressed', String(b.getAttribute(name) === String(picked))); prop(b, 'disabled', !!off); }
}

/* ── THE PICKED THING'S HEAD, AND THE SCALES ── */
export const headHtml = () => '<div class="mk-hd"><h3 class="mk-t"></h3><span class="mk-s"></span></div>';
export function patchHead(root, name, kind, rarity) {
  const h = root.querySelector('.mk-t');
  text(h, name);
  attr(h, 'data-rarity', rarity || null);
  text(root.querySelector('.mk-s'), kind);
}
/** The sheet's title shows its item's card, as its row does (./iron.js). */
export function nameCard(root, id) { const h = root.querySelector('.mk-t'); attr(h, 'data-hs-act', id ? 'mi-name' : null); attr(h, 'data-item', id || null); }
/** An item's icon url, off the one resolver every surface uses; null for a glyph. */
export const iconUrl = (ctx, id) => { const m = /src="([^"]+)"/.exec(itemIconHtml(ctx.glyphs, id)); return m ? new URL(m[1].replace(/&amp;/g, '&'), ctx.doc.baseURI).href : null; };
/** Goods and gold on the scales. o: { id, name, qty, total, price, typical, one, quiet }. */
export function weigh(v, o) {
  if (!v.scales) return;
  if (!o) { v.scales.weigh(null); return; }
  const off = o.price > 0 && o.typical > 0 ? Math.round((o.price / o.typical - 1) * 100) : null;
  v.scales.weigh({ key: typeof o.id === 'string' ? o.id : o.id.base, icon: iconUrl(v.ctx, o.id), px: true, qty: o.qty, total: o.total, price: o.price, typical: o.typical,
    left: o.one || !o.qty ? o.name : whole(o.qty) + ' ' + itemNameFor(o.id, o.qty), few: o.one || !o.qty ? '' : whole(o.qty), right: o.total ? gp(o.total) : '',
    midHead: off ? whole(Math.abs(off)) + '%' : '', mid: off === null ? (o.one || o.quiet ? '' : t('market.mi_no_sales')) : off ? t(off < 0 ? 'market.mi_below' : 'market.mi_above') : t('market.mi_at') });
}

/* ── THE MARKET AT A GLANCE: four figures, then the open listings beside 30 days of prices ── */
export const marketHtml = () => '<div class="mk-glance"></div><div class="mk-cols"><div class="mk-asks"><div class="mk-ah"><span>' + esc(t('market.for_sale')) + '</span><span>' + esc(t('market.how_many')) + '</span><span data-h="own"></span></div>'
  + '<div class="mk-scr"><ul data-l="asks"></ul></div></div>'
  + '<div class="mk-hist"><div class="mk-st" role="tablist">' + [['price', 'market.mi_price_history'], ['sales', 'market.mi_recent_sales']].map(([k, w]) => '<button type="button" class="mk-face" role="tab" data-hs-act="mi-sub" data-sub="' + k + '">' + esc(t(w)) + '</button>').join('') + '</div>'
  + '<div class="mk-chart"><canvas aria-label="' + esc(t('market.mi_price_history')) + '" role="img"></canvas><p class="mk-tipbox" hidden></p><p class="mk-nosales" hidden>' + esc(t('market.mi_no_sales')) + '</p></div>'
  + '<div class="mk-sales" hidden><div class="mk-ah"><span>' + esc(t('market.price_each')) + '</span><span>' + esc(t('market.how_many')) + '</span><span>' + esc(t('market.mi_sold')) + '</span></div><div class="mk-scr"><ul data-l="sales"></ul></div></div></div></div>';

const HOT = new WeakMap();   // a chart's canvas -> what it draws and the day under the pointer
function paintChart(cv) {
  const c = HOT.get(cv);
  drawChart(cv, c.days, c.typical, { sold: t('market.mi_sold'), past: t('market.mi_30_ago'), today: t('market.mi_today') }, c.hot);
  const tip = cv.parentNode.querySelector('.mk-tipbox'), d = c.hot >= 0 ? c.days[c.hot] : null, ago = 29 - c.hot;
  prop(tip, 'hidden', c.hot < 0);
  if (c.hot < 0) return;
  markup(tip, '<b>' + esc(ago === 0 ? t('market.mi_today') : t('market.mi_days_ago', { count: ago, n: whole(ago) })) + '</b>'
    + rowsHtml(d ? [[t('market.mi_avg_price'), gp(d.avg), 'gold'], [t('market.mi_price_range'), d.lo === d.hi ? gp(d.lo) : t('market.mi_range', { lo: whole(d.lo), hi: whole(d.hi) }), 'gold'], [t('market.mi_sold'), whole(d.qty)]] : [[t('market.mi_sold'), t('market.never_priced')]]));
  cls(tip, 'is-left', c.hot > 14);
}
function watchChart(cv) {
  const move = (hot) => { const c = HOT.get(cv); if (c && c.hot !== hot && c.days.some(Boolean)) { c.hot = hot; paintChart(cv); } };
  cv.addEventListener('mousemove', (e) => move(chartDayAt(cv, e.offsetX)));
  cv.addEventListener('mouseleave', () => move(-1));
}

/** What the Wanted listings pay: their price, or "Up to" it when several stand, because the server sends the highest price and one quantity for them all (town
    review T82: "29 gp, 6" was one at 29 gp and five at 15 gp). */
export const wantedAt = (bids, gold) => (bids.orders > 1 ? t('market.mi_up_to', { gold }) : gold);

/** Paint it for the item page `page` of `id`. `plan` the Buy plan (its lines are marked in the book), or null where nothing is bought here. */
export function patchMarket(root, v, id, page, plan) {
  const { sc, ctx, cs } = v, s = page ? page.item : sc.known.get(id) || null, now = Date.now(), none = t('market.never_yet'), bid = shopBid(cs, id, s);
  const facts = [[t('market.mi_typical'), !s ? '…' : s.typical === null ? t('market.never_priced') : gp(s.typical), s && s.typical !== null], [t('market.last_sold'), !s ? '…' : s.lastEach === null ? none : gp(s.lastEach), s && s.lastEach !== null],
    [t('market.mi_week'), page ? whole(priceSample(page).sales7d) : '…', false], [t('market.mi_shop_pays'), bid !== null ? gp(bid) : s ? none : '…', bid !== null]];
  markup(root.querySelector('.mk-glance'), facts.map(([l, w, g]) => '<div><span>' + esc(l) + '</span><b' + (g ? ' class="ik-gold"' : '') + '>' + esc(w) + '</b></div>').join(''));
  text(root.querySelector('[data-h="own"]'), plan ? t('market.mi_selected') : '');
  const bids = page ? page.bids : null, asks = page ? page.asks : [];
  /** @type {{ key: string, bids?: any, a?: any }[]} */
  const book = [...(bids ? [{ key: 'bids', bids }] : []), ...asks.map((a) => ({ key: String(a.each), a })), ...(asks.length ? [] : [{ key: 'none' }])];
  rows(root.querySelector('[data-l="asks"]'), book, {
    key: (x) => x.key,
    build: (x) => element(ctx.doc, '<li class="mk-ask' + (x.bids ? ' is-bids' : '') + '"><b class="' + (x.key === 'none' ? '' : 'ik-gold') + '"></b><span></span><span></span></li>'),
    patch: (li, x) => {
      const [price, qty, own] = li.children;
      if (x.bids) { text(price, wantedAt(x.bids, gp(x.bids.bestEach))); text(qty, whole(x.bids.qty)); text(own, t('market.want_head')); return; }
      if (!x.a) { text(price, !page ? t('market.mi_loading') : t('market.mi_no_sellers')); return; }
      text(price, gp(x.a.each)); text(qty, whole(x.a.qty));
      const mine = x.a.listings.filter((l) => l.mine), take = plan ? plan.lines.filter((l) => l.each === x.a.each).reduce((n, l) => n + l.qty, 0) : 0, key = mine.map((l) => l.id).join(',');
      cls(li, 'is-take', take > 0);
      if (own.getAttribute('data-keys') !== key) {
        attr(own, 'data-keys', key);
        own.innerHTML = '<b></b>' + (plan ? mine : mine.slice(0, 1)).map((l) => (plan ? '<button type="button" class="hh-tool is-link mk-lk" data-hs-act="mk-cancel" data-listing="' + esc(l.id) + '"></button>' : '<em>' + esc(t('shop.piece_yours')) + '</em>')).join(' ');
      }
      text(own.querySelector('b'), take ? whole(take) : '');
      for (const b of own.querySelectorAll('button')) { prop(b, 'disabled', sc.pending); text(b, cancelWord(sc, b.getAttribute('data-listing')) === t('controls.cancel') ? t('controls.cancel') : t('market.mi_confirm_cancel')); }
    },
  });
  const sub = sc.iron.sub, chart = root.querySelector('.mk-chart'), cv = chart.querySelector('canvas');
  for (const b of root.querySelectorAll('[data-hs-act="mi-sub"]')) attr(b, 'aria-selected', String(b.getAttribute('data-sub') === sub));
  prop(chart, 'hidden', sub !== 'price'); prop(root.querySelector('.mk-sales'), 'hidden', sub !== 'sales');
  const days = chartDays(page ? page.history : [], now), any = days.some(Boolean);
  prop(cv, 'hidden', !any); prop(chart.querySelector('.mk-nosales'), 'hidden', any || !page);
  if (sub === 'price' && any) {
    if (!HOT.has(cv)) watchChart(cv);
    const key = [id, page.at, s && s.typical, chart.clientWidth, chart.clientHeight].join(), had = HOT.get(cv);
    if (!had || had.key !== key) { HOT.set(cv, { key, days, typical: s ? s.typical : null, hot: -1 }); paintChart(cv); }
  }
  if (sub === 'sales') {
    const list = (page ? page.recent : []).filter((r) => r && Number.isFinite(Number(r.each)));
    rows(root.querySelector('[data-l="sales"]'), list.length || !page ? list.map((r, i) => ({ r, i })) : [{ i: 'none' }], {
      key: (x) => (x.r ? x.r.at + ':' + x.r.qty + ':' + x.i : 'none'),
      build: () => element(ctx.doc, '<li class="mk-ask"><b class="ik-gold"></b><span></span><span></span></li>'),
      patch: (li, x) => { text(li.children[0], x.r ? gp(Number(x.r.each)) : t('market.mi_no_sales')); text(li.children[1], x.r ? whole(Number(x.r.qty)) : ''); text(li.children[2], x.r ? agoShort(Date.parse(x.r.at), now) : ''); },
    });
  }
}
