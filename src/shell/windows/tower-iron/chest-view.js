// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/tower-iron/chest-view.js — THE HEARTH CHEST BEFORE A PRESS: on the left what a chest can hold and what this one costs, on the right
// the key, its chance as the one big number with the sum that makes it, the Cinder Boost and how many chests; the foot under both.
//
// Markup only, from ./chest-model.js readOf. TWO CHANCES NEVER READ AS ONE: "If a Weapon Is Found, Which One" is the share of finds, "Separate Chance
// per Chest" is rolled in every chest whatever else it holds. A hover's key is `data-ic-tip` (./chest-tips.js writes it).
// ════════════════════════════════════════════════════════════════════════
import { IK } from '../../../render/iron-kit.js';
import { whole, DASH, MINUS } from '../../../render/format.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { t, hasText } from '../../../render/player-text.js';
import { PIXEL_DIR } from '../../../data/item-art.js';
import { ITEMS } from '../../../data/items.js';
import { boostsOf, chancePpm, findSpread, untilFind } from '../../../core/chest-odds.js';
import { itemName } from '../../widgets/bits.js';
import { standingOf } from '../../item-standing.js';
import { metalWord } from '../../tower-stage.js';
import { signatureShown } from '../tower-chest.js';
import { pct, mult, metalOf, keysWords, piecesOf } from './chest-model.js';

const T = (key, v) => t('hearthchest.' + key, v);
export const icon = (id) => PIXEL_DIR + id + '.png';
const tip = (key) => ({ 'data-ic-tip': key });
/** An item's socket with its hover. `name` for what the catalogue lists under another name (a Signature). */
export const sock = (id, key, rarity, name) => IK.sock({ icon: icon(id), alt: name || itemName(id), rarity, v: 0, attrs: Object.assign({ tabindex: '0' }, tip(key)) });
/** An item's rarity as its socket's gem, the one its card names (a Tower weapon always carries a Trait, so it is Rare). */
export const rarityOf = (id) => { const s = standingOf(id); return s === 'rare' || s === 'very_rare' ? 'rare' : (ITEMS[id] && ITEMS[id].rarity) || null; };
/** Cinders gained or spent, signed. */
export const signed = (n) => (n < 0 ? MINUS : '+') + whole(Math.abs(n));
/** What a chest calls an item under its socket: the short word the approved window uses, its full name on the hover. */
const shortName = (id) => (hasText('hearthchest.short_' + id) ? T('short_' + id) : itemName(id));

const factHtml = (id, key, big, small, rarity) => '<div class="ic-fact">' + sock(id, key, rarity, small) + '<div><b>' + esc(big) + '</b>' + esc(small) + '</div></div>';

/** The left column: which piece, what is rolled apart, what is always there, the cost. */
export function leftHtml(m) {
  const { k, cs, tw, sum, n } = m, pieces = piecesOf(cs, tw, k), own = pieces.some((p) => p.own);
  const rare = k.outfits.map((o) => factHtml(o.item, 'rare:' + o.item, pct(o.pm * 1000), itemName(o.item), 'legendary'))
    .concat(k.signatures.map((s) => { const x = signatureShown(s.signature); return x ? factHtml(x.id, 'sig:' + s.signature, pct(s.ppm), x.name, 'legendary') : ''; }));
  const cost = m.boost.cost ? MINUS + whole(sum.spent) : T('none');
  return IK.sec(T('which_' + m.kind))
    + '<div class="ic-pieces" data-n="' + pieces.length + '">' + pieces.map((p) => '<div class="ic-piece' + (p.own ? ' is-own' : '') + '">' + sock(p.item, 'piece:' + p.item, rarityOf(p.item))
      + '<span>' + esc(pct(Math.round(p.share * 1000000))) + '</span></div>').join('') + '</div>'
    + '<p class="ic-note is-dim">' + esc(own ? T('own_' + m.kind, { pct: pct(tw.chest.ownPm * 1000) }) : T('even_' + m.kind)) + '</p>'
    + (rare.join('') ? IK.sec(T('separate')) + '<div class="ic-facts is-rare">' + rare.join('') + '</div>' : '')
    + IK.sec(T('every')) + '<div class="ic-facts">' + Object.entries(k.inside).map(([id, q]) => factHtml(id, 'always:' + id, '×' + whole(q), shortName(id), null)).join('') + '</div>'
    + IK.sec(T('total')) + '<div class="ic-costs">'
    + IK.row(T('keys'), k.heldAll ? T('keys_of', { n: whole(n), have: whole(k.heldAll) }) + ' ' + metalWord({ key: metalOf(k), name: k.name }) : T('keys_none'), { tone: k.heldAll ? null : 'loss' })
    + IK.row(T('held'), whole(m.cinders), { tone: m.why && m.why.id === 'short' ? 'loss' : null })
    + IK.row(T('spent'), cost, { attrs: m.boost.cost ? tip('spent') : null })
    + IK.row(T('found'), '+' + whole(sum.found), { attrs: tip('found') })
    + IK.row(T('net'), signed(sum.net), { cls: sum.net < 0 ? 'is-hot' : '', tone: sum.net < 0 ? null : 'gold' })
    + IK.row(T('left'), sum.upfront > m.cinders ? DASH : whole(m.cinders + sum.net)) + '</div>';
}

