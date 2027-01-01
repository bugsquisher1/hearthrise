// ════════════════════════════════════════════════════════════════════════
// src/shell/widgets/iron-supplies.js — FOOD, DRINK AND AMMUNITION ON THE NEW ACTION BAR (?ui=iron; owner 2026-12-22: they come off the
// ability slots and stand once each on the bar).
//
//   the sockets          one a kind, showing the supply used next: the first rule that is on and has something to spend. Low is ten or
//                        fewer left in all, Storage counted (usableOf): amber with another rule or the shop behind it, a red rim with nothing behind it
//   the Supplies window  every rule the hero's twenty slots hold for food and drink, in the order they are used: what each restores, earlier
//                        or later, the percent, on or off, remove, add. The same saved slots Configure Action edits, never a second copy
//                        (ammunition's rules stand in the Equipment window: iron-equip.js)
//
// The window's presses edit a copy of the bar and Save sends it (iron-draft.js); this file only draws.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/ironhud.js';
import { CONSUMABLES, CONSUMABLE_RULES, ownVersionOf } from '../../data/consumables.js';
import { ATTACK_KINDS } from '../../data/condition-metrics.js';
import { ITEMS } from '../../data/items.js';
import { sheafOfStore } from '../../data/supply-basics.js';
import { HUNT_ROLES, shootsItem } from '../../data/hunt-roles.js';
import { ammoPerShot, honeOf } from '../../core/ammo.js';
import { settingsOf, slotStock } from '../../session/hunt-sections.js';
import { bankOf, skillsOf, usableOf } from '../../session/item-sections.js';
import { IK } from '../../render/iron-kit.js';
import { text, attr, cls, prop, style } from '../../render/paint.js';
import { whole, gold } from '../../render/format.js';
import { t } from '../../render/player-text.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { shotPlan, mainShot, noShot } from '../ammo-plan.js';
import { storeOf } from '../bar-draft.js';
import { tableOf } from '../action-table.js';
import { belowOf } from '../bar-groups.js';
import { needOf } from '../item-lore.js';
import { itemIconHtml, itemName } from './bits.js';
import { atLeast, atMost, isChanged } from './iron-draft.js';
import { drawSweep } from './iron-slots.js';
import { statusRow, leftRow, line, waitRows, whenRows, whenWords } from './iron-waits.js';

/** Units left in all at or under which a supply is low. */
export const LOW = 10;
const LOW_HONE = 2;                    // ...a whetstone lasts fifty swings
const SHOWN = new WeakMap();            // the window's body -> the markup it holds

export const KIND_NAME = Object.freeze({ food: t('hud.food'), drink: t('hud.drink'), ammo: t('hud.ammo') });
const STAT_NAME = Object.freeze({ food: t('hud.hp'), drink: t('hud.mana') });

/**
 * What the bar's last slot holds for a hero of `role` (owner 2026-12-23, who asked what "Equipment" was): 'ammo' for a Bow or a Crossbow,
 * 'whetstone' for a melee weapon, null for a Wand or a Staff, which spend neither (a rune leaves the bag, core/ammo.js). Pure.
 */
export function lastSlotOf(role) {
  const r = Object.hasOwn(HUNT_ROLES, role) ? HUNT_ROLES[role] : null;
  if (r && r.melee) return 'whetstone';
  return r && shootsItem(role, { slot: 'ammo', reqSkill: 'ranged' }) ? 'ammo' : null;
}
/** That slot's name: "Ammo" or "Whetstone". */
export const lastSlotName = (of) => (of ? t('ironhud.slot_' + of) : '');
/** The kind of an item worn there: a whetstone, or ammunition. */
export const ammoKindName = (id) => lastSlotName(id && honeOf({ ammo: id }, ITEMS) === id ? 'whetstone' : 'ammo');
/* what a plan's socket is called: the last slot by its hero's weapon */
const planName = (p) => (p.kind === 'ammo' ? lastSlotName(p.of) : KIND_NAME[p.kind]);
export const OVER_S = CONSUMABLE_RULES.overTimeMs / 1000;

