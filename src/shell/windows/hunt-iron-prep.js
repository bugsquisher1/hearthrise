// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/hunt-iron-prep.js — THE PREPARATION TAB OF THE NEW HUNTS WINDOW (?ui=iron; the owner's final prototype, 2026-12-22).
//
//   Lowest Stamina        the hero whose Stamina ends first, everybody's in the tooltip
//   Needs Attention       what stops, strips or wastes something this hunt, a hero a line, with the press that fixes it
//   Supplies              a hero a row: Food, Drink, Ammo or Runes and the Blessing, each the first stock in use and its count, else the store's price,
//                         a press on it goes where it is changed: that hero's bar slot or Inventory, or the Shop's Blessings (2026-12-24: they answered no press),
//                         and under a food or drink what one restores (owner 2026-12-22: "i have no idea how much any of this heals for")
//   Imbuements            what each hero wears with its hunted hours left (the server's), marked where it does nothing on this ground (../imbue-hints.js)
//   Automatic Purchases   what the store sells once a stock is out, and the Gold Reserve it never spends
// The server says how much is carried, never how fast it goes, so no duration and no cost an hour stands here. The words of a line are hunt-go.js's.
// Heroes another account plays are left out: the server does not send what they carry. This module draws, and sends nothing.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/depth.js';
import '../../data/text/late/ironhud.js';
import { rows, text, cls, prop, attr, element, markup } from '../../render/paint.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { gold, hoursWords, listWords, whole, capital } from '../../render/format.js';
import { t } from '../../render/player-text.js';
import { IK } from '../../render/iron-kit.js';
import { paintName } from '../../render/name-fit.js';
import { dec } from '../../data/lang.js';
import { TARGET_MODES, HUNT_STANCES } from '../../data/rule-subjects.js';
import { levelOf } from '../../session/character-sections.js';
import { nameOf, blessingsOf, imbuesOf } from '../../session/item-sections.js';
import { settingsOf, staminaOf, goldFloorOf, huntBestsOf } from '../../session/hunt-sections.js';
import { restoresOn } from '../../hunt-view/cast-view.js';
import { itemIconHtml } from '../widgets/bits.js';
import { amountOf, splitOf, OVER_S } from '../widgets/iron-supplies.js';
import { loadoutName } from '../widgets/iron-slots.js';
import { beforeLines, reserveWords, storeBuysOf, supplyCells } from '../hunt-go.js';
import { imbueEffect } from '../imbue-words.js';
import { idleOn } from '../imbue-hints.js';
import { patchDo, heroOf } from './hunt-detail.js';
import { openSlot } from '../bar-draft.js';
import { resetConfigureView } from './configure-action-door.js';
import { patchRows } from './hunt-facts.js';
import { staminaWords } from './hunt-strip.js';
import { faceHtml, patchFace } from './hunt-iron-face.js';
import { hover, modeBest, tipCard, tipLine, tipRow } from './depth-bits.js';

const h4 = (k) => IK.sec(t(k), { attrs: { role: 'heading', 'aria-level': 4 } });
/* the table's columns after the hero: [its class, its heading] */
const COLS = Object.freeze([['food', 'hunting.food'], ['drink', 'hunting.drink'], ['shot', 'depth.ammo_runes'], ['bless', 'hunts.f_blessing']]);
const BUYS = ['food', 'drink', 'rune', 'ammo'];
const LOW_MS = 2 * 3600000;   // Stamina under this is said in the warning color, as hunt-go.js's own line is

/** The tab's first blocks. `after`: what a hero does after the hunt (./hunt-after-pane.js), over the supplies. */
export const prepHtml = (after = '') => '<p class="hi-note hw-hunt-pack"></p><div class="hp-stamina ik-row" tabindex="0"><span>' + esc(t('depth.low_stamina')) + '</span><b></b></div>'
  + '<div class="hp-cost ik-row" tabindex="0"><span>' + esc(t('depth.supply_cost')) + '</span><b></b></div>'
  + '<section class="hp-needs">' + h4('depth.needs') + IK.btn(t('depth.add_all'), { act: 'prep-all', link: true, cls: 'hp-all', attrs: { hidden: true } }) + '<ul class="hi-lines"></ul></section>' + after
  + '<section class="hp-supplies">' + '<div class="hp-heads">' + h4('depth.supplies') + COLS.map(([, k]) => '<span>' + esc(t(k)) + '</span>').join('') + '</div><div class="hp-table"></div></section>'
  + '<section class="hp-imbues">' + h4('satchel.imbuements') + '<dl class="hf-rows"></dl></section>'
  + '<section class="hi-store">' + h4('depth.auto_buys') + '<dl class="hf-rows"></dl></section>';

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
const weakRow = (w, h, hunt) => ({ label: t('hunting.food'), value: t(w.hp ? 'depth.weak_food' : 'bar.food_weak', Object.assign({}, w, { heal: whole(onGround(h, hunt, 'food', w.amount)) })), more: '' });

