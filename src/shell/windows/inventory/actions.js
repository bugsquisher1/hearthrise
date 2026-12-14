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
import { kindOf, equipSlotFor, equipOps, handsDropped, markSeen, namedFuelOf, styleWords, cookOf, saleMoved } from '../../bag-model.js';
import { assignToBar, barKind, barIndexOf, barKeyLabel, tidyBarAfterSwap } from '../../bar-assign.js';
import { runIntent } from '../../intent-words.js';
import { t } from '../../../render/player-text.js';
import { huntOf } from '../../../session/hunt-sections.js';
import { pressSelect, toggleSelect, rangeTo, selectKey, clearSelection, selectedIds, settleSelection, selectOutgrown } from './selection.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { gold } from '../../../render/format.js';
import { moveStorageMany, lockItems } from '../../../session/storage-intents.js';
import { storeAwayWords } from '../../storage-model.js';
import { itemName } from '../../widgets/bits.js';
import { showTip, hideTip } from '../item-tip.js';
import { openFloatMenu, closeFloatMenu } from '../float-menu.js';
import { offerForSale } from '../market-door.js';
import { stateOf, scratchOf, seenOf, confirmFor, setPref, eatBlock, handsKey, foodToBar } from './state.js';
import { LOOT_CHOICES, planBlock, dispatchWords } from '../../loot-dispatch.js';
import { dispatchLoot } from '../../../session/loot-intents.js';
import { fitsSlot, dollTip, DRAG_WORN, pieceSlotOf } from './doll.js';
import { askElsewhere } from './elsewhere.js';
import { skillsOf, bagOf } from '../../../session/item-sections.js';
import { stopBury, namedBlock, burnNamed, cookTarget } from './bury.js';
import { equipUpgrades } from '../../widgets/upgrade-line.js';
import { wearBlock, huntGear, huntBase, huntOps } from '../../gear-gate.js';
import { levelOf } from '../../../session/character-sections.js';
import { unlockRing } from './key-ring.js';
import { bundleOutfitOf, bundleUseBlock, armBundle, useBundle } from './outfit-bundle.js';
import { actPlanCopy } from './plan-copy.js';
import { text, attr } from '../../../render/paint.js';
import { heroGroundOf } from '../../widgets/first-target.js';
import { armAsk, askStands, dropAsk, leaveAsks } from '../../armed-ask.js';
import { freePiecesOf } from '../../../session/piece-sections.js';
import { wearPiece, sellPiece } from '../../../session/piece-intents.js';
import { pieceSuits } from '../../piece-suits.js';
import { huntEquip } from '../../../session/hunt-equip-intents.js';
import { actImbue, actCarry } from './slot-doors.js';

const heroLevel = (cs) => { const lv = levelOf(cs); return lv ? lv.level : null; };

export const INVENTORY_EVENTS = Object.freeze(['input', 'keydown', 'contextmenu', 'pointerdown', 'pointerup', 'pointercancel',
  'dragstart', 'dragover', 'dragleave', 'drop', 'dragend', 'mouseover', 'mouseout']);
/** A bag stack in a drag (the action bar and the doll read it). */
export const DRAG_TYPE = 'application/x-hearthrise-item';
const LONG_PRESS_MS = 500;
/* "Link in chat": the item's id goes into the account's chat draft (ctx.account.social, src/social/chat-store.js
   addLink — the name and rarity render from the catalogue) and the chat shows. False when chat is not connected. */
const linkInChat = (ctx, id) => { const s = ctx.account && ctx.account.social; if (!s || !s.chat.addLink(id)) return false; ctx.show('chat'); return true; };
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
    qty: st.qty.get(id) || 0,
    bid: st.shop ? (st.shop.bids.has(id) ? st.shop.bids.get(id) : null) : undefined,
    worn: slot ? (st.eq[slot] || null) : undefined,
    locked: !!(st.rules && st.rules.locked.has(id)),
    rule: st.rules ? (st.rules.loot[id] || 'keep') : null,
    offers: st.shop ? st.shop.offers : null,
    skills: skillsOf(st.cs),
    level: heroLevel(st.cs),
    equipment: st.eq,
    ground: heroGroundOf(st.cs),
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
async function equipAndTidy(cs, ops) {
  const ans = await cs.edgeIntent('equip', { equip: ops });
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
  const dropped = handsDropped(slot, ops, st.eq);
  if (dropped && !askStands(sc, handsKey(slot, id))) {
    sc.menu = null;
    armAsk(sc, handsKey(slot, id), t('bag.unequips_hands', { item: itemName(dropped) }), at || null);
    repaint();
    return Promise.resolve({ ok: false, error: 'armed' });
  }
  dropAsk(sc);
  const said = id ? styleWords(st.eq, ops) : null;
  sc.wearing = { slots: [slot], items: id ? [id] : [] };
  return send(st, repaint, async () => {
    try { return await equipAndTidy(st.cs, ops); } finally { sc.wearing = null; }
  /* a new way to fight is said on the window's own line: the stack the press was on has left the bag */
  }, id ? t('bag.equipping') : t('bag.taking_off'), said ? () => said : null, said ? null : at);
}

