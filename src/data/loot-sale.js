// ════════════════════════════════════════════════════════════════════════
// src/data/loot-sale.js — WHAT A GROUND'S LOOT SELLS FOR, AT ITS INCOME DIAL
// (designer 2026-11-16, lane/d-supply-prices; Tyler 2026-11-16 chose "cut income instead")
//
// A ground's income dial (balance-sheet.js GROUND_GP_FIT, a pack's `gpFit`) is x the coin its kills pay and x what the loot it drops
// sells for. An item has ONE sale price wherever it is sold (the shop's bid, Dispatch loot, the Weighhouse floor, the bench tax all
// read catalogue.js vendorPriceOf), but many items drop on more than one ground (bones everywhere, the iron pieces from the Sewer to
// the Glade). So an item sells at the HIGHEST dial of the OPEN grounds that drop it, keyed halls included: a ground with no
// dial (x1) never sees its own loot sell for less because a deeper ground drops it too. Published as one sentence: "Loot sells at its
// ground's income dial; an item more than one ground drops sells at the highest of their dials." A drop that is ALSO gathered, farmed or made at a
// bench (coal and copper ore today) is not only a hunt's: it keeps its whole sale, so the dial never cuts a gatherer's or a crafter's pay.
//
// ONLY THE GROUNDS A PLAYER CAN ENTER (hunt-grounds.js OPEN_GROUNDS, OPEN_HALL_GROUNDS; Security review 2026-12-04 Part A F1). The edge
// prices vendor_sell here over every pack in src/data; the SQL doors (Dispatch, the Shop's bids, the analyzer) pay hr_hunt_vendor_value,
// rendered in the whole view (tools/pack/whole.mjs: the base and the shipped packs). A staged pack's dial (or its x1 wing) moved 17 sales
// on the edge alone: two prices for one item. A staged ground prices no live sale; the day its pack opens, its ship file moves those rows
// (tools/pack/sql.mjs PACK_MOVABLE) and the edge that deploys with it moves the same sales. tests/vendor-one-price.mjs holds the two equal.
// A CUT GROUND (`rosterGround`: the Catacombs' wings, catacomb-wings.js) is its source ground's rooms and monsters, so it reads that
// ground's dial, as a keyed hall reads its pack's.
//
// The dial moves the SALE, never the book value (`v`): book is what an item is worth to a crafter (a bench row's inputs against its
// output, tests/craft-wages.mjs, tests/style-gear.mjs SG-4), the House's and the Weighhouse ceiling's measure, and none of those is the
// faucet. A lower bid never opens a buy-then-sell loop (the vendor already pays under the shop: tests/vendor-shop-arbitrage.mjs).
//
// PURE ESM, dual-runtime (the edge prices every sale with it). Data only.
// ════════════════════════════════════════════════════════════════════════

import { OPEN_GROUNDS, OPEN_HALL_GROUNDS } from './hunt-grounds.js';
import { MONSTERS } from './monsters.js';
import { GROUND_GP_FIT } from './balance-sheet.js';
import { CROPS } from './gathering.js';
import { jobFaces } from './trades.js';
import { GEAR_LADDERS } from './gear-tiers.js';

/** The monsters a ground places: its pockets' packs, spawns and a hall's adds. */
const placed = (g) => (g.pockets || []).flatMap((p) => [...(p.pack || []), ...(p.spawns || []), ...(p.adds || [])].map((s) => s.monster));

/** A ground's dial, permille: its own row's, a keyed hall's pack's (`hall`), a cut ground's source ground's (`rosterGround`). */
export const dialPmOf = (gid, g) => Math.round(1000 * (GROUND_GP_FIT[g.hall || g.rosterGround || gid] || 1));

/** Every id a job or a crop produces (src/data/trades.js jobFaces; the bench and the gathering nodes left with the cut, 09-crafting 4.17):
    their sale is a trade's pay too, so no dial reaches it. */
export function producedIds(jobs = jobFaces()) {
  const s = new Set();
  for (const j of jobs || []) if (j && j.output) s.add(j.output);
  for (const c of Object.values(CROPS || {})) if (c && c.prod) s.add(c.prod);
  return s;
}

/** `{ itemId: permille }` for every item some open ground drops whose sale is dialed (under 1000); an item missing here sells at 1000.
    `grounds` defaults to the open ones; a measure of a staged pack as if open passes its own. */
export function saleFitPm(grounds = { ...OPEN_GROUNDS, ...OPEN_HALL_GROUNDS }, monsters = MONSTERS, produced = producedIds()) {
  const best = Object.create(null);
  for (const [gid, g] of Object.entries(grounds)) {
    const pm = dialPmOf(gid, g);
    for (const m of new Set(placed(g))) for (const d of (monsters[m] && monsters[m].drops) || []) {
      if (d && typeof d.id === 'string') best[d.id] = Math.max(best[d.id] || 0, pm);
    }
  }
  const out = Object.create(null);
  for (const [id, pm] of Object.entries(best)) if (pm < 1000 && !produced.has(id)) out[id] = pm;
  return Object.freeze(out);
}

export const SALE_FIT_PM = saleFitPm();

/** The sale of one item at its dial: whole gold, never under 1 when there was a sale at all. */
export function dialedSale(bid, id) {
  const pm = Object.prototype.hasOwnProperty.call(SALE_FIT_PM, id) ? SALE_FIT_PM[id] : 1000;
  return pm >= 1000 || !(bid > 0) ? bid : Math.max(1, Math.floor((bid * pm) / 1000));
}

/* THE SALE LADDER HOLDS UNDER THE DIAL (designer 2026-10-23: a better piece never sells for less than its lower-tier twin; tests/hunt-core/drop-tables.mjs
   sale-ladder). The iron pieces also drop on undialed grounds and keep their whole bid, so a Steel piece the Glade and the Warrens drop could sell under
   its Iron twin at the dial. `{ itemId: the piece a tier under it in its line }` (gear-tiers.js GEAR_LADDERS); catalogue.js vendorPriceOf floors a dialed
   piece's sale at its twin's. Only a dialed piece is floored, and only where the dial put it under. */
export const LOWER_TWIN = Object.freeze(GEAR_LADDERS.reduce((acc, l) => {
  let prev = null;
  for (const id of l.ids) { if (!id) continue; if (prev) acc[id] = prev; prev = id; }
  return acc;
}, Object.create(null)));
