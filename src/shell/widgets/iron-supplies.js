// ════════════════════════════════════════════════════════════════════════
// src/shell/widgets/iron-supplies.js — FOOD, DRINK AND AMMUNITION ON THE NEW ACTION BAR (?ui=iron; owner 2026-12-22: they come off the
// ability slots and stand once each in Supplies).
//
//   the sockets          one a kind, showing the supply used next: the first rule that is on and has something to spend. Low is ten or
//                        fewer carried: amber with another rule or the shop behind it, a red rim with nothing behind it
//   the Supplies window  every rule the hero's twenty slots hold for food, drink and ammunition, in the order they are used: earlier or
//                        later, the percent, on or off, remove, add. The same saved slots Configure Action edits, never a second copy
//
// Every press is ONE intent, the whole bar restated (bar-draft.js sendBar), and the window redraws from the server's answer. The percent is
// held here for a moment while it is being pressed, then sent once.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/ironhud.js';
import { CONSUMABLES, CONSUMABLE_RULES } from '../../data/consumables.js';
import { ATTACK_KINDS } from '../../data/condition-metrics.js';
import { ITEMS } from '../../data/items.js';
import { sheafOfStore } from '../../data/supply-basics.js';
import { shootsItem } from '../../data/hunt-roles.js';
import { ammoPerShot } from '../../core/ammo.js';
import { settingsOf } from '../../session/hunt-sections.js';
import { equipmentOf, skillsOf } from '../../session/item-sections.js';
import { IK } from '../../render/iron-kit.js';
import { text, attr, cls } from '../../render/paint.js';
import { whole, gold } from '../../render/format.js';
import { t } from '../../render/player-text.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { shotPlan, mainShot } from '../ammo-plan.js';
import { storeOf, serverBar, sendBar, swapPlan, startConditions } from '../bar-draft.js';
import { assignToBar } from '../bar-assign.js';
import { tableOf } from '../action-table.js';
import { BAR_SUPPLIES, belowOf } from '../bar-groups.js';
import { itemIconHtml, itemName } from './bits.js';
import { drawSweep } from './iron-slots.js';
import { statusRow, leftRow, line, waitRows, whenRows, whenWords } from './iron-waits.js';

/** Carried units at or under which a supply is low. */
export const LOW = 10;
const STEP = 5, LEAST = 5, MOST = 95;   // the percent's press, and its ends
const SEND_MS = 700;                    // how long after the last press the percent is sent
const EDITS = new WeakMap();            // the CharacterSession -> Map(slot -> { id, value, timer }) while a percent is being pressed
const SHOWN = new WeakMap();            // the window's body -> the markup it holds

export const KIND_NAME = Object.freeze({ food: t('hud.food'), drink: t('hud.drink'), ammo: t('hud.ammo') });
const STAT_NAME = Object.freeze({ food: t('hud.hp'), drink: t('hud.mana') });

/* What stands behind a slot of `kind` when it fires: { id, n (null: never runs out), price, sheaf, some }. `count(sl)` is the bar's own count. */
function stockOf(sl, kind, set, count, worn) {
  const storeOn = set.supplySource === 'store' || set.onEmpty === 'switch';
  if (kind === 'ammo') {
    const id = Object.hasOwn(ATTACK_KINDS, sl.action.id) ? worn : sl.action.id;
    if (!id) return { id: null, n: 0, price: null, sheaf: 1, some: false };
    const n = count(sl, id) || 0, free = n > 0 && !!ITEMS[id] && ammoPerShot(ITEMS[id]) === 0, row = storeOn && !free ? storeOf({ type: 'attack_with_item', id }, set.store) : null;
    return n > 0 || !row ? { id, n: free ? null : n, price: null, sheaf: 1, some: n > 0 } : { id: row.id, n: null, price: row.price, sheaf: sheafOfStore(row), some: true };
  }
  const c = CONSUMABLES[sl.action.id];
  if (c && c.source === 'store') {
    const row = set.store.find((r) => r.id === sl.action.id) || null;
    return { id: sl.action.id, n: null, price: row ? row.price : null, sheaf: 1, some: storeOn && !!row };
  }
  const n = count(sl, sl.action.id) || 0;
  return { id: sl.action.id, n, price: null, sheaf: 1, some: n > 0 };
}