/**
 * WHAT NEEDS ATTENTION among the heroes a press sends (`going`: go-ask.js goingOwn): [{ key, cs, name, mine, label, words, short, take, bar }]. A supply that is
 * simply carried or bought is the table's; here is a line that stops or strips the hunt, holds goods no slot uses, or has a press. `other`: another
 * setup picked for the hero on screen. A line about tasks is that hero's alone. Pure over the sections.
 */
export function needsOf(cs, going, hunt, other) {
  const all = going.flatMap((h) => {
    const mine = h === cs, poor = reserveWords(h), cells = /** @type {any} */ (poor && supplyCells(h, hunt)) || {}, name = nameOf(h) || t('away.your_hero');
    /* with no gold to buy it, a supply that is out is out for the hunt: the store's price in its cell is no answer */
    const out = COLS.filter(([k]) => UNIT[k] && cells[k] && !cells[k].own).map(([k, label]) => ({ key: h.slot + ':no-' + k, cs: h, name, mine, label: t(label), words: t('hunts.f_none'), short: true }));
    return out.concat((beforeLines(h, { hunt, other: mine ? other : null, going: [h], carriedOnly: true }) || []).map((/** @type {any} */ l) => ({ l, row: l.weak ? weakRow(l.weak, h, hunt) : l.id === 'gold' && poor ? Object.assign(beforeRow(l), { more: poor }) : beforeRow(l) }))
      .filter(({ l, row }) => l.id !== 'blessings' && l.id !== 'stamina' && (mine || l.id !== 'tally') && (l.short || !row.label || row.more || l.bar || (l.take && l.take.length)))
      .map(({ l, row }) => ({ key: h.slot + ':' + l.id, cs: h, name, mine, label: row.label, words: row.more || row.value, short: !!l.short, take: l.take, bar: l.bar, moves: l.moves })));
  }).sort((a, b) => Number(b.short) - Number(a.short));
  /* the same line of several heroes is said once, with their names; of everyone going, with none */
  const said = new Map();
  for (const l of all) {
    const k = l.bar || l.moves || (l.take && l.take.length) ? l.key : l.label + ':' + l.words, was = said.get(k);
    if (was) was.names.push(l.name); else said.set(k, Object.assign(l, { names: [l.name] }));
  }
  return [...said.values()].map((l) => Object.assign(l, { name: l.names.length === going.length ? '' : listWords(l.names) }));
}

/* what one food or drink restores to hero `h` on the picked ground, the number the hunt gives and the action bar shows there (next-copy review
   2026-12-23 H149: +96 here, +74 in the hunt): on its cell, its line and in its tooltip; '' for ammunition, a rune, or a row the server has not sent */
const UNIT = Object.freeze({ food: 'hud.hp_k', drink: 'hud.mana_k' });
const onGround = (h, hunt, kind, n) => { const lv = levelOf(h); return n > 0 && lv ? restoresOn(hunt, lv.level, kind === 'food' ? 'hp' : 'mana', n) : n; };
const amountFor = (h, id, kind, hunt) => { const set = settingsOf(h); return onGround(h, hunt, kind, (set && id && amountOf(set, id)) || 0); };
const givesWords = (kind, n) => (n > 0 && UNIT[kind] ? t('ironhud.gives', { n: whole(n), what: t(UNIT[kind]) }) : '');
/* " (+55 HP)" after a purchase's name, " (+55–61 HP)" to heroes of different Levels; '' as above */
const givesAll = ({ kind, all }) => { const lo = Math.min(...all), hi = Math.max(...all); return givesWords(kind, lo) ? ' (' + t('ironhud.gives', { n: whole(lo) + (hi > lo ? '–' + whole(hi) : ''), what: t(UNIT[kind]) }) + ')' : ''; };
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
const rowHtml = '<div class="hp-row"><div class="hp-who">' + faceHtml() + '<span><b></b><small></small></span></div>' + COLS.map(([k]) => '<button type="button" class="hp-cell" data-hs-act="prep-cell" data-k="' + k + '"><span class="ik-sock"></span><small></small>' + (UNIT[k] ? '<small class="hp-gives"></small>' : '') + '</button>').join('') + '</div>';

