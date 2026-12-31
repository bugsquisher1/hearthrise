// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/inventory/grid.js — THE INVENTORY'S ITEM SIDE: SEARCH, GRID, TOOLS.
//
// The right-hand half of the Inventory (index.js): a real slot grid, one sunk
// pocket per stack (pockets.js: the 32 px icon at ×1, the count, rarity, the
// "new", lock and bar-key marks). Above it, across the window: the Bag and
// This hunt tabs, the search (the ONLY item search in the game, with the
// Storage window's: it also lists where else the item is, elsewhere.js), the
// sort and the category row (remembered, residue `bagView`). Below it: the
// picked stack's line with its ONE primary action, the bulk tools (sell the
// selection, sell a whole category, Dispatch loot) and the sale's confirmation
// with the total. This hunt lists what the running hunt picked up with each
// item's loot plan (Keep / Deposit / Sell, run by Dispatch loot
// in town) or its pickup filter (Don't pick up, the only rule a pickup applies;
// loot-dispatch.js, Tyler 2026-10-25).
//
// Every count is the envelope's `inventory`, replaced, never merged; every
// action is ONE intent with the controls off until the server answers
// (actions.js). Patched in place (src/render/paint.js).
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/salvage.js';
import { BAG_CATS, BAG_SORTS, isNew, bagValue, lootToSell, upgradeNeeds, saleMoved, view as bagView, kindOf } from '../../bag-model.js';
import { homeOf, chestsOf } from '../../../session/home-sections.js';
import { usePlaces, wherePlaces } from '../../item-lore.js';
import { patchParts, placeLink } from '../../goto.js';
import { barIndexOf, barKeyLabel } from '../../bar-assign.js';
import { rows, text, cls, attr, prop, element } from '../../../render/paint.js';
import { whole, gold } from '../../../render/format.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { glyphSvg } from '../../launcher.js';
import { itemIconHtml, itemName } from '../../widgets/bits.js';
import { primaryOf, confirmWords, sellCatIds, huntLoot, eatBlock, sameAsWorn } from './state.js';
import { lootChoices, choicesFor, planBlock, dispatchBlock } from '../../loot-dispatch.js';
import { pocketHtml, patchCount, patchNeed } from './pockets.js';
import { nameWithTraits, traitWords } from '../../piece-words.js';
import { MOBILE_QUERY } from '../../../render/mobile-query.js';
import { elsewhereHtml, patchElsewhere } from './elsewhere.js';
import { kindPickHtml, kindRowHtml, patchKinds, kindsHeld } from '../kind-row.js';
import { ringTabHtml, ringPaneHtml, patchRing } from './key-ring.js';
import { buryLine, jobLinkOf, namedBlock, cookTarget } from './bury.js';
import { gotoKey } from '../../goto.js';
import { upgradeLineHtml, patchUpgradeLine } from '../../widgets/upgrade-line.js';
import { wearBlock, withNeed } from '../../gear-gate.js';
import { whyLine } from '../../widgets/why-line.js';
import { storeOffWhy } from '../../storage-model.js';
import { huntOf } from '../../../session/hunt-sections.js';
import { piecesOf, freePiecesOf } from '../../../session/piece-sections.js';
import { t } from '../../../render/player-text.js';
import { ironOn, tw } from './iron-words.js';
import { selectedIds, selectionWords, lockLabel } from './selection.js';
import { allLocked, pickedRares, planStands, salvagePlan } from './rare-picks.js';
import { forWords } from '../../salvage-words.js';
import { planCopyHtml, patchPlanCopy } from './plan-copy.js';
import { cacheLineHtml } from './slot-doors.js';
import { moldSquaresHtml, moldPanelHtml, patchMolds } from './mold-door.js';
import { scrollPressHtml, scrollPanelHtml, patchScrolls } from './scroll-door.js';
import { outHunting } from '../../training-words.js';

/* The This hunt row's choices: the three plans, then the pickup filter (loot-dispatch.js). */
const optionsOf = (group) => lootChoices().filter((c) => !group || c[2] === group).map(([v, w]) => '<option value="' + v + '">' + esc(w) + '</option>').join('');
const RULE_OPTIONS = ironOn() ? optionsOf('') : '<optgroup label="Loot plan">' + optionsOf('plan') + '</optgroup><optgroup label="On pickup">' + optionsOf('pickup') + '</optgroup>';
/* The keys actions.js and selection.js read are listed behind the window's ? (src/data/shell-windows.js helpKeys, the bag.key_* rows). */

