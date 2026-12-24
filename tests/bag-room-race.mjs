#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/bag-room-race.mjs — WHAT A FULL BAG SENDS TO STORAGE, ON REAL BACKENDS (supabase/migrations/2342-farm-to-storage.sql and
//   2344-market-to-storage.sql, docs/design/redesign/13-security-list.md S-343, and 2346, S-344).
//
//   HR_PG_PORT=<free port> HR_PG_DATA=<scratch dir> node tests/bag-room-race.mjs [--mutate] [--only=BR1,BR2]
//
// PostgreSQL 17, real connections, each press its own transaction as PostgREST sends it. The rules are played on one backend by
// tests/farm-company.mjs FC-ROOM, tests/market-v2.mjs M31 and tests/tower-chest.mjs TCH-FORGED. Every hero here has a full bag. A GATE
// connection holds the lock the presses meet until pg_stat_activity shows them parked, so the order is the one named, every run.
//   BR1 LAST    one hero harvests while another buys on the Market, one space left in Storage: both wait for Storage, one lands, the other is refused
//               bag_and_storage_full with its crop on the plot or its gold unspent, and Storage is never over its room
//   BR2 TWICE   two presses on one ripe plot under two keys: the crop is in Storage once
//   BR3 CROSS   a harvest that replants a bought seed holds Storage and waits for the purse while another hero's buy waits for Storage: no deadlock, both land
//   BR5 SHOP    two heroes' Shop purchases, one space left in Storage (2346-shop-to-storage.sql, S-344): one lands, the other is refused with its gold unspent
//   BR6 PURSE   a purchase holds Storage and waits for the purse while another hero's waits for Storage: no deadlock, both land
//   BR7 HUNT    two heroes' hunts send loot home, one space left in Storage (2580-hunt-loot-to-storage.sql, S-345): neither waits, one lands, the other's
//               stays in its bag until a later settle finds room, and Storage is never over its room
// mutant-anchors: supabase/migrations/2342-farm-to-storage.sql supabase/migrations/2344-market-to-storage.sql supabase/migrations/2346-shop-to-storage.sql supabase/migrations/2580-hunt-loot-to-storage.sql
// ci-step: pg17 | Full bags and Storage - two heroes at once for its last space (PostgreSQL 17)
// ci-run: node tests/bag-room-race.mjs
// ci-run: node tools/mutant-gate.mjs node tests/bag-room-race.mjs --mutate
// Never touches production: tools/pg-replay.mjs's scratch cluster. Exit: 0 green (--mutate: every mutant caught) · 1 red · 2 harness.
// ════════════════════════════════════════════════════════════════════════
import { bootPg, attachPg } from '../tools/pg-replay.mjs';
import { answerVerdict, caseMiss } from './_mutant-verdict.mjs';

