#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/shop-seed-gate.mjs — THE SHOP SELLS A SEED ONLY TO A HERO THE FIELD WOULD LET PLANT IT, AND THE SERVER DECIDES IT
//   (1089-shop-seed-gate.sql, supabase/functions/hr-accrue/shop-buy.js offerGate; the audit of 2026-11-29, RANKED.md R-14, breaker BR1).
//
//   node tests/shop-seed-gate.mjs            the guard (every arm)
//   node tests/shop-seed-gate.mjs --mutate   the proof: each gate's mutant (the SQL in the live body, the edge in a temp copy) turns its arm red
//
// ci-step: db-replay | Shop seed gate - a seed the field refuses is not sold (1089), the edge refuses offer_locked with the server's needs
// ci-run: node tests/shop-seed-gate.mjs
// ci-run: node tools/mutant-gate.mjs node tests/shop-seed-gate.mjs --mutate
//
// mutant-anchors: supabase/functions/hr-accrue/shop-buy.js supabase/functions/hr-accrue/spend.js
//   (the edge mutants plant into a temp copy of the edge and src, tests/_pure-guard.mjs planted; every SQL mutant is planted in the
//   live hr_shop_view read from the replayed chain, pg_get_functiondef, and put back after its arm)
// mutant-writes-tree: no — the edge mutants go to a temp copy (tests/_pure-guard.mjs planted), the SQL ones to the booted replay
//
// THE MEASURE: the replayed chain (PGlite), the REAL edge verb shop_buy (supabase/functions/hr-accrue/shop-buy.js through spend.js, as
// hr_engine), a new company on tier 1 land, and the probe crop: the cheapest seed on sale whose crop needs more than Farming 1 AND more
// than tier 1 land (the breaker's Carrot Seed), every number from the server's own catalogue rows.
//   SG-SECTION   the `shop` section's seed rows say what each still needs, the server's numbers ({ need, have } for the company's
//                Farming and the account's plot tier, hr_farm_plant's two gates), and the data's (src/data/gathering.js CROPS, src/core/
//                farm.js requiredPlotLevel) agree; a seed the field takes, a tool and a piece carry none
//   SG-REFUSE    the edge refuses the probe seed `offer_locked` with the section's own `needs` and the envelope it judged on: no gold, no
//                bag or Storage row, no ledger row, no intent key claimed
//   SG-ONE-GATE  each gate alone shuts it: at the crop's Farming on tier 1 land the refusal names only the plot tier; with the land at its
//                tier the same press sells, at the catalogue price, one `shop` ledger row
//   SG-KEY       a key refused while shut buys ONCE when pressed again after the gates open; its replay moves nothing
//   SG-OPEN      a seed the field takes (the first crop) sells to a new company: the gate shuts only what the field refuses
//   SG-SHOWN     (Security part B, B-4) every Buy row the section lists shows what shop_buy charges, so the window's `shown` echo always
//                matches; at the row's price it buys, one gold under is refused quote_changed with the server's price, nothing moved
//   SG-RETIRED   a retired crop's seed is on no list, bought by no press and planted on no land; its growing plot is still harvested
//   SG-SHAPE     offerGate fails closed: a seed the section does not list is offer_not_served, a malformed `needs` shuts its row, an empty
//                one does not, and a tool or a piece the section does not list keeps today's door (the catalogue's)
// Exit: 0 green · 1 a red arm or a missed mutant · 2 a harness problem.
//
// ── WHAT IT CANNOT PROVE ────────────────────────────────────────────────
// TRUE CONCURRENCY: PGlite is one backend. The gate is read on the state the apply runs at (hr_apply refuses a stale version) and the two
// levels it reads only rise, so no interleaving can sell a shut seed; that argument is 1089's header, not a measurement here.
// ════════════════════════════════════════════════════════════════════════
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { readFileSync } from 'node:fs';
import { isMain } from './_is-main.mjs';
import { bootReplay, ROOT } from './schema-replay.mjs';
import { goldOf } from './_gold.mjs';
import { planted } from './_pure-guard.mjs';

const MUTATE = process.argv.includes('--mutate');
const mod = (base, f) => import(pathToFileURL(join(base, f)).href);
const { HARNESS: H } = await import('./hunt-sessions-settle.mjs');
const { CROPS } = await mod(ROOT, 'src/data/gathering.js');
const { requiredPlotLevel } = await mod(ROOT, 'src/core/farm.js');
const UID = H.UIDS[0];
const { one, q } = H;
const idem = () => crypto.randomUUID();
const EDGE = 'supabase/functions/hr-accrue/';
/* JSON with its object keys sorted: jsonb hands keys back in its own order ({ have, need }) */
const canon = (v) => JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map((y) => [y, x[y]])) : x));

