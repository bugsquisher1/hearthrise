#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/storage-first.mjs — STORAGE FIRST, THEN THE STORE: EVERY START TAKES THE HUNT'S WORTH OF THE BAR'S OWN FOOD AND DRINK FROM STORAGE
//   (lane/qa15-server, 2026-12-04; QA pass 15 item 1: 20,878 pressed Turnip Juice sat in Storage while the hunt bought 4,387 Thin Turnip
//   Juice; supabase/migrations/1127-storage-first.sql).
//
//   SF1-RULE   the hunt's worth (hr_hunt_draw_target) on the replayed chain: a hero with no hunt on record takes the item's kit hour (the
//              server's hr_trade_recipes.out is src/core/trades.js setGoods) a stamina hour; one whose last hunt drank 300 an hour from the
//              store takes 300 an hour of its own juice; one that drank nothing takes none; a line dry a quarter in is measured over that
//              quarter; the consumable lane caps it; a store row is never drawn
//   SF1-DOORS  ★ the doors on a hero made by the real verb, juice and food only in Storage: the client's Enter (hr_hunt_enter, its packFor
//              bag) carries exactly the hunt's worth and Storage gives exactly that, one bank_withdraw row a line; a refused start moves
//              nothing; Hunt again (hr_hunt_restart) draws again; the Carry on card's storage lines are what the press withdraws and the
//              hunt carries
//   SF1-SHARE  four heroes, one Storage of two and a half heroes' worth, one Carry on press: each takes its worth in slot order from what
//              the heroes before it left, the card and the press agree, Storage ends at 0 and never below
//   SF1-KEY    the door only TRIES the account's Storage key, never waits for it (a party start holds its seats' play locks before the door
//              and Carry on takes the key before them: a wait could deadlock the two; PGlite is one backend, so the live body is read)
//   SF1-BOTH   BOTH PATHS, the real settle (play-ground.mjs run): the hunt bag the Enter door packed, played by a lone Level 3 Mage on its
//              untouched bar at the Mill Cellar, the hunt viewed (10 s windows) and closed (10 min windows): it drinks its own juice, buys
//              no Thin Turnip Juice, and the two paths agree. CONTROL: the bag the door packed before 1127 (no juice) buys the store's
//
//   node tests/storage-first.mjs            the guard
//   node tests/storage-first.mjs --mutate   planted SQL bodies and readings must each turn their own arm red
// ci-step: db-replay-8 | Storage first - every start takes the hunt's worth of the bar's own food and drink from Storage, both paths
// ci-run: node tests/storage-first.mjs
// ci-run: node tools/mutant-gate.mjs node tests/storage-first.mjs --mutate
// mutant-anchors: none — every mutant is a live SQL body on a booted replay or a planted reading, never a file
// Exit: 0 green · 1 a red arm or a missed mutant · 2 a harness problem.
// ════════════════════════════════════════════════════════════════════════
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMain } from './_is-main.mjs';
import { bootReplay, closeReplays } from './schema-replay.mjs';
import { loadPlay } from './hunt-core/fixtures/play-ground.mjs';
import { setGoods } from '../src/core/trades.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const A = '00000000-0000-4000-8000-0000011270a1';
const B = '00000000-0000-4000-8000-0000011270b1';
const HUNT = 'mill_cellar';
const KIT = setGoods('drink', 'turnip_juice');
const harness = (m) => Object.assign(new Error(m), { harness: true });

/* One query's first column. */
const one = async (db, q, v = []) => Object.values((await db.query(q, v)).rows[0] || {})[0];

/* A probe account with `n` heroes made by the real verb, signed in, idle, in a transaction the caller rolls back. */
async function account(db, uid, n) {
  await db.query('insert into auth.users (id) values ($1) on conflict do nothing', [uid]);
  await db.query(`insert into public.hr_access_allowlist (user_id, note) values ($1, 'storage-first') on conflict do nothing`, [uid]);
  await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [uid]);
  await db.query('update public.hr_hunt_config set enabled = true where id');
  for (let s = 0; s < n; s++) {
    const r = await one(db, 'select public.hr_create_character($1)', [s]);
    if (!r || (r.ok !== true && r.created !== true)) throw harness('hr_create_character refused: ' + JSON.stringify(r));
  }
  await db.query(`update public.player_state set active_kind = 'idle', active_id = null where user_id = $1`, [uid]);
}
const store = (db, uid, rows) => db.query(`insert into public.account_bank (user_id, item_id, qty, updated_at)
  select $1, k, v::bigint, now() from jsonb_each_text($2::jsonb) x(k, v) where v::bigint > 0
  on conflict (user_id, item_id) do update set qty = excluded.qty`, [uid, JSON.stringify(rows)]);
