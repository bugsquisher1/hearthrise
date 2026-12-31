// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/inventory/actions.js — WHAT THE PLAYER CAN DO IN THE INVENTORY.
//
// Every gesture that changes the game is ONE intent (CharacterSession):
//   equip / take off       the engine's `equip`: the picked stack's primary, a
//                          doll slot's Wear / Take off, a stack dragged onto a
//                          slot, a worn piece dragged onto the grid, and
//                          "Equip upgrades" (every better piece in ONE delta,
//                          src/shell/upgrade-plan.js)
//   eat                    the engine's `eat`
//   put on the bar         the whole bar restated (bar-assign.js)
//   sell (one, the selection, a category)
//                          ONE `vendor_sell_many` naming the stacks whole,
//                          after a confirmation that shows the total at the
//                          server's bids; LOCKED stacks are never named
//   deposit / lock the selection
//                          ONE hr_bank_move_many (every stack whole, at the
//                          server's count) or ONE hr_item_lock_many naming the
//                          ids (src/session/storage-intents.js): all of them
//                          go, or none and the refusal names the stack
//   lock, loot plan        hr_item_lock, hr_loot_rule_set (Keep in bag / Deposit in
//                          storage / Sell, or Don't pick up: loot-dispatch.js)
//   Dispatch loot          ONE hr_loot_dispatch: the server runs every plan in town
//   stop                   the engine's `set_activity` idle on the town activity the line under the bag names (bury.js).
//                          A raw food's Cook is a link to its job in the Work window (bury.js cookTarget; 09-crafting
//                          4.17: no bench)
//   a named fuel           hr_hearth_burn (bury.js burnNamed): one, alone, the square's colour
// While one is in flight every action control is off; the counts change only
// when the re-read envelope replaces the bag and the worn set.
//
// The rest is display: the search (and where else the item is), the category,
// sort and Advanced view (remembered in the residue), the selection (a plain
// press replaces it, Ctrl or Space toggles, Shift ranges, Ctrl+A all shown or
// none, Escape none: selection.js), the cursor (arrows), the tooltip on hover
// or focus, the context menu (right-click, a long press, or the + button), the
// open doll slot and the "new" marks. No key here is a walk key: selling is
// Delete, so W, A, S and D always reach the World (Tyler 10-18).
// ════════════════════════════════════════════════════════════════════════
import { kindOf, equipSlotFor, equipOps, handsDropped, markSeen, namedFuelOf, saleMoved } from '../../bag-model.js';
import { cacheGroundOf } from '../../../data/ground-caches.js';
import { assignToBar, barKind, barIndexOf, tidyBarAfterSwap } from '../../bar-assign.js';
import { runIntent, refusalText } from '../../intent-words.js';
import '../../../data/text/late/salvage.js'; import { t } from '../../../render/player-text.js';
import { tw, ironOn, equipWords } from './iron-words.js';
import { barAbilities } from '../../../session/hunt-sections.js';
import { pressSelect, toggleSelect, rangeTo, selectKey, clearSelection, selectedIds, settleSelection, selectOutgrown } from './selection.js';
import { allLocked, lockPicked, orderOf, pickCount, pickedRares, planStands, putAway, putWords, rarePlan, salvagePlan, sellPicked } from './rare-picks.js';
import { gold } from '../../../render/format.js';
import { giveItem } from '../../../session/storage-intents.js';
import { REFUSAL_WORDS } from '../../../data/refusal-words.js';
import { storeOffWhy } from '../../storage-model.js';
import { itemName } from '../../widgets/bits.js';
import { showTip, hideTip } from '../item-tip.js'; import { madeRows } from '../../made-better.js';
import { demandOf } from '../../market-demand.js';
import { openFloatMenu, closeFloatMenu } from '../float-menu.js';
import { offerForSale } from '../market-door.js';
import { stateOf, scratchOf, seenOf, confirmFor, sellCatIds, setPref, eatBlock, handsKey, foodToBar, loadsAmmo } from './state.js';
import { dispatchWords } from '../../loot-dispatch.js';
import { dispatchLoot } from '../../../session/loot-intents.js';
import { fitsSlot, dollTip, DRAG_WORN, pieceSlotOf } from './doll.js';
import { menuHtml, MENU, giveTargets } from './menu.js';
import { bagShows, pageShows, junkIds } from './iron-kinds.js';
import { askElsewhere } from './elsewhere.js';
import { skillsOf, bagOf } from '../../../session/item-sections.js';
import { stopBury, namedBlock, burnNamed, cookTarget } from './bury.js';
import { equipUpgrades, withBagRoom } from '../../widgets/upgrade-line.js';
import { wearBlock, huntGear, huntBase, huntOps } from '../../gear-gate.js';
import { levelOf } from '../../../session/character-sections.js';
import { wornPieceOf } from '../../../session/piece-sections.js';
import { unlockRing, pickRingKey, depositRingKey } from './key-ring.js';
import { bundleOutfitOf, bundleUseBlock, armBundle, useBundle } from './outfit-bundle.js';
import { actPlanCopy } from './plan-copy.js';
import { text, attr } from '../../../render/paint.js';
import { heroGroundOf } from '../../widgets/first-target.js';
import { armAsk, askStands, dropAsk, leaveAsks } from '../../armed-ask.js';
import { wearAsk } from '../../arm-change.js';
import { huntEquip } from '../../../session/hunt-equip-intents.js';
import { actImbue, actCarry, keyCarry, actReroll, actGive, actCacheDoor, actBagDoor, partTypeOf } from './slot-doors.js';
import { depositChest } from '../../open-chest.js';
import { DRAG_TYPE, DRAG_PIECE } from '../../drag-types.js';
import { PIECE_ACTS, actPiece, freePiece } from './piece-acts.js';
import { pressRareSquare } from '../../rare-square.js';