const purse = (db) => goldOf((sql, p) => db.query(sql, p).then((r) => r.rows), UID, 0);
/* the bag and Storage together: a bought seed lands in Storage (3691-seeds-to-storage.sql) */
const held = async (db, item) => Number(await one(db, `select coalesce((select qty from public.player_inventory where user_id = $1 and slot = 0 and item_id = $2), 0)
  + coalesce((select qty from public.account_bank where user_id = $1 and item_id = $2), 0)`, [UID, item]));
/* the purchases, each one row with its gold; goods that land in Storage have a row of their own (2342's hr_storage_land, meta.to) */
const shopRows = async (db) => Number(await one(db, "select count(*)::int from public.player_ledger where user_id = $1 and kind = 'shop' and meta->>'to' is distinct from 'storage'", [UID]));
const section = async (db) => (await one(db, "select public.hr_state_of($1, 0)->'shop'", [UID])) || { offers: [] };
const rowOf = (sec, item) => (sec.offers || []).find((o) => o.item === item) || null;
/* the edge's own verb, as the engine runs it; the rate budget cleared first (a real player presses seconds apart) */
async function buy(db, SB, offer, key = idem()) {
  await db.query('delete from public.hr_rate_counters where user_id = $1', [UID]);
  return SB.runShopBuy({ exec: H.makeExec(db), user: UID, slot: 0, intentId: key, offer, qty: 1 });
}
const setFarming = (db, level) => db.query(`insert into public.company_trade_xp (user_id, trade_id, xp) values ($1, 'farming', (select min(x.xp) from public.hr_trade_xp x where x.level = $2))
  on conflict (user_id, trade_id) do update set xp = excluded.xp`, [UID, level]);
const setTier = (db, tier) => db.query(`insert into public.account_farm (user_id, plot_level) values ($1, $2) on conflict (user_id) do update set plot_level = excluded.plot_level`, [UID, tier]);

/* The probe crop, from the server's own rows: the cheapest seed on sale gated by BOTH Farming and the plot tier. */
async function probeCrop(db) {
  const r = (await q(db, `select c.crop_id, c.seed_item, c.req_lv, t.plot_tier, o.offer_id, o.price::int as price
      from public.hr_crops c join public.hr_crop_plot_tier t on t.crop_id = c.crop_id
      join public.hr_shop_supply_offers o on o.item_id = c.seed_item and o.kind = 'seed'
     where c.req_lv > 1 and t.plot_tier > 1 order by o.price, c.crop_id limit 1`))[0];
  if (!r) throw new Error('harness: no seed on sale is gated by both Farming and the plot tier');
  return r;
}
async function hero(db, M) { await H.character(db, M, UID, { inv: {}, gold: 100000 }); }

