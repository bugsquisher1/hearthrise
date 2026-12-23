// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/tower-iron/chest-view.js — THE HEARTH CHEST BEFORE A PRESS: on the left what a chest can hold and what this one costs, on the right
// the key, its chance as the one big number with the sum that makes it, the Cinder Boost and how many chests; the foot under both.
//
// Markup only, from ./chest-model.js readOf. TWO CHANCES NEVER READ AS ONE: "If a Weapon Is Found, Which One" is the share of finds, "Separate Chance
// per Chest" is rolled in every chest whatever else it holds. A hover's key is `data-ic-tip` (./chest-tips.js writes it).
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/hearthchest.js';
import { IK } from '../../../render/iron-kit.js';
import { whole, DASH, MINUS } from '../../../render/format.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { t, hasText } from '../../../render/player-text.js';
import { boostRow, boostsOf, chancePpm, findSpread, untilFind } from '../../../core/chest-odds.js';
import { itemName, itemIconHtml } from '../../widgets/bits.js';
import { standingOf } from '../../item-standing.js';
import { metalWord } from '../../tower-stage.js';
import { signatureShown } from '../tower-chest.js';
import { pct, mult, metalOf, keysWords, piecesOf, contentsOf } from './chest-model.js';

/** An item's icon file, the one the game's own item icon draws (bits.js itemIconHtml). */
export const icon = (id) => (/src="([^"]+)"/.exec(itemIconHtml({}, id)) || ['', ''])[1];
const tip = (key) => ({ 'data-ic-tip': key });
/** An item's socket with its hover. `name` for what the catalogue lists under another name (a Signature). */
export const sock = (id, key, rarity, name) => IK.sock({ icon: icon(id), alt: name || itemName(id), rarity, v: 0, attrs: Object.assign({ tabindex: '0' }, tip(key)) });
/** The gem of a piece that stands out (a Tower weapon always carries a Trait, so it is Rare): the game's own standing, never the catalogue's. */
export const gemOf = (id) => { const s = standingOf(id); return s === 'signature' ? 'legendary' : s ? 'rare' : null; };
/** Cinders gained or spent, signed. */
export const signed = (n) => (n < 0 ? MINUS : '+') + whole(Math.abs(n));
/** What a chest calls an item under its socket: the short word the approved window uses, its full name on the hover. */
const shortName = (id) => (hasText('hearthchest.short_' + id) ? t('hearthchest.short_' + id) : itemName(id));

const factHtml = (id, key, big, small, rarity) => '<div class="ic-fact">' + sock(id, key, rarity, small) + '<div><b>' + esc(big) + '</b>' + esc(small) + '</div></div>';

