// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/market/iron.js — THE WEIGHHOUSE'S TERMS AS ROWS, UNDER THE NEW INTERFACE (?ui=iron, src/render/ui-skin.js; lane 6).
//
// The independent review (B6): every Market value names its unit and basis. Today's Sell foot is one line of four facts; under the switch
// it is four label and value rows, the same numbers from the same model (../../market-model.js feeOf, netEachOf, netLotOf), never a new sum.
// Display only.
// ════════════════════════════════════════════════════════════════════════
import { whole } from '../../../render/format.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { netEachOf, netLotOf } from '../../market-model.js';
import { t } from '../../../render/player-text.js';
import '../../../data/text/late/market.js';

/* `note` stands beside the value (a consequence: never only a hover); `tip` is the value's hover (the working behind it) */
const row = (label, value, note = '', tip = '') => '<div class="hw-mk-tr"><dt>' + esc(label) + '</dt><dd' + (tip ? ' title="' + esc(tip) + '"' : '') + '>' + esc(value)
  + (note ? ' <small>' + esc(note) + '</small>' : '') + '</dd></div>';

/** The listing's terms: the fee now, the cut on each sale, what the lot nets if it all sells, how long it stands. */
export function termsRowsHtml(rules, qty, ask, fee) {
  const lot = netLotOf(rules, qty, ask), each = netEachOf(rules, ask);
  return '<dl class="hw-mk-trows">'
    + row(t('market.ir_fee'), t('market.ir_gp', { n: whole(fee) }), t('market.ir_fee_note'))
    + row(t('market.ir_cut'), t('market.ir_cut_v', { pct: rules.cutBp / 100 }))
    + row(t('market.ir_net'), t('market.ir_gp', { n: whole(lot) }), '', qty > 1 ? t('market.ir_net_note', { qty: whole(qty), each: whole(each) }) : '')
    + row(t('market.ir_ttl'), t('market.ir_ttl_v', { days: Math.round(rules.ttlH / 24) }), '', t('market.ir_ttl_note'))
    + '</dl>';
}