const ARMS = {
  'SG-SECTION': async (db, M) => {
    const p = [];
    await hero(db, M);
    const sec = await section(db);
    const want = await q(db, `select c.crop_id, c.seed_item, c.req_lv, t.plot_tier from public.hr_crops c join public.hr_crop_plot_tier t on t.crop_id = c.crop_id
      where c.seed_item is not null`);
    for (const c of want) {
      const r = rowOf(sec, c.seed_item);
      if (!r) continue;   // a crop whose seed the counter does not sell (none today: 2026-11-25's VERIFY(b))
      const need = {};
      if (c.req_lv > 1) need.farming = { need: c.req_lv, have: 1 };
      if (c.plot_tier > 1) need.plot_tier = { need: c.plot_tier, have: 1 };
      const got = r.needs === undefined ? null : r.needs;
      if (canon(got) !== canon(Object.keys(need).length ? need : null)) p.push(`${c.seed_item} on a new company reads ${JSON.stringify(got)}, want ${JSON.stringify(need)}`);
      /* the data the client and the generators read agree with the server's rows */
      if (CROPS[c.crop_id] && (CROPS[c.crop_id].req !== c.req_lv || requiredPlotLevel(c.crop_id) !== c.plot_tier)) p.push(`${c.crop_id}: the server gates it at Farming ${c.req_lv} / tier ${c.plot_tier}, the data at ${CROPS[c.crop_id].req} / ${requiredPlotLevel(c.crop_id)}`);
    }
    for (const o of sec.offers || []) if (o.kind !== 'seed' && 'needs' in o) p.push(`the ${o.kind} ${o.item} carries needs ${JSON.stringify(o.needs)}`);
    if (!(sec.offers || []).some((o) => o.kind === 'seed' && !('needs' in o))) p.push('no seed is open to a new company');
    return p;
  },

  'SG-REFUSE': async (db, M, SB) => {
    const p = [];
    const c = await probeCrop(db);
    await hero(db, M);
    const want = (rowOf(await section(db), c.seed_item) || {}).needs;
    const g0 = await purse(db), rows0 = await shopRows(db);
    const r = await buy(db, SB, c.offer_id);
    const b = r && r.body || {};
    if (r.status !== 409 || b.ok !== false || b.error !== 'offer_locked' || canon(b.needs) !== canon(want) || b.offer !== c.offer_id)
      p.push(`the ${c.seed_item} a new company cannot plant answered ${r.status} ${JSON.stringify({ ok: b.ok, error: b.error, needs: b.needs, reason: b.reason })}`);
    if (!Number.isSafeInteger(b.version) || !b.shop) p.push('the refusal carries no envelope to put the screen back to');
    if (await purse(db) !== g0 || await held(db, c.seed_item) !== 0 || await shopRows(db) !== rows0) p.push('a refused seed moved the purse, the bag or the ledger');
    return p;
  },

  'SG-ONE-GATE': async (db, M, SB) => {
    const p = [];
    const c = await probeCrop(db);
    await hero(db, M);
    await setFarming(db, c.req_lv);
    const r1 = await buy(db, SB, c.offer_id);
    if (r1.status !== 409 || !r1.body || r1.body.error !== 'offer_locked'
        || canon(r1.body.needs) !== canon({ plot_tier: { need: c.plot_tier, have: 1 } }))
      p.push(`at Farming ${c.req_lv} on tier 1 land the ${c.seed_item} answered ${r1.status} ${JSON.stringify(r1.body && { error: r1.body.error, needs: r1.body.needs })}`);
    await setTier(db, c.plot_tier);
    const g0 = await purse(db), rows0 = await shopRows(db);
    const r2 = await buy(db, SB, c.offer_id);
    if (r2.status !== 200 || !r2.body || r2.body.ok !== true) p.push(`with both gates met the ${c.seed_item} answered ${r2.status} ${JSON.stringify(r2.body && { error: r2.body.error, needs: r2.body.needs })}`);
    else if (await purse(db) !== g0 - c.price || await held(db, c.seed_item) !== 1 || await shopRows(db) !== rows0 + 1) p.push(`the sale moved ${g0 - await purse(db)} gp (want ${c.price}), ${await held(db, c.seed_item)} seed, ${await shopRows(db) - rows0} ledger row`);
    /* the land at the tier with the company short of Farming: the Farming gate alone */
    await setFarming(db, 1);
    const r3 = await buy(db, SB, c.offer_id);
    if (r3.status !== 409 || !r3.body || canon(r3.body.needs) !== canon({ farming: { need: c.req_lv, have: 1 } }))
      p.push(`on tier ${c.plot_tier} land at Farming 1 the ${c.seed_item} answered ${r3.status} ${JSON.stringify(r3.body && { error: r3.body.error, needs: r3.body.needs })}`);
    return p;
  },

  'SG-KEY': async (db, M, SB) => {
    const p = [];
    const c = await probeCrop(db);
    await hero(db, M);
    const key = idem();
    const shut = await buy(db, SB, c.offer_id, key);
    if (!shut.body || shut.body.error !== 'offer_locked') p.push('the first press was not refused: ' + JSON.stringify(shut.body && shut.body.error));
    await setFarming(db, c.req_lv); await setTier(db, c.plot_tier);
    const g0 = await purse(db);
    const again = await buy(db, SB, c.offer_id, key);
    const replay = await buy(db, SB, c.offer_id, key);
    if (!again.body || again.body.ok !== true) p.push('the same key after the gates opened answered ' + JSON.stringify(again.body && again.body.error));
    if (!replay.body || replay.body.ok !== true || replay.body.replayed !== true) p.push('its replay answered ' + JSON.stringify(replay.body && { ok: replay.body.ok, replayed: replay.body.replayed, error: replay.body.error }));
    if (await purse(db) !== g0 - c.price || await held(db, c.seed_item) !== 1) p.push(`one key bought ${await held(db, c.seed_item)} seeds for ${g0 - await purse(db)} gp (want 1 for ${c.price})`);
    return p;
  },

  'SG-OPEN': async (db, M, SB) => {
    const p = [];
    const open = (await q(db, `select o.offer_id, o.item_id, o.price::int as price from public.hr_crops c join public.hr_crop_plot_tier t on t.crop_id = c.crop_id
        join public.hr_shop_supply_offers o on o.item_id = c.seed_item and o.kind = 'seed' where c.req_lv <= 1 and t.plot_tier <= 1 order by o.price limit 1`))[0];
    if (!open) return ['harness: no seed on sale is open to a new company'];
    await hero(db, M);
    const g0 = await purse(db), h0 = await held(db, open.item_id);   // the account starts with some of it
    const r = await buy(db, SB, open.offer_id);
    if (r.status !== 200 || !r.body || r.body.ok !== true || await purse(db) !== g0 - open.price || await held(db, open.item_id) !== h0 + 1)
      p.push(`the ${open.item_id} a new company can plant answered ${r.status} ${JSON.stringify(r.body && r.body.error)}`);
    return p;
  },

  /* THE PRICE THE ROW SHOWED (Security part B, B-4): every Buy row the section lists shows exactly what shop_buy charges, so the window's
     echo (src/shell/windows/shop.js sends `shown: o.price`) always matches; that echo buys at the row's price, and one gold under it is
     refused quote_changed with the server's price, nothing moved. */
  'SG-SHOWN': async (db, M, SB) => {
    const p = [];
    await hero(db, M);
    const { GOLD_OFFERS } = await import(pathToFileURL(join(ROOT, EDGE + 'catalogue.js')).href);
    const rows = ((await section(db)).offers || []);
    if (rows.length < 5) return ['harness: the Shop section lists ' + rows.length + ' rows'];
    for (const x of rows) if (!GOLD_OFFERS[x.offer] || GOLD_OFFERS[x.offer].gold !== x.price) p.push('the row ' + x.offer + ' shows ' + x.price + ', shop_buy charges ' + (GOLD_OFFERS[x.offer] && GOLD_OFFERS[x.offer].gold));
    const row = rows.find((x) => !x.needs || Object.keys(x.needs).length === 0);
    const g0 = await purse(db), h0 = await held(db, row.item);
    await db.query('delete from public.hr_rate_counters where user_id = $1', [UID]);
    const stale = await SB.runShopBuy({ exec: H.makeExec(db), user: UID, slot: 0, intentId: idem(), offer: row.offer, qty: 1, shown: row.price - 1 });
    if (stale.status !== 409 || !stale.body || stale.body.error !== 'quote_changed' || stale.body.price !== row.price || await purse(db) !== g0 || await held(db, row.item) !== h0)
      p.push('a row shown one gold under answered ' + stale.status + ' ' + JSON.stringify(stale.body && { error: stale.body.error, price: stale.body.price }));
    await db.query('delete from public.hr_rate_counters where user_id = $1', [UID]);
    const r = await SB.runShopBuy({ exec: H.makeExec(db), user: UID, slot: 0, intentId: idem(), offer: row.offer, qty: 1, shown: row.price });
    if (r.status !== 200 || !r.body || r.body.ok !== true || await purse(db) !== g0 - row.price || await held(db, row.item) !== h0 + 1)
      p.push('the window\'s own echo of ' + row.offer + ' answered ' + r.status + ' ' + JSON.stringify(r.body && r.body.error) + ', paid ' + (g0 - await purse(db)) + ' of ' + row.price);
    return p;
  },

  /* A RETIRED CROP (gathering.js `retired`: the Potato, systems audit 2026-12-22 item 25): its seed is on no list and no press buys it, seeds
     still in a bag plant nothing on the best land, and a plot that was already growing one is harvested as before. */
  'SG-RETIRED': async (db, M, SB) => {
    const p = [];
    const gone = Object.entries(CROPS).filter(([, c]) => c.retired);
    if (!gone.length) return ['harness: no crop is retired'];
    await hero(db, M);
    await setFarming(db, 90); await setTier(db, 5);
    for (const [id, c] of gone) {
      if (rowOf(await section(db), c.seed)) p.push('the Shop lists ' + c.seed);
      const g0 = await purse(db), r = await buy(db, SB, 'supply.' + c.seed);
      if (r.status === 200 || (r.body && r.body.ok === true) || await purse(db) !== g0) p.push('a buy of ' + c.seed + ' answered ' + r.status);
      await db.query(`insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, 0, $2, 2)`, [UID, c.seed]);
      await db.query(`insert into public.account_farm_plots (user_id, plot_idx, crop_id, planted_at, waterings, regrow_count, planted_by) values ($1, 1, $2, now() - interval '2000 hours', '{}', 0, 0)`, [UID, id]);
      await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [UID]);
      const plant = await one(db, 'select public.hr_farm_plant(0, 0, $1, $2::uuid)', [id, idem()]);
      if (!plant || plant.error !== 'crop_untiered' || await held(db, c.seed) !== 2) p.push('planting ' + id + ' answered ' + JSON.stringify(plant && { ok: plant.ok, error: plant.error }));
      const cut = await one(db, 'select public.hr_farm_harvest(0, 1, $1::uuid)', [idem()]);
      if (!cut || cut.ok !== true || !(await held(db, c.prod) > 0)) p.push('the plot already growing ' + id + ' answered ' + JSON.stringify(cut && { ok: cut.ok, error: cut.error }));
    }
    return p;
  },

  'SG-SHAPE': async (db, M, SB) => {
    const p = [];
    const c = await probeCrop(db);
    const { GOLD_OFFERS } = await import(pathToFileURL(join(ROOT, EDGE + 'catalogue.js')).href);
    const seed = GOLD_OFFERS[c.offer_id];
    const gear = Object.values(GOLD_OFFERS).find((o) => o.grant.every((g) => !Object.values(CROPS).some((x) => x.seed === g.id)));
    if (!seed || !gear) return ['harness: the edge catalogue has no seed or no other offer'];
    const env = (offers) => ({ ok: true, version: 1, shop: { offers, bids: {} } });
    const gate = (e, o) => SB.offerGate(e, o);
    const unlisted = gate(env([]), seed);
    if (!unlisted || unlisted.error !== 'offer_not_served') p.push('a seed the section does not list reads ' + JSON.stringify(unlisted));
    if (gate(env([]), gear) !== null) p.push('a piece the section does not list is refused by the seed gate: ' + JSON.stringify(gate(env([]), gear)));
    const bad = gate(env([{ offer: seed.id, item: c.seed_item, kind: 'seed', price: 1, needs: 'farming' }]), seed);
    if (!bad || bad.error !== 'offer_locked') p.push('a malformed needs reads as open: ' + JSON.stringify(bad));
    if (gate(env([{ offer: seed.id, item: c.seed_item, kind: 'seed', price: 1, needs: {} }]), seed) !== null) p.push('an empty needs shuts its row');
    if (gate(env([{ offer: seed.id, item: c.seed_item, kind: 'seed', price: 1 }]), seed) !== null) p.push('a listed seed with no needs is refused');
    return p;
  },
};

