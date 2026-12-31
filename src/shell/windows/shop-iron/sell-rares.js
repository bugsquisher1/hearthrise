// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/shop-iron/sell-rares.js — MANY RARES IN ONE SALE on the Sell tray (?ui=iron; a player's ask, 2026-12-27).
//
// `view.rares`: the ids picked, or null while nothing is being picked. Select Spare Rares starts it with the ones no hero has a use for
// (spare-rares.js); Ctrl or Shift on a square starts it as in the Inventory. While it stands a plain press adds a square or takes it out. The counter
// lists what is picked, what the Shop pays and today's sales left: with more picked than that, the dearest go. One question, then ONE hr_piece_sell_many.
//   rareStacks(sales)      the tray's squares: identical Rares as one, [{ key, head, all: [sale], n, price, why }]
//   pickRare(...)          one press on a square; true when it was a pick
//   salePicked(...)        { list, total, over }: what the sale takes of the picked
//   manyHtml(...)          the counter        manyAsk(...)   the question        actMany(...)   its presses
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/stall.js';
import '../../../data/text/late/salvage.js';
import { IK } from '../../../render/iron-kit.js';
import { gold, whole } from '../../../render/format.js';
import { t } from '../../../render/player-text.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { itemIconHtml } from '../../widgets/bits.js';
import { buybackNote } from '../../buyback-note.js';
import { pieceName } from '../../piece-words.js';
import { pickWords } from '../inventory/rare-picks.js';
import { stackPieces } from '../inventory/doll.js';
import { MOST } from '../../../session/salvage.js';
import { forWords, isSalvage, salvageRows } from '../../salvage-words.js';
import { saidHtml } from './parts.js';
import { spareRares } from './spare-rares.js';

/** Identical Rares stand as one square; `sales` is shop.js pieceSales. Pure. */
export function rareStacks(sales) {
  const by = new Map(sales.pieces.map((s) => [s.piece.id, s]));
  return Array.from(stackPieces(sales.pieces.map((s) => s.piece)).of.values()).map((l) => ({ key: 'piece:' + l[0].id, head: l[0], all: l.map((p) => by.get(p.id)), n: l.length, price: l[0].sell, locked: l[0].locked }));
}
const open = (stack) => !stack.locked && stack.price !== null;
const idsOf = (stack) => stack.all.map((s) => s.piece.id);

/** How many of a square's Rares are picked. */
export const pickedOf = (view, stack) => (view.rares ? idsOf(stack).filter((id) => view.rares.has(id)).length : 0);

/** A press on the square `key`: a pick while picking, or with Ctrl or Shift; else false, and the square opens. */
export function pickRare(view, stacks, key, ev) {
  const at = stacks.findIndex((s) => s.key === key), ctrl = !!ev && (ev.ctrlKey || ev.metaKey), shift = !!ev && ev.shiftKey;
  if (at < 0 || !(view.rares || ctrl || shift)) return false;
  const picks = view.rares || (view.rares = new Set()), from = shift ? stacks.findIndex((s) => idsOf(s).includes(view.anchor)) : -1;
  view.good = null;
  if (from >= 0) {
    for (const s of stacks.slice(Math.min(from, at), Math.max(from, at) + 1)) if (open(s)) for (const id of idsOf(s)) picks.add(id);
  } else if (open(stacks[at])) {
    const ids = idsOf(stacks[at]), off = ids.some((id) => picks.has(id));
    for (const id of ids) if (off) picks.delete(id); else picks.add(id);
    view.anchor = ids[0];
  }
  return true;
}

/** The picked Rares still for sale, the dearest first, and as many of them as the day has left. Pure. */
export function salePicked(view, sales) {
  const all = sales.pieces.filter((s) => view.rares && view.rares.has(s.piece.id) && !s.piece.locked && s.price !== null).map((s) => s.piece).sort((a, b) => b.sell - a.sell);
  const list = all.slice(0, sales.left);
  return { all, list, total: list.reduce((n, p) => n + p.sell, 0), over: all.length - list.length };
}

/** The press that starts it, on the counter with nothing picked, or '' with no Rare to sell. */
export function startHtml(ctx, sc, sales) {
  if (!sales.pieces.some((s) => s.why === null)) return '';
  const n = spareRares(ctx).length;
  return IK.btn(n ? t('stall.pick_spare', { n: whole(n) }) : t('stall.pick_rares'), { act: 'pick-rares', off: sc.pending, cls: 'is-wide', attrs: { title: n ? t('stall.pick_spare_tip') : null } });
}