/* the keys: a tab a kind, a plate a metal with how many are owned, or where its first one is found */
function keysHtml(m, busy) {
  const at = (k) => T(k.gear === 'armor' ? 'room' : 'floor', { n: k.from });
  return (m.groups.length > 1 ? IK.tabs(m.groups.map((g) => IK.tab(g.name, { on: g === m.group, act: 'ic-group', attrs: { 'data-group': g.id } })).join('')) : '')
    + '<div class="ic-keys" role="radiogroup" aria-label="' + esc(m.group.name) + '">' + m.group.keys.map((k) => '<button type="button" role="radio" class="ic-key' + (k.heldAll ? '' : ' is-none') + '" data-hs-act="ic-key" data-key="' + esc(k.key)
      + '" data-ic-tip="key:' + esc(k.key) + '" aria-checked="' + (k === m.k) + '"' + (busy ? ' disabled' : '') + '><img src="' + esc(icon(k.item)) + '" alt="" width="32" height="32"><b>' + esc(metalWord({ key: metalOf(k), name: k.name })) + '</b><span>'
      + esc(k.heldAll ? T('owned', { n: whole(k.heldAll) }) : at(k)) + '</span></button>').join('') + '</div>';
}

/* the chance: the number, and beside it what makes it; under it what the next chest has */
function chanceHtml(m) {
  const next = pct(chancePpm(m.k, m.dry + 1, m.boost)), x = (pm) => '<i>×</i>' + esc(mult(pm));
  /* one chest's rule in full, and in one line for a short screen, where several chests say it once, in their own odds (iron-chest.css) */
  const brief = m.ppm < 1000000 && m.n === 1 ? '<p class="ic-note is-brief">' + esc(T('many', { next })) + '</p>' : '';
  const words = m.ppm >= 1000000 ? T('sure', { next: pct(chancePpm(m.k, 0, m.boost)) }) : m.n > 1 ? T('many', { next }) : T('one_' + m.kind, { step: mult(m.stepPm), next });
  return IK.sec(T('sec_' + m.kind)) + '<div class="ic-chance' + (m.ppm >= 1000000 ? ' is-sure' : '') + '"><div class="ic-num" tabindex="0" data-ic-tip="final"><b>' + esc(pct(m.ppm)) + '</b><span>' + esc(T(m.n > 1 ? 'first_chest' : 'this_chest'))
    + '</span></div><div class="ic-sum">' + IK.row(T('base'), pct(m.k.basePm * 1000), { attrs: tip('base') })
    + IK.row(T('warmth'), x(m.warmPm), { html: true, cls: m.warmPm > 1000 ? 'is-hot' : '', attrs: tip('warmth') })
    + IK.row(T('boost'), x(m.boost.pm), { html: true, cls: m.boost.n ? 'is-hot' : '', attrs: tip('boosted') }) + '</div></div><p class="ic-note' + (brief ? ' is-long' : m.n > 1 ? ' is-again' : '') + '">' + esc(words) + '</p>' + brief;
}

/** Is a boost dearer than the one that already makes the next chest sure? */
export const wasted = (m, b) => !!m.sure && b.cost > m.sure.cost;

/* whether the boost is worth it: one that adds nothing, the cheapest sure one, or that none is needed */
function adviceHtml(m) {
  const s = m.sure, b = m.boost, first = m.n > 1 ? '_first' : '';
  if (!s) return '';
  const use = IK.btn(s.n ? T('use', { x: mult(s.pm) }) : T('remove'), { act: 'ic-boost', attrs: { 'data-n': s.n } }), price = { x: mult(b.pm), best: mult(s.pm), cost: whole(s.cost) };
  if (wasted(m, b)) return '<div class="ic-advice is-bad"><p>' + esc(s.n ? T('waste' + first, price) : T('waste_none' + first)) + '</p>' + use + '</div>';
  if (b.n === s.n) return '<div class="ic-advice"><p>' + esc(s.n ? T('best', { x: mult(s.pm) }) : T('best_none')) + '</p></div>';
  return '<div class="ic-advice"><p>' + esc(T('cheapest', { x: mult(s.pm), cost: whole(s.cost) })) + '</p>' + use + '</div>';
}

