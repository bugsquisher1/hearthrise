// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/cache.js — THE CACHE WINDOW (?ui=iron; owner-approved prototype 2026-12-22; 1438-ground-caches.sql).
//
// EVERY CACHE THE PARTY HOLDS, OPENED WITHOUT LEAVING THE WINDOW (andyklappa 2026-12-25: a hero to find, a press to open, one to confirm, one to choose and
// one to keep, for each). The strip on top holds each own hero's caches; pressing one puts it on the stone with its price and what may be inside. Open pays
// for it, and Open All pays for one, waits for the choice, then opens the next, until none is left. QUICK OPEN (Tyler 2026-12-26: 14 of 15 accounts held 8 to
// 230) asks once with the total, then the server opens the pile and keeps the reward worth the most at the Shop from each (3190-caches-keep-best.sql); a Rare or an
// upgrade stops it, its rewards up to choose from, and the choice starts it again. Between two choices of an Open All it takes over the rest (165 caches one by one took a player 24 minutes, 2026-12-28). Each reward says which heroes it is an upgrade for. THE
// PRESS ON A REWARD KEEPS IT: there is no second one. What was kept stands under the stone between two caches, and at the end. Closing never costs anything: a sealed cache stays in its
// bag, and an opened one keeps the same three rewards on the server until one is chosen, a reload included.
//
// EVERY FEE, REWARD AND PRICE IS THE SERVER'S (src/session/ground-caches.js, the shop section); what may be inside is the ground's own
// catalogue rows (src/core/ground-caches.js), the ones the server draws from. The price stands on Open; a sale, which can't be undone, asks once more (../armed-ask.js).
//
//   renderCache       the window; the cache it opens on comes with the press, `item@slot` (window-manager.js openTab)
//   insideOf(ground)  what a ground's cache may hold, as rows [{ label, value }]: the coin aside, which is the server's · Pure
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/details.js';
import { rows, text, prop, cls, attr, element, markup } from '../../render/paint.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { t } from '../../render/player-text.js';
import { gold, whole, MINUS } from '../../render/format.js';
import { IK } from '../../render/iron-kit.js';
import { ITEMS } from '../../data/items.js';
import { TEMPER_KITS } from '../../data/temper.js';
import { CACHE, cacheGroundOf } from '../../data/ground-caches.js';
import { cacheRowsOf } from '../../core/ground-caches.js';
import { traitSeat } from '../../render/source-names.js';
import { bagOf, goldOf, shopOf, equipmentOf, skillsOf, nameOf } from '../../session/item-sections.js';
import { levelOf } from '../../session/character-sections.js';
import { wornPieceOf } from '../../session/piece-sections.js';
import { huntName } from '../../session/party-sections.js';
import { askCaches, cachesOf, openBest, openCache, pickOffer } from '../../session/ground-caches.js';
import { giveItem } from '../../session/storage-intents.js';
import { holdAsks, armAsk, askStands, dropAsk } from '../armed-ask.js';
import { refusalWords, runIntent } from '../intent-words.js';
import { compare, statLines, equipSlotFor, equipOps, handsDropped } from '../bag-model.js';
import { imbueOfItem, imbueSlotOf, imbueEffect, imbueShort, imbueHours } from '../imbue-words.js';
import { judgeFor, lootFor, lootForWords } from '../loot-for.js';
import { betterOwned, countWords, isGear } from '../gear-use.js';
import { markSquare, patchView } from '../widgets/gear-marks.js';
import { rowsFor } from '../item-verdicts.js';
import { hitOnPiece } from '../trait-stack.js';
import { stacksOf, feeOf, offerOf, nextStack, stackAt, openAllOf, unlockedOf } from '../cache-queue.js';
import { storedWords } from '../loot-dispatch.js';
import { outHunting } from '../training-words.js';
import { paintHead } from '../hero-face.js';
import { traitRules, pieceLevel } from '../piece-words.js';
import { tidyBarAfterSwap } from '../bar-assign.js';
import { itemName, itemNameFor, itemIconHtml } from '../widgets/bits.js';
import { cacheOffWhy } from './inventory/cache.js';
import { drawStone, drawCoins, STONE, COINS } from './early-art.js';
import '../../data/text/late/early.js';
import '../../data/text/late/sinks.js';

const LINES = 5;   // a reward's stat lines at most: the window never scrolls at 1366 x 768

/* the window's own state, one a window manager: `at` the stack in hand ({ slot, item }), `run` what goes on after a choice: 'each' (Open All), 'best' (Quick Open) or false, `full` a reward waits because neither the bag nor Storage holds it, `opening` { fee } while one is
   being paid for, `paid` what the opened one cost, `spent` what all of them did, `most` how many Quick Open may still open of those confirmed, `turned` Open All was turned into it and waits for this choice, `kept` what was chosen since the window opened ([{ cs, item, qty, coin, rare }], `cs` whose cache it was), `wear` the last piece kept that another press can put on ({ cs, to, item }), `held` the slots of the heroes who had a cache as it opened: their columns stay, `turn` { v, n, item }: reward `n` of `v` is chosen and the run's next cache on its way, so its rewards take the place of these with no other screen between */