/** The toolbar across the window (tabs, search, sort, categories). */
/** The Sell-a-category press: "Sell all junk"; on the All tab plain "Sell all" (QA pass 6: it read "Sell all all"). Pure. */
export function sellCatWords(cat) {
  const label = (BAG_CATS.find(([id]) => id === cat) || [])[1] || '';
  return cat === 'all' || !label ? t('controls.sell_all') : t('controls.sell_all_cat', { category: label.toLowerCase() });
}

export function toolbarHtml(g) {
  return '<div class="hw-inv-head"><div class="hw-tabs" role="tablist">'
    + '<button type="button" role="tab" class="hw-tab" data-hs-act="tab" data-tab="bag" aria-selected="true">' + t('satchel.bag') + '</button>'
    + '<button type="button" role="tab" class="hw-tab" data-hs-act="tab" data-tab="hunt" aria-selected="false">' + t('satchel.this_hunt') + '</button>' + ringTabHtml() + '</div>'
    + '<div class="hw-find"><span class="hw-search">' + glyphSvg(g, 'uiSearch') + '<input type="search" class="hh-num hw-q" data-hs-act="search" placeholder="' + t('satchel.search_items') + '" aria-label="' + t('satchel.search_items') + '" autocomplete="off"></span>'
    + kindPickHtml('cat')
    + '<label class="hw-sort"><span>' + t('controls.sort') + '</span><select class="hh-select" data-hs-act="sort">' + BAG_SORTS.map(([id, l]) => '<option value="' + id + '">' + esc(l) + '</option>').join('') + '</select></label></div></div>'
    + kindRowHtml('cat');
}

/** The grid column: the bag pane's pockets and the hunt pane's loot list. */
export function gridHtml() {
  return '<section class="hw-pane" data-pane="bag">' + scrollPressHtml() + moldSquaresHtml() + scrollPanelHtml() + moldPanelHtml()
    + '<ul class="hw-pockets" role="listbox" aria-label="' + t('satchel.bag') + '" aria-multiselectable="true"></ul>'
    + '<p class="hh-empty hw-none"></p>' + elsewhereHtml() + '</section>'
    + huntPaneHtml() + ringPaneHtml();
}
/** This hunt's pane: what the hunt picked up, each with its loot plan. */
export const huntPaneHtml = () => '<section class="hw-pane" data-pane="hunt">'
  + '<p class="hw-cap"><span class="hw-loot-sum"></span></p>'
  + '<ul class="hw-loot"></ul><p class="hh-empty hw-loot-none">' + t('satchel.nothing_picked_up_yet') + '</p>'
  + '<p class="hw-loot-note"></p></section>';

/** The picked stack's line, under the bag (the new interface has its own: iron-item.js). */
function pickHtml(g) {
  return '<div class="hw-pick"><span class="hw-pick-ico"></span><span class="hw-pick-name"><b></b><small></small></span>'
    + '<button type="button" class="hw-primary" data-hs-act="primary"></button>'
    + '<button type="button" class="hh-tool hw-more" data-hs-act="more" aria-label="' + t('satchel.more_for_this_item') + '">' + glyphSvg(g, 'uiPlus') + '</button>'
    /* why its press is off stands IN the picked line, so it pins with it on a phone (QA pass 16, 844x390: Equip greyed mid-hunt, its reason under the fold) */
    + '<p class="hw-why hw-pick-why" role="status" aria-live="polite"></p></div><p class="hw-pick-ways"></p>';
}

/** Under both columns: the picked stack's line, the bulk tools and their confirmation. */
/** The bag's two bulk presses, Select Outgrown and the category's Sell All (patchTools). */
export const bagToolsHtml = () => '<div class="hw-tools"><button type="button" class="hh-tool" data-hs-act="select-outgrown"></button>'
  + '<button type="button" class="hh-tool" data-hs-act="sell-cat"></button></div>';