const storageOf = async (db, uid) => (await one(db, 'select coalesce(jsonb_object_agg(item_id, qty), \'{}\') from public.account_bank where user_id = $1', [uid])) || {};
const huntBagOf = async (db, uid, slot) => (await one(db, `select coalesce(jsonb_object_agg(b.item_id, b.qty_loaded), '{}') from public.hunt_bag b
  join public.hunt_sessions h on h.id = b.session_id where h.user_id = $1 and h.slot = $2 and h.ended_at is null`, [uid, slot])) || {};
const target = (db, uid, slot, item, ms) => one(db, 'select public.hr_hunt_draw_target($1, $2, $3, $4)::int', [uid, slot, item, ms]);
const free = (db, uid) => db.query('delete from public.hr_rate_counters where user_id = $1', [uid]);
const closeAll = async (db, uid) => {
  await db.query(`select public.hr_hunt_close(h.id, 'stamina', now(), true) from public.hunt_sessions h where h.user_id = $1 and h.ended_at is null`, [uid]);
  await db.query(`update public.hunt_sessions set entered_at = entered_at - interval '1 hour' where user_id = $1 and ended_at is not null`, [uid]);
};

/** THE READINGS, all on one replay in one rolled-back transaction. */
export async function readings(db) {
  const out = { rule: {}, doors: {}, share: {} };
  out.door = String(await one(db, `select replace(pg_get_functiondef('public.hr_hunt_enter_for(uuid,integer,text,jsonb,integer,integer)'::regprocedure), chr(13), '')`));
  await db.exec('begin');
  try {
    await account(db, A, 2);
    const ms = Number(await one(db, 'select public.hr_stamina_of($1, 0, now())', [A]));
    /* SF1-RULE */
    const r = out.rule;
    r.ms = ms;
    r.kitHour = await target(db, A, 0, 'turnip_juice', 3600000);
    r.kitDay = await target(db, A, 0, 'turnip_juice', ms);
    r.store = await target(db, A, 0, 'thin_turnip_juice', 3600000);
    r.items = await one(db, `select public.hr_hunt_draw_items($1::jsonb)`, [JSON.stringify([
      { id: 'a', action: { type: 'consume', id: 'salted_shrimp' }, conditions: [] }, { id: 'b', action: { type: 'consume', id: 'cooked_shrimp' }, conditions: [] },
      { id: 'c', action: { type: 'consume', id: 'cooked_trout' }, conditions: [] }, { id: 'd', enabled: false, action: { type: 'consume', id: 'carrot_juice' }, conditions: [] },
      null, { id: 'e', action: { type: 'consume', id: 'turnip_juice' }, conditions: [] }])]);
    await free(db, A);
    const e1 = await one(db, `select public.hr_hunt_enter(1, $1, '[]'::jsonb, 0, null, gen_random_uuid())`, [HUNT]);
    if (!e1 || e1.ok !== true) throw harness('hero 1 enter refused: ' + JSON.stringify(e1));
    const s1 = await one(db, 'select id from public.hunt_sessions where user_id = $1 and slot = 1 and ended_at is null', [A]);
    await closeAll(db, A);
    await db.query(`update public.hunt_session_tally set paid_ms = 3600000, supplies = '{"cooked_shrimp": 40}', bought = '{"thin_turnip_juice": 300}' where session_id = $1`, [s1]);
    r.store300 = await target(db, A, 1, 'turnip_juice', 7200000);
    r.store300food = await target(db, A, 1, 'cooked_shrimp', 3600000);
    /* a hero that drank 3,000 an hour wants more in ten hours than the lane lets any hunt spend */
    await db.query(`update public.hunt_session_tally set bought = '{"thin_turnip_juice": 3000}' where session_id = $1`, [s1]);
    r.lane = await target(db, A, 1, 'turnip_juice', 36000000);
    r.laneMs = Number(await one(db, `select ms from public.hr_hunt_lanes where lane = 'consumable' and active`));
    await db.query(`update public.hunt_session_tally set bought = '{}' where session_id = $1`, [s1]);
    r.none = await target(db, A, 1, 'turnip_juice', 3600000);
    await db.query(`update public.hunt_session_tally set supplies = '{"turnip_juice": 50}' where session_id = $1`, [s1]);
    await db.query(`insert into public.hunt_session_events (session_id, user_id, slot, type, at, data)
      select $1, $2, 1, 'slot_dry', hunt_from + interval '15 minutes', '{"item": "turnip_juice"}' from public.hunt_sessions where id = $1`, [s1, A]);
    r.dry = await target(db, A, 1, 'turnip_juice', 3600000);
    await db.query('delete from public.hunt_sessions where user_id = $1 and slot = 1', [A]);

    /* SF1-DOORS: the client's Enter, juice and food only in Storage */
    const d = out.doors;
    await store(db, A, { turnip_juice: 20878, cooked_shrimp: 500 });
    d.held = await one(db, `select coalesce(jsonb_object_agg(item_id, qty), '{}') from public.player_inventory where user_id = $1 and slot = 0
      and item_id in ('turnip_juice', 'cooked_shrimp')`, [A]);
    d.want = { turnip_juice: await target(db, A, 0, 'turnip_juice', ms), cooked_shrimp: await target(db, A, 0, 'cooked_shrimp', ms) };
    await free(db, A);
    d.enter = await one(db, `select public.hr_hunt_enter(0, $1, public.hr_hunt_saved_bag($2, 0), 0, null, gen_random_uuid())`, [HUNT, A]);
    d.bag = await huntBagOf(db, A, 0);
    d.storage = await storageOf(db, A);
    d.ledger = (await db.query(`select item_id, qty from public.player_ledger where user_id = $1 and slot = 0 and intent = 'bank_withdraw' order by item_id`, [A])).rows
      .map((x) => [x.item_id, Number(x.qty)]);
    /* a refused start (hours out of range) moves nothing */
    await closeAll(db, A);
    const before = await storageOf(db, A);
    await free(db, A);
    d.refused = await one(db, `select public.hr_hunt_enter(1, $1, '[]'::jsonb, 0, 999, gen_random_uuid())`, [HUNT]);
    d.refusedMoved = JSON.stringify(await storageOf(db, A)) !== JSON.stringify(before);
    /* Hunt again: the bag came home whole; Storage tops it up again only past what it holds now */
    await db.query(`delete from public.player_inventory where user_id = $1 and item_id in ('turnip_juice', 'cooked_shrimp')`, [A]);
    await store(db, A, { turnip_juice: 20878, cooked_shrimp: 500 });
    const last = await one(db, 'select id from public.hunt_sessions where user_id = $1 and slot = 0 order by entered_at desc, id limit 1', [A]);
    await free(db, A);
    d.again = await one(db, 'select public.hr_hunt_restart(0, $1, gen_random_uuid())', [last]);
    d.againBag = await huntBagOf(db, A, 0);
    /* Carry on: the card's lines are the press's and the hunt's */
    await closeAll(db, A);
    await db.query(`delete from public.player_inventory where user_id = $1 and item_id in ('turnip_juice', 'cooked_shrimp')`, [A]);
    await db.query('delete from public.account_bank where user_id = $1', [A]);
    await store(db, A, { turnip_juice: d.want.turnip_juice + 7 });
    await db.query(`insert into public.hero_plans (user_id, slot, hunt_id, updated_at) values ($1, 1, $2, now())
      on conflict (user_id, slot) do update set hunt_id = excluded.hunt_id, updated_at = excluded.updated_at`, [A, HUNT]);
    d.plan = await one(db, 'select public.hr_carry_on_plan_of($1, array[0, 1])', [A]);
    await free(db, A);
    d.press = await one(db, 'select public.hr_carry_on(array[0, 1], $1, gen_random_uuid()) - \'envelopes\'', [Number(d.plan.gold)]);
    d.pressBags = [await huntBagOf(db, A, 0), await huntBagOf(db, A, 1)];
    d.pressStorage = await storageOf(db, A);
  } finally { await db.exec('rollback'); }

  /* SF1-SHARE: four heroes, one Storage, one press */
  await db.exec('begin');
  try {
    await account(db, B, 4);
    const ms = Number(await one(db, 'select public.hr_stamina_of($1, 0, now())', [B]));
    const w = await target(db, B, 0, 'turnip_juice', ms);
    const s = out.share;
    s.worth = w;
    s.stock = Math.floor(w * 2.5);
    await store(db, B, { turnip_juice: s.stock });
    for (let slot = 0; slot < 4; slot++) {
      await db.query(`insert into public.hero_plans (user_id, slot, hunt_id, updated_at) values ($1, $2, $3, now())
        on conflict (user_id, slot) do update set hunt_id = excluded.hunt_id, updated_at = excluded.updated_at`, [B, slot, HUNT]);
    }
    s.plan = await one(db, 'select public.hr_carry_on_plan_of($1, null)', [B]);
    await free(db, B);
    s.press = await one(db, 'select public.hr_carry_on(null, $1, gen_random_uuid()) - \'envelopes\'', [Number(s.plan.gold)]);
    s.bags = [];
    for (let slot = 0; slot < 4; slot++) s.bags.push(await huntBagOf(db, B, slot));
    s.storage = await storageOf(db, B);
  } finally { await db.exec('rollback'); }
  return out;
}