const SCRATCH = new WeakMap(), FRESH = Object.freeze({ at: null, run: false, opening: null, paid: null, wear: null, kept: null, opened: 0, spent: 0, most: 0, turned: false, full: false, held: null, shown: null, turn: null });
/* rewards take no press for this long after they appear: the next cache's come up under the pointer that chose the last one's */
const LOOK_MS = 300;
const offerKey = (v) => v.cs.slot + ':' + v.id, clockOf = (ctx) => ctx.doc.defaultView.performance.now();
function scratchOf(shell) {
  let s = SCRATCH.get(shell.wm);
  if (!s) { s = holdAsks('cache', { ...FRESH, pending: false, msg: '' }, {}, FRESH); SCRATCH.set(shell.wm, s); }
  return s;
}
const heroesOf = (ctx) => [...new Set([ctx.character, ...(ctx.peers ? ctx.peers() : [])])].filter((h) => h && h.status !== 'closed').sort((a, b) => a.slot - b.slot);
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
  const fig = (k) => '<div class="cb-fig" data-fig="' + k + '"><dt></dt><dd></dd></div>', press = (act, primary) => IK.btn('', { act, primary });
  return '<div class="cb"><ul class="cb-party"></ul><header class="cb-head"><div><p class="cb-kick"></p><h3></h3><p class="cb-lead"></p></div><dl class="cb-figs">' + fig('a') + fig('b') + fig('c') + '</dl></header>'
    + '<div class="cb-stage"><canvas class="cb-stone" aria-hidden="true"></canvas><span class="cb-box"></span><ul class="cb-offers"></ul></div>'
    + '<section class="cb-inside">' + IK.sec(t('early.cb_inside')) + '<dl></dl></section>'
    + '<section class="cb-kept">' + IK.sec(t('early.cb_kept')) + '<ul></ul></section>'
    + '<footer class="cb-foot"><p class="cb-msg" role="status" aria-live="polite"></p>' + press('cb-view') + press('cb-wear') + press('cb-sell') + press('cb-open') + press('cb-quick') + press('cb-all', true) + press('cb-close', true) + '</footer></div>';
}

/* A piece on the hero it is for: each of its numbers, with what the swap changes behind it, its item Level first where a rarity moves it. `piece`: a Rare's row, or null. */
function pieceRows(cs, id, piece = null) {
  const slot = equipSlotFor(id, equipmentOf(cs) || {}), worn = slot ? (equipmentOf(cs) || {})[slot] || null : null, lv = levelOf(cs);
  const swap = new Map(compare(id, worn, lv ? { level: lv.level, equipment: equipmentOf(cs) || {} } : undefined, { piece, worn: slot ? wornPieceOf(cs, slot) : null }).map((d) => [d.label, d]));
  const il = t('item.item_level'), level = swap.has(il) ? [{ label: il, text: whole(pieceLevel(piece || { base: id })) }] : [];
  return level.concat(statLines(id, piece)).slice(0, LINES).map((l) => { const d = swap.get(l.label); return { label: l.label, value: l.text, change: d && d.text !== l.text ? d.text : '', tone: d ? (d.delta > 0 ? 'gain' : 'loss') : '' }; });
}

/* the heroes a gear reward is an upgrade for now, the one who opened it first: over what each wears and over what its own bag already has for that place.
   A copy lying in another own hero's bag, one just kept included, already answers for one of them */
function upsOf(heroes, id) {
  const held = (h) => (bagOf(h) || []).reduce((n, r) => n + (r.id === id ? r.qty : 0), 0);
  let copies = heroes.reduce((n, h) => n + held(h), 0);
  const ups = [];
  for (const h of heroes) {
    const j = judgeFor(h, id);
    if (!j || j.verdict !== 'upgrade') continue;
    if (!betterOwned(h, id)) ups.push(h); else if (held(h)) copies--;
  }
  return ups.slice(copies);
}