const heroLevel = (cs) => { const lv = levelOf(cs); return lv ? lv.level : null; };

export const INVENTORY_EVENTS = Object.freeze(['input', 'keydown', 'contextmenu', 'pointerdown', 'pointerup', 'pointercancel',
  'dragstart', 'dragover', 'dragleave', 'drop', 'dragend', 'mouseover', 'mouseout']);
const LONG_PRESS_MS = 500;
/* "Link in chat": the item's id goes into the account's chat draft (ctx.account.social, src/social/chat-store.js
   addLink — the name and rarity render from the catalogue) and the chat shows. False when chat is not connected. */
const linkInChat = (ctx, id, body, sc) => {
  const s = ctx.account && ctx.account.social;
  if (!s || !s.chat.addLink(id)) return false;
  /* Item Details standing over Chat (item-place.js) makes room for the line just linked */
  if (body.querySelector('.iv-item.is-lapping')) Object.assign(sc, { piece: null, worn: null, cursor: null, ask: null });
  ctx.show('chat');
  return true;
};
const chatOpen = (ctx) => ctx.wm.openIds().includes('chat');

/** Commit the "new" marks the player has now seen (the residue write is deferred out of the paint). */
export function commitSeen(cs, ids) {
  const sc = scratchOf(cs);
  const want = ids || Array.from(sc.shownNew);
  if (!ids) sc.shownNew.clear();
  if (!want.length) return;
  const items = Object.entries((cs.read('inventory')) || {}).map(([id, qty]) => ({ id, qty }));
  const next = markSeen(seenOf(cs) || {}, items, want);
  if (next) queueMicrotask(() => cs.setResidue('bagSeen', next));
}

function tipFor(ctx, st, li) {
  const id = li.getAttribute('data-item');
  showTip(ctx.doc, li, id, bagTipOpts(st, id));
}

/** A bag pocket's tip options. The compare needs the hero's level and worn set for its Max health and Max mana rows (QA pass 8). */
export function bagTipOpts(st, id) {
  const slot = kindOf(id) === 'gear' ? equipSlotFor(id, st.eq) : null;
  return {
    qty: st.qty.get(id) || 0, partType: partTypeOf(id),
    bid: st.shop ? (st.shop.bids.has(id) ? st.shop.bids.get(id) : null) : undefined,
    worn: slot ? (st.eq[slot] || null) : undefined,
    wornPiece: slot ? wornPieceOf(st.cs, slot) : null,
    locked: !!(st.rules && st.rules.locked.has(id)),
    rule: st.rules ? (st.rules.loot[id] || 'keep') : null,
    offers: st.shop ? st.shop.offers : null,
    skills: skillsOf(st.cs),
    level: heroLevel(st.cs),
    equipment: st.eq,
    bar: barAbilities(st.cs),
    ground: heroGroundOf(st.cs), rows: madeRows(st.account && typeof st.account.characters === 'function' ? st.account.characters() : [st.cs], id),
    want: demandOf(st.cs, id),
  };
}

/* ── The intents ── */
/* `at`: the line the press was on ('pick:<item>' while that stack is picked, 'slot'; null: the window's own line),
   where its words show (grid.js, doll.js). */
function send(st, repaint, fn, busy, done, at) {
  st.sc.menu = null;
  st.sc.msgAt = at || null;
  return runIntent(st.sc, repaint, fn, busy, done, st.cs);
}

/* Words with no intent behind them (what the screen already knows), on the line `at`. */
function say(st, repaint, msg, at) {
  st.sc.menu = null;
  st.sc.msg = msg;
  st.sc.msgAt = at || null;
  repaint();
}

/* The equip, then the bar it left moves behind on (bar-assign.js). The gear changed either way; a bar the server would not restate is the answer the window's line says. */
async function equipAndTidy(account, cs, ops) {
  const ans = await withBagRoom(account, cs, () => cs.edgeIntent('equip', { equip: ops }));
  if (!ans || !ans.ok) return ans;
  const tidied = await tidyBarAfterSwap(cs, ops);
  return tidied && !tidied.ok ? tidied : ans;
}

/** Wear `id` in `slot`, or take the slot's piece off (`id` null): ONE `equip` intent, unless the server's sections
    already say it would be refused (gear-gate.js: a hunt running, a requirement unmet), which is said instead. From
    the press until the server's envelope lands, the slot and the stack moving carry the pending mark (`sc.wearing`,
    display only: the doll, the stats and the bag change only from that envelope; "Equip upgrades" marks every slot
    it names). Its words show on the line `at` the press was on. */