/**
 * The rules of one kind and the one used next: { kind, rules: [{ slot, sl, id, n, price, sheaf, some, on }], next (a rule, or null), low,
 * backed }. `at` are the kind's slots (bar-groups.js), `count(sl, id)` what is carried. Ammunition's next is the shot no condition rules
 * (ammo-plan.js), which a shooter's worn ammunition is with no slot at all. Pure over the server's sections.
 */
export function supplyPlan(kind, at, set, { count, worn = null, bag = null, skills = null }) {
  const rules = at.map((slot) => ({ slot, sl: set.slots[slot], on: set.slots[slot].enabled !== false, ...stockOf(set.slots[slot], kind, set, count, worn) }));
  let next = rules.find((r) => r.on && r.some) || null;
  if (kind === 'ammo') {
    const shot = shootsItem(set.role, { slot: 'ammo', reqSkill: 'ranged' }) ? mainShot(shotPlan(set, worn, bag, skills)) : null;
    if (!shot) next = null;
    else {
      const has = shot.free || shot.n > 0, rule = rules.find((r) => r.on && (r.id === shot.id || (shot.store && r.id === shot.store.id))) || {};
      next = { slot: null, sl: null, on: true, some: true, ...rule, id: has ? shot.id : shot.store.id, n: shot.free ? null : has ? shot.n : null, price: has ? null : shot.store.price, sheaf: has ? 1 : sheafOfStore(shot.store), stored: !!shot.store };
    }
  }
  const low = !!next && next.price === null && next.n !== null && next.n <= LOW;
  const backed = low && (next.stored === true || rules.some((r) => r !== next && r.slot !== next.slot && r.on && r.some && (r.price !== null || r.n > LOW)));
  return { kind, rules, next, low, backed };
}

/* ── the sockets ── */

export const supplyHtml = (kind) => '<button type="button" class="hi-sup" data-hs-act="hi-supply" data-kind="' + kind + '" aria-haspopup="dialog"><span class="hi-sup-ico"></span>'
  + '<canvas class="hi-sweep" width="24" height="24" aria-hidden="true"></canvas><b class="hi-sec"></b><small class="hi-qty"></small><i class="hi-mark" aria-hidden="true"></i><i class="hi-lamp" aria-hidden="true"></i></button>';

/** Patch a kind's socket. `left`: the ms left of the cooldown food and drink share (0 with none running); `waits`: its condition does not hold now. */
export function patchSupply(b, ctx, p, left, waits) {
  const r = p.next || p.rules[0] || null, id = r && r.id ? r.id : '', out = !!r && !p.next;
  if (b.getAttribute('data-item') !== id) { attr(b, 'data-item', id); b.querySelector('.hi-sup-ico').innerHTML = id ? itemIconHtml(ctx.glyphs, id) : ''; }
  attr(b, 'data-slots', p.rules.map((x) => x.slot).join(' '));
  cls(b, 'is-empty', !id);
  cls(b, 'is-out', out);
  cls(b, 'is-lit', !!p.next);
  cls(b, 'is-idle', !!p.next && (waits || left > 0));
  cls(b, 'is-low', !!id && (out || (p.low && !p.backed)));
  cls(b, 'is-backed', p.low && p.backed);
  cls(b, 'is-shop', !!p.next && p.next.price !== null);
  attr(b.querySelector('.hi-mark'), 'data-mark', out ? 'miss' : p.next && p.next.price !== null ? 'coin' : null);
  text(b.querySelector('.hi-qty'), !id ? '' : out ? '0' : p.next.price !== null ? gold(p.next.price) : p.next.n === null ? '∞' : whole(p.next.n));
  text(b.querySelector('.hi-sec'), id && left > 0 ? String(Math.ceil(left / 1000)) : '');
  drawSweep(b.querySelector('.hi-sweep'), id && left > 0 ? left / CONSUMABLE_RULES.laneMs : 0);
  attr(b, 'aria-label', KIND_NAME[p.kind] + ': ' + (id ? itemName(id) : t('ironhud.none')));
}

/* "38", "Unlimited" or a shop price */
const stockWords = (r) => (r.price !== null ? (r.sheaf > 1 ? t('ironhud.price_shots', { price: gold(r.price), n: r.sheaf }) : t('ironhud.price_each', { price: gold(r.price) })) : r.n === null ? t('ironhud.unlimited_v') : whole(r.n));

