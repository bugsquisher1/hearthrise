// ════════════════════════════════════════════════════════════════════════
// src/shell/supply-dry.js — THE HERO'S OWN FOOD OR DRINK WITH NOTHING BEHIND IT (play review, 2026-12-28).
//
// A party pressed Hunt Again with 70 drinks each and no Shop drink on the bar. Ten hours later the healer and the archer had none and cast nothing, and neither
// Hunts nor the Hunt Report had said a word: only food ends a hunt.
//
//   lastsOf(h, kind, cell)     { item, ms } how long hero `h`'s own `kind` lasts at its last hunt's use, when that is less than its stamina; else null
//   ranDry(cards, heroes)      the report's rows [label, value, tone]: each own food or drink that ran out with none from the Shop used, and whose
// Pure over the sections and the stored cards (the engine's `dry`, src/core/hunt/report.js).
// ════════════════════════════════════════════════════════════════════════
import '../data/text/late/early.js';
import { CONSUMABLES } from '../data/consumables.js';
import { summariesOf } from '../hunt-view/summary-recorder.js';
import { staminaOf } from '../session/hunt-sections.js';
import { nameOf } from '../session/item-sections.js';
import { listWords, shortTime } from '../render/format.js';
import { t } from '../render/player-text.js';
import { itemName } from './widgets/bits.js';
import { partsOf } from './windows/report-cards.js';

const HOUR = 3600000, RATED_MS = HOUR / 2;   // a shorter hunt gives no rate
const kindOf = (id) => (CONSUMABLES[id] ? CONSUMABLES[id].kind : null);

export function lastsOf(h, kind, cell) {
  if (!cell || !cell.own || cell.store) return null;
  const stamina = staminaOf(h), card = summariesOf(h).find((c) => c.ms >= RATED_MS && !c.train);
  const used = card ? (card.supplies || []).reduce((n, [id, , k]) => n + (kindOf(id) === kind ? k : 0), 0) : 0;
  if (!stamina || !(used > 0)) return null;
  const ms = (cell.own.n * card.ms) / used;
  return ms < stamina.shownMs ? { item: cell.own.name, ms } : null;
}

export function ranDry(cards, heroes) {
  const out = new Map();
  for (const o of heroes) for (const c of partsOf(cards.get(o.slot))) for (const [id, ms] of (c.report && c.report.dry) || []) {
    const kind = kindOf(id);
    if (!kind || (c.supplies || []).some(([x, from]) => from === 'store' && kindOf(x) === kind)) continue;
    const row = out.get(id) || { names: [], ms };
    if (!row.names.includes(nameOf(o))) row.names.push(nameOf(o));
    row.ms = Math.min(row.ms, ms);
    out.set(id, row);
  }
  return [...out].map(([id, r]) => [t('early.rd_dry', { item: itemName(id) }), r.ms >= 0 ? t('early.rd_dry_at', { name: listWords(r.names), time: shortTime(r.ms) }) : listWords(r.names), 'loss']);
}