export function toolsHtml(g) {
  return pickHtml(g)
    + cacheLineHtml()   /* a picked cache's panel (slot-doors.js) */
    + upgradeLineHtml()
    + bulkHtml()
    /* Dispatch loot and the bag's worth stand in the window's foot (index.js); these two are the bag's other bulk presses */
    + bagToolsHtml()
    + planCopyHtml()   /* plan-copy.js keeps its own class names (why Dispatch is off: the window's foot, index.js) */
    + msgHtml();
}

/* the window's own line: the last press's answer */
const msgHtml = () => '<p class="hh-intent-msg" role="status" aria-live="polite"></p>';

/** The selection line ("3 selected · value 120 gp", selection.js) with its bulk tools (the glossary's words, controls.js); it shows while a selection stands. */
export const selBarHtml = () => '<div class="hw-bulk"><span class="hw-selcount"></span>'
  + '<button type="button" class="hh-tool" data-hs-act="sell-sel">' + tw('controls.sell_selected') + '</button>'
  + '<button type="button" class="hh-tool" data-hs-act="salvage-sel" hidden>' + t('salvage.salvage_picked') + '</button>'
  + '<button type="button" class="hh-tool" data-hs-act="deposit-sel">' + t('controls.deposit') + '</button>'
  + '<button type="button" class="hh-tool" data-hs-act="lock-sel">' + t('controls.lock') + '</button>'
  + '<button type="button" class="hh-tool" data-hs-act="clear-sel">' + t('controls.clear') + '</button></div>';

/** The job at work, the selection's line and the sale's question; `msg`: the window's own line with them, the selection's line in the foot (the new interface, iron.js). */
export function bulkHtml(msg = false) {
  return '<div class="hw-burying" role="status"><span class="hw-burying-q"></span><button type="button" class="hh-tool" data-hs-act="bury-stop">' + t('controls.stop') + '</button></div>'
    + (msg ? '' : selBarHtml())
    /* THE SALE'S CONFIRM STANDS UNDER THE PRESS THAT ASKED IT (QA pass 16: under the plan's copy buttons it opened below the fold at 1280x720): Sell selected
       just above it, Sell all just below */
    + '<div class="hw-confirm" role="alertdialog" aria-label="' + t('satchel.confirm_the_sale') + '"><p class="hw-confirm-q"></p><p class="hw-confirm-note"></p>'
    + '<div class="hw-confirm-do"><button type="button" class="hw-primary" data-hs-act="confirm-yes"></button>'
    + '<button type="button" class="hh-tool" data-hs-act="confirm-no">' + t('controls.cancel') + '</button></div></div>'
    + (msg ? msgHtml() : '');
}

/* "1 more on the way" / "4 being used": a pending part of a count, in words (none since the bench cut: the server's count is the count). */
const aheadWords = (d) => whole(Math.abs(d)) + (d > 0 ? ' ' + t('satchel.more_on_the_way') : ' ' + t('satchel.being_used'));
/** The picked stack's count: what is in hand, then the pending part. A stack being spent counts what is left, the same number as
    its pocket and the work line ("×15 · 14 being used" sat beside a pocket of 1, the panel 2026-11-01). Pure. */
export const pickCountWords = (qty, ahead) => '×' + whole(qty + Math.min(0, ahead)) + (ahead ? ', ' + aheadWords(ahead) : '');

function patchPocket(li, r, st) {
  const locked = !!(st.rules && st.rules.locked.has(r.id));
  const fresh = isNew(st.seen, r.id, r.qty);
  const bi = barIndexOf(st.cs, r.id);
  /* The server's count: a fuel run's spend shows on the next settle (09 4.17: no prediction of town work). */
  patchCount(li, r.qty, false);
  cls(li, 'is-new', fresh);
  cls(li, 'is-locked', locked);
  cls(li, 'is-cur', st.sc.cursor === r.id);
  cls(li, 'is-wearing', !!st.sc.wearing && st.sc.wearing.items.includes(r.id));   // being put on (actions.js wear, Equip upgrades)
  attr(li, 'aria-selected', String(st.sc.sel.has(r.id)));
  text(li.querySelector('.hw-barkey'), bi >= 0 ? barKeyLabel(bi) : '');
  const need = patchNeed(li, st.cs, r.id);
  attr(li, 'aria-label', nameWithTraits(r.id) + (r.qty > 1 ? ', ' + whole(r.qty) : '')
    + (locked ? t('satchel.locked') : '') + (fresh ? t('satchel.new') : '') + need);
  if (fresh) st.sc.shownNew.add(r.id);
}

