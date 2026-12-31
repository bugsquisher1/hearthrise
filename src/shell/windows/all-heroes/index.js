// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/all-heroes/index.js — ALL HEROES, THE FULL SCREEN INVENTORY (?ui=iron; owner-approved 2026-12-23, for v0.3.44).
//
// Every hero of the account side by side with its worn set and its bag, Storage and the Rares under them, and one panel for the item open. Loot is
// dragged from hero to hero, compared across all of them, imbued, carried over and sold here. On computers only: the Inventory opens it.
//   heroes.js  a hero's column      shelf.js  Storage and Rares      aside.js  the panel      imbue.js  the Imbuements tab
//   cell-menu.js  a square's right-click menu
//   moves.js   what a move sends, and Undo      drag.js  the drag     carry.js, sell.js  those two pages
// The grids are redrawn only when their own markup changed (cells.js), and never while something is dragged.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/allheroes.js';
import '../../../data/text/late/chests.js';
import '../../../data/text/late/gear.js';
import { rows, text, cls, attr, prop, element } from '../../../render/paint.js';
import { listWords, whole } from '../../../render/format.js';
import { t } from '../../../render/player-text.js';
import { IK } from '../../../render/iron-kit.js';
import { outHunting } from '../../training-words.js';
import { rulesOf } from '../../../session/item-sections.js';
import { huntGear } from '../../gear-gate.js';
import { givePiece, lockPieces } from '../../../session/piece-intents.js';
import { lockItems } from '../../../session/storage-intents.js';
import { equipUpgrades } from '../../widgets/upgrade-line.js';
import { acrossCount, equipAcross } from '../../equip-across.js';
import { refusalWords, runIntent, withStored } from '../../intent-words.js';
import { nameWithTraits } from '../../piece-words.js';
import { showTip, hideTip } from '../item-tip.js';
import { madeRows } from '../../made-better.js';
import { pressRareSquare } from '../../rare-square.js';
import { lockSaid, ruleSaid } from '../../rule-words.js';
import { IRON_CATS } from '../inventory/iron-kinds.js';
import { storeView, SORTS, bagView, heroAt, heroesOf, heroName, pickedOf, resolve, scratchOf } from './state.js';
import { heroHtml, patchHero, rollToUpgrades, upgradesFor } from './heroes.js';
import { gearGroups, storedSpare, takeUpgradesAsked, upgradesWaiting } from '../../gear-use.js';
import { patchShelf, shelfHtml } from './shelf.js';
import { amountOf, patchAside } from './aside.js';
import { markCells } from './cells.js';
import { openCellMenu } from './cell-menu.js';
import { actPair } from '../../pair-view.js';
import { SORTS_IM, imbueNow, imbuesHtml, patchImbues } from './imbue.js';
import { askAll, carryNow, carryStop } from './carry.js';
import { upgradeNow } from './upgrade.js';
import { upgrades } from '../../../core/signature-upgrade.js';
import { move, undoLast } from './moves.js';
import { dropAt, endDrag, overDrag, startDrag } from './drag.js';
import { openRest } from '../../open-rest.js';
import { listIt, sellAll, sellOne, sellSpare, sellStored, spareSaleOf, storedSale, salvageAll } from './sell.js';
import { buyNow, readSales } from './buyback.js';

const TABS = Object.freeze([...IRON_CATS, ['imbue', null]]);
const SORT_WORD = Object.freeze({ type: 'allheroes.sort_type', value: 'allheroes.sort_value', name: 'allheroes.sort_name', count: 'allheroes.sort_count', slot: 'allheroes.sort_slot', effect: 'allheroes.sort_effect' });

