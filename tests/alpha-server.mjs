#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/alpha-server.mjs — LANE S2'S SERVER HALF, PROVEN ON THE REAL CHAIN.
//
//   node tests/alpha-server.mjs            the guard (every arm)
//   node tests/alpha-server.mjs --mutate   every planted defect must be CAUGHT by its arm
//
// Ships with the eight 2026-10-25 S2 migrations (alpha catalogue, bag rules,
// shop supplies, hunt presets, account items + names, stamina refill,
// blessings, party invites). Each file's own §-self-check runs once, at apply;
// this adds what a self-check structurally cannot:
//   A-IDEM    every S2 file RE-APPLIES at chain end byte-identically (schema
//             inventory + every public body + the section and baseline rows);
//   A-DATA    one price, two readers: the edge's shop_buy catalogue
//             (src/data/shops.js -> catalogue.js GOLD_OFFERS: the tools) and
//             its supply price list (SUPPLY_PRICE_LIST, never sold) agree with
//             the SQL hr_shop_supply_offers row for row; the vendor never bids
//             more than half of one (buy-then-sell loses); the
//             SQL stamina and blessing prices equal the data's own functions
//             (stamina-refill.js refillPrice, wage.js blessingPrice: the one Blessing);
//   A-LOCK    the REAL edge verb vendor_sell_many refuses a locked item
//             (`item_locked`, hr_apply's, under the lock) and sells it unlocked;
//   A-NO-SUPPLY  the Shop sells no supplies (Tyler 2026-10-20,
//             2026-11-02-shop-no-supplies.sql): the `shop` section offers the
//             tools only and no refill; the refill and restock verbs are gone
//             for `authenticated`; the REAL edge shop_buy refuses a supply offer
//             (supplies_not_sold) and moves no gold, and sells a seed from the seed counter (lane/b-orphan-sources). (The per-use store charge from the bar is
//             tests/hunt-sessions-settle.mjs STORE, unchanged.)
//   A-OUTFITTER  the Shop's gear (designer 2026-10-22, 2026-11-24-shop-outfitter.sql):
//             the section lists every gear row at its price, the REAL edge
//             shop_buy sells one (and two rings in one buy) with a `shop` ledger
//             row naming the unit, and the vendor pays at most half back.
//   A-LOOT-AWAY / A-LOOT-ATTENDED  the loot plans in the REAL settle (tick and
//             player door): NOTHING SELLS AT PICKUP (Tyler 2026-10-25, 2027-01-23-
//             loot-dispatch.sql: a sell plan waits in the bag for Dispatch loot, no
//             gold, no loot_sell row); ignore leaves the picked-up units behind; a
//             locked item is kept; the pickups are tallied the same;
//   A-BLESS-AWAY / A-BLESS-ATTENDED  a blessed death in the REAL settle: the
//             death (one a hunt since the core rebuild) keeps loss − floor(loss x
//             permille / 1000) of its Level and skill price, the tiers are used up,
//             the saving journalled;
//   (A-STAMINA RETIRED by lane/r8-hunting-day: 1058-hunting-blocks.sql takes the refill off every client and
//             a bought hunting block replaces it. Its subject, a purchase DURING a hunt raises the pool at the
//             session's settled_to and the hunt runs on, is tests/hunting-blocks.mjs HB-BOTH, on both doors to
//             the exact end; its mutant "charges and never writes the pool" is HB-BOTH's, killed there.)
//   A-PARTY   invite by name -> accept -> the leader's one start enters both
//             members with their OWN bags, and the instance settles them; a kicked
//             hunter is ended `left` at its leave and the instance settles on
//             without it (Security reopen #2, 2026-10-29-party-security.sql); the
//             leader, its line All come home (the party's rule, 1093-party-rule.sql), is NOT
//             sent home: a kick sends nobody home (Coordinator ruling 2026-10-23).
// ════════════════════════════════════════════════════════════════════════
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { bootReplay, inventory, LAST_PATCHED, ROOT } from './schema-replay.mjs';
import { isMain } from './_is-main.mjs';
import { goldOf } from './_gold.mjs';
import { OUT_NAME as ALPHA_CATALOGUE } from '../tools/gen-alpha-catalogue.mjs';
import { SUPPLY_SHOP_OFFERS } from '../src/data/supply-basics.js';
import { loadApplyOrder } from '../tools/lib/apply-order.mjs';

const MUTATE = process.argv.includes('--mutate');
const FN = join('supabase', 'functions', 'hr-accrue');
const MIG = (f) => join(ROOT, 'supabase', 'migrations', f);
export const S2_FILES = Object.freeze(['2026-10-25-drinks-catalogue.generated.sql', '2026-10-25-hunt-sessions-catalogue.generated.sql',
  '2026-10-25-alpha-catalogue.generated.sql', '2026-10-25-bag-rules.sql', '2026-10-25-shop-supplies.sql',
  '2026-10-25-hunt-presets.sql', '2026-10-25-account-items.sql', '2026-10-25-stamina-refill.sql', '2026-10-25-blessings.sql',
  '2026-10-25-party-invites.sql', '2026-10-25-settle-hooks.sql']);
const idem = () => crypto.randomUUID();

async function harness() {
  const { HARNESS: H } = await import('./hunt-sessions-settle.mjs');
  const u = (p) => pathToFileURL(join(ROOT, p)).href;
  const M = await H.loadEdge(ROOT);
  const X = {
    VS: await import(u(join(FN, 'vendor-sell.js'))), SB: await import(u(join(FN, 'shop-buy.js'))),
    CAT: await import(u(join(FN, 'catalogue.js'))), SR: await import(u('src/data/stamina-refill.js')),
    WG: await import(u('src/core/wage.js')), SUP: await import(u('src/data/supply-basics.js')), SHOPS: await import(u('src/data/shops.js')),
    GEN: await import(u('tools/gen-alpha-catalogue.mjs')),
  };
  return { H, M, X };
}

/* As PostgREST calls it: the JWT subject set, `set role authenticated`. */
async function asAuth(db, uid, sql, params) {
  await db.query("select set_config('request.jwt.claim.sub', $1, true)", [uid]);
  await db.exec('set role authenticated');
  try { const r = (await db.query(sql, params)).rows[0]; return r ? Object.values(r)[0] : undefined; }
  finally { await db.exec('reset role'); }
}
/* The gold the hero spends: its ACCOUNT's purse (2026-12-15-account-gold.sql), or its own on an older chain. */
const gold = async (H, db, uid) => goldOf((sql, p) => db.query(sql, p).then((r) => r.rows), uid, 0);
const qty = async (H, db, uid, item) => Number(await H.one(db, 'select coalesce((select qty from public.player_inventory where user_id = $1 and slot = 0 and item_id = $2), 0)', [uid, item]));