async function runArms(db, M, SB, only) {
  const out = {};
  for (const name of Object.keys(ARMS)) {
    if (only && !only.includes(name)) continue;
    try { out[name] = await H.inTx(db, () => ARMS[name](db, M, SB)); } catch (e) { out[name] = ['threw: ' + String(e && e.message).slice(0, 400)]; }
  }
  return out;
}

/* SQL MUTANTS, planted in the live hr_shop_view (each anchor found exactly once), and the arm that must go red. */
const SQL_MUTANTS = [
  { arm: 'SG-SECTION', name: 'the Farming gate dropped from the section', find: "'farming',   case when c.req_lv > v_farm then", repl: "'farming',   case when false then" },
  { arm: 'SG-ONE-GATE', name: 'the plot-tier gate dropped from the section', find: "'plot_tier', case when t.plot_tier > v_plot then", repl: "'plot_tier', case when false then" },
  { arm: 'SG-ONE-GATE', name: 'the gate reads a new company\'s Farming, never the account\'s', find: "v_farm := public.hr_trade_level_of(p_user, 'farming');", repl: 'v_farm := 1;' },
  { arm: 'SG-ONE-GATE', name: 'the gate reads tier 1 land, never the account\'s', find: 'v_plot := public.hr_farm_plot_level(p_user);', repl: 'v_plot := 1;' },
  { arm: 'SG-RETIRED', name: 'the Shop still lists a retired seed', find: "o.kind in ('tool', 'gear', 'seed')", repl: "o.kind in ('tool', 'gear', 'seed', 'retired')" },
  { arm: 'SG-REFUSE', name: 'the needs never reach the row', find: "'needs', case when o.kind = 'seed' then v_needs -> o.item_id end", repl: "'needs', null::jsonb" },
];
/* EDGE MUTANTS, planted in a temp copy of the edge and src: [arm, name, file, find, repl]. */
const EDGE_MUTANTS = [
  ['SG-REFUSE', 'shop_buy hands no gate to the apply', EDGE + 'shop-buy.js', '      gate: (env) => offerGate(env, offer) || shownGate(shown, offer),\n', ''],
  ['SG-SHOWN', 'the shown price is never compared (B-4)', EDGE + 'shop-buy.js', '  if (shown === null || shown === undefined || shown === offer.gold) return null;\n', '  return null;\n'],
  ['SG-REFUSE', 'the value intent never asks the gate', EDGE + 'spend.js', "const shut = typeof plan.gate === 'function' ? plan.gate(env) : null;", 'const shut = null;'],
  ['SG-SHAPE', 'a seed the section does not list is sold', EDGE + 'shop-buy.js', '  if (!row && offer.grant.some((g) => SEED_ITEMS.has(g.id))) return { error: OFFER_NOT_SERVED, offer: offer.id };\n', ''],
  ['SG-SHAPE', 'a malformed needs reads as open', EDGE + 'shop-buy.js', 'if (needs !== undefined && needs !== null && !(isObj(needs) && Object.keys(needs).length === 0)) {',
    'if (isObj(needs) && Object.keys(needs).length > 0) {'],
];