function patchTable(box, ctx, heroes, hunt) {
  rows(box, heroes, {
    key: (h) => String(h.slot),
    build: () => { const el = element(ctx.doc, rowHtml); for (const c of el.querySelectorAll('.hp-cell')) hover(c, () => TIPS.get(c) || ''); return el; },
    patch: (el, h) => {
      const lv = levelOf(h), who = nameOf(h) || t('away.your_hero'), c = /** @type {any} */ (supplyCells(h, hunt) || {});
      patchFace(el.querySelector('.hi-face'), ctx, h, null);
      paintName(el.querySelector('.hp-who b'), who, 8);
      text(el.querySelector('.hp-who small'), lv ? t('hunting.level', { level: lv.level }) : '');
      const cells = { food: cellOf('hunting.food', c.food, who, 'food', h, hunt), drink: cellOf('hunting.drink', c.drink, who, 'drink', h, hunt), shot: cellOf(c.ammo ? 'hunting.ammo' : 'hunting.runes', c.ammo || c.rune, who), bless: blessOf(blessingsOf(h), who) };
      for (const cell of el.querySelectorAll('.hp-cell')) {
        attr(cell, 'data-slot', String(h.slot));
        attr(cell, 'data-at', slotAt(cell.getAttribute('data-k'), c, h));
        const x = cells[cell.getAttribute('data-k')];
        cls(cell, 'is-none', !x.words);
        markup(cell.firstElementChild, x.icon === 'bless' ? '<i class="hp-bless"></i>' : x.icon ? itemIconHtml(ctx.glyphs, x.icon) : '');
        text(cell.children[1], x.words);
        attr(cell.children[1], 'data-tone', x.tone);
        if (cell.children[2]) text(cell.children[2], x.gives);
        TIPS.set(cell, x.tip);
      }
    },
  });
}

/** hunt-go.js setupsOf under the new interface's names: one nobody has named is Loadout 1 here too, as on the bar and in Loadouts (hunting review H154). Pure. */
export const asLoadouts = (setups) => setups && setups.map((p) => ({ ...p, name: loadoutName(p.name) }));