/* A TRAIT PIECE (1072-piece-verbs.sql): one of the account's free pieces, as the server's `pieces` section holds it now. */
const freePiece = (st, id) => freePiecesOf(st.cs).find((p) => p.id === id) || null;

/** Wear a free piece in `slot`: ONE hr_piece_wear, unless the server's sections already say it would be refused (gear-gate.js). The slot
    carries the pending mark until the answer's envelope lands; the doll shows the piece only from it. */
function wearPieceIn(st, repaint, slot, id) {
  const sc = st.sc, p = freePiece(st, id);
  if (sc.pending || !p) return;
  const why = huntGear(st.cs) ? t('bag.hunt_rares_town') : wearBlock(st.cs, p.base, slot);   // a Rare is the account's: town only
  if (why) { say(st, repaint, why, 'slot'); return; }
  sc.sellPiece = null;
  sc.wearing = { slots: [slot], items: [] };
  send(st, repaint, async () => { try { return await wearPiece(st.account, st.cs, p, slot); } finally { sc.wearing = null; } }, t('bag.equipping'), null, 'slot');
}

/** EQUIP ON THE HERO IT SUITS (doll.js pieceSuitWords): the same ONE hr_piece_wear, sent for that hero of the account, who must be in town as
    for any wear; the server's refusal is said as its own. The viewed hero's row answers. */
function wearPieceOn(st, repaint, id) {
  const sc = st.sc, p = freePiece(st, id);
  const suit = p && st.account && typeof st.account.characters === 'function' ? pieceSuits(st.account.characters(), p, st.cs) : null;
  if (sc.pending || !suit || suit.mine) return;
  const slot = pieceSlotOf(p);
  const why = huntGear(suit.cs) ? t('bag.piece_suit_hunting', { name: suit.name }) : wearBlock(suit.cs, p.base, slot);
  if (why) { say(st, repaint, why, 'slot'); return; }
  sc.sellPiece = null;
  send(st, repaint, () => wearPiece(st.account, suit.cs, p, slot), t('bag.equipping'), () => t('bag.piece_worn_on', { name: suit.name }), 'slot');
}

/** Sell a free piece to the store: the first press says the server's price, the second sends ONE hr_piece_sell at it (a Rare is never
    sold unasked, Tyler 2026-10-14). The piece leaves the screen only with the answer's envelope. */
function sellPieceAt(st, repaint, id) {
  const sc = st.sc, p = freePiece(st, id);
  if (sc.pending || !p || p.sell === null) return;
  if (sc.sellPiece !== p.id) { sc.sellPiece = p.id; repaint(); return; }
  sc.sellPiece = null;
  send(st, repaint, () => sellPiece(st.account, st.cs, p), t('bag.selling'), () => t('bag.piece_sold', { gold: gold(p.sell) }), 'slot');
}

function doEat(st, id, repaint) {
  const why = eatBlock(st.cs, id);
  if (why) say(st, repaint, why, 'pick:' + id);
  else send(st, repaint, () => st.cs.edgeIntent('eat', { item: id }), 'Eating…');
}