/* What one of a food or drink restores: the server's number for a shop row, else the catalogue's; null for ammunition or one it has not sent. */
export function amountOf(set, id) {
  const c = CONSUMABLES[id], row = (set.store || []).find((x) => x.id === id);
  return row && row.amount ? row.amount : c && c.source !== 'store' ? c.amount : null;
}

/** What `n` restored splits into (consumables.js: half at once, the rest over six seconds): { now, rest }. Pure. */
export function splitOf(n) {
  const now = Math.floor((n * CONSUMABLE_RULES.instantPct) / 100);
  return { now, rest: n - now };
}

/* "+72 Health" over "36 now, 36 over 6s": the same two lines on a rule and on an offer. `n`: what it restores to this hero. */
function givesHtml(kind, n) {
  if (!(n > 0)) return '<span class="hi-gives"></span>';
  const s = splitOf(n);
  return '<span class="hi-gives"><b>' + t('ironhud.gives', { n: whole(n), what: STAT_NAME[kind] }) + '</b><small>' + t('ironhud.split', { now: whole(s.now), rest: whole(s.rest), secs: OVER_S }) + '</small></span>';
}

/* The tooltip rows of a food or drink: what it restores and how fast, and what each hundred costs at the shop's `price`. */
function givesRows(kind, n, price) {
  if (!(n > 0)) return '';
  const s = splitOf(n), stat = STAT_NAME[kind];
  return IK.row(t('ironhud.restores'), whole(n) + ' ' + stat) + IK.row(t('ironhud.at_once'), whole(s.now), { sub: true }) + IK.row(t('ironhud.over_time', { secs: OVER_S }), whole(s.rest), { sub: true })
    + (price > 0 ? IK.row(t('ironhud.per_hundred', { what: stat }), gold(Math.round((price / n) * 100))) : '');
}

/** What an item asks of the hero, as a tooltip row ('' with nothing to ask). */
export function needRow(cs, id) {
  const need = needOf(id, skillsOf(cs), null);
  return need ? IK.row(need.brief, t(need.short ? 'ironhud.not_met' : 'ironhud.is_met'), { tone: need.short ? 'loss' : 'gain' }) : '';
}

/**
 * How much of its own food, drink or shot a hero can spend, and how much of that lies in Storage: { n: in all, stored, auto: hunts use Storage's by themselves }
 * (Aaron, 2026-12-28, took the rest out by hand before every hunt; Tyler, 2026-12-30: "It saying \"carried\" is the issue"). A start draws from Storage and
 * the hunt refills from it (1197, 1176). `r.n`: what the bar counted (usableOf). `sl`: its slot, null for one on offer. Pure over the sections.
 */
export function whereOf(cs, r, sl = null) {
  const of = (list) => ((list || []).find((x) => x.id === r.id) || { qty: 0 }).qty, stored = of(bankOf(cs)), n = r.n === null ? null : sl ? r.n || 0 : Math.max(r.n || 0, of(usableOf(cs)));
  const saved = sl && sl.enabled !== false ? slotStock(sl) : null;
  return { n, stored, auto: stored > 0 && !!saved && saved.id === r.id && n !== 0 };
}

/** Does a hero of `heroes` use food or drink `id` from Storage: a slot that is on names it, or the Shop's food it stands in for. Pure over the sections. */
export const usedInHunts = (heroes, id) => heroes.some((h) => { const set = settingsOf(h); return !!set && set.slots.some((s) => !s.empty && s.enabled !== false && s.action.type === 'consume' && (slotStock(s) || { id: null }).id === id); });

/** "Used in Hunts: Automatically", as a tooltip's label and value. */
export const autoRow = () => [t('ironhud.used_in_hunts'), t('ironhud.automatically')];

/** A supply's stock in a tooltip: what the hero can use in all, then what of it is in Storage. `bad`: it runs low, or none is left. */
export function whereRows(cs, r, sl, bad) {
  const w = whereOf(cs, r, sl);
  return IK.row(t('ironhud.can_use'), w.n === null ? t('ironhud.unlimited_v') : whole(w.n), bad ? { tone: 'loss' } : {}) + (w.stored > 0 && w.n !== null ? IK.row(t('hud.ir_stored'), whole(w.stored), { sub: true }) : '') + (w.auto ? IK.row(...autoRow()) : '');
}

