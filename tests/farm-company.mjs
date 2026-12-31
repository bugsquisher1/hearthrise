#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/farm-company.mjs — THE FARM AT THE CHAIN END: THE COMPANY'S FARMING, PAID ONCE A TRY, GATED ON ONE STORE, JOURNALLED TO THE LAST POINT
//   (lane/bench-cut-guards; supabase/migrations/1079-one-town-work-cut.sql restates six hr_farm_* bodies. farm-tend, shared-farm,
//   farm-harvest-clear and skills-from-storage judge the farm as of an EARLIER file (`upTo`), so every arm here plays the chain end.)
//
//   node tests/farm-company.mjs            the guard (the whole replayed chain, every verb as the signed-in player)
//   node tests/farm-company.mjs --mutate   the proof: each planted defect turns its arm red
//
// mutant-anchors: none — a mutant is planted in a live body read from the replayed chain (pg_get_functiondef), in memory, and put back supabase/migrations/2342-farm-to-storage.sql
//
// ci-step: db-replay-17 | Farm at the chain end - company Farming XP adds, the crop pays once, the gates read the company, the journal sums to the store, the day's fuse
// ci-run: node tests/farm-company.mjs
// ci-run: node tools/mutant-gate.mjs node tests/farm-company.mjs --mutate
//
//   FC-HARVEST a first harvest and a second ADD to one company total (crop_xp a Press try), the second hero's too; the crops land in the
//              bag of the hero who pressed; no hero's skill row, version beside its own, or XP budget moves
//   FC-TRIES   (1123-farm-press-tries.sql; the designer's one good in, a handful out) A PLOT GROWS PRESS TRIES: every crop's harvest is its
//              tries (the plant's roll plus the companion's perk) times the Farming job's set of that crop, the one src/core/trades.js
//              jobRecipes gives (146 Turnips; one crop where no job presses it), and pays crop_xp a try; the journal says the tries and the
//              set; every crop a Garden rung asks is whole tries (src/data/homestead-tiers.js, the server's offer rows)
//   FC-ONCE    a crop pays once: the same key answers the same receipt, a new key on the emptied plot is empty_plot (either hero), a key
//              spent on another verb or slot is intent_mismatch, an unripe crop not_ready; a vine regrows from now and withers at its limit
//   FC-PLANT   one seed, the bag then Storage, journalled, no XP to anyone; an occupied plot, no seed, a plot past the field and a replay move
//              nothing
//   FC-WATER   one watering appended, no XP to anyone; still_watered, the cap, a ripe or empty plot and a replay move nothing
//   FC-GATE    plant, plot upgrade, the tend plan and the tend bill read the COMPANY's Farming: a hero's own level 99 row opens nothing, the
//              company's row alone opens all four, another account's opens nothing
//   FC-JOURNAL every door (harvest, harvest-clear, harvest-replant, one Tend press, two heroes): the store's Farming is EXACTLY the sum of
//              the journalled trade_xp, every row positive, under farming, crop_xp x its own tries (its quantity their crops); plants and
//              waterings journal none
//   FC-FUSE    the day's fuse on company Farming XP (1079): MEASURED, it sits 2x to 10x over the honest most the catalogue allows in a day;
//              a harvest over it is refused day_budget (dim trade_xp) and the crop stays ripe, one exactly at it pays; the other hero's rows
//              count, yesterday's and another account's do not
//   FC-TERMS   A PLOT PAYS ITS PLANTING'S TERMS (Security part B, B-1; 1129-terms-at-start.sql): a turnip planted by hr_farm_plant freezes
//              146 crops a try on the plot; the catalogue moved x10 under the growing plot, the harvest pays tries x 146 and journals per_try
//              146; a planting after the re-render takes the new terms; a growing plot's per_try cannot be rewritten on its crop (HRF22)
//   FC-ROOM    NO CROP OR SEED TAKES THE BAG PAST ITS CAP (Security part B, B-2); IT GOES TO STORAGE (2342-farm-to-storage.sql). The bag and Storage at
//              their caps without turnips: the harvest, harvest-clear and harvest-replant doors refuse bag_and_storage_full {cap, item}, nothing
//              moves, the crop stays ripe; with a space in Storage each door lands it there once, says so and journals it; one space in the bag and
//              it lands at the cap. A replant or a Tend whose seeds neither can take buys none, plants none, charges nothing and says so; with a
//              space in Storage the seeds go there and straight into the ground
//   FC-SEED    A SEED ANY HERO GETS, EVERY HERO CAN PLANT (3691-seeds-to-storage.sql; a player, 2026-12-30: "when I tried planting with another
//              character, I couldn't access the seeds"). A seed bought at the Shop, given at the start or paid by the Farm quest is in Storage
//              and in no bag, the other hero plants it at once, and a purchase says and journals where it went. Storage full: a seed it holds
//              still lands there, a new one goes to the bag. Food bought beside it goes to the bag as before
//   FC-GRANTS  anon reaches no farm verb, a client reaches no plan, view or lock
// Exit: 0 green · 1 a red arm or a missed mutant · 2 harness.
//
// ── WHAT IT CANNOT PROVE ────────────────────────────────────────────────
// TRUE CONCURRENCY: PGlite is one backend, so two heroes pressing one plot at once are played one after the other; the order that makes the
// real race safe (hero row, then the account farm lock, then the plot's read) is read from the body by shared-farm.mjs.
// ════════════════════════════════════════════════════════════════════════
import { bootReplay } from './schema-replay.mjs';
import { isMain } from './_is-main.mjs';
import { caseMiss, caseVerdict } from './_mutant-verdict.mjs';
import { jobRecipes } from '../src/core/trades.js';

const js = (v) => String(JSON.stringify(v === undefined ? null : v)).slice(0, 300);
const U = '000000c0-0000-4000-a000-0000f1c00001';
const V = '000000c0-0000-4000-a000-0000f1c00002';
const CROP = 'turnip', SEED = 'turnip_seed';
let seq = 0;
const key = () => '000000c0-0000-4000-a000-' + String(107957000000 + (++seq)).padStart(12, '0');
/* A PRESS TRY'S CROPS, the rule's own count (src/core/trades.js jobRecipes: the Farming job's set of each crop it pulls); a crop no job
   pulls is one crop a try. The server reads its generated copy (hr_trade_recipes), so this is the drift guard between the two. */
const TRY = Object.fromEntries(jobRecipes().filter((r) => r.trade === 'farming').map((r) => [r.face, r.out]));
const tryOf = (crop) => TRY[crop] || 1;

function toolkit(db) {
  const one = async (sql, p) => { const r = (await db.query(sql, p)).rows[0]; return r ? Object.values(r)[0] : undefined; };
  const num = async (sql, p) => Number(await one(sql, p));
  const as = async (u, sql, p, role = 'authenticated') => {
    await db.query('delete from public.hr_rate_counters');
    await db.query("select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claims', $2, true)", [u, JSON.stringify({ sub: u, role })]);
    await db.query('savepoint fc_as');
    await db.exec('set role ' + role);
    try { const v = await one(sql, p); await db.exec('reset role'); await db.query('release savepoint fc_as'); return v; }
    catch (e) { await db.query('rollback to savepoint fc_as'); await db.exec('reset role'); return { thrown: String(e.message).split('\n')[0] }; }
    finally { await db.query("select set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claims', '', true)"); }
  };
  const t = {
    one, num, as,
    harvest: (plot, o = {}) => as(o.u || U, 'select public.hr_farm_harvest($1, $2, $3::uuid)', [o.slot || 0, plot, o.key || key()]),
    plant: (plot, crop = CROP, o = {}) => as(o.u || U, 'select public.hr_farm_plant($1, $2, $3, $4::uuid)', [o.slot || 0, plot, crop, o.key || key()]),
    water: (plot, o = {}) => as(o.u || U, 'select public.hr_farm_water($1, $2, $3::uuid)', [o.slot || 0, plot, o.key || key()]),
    upgrade: (lv, o = {}) => as(o.u || U, 'select public.hr_farm_upgrade_plot($1, $2::uuid, $3)', [o.slot || 0, o.key || key(), lv]),
    xp: async (u = U) => num("select coalesce((select xp from public.company_trade_xp where user_id = $1 and trade_id = 'farming'), 0)::text", [u]),
    bag: async (item, slot = 0, u = U) => num('select coalesce((select qty from public.player_inventory where user_id = $1 and slot = $2 and item_id = $3), 0)::text', [u, slot, item]),
    sto: async (item, u = U) => num('select coalesce((select qty from public.account_bank where user_id = $1 and item_id = $2), 0)::text', [u, item]),
    /* a crop in the ground since `h` hours ago, put there by slot 0 */
    sow: (plot, h, crop = CROP, o = {}) => db.query(`insert into public.account_farm_plots (user_id, plot_idx, crop_id, planted_at, waterings, regrow_count, planted_by)
      values ($1, $2, $3, now() - make_interval(secs => $4 * 3600), $5::timestamptz[], $6, 0) on conflict (user_id, plot_idx) do update
      set crop_id = excluded.crop_id, planted_at = excluded.planted_at, waterings = excluded.waterings, regrow_count = excluded.regrow_count`, [o.u || U, plot, crop, h, o.waterings || '{}', o.regrow || 0]),
    level: async (lv, u = U) => db.query(`insert into public.company_trade_xp as x (user_id, trade_id, xp) select $1, 'farming', l.xp from public.hr_trade_xp l where l.level = $2
      on conflict (user_id, trade_id) do update set xp = excluded.xp`, [u, lv]),
    heroRow: async (lv, slot = 0, u = U) => db.query(`insert into public.player_skills as s (user_id, slot, skill_id, xp) select $1, $2, 'farming', l.xp from public.hr_xp_table l where l.level = $3
      on conflict (user_id, slot, skill_id) do update set xp = excluded.xp`, [u, slot, lv]),
    stock: async (item, bag, sto) => {
      await db.query('delete from public.player_inventory where user_id = $1 and item_id = $2', [U, item]);
      await db.query('delete from public.account_bank where user_id = $1 and item_id = $2', [U, item]);
      if (bag) await db.query('insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, 0, $2, $3)', [U, item, bag]);
      if (sto) await db.query('insert into public.account_bank (user_id, item_id, qty) values ($1, $2, $3)', [U, item, sto]);
    },
    /* every stored value a farm press can move, for "nothing moved" (rejections and rate rows aside) */
    all: async (u = U) => JSON.stringify((await db.query(`select
      (select jsonb_agg(x order by x->>'plot_idx') from (select to_jsonb(f) as x from public.account_farm_plots f where f.user_id = $1) q) as plots,
      (select jsonb_agg(jsonb_build_array(i.slot, i.item_id, i.qty) order by i.slot, i.item_id) from public.player_inventory i where i.user_id = $1) as bag,
      (select jsonb_agg(jsonb_build_array(b.item_id, b.qty) order by b.item_id) from public.account_bank b where b.user_id = $1) as bank,
      (select jsonb_agg(jsonb_build_array(x.trade_id, x.xp) order by x.trade_id) from public.company_trade_xp x where x.user_id = $1) as trades,
      (select jsonb_agg(jsonb_build_array(s.slot, s.skill_id, s.xp) order by s.slot, s.skill_id) from public.player_skills s where s.user_id = $1) as skills,
      (select jsonb_agg(jsonb_build_array(p.slot, p.kind, p.key, p.value) order by p.slot, p.kind, p.key) from public.player_progress p where p.user_id = $1) as progress,
      (select jsonb_agg(jsonb_build_array(s.slot, s.version) order by s.slot) from public.player_state s where s.user_id = $1) as versions,
      (select w.gold from public.account_wallet w where w.user_id = $1) as purse, (select a.plot_level from public.account_farm a where a.user_id = $1) as tier,
      (select count(*) from public.player_ledger l where l.user_id = $1) as rows`, [u])).rows[0]),
  };
  return t;
}