function doPrimary(st, id, repaint) {
  const cs = st.cs;
  const k = kindOf(id);
  if (k === 'gear') {
    const slot = equipSlotFor(id, huntGear(cs) ? huntBase(cs) : st.eq);   // a hunt's pair slot counts the pieces on their way
    if (slot) wear(st, repaint, slot, id, 'pick:' + id);
  } else if (k === 'food' && !foodToBar(st, id)) doEat(st, id, repaint);
  /* loading ammo is wearing it in the quiver (state.js primaryOf) */
  else if (barKind(id) === 'ammo' && st.eq.ammo !== id) wear(st, repaint, 'ammo', id, 'pick:' + id);
  else if (barKind(id) && st.bar && barIndexOf(cs, id) < 0) {
    send(st, repaint, () => assignToBar(cs, id), 'Putting it on the bar…');
  } else if (namedFuelOf(id)) doNamed(st, id, repaint);
  /* the strip's press is the one it shows (state.js primaryOf): Use while the bundle can be used, Sell once the server says it is owned */
  else if (bundleOutfitOf(id) && !bundleUseBlock(cs, id)) doBundle(st, id, repaint);
  /* a raw food a Cooking job takes: Cook opens that job's row in the Work window (Enter on the strip; a press follows the link itself) */
  else if (cookTarget(id)) goCook(st, id);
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

/* Burn ONE named fuel in the Great Hearth (bury.js burnNamed): refused here only for what the screen already knows. */
function doNamed(st, id, repaint) {
  const why = namedBlock(st.cs, id);
  if (why) { say(st, repaint, why, 'pick:' + id); return; }
  burnNamed(st.account, st.cs, id, (fn, busy, done) => send(st, repaint, fn, busy, done, 'pick:' + id));
}

function doStopBury(st, repaint) {
  stopBury(st.cs, st.sc, (fn, busy, done) => send(st, repaint, fn, busy, done));
}

function askSell(st, ids, label, repaint) {
  st.sc.menu = null;
  st.sc.confirm = confirmFor(st, ids, label);
  repaint();
}

function doSell(st, repaint) {
  const c = st.sc.confirm;
  if (!c || c.empty) return;
  if (saleMoved(c.plan, st.items, st.shop ? st.shop.bids : null)) { st.sc.confirm = null; repaint(); return; }
  const cs = st.cs;
  const lines = c.plan.lines;
  st.sc.confirm = null;
  send(st, repaint, () => cs.edgeIntent('vendor_sell_many', { lines }), t('bag.selling'), (r) => {
    clearSelection(st.sc);   // the action is done with it
    return r && Number.isSafeInteger(r.paid) ? 'The shop paid ' + gold(r.paid) + '.' : 'Sold.';
  });
}

function doLock(st, id, repaint) {
  if (!st.rules) { say(st, repaint, t('bag.locks_reading')); return; }
  const on = !st.rules.locked.has(id);
  send(st, repaint, () => st.cs.lockItem(id, on), on ? 'Locking…' : 'Unlocking…');
}

/* ONE bulk ask over the selection (storage-intents.js): all of it went, or none did. On ok the selection is done with
   (settleSelection) and the line says the server's count; a refusal keeps the selection, since nothing moved, and its
   words are the server's (refusalText names the stack it stopped on). Everything repaints from the re-read envelope. */
function bulk(st, repaint, ask, busy, saidKey) {
  send(st, repaint, async () => { const r = await ask(); settleSelection(st.sc, r); return r; }, busy, (r) => t(saidKey, { count: r.count }));
}

/* Deposit the selection: ONE hr_bank_move_many, every stack whole at the server's count. Refused here only for what the
   screen already knows (the chest is at home and the hero is out: the Storage window's own rule). */
function doDeposit(st, repaint) {
  const ids = selectedIds(st.sc, st.items);
  if (!ids.length) return;
  const h = huntOf(st.cs);
  if (h && !h.ended) { say(st, repaint, storeAwayWords(st.cs)); return; }
  bulk(st, repaint, () => moveStorageMany(st.account, st.cs, ids, 'deposit'), t('bag.putting_away'), 'bag.put_away');
}

/* Lock the selection (Unlock when every stack in it is locked): ONE hr_item_lock_many over the stacks not there yet. */
function doLockMany(st, repaint) {
  const ids = selectedIds(st.sc, st.items);
  if (!ids.length) return;
  if (!st.rules) { say(st, repaint, t('bag.locks_reading')); return; }
  const on = !ids.every((id) => st.rules.locked.has(id));
  const todo = ids.filter((id) => st.rules.locked.has(id) !== on);
  bulk(st, repaint, () => lockItems(st.account, st.cs, todo, on), on ? t('bag.locking') : t('bag.unlocking'), on ? 'bag.locked_n' : 'bag.unlocked_n');
}

/* The item's loot plan or its pickup filter: ONE hr_loot_rule_set. "Don't pick up" pressed again goes back to Keep in bag. */
function doRule(st, id, rule, repaint) {
  if (!st.rules) return;
  const now = st.rules.loot[id] || 'keep';
  const next = rule === 'ignore' && now === 'ignore' ? 'keep' : rule;
  if (next === now) { st.sc.menu = null; repaint(); return; }
  send(st, repaint, () => st.cs.setLootRule(id, next), next === 'ignore' ? 'Saving: don\'t pick it up…' : 'Saving the loot plan…');
}

/* Dispatch loot: the server runs every plan on the bag; its one answer is the line. */
function doDispatch(ctx, st, repaint) {
  send(st, repaint, () => dispatchLoot(ctx.account, st.cs), 'Dispatching loot…', (r) => dispatchWords(r.dispatch));
}

/* ── The context menu: built when it opens, beside the stack ── */
function openMenu(ctx, body, st, id, at, repaint) {
  hideTip(ctx.doc);
  const sc = st.sc;
  sc.cursor = id;
  sc.menu = { id };
  const k = kindOf(id);
  const locked = !!(st.rules && st.rules.locked.has(id));
  const bi = barIndexOf(st.cs, id);
  const off = (on) => (on && !sc.pending ? '' : ' disabled');
  /* An entry that is off says why on its own visible line under it (Tyler 10-25: "if I try to do something and can't,
     tell me why"; a title is not enough on a phone). A press in flight says nothing: the window's line shows it. */
  const item = (act, label, on, extra, why) => '<button type="button" role="menuitem" class="hw-mi" data-hs-act="' + act + '"' + (extra || '') + off(on) + '>' + esc(label) + '</button>'
    + (!on && why ? '<small class="hw-mi-why" data-why="' + act + '">' + esc(why) + '</small>' : '');
  let h = '<b class="hw-menu-title">' + esc(itemName(id)) + '</b>';
  /* ammo a weapon looses loads into the quiver (state.js primaryOf) */
  const loads = barKind(id) === 'ammo' && st.eq.ammo !== id;
  const block = k === 'gear' || loads ? wearBlock(st.cs, id) || (equipSlotFor(id, st.eq) ? '' : itemName(id) + ' does not go in any slot.') : '';
  if (k === 'gear' || loads) h += item('m-equip', t('controls.equip'), !block, '', block);
  const eatWhy = k === 'food' ? eatBlock(st.cs, id) : '';
  if (k === 'food') h += item('m-eat', 'Eat', !eatWhy, '', eatWhy);
  const nf = namedFuelOf(id);
  const nfWhy = nf ? namedBlock(st.cs, id) : '';
  if (nf) h += item('m-hearth', 'Burn', !nfWhy, '', nfWhy);
  /* an outfit's bundle: Use owns the outfit for this hero (off, with why, once the server says it owns it already) */
  const ubWhy = bundleOutfitOf(id) ? bundleUseBlock(st.cs, id) : '';
  if (bundleOutfitOf(id)) h += item('m-use', t('controls.use'), !ubWhy, '', ubWhy);
  /* a raw food: Cook opens its Cooking job in the Work window (goCook, through the window manager's one door: goto.js) */
  const ck = cookOf(id);
  if (ck) h += item('m-cook', ck.name, true);
  if (barKind(id)) h += item('m-bar', bi >= 0 ? 'On the bar (key ' + barKeyLabel(bi) + ')' : 'Put on the bar', !!st.bar && bi < 0, '', st.bar ? '' : 'Loading the bar…');
  const sellWhy = locked ? '' : !st.shop ? 'Loading the shop…' : st.shop.bids.has(id) ? '' : 'Shop won\'t buy this';
  /* "Sell now", never a second "Sell": the Loot plan below holds Sell too (UI audit 2026-11-18) */
  h += item('m-sell', t('controls.sell_now'), !locked && !sellWhy, '', locked ? 'Locked · Unlock first' : sellWhy);
  h += item('m-market', t('controls.list_on_market'), !locked, '', locked ? 'Locked · Unlock first' : '');
  h += item('m-lock', locked ? t('controls.unlock') : t('controls.lock'), !!st.rules);
  h += item('m-select', sc.sel.has(id) ? t('controls.deselect') : t('controls.select'), true);
  h += item('m-link', 'Link in chat', !!(ctx.account && ctx.account.social));
  /* The loot plan (what Dispatch loot does with it), then the pickup filter: the current one pressed, a plan the
     server would refuse for this item off with its reason on its own visible line (loot-dispatch.js planBlock). */
  const rule = st.rules ? (st.rules.loot[id] || 'keep') : null;
  const bids = st.shop ? st.shop.bids : null;
  const choice = ([v, w]) => {
    const why = planBlock(id, v, bids) || (st.rules ? '' : 'Loading loot plans…');
    return item('m-rule', w, !!st.rules && !why, ' data-rule="' + v + '" aria-pressed="' + (rule === v) + '"', why);
  };
  for (const [group, words] of [['plan', 'Loot plan'], ['pickup', 'On pickup']]) {
    h += '<span class="hw-menu-sub">' + words + '</span><span class="hw-menu-rules" role="group" aria-label="' + words + '">'
      + LOOT_CHOICES.filter((c) => c[2] === group).map(choice).join('') + '</span>';
  }
  /* The bag's own menu: its repaint closes only this one, never a menu another surface opened (float-menu.js). */
  sc.menuOwner = {
    onAct: (action, e, b) => actInventory(ctx, body, action, e, b, repaint),
    onClose: () => { if (sc.menu) { sc.menu = null; repaint(); } },
    alive: () => body.isConnected,
  };
  openFloatMenu(ctx.doc, h, at, sc.menuOwner);
  repaint();
}

function closeMenu(ctx, st) { if (!st.sc.menu) return false; closeFloatMenu(ctx.doc, st.sc.menuOwner || null); return true; }

/* ── Selection (selection.js) and the cursor ── */
function focusCursor(body, st, ctx) {
  const li = st.sc.cursor && body.querySelector('.hw-pocket[data-item="' + st.sc.cursor + '"]');
  if (li) { li.focus({ preventScroll: false }); tipFor(ctx, st, li); }
}

/* Arrow keys move the cursor through the grid by its real column count. */
function moveCursor(body, st, key) {
  const ids = st.shown.map((r) => r.id);
  if (!ids.length) return;
  const grid = body.querySelector('.hw-pockets');
  const first = grid.firstElementChild;
  const cols = first ? Math.max(1, Math.round(grid.clientWidth / (first.offsetWidth + 2))) : 1;
  const at = Math.max(0, ids.indexOf(st.sc.cursor));
  const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -cols, ArrowDown: cols }[key];
  st.sc.cursor = ids[Math.max(0, Math.min(ids.length - 1, (st.sc.cursor ? at + step : 0)))];
}

