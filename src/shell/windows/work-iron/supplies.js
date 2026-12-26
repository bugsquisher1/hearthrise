// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/work-iron/supplies.js — PARTY SUPPLIES (?ui=iron): WHAT THE PARTY USES, AND THE JOB THAT MAKES IT (economy audit 2026-12-24, change 1).
//
// Players bought 1.02M gold of store Turnip drinks while they held 127,000 Turnips: nothing said which job makes what the party drinks. This panel lists the food,
// drinks, arrows, bolts and runes the company used an hour over its hunts of the last 7 days (the jobs read's `use`, 1646-kit-real-hours.sql), a store supply counted
// under the crafted one it stands in for (src/data/supply-basics.js `partner`), with what is owned, how long that lasts and what a full hunting day still needs.
// Set Order opens the job on the board with that amount asked for; the server prices it, holds it to the materials and the work time, and checks it again at Start.
// Nothing here starts a job, spends or gates.
//
//   kitHead(title)  a heading with the panel's press at its end   ·   suppliesHtml()  the panel   ·   patchSupplies(panel, ctx, st, view, names)  draw it   ·   supplyRows(list, held, hours)  its rows. Pure
//   runesFirst(list)  the use with Shop runes the company can better counted under its own. Pure
//   partyUse(use, face)  how many of `face` the party uses an hour, the store's version counted in; 0 for none. Pure
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/bench.js';
import { text, cls, attr, prop, rows, element } from '../../../render/paint.js';
import { whole } from '../../../render/format.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { t } from '../../../render/player-text.js';
import { IK } from '../../../render/iron-kit.js';
import { TRADES } from '../../../data/trades.js';
import { ITEMS } from '../../../data/items.js';
import { runeTierOf, versionStep } from '../../../data/runes.js';
import { BASIC_EFFECT_SHARE, BASIC_SUPPLIES } from '../../../data/supply-basics.js';
import { STAMINA_MAX_MS } from '../../../data/hunt-sessions.js';
import { shutWords } from '../../job-words.js';
import { itemIconHtml, itemName } from '../../widgets/bits.js';
import { span } from '../shop-iron/parts.js';
import { perTryOf } from '../work-jobs.js';

const HOUR = 3600000;
/* crafted supply -> its store row */
const STORE = new Map(BASIC_SUPPLIES.map((b) => [b.partner, b]));

const isRune = (r) => runeTierOf(ITEMS[r.face]) > 0;
/* a job the company's trade Level, record or Workstation doesn't open */
const LOCKED = ['rung_locked', 'band_locked', 'bench_locked'];
/** THE RUNES THE COMPANY CAN MAKE IN PLACE OF THE SHOP'S. A Shop rune whose own job is locked is counted under the highest tier of its family that is open, as long as
    that one lands at least as much as the Shop's (its version step against the Shop's share of the higher one, src/data/runes.js): a Scored rune of one's own lands
    more than the Shop's Etched. { use: the hour's use with those moved, for: { [face]: the Shop's rune it takes the place of } }. Pure. */
export function runesFirst(list) {
  const use = { ...list.use }, stands = {}, runes = list.rows.filter(isRune), open = (r) => !!r.quote && !LOCKED.includes(r.quote.error), tier = (r) => runeTierOf(ITEMS[r.face]);
  for (const r of runes) {
    const shop = STORE.get(r.face), n = shop ? use[shop.id] : 0;
    if (!(n > 0) || open(r)) continue;
    const own = runes.filter((o) => ITEMS[o.face].family === ITEMS[r.face].family && tier(o) < tier(r) && open(o) && versionStep(tier(o)) >= versionStep(tier(r)) * BASIC_EFFECT_SHARE).sort((a, b) => tier(b) - tier(a))[0];
    if (!own) continue;
    use[own.face] = (use[own.face] || 0) + n;
    delete use[shop.id];
    stands[own.face] = shop.id;
  }
  return { use, for: stands };
}

export const partyUse = (use, face) => (use[face] || 0) + (STORE.has(face) ? use[STORE.get(face).id] || 0 : 0);

/* the server's open order at its max as { amount, made }, or its whole quote; null for a job it refuses */
const wholeOf = (r) => { const o = r.order, q = r.quote; return o ? (o.ok ? o : null) : q && q.ok ? { amount: q.count * perTryOf(r.id), made: q.made ?? q.count * perTryOf(r.id) } : null; };
/** The goods one ordered makes, on the server's own yield: under 1 where a job can fail. Pure. */
export const yieldOf = (r) => { const o = wholeOf(r); return o && o.amount > 0 && o.made > 0 ? Math.min(1, o.made / o.amount) : 1; };
/** The goods the materials held are enough for, whatever the work day allows; Infinity for a job that takes none. Pure. */
export function matsFor(r, held) {
  const o = r.order && r.order.ok ? r.order : null, needs = o ? o.needs : r.inputs || {}, per = o ? o.amount : perTryOf(r.id);
  return Math.min(...Object.entries(needs).filter(([, n]) => n > 0).map(([id, n]) => ((held[id] || 0) * per) / n), Infinity);
}

/** Is it the materials that hold the job to `most` goods, not the work day? The server's max is whole lots (12 Carrot Juice, a lot of two crops), so the
    materials left over from one that is held by them always make less than a lot more. Pure. */
