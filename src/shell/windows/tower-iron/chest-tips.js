// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/tower-iron/chest-tips.js — THE HEARTH CHEST'S HOVERS: each number on the page, where it comes from.
//
// The tab's own listeners, on its root: a mouse over or the keyboard on a `data-ic-tip` shows the page's one card (../item-tip.js), an item's through
// the item card every window shows. Display only, read from the same page model as the page.
// ════════════════════════════════════════════════════════════════════════
import { whole } from '../../../render/format.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { t } from '../../../render/player-text.js';
import { CINDERS, TOWER_KEY_FAMILY, warmthPm } from '../../../data/chests.js';
import { SIGNATURES } from '../../../data/signatures.js';
import { boostRow, chancePpm } from '../../../core/chest-odds.js';
import { levelOf } from '../../../session/character-sections.js';
import { itemName } from '../../widgets/bits.js';
import { signatureShown } from '../tower-chest.js';
import { showTip, showHtml, hideTip } from '../item-tip.js';
import { pct, mult, spanWords, piecesOf } from './chest-model.js';
import { wasted } from './chest-view.js';

const T = (key, v) => t('hearthchest.' + key, v);
const line = (label, value) => '<p class="hw-tip-line is-row"><small>' + esc(label) + '</small>' + esc(value) + '</p>';
const say = (words) => '<p class="hw-tip-line">' + esc(words) + '</p>';
const card = (name, kind, body) => '<b class="hw-tip-name">' + esc(name) + '</b>' + (kind ? '<span class="hw-tip-kind">' + esc(kind) + '</span>' : '') + body;
const SLOT = Object.freeze({ body: 'slot_body', necklace: 'slot_necklace', pants: 'slot_pants' });
/** What a Signature is: "Signature Necklace". */
export const signatureKind = (id) => { const s = SIGNATURES[id]; return s && SLOT[s.slot] ? T('signature', { slot: T(SLOT[s.slot]) }) : t('item.rarity_signature'); };

/* a key: its chance, what it matches, what else its chest can hold, what it always holds, where it is found */
function keyCard(m, id) {
  const k = m.group.keys.find((x) => x.key === id);
  if (!k) return '';
  const armor = k.gear === 'armor', own = m.tw.chest.ownPm, h = k.helmetPm;
  return card(itemName(k.item), T(k.family === TOWER_KEY_FAMILY ? 'key_tower' : 'key_catacomb'), line(T(armor ? 'key_base_armor' : 'key_base_weapon'), pct(k.basePm * 1000))
    + (armor && h !== null ? line(t('catacomb.slot_helmet'), pct(h * 1000)) + line(t('catacomb.slot_boots'), pct(1000000 - h * 1000)) : '')
    + (own ? line(T(armor ? 'key_match_armor' : 'key_match_weapon'), pct(own * 1000)) : '') + (!armor && k.skillPlus ? line(T('key_bonus'), T('key_bonus_v', { n: k.skillPlus })) : '')
    + k.outfits.map((o) => line(itemName(o.item), pct(o.pm * 1000))).join('')
    + k.signatures.map((s) => { const x = signatureShown(s.signature); return x ? line(x.name, pct(s.ppm)) : ''; }).join('')
    + '<p class="hw-tip-cmp">' + esc(T('key_contents')) + '</p>' + Object.entries(k.inside).map(([i, q]) => line(itemName(i), '×' + whole(q))).join('')
    + line(T('key_from'), T(armor ? 'room' : 'floor', { n: k.from })));
}

function weekCard(m) {
  const f = m.fam;
  return card(T('tip_week'), T(f.family === TOWER_KEY_FAMILY ? 'key_tower' : 'key_catacomb'), line(T('opens_left'), T('of', { n: m.left, max: f.maxWeek }))
    + (m.resetsIn === null ? '' : line(T('tip_resets'), spanWords(m.resetsIn))) + (f.maxHeld ? line(T('tip_held'), T('of', { n: whole(f.held), max: whole(f.maxHeld) })) : '') + say(T('tip_week_note', { n: f.maxWeek })));
}

function boostCard(m, n) {
  const b = boostRow(m.k, n);
  if (!b) return '';
  return card(b.n ? T('tip_chance', { x: mult(b.pm) }) : T('tip_no_chance'), '', line(T(m.n > 1 ? 'first_chest' : 'this_chest'), pct(chancePpm(m.k, m.dry, b))) + (b.n ? line(T('tip_cost'), whole(b.cost)) : '')
    + (wasted(m, b) ? say(m.sure.n ? T('tip_adds_nothing', { x: mult(m.sure.pm) }) : T('tip_adds_none')) : '') + (b.n ? say(T('tip_stays')) : ''));
}

