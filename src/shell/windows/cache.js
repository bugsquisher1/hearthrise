// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/cache.js — THE CACHE WINDOW (?ui=iron; owner-approved prototype 2026-12-22; 1438-ground-caches.sql).
//
// A sealed cache stands on the stone with what opening it costs, what the shop pays for it and what may be inside. Paid for, its three rewards
// stand there instead, each with what it is worth to this account's heroes, and the player keeps one. Closing never costs anything: a sealed
// cache stays in the bag, and an opened one keeps the same three rewards on the server until one is chosen, a reload included.
//
// EVERY FEE, REWARD AND PRICE IS THE SERVER'S (src/session/ground-caches.js, the shop section); what may be inside is the ground's own
// catalogue rows (src/core/ground-caches.js), the ones the server draws from. Gold spent and an item sold are asked once more first (../armed-ask.js).
//
//   renderCache       the window; the item it opens on comes with the press (window-manager.js openTab)
//   insideOf(ground)  what a ground's cache may hold, as rows [{ label, value }]: the coin aside, which is the server's · Pure
// ════════════════════════════════════════════════════════════════════════
import { rows, text, prop, cls, attr, element } from '../../render/paint.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { t } from '../../render/player-text.js';
import { gold, whole, MINUS } from '../../render/format.js';
import { IK } from '../../render/iron-kit.js';
import { ITEMS } from '../../data/items.js';
import { TEMPER_KITS } from '../../data/temper.js';
import { CACHE, cacheGroundOf } from '../../data/ground-caches.js';
import { cacheRowsOf } from '../../core/ground-caches.js';
import { imbueBandOf } from '../../data/imbue-rules.js';
import { traitSeat } from '../../render/source-names.js';
import { bagOf, goldOf, shopOf, equipmentOf, skillsOf, nameOf } from '../../session/item-sections.js';
import { levelOf } from '../../session/character-sections.js';
import { wornPieceOf } from '../../session/piece-sections.js';
import { huntName } from '../../session/party-sections.js';
import { askCaches, cachesOf, openCache, pickOffer } from '../../session/ground-caches.js';
import { holdAsks, armAsk, askStands, dropAsk } from '../armed-ask.js';
import { runIntent } from '../intent-words.js';
import { compare, statLines, equipSlotFor, equipOps, handsDropped } from '../bag-model.js';
import { imbueOfItem, imbueSlotOf, imbueEffect, imbueHours } from '../imbue-words.js';
import { lootFor, lootForWords } from '../loot-for.js';
import { traitRules, pieceLevel } from '../piece-words.js';
import { tidyBarAfterSwap } from '../bar-assign.js';
import { itemName, itemNameFor, itemIconHtml } from '../widgets/bits.js';
import { cacheOffWhy } from './inventory/cache.js';
import { drawStone, drawCoins, STONE, COINS } from './early-art.js';
import '../../data/text/late/early.js';
import '../../data/text/late/sinks.js';

const LINES = 5;   // a reward's stat lines at most: the window never scrolls at 1366 x 768

/* one hero's window: the cache it is on, the reward picked, the one just kept ({ offers, n, item }) and what opening cost while that is known */
const SCRATCH = new WeakMap();
function scratchOf(cs) {
  let s = SCRATCH.get(cs);
  if (!s) { s = holdAsks('cache', { item: null, pick: null, done: null, paid: null, worn: false, pending: false, msg: '' }); SCRATCH.set(cs, s); }
  return s;
}
/* WHOSE BAG IT READS: the hero on screen's, or the one the Hunt Report opened it for (`item@slot`): that report tells every own hero's caches, so the window
   then counts them all, names the hero whose cache it is and goes on to the next one who holds one (hunting review 2026-12-23 H84). By window manager. */