/** ...and on its row of a window, the same two numbers. */
export function whereCell(cs, r) {
  const w = whereOf(cs, r, r.sl);
  return '<b>' + whole(w.n) + '</b><small>' + t('ironhud.can_use') + '</small>' + (w.stored > 0 ? '<small class="hi-more">' + t('prep.plus_storage', { n: whole(w.stored) }) + '</small>' : '');
}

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
    const row = set.store.find((r) => r.id === sl.action.id) || null, own = ownVersionOf(c.id, set.slots);
    /* the engine spends the hero's own version first (report #76), unless a slot of its own names it */
    const n = own !== c.id && !set.slots.some((x) => x.action && x.action.id === own) ? count(sl, own) || 0 : 0;
    if (n > 0) return { id: own, n, price: null, sheaf: 1, some: true, stored: storeOn && !!row };
    return { id: sl.action.id, n: null, price: row ? row.price : null, sheaf: 1, some: storeOn && !!row };
  }
  const n = count(sl, sl.action.id) || 0;
  return { id: sl.action.id, n, price: null, sheaf: 1, some: n > 0 };
}

/**
 * The rules of one kind and the one used next: { kind, of (the last slot's: lastSlotOf), arm (the weapon that shoots it, or null), rules: [{ slot, sl, id, n, price, sheaf, some, on }], next (a rule, or null), low,
 * backed, dry (a shooter with nothing it can fire: ammo-plan.js noShot) }. `at` are the kind's slots (bar-groups.js), `count(sl, id)` and `bag` what the hero can spend in all. Ammunition's next is the shot no condition rules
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
  /* a whetstone is worn in the same slot and is no one's shot (core/ammo.js honeOf): what the hero has of it */
  if (kind === 'ammo' && !next && honeOf({ ammo: worn }, ITEMS) && HUNT_ROLES[set.role] && HUNT_ROLES[set.role].melee) {
    const n = ((bag || []).find((r) => r.id === worn) || { qty: 0 }).qty;
    if (n > 0) next = { slot: null, sl: null, on: true, some: true, hone: true, id: worn, n, price: null, sheaf: 1 };
  }
  const low = !!next && !set.free && next.price === null && next.n !== null && next.n <= (next.hone ? LOW_HONE : LOW);
  const backed = low && (next.stored === true || rules.some((r) => r !== next && r.slot !== next.slot && r.on && r.some && (r.price !== null || r.n > LOW)));
  return { kind, of: kind === 'ammo' ? lastSlotOf(set.role) : null, arm: (kind === 'ammo' && set.arm) || null, rules, next, low, backed, dry: kind === 'ammo' && noShot(set, worn, bag, skills) };
}

/* ── the sockets ── */

export const supplyHtml = (kind) => '<button type="button" class="hi-sup" data-hs-act="hi-supply" data-kind="' + kind + '" aria-haspopup="dialog"><span class="hi-sup-ico"></span>'
  + '<canvas class="hi-sweep" width="24" height="24" aria-hidden="true"></canvas><b class="hi-sec"></b><small class="hi-qty"></small><span class="hi-shop">' + t('ironhud.shop') + '</span><i class="hi-mark" aria-hidden="true"></i><i class="hi-lamp" aria-hidden="true"></i></button>';

const DRAWN = new Map();   // a picture's src -> how far its drawn part stands from the middle, in screen px at two to one

/* Set an item's picture in the middle of its socket by what is drawn, not by its 32 px box (a mug stands on the box's floor). */
function centreArt(img) {
  if (!img) return;
  const put = () => { const [x, y] = DRAWN.get(img.src); style(img, '--hi-ax', String(x)); style(img, '--hi-ay', String(y)); };
  const read = () => {
    const c = img.ownerDocument.createElement('canvas'), w = c.width = img.naturalWidth, h = c.height = img.naturalHeight, g = w && h ? c.getContext('2d', { willReadFrequently: true }) : null;
    if (!g) return;
    g.drawImage(img, 0, 0);
    const px = g.getImageData(0, 0, w, h).data;
    let l = w, r = -1, top = h, foot = -1;
    for (let i = 3; i < px.length; i += 4) if (px[i] > 0) { const x = ((i - 3) / 4) % w, y = Math.floor((i - 3) / 4 / w); l = Math.min(l, x); r = Math.max(r, x); top = Math.min(top, y); foot = Math.max(foot, y); }
    DRAWN.set(img.src, r < 0 ? [0, 0] : [w - 1 - l - r, h - 1 - top - foot]);
    put();
  };
  if (DRAWN.has(img.src)) put(); else if (img.complete && img.naturalWidth) read(); else img.addEventListener('load', read, { once: true });
}