/** The toolbar's state: the search text (unless typing in it), the sort, the category, the tabs. */
export function patchToolbar(root, st, ctx) {
  const q = root.querySelector('.hw-q');
  if (ctx.doc.activeElement !== q) prop(q, 'value', st.sc.query);
  prop(root.querySelector('[data-hs-act="sort"]'), 'value', st.prefs.sort);
  patchKinds(root, st.prefs.cat, kindsHeld(st.items));
  cls(root.querySelector('.hw-catpick'), 'is-off', st.sc.tab !== 'bag');
  for (const b of root.querySelectorAll('.hw-tab')) attr(b, 'aria-selected', String(b.getAttribute('data-tab') === st.sc.tab));
  for (const p of root.querySelectorAll('.hw-pane')) cls(p, 'is-on', p.getAttribute('data-pane') === st.sc.tab);
  cls(root.querySelector('.hw-cats'), 'is-off', st.sc.tab !== 'bag');
  patchRing(root, st, ctx.doc, ctx.glyphs);
}

/** THE BAG'S FREE SPACES, DRAWN (UI audit 2026-11-18 UI-5: the bag read as three rows of items under a stack of lines): on a desktop, the whole
    bag with nothing filtered out shows each space the server's cap leaves free as an empty pocket after the stacks, so the grid reads as a
    bag with room in it. Never under a category or a search (an empty pocket there would read as "nothing else"), never past the cap, and not
    on a phone's sheet, which scrolls as one. Inert: no item, no press, hidden from a reader. Pure. */
export function freeSpaces(st, phone) {
  const free = Number.isSafeInteger(st.cap) ? st.cap - st.items.length : 0;
  return !phone && st.loaded && st.prefs.cat === 'all' && !st.sc.query && free > 0 ? free : 0;
}

/** The empty grid's line: '' unloaded, Bag empty, No matches; under the Valuables pick with the account's free Rare pieces held (the strip
    under the grid, doll.js patchPieceStrip), it points at them (fast-forward round 3, pass G: "No matches" over the piece). Pure. */
export function noneWords(st) {
  if (!st.loaded) return '';
  if (!st.items.length && !(st.prefs.cat === 'rare' && rarePieces(st))) return t('satchel.bag_empty');
  if (st.prefs.cat === 'rare' && !st.sc.query && rarePieces(st)) return t('bag.rares_below', { n: whole(rarePieces(st)) });
  /* a search keeps its category (the chip and the search narrow together), so one that finds nothing there names where it does find */
  const found = st.sc.query && st.prefs.cat !== 'all' ? /** @type {Set<string>} */ (new Set(bagView(st.items, { query: st.sc.query }).map((r) => kindOf(r.id)))) : null;
  const cats = found ? BAG_CATS.filter(([id]) => found.has(id)).map(([, label]) => label) : [];
  return cats.length ? t('bag.none_found_in', { cats: cats.join(', ') }) : t('satchel.no_matches');
}
const rarePieces = (st) => (piecesOf(st.cs) ? freePiecesOf(st.cs).length : 0);

function patchBagPane(root, st, ctx) {
  const { sc } = st;
  const pane = root.querySelector('[data-pane="bag"]');
  const view = ctx.doc.defaultView;
  const spaces = freeSpaces(st, !!view && view.matchMedia(MOBILE_QUERY).matches);
  rows(pane.querySelector('.hw-pockets'), st.shown.concat(Array.from({ length: spaces }, (_, i) => ({ space: i }))), {
    key: (r) => (r.space === undefined ? r.id : ' space:' + r.space),
    build: (r) => element(ctx.doc, r.space === undefined ? pocketHtml(r.id, ctx.glyphs) : '<li class="hw-pocket is-space" aria-hidden="true"></li>'),
    patch: (li, r) => { if (r.space === undefined) patchPocket(li, r, st); },
  });
  const none = pane.querySelector('.hw-none');
  cls(none, 'is-on', st.loaded && !st.shown.length);
  text(none, noneWords(st));
  patchElsewhere(pane, ctx, sc.query);
}

