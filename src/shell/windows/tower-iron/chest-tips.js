// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/tower-iron/chest-tips.js — THE HEARTH CHEST'S HOVERS: each number on the page, where it comes from.
//
// The tab's own listeners, on its root: a mouse over or the keyboard on a `data-ic-tip` shows the page's one card (../item-tip.js), an item's through
// the item card every window shows. Display only, read from the same page model as the page.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/catacomb.js';
import '../../../data/text/late/hearthchest.js';
import { whole } from '../../../render/format.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { t } from '../../../render/player-text.js';
import { CINDERS, TOWER_KEY_FAMILY, warmthPm } from '../../../data/chests.js';
import { SIGNATURES } from '../../../data/signatures.js';
import { boostRow, chancePpm } from '../../../core/chest-odds.js';
import { levelOf } from '../../../session/character-sections.js';
import { itemName } from '../../widgets/bits.js';
import { playOf, signatureRuleOf } from '../../item-lore.js';
import { signatureShown } from '../tower-chest.js';
import { showTip, showHtml, hideTip } from '../item-tip.js';
import { pct, mult, spanWords, piecesOf, contentsOf } from './chest-model.js';
import { wasted } from './chest-view.js';

const line = (label, value) => '<p class="hw-tip-line is-row"><small>' + esc(label) + '</small>' + esc(value) + '</p>';
const para = (words) => '<p class="hw-tip-line">' + esc(words) + '</p>';
const card = (name, kind, body) => '<b class="hw-tip-name">' + esc(name) + '</b>' + (kind ? '<span class="hw-tip-kind">' + esc(kind) + '</span>' : '') + body;
const SLOT = Object.freeze({ body: 'hearthchest.slot_body', necklace: 'hearthchest.slot_necklace', pants: 'hearthchest.slot_pants' });
/** What a Signature is: "Signature Necklace". */
export const signatureKind = (id) => { const s = SIGNATURES[id]; return s && SLOT[s.slot] ? t('hearthchest.signature', { slot: t(SLOT[s.slot]) }) : t('item.rarity_signature'); };

/* a key: its chance, what it matches, what else its chest can hold, what it always holds, where it is found */
function keyCard(m, id) {
  const k = m.group.keys.find((x) => x.key === id);
  if (!k) return '';
  const armor = k.gear === 'armor', own = m.tw.chest.ownPm, h = k.helmetPm;
  return card(itemName(k.item), t(k.family === TOWER_KEY_FAMILY ? 'hearthchest.key_tower' : 'hearthchest.key_catacomb'), line(t(armor ? 'hearthchest.key_base_armor' : 'hearthchest.key_base_weapon'), pct(k.basePm * 1000))
    + (armor && h !== null ? line(t('catacomb.slot_helmet'), pct(h * 1000)) + line(t('catacomb.slot_boots'), pct(1000000 - h * 1000)) : '')
    + (own ? line(t(armor ? 'hearthchest.key_match_armor' : 'hearthchest.key_match_weapon'), pct(own * 1000)) : '') + (!armor && k.skillPlus ? line(t('hearthchest.key_bonus'), t('hearthchest.key_bonus_v', { n: k.skillPlus })) : '')
    + k.outfits.map((o) => line(itemName(o.item), pct(o.pm * 1000))).join('')
    + k.signatures.map((s) => { const x = signatureShown(s.signature); return x ? line(x.name, pct(s.ppm)) : ''; }).join('')
    + '<p class="hw-tip-cmp">' + esc(t('hearthchest.key_contents')) + '</p>' + contentsOf(k.inside).map(([i, q]) => line(itemName(i), '×' + whole(q))).join('')
    + line(t('hearthchest.key_from'), t(armor ? 'hearthchest.room' : 'hearthchest.floor', { n: k.from })));
}

function weekCard(m) {
  const f = m.fam;
  return card(t('hearthchest.tip_week'), t(f.family === TOWER_KEY_FAMILY ? 'hearthchest.key_tower' : 'hearthchest.key_catacomb'), line(t('hearthchest.opens_left'), t('hearthchest.of', { n: m.left, max: f.maxWeek }))
    + (m.resetsIn === null ? '' : line(t('hearthchest.tip_resets'), spanWords(m.resetsIn))) + (f.maxHeld ? line(t('hearthchest.tip_held'), t('hearthchest.of', { n: whole(f.held), max: whole(f.maxHeld) })) : '') + para(t('hearthchest.tip_week_note', { n: f.maxWeek })));
}

function boostCard(m, n) {
  const b = boostRow(m.k, n);
  if (!b) return '';
  return card(b.n ? t('hearthchest.tip_chance', { x: mult(b.pm) }) : t('hearthchest.tip_no_chance'), '', line(t(m.n > 1 ? 'hearthchest.first_chest' : 'hearthchest.this_chest'), pct(chancePpm(m.k, m.dry, b))) + (b.n ? line(t('hearthchest.tip_cost'), whole(b.cost)) : '')
    + (wasted(m, b) ? para(m.sure.n ? t('hearthchest.tip_adds_nothing', { x: mult(m.sure.pm) }) : t('hearthchest.tip_adds_none')) : '') + (b.n ? para(t('hearthchest.tip_stays')) : ''));
}