function onKey(ctx, body, st, ev, el, repaint) {
  const sc = st.sc;
  const k = ev.key;
  if (el.classList.contains('hw-q')) {
    if (k === 'Escape' && sc.query) { sc.query = ''; el.value = ''; repaint(); return true; }
    if (k === 'ArrowDown' || k === 'Enter') { if (!sc.cursor && st.shown.length) sc.cursor = st.shown[0].id; repaint(); focusCursor(body, st, ctx); return true; }
    return false;
  }
  if (sc.menu && k === 'Escape') { closeMenu(ctx, st); focusCursor(body, st, ctx); return true; }
  const mods = { ctrl: ev.ctrlKey || ev.metaKey, shift: ev.shiftKey };
  /* Ctrl+A anywhere in the window but the search box is the selection's, never the page's text: the browser's own
     select-all is stopped here (visual gate v0.2.123: the item column and the Dispatch lines went blue). */
  if (mods.ctrl && k.toLowerCase() === 'a') { ev.preventDefault(); selectKey(sc, k, mods, st.shown); repaint(); return true; }
  /* A button or a select keeps its own keys (Enter, Space); only Escape is the Inventory's: the confirmation, then the selection. */
  if (!el.classList.contains('hw-pocket') && !el.classList.contains('hw-inv')) {
    if (sc.confirm && k === 'Escape') { sc.confirm = null; repaint(); return true; }
    if (k === 'Escape' && selectKey(sc, k, mods, st.shown)) { repaint(); return true; }
    return false;
  }
  if (sc.confirm && k === 'Escape') { sc.confirm = null; repaint(); return true; }
  if (k === '/' || (mods.ctrl && k.toLowerCase() === 'f')) { body.querySelector('.hw-q').focus(); return true; }
  if (selectKey(sc, k, mods, st.shown)) { repaint(); return true; }   // Escape: none; Ctrl+A: all shown, or none
  if (ev.ctrlKey || ev.metaKey || ev.altKey || sc.menu) return false;
  /* an arrow moves the cursor; with Shift it also takes the range from the anchor (or the cursor it left) to there */
  if (/^Arrow/.test(k)) { ev.preventDefault(); const from = sc.cursor; moveCursor(body, st, k); if (mods.shift && sc.cursor) rangeTo(sc, sc.cursor, st.shown, { from }); repaint(); focusCursor(body, st, ctx); return true; }
  const id = sc.cursor && st.qty.has(sc.cursor) ? sc.cursor : null;
  if (!id) return false;
  if (k === 'Enter') { if (sc.confirm) doSell(st, repaint); else doPrimary(st, id, repaint); return true; }
  if (k === ' ') { toggleSelect(sc, id); repaint(); return true; }
  if (k === 'Delete') { const sel = selectedIds(sc, st.items); askSell(st, sel.length ? sel : [id], sel.length ? t('controls.sell_selected') : t('controls.sell'), repaint); return true; }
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
    else say(st, repaint, itemName(id) + ' does not go in that slot.', 'slot');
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
  if (type === 'mouseover' && (action === 'slot' || action === 'fit-row')) { dollTip(ctx, st, el, action); return false; }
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
  if (type !== 'click') return false;
  if (action === 'slot') { const s = el.getAttribute('data-slot'); sc.slot = sc.slot === s ? null : s; sc.msg = ''; sc.msgAt = null; repaint(); return true; }
  if (action === 'wear' && sc.slot) { wear(st, repaint, sc.slot, el.getAttribute('data-item'), 'slot'); return true; }
  if (action === 'unequip' && sc.slot && st.eq[sc.slot]) { wear(st, repaint, sc.slot, null, 'slot'); return true; }
  if (action === 'wear-piece' && sc.slot) { wearPieceIn(st, repaint, sc.slot, el.getAttribute('data-piece')); return true; }
  if (action === 'wear-piece-on' && sc.slot) { wearPieceOn(st, repaint, el.getAttribute('data-piece')); return true; }
  if (action === 'sell-piece' && sc.slot) { sellPieceAt(st, repaint, el.getAttribute('data-piece')); return true; }
  if (action === 'imbue' && sc.slot) return actImbue(ctx, st, action, el, repaint);   // the slot's imbuement (imbue-line.js)
  if (action.startsWith('carry-') && sc.slot) return actCarry(st, action, el, repaint, (fn, busy, done, at) => send(st, repaint, fn, busy, done, at));
  /* the Rares strip under the bag: a piece opens its slot's line, where its Equip and Sell are (doll.js patchPieceFits) */
  if (action === 'piece-open') {
    const s = pieceSlotOf(freePiece(st, el.getAttribute('data-piece')));
    if (s) { sc.slot = s; sc.sellPiece = null; sc.msg = ''; sc.msgAt = null; repaint(); }
    return true;
  }
  return false;
}

