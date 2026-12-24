// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/inventory/mold.js — A HEARTH MOLD, OPENED (docs/design/hearthforged.md). ./mold-door.js loads it on the first press.
//
//     [mold]  Hearth Mold                                    a sealed one: its name and Open Mold
//             Fits            Item Level 79 or lower
//     [icon]  Raider Parts                      412 / 1,150  [bar]
//     [icon]  Beast Parts                       180 / 750    [bar]
//     [icon]  Boxwood Horn    Drops in ...       12 / 100    [bar]
//     [Add 96 Parts] [Take Parts Back]                       an empty one: Sell, and Give to a friend who was in its hunt
// The part drawn beside a type's pile is the one this account holds most of. What Add Parts puts in is worked out by the server's own rule
// (src/core/hearth-mold.js partsToAdd) from this hero's bag and Storage; the counts move only from the answer. A part imbuements use is left out of it
// and has a press of its own, once nothing else fits, that names it and asks once.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/forge.js';
import { markup } from '../../../render/paint.js';
import { IK } from '../../../render/iron-kit.js';
import { gold, whole } from '../../../render/format.js';
import { t } from '../../../render/player-text.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { moldParts, partsToAdd } from '../../../core/hearth-mold.js';
import { imbuePartUses } from '../../../data/imbue-rules.js';
import { HUNT_INDEX } from '../../../data/hunts.js';
import { bagOf, bankOf } from '../../../session/item-sections.js';
import { huntOf } from '../../../session/hunt-sections.js';
import { moldsOf } from '../../../session/piece-sections.js';
import { openRare } from '../../../session/rare-open.js';
import { givePiece, sellPiece } from '../../../session/piece-intents.js';
import { emptyMold, fillMold } from '../../../session/hearth-forge.js';
import { itemIconHtml, itemName } from '../../widgets/bits.js';
import { runIntent } from '../../intent-words.js';
import { busyWords } from '../../training-words.js';
import { armAsk, askStands, dropAsk } from '../../armed-ask.js';
import { MOLD_ART } from './mold-door.js';
import { fitsWords, ownWords, pileName } from '../../mold-words.js';

const PARTS = moldParts(), ROW = new Map(PARTS.map((p) => [p.item, p])), SPARE = new Set(imbuePartUses().keys());
const heldOf = (cs) => { const out = {}; for (const r of [...(bagOf(cs) || []), ...(bankOf(cs) || [])]) if (ROW.has(r.id)) out[r.id] = (out[r.id] || 0) + r.qty; return out; };
const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
/* the part that stands for a type: the one held most, else the first by name */
const faceOf = (p, held) => (p.kind === 'named' ? p.what : PARTS.filter((x) => x.type === p.what).sort((a, b) => (held[b.item] || 0) - (held[a.item] || 0))[0].item);
/** "Raider Parts" for a part a mold may take, '' for anything else. */
export const typeWords = (id) => (ROW.has(id) ? t('forge.type_' + ROW.get(id).type) : '');
const inMold = (m) => sum(m.mold.parts);
const askKey = (m, what) => 'mold:' + what + ':' + m.id;

/** What the two presses would put in: { add, spare: { item: n } } (spare: the imbuement parts that would still fit after `add`). Pure. */
export function addsOf(mold, held) {
  const add = partsToAdd(mold, held, { spare: SPARE, parts: PARTS }).items, all = partsToAdd(mold, held, { all: true, parts: PARTS });
  const asked = partsToAdd(mold, held, { spare: SPARE, parts: PARTS }).asked;
  return { add, spare: Object.fromEntries(asked.filter((id) => all.items[id]).map((id) => [id, all.items[id]])) };
}

const pileHtml = (ctx, p, held) => { const from = p.kind === 'named' ? ROW.get(p.what) : null, ground = from && HUNT_INDEX[from.ground]; return '<li class="hm-pile' + (p.have >= p.need ? ' is-full' : '') + '"' + (from ? '' : ' title="' + esc(t('forge.weight_tip')) + '"') + '>'
  + '<span class="hm-ico">' + itemIconHtml(ctx.glyphs, faceOf(p, held)) + '</span><span class="hm-name"><b>' + esc(pileName(p)) + '</b>' + (ground ? '<small>' + esc(t('forge.drops_in', { ground: ground.name })) + '</small>' : '') + '</span>'
  + '<span class="hm-count">' + esc(t('forge.count', { have: whole(p.have), need: whole(p.need) })) + '</span><i class="hm-bar"><i style="width:' + Math.floor((p.have / p.need) * 100) + '%"></i></i></li>'; };