export function renderAllHeroes() {
  return '<div class="ah" data-hs-act="ah-root"><header class="ah-top">' + IK.tabs(TABS.map(([id, label]) => IK.tab(label || t('allheroes.imbuements'), { act: 'ah-tab', attrs: { 'data-tab': id } })).join(''))
    + IK.search({ placeholder: t('allheroes.search'), label: t('allheroes.search'), attrs: { 'data-hs-act': 'ah-search' } }) + IK.btn('', { act: 'ah-sort', cls: 'ah-sort' }) + IK.btn(t('allheroes.select'), { act: 'ah-many', attrs: { 'aria-pressed': 'false' } })
    + IK.btn('', { act: 'ah-equip-all', cls: 'ah-equip-all' }) + IK.btn('', { act: 'ah-view-up', cls: 'ah-view-up', primary: true })
    + '<p class="ah-msg" role="status" aria-live="polite"></p>' + IK.btn(t('allheroes.undo'), { act: 'ah-undo', cls: 'ah-undo' }) + '</header>'
    + '<div class="ah-main"><div class="ah-left"><div class="ah-cols"></div>' + shelfHtml() + imbuesHtml() + '</div><aside class="ah-aside ik-panel"></aside></div></div>';
}
renderAllHeroes.title = () => t('allheroes.title');

/* the Gear tab as View Upgrades opens it: nothing searched, picked or asked */
const toGear = (sc) => Object.assign(sc, { tab: 'gear', query: '', view: null, ask: null, pick: null, many: false, sel: new Set(), toUps: true });

renderAllHeroes.patch = function patchAllHeroes(body, ctx) {
  const root = body.querySelector('.ah');
  if (!root) return;
  openRest(ctx, 'all-heroes');
  if (!root.hasAttribute('data-sales')) { root.setAttribute('data-sales', ''); readSales(ctx, scratchOf(ctx), () => ctx.refresh('all-heroes')); }
  const sc = scratchOf(ctx);
  if (takeUpgradesAsked()) toGear(sc);
  const im = sc.tab === 'imbue', heroes = heroesOf(ctx);
  cls(root, 'is-imbue', im);
  attr(root, 'data-heroes', String(heroes.length));
  for (const b of root.querySelectorAll('.ah-top .ik-tab')) { const on = b.getAttribute('data-tab') === sc.tab; cls(b, 'is-on', on); attr(b, 'aria-selected', String(on)); }
  const q = root.querySelector('.ah-top input'), wide = body.clientWidth >= 1500;
  sc.narrow = !wide;
  if (ctx.doc.activeElement !== q) prop(q, 'value', sc.query);
  text(root.querySelector('.ah-sort'), t('allheroes.sort', { sort: t(SORT_WORD[im ? sc.imSort : sc.sort]) }));
  const many = root.querySelector('[data-hs-act="ah-many"]');
  prop(many, 'hidden', im);
  text(many, t(sc.many ? 'allheroes.done' : 'allheroes.select'));
  attr(many, 'aria-pressed', String(sc.many));
  cls(many, 'is-sel', sc.many);
  /* the bag tabs lead there while something in a bag, in Storage or among the Rares is an upgrade */
  const ups = sc.tab === 'gear' || im ? 0 : upgradesWaiting(ctx), view = root.querySelector('.ah-view-up');
  prop(view, 'hidden', !ups);
  text(view, t('gear.view'));
  /* Equip Upgrades for every hero at once, on the tabs that show each hero's own */
  const every = root.querySelector('.ah-equip-all'), ready = sc.tab === 'all' || sc.tab === 'gear' ? planned(ctx) : [];
  const across = heroes.length > 1 && (sc.tab === 'all' || sc.tab === 'gear') ? acrossCount(ctx) : 0;
  prop(every, 'hidden', ready.length < 2 && !across);
  prop(every, 'disabled', !!sc.pending);
  text(every, t('allheroes.equip_every_n', { n: whole(ready.reduce((sum, r) => sum + r.plan.picks.length, across)) }));
  const out = heroes.length > 1 && heroes.every((cs) => outHunting(cs));   // all of them out: said once, not over each bag
  text(root.querySelector('.ah-msg'), sc.msg || (out ? t('allheroes.held_hunt') : ''));
  attr(root.querySelector('.ah-msg'), 'title', sc.msg || null);
  prop(root.querySelector('.ah-undo'), 'hidden', !sc.undo || sc.pending);
  /* read once the presses beside it are drawn: with all of them up on a small laptop the field holds one word */
  attr(q, 'placeholder', t(im ? (wide ? 'allheroes.search_imbue' : 'allheroes.search_imbue_short') : wide ? 'allheroes.search' : q.clientWidth < 170 ? 'satchel.search_items' : 'allheroes.search_short'));
  prop(root.querySelector('.ah-shelf'), 'hidden', im);
  prop(root.querySelector('.ah-ims'), 'hidden', !im);
  const picked = pickedOf(ctx, sc);
  /* the drag's own square stays in the page until it is let go */
  if (!sc.drag) {
    rows(root.querySelector('.ah-cols'), heroes, { key: (cs) => String(cs.slot), build: () => element(ctx.doc, heroHtml()), patch: (el, cs) => patchHero(el, ctx, sc, cs, out) });
    if (im) patchImbues(root.querySelector('.ah-ims'), ctx, sc); else patchShelf(root.querySelector('.ah-shelf'), ctx, sc);
  }
  if (sc.toUps) { sc.toUps = false; rollToUpgrades(root); }
  if (sc.view === 'carry') { const x = resolve(ctx, sc.pick); if (x && x.piece && !upgrades(x.piece)) askAll(ctx, x.piece, false, () => ctx.refresh('all-heroes')); }
  patchAside(root.querySelector('.ah-aside'), ctx, sc, picked);
  markCells(root, (k) => (sc.many || sc.sel.size > 1 ? sc.sel.has(k) : sc.pick === k));
};