/** The left column: which piece, what is rolled apart, what is always there, the cost. */
export function leftHtml(m) {
  const { k, cs, tw, sum, n } = m, pieces = piecesOf(cs, tw, k), own = pieces.some((p) => p.own);
  const rare = k.outfits.map((o) => factHtml(o.item, 'rare:' + o.item, pct(o.pm * 1000), itemName(o.item), 'legendary'))
    .concat(k.signatures.map((s) => { const x = signatureShown(s.signature); return x ? factHtml(x.id, 'sig:' + s.signature, pct(s.ppm), x.name, 'legendary') : ''; }));
  const cost = m.boost.cost ? MINUS + whole(sum.spent) : t('hearthchest.none');
  return IK.sec(t('hearthchest.which_' + m.kind))
    + '<div class="ic-pieces" data-n="' + pieces.length + '">' + pieces.map((p) => '<div class="ic-piece' + (p.own ? ' is-own' : '') + '">' + sock(p.item, 'piece:' + p.item, gemOf(p.item))
      + '<span>' + esc(pct(Math.round(p.share * 1000000))) + '</span></div>').join('') + '</div>'
    + '<p class="ic-note is-dim">' + esc(own ? t('hearthchest.own_' + m.kind, { pct: pct(tw.chest.ownPm * 1000) }) : t('hearthchest.even_' + m.kind)) + '</p>'
    + (rare.join('') ? IK.sec(t('hearthchest.separate')) + '<div class="ic-facts is-rare">' + rare.join('') + '</div>' : '')
    + IK.sec(t('hearthchest.every')) + '<div class="ic-facts">' + contentsOf(k.inside).map(([id, q]) => factHtml(id, 'always:' + id, '×' + whole(q), shortName(id), null)).join('') + '</div>'
    + IK.sec(t('hearthchest.total')) + '<div class="ic-costs">'
    + IK.row(t('hearthchest.keys'), k.heldAll ? t('hearthchest.keys_of', { n: whole(n), have: whole(k.heldAll) }) + ' ' + metalWord({ key: metalOf(k), name: k.name }) : t('hearthchest.keys_none'), { tone: k.heldAll ? null : 'loss' })
    + IK.row(t('hearthchest.held'), whole(m.cinders), { tone: m.why && m.why.id === 'short' ? 'loss' : null })
    + IK.row(t('hearthchest.spent'), cost, { attrs: m.boost.cost ? tip('spent') : null })
    + IK.row(t('hearthchest.found'), '+' + whole(sum.found), { attrs: tip('found') })
    + IK.row(t('hearthchest.net'), signed(sum.net), { cls: sum.net < 0 ? 'is-hot' : '', tone: sum.net < 0 ? null : 'gold' })
    + IK.row(t('hearthchest.left'), sum.upfront > m.cinders ? DASH : whole(m.cinders + sum.net)) + '</div>';
}

/* the keys: a tab a kind, a plate a metal with how many are owned, or where its first one is found */
function keysHtml(m, pending) {
  const at = (k) => t(k.gear === 'armor' ? 'hearthchest.room' : 'hearthchest.floor', { n: k.from });
  return (m.groups.length > 1 ? IK.tabs(m.groups.map((g) => IK.tab(g.name, { on: g === m.group, act: 'ic-group', attrs: { 'data-group': g.id } })).join('')) : '')
    + '<div class="ic-keys" role="radiogroup" aria-label="' + esc(m.group.name) + '">' + m.group.keys.map((k) => '<button type="button" role="radio" class="ic-key' + (k.heldAll ? '' : ' is-none') + '" data-hs-act="ic-key" data-key="' + esc(k.key)
      + '" data-ic-tip="key:' + esc(k.key) + '" aria-checked="' + (k === m.k) + '"' + (pending ? ' disabled' : '') + '><img src="' + esc(icon(k.item)) + '" alt="" width="32" height="32"><b>' + esc(metalWord({ key: metalOf(k), name: k.name })) + '</b><span>'
      + esc(k.heldAll ? t('hearthchest.owned', { n: whole(k.heldAll) }) : at(k)) + '</span></button>').join('') + '</div>';
}

/* the chance: the number, and beside it what makes it; under it what the next chest has */
function chanceHtml(m) {
  /* several chests are all opened with this boost; after a single one the next is told with no Cinders added, the number the page then shows */
  const then = m.n > 1 ? m.boost : boostRow(m.k, 0), next = pct(chancePpm(m.k, m.dry + 1, then)), x = (pm) => '<i>×</i>' + esc(mult(pm));
  /* one chest's rule in full, and in one line for a short screen, where several chests say it once, in their own odds (iron-chest.css) */
  const brief = m.ppm < 1000000 && m.n === 1 ? '<p class="ic-note is-brief">' + esc(t('hearthchest.many', { next })) + '</p>' : '';
  const words = m.ppm >= 1000000 ? t('hearthchest.sure', { next: pct(chancePpm(m.k, 0, then)) }) : m.n > 1 ? t('hearthchest.many', { next }) : t('hearthchest.one_' + m.kind, { step: mult(m.stepPm), next });
  return IK.sec(t('hearthchest.sec_' + m.kind)) + '<div class="ic-chance' + (m.ppm >= 1000000 ? ' is-sure' : '') + '"><div class="ic-num" tabindex="0" data-ic-tip="final"><b>' + esc(pct(m.ppm)) + '</b><span>' + esc(t(m.n > 1 ? 'hearthchest.first_chest' : 'hearthchest.this_chest'))
    + '</span></div><div class="ic-sum">' + IK.row(t('hearthchest.base'), pct(m.k.basePm * 1000), { attrs: tip('base') })
    + IK.row(t('hearthchest.warmth'), x(m.warmPm), { html: true, cls: m.warmPm > 1000 ? 'is-hot' : '', attrs: tip('warmth') })
    + IK.row(t('hearthchest.boost'), x(m.boost.pm), { html: true, cls: m.boost.n ? 'is-hot' : '', attrs: tip('boosted') }) + '</div></div><p class="ic-note' + (brief ? ' is-long' : m.n > 1 ? ' is-again' : '') + '">' + esc(words) + '</p>' + brief;
}