const ARMS = {
  async 'FC-HARVEST'(db, t) {
    const p = [];
    const per = await t.num('select crop_xp::text from public.hr_trade_levers where id');
    const skills = () => t.one("select coalesce(jsonb_object_agg(slot || ':' || skill_id, xp), '{}'::jsonb) from public.player_skills where user_id = $1", [U]);
    const before = js(await skills());
    if (await t.one("select count(*)::int from public.company_trade_xp where user_id = $1 and trade_id = 'farming'", [U]) !== 0) p.push('CONTROL: the probe starts with a Farming row');
    let want = 0, made = 0;
    for (const [plot, slot] of [[0, 0], [1, 0], [0, 1]]) {
      await t.sow(plot, 200);
      const b0 = await t.bag(CROP, slot);
      const r = await t.harvest(plot, { slot });
      if (!r || r.ok !== true || !(r.qty >= 1) || !(r.tries >= 1)) { p.push('hero ' + slot + ' on plot ' + plot + ' answered ' + js(r)); return p; }
      want += r.tries * per; made += r.tries;
      if (r.xp !== r.tries * per || r.qty !== r.tries * tryOf(CROP)) p.push('the receipt says ' + r.xp + ' XP and ' + r.qty + ' crops for ' + r.tries + ' tries at ' + per + ' XP and ' + tryOf(CROP) + ' crops a try');
      if (await t.xp() !== want) p.push('after ' + made + ' tries the company has ' + await t.xp() + ' Farming XP, want ' + want);
      if (await t.bag(CROP, slot) !== b0 + r.qty) p.push('hero ' + slot + '\'s bag gained ' + (await t.bag(CROP, slot) - b0) + ' of ' + r.qty);
    }
    if (js(await skills()) !== before) p.push('a harvest moved a hero\'s skill row: ' + before + ' -> ' + js(await skills()));
    const used = await t.num("select (public.hr_day_budget_used($1, 0)->>'xp')", [U]);
    if (used !== 0) p.push('a harvest spent ' + used + ' of the hero\'s own XP budget');
    const qty = await t.num("select (public.hr_day_budget_used($1, 0)->>'qty')", [U]);
    if (!(qty > 0)) p.push('a harvest spends none of the hero\'s item budget');
    return p;
  },

  async 'FC-TRIES'(db, t) {
    const p = [];
    const per = await t.num('select crop_xp::text from public.hr_trade_levers where id');
    if (tryOf('turnip') !== 146) p.push('CONTROL: the rule says a Turnip try is ' + tryOf('turnip') + ' crops, not 146');
    const crops = (await db.query('select crop_id, prod_item, yield_min::int lo, yield_max::int hi from public.hr_crops order by crop_id')).rows;
    if (crops.length < 6 || !crops.some((c) => tryOf(c.prod_item) === 1)) p.push('CONTROL: the catalogue holds ' + crops.length + ' crops, none of them unpressed');
    /* the companion's +1 is a try (a crop pressed 146 to a try would gain one Turnip from it) */
    const perk = (await db.query("select perk_key, farm_yield::int y from public.hr_farm_yield_perk where perk_key like 'companion:%' and farm_yield > 0 order by perk_key limit 1")).rows[0];
    for (const [c, withPerk] of crops.map((c) => [c, false]).concat(perk ? [[crops.find((c) => c.crop_id === CROP), true]] : [])) {
      await db.query('update public.player_state set companion_equipped = $2 where user_id = $1 and slot = 0', [U, withPerk ? perk.perk_key.slice('companion:'.length) : null]);
      await t.sow(0, 2000, c.crop_id);
      const x0 = await t.xp(), b0 = await t.bag(c.prod_item);
      const r = await t.harvest(0);
      const add = withPerk ? perk.y : 0;
      const what = c.crop_id + (withPerk ? ' with the companion' : '');
      if (!r || r.ok !== true) { p.push(what + ' answered ' + js(r)); continue; }
      if (!(r.tries >= c.lo + add && r.tries <= c.hi + add) || r.tries !== r.base + r.perk || r.perk !== add) p.push(what + ': ' + r.tries + ' tries (base ' + r.base + ', perk ' + r.perk + '), want ' + (c.lo + add) + ' to ' + (c.hi + add));
      if (r.qty !== r.tries * tryOf(c.prod_item)) p.push(what + ': ' + r.qty + ' crops for ' + r.tries + ' tries, want ' + tryOf(c.prod_item) + ' a try');
      if (r.xp !== r.tries * per || await t.xp() - x0 !== r.xp) p.push(what + ': ' + r.xp + ' XP answered, ' + (await t.xp() - x0) + ' paid, want ' + per + ' a try');
      if (await t.bag(c.prod_item) - b0 !== r.qty) p.push(what + ': the bag gained ' + (await t.bag(c.prod_item) - b0) + ' of ' + r.qty);
      const m = await t.one("select meta || jsonb_build_object('qty', qty) from public.player_ledger where user_id = $1 and intent = 'farm_harvest' order by id desc limit 1", [U]);
      if (!m || m.tries !== r.tries || m.per_try !== tryOf(c.prod_item) || m.trade_xp !== r.xp || m.qty !== r.qty) p.push(what + ': the journal reads ' + js(m));
      if (process.env.FC_MEASURE) console.log('    ' + what + ': ' + r.tries + ' tries, ' + r.qty + ' crops, ' + r.xp + ' Farming XP');
    }
    await db.query('update public.player_state set companion_equipped = null where user_id = $1', [U]);
    /* EVERY CROP A RUNG ASKS IS WHOLE TRIES, as a plot grows them (the offer rows hr_unlock_buy charges) */
    const asks = (await db.query("select o.offer_id, i.key as item, i.value::int as n from public.hr_unlock_offers o, jsonb_each_text(coalesce(o.items, '{}'::jsonb)) i where i.key in (select prod_item from public.hr_crops)")).rows;
    if (!asks.some((a) => tryOf(a.item) > 1)) p.push('CONTROL: no offer asks a pressed crop: ' + js(asks));
    for (const a of asks) if (!(a.n > 0) || a.n % tryOf(a.item) !== 0) p.push(a.offer_id + ' asks ' + a.n + ' ' + a.item + ': not whole tries of ' + tryOf(a.item));
    return p;
  },

  async 'FC-ONCE'(db, t) {
    const p = [];
    const still = async (what, f, want, was) => { const r = await f(); const is = await t.all();
      if (!(r && want(r))) p.push(what + ' answered ' + js(r)); if (is !== was) p.push(what + ' moved something'); };
    const err = (code) => (r) => r.error === code;
    await t.sow(0, 200);
    const k = key();
    const first = await t.harvest(0, { key: k });
    if (!first || first.ok !== true) return ['the first harvest answered ' + js(first)];
    let was = await t.all();
    await still('the same key', () => t.harvest(0, { key: k }), (r) => JSON.stringify(r) === JSON.stringify(first), was);
    await still('a new key on the emptied plot', () => t.harvest(0), err('empty_plot'), was);
    await still('the other hero on the emptied plot', () => t.harvest(0, { slot: 1 }), err('empty_plot'), was);
    await still('the key on another slot', () => t.harvest(0, { slot: 1, key: k }), err('intent_mismatch'), was);
    await t.sow(0, 200); was = await t.all();
    await still('the key on another verb', () => t.water(0, { key: k }), err('intent_mismatch'), was);
    /* A REPLAY NEVER RE-HARVESTS: the plot is ripe again under the old key */
    await still('the same key over a new ripe crop', () => t.harvest(0, { key: k }), (r) => JSON.stringify(r) === JSON.stringify(first), was);
    await t.sow(1, 1); was = await t.all();
    await still('an unripe crop', () => t.harvest(1), err('not_ready'), was);
    /* THE VINE: regrows from now, pays once a growth, withers at its limit */
    const vine = (await db.query('select crop_id, regrow_limit from public.hr_crops where regrows and regrow_limit > 0 order by req_lv limit 1')).rows[0];
    if (!vine) p.push('CONTROL: no finite vine in the catalogue');
    else {
      await t.sow(1, 2000, vine.crop_id, { regrow: 0 });
      const a = await t.harvest(1);
      const row = (await db.query('select regrow_count, (planted_at >= now() - interval \'1 second\') as fresh, waterings::text w from public.account_farm_plots where user_id = $1 and plot_idx = 1', [U])).rows[0];
      if (!a || a.ok !== true || a.regrew !== true || !row || row.regrow_count !== 1 || !row.fresh || row.w !== '{}') p.push('the vine after a harvest: ' + js(a) + ' ' + js(row));
      was = await t.all();
      await still('the vine pressed again at once', () => t.harvest(1), err('not_ready'), was);
      await t.sow(1, 2000, vine.crop_id, { regrow: vine.regrow_limit });
      const z = await t.harvest(1);
      const left = await t.one('select count(*)::int from public.account_farm_plots where user_id = $1 and plot_idx = 1', [U]);
      if (!z || z.withered !== true || left !== 0) p.push('the vine at its limit answered ' + js(z) + ', plots ' + left);
    }
    /* AN EXTRA PLOT past the field is gone after its harvest */
    const cap = await t.num('select public.hr_farm_plot_cap($1)::text', [U]);
    await t.sow(cap + 3, 200);
    const x = await t.harvest(cap + 3); was = await t.all();
    if (!x || x.extra !== true) p.push('an extra plot answered ' + js(x));
    await still('the extra plot again', () => t.harvest(cap + 3), err('empty_plot'), was);
    return p;
  },

  async 'FC-PLANT'(db, t) {
    const p = [];
    const still = async (what, f, want) => { const was = await t.all(); const r = await f(); if (!(r && want(r))) p.push(what + ' answered ' + js(r)); if (await t.all() !== was) p.push(what + ' moved something'); };
    const err = (code) => (r) => r.error === code;
    await db.query('delete from public.account_farm_plots where user_id = $1', [U]);
    await t.stock(SEED, 1, 2);
    const k = key();
    const a = await t.plant(0, CROP, { key: k });
    if (!a || a.ok !== true || a.plant_xp !== 0 || await t.bag(SEED) !== 0 || await t.sto(SEED) !== 2) p.push('the first seed (the bag\'s) answered ' + js(a) + ', bag ' + await t.bag(SEED) + ', Storage ' + await t.sto(SEED));
    await still('the same key', () => t.plant(0, CROP, { key: k }), (r) => JSON.stringify(r) === JSON.stringify(a));
    await still('an occupied plot', () => t.plant(0), err('plot_occupied'));
    await still('the other hero on it', () => t.plant(0, CROP, { slot: 1 }), err('plot_occupied'));
    const b = await t.plant(1, CROP);
    if (!b || b.ok !== true || await t.sto(SEED) !== 1 || !b.from || !b.from.storage || b.from.storage[SEED] !== 1) p.push('the second seed (Storage\'s) answered ' + js(b) + ', Storage ' + await t.sto(SEED));
    const rows = (await db.query("select item_id, qty::int qty, xp, xp_in, skill_id, meta->'from' as f, meta ? 'trade_xp' as tx from public.player_ledger where user_id = $1 and intent = 'farm_plant' order by id", [U])).rows;
    if (rows.length !== 2 || rows.some((r) => r.item_id !== SEED || r.qty !== -1 || r.xp !== null || r.xp_in !== null || r.skill_id !== null || r.tx)) p.push('the plants\' ledger rows read ' + js(rows));
    if (await t.xp() !== 0) p.push('planting paid the company ' + await t.xp() + ' Farming XP');
    await db.query('delete from public.account_farm_plots where user_id = $1', [U]);
    await t.stock(SEED, 0, 0);
    await still('no seed anywhere', () => t.plant(0), (r) => r.error === 'insufficient_seed' && r.need === 1 && r.bag === 0 && r.storage === 0);
    await t.stock(SEED, 5, 0);
    const cap = await t.num('select public.hr_farm_plot_cap($1)::text', [U]);
    await still('a plot past the field', () => t.plant(cap), err('plot_cap'));
    await still('an unknown crop', () => t.plant(0, 'moon_rock'), err('unknown_crop'));
    return p;
  },

  async 'FC-WATER'(db, t) {
    const p = [];
    const still = async (what, f, want) => { const was = await t.all(); const r = await f(); if (!(r && want(r))) p.push(what + ' answered ' + js(r)); if (await t.all() !== was) p.push(what + ' moved something'); };
    const err = (code) => (r) => r.error === code;
    await db.query('delete from public.account_farm_plots where user_id = $1', [U]);
    await t.sow(0, 3, 'moonbloom', { waterings: '{"' + new Date(Date.now() - 2.5 * 3600000).toISOString() + '"}' });
    const k = key();
    const n0 = await t.one("select array_length(waterings, 1) from public.account_farm_plots where user_id = $1 and plot_idx = 0", [U]);
    const a = await t.water(0, { key: k });
    const n1 = await t.one("select array_length(waterings, 1) from public.account_farm_plots where user_id = $1 and plot_idx = 0", [U]);
    if (!a || a.ok !== true || a.water_xp !== 0 || n0 !== 1 || n1 !== 2) p.push('a watering answered ' + js(a) + ', waterings ' + n0 + ' -> ' + n1);
    await still('the same key', () => t.water(0, { key: k }), (r) => JSON.stringify(r) === JSON.stringify(a));
    await still('watered again at once', () => t.water(0), err('still_watered'));
    await still('an empty plot', () => t.water(1), err('empty_plot'));
    await t.sow(1, 200);
    await still('a ripe crop', () => t.water(1), err('already_ready'));
    await t.sow(1, 1, 'moonbloom', { waterings: '{' + Array.from({ length: 8 }, (_, i) => '"' + new Date(Date.now() - (30 + i) * 3600000).toISOString() + '"').join(',') + '}' });
    await still('a ninth watering', () => t.water(1), err('water_capped'));
    if (await t.xp() !== 0) p.push('watering paid the company ' + await t.xp() + ' Farming XP');
    const rows = (await db.query("select xp, xp_in, skill_id, meta ? 'trade_xp' as tx from public.player_ledger where user_id = $1 and intent = 'farm_water'", [U])).rows;
    if (rows.length !== 1 || rows[0].xp !== null || rows[0].xp_in !== null || rows[0].skill_id !== null || rows[0].tx) p.push('the watering\'s ledger row reads ' + js(rows));
    /* a watering speeds the crop and nothing else */
    const g = (await db.query("select public.hr_farm_growth_hours(planted_at, waterings, now())::float as w, public.hr_farm_growth_hours(planted_at, '{}', now())::float as d from public.account_farm_plots where user_id = $1 and plot_idx = 0", [U])).rows[0];
    if (!(g.w > g.d)) p.push('the watered crop grew ' + g.w + ' hours, dry ' + g.d);
    return p;
  },

  async 'FC-GATE'(db, t) {
    const p = [];
    /* the gated crop (one the first plot tier can take, its Level above 1) and the second plot tier */
    const crop = (await db.query('select c.crop_id, c.req_lv, c.seed_item, x.plot_tier from public.hr_crops c join public.hr_crop_plot_tier x using (crop_id) where c.req_lv > 1 order by c.req_lv, c.crop_id limit 1')).rows[0];
    const tier = (await db.query('select plot_level, gold_cost::int gold, req_farm_level lv from public.hr_plot_tier where plot_level = 2')).rows[0];
    if (!crop || !tier || !(tier.lv > 1)) return ['CONTROL: no gated crop or plot tier: ' + js([crop, tier])];
    const need = Math.max(crop.req_lv, tier.lv);
    const reset = async () => {
      await db.query('delete from public.account_farm_plots where user_id = $1', [U]);
      await db.query('delete from public.account_farm where user_id = $1', [U]);
      await db.query("insert into public.account_wallet as w (user_id, gold) values ($1, 9000000) on conflict (user_id) do update set gold = 9000000", [U]);
      await t.stock(crop.seed_item, 9, 0);
    };
    const gates = async () => {
      await reset();
      const up = await t.upgrade(2);
      /* the crop's own plot tier stands open, so only the Level can refuse it */
      await db.query('insert into public.account_farm (user_id, plot_level, updated_at) values ($1, 5, now()) on conflict (user_id) do update set plot_level = 5', [U]);
      const pl = await t.plant(0, crop.crop_id);
      await db.query('delete from public.account_farm_plots where user_id = $1', [U]);
      const plan = await t.one('select public.hr_farm_tend_plan($1, 0, $2, 100000)', [U, crop.crop_id]);
      const view = await t.one('select public.hr_farm_tend_view($1, 0)', [U]);
      return { up: up && (up.ok === true ? 'ok' : up.error), pl: pl && (pl.ok === true ? 'ok' : pl.error), plan: plan && (plan.ok === true ? 'ok' : plan.error),
        view: ((view && view.choices) || []).some((c) => c.crop === crop.crop_id) ? 'ok' : 'hidden' };
    };
    const SHUT = { up: 'farm_level_too_low', pl: 'level_too_low', plan: 'level_too_low', view: 'hidden' }, OPEN = { up: 'ok', pl: 'ok', plan: 'ok', view: 'ok' };
    const want = async (what, w) => { const g = await gates(); if (JSON.stringify(g) !== JSON.stringify(w)) p.push(what + ': ' + js(g) + ', want ' + js(w)); };
    /* (1) the hero's own row, both heroes', at level 99, no company row: THE DEAD STORE OPENS NOTHING */
    await db.query("delete from public.company_trade_xp where user_id = $1", [U]);
    await t.heroRow(99, 0); await t.heroRow(99, 1);
    await want('a hero\'s own level 99 with no company Farming', SHUT);
    /* (2) another account's company */
    await t.level(99, V);
    await want('another account\'s level 99', SHUT);
    /* (3) the company alone, the hero rows gone */
    await db.query("delete from public.player_skills where user_id = $1 and skill_id = 'farming'", [U]);
    await t.level(need);
    await want('the company\'s Farming ' + need + ' alone', OPEN);
    /* (4) a Level short */
    await t.level(Math.min(crop.req_lv, tier.lv) - 1);
    await want('the company a Level short of both', SHUT);
    return p;
  },

  async 'FC-JOURNAL'(db, t) {
    const p = [];
    const per = await t.num('select crop_xp::text from public.hr_trade_levers where id');
    await t.stock(SEED, 9, 9);
    const doors = [
      ['harvest', () => t.harvest(0)],
      ['harvest by the other hero', () => t.harvest(0, { slot: 1 })],
      ['harvest-clear', () => t.as(U, 'select public.hr_farm_harvest_clear(0, 0, $1::uuid)', [key()])],
      ['harvest-replant', () => t.as(U, 'select public.hr_farm_harvest_replant(0, 0, $1::uuid)', [key()])],
    ];
    const sums = async () => (await db.query(`select coalesce(sum((meta->>'trade_xp')::bigint), 0)::text as x, count(*)::int as n from public.player_ledger where user_id = $1 and meta ? 'trade_xp'`, [U])).rows[0];
    for (const [name, press] of doors) {
      await db.query('delete from public.account_farm_plots where user_id = $1', [U]);
      await t.sow(0, 200);
      const x0 = await t.xp(), s0 = await sums();
      const r = await press();
      if (!r || r.ok !== true) { p.push(name + ' answered ' + js(r)); continue; }
      const gained = await t.xp() - x0, s1 = await sums();
      /* a harvest-clear or -replant answers the harvest's own receipt, its tries with it */
      const tries = r.tries;
      if (!(gained > 0) || gained !== tries * per || Number(s1.x) - Number(s0.x) !== gained || s1.n !== s0.n + 1) p.push(name + ': the company gained ' + gained + ', the receipt ' + tries + ' tries, the journal ' + (Number(s1.x) - Number(s0.x)) + ' in ' + (s1.n - s0.n) + ' row(s)');
    }
    /* ONE TEND PRESS: two ripe plots, harvested, planted again and watered */
    await db.query('delete from public.account_farm_plots where user_id = $1', [U]);
    await t.sow(0, 200); await t.sow(1, 200);
    const plan = await t.one('select public.hr_farm_tend_plan($1, 0, null, 0)', [U]);
    const x0 = await t.xp(), s0 = await sums();
    const r = await t.as(U, 'select public.hr_farm_tend(0, null, $1::bigint, $2::uuid)', [plan && plan.gold, key()]);
    const tries = r && r.ok === true ? r.harvested.reduce((a, h) => a + h.qty / tryOf(h.produce), 0) : -1;
    const s1 = await sums();
    if (tries < 2 || r.harvested.length !== 2 || r.planted.length !== 2 || r.watered.length !== 2 || r.xp !== tries * per || await t.xp() - x0 !== r.xp || Number(s1.x) - Number(s0.x) !== r.xp || s1.n !== s0.n + 2) {
      p.push('one Tend press answered ' + js(r && (r.ok ? { xp: r.xp, harvested: r.harvested, planted: r.planted, watered: r.watered, failed: r.failed } : r)) + ', the company gained ' + (await t.xp() - x0) + ', the journal ' + (Number(s1.x) - Number(s0.x)) + ' in ' + (s1.n - s0.n));
    }
    /* THE WHOLE STORE IS THE JOURNAL: every row positive, farming's, its own tries (its quantity their crops), no hero's XP beside it */
    const rows = (await db.query("select intent, qty::int as qty, skill_id, xp, xp_in, meta->>'trade' as trade, (meta->>'trade_xp')::bigint::int as x, (meta->>'tries')::int as tries, (meta->>'per_try')::int as per_try from public.player_ledger where user_id = $1 and meta ? 'trade_xp' order by id", [U])).rows;
    for (const w of rows) if (w.intent !== 'farm_harvest' || w.trade !== 'farming' || !(w.x > 0) || w.x !== w.tries * per || w.qty !== w.tries * w.per_try || w.per_try !== tryOf(CROP) || w.skill_id !== null || w.xp !== null || w.xp_in !== null) p.push('a journal row reads ' + js(w));
    const by = await t.one("select coalesce(jsonb_object_agg(x.trade_id, x.xp), '{}'::jsonb) from public.company_trade_xp x where x.user_id = $1", [U]);
    const led = await t.one("select coalesce(jsonb_object_agg(q.tr, q.s), '{}'::jsonb) from (select l.meta->>'trade' as tr, sum((l.meta->>'trade_xp')::bigint) as s from public.player_ledger l where l.user_id = $1 and l.meta ? 'trade_xp' group by 1) q", [U]);
    if (rows.length !== 6 || js(by) !== js(led)) p.push('the store reads ' + js(by) + ', the journal ' + js(led) + ' in ' + rows.length + ' rows');
    return p;
  },

  async 'FC-FUSE'(db, t) {
    const p = [];
    const per = await t.num('select crop_xp::text from public.hr_trade_levers where id');
    const body = await t.one("select prosrc from pg_proc where oid = 'public.hr_farm_harvest(integer,integer,uuid)'::regprocedure");
    const m = /c_day_trade_xp constant bigint := (\d+);/.exec(body);
    if (!m) return ['hr_farm_harvest has no day fuse on the company\'s Farming (c_day_trade_xp)'];
    const fuse = Number(m[1]);
    /* THE HONEST MOST, MEASURED: the biggest field the property and the Garden can give, every plot on the crop that pays most in 24 h
       watered without a break (the server's own growth), its best yield with the best perk, and one harvest left ripe from the day before */
    await db.query(`insert into public.player_progress (user_id, slot, kind, key, value, period_key, state) select $1, 0, u.progress_kind, u.unlock_id, coalesce(u.max_value, 99), '', null
      from public.hr_unlocks u where u.unlock_id like 'property:%' or u.unlock_id = 'room:garden' on conflict (user_id, slot, kind, key, period_key) do update set value = excluded.value`, [U]);
    const plots = await t.num('select public.hr_farm_plot_cap($1)::text', [U]);
    const perk = await t.num("select (coalesce(max(farm_yield) filter (where perk_key like 'garden:%'), 0) + coalesce(max(farm_yield) filter (where perk_key like 'companion:%'), 0))::text from public.hr_farm_yield_perk");
    let best = null;
    for (const c of (await db.query('select crop_id, base_hours::float h, yield_max::int y from public.hr_crops')).rows) {
      const waterings = '{' + Array.from({ length: 8 }, (_, i) => '"' + new Date(Date.UTC(2030, 0, 1, i * 2)).toISOString() + '"').join(',') + '}';
      let hours = null;
      for (let q = 1; q <= 24 * 12 && hours === null; q++) {
        const g = Number(await t.one("select public.hr_farm_growth_hours('2030-01-01T00:00:00Z', $1::timestamptz[], timestamptz '2030-01-01T00:00:00Z' + make_interval(mins => $2 * 5))::float", [waterings, q]));
        if (g >= c.h) hours = q / 12;
      }
      const n = (hours === null ? 0 : Math.floor(24 / hours)) + 1;
      const xp = plots * n * (c.y + perk) * per;
      if (!best || xp > best.xp) best = { crop: c.crop_id, hours, harvests: n, xp };
    }
    const ratio = fuse / best.xp;
    if (!(plots >= 2) || !(best.xp > 0) || ratio < 2 || ratio > 10) p.push('the fuse is ' + fuse + ', ' + ratio.toFixed(2) + 'x the honest most: ' + js(best) + ' on ' + plots + ' plots (want 2x to 10x)');
    if (process.env.FC_MEASURE) console.log('    measured: ' + js(best) + ' on ' + plots + ' plots, perk +' + perk + ', fuse ' + fuse + ' = ' + ratio.toFixed(2) + 'x');
    /* AT THE EDGE: a day already holding fuse - x, through the append-only journal the fuse reads */
    const day = async (xp, o = {}) => db.query(`insert into public.player_ledger (user_id, slot, kind, intent, qty, at, meta) values ($1, $2, 'farm', 'farm_harvest', 1, now() - make_interval(secs => $3 * 3600), jsonb_build_object('trade', 'farming', 'trade_xp', $4::bigint))`,
      [o.u || U, o.slot || 0, o.h || 0, xp]);
    const under = async (what, seed, want) => {
      await db.query('savepoint fuse');
      await seed();
      await db.query('delete from public.account_farm_plots where user_id = $1', [U]);
      await t.sow(0, 200);
      const was = await t.all();
      const r = await t.harvest(0);
      if (want === 'pays') { if (!r || r.ok !== true) p.push(what + ' answered ' + js(r)); } else {
        const d = (r && r.detail) || {};
        if (!r || r.error !== 'day_budget' || d.dim !== 'trade_xp' || Number(d.limit) !== fuse || !(Number(d.used) + Number(d.add) > fuse)) p.push(what + ' answered ' + js(r));
        if (await t.all() !== was) p.push(what + ': a refused harvest moved something (the crop must stay ripe)');
      }
      await db.query('rollback to savepoint fuse');
    };
    /* what this very plant pays (its roll is the plant's, so it does not move between tries) */
    await t.sow(0, 200);
    await db.query('savepoint probe'); const probe = await t.harvest(0); await db.query('rollback to savepoint probe');
    const x = probe && probe.xp;
    if (!(x > 0)) return p.concat('CONTROL: the probe harvest answered ' + js(probe));
    await under('a day exactly at the fuse', () => day(fuse - x), 'pays');
    await under('a day one over the fuse', () => day(fuse - x + 1), 'refused');
    await under('the OTHER hero\'s harvests', () => day(fuse - x + 1, { slot: 1 }), 'refused');
    await under('both heroes\' halves', async () => { await day(Math.ceil((fuse - x + 1) / 2)); await day(Math.ceil((fuse - x + 1) / 2), { slot: 1 }); }, 'refused');
    await under('another account\'s day', () => day(fuse, { u: V }), 'pays');
    /* yesterday's, put 25 hours back (never the same UTC day) */
    await under('yesterday\'s harvests', () => day(fuse, { h: 25 }), 'pays');
    await under('a row of another verb', () => db.query(`insert into public.player_ledger (user_id, slot, kind, intent, qty, meta) values ($1, 0, 'farm', 'farm_water', 0, jsonb_build_object('trade_xp', $2::bigint))`, [U, fuse]), 'pays');
    return p;
  },

  /* A PLOT PAYS ITS PLANTING'S TERMS (Security part B, B-1; 1129-terms-at-start.sql). The reviewer's FARM-TRY-LATE: a turnip planted at 146
     crops a try, the catalogue's `out` moved x10 under the growing plot (a re-render applied), harvested: 3 tries x 1,460 for one seed. */
  async 'FC-TERMS'(db, t) {
    const p = [];
    await t.stock(SEED, 1, 0);
    const r0 = await t.plant(0);
    if (!r0 || r0.ok !== true) return ['the planting answered ' + js(r0)];
    const frozen = await t.num('select per_try::text from public.account_farm_plots where user_id = $1 and plot_idx = 0', [U]);
    if (frozen !== tryOf(CROP)) p.push('the planting froze ' + frozen + ' crops a try, the rule says ' + tryOf(CROP));
    await db.query("update public.hr_trade_recipes set out = out * 10 where trade = 'farming' and face = $1", [CROP]);   // the re-render, under the plot
    try {
      await db.query("update public.account_farm_plots set planted_at = now() - interval '2000 hours' where user_id = $1 and plot_idx = 0", [U]);
      const r = await t.harvest(0);
      if (!r || r.ok !== true || !(r.tries >= 1) || r.qty !== r.tries * tryOf(CROP)) p.push('with the catalogue moved under it the plot paid ' + js(r && (r.ok ? { tries: r.tries, qty: r.qty } : r)) + ', its planting\'s terms are ' + tryOf(CROP) + ' a try');
      const m = await t.one("select meta from public.player_ledger where user_id = $1 and intent = 'farm_harvest' order by id desc limit 1", [U]);
      if (!m || m.per_try !== tryOf(CROP)) p.push('the journal reads per_try ' + js(m && m.per_try));
      /* a planting after the re-render takes the new terms (the decision's), and nothing moves a plot's terms on its own crop */
      await t.stock(SEED, 1, 0);
      const r1 = await t.plant(1);
      const now = await t.num('select per_try::text from public.account_farm_plots where user_id = $1 and plot_idx = 1', [U]);
      if (!r1 || r1.ok !== true || now !== tryOf(CROP) * 10) p.push('a planting after the re-render froze ' + now + ', want the new ' + tryOf(CROP) * 10);
      await db.query('savepoint fc_terms');
      let moved = null;
      try { await db.query('update public.account_farm_plots set per_try = 1 where user_id = $1 and plot_idx = 1', [U]); moved = 'moved'; } catch (e) { moved = /HRF22|planting/.test(String(e.message)) ? null : String(e.message).slice(0, 120); }
      await db.query('rollback to savepoint fc_terms');
      if (moved) p.push('a growing plot\'s crops a try could be rewritten (' + moved + ')');
    } finally { await db.query("update public.hr_trade_recipes set out = out / 10 where trade = 'farming' and face = $1", [CROP]); }
    return p;
  },

  /* A CROP OR A SEED NEVER TAKES THE BAG PAST ITS CAP (Security part B, B-2; 1129-terms-at-start.sql). The reviewer's CAPS: at 100 stacks one
     turnip harvest made it 101. Every door: the harvest (and clear and replant through it), the replant's seed buy, the Tend's seed buy. */
  async 'FC-ROOM'(db, t) {
    const p = [];
    const cap = await t.num('select bank_cap::text from public.player_state where user_id = $1 and slot = 0', [U]);
    const kinds = () => t.num('select count(*)::text from public.player_inventory where user_id = $1 and slot = 0', [U]);
    const fill = async (...keep) => {
      await db.query('delete from public.player_inventory where user_id = $1 and slot = 0 and not (item_id = any($2::text[]))', [U, keep]);
      await db.query(`insert into public.player_inventory (user_id, slot, item_id, qty) select $1, 0, i.item_id, 1 from public.hr_items i
        where i.item_id not in ('turnip', 'turnip_seed') and not exists (select 1 from public.player_inventory x where x.user_id = $1 and x.slot = 0 and x.item_id = i.item_id)
        order by i.item_id limit greatest(0, $2 - (select count(*) from public.player_inventory where user_id = $1 and slot = 0))`, [U, cap]);
    };
    const freeOne = () => db.query("delete from public.player_inventory where user_id = $1 and slot = 0 and item_id = (select item_id from public.player_inventory where user_id = $1 and slot = 0 and item_id not in ('turnip', 'turnip_seed') order by item_id limit 1)", [U]);
    /* Storage at its cap with no turnips or seed, less `free` spaces */
    const store = async (free = 0) => {
      await db.query('delete from public.account_bank where user_id = $1', [U]);
      await db.query(`insert into public.account_bank (user_id, item_id, qty) select $1, i.item_id, 1 from public.hr_items i where i.item_id not in ('turnip', 'turnip_seed')
        order by i.item_id limit public.hr_storage_room_cap($1) - $2::int`, [U, free]);
    };
    const stored = () => t.num('select count(*)::text from public.account_bank where user_id = $1', [U]);
    await t.stock(SEED, 0, 0);
    /* (1) THE HARVEST, by three doors: the bag and Storage at their caps without turnips refuse, the crop stays ripe, nothing moves */
    await fill();
    await store();
    if (await kinds() !== cap) return ['CONTROL: the bag holds ' + await kinds() + ' of ' + cap];
    await t.sow(0, 2000);
    for (const [door, press] of [['harvest', () => t.harvest(0)], ['harvest-clear', () => t.as(U, 'select public.hr_farm_harvest_clear(0, 0, $1::uuid)', [key()])],
      ['harvest-replant', () => t.as(U, 'select public.hr_farm_harvest_replant(0, 0, $1::uuid)', [key()])]]) {
      const was = await t.all();
      const r = await press();
      if (!r || r.error !== 'bag_and_storage_full' || r.cap !== cap || r.item !== CROP) p.push(door + ' into a full bag answered ' + js(r));
      if (await t.all() !== was) p.push(door + ' into a full bag moved something');
    }
    /* THE SAME THREE DOORS with one space in Storage: the crop lands there once, the bag as it was, the answer and the journal say so */
    for (const [door, press] of [['harvest', (k) => t.harvest(0, { key: k })], ['harvest-clear', (k) => t.as(U, 'select public.hr_farm_harvest_clear(0, 0, $1::uuid)', [k])],
      ['harvest-replant', (k) => t.as(U, 'select public.hr_farm_harvest_replant(0, 0, $1::uuid)', [k])]]) {
      await store(1);
      await t.stock(CROP, 0, 0);
      await t.sow(0, 2000);
      const n0 = await t.num("select count(*)::text from public.player_ledger where user_id = $1 and meta->>'to' = 'storage'", [U]), k = key();
      const r = await press(k), got = await t.sto(CROP);
      const again = await press(k);
      if (!r || r.ok !== true || !(got > 0) || js((r.harvest || r).stored) !== js({ [CROP]: got }) || await kinds() !== cap || await t.bag(CROP) !== 0) p.push(door + ' with room in Storage answered ' + js(r && { ok: r.ok, error: r.error, stored: (r.harvest || r).stored }) + ', Storage holds ' + got);
      if (!again || await t.sto(CROP) !== got || await t.num("select count(*)::text from public.player_ledger where user_id = $1 and meta->>'to' = 'storage'", [U]) !== n0 + 1) p.push(door + ' pressed twice under one key paid Storage again');
    }
    await store();
    await db.query('delete from public.account_farm_plots where user_id = $1', [U]);
    await t.sow(0, 2000);
    /* Tend the Field's harvest too: two ripe plots, one entry a plot, each saying what went to Storage */
    await store(2);
    await t.stock(CROP, 0, 0);
    await t.sow(0, 2000);
    await t.sow(1, 2000);
    const bill = await t.one('select public.hr_farm_tend_plan($1, 0, null, (select gold from public.account_wallet where user_id = $1))', [U]);
    const th = await t.as(U, 'select public.hr_farm_tend(0, null, $1::bigint, $2::uuid)', [bill.gold, key()]);
    if (!th || th.ok !== true || th.harvested.length !== 2 || th.harvested.some((x) => !x.stored || x.stored[CROP] !== x.qty) || await t.sto(CROP) !== th.harvested.reduce((n, x) => n + x.qty, 0)) p.push('a Tend\'s harvest with room in Storage answered ' + js(th && (th.harvested || th)));
    await store();
    await db.query('delete from public.account_farm_plots where user_id = $1', [U]);
    await t.sow(0, 2000);
    /* A BAG OVER ITS CAP (a hunt's bag comes home unchecked) still has the one space a caller empties; and Storage takes only the game's own items */
    await db.query("insert into public.player_inventory (user_id, slot, item_id, qty) select $1, 0, i.item_id, 1 from public.hr_items i where i.item_id not in ('turnip', 'turnip_seed') and not exists (select 1 from public.player_inventory x where x.user_id = $1 and x.slot = 0 and x.item_id = i.item_id) order by i.item_id limit 1", [U]);
    const over = async (freed) => t.one("select public.hr_room_split($1, 0, '{\"turnip\": 3}'::jsonb, $2)", [U, freed]);
    if (await kinds() !== cap + 1 || await over(0) !== null || js((await over(1) || {}).bag) !== js({ [CROP]: 3 })) p.push('a bag one over its cap, one stack emptied, split ' + js(await over(1)) + ' and, none emptied, ' + js(await over(0)));
    await store(2);
    const odd = await t.one("select public.hr_storage_land($1, 0, '{\"no_such_item\": 1}'::jsonb, 'farm', 'farm_harvest', '{}'::jsonb)", [U]);
    if (!odd || odd.error !== 'unknown_item' || await t.sto('no_such_item') !== 0) p.push('Storage answered an item the game does not have with ' + js(odd));
    await store();
    await freeOne();
    /* CONTROL: one space in the bag, the harvest lands there and the bag stands at its cap */
    await freeOne();
    const h = await t.harvest(0);
    if (!h || h.ok !== true || await kinds() !== cap) p.push('one space free, the harvest answered ' + js(h) + ' and left ' + await kinds() + ' of ' + cap);
    /* (2) THE REPLANT'S SEED: the bag holds turnips (the harvest lands) but no seed is anywhere, so the replant would buy one into a full bag */
    await t.sow(0, 2000);
    const g0 = await t.num('select gold::text from public.account_wallet where user_id = $1', [U]);
    const rp = await t.as(U, 'select public.hr_farm_harvest_replant(0, 0, $1::uuid)', [key()]);
    if (!rp || rp.ok !== true || !rp.replant || rp.replant.error !== 'bag_and_storage_full' || rp.replant.seed !== SEED) p.push('a replant into a full bag answered ' + js(rp && { ok: rp.ok, error: rp.error, replant: rp.replant }));
    if (await kinds() !== cap || await t.bag(SEED) !== 0 || await t.num('select gold::text from public.account_wallet where user_id = $1', [U]) !== g0) p.push('the replant into a full bag bought a seed or passed the cap (' + await kinds() + ' of ' + cap + ')');
    /* one space in Storage: the seed is bought there and goes into the ground */
    await store(1);
    await t.sow(0, 2000);
    const rs = await t.as(U, 'select public.hr_farm_harvest_replant(0, 0, $1::uuid)', [key()]);
    if (!rs || rs.ok !== true || !rs.replant || rs.replant.ok !== true || await t.sto(SEED) !== 0 || await t.bag(SEED) !== 0 || await kinds() !== cap
      || await t.num('select count(*)::text from public.account_farm_plots where user_id = $1 and plot_idx = 0', [U]) !== 1) p.push('a replant with room in Storage answered ' + js(rs && { ok: rs.ok, error: rs.error, replant: rs.replant }));
    const seedTo = (intent) => t.one("select meta->>'to' from public.player_ledger where user_id = $1 and intent = $2 and qty > 0 order by id desc limit 1", [U, intent]);
    if (await seedTo('farm_replant_seed') !== 'storage') p.push('the journal does not say a replant\'s seed went to Storage');
    await store();
    /* (3) THE TEND'S SEEDS: two empty plots of turnips, no seed held, a full bag: the tend buys none, plants none, charges nothing */
    await db.query('delete from public.account_farm_plots where user_id = $1', [U]);
    const plan = await t.one('select public.hr_farm_tend_plan($1, 0, $2, (select gold from public.account_wallet where user_id = $1))', [U, CROP]);
    if (!plan || plan.ok !== true || !(plan.gold > 0) || !(plan.plant && plan.plant.length >= 1)) return p.concat('CONTROL: the tend plan buys nothing: ' + js(plan));
    const was = await t.all();
    const td = await t.as(U, 'select public.hr_farm_tend(0, $1, $2::bigint, $3::uuid)', [CROP, plan.gold, key()]);
    const plots = plan.plant.map((x) => x.i);
    if (!td || td.ok !== false || td.error !== 'bag_and_storage_full' || !Array.isArray(td.failed) || js(td.failed.map((f) => [f.i, f.step, f.error])) !== js(plots.map((i) => [i, 'plant', 'bag_and_storage_full']))) {
      p.push('a Tend into a full bag answered ' + js(td)); }
    if (await t.all() !== was) p.push('a Tend into a full bag moved something');
    /* one space in Storage: the same bill buys the seeds there and plants every plot */
    await store(1);
    await db.query('savepoint fc_room');
    const s0 = await stored(), ts = await t.as(U, 'select public.hr_farm_tend(0, $1, $2::bigint, $3::uuid)', [CROP, plan.gold, key()]);
    if (!ts || ts.ok !== true || ts.planted.length !== plots.length || ts.gold !== plan.gold || await kinds() !== cap || await stored() !== s0 || await t.sto(SEED) !== 0) p.push('a Tend with room in Storage answered ' + js(ts && (ts.ok ? { planted: ts.planted, gold: ts.gold, failed: ts.failed } : ts)) + ', Storage ' + s0 + ' -> ' + await stored());
    if (await seedTo('farm_tend_seed') !== 'storage') p.push('the journal does not say a Tend\'s seeds went to Storage');
    await db.query('rollback to savepoint fc_room');
    await store();
    /* CONTROL: one space in the bag, the same bill buys the seeds, plants every plot and leaves the bag where it was (the seeds go straight in) */
    await freeOne();
    const k0 = await kinds();
    const ok = await t.as(U, 'select public.hr_farm_tend(0, $1, $2::bigint, $3::uuid)', [CROP, plan.gold, key()]);
    if (!ok || ok.ok !== true || ok.planted.length !== plots.length || ok.gold !== plan.gold || await kinds() !== k0) p.push('one space free, the Tend answered ' + js(ok && (ok.ok ? { planted: ok.planted, gold: ok.gold, failed: ok.failed } : ok)) + ' and left ' + await kinds() + ' of ' + cap);
    return p;
  },

  async 'FC-SEED'(db, t) {
    const p = [];
    const bags = () => t.num("select count(*)::text from public.player_inventory where user_id = $1 and item_id like '%\\_seed'", [U]);
    /* the purchase as the engine lands it: hr_apply, which no player's role may call, for this account */
    const buy = async (items, slot = 0) => {
      await db.query("select set_config('request.jwt.claim.sub', $1, true)", [U]);
      const r = await t.one('select public.hr_apply($1, $2::int, (select version from public.player_state where user_id = $1 and slot = $2::int), $3::uuid, $4::text::jsonb)',
        [U, slot, key(), JSON.stringify({ gold: 0, items, journal: { kind: 'shop', intent: 'shop_buy:seed.' + slot } })]);
      await db.query("select set_config('request.jwt.claim.sub', '', true)");
      return r;
    };
    const kit = await t.num("select sum(qty)::text from public.hr_start_kit_lines where kit = 'account' and item_id = $1", [SEED]);
    if (!(kit > 0) || await t.sto(SEED) !== kit || await bags() !== 0) p.push('a new account has ' + await t.sto(SEED) + ' seeds in Storage and ' + await bags() + ' stacks in bags, the kit gives ' + kit);
    /* the player's own case: hero 0 buys, hero 1 plants */
    await t.stock(SEED, 0, 0);
    await db.query('delete from public.account_farm_plots where user_id = $1', [U]);
    const b = await buy({ [SEED]: 2, cooked_trout: 3 });
    if (!b || b.ok !== true || js(b.stored) !== js({ [SEED]: 2 }) || await t.sto(SEED) !== 2 || await bags() !== 0 || await t.bag('cooked_trout') !== 3) p.push('a purchase of seeds and food answered ' + js(b) + ', Storage ' + await t.sto(SEED) + ', seed stacks in bags ' + await bags());
    const said = await t.one("select count(*)::int from public.player_ledger where user_id = $1 and intent = 'shop_buy:seed.0' and item_id = $2 and qty = 2 and meta->>'to' = 'storage'", [U, SEED]);
    if (said !== 1) p.push('the purchase left ' + said + ' journal rows for Storage');
    const g = await t.plant(0, CROP, { slot: 1 });
    if (!g || g.ok !== true || await t.sto(SEED) !== 1) p.push('the other hero planting it answered ' + js(g) + ', Storage ' + await t.sto(SEED));
    /* the Farm quest's seeds */
    await db.query("update public.hr_settings set value = '2020-01-01' where key = 'quests_from'");
    await db.query("update public.hr_quests set level = 1 where quest_id = 'farm'");
    const q = await t.as(U, "select public.hr_quest_claim(0, 'farm')", []), pays = await t.num("select sum(qty)::text from public.hr_quest_pays where quest_id = 'farm' and item_id = $1", [SEED]);
    if (!q || q.error || !(pays > 0) || await t.sto(SEED) !== 1 + pays || await bags() !== 0) p.push('the Farm quest answered ' + js(q).slice(0, 120) + ', Storage ' + await t.sto(SEED) + ' (want ' + (1 + pays) + '), seed stacks in bags ' + await bags());
    /* Storage full */
    await db.query(`insert into public.account_bank (user_id, item_id, qty) select $1, i.item_id, 1 from public.hr_items i where i.item_id not like '%\\_seed'
      and not exists (select 1 from public.account_bank x where x.user_id = $1 and x.item_id = i.item_id) order by i.item_id limit greatest(0, public.hr_storage_room_cap($1) - public.hr_storage_room_used($1))`, [U]);
    const had = await t.sto(SEED), f = await buy({ [SEED]: 1, carrot_seed: 4 });
    if (!f || f.ok !== true || await t.sto(SEED) !== had + 1 || await t.sto('carrot_seed') !== 0 || await t.bag('carrot_seed') !== 4) p.push('with Storage full a purchase answered ' + js(f) + ', carrot seeds in the bag ' + await t.bag('carrot_seed'));
    return p;
  },

  async 'FC-GRANTS'(db, t) {
    const p = [];
    const VERBS = ['hr_farm_harvest(integer,integer,uuid)', 'hr_farm_plant(integer,integer,text,uuid)', 'hr_farm_water(integer,integer,uuid)', 'hr_farm_upgrade_plot(integer,uuid,integer)'];
    const INNER = ['hr_farm_tend_plan(uuid,integer,text,bigint)', 'hr_farm_tend_view(uuid,integer)', 'hr_farm_lock(uuid)', 'hr_farm_purse_pay(uuid,integer,bigint)', 'hr_trade_level_of(uuid,text)'];
    const can = (role, f) => t.one('select has_function_privilege($1, $2, \'execute\')', [role, 'public.' + f]);
    for (const f of VERBS) { if (await can('anon', f) !== false) p.push('anon may call ' + f); if (await can('authenticated', f) !== true) p.push('a signed-in player may not call ' + f); }
    for (const f of INNER) for (const r of ['anon', 'authenticated']) if (await can(r, f) !== false) p.push(r + ' may call ' + f);
    for (const tab of ['account_farm_plots', 'account_farm', 'company_trade_xp', 'player_ledger']) for (const r of ['anon', 'authenticated']) {
      const w = await t.one("select has_table_privilege($1, $2, 'insert') or has_table_privilege($1, $2, 'update') or has_table_privilege($1, $2, 'delete')", [r, 'public.' + tab]);
      if (w !== false) p.push(r + ' may write ' + tab);
    }
    const anon = await t.as(U, 'select public.hr_farm_harvest(0, 0, $1::uuid)', [key()], 'anon');
    if (!anon || !anon.thrown) p.push('anon\'s harvest answered ' + js(anon));
    const nobody = await t.as('', 'select public.hr_farm_harvest(0, 0, $1::uuid)', [key()]);
    if (!nobody || (nobody.error !== 'not_signed_in' && !nobody.thrown)) p.push('a press with no account answered ' + js(nobody));
    return p;
  },
};