function wear(st, repaint, slot, id, at) {
  const sc = st.sc;
  if (sc.pending) return Promise.resolve({ ok: false, error: 'busy' });
  const why = wearBlock(st.cs, id, slot);
  if (why) { say(st, repaint, why, at); return Promise.resolve({ ok: false, error: 'blocked' }); }
  /* IN A HUNT (Tyler 2026-12-06): ONE hr_hunt_equip by the hunt's rules (gear-gate.js); it goes on at the seed horizon, the bar unmoved */
  if (huntGear(st.cs)) {
    const ops = huntOps(slot, id, huntBase(st.cs));
    sc.wearing = { slots: Object.keys(ops), items: id ? [id] : [] };
    return send(st, repaint, () => huntEquip(st.account, st.cs, ops).finally(() => { sc.wearing = null; }), t('bag.equipping'), () => t('bag.hunt_goes_on'), at);
  }
  const ops = equipOps(slot, id, st.eq, { bag: bagOf(st.cs), skills: skillsOf(st.cs) });
  /* The other hand comes off (two-handed): the first press says which, the second wears it (QA pass 3). */
  const dropped = handsDropped(slot, ops, st.eq), locks = wearAsk(st.cs, id, slot);   // ...and another weapon type says what it locks (review 2026-12-31)
  if ((dropped || locks) && !askStands(sc, handsKey(slot, id))) {
    sc.menu = null;
    armAsk(sc, handsKey(slot, id), [locks, dropped ? t('bag.unequips_hands', { item: itemName(dropped) }) : ''].filter(Boolean).join(' '), at || null);
    repaint();
    return Promise.resolve({ ok: false, error: 'armed' });
  }
  dropAsk(sc);
  const said = id ? equipWords(st.eq, ops) : null;
  sc.wearing = { slots: [slot], items: id ? [id] : [] };
  return send(st, repaint, async () => {
    try { return await equipAndTidy(st.account, st.cs, ops); } finally { sc.wearing = null; }
  /* a new way to fight is said on the window's own line: the stack the press was on has left the bag */
  }, id ? t('bag.equipping') : t('bag.taking_off'), said ? () => said : null, said ? null : at);
}

function doEat(st, id, repaint) {
  const why = eatBlock(st.cs, id);
  if (why) say(st, repaint, why, 'pick:' + id);
  else send(st, repaint, () => st.cs.edgeIntent('eat', { item: id }), t('satchel.eating'));
}

function doPrimary(st, id, repaint) {
  const cs = st.cs;
  const k = kindOf(id);
  if (k === 'gear') {
    const slot = equipSlotFor(id, huntGear(cs) ? huntBase(cs) : st.eq);   // a hunt's pair slot counts the pieces on their way
    if (slot) wear(st, repaint, slot, id, 'pick:' + id);
  } else if (k === 'food' && !foodToBar(st, id)) doEat(st, id, repaint);
  /* loading ammo is wearing it in the quiver (state.js primaryOf) */
  else if (loadsAmmo(st, id)) wear(st, repaint, 'ammo', id, 'pick:' + id);
  else if (barKind(id) && st.bar && barIndexOf(cs, id) < 0) {
    send(st, repaint, () => assignToBar(cs, id), t('satchel.putting_it_on_the_bar'));
  } else if (namedFuelOf(id)) doNamed(st, id, repaint);
  /* the strip's press is the one it shows (state.js primaryOf): Use while the bundle can be used, Sell once the server says it is owned */
  else if (bundleOutfitOf(id) && !bundleUseBlock(cs, id)) doBundle(st, id, repaint);
  /* a raw food a Cooking job takes: Cook opens that job's row in the Work window (Enter on the strip; a press follows the link itself) */
  else if (cookTarget(id)) goCook(st, id);
  else if (cacheGroundOf(id)) actCacheDoor(st, 'cache-open', null, repaint, null, id);
  else askSell(st, [id], t('controls.sell'), repaint);
}

/* The bag's Cook: the job's row in the Work window (bury.js cookTarget), through the window manager's one door (goto.js). */
function goCook(st, id) {
  const g = cookTarget(id);
  if (g && st.wm && typeof st.wm.goTo === 'function' && st.wm.goTo(g.win, g) && st.refresh) st.refresh(g.win);
}

/* Use ONE outfit bundle (outfit-bundle.js): refused here only for what the server's outfit section already says (owned); the first
   press arms it and asks for a second (a tradeable item worth a lot, used for good). From the context menu (`btn`, its Use) the ask is
   that button's own words and the menu stays open for the second press (QA gate 2026-11-17: the ask closed it). */
function doBundle(st, id, repaint, btn) {
  const why = bundleUseBlock(st.cs, id);
  if (why) { say(st, repaint, why, 'pick:' + id); return; }
  /* ...and the ask still on screen where this press is (QA pass 9 F1's sweep: a menu closed and opened again, or the strip after the menu, used it
     for good with nothing asked): the menu's own button, or the strip's line */
  if (btn ? btn.getAttribute('data-armed') !== 'true' : !askStands(st.sc, 'bundle:' + id)) st.sc.bundleArm = null;
  if (!armBundle(st.sc, id)) {
    if (btn) { text(btn, t('bag.bundle_confirm')); attr(btn, 'data-armed', 'true'); return; }
    st.sc.menu = null; armAsk(st.sc, 'bundle:' + id, t('bag.bundle_confirm'), 'pick:' + id); repaint(); return;
  }
  dropAsk(st.sc);
  useBundle(st.account, st.cs, id, (fn, busy, done) => send(st, repaint, fn, busy, done, 'pick:' + id));
}

/* ...and with the question already answered (?ui=iron: the Item Details window asked it, item-acts.js) */
function doBundleNow(st, id, repaint) {
  const why = bundleUseBlock(st.cs, id);
  if (why) { say(st, repaint, why, 'pick:' + id); return; }
  useBundle(st.account, st.cs, id, (fn, busy, done) => send(st, repaint, fn, busy, done, 'pick:' + id));
}

