// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/storage-iron/over.js — WHAT LIES OVER THE OPEN CHEST (?ui=iron): the chest that can be built and its price, Expand Storage's
// question, Rename Chest, and Equip Rare with a hero a row.
//
// Every price, count and requirement is the server's (`depot`, `home`); a question stands only while its price does. Markup and the
// words that stop a press live here; ../storage-iron.js sends.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/chests.js';
import { IK } from '../../../render/iron-kit.js';
import { gold, whole } from '../../../render/format.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { t } from '../../../render/player-text.js';
import { bagOf, equipmentOf, goldOf, nameOf } from '../../../session/item-sections.js';
import { homeOf } from '../../../session/home-sections.js';
import { wornPieceOf } from '../../../session/piece-sections.js';
import { wearBlock } from '../../gear-gate.js';
import { rowsFor } from '../../item-verdicts.js';
import { pieceName, standingWord } from '../../piece-words.js';
import { itemIconHtml, itemName } from '../../widgets/bits.js';
import { pieceSlotOf } from '../inventory/doll.js';
import { fullName } from './model.js';

const LOSS = Object.freeze({ tone: 'loss' }), GOLD = Object.freeze({ tone: 'gold' });
const change = (a, b) => whole(a) + ' → ' + whole(b);

/** What the next chest asks: { rows, ok }, each short thing in the loss color. Pure over the sections. */
export function nextNeeds(cs, store, bank) {
  const n = store.next, purse = goldOf(cs), home = homeOf(cs), bag = bagOf(cs) || [];
  const tier = home && home.tiers.find((x) => x.tier === n.tier);
  const held = (id) => [bag, bank].reduce((s, l) => s + ((l.find((r) => r.id === id) || { qty: 0 }).qty), 0);
  const homeShort = !!home && home.tier < n.tier, short = purse !== null && purse < n.gold;
  /** @type {[string, string, object?][]} */
  const rows = [[t('chests.slots'), change(store.cap, store.cap + n.stacks)]];
  if (tier) rows.push([t('chests.requires'), tier.name, homeShort ? LOSS : undefined]);
  rows.push([t('chests.price'), gold(n.gold), short ? LOSS : GOLD]);
  for (const i of n.items) rows.push([itemName(i.id), whole(held(i.id)) + ' / ' + whole(i.qty), held(i.id) < i.qty ? LOSS : undefined]);
  if (purse !== null) rows.push(short ? [t('chests.gold_needed'), gold(n.gold - purse), LOSS] : [t('chests.gold_left'), gold(purse - n.gold), GOLD]);
  return { rows, ok: n.canBuild && !homeShort && purse !== null && !short && n.items.every((i) => held(i.id) >= i.qty) };
}

/** The press that opens the next chest's page, and buys it there. */
export const growLabel = (n) => t('chests.grow', { n: whole(n.stacks), price: gold(n.gold) });

/** The chest that can be built, on its own page: the drawing, and what it asks. */
export const nextHtml = (cs, store, bank, art) => '<i class="stg-buy-art is-' + art + '" aria-hidden="true"></i><div class="stg-buy-rows">'
  + nextNeeds(cs, store, bank).rows.map(([k, v, o]) => IK.row(k, v, o)).join('') + '</div>';

const box = (title, inner, cls = '') => '<div class="stg-panel ik-panel ' + cls + '"><h4 class="stg-panel-h">' + esc(title) + '</h4>' + inner + '</div>';

/** Expand Storage's question at the price asked, or '' once it moved: `ask` { id, gold }. The confirmation's role stands on the box. */
export function askHtml(cs, store, ask) {
  const n = store.next;
  if (!n || n.chest !== ask.id || n.gold !== ask.gold) return '';
  const q = t('chests.grow_ask', { n: whole(n.stacks), price: gold(n.gold) });
  return '<div class="hw-confirm is-on stg-panel ik-panel" role="alertdialog" aria-label="' + esc(q) + '"><h4 class="stg-panel-h">' + esc(n.name) + '</h4><p class="hw-confirm-q">' + esc(q) + '</p>'
    + n.items.map((i) => IK.row(t('chests.grow_used', { item: itemName(i.id) }), whole(i.qty))).join('') + IK.row(t('chests.gold_left'), gold((goldOf(cs) || 0) - n.gold), GOLD)
    + '<div class="hw-confirm-do">' + IK.btn(t('controls.cancel'), { act: 'over-no' }) + IK.btn(t('chests.grow_do'), { primary: true, act: 'over-yes' }) + '</div></div>';
}

/** Rename Chest. The field's count and its why are the window's to patch (../storage-iron.js), so a redraw never takes what was typed. */
export function renameHtml(chest) {
  return box(t('chests.rename'), '<div class="stg-name"><input type="text" class="hh-num" data-hs-act="name" maxlength="20" autocomplete="off" spellcheck="false" value="' + esc(fullName(chest)) + '" aria-label="' + esc(t('chests.rename_field')) + '">'
    + '<span class="stg-name-n"></span></div><p class="stg-name-why" role="status" aria-live="polite"></p>'
    + '<div class="stg-acts">' + IK.btn(t('controls.cancel'), { act: 'over-no' }) + IK.btn(t('chests.rename_back'), { act: 'name-back', off: !chest.name })
    + IK.btn(t('chests.rename_do'), { primary: true, act: 'name-go' }) + '</div>', 'is-name');
}

/** EQUIP RARE: every open hero, what the piece replaces or why it can't go on, the one it is Recommended for marked (../../item-verdicts.js). */
export function equipHtml(ctx, heroes, p, busy) {
  const rows = new Map(rowsFor(p, heroes).map((r) => [r.hero.slot, r]));
  return box(t('chests.equip'), '<div class="stg-eq-item"><span class="ik-sock v0">' + itemIconHtml(ctx.glyphs, p) + '</span><span><b class="is-' + esc(p.rarity) + '">' + esc(standingWord(p) + ' ' + pieceName(p)) + '</b><small>' + esc(t('chests.equip_from')) + '</small></span></div>'
    + heroes.map((h) => {
      const row = rows.get(h.slot), slot = (row && row.slot) || pieceSlotOf(p), why = wearBlock(h, p.base, slot, p.id), eq = equipmentOf(h) || {}, on = eq[slot] ? wornPieceOf(h, slot) : null;
      const line = why || (eq[slot] ? t('chests.equip_over', { item: on ? pieceName(on) : itemName(eq[slot]) }) : t('chests.equip_empty'));
      return '<div class="stg-eq"><span><b>' + esc(nameOf(h) || '') + '</b>' + (row && row.verdict === 'best' && !why ? '<em>' + esc(t('chests.equip_best')) + '</em>' : '') + '<small' + (why ? ' class="is-loss"' : '') + '>' + esc(line) + '</small></span>'
        + IK.btn(t('controls.equip'), { act: 'equip-on', off: !!why || busy, attrs: Object.assign({ 'data-slot': h.slot }, why ? { title: why } : null) }) + '</div>';
    }).join('') + '<div class="stg-acts">' + IK.btn(t('controls.close'), { act: 'over-no' }) + '</div>', 'is-equip');
}
