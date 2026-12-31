// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/clan-supply-pane.js — SUPPLY REQUESTS, A TAB OF THE CLAN WINDOW (?ui=iron; supabase/migrations/3903-clan-requests.sql).
//
//   sendsFor(s, q)     the amounts the viewer can send to a request: round ones, and all it can. Pure
//   patchSupply        drawn: the clan's open requests with the one picked beside them; or the picker: every good as its icon, a search, and an amount
//   actSupply          its presses: a request, Send, Request Supplies, a good, an amount, Request, Cancel Request (asks first)
//
// Every count is the server's (session/clan-supply.js supplyOf); what a press sends is checked there again.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/clansupply.js';
import '../../data/text/late/clanmap.js';
import { IK } from '../../render/iron-kit.js';
import { attr } from '../../render/paint.js';
import { gold, timeLeft, whole } from '../../render/format.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { t } from '../../render/player-text.js';
import { CLAN_REQUESTS, REQUEST_AMOUNTS } from '../../data/clan-requests.js';
import { serverNowOf } from '../../session/hunt-sections.js';
import { askSupply, cancelSupply, giveSupply, mostFor, readGoods } from '../../session/clan-supply.js';
import { kindWords } from '../item-lore.js';
import { refusalWords } from '../intent-words.js';
import { itemIconHtml, itemName } from '../widgets/bits.js';
import { attrsHtml, draw } from './social-iron/parts.js';

let GOODS = null;   // hr_clan_goods, once a page: a catalogue, the same for everyone
const goodsLeft = (s, worth) => Math.min(CLAN_REQUESTS.qtyMax, Math.floor(s.dayValue / Math.max(1, worth)));
const nTimes = (id, n) => t('clanmap.chest_value', { item: itemName(id), n: whole(n) });

export function sendsFor(s, q) {
  const most = mostFor(s, q), round = REQUEST_AMOUNTS.filter((n) => n < most);
  return most ? [...(round.length > 2 ? [round[Math.floor((round.length - 1) / 2)], round[round.length - 1]] : round), most] : [];
}

const iconOf = (ctx, id) => { const x = /src="([^"]+)"/.exec(itemIconHtml(ctx.glyphs, id)); return x ? x[1].replace(/&amp;/g, '&') : ''; };
function requestHtml(ctx, q, on, now) {
  return '<button type="button" class="so-req' + (on ? ' is-on' : '') + (q.me ? ' is-me' : '') + '"' + attrsHtml({ 'data-hs-act': 'cs-pick', 'data-id': q.id }) + ' aria-pressed="' + on + '">' + IK.sock({ icon: iconOf(ctx, q.item), v: 0 })
    + '<span class="so-req-n"><b>' + esc(itemName(q.item)) + '</b><small>' + esc(q.name) + '</small></span><span class="so-req-b">' + IK.bar('job', q.given / q.qty, t('clansupply.progress', { n: whole(q.given), of: whole(q.qty) })) + '<small>' + esc(timeLeft(Math.max(60000, q.endsMs - now))) + '</small></span></button>';
}
const limitRows = (s, now) => IK.sec(t('clansupply.today')) + (s.opensMs ? IK.row(t('clansupply.opens'), timeLeft(Math.max(60000, s.opensMs - now))) : IK.row(t('clansupply.sent'), t('clansupply.progress', { n: whole(s.sent), of: gold(s.dayValue) }))) + IK.row(t('clansupply.got'), t('clansupply.progress', { n: whole(s.got), of: gold(s.dayValue) }));

/** The page into its host; `foot(own, idle)` draws the window's foot with this page's presses. */
export function patchSupply(host, ctx, st, s, card, foot, chatBtn, repaint) {
  if (!host.firstElementChild) host.innerHTML = '<div class="so-cs-l"><div class="so-cs-top"></div><div class="so-cs-list"></div></div><div class="so-cs-side"></div>';
  const $ = (q) => host.querySelector(q), top = $('.so-cs-top'), btn = (words, act, o = /** @type {{ off?: boolean, primary?: boolean, attrs?: any }} */ ({})) => IK.btn(words, { act, off: st.pending || o.off, primary: o.primary, attrs: o.attrs });
  const form = st.supply || (st.supply = { picking: false, on: null, item: null, qty: 0, query: '' }), n = serverNowOf(ctx.character), now = Number.isFinite(n) ? n : Date.now();
  attr(host, 'data-pick', form.picking ? '' : null);
  if (form.picking) { patchPicker(ctx, st, form, s, { $, top, btn, card, foot, repaint }); return; }
  if (top.firstElementChild) top.textContent = '';
  const q = s.list.find((x) => x.id === form.on) || s.list.find((x) => mostFor(s, x) > 0) || s.list[0] || null, own = s.list.some((x) => x.me);
  draw($('.so-cs-list'), IK.sec(t('clansupply.open')) + (s.list.map((x) => requestHtml(ctx, x, x === q, now)).join('') || '<p class="so-none" title="' + esc(t('clansupply.none_yours')) + '">' + esc(t('clansupply.none')) + '</p>'));
  draw($('.so-cs-side'), (q ? IK.sec(itemName(q.item)) + IK.row(t('clansupply.by'), q.name) + IK.row(t('clansupply.needed'), whole(q.qty - q.given)) + IK.row(t('clansupply.held'), whole(q.have)) + IK.row(t('clansupply.worth'), gold(q.worth)) + IK.row(t('clansupply.ends'), timeLeft(Math.max(60000, q.endsMs - now)))
    + (q.gives.length ? IK.sec(t('clansupply.senders')) + q.gives.map((g) => IK.row(g.name, whole(g.qty))).join('') : '') : '') + limitRows(s, now));
  const sends = q ? sendsFor(s, q) : [];
  foot(chatBtn + (q && q.me ? btn(t('clansupply.cancel'), 'cs-cancel', { attrs: { 'data-id': q.id } }) : '') + (own ? '' : btn(t('clansupply.ask'), 'cs-ask', { off: s.asksLeft < 1, primary: !sends.length }))
    + sends.map((x, i) => btn(t('clansupply.give', { n: whole(x) }), 'cs-give', { primary: i === sends.length - 1, attrs: { 'data-id': q.id, 'data-n': x } })).join(''));
}