/** The new interface's cells (?ui=iron, iron.js): `list` of { key, r: a stack } | { key, p: a free Rare } | { key } (an empty socket), each a kit
    socket (render/iron-kit.js .ik-sock). `o`: piece, patchPiece (a Rare's cell), gem (an item's rarity class). */
export function patchBagCells(root, st, ctx, list, o) {
  const pane = root.querySelector('[data-pane="bag"]');
  rows(pane.querySelector('.hw-pockets'), list, {
    key: (c) => c.key,
    build: (c) => {
      if (c.p) return o.piece(c.p);
      const li = element(ctx.doc, c.r ? pocketHtml(c.r.id, ctx.glyphs) : '<li class="hw-pocket is-space is-empty" aria-hidden="true"></li>');
      li.className += ' ik-sock' + (c.r ? o.gem(c.r.id) : '');
      return li;
    },
    patch: (li, c) => { if (c.r) { patchPocket(li, c.r, st); if (o.mark) { const said = o.mark(li, c.r); if (said) attr(li, 'aria-label', li.getAttribute('aria-label') + said); } } else if (c.p) o.patchPiece(li, c.p); },
  });
  patchElsewhere(pane, ctx, st.sc.query);
}

/* ?ui=iron: an answer meant for the Item Details window, once what it was about has left the bag and the window is shut */
const lost = (pick, sc) => pick.classList.contains('iv-item') && !pick.classList.contains('is-on') && (sc.msgAt === 'item' || String(sc.msgAt).startsWith('pick:'));

/* The picked stack's line: what it is, its one press, and why that is off. */
function patchPick(root, pick, st, ctx, cur) {
  const { sc } = st;
  cls(pick, 'is-on', !!cur);
  if (pick.getAttribute('data-item') !== (cur || '')) {
    attr(pick, 'data-item', cur || '');
    pick.querySelector('.hw-pick-ico').innerHTML = cur ? itemIconHtml(ctx.glyphs, cur) : '';
  }
  /* its name (one line, cut short when long), then a named piece's Trait and rank leading the line under it, as a Trait piece's fit row
     says them (a Tower weapon: piece-words.js traitWords) */
  text(pick.querySelector('b'), cur ? itemName(cur) : '');
  const traitLead = cur ? traitWords(cur) : '';
  /* The count every action here spends is the server's. */
  /* a copy of the worn piece says so first (state.js sameAsWorn: its press is Sell, never Equip) */
  const lead = [cur && sameAsWorn(st, cur) ? t('bag.same_as_worn') : '', traitLead].filter(Boolean).join(' · ');
  text(pick.querySelector('small'), cur ? (lead ? lead + ' · ' : '') + withNeed(st.cs, cur, pickCountWords(st.qty.get(cur), 0) + (st.shop && st.shop.bids.has(cur) ? t('satchel.the_shop_pays_each', { bids: gold(st.shop.bids.get(cur)) }) : '')) : '');
  const prim = primaryOf(st, cur);
  const pb = pick.querySelector('[data-hs-act="primary"]');
  text(pb, prim ? prim[1] : '');
  cls(pb, 'is-on', !!prim);
  /* Cook is a link to the job's row in the Work window (bury.js cookTarget): the shell's link press follows it (goto.js) */
  attr(pb, 'data-hs-goto', prim && prim[0] === 'cook' ? gotoKey(cookTarget(cur)) : null);
  const buryWhy = prim && prim[0] === 'hearth' ? namedBlock(st.cs, cur) : '';
  /* Equip the server's sections already refuse (a hunt running, a requirement unmet: gear-gate.js) is off, and says why. */
  const wearWhy = prim && prim[0] === 'equip' ? wearBlock(st.cs, cur) : '';
  /* ...and Eat at full HP (state.js eatBlock: the engine's already_full) */
  const eatWhy = prim && prim[0] === 'eat' ? eatBlock(st.cs, cur) : '';
  prop(pb, 'disabled', sc.pending || !prim || !!wearWhy || !!eatWhy || !!buryWhy);
  attr(pb, 'title', buryWhy || wearWhy || eatWhy || null);
  /* The picked line's words: its last press's answer, else why its action is off. */
  const pickSaid = !!cur && sc.msgAt === 'pick:' + cur && !!sc.msg;
  whyLine(root.querySelector('.hw-pick-why'), !cur ? '' : (pickSaid ? sc.msg : wearWhy || buryWhy || eatWhy), pickSaid);
  /* THE ITEM'S WAYS (Tyler 2026-11-08): what spends it and where to get more, each place a link to its window (src/shell/goto.js) */
  patchParts(root.querySelector('.hw-pick-ways'), cur ? usePlaces(cur).concat(wherePlaces(cur)).flatMap((p, i) => (i ? [', ', placeLink(p)] : [placeLink(p)])) : []);
  prop(pick.querySelector('.hw-more'), 'disabled', sc.pending || !cur);
}