/** Patch a kind's socket. `left`: the ms left of the cooldown food and drink share (0 with none running); `waits`: its condition does not hold now. */
export function patchSupply(b, ctx, p, left, waits) {
  const r = p.next || p.rules[0] || null, id = r && r.id ? r.id : '', out = !!r && !p.next;
  if (b.getAttribute('data-item') !== id) { attr(b, 'data-item', id); b.querySelector('.hi-sup-ico').innerHTML = id ? itemIconHtml(ctx.glyphs, id) : ''; centreArt(b.querySelector('.hi-sup-ico > img')); }
  attr(b, 'data-slots', p.rules.map((x) => x.slot).join(' '));
  cls(b, 'is-empty', !id);
  cls(b, 'is-out', out);
  cls(b, 'is-lit', !!p.next);
  cls(b, 'is-idle', !!p.next && (waits || left > 0));
  cls(b, 'is-low', p.dry || (!!id && (out || (p.low && !p.backed))));
  cls(b, 'is-backed', p.low && p.backed);
  cls(b, 'is-shop', !!p.next && p.next.price !== null);
  attr(b.querySelector('.hi-mark'), 'data-mark', out || p.dry ? 'miss' : null);
  text(b.querySelector('.hi-qty'), !id ? '' : out ? '0' : p.next.price !== null ? gold(p.next.price) : p.next.n === null ? '∞' : whole(p.next.n));
  text(b.querySelector('.hi-sec'), id && left > 0 ? String(Math.ceil(left / 1000)) : '');
  drawSweep(b.querySelector('.hi-sweep'), id && left > 0 ? left / CONSUMABLE_RULES.laneMs : 0);
  attr(b, 'data-of', p.of);
  attr(b, 'aria-label', planName(p) + ': ' + (id ? itemName(id) : t(p.dry ? 'hud.ammo_none_title' : 'ironhud.empty_supply')));
}

/* "38", "Unlimited" or a shop price */
export const stockWords = (r) => (r.price !== null ? (r.sheaf > 1 ? t('ironhud.price_shots', { price: gold(r.price), n: r.sheaf }) : t('ironhud.price_each', { price: gold(r.price) })) : r.n === null ? t('ironhud.unlimited_v') : whole(r.n));

/* What the socket is doing, first in its tooltip. */
function stateRows(p, { left, unmet }) {
  if (!p.next) return p.rules.some((r) => r.on) ? statusRow(t('ironhud.st_miss'), 'loss') : statusRow(t('ironhud.st_off'), 'off') + line(t('ironhud.auto_off'));
  if (left > 0) return statusRow(t('ironhud.st_cool'), 'gold') + leftRow(left);
  return unmet.length ? statusRow(t('ironhud.st_wait'), 'wait') + waitRows(unmet) : statusRow(t('ironhud.st_ready'), 'gain');
}

