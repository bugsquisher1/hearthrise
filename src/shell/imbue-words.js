// ════════════════════════════════════════════════════════════════════════
// src/shell/imbue-words.js — WHAT AN IMBUEMENT DOES FOR THIS HERO, IN THE CARD'S OWN WORDS (docs/design/redesign/21-flame-temper-imbue-loot.md
// sections 3.3, 3.6, 11.6.1 and 11.6.3: "The cards' {pct}").
//
// PURE (no DOM). Every row's tip (src/data/imbue-rules.js `tip`) holds {pct}: the hero's OWN number at the imbuement's band, read by the
// contest curve c = imbueStepsAt(band, Level) / IMBUE.steps (21 D-21), the engine's own functions (src/core/imbue.js):
//   a firing row   its `fire` steps x c, as the blow it changes: an offense row multiplies the blow by (1 + powerStep) ^ steps, so +(r - 1);
//                  a defense row divides the blow at the hero by it, so -(1 - 1 / r) (src/core/hunt/amount.js, stage 2)
//   a Leech        leechOf(...).pm / 10: the permille of each blow's damage it heals, whole, at least 1 (D-18, D-21)
//   a conversion   sharePm / 10 x c: the share of each blow resolved as its element (D-18, D-21)
// one decimal (a band 50 Life Leech reads 2% to Level 50, 1.7% at Level 97 and 1.2% at Level 200: 21 11.6.1). Null where the band stands
// more than wearAhead over the hero: it cannot be worn, and the line says the Level it can be (catalogue words: the press itself reads the
// server's `wearable`). Display only: no gate, price or intent reads a number made here (CLAUDE.md §6).
// ════════════════════════════════════════════════════════════════════════
import { IMBUE, IMBUE_RULES, imbueBandOf } from '../data/imbue-rules.js';
import { DANGER, GEAR_STEPS } from '../data/danger.js';
import { imbueStepsAt, leechOf, lifeMs, imbueSlotOf, applyFee } from '../core/imbue.js';
import { ITEMS } from '../data/items.js';
import { t } from '../render/player-text.js';
import { dec } from '../data/lang.js';
import { gold } from '../render/format.js';

const own = (o, k) => !!o && typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
const LN_STEP = Math.log1p(DANGER.powerStep);
const HOUR_MS = 3600000;

/** The imbuement an item is (`imbue_<id>`, a made imbuement: src/data/items.js tag 'imbue'), or null. */
export function imbueOfItem(item) {
  const id = typeof item === 'string' && item.startsWith('imbue_') ? item.slice(6) : null;
  return id && own(IMBUE_RULES, id) && ITEMS[item] && ITEMS[item].tag === 'imbue' ? id : null;
}

/** The equip slot an imbuement sits on (its kind's), or null (src/core/imbue.js). */
export { imbueSlotOf };

/** The Level imbuement `id` of `band` is worn from (its band less wearAhead, never under 1), or null for no such imbuement. */
export function imbueWornFrom(id, band) {
  const b = Number.isInteger(band) ? band : imbueBandOf(id);
  return own(IMBUE_RULES, id) && Number.isInteger(b) ? Math.max(1, b - GEAR_STEPS.wearAhead) : null;
}

/** THE CARD'S {pct} for imbuement `id` of `band` on a hero of Level `level`: a number with one decimal, or null (no such imbuement, no
    Level, or a band it cannot wear yet). */
export function imbuePct(id, band, level) {
  const r = own(IMBUE_RULES, id) ? IMBUE_RULES[id] : null;
  if (!r || !Number.isInteger(level) || level < 1) return null;
  const steps = imbueStepsAt(band, level);
  if (!steps) return null;
  const c = steps / IMBUE.steps;
  let pct;
  if (r.leech) { const l = leechOf([{ id, band }], level); pct = l ? l.pm / 10 : 0; }
  else if (r.convert) pct = (r.convert.sharePm / 10) * c;
  else {
    const ratio = Math.exp((Number.isInteger(r.fire) ? r.fire : IMBUE.steps) * c * LN_STEP);
    pct = r.raises === 'defense' ? (1 - 1 / ratio) * 100 : (ratio - 1) * 100;
  }
  return Math.round(pct * 10) / 10;
}

/** What it does for this hero: the row's tip with its {pct} ("+1.8% damage vs Brutes"), or the Level it is worn from when this hero is
    under it ("Requires Level 60"); '' for no such imbuement or an unknown Level. */
export function imbueEffect(id, band, level) {
  if (!own(IMBUE_RULES, id) || !Number.isInteger(level)) return '';
  const pct = imbuePct(id, band, level);
  if (pct === null) { const from = imbueWornFrom(id, band); return from === null ? '' : t('bag.imbue_needs_level', { level: from }); }
  return IMBUE_RULES[id].tip.replace('{pct}', dec(pct));
}

/** What the job that makes the imbuement item `face` gives THIS hero, said before it is made (blind player 2026-12-20: the number was shown
    only once it was paid for): its effect, how long it lasts and what putting it on costs; '' for any other item or an unknown Level. */
export function imbueJobLine(face, level) {
  const id = imbueOfItem(face), effect = id ? imbueEffect(id, imbueBandOf(id), level) : '';
  if (!effect || imbuePct(id, imbueBandOf(id), level) === null) return effect;
  return t('work.job_imbue', { effect, hours: imbueHours(), fee: gold(applyFee(imbueBandOf(id))) });
}

/** The hunted hours a fresh one of `quality` lasts (plain 20, fine 25, master 30: src/core/imbue.js lifeMs, the server's hr_imbue_life_ms). */
export const imbueHours = (quality = 'plain') => lifeMs(quality) / HOUR_MS;
