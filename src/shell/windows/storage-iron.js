// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/storage-iron.js — STORAGE AS A ROW OF CHESTS (?ui=iron; the owner's approved Storage, 2026-12-22): each chest is drawn as it was
// built, holds its own items and takes a name; Combine Chests shows them all in one grid. The Inventory stands beside it (./storage.js opens it).
//
// ./storage.js fetches this body, its words and its sheet (src/styles/iron-storage.css) the first time Storage is drawn under the new interface, and
// hands it every patch and press. The parts: ./storage-iron/model.js (what shows), over.js (the pages and questions over a chest), carry.js (moves and
// the drag between chests and the Inventory). A press moves one or the whole stack through ./storage.js's queue, as today. `sc` is Storage's scratch;
// `sc.next` the page of the chest to build, `sc.ask` a purchase's question, `sc.form` the name or the Rare being equipped. Every number is the
// server's; before the chests hold their own items (1540-storage-chests-apart.sql) the one shared space shows as a single chest.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/chests.js';
import '../../data/text/late/ironhud.js';
import { IK } from '../../render/iron-kit.js';
import { attr, cls, element, markup, prop, rows, text } from '../../render/paint.js';
import { listWords, whole } from '../../render/format.js';
import { t } from '../../render/player-text.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { bagOf, bankOf, nameOf } from '../../session/item-sections.js';
import { storedPiecesOf } from '../../session/piece-sections.js';
import { STORE_SEEN_MAX, UNUSED_MAX } from '../../session/residue.js';
import { setSharedView } from '../../session/shared-view.js';
import { STARTER, chestStoreOf } from '../../session/storage-chests.js';
import { itemIconHtml, itemName } from '../widgets/bits.js';
import { autoRow } from '../widgets/iron-supplies.js';
import { isSupply, missingOf, unusedOf, useForAll, usersOf } from '../party-supply.js';
import { heroGroundOf } from '../widgets/first-target.js';
import { askDemand, demandOf } from '../market-demand.js';
import { nameWithTraits, titleOf } from '../piece-words.js';
import { depositChest, noteOpenChest } from '../open-chest.js';
import { markStored, storeOffWhy } from '../storage-model.js';
import { hideTip, showTip } from './item-tip.js';
import { madeRows } from '../made-better.js';
import { openFloatMenu, closeFloatMenu } from './float-menu.js';
import { patchCount, patchNeed, pocketHtml } from './inventory/pockets.js';
import { markSquare, useWords } from '../widgets/gear-marks.js';
import { gemOf } from './inventory/iron-item.js';
import { LONG_PRESS_MS, askAmount, press, residueOf } from './storage.js';
import { rareHtml } from './storage-rares.js';
import { KINDS, SORTS, fillOf, fullName, nameWhy, prefsOf, shortName, shownIn, spacesIn, standsOn, tidyName } from './storage-iron/model.js';
import { askHtml, equipHtml, growLabel, nextHtml, nextNeeds, renameHtml } from './storage-iron/over.js';
import { bringIn, buyChest, dropOn, equipOn, moveRareOut, moveTo, saveName, startDrag } from './storage-iron/carry.js';
import { outHunting } from '../training-words.js';
import { refusalWords } from '../intent-words.js';

/** The line a finished move answers with, for ./storage.js's queue. */
export function movedWords(dir, id, n, cs) {
  const item = n > 1 ? t('chests.times', { item: itemName(id), n: whole(n) }) : itemName(id), other = dir === 'deposit' ? otherChest(cs, id) : null;
  return other ? t('chests.deposited_in', { item, chest: shortName(other) }) : t(dir === 'withdraw' ? 'chests.withdrawn' : 'chests.deposited', { item });
}
/* a deposit joined its stack in another chest than the open one, or the open one was full: that chest is named */
function otherChest(cs, id) {
  const store = chestStoreOf(cs), at = depositChest();
  return store && at && store.chestOf(id) !== at ? store.chests.find((c) => c.id === store.chestOf(id)) || null : null;
}
export const movedStacks = (dir, n) => t(dir === 'withdraw' ? 'chests.withdrawn_n' : 'chests.deposited_n', { count: n });