/** One reward as it stands on the stone: { kind, name, use, line, rare, facts: [{ label, value, change, tone }], icon, ups: the heroes it is an upgrade for }. */
function rewardOf(ctx, cs, o, item, fee) {
  const heroes = [cs, ...heroesOf(ctx).filter((h) => h !== cs)], bid = o.item ? bidOf(cs, o.item) : null, worth = /** @type {any[]} */ (bid ? [{ label: t('early.cb_shop'), value: gold(bid * (o.qty || 1)), tone: 'gold' }] : []);
  if (o.kind === 'coin') {
    return { kind: t('early.cb_gold'), name: gold(o.qty), use: t('early.cb_at_once'), line: '', icon: null, ups: [],
      facts: fee === null ? [] : [{ label: t('early.cb_cost'), value: MINUS + gold(fee) }, { label: t('early.cb_net'), value: (o.qty < fee ? MINUS : '+') + gold(Math.abs(o.qty - fee)), tone: 'gold' }] };
  }
  if (o.kind === 'trait') {
    const traits = [{ id: o.trait, rank: o.rank }], r = traitRules({ traits })[0], seat = traitSeat(o.trait), known = seat ? t('shell.role_' + seat) : '', piece = { base: o.base, rarity: 'rare', traits, signature: null };
    const best = rowsFor(piece, heroes).find((x) => x.verdict === 'best'), who = best ? best.hero.cs : null, fits = who ? nameOf(who) : known, hit = hitOnPiece(o.trait, piece, heroes, who || cs);
    return { kind: t('early.cb_rare'), name: itemName(o.base), use: r.head, line: r.text || '', rare: true, icon: o.base, ups: who ? [who] : [],
      facts: [...(fits ? [{ label: t('early.cb_best_for'), value: fits }] : []), ...(hit ? [{ label: t('details.no_stack'), value: hit, tone: 'loss' }] : []), ...pieceRows(who || cs, o.base, { base: o.base, rarity: 'rare' })].slice(0, LINES) };
  }
  if (o.kind === 'gear') {
    const ups = upsOf(heroes, o.item), f = lootFor(heroes, o.item), who = ups[0] || (f && heroes.find((h) => nameOf(h) === f.name)) || cs, eq = equipmentOf(who) || {}, slot = equipSlotFor(o.item, eq);
    const use = ups.length ? t('summary.for_upgrade', { name: ups.map(nameOf).join(', ') }) : f && f.verdict === 'upgrade' ? t('early.cb_owned') : f && f.verdict === 'sidegrade' ? t('summary.for_side', { name: f.name }) : lootForWords(f);
    return { kind: t('early.cb_gear'), name: itemName(o.item), use, icon: o.item, ups,
      line: slot && eq[slot] ? t('early.cb_against', { item: itemName(eq[slot]) }) : '', facts: pieceRows(who, o.item).concat(worth) };
  }
  const name = o.qty > 1 ? itemNameFor(o.item, 2) + ' ×' + whole(o.qty) : itemName(o.item), imbue = imbueOfItem(o.item), lv = levelOf(cs);
  if (imbue) {
    const slot = imbueSlotOf(imbue), short = imbueShort(imbue, lv && lv.level);
    return { kind: t('early.cb_imbue'), name, use: slot ? t('early.imb_' + slot) : '', line: imbueEffect(imbue) + (short ? ' ' + short + '.' : ''), icon: o.item, ups: [],
      facts: [{ label: t('early.cb_lasts'), value: t('early.cb_hours', { count: imbueHours() }) }].concat(worth) };
  }
  if (o.kind === 'parts') {
    return { kind: t('early.cb_parts'), name, use: t('early.cb_trait_part'), line: t('early.cb_part_line', { place: huntName(cacheGroundOf(item)) }), icon: o.item, ups: [], facts: worth };
  }
  const kit = TEMPER_KITS.includes(o.item);
  return { kind: t(kit ? 'early.cb_kits' : 'early.cb_fuel'), name, use: t(kit ? 'early.cb_in_kits' : 'early.cb_in_fuel'), line: '', icon: o.item, ups: [], facts: worth };
}

const factHtml = '<div><dt></dt><dd><b></b><small></small></dd></div>';
function paintFacts(host, doc, list) {
  rows(host, list.map((f, i) => Object.assign({ i }, f)), { key: (f) => String(f.i), build: () => element(doc, factHtml),
    patch: (el, f) => {
      text(el.querySelector('dt'), f.label); text(el.querySelector('b'), f.value); text(el.querySelector('small'), f.change ? '(' + f.change + ')' : '');
      attr(el, 'data-tone', f.tone || null);
    } });
}

/** What the window shows: { step: 'open' | 'sealed' | 'done' | 'none', cs, item, offers, fee, stacks }; 'done' once the last cache is opened and its reward kept. */
function viewOf(ctx, sc) {
  const heroes = heroesOf(ctx), stacks = stacksOf(heroes), held = offerOf(heroes, sc.at ? heroes.find((h) => h.slot === sc.at.slot) : ctx.character);
  if (sc.turn && (!held || held.id === sc.turn.v.id)) return { ...sc.turn.v, stacks, turn: sc.turn };
  if (held) {
    const q = cachesOf(held.cs).q.caches[held.item];
    return { step: 'open', cs: held.cs, item: held.item, offers: held.offers, id: held.id, fee: sc.paid !== null ? sc.paid : q ? q.fee : null, stacks };
  }
  /* paid for and out of the bag, its rewards on the way: the window stays on that cache */
  if (sc.opening) return { step: 'sealed', cs: heroes.find((h) => h.slot === sc.at.slot) || ctx.character, item: sc.at.item, offers: [], fee: sc.opening.fee, stacks };
  const s = stackAt(stacks, sc.at || { slot: ctx.character.slot, item: null });
  return { step: s ? 'sealed' : sc.kept ? 'done' : 'none', cs: s ? s.cs : ctx.character, item: s ? s.item : null, offers: [], fee: feeOf(s), stacks };
}