/** A socket's tooltip. `restores(kind, n)`: what `n` restores to this hero now; `now`: { left, unmet (iron-waits.js unmetOf) }. */
export function supplyTipHtml(ctx, p, restores, now) {
  const r = p.next || p.rules.find((x) => x.id) || null;
  if (!r) return IK.tip({ name: planName(p), sub: t('ironhud.empty_supply') }, '', IK.row(t('ironhud.click'), t('ironhud.set_supplies')));
  const amount = p.kind === 'ammo' ? null : amountOf(settingsOf(ctx.character), r.id);
  let body = stateRows(p, now) + '<div class="ik-tip-rule"></div>' + (amount ? givesRows(p.kind, restores(p.kind, amount), r.price) : '');
  const bad = p.low || !p.next;
  body += r.price === null ? whereRows(ctx.character, r, r.sl || r, bad) : IK.row(t('ironhud.shop_price'), stockWords(r), bad ? { tone: 'loss' } : {});
  body += r.sl && (r.sl.conditions.length || p.kind !== 'ammo') ? whenRows(r.sl) : r.hone ? '' : IK.row(t('ironhud.use_when'), t('ironhud.every_shot'));
  if (p.kind !== 'ammo') body += IK.row(t('ironhud.shared_cooldown'), t('ironhud.secs', { n: CONSUMABLE_RULES.laneMs / 1000 }));
  const rest = (r.stored && r.sl && p.kind !== 'ammo' ? [{ id: r.sl.action.id, some: true }] : []).concat(p.rules.filter((x) => x.slot !== r.slot && x.on && x.id));
  const foot = rest.map((x, i) => IK.row(i ? '' : t('ironhud.backup'), itemName(x.id) + (x.some ? '' : ', ' + t('ironhud.none_left')))).join('');
  return IK.tip({ name: itemName(r.id), sub: planName(p) }, body, foot);
}

/** The tooltip of a food or drink in the window: every fact it is picked by. `r`: { kind, id, n, price }; `rule`: its slot on the bar, if it has one. */
export function foodTipHtml(ctx, r, restores, rule = null) {
  const cs = ctx.character, amount = amountOf(settingsOf(cs), r.id), shop = r.price !== null;
  return IK.tip({ name: itemName(r.id), sub: KIND_NAME[r.kind] }, givesRows(r.kind, amount ? restores(r.kind, amount) : 0, r.price) + IK.row(t('ironhud.shared_cooldown'), t('ironhud.secs', { n: CONSUMABLE_RULES.laneMs / 1000 })) + needRow(cs, r.id),
    (shop ? IK.row(t('ironhud.shop_price'), t('ironhud.price_each', { price: gold(r.price) })) : whereRows(cs, r, rule, rule ? !(r.n > 0) : false)) + (rule ? whenRows(rule) : ''));
}

/* ── the Supplies window ── */

/** The kinds the Supplies window holds. */
export const WINDOW_KINDS = Object.freeze(['food', 'drink']);

/* Add Supply is a page of the window itself (hunting review 2026-12-23 H24: the list lay over the title and Leave Hunt, six of nine in sight):
   it takes the rules' place, and the press that opened it leads back. */
export const suppliesHtml = () => IK.win('<div class="hi-rules"></div><div class="hi-add" role="group" aria-label="' + t('ironhud.add_supply') + '"></div><p class="hi-sup-msg" role="status" aria-live="polite"></p><div class="hi-sup-foot">'
  + IK.btn(t('ironhud.add_supply'), { act: 'hi-rule', attrs: { 'data-x': 'add', 'aria-expanded': 'false' } }) + IK.btn(t('ironhud.share_all'), { act: 'hi-sup-all', attrs: { title: t('ironhud.share_tip') } }) + IK.btn(t('ironhud.share_undo'), { act: 'hi-sup-undo' }) + '<span class="hi-ask" role="status"></span>' + IK.btn(t('ironhud.discard'), { act: 'hi-sup-discard' }) + IK.btn(t('ironhud.save'), { act: 'hi-sup-save', primary: true }) + '</div>',
{ title: t('ironhud.supplies'), cls: 'hi-supwin', cells: [{ kind: 'close', act: 'hi-sup-close', label: t('controls.close') }], attrs: { role: 'dialog', 'aria-label': t('ironhud.supplies') } });

/** A kind's head over its rules, naming what the switch at each row's end does (Fable review 2026-12-23 B5: it had no words in sight). */
export const ruleSec = (name, rules) => rules ? '<div class="ik-sec has-switch">' + esc(name) + '<small>' + esc(t('ironhud.automation')) + '</small></div>' : IK.sec(name);

/* (the name's press has the item's own tooltip over it, so no `title` of the browser's) */
const press = (x, slot, label, body, o = '') => '<button type="button" class="hi-r-' + x + '" data-hs-act="hi-rule" data-x="' + x + '" data-n="' + slot + '" aria-label="' + esc(label) + '"' + (x === 'edit' ? '' : ' title="' + esc(label) + '"') + o + '>' + body + '</button>';