renderAllHeroes.events = Object.freeze(['input', 'keydown', 'contextmenu', 'dragstart', 'dragover', 'drop', 'dragend', 'mouseover', 'mouseout']);

/* a press on a square: open it, or with Ctrl, Shift or Select on, pick it with the others. Shift picks everything between in the same grid */
function pressCell(root, sc, ev, el) {
  const key = el.getAttribute('data-key');
  sc.view = null; sc.ask = null; sc.amount = null; sc.typed = null;
  if (ev.shiftKey && sc.anchor) {
    const all = [...el.parentElement.querySelectorAll('[data-key]')].map((b) => b.getAttribute('data-key')), a = all.indexOf(sc.anchor), b = all.indexOf(key);
    if (a >= 0) { for (const k of all.slice(Math.min(a, b), Math.max(a, b) + 1)) sc.sel.add(k); return; }
  }
  sc.anchor = key;
  if (sc.many || ev.ctrlKey || ev.metaKey || ev.shiftKey) {
    if (!sc.many && !sc.sel.size && sc.pick && sc.pick !== key) sc.sel.add(sc.pick);
    if (sc.sel.has(key)) sc.sel.delete(key); else sc.sel.add(key);
    sc.pick = key;
    return;
  }
  sc.sel.clear();
  sc.pick = sc.pick === key ? null : key;
}

/* the heroes with something to put on, each with its own Equip Upgrades plan */
const planned = (ctx) => heroesOf(ctx).map((cs) => ({ cs, plan: upgradesFor(ctx, cs) })).filter((r) => r.plan && r.plan.picks.length);

/* EQUIP ALL: each hero's Equip Upgrades in turn, its plan read again when its turn comes, since two heroes can want the same Rare. A hero the server
   refuses is named with the reason, and the others are still dressed. Then what lies with another hero or in Storage (../../equip-across.js) */