/* Burn ONE named fuel in the Great Hearth (bury.js burnNamed): refused here only for what the screen already knows. */
function doNamed(st, id, repaint) {
  const why = namedBlock(st.cs, id);
  if (why) { say(st, repaint, why, 'pick:' + id); return; }
  burnNamed(st.account, st.cs, id, (fn, busy, done) => send(st, repaint, fn, busy, done, 'pick:' + id));
}

function doStopBury(st, repaint) {
  stopBury(st.cs, st.sc, (fn, busy, done) => send(st, repaint, fn, busy, done));
}

/* `rares`: the selection's sale, which takes the Rares picked with the stacks */
function askSell(st, ids, label, repaint, rares = null) {
  st.sc.menu = null;
  st.sc.confirm = confirmFor(st, ids, label, rares);
  repaint();
}

function doSell(st, repaint) {
  const c = st.sc.confirm;
  if (!c || c.empty) return;
  if (saleMoved(c.plan, st.items, st.shop ? st.shop.bids : null, st.shop ? st.shop.store : null) || !planStands(st, c.rares)) { st.sc.confirm = null; repaint(); return; }
  const lines = c.plan.lines, rares = c.rares ? c.rares.list : [], salv = !!(c.rares && c.rares.salvage);
  st.sc.confirm = null;
  send(st, repaint, () => sellPicked(st, lines, rares, salv), t(salv ? 'salvage.busy' : 'bag.selling'), (r) => {
    if (r.stopped) return t('bag.piece_sold', { gold: gold(r.paid) }) + '. ' + refusalText(r.stopped, st.cs);   // what is left stays picked
    clearSelection(st.sc); if (r.said) return r.said;   // the action is done with it
    return r && Number.isSafeInteger(r.paid) ? (ironOn() ? t('bag.piece_sold', { gold: gold(r.paid) }) : t('satchel.the_shop_paid', { paid: gold(r.paid) })) : t('satchel.sold');
  });
}

function doLock(st, id, repaint) {
  if (!st.rules) { say(st, repaint, t('bag.locks_reading')); return; }
  const on = !st.rules.locked.has(id);
  send(st, repaint, () => st.cs.lockItem(id, on), on ? t('satchel.locking') : t('satchel.unlocking'));
}

/* ONE bulk ask over the selection (storage-intents.js): all of it went, or none did. On ok the selection is done with
   (settleSelection) and the line says the server's count; a refusal keeps the selection, since nothing moved, and its
   words are the server's (refusalText names the stack it stopped on). Everything repaints from the re-read envelope. */
function bulk(st, repaint, ask, busy, said) {
  send(st, repaint, async () => { const r = await ask(); settleSelection(st.sc, r); return r; }, busy, (r) => (typeof said === 'function' ? said(r) : t(said, { count: r.count })));
}

/* Deposit the selection: ONE hr_bank_move_many, every stack whole at the server's count. Refused here only for what the
   screen already knows (the chest is at home and the hero is out: the Storage window's own rule). */
function doDeposit(st, repaint, only) {
  const ids = only ? [only] : selectedIds(st.sc, st.items), { pieces: all } = only ? { pieces: [] } : pickedRares(st), pieces = all.filter((p) => !p.locked);
  if (!ids.length && !pieces.length) { if (all.length) say(st, repaint, REFUSAL_WORDS.item_locked); return; }   // a locked Rare stays in the bag, as a locked stack does
  const why = storeOffWhy(st.cs);
  if (why) { say(st, repaint, why); return; }
  bulk(st, repaint, () => putAway(st, ids, pieces, depositChest()), t('bag.putting_away'),
    pieces.length ? (r) => putWords(r, st.cs) : 'bag.put_away');
}

/* Give the whole stack to another of the account's heroes: ONE hr_item_give; both heroes re-read on ok. */
function doGive(st, id, slot, repaint) {
  const g = giveTargets(st).find((x) => x.cs.slot === slot);
  const n = st.qty.get(id);
  if (!g || !Number.isSafeInteger(n) || n < 1) return;
  send(st, repaint, () => giveItem(st.account, st.cs, id, n, g.cs), t('bag.giving'), () => tw('bag.piece_given_to', { name: g.name }));
}

/* Lock the selection (Unlock when all of it is locked: rare-picks.js lockPicked). With Rares in it, the locks drawn on the squares are the answer. */
function doLockMany(st, repaint) {
  const ids = selectedIds(st.sc, st.items), { pieces } = pickedRares(st);
  if (!ids.length && !pieces.length) return;
  if (!st.rules && ids.length) { say(st, repaint, t('bag.locks_reading')); return; }
  const on = !allLocked(st, ids, pieces);
  bulk(st, repaint, () => lockPicked(st, ids, pieces, on), t(on ? 'bag.locking' : 'bag.unlocking'), pieces.length ? () => '' : on ? 'bag.locked_n' : 'bag.unlocked_n');
}

/* The item's loot plan or its pickup filter: ONE hr_loot_rule_set. "Don't pick up" pressed again goes back to Keep in bag. */
function doRule(st, id, rule, repaint) {
  if (!st.rules) return;
  const now = st.rules.loot[id] || 'keep';
  const next = rule === 'ignore' && now === 'ignore' ? 'keep' : rule;
  if (next === now) { st.sc.menu = null; repaint(); return; }
  send(st, repaint, () => st.cs.setLootRule(id, next), next === 'ignore' ? tw('satchel.saving_dont_pick_it_up') : tw('satchel.saving_the_loot_plan'));
}

/* Dispatch loot: the server runs every plan on the bag; its one answer is the line. */
function doDispatch(ctx, st, repaint) {
  send(st, repaint, () => dispatchLoot(ctx.account, st.cs), tw('satchel.dispatching_loot'), (r) => dispatchWords(r.dispatch));
}