/* What the socket is doing, first in its tooltip. */
function stateRows(p, { left, unmet }) {
  if (!p.next) return p.rules.some((r) => r.on) ? statusRow(t('ironhud.st_miss'), 'loss') : statusRow(t('ironhud.st_off'), 'off') + line(t('ironhud.auto_off'));
  if (left > 0) return statusRow(t('ironhud.st_cool'), 'gold') + leftRow(left);
  return unmet.length ? statusRow(t('ironhud.st_wait'), 'wait') + waitRows(unmet) : statusRow(t('ironhud.st_ready'), 'gain');
}

/** A socket's tooltip. `restores(kind, n)`: what `n` restores to this hero now; `now`: { left, unmet (iron-waits.js unmetOf) }. */
export function supplyTipHtml(ctx, p, restores, now) {
  const r = p.next || p.rules.find((x) => x.id) || null;
  if (!r) return IK.tip({ name: KIND_NAME[p.kind], sub: t('ironhud.none') }, p.kind === 'ammo' ? IK.row(t('ironhud.used_with'), t('ironhud.bows')) : '', IK.row(t('ironhud.click'), t('ironhud.set_supplies')));
  const c = CONSUMABLES[r.id], row = settingsOf(ctx.character).store.find((x) => x.id === r.id);
  const amount = p.kind === 'ammo' ? null : row && row.amount ? row.amount : c ? c.amount : null;
  let body = stateRows(p, now) + '<div class="ik-tip-rule"></div>' + (amount ? IK.row(t('ironhud.restores'), whole(restores(p.kind, amount)) + ' ' + STAT_NAME[p.kind]) : '');
  body += IK.row(t(r.price !== null ? 'ironhud.shop_price' : 'hud.ir_carried'), p.next ? stockWords(r) : '0', p.low || !p.next ? { tone: 'loss' } : {});
  body += r.sl && (r.sl.conditions.length || p.kind !== 'ammo') ? whenRows(r.sl) : IK.row(t('ironhud.use_when'), t('ironhud.every_shot'));
  if (p.kind !== 'ammo') body += IK.row(t('ironhud.shared_cooldown'), t('ironhud.secs', { n: CONSUMABLE_RULES.laneMs / 1000 }));
  const rest = p.rules.filter((x) => x.slot !== r.slot && x.on && x.id);
  const foot = rest.map((x, i) => IK.row(i ? '' : t('ironhud.backup'), itemName(x.id) + (x.some ? '' : ', ' + t('ironhud.none_left')))).join('');
  return IK.tip({ name: itemName(r.id), sub: KIND_NAME[p.kind] }, body, foot);
}

/* ── the Supplies window ── */

export const suppliesHtml = () => IK.win('<div class="hi-rules"></div><p class="hi-sup-msg" role="status" aria-live="polite"></p><div class="hi-sup-foot">'
  + '<div class="hi-pop is-add"><div class="ik-panel hi-pop-list" role="group" aria-label="' + t('ironhud.add_supply') + '"></div>' + IK.btn(t('ironhud.add_supply'), { act: 'hi-rule', attrs: { 'data-x': 'add', 'aria-expanded': 'false', 'aria-haspopup': 'true' } }) + '</div></div>',
{ title: t('ironhud.supplies'), cls: 'hi-supwin', cells: [{ kind: 'close', act: 'hi-sup-close', label: t('controls.close') }], attrs: { role: 'dialog', 'aria-label': t('ironhud.supplies') } });

const editsOf = (cs) => { if (!EDITS.has(cs)) EDITS.set(cs, new Map()); return EDITS.get(cs); };
const editOf = (cs, r) => { const e = editsOf(cs).get(r.slot); return e && e.id === r.sl.action.id ? e : null; };

const press = (x, slot, label, body, o = '') => '<button type="button" class="hi-r-' + x + '" data-hs-act="hi-rule" data-x="' + x + '" data-n="' + slot + '" aria-label="' + esc(label) + '" title="' + esc(label) + '"' + o + '>' + body + '</button>';