const H = 'public.hr_farm_harvest(integer,integer,uuid)', SPLIT = 'public.hr_room_split(uuid,integer,jsonb,integer)', LAND = 'public.hr_storage_land(uuid,integer,jsonb,text,text,jsonb)', P = 'public.hr_farm_plant(integer,integer,text,uuid)', W = 'public.hr_farm_water(integer,integer,uuid)';
const UP = 'public.hr_farm_upgrade_plot(integer,uuid,integer)', PLAN = 'public.hr_farm_tend_plan(uuid,integer,text,bigint)', VIEW = 'public.hr_farm_tend_view(uuid,integer)';
const TERMS = 'public.hr_farm_plot_terms()', TEND = 'public.hr_farm_tend(integer,text,bigint,uuid)', REPLANT = 'public.hr_farm_harvest_replant(integer,integer,uuid)';
const heroGate = (u, what = "'farming'") => [`public.hr_trade_level_of(${u}, 'farming')`,
  `public.hr_level_from_xp(coalesce((select s.xp from public.player_skills s where s.user_id = ${u} and s.slot = p_slot and s.skill_id = ${what}), 0))`];
const MUTANTS = [
  ['FC-HARVEST', H, 'the second harvest replaces the company\'s total', 'do update set xp = x.xp + excluded.xp', 'do update set xp = excluded.xp'],
  ['FC-HARVEST', H, 'the second harvest is dropped', 'on conflict (user_id, trade_id) do update set xp = x.xp + excluded.xp', 'on conflict (user_id, trade_id) do nothing'],
  ['FC-HARVEST', H, 'a harvest pays the plant, not the try', '::bigint * v_tries;', '::bigint * 1;'],
  ['FC-HARVEST', H, 'a harvest pays a crop again, not a try', '::bigint * v_tries;', '::bigint * v_qty;'],
  ['FC-TRIES', H, 'a try is one crop', 'v_qty := v_tries * v_per_try;', 'v_qty := v_tries;'],
  /* a try's crops are frozen at the planting (1129-terms-at-start.sql hr_farm_plot_terms), so the rule's own mutants plant there */
  ['FC-TRIES', TERMS, 'a try is read off another trade\'s job', "on r.trade = 'farming' and r.face = c.prod_item", "on r.trade = 'cooking' and r.face = c.prod_item"],
  ['FC-TRIES', H, 'the companion adds a crop, not a try', 'v_qty := v_tries * v_per_try;', 'v_qty := v_base * v_per_try + greatest(0, v_bonus);'],
  ['FC-TRIES', H, 'the journal forgets the tries', "'tries', v_tries, 'per_try', v_per_try,", ''],
  ['FC-TRIES', TERMS, 'a crop no job presses grows a pressed crop\'s try', 'where c.crop_id = new.crop_id), 1);', 'where c.crop_id = new.crop_id), 146);'],
  /* Security part B (1129-terms-at-start.sql): B-1, a plot pays its planting's terms; B-2, no crop or seed takes the bag past its cap */
  ['FC-TERMS', H, 'THE HARVEST PRICES A TRY BY THE CATALOGUE AT THE HARVEST (B-1)', '  v_per_try := v_plot.per_try;',
    "  v_per_try := coalesce((select max(r.out) from public.hr_trade_recipes r where r.trade = 'farming' and r.face = v_crop.prod_item), 1);"],
  ['FC-TERMS', TERMS, 'the planting freezes one crop a try', 'where c.crop_id = new.crop_id), 1);', 'where c.crop_id = new.crop_id), 1) * 0 + 1;'],
  ['FC-TERMS', TERMS, 'a plot\'s terms may be rewritten on its own crop', '  elsif new.per_try is distinct from old.per_try then', '  elsif false then'],
  ['FC-ROOM', SPLIT, 'THE BAG IS NEVER COUNTED (B-2)', 'v_free := greatest(0, coalesce(v_cap, 0) - v_stacks) + coalesce(p_freed, 0);', 'v_free := 1000000;'],
  ['FC-ROOM', SPLIT, 'a bag over its cap loses the space its caller empties', 'v_free := greatest(0, coalesce(v_cap, 0) - v_stacks) + coalesce(p_freed, 0);', 'v_free := greatest(0, coalesce(v_cap, 0) - v_stacks + coalesce(p_freed, 0));'],
  ['FC-ROOM', LAND, 'Storage takes an item the game does not have', "return jsonb_build_object('ok', false, 'error', 'unknown_item'); end if;", 'null; end if;'],
  ['FC-ROOM', TEND, 'the journal forgets where a Tend\'s seeds went', "then jsonb_build_object('to', 'storage')", "then '{}'::jsonb"],
  ['FC-ROOM', REPLANT, 'the journal forgets where a replant\'s seed went', "then jsonb_build_object('to', 'storage')", "then '{}'::jsonb"],
  ['FC-ROOM', SPLIT, 'Storage is never counted', '     > greatest(v_used, public.hr_storage_room_cap(p_user)) then return null; end if;', '     > 1000000 then return null; end if;'],
  ['FC-ROOM', H, 'a crop sent to Storage lands in the bag too', "    perform public.hr_storage_put(v_uid, v_room->'storage');\n  else\n", "    perform public.hr_storage_put(v_uid, v_room->'storage');\n  end if;\n  if true then\n"],
  ['FC-ROOM', H, 'the answer forgets Storage', "jsonb_build_object('stored', v_room->'storage')", "'{}'::jsonb"],
  ['FC-ROOM', TEND, 'the Tend buys seeds that fit nowhere', '    if v_room is null then\n', "    if v_room is null then v_room := jsonb_build_object('bag', '{}'::jsonb, 'storage', '{}'::jsonb); end if;\n    if false then\n"],
  ['FC-ROOM', REPLANT, 'the replant buys a seed that fits nowhere', '      if v_rep is null and v_room is null then', "      if v_room is null then v_room := jsonb_build_object('bag', '{}'::jsonb, 'storage', '{}'::jsonb); end if;\n      if false then"],
  ['FC-HARVEST', H, 'the bag\'s stack is replaced', 'do update set qty = inv.qty + excluded.qty', 'do update set qty = excluded.qty'],
  ['FC-HARVEST', H, 'a harvest pays the hero\'s own Farming too', "  -- the company's XP row last", "  insert into public.player_skills as s (user_id, slot, skill_id, xp) values (v_uid, p_slot, 'farming', v_xp) on conflict (user_id, slot, skill_id) do update set xp = s.xp + excluded.xp;\n  -- the company's XP row last"],
  ['FC-HARVEST', H, 'the item budget is not spent', "            v_qty, null, jsonb_build_object('crop'", "            0, null, jsonb_build_object('crop'"],
  ['FC-ONCE', H, 'the plot is not emptied', "  else\n    delete from public.account_farm_plots where user_id = v_uid and plot_idx = p_plot_idx;\n  end if;\n\n  -- THE LIFETIME", "  else\n    null;\n  end if;\n\n  -- THE LIFETIME"],
  ['FC-ONCE', H, 'the receipt is not kept', "values (v_uid, p_idem, p_slot, 'farm_harvest', v_cached, now())", "values (v_uid, gen_random_uuid(), p_slot, 'farm_harvest', v_cached, now())"],
  ['FC-ONCE', H, 'the key is never looked up', "select public.hr_intent_replay(v_uid, p_slot, p_idem, 'farm_harvest') into v_cached;", 'v_cached := null;'],
  ['FC-ONCE', H, 'an unripe crop is harvested', 'if v_grown_h < v_crop.base_hours then', 'if false then'],
  ['FC-ONCE', H, 'the vine keeps its old planting', "set planted_at = now(), waterings = '{}', regrow_count = v_new_count", "set waterings = '{}', regrow_count = v_new_count"],
  ['FC-ONCE', H, 'the vine never withers', 'if v_crop.regrow_limit > 0 and v_new_count > v_crop.regrow_limit then', 'if false then'],
  ['FC-ONCE', H, 'an extra plot stays', 'if v_extra then\n    delete from public.account_farm_plots where user_id = v_uid and plot_idx = p_plot_idx;', 'if v_extra then\n    null;'],
  ['FC-ONCE', W, 'the watering never looks its key up', "select public.hr_intent_replay(v_uid, p_slot, p_idem, 'farm_water') into v_cached;", 'v_cached := null;'],
  ['FC-PLANT', P, 'a seed is the bag\'s only', 'jsonb_build_object(v_crop.seed_item, 1), true);', 'jsonb_build_object(v_crop.seed_item, 1), false);'],
  ['FC-PLANT', P, 'a planting takes no seed', 'v_take := public.hr_materials_take(v_uid, p_slot, jsonb_build_object(v_crop.seed_item, 1), true);', "v_take := '{\"ok\": true, \"from\": {\"storage\": {\"turnip_seed\": 1}}}'::jsonb;"],
  ['FC-PLANT', P, 'a planting pays XP', 'c_plant_xp  constant int := 0;', 'c_plant_xp  constant int := 84;'],
  ['FC-PLANT', P, 'the receipt is not kept', "values (v_uid, p_idem, p_slot, 'farm_plant', v_cached, now())", "values (v_uid, gen_random_uuid(), p_slot, 'farm_plant', v_cached, now())"],
  ['FC-PLANT', P, 'the field has no size', 'if p_plot_idx >= v_plot_cap then', 'if false then'],
  ['FC-WATER', W, 'a watering replaces the history', 'set waterings = array_append(waterings, now())', 'set waterings = array[now()]'],
  ['FC-WATER', W, 'a crop is watered again at once', 'if v_last is not null and v_last + make_interval(secs => c_window_secs) > now() then', 'if false then'],
  ['FC-WATER', W, 'a watering pays XP', 'v_water_xp := 0;', 'v_water_xp := 8;'],
  ['FC-WATER', W, 'a watering pays the company', '  update public.account_farm_plots\n    set waterings', "  insert into public.company_trade_xp as x (user_id, trade_id, xp) values (v_uid, 'farming', 8) on conflict (user_id, trade_id) do update set xp = x.xp + 8;\n  update public.account_farm_plots\n    set waterings"],
  ['FC-WATER', W, 'the receipt is not kept', "values (v_uid, p_idem, p_slot, 'farm_water', v_cached, now())", "values (v_uid, gen_random_uuid(), p_slot, 'farm_water', v_cached, now())"],
  ['FC-WATER', W, 'waterings have no cap', '>= c_max_waterings then', '>= 1000 then'],
  ['FC-GATE', P, 'the plant gates on the hero\'s dead row', ...heroGate('v_uid')],
  ['FC-GATE', UP, 'the plot upgrade gates on the hero\'s dead row', ...heroGate('v_uid')],
  ['FC-GATE', PLAN, 'the tend plan gates on the hero\'s dead row', ...heroGate('p_user')],
  ['FC-GATE', VIEW, 'the tend bill gates on the hero\'s dead row', ...heroGate('p_user')],
  ['FC-GATE', P, 'the plant has no Level gate', 'if v_farm_lv < v_crop.req_lv then', 'if false then'],
  ['FC-GATE', UP, 'the plot upgrade has no Level gate', 'if v_farmlv < coalesce(v_reqlv, 1) then', 'if false then'],
  ['FC-JOURNAL', H, 'a journal row of 0 XP', "'trade', 'farming', 'trade_xp', v_xp", "'trade', 'farming', 'trade_xp', 0"],
  ['FC-JOURNAL', H, 'a journal row under the wrong trade', "'trade', 'farming', 'trade_xp', v_xp", "'trade', 'cooking', 'trade_xp', v_xp"],
  ['FC-JOURNAL', H, 'the store is paid more than the journal says', "values (v_uid, 'farming', v_xp)", "values (v_uid, 'farming', v_xp + 1)"],
  ['FC-JOURNAL', H, 'the row carries no trade XP', "'trade', 'farming', 'trade_xp', v_xp,", ''],
  ['FC-JOURNAL', H, 'the row stamps the hero\'s XP budget', "            v_qty, null, jsonb_build_object('crop'", "            v_qty, v_xp, jsonb_build_object('crop'"],
  ['FC-FUSE', H, 'the fuse never fires', 'if v_day_xp + v_xp > c_day_trade_xp then', 'if false then'],
  ['FC-FUSE', H, 'the fuse is a hero\'s, not the account\'s', 'where l.user_id = v_uid and l.kind', 'where l.user_id = v_uid and l.slot = p_slot and l.kind'],
  ['FC-FUSE', H, 'the fuse is for life, not a day', " and l.at >= public.hr_utc_day_start(now());", ';'],
  ['FC-FUSE', H, 'the fuse fires at its own limit', 'if v_day_xp + v_xp > c_day_trade_xp then', 'if v_day_xp + v_xp >= c_day_trade_xp then'],
  ['FC-FUSE', H, 'the fuse sums every account', 'where l.user_id = v_uid and l.kind', 'where l.kind'],
  ['FC-FUSE', H, 'the fuse counts this harvest only', 'if v_day_xp + v_xp > c_day_trade_xp then', 'if v_xp > c_day_trade_xp then'],
  ['FC-FUSE', H, 'the fuse is set under the honest most', 'c_day_trade_xp constant bigint := 1000000;', 'c_day_trade_xp constant bigint := 300000;'],
  ['FC-FUSE', H, 'the fuse is set out of reach', 'c_day_trade_xp constant bigint := 1000000;', 'c_day_trade_xp constant bigint := 9000000000;'],
  ['FC-FUSE', H, 'a refused harvest has already paid the crop', 'if v_day_xp + v_xp > c_day_trade_xp then', "insert into public.player_inventory as inv (user_id, slot, item_id, qty) values (v_uid, p_slot, v_crop.prod_item, 1) on conflict (user_id, slot, item_id) do update set qty = inv.qty + 1;\n  if v_day_xp + v_xp > c_day_trade_xp then"],
  ['FC-SEED', SPLIT, 'A BOUGHT SEED STAYS WITH ITS BUYER', 'where t.value::bigint > 0 and public.hr_is_seed(t.key));', 'where false);'],
  ['FC-SEED', SPLIT, 'food bought beside a seed goes to Storage too', 'where t.value::bigint > 0 and public.hr_is_seed(t.key));', 'where t.value::bigint > 0);'],
  ['FC-SEED', SPLIT, 'a new seed goes past Storage\'s room', 'where not s.item = any (v_new[v_free + 1 : ]));', ');'],
  ['FC-SEED', 'public.hr_create_character__as(integer,text)', 'the first seeds stay with the first hero', "where l.kit = 'account' and public.hr_is_seed(l.item_id)", 'where false'],
  ['FC-SEED', 'public.hr_quest_claim(integer,text)', 'the quest\'s seeds stay with one hero', 'and not (public.hr_is_seed(v_g.item_id)', 'and not (false'],
  ['FC-GRANTS', null, 'anon may harvest', 'grant execute on function public.hr_farm_harvest(integer, integer, uuid) to anon', 'revoke execute on function public.hr_farm_harvest(integer, integer, uuid) from anon'],
  ['FC-GRANTS', null, 'a client may read any account\'s plan', 'grant execute on function public.hr_farm_tend_plan(uuid, integer, text, bigint) to authenticated', 'revoke execute on function public.hr_farm_tend_plan(uuid, integer, text, bigint) from authenticated'],
  ['FC-GRANTS', null, 'a client may write the company\'s trades', 'grant update on public.company_trade_xp to authenticated', 'revoke update on public.company_trade_xp from authenticated'],
];

