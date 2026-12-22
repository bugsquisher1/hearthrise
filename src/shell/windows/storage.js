// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/storage.js — STORAGE: THE HOME CHEST, FROM ANYWHERE IN TOWN.
//
// Tyler 10-18: storage must be usable from anywhere in town (at the
// blacksmith, say), not only at home. The server agrees: hr_bank_move has no
// place check (supabase/migrations/2026-08-27-bank-store.sql), only the
// character lock, the settle-first rule and the stack fuses. Its own launcher
// (T) opens it.
//
// Two grids of the same pocket the Inventory uses (inventory/pockets.js):
// what is in storage, and what is in the bag, SIDE BY SIDE on a desktop (UI audit
// 2026-11-18 #4: one stacked list read as one long grid, its search and the
// storage's head scrolled away above a full bag): two sunk wells, the storage at
// the left and the bag at the right, each under its own head and scrolling on its
// own, each drawing the room it has left as empty pockets (the Inventory's bag
// does, inventory/grid.js freeSpaces), so a move reads as a stack crossing from
// one container to the other. Under each, how it gets more room (the House's
// chests; Expand); under both, the bulk moves. A phone's sheet is too narrow for
// two: there the bag comes first (its head, Expand and the bulk moves in view as
// the sheet opens), the storage under it, and the sheet scrolls as one. A press on a stack moves ONE
// across, or all of it once the switch beside the sort says "Move all"; Shift moves all of it; a right-click (or a long press) asks how many
// (src/shell/widgets/amount.js: Store X / Take X). Tyler 10-18: "it's all or
// nothing." Each is ONE hr_bank_move naming that exact count (the server moves
// exactly it, under its own lock and stack fuses), every control is off
// until the server answers, and both grids change only from the re-read
// envelope (`bank` and `inventory`, replaced, never merged). The search, the
// kind chips and the sort are the Inventory's own (bag-model.js `view`; Tyler
// 10-22: "storage doesn't have a way to sort or filter"): they apply to both
// grids, and the chip, sort and switch are remembered in the residue `storeView`. The
// Newest sort reads `storeSeen` (storage-model.js markStored): when each
// storage stack was last added to, kept by this character. Display only.
// While a hunt runs the chest is at home and the hero is not: the window says
// so and its moves stay off (the server's own rule is in CONFLICTS.md).
// Beside the bag: Dispatch loot (Tyler 2026-10-25, loot-dispatch.js), ONE
// hr_loot_dispatch that stores every stack planned "Deposit in storage" while
// Storage has room and sells every stack planned "Sell"; off with its reason (a
// hunt, nothing planned), and its line is the server's answer. Beside it,
// Deposit all materials (audit 2026-11-18 A8: a full bag took 46 shift-clicks):
// ONE hr_bank_move_many naming the bag's Material stacks that fit
// (storage-model.js materialsToStore), whole, at the server's own counts.
// PRESSES QUEUE (the same audit: two a second met "Too many changes, try
// again"): a press made while another is out waits its turn, merged with a
// queued press on the same stack, and the whole-stack ones go together in ONE
// hr_bank_move_many (storage-model.js queuePress, nextBatch). A refusal stops
// the queue and says why: nothing more is sent on a guess.
// ════════════════════════════════════════════════════════════════════════
import { uiIron } from '../../render/ui-skin.js';
import { bagOf, bankOf, depotOf, shopOf, bagExpandOf, goldOf, rulesOf } from '../../session/item-sections.js';
import { moveStorageMany } from '../../session/storage-intents.js';
import { STORE_SEEN_MAX } from '../../session/residue.js';
import { huntOf } from '../../session/hunt-sections.js';
import { sharedView, setSharedView } from '../../session/shared-view.js';
import { rows, text, cls, attr, prop, element } from '../../render/paint.js';
import { whole, gold } from '../../render/format.js';
import { glyphSvg } from '../launcher.js';
import { itemName, itemNameFor } from '../widgets/bits.js';
import { nameWithTraits } from '../piece-words.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { BAG_SORTS, view } from '../bag-model.js';
import { kindPickHtml, kindRowHtml, patchKinds, catShown, kindsHeld } from './kind-row.js';
import { raresShown, rareHtml, patchRare, moveRare } from './storage-rares.js';
import { storePrefsOf, markStored, materialsToStore, queuePress, nextBatch, storeAwayWords } from '../storage-model.js';
import { runIntent, paysFirst, payWord } from '../intent-words.js';
import { holdAsks } from '../armed-ask.js';
import { pocketHtml, patchCount, patchNeed } from './inventory/pockets.js';
import { showTip, hideTip } from './item-tip.js';
import { demandOpened, askDemand, demandOf } from '../market-demand.js';
import { openFloatMenu, closeFloatMenu } from './float-menu.js';
import { amountHtml, amountOf, stepAmount } from '../widgets/amount.js';
import { dispatchBlock, runDispatch } from '../loot-dispatch.js';
import { t } from '../../render/player-text.js';
import { heroGroundOf } from '../widgets/first-target.js';
import { MOBILE_QUERY } from '../../render/mobile-query.js';
import { keylessOn } from '../key-words.js';
import { moreHtml } from '../more.js';

