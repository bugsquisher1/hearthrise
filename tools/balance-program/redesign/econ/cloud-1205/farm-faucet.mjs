#!/usr/bin/env node
// tools/balance-program/redesign/econ/cloud-1205/farm-faucet.mjs — THE FARM'S NPC-SALE FAUCET, CROP BY CROP (lane/cloud-balance-checks,
// 2026-12-05; Security review 2026-12-04 part B finding B-3). COMPUTED from the tree's own tables: a plot's tries (src/data/gathering.js
// CROPS yield, + the perk's try), the goods a try is (src/core/trades.js jobRecipes, 1123-farm-press-tries.sql per_try), the store's bid
// (hr-accrue catalogue.js vendorPriceOf, the edge's twin of hr_hunt_vendor_value) and the seed's store price (src/data/supply-basics.js).
//   node tools/balance-program/redesign/econ/cloud-1205/farm-faucet.mjs [--plots 17] [--perk 1]
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..', '..');
const imp = (p) => import(pathToFileURL(join(ROOT, p)).href);
const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? Number(argv[i + 1]) : d; };
const PLOTS = arg('plots', 17), PERK = arg('perk', 1);
const { CROPS } = await imp('src/data/gathering.js');
const { ITEMS } = await imp('src/data/items.js');
const CAT = await imp('supabase/functions/hr-accrue/catalogue.js');
const SB = await imp('src/data/supply-basics.js');
const TR = await imp('src/core/trades.js');
const FARM = await imp('src/core/farm.js');
const recipes = TR.jobRecipes();
const perTryOf = (prod) => Math.max(1, ...recipes.filter((r) => r.trade === 'farming' && r.face === prod).map((r) => r.out));
console.log(`plots ${PLOTS}, perk tries +${PERK}, watered the whole way (growth x${FARM.WATER_RATE})`);
console.log('crop        req  hours(watered)  tries  per try  goods/harvest  bid  seed  net/harvest  g/h a plot  g/h on ' + PLOTS + '   bid that breaks even (seed / goods)');
const out = [];
for (const [id, c] of Object.entries(CROPS)) {
  const tries = (c.yield[0] + c.yield[1]) / 2 + PERK, per = perTryOf(c.prod), goods = tries * per;
  const bid = CAT.vendorPriceOf(ITEMS, c.prod), seedRow = SB.SUPPLY_SHOP_OFFERS.find((o) => o.item === c.seed), seed = seedRow ? seedRow.price : null;
  const h = c.hours / FARM.WATER_RATE, net = goods * bid - (seed || 0), gh = net / h;
  out.push({ id, gh: gh * PLOTS });
  console.log(id.padEnd(11) + String(c.req).padStart(4) + (c.hours + ' (' + h + ')').padStart(16) + tries.toFixed(1).padStart(7) + String(per).padStart(9) + String(goods).padStart(15) + String(bid).padStart(5) + String(seed).padStart(6)
    + String(Math.round(net)).padStart(13) + gh.toFixed(0).padStart(12) + (gh * PLOTS).toFixed(0).padStart(11) + '   ' + (seed ? (seed / goods).toFixed(3) : '-'));
}