const MUTATE = process.argv.includes('--mutate');
const ONLY = (process.argv.find((a) => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
const HOME = 'public.hr_hunt_loot_home(uuid,integer,uuid)', SPLIT = 'public.hr_room_split(uuid,integer,jsonb,integer)', BUY = 'public.hr_market_buy(uuid,integer,bigint,uuid,uuid,bigint,bigint,text)';
const CROP = 'turnip', SEED = 'turnip_seed', KEY = "hashtextextended('hr:depot:' || $1::text, 0)";
const js = JSON.stringify, idem = () => crypto.randomUUID();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const harness = (m) => Object.assign(new Error(m), { harness: true });
let serial = 0;

const MUTANTS = {
  split_unkeyed: { race: 'BR1', why: 'a harvest counts Storage\'s room without its key',
    edits: [[SPLIT, "  perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || p_user::text, 0));\n", '']] },
  shop_unkeyed: { race: 'BR5', why: 'a purchase counts Storage\'s room without its key',
    edits: [[SPLIT, "  perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || p_user::text, 0));\n", '']] },
  hunt_unkeyed: { race: 'BR7', why: 'a hunt counts Storage\'s room without its key',
    edits: [[HOME, "if not pg_try_advisory_xact_lock(hashtextextended('hr:depot:' || p_user::text, 0)) then return null; end if;", '']] },
  buy_unkeyed: { race: 'BR1', why: 'a buy sent to Storage counts its room without its key', edits: [[BUY, "  if v_to = 'storage' then\n    perform pg_advisory_xact_lock(", "  if p_deliver = 'storage' then\n    perform pg_advisory_xact_lock("]] },
  crop_paid_twice: { race: 'BR2', why: 'the plot is read before the farm is held, and the account\'s press counter lets two through', edits: [
    ['public.hr_rpc_gate(text)', '  perform public.hr_access_check();\n', '  return true;\n'],
    ['public.hr_farm_lock(uuid)', 'select pg_advisory_xact_lock(', 'select null::void where null = (']] },
  replant_xp_first: { race: 'BR4', why: 'a replant waits for Storage with the company\'s XP row in hand',
    edits: [['public.hr_farm_harvest_replant(integer,integer,uuid)', "  perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || v_uid::text, 0));\n", '']] },
};

async function world(plant) {
  const { db, name } = await bootPg({ template: process.env.HR_PG_TEMPLATE || undefined, log: (s) => console.log(s) });
  await db.exec('update public.hr_market_config set enabled = true, min_level = 1, min_skill_level = 1');
  for (const [fn, find, repl] of plant ? plant.edits : []) {
    const body = String((await db.query('select pg_get_functiondef($1::regprocedure) d', [fn])).rows[0].d).replace(/\r/g, '');
    if (body.split(find).length !== 2) throw harness('mutant anchor not found once in ' + fn + ': ' + find.slice(0, 80));
    await db.exec(body.replace(find, () => repl));
  }
  const conns = [];
  const open = async () => { const c = await attachPg(name); c.pid = (await c.query('select pg_backend_pid() as p')).rows[0].p; conns.push(c); return c; };
  const w = { db, gate: await open(), watch: await open(), P1: await open(), P2: await open() };
  w.close = async () => { for (const c of conns) await c.close().catch(() => {}); await db.close().catch(() => {}); };
  return w;
}

const one = async (c, sql, p) => Object.values((await c.query(sql, p)).rows[0] || {})[0];
/* a press as the server runs it: the farm's verbs as the player, the Market's as the engine */
async function press(c, uid, role, sql, params) {
  await c.exec('begin');
  try {
    await c.query("select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claims', $2, true)", [uid, js({ sub: uid, role: 'authenticated' })]);
    await c.exec('set local role ' + role);
    const r = await one(c, sql, params);
    await c.exec('commit');
    return { ok: r.ok, error: r.error || null, stored: r.stored || null, deliver: (r.bought || {}).deliver || null, replant: r.replant ? r.replant.ok : null };
  } catch (e) { await c.exec('rollback').catch(() => {}); return { threw: String(e.message).slice(0, 160) }; }
}
const harvest = (c, a, slot, plot, fn = 'hr_farm_harvest') => press(c, a.u, 'authenticated', `select public.${fn}($1, $2, $3::uuid) r`, [slot, plot, idem()]);
const buy = async (w, c, a, slot) => press(c, a.u, 'hr_engine', "select public.hr_market_buy($1::uuid, $2, $3::bigint, $4::uuid, $5::uuid, 1, 100, 'bag') r",
  [a.u, slot, await one(w.db, 'select version::text from public.player_state where user_id = $1 and slot = $2', [a.u, slot]), idem(), a.listing]);

/* the Shop's own delta (hr-accrue/shop-buy.js buyDelta), as the engine sends it */
const shop = async (w, c, a, slot, item) => press(c, a.u, 'hr_engine', 'select public.hr_apply($1::uuid, $2, $3::bigint, $4::uuid, $5::text::jsonb) r',
  [a.u, slot, await one(w.db, 'select version::text from public.player_state where user_id = $1 and slot = $2', [a.u, slot]), idem(),
    js({ gold: -100, items: { [item]: 1 }, journal: { kind: 'shop', intent: 'shop_buy:race:1', meta: { offer: 'race', qty: 1, unit_gold: 100 } } })]);

/* two heroes with full bags, ripe turnips on plot 0, `free` spaces in Storage, 1,000 gold, and another account's listing at 100 gold each */
async function account(w, free) {
  const n = String(++serial).padStart(5, '0'), u = '000000c2-0000-4000-a000-0000234' + n, s = '000000c3-0000-4000-a000-0000234' + n, db = w.db;
  await db.query('insert into auth.users (id) values ($1), ($2)', [u, s]);
  await db.query('insert into public.player_state (user_id, slot, bank_cap) values ($1, 0, 1), ($1, 1, 1), ($2, 0, 10)', [u, s]);
  await db.query("insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, 0, 'bronze_bar', 1), ($1, 1, 'bronze_bar', 1)", [u]);
  await db.query('insert into public.account_wallet (user_id, gold) values ($1, 1000), ($2, 0) on conflict (user_id) do update set gold = excluded.gold', [u, s]);
  await db.query("insert into public.account_farm_plots (user_id, plot_idx, crop_id, planted_at, planted_by) values ($1, 0, $2, now() - interval '60 days', 0)", [u, CROP]);
  const item = await one(db, "select m.item_id from public.hr_market_items m where m.item_id not in ('bronze_bar', $1, $2) and not exists (select 1 from public.hr_chest_keys k where k.item_id = m.item_id) order by m.item_id limit 1", [CROP, SEED]);
  const listing = idem();
  await db.query("insert into public.market_listings (id, user_id, slot, source, item_id, qty, qty_listed, ask_each, fee, expires_at) values ($1, $2, 0, 'storage', $3, 5, 5, 100, 1, now() + interval '1 day')", [listing, s, item]);
  await db.query(`insert into public.account_bank (user_id, item_id, qty) select $1, i.item_id, 1 from public.hr_items i where i.item_id <> all ($2) order by i.item_id
    limit public.hr_storage_room_cap($1) - $3::int`, [u, [CROP, SEED, item], free]);
  return { u, item, listing };
}
const has = async (w, a) => ({ crop: Number(await one(w.db, 'select coalesce(sum(qty), 0)::text from public.account_bank where user_id = $1 and item_id = $2', [a.u, CROP])),
  goods: Number(await one(w.db, 'select coalesce(sum(qty), 0)::text from public.account_bank where user_id = $1 and item_id = $2', [a.u, a.item])),
  bags: Number(await one(w.db, 'select count(*)::text from public.player_inventory where user_id = $1', [a.u])), gold: Number(await one(w.db, 'select public.hr_purse_of($1)::text', [a.u])),
  plots: Number(await one(w.db, 'select count(*)::text from public.account_farm_plots where user_id = $1', [a.u])),
  over: Number(await one(w.db, 'select (public.hr_storage_room_used($1) - public.hr_storage_room_cap($1))::text', [a.u])) });
/* until this press is parked on a lock (true), or it answered first (false) */
async function parked(w, c, promise, ms = 10000) {
  let done = false;
  promise.then(() => { done = true; });
  for (const until = Date.now() + ms; Date.now() < until; await sleep(20)) {
    if (done) return false;
    if ((await one(w.watch, 'select wait_event_type from pg_stat_activity where pid = $1', [c.pid])) === 'Lock') return true;
  }
  throw harness('a press neither parked nor answered');
}

const RACES = {
  BR1: async (w) => {
    const out = [];
    for (const first of ['harvest', 'buy']) {
      const a = await account(w, 1);
      await w.gate.exec('begin');
      await w.gate.query(`select pg_advisory_xact_lock(${KEY})`, [a.u]);
      const go = { harvest: () => harvest(w.P1, a, 0, 0), buy: () => buy(w, w.P2, a, 1) }, conn = { harvest: w.P1, buy: w.P2 };
      const p = {}, waited = {};
      for (const k of [first, first === 'buy' ? 'harvest' : 'buy']) { p[k] = go[k](); waited[k] = await parked(w, conn[k], p[k]); }
      await w.gate.exec('rollback');
      const h = await p.harvest, b = await p.buy, got = await has(w, a), won = [h.ok, b.ok].filter(Boolean).length, lost = h.ok ? b : h;
      if (!waited.harvest || !waited.buy) out.push(`BR1 (${first} first) a press did not wait for Storage: ${js(waited)}`);
      if (won !== 1 || lost.error !== 'bag_and_storage_full' || got.over > 0 || got.bags !== 2 || (h.ok ? !(got.crop > 0 && got.goods === 0 && got.gold === 1000) : !(got.crop === 0 && got.plots === 1 && got.goods === 1 && got.gold === 900 && b.deliver === 'storage'))) {
        out.push(`BR1 (${first} first) the harvest answered ${js(h)}, the buy ${js(b)}, the account has ${js(got)}`); }
    }
    return out;
  },
  BR2: async (w) => {
    const a = await account(w, 2);
    await w.gate.exec('begin');
    await w.gate.query(`select pg_advisory_xact_lock(${KEY})`, [a.u]);
    const p1 = harvest(w.P1, a, 0, 0); await parked(w, w.P1, p1);
    const p2 = harvest(w.P2, a, 1, 0); await parked(w, w.P2, p2);
    await w.gate.exec('rollback');
    const r = await Promise.all([p1, p2]), got = await has(w, a), paid = r.filter((x) => x.ok);
    return paid.length === 1 && got.crop === (paid[0].stored || {})[CROP] ? [] : [`BR2 two presses on one plot answered ${js(r)}, Storage holds ${got.crop}`];
  },
  BR3: async (w) => {
    const a = await account(w, 3);
    await w.gate.exec('begin');
    await w.gate.query('select public.hr_purse_lock($1)', [a.u]);
    const p1 = harvest(w.P1, a, 0, 0, 'hr_farm_harvest_replant'), waited = await parked(w, w.P1, p1);
    const p2 = buy(w, w.P2, a, 1); await parked(w, w.P2, p2);
    await w.gate.exec('rollback');
    const h = await p1, b = await p2, got = await has(w, a);
    return waited && h.ok && h.replant && b.ok && b.deliver === 'storage' && got.crop > 0 && got.goods === 1 && got.plots === 1 && got.bags === 2 ? [] : [`BR3 the harvest answered ${js(h)}, the buy ${js(b)}, the account has ${js(got)}`];
  },
  /* a farming job's close holds Storage, then writes the company's Farming XP: a replant waiting for Storage must not hold that row (Postgres would
     end one press). The crop goes in the bag here, so the harvest itself never asks for Storage: only the seed does. */
  BR4: async (w) => {
    const a = await account(w, 2), xp = "insert into public.company_trade_xp as x (user_id, trade_id, xp) values ($1, 'farming', 1) on conflict (user_id, trade_id) do update set xp = x.xp + 1";
    await w.db.query(xp, [a.u]);
    await w.db.query('update public.player_state set bank_cap = 2 where user_id = $1 and slot = 0', [a.u]);
    await w.gate.exec('begin');
    await w.gate.query(`select pg_advisory_xact_lock(${KEY})`, [a.u]);
    const p1 = harvest(w.P1, a, 0, 0, 'hr_farm_harvest_replant'), waited = await parked(w, w.P1, p1);
    const job = await w.gate.query(xp, [a.u]).then(() => w.gate.exec('commit')).then(() => 'paid', async (e) => { await w.gate.exec('rollback'); return String(e.message).slice(0, 80); });
    const h = await p1;
    return waited && job === 'paid' && h.ok && h.replant ? [] : [`BR4 the job was ${js(job)}, the replant answered ${js(h)}`];
  },
  BR5: async (w) => {
    const a = await account(w, 1);
    await w.gate.exec('begin');
    await w.gate.query(`select pg_advisory_xact_lock(${KEY})`, [a.u]);
    const p1 = shop(w, w.P1, a, 0, CROP), w1 = await parked(w, w.P1, p1), p2 = shop(w, w.P2, a, 1, a.item), w2 = await parked(w, w.P2, p2);
    await w.gate.exec('rollback');
    const r = await Promise.all([p1, p2]), got = await has(w, a), lost = r.find((x) => !x.ok) || {};
    return w1 && w2 && r.filter((x) => x.ok && x.stored).length === 1 && lost.error === 'bag_and_storage_full' && got.over <= 0 && got.crop + got.goods === 1 && got.gold === 900 && got.bags === 2 ? []
      : [`BR5 two purchases (waited ${w1}, ${w2}) answered ${js(r)}, the account has ${js(got)}`];
  },
  BR6: async (w) => {
    const a = await account(w, 2);
    await w.gate.exec('begin');
    await w.gate.query('select public.hr_purse_lock($1)', [a.u]);
    const p1 = shop(w, w.P1, a, 0, CROP), w1 = await parked(w, w.P1, p1), p2 = shop(w, w.P2, a, 1, a.item); await parked(w, w.P2, p2);
    await w.gate.exec('rollback');
    const r = await Promise.all([p1, p2]), got = await has(w, a);
    return w1 && r.every((x) => x.ok && x.stored) && got.crop === 1 && got.goods === 1 && got.gold === 800 ? [] : [`BR6 two purchases answered ${js(r)}, the account has ${js(got)}`];
  },
  BR7: async (w) => {
    const a = await account(w, 1), ids = [idem(), idem()], loot = [CROP, a.item], home = (c, slot) => one(c, 'select public.hr_hunt_loot_home($1::uuid, $2, $3::uuid) r', [a.u, slot, ids[slot]]);
    for (const slot of [0, 1]) {
      const inst = idem();
      await w.db.query("insert into public.hunt_instances (id, hunt_id, kind, settled_to, next_swing_at) values ($1, 'mill_cellar', 'solo', now(), now())", [inst]);
      await w.db.query("insert into public.hunt_sessions (id, user_id, slot, hunt_id, instance_id, entered_at, hunt_from, settled_to, next_swing_at) values ($1, $2, $3, 'mill_cellar', $4, now(), now(), now(), now())", [ids[slot], a.u, slot, inst]);
      await w.db.query('insert into public.hunt_session_tally (session_id, user_id, slot, loot) values ($1, $2, $3, $4::text::jsonb) on conflict (session_id) do update set loot = excluded.loot', [ids[slot], a.u, slot, js({ [loot[slot]]: 2 })]);
      await w.db.query('insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, $2, $3, 2)', [a.u, slot, loot[slot]]);
    }
    await w.P1.exec('begin');
    const first = await home(w.P1, 0), p2 = home(w.P2, 1), waited = await parked(w, w.P2, p2), second = await p2;
    await w.P1.exec('commit');
    const full = await home(w.P2, 1), then = await has(w, a);
    await w.db.query('delete from public.account_bank where user_id = $1 and item_id = (select min(item_id) from public.account_bank where user_id = $1 and item_id <> $2)', [a.u, CROP]);
    const late = await home(w.P2, 1), got = await has(w, a);
    return !waited && first && !second && !full && then.over <= 0 && then.crop === 2 && then.goods === 0 && then.bags === 3 && late && got.over <= 0 && got.crop === 2 && got.goods === 2 && got.bags === 2 ? []
      : [`BR7 two hunts (waited ${waited}) sent ${js([first, second, full, late])}, the account had ${js(then)} and has ${js(got)}`];
  },
};

async function main() {
  const cases = MUTATE ? Object.entries(MUTANTS) : [[null, null]];
  let bad = 0;
  for (const [id, m] of cases) {
    if (m && ONLY.length && !ONLY.includes(m.race) && !ONLY.includes(id)) continue;
    const w = await world(m);
    try {
      for (const race of m ? [m.race] : Object.keys(RACES).filter((r) => !ONLY.length || ONLY.includes(r))) {
        const red = await RACES[race](w);
        if (!m) { if (red.length) { bad++; red.forEach((x) => console.error('✗ ' + x)); } else console.log('✓ ' + race); }
        else {
          const miss = caseMiss(id + ': ' + m.why, race, answerVerdict(red, race));
          if (miss) { bad++; console.error('✗ ' + miss); } else console.log(`✓ ${race} goes red on ${id}: ${m.why}\n    ${red[0].slice(0, 200)}`);
        }
      }
    } finally { await w.close(); }
  }
  console.log(bad ? `bag-room-race: ${bad} red` : `bag-room-race: ${MUTATE ? 'every planted fault was caught' : 'all races green'}`);
  process.exit(bad ? 1 : 0);
}
main().catch((e) => { console.error((e && e.harness ? 'HARNESS: ' : '') + (e && e.stack || e)); process.exit(2); });