const SCRATCH = new WeakMap();
const scratchOf = (cs) => { let s = SCRATCH.get(cs); if (!s) { s = holdAsks('storage', { query: '', pending: false, msg: '', press: null, pressed: false, queue: [] }); SCRATCH.set(cs, s); } return s; };
const LONG_PRESS_MS = 500;

/* ...its view the newest pick of any hero (shared-view.js), the rest this hero's own */
const residueOf = (cs) => Object.assign({}, cs && cs.record && cs.record.residue, { storeView: sharedView(cs, 'storeView') });
/* The bag's own "new" marks (the Inventory writes them); none yet reads as all seen, as the Inventory does. */
const bagSeenOf = (cs, bag) => residueOf(cs).bagSeen || Object.fromEntries(bag.map((r) => [r.id, [r.qty, 0]]));

/** The skeleton (built once per opening). */
export function renderStorage(ctx) {
  const g = ctx.glyphs;
  /* THE NEW INTERFACE (?ui=iron; owner 2026-12-21: "Storage opens beside the bag, never inside it"): Storage is a small window of its own
     stock, and the bag stands beside it, opened with it (windows.css "IRON · inventory" hides this window's copy of the bag). */
  if (uiIron(ctx.doc) && ctx.wm && typeof ctx.wm.openIds === 'function' && !ctx.wm.openIds().includes('inventory')) {
    const view = ctx.doc.defaultView;
    if (view) view.setTimeout(() => { if (!ctx.wm.openIds().includes('inventory')) ctx.wm.open('inventory'); }, 0);
  }
  demandOpened(ctx.character, 'storage');
  return '<div class="hw-store">'
    + '<div class="hw-find"><span class="hw-search">' + glyphSvg(g, 'uiSearch') + '<input type="search" class="hh-num hw-q" data-hs-act="search" placeholder="' + t('bag.store_search') + '" aria-label="' + t('bag.store_search') + '" autocomplete="off"></span>' + kindPickHtml('cat')
    + '<label class="hw-sort"><span>' + t('controls.sort') + '</span><select class="hh-select" data-hs-act="sort">' + BAG_SORTS.map(([id, l]) => '<option value="' + id + '">' + esc(l) + '</option>').join('') + '</select></label></div>'
    + kindRowHtml('cat')
    + '<p class="hs-note hw-store-note"></p>'
    /* the two containers: their heads on one line, their wells on the next (windows.css lays them out; a phone stacks them, the bag first).
       Each well's first class is its own: window-fit.js reads boxes of one tag and first class side by side as rows, and on a phone's sheet
       pushed the whole bag below the fold as one "row" instead of ending on a row of pockets */
    + '<h3 class="hw-ledger-head is-on hw-store-bankhead">' + t('bag.store_in_storage') + ' <small class="hw-store-n" data-n="bank"></small></h3>'
    + '<h3 class="hw-ledger-head is-on hw-store-baghead">' + t('bag.store_in_bag') + ' <small class="hw-store-n" data-n="bag"></small></h3>'
    + '<div class="hw-store-bank hw-store-well" data-well="bank"><p class="hh-empty hw-store-none" data-none="bank"></p><ul class="hw-pockets" data-side="bank" role="listbox" aria-label="' + t('bag.store_in_storage') + '"></ul></div>'
    + '<div class="hw-store-bag hw-store-well" data-well="bag"><p class="hh-empty hw-store-none" data-none="bag"></p><ul class="hw-pockets" data-side="bag" role="listbox" aria-label="' + t('bag.store_in_bag') + '"></ul></div>'
    + '<div class="hw-tools hw-store-do"><button type="button" class="hh-tool" data-hs-act="dispatch">' + t('controls.dispatch_loot') + '</button>'
    + '<button type="button" class="hh-tool" data-hs-act="deposit-materials"></button><p class="hw-why"></p><p class="hw-why hw-store-mats-why"></p></div>'
    /* DETAILS (../more.js): how a press moves a stack and what it moves (a thumb has no Shift), what a loot plan is, and how each container grows.
       Expand is the bag's next rung, at the server's price (hr_bag_expand_view); one unlock_buy naming the offer and the gold shown (another price refuses). */
    + moreHtml('<p class="hs-note hw-store-help"></p>'
      + '<label class="hw-sort hw-store-press"><span>' + t('bag.store_press') + '</span><select class="hh-select" data-hs-act="press-moves" aria-label="' + t('bag.store_press') + '">'
      + '<option value="one">' + t('bag.store_press_one') + '</option><option value="all">' + t('bag.store_press_all') + '</option></select></label>'
      + '<p class="hs-note hw-store-plan-what"></p><button type="button" class="hh-tool is-link" data-hs-act="plan-where" hidden>' + t('bag.store_plan_open') + '</button>'
      + '<p class="hs-note hw-store-room"></p>'
      + '<div class="hw-tools hw-store-grow"><button type="button" class="hh-tool" data-hs-act="expand"></button><p class="hw-why"></p></div>', 'hw-store-more')
    /* The press's answer: "Putting it away…", then the result or the refusal. At the foot, it stands in view however the window is scrolled
       (windows.css, sticky), and its coming moves no stack from under the hand. Above the grids, a bag scrolled into reach left it out of sight, and a
       press read as nothing at all (Andy 10-26, a refused 12k-arrow press; 11-02, 14 presses in 25 s). */
    + '<p class="hh-intent-msg" role="status" aria-live="polite"></p></div>';
}