async function equipEvery(ctx, sc, repaint) {
  if (sc.pending) return;
  sc.undo = null;
  let done = 0;
  let later = 0;
  const more = new Set();   // what each answer adds: a refusal with its hero's name, pieces a hunt puts on later, what a full bag sent to Storage
  for (const { cs } of planned(ctx)) {
    const plan = upgradesFor(ctx, cs);
    if (!plan || !plan.picks.length) continue;
    const r = await equipUpgrades(cs, sc, repaint, plan, ctx.account);
    if (!r.ok) { if (sc.msg) more.add(heroName(cs) + ': ' + sc.msg); continue; }
    if (huntGear(cs)) later += plan.picks.length; else done += plan.picks.length;
    if (r.storedLine) more.add(r.storedLine);
  }
  if (later) more.add(t('away.needs_equipped', { count: later }));
  if (acrossCount(ctx)) {
    Object.assign(sc, { pending: true, msg: t('widgets.putting_it_on') });
    repaint();
    const r = await equipAcross(ctx).catch(() => ({ on: 0, full: [], stop: { error: 'network' } }));
    sc.pending = false;
    done += r.on;
    if (r.full.length) more.add(t('summary.don_full', { names: listWords(r.full) }));
    if (r.stop) more.add(refusalWords(r.stop.error));
  }
  sc.msg = [done ? t(done === 1 ? 'widgets.equipped_1_piece' : 'widgets.put_on_pieces', { n: whole(done) }) : '', ...more].filter(Boolean).join(' ');
  repaint();
}

function lockPress(ctx, sc, xs, repaint) {
  /* a stack's lock is the hero's own rule, Storage's stacks take the viewed hero's; a Rare's is its own, worn or not (2950-rare-lock.sql) */
  const list = xs.filter((x) => x.piece || x.kind !== 'w'), on = !list.every((x) => x.locked), by = new Map(), todo = list.filter((y) => y.locked !== on), rares = todo.filter((x) => x.piece).map((x) => x.piece);
  for (const x of todo.filter((y) => !y.piece)) { const cs = x.cs || ctx.character; by.set(cs, (by.get(cs) || []).concat(x.id)); }
  if (!todo.length) return;
  runIntent(sc, repaint, async () => { let r = /** @type {any} */ ({ ok: false, error: 'bad_intent' }); for (const [cs, ids] of by) { r = await lockItems(ctx.account, cs, ids, on); if (!r.ok) return r; } return rares.length ? lockPieces(ctx.account, ctx.character, rares, on) : r; }, t('allheroes.moving'), () => (by.size ? lockSaid(ctx.account, t(on ? 'allheroes.locked' : 'allheroes.unlocked')) : t(on ? 'allheroes.locked' : 'allheroes.unlocked')), ctx.character);
}

function ruleTo(ctx, sc, cs, id, now, repaint) {
  const rules = rulesOf(cs), was = (rules && rules.loot[id]) || 'keep';
  runIntent(sc, repaint, () => cs.setLootRule(id, now), t('allheroes.moving'), () => ruleSaid(ctx.account, t('bag.rule_saved'), was, now), cs);
}

function placeFrom(ctx, to) {
  return to === 'store' ? { store: null } : to === 'rares' ? { rares: true } : { cs: heroAt(ctx, to) };
}