/** `v`: { r, now, going, size, other, pending }; `size` is the party's seats, a friend's hero with them (the record that counts is the party's). True when a line there stops or strips the hunt (the tab's mark). */
export function patchHeroes(det, ctx, v) {
  const cs = ctx.character, heroes = v.going;
  const st = heroes.map((h) => ({ name: nameOf(h) || t('away.your_hero'), s: staminaOf(h) })).filter((x) => x.s).sort((a, b) => a.s.shownMs - b.s.shownMs), low = det.querySelector('.hp-stamina');
  prop(low, 'hidden', !st.length);
  if (st.length) {
    text(low.lastElementChild, (st.length > 1 ? st[0].name + ' · ' : '') + staminaWords(st[0].s.shownMs));
    attr(low.lastElementChild, 'data-tone', st[0].s.shownMs < LOW_MS ? 'warn' : null);
    if (!TIPS.has(low)) hover(low, () => TIPS.get(low));
    TIPS.set(low, tipCard(t('hunts.strip_stamina'), t('depth.stamina_left'), st.map((x) => tipRow(x.name, staminaWords(x.s.shownMs))).join('')));
  }
  /* what the heroes' supplies cost an hour, as recorded: each hero's best XP hunt here (hunt_bests); a hero with none leaves no total */
  const cost = det.querySelector('.hp-cost'), spent = heroes.map((h) => { const b = huntBestsOf(h), best = modeBest(b && b.grounds[v.r.hunt], v.size > 1).best; return { name: nameOf(h) || t('away.your_hero'), n: best ? best.supplyH : null }; });
  const known = spent.length > 0 && spent.every((x) => x.n !== null), rate = (n) => (n === null ? t('depth.no_record') : t('depth.gp_hour', { n: whole(n) }));
  text(cost.lastElementChild, rate(known ? spent.reduce((n, x) => n + x.n, 0) : null));
  attr(cost.lastElementChild, 'data-tone', known ? null : 'none');
  if (!TIPS.has(cost)) hover(cost, () => TIPS.get(cost));
  TIPS.set(cost, tipCard(t('depth.supply_cost'), t('depth.best_record'), spent.map((x) => tipRow(x.name, rate(x.n))).join('') + tipLine(t('depth.supply_cost_why'))));
  /* Storage and the bar are a town's: during a hunt its lines wait for the next one */
  const needs = v.now ? [] : needsOf(cs, heroes, v.r.hunt, v.other), box = det.querySelector('.hp-needs');
  prop(box, 'hidden', !needs.length);
  /* the same press on several heroes' lines is one press too (2026-12-24: four heroes, four presses); a Withdraw stays a hero's own, Storage being one stock for all */
  const all = box.querySelector('.hp-all'), { pending } = v;
  prop(all, 'hidden', needs.filter((l) => l.bar).length < 2);
  prop(all, 'disabled', pending);
  rows(box.querySelector('.hi-lines'), needs, {
    key: (l) => l.key,
    build: () => element(ctx.doc, '<li class="hp-need"><b></b><span></span><span class="hi-line-do"></span></li>'),
    patch: (li, l) => {
      cls(li, 'is-short', l.short);
      text(li.children[0], [l.name, l.label].filter(Boolean).join(' · '));
      text(li.children[1], l.words);
      patchDo(li.children[2], ctx, { take: l.take, bar: l.bar, moves: l.moves, slot: l.cs.slot }, v.pending, t('hunts.add_to_bar'));
    },
  });
  patchTable(det.querySelector('.hp-table'), ctx, heroes, v.r.hunt);
  const worn = heroes.flatMap((h) => Object.values(imbuesOf(h) || {}).map((x) => ({ x, idle: idleOn(x.id, v.r.hunt), name: heroes.length > 1 ? nameOf(h) || t('away.your_hero') : '', level: (levelOf(h) || {}).level }))), imb = det.querySelector('.hp-imbues');
  prop(imb, 'hidden', !worn.length);
  patchRows(imb.querySelector('.hf-rows'), ctx, worn.map(({ x, idle, name, level }) => ['~' + [name, x.name].filter(Boolean).join(' · '),
    idle ? t('hunts.imbue_idle', { left: hoursWords(x.msLeft) }) : hoursWords(x.msLeft), idle ? 'warn' : '', imbueEffect(x.id, x.band, level)]));
  /* what the store sells the heroes going, an item once: each hero's own bar and stock, and what one restores to them (from the least to the most) */
  const sold = new Map();
  for (const h of heroes) for (const b of v.other && h === cs ? [] : storeBuysOf(h, v.r.hunt)) {
    const k = b.name + b.price, n = UNIT[b.kind] ? amountFor(h, b.id, b.kind, v.r.hunt) : 0, was = sold.get(k);
    if (was) was.all.push(n); else sold.set(k, Object.assign(b, { all: [n] }));
  }
  const buys = [...sold.values()].sort((a, b) => BUYS.indexOf(a.kind) - BUYS.indexOf(b.kind)), keep = goldFloorOf(cs);
  const store = det.querySelector('.hi-store');
  prop(store, 'hidden', !buys.length);
  patchRows(store.querySelector('.hf-rows'), ctx, buys.map((b) => ['~' + b.name + givesAll(b), t('hunts.f_price', { price: b.price, each: b.each || t('depth.each') }).trim(), 'gold'])
    .concat(keep === null ? [] : [['hunts.f_gold_reserve', gold(keep), 'gold']]));
  /* the setup in use, as it stands */
  const s = settingsOf(cs), facts = [];
  if (s && !v.other) {
    if (HUNT_STANCES[s.stance]) facts.push(['prep.stance', HUNT_STANCES[s.stance].label, '']);
    if (TARGET_MODES[s.targetMode]) facts.push(['prep.target', TARGET_MODES[s.targetMode].label, '']);
    if (s.chase !== null) facts.push(['prep.chase', t(s.chase ? 'away.line_on' : 'away.line_off'), '']);
    if (s.distance !== null) facts.push(['prep.distance', String(s.distance), '']);
  }
  patchRows(det.querySelector('.hi-loadout .hf-rows'), ctx, facts);
  return needs.some((l) => l.short);
}