const CARDS = {
  key: keyCard, boost: (m, n) => boostCard(m, Number(n)), week: weekCard,
  base: (m) => card(t('hearthchest.base'), '', para(t('hearthchest.tip_base', { key: itemName(m.k.item) }))),
  warmth: (m) => card(t('hearthchest.warmth'), '', para(t('hearthchest.tip_warm_' + m.kind, { step: mult(m.stepPm) })) + para(t(m.k.family === TOWER_KEY_FAMILY ? 'hearthchest.tip_shared_tower' : 'hearthchest.tip_shared_catacomb'))),
  cinders: (m) => card(itemName(CINDERS), '', para(t('hearthchest.tip_cinders'))),
  final: (m) => { const raw = m.k.basePm * m.warmPm * m.boost.pm / 1000;
    return card(t('hearthchest.tip_final'), '', para(t('hearthchest.tip_sum', { base: pct(m.k.basePm * 1000), warmth: mult(m.warmPm), boost: mult(m.boost.pm), pct: raw > 1000000 ? mult(raw / 10) + '%' : pct(m.ppm) })) + (raw > 1000000 ? para(t('hearthchest.tip_limited')) : '')); },
  boosted: (m) => card(t('hearthchest.boost'), '', para(m.boost.n ? t('hearthchest.tip_per_chest', { n: whole(m.boost.cost) }) : t('hearthchest.tip_no_boost'))),
  spent: (m) => card(t('hearthchest.spent'), '', para(m.n > 1 ? t('hearthchest.tip_each', { n: whole(m.boost.cost), count: m.n }) : t('hearthchest.tip_per_chest', { n: whole(m.boost.cost) })) + (m.n > 1 ? para(t('hearthchest.tip_start', { n: whole(m.sum.upfront) })) : '')),
  found: () => card(t('hearthchest.found'), '', para(t('hearthchest.tip_found'))),
  sig: (m, id) => { const s = m.k.signatures.find((x) => x.signature === id), x = signatureShown(id);
    return x ? card(x.name, signatureKind(id), (s ? line(t('hearthchest.tip_per'), pct(s.ppm)) + para(t('hearthchest.tip_separate')) : '') + para(signatureRuleOf(id, null, playOf(m.cs)))) : ''; },
  log: (m, words) => card(t('hearthchest.warmth'), '', para(words)),
};

/* the item card, with this chest's own fact as its last row */
function itemCard(doc, el, m, kind, id) {
  const lv = levelOf(m.cs), rows = [];
  if (kind === 'piece') { const p = piecesOf(m.cs, m.tw, m.k).find((x) => x.item === id); if (p) rows.push([t('hearthchest.tip_share'), p.own ? t('hearthchest.tip_share_own', { pct: pct(Math.round(p.share * 1000000)) }) : pct(Math.round(p.share * 1000000))]); }
  if (kind === 'rare') { const o = m.k.outfits.find((x) => x.item === id); if (o) rows.push([t('hearthchest.tip_per'), pct(o.pm * 1000)]); }
  showTip(doc, el, id, { rows, level: lv ? lv.level : null });
}

/** Hovers on the tab's root, once. `read()` is the page's model now, or null. */
export function watchTips(root, read) {
  const doc = root.ownerDocument, at = (e) => (e.target && e.target.closest ? e.target.closest('[data-ic-tip]') : null);
  let picked = null;   // the press just made, by its card's name (the page draws it anew): the card is away until the mouse comes back to it (the third party audit, 126: a key's card lay over the page it had changed)
  const show = (e) => {
    const el = at(e), quiet = picked && (e.type === 'focusin' || (el && el.getAttribute('data-ic-tip') === picked)), m = el && !quiet && root.contains(el) ? read() : null;   // the page gives the drawn key its focus back: no reason for a card
    if (!m) return;
    picked = null;
    const name = el.getAttribute('data-ic-tip'), cut = name.indexOf(':'), kind = cut < 0 ? name : name.slice(0, cut), rest = cut < 0 ? '' : name.slice(cut + 1);
    if (['piece', 'rare', 'always', 'got'].includes(kind) && rest !== CINDERS) { itemCard(doc, el, m, kind, rest); return; }
    const html = rest === CINDERS ? CARDS.cinders(m) : Object.hasOwn(CARDS, kind) ? CARDS[kind](m, rest) : '';
    if (html) showHtml(doc, el, 'ic|' + html, () => html);
  };
  const hide = (e) => { const el = at(e); if (el && !(e.relatedTarget && el.contains(e.relatedTarget))) { if (e.type === 'mouseout') picked = null; hideTip(doc); } };
  root.addEventListener('click', (e) => { const el = at(e); if (el && el.closest('button')) { picked = el.getAttribute('data-ic-tip'); hideTip(doc); } });
  root.addEventListener('keydown', () => { picked = null; });
  for (const type of ['mouseover', 'focusin']) root.addEventListener(type, show);
  for (const type of ['mouseout', 'focusout']) root.addEventListener(type, hide);
}
/** Warmth after a chest, as the log's hover says it. */
export const warmthWords = (found, dryAfter) => (found ? t('hearthchest.warm_reset') : t('hearthchest.warm_rose', { x: mult(warmthPm(dryAfter)) }));