// ═══════════════════════════════════════════════════════════════════════
const ARMS = {
  'A-IDEM': async (db0) => {
    /* At the S2 files' OWN position (a boot up to the last of them): the core rebuild later drops columns
       the S2 catalogues name (hr_start_kit.max_hp), so a chain-end re-apply is refused for that reason. */
    const { db } = await bootReplay({ upTo: S2_FILES[S2_FILES.length - 1] });
    try {
    const bodies = async () => JSON.stringify((await db.query(`select p.oid::regprocedure::text as f, md5(p.prosrc) as h, coalesce(p.proacl::text, '') as acl
      from pg_proc p where p.pronamespace = 'public'::regnamespace order by 1`)).rows);
    const rows = async () => JSON.stringify([(await db.query('select key, fn, note from public.hr_state_sections order by key')).rows,
      (await db.query('select proname, identity_args, grantee, note from public.hr_client_rpc_baseline order by 1, 2, 3')).rows]);
    const before = JSON.stringify([await inventory(db), await bodies(), await rows()]);
    for (const f of S2_FILES) {
      try { await db.exec(readFileSync(MIG(f), 'utf8').replace(/\r\n/g, '\n')); }
      catch (e) { return [`the second apply of ${f} RAISED: ${String(e.message).split('\n')[0]}`]; }
    }
    const after = JSON.stringify([await inventory(db), await bodies(), await rows()]);
    return before === after ? [] : ['a second apply of the S2 files moved the schema, a body, a section row or a baseline row'];
    } finally { await db.close().catch(() => {}); }
  },

  'A-DATA': async (db, { H, M, X }) => {
    const p = [];
    try { X.GEN.supplyRows(); } catch (e) { p.push('the shipped supply rows are refused: ' + e.message); }
    const sql = await H.q(db, 'select offer_id, item_id, kind, price from public.hr_shop_supply_offers order by offer_id');
    if (sql.length !== X.SUP.SUPPLY_SHOP_OFFERS.length) p.push(`hr_shop_supply_offers has ${sql.length} rows, the data ${X.SUP.SUPPLY_SHOP_OFFERS.length}`);
    const listed = Object.fromEntries(X.SHOPS.SUPPLY_PRICE_LIST.map((o) => [o.id, o]));
    for (const r of sql) {
      /* A tool or a gear piece is a shop_buy offer; a supply is only a price (the vendor's cap), refused by name. */
      const sold = X.SUP.SHOP_SOLD_KINDS.includes(r.kind);
      const edge = sold ? X.CAT.GOLD_OFFERS[r.offer_id] : listed[r.offer_id] && { gold: listed[r.offer_id].cost[0].amount, grant: listed[r.offer_id].grant };
      if (!edge || edge.gold !== Number(r.price) || edge.grant.length !== 1 || edge.grant[0].id !== r.item_id || edge.grant[0].amount !== 1) {
        p.push(`${r.offer_id}: SQL ${r.price} g vs edge ${JSON.stringify(edge)}`);
      }
      if (!sold && (X.CAT.GOLD_OFFERS[r.offer_id] || X.CAT.OFFER_REFUSALS[r.offer_id] !== 'supplies_not_sold')) p.push(`${r.offer_id}: a supply is sold by shop_buy`);
      /* One item, one price: no other authored offer sells a tool or gear piece (the legacy equip.* rows it replaced are gone). */
      if (sold) for (const o of X.SHOPS.SHOP_OFFERS) if (o.id !== r.offer_id && (o.grant || []).some((g) => g.kind === 'item' && g.id === r.item_id)) p.push(`${r.item_id}: also sold by ${o.id}`);
      /* The vendor never pays more than half what the Shop SELLS an item for (no buy-then-sell loop). A supply is never
         sold (supplies_not_sold, above: a store shot is bought and spent per use, never held), so its row is only the
         vendor's cap, half its price floored at 1 (catalogue.js vendorPriceOf: a crafted arrow is worth something),
         which at the 1 g store shot (designer 2026-10-23) is the price itself. */
      const bid = X.CAT.vendorPriceOf(M.ITEMS, r.item_id);
      const cap = sold ? Number(r.price) / 2 : Math.max(1, Math.floor(Number(r.price) * X.CAT.SHOP_BUYBACK_RATE));
      if (bid > cap) p.push(`${r.item_id}: the vendor bids ${bid}, more than ${sold ? 'half its shop price' : 'its cap at the store price'} ${r.price}`);
      const sqlBid = await H.one(db, 'select unit from public.hr_hunt_vendor_value where item_id = $1', [r.item_id]);
      if (sqlBid != null && Number(sqlBid) !== bid) p.push(`${r.item_id}: SQL vendor bid ${sqlBid} vs edge ${bid}`);
    }
    /* EVERY SERVER SHOP OFFER IS LISTED BY EXACTLY ONE SHOP TAB (lane/b-gold-sinks, 2026-10-22): the ids shop_buy
       sells are exactly the ids the `shop` section serves, and each served kind has exactly one Buy list in the
       client's Shop window. A price no window shows is still a price a forged intent can hit. */
    const uidL = H.UIDS[2];
    await H.character(db, M, uidL, { inv: {} });
    const served = ((await H.one(db, "select public.hr_state_of($1, 0)->'shop'", [uidL])) || {}).offers || [];
    const sells = Object.keys(X.CAT.GOLD_OFFERS).sort().join(), shows = served.map((o) => o.offer).sort().join();
    if (!sells || sells !== shows) p.push(`shop_buy sells [${sells}] but the shop section serves [${shows}]`);
    const html = (await import(pathToFileURL(join(ROOT, 'src/shell/windows/shop.js')).href)).renderShop();
    for (const o of served) {
      const tabs = [...html.matchAll(/hw-buy-list" data-kind="([a-z]+)"/g)].filter((m) => m[1] === o.kind).length;
      if (tabs !== 1) p.push(`${o.offer} (${o.kind}) is listed by ${tabs} Shop tabs, not exactly one`);
    }
    // The SQL formulas are the data's own functions (each judged where its file is in the chain).
    const has = async (fn) => (await H.one(db, 'select to_regprocedure($1) is not null', [fn])) === true;
    /* the ONE Blessing (lane/level-costs, 2026-11-22): tier 1 at the wage at the hero's Level, every other tier no Blessing */
    if (await has('public.hr_blessing_price(integer,integer)')) for (const lv of [1, 29, 30, 31, 60, 120]) for (const t of [1, 2, 3]) {
      const raw = await H.one(db, 'select public.hr_blessing_price($1, $2)', [t, lv]);
      const want = t === 1 ? X.WG.blessingPrice(lv) : null;
      if ((raw === null ? null : Number(raw)) !== want) p.push(`blessing tier ${t} at level ${lv}: SQL ${raw} vs data ${want}`);
    }
    if (!(await has('public.hr_stamina_refill_quote(uuid,integer)'))) return p;
    const uid = H.UIDS[3];
    await H.character(db, M, uid, { inv: {} });
    /* In rising order of purchases made today: the ledger is append-only, so each case adds rows. */
    let made = 0;
    for (const [lv, cur, bought, prem] of [[1, 0, 0, false], [3, 479, 0, false], [10, 360, 1, false], [50, 300, 2, true], [3, 400, 5, false]]) {
      /* The refill is priced on the character's LEVEL (Level XP, kills only — the core rebuild). */
      await db.query('update public.player_state set level_xp = $2 where user_id = $1 and slot = 0', [uid, M.XP.charXpForLevel(lv)]);
      await db.query(`update public.player_state set premium_until = case when $3 then now() + interval '1 day' end, stamina_ms = $2::bigint * 60000, stamina_at = now()
                       where user_id = $1 and slot = 0`, [uid, cur, prem]);
      for (; made < bought; made++) await db.query("insert into public.player_ledger (user_id, slot, kind, intent, gold, meta) values ($1, 0, 'shop', 'stamina_refill:1', -1, '{}')", [uid]);
      const q = await H.one(db, 'select public.hr_stamina_refill_quote($1, 0)', [uid]);
      const cap = Number(q.max_ms) / 60000;
      const want = X.SR.refillPrice({ level: q.level, currentMin: cur, capMin: cap, boughtToday: bought });
      if ((want === null) !== (q.available === false) || (want && (want.price !== Number(q.price) || want.restoredMin * 60000 !== Number(q.restore_ms) || want.n !== q.n))) {
        p.push(`stamina refill (level ${lv}, ${cur} min, bought ${bought}, premium ${prem}): SQL ${JSON.stringify(q)} vs data ${JSON.stringify(want)}`);
      }
    }
    return p;
  },

  'A-LOCK': async (db, { H, M, X }) => {
    const p = [];
    const uid = H.UIDS[0];
    const item = String(await H.one(db, "select item_id from public.hr_hunt_vendor_value where item_id like 'rat%' or item_id = 'bones' order by unit desc limit 1"));
    await H.character(db, M, uid, { inv: { [item]: 5 } });
    if ((await asAuth(db, uid, 'select public.hr_item_lock(0, $1, true, $2::uuid)', [item, idem()])).ok !== true) return ['CONTROL: the lock was refused'];
    const exec = H.makeExec(db);
    const sell = () => X.VS.runVendorSellMany({ exec, user: uid, slot: 0, intentId: idem(), lines: [{ item, qty: 2 }] });
    const g0 = await gold(H, db, uid);
    const r1 = await sell();
    if (!r1.body || r1.body.error !== 'item_locked') p.push('vendor_sell_many of a locked item answered ' + JSON.stringify(r1.body && { ok: r1.body.ok, error: r1.body.error }));
    const r0 = await X.VS.runVendorSell({ exec, user: uid, slot: 0, intentId: idem(), item, qty: 1 });
    if (!r0.body || r0.body.error !== 'item_locked') p.push('vendor_sell of a locked item answered ' + JSON.stringify(r0.body && { ok: r0.body.ok, error: r0.body.error }));
    if (await qty(H, db, uid, item) !== 5 || await gold(H, db, uid) !== g0) p.push('a refused locked sale moved the bag or the purse');
    await asAuth(db, uid, 'select public.hr_item_lock(0, $1, false, $2::uuid)', [item, idem()]);
    const r2 = await sell();
    if (!r2.body || r2.body.ok !== true || await qty(H, db, uid, item) !== 3 || await gold(H, db, uid) !== g0 + 2 * X.CAT.vendorPriceOf(M.ITEMS, item)) {
      p.push('the unlocked sale answered ' + JSON.stringify(r2.body && { ok: r2.body.ok, error: r2.body.error }));
    }
    return p;
  },

  'A-NO-SUPPLY': async (db, { H, M, X }) => {
    const p = [];
    const uid = H.UIDS[0];
    const food = X.SUP.SUPPLY_SHOP_OFFERS.find((o) => o.kind === 'food');
    await H.character(db, M, uid, { inv: {}, gold: 100000 });
    const shop = await H.one(db, "select public.hr_state_of($1, 0)->'shop'", [uid]);
    const kinds = new Set((shop && shop.offers || []).map((o) => o.kind));
    /* Exactly the sold kinds the data still offers (tools left with the bench cut; gear and the seed counter,
       2026-11-25-shop-seeds.sql), nothing else. */
    const want = new Set(X.SUP.SUPPLY_SHOP_OFFERS.filter((o) => X.SUP.SHOP_SOLD_KINDS.includes(o.kind)).map((o) => o.kind));
    if (!want.has('gear') || !want.has('seed')) p.push('CONTROL: the data sells ' + [...want].join(','));
    if (!shop || 'refill' in shop || kinds.size !== want.size || [...want].some((k) => !kinds.has(k))) p.push('the shop section reads ' + JSON.stringify(shop).slice(0, 200));
    /* The doors are gone, not merely broken: no function a client could reach (a call that fails inside is still a door). */
    for (const fn of ['public.hr_shop_refill(integer,bigint,uuid)', 'public.hr_shop_refill_quote(uuid,integer)', 'public.hr_restock_set(integer,jsonb,uuid)']) {
      if (await H.one(db, 'select to_regprocedure($1) is not null', [fn])) p.push(fn + ' still exists');
    }
    const exec = H.makeExec(db);
    const g0 = await gold(H, db, uid);
    const r = await X.SB.runShopBuy({ exec, user: uid, slot: 0, intentId: idem(), offer: food.offer, qty: 2 });
    if (!r.body || r.body.ok === true || r.body.reason !== 'supplies_not_sold') p.push('shop_buy of a supply answered ' + JSON.stringify(r.body).slice(0, 200));
    if (await gold(H, db, uid) !== g0 || await qty(H, db, uid, food.item) !== 0) p.push('a refused supply purchase moved the purse or the bag');
    /* THE SEED COUNTER (designer 2026-10-22, lane/b-orphan-sources): a seed no ground grows is bought at its row's
       price, per seed, into Storage (3691-seeds-to-storage.sql; wheat: no kit, no quest ever paid it before), by a hero the field would let plant it
       (1089-shop-seed-gate.sql: the company at the crop's Farming, the account's land at its plot tier, the server's own rows;
       tests/shop-seed-gate.mjs holds the shut side). */
    const wheat = X.SUP.SUPPLY_SHOP_OFFERS.find((o) => o.item === 'wheat_seed' && o.kind === 'seed');
    await db.query(`insert into public.company_trade_xp (user_id, trade_id, xp)
      select $1, 'farming', (select min(x.xp) from public.hr_trade_xp x where x.level = c.req_lv) from public.hr_crops c where c.seed_item = 'wheat_seed'
      on conflict (user_id, trade_id) do update set xp = excluded.xp`, [uid]);
    await db.query(`insert into public.account_farm (user_id, plot_level)
      select $1, t.plot_tier from public.hr_crops c join public.hr_crop_plot_tier t on t.crop_id = c.crop_id where c.seed_item = 'wheat_seed'
      on conflict (user_id) do update set plot_level = excluded.plot_level`, [uid]);
    const g1 = await gold(H, db, uid);
    const w = wheat && await X.SB.runShopBuy({ exec, user: uid, slot: 0, intentId: idem(), offer: wheat.offer, qty: 4 });
    if (!w || !w.body || w.body.ok !== true || await gold(H, db, uid) !== g1 - 4 * wheat.price 
      || Number(await H.one(db, "select coalesce(sum(qty), 0) from public.account_bank where user_id = $1 and item_id = 'wheat_seed'", [uid])) !== 4) {
      p.push('the seed counter did not sell 4 Wheat Seeds at their price: ' + JSON.stringify(w && w.body && { ok: w.body.ok, error: w.body.error, reason: w.body.reason }));
    }
    return p;
  },

  /* THE OUTFITTER (designer 2026-10-22, 2026-11-24-shop-outfitter.sql): the `shop` section lists every gear row at
     its catalogue price; the REAL edge shop_buy sells one at that price (one `shop` ledger row naming the unit), two
     rings in one buy; and selling a piece straight back to the vendor returns at most half: buy-then-sell loses. */
  'A-OUTFITTER': async (db, { H, M, X }) => {
    const p = [];
    const uid = H.UIDS[1];
    const gear = X.SUP.SUPPLY_SHOP_OFFERS.filter((o) => o.kind === 'gear');
    if (gear.length < 6) return ['CONTROL: the data holds ' + gear.length + ' gear rows'];
    await H.character(db, M, uid, { inv: {}, gold: 5000 });
    const shop = await H.one(db, "select public.hr_state_of($1, 0)->'shop'", [uid]);
    const listed = new Map((shop && shop.offers || []).filter((o) => o.kind === 'gear').map((o) => [o.offer, Number(o.price)]));
    for (const g of gear) if (listed.get(g.offer) !== g.price) p.push(`${g.offer}: the shop section lists ${listed.get(g.offer)}, the data ${g.price}`);
    const exec = H.makeExec(db);
    const gloves = gear.find((o) => o.item === 'leather_gloves'), ring = gear.find((o) => o.item === 'copper_ring');
    const g0 = await gold(H, db, uid);
    const b1 = await X.SB.runShopBuy({ exec, user: uid, slot: 0, intentId: idem(), offer: gloves.offer, qty: 1 });
    const b2 = await X.SB.runShopBuy({ exec, user: uid, slot: 0, intentId: idem(), offer: ring.offer, qty: 2 });
    if (!b1.body || b1.body.ok !== true || !b2.body || b2.body.ok !== true) return ['the outfitter did not sell: ' + JSON.stringify([b1.body && b1.body.error, b2.body && b2.body.error])];
    const g1 = await gold(H, db, uid);
    if (g1 !== g0 - gloves.price - 2 * ring.price || await qty(H, db, uid, gloves.item) !== 1 || await qty(H, db, uid, ring.item) !== 2) {
      p.push(`the buys moved gold ${g0} -> ${g1} (want -${gloves.price + 2 * ring.price}) and the bag to ${await qty(H, db, uid, gloves.item)} / ${await qty(H, db, uid, ring.item)}`);
    }
    const led = await H.q(db, "select gold, meta from public.player_ledger where user_id = $1 and slot = 0 and kind = 'shop' order by id", [uid]);
    if (led.length !== 2 || Number(led[0].meta.unit_gold) !== gloves.price || Number(led[1].meta.unit_gold) !== ring.price) p.push('the ledger reads ' + JSON.stringify(led));
    const s = await X.VS.runVendorSell({ exec, user: uid, slot: 0, intentId: idem(), item: gloves.item, qty: 1 });
    const back = (await gold(H, db, uid)) - g1;
    if (!s.body || s.body.ok !== true || back <= 0 || back * 2 > gloves.price) p.push(`selling the ${gloves.item} back paid ${back} for a ${gloves.price} g buy (${JSON.stringify(s.body && s.body.error)})`);
    return p;
  },

  'A-LOOT-AWAY': (db, ctx) => lootArm(db, ctx, false),
  'A-LOOT-ATTENDED': (db, ctx) => lootArm(db, ctx, true),
  'A-BLESS-AWAY': (db, ctx) => blessArm(db, ctx, false),
  'A-BLESS-ATTENDED': (db, ctx) => blessArm(db, ctx, true),

  'A-PARTY': async (db, { H, M }) => {
    const p = [];
    const [a, b] = H.UIDS;
    const food = 'cooked_shrimp';
    await H.hunter(db, M, { ...H.STRONG, bag: [] });   // installs the ground and the config; its own session is left
    await db.query("select public.hr_hunt_close(id, 'left', now(), true) from public.hunt_sessions where user_id = $1 and ended_at is null", [a]);
    await H.character(db, M, b, { ...H.STRONG });
    await db.query('update public.player_inventory set qty = 30 where user_id = any ($1::uuid[]) and slot = 0 and item_id = $2', [[a, b], food]);
    await db.query('delete from public.hr_rate_counters');
    const ok = async (uid, sql, params) => { const r = await asAuth(db, uid, sql, params); if (!r || r.ok !== true) throw new Error(sql.slice(7, 40) + ' refused: ' + JSON.stringify(r)); return r; };
    await ok(a, 'select public.hr_character_name_set(0, $1, $2::uuid)', ['Party Leader', idem()]);
    await ok(b, 'select public.hr_character_name_set(0, $1, $2::uuid)', ['Party Member', idem()]);
    /* The first invite makes the party (2026-10-28-party-flow.sql): the inviter leads, the ground is picked at Start. */
    await ok(a, 'select public.hr_hunt_party_invite(0, $1, $2::uuid)', ['party member', idem()]);
    const pid = await H.one(db, 'select public.hr_hunt_party_of($1, 0)', [a]);
    const inv = await H.one(db, "select public.hr_state_of($1, 0)->'party_invites'", [b]);
    if (!Array.isArray(inv) || inv.length !== 1 || inv[0].from !== 'Party Leader') return ['the invitee sees ' + JSON.stringify(inv)];
    await ok(b, 'select public.hr_hunt_party_accept(0, $1::uuid, $2::uuid)', [inv[0].id, idem()]);
    /* Each member packs its OWN supplies, whole stacks (2026-11-02-shop-no-supplies.sql hr_hunt_saved_bag). */
    await db.query('update public.player_inventory set qty = case when user_id = $1 then 12 else 7 end where user_id = any ($2::uuid[]) and slot = 0 and item_id = $3', [a, [a, b], food]);
    const st = await ok(a, "select public.hr_hunt_party_start(0, 'mill_cellar', $1::uuid)", [idem()]);
    if (st.entered !== 2) p.push('the start entered ' + st.entered);
    const bags = await H.q(db, `select h.user_id, b.qty_loaded from public.hunt_sessions h join public.hunt_bag b on b.session_id = h.id
                                 where h.instance_id = $1 and h.ended_at is null and b.item_id = $2`, [pid, food]);
    const bagOf = (u) => Number((bags.find((x) => x.user_id === u) || {}).qty_loaded);
    if (bagOf(a) !== 12 || bagOf(b) !== 7) p.push(`the members' bags are ${JSON.stringify(bags)}, not their own 12 / 7`);
    if (await qty(H, db, a, food) !== 0 || await qty(H, db, b, food) !== 0) p.push('a bag was not taken from its own member');
    /* The instance settles both (client closed): backdate the arrival, tick three minutes. */
    const t = "date_trunc('second', now() - interval '6 minutes')";
    await db.query(`update public.hunt_sessions set entered_at = ${t} - interval '1 minute', hunt_from = ${t}, settled_to = ${t}, next_swing_at = ${t}
                     where instance_id = $1 and ended_at is null`, [pid]);
    await db.query(`update public.hunt_instances set settled_to = ${t}, next_swing_at = ${t} where id = $1`, [pid]);
    const from = Number(await H.one(db, 'select floor(extract(epoch from settled_to) * 1000)::bigint from public.hunt_instances where id = $1', [pid]));
    for (const at of H.ticksOf(30000, 3 * 60000)(from)) await H.settleTo(db, M, at, { user: a });
    const swings = await H.q(db, 'select user_id, swing_index from public.hunt_sessions where instance_id = $1 and ended_at is null', [pid]);
    if (swings.length !== 2 || swings.some((s) => !(Number(s.swing_index) > 0))) p.push('the instance did not settle both members: ' + JSON.stringify(swings));
    /* SECURITY REOPEN #2 (2026-10-29-party-security.sql): the leader kicks the HUNTING member. Minutes behind the
       clock, its session gets leave_at; the next settle ends it `left` there, and the instance settles on with the
       leader alone, so the kicked member is in no later split. */
    await db.query('delete from public.hr_rate_counters');
    /* A KICK SENDS NOBODY HOME (Coordinator ruling 2026-10-23): the party's one rule is its leader's line (1093-party-rule.sql),
       unsaid All come home since 1111-party-home-together.sql (QA pass 8, the designer); even so, the kicked member's end does not
       send the leader home. */
    if (await H.one(db, 'select public.hr_party_leave_together_of($1, 0, $2::uuid)', [a, pid]) !== true) p.push('CONTROL: the leader’s unsaid line does not read All come home (1111)');
    /* ...and it is SAID (All come home) as well: with the rest hunting on, a kick could never send anyone home and the kicked-flag mutant
       had nothing to move (A-PARTY MISSED, next run 44863151394). */
    await db.query('update public.player_state set party_leave_together = true where user_id = $1 and slot = 0', [a]);
    const sb = await H.one(db, 'select id from public.hunt_sessions where instance_id = $1 and user_id = $2 and ended_at is null', [pid, b]);
    const seatB = await H.one(db, 'select seat from public.hunt_party_members where party_id = $1 and user_id = $2', [pid, b]);
    const k = await ok(a, 'select public.hr_hunt_party_kick(0, $1, $2::uuid)', [seatB, idem()]);
    if (k.leaving !== true || await H.one(db, 'select public.hr_hunt_party_of($1, 0)', [b])) p.push('the kick did not take the hunter out: ' + JSON.stringify(k));
    /* One transaction has one now(): the kick is put a minute back, so the settles below cross its leave and the
       boundary after it (the engine ends a hunt at the first swing boundary at or past leave_at). */
    await db.query("update public.hunt_sessions set leave_at = leave_at - interval '60 seconds' where id = $1 and leave_at is not null", [sb]);
    const nowMs = Number(await H.one(db, 'select floor(extract(epoch from now()) * 1000)::bigint'));
    const from2 = Number(await H.one(db, 'select floor(extract(epoch from settled_to) * 1000)::bigint from public.hunt_instances where id = $1', [pid]));
    /* ITS OWN END BEFORE ITS LEAVE LANDS: a Leave sends nobody home under any line (lane/leave-one-hero, hunt-sessions.js LEAVES_ALONE), so
       the kick's own rule is proven on the end it can still move: the removed member runs out of stamina 30 s on, before its leave */
    await db.query('update public.player_state set stamina_ms = 30000, stamina_at = to_timestamp($2::double precision / 1000) where user_id = $1 and slot = 0', [b, from2]);
    for (const at of [...H.ticksOf(30000, 4 * 60000)(from2).filter((x) => x < nowMs), nowMs]) await H.settleTo(db, M, at, { user: a });
    const end = (await H.q(db, 'select ended_at, end_reason, leave_at, settled_to from public.hunt_sessions where id = $1', [sb]))[0];
    if (!end || end.ended_at === null || end.end_reason !== 'stamina' || (end.leave_at && new Date(end.settled_to) > new Date(end.leave_at))) {
      p.push('the kicked hunter was not ended by its own stamina before its leave: ' + JSON.stringify(end));
    }
    const open = await H.q(db, 'select user_id from public.hunt_sessions where instance_id = $1 and ended_at is null', [pid]);
    if (open.length !== 1 || open[0].user_id !== a) p.push('after the kick the instance holds ' + JSON.stringify(open) + ', want the leader alone (a ticked leader is not sent home by a kick)');
    return p;
  },
};

/* THE LOOT PLANS IN THE SETTLE: run A with no rule, read what it picked up; run B with sell / ignore / ignore+lock.
   LEVER-SWEEP (1130-lever-sweep.sql; Security 2026-12-04 E-2): the commit reads the loot plan and the member read a lock, so one asked mid-hunt
   waits for the seed horizon (3761-account-item-rules.sql; its settles are tests/settle-hooks.mjs H-RULE-MID). Here both are set in TOWN: run B is the SAME hunt entered again (the uuid sequence wound back to
   before the first Enter: the instance, its secret and its dice are the first one's) with the plans said before it. */
async function lootArm(db, { H, M }, attended) {
  const p = [];
  const uid = H.UIDS[0];
  const seq = (await db.query('select last_value::text as v, is_called as c from public.hr_test_uuid_seq')).rows[0];
  await db.query('savepoint s2_loot_town');
  let h = await H.hunter(db, M, { ...H.STRONG, minutesAgo: 14 });
  const cuts = H.ticksOf(90000, 12 * 60000)(h.from);
  const go = async () => {
    for (const t of cuts) {
      if (attended) {
        const v = await M.HS.settleHunt({ exec: H.makeExec(db), user: uid, slot: 0, mode: 'settle', bucket: null, project: true,
          grounds: H.groundsOf(M), atMs: t, minWindowMs: 0 });
        if (!v || v.status !== 200 || !v.body || v.body.ok !== true) throw new Error('the player-door settle answered ' + JSON.stringify(v && v.body && { ok: v.body.ok, error: v.body.error }));
      } else await H.settleTo(db, M, t);
    }
    return {
      gold: await gold(H, db, uid),
      inv: (await H.one(db, 'select coalesce(jsonb_object_agg(item_id, qty), \'{}\') from public.player_inventory where user_id = $1 and slot = 0', [uid])) || {},
      loot: (await H.one(db, 'select loot from public.hunt_session_tally where session_id = $1', [h.sid])) || {},
      sold: await H.q(db, "select gold, gold_in, meta from public.player_ledger where user_id = $1 and intent = 'loot_sell' order by id", [uid]),
      left: await H.q(db, "select qty, meta from public.player_ledger where user_id = $1 and intent = 'loot_ignore' order by id", [uid]),
    };
  };
  const A = await go();
  const sid0 = h.sid;
  /* mid-hunt (3761-account-item-rules.sql) a plan is saved at once, and the hunt plays the one it had until the seed horizon */
  await db.query('delete from public.hr_rate_counters');
  const mid = await asAuth(db, uid, "select public.hr_loot_rule_set(0, 'bones', 'ignore', $1::uuid)", [idem()]);
  const plays = await H.one(db, "select loot_rule from public.hr_item_rule_hunt($1::uuid, 0, 'bones')", [uid]);
  if (!mid || mid.ok !== true || (mid.bag_rules.loot || {}).bones !== 'ignore' || (plays || 'keep') !== 'keep') {
    p.push('a loot plan asked mid-hunt answered ' + JSON.stringify(mid).slice(0, 200) + ' and the hunt plays ' + plays + ', want it saved and the hunt on the one it had');
  }
  await db.query('rollback to savepoint s2_loot_town');
  const drops = Object.keys(A.loot).filter((k) => Number(A.loot[k]) >= 1).sort();
  const priced = [];
  for (const k of drops) if (await H.one(db, 'select unit from public.hr_hunt_vendor_value where item_id = $1', [k]) != null) priced.push(k);
  if (priced.length < 2) return [`CONTROL: the hunt picked up ${drops.length} item kinds (${priced.length} the vendor buys); need 2`];
  const [sellIt, ignoreIt, keepIt] = [priced[0], priced[1], priced[2] || null];
  const set = async (sql, params) => { const r = await asAuth(db, uid, sql, params); if (!r || r.ok !== true) throw new Error(sql.slice(14, 40) + ' in town answered ' + JSON.stringify(r)); };
  await db.query('select setval($1::regclass, $2::bigint, $3::boolean)', ['public.hr_test_uuid_seq', seq.v, seq.c]);
  h = await H.hunter(db, M, { ...H.STRONG, minutesAgo: 14, beforeEnter: async () => {
    await db.query('delete from public.hr_rate_counters');
    await set("select public.hr_loot_rule_set(0, $1, 'sell', $2::uuid)", [sellIt, idem()]);
    await set("select public.hr_loot_rule_set(0, $1, 'ignore', $2::uuid)", [ignoreIt, idem()]);
    if (keepIt) {
      await set("select public.hr_loot_rule_set(0, $1, 'ignore', $2::uuid)", [keepIt, idem()]);
      await set('select public.hr_item_lock(0, $1, true, $2::uuid)', [keepIt, idem()]);
    }
  } });
  if (h.sid !== sid0) return [...p, `CONTROL: the second Enter is another hunt (${h.sid} vs ${sid0}): the dice are not the same`];
  const B = await go();
  const leftQ = B.left.reduce((a, r) => a + Number((r.meta.items || {})[ignoreIt] || 0), 0);
  if (JSON.stringify(B.loot) !== JSON.stringify(A.loot)) p.push('the pickups changed with the rules: ' + JSON.stringify({ A: A.loot, B: B.loot }));
  /* a sell plan waits in the bag for Dispatch loot: no sale row, no gold, the bag as with no rule */
  if (B.sold.length) p.push(`a pickup SOLD (${B.sold.length} loot_sell rows: ${JSON.stringify(B.sold).slice(0, 200)})`);
  if (B.gold !== A.gold) p.push(`the purse moved ${B.gold - A.gold} with a sell plan (nothing sells at pickup)`);
  if (Number(B.inv[sellIt] || 0) !== Number(A.inv[sellIt] || 0)) p.push(`${sellIt}: bag ${B.inv[sellIt]} with a sell plan vs ${A.inv[sellIt]} with none`);
  if (leftQ !== Number(A.loot[ignoreIt]) || Number(B.inv[ignoreIt] || 0) !== Number(A.inv[ignoreIt] || 0) - leftQ) p.push(`${ignoreIt}: left ${leftQ} of ${A.loot[ignoreIt]}, bag ${B.inv[ignoreIt]} vs ${A.inv[ignoreIt]}`);
  if (keepIt && Number(B.inv[keepIt] || 0) !== Number(A.inv[keepIt] || 0)) p.push(`${keepIt}: a LOCKED item was taken by its rule`);
  return p;
}

/* A BLESSED DEATH IN THE SETTLE: every tier held since before the hunt; the death (one a hunt, the core
   rebuild) keeps only the unprotected share of its Level and skill price. The doomed hero is the settle
   harness's DOOMED (a Level-5 hero part-way into its Level and skills, on the ghoul ground). */
async function blessArm(db, { H, M }, attended) {
  const p = [];
  const uid = H.UIDS[0];
  const h = await H.hunter(db, M, H.DOOMED);
  /* the ONE Blessing (1063-level-costs.sql): one row, its cut the catalogue's */
  await db.query(`insert into public.player_blessings (user_id, slot, tier, paid, bought_at) values ($1, 0, 1, 0, now() - interval '2 days')`, [uid]);
  const pm = Number(await H.one(db, 'select bless_cut_pm from public.hr_level_costs where id'));
  const raws = [];
  for (const t of H.ticksOf(attended ? 90000 : 20 * 60000, 20 * 60000)(h.from)) {
    if (attended) {
      const v = await M.HS.settleHunt({ exec: H.makeExec(db), user: uid, slot: 0, mode: 'settle', bucket: null, project: true,
        grounds: H.groundsOf(M), atMs: t, minWindowMs: 0 });
      if (!v || v.status !== 200 || !v.body || v.body.ok !== true) break;
    } else {
      const r = await H.settleTo(db, M, t, { tamper: (c) => { raws.push(JSON.parse(JSON.stringify(c.members[0].hunt.death_xp || []))); } });
      if (r.skipped) break;
      if (!r.res || r.res.ok !== true) { p.push('a settle with blessings held was refused: ' + JSON.stringify(r.res).slice(0, 300)); break; }
    }
  }
  const deaths = await H.q(db, "select data from public.hunt_session_events where session_id = $1 and type = 'death' order by id", [h.sid]);
  if (deaths.length !== 1) return [`CONTROL: the doomed hero died ${deaths.length} time(s), want once`];
  const used = await H.q(db, "select meta from public.player_ledger where user_id = $1 and intent = 'blessing_used'", [uid]);
  if (used.length !== 1) p.push(`${used.length} blessing_used rows (want 1: the death uses the Blessing)`);
  if (Number(await H.one(db, 'select count(*) from public.player_blessings where user_id = $1', [uid])) !== 0) p.push('the blessings were not used up');
  const saved = (used[0] && used[0].meta.saved) || {};
  const kept = deaths[0].data.xp_lost || {};
  for (const [k, n] of Object.entries(kept)) {
    const raw = Number(n) + Number(saved[k] || 0);
    if (Number(saved[k] || 0) !== Math.floor(raw * pm / 1000)) p.push(`${k}: the death saved ${saved[k] || 0} of ${raw}, not floor(${raw} x ${pm}/1000)`);
  }
  if (!Object.values(saved).some((n) => Number(n) > 0)) p.push('the blessing saved no XP: ' + JSON.stringify({ kept, saved }));
  if (!attended) {
    /* The debit journalled is exactly the death's unprotected share. */
    const dx = raws.find((d) => d.length);
    const rows = await H.q(db, "select meta->'xp' as xp from public.player_ledger where session_id = $1 and intent = 'death_xp' order by id", [h.sid]);
    if (!dx) p.push('CONTROL: no settled window carried the death');
    else {
      const want = {};
      for (const [k, n] of Object.entries(dx[0])) if (Number(n) > 0) want[k] = Number(n) - Math.floor(Number(n) * pm / 1000);
      const got = rows[0] ? rows[0].xp : null;
      for (const [k, v] of Object.entries(want)) if (v > 0 && Number((got || {})[k] || 0) !== v) p.push(`${k} debited ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
    }
  }
  return p;
}

// ═══════════════════════════════════════════════════════════════════════
/* Each mutant: the file, its [find, replace], the arm that must go red. The file's own
   self-check is turned into an uncalled function so the defect reaches the arm. */
/* hr_hunt_apply_member's LAST author is 2027-04-12-tick-enrol-restated.sql §2: restated WHOLE, byte for byte the body
   2027-03-25-death-share.sql §2 restated plus 2027-04-08-member-write-once.sql §1's splice (tests/patch-chain-guard.mjs PATCH-3,
   v0.2.121). Each restatement pins its pre-image, so a plant in any earlier file trips a pin and the chain never boots: a
   memberPlant mutant is planted into the live body (plantLive), the text that runs. Shared with tests/settle-hooks.mjs.
   2027-04-16-combat-training.sql restated it WHOLE once more (04-12's text with the TRAINING arms), 2027-04-23-session-modes.sql
   once more after it (that text with the SESSION-MODES arms), and 2027-04-24-bench-resume.sql once more after that (session-modes'
   text; step (7), the resume, is one call of hr_hunt_resume). 2027-04-25-boss-daily.sql and 2027-04-24-boss-call-series.sql spliced it, and
   2027-04-24-tower-climb.sql (it applies after the whole v0.2.135 set) restates that image WHOLE with its TOWER-CLIMB arms, so that is
   the last author now. */
export const MEMBER_LAST = '1249-gear-cuts-family-bound.sql';   // (restated whole there, S-110: 1062-store-step.sql's image with the family item bound)
/* ...and its last author once a PATCH counts (staleAnchors `patches`): 2027-05-17-scaled-best.sql and then 2027-05-17-scaled-loot.sql
   splice it in place after tower-climb's restatement (the scaled mark on the member's own row, then the scaled item bound). The memberPlant
   mutants never read this (they plant into the live body), the anchor selftest does. */
const MEMBER_PATCH_LAST = '1249-gear-cuts-family-bound.sql';   // (no patch since 1249's whole restatement)
/* A RESTATEMENT AFTER A PATCH IS THE LAST AUTHOR IN BOTH READINGS: hr_hunt_section_view was restated whole by 2026-10-27-core-bodies.sql,
   spliced in place by 2027-01-25-town-defaults.sql (an anchored replace of pg_get_functiondef), then restated WHOLE again by
   1124-removed-by.sql (lane/set-reds-1204d, tests/patch-chain-guard.mjs PATCH-1), so with or without `patches` its last author is 1124.
   (A patch on top of a restatement, the "a patch is an author" reading, is hr_hunt_instance_read's probe below: READ_LAST vs
   READ_PATCH_LAST_INSTANCE.) */
const READ_RESTATE_LAST = '1124-removed-by.sql';
const READ_PATCH_LAST = READ_RESTATE_LAST;
/* hr_hunt_instance_read's last author (A-PARTY plants its kick line there): restated whole, no splice after it
   (2027-04-24-tower-climb.sql §5: 2027-04-25-boss-daily.sql's splice of 2027-04-23-session-modes.sql's text plus the
   instance's tower_floor; it applies after boss-daily). */
const READ_LAST = '1583-ground-weekends.sql';   // (1369-party-guide.sql's body with the weekend grounds; 1369's was 1157-signature-drops.sql's with the hunt guide's XP windows)
/* ...and its last author once a PATCH counts: 1117-boss-room-risk.sql's splice of the room's Risk (1074-inner-flame-luck.sql's of the flame fuel was folded
   into 1076's whole restatement, which 1077-worn-imbues.sql restated whole again). When this names READ_LAST, a plant there is flagged by neither reading. */
/* (lane/trait-reroll) 1369-party-guide.sql restated it WHOLE after 1157-signature-drops.sql, and 1583-ground-weekends.sql WHOLE again after it,
   so 1583 is the last author in both readings (measured: staleAnchors names 1583 with and without patches) */
const READ_PATCH_LAST_INSTANCE = '1583-ground-weekends.sql';
export function memberPlant(find, repl) {
  return { file: MEMBER_LAST, fn: 'hr_hunt_apply_member', find, repl };
}
/* A-DATA's price plant: the shrimp offer's row as the generator writes it, at the DATA's price (lane/econ-levers prices the store from
   the wage, so a typed price strands the plant on the next re-price), and one gold off it (one up at a 1 g price). */
const SHRIMP = SUPPLY_SHOP_OFFERS.find((o) => o.item === 'cooked_shrimp');
const shrimpRow = (price) => `  ('${SHRIMP.offer}', '${SHRIMP.item}', '${SHRIMP.kind}', ${price}),`;
const MUTANTS = [
  /* hr_apply is edited in place by anchored do-blocks, so this one names its body (`fn`) and has no file: plantLive reads it. */
  { arm: 'A-LOCK', fn: 'hr_apply', why: 'hr_apply no longer refuses a locked sale',
    find: "        if v_n < 0 and coalesce(v_this_intent, '') ~ '^vendor_sell(_many)?(:|$)' and public.hr_item_locked(v_uid, v_slot, k) then",
    repl: "        if false and coalesce(v_this_intent, '') ~ '^vendor_sell(_many)?(:|$)' and public.hr_item_locked(v_uid, v_slot, k) then" },
  /* hr_hunt_loot_rules is RESTATED last by 2027-01-23-loot-dispatch.sql (md5-pinned to its pre-image); hr_hunt_apply_member
     is restated last by MEMBER_LAST (memberPlant): each mutant is planted in the body that runs. */
  { arm: 'A-LOOT-AWAY', why: 'the settle no longer runs the loot filter',
    ...memberPlant("  v_loot := public.hr_hunt_loot_rules(p_user, p_slot, p_session, p_intent, p_delta->'items', v_to);", '  v_loot := null;') },
  { arm: 'A-LOOT-ATTENDED', file: '2027-01-23-loot-dispatch.sql', why: 'a sell plan acts at pickup again',
    find: "       and r.loot_rule = 'ignore' and not r.locked", repl: "       and r.loot_rule in ('ignore', 'sell') and not r.locked" },
  { arm: 'A-LOOT-AWAY', file: '2027-01-23-loot-dispatch.sql', why: 'the pickup filter ignores a lock',
    find: "       and r.loot_rule = 'ignore' and not r.locked", repl: "       and r.loot_rule = 'ignore'" },
  /* hr_shop_view is RESTATED last by 1288-store-day-budget.sql (after 1089-shop-seed-gate.sql): its mutants are planted in the body that runs. */
  { arm: 'A-NO-SUPPLY', file: '1288-store-day-budget.sql', why: 'the shop section lists the supplies again',
    find: "from public.hr_shop_supply_offers o where o.kind in ('tool', 'gear', 'seed')), '[]'::jsonb),", repl: "from public.hr_shop_supply_offers o), '[]'::jsonb)," },
  { arm: 'A-OUTFITTER', file: '1288-store-day-budget.sql', why: 'the shop section hides the outfitter again (tools and seeds only)',
    find: "from public.hr_shop_supply_offers o where o.kind in ('tool', 'gear', 'seed')), '[]'::jsonb),", repl: "from public.hr_shop_supply_offers o where o.kind in ('tool', 'seed')), '[]'::jsonb)," },
  /* The refill survives WITH its baseline row: the defect grant hygiene cannot see (a door kept but
     unlisted is hygiene's catch — every later self-check that asserts hygiene refuses that chain). */
  { arm: 'A-NO-SUPPLY', file: '2026-11-02-shop-no-supplies.sql', why: 'the refill door stays open (and stays on the baseline)',
    find: "drop function if exists public.hr_shop_refill(integer, bigint, uuid);\ndrop function if exists public.hr_shop_refill_quote(uuid, integer);\ndrop function if exists public.hr_restock_set(integer, jsonb, uuid);\ndelete from public.hr_client_rpc_baseline where proname in ('hr_shop_refill', 'hr_restock_set');",
    repl: "drop function if exists public.hr_shop_refill_quote(uuid, integer);\ndrop function if exists public.hr_restock_set(integer, jsonb, uuid);\ndelete from public.hr_client_rpc_baseline where proname in ('hr_restock_set');" },
  /* Planted in the LAST alpha catalogue (the 11-21 forward file rewrites every offer row the earlier files wrote). */
  /* planted in the generator's CURRENT forward file (the chain's last writer of hr_shop_supply_offers): a plant in an
     older catalogue is rewritten by the newer one and never runs (the 2027-01-13 spell release's file did that to 11-22) */
  { arm: 'A-DATA', file: ALPHA_CATALOGUE, why: 'the SQL catalogue drifts from the edge price',
    find: shrimpRow(SHRIMP.price), repl: shrimpRow(SHRIMP.price > 1 ? SHRIMP.price - 1 : SHRIMP.price + 1) },
  { arm: 'A-DATA', file: '1288-store-day-budget.sql', why: 'shop_buy sells offers the shop section never serves (the seeds hidden)',
    find: "from public.hr_shop_supply_offers o where o.kind in ('tool', 'gear', 'seed')), '[]'::jsonb),", repl: "from public.hr_shop_supply_offers o where o.kind in ('tool', 'gear')), '[]'::jsonb)," },
  /* (A gear row under twice its book value is refused at APPLY, by this catalogue's own §4 and by
     2026-11-24-shop-outfitter.sql §2 (d): measured 2026-10-22, the planted chain does not boot. No arm mutant. The
     same holds for a seed row below book value: the generator refuses it before any SQL exists.) */
  /* hr_stamina_refill_quote is RESTATED by the core rebuild (2026-10-27-core-bodies.sql: priced on Level):
     the mutant is planted in the body that runs. */
  { arm: 'A-DATA', file: '2026-10-27-core-bodies.sql', why: 'the SQL refill skips the escalation',
    find: '* (r.step_den + r.step_num * (v_n - 1)) * v_min)', repl: '* (r.step_den) * v_min)' },
  /* hr_hunt_apply_member is restated last by MEMBER_LAST: the hook call is planted in the body that runs. */
  { arm: 'A-BLESS-AWAY', why: 'the death no longer applies blessings',
    ...memberPlant('    v_bless := public.hr_blessing_take(p_user, p_slot, p_session, v_dx, v_s.settled_to);', '    v_bless := null;') },
  /* ('every fall of the window is protected, not the first' RETIRED with the core rebuild: a hunt holds one death,
     so there is no second death for the mutant to protect.) */
  /* hr_blessing_take is RESTATED last by 1063-level-costs.sql (the one Blessing): planted in the body that runs. */
  { arm: 'A-BLESS-ATTENDED', file: '1063-level-costs.sql', why: 'a death does not use the Blessing up',
    find: '  delete from public.player_blessings where user_id = p_user and slot = p_slot and tier = any (v_tiers);', repl: '  perform 1;' },
  /* hr_hunt_party_start is RESTATED last by 1183-boot-one-read.sql (1127's body and the caller's envelopes): the mutant is planted in the body that runs. */
  /* A KICK SENDS NOBODY HOME (Coordinator ruling 2026-10-23): the engine's read never flags the removed member.
     hr_hunt_instance_read is RESTATED last by READ_LAST (whole): planted there, in the live body. */
  { arm: 'A-PARTY', file: READ_LAST, why: "a kicked member's end sends the ticked leader home",
    find: "'kicked', exists (select 1 from public.hunt_parties p where p.id = v_i.id)", repl: "'kicked', false and exists (select 1 from public.hunt_parties p where p.id = v_i.id)" },
  { arm: 'A-PARTY', file: '1183-boot-one-read.sql', why: "the shared start loads the leader's bag into every member",
    find: 'public.hr_hunt_saved_bag(v_m.user_id, v_m.slot),', repl: 'public.hr_hunt_saved_bag(v_uid, p_slot),' },
];

/** The function whose dollar-quoted BODY holds offset `at` of a migration's text, or null. A `create or replace
    function` whose body closed before `at` does not hold it: an anchor in a later do-block (2026-12-15-account-gold.sql
    §5's hr_apply edits, after its hr_hunt_apply_instance) belongs to no body in the text, so the mutant names it. */
function enclosingFunction(text, at) {
  let fn = null;
  for (const m of text.slice(0, at).matchAll(/create\s+or\s+replace\s+function\s+(?:public\.)?(\w+)\s*\(/gi)) {
    const open = /\$(\w*)\$/g;
    open.lastIndex = m.index;
    const o = open.exec(text);
    if (!o || o.index >= at) continue;
    const close = text.indexOf(o[0], o.index + o[0].length);
    if (close < 0 || close > at) fn = m[1];
  }
  return fn;
}

/* THE BODY THAT RUNS, READ FROM THE DATABASE (lane r-release-gate, 2026-11-04). hr_apply's lock mutant was re-planted by hand
   each time a later file restated hr_apply: red on 4 of the last 30 release runs (40650805179, 41192211861, 41226511232,
   41332990107), with no game bug behind any. A mutant in a function body now reads that function's live text after the
   whole chain and plants there, the way hunt-sessions-settle's DB_MUTANTS do: no later file can replay over it or trip on
   its pin, and it costs one snapshot restore instead of a replay of the chain's tail. A mutant whose `find` is no longer in the
   live body is RED, naming the function: the rule itself moved, and that needs a person. Only a mutant in no function
   (a catalogue row, a top-level statement) still plants into its file. */
/** The function a mutant's `find` sits in, by name, or null when it sits in no function. */
export function plantedFunction(mu) {
  if (mu.fn) return mu.fn;
  const body = readFileSync(MIG(mu.file), 'utf8').replace(/\r\n/g, '\n');
  const at = body.indexOf(mu.find);
  return at < 0 ? null : enclosingFunction(body, at);
}

/** Plant into the live body of `fn` on this database: null when planted, else why not. */
export async function plantLive(db, fn, find, repl) {
  const { rows } = await db.query(`select pg_get_functiondef(p.oid) as def from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = $1`, [fn]);
  const holders = rows.map((r) => String(r.def).replace(/\r\n/g, '\n')).filter((def) => def.split(find).length === 2);
  if (holders.length !== 1) return `${fn}: ${holders.length} of ${rows.length} live bodies hold the anchor exactly once`;
  await db.exec(holders[0].replace(find, () => repl));
  return null;
}

/** Each mutant's file must be the chain's LAST author of the function its `find` sits in (mutate the caller). */
export function staleAnchors(mutants, { patches = false } = {}) {
  const order = loadApplyOrder(ROOT).order;
  const text = (f) => { try { return readFileSync(MIG(f), 'utf8').replace(/\r\n/g, '\n'); } catch { return ''; } };
  const out = [];
  for (const mu of mutants) {
    const body = text(mu.file);
    const at = body.indexOf(mu.find);
    if (at < 0) { out.push(`${mu.arm}: find not in ${mu.file}`); continue; }
    const fn = enclosingFunction(body, at) || mu.fn || null;
    if (!fn) continue;
    const re = new RegExp('create\\s+or\\s+replace\\s+function\\s+(?:public\\.)?' + fn + '\\s*\\(', 'i');
    /* `patches` (a harness that replays the WHOLE chain: this file, tests/settle-hooks.mjs): an ANCHORED PATCH
       (`execute replace(pg_get_functiondef('public.fn(..)'), ..)`, md5-pinned to its pre-image) is an author too, since a
       plant in an earlier body trips that pin and the chain never boots (tutorial-facts, v0.2.46). A harness that
       replays only TO the planted file (tests/account-gold.mjs REPLAY SCOPE) never reaches the patch and leaves it off. */
    const patch = new RegExp("pg_get_functiondef\\(\\s*'(?:public\\.)?" + fn + '\\(', 'i');
    const later = order.slice(order.indexOf(mu.file) + 1).filter((f) => re.test(text(f)) || (patches && patch.test(text(f))));
    if (later.length) out.push(`${mu.arm}: ${fn} in ${mu.file} is restated last by ${later.at(-1)}; plant it there`);
  }
  return out;
}

function selfCheckOff(file) {
  const src = readFileSync(MIG(file), 'utf8').replace(/\r\n/g, '\n');
  /* The heading, then anything up to its FIRST do-block: 2027-01-24's §7 defines pg_temp helpers before it. */
  const m = src.match(/\n(-- (?:── )?§\d+ SELF-CHECK[^\n]*[\s\S]*?)\n(do \$(\w*)\$)/);
  if (!m) throw new Error('no self-check heading in ' + file);
  const head = m[1] + '\n' + m[2];
  const tag = '$' + m[3] + '$';
  return [head, m[1] + '\ncreate or replace function pg_temp.s2_selfcheck_off() returns void language plpgsql as ' + tag];
}

async function runArms(db, ctx, only) {
  const out = [];
  for (const [name, fn] of Object.entries(ARMS)) {
    if (only && !only.includes(name)) continue;
    await db.query('begin');
    let problems;
    try { problems = await fn(db, ctx); } catch (e) { problems = ['HARNESS: ' + String(e.message).slice(0, 400)]; }
    finally { await db.query('rollback'); }
    out.push({ name, problems });
  }
  return out;
}

async function main() {
  const ctx = await harness();
  if (!MUTATE) {
    let db;
    try { ({ db } = await bootReplay()); } catch (e) { console.error('✗ the chain would not replay: ' + String(e.message).slice(0, 400)); process.exit(1); }
    await ctx.H.pinDice(db);
    const res = await runArms(db, ctx);
    let bad = 0;
    for (const r of res) {
      if (r.problems.length) { bad++; for (const x of r.problems) console.error(`✗ ${r.name}: ${x}`); }
      else console.log(`✓ ${r.name}`);
    }
    console.log(bad ? `alpha-server: ${bad} of ${res.length} arms red` : `alpha-server: green — ${res.length} arms`);
    process.exit(bad ? 1 : 0);
  }
  /* A mutant planted in a body a later file restates never runs (A-PARTY/A-LOCK, 2026-10-20): refuse it up front.
     Selftest: the old party-flow anchor must be flagged, or this check is blind. */
  const probe = staleAnchors([{ arm: 'SELFTEST', file: '2026-10-28-party-flow.sql', find: 'public.hr_hunt_saved_bag(v_m.user_id, v_m.slot),' }]);
  if (!probe.length) { console.error('✗ ANCHOR selftest: a superseded party-flow anchor was not flagged'); process.exit(1); }
  /* ...and a plant INSIDE a body a later file restates whole (12-15's hr_hunt_apply_instance, restated by
     2026-12-23-tally-tasks.sql) must be flagged: a body's end is read from its dollar quotes, not guessed. */
  const inBody = staleAnchors([{ arm: 'SELFTEST', file: '2026-12-15-account-gold.sql', find: '      if public.hr_purse_of(v_u) < v_f then\n' }]);
  if (!inBody.some((s) => s.includes('hr_hunt_apply_instance'))) { console.error('✗ ANCHOR selftest: a plant in 12-15\'s superseded hr_hunt_apply_instance was not flagged'); process.exit(1); }
  /* ...and a plant in a body later files restate, PATCH and restate again (2026-10-23-hunt-world-state.sql's hr_hunt_section_view:
     core-bodies, town-defaults' splice, then READ_RESTATE_LAST whole) must be flagged, naming the LAST author in both readings:
     the patch in between never outranks the restatement after it. */
  const SECTION = "  v_shape public.hr_hunt_world_shape%rowtype;\n  v_wj    jsonb;\n  v_uf    jsonb;\n  v_units jsonb := '[]'::jsonb;\n";
  const patched = staleAnchors([{ arm: 'SELFTEST', file: '2026-10-23-hunt-world-state.sql', find: SECTION }], { patches: true });
  if (!patched.some((s) => s.endsWith(`restated last by ${READ_PATCH_LAST}; plant it there`))) { console.error('✗ ANCHOR selftest: a plant in hunt-world-state\'s patched hr_hunt_section_view was not flagged as ' + READ_PATCH_LAST + '\'s: ' + JSON.stringify(patched)); process.exit(1); }
  const unpatched = staleAnchors([{ arm: 'SELFTEST', file: '2026-10-23-hunt-world-state.sql', find: SECTION }]);
  if (!unpatched.some((s) => s.endsWith(`restated last by ${READ_RESTATE_LAST}; plant it there`))) { console.error('✗ ANCHOR selftest: without patches, hunt-world-state\'s hr_hunt_section_view was not named as restated by ' + READ_RESTATE_LAST + ': ' + JSON.stringify(unpatched)); process.exit(1); }
  /* ...and the A-PARTY kick line names hr_hunt_instance_read's last restatement, READ_LAST, without patches (no author after it), and its last
     patch, READ_PATCH_LAST_INSTANCE, with them. */
  const KICKED = "                 'kicked', exists (select 1 from public.hunt_parties p where p.id = v_i.id)\n";
  for (const patches of [true, false]) {
    const want = patches ? READ_PATCH_LAST_INSTANCE : READ_LAST;
    const read = staleAnchors([{ arm: 'SELFTEST', file: READ_LAST, find: KICKED }], { patches });
    const old = staleAnchors([{ arm: 'SELFTEST', file: '2027-02-02-settle-cost.sql', find: KICKED }], { patches });
    /* READ_LAST itself is flagged only when a later author exists in this reading (a patch on top, with `patches`) */
    const readOk = want !== READ_LAST ? read.some((s) => s.endsWith(`restated last by ${want}; plant it there`)) : !read.length;
    if (!readOk || !old.some((s) => s.endsWith(`restated last by ${want}; plant it there`))) { console.error('✗ ANCHOR selftest: hr_hunt_instance_read\'s last author is not ' + want + ' (patches ' + patches + '): ' + JSON.stringify({ read, old })); process.exit(1); }
  }
  /* ...and 12-15's hr_hunt_apply_member names its last restatement, MEMBER_LAST, without patches, and its last anchored patch,
     MEMBER_PATCH_LAST, with them (a patch is an author; a file that only READS the body, 2027-05-18-arm-scaled-hunts.sql's §0, is not). */
  for (const patches of [true, false]) {
    const want = patches ? MEMBER_PATCH_LAST : MEMBER_LAST;
    const restated = staleAnchors([{ arm: 'SELFTEST', file: '2026-12-15-account-gold.sql', find: '    v_bless := public.hr_blessing_take(p_user, p_slot, p_session, v_dx, v_s.settled_to);' }], { patches });
    if (!restated.some((s) => s.endsWith(`restated last by ${want}; plant it there`))) { console.error('✗ ANCHOR selftest: 12-15\'s hr_hunt_apply_member was not named as restated by ' + want + ' (patches ' + patches + '): ' + JSON.stringify(restated)); process.exit(1); }
  }
  /* ...and a find no live body holds is a refusal, never a quiet survivor. */
  const { db: probeDb } = await bootReplay();
  const noBody = await plantLive(probeDb, 'hr_apply', 'no live body holds this line', 'x');
  await probeDb.close().catch(() => {});
  if (!noBody) { console.error('✗ ANCHOR selftest: a find no live body holds was reported planted'); process.exit(1); }
  let missed = 0;
  /* `--arm A,B`: only the mutants of those arms (a lane proving the arms its diff touches; the nightly runs all). */
  const armAt = process.argv.indexOf('--arm');
  const onlyArms = armAt > 0 ? String(process.argv[armAt + 1] || '').split(',') : null;
  for (const mu of MUTANTS) {
    if (onlyArms && !onlyArms.includes(mu.arm)) continue;
    let db;
    try {
      const fn = mu.also ? null : plantedFunction(mu);
      if (fn) {
        ({ db } = await bootReplay());
        const refused = await plantLive(db, fn, mu.find, mu.repl);
        if (refused) { console.error(`✗ ANCHOR ${mu.arm} (${mu.why}): ${refused}`); missed++; await db.close().catch(() => {}); continue; }
      } else {
        /* A hook in a feature file is reached only through 2026-10-25-settle-hooks.sql (its caller, the
           LAST S2 file), so every mutant replays the whole chain: stopping at the patched file would
           leave the hook uncalled and the arm red for the wrong reason. */
        const last = mu.file === S2_FILES[S2_FILES.length - 1];
        ({ db } = await bootReplay({ patches: new Map([[mu.file, [selfCheckOff(mu.file), ...(mu.also || []), [mu.find, mu.repl]]]]),
          upTo: last ? LAST_PATCHED : undefined,
          fullChain: last ? undefined : 'the S2 hooks are called by 2026-10-25-settle-hooks.sql, which must run after the patched file for its arm to see the defect' }));
      }
    } catch (e) { console.error(`✗ HARNESS ${mu.arm} (${mu.why}): the patched chain would not boot: ${String(e.message).split('\n').slice(0, 2).join(' ')}`); missed++; continue; }
    await ctx.H.pinDice(db);
    const [r] = await runArms(db, ctx, [mu.arm]);
    const real = r.problems.filter((x) => !x.startsWith('HARNESS') && !x.startsWith('CONTROL'));
    if (real.length) console.log(`✓ ${mu.arm} catches: ${mu.why} — ${real[0].slice(0, 140)}`);
    else { console.error(`✗ ${mu.arm} MISSED: ${mu.why}${r.problems.length ? ' (' + r.problems[0].slice(0, 200) + ')' : ''}`); missed++; }
    await db.close().catch(() => {});
  }
  console.log(missed ? `alpha-server --mutate: ${missed} of ${MUTANTS.length} MISSED` : `alpha-server --mutate: all ${MUTANTS.length} mutants caught`);
  process.exit(missed ? 1 : 0);
}

if (isMain(import.meta.url)) main();