/* The one sentence the bag's Deposit says too (storage-model.js storeAwayWords): on a hunt STORE_AWAY, at the yard STORE_TRAINING. */
const STORE_AWAY = t('bag.storage_away');
const STORE_TRAINING = t('training.busy_storage');

/* SAY WHY: a press on a stack with the hero out hunting moves nothing, and the note that says so has scrolled away by the time the bag is in reach. */
function sayAway(cs, sc, repaint) {
  const h = huntOf(cs);
  if (h && !h.ended && !sc.pending) { sc.msg = storeAwayWords(cs); repaint(); }
}

/* Why Expand is off, in words, or '' when it can be pressed. Every number is the server's: the cap, the offer, the price and the purse. */
export function expandBlock(grow, purse) {
  if (!grow) return t('bag.store_grow_reading');
  if (!grow.next) return t('bag.store_grow_top');
  if (purse === null) return t('bag.store_gold_reading');
  return purse < grow.next.gold ? t('bag.store_grow_short', { gold: gold(grow.next.gold - purse) }) : '';
}

/**
 * THE ROOM A CONTAINER HAS LEFT, DRAWN (UI audit 2026-11-18 #4, as the Inventory's bag draws it: inventory/grid.js freeSpaces): on a desktop,
 * a whole container with nothing filtered out shows each stack it can still take as an empty pocket after its stacks. Storage: the account's
 * cap less its stacks and the ones kept free for market listings (the server's depot); the bag: its cap less its stacks (hr_bag_expand_view).
 * Never under a category or a search, never on a phone's sheet (it scrolls as one), never before the server has said. Pure.
 * @param {{cat: string, query: string}} o  the view's filter
 * @param {boolean} phone
 * @param {number} stacks  the container's stacks now
 * @param {{cap?: number, used?: number, reserved?: number}|null} room  the server's depot (storage) or bag size (bag)
 */
function freeRoom(o, phone, stacks, room) {
  if (phone || !room || o.cat !== 'all' || o.query || !Number.isSafeInteger(room.cap)) return 0;
  const used = Number.isSafeInteger(room.used) ? room.used : stacks;
  return Math.max(0, room.cap - used - (Number.isSafeInteger(room.reserved) ? room.reserved : 0));
}

