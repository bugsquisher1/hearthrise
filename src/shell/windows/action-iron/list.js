// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/action-iron/list.js — WHAT THE SLOT CAN DO (Configure Action, ?ui=iron; the owner's leftover screens, 2026-12-22).
//
// Abilities in two columns under the bar's own group names, then the locked ones with what each needs; food, drink and ammunition as tables with
// the shop's price. The rows and their numbers are ../../action-table.js tableOf's, the server's; what the hero can use now stands first and Show All
// adds the rest. The markup is written when the rows change; the pick, the tick and the light are patched on it, so no row is redrawn under a pointer.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/ability.js';
import '../../../data/text/late/configure.js';
import '../../../data/text/late/ironhud.js';
import { ABILITIES, areaSpec, heals, landsBlow, shells } from '../../../data/abilities.js';
import { ATTACK_KINDS } from '../../../data/condition-metrics.js';
import { dec } from '../../../data/lang.js';
import { ITEMS } from '../../../data/items.js';
import { RUNE_FAMILIES } from '../../../data/runes.js';
import { IK } from '../../../render/iron-kit.js';
import { gold, whole } from '../../../render/format.js';
import { attr, cls, markup } from '../../../render/paint.js';
import { t } from '../../../render/player-text.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { TABS } from '../../action-facts.js';
import { actionIconHtml, itemName } from '../../widgets/bits.js';

const TAB_NAME = Object.freeze({ spells: 'ironhud.abilities', food: 'ironhud.food_drink', ammo: 'ironhud.ammo_used' });
export const keyOf = (a) => (a && a.id ? a.type + ':' + a.id : '');
/** Is this row one the hero can use now? */
const usable = (r) => !r.locked && !r.none;

/** The rows on show: { rows, all (how many there are), more (is there a part to show or hide) }. `every`: Show All is pressed; the pick always stands,
    and a hero who can use none of them sees them all with what each needs. */
export function shownRows(table, picked, every) {
  const all = table.runs.flatMap((run) => run.rows), some = all.filter(usable);
  return { rows: every || !some.length ? all : all.filter((r) => usable(r) || r === picked), all: all.length, more: some.length > 0 && some.length < all.length };
}

/** The three lists, and Show All where some of this one is not usable now. */
export function tabsHtml(tab, shown, every) {
  return IK.tabs(TABS.map(([k]) => IK.tab(t(TAB_NAME[k]), { on: k === tab, act: 'cfg', attrs: { 'data-x': 'tab', 'data-tab': k, 'data-focus': 'tab.' + k } })).join(''), { attrs: { 'aria-label': t('hunting.kind_of_action') } })
    + (shown.more ? IK.btn(every ? t('configure.show_usable') : t('configure.show_all', { n: shown.all }), { act: 'cfg', link: true, cls: 'cfa-all', attrs: { 'data-x': 'every', 'data-focus': 'every' } }) : '');
}

const lock = (r) => (r.locked ? ' is-locked' : '');
const pressed = (r) => ' role="option" data-hs-act="cfg" data-x="pick" data-type="' + esc(r.action.type) + '" data-id="' + esc(r.action.id)
  + '" data-focus="pick.' + esc(keyOf(r.action)) + '"';
const tick = '<i class="cfa-tick" role="img" data-tip="held" aria-label="' + esc(t('ironhud.on_bar')) + '">✓</i>';

const familyOf = (id) => { const r = ABILITIES[id], f = r && r.rune && ITEMS[r.rune] ? ITEMS[r.rune].family : null; return f && RUNE_FAMILIES[f] ? RUNE_FAMILIES[f].label : ''; };
/* what a cast is for where it is no plain blow, in a word: a new player picked the second ability by its name alone (played 2026-12-30) */
export const kindOf = (id) => { const r = ABILITIES[id]; return !r ? '' : landsBlow(r) ? (r.type === 'area' || areaSpec(r) || r.spreads ? t('ability.kind_area') : '') : heals(r) ? t('ironhud.healing') : shells(r) ? t('ironhud.shield') : ''; };
/* `out`: the ability on the bar this one takes the place of, said before it is pressed (a player, 2026-12-25: "my skill goes away when i added other one") */
const abilityHtml = (ctx, r, out) => '<button type="button" class="cfa-ab' + lock(r) + '"' + pressed(r) + '>' + actionIconHtml(ctx.glyphs, r.action) + '<span><b>' + esc(r.name) + '</b><small>'
  + (out && !r.locked ? '<u class="is-swap">' + esc(t('configure.swaps', { name: out })) + '</u>' : r.locked ? esc(r.need || '') : (r.amount > 0 ? '<u class="is-mana">' + esc(t('configure.mana', { n: r.amount })) + '</u>' : '') + '<u>' + esc(r.cooldown) + '</u>' + esc(familyOf(r.action.id) || kindOf(r.action.id))) + '</small></span>' + tick + '</button>';