const juiceOf = (lines) => ((lines || []).find((l) => l && l.item === 'turnip_juice') || { qty: 0 }).qty;

export function ruleRed(r) {
  const out = [];
  if (KIT < 2) out.push(`SF1-RULE CONTROL: the drink kit reads ${KIT}`);
  if (r.kitHour !== KIT) out.push(`SF1-RULE a hero with no hunt on record takes ${r.kitHour} Turnip Juice an hour, the kit (setGoods) is ${KIT}`);
  if (r.kitDay !== Math.ceil((KIT * r.ms) / 3600000)) out.push(`SF1-RULE a hero with no hunt takes ${r.kitDay} for its ${r.ms} ms of stamina, want ${Math.ceil((KIT * r.ms) / 3600000)}`);
  if (r.store !== 0) out.push(`SF1-RULE a store row is drawn: ${r.store}`);
  if (JSON.stringify(r.items) !== JSON.stringify(['cooked_shrimp', 'turnip_juice'])) out.push('SF1-RULE the bar\'s own lines read ' + JSON.stringify(r.items));
  if (r.store300 !== 600) out.push(`SF1-RULE a hero whose last hunt bought 300 Thin Turnip Juice an hour takes ${r.store300} of its own for two hours, want 600`);
  if (r.store300food !== 40) out.push(`SF1-RULE ...and ${r.store300food} food for an hour after eating 40 an hour, want 40`);
  const lane = Math.floor(36000000 / r.laneMs) + 1;
  if (!(lane < 30000) || r.lane !== lane) out.push(`SF1-RULE ten hours at 3,000 an hour take ${r.lane}, want the lane's ${lane}`);
  if (r.none !== 0) out.push(`SF1-RULE a hero that drank nothing last hunt takes ${r.none} juice`);
  if (r.dry !== 200) out.push(`SF1-RULE a line dry a quarter in (50 drunk) takes ${r.dry} an hour, want 200`);
  return out;
}

