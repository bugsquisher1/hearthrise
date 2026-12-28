// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/hunt-iron-prep.js — WHAT A HERO TAKES ALONG, FOR HUNT PREPARATION (./hunt-ready.js) AND THE HUNTS WINDOW'S MARK ON IT (?ui=iron).
//
//   needsOf     what stops, strips or wastes something this hunt, a hero a line, with the press that fixes it
//   cells       Food, Drink, Ammo or Runes and the Blessing, each the first stock in use and its count, else the store's price, and under a food or
//               drink what one restores (owner 2026-12-22: "i have no idea how much any of this heals for"). A press goes where it is changed
// The server says how much is carried, never how fast it goes, so no duration and no cost an hour stands here. The words of a line are hunt-go.js's.
// Heroes another account plays are left out: the server does not send what they carry. This module draws, and sends nothing.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/depth.js';
import '../../data/text/late/ironhud.js';
import { text, cls, attr, markup } from '../../render/paint.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { listWords, whole, capital, shortTime } from '../../render/format.js';
import { t } from '../../render/player-text.js';
import { CONSUMABLES } from '../../data/consumables.js';
import { dec } from '../../data/lang.js';
import { levelOf } from '../../session/character-sections.js';
import { nameOf, blessingsOf, carriedOf } from '../../session/item-sections.js';
import { settingsOf } from '../../session/hunt-sections.js';
import { restoresOn } from '../../hunt-view/cast-view.js';
import { itemIconHtml, itemName } from '../widgets/bits.js';
import { amountOf, splitOf, OVER_S } from '../widgets/iron-supplies.js';
import { beforeLines, reserveWords, supplyCells } from '../hunt-go.js';
import { lastsOf } from '../supply-dry.js';
import { heroOf } from './hunt-detail.js';
import { openSlot } from '../bar-draft.js';
import { resetConfigureView } from './configure-action-door.js';
import { hover, tipCard, tipLine, tipRow } from './depth-bits.js';

/* a hero's supplies: [its class, its heading]; the third reads Ammo or Runes for the hero */
const COLS = Object.freeze([['food', 'hunting.food'], ['drink', 'hunting.drink'], ['shot', 'depth.ammo_runes'], ['bless', 'hunts.f_blessing']]);

/* A LINE AS A LABEL AND A VALUE (CLAUDE.md §11): hunt-go.js writes "<Label>: <value>", then what is wrong with it after a full stop. A line of
   another kind (a tally elsewhere, weak food) has no label. Pure. */
const ROW_IDS = /^(food|drink|rune|ammo|stamina|gold|bag(:\d+)?|weapon|bar|other|none)$/;
export function beforeRow(l) {
  const at = ROW_IDS.test(l.id) ? l.text.indexOf(': ') : -1;
  if (at <= 0) return { label: '', value: l.text, more: '' };
  const [value, ...more] = l.text.slice(at + 2).split('. ');
  return { label: l.text.slice(0, at), value: capital(value), more: more.join('. ') };
}

/* store food too weak for the ground, by its name: the new bar shows no slot numbers (next-copy review 2026-12-23 H47) */
const weakRow = (w, h, hunt) => ({ label: t('hunting.food'), value: t(!w.hp ? 'bar.food_weak' : ownFood(h) ? 'depth.weak_food_after' : 'depth.weak_food', Object.assign({}, w, { own: ownFood(h), heal: whole(onGround(h, hunt, 'food', w.amount)) })), more: '' });
/* the hero's own food, eaten before the store's, by its name, or '': the warning is of what comes after it (play review, 2026-12-28: "Salted Shrimp" beside a bag of Cooked Shrimp) */
function ownFood(h) {
  const set = settingsOf(h), has = new Set((carriedOf(h) || []).filter((r) => r.qty > 0).map((r) => r.id));
  const sl = set && set.slots.find((s) => s && !s.empty && s.enabled !== false && s.action && s.action.type === 'consume' && has.has(s.action.id) && (CONSUMABLES[s.action.id] || {}).kind === 'food');
  return sl ? itemName(sl.action.id) : '';
}

/**
 * WHAT NEEDS ATTENTION among the heroes a press sends (`going`: go-ask.js goingOwn): [{ key, cs, name, mine, label, words, short, bar, moves }]. A supply that is
 * simply carried or bought is the table's; here is a line that stops or strips the hunt, holds goods no slot uses, or has a press. `other`: another
 * setup picked for the hero on screen. A line about tasks is that hero's alone. Food the bar names that Storage holds is no line: the start packs the hero's
 * share of it, which its cell counts (1197-party-storage-draw.sql; the playthrough of 2026-12-24 read "Food: None" on four heroes that all left with 149). Pure over the sections.
 */
