// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/inventory/improve.js — WHAT CAN MAKE THIS ITEM BETTER, IN ONE LIST (owner 2027-01-01: "anything we can do to simplify").
//
// Temper was the Shop's, an imbuement the slot's list, a Trait's Reroll and Move under Rework, the second Trait beside the Traits. Each stands here as a
// row: what it does to this item, what it takes, its press. Only what works on the item has a row.
//
//   improveRows(st, sub, held)   the rows [{ id, title, what, cost, why, label, act, attrs }]; `held`: what holds every press off (locked, or town), said once by item-presses.js
//   improveHtml(rows, busy, held)
//   temperOf(st, sub)            the worn slot's Temper row (../temper-pane.js temperPaneOf) or null; temperRows(cs, r) its question
// Every price and count is the server's; nothing here gates: a press that is off says why in its own row.
// ════════════════════════════════════════════════════════════════════════
import { IK } from '../../../render/iron-kit.js';
import { MINUS, gold, whole } from '../../../render/format.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { t } from '../../../render/player-text.js';
import '../../../data/text/late/details.js';
import '../../../data/text/late/salvage.js';
import { TEMPER_STEPS } from '../../../data/temper.js';
import { goldOf, imbuesOf } from '../../../session/item-sections.js';
import { salvageOf, partKind } from '../../../session/salvage.js';
import { upgrades } from '../../../core/signature-upgrade.js';
import { raiseWhy, raises } from '../../salvage-words.js';
import { needGoldWords, purseShort } from '../../intent-words.js';
import { itemNameFor } from '../../widgets/bits.js';
import { temperPaneOf } from '../temper-pane.js';
import { carriesOver, rerolls } from './doll.js';

const to = (from, next) => t('salvage.to', { from: whole(from), to: whole(next) });

export function temperOf(st, sub) {
  const v = sub.slot ? temperPaneOf(st.cs) : null;
  return (v && v.rows.find((r) => r.slot === sub.slot)) || null;
}
const ranksBack = (r) => r.level + r.rank * TEMPER_STEPS.ilPerRank;
const levelLine = (r) => t('item.item_level') + ' ' + (r.kind === 'seat' ? to(r.level, ranksBack(r)) : to(r.level, r.level + TEMPER_STEPS.ilPerRank));
const saltsOf = (r) => whole(r.kits) + ' ' + itemNameFor(r.kit, r.kits);

function temperRow(st, r, held) {
  const row = { id: 'temper', title: t('item.temper') + ' ' + t('details.rank_of', { rank: r.rank, max: TEMPER_STEPS.ranks }) };
  if (r.kind === 'full') return { ...row, what: t('shop.temper_full') };
  if (r.kind === 'locked') return { ...row, what: r.nextAt ? t('shop.temper_next_at', { level: r.nextAt }) : '' };
  const short = r.fee !== null && purseShort(st.cs, r.fee) ? needGoldWords(r.fee) : '';
  return { ...row, what: levelLine(r), cost: [r.kits ? saltsOf(r) : '', r.fee === null ? '' : gold(r.fee)].filter(Boolean).join(', '), why: held ? '' : r.why || short,
    label: t(r.kind === 'seat' ? 'details.restore' : 'item.temper'), act: 'it-ask', attrs: { 'data-ask': 'temper' } };
}

/** @returns {{ id: string, title: string, what?: any, cost?: string, why?: string, off?: string, label?: string, act?: string, attrs?: object }[]} */
export function improveRows(st, sub, held, imbues) {
  const p = sub.piece, out = [], r = temperOf(st, sub);
  if (r) out.push(temperRow(st, r, held));
  if (rerolls(p)) out.push({ id: 'reroll', title: t('bag.reroll'), what: t('details.reroll_what'), label: t('details.choose'), act: 'it-reroll' });
  if (!sub.slot && p && upgrades(p)) out.push({ id: 'upgrade', title: t('bag.sig_upgrade'), what: t('details.upgrade_what'), label: t('details.choose'), act: 'it-carry' });
  else if (!sub.slot && carriesOver(p)) out.push({ id: 'carry', title: t('details.carry'), what: t('details.carry_what'), label: t('details.choose'), act: 'it-carry' });
  if (raises(st.cs, p)) {
    const rule = salvageOf(st.cs), have = rule[partKind(p)].have, why = raiseWhy(st.cs, p);
    /* the parts it waits for stand as a count; any other reason is said */
    out.push({ id: 'raise', title: t('salvage.trait'), what: t(partKind(p) === 'weapon' ? 'salvage.weapon' : 'salvage.armor') + ' ' + whole(have) + ' / ' + whole(rule.need), cost: gold(p.forgeFee), why: held || have < rule.need ? '' : why, off: have < rule.need ? why : '',
      label: t('details.add'), act: 'it-ask', attrs: { 'data-ask': 'raise' } });
  }
  if (imbues) { const im = (imbuesOf(st.cs) || {})[sub.slot]; out.push({ id: 'imbue', title: t('bag.imbue_plain'), what: im ? im.name : t('details.imbue_none'), label: t('details.choose'), act: 'it-slot', attrs: { 'data-slot': sub.slot } }); }
  return out;
}

export const improveHtml = (rows, busy, held) => '<ul class="it-improve">' + rows.map((r) => '<li data-improve="' + r.id + '"><b>' + esc(r.title) + '</b><span>' + esc(r.what || '') + '</span>'
  + (r.why ? '<small class="is-why">' + esc(r.why) + '</small>' : r.cost ? '<small>' + esc(r.cost) + '</small>' : '')
  + (r.act ? IK.btn(r.label, { act: r.act, off: busy || !!held || !!r.why || !!r.off, attrs: { ...r.attrs, 'aria-label': r.title, 'data-off-why': held || r.why || r.off || null } }) : '') + '</li>').join('') + '</ul>';

/** What a rank takes and gives, as the question's rows. */
export const temperRows = (cs, r) => [[t('item.temper'), r.kind === 'seat' ? t('details.rank_of', { rank: r.rank, max: TEMPER_STEPS.ranks }) : to(r.rank, r.rank + 1)], [t('item.item_level'), r.kind === 'seat' ? to(r.level, ranksBack(r)) : to(r.level, r.level + TEMPER_STEPS.ilPerRank)],
  ...(r.kit ? [[itemNameFor(r.kit, 2), MINUS + whole(r.kits)]] : []), [t('salvage.fee'), gold(r.fee), { tone: 'gold' }], [t('details.gold_after'), gold(Math.max(0, (goldOf(cs) || 0) - r.fee))]];