/** A rule's row. `gives`: the markup of what the item does (a food or drink's is what it restores). */
export function ruleHtml(ctx, p, r, i, gives) {
  const now = p.kind === 'ammo' ? null : belowOf(r.sl), named = r.id ? itemName(r.id) : planName(p);
  const uses = p.next && p.next.slot === r.slot;
  const when = now !== null ? '<span>' + t('ironhud.is_below', { what: STAT_NAME[p.kind] || t('hud.hp') }) + '</span>' + press('less', r.slot, t('ironhud.lower'), '−', atLeast(now) ? ' disabled' : '') + '<b>' + now + '%</b>' + press('more', r.slot, t('ironhud.higher'), '+', atMost(now) ? ' disabled' : '')
    : '<span>' + esc(r.sl.conditions.length ? r.sl.conditions.map(whenWords).join(' ' + t(r.sl.join === 'or' ? 'ironhud.or' : 'ironhud.and').toLowerCase() + ' ') : t(p.kind === 'ammo' ? 'ironhud.every_shot' : 'ironhud.when_ready')) + '</span>';
  return '<li class="hi-rule' + (r.on ? '' : ' is-off') + (r.some ? '' : ' is-out') + '" data-rule="' + r.slot + '" data-kind="' + p.kind + '" data-id="' + esc(r.id || '') + '" data-hs-act="hi-item"><span class="hi-order">' + press('up', r.slot, t('ironhud.earlier'), '', i ? '' : ' disabled') + press('down', r.slot, t('ironhud.later'), '', i < p.rules.length - 1 ? '' : ' disabled') + '</span>'
    /* picture, name and effect are one press: the picture alone did nothing (owner 2026-12-24) */
    + press('edit', r.slot, named + ': ' + t('ironhud.configure'), '<span class="hi-r-ico">' + (r.id ? itemIconHtml(ctx.glyphs, r.id) : '') + '</span><span class="hi-r-name"><b>' + esc(named) + '</b><small>' + t(!r.on ? 'ironhud.off' : !r.some ? 'ironhud.none_left' : uses ? 'ironhud.used_first' : 'ironhud.backup') + '</small></span>' + gives)
    + '<span class="hi-when">' + when + '</span>'
    + '<span class="hi-stock">' + (r.price === null && r.n !== null ? whereCell(ctx.character, r) : '<b>' + (r.price !== null ? gold(r.price) : r.n === null ? t('ironhud.unlimited_v') : whole(r.n)) + '</b><small>' + (r.price !== null ? (r.sheaf > 1 ? t('ironhud.shop_shots', { n: r.sheaf }) : t('ironhud.shop_each')) : t('ironhud.can_use')) + '</small>') + '</span>'
    + press('toggle', r.slot, t('ironhud.automation'), '', ' role="switch" aria-checked="' + r.on + '"') + press('remove', r.slot, t('ironhud.remove'), '×') + '</li>';
}

/* A list with rows under its foot fades there, until it is scrolled to its end. */
function cueMore(box) {
  const cue = () => cls(box, 'is-more', box.scrollTop + box.clientHeight < box.scrollHeight - 2);
  if (!box.onscroll) box.onscroll = cue;
  cue();
}