/** The doors the Item Details window sends through (?ui=iron: item-acts.js), so its presses are the bag's own. */
export const itemDoors = Object.freeze({ wear, doSell, doNamed, doRule, unlock: doBundleNow });

/* ── The context menu: built when it opens, beside the stack ── */
function openMenu(ctx, body, st, id, at, repaint) {
  hideTip(ctx.doc);
  const sc = st.sc;
  sc.menu = { id, was: sc.cursor };   // `was`: what stood picked, back once the menu shuts with nothing pressed
  sc.cursor = id;
  /* The bag's own menu: its repaint closes only this one, never a menu another surface opened (float-menu.js). */
  sc.menuOwner = {
    onAct: (action, e, b) => (MENU.act && MENU.act(ctx, action, repaint, b)) || actInventory(ctx, body, action, e, b, repaint),
    onClose: () => { if (sc.menu) { sc.cursor = sc.menu.was; sc.menu = null; repaint(); } },
    alive: () => body.isConnected,
  };
  openFloatMenu(ctx.doc, (MENU.draw || menuHtml)(ctx, st, id), at, sc.menuOwner);
  repaint();
}

function closeMenu(ctx, st) { if (!st.sc.menu) return false; closeFloatMenu(ctx.doc, st.sc.menuOwner || null); return true; }

/* ── Selection (selection.js) and the cursor ── */
function focusCursor(body, st, ctx) {
  const li = st.sc.cursor && body.querySelector('.hw-pocket[data-item="' + st.sc.cursor + '"]');
  if (li) { li.focus({ preventScroll: false }); if (!li.closest('.iv')) tipFor(ctx, st, li); }
}

/* Arrow keys move the cursor through the grid by its real column count. */
function moveCursor(body, st, key) {
  const ids = st.shown.map((r) => r.id);
  if (!ids.length) return;
  const grid = body.querySelector('.hw-pockets');
  const first = grid.firstElementChild;
  const cols = first ? Math.max(1, Math.round((grid.clientWidth || grid.parentElement.clientWidth) / (first.offsetWidth + 2))) : 1;   // ?ui=iron: the list lends its cells to the grid round it
  const at = Math.max(0, ids.indexOf(st.sc.cursor));
  const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -cols, ArrowDown: cols }[key];
  st.sc.picking = false;
  st.sc.cursor = ids[Math.max(0, Math.min(ids.length - 1, (st.sc.cursor ? at + step : 0)))];
}

function onKey(ctx, body, st, ev, el, repaint) {
  const sc = st.sc;
  const k = ev.key, esc = k === 'Escape';
  if (el.classList.contains('hw-q')) {
    if (esc && sc.query) { sc.query = ''; el.value = ''; repaint(); return true; }
    if (k === 'ArrowDown' || k === 'Enter') { if (!sc.cursor && st.shown.length) sc.cursor = st.shown[0].id; repaint(); focusCursor(body, st, ctx); return true; }
    return false;
  }
  if (sc.menu && esc) { closeMenu(ctx, st); focusCursor(body, st, ctx); return true; }
  const mods = { ctrl: ev.ctrlKey || ev.metaKey, shift: ev.shiftKey };
  /* Ctrl+A anywhere in the window but the search box is the selection's, never the page's text: the browser's own
     select-all is stopped here (visual gate v0.2.123: the item column and the Dispatch lines went blue). */
  if (mods.ctrl && k.toLowerCase() === 'a') { ev.preventDefault(); selectKey(sc, k, mods, orderOf(st)); if (sc.sel.size) sc.piece = null; repaint(); return true; }
  /* A button or a select keeps its own keys (Enter, Space); only Escape is the Inventory's: the confirmation, then the selection. */
  if (!el.classList.contains('hw-pocket') && !el.classList.contains('hw-inv')) {
    if (sc.confirm && esc) { sc.confirm = null; repaint(); return true; }
    if (esc && selectKey(sc, k, mods, st.shown)) { repaint(); return true; }
    return false;
  }
  if (sc.confirm && esc) { sc.confirm = null; repaint(); return true; }
  if (k === '/' || (mods.ctrl && k.toLowerCase() === 'f')) { body.querySelector('.hw-q').focus(); return true; }
  if (el.getAttribute('data-hs-act') === 'piece-open' && /^(Enter| )$/.test(k)) {
    ev.preventDefault();
    if (k === ' ' && st.group) { toggleSelect(sc, 'rare:' + el.getAttribute('data-piece')); sc.piece = null; repaint(); el.focus(); } else el.click();
    return true;
  }   // a free Rare's cell (?ui=iron)
  if (el.getAttribute('data-hs-act') === 'ring-key') { if (/^(Enter| )$/.test(k)) { ev.preventDefault(); el.click(); return true; } return false; }
  if (selectKey(sc, k, mods, st.shown)) { repaint(); return true; }   // Escape: none; Ctrl+A: all shown, or none
  if (ev.ctrlKey || ev.metaKey || ev.altKey || sc.menu) return false;
  /* an arrow moves the cursor; with Shift it also takes the range from the anchor (or the cursor it left) to there */
  if (/^Arrow/.test(k)) { ev.preventDefault(); const from = sc.cursor; moveCursor(body, st, k); if (mods.shift && sc.cursor) rangeTo(sc, sc.cursor, st.shown, { from }); repaint(); focusCursor(body, st, ctx); return true; }
  if (k === 'Delete' && pickCount(st)) { askSell(st, selectedIds(sc, st.items), tw('controls.sell_selected'), repaint, rarePlan(st)); return true; }
  const id = sc.cursor && st.qty.has(sc.cursor) ? sc.cursor : null;
  if (!id) return false;
  if (k === 'Enter') { if (sc.confirm) doSell(st, repaint); else doPrimary(st, id, repaint); return true; }
  if (k === ' ') { toggleSelect(sc, id); repaint(); return true; }
  if (k === 'Delete') { askSell(st, [id], t('controls.sell'), repaint); return true; }
  if (k === 'l' || k === 'L') { doLock(st, id, repaint); return true; }
  if (k === 'ContextMenu') { const r = el.getBoundingClientRect(); openMenu(ctx, body, st, id, { x: r.right, y: r.top }, repaint); return true; }
  return false;
}

