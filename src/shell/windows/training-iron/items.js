// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/training-iron/items.js — THE TRAINING ITEMS (?ui=iron): what one is worth, the hours left, the sealed ones, the switch and
// the Arms Master's two sizes. The presses are ../training.js's own (gear-use, gear-open, gear-buy, gear-yes, gear-no): one intent each.
//
// Every count, hour and price is the server's `training` section. Buy asks first, at the price shown.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/yard.js';
import { IK } from '../../../render/iron-kit.js';
import { whole } from '../../../render/format.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { itemIconHtml, itemName } from '../../widgets/bits.js';
import { t } from '../../../render/player-text.js';
import { offersFor } from '../../../session/training-sections.js';
import { TRAINING_GEAR, trainingGearId } from '../../../data/training.js';
import { skillWord } from '../../training-words.js';
import { pickHtml, span, tipHtml, tipOn } from './parts.js';

const DAY_MS = 86400000, HOUR = 3600000;

/* the skill with and without its item */
function versusHtml(p) {
  const f = p.forecast, next = f.now.level + 1;
  const line = (k, a, b) => '<span>' + esc(k) + '</span><b>' + esc(a) + '</b><b class="is-item">' + esc(b) + '</b>';
  return '<div class="tr-vs"><span></span><em>' + esc(t('yard.no_item')) + '</em><em class="is-item">' + esc(t('yard.with_item')) + '</em>' + line(t('yard.xp_h'), whole(f.xpH), whole(Math.round(f.xpH * p.pm / 1000)))
    + (f.plainMs === null || f.itemMs === null ? '' : line(t('yard.time_to', { skill: skillWord(p.skill), level: next }), span(f.plainMs), span(f.itemMs))) + '</div>';
}

function itemTip(p, hours) {
  const f = p.forecast, next = f ? f.now.level + 1 : 0, v = { skill: skillWord(p.skill), level: next };
  /* one item of this size, from where the skill stands now */
  const one = f && f.plainMs !== null ? (hours * HOUR >= f.itemMs ? f.itemMs : f.plainMs - hours * HOUR * (p.pm / 1000 - 1)) : null;
  return tipHtml(TRAINING_GEAR.names[p.skill], !f ? [] : [[t('yard.xp_normal'), whole(f.xpH)], [t('yard.xp_boosted'), whole(Math.round(f.xpH * p.pm / 1000))]].concat(one === null ? [] : [[t('yard.to_normal', v), span(f.plainMs)], [t('yard.to_boosted', v), span(one)]]),
    [t('yard.tip_item', { skill: skillWord(p.skill) })], t('yard.item_kind', { hours }));
}

/* "12h ×1, 24h ×2": the sealed ones by size */
function heldWords(list) {
  const by = new Map();
  for (const h of list) by.set(h.hours, (by.get(h.hours) || 0) + h.qty);
  return [...by].sort((a, b) => a[0] - b[0]).map(([hours, n]) => t('yard.held', { hours, n: whole(n) })).join(', ') || t('yard.none');
}

function heldRow(p, tips, id, label, list, line) {
  const first = list[0], busy = p.g.bankedMs > 0;
  const press = first ? '<span' + tipOn(tips, id + '-open', () => tipHtml(t('yard.open_item'), [], [busy ? t('yard.open_off') : t('yard.tip_open', { item: itemName(first.item) })])) + '>'
    + IK.btn(t('yard.open_item'), { act: 'gear-open', off: busy || p.sc.pending, attrs: { 'data-item': first.item } }) + '</span>' : '';
  return '<div class="ik-row tr-held"' + tipOn(tips, id, () => tipHtml(label, list.map((h) => [itemName(h.item), whole(h.qty)]), [line])) + '><span>' + esc(label) + '</span><b>' + esc(heldWords(list)) + '</b>' + press + '</div>';
}