export function doorsRed(d) {
  const out = [];
  const want = (id) => Math.min(id === 'turnip_juice' ? 20878 : 500, Math.max(0, d.want[id] - ((d.held || {})[id] || 0)));
  if (!d.enter || d.enter.ok !== true) return ['SF1-DOORS harness: the Enter was refused ' + JSON.stringify(d.enter)];
  if (!(want('turnip_juice') > 0)) out.push('SF1-DOORS CONTROL: the hunt\'s worth of juice is ' + want('turnip_juice'));
  for (const id of ['turnip_juice', 'cooked_shrimp']) {
    const carried = ((d.held || {})[id] || 0) + want(id);
    if ((d.bag[id] || 0) !== carried) out.push(`SF1-DOORS Enter: the hunt carries ${d.bag[id] || 0} ${id}, want ${carried} (the bag's ${(d.held || {})[id] || 0} + Storage's ${want(id)})`);
    if ((d.storage[id] || 0) !== (id === 'turnip_juice' ? 20878 : 500) - want(id)) out.push(`SF1-DOORS Enter: Storage keeps ${d.storage[id] || 0} ${id}`);
  }
  const led = JSON.stringify(d.ledger), wantLed = JSON.stringify(['cooked_shrimp', 'turnip_juice'].filter((id) => want(id) > 0).map((id) => [id, want(id)]));
  if (led !== wantLed) out.push(`SF1-DOORS Enter: the journal reads ${led}, want one bank_withdraw a line ${wantLed}`);
  if (!d.refused || d.refused.ok === true || d.refusedMoved) out.push('SF1-DOORS a refused start answered ' + JSON.stringify(d.refused) + (d.refusedMoved ? ' and moved Storage' : ''));
  if (!d.again || d.again.ok !== true || (d.againBag.turnip_juice || 0) !== d.want.turnip_juice) {
    out.push(`SF1-DOORS Hunt again carries ${JSON.stringify(d.againBag)} (answered ${JSON.stringify(d.again && d.again.error)}), want ${d.want.turnip_juice} juice`);
  }
  const card = (d.plan && d.plan.heroes) || [];
  if (juiceOf(card[0] && card[0].storage) !== d.want.turnip_juice || juiceOf(card[1] && card[1].storage) !== 7) {
    out.push('SF1-DOORS the Carry on card reads ' + JSON.stringify(card.map((h) => h.storage)));
  }
  const press = (d.press && d.press.heroes) || [];
  if (!d.press || d.press.ok !== true || d.press.went !== 2 || [0, 1].some((i) => JSON.stringify(press[i] && press[i].storage) !== JSON.stringify(card[i] && card[i].storage))) {
    out.push('SF1-DOORS the press took ' + JSON.stringify(press.map((h) => h.storage || h.why)) + ', the card said ' + JSON.stringify(card.map((h) => h.storage)));
  }
  if (JSON.stringify(d.pressBags.map((b) => b.turnip_juice || 0)) !== JSON.stringify([d.want.turnip_juice, 7]) || Object.keys(d.pressStorage).length) {
    out.push('SF1-DOORS the press\'s hunts carry ' + JSON.stringify(d.pressBags) + ', Storage holds ' + JSON.stringify(d.pressStorage));
  }
  return out;
}