/* the last piece kept can go on the hero it is an upgrade for: neither hunts, and it takes nothing out of the other hand */
function wearOps(w) {
  if (!w || outHunting(w.to) || (w.cs !== w.to && outHunting(w.cs)) || !(bagOf(w.cs) || []).some((r) => r.id === w.item)) return null;
  const eq = equipmentOf(w.to) || {}, slot = equipSlotFor(w.item, eq), ops = slot ? equipOps(slot, w.item, eq, { bag: bagOf(w.to), skills: skillsOf(w.to) }) : null;
  return ops && !handsDropped(slot, ops, eq) ? ops : null;
}

/* each own hero's caches: a press puts one on the stone. A hero on a hunt is dimmed, and its caches say why Open is off */
function paintParty(host, ctx, sc, v) {
  const of = (h) => v.stacks.filter((s) => s.cs === h);
  sc.held = [...new Set((sc.held || []).concat(v.stacks.map((s) => s.cs.slot), v.item ? [v.cs.slot] : []))];
  /* a column stands until the window is closed, so nothing under the pointer moves as the caches go */
  const many = v.stacks.length > 1 || host.childElementCount > 0, show = many ? heroesOf(ctx).filter((h) => sc.held.includes(h.slot)) : [];
  prop(host, 'hidden', !show.length || !v.item);
  rows(host, show, { key: (h) => String(h.slot), build: () => element(ctx.doc, '<li><img alt="" draggable="false"><b></b><div></div></li>'),
    patch: (li, h) => {
      paintHead(ctx.doc, li.firstElementChild, h, 12); text(li.querySelector('b'), nameOf(h) || ''); attr(li, 'title', nameOf(h));
      cls(li, 'is-out', outHunting(h));
      rows(li.lastElementChild, of(h), { key: (s) => s.item,
        build: (s) => element(ctx.doc, '<button type="button" class="ik-sock" data-hs-act="cb-go" data-slot="' + h.slot + '" data-item="' + esc(s.item) + '">' + itemIconHtml(ctx.glyphs, s.item) + '<span class="ik-q"></span></button>'),
        patch: (b, s) => {
          const on = s.cs === v.cs && s.item === v.item;
          cls(b, 'is-sel', on); attr(b, 'aria-pressed', String(on)); prop(b, 'disabled', v.step === 'open');
          text(b.querySelector('.ik-q'), s.qty > 1 ? whole(s.qty) : ''); attr(b, 'aria-label', itemName(s.item) + ' ×' + s.qty + ', ' + nameOf(h));
        } });
    } });
}

/* what was kept since the window opened, one square a kind, the gold beside them */
function paintKept(host, ctx, sc, on, stage) {
  const list = sc.kept || [], coin = list.reduce((n, k) => n + k.coin, 0), kinds = new Map();
  for (const k of list) if (k.item) { const id = k.item + (k.rare ? ':r' : ':' + k.cs.slot); kinds.set(id, { ...k, id, qty: (kinds.has(id) ? kinds.get(id).qty : 0) + k.qty }); }
  prop(host, 'hidden', !on || !list.length);
  prop(host.firstElementChild, 'hidden', !stage);
  rows(host.querySelector('ul'), [...kinds.values()].concat(coin ? [{ id: 'coin', coin }] : []), { key: (k) => k.id,
    build: (k) => element(ctx.doc, k.id === 'coin' ? '<li class="cb-coin"><b></b></li>' : '<li class="ik-sock' + (k.rare ? ' r-rare' : '') + '" title="' + esc(itemName(k.item)) + '">' + itemIconHtml(ctx.glyphs, k.item) + '<span class="ik-q"></span></li>'),
    patch: (li, k) => {
      text(li.querySelector('b, .ik-q'), k.id === 'coin' ? '+' + gold(k.coin) : countWords(!!k.item && isGear(k.item), k.qty > 1 ? whole(k.qty) : ''));
      if (k.item && !k.rare) markSquare(li, ctx, k.cs, { id: k.item });
    } });
}