export const matsBound = (r, held, most) => (matsFor(r, held) - ((r.order && r.order.ok && r.order.lot) || perTryOf(r.id))) * yieldOf(r) <= most;

/** Every supply the party used that a job makes: { r, per, owned, ms, need, most, shop }. What is short and can be made now first, then what is short, then the rest;
    in each the runes lead (no other supply gives a party as much for an hour of work: measured 2026-12-25), then the one that costs most gold an hour at the store. `shop`: the
    higher Shop rune it takes the place of (runesFirst), or undefined. */
export function supplyRows(list, held, hours) {
  const out = [], runes = runesFirst(list), use = runes.use;
  for (const r of list.rows) {
    const per = STORE.has(r.face) || use[r.face] > 0 ? partyUse(use, r.face) : 0;
    if (!(per > 0) || !TRADES[r.trade] || out.some((x) => x.r.face === r.face)) continue;
    const owned = held[r.face] || 0;
    out.push({ r, per, owned, ms: (owned / per) * HOUR, need: Math.max(0, Math.ceil(per * hours) - owned), most: (wholeOf(r) || { made: 0 }).made, shop: runes.for[r.face] });
  }
  const rank = (x) => (!x.need ? 2 : x.most > 0 ? 0 : 1), cost = (x) => x.per * (STORE.has(x.r.face) ? STORE.get(x.r.face).price : 0);
  return out.sort((a, b) => rank(a) - rank(b) || Number(isRune(b.r)) - Number(isRune(a.r)) || cost(b) - cost(a) || b.per - a.per);
}

export const kitHead = (title, cls) => '<div class="wk-kit-head">' + IK.sec(title, { cls }) + IK.btn(t('bench.kit'), { act: 'wkit', link: true, cls: 'wk-link wk-kit-go' }) + '</div>';

export const suppliesHtml = () => '<div class="wk-tiers wk-kit" hidden><div class="wk-tiers-head">' + IK.sec(t('bench.kit')) + IK.btn(t('bench.tiers_close'), { act: 'wkit-close' }) + '</div>'
  + '<p class="wk-tiers-note wk-kit-note"></p>'
  + '<div class="wk-kit-table"><div class="wk-kit-row is-head"><span></span><span>' + esc(t('bench.kit_item')) + '</span>' + ['bench.kit_rate', 'bench.kit_owned', 'bench.kit_lasts', 'bench.kit_need'].map((k) => '<span>' + esc(t(k)) + '</span>').join('') + '<span></span></div>'
  + '<ul class="wk-kit-list"></ul></div><p class="wk-kit-none"></p></div>';

const rowHtml = (doc, g, x) => element(doc, '<li class="wk-kit-row" data-id="' + esc(x.r.id) + '" data-wk-item="' + esc(x.r.face) + '"><span class="ik-sock wk-job-ic">' + itemIconHtml(g, x.r.face) + '</span><span class="wk-job-w"><b class="wk-job-name"></b><small class="wk-job-line"></small></span>'
  + '<b data-c="rate"></b><b data-c="owned"></b><b data-c="lasts"></b><b data-c="need"></b>' + IK.btn('', { act: 'wkit-go', attrs: { 'data-id': x.r.id } }) + '</li>');

/** `names.goods(row)`: a job's goods as the body names them. */
export function patchSupplies(panel, ctx, st, view, names) {
  prop(panel, 'hidden', !view.kit);
  if (!view.kit) return;
  const hours = STAMINA_MAX_MS[st.day && st.day.premium ? 'premium' : 'free'] / HOUR, list = supplyRows(st.list, st.held, hours), none = panel.querySelector('.wk-kit-none');
  text(panel.querySelector('.wk-kit-note'), t('bench.kit_note', { hours: span(hours * HOUR) }));
  prop(panel.querySelector('.is-head'), 'hidden', !list.length);
  rows(panel.querySelector('.wk-kit-list'), list, { key: (x) => x.r.id, build: (x) => rowHtml(panel.ownerDocument, ctx.glyphs, x), patch: (li, x) => {
    const set = (k, words) => text(li.querySelector('[data-c="' + k + '"]'), words), go = li.querySelector('button'), can = x.most > 0;
    text(li.querySelector('.wk-job-name'), names.goods(x.r));
    const said = !x.need ? '' : !can ? shutWords(st.cs, x.r) : x.most < x.need ? t(matsBound(x.r, st.held, x.most) ? 'bench.kit_most' : 'bench.kit_max', { n: whole(x.most) }) : '';
    text(li.querySelector('.wk-job-line'), [x.shop ? t('bench.kit_for', { name: itemName(x.shop) }) : '', said].filter(Boolean).join(' · ') || TRADES[x.r.trade].name);
    set('rate', whole(Math.max(1, Math.round(x.per))));
    set('owned', whole(x.owned));
    set('lasts', x.owned ? span(Math.max(60000, Math.round(x.ms / 60000) * 60000)) : t('bench.kit_out'));
    set('need', x.need ? whole(x.need) : t('bench.kit_full'));
    cls(li, 'is-full', !x.need);
    cls(li, 'is-out', !x.owned);
    text(go, t(can ? 'bench.kit_order' : 'bench.kit_view'));
    attr(go, 'data-n', String(x.need));
    prop(go, 'hidden', !x.need);
  } });
  text(none, list.length ? '' : t(st.list.loading ? 'controls.loading' : 'bench.kit_none'));
  prop(none, 'hidden', !!list.length);
}