function boostHtml(m, sc, busy) {
  const told = m.n === 1 || sc.icInfo;
  return '<div class="ic-head">' + IK.sec(T('boost')) + IK.btn(T('what'), { act: 'ic-info', link: true, cls: m.n > 1 ? '' : 'is-spare', attrs: { 'aria-expanded': String(!!sc.icInfo), 'data-ic-tip': 'cinders' } }) + '</div>'
    + (told ? '<p class="ic-note' + (sc.icInfo ? '' : ' is-offer') + '">' + esc(T('info_' + m.kind)) + '</p>' : '')
    + '<div class="ic-boosts" role="group" aria-label="' + esc(T('boost')) + '">' + boostsOf(m.k).map((b) => '<button type="button" class="hh-tool ic-boost' + (wasted(m, b) ? ' is-waste' : '') + '" data-hs-act="ic-boost" data-n="' + b.n
      + '" data-ic-tip="boost:' + b.n + '" aria-pressed="' + (b.n === m.boost.n) + '"' + (busy ? ' disabled' : '') + '><b>' + esc(b.n ? T('times', { x: mult(b.pm) }) : T('none')) + '<u>' + esc(pct(chancePpm(m.k, m.dry, b))) + '</u></b><span>'
      + esc(b.n ? T('cost', { n: whole(b.cost) }) : T('free')) + '</span></button>').join('') + '</div>' + adviceHtml(m);
}

/* several chests: the chance of at least one find, and of each count; past four lines the rare tail is one line, "3 or More" */
function severalHtml(m) {
  const odds = findSpread(m.k, m.dry, m.boost, m.n), lines = odds.map((p, i) => [i, p]).filter(([, p]) => p >= 0.0005), said = (p) => pct(Math.round(Math.min(1, p) * 1000000));
  let more = false;
  while (lines.length > 4) { const [, p] = lines.pop(); lines[lines.length - 1][1] += p; more = true; }
  const top = Math.max(...lines.map(([, p]) => p)), after = chancePpm(m.k, 0, m.boost);
  return '<div class="ic-several"><div class="ic-least"><span>' + esc(T('at_least')) + '</span><b>' + esc(said(1 - odds[0])) + '</b><p class="ic-note is-dim">' + esc(T('until', { list: untilFind(m.k, m.dry, m.boost, m.n).map(pct).join(', ') }))
    + '<br>' + esc(after >= 1000000 ? T('after_sure') : T('after', { pct: pct(after) })) + '</p></div><div class="ic-odds"><span>' + esc(T('from_' + m.kind, { n: m.n })) + '</span>'
    + lines.map(([i, p], at) => '<div class="ic-odd"><span>' + esc(more && at === lines.length - 1 ? T('or_more', { n: i }) : i ? String(i) : T('no_finds')) + '</span><i><s style="width:' + Math.round((p / top) * 100) + '%"></s></i><b>' + esc(said(p)) + '</b></div>').join('') + '</div></div>';
}

function countHtml(m, busy) {
  const step = (words, n, off, label) => IK.btn(words, { act: 'ic-count', off: off || busy, attrs: { 'data-n': n, 'aria-label': label } });
  const week = m.fam ? '<span class="ic-week" tabindex="0" data-ic-tip="week"><span>' + esc(T('opens_left')) + '</span><span class="ic-embers" aria-hidden="true">'
    + Array.from({ length: m.fam.maxWeek }, (_, i) => '<i' + (i < m.left ? ' class="is-lit"' : '') + '></i>').join('') + '</span><b>' + esc(T('of', { n: m.left, max: m.fam.maxWeek })) + '</b></span>' : '';
  return IK.sec(T('sec_count'), { cls: 'is-count' }) + '<div class="ic-count">' + step(MINUS, m.n - 1, m.n < 2, T('fewer')) + '<b>' + m.n + '</b>' + step('+', m.n + 1, m.n >= m.most, T('more')) + step(T('max'), m.most, m.n >= m.most, T('most')) + week + '</div>'
    + (m.n > 1 ? severalHtml(m) : '');
}

/** The right column. */
export const rightHtml = (m, sc, busy) => keysHtml(m, busy) + chanceHtml(m) + boostHtml(m, sc, busy) + countHtml(m, busy);

/** The foot: what the press takes, or why it is off with the two ways on, and the press. `said` the last answer's words. */
export function footHtml(m, sc) {
  const w = m.why, words = sc.pending ? '' : sc.msg || (w && w.words), short = w && w.id === 'short' ? w : null, busy = !!sc.pending;
  const takes = m.boost.cost ? T('uses_both', { keys: keysWords(m.k, m.n), n: whole(m.sum.spent) }) : T('uses', { keys: keysWords(m.k, m.n) });
  const lower = short ? IK.btn(short.lower.n ? T('use', { x: mult(short.lower.pm) }) : T('remove'), { act: 'ic-boost', off: busy, attrs: { 'data-n': short.lower.n } }) : '';
  return '<p class="' + (words ? 'ic-why' : 'ic-uses') + '" role="status" aria-live="polite">' + esc(busy ? sc.msg : words || takes) + '</p>'
    + (short && short.fewer ? IK.btn(T('reduce', { n: short.fewer }), { act: 'ic-count', off: busy, attrs: { 'data-n': short.fewer } }) : '') + lower
    + IK.btn(m.n > 1 ? T('open_many', { n: m.n }) : T('open_one'), { act: 'ic-open', cls: 'is-primary', off: busy || !!w });
}