function ruleHtml(ctx, p, r, i) {
  const cs = ctx.character, e = editOf(cs, r), at = belowOf(r.sl), now = e ? e.value : at, named = r.id ? itemName(r.id) : KIND_NAME[p.kind];
  const uses = p.next && p.next.slot === r.slot;
  const when = at !== null ? '<span>' + t('ironhud.is_below', { what: STAT_NAME[p.kind] || t('hud.hp') }) + '</span>' + press('less', r.slot, t('ironhud.lower'), '−', now <= LEAST ? ' disabled' : '') + '<b>' + now + '%</b>' + press('more', r.slot, t('ironhud.higher'), '+', now >= MOST ? ' disabled' : '')
    : '<span>' + esc(r.sl.conditions.length ? r.sl.conditions.map(whenWords).join(' ' + t(r.sl.join === 'or' ? 'ironhud.or' : 'ironhud.and').toLowerCase() + ' ') : t(p.kind === 'ammo' ? 'ironhud.every_shot' : 'ironhud.when_ready')) + '</span>';
  return '<li class="hi-rule' + (r.on ? '' : ' is-off') + (r.some ? '' : ' is-out') + '" data-rule="' + r.slot + '"><span class="hi-order">' + press('up', r.slot, t('ironhud.earlier'), '', i ? '' : ' disabled') + press('down', r.slot, t('ironhud.later'), '', i < p.rules.length - 1 ? '' : ' disabled') + '</span>'
    + '<span class="hi-r-ico">' + (r.id ? itemIconHtml(ctx.glyphs, r.id) : '') + '</span>'
    + press('edit', r.slot, t('ironhud.configure'), '<b>' + esc(named) + '</b><small>' + t(!r.on ? 'ironhud.off' : !r.some ? 'ironhud.none_left' : uses ? 'ironhud.used_first' : 'ironhud.backup') + '</small>')
    + '<span class="hi-when">' + when + '</span>'
    + '<span class="hi-stock"><b>' + (r.price !== null ? gold(r.price) : r.n === null ? t('ironhud.unlimited_v') : whole(r.n)) + '</b><small>' + (r.price !== null ? (r.sheaf > 1 ? t('ironhud.shop_shots', { n: r.sheaf }) : t('ironhud.shop_each')) : t('hud.ir_carried')) + '</small></span>'
    + press('toggle', r.slot, t('ironhud.automation'), '', ' role="switch" aria-checked="' + r.on + '"') + press('remove', r.slot, t('ironhud.remove'), '×') + '</li>';
}

/** Patch the open window from the three plans. `msg`: the bar's own answer line. */
export function patchSupplies(pane, ctx, plans, msg) {
  const body = pane.querySelector('.hi-rules');
  const html = BAR_SUPPLIES.filter((k) => k !== 'ammo' || plans.ammo.rules.length || plans.ammo.next).map((k) => {
    const p = plans[k];
    return IK.sec(KIND_NAME[k]) + (p.rules.length ? '<ol>' + p.rules.map((r, i) => ruleHtml(ctx, p, r, i)).join('') + '</ol>' : '<p class="hi-rule-none">' + (p.next && p.next.id ? esc(itemName(p.next.id)) + ', ' + t('ironhud.every_shot') : t('ironhud.none')) + '</p>');
  }).join('');
  if (SHOWN.get(body) !== html) {
    /* the press that has the focus keeps it through a redraw */
    const was = body.contains(ctx.doc.activeElement) ? ctx.doc.activeElement : null, x = was && was.getAttribute('data-x'), n = was && was.getAttribute('data-n');
    body.innerHTML = html;
    SHOWN.set(body, html);
    const back = was ? body.querySelector('[data-x="' + x + '"][data-n="' + n + '"]') : null;
    if (back) back.focus({ preventScroll: true });
  }
  text(pane.querySelector('.hi-sup-msg'), msg || '');
}

/* What Add Supply offers: everything carried or sold that fits this hero and has no rule yet, carried first. */
function offers(cs, bag) {
  const set = settingsOf(cs), worn = /** @type {{ ammo?: string }} */ (equipmentOf(cs) || {}).ammo || null, have = new Set(set.slots.filter((s) => !s.empty).map((s) => s.action.id));
  const ctx = { discipline: set.discipline, role: set.role, bag, store: set.store, skills: skillsOf(cs), set, worn };
  return ['food', 'ammo'].flatMap((tab) => tableOf(tab, ctx).runs.flatMap((run) => run.rows.map((r) => ({ kind: run.kind, id: r.action.id, name: r.name, locked: r.locked === true, store: r.store === true, n: Number.isInteger(r.carry) ? r.carry : 0, price: r.price }))))
    .filter((r) => !have.has(r.id) && !r.locked && !Object.hasOwn(ATTACK_KINDS, r.id) && (r.n > 0 || (r.store && r.price !== null)))
    .sort((a, b) => (b.n > 0 ? 1 : 0) - (a.n > 0 ? 1 : 0));
}