const dragTypes = (ev) => Array.from((ev.dataTransfer && ev.dataTransfer.types) || []);

/* A bag stack over a doll slot: wear it there on the drop, when it fits. */
function onSlotDrag(st, ev, el, repaint) {
  if (!dragTypes(ev).includes(DRAG_TYPE)) return false;
  if (ev.type === 'dragleave') { el.classList.remove('is-drop'); return false; }
  ev.preventDefault();
  el.classList.toggle('is-drop', ev.type === 'dragover');
  if (ev.type === 'drop') {
    const id = ev.dataTransfer.getData(DRAG_TYPE);
    const slot = el.getAttribute('data-slot');
    /* the drop opens that slot's line: its words (and the server's answer) show there */
    st.sc.slot = slot;
    if (fitsSlot(id, slot)) wear(st, repaint, slot, id, 'slot');
    else say(st, repaint, t('satchel.does_not_go_in_that_slot', { item: itemName(id) }), 'slot');
  }
  return true;
}

/* A worn piece over the grid: take it off on the drop (its slot's line opens to say how it went). */
function onGridDrag(st, ev, repaint) {
  if (!dragTypes(ev).includes(DRAG_WORN)) return false;
  ev.preventDefault();
  if (ev.type === 'drop') {
    const slot = ev.dataTransfer.getData(DRAG_WORN);
    if (st.eq[slot]) { st.sc.slot = slot; wear(st, repaint, slot, null, 'slot'); }
  }
  return true;
}

function onDoll(ctx, st, action, ev, el, repaint) {
  const sc = st.sc;
  const type = ev.type;
  if (type === 'mouseover' && action === 'hunt-supply') { tipFor(ctx, st, el); return false; }
  if (type === 'mouseover' && (action === 'slot' || action === 'fit-row' || action === 'piece-open')) { dollTip(ctx, st, el, action); return false; }
  if (type === 'mouseout') { if (!el.contains(ev.relatedTarget)) hideTip(ctx.doc); return false; }
  if (action === 'slot' && (type === 'dragover' || type === 'drop' || type === 'dragleave')) return onSlotDrag(st, ev, el, repaint);
  if (action === 'slot' && type === 'dragstart') {
    const s = el.getAttribute('data-slot');
    if (!st.eq[s]) return false;
    hideTip(ctx.doc);
    ev.dataTransfer.setData(DRAG_WORN, s);
    ev.dataTransfer.setData('text/plain', itemName(st.eq[s]));
    ev.dataTransfer.effectAllowed = 'move';
    return false;
  }
  if (action === 'piece-open' && type === 'dragstart') { hideTip(ctx.doc); ev.dataTransfer.setData(DRAG_PIECE, el.getAttribute('data-piece')); ev.dataTransfer.effectAllowed = 'move'; return false; }
  if (type !== 'click') return false;
  if (action === 'slot') { const s = el.getAttribute('data-slot'); sc.slot = sc.slot === s ? null : s; sc.msg = ''; sc.msgAt = null; repaint(); return true; }
  if (action === 'wear' && sc.slot) { wear(st, repaint, sc.slot, el.getAttribute('data-item'), 'slot'); return true; }
  if (action === 'unequip' && sc.slot && st.eq[sc.slot]) { wear(st, repaint, sc.slot, null, 'slot'); return true; }
  if (PIECE_ACTS.has(action) && sc.slot) return actPiece(st, action, el, repaint, (fn, busy, done, at) => send(st, repaint, fn, busy, done, at), (msg, at) => say(st, repaint, msg, at));
  if (action === 'give-piece' && sc.slot) return actGive(st, el, repaint, (fn, busy, done, at) => send(st, repaint, fn, busy, done, at));
  /* List on market: the Weighhouse's Sell, on this piece (market-door.js; the server lists it, or says why not) */
  if (action === 'market-piece' && sc.slot) { if (!el.disabled) offerForSale(ctx, el.getAttribute('data-piece'), 'pieces'); return true; }
  if ((action === 'imbue' || action === 'imbue-more') && sc.slot) return actImbue(ctx, st, action, el, repaint);   // the slot's imbuement (imbue-line.js)
  if (action === 'carry-back' || (action.startsWith('carry-') && sc.slot)) return actCarry(st, action, el, repaint, (fn, busy, done, at) => send(st, repaint, fn, busy, done, at));
  if (action.startsWith('reroll-') && sc.slot) return actReroll(st, action, el, repaint, (fn, busy, done, at) => send(st, repaint, fn, busy, done, at));
  /* the Rares strip under the bag: a piece opens its slot's line, where its Equip and Sell are (doll.js patchPieceFits) */
  if (action === 'piece-open') {
    const s = pieceSlotOf(freePiece(st, el.getAttribute('data-piece')));
    if (s) { sc.slot = s; sc.sellPiece = null; sc.givePiece = null; sc.salvPiece = null; sc.msg = ''; sc.msgAt = null; el.closest('details')?.removeAttribute('open'); repaint(); }
    return true;
  }
  return false;
}