function buyHtml(p, tips) {
  const { sc, tr, view } = p, offers = offersFor(tr, p.skill), o = offers.find((x) => x.hours === view.size) || offers[0];
  if (!o) return '';
  /* an ask whose row the server no longer offers at that price is dropped */
  if (sc.ask && !offers.some((x) => x.item === sc.ask.item && x.price === sc.ask.price)) sc.ask = null;
  if (sc.ask) {
    return '<span class="tr-ask" role="alertdialog" aria-label="' + esc(t('yard.buy_ask', { gold: whole(sc.ask.price) })) + '"><span>' + esc(t('yard.buy_ask', { gold: whole(sc.ask.price) })) + '</span>'
      + IK.btn(t('controls.buy'), { act: 'gear-yes', sel: true, off: sc.pending }) + IK.btn(t('controls.cancel'), { act: 'gear-no' }) + '</span>';
  }
  const why = p.locked || offWords(p, o), max = tr.shop.max;
  return pickHtml({ id: 'size', label: t('yard.size'), on: o.hours, open: view.open === 'size', up: true, off: sc.pending, opts: offers.map((x) => [x.hours, t('yard.hours_h', { n: x.hours }), t('yard.price', { gold: whole(x.price) })]) })
    + '<span' + tipOn(tips, 'buy', () => tipHtml(TRAINING_GEAR.names[p.skill], max === null ? [] : [[t('yard.bought_today'), t('yard.of', { n: tr.shop.today, total: max })]], [t('yard.tip_buy')], t('yard.item_kind', { hours: o.hours }))) + '>'
    + IK.btn(t('yard.buy_for', { gold: whole(o.price) }), { act: 'gear-buy', off: sc.pending || !!why, attrs: { 'data-item': o.item } }) + '</span>';
}

/* why no item can be bought now, from the server's day and gold, or '' */
function offWords(p, o) {
  const s = p.tr.shop;
  if (s.max !== null && s.today >= s.max) return t('yard.items_limit', { time: span((Math.floor(p.now / DAY_MS) + 1) * DAY_MS - p.now) });
  return p.purse !== null && p.purse < o.price ? t('yard.items_short', { gold: whole(o.price - p.purse) }) : '';
}

/** The section, or '' when the server sends no item for this skill. */
export function itemsHtml(p, tips, glyphs) {
  const { tr, g, on, view, skill } = p;
  if (!tr.rate || !skill) return '';
  const offers = offersFor(tr, skill), o = offers.find((x) => x.hours === view.size) || offers[0], off = on && o ? offWords(p, o) : '';
  const head = '<div class="ik-sec tr-opt-head"><span>' + esc(t('yard.sec_items')) + '</span><i></i><span class="tr-scope">' + esc(t('yard.optional')) + '</span></div>';
  if (!on) return head + '<p class="tr-note">' + esc(t('yard.items_closed')) + '</p>';
  const boosted = !!(p.q && p.q.item);
  return head + '<p class="tr-note' + (off ? ' is-why' : '') + '">' + esc(off || t('yard.items_note')) + '</p>'
    + '<div class="tr-gear"><span class="ik-sock v0' + (boosted ? ' r-legendary' : '') + '"' + tipOn(tips, 'item', () => itemTip(p, o ? o.hours : view.size)) + '>' + itemIconHtml(glyphs, trainingGearId(skill, o ? o.hours : view.size)) + '</span>' + (p.forecast ? versusHtml(p) : '') + '</div>'
    + (!g ? '' : '<div class="ik-row"' + tipOn(tips, 'left', () => tipHtml(t('yard.hours_left'), [], [t('yard.tip_hours', { skill: skillWord(skill) })])) + '><span>' + esc(t('yard.hours_left')) + '</span><b' + (g.bankedMs > 0 && g.on ? ' class="is-gold"' : '') + '>' + esc(g.bankedMs > 0 ? span(g.bankedMs) : t('yard.none_hours')) + '</b></div>'
      + heldRow(p, tips, 'bag', t('yard.in_bag'), g.bag, t('yard.tip_bag')) + (g.stored.length ? heldRow(p, tips, 'storage', t('yard.in_storage'), g.stored, t('yard.tip_storage')) : ''))
    + '<div class="tr-buy">' + (g ? '<button type="button" class="tr-use" role="switch" aria-checked="' + g.on + '" data-hs-act="gear-use" data-skill="' + esc(skill) + '" data-tip="use"' + (p.sc.pending ? ' disabled' : '') + '><i></i>' + esc(t('yard.use_items')) + '</button>' : '') + buyHtml(p, tips) + '</div>';
}
export const useTip = () => tipHtml(t('yard.use_items'), [], [t('yard.tip_use')]);