function patchPicker(ctx, st, form, s, { $, top, btn, card, foot, repaint }) {
  if (!top.firstElementChild) top.innerHTML = IK.search({ placeholder: t('clansupply.search'), label: t('clansupply.search'), value: form.query, attrs: { 'data-hs-act': 'cs-q' } });
  if (GOODS === null && !form.reading) {
    form.reading = true;
    readGoods(ctx.account).then((r) => { form.reading = false; if (r.ok) GOODS = r.goods.sort((a, b) => itemName(a.id).localeCompare(itemName(b.id))); else { form.picking = false; st.msg = refusalWords(r.error, 'clan'); } repaint(); });
  }
  const want = form.query.trim().toLocaleLowerCase(), shown = (GOODS || []).filter((g) => !want || itemName(g.id).toLocaleLowerCase().includes(want)), g = (GOODS || []).find((x) => x.id === form.item) || null;
  draw($('.so-cs-list'), IK.sec(t('clansupply.pick')) + (GOODS === null ? '<p class="so-none">' + esc(t('controls.loading')) + '</p>' : shown.length ? '<div class="so-cs-grid">' + shown.map((x) => {
    const tip = card('good:' + x.id, { name: itemName(x.id), sub: kindWords(x.id), rows: [[t('clansupply.worth'), gold(x.worth), 'gold']] });
    return IK.sock({ tag: 'button', icon: iconOf(ctx, x.id), alt: itemName(x.id), v: 0, sel: x === g, attrs: { 'data-hs-act': 'cs-item', 'data-tip': tip['data-tip'], 'data-id': x.id, 'aria-label': itemName(x.id) } });
  }).join('') + '</div>' : '<p class="so-none">' + esc(t('clansupply.no_match')) + '</p>'));
  const max = g ? goodsLeft(s, g.worth) : 0, amounts = g ? REQUEST_AMOUNTS.filter((n) => n <= max) : [], qty = g ? (amounts.includes(form.qty) ? form.qty : amounts[Math.min(3, amounts.length - 1)] || max) : 0;
  form.now = qty;
  draw($('.so-cs-side'), (g ? IK.sec(itemName(g.id)) + IK.row(t('clansupply.worth'), gold(g.worth)) + '<div class="so-pair"><span>' + esc(t('clansupply.amount')) + '</span></div>' + IK.choices((amounts.length ? amounts : [max]).map((n) => ({ id: String(n), label: whole(n), act: 'cs-qty', off: st.pending })), String(qty), { cls: 'so-cs-n' })
    + IK.row(t('clansupply.total'), t('clansupply.progress', { n: whole(qty * g.worth), of: gold(s.dayValue) })) : '') + IK.row(t('clansupply.left'), whole(s.asksLeft)));
  foot(btn(t('controls.back'), 'cs-back') + (g ? btn(t('clansupply.ask_go', { item: itemName(g.id), n: whole(qty) }), 'cs-go', { primary: true }) : ''));
}

/** True when the press was this page's. `run(promise, words)`: ./clan.js's settle; `wait(key, words, verb, go)`: the window's own way to ask. */
export function actSupply(ctx, st, s, action, ev, el, repaint, wait, run) {
  if (!action.startsWith('cs-')) return false;
  const form = st.supply;
  if (!form || !s) return true;
  if (action === 'cs-q') { if (ev.type !== 'input') return false; form.query = el.value; repaint(); return true; }   // a key press answered true would never reach the field
  if (ev.type !== 'click') return false;
  if (st.pending) return true;
  const id = el.getAttribute('data-id'), q = s.list.find((x) => x.id === id), again = () => { st.msg = ''; repaint(); return true; };
  if (action === 'cs-pick') { form.on = id; return again(); }
  if (action === 'cs-ask') { form.picking = true; form.query = ''; return again(); }
  if (action === 'cs-back') { form.picking = false; return again(); }
  if (action === 'cs-item') { form.item = id; return again(); }
  if (action === 'cs-qty') { form.qty = Number(id); return again(); }
  if (action === 'cs-go' && form.item && form.now) { run(askSupply(ctx.account, form.item, form.now).then((r) => { if (r.ok) { form.picking = false; form.on = null; } return r; }), t('clansupply.asked')); return true; }
  if (action === 'cs-cancel' && q) return wait('supply:' + id, t('clansupply.cancel_ask', { item: nTimes(q.item, q.qty) }), t('clansupply.cancel'), () => run(cancelSupply(ctx.account), t('clansupply.cancelled')));
  if (action === 'cs-give' && q) { form.on = id; run(giveSupply(ctx.account, ctx.character, id, Number(el.getAttribute('data-n'))), (r) => (r && r.paid ? t('clansupply.gave', { item: itemName(r.paid.item), n: whole(r.paid.qty), name: q.name }) : '')); }
  return true;
}
