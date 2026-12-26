// ════════════════════════════════════════════════════════════════════════
// src/shell/imbue-words.js — WHAT AN IMBUEMENT DOES FOR THIS HERO, IN THE CARD'S OWN WORDS.
//
// PURE (no DOM). A row's tip (src/data/imbue-rules.js `tip`) holds {pct}, its size in percent: what the card says is what the hero gets, at
// every Level (the engine reads the same `pm`). A retired imbuement says the row it plays as (imbueRuleOf). The Level it is worn
// from is said beside it, never in its place (a player, 2026-12-25). Display only: no gate, price or intent reads a number made here (CLAUDE.md §6).
// ════════════════════════════════════════════════════════════════════════
import { IMBUE_RULES, imbueBandOf, imbueRuleOf } from '../data/imbue-rules.js';
import { GEAR_STEPS } from '../data/danger.js';
import { lifeMs, imbueSlotOf } from '../core/imbue.js';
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

/** What it does ("You deal 5% more damage to Undead."), at any Level (its Level is said beside it: imbueShort); '' for no such imbuement. */
export function imbueEffect(id) {
  const r = own(IMBUE_RULES, id) ? imbueRuleOf(id) : null;
  return r ? r.tip.replace('{pct}', dec(r.pm / 10)) : '';
}

/** "Requires Level 40" while a hero of `level` is under the Level it is worn from, else ''. */
export function imbueShort(id, level) {
  const from = imbueWornFrom(id);
  return from && Number.isInteger(level) && level < from ? t('bag.imbue_needs_level', { level: from }) : '';
}

/** What the job that makes the imbuement item `face` gives, said before it is made (blind player 2026-12-20: the number was shown
    only once it was paid for): its effect, how long it lasts and the Level it asks of this hero; '' for any other item. */
export function imbueJobLine(face, level) {
  const id = imbueOfItem(face), s = id ? imbueShort(id, level) : '';
  return id ? t('work.job_imbue', { effect: imbueEffect(id), hours: imbueHours() }) + (s ? '. ' + s : '') : '';
}

/** The hunted hours a fresh one of `quality` lasts (plain 20, fine 25, master 30: src/core/imbue.js lifeMs, the server's hr_imbue_life_ms). */
export const imbueHours = (quality = 'plain') => lifeMs(quality) / HOUR_MS;