/** The picked stack's line, the bulk tools and the confirmation (under both columns). */
export function patchTools(root, st, ctx) {
  const { sc, prefs } = st;
  const onBag = sc.tab === 'bag';
  const cur = onBag && sc.cursor && st.qty.has(sc.cursor) ? sc.cursor : null;
  const pick = root.querySelector('.hw-pick');
  if (!pick.classList.contains('iv-item')) patchPick(root, pick, st, ctx, cur);   // ?ui=iron: iron-item.js fills it
  patchUpgradeLine(root, st.upgrade, onBag, sc.pending, { choose: ironOn(), msg: sc.msgAt === 'upgrade' ? sc.msg : '' });
  const line = buryLine(st.cs);
  const bl = root.querySelector('.hw-burying');
  /* ?ui=iron: the hero strip says the job and the Work window stops it; a line over the grid for hours was in the way (Tyler 2026-12-22) */
  cls(bl, 'is-on', !!line && !root.querySelector('.iv-page'));
  text(bl.querySelector('.hw-burying-q'), line);
  /* a job's Stop and Collect are its row's: the press is a link there (goto.js), as Cook's is */
  const stop = bl.querySelector('[data-hs-act="bury-stop"]'), jobLink = jobLinkOf(st.cs);
  attr(stop, 'data-hs-goto', gotoKey(jobLink));
  text(stop, jobLink ? t('work.job_show') : t('controls.stop'));
  prop(stop, 'disabled', sc.pending);

  /* The selection: the server's rows it still names, counted and valued at the shop's bids (selection.js). */
  const selIds = selectedIds(sc, st.items), rares = pickedRares(st);
  cls(root.querySelector('.hw-bulk'), 'is-on', onBag && selIds.length + rares.cells > 0);
  /* Deposit is in town (the server refuses a bank move in any open session): off with Storage's own sentence beside the count (QA pass 11 B) */
  const depWhy = storeOffWhy(st.cs);
  text(root.querySelector('.hw-selcount'), [selectionWords(selIds, st.items, st.shop ? st.shop.bids : null, rares), depWhy].filter(Boolean).join(' · '));
  prop(root.querySelector('[data-hs-act="sell-sel"]'), 'disabled', sc.pending || !st.shop);
  const salv = root.querySelector('[data-hs-act="salvage-sel"]');   // Rares alone
  prop(salv, 'hidden', !salvagePlan(st).length); prop(salv, 'disabled', sc.pending);
  const dep = root.querySelector('[data-hs-act="deposit-sel"]');
  prop(dep, 'disabled', sc.pending || !!depWhy);
  attr(dep, 'data-off-why', depWhy || null);
  const lb = root.querySelector('[data-hs-act="lock-sel"]');
  text(lb, rares.cells ? t(allLocked(st, selIds, rares.pieces) ? 'controls.unlock' : 'controls.lock') : lockLabel(selIds, st.rules ? st.rules.locked : null));
  prop(lb, 'disabled', sc.pending);
  prop(root.querySelector('[data-hs-act="clear-sel"]'), 'disabled', sc.pending);
  const tools = root.querySelector('.hw-tools');
  cls(tools, 'is-off', !onBag);
  /* Dispatch loot: off with the server-sections' reason (a hunt running, nothing planned), said on its own line. */
  const dWhy = dispatchBlock(st.cs);
  const db = root.querySelector('[data-hs-act="dispatch"]');
  /* no plan set: no dead press in the foot; a stack's own plan is where one is set */
  const unplanned = dWhy === t('shop.dispatch_none_set');
  /* ?ui=iron (play-test 2026-12-21 P2-15: "only works in town" in a hunt, then no press at all in town): a town press, so a hunt shows none and
     town always shows it, off with its reason ("No loot plans set") until a stack has a plan */
  const iron = !!root.querySelector('.hw-stand'), gone = iron ? outHunting(st.cs) : unplanned;
  prop(db, 'hidden', !onBag || gone);
  attr(db, 'title', dWhy || tw('satchel.deposits_every_stack_planned_deposit'));
  prop(db, 'disabled', sc.pending || !!dWhy);
  whyLine(root.querySelector('.hw-dispatch-why'), onBag && !gone ? (unplanned ? tw('shop.dispatch_none_set') : dWhy) : '', false);
  patchPlanCopy(root, st, ctx, onBag);
  const cb = tools.querySelector('[data-hs-act="sell-cat"]');
  /* gone when all it shows is kept for Equip upgrades (sellCatIds): it would ask about nothing */
  cls(cb, 'is-on', prefs.cat !== 'all' && prefs.cat !== 'rares' && (!st.shown.length || sellCatIds(st).length > 0));
  text(cb, sellCatWords(prefs.cat));
  prop(cb, 'disabled', sc.pending || !st.shop || !st.shown.length);
  /* Select outgrown (audit F18): the outgrown gear becomes the selection, so Sell selected (or Deposit) takes it in one press */
  const ob = tools.querySelector('[data-hs-act="select-outgrown"]');
  text(ob, t('bag.select_outgrown', { count: st.outgrown.length }));
  attr(ob, 'title', t('bag.select_outgrown_tip'));
  prop(ob, 'hidden', !st.outgrown.length);
  prop(ob, 'disabled', sc.pending);
  const val = st.shop ? bagValue(st.items, st.shop.bids) : null;
  /* under the bag, one short label; the stacks the shop prices nothing are counted on the pointer */
  const valEl = root.querySelector('.hw-value');
  if (valEl.matches('.ik-row > *')) text(valEl, val ? gold(val.total) : st.shop ? gold(0) : '–');   // a value beside its label (iron-more.js)
  else text(valEl, !st.shop ? t('satchel.loading_shop_prices') : !val ? t('satchel.value') : t('satchel.worth_is', { gold: gold(val.total) }));
  attr(valEl, 'title', val && val.unpriced ? t('satchel.worth_at_the_shops_prices_unpriced', { unpriced: val.unpriced }) : null);

  /* a sale that moved (a stack sold or spent elsewhere, another bid) is asked again (armed-ask.js) */
  if (sc.confirm && !sc.pending && saleMoved(sc.confirm.plan, st.items, st.shop ? st.shop.bids : null, st.shop ? st.shop.store : null)) sc.confirm = null;
  if (sc.confirm && !sc.pending && !planStands(st, sc.confirm.rares)) sc.confirm = null;
  const cf = root.querySelector('.hw-confirm');
  cls(cf, 'is-on', !!sc.confirm);
  if (sc.confirm) {
    const words = confirmWords(st, sc.confirm);
    text(cf.querySelector('.hw-confirm-q'), words[0]);
    text(cf.querySelector('.hw-confirm-note'), words.slice(1).join(' '));
    const yes = cf.querySelector('[data-hs-act="confirm-yes"]');
    text(yes, sc.confirm.empty ? t('satchel.nothing_to_sell') : sc.confirm.rares && sc.confirm.rares.salvage ? forWords(st.cs, sc.confirm.rares.list) : t('satchel.sell_for', { total: gold(sc.confirm.plan.total + (sc.confirm.rares ? sc.confirm.rares.total : 0)) }));
    prop(yes, 'disabled', sc.pending || sc.confirm.empty);
  }
  /* The window's own line: what was not pressed on a line of its own (a sale, a lock, a bury). */
  text(root.querySelector('.hh-intent-msg'), sc.msgAt && !lost(pick, sc) ? '' : sc.msg);
}