const DOLL_ACTS = new Set(['hunt-supply', 'slot', 'fit-row', 'wear', 'unequip', ...PIECE_ACTS, 'give-piece', 'market-piece', 'piece-open', 'imbue', 'imbue-more', 'carry-piece', 'carry-pick', 'carry-to', 'carry-stop-job', 'carry-back', 'reroll-piece', 'reroll-pay', 'reroll-take']);

function onPocket(ctx, body, st, action, ev, el, repaint) {
  const sc = st.sc;
  const type = ev.type;
  const id = el.getAttribute('data-item');
  if (type === 'mouseover') { tipFor(ctx, st, el); if (action === 'pocket') commitSeen(st.cs, [id]); return false; }
  if (type === 'mouseout') { if (!el.contains(ev.relatedTarget)) hideTip(ctx.doc); return false; }
  if (action === 'loot-row') return false;
  if (type === 'dragstart') { hideTip(ctx.doc); ev.dataTransfer.setData(DRAG_TYPE, id); ev.dataTransfer.setData('text/plain', itemName(id)); ev.dataTransfer.effectAllowed = 'copyMove'; return false; }
  if (type === 'contextmenu') { openMenu(ctx, body, st, id, { x: ev.clientX, y: ev.clientY }, repaint); return true; }
  if (type === 'pointerdown') sc.touch = !!ev.pointerType && ev.pointerType !== 'mouse';   // a finger has no Ctrl: see the click below
  if (type === 'pointerdown' && ev.pointerType && ev.pointerType !== 'mouse') {
    sc.pressed = false;
    clearTimeout(sc.press);
    sc.press = setTimeout(() => { sc.pressed = true; const r = el.getBoundingClientRect(); openMenu(ctx, body, st, id, { x: r.left, y: r.bottom }, repaint); }, LONG_PRESS_MS);
    return false;
  }
  if (type === 'pointerup' || type === 'pointercancel' || type === 'dragend') { clearTimeout(sc.press); return false; }
  if (type !== 'click') return false;
  if (sc.pressed) { sc.pressed = false; return true; }
  if (ev.shiftKey && chatOpen(ctx) && linkInChat(ctx, id, body, st.sc)) return true;   // Shift+click links it into an open chat
  /* plain: this one (or none, with none selected); Ctrl: toggled; Shift: the range from the anchor (selection.js). A finger has no
     Ctrl: once a selection stands (the long-press menu's Select starts one) a tap toggles, as a phone's file list does. */
  pressSelect(sc, id, orderOf(st), { ctrl: ev.ctrlKey || ev.metaKey || (!!sc.touch && sc.sel.size > 0), shift: ev.shiftKey });
  sc.menu = null;
  /* ...and so is a question asked about the one before (QA pass 10 F4) */
  dropAsk(sc);
  /* The last press's result is old news once another stack is in hand (newcomer panel 2026-11-03: "Put on 1 piece." over the Bones' Burn all). */
  if (!sc.pending && !sc.msgAt) sc.msg = '';
  commitSeen(st.cs, [id]);
  repaint();
  el.focus();
  return true;
}

/**
 * The Inventory's [data-hs-act] events. Returns true when the event was consumed.
 * @param {() => void} repaint
 */
