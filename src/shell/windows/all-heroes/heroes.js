// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/all-heroes/heroes.js — THE HEROES SIDE BY SIDE: each with its face, what it is doing, its worn set and its bag.
//
//   heroHtml()                      a column's skeleton (built once a hero)
//   patchHero(el, ctx, sc, cs)      draws it from the hero's own sections
// ════════════════════════════════════════════════════════════════════════
import { text, cls, attr, prop, markup } from '../../../render/paint.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { shortTime, whole } from '../../../render/format.js';
import { t } from '../../../render/player-text.js';
import { IK } from '../../../render/iron-kit.js';
import { ITEMS } from '../../../data/items.js';
import { IMBUE_SLOTS } from '../../../data/imbue-rules.js';
import { equipmentOf, imbueSectionOf, roleOf, rulesOf } from '../../../session/item-sections.js';
import { levelOf } from '../../../session/character-sections.js';
import { wornPiecesOf } from '../../../session/piece-sections.js';
import { summaryOf } from '../../command-model.js';
import { roleName } from '../../role-name.js';
import { paintHead } from '../../hero-face.js';
import { rowNeed } from '../../gear-gate.js';
import { upgradeOf } from '../../widgets/upgrade-line.js';
import { cellHtml, emptySlotHtml, spaces, slotLabel } from './cells.js';
import { look, groups, bySlot, faces, slotOf } from './gear-look.js';
import { WORN_ORDER, bagView, heroName } from './state.js';
import { outHunting } from '../../training-words.js';
import '../../../data/text/late/allheroes.js';

const FACE = 22;   // the head's square, in art px (drawn at x2)
const IMBUED = Object.freeze([...new Set(Object.values(IMBUE_SLOTS))]);
const FULL_AT = 5;   // the bag says it is nearly full from this many free spaces

export function heroHtml() {
  return '<section class="ah-hero ik-panel"><header class="ah-hh"><canvas class="ah-face" width="44" height="44" aria-hidden="true"></canvas><div class="ah-who"><p class="ah-nm"><b></b><small></small></p><p class="ah-st"></p></div>'
    + '</header>'
    + '<div class="ah-roll"><div class="ah-worn ik-grid" data-drop="worn"></div><ul class="ah-imb"></ul>'
    + '<div class="ah-body"><p class="ah-bh"><b>' + esc(t('allheroes.bag')) + '</b><span></span></p><p class="ah-held"></p><div class="ah-bag"><div class="ik-grid"></div><p class="ah-none"></p></div></div></div><p class="ah-say" aria-hidden="true"></p></section>';
}

const doing = (sum) => (sum.doing.kind === 'idle' ? t('allheroes.town') : sum.doing.text);

/* the plan is read only when the hero's sections changed: it weighs every stack of the bag */
const PLANS = new WeakMap();
export function upgradesFor(cs) {
  const eq = equipmentOf(cs), had = PLANS.get(cs), at = cs.record;
  if (had && had.at === at && had.eq === eq) return had.plan;
  const plan = eq ? upgradeOf(cs) : null;
  PLANS.set(cs, { at, eq, plan });
  return plan;
}

const wornHtml = (ctx, sc, cs) => {
  const eq = equipmentOf(cs) || {}, rares = wornPiecesOf(cs);
  return WORN_ORDER.map((k) => (eq[k] ? cellHtml(ctx.glyphs, { key: 'w:' + cs.slot + ':' + k, id: eq[k], piece: rares[k] || null, eq: true, ctx, cs }) : emptySlotHtml(k))).join('') + upHtml(sc, cs);
};
/* Equip Upgrades stands at the end of the worn set, in the places left over there */
function upHtml(sc, cs) {
  const plan = upgradesFor(cs), n = plan ? plan.picks.length : 0;
  return !n ? '' : IK.btn(t(sc.narrow ? 'allheroes.equip_all_short' : 'allheroes.equip_all_n', { n: whole(n) }), { act: 'ah-upgrades', cls: 'ah-up', off: !!sc.pending, attrs: { 'data-slot': cs.slot } });
}
/* the Imbuements tab shows, in place of the worn set, what each slot that takes one holds: its item, the imbuement in words and the hunting left */
function imbHtml(ctx, cs) {
  const s = imbueSectionOf(cs), worn = (s && s.worn) || {}, eq = equipmentOf(cs) || {}, rares = wornPiecesOf(cs);
  return IMBUED.map((k) => '<li>' + (eq[k] ? cellHtml(ctx.glyphs, { key: 'w:' + cs.slot + ':' + k, id: eq[k], piece: rares[k] || null, eq: true, ctx, cs }) : emptySlotHtml(k)) + '<div><span>' + esc(slotLabel(k)) + '</span><b' + (worn[k] ? '>' + esc(worn[k].name) : ' class="is-none">' + esc(t('allheroes.imbue_none'))) + '</b></div>'
    + (worn[k] ? '<u>' + esc(t('allheroes.imbue_left', { left: shortTime(worn[k].msLeft) })) + '</u>' : '') + '</li>').join('');
}