renderCache.patch = function patchCache(body, ctx) {
  const root = body.querySelector('.cb'), sc = scratchOf(ctx), again = () => ctx.refresh('cache'), heroes = heroesOf(ctx), wish = ctx.wm.takeTab('cache');
  const opened = !!wish || !root.hasAttribute('data-step');
  if (wish && !sc.pending) {
    const [item, slot] = wish.split('@');
    Object.assign(sc, FRESH, { msg: '', at: { slot: slot === undefined ? ctx.character.slot : Number(slot), item } });
  }
  for (const h of heroes) askCaches(ctx.account, h, opened, again);
  const v = viewOf(ctx, sc), cs = v.cs, c = cachesOf(cs), ground = v.item ? cacheGroundOf(v.item) : null, sealed = v.step === 'sealed', going = sc.run && sc.pending;
  if (v.item) sc.at = { slot: cs.slot, item: v.item };
  attr(root, 'data-step', v.step);
  if (v.step !== 'open' || opened) sc.shown = null;
  if (v.step === 'open' && !sc.pending && (!sc.shown || sc.shown.key !== offerKey(v))) sc.shown = { key: offerKey(v), at: clockOf(ctx) };
  paintParty(root.querySelector('.cb-party'), ctx, sc, v);
  text(root.querySelector('.cb-kick'), [ground ? huntName(ground) : '', ground && heroes.length > 1 ? nameOf(cs) : ''].filter(Boolean).join(' · '));
  text(root.querySelector('h3'), v.item ? itemName(v.item) : t(v.step === 'done' ? 'early.cb_kept' : 'early.cb_none'));
  text(root.querySelector('.cb-lead'), sealed ? t('early.cb_lead', { count: CACHE.offers }) : v.step === 'open' ? t('early.cb_choose', { count: v.offers.length, rest: v.offers.length - 1 }) : '');
  const left = v.stacks.reduce((n, s) => n + s.qty, 0), bid = sealed ? bidOf(cs, v.item) : null;
  const figs = { a: [sealed ? 'early.cb_cost' : 'early.cb_paid', v.step === 'done' ? sc.spent || null : v.fee, gold], b: ['early.cb_shop', bid, gold], c: v.step === 'done' ? ['early.cb_opened', sc.opened, whole] : ['early.cb_left', left || null, whole] };
  for (const [k, [label, n, say]] of Object.entries(figs)) {
    const el = root.querySelector('[data-fig="' + k + '"]');
    prop(el, 'hidden', n === null); text(el.firstElementChild, t(label)); text(el.lastElementChild, n === null ? '' : say(n));
  }
  prop(root.querySelector('.cb-stage'), 'hidden', !v.item);
  drawStone(ctx.doc, root.querySelector('.cb-stone'), CACHE.offers);
  const box = root.querySelector('.cb-box');
  const boxed = v.turn ? v.turn.item : sealed ? v.item : null;
  attr(root, 'data-turn', v.turn ? '' : null);
  prop(box, 'hidden', !boxed);
  if (boxed && box.getAttribute('data-item') !== boxed) { attr(box, 'data-item', boxed); box.innerHTML = itemIconHtml(ctx.glyphs, boxed); }
  rows(root.querySelector('.cb-offers'), v.offers.map((o, n) => ({ o, n })), {
    key: (x) => offerKey(v) + ':' + x.n,
    build: (x) => element(ctx.doc, '<li><button type="button" class="cb-offer" data-hs-act="cb-pick" data-offer="' + esc(offerKey(v)) + '" data-n="' + x.n + '"><span class="cb-pic">'
      + (x.o.kind === 'coin' ? '<canvas width="' + COINS[0] + '" height="' + COINS[1] + '" aria-hidden="true"></canvas>' : itemIconHtml(ctx.glyphs, x.o.item || x.o.base))
      + '<span class="cb-ups"></span></span><span class="cb-kind"></span><b class="cb-name"></b><span class="cb-use"></span><span class="cb-line"></span></button><dl class="cb-facts"></dl></li>'),
    patch: (li, x) => {
      cls(li, 'is-kept', !!v.turn && v.turn.n === x.n);
      prop(li.firstElementChild, 'disabled', sc.pending);
      /* one chosen reads as it did when it was: in the bag already, an upgrade would turn into one owned under the player's eyes */
      if (v.turn) return;
      const r = rewardOf(ctx, cs, x.o, v.item, v.fee), coins = li.querySelector('canvas');
      if (coins) drawCoins(ctx.doc, coins);
      cls(li, 'is-rare', !!r.rare); cls(li, 'is-up', r.ups.length > 0);
      text(li.querySelector('.cb-kind'), r.kind); text(li.querySelector('.cb-name'), r.name); text(li.querySelector('.cb-use'), r.use); text(li.querySelector('.cb-line'), r.line);
      markup(li.querySelector('.cb-ups'), r.ups.map((h) => '<img alt="" draggable="false" data-who="' + h.slot + '">').join(''));
      for (const img of li.querySelectorAll('.cb-ups > img')) paintHead(ctx.doc, img, r.ups.find((h) => String(h.slot) === img.getAttribute('data-who')), 16);
      paintFacts(li.querySelector('dl'), ctx.doc, r.facts);
    },
  });
  paintKept(root.querySelector('.cb-kept'), ctx, sc, v.step !== 'open', sealed);
  /* what may be inside gives way to what was kept, once something was */
  prop(root.querySelector('.cb-inside'), 'hidden', !sealed || !!sc.kept);
  const coin = sealed && c.q && c.q.caches[v.item] ? c.q.caches[v.item].coin : null;
  /* the server looks at the hero who opens it first (2321-cache-steer-once.sql): with several, the row says which */
  const favors = heroes.length > 1 && nameOf(cs), gear = t('early.cb_gear');
  if (sealed) paintFacts(root.querySelector('.cb-inside dl'), ctx.doc, insideOf(ground).map((r) => (favors && r.label === gear ? { label: gear, value: t('early.cb_favors', { name: favors }) } : r)).concat(coin ? [{ label: t('early.cb_gold'), value: gold(coin), tone: 'gold' }] : []));
  /* the foot: the last press's answer, else why Open is off */
  const purse = goldOf(cs), all = openAllOf(v.stacks, sc.at), quick = openAllOf(unlockedOf(v.stacks), sc.at, purse), off = sealed ? cacheOffWhy({ cs }, c, v.item) : '', lacks = (n) => (n !== null && purse !== null && purse < n ? t('early.cb_short', { gold: whole(n - purse) }) : '');
  const short = sealed ? lacks(v.fee) : v.step === 'open' && sc.full ? refusalWords('bag_and_storage_full', 'cache_pick') : '', msg = root.querySelector('.cb-msg');
  const asks = askStands(sc, 'quick');
  text(msg, sc.msg || short || off);
  cls(msg.parentNode, 'is-ask', asks);
  cls(msg, 'is-short', !sc.msg && !!(short || off) && !c.loading);
  const press = (act, on, words, dead) => { const b = root.querySelector('[data-hs-act="' + act + '"]'); prop(b, 'hidden', !on); if (words !== undefined) text(b, words); prop(b, 'disabled', sc.pending || !!dead); attr(b, 'data-off-why', dead || null); };
  const wear = !!wearOps(sc.wear);
  press('cb-wear', wear && !going, wear ? t('early.cb_wear', { item: itemName(sc.wear.item), name: nameOf(sc.wear.to) }) : '');
  press('cb-sell', sealed && bid !== null && !going && !asks, askStands(sc, 'sell:' + v.item) ? t('controls.sure') : t('early.cb_sell', { gold: gold(bid || 0) }));
  press('cb-open', sealed && !going && !asks, v.fee === null ? t('sinks.cache_open') : t('sinks.cache_open_for', { gold: gold(v.fee) }), short || off);
  /* one cache is one press: Open leads then, and Open All is not drawn */
  cls(root.querySelector('[data-hs-act="cb-open"]'), 'is-lead', all.count < 2);
  press('cb-all', sealed && !going && !asks && all.count > 1, t('early.cb_all', { gold: gold(all.gold) }), lacks(all.gold));
  attr(root.querySelector('[data-hs-act="cb-all"]'), 'title', lacks(all.gold) || t('early.cb_each'));
  /* during an Open All the rest can go quickly: confirmed, the press stays lit and waits for the choice that is up; a second press puts it out */
  const rest = v.step === 'open' && (sc.run === 'each' || sc.turned) ? openAllOf(unlockedOf(v.stacks), sc.at, purse, true) : quick, turned = v.step === 'open' && sc.turned;
  press('cb-quick', (sealed ? !going : rest !== quick) && rest.count > 1, asks ? t('controls.sure') : t('early.cb_quick', { count: whole(turned ? sc.most : rest.count) }));
  attr(root.querySelector('[data-hs-act="cb-quick"]'), 'aria-pressed', turned ? 'true' : null);
  attr(root.querySelector('[data-hs-act="cb-quick"]'), 'title', t('early.cb_quick_tip'));
  patchView(root.querySelector('[data-hs-act="cb-view"]'), ctx, v.step === 'done');
  press('cb-close', v.step === 'done' || v.step === 'none', t('controls.close'));
};

