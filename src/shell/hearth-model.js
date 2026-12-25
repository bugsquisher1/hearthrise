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
import { FLAME } from '../data/inner-flame.js';
import { jobRecipes } from '../core/trades.js';
import { whole } from '../render/format.js';
import { t } from '../render/player-text.js';
import '../data/text/late/hearth.js';
import { itemNameFor } from './widgets/bits.js';
import { dec } from '../data/lang.js';

/** Milli-points as points to the tenth, floored ("20", "12.5"): the panel never shows more fire than the server holds. */
export function tenth(mpts) {
  const d = Math.floor(Math.max(0, Number(mpts) || 0) / 100);
  return d % 10 ? whole(Math.floor(d / 10)) + dec((d % 10) / 10).slice(1) : whole(d / 10);
}

/* what a trade makes things from: a hunt never puts it on the fire (supabase 1157-signature-drops.sql hr_hunt_instance_read `flame`) */
let inputs = null;
const tradeInputs = () => inputs || (inputs = new Set(jobRecipes().flatMap((j) => Object.keys(j.inputs || {}))));

/** The server's fuel in two lists of ids, lowest band first: `drops`, what Auto-Burn takes as a hunt drops it, and `hand`, what only the Burn press takes
    (a player on Keep Full asked why the fire stayed low, 2026-12-24: the hunt dropped nothing but Bones). */
export function autoFuelOf(flame) {
  const ids = Object.keys(flame.fuel).sort((a, b) => flame.fuel[a] - flame.fuel[b] || (a < b ? -1 : 1));
  return { drops: ids.filter((id) => !tradeInputs().has(id)), hand: ids.filter((id) => tradeInputs().has(id)) };
}

/** The number typed in the kept field, held to the server's range, or null when it holds none. */
export function typedKeep(value) {
  const d = String(value).replace(/\D/g, '');
  return d ? Math.min(FLAME.stokeStockMax, Number(d.slice(0, 12))) : null;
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
    /* burning what the account holds, down to a number of each (2821-hearth-stock-burn.sql): off until the player sets it; the field offers 500 */
    stock: Object.freeze({ on: flame.stockKeep !== null, keep: flame.stockKeep === null ? 500 : flame.stockKeep, label: t('hearth.stock'), can: !pending && !!flame.keep }),
    sellRest: Object.freeze({ on: flame.sellRest === true, label: t('hearth.sell_rest'), can: !pending && !!flame.keep }),
  });
}