function patchSide(root, ctx, side, list, shown, off, depot, grow, spaces, rares) {
  rows(root.querySelector('.hw-pockets[data-side="' + side + '"]'), shown.concat(rares.map((p) => ({ rare: p })), Array.from({ length: spaces }, (_, i) => ({ space: i }))), {
    key: (r) => (r.rare ? ' rare:' + r.rare.id : r.space === undefined ? r.id : ' space:' + r.space),
    build: (r) => element(ctx.doc, r.rare ? rareHtml(ctx, r.rare, side) : r.space === undefined ? pocketHtml(r.id, ctx.glyphs, side === 'bank' ? 'withdraw' : 'deposit') : '<li class="hw-pocket is-space" aria-hidden="true"></li>'),
    patch: (li, r) => {
      if (r.space !== undefined) return;
      if (r.rare) { patchRare(li, r.rare, side, scratchOf(ctx.character).pending); return; }
      patchCount(li, r.qty);
      attr(li, 'aria-label', t(side === 'bank' ? 'bag.store_aria_take' : 'bag.store_aria_put', { item: nameWithTraits(r.id) + (r.qty > 1 ? ', ' + whole(r.qty) : '') + patchNeed(li, ctx.character, r.id) }));
      attr(li, 'aria-disabled', String(off));
      attr(li, 'draggable', 'false');
    },
  });
  /* The storage's space is the ACCOUNT's (the server's used / cap); the bag counts its own stacks. */
  text(root.querySelector('[data-n="' + side + '"]'), side === 'bank' && depot ? t('town.of_stacks', { used: whole(depot.used), cap: whole(depot.cap) })
    : grow ? t('bag.store_bag_of', { n: whole(list.length), cap: whole(grow.cap) }) : t('town.stacks', { count: list.length, list: whole(list.length) }));
  const none = root.querySelector('[data-none="' + side + '"]');
  /* a container drawn with its free room reads as empty by itself: the words stand only where no pocket does */
  cls(none, 'is-on', !shown.length && !spaces && !rares.length);
  text(none, list.length ? t('bag.store_no_match') : side === 'bank' ? t('bag.store_empty') : t('bag.store_bag_empty'));
}

/* THE TWO WELLS END TOGETHER, ON A WHOLE ROW (UI audit 2026-11-18 #4): side by side they share the window's height, and each scroll box ends at
   the top of the first row of pockets its foot would cut, both at the shorter of the two, so the containers stand the same height with every
   pocket in view whole. Measured with both wells at their top only (a well the player scrolled keeps its height, nothing jumps under the hand),
   on every patch and when the window's box changes. A phone's sheet scrolls as one and is left alone. Layout reads, then style writes. */
function snapWells(root, phone) {
  /* the new interface (?ui=iron) draws one well, Storage's own (the bag stands beside it in its own window), in a cut iron border: a hidden
     well is not measured, and the well's bottom border is added below the cut (a scroll box clips at its padding edge), so the box's visible floor
     is the cut and the last row it keeps shows whole */
  const iron = uiIron(root.ownerDocument);
  const wells = Array.from(root.querySelectorAll('.hw-store-well')).filter((w) => !iron || w.getClientRects().length);
  if (wells.some((w) => w.scrollTop > 0)) return;
  for (const w of wells) if (w.style.maxHeight) w.style.maxHeight = '';
  if (phone || wells.length < (iron ? 1 : 2)) return;
  /* THE IRON WELL FILLS ITS WINDOW (build-thread gate 08:59: at 1366 it kept 2 rows in a window 39 px short of its cap): the well is folded
     shut to read what the window holds without it, so its floor is wherever the window's cap lets it reach, and it keeps every row whole above it */
  const frame = iron ? root.closest('.hs-win') : null;
  const cap = frame ? parseFloat(frame.style.maxHeight) || parseFloat(root.ownerDocument.defaultView.getComputedStyle(frame).maxHeight) : NaN;
  const shut = Number.isFinite(cap) ? wells.map((w) => { w.style.maxHeight = '0px'; return w.offsetHeight; }) : null;
  const grow = shut ? Math.max(0, Math.floor(cap - frame.offsetHeight)) : 0;
  let end = Infinity;
  wells.forEach((w, i) => {
    if (!shut && w.scrollHeight <= w.clientHeight + 1) return;
    const cs = iron ? root.ownerDocument.defaultView.getComputedStyle(w) : null;
    const px = (k) => (cs ? parseFloat(cs[k]) || 0 : 0);
    const top = w.getBoundingClientRect().top;
    const foot = shut ? top + shut[i] + grow - px('borderBottomWidth') : top + w.clientTop + w.clientHeight;
    let cut = Infinity;
    for (const li of w.querySelectorAll('.hw-pocket')) {
      const q = li.getBoundingClientRect();
      if (q.height > 0 && q.bottom > foot + 0.5) cut = Math.min(cut, q.top);
    }
    if (!Number.isFinite(cut)) { if (!shut) cut = foot; else return; }   // every row fits under the cap: the well takes its own height
    /* the box's height to the cut and its own foot, less what max-height leaves out on a content-box well */
    const edge = cs && cs.boxSizing === 'content-box' ? px('paddingTop') + px('borderTopWidth') + px('paddingBottom') + px('borderBottomWidth') : 0;
    end = Math.min(end, Math.floor(cut - top + px('borderBottomWidth') - edge));
  });
  if (shut) for (const w of wells) w.style.maxHeight = '';
  if (Number.isFinite(end)) for (const w of wells) w.style.maxHeight = end + 'px';
}