async function play(db, name) {
  const t = toolkit(db);
  await db.query('begin');
  try {
    for (const [u, slots] of [[U, [0, 1]], [V, [0]]]) {
      await db.query('insert into auth.users (id) values ($1) on conflict (id) do nothing', [u]);
      await db.query("insert into public.hr_access_allowlist (user_id, note) values ($1, 'farm-company') on conflict (user_id) do nothing", [u]);
      for (const s of slots) {
        const c = await t.as(u, 'select public.hr_create_character($1)', [s]);
        if (!c || c.ok !== true) throw Object.assign(new Error('hr_create_character refused: ' + js(c)), { harness: true });
      }
    }
    return await ARMS[name](db, t);
  } catch (e) { if (e.harness) throw e; return ['threw: ' + String(e.message).split('\n')[0].slice(0, 300)]; }
  finally { await db.query('rollback'); }
}

async function main() {
  let db;
  try { ({ db } = await bootReplay()); } catch (e) { console.error('farm-company: HARNESS ' + String(e.message).split('\n')[0]); process.exit(2); }
  try {
    const oi = process.argv.indexOf('--only');
    const only = oi > 0 ? process.argv[oi + 1].split(',') : null;
    if (!process.argv.includes('--mutate')) {
      let red = 0;
      for (const name of Object.keys(ARMS)) {
        if (only && !only.includes(name)) continue;
        const p = await play(db, name); red += p.length ? 1 : 0; console.log((p.length ? '✗ ' : '✓ ') + name + (p.length ? ': ' + p.join(' | ') : ''));
      }
      console.log('farm-company: ' + (red ? red + ' arm(s) RED' : 'green'));
      process.exit(red ? 1 : 0);
    }
    let bad = 0;
    const green = new Map();
    for (const [arm, fn, name, find, repl] of MUTANTS) {
      if (only && !only.includes(arm)) continue;
      /* the control: the arm is green before its mutants, so a red is the mutant's */
      if (!green.has(arm)) { const c = await play(db, arm); green.set(arm, c.length === 0); if (c.length) console.log('✗ ' + arm + ' is red with no mutant: ' + c[0]); }
      if (!green.get(arm)) { bad++; continue; }
      let v;
      if (fn) {
        const def = String((await db.query('select pg_get_functiondef($1::regprocedure) d', [fn])).rows[0].d).replace(/\r/g, '');
        if (def.split(find).length !== 2) { bad++; console.log('✗ anchor not found once (' + (def.split(find).length - 1) + '): ' + arm + ': ' + name); continue; }
        await db.exec(def.replace(find, () => repl));
        v = await caseVerdict(() => play(db, arm), arm);
        await db.exec(def);
      } else { await db.exec(find); v = await caseVerdict(() => play(db, arm), arm); await db.exec(repl); }
      /* a throw is HARNESS, never a catch (tests/_mutant-verdict.mjs) */
      const miss = caseMiss(name, arm, v);
      bad += miss ? 1 : 0;
      console.log(miss ? '✗ ' + miss : '  caught  ' + arm + ': ' + name + ' (' + v.why.slice(0, 110) + ')');
    }
    console.log('farm-company --mutate: ' + (bad ? bad + ' failure(s)' : 'all ' + MUTANTS.length + ' caught'));
    process.exit(bad ? 1 : 0);
  } catch (e) { console.error('farm-company: HARNESS ' + String(e.stack || e.message).slice(0, 400)); process.exit(2); }
}
if (isMain(import.meta.url)) await main();