/** SF1-KEY: the door only TRIES the account's Storage key. A party start holds its seats' play locks before the door and hr_carry_on takes
    the key before them, so a door that waited for the key could deadlock the two (PGlite is one backend: the wait cannot be played here,
    so the body is read). */
export function keyRed(door) {
  const tried = (door.match(/pg_try_advisory_xact_lock\(hashtextextended\('hr:depot:'/g) || []).length;
  const waited = (door.match(/(?<!try_)pg_advisory_xact_lock\(hashtextextended\('hr:depot:'/g) || []).length;
  return tried === 1 && waited === 0 ? [] : [`SF1-KEY the door tries the Storage key ${tried} time(s) and waits for it ${waited} time(s), want tried once and never waited`];
}

export function shareRed(s) {
  const out = [];
  const want = [s.worth, s.worth, s.stock - 2 * s.worth, 0];
  const card = (s.plan && s.plan.heroes) || [];
  const press = (s.press && s.press.heroes) || [];
  if (!(s.worth > 0)) out.push('SF1-SHARE CONTROL: a hero\'s worth is ' + s.worth);
  if (JSON.stringify(card.map((h) => juiceOf(h.storage))) !== JSON.stringify(want)) out.push(`SF1-SHARE the card shares ${JSON.stringify(card.map((h) => juiceOf(h.storage)))}, want ${JSON.stringify(want)}`);
  if (!s.press || s.press.ok !== true || s.press.went !== 4 || JSON.stringify(press.map((h) => juiceOf(h.storage))) !== JSON.stringify(want)) {
    out.push('SF1-SHARE the press took ' + JSON.stringify(press.map((h) => juiceOf(h.storage) || h.why)));
  }
  if (JSON.stringify(s.bags.map((b) => b.turnip_juice || 0)) !== JSON.stringify(want) || Object.keys(s.storage).length) {
    out.push('SF1-SHARE the hunts carry ' + JSON.stringify(s.bags.map((b) => b.turnip_juice || 0)) + ', Storage holds ' + JSON.stringify(s.storage));
  }
  return out;
}

/** SF1-BOTH's reading: what a lone Level 3 Mage on its untouched bar drank from its hunt bag and bought, in 20 minutes, by path. */
export async function playBoth(bag) {
  const { run } = await loadPlay(ROOT);
  const play = (b, windowMs) => {
    const uses = {}, buys = {};
    const add = (to, from) => { for (const [id, n] of Object.entries(from || {})) if (/juice/.test(id)) to[id] = (to[id] || 0) + n; };
    run(HUNT, 3, ['mage'], { spanMs: 20 * 60000, windowMs, secret: '42', bar: () => [], bag: () => JSON.parse(JSON.stringify(b)), holdLevel: true,
      onWindow: (w) => { for (const m of w.members || []) { add(uses, m.hunt && m.hunt.uses); add(buys, m.hunt && m.hunt.buys); } } });
    return { uses, buys };
  };
  const hunt = Object.fromEntries(Object.entries(bag).map(([id, n]) => [id, { loaded: n }]));
  const old = Object.fromEntries(Object.entries(hunt).filter(([id]) => id !== 'turnip_juice'));
  return { viewed: play(hunt, 10000), closed: play(hunt, 600000), control: play(old, 600000) };
}
export function bothRed(p) {
  const out = [];
  for (const k of ['viewed', 'closed']) {
    if (!(p[k].uses.turnip_juice > 0)) out.push(`SF1-BOTH the hunt ${k}: the juice Storage gave was never drunk (${JSON.stringify(p[k])})`);
    if (p[k].buys.thin_turnip_juice) out.push(`SF1-BOTH the hunt ${k}: it bought ${p[k].buys.thin_turnip_juice} Thin Turnip Juice with Storage's juice in its bag`);
  }
  if (JSON.stringify(p.viewed) !== JSON.stringify(p.closed)) out.push(`SF1-BOTH the paths part: viewed ${JSON.stringify(p.viewed)}, closed ${JSON.stringify(p.closed)}`);
  if (!(p.control.buys.thin_turnip_juice > 0) || p.control.uses.turnip_juice) out.push('SF1-BOTH CONTROL: the old door\'s bag (no juice) drank ' + JSON.stringify(p.control));
  return out;
}

const sqlSwap = async (db, sig, from, to) => {
  const def = Object.values((await db.query('select replace(pg_get_functiondef($1::regprocedure), chr(13), \'\')', [sig])).rows[0])[0];
  if (def.split(from).length !== 2) throw harness(`mutant anchor held ${def.split(from).length - 1} times in ${sig}`);
  await db.exec(def.replace(from, to));
  return () => db.exec(def);
};

async function guard() {
  const { db } = await bootReplay({});
  const x = await readings(db);
  const red = [...ruleRed(x.rule), ...doorsRed(x.doors), ...shareRed(x.share), ...keyRed(x.door), ...bothRed(await playBoth(x.doors.bag))];
  for (const r of red) console.error('✗ ' + r);
  if (!red.length) {
    console.log(`✓ storage first: SF1-RULE (kit ${KIT} an hour, measured, dry, lane), SF1-DOORS (Enter carried ${x.doors.bag.turnip_juice} juice + `
      + `${x.doors.bag.cooked_shrimp} food, refused, Hunt again, Carry on), SF1-SHARE (${x.share.stock} juice for four: ${x.share.worth} each in turn), SF1-KEY, SF1-BOTH (viewed and closed)`);
  }
  return red.length ? 1 : 0;
}

async function mutate() {
  const { db } = await bootReplay({});
  const misses = [];
  const want = (name, red, arm) => { const ok = red.some((r) => r.startsWith(arm)); console.log((ok ? '  ✓ caught: ' : '  ✗ MISSED: ') + name); if (!ok) misses.push(name); };
  const all = (x) => [...ruleRed(x.rule), ...doorsRed(x.doors), ...shareRed(x.share), ...keyRed(x.door)];
  const x0 = await readings(db);
  const clean = all(x0);
  if (clean.length) { console.error('HARNESS: the control is red: ' + clean[0]); return 2; }
  for (const [name, sig, from, to, arm] of [
    ['the door draws nothing (the old door)', 'public.hr_hunt_enter_for(uuid,integer,text,jsonb,integer,integer)',
      '      p_bag := public.hr_hunt_storage_draw(v_uid, p_slot, p_bag, p_hours)->\'bag\';\n', '', 'SF1-DOORS'],
    ['the door draws before the predicate (a refused start moves Storage)', 'public.hr_hunt_enter_for(uuid,integer,text,jsonb,integer,integer)',
      '  v_net := public.hr_play_lock_for(v_uid);\n', '  perform public.hr_hunt_storage_draw(v_uid, p_slot, p_bag, p_hours);\n  v_net := public.hr_play_lock_for(v_uid);\n', 'SF1-DOORS'],
    ['the door waits for the Storage key (a party start and a Carry on could deadlock)', 'public.hr_hunt_enter_for(uuid,integer,text,jsonb,integer,integer)',
      'if pg_try_advisory_xact_lock(hashtextextended(\'hr:depot:\' || v_uid::text, 0)) then',
      'perform pg_advisory_xact_lock(hashtextextended(\'hr:depot:\' || v_uid::text, 0));\n    if true then', 'SF1-KEY'],
    ['a hero with no hunt takes nothing (no kit)', 'public.hr_hunt_draw_target(uuid,integer,text,bigint)', 'where r.face = p_item and k.line = \'meal\'), 0);',
      'where r.face = p_item and k.line = \'meal\' and false), 0);', 'SF1-RULE'],
    ['the store\'s uses are not counted', 'public.hr_hunt_draw_target(uuid,integer,text,bigint)', 'join public.hr_hunt_basic_supplies q on q.basic_id = b.key and q.kind = v_kind',
      'join public.hr_hunt_basic_supplies q on q.basic_id = b.key and q.kind = v_kind and false', 'SF1-RULE'],
    ['a dry line is measured over the whole hunt', 'public.hr_hunt_draw_target(uuid,integer,text,bigint)', 'if v_own * v_den > v_num * v_dms then', 'if false then', 'SF1-RULE'],
    ['no lane cap', 'public.hr_hunt_draw_target(uuid,integer,text,bigint)', 'then p_hours_ms / v_lane + 1 else 0 end', 'then 100000 else 0 end', 'SF1-RULE'],
    ['the draw takes all of Storage', 'public.hr_hunt_storage_draw(uuid,integer,jsonb,integer)',
      'greatest(public.hr_hunt_draw_target(p_uid, p_slot, v_item, v_ms) - coalesce(v_line, 0), 0)', 'v_stored', 'SF1-DOORS'],
    ['the card leaves the bar\'s draw out', 'public.hr_carry_on_plan_of(uuid,integer[])', '      if v_ms > 0 then\n', '      if false then\n', 'SF1-DOORS'],
    ['the card forgets what the heroes before took', 'public.hr_carry_on_plan_of(uuid,integer[])',
      'v_avail := greatest(0, v_stored - coalesce((v_drawn->>v_item)::bigint, 0));', 'v_avail := v_stored;', 'SF1-SHARE'],
  ]) {
    const back = await sqlSwap(db, sig, from, to);
    try { want(name, all(await readings(db)), arm); } finally { await back(); }
  }
  /* SF1-BOTH: the readings planted */
  const p = await playBoth(x0.doors.bag);
  if (bothRed(p).length) { console.error('HARNESS: SF1-BOTH control is red: ' + bothRed(p)[0]); return 2; }
  want('the closed hunt runs the old door\'s bag', bothRed({ ...p, closed: p.control }), 'SF1-BOTH');
  want('the viewed hunt never drinks', bothRed({ ...p, viewed: { uses: {}, buys: p.viewed.buys } }), 'SF1-BOTH');
  want('the control drinks juice it was never given', bothRed({ ...p, control: p.viewed }), 'SF1-BOTH');
  console.log(misses.length ? misses.length + ' MISSED' : 'every mutant caught');
  return misses.length ? 1 : 0;
}

if (isMain(import.meta.url)) {
  let code = 2;
  try { code = await (process.argv.includes('--mutate') ? mutate() : guard()); } catch (e) { console.error('storage-first: HARNESS: ' + (e && e.stack || e)); code = 2; }
  await closeReplays();
  process.exit(code);
}