const WATCHED = new WeakSet();
/* Snap now, and again one frame after the window's box or the World changes (the shell caps a docked window after the first patch). */
function fitWells(root) {
  const view = root.ownerDocument.defaultView;
  if (!view) return;
  const fit = () => snapWells(root, view.matchMedia(MOBILE_QUERY).matches);
  fit();
  const frame = root.closest('.hs-win');
  if (WATCHED.has(root) || !frame || !view.ResizeObserver) return;
  WATCHED.add(root);
  const ro = new view.ResizeObserver(() => view.requestAnimationFrame(() => { if (root.isConnected) fit(); else ro.disconnect(); }));   // one call a frame, whatever it watches
  ro.observe(frame);
  if (frame.parentElement) ro.observe(frame.parentElement);
}

renderStorage.patch = function patchStorage(body, ctx) {
  const cs = ctx.character;
  const sc = scratchOf(cs);
  const root = body.querySelector('.hw-store');
  const bank = bankOf(cs), bag = bagOf(cs);
  /* what other players want of what it shows: one read an opening (market-demand.js) */
  if (bank && bag) askDemand(cs, 'storage', bank.concat(bag).map((r) => r.id), []);
  const h = huntOf(cs);
  const away = !!(h && !h.ended);
  /* a press while another is out is queued, never dropped: the stacks stay pressable then (the window is is-pending) */
  const off = away || !bank || !bag;
  const prefs = storePrefsOf(residueOf(cs)), all = prefs.press === 'all';
  /* "Recently added": mark the stacks in storage now; one residue put only when a mark changed. */
  const marks = bank ? markStored(residueOf(cs).storeSeen || null, bank, STORE_SEEN_MAX) : null;
  if (marks) queueMicrotask(() => cs.setResidue('storeSeen', marks));
  /* a held-only kind (Junk, bag-model.js HELD_ONLY_CATS) is offered while either well holds some; a remembered pick of it with none reads All */
  const both = (bank || []).concat(bag || []);
  const o = { cat: catShown(prefs.cat, both), query: sc.query, sort: prefs.sort, bids: (shopOf(cs) || {}).bids };
  const input = root.querySelector('.hw-q');
  if (ctx.doc.activeElement !== input) prop(input, 'value', sc.query);
  prop(root.querySelector('[data-hs-act="sort"]'), 'value', prefs.sort);
  prop(root.querySelector('[data-hs-act="press-moves"]'), 'value', prefs.press);
  patchKinds(root, o.cat, kindsHeld(both));
  text(root.querySelector('.hw-store-note'), away ? storeAwayWords(cs) + (raresShown(cs, 'bank', { cat: 'all' }).length ? ' ' + t('bag.store_rares_now') : '')
    : !bank ? t('bag.store_reading') : '');
  text(root.querySelector('.hw-store-help'), (keylessOn(ctx) ? t(all ? 'bag.store_help_touch_all' : 'bag.store_help_touch') : t(all ? 'bag.store_help_mouse_all' : 'bag.store_help_mouse')));
  const depot = depotOf(cs);
  const phone = !!(ctx.isPhone && ctx.isPhone());
  patchSide(root, ctx, 'bank', bank || [], view(bank || [], Object.assign({ seen: marks || residueOf(cs).storeSeen || {} }, o)), off, depot, null,
    bank ? freeRoom(o, phone, bank.length, depot) : 0, raresShown(cs, 'bank', o));
  /* "73 of 100 stacks. 2 more are kept free for your market listings." (a listing's return always has its place) */
  const kept = depot && depot.reserved ? t('bag.store_kept', { count: depot.reserved }) + '. ' : '';
  text(root.querySelector('.hw-store-room'), !depot ? '' : kept + (depot.next
    ? t('bag.store_more_room', { name: depot.next.name, n: whole(depot.next.stacks) })
    : t('bag.store_all_built')));
  const grow = bagExpandOf(cs);
  patchSide(root, ctx, 'bag', bag || [], view(bag || [], Object.assign({ seen: bagSeenOf(cs, bag || []) }, o)), off, null, grow,
    bag && grow ? freeRoom(o, phone, bag.length, { cap: grow.cap }) : 0, raresShown(cs, 'bag', o));
  const gWhy = expandBlock(grow, goldOf(cs));
  const gb = root.querySelector('[data-hs-act="expand"]');
  text(gb, grow && grow.next ? payWord(sc, 'expand', grow.next.gold, t('bag.store_expand_at', { n: whole(grow.next.adds), gold: gold(grow.next.gold) })) : t('controls.expand'));
  /* a full bag's next step is Expand, so Details opens on it, once (the end card's Expand bag lands here) */
  const more = root.querySelector('.hw-store-more');
  if (bag && grow && grow.next && bag.length >= grow.cap && !more.hasAttribute('data-full')) { attr(more, 'data-full', ''); more.open = true; }
  prop(gb, 'disabled', sc.pending || !!gWhy);
  attr(gb, 'title', gWhy || t('bag.store_expand_tip', { n: whole(grow.next.adds) }));
  text(root.querySelector('.hw-store-grow .hw-why'), gWhy);
  /* Dispatch loot: off with the server-sections' reason; a hunt's reason is the note above, any other is said here. */
  const dWhy = dispatchBlock(cs);
  const db = root.querySelector('[data-hs-act="dispatch"]');
  prop(db, 'disabled', sc.pending || !!dWhy);
  attr(db, 'title', dWhy || t('bag.store_dispatch_tip'));
  /* no plan set: what a plan is and where one is set, and the press that goes there */
  const unplanned = !away && dWhy === t('shop.dispatch_none_set');
  /* no plan yet: no dead press; Details says what a plan is */
  prop(db, 'hidden', unplanned);
  text(root.querySelector('.hw-store-do .hw-why'), away || unplanned ? '' : dWhy);
  text(root.querySelector('.hw-store-plan-what'), unplanned ? t('bag.store_plan_what') : '');
  prop(root.querySelector('[data-hs-act="plan-where"]'), 'hidden', !unplanned);
  /* Deposit all materials: the bag's Material stacks that fit, counted on the press, and no press with none; what does not fit is said under it.
     Off only while a press is out, a hunt runs or Storage is loading: the note above says those. */
  const mats = materialsOf(cs);
  const mb = root.querySelector('[data-hs-act="deposit-materials"]');
  text(mb, t('bag.store_mats_n', { n: whole(mats.ids.length) }));
  prop(mb, 'hidden', !mats.ids.length);
  prop(mb, 'disabled', sc.pending || off);
  attr(mb, 'title', t('bag.store_mats_tip'));
  text(root.querySelector('.hw-store-mats-why'), away || !mats.left ? '' : t('bag.store_mats_left', { count: mats.left }));
  cls(root, 'is-pending', sc.pending);
  cls(root, 'is-off', off);
  if (!away && (sc.msg === STORE_AWAY || sc.msg === STORE_TRAINING)) sc.msg = '';   // back in town, it no longer holds
  text(root.querySelector('.hh-intent-msg'), sc.msg);
  fitWells(root);
};

