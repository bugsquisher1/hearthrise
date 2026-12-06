// ════════════════════════════════════════════════════════════════════════
// src/shell/hearth-model.js — THE HEARTH PANEL'S LINES, FROM THE SERVER'S `flame` SECTION AND THE BAG (lane/cloud-company-flame;
//   21-flame-temper-imbue-loot.md section 1.5: "Inner Flame · Level 34" · "Height 20 / 23" · "Rare chance +27%" · "Burns 1.3 an hour
//   while hunting" · Burn · the stoke rule).
//
//   hearthModel(flame, bag, pending)  the panel as words and switches, or null (no section: the inner_flame switch is off). `flame` is
//       src/session/flame-sections.js flameOf, `bag` item-sections.js bagOf ([{ id, qty }]), `pending` a press in flight. Every number is
//       the server's: the height, the room and the luck as sent, the burn an hour the height times the section's own burn rate. A Burn is
//       offered for each Remains the section's fuel list names that the bag holds, best band first, and is off while the fire is full or
//       a press is in flight (the server takes only what fits the room either way). The stoke rule's three targets, the server's on.
//
// PURE. No DOM, no clock: src/shell/windows/hearth.js paints it, tests/flame-client.mjs FC-3 holds it.
// ════════════════════════════════════════════════════════════════════════
import { STOKE_KEEPS } from '../session/flame-sections.js';
import { whole } from '../render/format.js';
import { t } from '../render/player-text.js';
import { itemNameFor } from './widgets/bits.js';

/** Milli-points as points to the tenth, floored ("20", "12.5"): the panel never shows more fire than the server holds. */
export function tenth(mpts) {
  const d = Math.floor(Math.max(0, Number(mpts) || 0) / 100);
  return d % 10 ? whole(Math.floor(d / 10)) + '.' + (d % 10) : whole(d / 10);
}

export function hearthModel(flame, bag, pending) {
  if (!flame) return null;
  const full = flame.room !== null && flame.height >= flame.room;
  const burnMpts = flame.burnPpm !== null ? Math.floor((flame.height * flame.burnPpm) / 1000000) : 0;
  const remains = (Array.isArray(bag) ? bag : []).filter((r) => r && Object.hasOwn(flame.fuel, r.id) && Number.isSafeInteger(r.qty) && r.qty > 0)
    .sort((a, b) => flame.fuel[b.id] - flame.fuel[a.id] || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
    .map((r) => Object.freeze({ id: r.id, qty: r.qty, name: itemNameFor(r.id, r.qty), canBurn: !full && !pending }));
  return Object.freeze({
    title: t('hearth.title_level', { level: whole(flame.level) }),
    height: flame.room === null ? '' : t('hearth.height', { now: tenth(flame.height), room: tenth(flame.room) }),
    chance: t('hearth.chance', { pct: whole(Math.round(flame.luckPm / 10)) }),
    /* only a burn the panel can show: under a tenth of a point it would read "Burns 0 an hour" (lane/sig-flame visual gate) */
    burns: burnMpts >= 100 ? t('hearth.burns', { n: tenth(burnMpts) }) : '',
    full,
    remains: Object.freeze(remains),
    keeps: Object.freeze(STOKE_KEEPS.map((k) => Object.freeze({ keep: k, label: t('hearth.keep_' + k), on: k === flame.keep, can: !pending && k !== flame.keep }))),
  });
}