/* A press the server says came too soon waits here and goes again, its line still up: nothing moved, so nothing is owed (a player on live, 2026-12-28: "too many
   changes at once" ended Open All three times). It gives up after a minute, the length of the server's count, or once the window is closed. `first`: the press already on its way; one there too `early` goes again at once */
const AGAIN_MS = 3000, AGAIN_MOST = 21;
async function patient(ctx, ask, first = null) {
  for (let n = 1; ; n++) {
    const r = await (n === 1 && first ? first : ask());
    if (r.early) continue;
    if (r.ok || r.error !== 'rate_limited' || n >= AGAIN_MOST) return r;
    await new Promise((go) => ctx.doc.defaultView.setTimeout(go, AGAIN_MS));
    if (!ctx.wm.isOpen('cache')) return r;
  }
}

/* pay for one of a stack; Open All's next is this again, `said` what the last choice answered, which stays on the line beside its Equip, `sent` the press for it that left with that choice */
function openOne(ctx, sc, s, again, said = '', sent = null) {
  const fee = feeOf(s);
  sc.at = { slot: s.cs.slot, item: s.item };
  sc.opening = { fee };
  return runIntent(sc, again, async () => {
    let r;
    try { r = await patient(ctx, () => openCache(ctx.account, s.cs, s.item), sent); } finally { sc.opening = null; sc.turn = null; }
    if (r.ok) { sc.paid = fee; sc.opened++; sc.spent += fee; } else sc.run = false;
    return r;
  }, sc.turn ? said : t('sinks.cache_opening'), () => said, s.cs);
}