renderStorage.events = Object.freeze(['input', 'mouseover', 'mouseout', 'contextmenu', 'pointerdown', 'pointerup', 'pointercancel']);

/* The chip, the sort or what a press moves, remembered (residue `storeView`, display only). */
function setPref(cs, key, value) {
  const p = storePrefsOf(residueOf(cs));
  p[key] = value;
  setSharedView(cs, 'storeView', p);
}

/* What Deposit all materials names now (storage-model.js materialsToStore over the server's bag, Storage, room and locks). */
const materialsOf = (cs) => materialsToStore(bagOf(cs) || [], bankOf(cs), depotOf(cs), (rulesOf(cs) || {}).locked || null);

/* ONE hr_bank_move_many naming whole stacks (the server's counts, all or nothing); both grids change only from the re-read envelope. */
function moveMany(account, cs, sc, repaint, ids, dir) {
  return runIntent(sc, repaint, () => moveStorageMany(account, cs, ids, dir), dir === 'withdraw' ? t('bag.store_taking') : t('bag.putting_away'),
    (r) => t(dir === 'withdraw' ? 'bag.store_took_stacks' : 'bag.put_away', { count: r.count }), cs);
}

/* A press: queued (merged with a queued press on the same stack), then the queue is sent in turn. While one is out the line says how many wait. */
function press(account, cs, sc, repaint, p) {
  sc.queue = queuePress(sc.queue, p);
  if (sc.pending) { sc.msg = t('bag.store_queued', { count: sc.queue.length }); repaint(); return; }
  pump(account, cs, sc, repaint);
}

