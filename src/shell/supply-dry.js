// ════════════════════════════════════════════════════════════════════════
// src/shell/supply-dry.js — THE HERO'S OWN FOOD OR DRINK WITH NOTHING BEHIND IT (play review, 2026-12-28).
//
// A party pressed Hunt Again with 70 drinks each and no Shop drink on the bar. Ten hours later the healer and the archer had none and cast nothing, and neither
// Hunts nor the Hunt Report had said a word: only food ends a hunt.
//
//   lastingOf(h, kind, cell)   how long hero `h`'s own `kind` lasts, in ms: at its last hunt's use, or before one at what an hour of hunting eats
//   lastsOf(h, kind, cell)     { item, ms } the same, when nothing from the Shop is behind it and it is less than the hero's stamina; else null
//   ranDry(cards, heroes)      the report's rows [label, value, tone]: each own food or drink that ran out with none from the Shop used, and whose
// Pure over the sections and the stored cards (the engine's `dry`, src/core/hunt/report.js).
// ════════════════════════════════════════════════════════════════════════
import '../data/text/late/early.js';
import { CONSUMABLES } from '../data/consumables.js';
import { jobRecipes } from '../core/trades.js';
import { summariesOf } from '../hunt-view/summary-recorder.js';
import { staminaOf } from '../session/hunt-sections.js';
import { nameOf } from '../session/item-sections.js';
import { listWords, shortTime } from '../render/format.js';
import { t } from '../render/player-text.js';
import { itemName } from './widgets/bits.js';
import { partsOf } from './windows/report-cards.js';

const HOUR = 3600000, RATED_MS = HOUR / 2;   // a shorter hunt gives no rate
const kindOf = (id) => (CONSUMABLES[id] ? CONSUMABLES[id].kind : null);

/* the good an hour of hunting eats of what the bench makes (src/core/trades.js), for a hero with no hunt to go by: a first night with 300 Cooked Trout said nothing, and
   they were gone in under three hours (reviews, 2026-12-31) */
let HOURLY = /** @type {Map<string, number> | null} */ (null);
const hourly = (id) => (HOURLY || (HOURLY = new Map(jobRecipes().filter((r) => kindOf(r.face)).map((r) => [r.face, r.out])))).get(id) || 0;

/** How long hero `h`'s own `kind` lasts, in ms, at its last hunt's use, or before one at what an hour of hunting eats; null when nothing says. */
export function lastingOf(h, kind, cell) {
  if (!cell || !cell.own || !(cell.own.n > 0)) return null;
  const { n } = cell.own, card = summariesOf(h).find((c) => c.ms >= RATED_MS && !c.train), of = (id) => kindOf(id) === kind;
  const used = card ? (card.supplies || []).reduce((k, [id, , q]) => k + (of(id) ? q : 0), 0) : 0;
  /* a hunt that ran out used them up by then, not over the whole night: by its ten hours, the food that lasted two read as enough for the next night too */
  const store = !!card && (card.supplies || []).some(([id, from]) => from === 'store' && of(id)), dry = !store && card && card.report ? (card.report.dry || []).filter(([id, at]) => of(id) && at > 0).map(([, at]) => at) : [];
  if (used > 0) return (n * Math.min(card.ms, ...(dry.length ? [Math.max(...dry)] : []))) / used;
  return card || !hourly(cell.own.id) ? null : (n * HOUR) / hourly(cell.own.id);
}

export function lastsOf(h, kind, cell) {
  if (!cell || !cell.own || cell.store) return null;
  const stamina = staminaOf(h), ms = lastingOf(h, kind, cell);
  return stamina && ms !== null && ms < stamina.shownMs ? { item: cell.own.name, ms } : null;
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