function pressesHtml(st, m, held) {
  const h = huntOf(st.cs), out = !!h && !h.ended, off = out || st.sc.pending, act = (words, act, o = /** @type {{off?: boolean, primary?: boolean, attrs?: any}} */ ({})) => IK.btn(words, { act, off: off || !!o.off, primary: !!o.primary, attrs: { 'data-mold': m.id, ...(o.attrs || {}) } });
  const why = out ? '<p class="hm-why">' + esc(busyWords(st.cs, t('forge.mold'))) + '</p>' : m.escrow ? '<p class="hm-why">' + esc(t('forge.listed')) + '</p>' : '';
  if (m.unopened) return why + '<div class="hm-do">' + act(t('forge.open'), 'mold-unseal', { primary: true }) + '</div>';
  if (m.escrow) return why;
  const { add, spare } = addsOf(m.mold, held), n = sum(add), left = n ? [] : Object.keys(spare), any = inMold(m) > 0, full = m.mold.piles.every((p) => p.have >= p.need), asking = askStands(st.sc, askKey(m, 'spare'));
  return why + '<div class="hm-do">' + (left.length && !full ? '<div class="hm-spare">' + IK.row(t('forge.spare'), left.map((id) => itemName(id) + ' ×' + whole(spare[id])).join(', ')) + '</div>' : '') + (full ? '<b class="hm-ready">' + esc(t('forge.full')) + '</b>' : left.length ? '' : act(n ? t('forge.add', { count: n, n: whole(n) }) : t('forge.add_none'), 'mold-add', { primary: n > 0, off: !n }))
    + (left.length && !full ? act(asking ? t('controls.sure') : t('forge.add', { count: sum(spare), n: whole(sum(spare)) }), 'mold-spare', { primary: asking }) : '')
    + (any ? act(t('forge.take'), 'mold-take') : (m.sell === null ? '' : act(askStands(st.sc, askKey(m, 'sell')) ? t('controls.sure') : t('forge.sell', { gold: gold(m.sell) }), 'mold-sell'))
      + (m.give ? m.give.to.map((g, i) => act(t('forge.give', { name: g.name }), 'mold-give', { attrs: { 'data-to': i } })).join('') : '')) + '</div>';
}

export function patchMoldPanel(host, st, ctx, m) {
  const held = m.unopened ? {} : heldOf(st.cs);
  markup(host, '<div class="hm"><div class="hm-head"><img src="' + MOLD_ART + '" alt="" width="32" height="32" draggable="false"><div><h4 class="hm-title">' + esc(t('item.hearth_mold')) + '</h4>'
    + (m.unopened ? '' : IK.row(t('forge.fits'), fitsWords(m.mold))) + '</div></div>' + (m.unopened ? '' : '<ul class="hm-piles">' + m.mold.piles.map((p) => pileHtml(ctx, p, held)).join('') + '</ul>') + pressesHtml(st, m, held)
    + '<p class="hm-said" role="status" aria-live="polite">' + esc(st.sc.msgAt === 'mold' ? st.sc.msg : '') + '</p></div>');
}

export function actMoldPanel(st, action, el, repaint) {
  const sc = st.sc, m = moldsOf(st.cs).find((x) => x.id === el.getAttribute('data-mold'));
  if (!m || sc.pending || el.disabled) return true;
  const send = (fn, busy, done) => { sc.msgAt = 'mold'; return runIntent(sc, repaint, fn, busy, done, st.cs).then((r) => ownWords(sc, repaint, r)); };
  const asks = (what, words) => { const key = askKey(m, what); if (askStands(sc, key)) { dropAsk(sc); return false; } armAsk(sc, key, words, 'mold'); repaint(); return true; };
  if (action === 'mold-unseal') send(() => openRare(st.account, st.cs, m), t('forge.opening'), () => t('forge.opened'));
  else if (action === 'mold-add' || action === 'mold-spare') {
    const { add, spare } = addsOf(m.mold, heldOf(st.cs)), items = action === 'mold-add' ? add : spare;
    if (!Object.keys(items).length || (action === 'mold-spare' && asks('spare', t('forge.spare')))) return true;
    send(() => fillMold(st.account, st.cs, m, items), t('forge.adding'), () => t('forge.added'));
  } else if (action === 'mold-take') send(() => emptyMold(st.account, st.cs, m), t('forge.taking'), () => t('forge.taken'));
  else if (action === 'mold-sell') { if (!asks('sell', t('forge.sell_ask', { gold: gold(m.sell) }))) send(() => sellPiece(st.account, st.cs, m), t('forge.selling'), () => t('forge.sold', { gold: gold(m.sell) })); }
  else if (action === 'mold-give') { const to = m.give && m.give.to[Number(el.getAttribute('data-to'))]; if (to) send(() => givePiece(st.account, st.cs, m, to), t('forge.giving'), () => t('forge.given', { name: to.name })); }
  return true;
}