/* SEND THE QUEUE, ONE ASK AT A TIME: every whole-stack press of a direction together (ONE hr_bank_move_many), a counted press alone (ONE hr_bank_move)
   at its count, never more than the server's last stack (a stack gone since is passed by). A refusal stops it: its words stand, the rest is dropped. */
async function pump(account, cs, sc, repaint) {
  while (!sc.pending && sc.queue.length) {
    const { take, rest } = nextBatch(sc.queue);
    sc.queue = rest;
    const rows = (take[0].dir === 'withdraw' ? bankOf(cs) : bagOf(cs)) || [];
    const live = take.map((p) => ({ p, row: rows.find((r) => r.id === p.id) })).filter((x) => x.row);
    if (!live.length) continue;
    /* no account to ask in bulk with: the head goes alone, the rest wait their turn (never dropped) */
    if (live.length > 1 && !account) sc.queue = live.slice(1).map((x) => x.p).concat(sc.queue);
    const r = live.length > 1 && account ? await moveMany(account, cs, sc, repaint, live.map((x) => x.p.id), take[0].dir)
      : await move(cs, sc, repaint, live[0].p.id, live[0].p.qty === 'all' ? live[0].row.qty : Math.min(live[0].p.qty, live[0].row.qty), live[0].p.dir);
    if (!r || !r.ok) { sc.queue = []; return; }
  }
}

/* ONE hr_bank_move naming exactly `qty`; both grids change only from the re-read envelope. */
function move(cs, sc, repaint, id, qty, dir) {
  return runIntent(sc, repaint, () => cs.moveStorage(id, qty, dir), dir === 'withdraw' ? t('bag.store_taking') : t('bag.store_putting'),
    () => t(dir === 'withdraw' ? 'bag.store_took' : 'bag.store_put', { n: whole(qty), item: itemNameFor(id, qty) }));
}

/* ONE unlock_buy naming the server's offer id; the cap and the next price change only from the answer's envelope. */
function expand(cs, sc, repaint) {
  const grow = bagExpandOf(cs);
  if (!grow || !grow.next || expandBlock(grow, goldOf(cs))) return;
  const offer = grow.next.offer, shown = grow.next.gold;
  /* gold for a thing kept asks once at its price (QA pass 16 sweep: the Key Ring's and this rung's went on one press) */
  if (paysFirst(sc, cs, 'expand', shown)) { repaint(); return; }
  return runIntent(sc, repaint, () => cs.edgeIntent('unlock_buy', { offer, shown }),
    t('bag.store_expanding'), () => { const g = bagExpandOf(cs); return g ? t('bag.store_expanded', { n: whole(g.cap) }) : t('bag.store_expanded_plain'); }, cs);
}

/* "How many?" beside the stack: Deposit X / Withdraw X, up to the stack the server last sent. */
function askAmount(ctx, body, cs, sc, repaint, row, dir, at) {
  hideTip(ctx.doc);
  const verb = dir === 'withdraw' ? t('controls.withdraw') : t('controls.deposit');
  openFloatMenu(ctx.doc, amountHtml({ title: t('bag.store_how_many', { verb, item: itemName(row.id) }), verb, max: row.qty, value: row.qty, act: 'amt-go' }), at, {
    label: t('bag.store_how_many_label', { verb }),
    onAct: (action) => {
      const menu = ctx.doc.querySelector('.hw-menu');
      if (stepAmount(menu, action) || action !== 'amt-go') return;
      const n = amountOf(menu);
      closeFloatMenu(ctx.doc);
      press(ctx.account, cs, sc, repaint, { id: row.id, dir, qty: n });
    },
    onClose: () => {},
    alive: () => body.isConnected,
  });
}