const viewOf = (cs) => prefsOf(residueOf(cs).storeView);

function build(root, sc) {
  Object.assign(sc, { form: null, ask: null, next: false });
  root.innerHTML = '<div class="stg-tabs">' + IK.tabs(KINDS.map(([id, l]) => IK.tab(l, { act: 'cat', n: 0, attrs: { 'data-cat': id } })).join('')) + '</div>'
    + '<div class="stg-find">' + IK.search({ placeholder: t('chests.search'), label: t('bag.store_search'), attrs: { 'data-hs-act': 'search', class: 'hw-q' } })
    + IK.btn('', { act: 'sort-menu', attrs: { 'aria-haspopup': 'menu' } }) + IK.btn('', { act: 'combine', cls: 'stg-combine' }) + '</div>'
    + '<div class="stg-unused" hidden></div>'
    + '<div class="stg-chests" role="group" aria-label="' + esc(t('chests.chests')) + '"></div>'
    + '<div class="stg-body" data-hs-act="well"><div class="stg-lid"><b></b><button type="button" class="stg-quill" data-hs-act="rename" aria-label="' + esc(t('chests.rename')) + '" title="' + esc(t('chests.rename')) + '"></button></div>'
    + '<div class="stg-well"><ul class="hw-pockets" role="listbox" aria-label="' + esc(t('bag.store_in_storage')) + '"></ul><p class="stg-none"></p></div>'
    + '<div class="stg-next"></div><i class="stg-floor" aria-hidden="true"></i></div>'
    + '<div class="stg-over"></div>'
    + '<div class="stg-foot"><div class="stg-qty" role="group" aria-label="' + esc(t('chests.quantity')) + '"><span title="' + esc([t('chests.key_stack'), t('chests.key_some'), t('chests.key_options')].join('\n')) + '">' + esc(t('chests.quantity')) + '</span>'
    + [['one', t('chests.one')], ['all', t('chests.stack')]].map(([id, l]) => IK.btn(l, { act: 'qty', attrs: { 'data-qty': id, 'aria-pressed': 'false' } })).join('') + '</div>'
    + IK.btn('', { act: 'next', cls: 'stg-grow' }) + '</div>'
    + '<p class="stg-say" role="status" aria-live="polite"></p>';
}

function chestsHtml(store, at, fill) {
  return store.chests.filter((c, i) => c.built || (store.next && store.next.chest === c.id && i > 0)).map((c) => {
    const i = store.chests.indexOf(c), n = c.built ? whole(fill.get(c.id) || 0) + ' / ' + whole(c.cap) : '+' + whole(c.cap), on = !!at.chest && at.chest.id === c.id;
    return '<button type="button" class="stg-chest' + (c.built ? '' : ' is-shut') + '" data-hs-act="chest" data-chest="' + esc(c.id) + '" aria-pressed="' + on + '" aria-label="'
      + esc(t(c.built ? 'chests.tab' : 'chests.tab_locked', { name: fullName(c), fill: n, slots: n })) + '" title="' + esc(fullName(c) + (c.name && c.own ? ' (' + c.own + ')' : '')) + '">'
      + '<i class="stg-chest-art is-' + Math.min(4, i) + '"></i><b>' + esc(shortName(c)) + '</b><small>' + esc(n) + '</small></button>';
  }).join('');
}