const FOR = new WeakMap();
const slotFor = (ctx) => FOR.get(ctx.wm) ?? null;
const forHero = (ctx) => { const slot = slotFor(ctx), o = slot === null ? null : (ctx.peers ? ctx.peers() : []).find((h) => h && h.slot === slot); return o && o !== ctx.character ? { ...ctx, character: o } : ctx; };
const heroesOf = (ctx) => [ctx.character, ...(ctx.peers ? ctx.peers() : []).filter((h) => h && h !== ctx.character)];
const cachesIn = (cs) => (bagOf(cs) || []).filter((r) => cacheGroundOf(r.id) && r.qty > 0);
const inBags = (heroes, item = null) => heroes.reduce((n, h) => n + cachesIn(h).reduce((m, r) => m + (item === null || r.id === item ? r.qty : 0), 0), 0);
const bidOf = (cs, id) => { const s = shopOf(cs); return s && s.bids.has(id) ? s.bids.get(id) : null; };

/* what a ground's cache may hold, once a ground: the rows never change under a page */
const INSIDE = new Map();
export function insideOf(ground) {
  if (INSIDE.has(ground)) return INSIDE.get(ground);
  const all = cacheRowsOf(ground, (id) => (ITEMS[id] && ITEMS[id].v) || 0), out = [];
  const row = (label, value) => out.push(Object.freeze({ label, value }));
  if (all && all.rows.some((r) => r.kind === 'gear')) row(t('early.cb_gear'), t('early.cb_in_gear'));
  if (all && all.rows.some((r) => r.kind === 'parts')) row(t('early.cb_parts'), t('early.cb_in_parts'));
  const bench = all ? all.rows.filter((r) => r.kind === 'bench').map((r) => r.item) : [];
  if (bench.some((i) => imbueOfItem(i))) row(t('early.cb_imbues'), t('early.cb_in_imbues'));
  if (bench.some((i) => TEMPER_KITS.includes(i))) row(t('early.cb_kits'), t('early.cb_in_kits'));
  for (const i of bench) if (!imbueOfItem(i) && !TEMPER_KITS.includes(i)) row(itemNameFor(i, 2), t('early.cb_in_fuel'));
  if (all && all.traits.length) row(t('early.cb_rare'), t('early.cb_in_rare', { count: CACHE.traitOneIn }));
  INSIDE.set(ground, Object.freeze(out));
  return INSIDE.get(ground);
}

export function renderCache() {
  const fig = (k) => '<div class="cb-fig" data-fig="' + k + '"><dt></dt><dd></dd></div>';
  return '<div class="cb"><header class="cb-head"><div><p class="cb-kick"></p><h3></h3><p class="cb-lead"></p></div><dl class="cb-figs">' + fig('a') + fig('b') + fig('c') + '</dl></header>'
    + '<div class="cb-stage"><canvas class="cb-stone" aria-hidden="true"></canvas><span class="cb-box"></span><ul class="cb-offers"></ul></div>'
    + '<section class="cb-inside">' + IK.sec(t('early.cb_inside')) + '<dl></dl></section>'
    + '<footer class="cb-foot"><p class="cb-msg" role="status" aria-live="polite"></p>' + IK.btn('', { act: 'cb-sell' }) + IK.btn('', { act: 'cb-open', primary: true })
    + IK.btn('', { act: 'cb-keep', primary: true }) + IK.btn('', { act: 'cb-wear', primary: true }) + IK.btn('', { act: 'cb-next' }) + IK.btn(t('controls.close'), { act: 'cb-close' }) + '</footer></div>';
}

/* A piece on the hero it is for: each of its numbers, with what the swap changes behind it, its item Level first where a rarity moves it. `piece`: a Rare's row, or null. */
function pieceRows(cs, id, piece = null) {
  const slot = equipSlotFor(id, equipmentOf(cs) || {}), worn = slot ? (equipmentOf(cs) || {})[slot] || null : null, lv = levelOf(cs);
  const swap = new Map(compare(id, worn, lv ? { level: lv.level, equipment: equipmentOf(cs) || {} } : undefined, { piece, worn: slot ? wornPieceOf(cs, slot) : null }).map((d) => [d.label, d]));
  const il = t('item.item_level'), level = swap.has(il) ? [{ label: il, text: whole(pieceLevel(piece || { base: id })) }] : [];
  return level.concat(statLines(id, piece)).slice(0, LINES).map((l) => { const d = swap.get(l.label); return { label: l.label, value: l.text, change: d && d.text !== l.text ? d.text : '', tone: d ? (d.delta > 0 ? 'gain' : 'loss') : '' }; });
}