/** Patch the open window from the plans. `restores(kind, n)`: what `n` restores to this hero now. `msg`: the bar's own answer line. `undo`: what Use for All Heroes did can be undone. */
export function patchSupplies(pane, ctx, plans, restores, msg, undo = false) {
  const set = settingsOf(ctx.character);
  patchBody(pane, ctx, WINDOW_KINDS.map((k) => {
    const p = plans[k], gives = (r) => { const n = amountOf(set, r.id); return givesHtml(k, n ? restores(k, n) : 0); };
    return ruleSec(KIND_NAME[k], p.rules.length) + (p.rules.length ? '<ol>' + p.rules.map((r, i) => ruleHtml(ctx, p, r, i, gives(r))).join('') + '</ol>' : '<p class="hi-rule-none">' + t('ironhud.empty_supply') + '</p>');
  }).join(''), msg);
  /* said from the first change on (H43), beside the two presses that settle it */
  const changed = isChanged(ctx.character);
  cls(pane, 'is-changed', changed);
  text(pane.querySelector('.hi-ask'), changed ? t('ironhud.unsaved') : '');
  const adding = pane.querySelector('.hi-add').classList.contains('is-open'), all = pane.querySelector('[data-hs-act="hi-sup-all"]');
  /* for the player's own other heroes, once this one's changes are saved */
  prop(all, 'hidden', adding || changed || !(ctx.peers ? ctx.peers() : []).some((h) => h && h !== ctx.character));
  prop(pane.querySelector('[data-hs-act="hi-sup-undo"]'), 'hidden', adding || changed || !undo);
  prop(all, 'disabled', !WINDOW_KINDS.some((k) => plans[k].rules.some((r) => r.on)));
  text(pane.querySelector('.ik-plate'), t(adding ? 'ironhud.add_supply' : 'ironhud.supplies'));
  text(pane.querySelector('[data-x="add"]'), t(adding ? 'controls.back' : 'ironhud.add_supply'));
  for (const box of pane.querySelectorAll('.hi-rules, .hi-add')) cueMore(box);
}

/** Write a window's rows when they changed, and its answer line. */
export function patchBody(pane, ctx, html, msg) {
  const body = pane.querySelector('.hi-rules');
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

/**
 * What Add Supply offers of `kind`: every food or drink the hero has or the Shop sells that has no rule yet, the hero's own first, each run from the
 * least it restores to the most: [{ kind, id, name, n, price, amount, stored }]. `price` is null for one the player has. One that lies in Storage (`bank`) is offered
 * too, `stored` true: the server feeds a hunt from there once a rule names it (1176-hunt-restock-storage.sql). Pure over the server's sections.
 */
export function offersOf(kind, set, bag, bank = []) {
  const inBank = new Map((bank || []).map((b) => [b.id, b.qty])), carries = new Set((bag || []).filter((b) => b.qty > 0).map((b) => b.id));
  bag = (bag || []).concat((bank || []).filter((b) => b.qty > 0 && !carries.has(b.id)));
  const have = new Set(set.slots.filter((s) => !s.empty).map((s) => s.action.id));
  const run = tableOf('food', { discipline: set.discipline, role: set.role, bag, store: set.store, set }).runs.find((x) => x.kind === kind);
  return (run ? run.rows : []).map((r) => ({ kind, id: r.action.id, name: r.name, n: Number.isInteger(r.carry) ? r.carry : 0, price: r.store ? r.price : null, amount: r.amount, store: r.store, stored: !r.store && !carries.has(r.action.id) && inBank.has(r.action.id) }))
    .filter((r) => !have.has(r.id) && (r.n > 0 || (r.store && r.price !== null)))
    .sort((a, b) => Number(a.store) - Number(b.store) || a.amount - b.amount);
}

/** Fill the Add Supply page: food and drink side by side, each with what it restores and what it costs. `set`: the settings with the window's unsaved slots. */
export function fillOffers(pane, ctx, set, bag, restores, bank) {
  const all = WINDOW_KINDS.map((k) => [k, offersOf(k, set, bag, bank)]).filter(([, l]) => l.length);
  const offer = (r) => '<button type="button" class="hh-seg" data-hs-act="hi-rule" data-x="pick" data-id="' + esc(r.id) + '" data-kind="' + r.kind + '"><span class="hi-r-ico">' + itemIconHtml(ctx.glyphs, r.id) + '</span><b>' + esc(r.name) + '</b>'
    + givesHtml(r.kind, restores(r.kind, r.amount)) + '<span class="hi-stock"><b>' + (r.price === null ? whole(r.n) : gold(r.price)) + '</b><small>' + t(r.stored ? 'hud.ir_stored' : r.price === null ? 'ironhud.can_use' : 'ironhud.shop_each') + '</small></span></button>';
  pane.querySelector('.hi-add').innerHTML = (all.length ? all.map(([k, l]) => '<div class="hi-offers">' + IK.sec(KIND_NAME[k]) + l.map(offer).join('') + '</div>').join('')
    : '<p class="hi-rule-none">' + t('ironhud.no_other') + '</p>');
}