/* the grid: Rares, then stacks, then the empty sockets. A stack stands still during a hunt; so does a Rare (1627-rare-storage-town.sql) */
function patchCells(root, ctx, sc, shown, spaces, still) {
  const list = shown.rares.map((p) => ({ key: ' rare:' + p.id, p })).concat(shown.stacks.map((r) => ({ key: r.id, r })), Array.from({ length: spaces }, (_, i) => ({ key: ' space:' + i })));
  rows(root.querySelector('.hw-pockets'), list, {
    key: (c) => c.key,
    build: (c) => {
      const li = element(ctx.doc, c.p ? rareHtml(ctx, c.p, 'bank') : c.r ? pocketHtml(c.r.id, ctx.glyphs, 'withdraw') : '<li class="hw-pocket is-space is-empty" aria-hidden="true"></li>');
      li.className += ' ik-sock' + (c.p ? ' r-' + (c.p.rarity === 'signature' ? 'unique' : c.p.rarity === 'hearthforged' ? 'legendary' : c.p.rarity === 'very_rare' ? 'epic' : 'rare') : c.r ? gemOf(c.r.id) : '');
      if (c.p || c.r) li.tabIndex = 0;
      return li;
    },
    patch: (li, c) => {
      if (!c.p && !c.r) return;
      if (c.r) patchCount(li, c.r.qty);
      const use = useWords(markSquare(li, ctx, null, c.p ? { id: c.p.base, piece: c.p } : c.r));
      const off = c.r ? still : false;
      attr(li, 'aria-label', t('bag.store_aria_take', { item: c.p ? titleOf(c.p, nameWithTraits(c.p)) : nameWithTraits(c.r.id) + (c.r.qty > 1 ? ', ' + whole(c.r.qty) : '') + patchNeed(li, ctx.character, c.r.id) }) + use);
      attr(li, 'aria-disabled', String(off));
      attr(li, 'draggable', String(!off && !sc.pending));
      cls(li, 'is-still', off);
    },
  });
}

/* the name being typed: its length, and what stops it */
function patchName(root) {
  const f = root.querySelector('.stg-name > input');
  if (!f) return;
  const why = nameWhy(f.value);
  text(root.querySelector('.stg-name-n'), t('chests.rename_len', { n: tidyName(f.value).length }));
  text(root.querySelector('.stg-name-why'), t(why || 'chests.rename_note'));
  cls(root.querySelector('.stg-name-why'), 'is-loss', !!why);
  prop(root.querySelector('[data-hs-act="name-go"]'), 'disabled', !!why);
}

function patchOver(root, ctx, sc, store) {
  const cs = ctx.character;
  let html = '';
  if (sc.ask) { html = askHtml(cs, store, sc.ask); if (!html) sc.ask = null; }
  else if (sc.form && sc.form.kind === 'rename') { const c = store.chests.find((x) => x.id === sc.form.id); html = c ? renameHtml(c) : ''; }
  else if (sc.form && sc.form.kind === 'equip') { const p = storedPiecesOf(cs).find((x) => x.id === sc.form.id); html = p ? equipHtml(ctx, heroesOf(ctx), p, sc.pending) : ''; }
  if (!html) sc.form = null;
  const over = root.querySelector('.stg-over'), was = over.classList.contains('is-on');
  markup(over, html);
  cls(over, 'is-on', !!html);
  patchName(root);
  if (html && !was) { const f = over.querySelector('input') || over.querySelector('[data-hs-act="over-no"]'); if (f) { f.focus({ preventScroll: true }); if (f.select) f.select(); } }
}

/* A FOOD OR DRINK NO HERO TAKES HUNTING, over the chests, with the press that sets it for them all; closed, it stays closed (../party-supply.js) */
function patchUnused(root, ctx, sc, bank) {
  const u = unusedOf(heroesOf(ctx), bank, viewOf(ctx.character).unused), el = root.querySelector('.stg-unused');
  prop(el, 'hidden', !u);
  markup(el, !u ? '' : '<span class="stg-u-ico">' + itemIconHtml(ctx.glyphs, u.id) + '</span><span class="stg-u-name"><b>' + esc(itemName(u.id)) + '</b><small>' + esc(t('ironhud.gives', { n: whole(u.amount), what: t(u.kind === 'food' ? 'hud.hp' : 'hud.mana') })) + '</small></span>'
    + '<span class="stg-u-use"><small>' + esc(t('ironhud.used_in_hunts')) + '</small><b>' + esc(t('chests.used_by', { n: u.users, of: u.of })) + '</b></span>'
    + IK.btn(t('chests.use_all'), { act: 'use-all', attrs: { 'data-item': u.id } }) + '<button type="button" class="stg-u-x" data-hs-act="use-hide" data-item="' + esc(u.id) + '" aria-label="' + esc(t('chests.use_hide')) + '" title="' + esc(t('chests.use_hide')) + '">×</button>');
  const go = el.querySelector('[data-hs-act="use-all"]');
  if (go) prop(go, 'disabled', !!sc.pending);
}

