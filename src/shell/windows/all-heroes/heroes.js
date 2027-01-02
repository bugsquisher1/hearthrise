// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/all-heroes/heroes.js — THE HEROES SIDE BY SIDE: each with its face, what it is doing, its worn set and its bag.
//
//   heroHtml()                      a column's skeleton (built once a hero)
//   patchHero(el, ctx, sc, cs)      draws it from the hero's own sections
// ════════════════════════════════════════════════════════════════════════
import { text, cls, attr, prop, markup } from '../../../render/paint.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { gold, shortTime, whole } from '../../../render/format.js';
import { t } from '../../../render/player-text.js';
import { IK } from '../../../render/iron-kit.js';
import { IMBUE_SLOTS } from '../../../data/imbue-rules.js';
import { equipmentOf, imbueSectionOf, roleOf, rulesOf } from '../../../session/item-sections.js';
import { levelOf } from '../../../session/character-sections.js';
import { wornPiecesOf } from '../../../session/piece-sections.js';
import { summaryOf } from '../../command-model.js';
import { roleName } from '../../role-name.js';
import { paintHead } from '../../hero-face.js';
import { bySlot, gearGroups, gearRead } from '../../gear-use.js';
import { paintFaces } from '../../widgets/gear-marks.js';
import { cellHtml, emptySlotHtml, spaces, slotLabel } from './cells.js';
import { noneWords } from './shelf.js';
import { WORN_ORDER, bagView, heroName } from './state.js';
import { outHunting } from '../../training-words.js';
import { spareAsk, spareSaleOf } from './sell.js';
import '../../../data/text/late/allheroes.js';
import '../../../data/text/late/gear.js';

const FACE = 22;   // the head's square, in art px (drawn at x2)
const IMBUED = Object.freeze([...new Set(Object.values(IMBUE_SLOTS))]);
const FULL_AT = 5;   // the bag says it is nearly full from this many free spaces

export function heroHtml() {
  return '<section class="ah-hero ik-panel"><header class="ah-hh"><canvas class="ah-face" width="44" height="44" aria-hidden="true"></canvas><div class="ah-who"><p class="ah-nm"><b></b><small></small></p><p class="ah-st"></p></div>'
    + '</header>'
    + '<div class="ah-upw" hidden></div><div class="ah-roll"><div class="ah-worn ik-grid" data-drop="worn"></div><ul class="ah-imb"></ul>'
    + '<div class="ah-body"><p class="ah-bh"><b>' + esc(t('allheroes.bag')) + '</b><span></span></p><p class="ah-held"></p><div class="ah-bag"><div class="ik-grid"></div><p class="ah-none"></p></div></div></div><p class="ah-say" aria-hidden="true"></p></section>';
}

const doing = (sum) => (sum.doing.kind === 'idle' ? t('allheroes.town') : sum.doing.text);

/** Equip Upgrades' plan for a hero, as the marks read it (../../gear-use.js). */
export const upgradesFor = (ctx, cs) => gearRead(ctx).plans.get(cs) || null;

const wornHtml = (ctx, sc, cs) => {
  const eq = equipmentOf(cs) || {}, rares = wornPiecesOf(cs);
  return WORN_ORDER.map((k) => (eq[k] ? cellHtml(ctx, cs, { key: 'w:' + cs.slot + ':' + k, id: eq[k], piece: rares[k] || null, eq: true }) : emptySlotHtml(k))).join('');
};
/* Equip Upgrades stands over the worn set, outside what scrolls: under it, a low screen showed neither it nor the upgrades (audit 87) */
function upHtml(ctx, sc, cs) {
  const plan = upgradesFor(ctx, cs), n = plan ? plan.picks.length : 0;
  return !n ? '' : IK.btn(t(sc.narrow ? 'allheroes.equip_all_short' : 'allheroes.equip_all_n', { n: whole(n) }), { act: 'ah-upgrades', cls: 'ah-up', off: !!sc.pending, attrs: { 'data-slot': cs.slot } });
}
/* the Imbuements tab shows, in place of the worn set, what each slot that takes one holds: its item, the imbuement in words and the hunting left */
function imbHtml(ctx, cs) {
  const s = imbueSectionOf(cs), worn = (s && s.worn) || {}, eq = equipmentOf(cs) || {}, rares = wornPiecesOf(cs);
  return IMBUED.map((k) => '<li>' + (eq[k] ? cellHtml(ctx, cs, { key: 'w:' + cs.slot + ':' + k, id: eq[k], piece: rares[k] || null, eq: true, plain: true }) : emptySlotHtml(k)) + '<div><span>' + esc(slotLabel(k)) + '</span><b' + (worn[k] ? '>' + esc(worn[k].name) : ' class="is-none">' + esc(t('allheroes.imbue_none'))) + '</b></div>'
    + (worn[k] ? '<u>' + esc(t('allheroes.imbue_left', { left: shortTime(worn[k].msLeft) })) + '</u>' : '') + '</li>').join('');
}