const part = (name, rows, ctx, outOf) => (rows.length ? IK.sec(name) + '<div class="cfa-two">' + rows.map((r) => abilityHtml(ctx, r, outOf(r.action.id))).join('') + '</div>' : '');

/* a supply's cells: what it restores or adds, its price, the price of a hundred, how many the hero can use */
const DASH = '—';
const stockWords = (r) => (r.carry === 'store' || (!(r.carry > 0) && r.price !== null) ? t('ironhud.shop') : r.carry === null ? DASH : whole(r.carry));
const cellsOf = (r) => (r.kind === 'ammo' ? [r.amount ? '+' + r.amount : DASH, r.free ? t('configure.free') : r.per === null ? DASH : gold(Math.round(r.per * 100)), stockWords(r)]
  : [r.amount === null ? DASH : whole(r.amount), r.price === null ? DASH : gold(r.price), r.per === null ? DASH : t('configure.gp', { n: dec((r.per * 100).toFixed(1)) }), stockWords(r)]);
const nameOf = (r) => (Object.hasOwn(ATTACK_KINDS, r.action.id) ? t('configure.equipped_ammo') : r.name);
const rowHtml = (ctx, r, worn) => {
  const under = r.locked ? r.need || '' : Object.hasOwn(ATTACK_KINDS, r.action.id) && worn ? itemName(worn) : '';
  return '<button type="button" class="cfa-row' + lock(r) + '"' + pressed(r) + '>' + actionIconHtml(ctx.glyphs, Object.hasOwn(ATTACK_KINDS, r.action.id) && worn ? { type: 'attack_with_item', id: worn } : r.action)
    + '<span><b>' + esc(nameOf(r)) + '</b>' + tick + (under ? '<small>' + esc(under) + '</small>' : '') + '</span>' + cellsOf(r).map((v) => '<span class="cfa-n">' + esc(v) + '</span>').join('') + '</button>';
};
const HEADS = Object.freeze({ food: ['hud.hp', 'configure.price', 'configure.per_100', 'ironhud.can_use'], drink: ['hud.mana', 'configure.price', 'configure.per_100', 'ironhud.can_use'],
  ammo: ['ironhud.damage', 'configure.per_100_shots', 'ironhud.can_use'] });
const RUN = Object.freeze({ food: 'hud.food', drink: 'hud.drink', ammo: 'ironhud.ammo_used' });

/**
 * Draw the list. `q`: { tab, shown (shownRows), groups (../../bar-groups.js groups, each { id, lanes }), worn, pick (the pick's key), onBar (the keys other
 * slots hold), outOf (an ability's id -> the name of the one on the bar it takes the place of, or ''), empty (what a list with no row says) }.
 */
export function patchList(host, ctx, q) {
  let h = '';
  if (q.tab === 'spells') {
    const free = q.shown.rows.filter(usable);
    h = q.groups.map((g) => part(t('ironhud.group_' + g.id), free.filter((r) => g.lanes.includes(ABILITIES[r.action.id].lane)), ctx, q.outOf)).join('') + part(t('configure.locked'), q.shown.rows.filter((r) => !usable(r)), ctx, q.outOf);
  } else {
    for (const kind of ['food', 'drink', 'ammo']) {
      const rows = q.shown.rows.filter((r) => r.kind === kind);
      if (rows.length) h += '<section class="cfa-run"><div class="cfa-head is-' + kind + '" aria-hidden="true"><b>' + esc(t(RUN[kind])) + '</b>' + HEADS[kind].map((k) => '<span>' + esc(t(k)) + '</span>').join('') + '</div>' + '<div class="cfa-table is-' + kind + '">' + rows.map((r) => rowHtml(ctx, r, q.worn)).join('') + '</div></section>';
    }
  }
  markup(host, h || (q.empty ? '<p class="cfa-none">' + esc(q.empty) + '</p>' : ''));
  for (const b of host.querySelectorAll('[data-x="pick"]')) {
    const k = b.getAttribute('data-type') + ':' + b.getAttribute('data-id');
    cls(b, 'is-on', k === q.pick);
    attr(b, 'aria-selected', String(k === q.pick));
    cls(b, 'is-held', q.onBar.has(k));
  }
}

/** Bring the pick into view: `top` the list starts over (another tab), else it moves only as far as it must. A list with room for one row keeps that
    row's top, under the table's heading. */
export function seePick(host, top) {
  if (top) host.scrollTop = 0;
  const on = host.querySelector('.is-on');
  if (!on) return;
  const a = host.getBoundingClientRect(), b = on.getBoundingClientRect(), run = on.closest('.cfa-run'), head = run ? run.firstElementChild.getBoundingClientRect().height : 0;
  const from = a.top + (a.height < 80 ? head : 24);
  if (b.bottom > a.bottom) host.scrollTop += Math.min(b.bottom - a.bottom + 4, b.top - from);
  else if (b.top < from) host.scrollTop -= from - b.top;
}