/* ...and what came of the press, on Storage's own line */
async function useAll(ctx, sc, id, repaint) {
  if (sc.pending) return;
  sc.pending = true; sc.msg = ''; repaint();
  const r = await useForAll(heroesOf(ctx), id), out = [];
  if (r.set.length) out.push(t('chests.use_done', { item: itemName(id), count: r.set.length }) + (r.set.some(outHunting) ? ' ' + t('chests.use_next') : ''));
  if (r.full.length) out.push(t('chests.use_full', { names: listWords(r.full.map((h) => nameOf(h) || ''), 4) }));
  if (r.error) out.push(refusalWords(r.error));
  sc.pending = false; sc.msg = out.join(' '); repaint();
}

/* "Used in Hunts" of a food or drink in Storage: Automatically by them all, else by how many */
function usedRow(heroes, id) {
  const n = usersOf(heroes, id).length, all = n + missingOf(heroes, id).length;
  return !all || !isSupply(id) ? [] : [n === all ? autoRow() : [t('ironhud.used_in_hunts'), t('chests.used_by', { n, of: all })]];
}

/** The account's open heroes in slot order. */
const heroesOf = (ctx) => [ctx.character].concat((ctx.peers && ctx.peers()) || []).filter((h, i, all) => h && all.indexOf(h) === i).sort((a, b) => a.slot - b.slot);

/** Draw Storage into its root. */
export function patchIron(root, ctx, sc, repaint) {
  const cs = ctx.character, bank = bankOf(cs), bag = bagOf(cs), store = chestStoreOf(cs);
  if (!bank || !bag || !store) { if (!root.querySelector('.stg-body')) text(root, t('bag.store_reading')); return; }
  if (!root.querySelector('.stg-body')) build(root, sc);
  sc.iron = true;
  askDemand(cs, 'storage', bank.concat(bag).map((r) => r.id), []);
  const marks = markStored(residueOf(cs).storeSeen || null, bank, STORE_SEEN_MAX);
  if (marks) queueMicrotask(() => cs.setResidue('storeSeen', marks));
  const prefs = viewOf(cs), hunt = outHunting(cs), at = standsOn(store, prefs, { query: sc.query.trim(), next: sc.next }), fill = fillOf(store, bank);
  if (at.mode !== 'next') sc.next = false;
  const o = { cat: prefs.cat, sort: prefs.sort, query: sc.query, seen: marks || residueOf(cs).storeSeen || {} };
  const shown = shownIn(store, at.mode === 'next' ? [] : bank, at.mode === 'next' ? [] : storedPiecesOf(cs), at, o);
  const own = at.mode === 'chest' && store.apart ? at.chest : null;
  if (noteOpenChest(root, own ? own.id : null, !!own && (fill.get(own.id) || 0) >= own.cap, hunt ? null : storeIn(root, ctx, sc, repaint)) && typeof ctx.refresh === 'function') queueMicrotask(() => ctx.refresh('inventory'));
  attr(root, 'data-mode', at.mode);
  attr(root, 'data-art', String(at.art));
  cls(root, 'is-pending', sc.pending); cls(root, 'is-hunt', hunt);
  for (const b of root.querySelectorAll('.stg-tabs .ik-tab')) { const id = b.getAttribute('data-cat'); text(b.querySelector('.ik-n'), whole(shown.counts[id] || 0)); attr(b, 'aria-selected', String(id === prefs.cat)); }
  const q = root.querySelector('.hw-q');
  if (ctx.doc.activeElement !== q) prop(q, 'value', sc.query);
  text(root.querySelector('[data-hs-act="sort-menu"]'), t('chests.sort_by', { sort: SORTS.find(([id]) => id === prefs.sort)[1] }));
  const comb = root.querySelector('.stg-combine');
  prop(comb, 'hidden', !store.apart || store.chests.filter((c) => c.built).length < 2);
  text(comb, t(prefs.combined ? 'chests.show' : 'chests.combine'));
  patchUnused(root, ctx, sc, at.mode === 'next' ? [] : bank);
  const row = root.querySelector('.stg-chests'), held = row.contains(ctx.doc.activeElement) ? ctx.doc.activeElement.getAttribute('data-chest') : null;
  prop(row, 'hidden', !store.apart || (prefs.combined && at.mode !== 'next'));
  markup(row, row.hidden ? '' : chestsHtml(store, at, fill));
  if (held) { const b = [...row.children].find((x) => x.getAttribute('data-chest') === held); if (b) b.focus({ preventScroll: true }); }
  text(root.querySelector('.stg-lid > b'), at.chest ? fullName(at.chest) : at.mode === 'search' ? t('chests.found') : (store.apart ? t('chests.all_chests') : t('chests.starter_full')) + '  ' + whole(store.used) + ' / ' + whole(store.cap));
  prop(root.querySelector('.stg-quill'), 'hidden', at.mode !== 'chest' || !store.apart);
  patchCells(root, ctx, sc, shown, spacesIn(store, bank, at, o), hunt);
  text(root.querySelector('.stg-none'), at.mode !== 'next' && !shown.rares.length && !shown.stacks.length && (o.query.trim() || o.cat !== 'all') ? t('chests.none') : '');
  markup(root.querySelector('.stg-next'), at.mode === 'next' ? nextHtml(cs, store, bank, at.art) : '');
  patchFoot(root, cs, sc, store, prefs, at, hunt, bank);
  patchOver(root, ctx, sc, store);
}