/* Quick Open: press after press, a stack at a time, until nothing is left that can open, a cache waits for its choice, or the window is closed */
async function openPile(ctx, sc, again) {
  let purse = goldOf(heroesOf(ctx).find((h) => sc.at && h.slot === sc.at.slot) || ctx.character);
  /* never past the count and the gold the player confirmed (`sc.most`), whatever the coins kept on the way would pay for */
  const next = () => (sc.most < 1 ? null : nextStack(unlockedOf(stacksOf(heroesOf(ctx))), sc.at, purse)), stored = new Set();
  const r = await runIntent(sc, again, async () => {
    for (let s = next(); s && sc.run && ctx.wm.isOpen('cache'); s = next()) {
      sc.at = { slot: s.cs.slot, item: s.item };
      sc.opening = { fee: feeOf(s) };
      again();
      let a;
      try { a = await patient(ctx, () => openBest(ctx.account, s.cs, s.item, sc.most)); } finally { sc.opening = null; }
      const o = a.opened;
      if (!a.ok || !o) return a;
      sc.opened += o.n; sc.spent += o.fee; sc.most -= o.n;
      const one = { cs: s.cs, item: null, qty: 1, coin: 0, rare: false }, got = Object.entries(o.items).map(([item, qty]) => ({ ...one, item, qty }));
      if (o.coin) got.push({ ...one, coin: o.coin });
      if (got.length) sc.kept = (sc.kept || []).concat(got);
      for (const id of a.stored) stored.add(id);
      if (o.stop) { sc.paid = o.fee / o.n; sc.full = o.stop === 'room'; return { ok: true, stop: o.stop }; }
      purse = goldOf(s.cs);
    }
    return { ok: true };
  }, t('early.cb_quick_busy'), (a) => {
    /* sealed ones are left: how many opened, and what kept it from the next (the day's limit, the purse) */
    const left = a.stop ? null : stackAt(unlockedOf(stacksOf(heroesOf(ctx))), sc.at), why = left ? cacheOffWhy({ cs: left.cs }, cachesOf(left.cs), left.item) : '';
    return [left ? t('early.cb_quick_done', { count: whole(sc.opened), gold: gold(sc.spent) }) : '', why, storedWords([...stored])].filter(Boolean).join(' ');
  }, ctx.character);
  if (!('stop' in r && r.stop)) { sc.run = false; again(); }
}

/* The press on a reward: it is kept, then the run's next caches open. An Open All sends the next one's press right behind the choice (a tester, 2026-12-28: "the
   loading time in between is too slow"): one wait in place of two, and the server still holds one offer a hero, so neither can be skipped or paid twice */
const BEHIND_MS = 40;
async function keep(ctx, sc, v, n, again) {
  const o = v.offers[n], cs = v.cs, view = rewardOf(ctx, cs, o, v.item, v.fee), ahead = sc.run === 'each' ? nextStack(v.stacks, sc.at, goldOf(cs), true) : null;
  let sent = null;
  if (ahead) sc.turn = { v, n, item: ahead.item };
  const r = await runIntent(sc, again, async () => {
    const first = pickOffer(ctx.account, cs, n);
    if (ahead && ahead.cs === cs) sent = new Promise((go) => ctx.doc.defaultView.setTimeout(go, BEHIND_MS)).then(() => openCache(ctx.account, cs, ahead.item, true));
    const a = await patient(ctx, () => pickOffer(ctx.account, cs, n), first);
    if (a.ok) {
      const stored = a.stored.length > 0;
      sc.kept = (sc.kept || []).concat({ cs, item: o.item || o.base || null, qty: o.qty || 1, coin: o.kind === 'coin' ? o.qty : 0, rare: o.kind === 'trait' });
      sc.paid = null; sc.full = false; sc.turned = false;
      sc.wear = o.kind === 'gear' && view.ups.length && !stored ? { cs, to: view.ups[0], item: o.item } : null;
    }
    /* refused, the rewards are still up: the next choice carries the run on */
    if (!a.ok) sc.turn = null;
    return a;
  }, ahead ? '' : t('sinks.cache_keeping'), (a) => storedWords(a.stored) || t(o.kind === 'coin' ? 'early.cb_got_gold' : 'early.cb_got', { thing: view.name }), cs);
  if (!r.ok || !sc.run || !ctx.wm.isOpen('cache')) { sc.turn = null; return; }
  if (sc.run === 'best') { await openPile(ctx, sc, again); return; }
  const next = sent ? ahead : nextStack(stacksOf(heroesOf(ctx)), sc.at, goldOf(cs));
  if (next) await openOne(ctx, sc, next, again, sc.msg, sent); else { sc.run = false; sc.turn = null; again(); }
}