function patchHuntPane(root, st, ctx) {
  const pane = root.querySelector('[data-pane="hunt"]');
  /* ?ui=iron in town: the LOOT RULES page, the last hunt's finds and every other item a rule is set on (iron.js) */
  const rules = !!root.querySelector('.iv-page') && !outHunting(st.cs), got = huntLoot(st.cs) || [];
  const loot = !rules || !st.rules ? got : got.concat(Object.keys(st.rules.loot).filter((id) => st.rules.loot[id] !== 'keep' && !got.some((l) => l.item === id)).sort().map((item) => ({ item, count: 0 })));
  const bids = st.shop ? st.shop.bids : null;
  let worth = 0, priced = true;
  for (const l of loot) if (bids && bids.has(l.item)) worth += bids.get(l.item) * l.count; else priced = false;
  const n = loot.reduce((s, l) => s + l.count, 0);
  const coin = new Set(lootToSell(loot.map((l) => ({ id: l.item, qty: l.count })), upgradeNeeds(homeOf(st.cs), chestsOf(st.cs))));
  text(pane.querySelector('.hw-loot-sum'), n ? t(rules ? 'bag.iv_last_hunt' : 'satchel.this_hunt_items', { count: n, n: whole(n), gold: bids ? t('satchel.worth', { worth: gold(worth), x: priced ? '' : ' ' + t('satchel.or_more') }) : '' }) : '');
  rows(pane.querySelector('.hw-loot'), loot, {
    key: (l) => l.item,
    build: (l) => element(ctx.doc, '<li class="hw-loot-row" data-hs-act="loot-row" data-item="' + esc(l.item) + '"><span class="hw-ico">' + itemIconHtml(ctx.glyphs, l.item) + '</span>'
      /* two labeled counts side by side, never "×1 this hunt, 1 in the bag" (iron play-test P1-4), then what holds a plan off */
      + '<span class="hw-loot-name"><b>' + esc(itemName(l.item)) + '</b><small><span class="hw-loot-got"></span><span class="hw-loot-held"></span><span class="hw-loot-why"></span></small></span>'
      + '<select class="hh-select" data-hs-act="rule" data-item="' + esc(l.item) + '" data-rule-item="' + esc(l.item) + '" aria-label="' + tw('satchel.loot_plan') + '">' + RULE_OPTIONS + '</select></li>'),
    patch: (li, l) => {
      const inBag = st.qty.get(l.item) || 0;
      /* a plan the server refuses for this item (its starting kit, no shop price) is off, its reason on the row's line */
      const offWhy = [...new Set(choicesFor(l.item).map(([v]) => planBlock(l.item, v, bids, inBag > 0)).filter(Boolean))].join(' ');
      text(li.querySelector('.hw-loot-got'), l.count ? t('satchel.loot_got', { vcount: whole(l.count) }) : '');
      text(li.querySelector('.hw-loot-held'), t('satchel.loot_held', { inBag: whole(inBag) }));
      text(li.querySelector('.hw-loot-why'), [withNeed(st.cs, l.item), offWhy].filter(Boolean).join('. '));
      const sel = li.querySelector('select');
      if (st.rules) prop(sel, 'value', st.rules.loot[l.item] || 'keep');
      prop(sel, 'disabled', st.sc.pending || !st.rules);
      /* the open plans stand on a cache's row alone (loot-dispatch.js choicesFor) */
      const mine = new Set(choicesFor(l.item).map((c) => c[0]));
      for (const o of sel.options) { const why = planBlock(l.item, o.value, bids, inBag > 0); prop(o, 'hidden', !mine.has(o.value)); prop(o, 'disabled', !!why || !mine.has(o.value)); attr(o, 'title', why || null); }
      /* a stack that only pays coin (what Sell all junk sells): the row the coach's "Decide once" rings, never the
         Bones a skill trains on (played 2026-10-25: the first row, Bones, was ringed for "Sell at the shop") */
      attr(sel, 'data-coin', coin.has(l.item) ? '' : null);
    },
  });
  cls(pane.querySelector('.hw-loot-none'), 'is-on', !loot.length);
  text(pane.querySelector('.hw-loot-none'), t(rules ? 'bag.iv_rules_none' : 'satchel.nothing_picked_up_yet'));
  text(pane.querySelector('.hw-loot-note'), st.rules ? tw('satchel.dispatch_loot_stores_and_sells_by_plan')
    : tw('satchel.loading_loot_plans'));
}

/** The grid column for the open tab. */
export function patchGrid(root, st, ctx) {
  if (st.sc.tab === 'bag') { patchScrolls(root, st, ctx); patchMolds(root, st, ctx); patchBagPane(root, st, ctx); } else if (st.sc.tab === 'hunt') patchHuntPane(root, st, ctx);
}