/* THE INVENTORY'S SIDE (../open-chest.js storeDoor): while Storage stands open in town a press on the bag puts the item in, by the rule of a press here:
   Transfer Quantity, Shift for the whole stack, Ctrl for a count. What is said about it stands on Storage's own line. */
function storeIn(root, ctx, sc, repaint) {
  const cs = ctx.character, rowOf = (id) => (bagOf(cs) || []).find((r) => r.id === id);
  const some = (id, at) => { const row = rowOf(id); if (row) askAmount(ctx, root, cs, sc, repaint, row, 'deposit', at, t('chests.some_in')); };
  return {
    root,
    put(thing, o) {
      if (thing.piece) { bringIn(ctx, sc, repaint, depositChest(), thing); return; }
      const row = rowOf(thing.item);
      if (!row) return;
      if (o.count && row.qty > 1) some(row.id, o.at); else press(ctx.account, cs, sc, repaint, { id: row.id, dir: 'deposit', qty: o.all || viewOf(cs).press === 'all' ? 'all' : 1 });
    },
    some,
  };
}

/* Transfer Quantity, and the one press that grows Storage: it opens the next chest's page, and there it buys (lit once everything asked is held) */
function patchFoot(root, cs, sc, store, prefs, at, hunt, bank) {
  for (const b of root.querySelectorAll('.stg-qty > button')) attr(b, 'aria-pressed', String(b.getAttribute('data-qty') === prefs.press));
  const g = root.querySelector('.stg-grow'), page = at.mode === 'next', ok = page && nextNeeds(cs, store, bank).ok;
  prop(g, 'hidden', !store.next);
  text(g, store.next ? growLabel(store.next) : '');
  attr(g, 'data-hs-act', page ? 'grow' : 'next');
  prop(g, 'disabled', sc.pending || (page && !ok));
  cls(g, 'hh-tool', !ok);
  cls(g, 'hw-primary', ok);
  cls(g, 'is-on', ok);
  const say = root.querySelector('.stg-say'), many = store.apart && store.chests.filter((c) => c.built).length > 1;
  const keys = [t('chests.key_stack'), t('chests.key_some'), t('chests.key_options')].concat(at.mode === 'chest' && many ? [t('chests.key_drag')] : []);
  const said = sc.msg || (hunt ? storeOffWhy(cs) : store.reserved ? t('chests.reserved', { n: whole(store.reserved) }) : '');
  markup(say, said ? esc(said) : keys.map((k) => '<span>' + esc(k) + '</span>').join(''));
  cls(say, 'is-answer', !!sc.msg);
  cls(say, 'is-said', !sc.msg && (hunt || !!store.reserved));
}