/** One reward as it stands on the stone: { kind, name, use, line, rare, facts: [{ label, value, change, tone }], icon }. */
function rewardOf(ctx, o, item, fee) {
  const cs = ctx.character, heroes = heroesOf(ctx), bid = o.item ? bidOf(cs, o.item) : null, worth = /** @type {any[]} */ (bid ? [{ label: t('early.cb_shop'), value: gold(bid * (o.qty || 1)), tone: 'gold' }] : []);
  if (o.kind === 'coin') {
    return { kind: t('early.cb_gold'), name: gold(o.qty), use: t('early.cb_at_once'), line: '', icon: null,
      facts: fee === null ? [] : [{ label: t('early.cb_cost'), value: MINUS + gold(fee) }, { label: t('early.cb_net'), value: (o.qty < fee ? MINUS : '+') + gold(Math.abs(o.qty - fee)), tone: 'gold' }] };
  }
  if (o.kind === 'trait') {
    const r = traitRules({ traits: [{ id: o.trait, rank: o.rank }] })[0], seat = traitSeat(o.trait), known = seat ? t('shell.role_' + seat) : '';
    return { kind: t('early.cb_rare'), name: itemName(o.base), use: r.head, line: r.text || '', rare: true, icon: o.base,
      facts: (known ? [{ label: t('early.cb_best_for'), value: known }] : []).concat(pieceRows(cs, o.base, { base: o.base, rarity: 'rare' })).slice(0, LINES) };
  }
  if (o.kind === 'gear') {
    const f = lootFor(heroes, o.item), who = (f && heroes.find((h) => nameOf(h) === f.name)) || cs, eq = equipmentOf(who) || {}, slot = equipSlotFor(o.item, eq);
    return { kind: t('early.cb_gear'), name: itemName(o.item), use: f && f.verdict === 'sidegrade' ? t('summary.for_side', { name: f.name }) : lootForWords(f), icon: o.item,
      line: slot && eq[slot] ? t('early.cb_against', { item: itemName(eq[slot]) }) : '', facts: pieceRows(who, o.item).concat(worth) };
  }
  const name = o.qty > 1 ? itemNameFor(o.item, o.qty) + ' ×' + whole(o.qty) : itemName(o.item), imbue = imbueOfItem(o.item), lv = levelOf(cs);
  if (imbue) {
    const band = imbueBandOf(imbue), slot = imbueSlotOf(imbue);
    return { kind: t('early.cb_imbue'), name, use: slot ? t('early.imb_' + slot) : '', line: lv ? imbueEffect(imbue, band, lv.level) : '', icon: o.item,
      facts: [{ label: t('early.cb_lasts'), value: t('early.cb_hours', { count: imbueHours() }) }].concat(worth) };
  }
  if (o.kind === 'parts') {
    return { kind: t('early.cb_parts'), name, use: t('early.cb_trait_part'), line: t('early.cb_part_line', { place: huntName(cacheGroundOf(item)) }), icon: o.item, facts: worth };
  }
  const kit = TEMPER_KITS.includes(o.item);
  return { kind: t(kit ? 'early.cb_kits' : 'early.cb_fuel'), name, use: t(kit ? 'early.cb_in_kits' : 'early.cb_in_fuel'), line: '', icon: o.item, facts: worth };
}

const factHtml = '<div><dt></dt><dd><b></b><small></small></dd></div>';
function paintFacts(host, doc, list) {
  rows(host, list.map((f, i) => Object.assign({ i }, f)), { key: (f) => String(f.i), build: () => element(doc, factHtml),
    patch: (el, f) => {
      text(el.querySelector('dt'), f.label); text(el.querySelector('b'), f.value); text(el.querySelector('small'), f.change ? '(' + f.change + ')' : '');
      attr(el, 'data-tone', f.tone || null);
    } });
}