export function actInventory(ctx, body, action, ev, el, repaint) {
  const st = stateOf(ctx);
  const sc = st.sc;
  const type = ev.type;
  if (type === 'keydown' && sc.carry) return keyCarry(st, ev, ev.target.closest ? ev.target : el, repaint);
  if (type === 'keydown') return onKey(ctx, body, st, ev, el, repaint);
  if ((type === 'dragover' || type === 'drop') && (action === 'pocket' || action === 'grid')) return onGridDrag(st, ev, repaint);
  if (DOLL_ACTS.has(action)) return onDoll(ctx, st, action, ev, el, repaint);
  if (action === 'pocket' || action === 'loot-row') return onPocket(ctx, body, st, action, ev, el, repaint);
  if (type === 'input' && action === 'search') { sc.query = el.value.slice(0, 40); bagShows(st, setPref); repaint(); askElsewhere(ctx, sc.query, repaint); return false; }
  if (type === 'change' && action === 'sort') { setPref(st.cs, 'sort', el.value); return false; }
  if (type === 'change' && action === 'cat-pick') { setPref(st.cs, 'cat', el.value); return false; }
  if (type === 'change' && action === 'rule') { doRule(st, el.getAttribute('data-item'), el.value, repaint); return false; }
  if (type === 'change' && action === 'advanced') { setPref(st.cs, 'advanced', el.checked); return false; }
  if (type !== 'click') return false;
  if (action === 'all-heroes') { hideTip(ctx.doc); ctx.show('all-heroes'); return true; }
  if (/^(cache|scroll|mold)-/.test(action)) return actBagDoor(st, action, el, repaint, (fn, busy, done, at) => send(st, repaint, fn, busy, done, at));
  const cur = sc.cursor && st.qty.has(sc.cursor) ? sc.cursor : null;
  switch (action) {
    case 'tab': sc.tab = pageShows(st, setPref, el.getAttribute('data-tab')); sc.menu = null; leaveAsks('inventory'); hideTip(ctx.doc); repaint(); return true;
    case 'cat': bagShows(st, setPref); setPref(st.cs, 'cat', el.getAttribute('data-cat')); if (st.group) { if (sc.tab !== 'bag') leaveAsks('inventory'); sc.tab = 'bag'; repaint(); } return true;
    /* the new interface's own presses (?ui=iron, iron.js): the picked stack's panel shut, Advanced view shut, Sort by Value on and off, the junk still held sold */
    case 'rare-square': pressRareSquare(ctx, el.getAttribute('data-r')); return true;
    case 'item-close': sc.cursor = null; sc.cache = null; sc.scroll = false; sc.mold = null; clearSelection(sc); dropAsk(sc); repaint(); return true;
    case 'advanced-close': setPref(st.cs, 'advanced', false); return true;
    case 'sort-value': setPref(st.cs, 'sort', st.prefs.sort === 'value' ? 'type' : 'value'); return true;
    case 'sort-by': setPref(st.cs, 'sort', el.getAttribute('data-sort')); return true;
    case 'sell-junk': askSell(st, junkIds(st.items, st.rules), t('bag.iv_sell_junk'), repaint); return true;
    case 'primary': if (cur) doPrimary(st, cur, repaint); return true;
    case 'more': if (cur) { const r = el.getBoundingClientRect(); openMenu(ctx, body, st, cur, { x: r.left, y: r.bottom + 4 }, repaint); } return true;
    case 'sell-sel': askSell(st, selectedIds(sc, st.items), tw('controls.sell_selected'), repaint, rarePlan(st)); return true;
    case 'deposit-sel': doDeposit(st, repaint); return true;
    case 'deposit-one': if (cur) doDeposit(st, repaint, cur); return true;   // the new interface's picked-stack Deposit (?ui=iron, index.js)
    case 'lock-sel': doLockMany(st, repaint); return true; case 'clear-sel': clearSelection(sc); repaint(); return true;
    case 'dispatch': doDispatch(ctx, st, repaint); return true;
    case 'plan-copy': case 'plan-copy-yes': case 'plan-copy-no': return actPlanCopy(ctx, st, action, el, repaint);
    case 'salvage-sel': { const list = salvagePlan(st); if (list.length) askSell(st, [], t('salvage.salvage_picked'), repaint, { list, salvage: true }); return true; }
    case 'sell-cat': askSell(st, sellCatIds(st), t('controls.sell_all'), repaint); return true;
    case 'select-outgrown': selectOutgrown(sc, st.outgrown, st.rules ? st.rules.locked : null); sc.confirm = null; repaint(); return true;
    case 'confirm-yes': doSell(st, repaint); return true;
    case 'confirm-no': sc.confirm = null; repaint(); return true;
    case 'bury-stop': doStopBury(st, repaint); return true;
    case 'equip-upgrades': sc.menu = null; equipUpgrades(st.cs, sc, repaint, st.upgrade, st.account); return true;
    case 'choose-upgrade': { const l = st.upgrade.choices, n = l[(l.findIndex((c) => c.slot === sc.slot) + 1) % l.length]; Object.assign(sc, { slot: n.slot, menu: null, msg: '', msgAt: null }); repaint(); return true; }
    case 'ring-unlock': unlockRing(st, repaint); return true;
    case 'ring-key': pickRingKey(st, el.getAttribute('data-item'), repaint); return true;
    case 'ring-store': depositRingKey(st, repaint); return true;
    case 'inv': closeMenu(ctx, st); return false;
    default: break;
  }
  const id = sc.menu ? sc.menu.id : cur;
  if (!id) return false;
  switch (action) {
    case 'm-equip': doPrimary(st, id, repaint); return true;
    case 'm-eat': doEat(st, id, repaint); return true;
    case 'm-hearth': doNamed(st, id, repaint); return true;
    case 'm-cook': closeMenu(ctx, st); goCook(st, id); return true;
    case 'm-cache': closeMenu(ctx, st); actCacheDoor(st, 'cache-open', el, repaint, null, id); return true;
    case 'm-use': doBundle(st, id, repaint, el); return true;
    case 'm-bar': send(st, repaint, () => assignToBar(st.cs, id), t('satchel.putting_it_on_the_bar')); return true;
    case 'm-sell': askSell(st, [id], t('controls.sell'), repaint); return true;
    case 'm-market': closeMenu(ctx, st); offerForSale(ctx, id, 'bag'); return true;
    case 'm-lock': doLock(st, id, repaint); return true;
    case 'm-give': doGive(st, id, Number(el.getAttribute('data-to')), repaint); return true;
    case 'm-select': toggleSelect(sc, id); sc.menu = null; repaint(); return true;
    /* beside an open Storage (?ui=iron, store-side.js) */
    case 'm-put': closeMenu(ctx, st); if (st.door) st.door.put({ item: id }, { all: true }); return true;
    case 'm-some': { const r = el.getBoundingClientRect(); closeMenu(ctx, st); if (st.door) st.door.some(id, { x: r.left, y: r.top }); return true; }
    case 'm-look': Object.assign(sc, { menu: null, cursor: id, look: id, piece: null, worn: null, slot: null, ask: null }); repaint(); body.querySelector('.hw-inv').focus({ preventScroll: true }); return true;
    case 'm-link': linkInChat(ctx, id, body, sc); closeMenu(ctx, st); repaint(); return true;
    case 'm-rule': doRule(st, id, el.getAttribute('data-rule'), repaint); return true;
    default: return false;
  }
}