/* one remembered pick, the rest kept */
const setView = (cs, o) => setSharedView(cs, 'storeView', Object.assign({}, residueOf(cs).storeView || {}, o));

const MENU = (list) => list.map(([act, label, extra = '']) => '<button type="button" role="menuitem" class="hw-mi" data-hs-act="' + act + '"' + extra + '>' + esc(label) + '</button>').join('');

function sortMenu(ctx, body, cs, el, repaint) {
  const r = el.getBoundingClientRect(), now = viewOf(cs).sort;
  openFloatMenu(ctx.doc, MENU(SORTS.map(([id, l]) => ['sort-by', l, ' data-sort="' + id + '" aria-pressed="' + (id === now) + '"'])), { x: r.left, y: r.bottom + 4 }, {
    label: t('chests.sort_label'), alive: () => body.isConnected, onClose: () => {},
    onAct: (a, e, b) => { closeFloatMenu(ctx.doc); setView(cs, { sort: b.getAttribute('data-sort') }); repaint(); },
  });
}

/* RIGHT-CLICK: a Rare's Equip, a food or drink for every hero, a stack's Custom Quantity, and every other chest it can go to */
function optionsMenu(ctx, body, sc, at, thing, repaint) {
  const cs = ctx.character, store = chestStoreOf(cs), row = thing.item ? (bankOf(cs) || []).find((r) => r.id === thing.item) : null, p = thing.piece ? storedPiecesOf(cs).find((x) => x.id === thing.piece) : null;
  if (!store || (!row && !p)) return;
  const here = p ? p.chest || STARTER : store.chestOf(row.id), list = [];
  if (p) list.push(['m-equip', t('controls.equip')]);
  if (!outHunting(cs)) list.push(['m-out', t('controls.withdraw')]);
  if (row && isSupply(row.id) && missingOf(heroesOf(ctx), row.id).length) list.push(['m-all', t('chests.use_all')]);
  if (row && row.qty > 1) list.push(['m-some', t('chests.some')]);
  if (store.apart && !outHunting(cs)) for (const c of store.chests) if (c.built && c.id !== here) list.push(['m-to', t('chests.move_to', { chest: shortName(c) }), ' data-chest="' + esc(c.id) + '"']);
  hideTip(ctx.doc);
  openFloatMenu(ctx.doc, '<b class="hw-menu-title">' + esc(p ? titleOf(p, nameWithTraits(p)) : itemName(row.id)) + '</b>' + MENU(list), at, {
    label: t('chests.options'), alive: () => body.isConnected, onClose: () => {},
    onAct: (a, e, b) => {
      closeFloatMenu(ctx.doc);
      if (a === 'm-equip') { sc.form = { kind: 'equip', id: p.id }; repaint(); }
      else if (a === 'm-all') useAll(ctx, sc, row.id, repaint);
      else if (a === 'm-some') askAmount(ctx, body, cs, sc, repaint, row, 'withdraw', at, t('chests.some'));
      else if (a === 'm-to') moveTo(ctx, sc, repaint, b.getAttribute('data-chest'), thing);
      else if (p) moveRareOut(ctx, sc, repaint, p);
      else press(ctx.account, cs, sc, repaint, { id: row.id, dir: 'withdraw', qty: 'all' });
    },
  });
}