/** What the window shows: { step: 'sealed' | 'open' | 'done' | 'none', item, offers, fee }. */
function viewOf(cs, sc, q) {
  if (sc.done) return { step: 'done', item: sc.done.item, offers: sc.done.offers, fee: sc.paid };
  if (q && q.offer) return { step: 'open', item: q.offer.item, offers: q.offer.offers, fee: sc.paid !== null ? sc.paid : q.caches[q.offer.item] ? q.caches[q.offer.item].fee : null };
  const held = cachesIn(cs), item = held.some((r) => r.id === sc.item) ? sc.item : held.length ? held[0].id : null;
  return { step: item ? 'sealed' : 'none', item, offers: [], fee: item && q && q.caches[item] ? q.caches[item].fee : null };
}
const wearable = (cs, o) => {
  if (o.kind !== 'gear' || !(bagOf(cs) || []).some((r) => r.id === o.item)) return null;
  const f = lootFor([cs], o.item), eq = equipmentOf(cs) || {}, slot = f && f.verdict === 'upgrade' ? equipSlotFor(o.item, eq) : null;
  const ops = slot ? equipOps(slot, o.item, eq, { bag: bagOf(cs), skills: skillsOf(cs) }) : null;
  return ops && !handsDropped(slot, ops, eq) ? ops : null;
};