const DOLL_ACTS = new Set(['slot', 'fit-row', 'wear', 'unequip', 'wear-piece', 'wear-piece-on', 'sell-piece', 'piece-open', 'imbue', 'carry-piece', 'carry-to']);

function onPocket(ctx, body, st, action, ev, el, repaint) {
  const sc = st.sc;
  const type = ev.type;
  const id = el.getAttribute('data-item');
  if (type === 'mouseover') { tipFor(ctx, st, el); if (action === 'pocket') commitSeen(st.cs, [id]); return false; }
  if (type === 'mouseout') { if (!el.contains(ev.relatedTarget)) hideTip(ctx.doc); return false; }
  if (action === 'loot-row') return false;
  if (type === 'dragstart') { hideTip(ctx.doc); ev.dataTransfer.setData(DRAG_TYPE, id); ev.dataTransfer.setData('text/plain', itemName(id)); ev.dataTransfer.effectAllowed = 'copy'; return false; }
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
  if (ev.shiftKey && chatOpen(ctx) && linkInChat(ctx, id)) return true;   // Shift+click links it into an open chat
  /* plain: this one (or none, with none selected); Ctrl: toggled; Shift: the range from the anchor (selection.js). A finger has no
     Ctrl: once a selection stands (the long-press menu's Select starts one) a tap toggles, as a phone's file list does. */
  pressSelect(sc, id, st.shown, { ctrl: ev.ctrlKey || ev.metaKey || (!!sc.touch && sc.sel.size > 0), shift: ev.shiftKey });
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
  if (type === 'keydown') return onKey(ctx, body, st, ev, el, repaint);
  if ((type === 'dragover' || type === 'drop') && (action === 'pocket' || action === 'grid')) return onGridDrag(st, ev, repaint);
  if (DOLL_ACTS.has(action)) return onDoll(ctx, st, action, ev, el, repaint);
  if (action === 'pocket' || action === 'loot-row') return onPocket(ctx, body, st, action, ev, el, repaint);
  if (type === 'input' && action === 'search') { sc.query = el.value.slice(0, 40); repaint(); askElsewhere(ctx, sc.query, repaint); return false; }
  if (type === 'change' && action === 'sort') { setPref(st.cs, 'sort', el.value); return false; }
  if (type === 'change' && action === 'cat-pick') { setPref(st.cs, 'cat', el.value); return false; }
  if (type === 'change' && action === 'rule') { doRule(st, el.getAttribute('data-item'), el.value, repaint); return false; }
  if (type === 'change' && action === 'advanced') { setPref(st.cs, 'advanced', el.checked); return false; }
  if (type !== 'click') return false;
  const cur = sc.cursor && st.qty.has(sc.cursor) ? sc.cursor : null;
  switch (action) {
    case 'tab': sc.tab = el.getAttribute('data-tab'); sc.menu = null; leaveAsks('inventory'); hideTip(ctx.doc); repaint(); return true;
    case 'cat': setPref(st.cs, 'cat', el.getAttribute('data-cat')); return true;
    case 'primary': if (cur) doPrimary(st, cur, repaint); return true;
    case 'more': if (cur) { const r = el.getBoundingClientRect(); openMenu(ctx, body, st, cur, { x: r.left, y: r.bottom + 4 }, repaint); } return true;
    case 'sell-sel': askSell(st, selectedIds(sc, st.items), t('controls.sell_selected'), repaint); return true;
    case 'deposit-sel': doDeposit(st, repaint); return true;
    case 'lock-sel': doLockMany(st, repaint); return true;
    case 'clear-sel': clearSelection(sc); repaint(); return true;
    case 'dispatch': doDispatch(ctx, st, repaint); return true;
    case 'plan-copy': case 'plan-copy-yes': case 'plan-copy-no': return actPlanCopy(ctx, st, action, el, repaint);
    case 'sell-cat': askSell(st, st.shown.map((r) => r.id), 'Sell all', repaint); return true;
    case 'select-outgrown': selectOutgrown(sc, st.outgrown, st.rules ? st.rules.locked : null); sc.confirm = null; repaint(); return true;
    case 'confirm-yes': doSell(st, repaint); return true;
    case 'confirm-no': sc.confirm = null; repaint(); return true;
    case 'bury-stop': doStopBury(st, repaint); return true;
    case 'equip-upgrades': sc.menu = null; equipUpgrades(st.cs, sc, repaint, st.upgrade, st.account); return true;
    case 'ring-unlock': unlockRing(st, repaint); return true;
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
    case 'm-use': doBundle(st, id, repaint, el); return true;
    case 'm-bar': send(st, repaint, () => assignToBar(st.cs, id), 'Putting it on the bar…'); return true;
    case 'm-sell': askSell(st, [id], t('controls.sell'), repaint); return true;
    case 'm-market': closeMenu(ctx, st); offerForSale(ctx, id, 'bag'); return true;
    case 'm-lock': doLock(st, id, repaint); return true;
    case 'm-select': toggleSelect(sc, id); sc.menu = null; repaint(); return true;
    case 'm-link': linkInChat(ctx, id); closeMenu(ctx, st); return true;
    case 'm-rule': doRule(st, id, el.getAttribute('data-rule'), repaint); return true;
    default: return false;
  }
}
