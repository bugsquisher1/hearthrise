// ════════════════════════════════════════════════════════════════════════
// src/shell/widgets/consume-sockets.js — THE FOOD AND DRINK SOCKETS ON THE ACTION BAR.
//
// Tyler 2026-12-20: "food on the left and drink on the right where you set the conditions in there ... food or drink will also be
// the 1 and 2 priority and the player can choose which easily." The engine already runs food and drink in a lane of their own
// (core/hunt/conditions.js LANE_OF, consumables.js consume): the bar's consume rows, in bar order, share one wait (laneMs). So the
// sockets are a VIEW of those rows, never a second store of them, and the screen can never say one thing while the server does
// another (CLAUDE.md §6):
//   socket    the FIRST food row of the bar (left) and the first drink row (right): its icon, how many are left (or the store's
//             price a use), when it is used ("HP under 60%"), "+1 backup" when later rows of its kind take over as it runs out,
//             and a "1" or "2" badge, the order the engine tries them in (whichever row stands earlier on the bar)
//   swap      the arrow between them sends ONE bar intent: the consume rows change places so the other kind stands first, each
//             kind's own fallback order kept (firstPlan). The engine's one exception is said in the hover: while a drink is still
//             landing, food goes first anyway (consumables.js consumeOrder)
//   press     opens Configure action on that row (its conditions are set there), or, with none, on the first empty slot at the
//             Food & drink tab
//   ammo      beside Drink, for a hero whose weapon shoots (lane/ammo-clear, Tyler 2026-12-20: "have an Ammo icon on the action bar"): the
//             ammo it shoots when no condition holds (ammo-plan.js mainShot), how many it carries or what the store sells it for; a
//             press opens its ammo slot in Configure action (action-bar.js ammoSlotOf)
// The backups stay ordinary slots on the bar's grid (the player may put a food on the bar too); the socketed rows are not drawn twice.
// ════════════════════════════════════════════════════════════════════════
import { CONSUMABLES, CONSUMABLE_RULES } from '../../data/consumables.js';
import { BAR_SLOTS } from '../../data/hunt-hud.js';
import { text, cls, attr, keyedChild, element } from '../../render/paint.js';
import { whole, gold, listWords } from '../../render/format.js';
import { glyphSvg } from '../launcher.js';
import { actionIconHtml, itemIconHtml, itemName, itemNameFor } from './bits.js';
import { carried } from '../action-facts.js';
import { stockNow } from '../hud-predict.js';
import { conditionTip, startConditions } from '../bar-draft.js';
import { carriedNow } from '../hud-predict.js';
import { equipmentOf, skillsOf } from '../../session/item-sections.js';
import { shootsItem } from '../../data/hunt-roles.js';
import { shotPlan, mainShot } from '../ammo-plan.js';
import { sheafOfStore } from '../../data/supply-basics.js';
import { t } from '../../render/player-text.js';

const SLOTS = BAR_SLOTS.rows * BAR_SLOTS.cols;
export const SOCKET_KINDS = Object.freeze(['food', 'drink']);

/* The kind of a slot's consumable ('food' | 'drink'), or null. */
const kindOf = (s) => (s && !s.empty && s.action && s.action.type === 'consume' && CONSUMABLES[s.action.id] ? CONSUMABLES[s.action.id].kind : null);

/** The bar's consume rows by kind, in bar order: { food: [i...], drink: [i...] } (indices into `slots`). */
export function consumeRows(slots) {
  const out = { food: [], drink: [] };
  (slots || []).forEach((s, i) => { const k = kindOf(s); if (k) out[k].push(i); });
  return out;
}

/** The indices the sockets show (each kind's first row), so the grid does not draw them again. */
export function socketed(rows) { return new Set(SOCKET_KINDS.map((k) => rows[k][0]).filter((i) => Number.isInteger(i))); }

/** What a slot shows as its count: the server's count less the uses played since (display only), the bag's for loaded ammo, or null. */
export function slotCountOf(s, bag, used, kinds) {
  if (s.empty || s.action.type === 'ability') return null;
  return Number.isInteger(s.count) && !kinds.has(s.action.id) ? stockNow(s.count, used, s.action.id) : carried(s.action, bag);
}

/* WHEN, in a few words: "HP under 60%" for the plain own-stat test, else the first test's short label, "+ more" for the rest. */
function whenWords(s) {
  const cs = s.conditions || [];
  if (!cs.length) return t('bar.socket_any_time');
  const c = cs[0];
  const own = c.op === 'lt' || c.op === 'lte' ? (c.metric === 'self_hp_pct' ? 'bar.socket_hp_under' : c.metric === 'self_mana_pct' ? 'bar.socket_mana_under' : null) : null;
  const first = own ? t(own, { n: c.value }) : conditionTip(c);
  return cs.length > 1 ? first + ' +' : first;
}