function tipAt(ctx, sc, root, el, thing) {
  const cs = ctx.character, store = chestStoreOf(cs), p = thing.piece ? storedPiecesOf(cs).find((x) => x.id === thing.piece) : null, id = p ? p.base : thing.item;
  const mode = root.getAttribute('data-mode'), chest = store && store.apart && mode !== 'chest' ? store.chests.find((c) => c.id === (p ? p.chest || STARTER : store.chestOf(id))) : null;
  showTip(ctx.doc, el, id, Object.assign({ ground: heroGroundOf(cs), want: p ? null : demandOf(cs, id) }, p ? { piece: p } : null, { rows: (chest ? [[t('chests.chest_row'), fullName(chest)]] : []).concat(p ? [] : madeRows(heroesOf(ctx), id), p ? [] : usedRow(heroesOf(ctx), id)) }));
}

/* a stack or a Rare in the grid */
function actThing(ctx, body, root, sc, ev, el, repaint) {
  const cs = ctx.character, piece = el.getAttribute('data-piece'), thing = piece ? { piece } : { item: el.getAttribute('data-item') }, type = ev.type;
  if (type === 'mouseover') { tipAt(ctx, sc, root, el, thing); return false; }
  if (type === 'mouseout') { if (!el.contains(ev.relatedTarget)) hideTip(ctx.doc); return false; }
  /* a held finger is the right-click: an iPhone never sends one of its own (2026-12-31, Use for All Heroes had no way in) */
  if (type === 'pointerup' || type === 'pointercancel') { clearTimeout(sc.press); return false; }
  if (type === 'pointerdown') {
    sc.pressed = false; clearTimeout(sc.press);
    if (!ev.pointerType || ev.pointerType === 'mouse') return false;
    sc.press = setTimeout(() => { sc.pressed = true; const r = el.getBoundingClientRect(); if (piece || !outHunting(cs)) optionsMenu(ctx, body, sc, { x: r.left, y: r.bottom }, thing, repaint); else sayHeld(cs, sc, repaint); }, LONG_PRESS_MS);
    return false;
  }
  if (type === 'contextmenu') { ev.preventDefault(); clearTimeout(sc.press); if (sc.pressed) return true; if (piece || !outHunting(cs)) optionsMenu(ctx, body, sc, { x: ev.clientX, y: ev.clientY }, thing, repaint); else sayHeld(cs, sc, repaint); return true; }
  if (type === 'dragstart') { hideTip(ctx.doc); startDrag(ctx, sc, ev, thing, repaint); return false; }
  if (type === 'keydown') {
    if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); el.click(); return true; }
    if (ev.key === 'ContextMenu') { ev.preventDefault(); const r = el.getBoundingClientRect(); optionsMenu(ctx, body, sc, { x: r.left, y: r.bottom }, thing, repaint); return true; }
    return false;
  }
  if (type !== 'click') return false;
  if (sc.pressed) { sc.pressed = false; return true; }
  hideTip(ctx.doc);
  if (outHunting(cs)) { sayHeld(cs, sc, repaint); return true; }
  if (piece) { const p = storedPiecesOf(cs).find((x) => x.id === piece); if (p) moveRareOut(ctx, sc, repaint, p); return true; }
  const row = (bankOf(cs) || []).find((r) => r.id === thing.item);
  if (!row) return true;
  if ((ev.ctrlKey || ev.metaKey) && row.qty > 1) { const r = el.getBoundingClientRect(); askAmount(ctx, body, cs, sc, repaint, row, 'withdraw', { x: r.left, y: r.bottom }, t('chests.some')); return true; }
  press(ctx.account, cs, sc, repaint, { id: row.id, dir: 'withdraw', qty: ev.shiftKey || viewOf(cs).press === 'all' ? 'all' : 1 });
  return true;
}
const sayHeld = (cs, sc, repaint) => { if (!sc.pending) { sc.msg = storeOffWhy(cs); repaint(); } };

