// ════════════════════════════════════════════════════════════════════════
// src/shell/supply-says.js — WHAT A CRAFTED DRINK, MEAL OR CHARGE DOES, AS LABEL AND VALUE ROWS (Tyler 2026-12-25; src/data/supply-perks.js).
//
//   perkFacts(itemId)      [[label, value]]: its name, what it does, on whom, how long; [] for a Shop supply, a rune and the free rung
//   perkLine(itemId)       the same on one line, numbers only
//   supplyTells(statusId, times)  what one of those effects does, [[label, value]]; [] for a status that is none. `times`: on a hero whose weapon
//                          feeds on meals (data/tuning-spork.js), a meal's own number that many times over
//   fedFacts(itemId)       what such a weapon becomes after a cooked meal, [[label, value]]; [] for every other item
//
// Every number is read off the effect's own row (src/data/statuses.js) as the hunt lands it (core/hunt/amount.js heldMorePct, heldLessPct), so a
// changed strength changes the words with it. Pure.
// ════════════════════════════════════════════════════════════════════════
import { GEAR_STEPS } from '../data/gear-steps.js';
import { ITEMS } from '../data/items.js';
import { STATUSES } from '../data/statuses.js';
import { MEAL_PERKS, CHARGE_PERKS, perkOf } from '../data/supply-perks.js';
import { heldLessPct, heldMorePct } from '../core/hunt/amount.js';
import { dec } from '../data/lang.js';
import { MINUS } from '../render/format.js';
import { t } from '../render/player-text.js';
import { tickPct, thornPct } from './action-facts.js';

const signed = (n) => (n < 0 ? MINUS : '+') + dec(Math.abs(n)) + '%';
const secs = (ms) => dec(ms / 1000);
const lasts = (ms) => (ms % 60000 ? secs(ms) + 's' : ms / 60000 + 'm');
/* the statuses the perks lay on a hero or a monster, and what those hits leave */
const LAID = new Set([...Object.values(MEAL_PERKS), ...Object.values(CHARGE_PERKS)].map((p) => p.status));
const ON_FOE = new Set(Object.values(CHARGE_PERKS).filter((p) => p.on === 'target').map((p) => p.status));

/* a hit's number is held to the engine's ceiling, then as many times over (core/hunt/status-effects.js effectPm): 8% is 7%, three times is 21% */
const more = (pm, x) => x * heldMorePct(pm);
const FIELDS = Object.freeze({
  speedPm: (pm) => [t('perk.speed'), signed(pm / 10)],
  quickPm: (pm) => [t('perk.quick'), signed(Math.floor(pm / 10))],
  healPm: (pm) => [t('perk.heals'), signed(pm / 10)],
  gainPm: (pm) => [t('perk.gains'), signed(pm / 10)],
  coolPm: (pm) => [t('perk.cools'), signed(-pm / 10)],
  costPm: (pm) => [t('perk.costs'), signed(pm / 10)],
  wardPm: (pm, x) => [t('perk.wards'), signed(more(pm, x))],
  leechPm: (pm) => [t('perk.leech'), t('perk.leech_v', { pct: dec(pm / 10) })],
  mendsPm: (pm) => [t('perk.mends'), t('perk.mends_v', { pct: dec(pm / 10) })],
});

/* a burn, a bleed or a slow each hit leaves */
function hitRow(s, x) {
  if (s.slowPm) return [t('perk.chill'), t('perk.chill_v', { pct: signed(-x * heldLessPct(s.slowPm)) })];
  return [t(s.damageType === 'ember' ? 'perk.burn' : 'perk.bleed'), t('perk.tick_v', { pct: Math.round((x * tickPct(s, 1) * s.durationMs) / 1000), secs: secs(s.durationMs) })];
}

export function supplyTells(id, times = 1) {
  if (!LAID.has(id)) return [];
  const s = STATUSES[id], foe = ON_FOE.has(id), out = [], x = s.supply === 'meal' ? times : 1;
  for (const [k, say] of Object.entries(FIELDS)) if (s[k] !== undefined) out.push(k === 'wardPm' ? say(s[k], x) : say(s[k] * x));
  if (s.dealtPm) out.push([t(foe ? 'perk.foe_deals' : 'perk.deals'), signed(more(s.dealtPm, x))]);
  if (s.takenPm) out.push([t(foe ? 'perk.foe_takes' : 'perk.takes'), signed(more(s.takenPm, x))]);
  if (s.thorns) out.push([t('perk.thorns'), t('perk.thorns_v', { pct: x * thornPct(s, 1) })]);
  if (s.tick) out.push(hitRow(s, 1));
  if (s.onHit) out.push(hitRow(STATUSES[s.onHit], x));
  return out;
}

/** What item `id`'s effect does, on one line ("Damage +5%"), '' for one with none: the Work board, before the job is paid for. */
export const perkLine = (id) => (perkOf(id) ? supplyTells(perkOf(id).status).map((r) => r.join(' ')).join(', ') : '');

/** What item `id` becomes while a cooked meal works on its hero: the Level it hits at, and how much more the meal's effect does. */
export function fedFacts(id) {
  const f = (ITEMS[id] || {}).fed;
  return f ? [[t('perk.fed_level'), String(f.iL - GEAR_STEPS.wearAhead)], [t('perk.fed_effect'), '×' + f.times], [t('perk.fed_shop'), t('perk.fed_none')]] : [];
}

export function perkFacts(id) {
  const p = perkOf(id);
  if (!p) return [];
  const s = STATUSES[p.status], hit = p.on !== undefined;
  return [[t('perk.effect'), s.name], ...supplyTells(p.status),
    ...(hit ? [[t('perk.trigger'), t('perk.trigger_hit')]] : p.party ? [[t('perk.applies'), t('perk.applies_party')]] : []),
    ...(s.mendsPm || s.tick ? [] : [[t('perk.duration'), lasts(s.durationMs)]])];
}
