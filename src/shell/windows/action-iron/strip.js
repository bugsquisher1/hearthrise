// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/action-iron/strip.js — WHERE THE SLOT STANDS ON THE ACTION BAR (Configure Action, ?ui=iron; the owner's leftover screens, 2026-12-22).
//
// The part of the bar the picked action belongs to, in the approved bar's own groups (../../bar-groups.js): the two ability groups, or Food and Drink,
// or Ammunition. The open slot is lit and already shows the pick, so its place reads before it is saved; a + stands for a free slot; Use Earlier and
// Use Later change places with the next one in the order: one order through both ability groups. Every slot is the server's, or the loadout's copy while Loadouts hosts the window.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/ironhud.js';
import { barGroups, freeAfter } from '../../bar-groups.js';
import { editBar } from '../../bar-draft.js';
import { actionName, tabOf } from '../../action-facts.js';
import { actionIconHtml } from '../../widgets/bits.js';
import { IK } from '../../../render/iron-kit.js';
import { t } from '../../../render/player-text.js';
import { escapeHtml as esc } from '../../../utils/dom.js';

/* one more slot than this and the bar's cells close up (iron-action.css .is-many) */
const ROOMY = 12;
const view = (w) => (w ? { ...w, conditions: Array.isArray(w.conditions) ? w.conditions : [], empty: false } : { empty: true });

/**
 * The strip: { wires, slots, kind, lanes (the bar's ability groups for this role), groups: [{ id, name, at, next }], order (the slots it takes turns with, the open one among them), rank (a slot's
 * number), prev, next (its neighbors' slots, null at an end or before it is saved), lit (the group whose + is the open slot, null once it has a pick) }.
 * `tab`: the list on show, for a slot with no pick yet; `grp`: the group whose + was pressed.
 */
export function readStrip(cs, s, role, tab, grp) {
  const d = s.draft, picked = !!d.action.id, wires = editBar(cs) || [];
  const slots = wires.map((w, i) => view(i === s.open ? (picked ? d : null) : w)), plan = barGroups(slots, role);
  const kind = picked ? tabOf(d.action) : tab, sup = plan.supplies;
  const raw = kind === 'spells' ? plan.groups.map((g) => ({ id: g.id, name: t('ironhud.group_' + g.id), at: g.at }))
    : kind === 'food' ? [{ id: 'food', name: t('hud.food'), at: sup.food }, { id: 'drink', name: t('hud.drink'), at: sup.drink }]
      : [{ id: 'ammo', name: t('ironhud.ammo_used'), at: sup.ammo }];
  const free = plan.free.filter((i) => i !== s.open);
  /* the abilities are one line through both groups, and a new one goes under all of them; food and drink share one cooldown, so they are one line too */
  const under = (at) => Math.max(-1, ...(kind === 'spells' ? plan.abilities : at));
  const groups = raw.map((g) => ({ ...g, next: freeAfter(free, under(g.at)) }));
  const line = kind === 'food' ? sup.food.concat(sup.drink).sort((a, b) => a - b) : kind === 'ammo' ? sup.ammo : [...plan.rank.keys()];
  const at = line.indexOf(s.open);
  const saved = picked && !!wires[s.open] && tabOf(wires[s.open].action) === kind;
  return { wires, slots, kind, lanes: plan.groups, groups, order: line, rank: new Map(line.map((i, k) => [i, k + 1])), prev: saved && at > 0 ? line[at - 1] : null, next: saved && at >= 0 && at + 1 < line.length ? line[at + 1] : null,
    lit: picked ? null : (groups.find((g) => g.id === grp) || groups[0]).id };
}

/** The free slot `action` would take, an ability under every other and a supply beside its own kind, or null with all twenty in use. */
export function freeFor(cs, role, action) {
  const slots = (editBar(cs) || []).map(view), free = barGroups(slots, role).free;
  if (!free.length) return null;
  slots[free[0]] = view({ action });
  const plan = barGroups(slots, role), own = [plan.abilities, ...Object.values(plan.supplies)].find((at) => at.includes(free[0])).filter((i) => i !== free[0]);
  return freeAfter(free, Math.max(-1, ...own));
}

const cell = (i, on, inner, words, tip, cls, grp) => '<button type="button" class="ik-sock cfa-slot' + (on ? ' is-on' : '') + (cls ? ' ' + cls : '') + '"' + (on ? ' aria-current="true"' : '')
  + ' data-hs-act="cfg" data-x="slot" data-slot="' + i + '" data-grp="' + grp + '" data-focus="slot.' + i + '" data-tip="' + tip + '" aria-label="' + esc(words) + '">' + inner + '</button>';

/** The bar's cells, a group a heading. */
export function groupsHtml(ctx, p, open) {
  const many = p.groups.reduce((n, g) => n + g.at.length + 1, 0) > ROOMY;
  return p.groups.map((g) => '<section class="cfa-grp' + (many ? ' is-many' : '') + '"><h4>' + esc(g.name) + '</h4><div class="cfa-cells">'
    + g.at.map((i) => { const n = p.rank.get(i); return cell(i, i === open, actionIconHtml(ctx.glyphs, p.slots[i].action) + (n ? '<small class="cfa-pri">' + n + '</small>' : ''),
      actionName(p.slots[i].action) + ', ' + (n ? t('ironhud.priority') + ' ' + n : t('ironhud.ultimate')), 'slot.' + i, (n ? '' : 'is-ult ') + (p.slots[i].enabled === false ? 'is-out' : ''), g.id); }).join('')
    + (g.id === p.lit ? cell(open, true, '', t('ironhud.slot_empty'), 'free', 'is-empty', g.id) : g.next === null ? '' : cell(g.next, false, '', t('ironhud.slot_open'), 'free', 'is-empty is-plus', g.id))
    + '</div></section>').join('');
}

/** The slot's number and its two moves, '' before it has a pick and for an Ultimate, which goes first. */
export function priorityHtml(p, open) {
  if (!p.rank.has(open)) return '';
  const move = (x, words, sign, to) => IK.btn(sign, { act: 'cfg', cls: 'cfa-move', attrs: { 'data-x': 'move', 'data-to': to === null ? null : to, 'data-off': to === null, 'data-focus': x, 'data-tip': x, 'aria-label': words } });
  return '<span>' + esc(t('ironhud.priority')) + ' <b>' + p.rank.get(open) + '</b>' + (p.order.length > 1 ? ' / ' + p.order.length : '') + '</span>' + move('earlier', t('ironhud.earlier'), '◂', p.prev) + move('later', t('ironhud.later'), '▸', p.next);
}