/* a chosen cache keeps the words it was chosen by: equipping the reward must not reword it */
renderCache.patch = function patchCache(body, shell) {
  const wish = shell.wm.takeTab('cache'), [asked, slot] = wish ? wish.split('@') : [null];
  if (wish) FOR.set(shell.wm, slot === undefined ? null : Number(slot));
  const ctx = forHero(shell), root = body.querySelector('.cb'), cs = ctx.character, sc = scratchOf(cs), again = () => ctx.refresh('cache');
  const opened = !!asked || root.getAttribute('data-hero') !== String(cs.slot);
  attr(root, 'data-hero', String(cs.slot));
  if (asked) { if (!sc.pending) { sc.done = null; sc.worn = false; sc.msg = ''; } if (cacheGroundOf(asked)) sc.item = asked; }
  askCaches(ctx.account, cs, opened, again);
  const c = cachesOf(cs), v = viewOf(cs, sc, c.q), ground = v.item ? cacheGroundOf(v.item) : null, sealed = v.step === 'sealed';
  if (sealed) { sc.item = v.item; sc.paid = null; }
  if (v.step !== 'done' && !v.offers[sc.pick]) sc.pick = null;
  attr(root, 'data-step', v.step);
  const heroes = heroesOf(ctx), all = slotFor(shell) === null ? [cs] : heroes, whose = heroes.length > 1 && (all.length > 1 || cs !== shell.character) ? nameOf(cs) : '';
  text(root.querySelector('.cb-kick'), [ground ? huntName(ground) : '', whose].filter(Boolean).join(' · '));
  text(root.querySelector('h3'), v.item ? itemName(v.item) : t('early.cb_none'));
  const kept = v.step === 'done' ? v.offers[sc.done.n] : null, left = inBags(all), here = v.item ? inBags(all, v.item) : 0, bid = v.item ? bidOf(cs, v.item) : null;
  const names = kept ? sc.done.views[sc.done.n].name : '';
  text(root.querySelector('.cb-lead'), sealed ? t('early.cb_lead', { count: CACHE.offers }) : v.step === 'open' ? t('early.cb_choose', { count: v.offers.length, rest: v.offers.length - 1 })
    : kept ? t(kept.kind === 'coin' ? 'early.cb_got_gold' : 'early.cb_got', { thing: names }) : '');
  const figs = { a: sealed ? ['early.cb_cost', v.fee] : ['early.cb_paid', v.step === 'none' ? null : v.fee], b: ['early.cb_shop', sealed ? bid : null],
    c: sealed ? ['early.cb_quantity', here || null] : ['early.cb_left', left || null] };
  for (const [k, [label, n]] of Object.entries(figs)) {
    const el = root.querySelector('[data-fig="' + k + '"]');
    prop(el, 'hidden', n === null); text(el.firstElementChild, t(label)); text(el.lastElementChild, n === null ? '' : k === 'c' ? whole(n) : gold(n));
  }
  drawStone(ctx.doc, root.querySelector('.cb-stone'), CACHE.offers);
  const box = root.querySelector('.cb-box');
  prop(box, 'hidden', !sealed);
  if (sealed && box.getAttribute('data-item') !== v.item) { attr(box, 'data-item', v.item); box.innerHTML = itemIconHtml(ctx.glyphs, v.item); }
  rows(root.querySelector('.cb-offers'), v.offers.map((o, n) => ({ o, n })), {
    key: (x) => v.item + ':' + x.n + ':' + JSON.stringify(x.o),
    build: (x) => element(ctx.doc, '<li><button type="button" class="cb-offer" data-hs-act="cb-pick" data-n="' + x.n + '"><span class="cb-pic">'
      + (x.o.kind === 'coin' ? '<canvas width="' + COINS[0] + '" height="' + COINS[1] + '" aria-hidden="true"></canvas>' : itemIconHtml(ctx.glyphs, x.o.item || x.o.base))
      + '</span><span class="cb-kind"></span><b class="cb-name"></b><span class="cb-use"></span><span class="cb-line"></span></button><dl class="cb-facts"></dl></li>'),
    patch: (li, x) => {
      const r = kept ? sc.done.views[x.n] : rewardOf(ctx, x.o, v.item, v.fee), on = kept ? x.n === sc.done.n : x.n === sc.pick, b = li.firstElementChild, coins = li.querySelector('canvas');
      if (coins) drawCoins(ctx.doc, coins);
      cls(li, 'is-on', on); cls(li, 'is-rare', !!r.rare); cls(li, 'is-lost', !!kept && !on);
      attr(b, 'aria-pressed', String(on)); prop(b, 'disabled', sc.pending || !!kept);
      text(li.querySelector('.cb-kind'), r.kind); text(li.querySelector('.cb-name'), r.name); text(li.querySelector('.cb-use'), r.use); text(li.querySelector('.cb-line'), r.line);
      paintFacts(li.querySelector('dl'), ctx.doc, r.facts);
    },
  });
  prop(root.querySelector('.cb-inside'), 'hidden', !sealed);
  const coin = sealed && c.q && c.q.caches[v.item] ? c.q.caches[v.item].coin : null;
  /* the server looks at the hero who opens it first (2321-cache-steer-once.sql): with several, the row says which */
  const favors = heroes.length > 1 && nameOf(cs), gear = t('early.cb_gear');
  if (sealed) paintFacts(root.querySelector('.cb-inside dl'), ctx.doc, insideOf(ground).map((r) => (favors && r.label === gear ? { label: gear, value: t('early.cb_favors', { name: favors }) } : r)).concat(coin ? [{ label: t('early.cb_gold'), value: gold(coin), tone: 'gold' }] : []));
  /* the foot: the last press's answer, else why Open is off, else that a closed cache waits */
  const off = sealed ? cacheOffWhy({ cs }, c, v.item) : '', purse = goldOf(cs), short = sealed && v.fee !== null && purse !== null && purse < v.fee ? v.fee - purse : 0;
  const msg = root.querySelector('.cb-msg');
  text(msg, sc.msg || (short ? t('early.cb_short', { gold: whole(short) }) : off || (sealed ? t('early.cb_stays') : '')));
  cls(msg, 'is-short', !sc.msg && (short > 0 || !!off) && !c.loading);
  const press = (act, on, words, dead) => { const b = root.querySelector('[data-hs-act="' + act + '"]'); prop(b, 'hidden', !on); if (words !== undefined) text(b, words); prop(b, 'disabled', sc.pending || !!dead); attr(b, 'data-off-why', dead || null); };
  press('cb-sell', sealed && bid !== null, askStands(sc, 'sell:' + v.item) ? t('controls.sure') : t('early.cb_sell', { gold: gold(bid || 0) }));
  press('cb-open', sealed, askStands(sc, 'pay:' + v.item) ? t('controls.sure') : v.fee === null ? t('sinks.cache_open') : t('sinks.cache_open_for', { gold: gold(v.fee) }), off);
  press('cb-keep', v.step === 'open', sc.pick === null ? t('early.cb_choose_one') : t('early.cb_keep', { thing: v.offers[sc.pick] ? rewardOf(ctx, v.offers[sc.pick], v.item, v.fee).name : '' }), sc.pick === null ? t('early.cb_choose_one') : '');
  const wears = kept ? wearable(cs, kept) : null;
  press('cb-wear', !!kept && (!!wears || sc.worn), sc.worn ? t('early.cb_worn', { name: nameOf(cs) }) : t('early.cb_wear', { name: nameOf(cs) }), sc.worn ? t('early.cb_worn', { name: nameOf(cs) }) : '');
  press('cb-next', !!kept && left > 0, t('early.cb_next'));
  press('cb-close', !sealed && v.step !== 'open');
};

