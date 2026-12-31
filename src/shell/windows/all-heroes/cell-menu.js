// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/all-heroes/cell-menu.js — A SQUARE'S RIGHT-CLICK MENU ON THE ALL HEROES SCREEN (Tyler 2026-12-26: right-click does something or nothing,
// the same everywhere).
//
//   openCellMenu(ctx, el, sc, ev, press)   the item, or everything picked when the square is one of them: the panel's own presses (./aside.js), each with
//                                          the panel's own reason when it is off. `press(action, ev, button)` runs one as the panel does, so Sell and
//                                          Salvage still ask there first.
// Gear is put on a hero, anything else is given to one: one entry a hero, never both. How many, friends and Carry Over stay in the panel beside it.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/details.js';
import '../../../data/text/late/allheroes.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { t } from '../../../render/player-text.js';
import '../../../data/text/late/salvage.js';
import { salvages } from '../../../session/salvage.js';
import { gold } from '../../../render/format.js';
import { rowsFor } from '../../item-verdicts.js';
import { forWords } from '../../salvage-words.js';
import { closeFloatMenu, openFloatMenu } from '../float-menu.js';
import { isWorn } from '../inventory/item-facts.js';
import { entryHtml } from '../inventory/item-presses.js';
import { holdWhy } from './moves.js';
import { marketOff, priceOf, salePlan, sellOff, salvageList, salvageOff } from './sell.js';
import { heroesOf, heroName, nameIt, pickedOf, resolve } from './state.js';

/** The entries, as markup. `xs`: the one item, or all that is picked. */
export function cellEntries(ctx, sc, xs) {
  const one = xs.length === 1 ? xs[0] : null, busy = !!sc.pending, out = [];
  const add = (label, act, why, attrs) => out.push(entryHtml(label, act, busy, why || '', attrs));
  /* several: off only when none of them can go */
  const off = (place) => { const why = xs.map((x) => (x.locked && !one ? t('details.why_locked') : holdWhy(ctx, x, place))); return why.every(Boolean) ? why[0] : ''; };
  if (one && one.kind === 'w') add(t('controls.unequip'), 'ah-unequip', holdWhy(ctx, one, one.piece ? { rares: true } : { cs: one.cs }));
  if (one && isWorn(one.id)) {
    for (const r of rowsFor(one.piece || one.id, heroesOf(ctx), one.kind === 'w' ? { hero: one.cs.slot, slot: one.slot } : null)) {
      const cs = r.hero.cs;
      if (r.verdict === 'cannot' || r.verdict === 'worn' || r.copy) continue;
      add(t('details.equip_on', { hero: r.hero.name }), 'ah-equip', holdWhy(ctx, one, { cs, wear: r.slot }), { 'data-slot': cs.slot, 'data-eq': r.slot });
    }
  } else for (const cs of heroesOf(ctx)) if (!one || one.cs !== cs) add(t('details.give_to', { hero: heroName(cs) }), 'ah-move', off({ cs }), { 'data-to': cs.slot });
  if (one && one.piece && one.piece.stored) add(t('allheroes.to_rares'), 'ah-move', off({ rares: true }), { 'data-to': 'rares' });
  else if (!one || one.kind !== 's') add(t('controls.deposit'), 'ah-move', off({ store: null }), { 'data-to': 'store' });
  const salv = one ? [] : salvageList(ctx, xs);
  /* where a Rare can go for gold or for parts, each entry says what it gives */
  const sellWords = (total) => (total === null ? t('controls.sell') : t('details.sell_for', { gold: gold(total) })), plan = one ? null : salePlan(ctx, xs);
  if (!one) add(sellWords(salv.length && plan.n ? plan.total : null), 'ah-view', plan.n ? '' : t('details.why_no_sale'), { 'data-view': 'sell' });
  else if (one.kind !== 'w') {
    const sell = sellOff(ctx, one), parts = one.kind === 'p' && salvages(ctx.character, one.piece);
    add(sellWords(parts ? priceOf(ctx, one) : null), 'ah-view', sell && marketOff(ctx, one) ? sell : '', { 'data-view': 'sell' });
    if (parts) add(forWords(ctx.character, [one.piece]), 'ah-view', salvageOff(ctx, [one]), { 'data-view': 'salvage' });
  }
  if (salv.length) add(forWords(ctx.character, salv.map((x) => x.piece)), 'ah-view', salvageOff(ctx, salv), { 'data-view': 'salvage' });
  const locks = xs.filter((x) => x.piece || x.kind !== 'w'), all = locks.every((x) => x.locked);
  if (locks.length) add(t(one ? (all ? 'details.unlock' : 'details.lock') : all ? 'allheroes.unlock_all' : 'allheroes.lock_all'), 'ah-lock', '');
  return out.join('');
}

export function openCellMenu(ctx, el, sc, ev, press) {
  const several = sc.many || sc.sel.size > 1, xs = several ? pickedOf(ctx, sc) : [resolve(ctx, sc.pick)].filter(Boolean);
  if (!xs.length) return;
  const title = xs.length > 1 ? t('allheroes.picked', { count: xs.length }) : nameIt(xs[0]), r = el.getBoundingClientRect();
  openFloatMenu(ctx.doc, '<b class="hw-menu-title">' + esc(title) + '</b>' + cellEntries(ctx, sc, xs), ev.type === 'contextmenu' ? { x: ev.clientX, y: ev.clientY } : { x: r.left, y: r.bottom }, {
    label: title, alive: () => el.isConnected, onClose: () => {},
    onAct: (action, e, b) => { closeFloatMenu(ctx.doc); press(action, e, b); },
  });
}