export function patchHero(el, ctx, sc, cs) {
  const sum = summaryOf(cs, null), lv = levelOf(cs), out = outHunting(cs), im = sc.tab === 'imbue', role = roleOf(cs), slot = String(cs.slot);
  attr(el, 'data-slot', slot);
  attr(el, 'aria-label', heroName(cs));
  cls(el, 'is-out', out);
  paintHead(ctx.doc, el.querySelector('canvas'), cs, FACE);
  text(el.querySelector('.ah-nm b'), heroName(cs));
  text(el.querySelector('.ah-nm small'), !lv ? '' : role && role.id ? t('allheroes.level_role', { level: whole(lv.level), role: roleName(role.id) }) : t('allheroes.level', { level: whole(lv.level) }));
  const st = el.querySelector('.ah-st');
  text(st, doing(sum));
  attr(st, 'title', doing(sum));
  cls(st, 'is-hunt', sum.doing.kind === 'hunting');
  cls(st, 'is-work', !['hunting', 'idle'].includes(sum.doing.kind));
  prop(el.querySelector('.ah-worn'), 'hidden', im);
  if (!im) markup(el.querySelector('.ah-worn'), wornHtml(ctx, sc, cs));
  prop(el.querySelector('.ah-imb'), 'hidden', !im);
  prop(el.querySelector('.ah-body'), 'hidden', im);
  if (im) { markup(el.querySelector('.ah-imb'), imbHtml(ctx, cs)); return; }
  const bag = bagView(cs, sc), rules = rulesOf(cs), free = bag.cap ? bag.cap - bag.used : null, tight = free !== null && free < FULL_AT, used = el.querySelector('.ah-bh span');
  text(used, bag.cap ? t(free <= 0 ? 'allheroes.full' : 'allheroes.used', { used: whole(bag.used), cap: whole(bag.cap) }) : '');
  cls(used, 'is-full', tight);
  text(el.querySelector('.ah-held'), out ? t('allheroes.held_hunt') : '');
  const all = sc.tab === 'all' && !sc.query;
  const cell = (r) => cellHtml(ctx.glyphs, { key: 'b:' + slot + ':' + r.id, id: r.id, qty: r.qty, locked: !!rules && rules.locked.has(r.id), need: rowNeed(cs, r.id) ? ITEMS[r.id].reqLv : '', ctx, cs });
  const lk = look(), box = el.querySelector('.ah-bag > .ik-grid'), end = all ? spaces(free || 0) : '';
  cls(el, 'is-rack', lk === 'c');
  if (lk === 'b') {
    const [up, who, keep, spare, rest] = groups(ctx, cs, bag.list), h = (w, n, x = '') => '<p class="gl-h"><b>' + w + '</b><span>' + n + '</span>' + x + '</p>';
    markup(box, (up.length ? h('Upgrades', up.length) + up.map(cell).join('') : '') + (who.length ? h('For Other Heroes', who.length) + who.map(cell).join('') : '') + (keep.length ? h('To Compare', keep.length) + keep.map(cell).join('') : '')
      + (spare.length ? h('Spare Gear', spare.reduce((n, r) => n + r.qty, 0), '<button type="button" class="hh-tool gl-sell">Sell All</button>') + spare.map(cell).join('') : '') + (rest.length ? h('Supplies', rest.length) + rest.map(cell).join('') : '') + end);
  } else if (lk === 'c') {
    const eq = equipmentOf(cs) || {}, rares = wornPiecesOf(cs), left = new Set(bag.list), out = [];
    for (const k of WORN_ORDER) {
      if (k === 'ring2') continue;
      const s0 = k.replace(/\d$/, ''), mine = bySlot(bag.list.filter((r) => (slotOf(r.id) || '').replace(/\d$/, '') === s0));
      mine.forEach((r) => left.delete(r));
      if (!mine.length && !eq[k]) continue;
      out.push('<div class="gl-row">' + (eq[k] ? cellHtml(ctx.glyphs, { key: 'w:' + slot + ':' + k, id: eq[k], piece: rares[k] || null, eq: true, ctx, cs }) : emptySlotHtml(k)) + '<div class="gl-side">' + mine.map(cell).join('') + '</div></div>');
    }
    markup(box, out.join('') + [...left].map(cell).join(''));
  } else markup(box, (lk === 'a' ? bySlot(bag.list) : bag.list).map(cell).join('') + end);
  if (lk) faces(el, ctx);
  text(el.querySelector('.ah-none'), bag.list.length ? '' : t(bag.used ? 'allheroes.no_match' : 'allheroes.bag_empty'));
}