/* the last piece kept goes on the hero it is an upgrade for, given over first when another hero's cache held it */
async function wearLast(ctx, sc, again) {
  const w = sc.wear, ops = wearOps(w);
  if (!ops) return;
  await runIntent(sc, again, async () => {
    if (w.cs !== w.to) { const g = await giveItem(ctx.account, w.cs, w.item, 1, w.to); if (!g.ok) return g; w.cs = w.to; }
    const r = await w.to.edgeIntent('equip', { equip: ops }), bar = r && r.ok ? await tidyBarAfterSwap(w.to, ops) : null;
    if (r && r.ok) sc.wear = null;
    return bar && !bar.ok ? bar : r;
  }, t('bag.equipping'), () => t('early.cb_worn', { name: nameOf(w.to) }), w.to);
}

/* Quick Open's first press asks with the total and answers true; the second takes that many as confirmed */
function asksPile(sc, pile, again) {
  if (!askStands(sc, 'quick')) { armAsk(sc, 'quick', t('early.cb_ask_quick', { count: whole(pile.count), gold: gold(pile.gold), rest: CACHE.offers - 1 })); again(); return true; }
  dropAsk(sc);
  sc.most = pile.count;
  return false;
}

renderCache.act = function actCache(ctx, body, action, ev, el) {
  if (ev.type !== 'click' || !action.startsWith('cb-')) return false;
  const sc = scratchOf(ctx), again = () => ctx.refresh('cache');
  if (action === 'cb-close') { ctx.wm.close('cache'); return true; }
  if (sc.pending || el.disabled) return true;
  const v = viewOf(ctx, sc), cs = v.cs;
  /* the rest of a double-click, a press before the rewards could be read, or one on rewards no longer held: none is a choice */
  if (action === 'cb-pick') {
    const read = !!sc.shown && clockOf(ctx) - sc.shown.at >= LOOK_MS, held = v.step === 'open' && el.getAttribute('data-offer') === offerKey(v);
    if (held && read && !(ev.detail > 1)) { dropAsk(sc); keep(ctx, sc, v, Number(el.getAttribute('data-n')), again); }
    return true;
  }
  if (action === 'cb-wear') { wearLast(ctx, sc, again); return true; }
  if (action === 'cb-quick' && v.step === 'open' && (sc.run === 'each' || sc.turned)) {
    if (sc.turned) Object.assign(sc, { run: 'each', turned: false, msg: '' });
    else if (asksPile(sc, openAllOf(unlockedOf(v.stacks), sc.at, goldOf(cs), true), again)) return true;
    else Object.assign(sc, { run: 'best', turned: true, msg: t('early.cb_quick_next') });   // a Confirm with nothing said read as a dead press (reviews 2026-12-29)
    again();
    return true;
  }
  if (v.step !== 'sealed') return true;
  if (action === 'cb-go') { dropAsk(sc); Object.assign(sc, { at: { slot: Number(el.getAttribute('data-slot')), item: el.getAttribute('data-item') }, msg: '' }); again(); return true; }
  const s = v.stacks.find((x) => x.cs === cs && x.item === v.item);
  if (action === 'cb-open' || action === 'cb-all') {
    dropAsk(sc);
    const first = action === 'cb-all' ? nextStack(v.stacks, sc.at, goldOf(cs)) : s;
    sc.run = action === 'cb-all' ? 'each' : false;
    if (first) openOne(ctx, sc, first, again);
    return true;
  }
  /* a pile of gold and choices made unseen: the first press says how many, what they cost and what is kept, the second opens them */
  if (action === 'cb-quick') {
    if (asksPile(sc, openAllOf(unlockedOf(v.stacks), sc.at, goldOf(cs)), again)) return true;
    sc.run = 'best';
    openPile(ctx, sc, again);
    return true;
  }
  /* the item gone for good: the first press asks, the second does it */
  const key = 'sell:' + v.item;
  if (!askStands(sc, key)) { armAsk(sc, key, t('early.cb_ask_sell', { gold: gold(bidOf(cs, v.item)) })); again(); return true; }
  dropAsk(sc);
  runIntent(sc, again, () => cs.edgeIntent('vendor_sell_many', { lines: [{ item: v.item, qty: 1 }] }), t('bag.selling'), (r) => (r && Number.isSafeInteger(r.paid) ? t('early.cb_got_gold', { thing: gold(r.paid) }) : t('satchel.sold')), cs);
  return true;
};