/** Fill the Add Supply list. */
export function fillOffers(pane, ctx, bag) {
  const list = offers(ctx.character, bag);
  pane.querySelector('.hi-pop.is-add > .hi-pop-list').innerHTML = '<b class="hi-pop-h">' + t('ironhud.add_supply') + '</b><div class="hi-offers">'
    + (list.length ? list.map((r) => '<button type="button" class="hh-seg" data-hs-act="hi-rule" data-x="pick" data-id="' + esc(r.id) + '"><span class="hi-r-ico">' + itemIconHtml(ctx.glyphs, r.id) + '</span><b>' + esc(r.name) + '</b><small>' + (r.n > 0 ? whole(r.n) : gold(r.price)) + '</small></button>').join('')
      : '<p class="hi-rule-none">' + t('ironhud.no_other') + '</p>') + '</div>';
}

/** Put `id` on the bar where its kind's rules read it: own stock before the shop's (bar-assign.js), a shop food or drink after the kind's last rule. */
export function addSupply(cs, id, rules, repaint) {
  const c = CONSUMABLES[id];
  if (!c || c.source !== 'store') return assignToBar(cs, id);
  const bar = serverBar(cs), action = { type: 'consume', id };
  if (!bar) return Promise.resolve({ ok: false, error: 'no_bar' });
  const last = rules.length ? rules[rules.length - 1] : -1, after = bar.findIndex((w, i) => !w && i > last), free = after >= 0 ? after : bar.findIndex((w) => !w);
  if (free < 0) return Promise.resolve({ ok: false, error: 'bar_full' });
  bar[free] = { action, conditions: startConditions(action), join: 'and' };
  return sendBar(cs, bar, repaint);
}

/* The percent, one press: to the next multiple of five. */
export const stepPct = (v, by) => Math.max(LEAST, Math.min(MOST, by < 0 ? Math.ceil(v / STEP) * STEP - STEP : Math.floor(v / STEP) * STEP + STEP));

function nudge(cs, slot, by, repaint, say) {
  const set = settingsOf(cs), sl = set && set.slots[slot], at = belowOf(sl);
  if (at === null) return;
  const edits = editsOf(cs), e = edits.get(slot) || { id: sl.action.id, value: at, timer: 0 };
  e.value = stepPct(e.id === sl.action.id ? e.value : at, by);
  e.id = sl.action.id;
  clearTimeout(e.timer);
  e.timer = setTimeout(() => flush(cs, repaint, say), SEND_MS);
  edits.set(slot, e);
  repaint();
}

/** Send every percent still held, as ONE intent; the server's answer goes to `say`. */
export function flush(cs, repaint, say = null) {
  const edits = editsOf(cs), bar = serverBar(cs);
  if (!edits.size || !bar) return;
  let changed = false;
  for (const [slot, e] of edits) {
    clearTimeout(e.timer);
    const w = bar[slot];
    if (!w || w.action.id !== e.id || w.conditions.length !== 1 || w.conditions[0].value === e.value) continue;
    w.conditions = [{ ...w.conditions[0], value: e.value }];
    changed = true;
  }
  if (!changed) { edits.clear(); return; }
  const sent = new Map([...edits].map(([k, e]) => [k, e.value]));
  sendBar(cs, bar, repaint).then((r) => {
    if (r.error === 'busy') { for (const e of edits.values()) e.timer = setTimeout(() => flush(cs, repaint, say), SEND_MS); return; }
    for (const [k, v] of sent) if (edits.get(k) && edits.get(k).value === v) edits.delete(k);
    if (say) say(r);
    repaint();
  });
}

/** A press in the window that changes the bar: `x` its name, `slot` its rule, `rules` the kind's slots in order. The server's answer
    goes to `say`. */
export function actRule(cs, x, slot, rules, repaint, say) {
  if (x === 'less' || x === 'more') { nudge(cs, slot, x === 'less' ? -1 : 1, repaint, say); return; }
  let bar = serverBar(cs);
  if (!bar || !bar[slot]) return;
  const at = rules.indexOf(slot);
  if (x === 'up' || x === 'down') bar = swapPlan(bar, slot, rules[at + (x === 'up' ? -1 : 1)]);
  else if (x === 'remove') bar[slot] = null;
  else if (x === 'toggle') setOn(bar, slot, bar[slot].enabled === false);
  else return;
  if (bar) sendBar(cs, bar, repaint).then(say);
}

/** Turn a slot of a bar in the wire shape on or off. */
export function setOn(bar, slot, on) {
  bar[slot] = { ...bar[slot] };
  if (on) delete bar[slot].enabled; else bar[slot].enabled = false;
}