/** Is a boost dearer than the one that already makes the next chest sure? */
export const wasted = (m, b) => !!m.sure && b.cost > m.sure.cost;

/* whether the boost is worth it: one that adds nothing, the cheapest sure one, or that none is needed */
function adviceHtml(m) {
  const s = m.sure, b = m.boost, first = m.n > 1 ? '_first' : '';
  if (!s) return '';
  const use = IK.btn(s.n ? t('hearthchest.use', { x: mult(s.pm) }) : t('hearthchest.remove'), { act: 'ic-boost', attrs: { 'data-n': s.n } }), price = { x: mult(b.pm), best: mult(s.pm), cost: whole(s.cost) };
  if (wasted(m, b)) return '<div class="ic-advice is-bad"><p>' + esc(s.n ? t('hearthchest.waste' + first, price) : t('hearthchest.waste_none' + first)) + '</p>' + use + '</div>';
  if (b.n === s.n) return '<div class="ic-advice"><p>' + esc(s.n ? t('hearthchest.best', { x: mult(s.pm) }) : t('hearthchest.best_none')) + '</p></div>';
  return '<div class="ic-advice"><p>' + esc(t('hearthchest.cheapest', { x: mult(s.pm), cost: whole(s.cost) })) + '</p>' + use + '</div>';
}

function boostHtml(m, sc, pending) {
  const told = m.n === 1 || sc.icInfo;
  return '<div class="ic-head">' + IK.sec(t('hearthchest.boost')) + IK.btn(t('hearthchest.what'), { act: 'ic-info', link: true, cls: m.n > 1 ? '' : 'is-spare', attrs: { 'aria-expanded': String(!!sc.icInfo), 'data-ic-tip': 'cinders' } }) + '</div>'
    + (told ? '<p class="ic-note' + (sc.icInfo ? '' : ' is-offer') + '">' + esc(t('hearthchest.info_' + m.kind)) + '</p>' : '')
    + '<div class="ic-boosts" role="group" aria-label="' + esc(t('hearthchest.boost')) + '">' + boostsOf(m.k).map((b) => '<button type="button" class="hh-tool ic-boost' + (wasted(m, b) ? ' is-waste' : '') + '" data-hs-act="ic-boost" data-n="' + b.n
      + '" data-ic-tip="boost:' + b.n + '" aria-pressed="' + (b.n === m.boost.n) + '"' + (pending ? ' disabled' : '') + '><b>' + esc(b.n ? t('hearthchest.times', { x: mult(b.pm) }) : t('hearthchest.none')) + '<u>' + esc(pct(chancePpm(m.k, m.dry, b))) + '</u></b><span>'
      + esc(b.n ? t('hearthchest.cost', { n: whole(b.cost) }) : t('hearthchest.free')) + '</span></button>').join('') + '</div>' + adviceHtml(m);
}

