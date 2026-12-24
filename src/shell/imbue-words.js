// ════════════════════════════════════════════════════════════════════════
// src/shell/imbue-words.js — WHAT AN IMBUEMENT DOES FOR THIS HERO, IN THE CARD'S OWN WORDS.
//
// PURE (no DOM). A row's tip (src/data/imbue-rules.js `tip`) holds {pct}, its size in percent: what the card says is what the hero gets, at
// every Level (the engine reads the same `pm`). A retired imbuement says the row it plays as (imbueRuleOf). A hero under the Level it is worn
// from reads that Level instead. Display only: no gate, price or intent reads a number made here (CLAUDE.md §6).
// ════════════════════════════════════════════════════════════════════════
import { IMBUE_RULES, imbueBandOf, imbueRuleOf } from '../data/imbue-rules.js';
import { GEAR_STEPS } from '../data/danger.js';
import { lifeMs, imbueSlotOf, wearsImbue } from '../core/imbue.js';
import { ITEMS } from '../data/items.js';
import { t } from '../render/player-text.js';
import { dec } from '../data/lang.js';

const own = (o, k) => !!o && typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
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

/** THE CARD'S {pct}: the size of imbuement `id` in percent, or null (no such imbuement, no Level, or a band this hero cannot wear yet). */
export function imbuePct(id, band, level) {
  const r = imbueRuleOf(id);
  return r && Number.isInteger(level) && wearsImbue(band, level) ? r.pm / 10 : null;
}

/** What it does for this hero ("You deal 5% more damage to Undead."), or the Level it is worn from when this hero is under it; '' for no
    such imbuement or an unknown Level. */
export function imbueEffect(id, band, level) {
  if (!own(IMBUE_RULES, id) || !Number.isInteger(level)) return '';
  const pct = imbuePct(id, band, level);
  if (pct === null) { const from = imbueWornFrom(id, band); return from === null ? '' : t('bag.imbue_needs_level', { level: from }); }
  return imbueRuleOf(id).tip.replace('{pct}', dec(pct));
}

/** What the job that makes the imbuement item `face` gives THIS hero, said before it is made (blind player 2026-12-20: the number was shown
    only once it was paid for): its effect and how long it lasts; '' for any other item or an unknown Level. */
export function imbueJobLine(face, level) {
  const id = imbueOfItem(face), effect = id ? imbueEffect(id, imbueBandOf(id), level) : '';
  if (!effect || imbuePct(id, imbueBandOf(id), level) === null) return effect;
  return t('work.job_imbue', { effect, hours: imbueHours() });
}

/** The hunted hours a fresh one of `quality` lasts (plain 20, fine 25, master 30: src/core/imbue.js lifeMs, the server's hr_imbue_life_ms). */
export const imbueHours = (quality = 'plain') => lifeMs(quality) / HOUR_MS;