function socketHtml(g, kind) {
  return '<button type="button" class="hb-socket is-' + kind + '" data-hs-act="socket" data-kind="' + kind + '">'
    + '<span class="hb-socket-ico"></span><b class="hb-socket-n" aria-hidden="true"></b><small class="hb-socket-c" aria-hidden="true"></small>'
    + '<span class="hb-socket-say"><small class="hb-socket-k">' + t('bar.socket_' + kind) + '</small><small class="hb-socket-when"></small><small class="hb-socket-more"></small></span></button>'
    /* OWN FOOD SITTING UNUSED (Tower playtest 2026-12-20: a healer was knocked out with 439 shrimp in her bag, none on her bar): one press puts it
       first, before any store food (ownFirstPlan) */
    + (kind === 'food' ? '<button type="button" class="hh-tool hb-socket-own" data-hs-act="socket-own" hidden></button>' : '');
}

/** The two sockets and the swap between them (built once, inside the bar). */
export function socketsHtml(g) {
  return '<div class="hb-cons" role="group" aria-label="' + t('bar.tab_food') + '" data-coach-hook="food">'
    + socketHtml(g, 'food')
    + '<button type="button" class="hh-tool hb-swap" data-hs-act="socket-swap" aria-label="' + t('bar.socket_swap') + '" title="' + t('bar.socket_swap') + '"><i aria-hidden="true">\u203A</i><i aria-hidden="true">\u2039</i></button>'
    + socketHtml(g, 'drink')
    + '<button type="button" class="hb-socket is-ammo" data-hs-act="ammo" hidden><span class="hb-socket-ico"></span><b class="hb-socket-n" aria-hidden="true"></b>'
    + '<small class="hb-socket-c" aria-hidden="true"></small><span class="hb-socket-say"><small class="hb-socket-k">' + t('bar.tab_ammo') + '</small><small class="hb-socket-when"></small></span></button>'
    + '</div>';
}

/** THE AMMO SOCKET (beside Drink): shown for a hero whose weapon shoots; what it shoots when no condition holds, and its count or price. */
export function patchAmmo(el, ctx, set) {
  const cs = ctx.character;
  const sock = el.querySelector('.hb-socket.is-ammo');
  const shoots = !!set && shootsItem(set.role, { slot: 'ammo', reqSkill: 'ranged' });
  attr(sock, 'hidden', shoots ? null : '');
  cls(el.querySelector('.hb-cons'), 'has-ammo', shoots);
  if (!shoots) return false;
  const worn = /** @type {{ ammo?: string }} */ (equipmentOf(cs) || {}).ammo || null;
  const shot = mainShot(shotPlan(set, worn, carriedNow(cs), skillsOf(cs)));
  keyedChild(sock.querySelector('.hb-socket-ico'), shot ? shot.id : 'none', () => element(ctx.doc, '<span>' + (shot ? itemIconHtml(ctx.glyphs, shot.id) : glyphSvg(ctx.glyphs, 'uiChest')) + '</span>'));
  const n = shot ? sheafOfStore(shot.store) : 0;
  const own = !!shot && !shot.free && shot.n > 0;
  text(sock.querySelector('.hb-socket-c'), own ? whole(shot.n) : '');
  text(sock.querySelector('.hb-socket-when'), !shot ? t('hud.ammo_none') : shot.free ? t('bar.cell_free') : own ? '' : t('hud.ammo_store', { price: gold(shot.store.price), n }));
  cls(sock, 'is-off', !shot);
  const item = shot ? itemName(shot.id) : '';
  attr(sock, 'title', (!shot ? t('hud.ammo_none_title') : shot.free ? t('hud.ammo_free_title', { item }) : own ? t('hud.ammo_n_title', { item, n: whole(shot.n) })
    : t('hud.ammo_store_title', { item: itemName(shot.store.id), price: gold(shot.store.price), n })) + ' ' + t('hud.ammo_press'));
  return true;
}

/**
 * Patch both sockets from the server's bar. `slots` is the bar (20 entries), `why(i)` the slot's reason (slot-waits.js slotWhy) and
 * `say(why)` its words on the slot; `count(i)` its count. Each socket carries data-slot, the row it shows, for the bar's hover and press.
 */
