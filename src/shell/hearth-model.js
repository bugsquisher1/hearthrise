// ════════════════════════════════════════════════════════════════════════
// src/shell/hearth-model.js — THE HEARTH PANEL'S LINES, FROM THE SERVER'S `flame` SECTION AND THE BAG (lane/cloud-company-flame;
//   21-flame-temper-imbue-loot.md section 1.5, plain words lane/hearth-clarity: the lead line · "Luck +27% rare drops" · "Fire 20 / 23" · "Hunting uses 1.3 an hour
//   per hero" · Hearth Level · Burn all · Auto-burn, the stoke rule).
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
import { openJobs } from '../session/open-jobs.js';
import { whole } from '../render/format.js';
import { t } from '../render/player-text.js';
import '../data/text/late/hearth.js';
import { itemNameFor } from './widgets/bits.js';
import { dec } from '../data/lang.js';
import { SPARE_BONES } from '../data/spare-bones.js';

/** Milli-points as points to the tenth, floored ("20", "12.5"): the panel never shows more fire than the server holds. */
export function tenth(mpts) {
  const d = Math.floor(Math.max(0, Number(mpts) || 0) / 100);
  return d % 10 ? whole(Math.floor(d / 10)) + dec((d % 10) / 10).slice(1) : whole(d / 10);
}

/* what a trade makes things from: a hunt never puts it on the fire (supabase 1157-signature-drops.sql hr_hunt_instance_read `flame`) */
let inputs = null;
const tradeInputs = () => inputs || (inputs = new Set(openJobs().flatMap((j) => Object.keys(j.inputs || {}))));

/** The server's fuel in three lists of ids, lowest band first: `drops`, what Auto-Burn takes as a hunt drops it, `start`, what it takes when a hunt
    begins (the spare Bones, while that is on), and `hand`, what only the Burn press takes (a player on Keep Full asked why the fire stayed low, 2026-12-24). */
export function autoFuelOf(flame) {
  const ids = Object.keys(flame.fuel).sort((a, b) => flame.fuel[a] - flame.fuel[b] || (a < b ? -1 : 1));
  const start = ids.filter((id) => id === SPARE_BONES.item && flame.keepBones !== null && flame.keepBones !== undefined && flame.burnBones);
  return { drops: ids.filter((id) => !tradeInputs().has(id)), start, hand: ids.filter((id) => tradeInputs().has(id) && !start.includes(id)) };
}

/** The amount a player typed for the Bones to keep, held to the setting's most, or null when it is no number. */
export function keepTyped(raw) {
  const d = String(raw === undefined || raw === null ? '' : raw).replace(/\D/g, '');
  return d ? Math.min(SPARE_BONES.keepMax, Number(d)) : null;
}

export function hearthModel(flame, bag, pending) {
  if (!flame) return null;
  const full = flame.room !== null && flame.height >= flame.room;
  const burnMpts = flame.burnPpm !== null ? Math.floor((flame.height * flame.burnPpm) / 1000000) : 0;
  const remains = (Array.isArray(bag) ? bag : []).filter((r) => r && Object.hasOwn(flame.fuel, r.id) && Number.isSafeInteger(r.qty) && r.qty > 0)
    .sort((a, b) => flame.fuel[b.id] - flame.fuel[a.id] || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
    .map((r) => Object.freeze({ id: r.id, qty: r.qty, name: itemNameFor(r.id, r.qty), canBurn: !full && !pending }));
  return Object.freeze({
    lead: t('hearth.lead'),
    /* permille to a percent at the tenth, exact (217 is +21.7%): a first burn of a few Bones moves it, where a whole percent read +0% */
    luck: t('hearth.luck', { pct: tenth(flame.luckPm * 100) }),
    title: t('hearth.title_level', { level: whole(flame.level) }),
    height: flame.room === null ? '' : t('hearth.fire', { now: tenth(flame.height), room: tenth(flame.room) }),
    /* the bar's share of the room, a ratio of two server numbers for display only (nothing spends it) */
    fill: flame.room ? Math.min(1, flame.height / flame.room) : 0,
    /* only a burn the panel can show: under a tenth of a point it would read "Burns 0 an hour" (lane/sig-flame visual gate) */
    burns: burnMpts >= 100 ? t('hearth.burns', { n: tenth(burnMpts) }) : '',
    full,
    remains: Object.freeze(remains),
    keeps: Object.freeze(STOKE_KEEPS.map((k) => Object.freeze({ keep: k, label: t('hearth.keep_' + k), on: k === flame.keep, can: !pending && k !== flame.keep }))),
    /* the stoke rule's "Sell the rest" as the server holds it (1250-flame-sell-rest.sql); a press sends the other state */
    sellRest: Object.freeze({ on: flame.sellRest === true, label: t('hearth.sell_rest'), can: !pending && !!flame.keep }),
    /* the spare Bones a hunt's start burns (3186-hearth-spare-bones.sql), or null while the server names no amount */
    bones: flame.keepBones === null || flame.keepBones === undefined ? null : Object.freeze({ on: flame.burnBones, keep: flame.keepBones, can: !pending && !!flame.keep }),
  });
}