/* THE GEAR TAB SORTS A BAG BY WHAT TO DO WITH IT (Tyler 2026-12-25): what this hero can put on, what another hero can, what is a choice, what can go. Sell All sells
   exactly the squares under it, and asks first */
function groupsHtml(ctx, sc, cs, list, cell) {
  const g = gearGroups(ctx, cs, sc.sort === 'type' ? bySlot(list) : list), sale = spareSaleOf(cs, g.spare), asks = sc.ask === spareAsk(cs, sale);
  const head = (word, n, press = '') => '<p class="ah-gh"' + (word === 'gear.upgrades' || word === 'gear.others' ? ' data-up' : '') + '><b>' + esc(t(word)) + '</b><span>' + whole(n) + '</span>' + press + '</p>', part = (word, rows) => (rows.length ? head(word, rows.length) + rows.map(cell).join('') : '');
  const n = g.spare.reduce((sum, r) => sum + r.qty, 0), off = !!sc.pending || outHunting(cs) || !sale.lines.length;
  const sell = IK.btn(asks ? t('allheroes.sell_ask', { count: n, gold: gold(sale.total) }) : t('gear.sell_all'), { act: 'ah-spare', cls: 'ah-gsell', off, attrs: { 'data-slot': cs.slot, title: sale.lines.length ? gold(sale.total) : null } });
  return part('gear.upgrades', g.up) + part('gear.others', g.who) + part('gear.compare', g.keep.map((r) => ({ ...r, spare: false })))
    + (g.spare.length ? (asks ? '<p class="ah-gh is-ask">' + sell + '</p>' : head('gear.spare', n, sell)) + g.spare.map(cell).join('') : '') + part('gear.supplies', g.rest);
}

/** `said`: the page says every hero is out hunting, so no column does. */
export function patchHero(el, ctx, sc, cs, said = false) {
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
  /* worn gear is no answer to Food, Materials or Valuables: over the bag it hid what the tab was pressed for (the 50-party audit, 2026-12-26) */
  const dressed = sc.tab === 'all' || sc.tab === 'gear';
  prop(el.querySelector('.ah-worn'), 'hidden', !dressed);
  if (dressed) markup(el.querySelector('.ah-worn'), wornHtml(ctx, sc, cs));
  const press = dressed ? upHtml(ctx, sc, cs) : '', at = el.querySelector('.ah-upw');
  prop(at, 'hidden', !press);
  markup(at, press);
  prop(el.querySelector('.ah-imb'), 'hidden', !im);
  prop(el.querySelector('.ah-body'), 'hidden', im);
  if (im) { markup(el.querySelector('.ah-imb'), imbHtml(ctx, cs)); return; }
  const bag = bagView(cs, sc), rules = rulesOf(cs), free = bag.cap ? bag.cap - bag.used : null, tight = free !== null && free < FULL_AT, used = el.querySelector('.ah-bh span');
  text(used, bag.cap ? t(free <= 0 ? 'allheroes.full' : 'allheroes.used', { used: whole(bag.used), cap: whole(bag.cap) }) : '');
  cls(used, 'is-full', tight);
  text(el.querySelector('.ah-held'), out && !said ? t('allheroes.held_hunt') : '');
  const all = sc.tab === 'all' && !sc.query, box = el.querySelector('.ah-bag > .ik-grid');
  const cell = (r) => cellHtml(ctx, cs, Object.assign({ key: r.piece ? 'p:' + r.piece.id : 'b:' + slot + ':' + r.id, locked: !!rules && !r.piece && rules.locked.has(r.id) }, r));
  markup(box, (sc.tab === 'gear' ? groupsHtml(ctx, sc, cs, bag.list, cell) : bag.list.map(cell).join('')) + (all ? spaces(free || 0) : ''));
  paintFaces(box, ctx);
  text(el.querySelector('.ah-none'), bag.list.length ? '' : bag.used ? noneWords(sc) : t('allheroes.bag_empty'));
}

/** View Upgrades opens each hero's list at its upgrades: on a low screen the worn set fills the room they stand under. A bag with none stays at its worn set. */
export function rollToUpgrades(root) {
  for (const el of root.querySelectorAll('.ah-hero')) {
    const roll = el.querySelector('.ah-roll'), first = el.querySelector('.ah-gh[data-up]');
    if (first && roll.scrollHeight > roll.clientHeight) roll.scrollTop += first.getBoundingClientRect().top - roll.getBoundingClientRect().top;
  }
}