export function patchSockets(el, ctx, slots, rows, o) {
  const first = SOCKET_KINDS.filter((k) => rows[k].length).sort((a, b) => rows[a][0] - rows[b][0]);
  for (const kind of SOCKET_KINDS) {
    const b = el.querySelector('.hb-socket.is-' + kind);
    const i = rows[kind][0];
    const s = Number.isInteger(i) ? slots[i] : null;
    attr(b, 'data-slot', s ? String(i) : null);
    cls(b, 'is-empty', !s);
    const key = s ? s.action.id : '';
    keyedChild(b.querySelector('.hb-socket-ico'), key || 'none', () => element(ctx.doc, s ? actionIconHtml(ctx.glyphs, s.action) : '<span>' + glyphSvg(ctx.glyphs, kind === 'food' ? 'uiFood' : 'uiPotion') + '</span>'));
    const rank = first.indexOf(kind);
    text(b.querySelector('.hb-socket-n'), s && first.length > 1 ? String(rank + 1) : '');
    cls(b, 'is-first', s && first.length > 1 && rank === 0);
    const why = s ? o.why(i) : null;
    const seen = why && !why.rest ? why : null;
    cls(b, 'is-off', !!seen && seen.strike);
    cls(b, 'is-wait', !!seen && !seen.strike);
    const n = s ? o.count(i) : null;
    const st = s && n === null ? (o.store || []).find((r) => r.id === (s.action.store || s.action.id)) : null;
    text(b.querySelector('.hb-socket-c'), n !== null ? whole(n) : '');
    /* the line under the icon: why it waits when it does, else when it is used */
    text(b.querySelector('.hb-socket-when'), !s ? t('bar.socket_' + kind + '_none') : seen ? o.say(seen) : st ? t('bar.socket_each', { price: gold(st.price) }) + ' · ' + whenWords(s) : whenWords(s));
    const more = rows[kind].length - 1;
    text(b.querySelector('.hb-socket-more'), more > 0 ? t('bar.socket_more', { count: more, n: whole(more) }) : '');
    attr(b, 'aria-label', t('bar.socket_' + kind) + ': ' + (s ? itemName(s.action.id) + ', ' + whenWords(s) + (why ? ', ' + why.text : '') : t('bar.socket_empty_tip')));
  }
  const own = el.querySelector('.hb-socket-own');
  const idle = o.idle && !rows.food.some((i) => slots[i].action.id === o.idle.id) ? o.idle : null;
  attr(own, 'hidden', idle ? null : '');
  attr(own, 'data-item', idle ? idle.id : null);
  text(own, idle ? t('bar.socket_use_own', { n: whole(idle.qty), item: itemNameFor(idle.id, idle.qty) }) : '');
  attr(own, 'title', idle ? t('bar.socket_use_own_tip', { item: itemName(idle.id) }) : null);
  const swap = el.querySelector('.hb-swap');
  attr(swap, 'hidden', first.length > 1 ? null : '');
  cls(swap, 'is-drink', first[0] === 'drink');
}

/** The socket's own lines over the row's hover (the order, the shared wait, the backups), or the empty socket's line; `idle` a line
    about own food the bar does not name (vitals-hub.js foodOf). */
export function socketTipLines(kind, slots, rows, idle) {
  const i = rows[kind][0];
  /* own food in the bag no slot names (fast-forward playtest 2026-12-06: 400 Cooked Shark sat unused while the hero bought Lobster) */
  const lines = idle ? [idle] : [];
  if (!Number.isInteger(i)) return [t('bar.socket_empty_tip')].concat(lines);
  const other = kind === 'food' ? 'drink' : 'food';
  if (rows[other].length) lines.push(t(rows.food[0] < (rows.drink[0] ?? SLOTS) ? 'bar.socket_food_first' : 'bar.socket_drink_first'));
  lines.push(t('bar.socket_shared', { s: Math.round(CONSUMABLE_RULES.laneMs / 1000) }));
  const later = rows[kind].slice(1).map((k) => itemName(slots[k].action.id));
  if (later.length) lines.push(t('bar.socket_backups', { items: listWords(later, Infinity) }));
  return lines;
}

/**
 * THE SWAP (one bar intent): the consume rows keep their places on the bar, and the kind that stood second moves into the first
 * ones, each kind's own order (its fallbacks) kept. Null when there is not one of each.
 */
export function firstPlan(bar) {
  if (!bar) return null;
  const at = [], food = [], drink = [];
  bar.forEach((w, i) => {
    const k = w && w.action && w.action.type === 'consume' && CONSUMABLES[w.action.id] ? CONSUMABLES[w.action.id].kind : null;
    if (!k) return;
    at.push(i);
    (k === 'food' ? food : drink).push(w);
  });
  if (!food.length || !drink.length) return null;
  const drinkFirst = bar.indexOf(drink[0]) < bar.indexOf(food[0]);
  const order = drinkFirst ? food.concat(drink) : drink.concat(food);
  const out = bar.slice();
  at.forEach((i, k) => { out[i] = order[k]; });
  return out;
}

/**
 * EAT YOUR OWN FIRST (one bar intent): own food `id` becomes the bar's first food row, with a new food's starting condition, ahead of every
 * other food row (the store food it replaces stays behind it as the fallback); a drink set to go first still does. The consume rows keep their places plus the
 * first empty slot. Null with no empty slot, or when the bar already names it.
 */
export function ownFirstPlan(bar, id) {
  if (!bar || !CONSUMABLES[id] || CONSUMABLES[id].kind !== 'food') return null;
  if (bar.some((w) => w && w.action && w.action.id === id)) return null;
  const free = bar.findIndex((w) => !w);
  if (free < 0) return null;
  const action = { type: 'consume', id };
  const row = { action, conditions: startConditions(action), join: 'and' };
  const at = [free], rows = [];
  bar.forEach((w, i) => { if (w && w.action && w.action.type === 'consume' && CONSUMABLES[w.action.id]) { at.push(i); rows.push(w); } });
  /* just before the first food row: the player's food-or-drink-first order stands */
  const k = rows.findIndex((w) => CONSUMABLES[w.action.id].kind === 'food');
  rows.splice(k < 0 ? rows.length : k, 0, row);
  at.sort((a, b) => a - b);
  const out = bar.slice();
  at.forEach((i, k) => { out[i] = rows[k]; });
  return out;
}