async function main() {
  let db;
  try { ({ db } = await bootReplay()); } catch (e) { console.error('✗ the chain would not replay: ' + String(e.message).slice(0, 600)); process.exit(2); }
  const M = await H.loadEdge(H.ROOT);
  const SB = await mod(ROOT, EDGE + 'shop-buy.js');
  if (MUTATE) {
    let bad = 0;
    const clean = await runArms(db, M, SB);
    for (const [name, pr] of Object.entries(clean)) if (pr.length) { console.error('✗ harness: ' + name + ' is red on the clean chain: ' + pr[0]); bad++; }
    if (bad) process.exit(2);
    const judgeOne = (arm, name, first) => {
      if (!first) { console.error('✗ ' + arm + ' stayed GREEN on: ' + name); return 1; }
      if (/^threw|^harness/.test(first)) { console.error('✗ harness: ' + arm + ' broke on: ' + name + ' (' + first.slice(0, 200) + ')'); return 1; }
      console.log('✓ ' + arm + ' goes red on: ' + name + '  (' + first.slice(0, 110) + ')');
      return 0;
    };
    for (const m of SQL_MUTANTS) {
      const def = String(await one(db, "select pg_get_functiondef('public.hr_shop_view(uuid,integer)'::regprocedure)")).replace(/\r/g, '');
      if (def.split(m.find).length !== 2) { console.error('✗ mutant "' + m.name + '": its anchor is not found exactly once in hr_shop_view'); bad++; continue; }
      await db.exec(def.replace(m.find, () => m.repl));
      try { bad += judgeOne(m.arm, m.name, ((await runArms(db, M, SB, [m.arm]))[m.arm] || [])[0]); }
      finally { await db.exec(def); }
    }
    for (const [arm, name, file, find, repl] of EDGE_MUTANTS) {
      const text = readFileSync(join(ROOT, file), 'utf8').replace(/\r\n/g, '\n');
      if (text.split(find).length !== 2) { console.error('✗ mutant "' + name + '": its anchor is not found exactly once in ' + file); bad++; continue; }
      const first = await planted({ [file]: text.replace(find, () => repl) }, async (base) => {
        const PSB = await mod(base, EDGE + 'shop-buy.js');
        return ((await runArms(db, M, PSB, [arm]))[arm] || [])[0];
      }, ['supabase/functions']);
      bad += judgeOne(arm, name, first);
    }
    const n = SQL_MUTANTS.length + EDGE_MUTANTS.length;
    console.log(bad ? 'shop-seed-gate --mutate: ' + bad + ' failure(s)' : 'shop-seed-gate --mutate: all ' + n + ' mutants killed');
    process.exit(bad ? 1 : 0);
  }
  const res = await runArms(db, M, SB);
  let red = 0;
  for (const [name, problems] of Object.entries(res)) {
    if (problems.length) { red++; for (const pr of problems) console.error('✗ ' + name + ': ' + pr); }
    else console.log('✓ ' + name);
  }
  console.log(red ? 'shop-seed-gate: ' + red + ' arm(s) red' : 'shop-seed-gate: all ' + Object.keys(res).length + ' arms green');
  process.exit(red ? 1 : 0);
}

if (isMain(import.meta.url)) main().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(2); });
