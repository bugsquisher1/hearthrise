// ════════════════════════════════════════════════════════════════════════
// src/core/hearth-mold.js — WHAT A HEARTH MOLD TAKES, AS ROWS (src/data/hearth-molds.js holds the numbers; docs/design/hearthforged.md).
//   tools/gen-hearth-molds.mjs writes these rows into the server's catalogue and the server alone draws a recipe, takes parts and forges.
//
//   moldBandOf(itemLevel)       the index of the band an item Level is in
//   moldParts()                 every part a pile may take: [{ item, type, band, ground, hours, named }], sorted by item. `named`: may be asked for by name
//   moldTypes(ground, parts)    the types a ground's own parts are of, sorted: the main pile of a mold found there is one of them
//   partsToAdd(mold, held, opts)   what the next press of Add Parts would put in
//   forgeFee({ itemLevel, rarity, traits })  the gold one forging costs, or null for an item no mold takes
//
// PURE ESM. No clock, no randomness. The hunt never imports it.
// ════════════════════════════════════════════════════════════════════════
import { MOLD, MOLD_BANDS, PART_TYPES } from '../data/hearth-molds.js';
import { OPEN_GROUNDS, monstersOn } from '../data/hunt-grounds.js';
import { DANGER_GROUNDS } from '../data/danger.js';
import { MONSTERS } from '../data/monsters.js';
import { ITEMS } from '../data/items.js';
import { rerollFee } from './group-sinks.js';

const own = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);
const TYPE_OF_FAMILY = Object.freeze(Object.fromEntries(Object.entries(PART_TYPES).flatMap(([type, families]) => families.map((f) => [f, type]))));

/** The band (an index of MOLD_BANDS) item Level `il` is in. */
export const moldBandOf = (il) => MOLD_BANDS.reduce((at, b, i) => (il >= b.from ? i : at), 0);

/** Every part a pile may take, from the open grounds' own monsters (the header). A part two monsters of two types drop has no type and is refused. */
export function moldParts({ grounds = OPEN_GROUNDS, danger = DANGER_GROUNDS, monsters = MONSTERS, items = ITEMS } = {}) {
  const out = new Map();
  for (const [ground, row] of Object.entries(grounds)) {
    if (!own(danger, ground)) continue;
    const band = moldBandOf(danger[ground].gearLevel);
    for (const id of monstersOn(row)) {
      const mon = monsters[id], type = own(TYPE_OF_FAMILY, mon.family) ? TYPE_OF_FAMILY[mon.family] : null;
      for (const d of mon.drops || []) {
        if (!own(items, d.id) || items[d.id].part !== true) continue;
        const had = out.get(d.id), hours = Number(d.everyHours) > 0 ? d.everyHours : null;
        if (type === null || (had && had.type !== type)) throw new Error('hearth-mold: ' + d.id + ' has no one type (' + mon.family + ' on ' + ground + ')');
        /* on two grounds it counts as the easier one's, and drops as often as the better one */
        const at = !had || band < had.band ? { band, ground } : { band: had.band, ground: had.ground };
        const best = had && had.hours !== null && (hours === null || had.hours < hours) ? had.hours : hours;
        out.set(d.id, { item: d.id, type, ...at, hours: best, boss: (had ? had.boss : false) || mon.boss === true });
      }
    }
  }
  return [...out.values()].map(({ boss, ...p }) => ({ ...p, named: !boss && p.hours !== null && p.hours <= MOLD.namedHoursMax && !MOLD.neverNamed.includes(p.item) }))
    .sort((a, b) => (a.item < b.item ? -1 : 1));
}

/** The types of a ground's own parts, sorted. */
export const moldTypes = (ground, parts = moldParts()) => [...new Set(parts.filter((p) => p.ground === ground).map((p) => p.type))].sort();

/** The gold one forging costs: the rarity's rerolls at the price of the item's best Trait; null for an item no mold takes. */
export function forgeFee({ itemLevel, rarity, traits }) {
  const n = own(MOLD.rerolls, rarity) ? MOLD.rerolls[rarity] : 0, rank = Math.max(0, ...(traits || []).map((t) => t.rank));
  const one = n && rank ? rerollFee({ itemLevel, rank }) : null;
  return one === null ? null : n * one;
}

/* ── A MOLD'S PILES, AS THE SERVER COUNTS THEM (hr_mold_piles, hr_mold_room): the browser's preview of the next press, never what it is granted ── */

/** What a mold still takes of each part it is offered. `mold` is the server's ({ piles: [{ kind, what, have, need }] }), `held` { item: how many the
    player has }. The named part fills its own pile, then every pile takes the parts the player has most of; a part in `spare` (one an imbuement
    needs) is left out unless `all`. Answers { items: { item: qty }, asked: [item] }: what one press puts in, and the spare parts that would still fit. */
export function partsToAdd(mold, held, { spare = new Set(), all = false, parts = moldParts() } = {}) {
  const items = {}, asked = [], left = { ...held };
  const pile = (kind) => mold.piles.find((p) => p.kind === kind), row = new Map(parts.map((p) => [p.item, p]));
  const take = (id, n) => { if (n > 0) { items[id] = (items[id] || 0) + n; left[id] -= n; } };
  const named = pile('named');
  if (row.has(named.what)) take(named.what, Math.min(left[named.what] || 0, named.need - named.have));
  const namedFull = named.have + (items[named.what] || 0) >= named.need;
  for (const kind of ['main', 'second']) {
    const p = pile(kind);
    let room = p.need - p.have;
    const fits = Object.keys(left).filter((id) => left[id] > 0 && row.has(id) && row.get(id).type === p.what && (id !== named.what || namedFull))
      .sort((a, b) => left[b] - left[a] || (a < b ? -1 : 1));
    for (const id of fits) {
      if (room <= 0) break;
      if (!all && spare.has(id)) { asked.push(id); continue; }
      const w = MOLD_BANDS[row.get(id).band].weight, n = Math.min(left[id], Math.ceil(room / w));
      take(id, n);
      room -= n * w;
    }
  }
  return { items, asked };
}

/** What `items` count for on a mold's three piles together, and how full it is: { have, need }. */
export const moldTotal = (mold) => mold.piles.reduce((a, p) => ({ have: a.have + p.have, need: a.need + p.need }), { have: 0, need: 0 });