/* the presses of the panel, on the one item open or the several picked */
function pressAside(ctx, sc, action, el, repaint) {
  const several = sc.many || sc.sel.size > 1, xs = several ? pickedOf(ctx, sc) : [resolve(ctx, sc.pick)].filter(Boolean), x = xs[0];
  if (action === 'ah-back') { sc.view = null; sc.ask = null; return repaint(); }
  if (action === 'ah-clear') { sc.sel.clear(); sc.pick = null; return repaint(); }
  if (!x || sc.pending) return undefined;
  const n = several ? null : amountOf(sc, x), cs = el.hasAttribute('data-slot') ? heroAt(ctx, el.getAttribute('data-slot')) : null;
  switch (action) {
    case 'ah-view':
      sc.view = el.getAttribute('data-view'); sc.ask = null; sc.carryTo = null;
      if (sc.view === 'carry' && !upgrades(x.piece)) askAll(ctx, x.piece, true, repaint);
      return repaint();
    case 'ah-less': sc.amount = Math.max(1, n - 1); sc.typed = null; return repaint();
    case 'ah-more': sc.amount = Math.min(x.qty, n + 1); sc.typed = null; return repaint();
    case 'ah-all': sc.amount = null; sc.typed = null; return repaint();
    case 'ah-move': return move(ctx, sc, xs, placeFrom(ctx, el.getAttribute('data-to')), repaint, n);
    case 'ah-equip': return cs && move(ctx, sc, [x], { cs, wear: el.getAttribute('data-eq') || null }, repaint);
    case 'ah-unequip': return move(ctx, sc, [x], x.piece ? { rares: true } : { cs: x.cs }, repaint);
    case 'ah-lock': return lockPress(ctx, sc, xs, repaint);
    case 'ah-rule': return cs && ruleTo(ctx, sc, cs, x.id, el.getAttribute('data-rule'), repaint);
    case 'ah-sell': return several ? sellAll(ctx, sc, xs, repaint) : sellOne(ctx, sc, x, n, repaint);
    case 'ah-market': return listIt(ctx, x);
    case 'ah-carry-pick': sc.carryTo = el.getAttribute('data-key'); sc.ask = null; return repaint();
    case 'ah-carry-stop': return carryStop(ctx, sc, x, el.getAttribute('data-key'), repaint);
    case 'ah-carry-go': return (upgrades(x.piece) ? upgradeNow : carryNow)(ctx, sc, x, el.getAttribute('data-key'), repaint);
    case 'ah-salvage': return salvageAll(ctx, sc, several ? xs : [x], repaint);
    case 'ah-friend': {
      const to = (x.piece.give ? x.piece.give.to : []).find((f) => f.user + ':' + f.slot === el.getAttribute('data-to'));
      if (!to) return undefined;
      sc.view = null; sc.undo = null;
      return runIntent(sc, repaint, () => givePiece(ctx.account, ctx.character, x.piece, to), t('bag.giving'), () => t('allheroes.moved', { item: nameWithTraits(x.piece), place: to.name || '' }), ctx.character);
    }
    default: return undefined;
  }
}