function actOver(ctx, root, sc, action, el, repaint) {
  const cs = ctx.character, f = root.querySelector('.stg-name > input');
  if (action === 'over-no') { sc.ask = null; sc.form = null; repaint(); return true; }
  if (action === 'over-yes' && sc.ask) { const a = sc.ask; sc.ask = null; buyChest(ctx, sc, repaint, a, (id) => { sc.next = false; setView(cs, { chest: id, combined: false }); }); return true; }
  if (action === 'name-back' && sc.form) { const id = sc.form.id; sc.form = null; saveName(ctx, sc, repaint, id, null); return true; }
  if (action === 'name-go' && sc.form && f && !nameWhy(f.value)) { const id = sc.form.id, name = tidyName(f.value); sc.form = null; saveName(ctx, sc, repaint, id, name); return true; }
  if (action === 'equip-on' && sc.form) { equipOn(ctx, sc, repaint, heroesOf(ctx).find((h) => String(h.slot) === el.getAttribute('data-slot')), sc.form.id); return true; }
  return false;
}

/** Every press in the window; true when it was one. */
export function actIron(ctx, body, sc, action, ev, el, repaint) {
  const cs = ctx.character, root = body.querySelector('.stg'), store = chestStoreOf(cs);
  if (!store || !root.querySelector('.stg-body')) return false;
  if (action === 'withdraw' || action === 'rare-withdraw') return actThing(ctx, body, root, sc, ev, el, repaint);
  if (action === 'search') { if (ev.type === 'input') { sc.query = el.value.slice(0, 40); sc.next = false; repaint(); } return false; }
  if (action === 'name') {
    if (ev.type === 'input') patchName(root);
    if (ev.type === 'keydown' && ev.key === 'Enter') { ev.preventDefault(); root.querySelector('[data-hs-act="name-go"]').click(); }
    return false;
  }
  if (action === 'chest' || action === 'well') {
    const id = action === 'chest' ? el.getAttribute('data-chest') : root.getAttribute('data-mode') === 'next' ? null : store.apart && root.getAttribute('data-mode') === 'chest' ? standsOn(store, viewOf(cs), { query: '', next: false }).chest.id : '';
    const built = id === '' || store.chests.some((c) => c.id === id && c.built);
    if (built && dropOn(ctx, sc, ev, el, id || null, repaint)) return true;
    if (ev.type !== 'click' || action === 'well') return false;
    sc.query = ''; sc.msg = ''; sc.form = null; sc.next = !built;
    if (built) setView(cs, { chest: id, combined: false });
    root.querySelector('.stg-well').scrollTop = 0;
    repaint();
    return true;
  }
  if (ev.type !== 'click') return false;
  if (action === 'cat') { setView(cs, { cat: el.getAttribute('data-cat') }); sc.next = false; repaint(); return true; }
  if (action === 'sort-menu') { sortMenu(ctx, body, cs, el, repaint); return true; }
  if (action === 'combine') { setView(cs, { combined: !viewOf(cs).combined }); sc.next = false; sc.query = ''; repaint(); return true; }
  if (action === 'qty') { setView(cs, { press: el.getAttribute('data-qty') }); repaint(); return true; }
  if (action === 'next') { sc.next = true; sc.query = ''; sc.msg = ''; repaint(); return true; }
  if (action === 'rename') { const at = standsOn(store, viewOf(cs), { query: '', next: false }); sc.form = at.chest ? { kind: 'rename', id: at.chest.id } : null; repaint(); return true; }
  if (action === 'use-hide') { setView(cs, { unused: viewOf(cs).unused.concat(el.getAttribute('data-item')).slice(-UNUSED_MAX) }); repaint(); return true; }
  if (sc.pending) return true;
  if (action === 'use-all') { useAll(ctx, sc, el.getAttribute('data-item'), repaint); return true; }
  if (action === 'grow' && store.next) { sc.ask = { id: store.next.chest, gold: store.next.gold }; repaint(); return true; }
  return actOver(ctx, root, sc, action, el, repaint);
}