renderStorage.act = function actStorage(ctx, body, action, ev, el) {
  const cs = ctx.character;
  const sc = scratchOf(cs);
  const repaint = () => renderStorage.patch(body, ctx);
  if (action === 'search' && ev.type === 'input') { sc.query = el.value.slice(0, 40); repaint(); return false; }
  if (action === 'sort' && ev.type === 'change') { setPref(cs, 'sort', el.value); repaint(); return false; }
  if (action === 'press-moves' && ev.type === 'change') { setPref(cs, 'press', el.value); repaint(); return false; }
  if (action === 'cat-pick' && ev.type === 'change') { setPref(cs, 'cat', el.value); repaint(); return false; }
  if (action === 'cat' && ev.type === 'click') { setPref(cs, 'cat', el.getAttribute('data-cat')); repaint(); return true; }
  /* a stack pressed while one of these is out waits in the queue: sent once its answer is in */
  const then = (p) => Promise.resolve(p).then(() => pump(ctx.account, cs, sc, repaint));
  if (action === 'plan-where') { if (ev.type === 'click') ctx.show('inventory'); return ev.type === 'click'; }
  if (action === 'expand') { if (ev.type === 'click' && !sc.pending && !el.disabled) then(expand(cs, sc, repaint)); return ev.type === 'click'; }
  if (action === 'dispatch') { if (ev.type === 'click' && !sc.pending && !el.disabled) then(runDispatch(ctx.account, cs, sc, repaint)); return ev.type === 'click'; }
  if (action === 'deposit-materials') {
    const ids = materialsOf(cs).ids;
    if (ev.type === 'click' && !sc.pending && !el.disabled && ids.length && ctx.account) then(moveMany(ctx.account, cs, sc, repaint, ids, 'deposit'));
    return ev.type === 'click';
  }
  if (action === 'rare-withdraw' || action === 'rare-deposit') {
    return ev.type === 'click' && moveRare(ctx, sc, repaint, el.getAttribute('data-piece'), action === 'rare-withdraw' ? 'bank' : 'bag');
  }
  if (action !== 'withdraw' && action !== 'deposit') return false;
  const id = el.getAttribute('data-item');
  const type = ev.type;
  if (type === 'mouseover') { showTip(ctx.doc, el, id, { ground: heroGroundOf(cs), want: demandOf(cs, id) }); return false; }
  if (type === 'mouseout') { if (!el.contains(ev.relatedTarget)) hideTip(ctx.doc); return false; }
  if (type === 'pointerup' || type === 'pointercancel') { clearTimeout(sc.press); return false; }
  const off = el.getAttribute('aria-disabled') === 'true';
  const row = ((action === 'withdraw' ? bankOf(cs) : bagOf(cs)) || []).find((r) => r.id === id);
  if (type === 'pointerdown') {
    if (!ev.pointerType || ev.pointerType === 'mouse' || off || !row) return false;
    sc.pressed = false;
    clearTimeout(sc.press);
    sc.press = setTimeout(() => { sc.pressed = true; const r = el.getBoundingClientRect(); askAmount(ctx, body, cs, sc, repaint, row, action, { x: r.left, y: r.bottom }); }, LONG_PRESS_MS);
    return false;
  }
  if (type === 'contextmenu') {
    ev.preventDefault();
    if (!off && row) askAmount(ctx, body, cs, sc, repaint, row, action, { x: ev.clientX, y: ev.clientY });
    else sayAway(cs, sc, repaint);
    return true;
  }
  if (type !== 'click') return false;
  if (sc.pressed) { sc.pressed = false; return true; }
  if (off || !row) { sayAway(cs, sc, repaint); return true; }
  hideTip(ctx.doc);
  press(ctx.account, cs, sc, repaint, { id, dir: action, qty: ev.shiftKey || storePrefsOf(residueOf(cs)).press === 'all' ? 'all' : 1 });
  return true;
};
