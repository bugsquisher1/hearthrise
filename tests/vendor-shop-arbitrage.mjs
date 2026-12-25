#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/vendor-shop-arbitrage.mjs — NO BUY-LOW / SELL-HIGH LOOP AGAINST THE NPCs
//
//   node tests/vendor-shop-arbitrage.mjs             the guard
//   node tests/vendor-shop-arbitrage.mjs --selftest  mutation proof
//
// THE PROPERTY (b565 strict margin, game-designer ruling). For every offer the
// server will SELL for gold (`shop_buy`), the gold the NPC vendor PAYS for
// everything that offer grants (`vendor_sell`) must not exceed HALF the gold the
// offer costs (SHOP_BUYBACK_RATE × shop price). At 1.00 a buy -> sell loop is a
// zero-loss laundering channel; above it, an unbounded gold faucet.
//
// THE AUTHORITATIVE SOURCES — both server-side, never the client mirror:
//   SHOP PRICE   supabase/functions/hr-accrue/catalogue.js GOLD_OFFERS — the
//                exact object shop-buy.js charges from (no SQL shop table
//                exists for item-for-gold; hr_unlock_offers grants unlocks and
//                hr_qm_offers is priced in scrip, so neither can loop gold).
//   VENDOR BID   (a) the edge: catalogue.js vendorPriceOf(ITEMS, id), the
//                    function vendor-sell.js pays from;
//                (b) the database: public.hr_items.value as the LAST migration
//                    in tests/schema-apply-order.json leaves it, run through
//                    the same raw/rate/buy-back formula. The guard takes the HIGHER of
//                    the two, so a drift between the payload and the catalogue
//                    can only make it stricter.
//   An `update public.hr_items` that writes `value` in a shape this parser does
//   not understand FAILS CLOSED (exit 2) rather than being skipped.
//
// THE CRAFT LOOP RETIRED (lane/bench-cut-data-guards, 2026-11-28; W0 Security follow-up of 2026-10-10). It judged the bench
// recipes whose inputs can ALL be bought for gold, and had no subject on the set the cut branched from (0 recipes, no offer sells an
// input: MEASURED at 8840e85c87) and none on the jobs (0 of 129). It passed on nothing. The buy -> make -> sell loop it was
// for is the JOB LOOP's, which prices each input at the CHEAPER of its vendor sale and its shop price: its mutant (Security's
// cheap bars, M5) is planted there now, and the JOB LOOP has a floor (MIN_JOB_GOODS).
//
// THE JOB LOOP (lane/job-goods-vendor, 2026-11-27; HANDOFFS kit-bands-2-3 item
// 5). Every good a town job makes (src/core/trades.js jobRecipes: every band,
// every row a later batch adds) sells to the vendor for at most what its inputs
// cost (each the cheaper of its vendor sale and its shop price: the craft and
// the buy loop in one) plus the floor's pay for the work the job adds
// (floorShare x V of the kind's own work, computed HERE from the lever, never
// read from the cap under test). Held twice: on the shipped catalogue, and with
// the good's book planted at 10,000,000 gold and not raw, so no bench-era book
// (a Dawnsteel Bar books 1,050 over a 95 ore) can carry a job good past it.
//
// THE PLOT LOOP (lane/early-prices-farm, the game designer, 2026-12-05; the
// pre-EA Security review part B, B-3: 17 watered Carrot plots sold about 1,800
// gold an hour to the vendor, outside S-33's work-hour bound; 12-targets 25.2).
// A plot grows goods from a seed and no work hour, so buy a seed -> grow the most
// it can -> sell must not beat the seed, raw or pressed. The most one seed grows
// is computed HERE from the farm's own data, never read from the cap under test:
// its harvests (1 + REGROW_LIMITS for a vine) x (the roll's top + the best Garden
// rung's farmYield + the best companion's: the server's perk stack) x the goods
// a try is (the Farming job's set of the crop; one where no job presses it).
// RAW: that many goods at the vendor's bid. PRESSED: every job that spends the
// crop, the sets one seed's crop fills x (its goods' sale less its other inputs
// and the floor's pay for its work: the press's own work is the JOB LOOP's).
//
// Only vendor > SHOP_BUYBACK_RATE × shop is red; exactly half is the ruling.
// Exit 0 clean, 1 on any violation (each named with both prices), 2 harness.
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job client-guards, step "Vendor/shop arbitrage - no offer is cheaper than its vendor bid"):
//  VENDOR/SHOP ARBITRAGE (b564): no shop_buy offer may cost less gold than
//  vendor_sell pays for what it grants (buy -> sell -> repeat is a faucet).
//  Reads the edge GOLD_OFFERS + vendorPriceOf and hr_items.value at the end
//  of the apply order; --selftest raises one item's bid in each source and
//  requires the offer named, and an unparsed hr_items.value write to fail closed.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as CAT from '../supabase/functions/hr-accrue/catalogue.js';
import { writeFileSync, unlinkSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const { GOLD_OFFERS, VENDOR_RAW_RATE, SHOP_BUYBACK_RATE, SHOP_UNIT_PRICE } = CAT;
import { ITEMS } from '../src/data/items.js';
import { SHOP_LISTED_OFFER_IDS } from '../src/data/supply-basics.js';
import { loadApplyOrder } from '../tools/lib/apply-order.mjs';
import { tradeCatalogue, jobRecipes, valueAt, bandStep } from '../src/core/trades.js';
import { TRADE_LEVERS } from '../src/data/trades.js';
import { CROPS } from '../src/data/gathering.js';
import { REGROW_LIMITS } from '../src/core/farm.js';
import { ROOM_PERKS } from '../src/data/perks.js';
import { COMPANIONS } from '../src/data/companions.js';

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const MIG = join(ROOT, 'supabase', 'migrations');
const readMig = (f) => readFileSync(join(MIG, f), 'utf8');
const ORDER = loadApplyOrder(ROOT).order;

class HarnessError extends Error {}

/** Split one SQL VALUES tuple body into raw tokens ('' escapes honoured). */
function sqlTuple(body) {
  const out = []; let i = 0;
  while (i < body.length) {
    while (body[i] === ' ' || body[i] === ',') i++;
    if (i >= body.length) break;
    if (body[i] === "'") {
      let s = ''; i++;
      while (i < body.length) {
        if (body[i] === "'" && body[i + 1] === "'") { s += "'"; i += 2; continue; }
        if (body[i] === "'") { i++; break; }
        s += body[i++];
      }
      out.push(s);
    } else {
      let s = '';
      while (i < body.length && body[i] !== ',') s += body[i++];
      out.push(s.trim());
    }
  }
  return out;
}

/** Literal `insert into public.hr_items (cols) values (...),(...);` */
function literalInserts(sql, apply) {
  const re = /insert\s+into\s+public\.hr_items\s*\(([^)]*)\)\s*values\s*([\s\S]*?);/gi;
  let m, n = 0;
  while ((m = re.exec(sql))) {
    const cols = m[1].split(',').map((c) => c.trim());
    const iId = cols.indexOf('item_id'), iV = cols.indexOf('value');
    if (iId < 0 || iV < 0) throw new HarnessError('hr_items insert without item_id/value columns');
    /* `on conflict (item_id) do update ... where (a, b) is distinct from (c, d)`
       follows the VALUES list in an upsert; its parenthesised lists are not
       rows. The VALUES body ends where `on conflict` begins. */
    const body = m[2].split(/\bon\s+conflict\b/i)[0];
    const tuples = body.match(/\((?:[^()']|'(?:[^']|'')*')*\)/g) || [];
    for (const t of tuples) { const v = sqlTuple(t.slice(1, -1)); apply(v[iId], Number(v[iV])); n++; }
  }
  return n;
}

/** `insert into public.hr_items ... from jsonb_array_elements(<var>) ... (e->>N)::bigint as value`. */
function jsonbInserts(sql, apply) {
  const re = /insert\s+into\s+public\.hr_items\b[\s\S]*?jsonb_array_elements\((\w+)\)([\s\S]*?);/gi;
  let m, n = 0;
  while ((m = re.exec(sql))) {
    const id = /e->>(\d+)\)?\s+as\s+item_id/.exec(m[2]);
    const val = /\(e->>(\d+)\)::bigint\s+as\s+value/.exec(m[2]);
    const lit = new RegExp(`${m[1]}\\s+constant\\s+jsonb\\s*:=\\s*'([\\s\\S]*?)'::jsonb`).exec(sql);
    if (!id || !val || !lit) throw new HarnessError(`unparsed jsonb hr_items insert from ${m[1]}`);
    for (const row of JSON.parse(lit[1])) { apply(row[+id[1]], Number(row[+val[1]])); n++; }
  }
  return n;
}

/** hr_items.value per item, as the apply order leaves it. */
export function sqlItemValues(order = ORDER, read = readMig) {
  const val = new Map(); let files = 0;
  for (const f of order) {
    const sql = read(f).replace(/--[^\n]*/g, '');
    if (!/public\.hr_items\b/i.test(sql)) continue;
    if (/delete\s+from\s+public\.hr_items\s*;/i.test(sql)) val.clear();
    const apply = (id, v) => {
      if (typeof id !== 'string' || !Number.isFinite(v)) throw new HarnessError(`${f}: bad hr_items row ${id}=${v}`);
      val.set(id, v);
    };
    /* ONE update shape is understood: a literal value over a literal id list,
       `update public.hr_items set value = N where item_id in ('a','b') [and ...]`
       (or `item_id = 'a'`). Applied in file order AFTER this file's inserts. */
    const updates = [];
    for (const u of sql.matchAll(/update\s+public\.hr_items\b[\s\S]*?\bset\b([\s\S]*?)\b(from|where)\b([\s\S]*?);/gi)) {
      if (!/\bvalue\s*=/.test(u[1])) continue;
      const lit = /^\s*value\s*=\s*(\d+)\s*$/.exec(u[1]);
      const ids = u[2].toLowerCase() === 'where'
        ? /^\s*item_id\s+(?:in\s*\(((?:\s*'[a-z0-9_]+'\s*,?)+)\)|=\s*('[a-z0-9_]+'))/i.exec(u[3]) : null;
      if (!lit || !ids) throw new HarnessError(`${f}: unparsed hr_items.value UPDATE — teach this guard its shape`);
      const list = (ids[1] || ids[2]).match(/'([a-z0-9_]+)'/gi).map((x) => x.slice(1, -1));
      updates.push(() => { for (const id of list) apply(id, Number(lit[1])); });
    }
    if (literalInserts(sql, apply) + jsonbInserts(sql, apply) > 0) files++;
    for (const u of updates) u();
  }
  if (val.size < 100 || files === 0) throw new HarnessError(`hr_items parse is vacuous (${val.size} rows, ${files} files)`);
  return val;
}

/** The SQL-side bid: same formula as vendorPriceOf, `value` from the database. */
function sqlBid(sqlVal, items, id) {
  const v = sqlVal.get(id) || 0;
  if (!(v > 0)) return 0;
  const it = Object.prototype.hasOwnProperty.call(items, id) ? items[id] : null;
  const bid = it && it.raw ? Math.max(1, Math.floor(v * VENDOR_RAW_RATE)) : v;
  const unit = Object.prototype.hasOwnProperty.call(SHOP_UNIT_PRICE, id) ? SHOP_UNIT_PRICE[id] : 0;
  return unit > 0 ? Math.min(bid, Math.max(1, Math.floor(SHOP_BUYBACK_RATE * unit))) : bid;
}

/** The STRICT margin. Never read from the module under test, so a mutant that
    raises SHOP_BUYBACK_RATE cannot also raise the bar it is measured against. */
const MARGIN = 0.5;

/** Pure: every offer whose vendor revenue beats half its price. */
export function findArbitrage({ offers = GOLD_OFFERS, items = ITEMS, sqlVal, vendorPriceOf = CAT.vendorPriceOf }) {
  const bad = []; let priced = 0;
  for (const id of Object.keys(offers)) {
    const o = offers[id];
    let edge = 0, db = 0;
    for (const g of o.grant) {
      edge += g.amount * vendorPriceOf(items, g.id);
      db += g.amount * sqlBid(sqlVal, items, g.id);
    }
    const sell = Math.max(edge, db);
    if (sell > 0) priced++;
    if (sell > MARGIN * o.gold) {
      bad.push({ offer: id, items: o.grant.map((g) => `${g.amount}x${g.id}`).join('+'), shop: o.gold, vendor: sell, edge, db });
    }
  }
  return { bad, priced, total: Object.keys(offers).length };
}

/** Cheapest gold price of ONE unit of each item, over single-item gold offers. */
function unitPrices(offers) {
  const unit = Object.create(null);
  for (const id of Object.keys(offers)) {
    const o = offers[id];
    if (!o || !Array.isArray(o.grant) || o.grant.length !== 1 || !(o.gold > 0)) continue;
    const g = o.grant[0]; const each = o.gold / g.amount;
    if (!(g.amount > 0)) continue;
    if (!(g.id in unit) || each < unit[g.id]) unit[g.id] = each;
  }
  return unit;
}

/* THE JOB LOOP's bound, computed HERE: floorShare from the lever (src/data/trades.js), V from the one value formula (src/core/trades.js
   valueAt, pinned to its SQL twin by tests/trade-formulas.mjs) of the kind's OWN work at its band's step. Never the cap's own workBid,
   so a mutant that prices the work dearer cannot also raise the bar it is measured against. */
const FLOOR_PM = Math.round(TRADE_LEVERS.store.floorShare * 1000);
const PLANTED_BOOK = 10000000;
const MIN_JOB_GOODS = 20;

/** Pure: every job recipe whose good sells to the vendor for more than its inputs' cost (the cheaper of each one's sale and its shop
    price) plus the floor's pay for the work it adds, on `items` as shipped and with the good's book planted at PLANTED_BOOK, not raw. */
export function findJobArbitrage({ items = ITEMS, offers = GOLD_OFFERS, vendorPriceOf = CAT.vendorPriceOf, cat = tradeCatalogue() } = {}) {
  const unit = unitPrices(offers);
  const bad = [], goods = new Set();
  const recipes = jobRecipes(cat);
  for (const r of recipes) {
    const work = Math.floor((FLOOR_PM * valueAt(cat.kinds[r.kind].ownUh, bandStep(r.band))) / 1000);
    const cost = (its) => Object.entries(r.inputs).reduce((t, [id, n]) => t + n * Math.min(vendorPriceOf(its, id), id in unit ? unit[id] : Infinity), 0);
    const planted = { ...items, [r.face]: { ...(items[r.face] || { n: r.face }), v: PLANTED_BOOK, raw: false } };
    goods.add(r.face);
    for (const [how, its] of [['as shipped', items], ['book planted at ' + PLANTED_BOOK, planted]]) {
      /* ONE SET's goods (r.out: a meal-line set is an hour of uses, src/core/trades.js setGoods; QA pass 7 item 5) share its inputs and work */
      const inputs = cost(its), sale = vendorPriceOf(its, r.face) * Math.max(1, r.out || 1);
      if (sale > inputs + work) bad.push({ recipe: r.id, face: r.face, how, sale, inputs, work });
    }
  }
  return { bad, goods: goods.size, recipes: recipes.length };
}

/* THE PLOT LOOP's most goods a seed grows, from the farm's own data (never plotSaleBounds, the cap under test) */
const MIN_CROPS = 6;
const mostPerk = () => Math.max(0, ...ROOM_PERKS.garden.map((r) => Number(r && r.farmYield) || 0))
  + Math.max(0, ...Object.values(COMPANIONS).map((c) => Number(c && c.bonus && c.bonus.farmYield) || 0));

/** Pure: every crop whose seed, grown to the most it can and sold raw or pressed, pays the vendor more than the seed cost at the shop. */
export function findPlotArbitrage({ items = ITEMS, offers = GOLD_OFFERS, vendorPriceOf = CAT.vendorPriceOf, cat = tradeCatalogue(), crops = CROPS } = {}) {
  const unit = unitPrices(offers);
  const recipes = jobRecipes(cat);
  const perk = mostPerk();
  const bad = [];
  let judged = 0;
  for (const [id, c] of Object.entries(crops)) {
    if (c.retired) continue;   // no seed is sold for it, so there is no loop to buy into
    const seed = c.seed in unit ? unit[c.seed] : 0;
    const sets = recipes.filter((r) => r.trade === 'farming' && r.face === c.prod).reduce((m, r) => Math.max(m, r.out || 1), 1);
    const goods = (1 + (c.regrows === true ? (REGROW_LIMITS[id] || 0) : 0)) * (c.yield[1] + perk) * sets;
    judged++;
    const raw = goods * vendorPriceOf(items, c.prod);
    if (raw > seed) bad.push({ crop: id, how: 'sold raw', sale: raw, seed, goods });
    for (const r of recipes) {
      const n = r.inputs[c.prod];
      if (!(n > 0)) continue;
      const work = Math.floor((FLOOR_PM * valueAt(cat.kinds[r.kind].ownUh, bandStep(r.band))) / 1000);
      const others = Object.entries(r.inputs).filter(([i]) => i !== c.prod)
        .reduce((t, [i, k]) => t + k * Math.min(vendorPriceOf(items, i), i in unit ? unit[i] : Infinity), 0);
      const sale = (goods / n) * (Math.max(1, r.out || 1) * vendorPriceOf(items, r.face) - others - work);
      if (sale > seed) bad.push({ crop: id, how: 'pressed by ' + r.id + ' into ' + r.face, sale: Math.round(sale), seed, goods });
    }
  }
  return { bad, judged };
}

function reportPlot({ bad, judged }) {
  if (judged < MIN_CROPS) throw new HarnessError(`vacuous: ${judged} crops judged (at least ${MIN_CROPS})`);
  for (const b of bad) console.log(`  ✗ plot loop ${b.crop} (${b.how}): the most one seed grows (${b.goods} goods) sells for ${b.sale}g > its seed's ${b.seed}g`);
  console.log(`vendor-shop-arbitrage: ${judged} crop(s), ${bad.length} plot-loop violation(s)`);
  return bad.length ? 1 : 0;
}

function reportJob({ bad, goods, recipes }) {
  if (goods < MIN_JOB_GOODS) throw new HarnessError(`vacuous: ${goods} job goods from ${recipes} job recipes (at least ${MIN_JOB_GOODS})`);
  for (const b of bad) console.log(`  ✗ job loop ${b.recipe} -> ${b.face} (${b.how}): vendor ${b.sale}g > inputs ${b.inputs}g + the floor's pay for its work ${b.work}g`);
  console.log(`vendor-shop-arbitrage: ${recipes} job recipe(s), ${goods} job good(s), ${bad.length} job-loop violation(s)`);
  return bad.length ? 1 : 0;
}

function report({ bad, priced, total }) {
  if (total === 0 || priced === 0) throw new HarnessError(`vacuous: ${total} gold offers, ${priced} with a vendor bid`);
  for (const b of bad) {
    console.log(`  ✗ ${b.offer} (${b.items}): vendor ${b.vendor}g > ${MARGIN} × shop ${b.shop}g (edge ${b.edge}g, hr_items ${b.db}g)`);
  }
  console.log(`vendor-shop-arbitrage: ${total} gold offers, ${priced} vendorable, ${bad.length} violation(s)`);
  return bad.length ? 1 : 0;
}

/** Patch `text` at an anchor that must match exactly once. */
function patchOnce(text, find, repl) {
  if (text.split(find).length !== 2) throw new HarnessError(`mutant anchor matched ${text.split(find).length - 1}x: ${find}`);
  return text.replace(find, repl);
}

/** Import catalogue.js with ONE textual patch, from a sibling temp file so its
    relative imports resolve. The anchor must match exactly once. With `core`
    ([find, repl]), a src/core module (`coreFile`, trades.js unless named) is
    patched too, as a sibling temp file the catalogue's patch names by `__CORE__`. */
async function mutantCatalogue(find, repl, { core = null, coreFile = 'trades.js' } = {}) {
  const src = join(ROOT, 'supabase', 'functions', 'hr-accrue', 'catalogue.js');
  const stamp = `${process.pid}-${Date.now()}`;
  const coreName = `.${coreFile.replace(/\.js$/, '')}.mutant-${stamp}.js`;
  const coreTmp = core ? join(ROOT, 'src', 'core', coreName) : null;
  const tmp = join(ROOT, 'supabase', 'functions', 'hr-accrue', `.catalogue.mutant-${stamp}.js`);
  if (coreTmp) writeFileSync(coreTmp, patchOnce(readFileSync(join(ROOT, 'src', 'core', coreFile), 'utf8'), core[0], core[1]));
  try {
    writeFileSync(tmp, patchOnce(readFileSync(src, 'utf8'), find, coreTmp ? repl.replace('__CORE__', coreName) : repl));
    try { return await import(pathToFileURL(tmp).href); } finally { unlinkSync(tmp); }
  } finally { if (coreTmp) unlinkSync(coreTmp); }
}

async function selftest() {
  const sqlVal = sqlItemValues();
  const fails = [];
  const clean = findArbitrage({ sqlVal });
  if (clean.bad.length) fails.push(`control: tree is not clean (${clean.bad.map((b) => b.offer).join(', ')})`);
  /* The planted victim: a LISTED offer (one shop_buy sells) whose book value (50g)
     is well above the half-price bid. W0: steel_platebody, the b565 victim, left
     the shop; v0.2.31: the equip.* gear rows (stone_maul) left it too. */
  const VICTIM = 'supply.pumpkin_seed';
  const target = SHOP_LISTED_OFFER_IDS.has(VICTIM) ? GOLD_OFFERS[VICTIM] : null;
  if (!target || target.grant.length !== 1) throw new HarnessError(`${VICTIM} is not a listed single-grant gold offer`);
  const caught = (r) => r.bad.some((b) => b.offer === target.id);

  // M1 — the edge cap removed: vendorPriceOf bids book value again.
  const m1 = await mutantCatalogue(
    '  return unit > 0 ? Math.min(bid, Math.max(1, Math.floor(SHOP_BUYBACK_RATE * unit))) : bid;',
    '  return bid;');
  if (!caught(findArbitrage({ sqlVal, vendorPriceOf: m1.vendorPriceOf }))) fails.push('M1 buy-back cap removed: not caught by name');

  // M2 — the rate drifts above the ruling (0.5 -> 0.6).
  const m2 = await mutantCatalogue('export const SHOP_BUYBACK_RATE = 0.5;', 'export const SHOP_BUYBACK_RATE = 0.6;');
  if (!caught(findArbitrage({ sqlVal, vendorPriceOf: m2.vendorPriceOf }))) fails.push('M2 SHOP_BUYBACK_RATE=0.6: not caught by name');

  // M3 — the cheapest-unit index loses the item (cap silently skipped).
  const m3 = await mutantCatalogue(
    '  const unit = catalogueGet(SHOP_UNIT_PRICE, id);',
    `  const unit = id === '${target.grant[0].id}' ? 0 : catalogueGet(SHOP_UNIT_PRICE, id);`);
  if (!caught(findArbitrage({ sqlVal, vendorPriceOf: m3.vendorPriceOf }))) fails.push(`M3 unit index drops ${target.grant[0].id}: not caught by name`);

  // M4 — an unparseable later write to hr_items.value must fail closed.
  const item = target.grant[0].id;
  const last = ORDER[ORDER.length - 1];
  try {
    sqlItemValues(ORDER, (f) => readMig(f) + (f === last ? `
update public.hr_items set value = value * 2 where item_id = '${item}';
` : ''));
    fails.push('M4 unparsed hr_items.value UPDATE: accepted silently');
  } catch (e) { if (!(e instanceof HarnessError)) throw e; }

  // M5 — Security's mutant (the retired CRAFT LOOP's): the counter sells a job's inputs cheap, so buy -> make -> sell pays. Planted on a
  //      one-input job and on one whose inputs are another job's goods; the JOB LOOP must name each.
  const cheap = (...ids) => Object.assign(Object.create(null), GOLD_OFFERS, Object.fromEntries(ids.map((id) => ['equip.__mut_' + id,
    { id: 'equip.__mut_' + id, gold: 1, grant: [{ id, amount: 1 }] }])));
  for (const [job, ids] of [['bar_b3', ['mithril_ore']], ['honing_stone_b3', ['mithril_bar']]]) {
    const r = findJobArbitrage({ offers: cheap(...ids) });
    if (!r.bad.some((b) => b.recipe === job)) fails.push(`M5 the counter sells ${ids.join(' and ')} at 1 g (${job} pays over its inputs): not caught`);
  }
  // M6 — a loop over nothing is a harness error, never a pass: no job, and one good under the floor.
  for (const goods of [0, MIN_JOB_GOODS - 1]) {
    try { reportJob({ bad: [], goods, recipes: goods }); fails.push(`M6 ${goods} job goods: passed on nothing`); } catch (e) { if (!(e instanceof HarnessError)) throw e; }
  }

  // M7 — an UPSERT's `on conflict (item_id) ... where (a,b) is distinct from (c,d)`
  //      must not be read as rows (it was: exit 2), and its VALUES row must land.
  const v5 = sqlItemValues(ORDER, (f) => readMig(f) + (f === last ? `
insert into public.hr_items (item_id, name, tradeable, kind, value, req_skill, req_lv, heals, auto_eatable)
  values ('${item}','X',true,null,99999,null,null,null,false)
  on conflict (item_id) do update set value = excluded.value
  where (public.hr_items.value, public.hr_items.name) is distinct from (excluded.value, excluded.name);
` : ''));
  /* Asserted on the PARSE, not on findArbitrage: the buy-back cap (sqlBid)
     bounds any value, so an offer verdict cannot tell a lost row from a read one. */
  if (v5.get(item) !== 99999) fails.push(`M7 upsert: the VALUES row was not read (got ${v5.get(item)})`);

  // M8 — the understood UPDATE shape raises the value: it must be APPLIED, not skipped.
  const v6 = sqlItemValues(ORDER, (f) => readMig(f) + (f === last ? `
update public.hr_items set value = 99999 where item_id in ('${item}') and value is distinct from 99999;
` : ''));
  if (v6.get(item) !== 99999) fails.push(`M8 literal value UPDATE: parsed but not applied (got ${v6.get(item)})`);

  // M9 to M12 — THE JOB LOOP. Each plants a wrong cap and the arm must name Smelt Mithril Bars (bar_b3: a 40-book ore, a 250-book bar) with
  //      its book planted; the clean tree is the control.
  const cleanJob = findJobArbitrage();
  if (cleanJob.bad.length) fails.push(`job control: tree is not clean (${cleanJob.bad.map((b) => b.recipe + ' ' + b.how).join(', ')})`);
  const jobCaught = (vp) => findJobArbitrage({ vendorPriceOf: vp }).bad.some((b) => b.recipe === 'bar_b3' && /planted/.test(b.how));
  const JOB_MUTANTS = [
    ['M9 the job cap removed (a job good sells at its book again)', '  return plotCapped(id, jobCapped(items, id, bookSaleOf(items, id), path));', '  return plotCapped(id, bookSaleOf(items, id));'],
    ['M10 a job\'s inputs priced at their book, not their sale',
      '    for (const [input, n] of r.inputs) bound += n * (below.has(input) ? 0 : saleOf(items, input, below));',
      '    for (const [input, n] of r.inputs) bound += n * (Number((items[input] || {}).v) || 0);'],
    ['M11 the work paid twice the floor', '    let bound = r.workBid;', '    let bound = r.workBid * 2;'],
  ];
  for (const [why, find, repl] of JOB_MUTANTS) if (!jobCaught((await mutantCatalogue(find, repl)).vendorPriceOf)) fails.push(why + ': not caught');
  // M13 (lane/qa7-work, QA pass 7 item 5) — a set's goods are not shared out: one Cooked Shrimp keeps its whole set's cap, so a Cook Shrimp
  //      set (146 goods at 2 g) sells for 292 g against a 1 g shrimp and 90 g of work. The arm must name Cook Shrimp as shipped.
  const m13 = await mutantCatalogue('    cap = Math.min(cap, Math.floor(bound / Math.max(1, r.out || 1)));', '    cap = Math.min(cap, bound);');
  if (!findJobArbitrage({ vendorPriceOf: m13.vendorPriceOf }).bad.some((b) => b.recipe === 'meal_b0' && b.how === 'as shipped')) fails.push('M13 a set\'s goods each keep the whole set\'s cap: not caught');
  // M12 — src/core/trades.js workBid prices the good's WHOLE work (its store bid) instead of the work its job adds: the cap then lets a
  //      bar carry its ore's work twice. Planted in a sibling copy of the core module that a patched catalogue imports.
  const m12 = await mutantCatalogue("import { jobSaleBounds, jobRecipes } from '../../../src/core/trades.js';", "import { jobSaleBounds, jobRecipes } from '../../../src/core/__CORE__';",
    { core: ['valueAt(kind.ownUh, bandStep(band))', 'valueAt(kind.workUh, bandStep(band))'] });
  if (!jobCaught(m12.vendorPriceOf)) fails.push('M12 workBid on the whole good\'s work (src/core/trades.js): not caught');

  // M14 to M17 — THE PLOT LOOP (Security part B, B-3). The clean tree is the control; each plants a wrong plot cap and the arm must name the crop
  //      (and the way it sells) it lets mint gold. M16 and M17 patch src/core/farm.js plotSaleBounds through a sibling copy the catalogue imports.
  const cleanPlot = findPlotArbitrage();
  if (cleanPlot.bad.length) fails.push(`plot control: tree is not clean (${cleanPlot.bad.map((b) => b.crop + ' ' + b.how).join(', ')})`);
  const plotCaught = (vp, crop, how) => findPlotArbitrage({ vendorPriceOf: vp }).bad.some((b) => b.crop === crop && how.test(b.how));
  const FARM_IMPORT = "import { plotSaleBounds } from '../../../src/core/farm.js';";
  const FARM_MUTANT = "import { plotSaleBounds } from '../../../src/core/__CORE__';";
  const PLOT_MUTANTS = [
    ['M14 the plot cap removed (a Carrot sells at its Pull job\'s work: B-3 as found)', 'carrot', /^sold raw$/,
      ['  return plotCapped(id, jobCapped(items, id, bookSaleOf(items, id), path));', '  return jobCapped(items, id, bookSaleOf(items, id), path);']],
    /* Emberfruit Cordial, not Carrot Juice: since the drink batches changed size (2392) a carrot's 1 gp is lost in the juice's rounding, so no price moves there */
    ['M15 a press counts its crop at the Pull job\'s work, not the seed\'s cap', 'emberfruit', /^pressed by .* into emberfruit_cordial$/,
      ['    for (const [input, n] of r.inputs) bound += n * (below.has(input) ? 0 : saleOf(items, input, below));',
        '    for (const [input, n] of r.inputs) bound += n * (below.has(input) ? 0 : jobCapped(items, input, bookSaleOf(items, input), below));']],
    ['M16 a vine grows one harvest a seed (its regrows forgotten)', 'emberfruit', /^sold raw$/, [FARM_IMPORT, FARM_MUTANT],
      { coreFile: 'farm.js', core: ['    const harvests = 1 + (c.regrows === true ? Math.max(0, Math.floor(Number(REGROW_LIMITS[id]) || 0)) : 0);', '    const harvests = 1;'] }],
    ['M17 the companion\'s try left out of the most a seed grows', 'wheat', /^sold raw$/, [FARM_IMPORT, FARM_MUTANT],
      { coreFile: 'farm.js', core: ['  return garden + worn;', '  return garden;'] }],
  ];
  for (const [why, crop, how, [find, repl], opts] of PLOT_MUTANTS) {
    if (!plotCaught((await mutantCatalogue(find, repl, opts || {})).vendorPriceOf, crop, how)) fails.push(why + ': not caught');
  }
  // M18 — a plot loop over too few crops is a harness error, never a pass.
  try { reportPlot({ bad: [], judged: MIN_CROPS - 1 }); fails.push(`M18 ${MIN_CROPS - 1} crops: passed on nothing`); } catch (e) { if (!(e instanceof HarnessError)) throw e; }

  for (const f of fails) console.log(`  ✗ ${f}`);
  console.log(`vendor-shop-arbitrage --selftest: control + 18 mutants on ${target.id} (${item}), bar_b3 and the crops, ${fails.length} failure(s)`);
  return fails.length ? 1 : 0;
}

try {
  process.exitCode = process.argv.includes('--selftest')
    ? await selftest()
    : report(findArbitrage({ sqlVal: sqlItemValues() })) | reportJob(findJobArbitrage()) | reportPlot(findPlotArbitrage());
} catch (e) {
  console.error(`vendor-shop-arbitrage: HARNESS ${e instanceof HarnessError ? '' : 'CRASH '}${e.message}`);
  process.exitCode = 2;
}