export function needsOf(cs, going, hunt, other) {
  const all = going.flatMap((h) => {
    const mine = h === cs, poor = reserveWords(h), cells = /** @type {any} */ (poor && supplyCells(h, hunt)) || {}, name = nameOf(h) || t('away.your_hero');
    /* with no gold to buy it, a supply that is out is out for the hunt: the store's price in its cell is no answer */
    const out = COLS.filter(([k]) => UNIT[k] && cells[k] && !cells[k].own).map(([k, label]) => ({ key: h.slot + ':no-' + k, cs: h, name, mine, label: t(label), words: t('hunts.f_none'), short: true }));
    /* ...and the hero's own with none from the Shop behind it, when it won't last (play review, 2026-12-28: the drinks ran out overnight unsaid) */
    for (const [k, label] of COLS) { const l = UNIT[k] && lastsOf(h, k, cells[k]); if (l) out.push({ key: h.slot + ':lasts-' + k, cs: h, name, mine, label: t(label), words: t(k === 'drink' ? 'depth.drink_lasts' : 'depth.food_lasts', { item: l.item, time: shortTime(l.ms) }), short: true }); }
    return out.concat((beforeLines(h, { hunt, other: mine ? other : null, going: [h], carriedOnly: true }) || []).map((/** @type {any} */ l) => ({ l, row: l.weak ? weakRow(l.weak, h, hunt) : l.id === 'gold' && poor ? Object.assign(beforeRow(l), { more: poor }) : beforeRow(l) }))
      .filter(({ l, row }) => l.id !== 'blessings' && l.id !== 'stamina' && (mine || l.id !== 'tally') && (l.short || !row.label || (row.more && !(l.take && l.take.length)) || l.bar))
      .map(({ l, row }) => ({ key: h.slot + ':' + l.id, cs: h, name, mine, label: row.label, words: row.more || row.value, short: !!l.short, bar: l.bar, moves: l.moves })));
  }).sort((a, b) => Number(b.short) - Number(a.short));
  /* the same line of several heroes is said once, with their names; of everyone going, with none */
  const said = new Map();
  for (const l of all) {
    const k = l.bar || l.moves ? l.key : l.label + ':' + l.words, was = said.get(k);
    if (was) was.names.push(l.name); else said.set(k, Object.assign(l, { names: [l.name] }));
  }
  return [...said.values()].map((l) => Object.assign(l, { name: l.names.length === going.length ? '' : listWords(l.names) }));
}

/** Does something stop or strip the hunt of a hero going? The mark on Hunts' Preparation press. Pure over the sections. */
export const anyShort = (cs, going, hunt, other) => needsOf(cs, going, hunt, other).some((l) => l.short);

/* what one food or drink restores to hero `h` on the picked ground, the number the hunt gives and the action bar shows there (next-copy review
   2026-12-23 H149: +96 here, +74 in the hunt): on its cell, its line and in its tooltip; '' for ammunition, a rune, or a row the server has not sent */
const UNIT = Object.freeze({ food: 'hud.hp_k', drink: 'hud.mana_k' });
export const onGround = (h, hunt, kind, n) => { const lv = levelOf(h); return n > 0 && lv ? restoresOn(hunt, lv.level, kind === 'food' ? 'hp' : 'mana', n) : n; };
const amountFor = (h, id, kind, hunt) => { const set = settingsOf(h); return onGround(h, hunt, kind, (set && id && amountOf(set, id)) || 0); };
export const givesWords = (kind, n) => (n > 0 && UNIT[kind] ? t('ironhud.gives', { n: whole(n), what: t(UNIT[kind]) }) : '');
const givesTip = (kind, n) => { const s = splitOf(n); return givesWords(kind, n) ? tipRow(t('ironhud.restores'), whole(n) + ' ' + t(UNIT[kind])) + tipRow(t('ironhud.at_once'), whole(s.now)) + tipRow(t('ironhud.over_time', { secs: OVER_S }), whole(s.rest)) : ''; };

/* one supply cell: { icon, words, tone, gives } and its tooltip. `kind`: the column's, for what one restores to hero `h` on ground `hunt` */
function cellOf(k, c, who, kind = '', h = null, hunt = '') {
  if (!c) return { icon: null, words: '', tone: null, gives: '', tip: '' };
  const { own, store } = c, sub = who + ' · ' + t(k), sells = store ? tipRow(t('depth.when_out'), store.name) + tipRow(t('depth.price'), t('hunts.f_price', { price: store.price, each: store.each })) : tipRow(t('depth.when_out'), t('depth.nothing'));
  const n = UNIT[kind] && (own || store) ? amountFor(h, (own || store).id, kind, hunt) : 0, gives = givesWords(kind, n), does = givesTip(kind, n);
  if (own) return { icon: own.id, words: own.free ? t('hunts.unlimited') : whole(own.n), tone: null, gives,
    tip: tipCard(own.name, sub, does + (own.free ? tipRow(t('depth.carried'), t('hunts.unlimited')) : tipRow(t('depth.carried'), whole(own.n - own.stored)) + (own.stored ? tipRow(t('depth.stored'), whole(own.stored)) : '')) + sells) };
  if (store) return { icon: store.id, words: t('depth.gp', { price: store.price }), tone: h && reserveWords(h) ? 'loss' : 'gold', gives, tip: tipCard(store.name, sub, does + tipRow(t('depth.price'), t('hunts.f_price', { price: store.price, each: store.each })) + tipLine(t('depth.as_used'))) };
  return { icon: null, words: t('hunts.f_none'), tone: 'loss', gives: '', tip: tipCard(t('hunts.f_none'), sub, tipLine(t('depth.no_slot_stock'))) };
}