export function manyHtml(ctx, sc, view, sales) {
  const { all, list, total, over } = salePicked(view, sales);
  const lines = Array.from(stackPieces(list.length ? list : all).of.values()).map((l) => '<div class="sp-line"><span class="ik-sock v0"><span class="hw-ico">' + itemIconHtml(ctx.glyphs, l[0]) + '</span></span><b class="is-' + l[0].rarity + '">' + esc(pieceName(l[0])) + (l.length > 1 ? ' ×' + whole(l.length) : '') + '</b><span class="ik-gold">' + gold(l[0].sell * l.length) + '</span></div>').join('');
  const cs = ctx.character, salv = isSalvage(cs, all) ? all.slice(0, MOST) : [];   // no day's limit: Salvage takes every one picked, up to what one press may
  const pan = IK.sec(t('stall.rares_picked')) + (lines || IK.row(t('stall.g_rares'), t('stall.none')));
  const foot = IK.sec(t('stall.sec_sale')) + IK.row(t('stall.quantity'), over ? t('stall.of', { n: whole(list.length), total: whole(all.length) }) : whole(all.length))
    + IK.row(t('stall.shop_pays'), gold(total), { tone: 'gold' }) + IK.row(t('stall.rares_left'), whole(sales.left)) + (over ? IK.row(t('stall.over_day'), whole(over)) : '')
    + saidHtml(sc.msg) + '<div class="sp-acts is-many">' + IK.btn(list.length ? t('stall.sell_n_for', { n: whole(list.length), price: gold(total) }) : t('stall.sell'), { act: 'sell-rares', primary: list.length > 0, off: sc.pending || !list.length, cls: salv.length ? 'is-wide' : '' })
    + (salv.length ? IK.btn(forWords(cs, salv), { act: 'salvage-rares', off: sc.pending, cls: 'is-wide' }) : '')
    + IK.btn(t(all.length ? 'controls.clear' : 'controls.cancel'), { act: 'clear-rares', off: sc.pending }) + '</div>';
  return { item: null, pan, foot };
}

/** The question over the sale held (`c.rares`: ids), or null when one of them is gone or its price moved. Never "Rares" over a Signature (pickWords). */
export function manyAsk(c, sales, cs) {
  if (c.salvage) {
    const by = new Map(sales.pieces.map((s) => [s.piece.id, s.piece])), list = c.rares.map((id) => by.get(id)).filter((p) => p && !p.locked);
    return list.length === c.rares.length && isSalvage(cs, list) ? { list, q: t('salvage.ask', { item: pickWords(0, list) }), rows: salvageRows(cs, list), yes: t('salvage.salvage') } : null;
  }
  const by = new Map(sales.pieces.filter((s) => s.why === null).map((s) => [s.piece.id, s.piece])), list = c.rares.map((id) => by.get(id));
  if (list.some((p) => !p) || list.length > sales.left || list.reduce((n, p) => n + p.sell, 0) !== c.total) return null;
  return { list, q: t('stall.sell_ask', { item: pickWords(0, list), price: gold(c.total) }), note: buybackNote(list.length), rows: [[t('stall.rares_left'), whole(sales.left)]], yes: t('stall.sell') };
}

/** Its presses; true when one was its own. */
export function actMany(ctx, sc, view, sales, action, repaint) {
  if (action === 'pick-rares') { view.rares = new Set(spareRares(ctx).map((p) => p.id)); view.anchor = null; view.good = null; }
  else if (action === 'clear-rares') view.rares = null;
  else if (action === 'sell-rares') { const s = salePicked(view, sales); sc.confirm = s.list.length ? { rares: s.list.map((p) => p.id), total: s.total } : null; repaint(); return true; }
  else if (action === 'salvage-rares') { const { all } = salePicked(view, sales); sc.confirm = all.length && isSalvage(ctx.character, all) ? { rares: all.slice(0, MOST).map((p) => p.id), salvage: true } : null; repaint(); return true; }
  else return false;
  sc.confirm = null; sc.msg = '';
  repaint();
  return true;
}