renderAllHeroes.act = function actAllHeroes(ctx, body, action, ev, el) {
  const root = body.querySelector('.ah'), sc = scratchOf(ctx), repaint = () => { if (body.isConnected) renderAllHeroes.patch(body, ctx); }, type = ev.type;
  if (!root) return false;
  if (type === 'dragstart') { hideTip(ctx.doc); if (action === 'ah-cell') startDrag(ctx, root, sc, ev, el.getAttribute('data-key')); return false; }
  if (type === 'dragover') return overDrag(ctx, root, sc, ev);
  if (type === 'dragend') { endDrag(root, sc); repaint(); return false; }
  if (type === 'drop') { if (!sc.drag) return false; const d = dropAt(ctx, root, sc, ev); if (d) move(ctx, sc, d.xs, d.place, repaint); else repaint(); return true; }
  if (!sc.drag && actPair(ctx, action, ev, el)) return false;   // both items side by side
  if (type === 'mouseover' || type === 'mouseout') {
    if (action !== 'ah-cell' || sc.drag) return false;
    const x = type === 'mouseover' ? resolve(ctx, el.getAttribute('data-key')) : null;
    if (x && x.piece) showTip(ctx.doc, el, x.id, { piece: x.piece }); else if (x) showTip(ctx.doc, el, x.id, { cs: x.cs || ctx.character, rows: madeRows(heroesOf(ctx), x.id) });
    else if (!el.contains(ev.relatedTarget)) hideTip(ctx.doc);
    return false;
  }
  if (type === 'input') {
    if (action === 'ah-search') { sc.query = el.value.slice(0, 40); repaint(); }
    else if (action === 'ah-amount') { const n = parseInt(el.value.replace(/\D/g, ''), 10); sc.typed = el.value.replace(/\D/g, ''); sc.amount = Number.isInteger(n) ? Math.max(1, n) : null; repaint(); }
    return false;
  }
  if (type === 'contextmenu' || (type === 'keydown' && ev.key === 'ContextMenu')) {
    if (action !== 'ah-cell') return false;
    ev.preventDefault();
    hideTip(ctx.doc);
    const key = el.getAttribute('data-key');
    /* one of the picked: the menu is for all of them. Any other square is picked alone */
    if (!sc.sel.has(key)) { sc.sel.clear(); sc.many = false; }
    Object.assign(sc, { pick: key, view: null, ask: null, amount: null, typed: null });
    repaint();
    const cell = [...root.querySelectorAll('[data-hs-act="ah-cell"]')].find((c) => c.getAttribute('data-key') === key);
    if (cell) openCellMenu(ctx, cell, sc, ev, (act, e, b) => pressAside(ctx, sc, act, b, repaint));
    return true;
  }
  if (type === 'keydown') {
    if ((ev.key === 'Enter' || ev.key === ' ') && action === 'ah-carry-pick') { pressAside(ctx, sc, action, el, repaint); return true; }
    return false;
  }
  if (type !== 'click') return false;
  if (el.disabled || el.getAttribute('aria-disabled') === 'true') return true;
  switch (action) {
    case 'ah-root': return false;
    case 'ah-cell': hideTip(ctx.doc); pressCell(root, sc, ev, el); repaint(); return true;
    case 'ah-tab': Object.assign(sc, { tab: el.getAttribute('data-tab'), query: '', view: null, ask: null }); prop(root.querySelector('.ah-top input'), 'value', ''); repaint(); return true;
    case 'ah-view-up': toGear(sc); prop(root.querySelector('.ah-top input'), 'value', ''); repaint(); return true;
    case 'ah-spare': { const cs = heroAt(ctx, el.getAttribute('data-slot')); if (cs) sellSpare(ctx, sc, cs, spareSaleOf(cs, gearGroups(ctx, cs, bagView(cs, sc).list).spare), repaint); return true; }
    case 'ah-stored': sellStored(ctx, sc, storedSale(ctx, storedSpare(ctx, storeView(ctx, sc).list)), repaint); return true;
    case 'ah-search': case 'ah-amount': return false;
    case 'ah-sort': { const im = sc.tab === 'imbue', list = im ? SORTS_IM : SORTS, k = im ? 'imSort' : 'sort'; sc[k] = list[(list.indexOf(sc[k]) + 1) % list.length]; repaint(); return true; }
    case 'ah-many': sc.many = !sc.many; sc.sel.clear(); sc.view = null; if (sc.many && sc.pick) sc.sel.add(sc.pick); repaint(); return true;
    case 'ah-buyback': buyNow(ctx, sc, el.getAttribute('data-sale'), el.getAttribute('data-item'), repaint); return true;
    case 'ah-undo': undoLast(ctx, sc, repaint); return true;
    case 'ah-chest': sc.chest = el.getAttribute('data-chest') || null; repaint(); return true;
    case 'ah-seals': pressRareSquare(ctx); return true;
    case 'ah-im-slot': sc.imSlot = el.getAttribute('data-slot'); repaint(); return true;
    case 'ah-im-all': sc.imAll = true; sc.imSlot = 'all'; repaint(); return true;
    case 'ah-im-owned': sc.imOwned = !sc.imOwned; repaint(); return true;
    case 'ah-im': sc.imPick = el.getAttribute('data-im'); sc.ask = null; repaint(); return true;
    case 'ah-imbue': { const cs = heroAt(ctx, el.getAttribute('data-slot')); if (cs) imbueNow(ctx, sc, cs, el.getAttribute('data-im'), repaint); return true; }
    case 'ah-upgrades': { const cs = heroAt(ctx, el.getAttribute('data-slot')), plan = cs && upgradesFor(ctx, cs); if (plan) { sc.undo = null; equipUpgrades(cs, sc, repaint, plan, ctx.account).then((r) => { if (r.ok) { sc.msg = withStored(t('allheroes.upgraded', { hero: heroName(cs) }), r); repaint(); } }); } return true; }
    case 'ah-equip-all': equipEvery(ctx, sc, repaint); return true;
    default: pressAside(ctx, sc, action, el, repaint); return true;
  }
};