renderCache.act = function actCache(shell, body, action, ev, el) {
  if (ev.type !== 'click' || !action.startsWith('cb-')) return false;
  const ctx = forHero(shell), cs = ctx.character, sc = scratchOf(cs), q = cachesOf(cs).q, v = viewOf(cs, sc, q), again = () => ctx.refresh('cache');
  if (action === 'cb-close') { sc.done = null; ctx.wm.close('cache'); return true; }
  if (sc.pending || el.disabled) return true;
  if (action === 'cb-pick') { if (v.step === 'open') { sc.pick = Number(el.getAttribute('data-n')); sc.msg = ''; again(); } return true; }
  if (action === 'cb-next') {
    const item = v.item, own = heroesOf(ctx), next = slotFor(shell) === null ? cs : own.find((h) => inBags([h], item)) || own.find((h) => inBags([h])) || cs;
    Object.assign(sc, { done: null, worn: false, msg: '', pick: null });
    if (next !== cs) { FOR.set(shell.wm, next.slot); Object.assign(scratchOf(next), { item, done: null, worn: false, msg: '', pick: null }); }
    again();
    return true;
  }
  if (action === 'cb-keep') {
    const n = sc.pick, offers = v.offers;
    if (v.step !== 'open' || !offers[n]) return true;
    runIntent(sc, again, async () => { const views = offers.map((o) => rewardOf(ctx, o, v.item, v.fee)), r = await pickOffer(ctx.account, cs, n); if (r.ok) sc.done = { offers, views, n, item: v.item }; return r; }, t('sinks.cache_keeping'), null, cs);
    return true;
  }
  if (action === 'cb-wear') {
    const ops = sc.done ? wearable(cs, sc.done.offers[sc.done.n]) : null;
    if (ops) {
      runIntent(sc, again, async () => {
        const r = await cs.edgeIntent('equip', { equip: ops }), bar = r && r.ok ? await tidyBarAfterSwap(cs, ops) : null;
        if (r && r.ok) sc.worn = true;
        return bar && !bar.ok ? bar : r;
      }, t('bag.equipping'), null, cs);
    }
    return true;
  }
  if (v.step !== 'sealed') return true;
  /* gold spent, or the item gone for good: the first press asks, the second does it */
  const key = (action === 'cb-open' ? 'pay:' : 'sell:') + v.item;
  if (!askStands(sc, key)) { armAsk(sc, key, action === 'cb-open' ? t('early.cb_ask_open', { gold: gold(v.fee) }) : t('early.cb_ask_sell', { gold: gold(bidOf(cs, v.item)) })); again(); return true; }
  dropAsk(sc);
  if (action === 'cb-open') runIntent(sc, again, async () => { const r = await openCache(ctx.account, cs, v.item); if (r.ok) { sc.paid = v.fee; sc.pick = null; } return r; }, t('sinks.cache_opening'), null, cs);
  else runIntent(sc, again, () => cs.edgeIntent('vendor_sell_many', { lines: [{ item: v.item, qty: 1 }] }), t('bag.selling'), (r) => (r && Number.isSafeInteger(r.paid) ? t('early.cb_got_gold', { thing: gold(r.paid) }) : t('satchel.sold')), cs);
  return true;
};