function blessOf(b, who) {
  if (!b || !b.tiers.length) return { icon: null, words: '', tone: null, tip: '' };
  const on = b.permille > 0;
  return { icon: on ? 'bless' : null, words: t(on ? 'hunts.f_blessing_on' : 'hunts.f_none'), tone: on ? 'ok' : null,
    tip: tipCard(t('hunts.f_blessing'), who, tipRow(t('depth.bless_cut'), on ? t('depth.minus', { pct: dec(b.permille / 10) }) : t('hunts.f_none')) + tipLine(t('depth.bless_rule'))) };
}

/* the bar slot a press on a cell opens: the supply's own, else the first empty one; null for ammunition, which no slot holds */
const slotAt = (k, c, h) => {
  const x = k === 'shot' ? !c.ammo && c.rune : c[k];
  if (x) return String(x.at);
  if (!UNIT[k]) return null;
  const { slots } = settingsOf(h) || { slots: [] }, free = slots.findIndex((s) => s.empty);
  return String(free >= 0 ? free : slots.length < 20 ? slots.length : 0);
};

/** A press on a cell. A Food, a Drink or a rune's ability opens its slot of that hero's Action Bar, ammunition its Inventory, a Blessing the Shop's.
    `ctx` is the page's, the leader's (hunt-scratch.js leadCtx); `viewed` the hero on screen, whose windows open. */
export function pressCell(ctx, viewed, el) {
  const to = heroOf(ctx, ctx.character, el), k = el.getAttribute('data-k'), at = el.getAttribute('data-at');
  if (k === 'bless') { ctx.wm.openTab('shop', 'services'); return; }
  const win = at === null ? 'inventory' : 'configure-action';
  if (at !== null) { openSlot(to, Number(at), k === 'shot' ? 'spells' : 'food'); resetConfigureView(to); }
  if (to === viewed || !ctx.goTo) { ctx.wm.open(win); ctx.refresh(win); } else ctx.goTo(to.slot, win);
}

const TIPS = new WeakMap();   // a cell -> its tooltip, as last painted

/** A hero's four supplies (built once), each under its own word. */
export const cellsHtml = () => '<div class="hp-cells">' + COLS.map(([k, label]) => '<button type="button" class="hp-cell" data-hs-act="prep-cell" data-k="' + k + '"><i>' + esc(t(label)) + '</i><span class="ik-sock"></span><small></small>'
  + (UNIT[k] ? '<small class="hp-gives"></small>' : '') + '</button>').join('') + '</div>';

/** The supplies of hero `h` on ground `hunt`, in `box` (cellsHtml's). Answers what they are (hunt-go.js supplyCells). */
export function patchCells(box, ctx, h, hunt) {
  const who = nameOf(h) || t('away.your_hero'), c = /** @type {any} */ (supplyCells(h, hunt) || {}), shot = c.ammo || !c.rune ? 'hunting.ammo' : 'hunting.runes';
  const cells = { food: cellOf('hunting.food', c.food, who, 'food', h, hunt), drink: cellOf('hunting.drink', c.drink, who, 'drink', h, hunt), shot: cellOf(shot, c.ammo || c.rune, who), bless: blessOf(blessingsOf(h), who) };
  for (const cell of box.querySelectorAll('.hp-cell')) {
    const k = cell.getAttribute('data-k'), x = cells[k], [label, sock, words, gives] = cell.children;
    if (!TIPS.has(cell)) hover(cell, () => TIPS.get(cell) || '');
    TIPS.set(cell, x.tip);
    if (k === 'shot') text(label, t(shot));
    attr(cell, 'data-slot', String(h.slot));
    attr(cell, 'data-at', slotAt(k, c, h));
    cls(cell, 'is-none', !x.words);
    cls(cell, 'is-out', x.tone === 'loss');
    markup(sock, x.icon === 'bless' ? '<i class="hp-bless"></i>' : x.icon ? itemIconHtml(ctx.glyphs, x.icon) : '');
    text(words, x.words);
    attr(words, 'data-tone', x.tone);
    if (gives) text(gives, x.gives);
  }
  return c;
}