const CARDS = {
  key: keyCard, boost: (m, n) => boostCard(m, Number(n)), week: weekCard,
  base: (m) => card(T('base'), '', say(T('tip_base', { key: itemName(m.k.item) }))),
  warmth: (m) => card(T('warmth'), '', say(T('tip_warm_' + m.kind, { step: mult(m.stepPm) })) + say(T(m.k.family === TOWER_KEY_FAMILY ? 'tip_shared_tower' : 'tip_shared_catacomb'))),
  cinders: (m) => card(itemName(CINDERS), '', say(T('tip_cinders'))),
  final: (m) => { const raw = m.k.basePm * m.warmPm * m.boost.pm / 1000;
    return card(T('tip_final'), '', say(T('tip_sum', { base: pct(m.k.basePm * 1000), warmth: mult(m.warmPm), boost: mult(m.boost.pm), pct: raw > 1000000 ? mult(raw / 10) + '%' : pct(m.ppm) })) + (raw > 1000000 ? say(T('tip_limited')) : '')); },
  boosted: (m) => card(T('boost'), '', say(m.boost.n ? T('tip_per_chest', { n: whole(m.boost.cost) }) : T('tip_no_boost'))),
  spent: (m) => card(T('spent'), '', say(m.n > 1 ? T('tip_each', { n: whole(m.boost.cost), count: m.n }) : T('tip_per_chest', { n: whole(m.boost.cost) })) + (m.n > 1 ? say(T('tip_start', { n: whole(m.sum.upfront) })) : '')),
  found: () => card(T('found'), '', say(T('tip_found'))),
  sig: (m, id) => { const s = m.k.signatures.find((x) => x.signature === id), x = signatureShown(id);
    return x ? card(x.name, signatureKind(id), (s ? line(T('tip_per'), pct(s.ppm)) + say(T('tip_separate')) : '') + (SIGNATURES[id].tip ? say(SIGNATURES[id].tip) : '')) : ''; },
  log: (m, words) => card(T('warmth'), '', say(words)),
};

/* the item card, with this chest's own fact as its last row */
function itemCard(doc, el, m, kind, id) {
  const lv = levelOf(m.cs), rows = [];
  if (kind === 'piece') { const p = piecesOf(m.cs, m.tw, m.k).find((x) => x.item === id); if (p) rows.push([T('tip_share'), p.own ? T('tip_share_own', { pct: pct(Math.round(p.share * 1000000)) }) : pct(Math.round(p.share * 1000000))]); }
  if (kind === 'rare') { const o = m.k.outfits.find((x) => x.item === id); if (o) rows.push([T('tip_per'), pct(o.pm * 1000)]); }
  showTip(doc, el, id, { rows, level: lv ? lv.level : null });
}

/** Hovers on the tab's root, once. `read()` is the page's model now, or null. */
export function watchTips(root, read) {
  const doc = root.ownerDocument, at = (e) => (e.target && e.target.closest ? e.target.closest('[data-ic-tip]') : null);
  const show = (e) => {
    const el = at(e), m = el && root.contains(el) ? read() : null;
    if (!m) return;
    const name = el.getAttribute('data-ic-tip'), cut = name.indexOf(':'), kind = cut < 0 ? name : name.slice(0, cut), rest = cut < 0 ? '' : name.slice(cut + 1);
    if (['piece', 'rare', 'always', 'got'].includes(kind) && rest !== CINDERS) { itemCard(doc, el, m, kind, rest); return; }
    const html = rest === CINDERS ? CARDS.cinders(m) : Object.hasOwn(CARDS, kind) ? CARDS[kind](m, rest) : '';
    if (html) showHtml(doc, el, 'ic|' + html, () => html);
  };
  const hide = (e) => { const el = at(e); if (el && !(e.relatedTarget && el.contains(e.relatedTarget))) hideTip(doc); };
  for (const type of ['mouseover', 'focusin']) root.addEventListener(type, show);
  for (const type of ['mouseout', 'focusout']) root.addEventListener(type, hide);
}
/** Warmth after a chest, as the log's hover says it. */
export const warmthWords = (found, dryAfter) => (found ? T('warm_reset') : T('warm_rose', { x: mult(warmthPm(dryAfter)) }));