/* several chests: the chance of at least one find, and of each count; past four lines the rare tail is one line, "3 or More" */
function severalHtml(m) {
  const odds = findSpread(m.k, m.dry, m.boost, m.n), lines = odds.map((p, i) => [i, p]).filter(([, p]) => p >= 0.0005), said = (p) => pct(Math.round(Math.min(1, p) * 1000000));
  let more = false;
  while (lines.length > 4) { const [, p] = lines.pop(); lines[lines.length - 1][1] += p; more = true; }
  const top = Math.max(...lines.map(([, p]) => p)), after = chancePpm(m.k, 0, m.boost);
  return '<div class="ic-several"><div class="ic-least"><span>' + esc(t('hearthchest.at_least')) + '</span><b>' + esc(said(1 - odds[0])) + '</b><p class="ic-note is-dim">' + esc(t('hearthchest.until', { list: untilFind(m.k, m.dry, m.boost, m.n).map(pct).join(', ') }))
    + '<br>' + esc(after >= 1000000 ? t('hearthchest.after_sure') : t('hearthchest.after', { pct: pct(after) })) + '</p></div><div class="ic-odds"><span>' + esc(t('hearthchest.from_' + m.kind, { n: m.n })) + '</span>'
    + lines.map(([i, p], at) => '<div class="ic-odd"><span>' + esc(more && at === lines.length - 1 ? t('hearthchest.or_more', { n: i }) : i ? String(i) : t('hearthchest.no_finds')) + '</span><i><s style="width:' + Math.round((p / top) * 100) + '%"></s></i><b>' + esc(said(p)) + '</b></div>').join('') + '</div></div>';
}

function countHtml(m, pending) {
  const step = (words, n, off, label) => IK.btn(words, { act: 'ic-count', off: off || pending, attrs: { 'data-n': n, 'aria-label': label } });
  const week = m.fam ? '<span class="ic-week" tabindex="0" data-ic-tip="week"><span>' + esc(t('hearthchest.opens_left')) + '</span><span class="ic-embers" aria-hidden="true">'
    + Array.from({ length: m.fam.maxWeek }, (_, i) => '<i' + (i < m.left ? ' class="is-lit"' : '') + '></i>').join('') + '</span><b>' + esc(t('hearthchest.of', { n: m.left, max: m.fam.maxWeek })) + '</b></span>' : '';
  return IK.sec(t('hearthchest.sec_count'), { cls: 'is-count' }) + '<div class="ic-count">' + step(MINUS, m.n - 1, m.n < 2, t('hearthchest.fewer')) + '<b>' + m.n + '</b>' + step('+', m.n + 1, m.n >= m.most, t('hearthchest.more')) + step(t('hearthchest.max'), m.most, m.n >= m.most, t('hearthchest.most')) + week + '</div>'
    + (m.n > 1 ? severalHtml(m) : '');
}

/** The right column. */
export const rightHtml = (m, sc, pending) => keysHtml(m, pending) + chanceHtml(m) + boostHtml(m, sc, pending) + countHtml(m, pending);

/** The foot: what the press takes, or why it is off with the two ways on, and the press. `said` the last answer's words. */
export function footHtml(m, sc) {
  const w = m.why, words = sc.pending ? '' : sc.msg || (w && w.words), short = w && w.id === 'short' ? w : null, pending = !!sc.pending;
  const takes = m.boost.cost ? t('hearthchest.uses_both', { keys: keysWords(m.k, m.n), n: whole(m.sum.spent) }) : t('hearthchest.uses', { keys: keysWords(m.k, m.n) });
  const lower = short ? IK.btn(short.lower.n ? t('hearthchest.use', { x: mult(short.lower.pm) }) : t('hearthchest.remove'), { act: 'ic-boost', off: pending, attrs: { 'data-n': short.lower.n } }) : '';
  return '<p class="' + (words ? 'ic-why' : 'ic-uses') + '" role="status" aria-live="polite">' + esc(pending ? sc.msg : words || takes) + '</p>'
    + (short && short.fewer ? IK.btn(t('hearthchest.reduce', { n: short.fewer }), { act: 'ic-count', off: pending, attrs: { 'data-n': short.fewer } }) : '') + lower
    + IK.btn(m.n > 1 ? t('hearthchest.open_many', { n: m.n }) : t('hearthchest.open_one'), { act: 'ic-open', cls: 'is-primary', off: pending || !!w });
}
