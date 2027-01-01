#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/hunt-restock-storage.mjs — A HUNT EATS STORAGE BEFORE THE STORE, ALL HUNT LONG
//   (lane/hunt-restock-storage, 2026-12-06; docs/design/redesign/02-architecture.md 8b lane 7; supabase/migrations/1176-hunt-restock-storage.sql).
//
// THE BUG (the 2026-12-06 blind play): Marlow's first job put 292 Cooked Shrimp in Storage; his next hunt set out with 117 (the bag's 113
// and 4 from Storage, 1127's estimate off an easy last hunt), ate them and bought Salted Shrimp for the rest of an 8-hour hunt while 288 of
// his own sat in Storage. Nothing drew on Storage once a hunt was out, and nothing drew runes, arrows or whetstones at all.
//
//   RS-START  ★ the client's Enter on a hero made by the real verb (the start bar), the blind play's numbers: 113 in the bag, 292 in
//             Storage, a last hunt that ate 4 an hour: the hunt sets out with the fill mark (301, the lone hero's share since 1197) and Storage keeps the rest; then the
//             real settle, the hunt viewed (16 s saves) and closed (2 min windows): it eats its own and buys no Salted Shrimp
//   RS-SETTLE ★ BOTH PATHS, the real settle: a hunt set out with 20 of its own and an empty Storage; at minute 4 a job lands 20 in
//             Storage. The settle at minute 4 tops the line up from Storage on a pending line landing at the seed horizon (32 s past
//             that settle, never sooner); the hunt eats all 40 of its own before its first store food, and carries on at the store once
//             Storage is out; one matched depot_restock pair; the two paths eat and buy the same. CONTROL: with the settle's restock
//             gone, the first store food is bought with 20 of its own in Storage
//   RS-LEAVE  (SEC-S81, the Security review of S-81) BOTH PATHS: a hunt of 20 own shrimp, its line spent and under the low mark; a job
//             lands 200 in Storage and the player presses Leave (the real verb): the saves to its end (one 1 s into the exit window) top up nothing, Storage keeps all
//             200 and gains its own less what it ate (1970: leftovers go to Storage). The unfixed body carried all 200 home to the leaving hero's bag
//   RS-TWO   two heroes of one account, two hunts, one Storage stack: each top-up takes only what Storage holds when it runs (the
//             first to its fill mark, the second the rest; a Withdraw between is honoured; a line whose top-up is on its way is in
//             hand); every unit is counted once, every pair matched
//   RS-RUNES  the bar's own choices, through the real door: a Mage's ticked Carved Fire Rune is carried (never the unticked Chalked one),
//             "Use carried runes" off carries none, a rune above the hero's Magic is never carried, and of two ticked the best it can cast
//   RS-PACE   an ammo line keeps three times its own pace in hand (arrows shot this hunt, a whetstone worn last hunt), never a kind's
//             ceiling; no record at all is the rate the bar's data gives (none given: no marks)
//   RS-AMMO   ★ (the Security review of S-81, row 4) through the real door, 500 in Storage and nothing in the bag: a SWORD wearing Iron
//             Arrows carries none (the unfixed body carried 301); a Coarse Whetstone with no record carries its wear (items.js
//             ammoPerShot a swing for 10 minutes, 7; the unfixed body 301); a bow carries its arrows at one a swing (301), and its shot
//             cast's ammo on top; the free rung (Bronze Arrows, never depleted) one
//   RS-DATA   hr_hunt_ammo_use at the chain's end is src/data's (items.js ammoPerShot, hunt-roles.js shootsItem, ammo.js honeOf), row for row
//   RS-CLOCK  (the Security review of S-81, row 5) a settle that ran 300 ms before its restock lands the top-up at least 300 ms past the
//             seed horizon counted from its start (the clock, not now())
//   RS-YARD   the same low line and full Storage: a hunt tops up (its settle: food; its start: a whetstone), a training yard (which spends no supplies) does not
//   RS-DOOR   a door whose Storage Carry on withdrew itself (its card's lines) is left alone, its own skip and through the real press (ammo)
//   RS-KEY    a settle whose spent lines are all in hand takes no Storage key; one with a line under its low mark takes it, never waiting
//
//   node tests/hunt-restock-storage.mjs            the guard
//   node tests/hunt-restock-storage.mjs --mutate   planted SQL bodies must each turn their own arm red
//   node tests/hunt-restock-storage.mjs --print    the ⟦ammo-use⟧ block src/data makes (hr_hunt_ammo_use's literal)
// ci-step: in-page-9 | Hunt restock from Storage - a hunt eats Storage before the store at the start and every settle, both paths
// ci-run: node tests/hunt-restock-storage.mjs
// ci-run: node tools/mutant-gate.mjs node tests/hunt-restock-storage.mjs --mutate
// mutant-anchors: supabase/migrations/1176-hunt-restock-storage.sql supabase/migrations/1132-storage-share.sql
//   (every mutant patches a live SQL body on a booted replay, never a file, but each anchor is text that file writes into the body: an
//   edit there must re-prove these mutants; the Security review of S-81)
// Exit: 0 green · 1 a red arm or a missed mutant · 2 a harness problem.
// ════════════════════════════════════════════════════════════════════════
import { isMain } from './_is-main.mjs';
import { bootReplay, closeReplays } from './schema-replay.mjs';
import { HARNESS as H } from './hunt-sessions-settle.mjs';
import { ITEMS } from '../src/data/items.js';
import { SUPPLIES } from '../src/data/supplies.js';
import { HUNT_ROLES, shootsItem } from '../src/data/hunt-roles.js';
import { honeOf, ammoPerShot } from '../src/core/ammo.js';
import { startShots } from '../src/core/hunt/start-shots.js';

const U = H.UIDS[0];
const B = '00000000-0000-4000-8000-000000117502';
const HUNT = 'millrace_sewer';
const MIN = 60000;
/* A steady half hour on the fixture ground: ghouls in every pocket; a Level 24 hero eats one to three Cooked Shrimp a minute and lives on both paths. */
const T0 = Date.UTC(2026, 11, 1, 12, 0, 0);
const ghouls = () => {
  const g = H.mixedRow();
  return { ...g, pockets: g.pockets.map((p) => ({ ...p, spawns: p.spawns.map((s) => ({ ...s, monster: 'ghoul' })) })) };
};
const harness = (m) => Object.assign(new Error(m), { harness: true });
const one = async (db, q, v = []) => Object.values((await db.query(q, v)).rows[0] || {})[0];
const pinNow = (db) => (ms) => db.query(`select set_config('hr.test_now', $1, true)`, [new Date(ms).toISOString()]);
const idem = () => crypto.randomUUID();
/* equal as values: jsonb hands keys back in its own order (shorter first), so objects compare on sorted keys (the settle harness's canon) */
const sameJson = (a, b) => H.canon(a) === H.canon(b);

/* the account's Storage, a hero's bag line, the session's pending lines, its own uses, and its store food bought (every heal row: the
   start bar's store slot buys the food of the hero's Level, 1120-start-food.sql) */
async function readOf(db, uid, sid, item = 'cooked_shrimp') {
  return one(db, `select jsonb_build_object(
      'storage', coalesce((select qty from public.account_bank where user_id = $1 and item_id = $3), 0),
      'left', coalesce((select qty_left from public.hunt_bag where session_id = $2 and item_id = $3), 0),
      'pending', coalesce((select sum(qty) from public.hunt_bag_pending where session_id = $2 and item_id = $3), 0),
      'own', coalesce((select (supplies->>$3)::bigint from public.hunt_session_tally where session_id = $2), 0),
      'store', coalesce((select sum((x.value #>> '{}')::bigint) from public.hunt_session_tally t, jsonb_each(t.bought) x
                          join public.hr_hunt_basic_supplies q on q.basic_id = x.key and q.kind = 'heal' where t.session_id = $2), 0),
      'ended', (select end_reason from public.hunt_sessions where id = $2))`, [uid, sid, item]);
}
const pairsOf = async (db, uid) => (await db.query(`select item_id, qty::bigint as qty, meta, session_id, at from public.player_ledger
  where user_id = $1 and intent = 'depot_restock' order by id`, [uid])).rows;

/* A last hunt of this hero that spent `perHour` (a number: Cooked Shrimp; an object: item -> uses) of its own in an hour (1127's hunt's
   worth and this file's ammo pace read it): entered, closed, its tally set. */
async function lastHunt(db, uid, slot, perHour) {
  await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [uid]);
  await db.query('delete from public.hr_rate_counters where user_id = $1', [uid]);
  const e = await one(db, `select public.hr_hunt_enter($1, $2, '[]'::jsonb, 0, null, $3::uuid)`, [slot, HUNT, idem()]);
  if (!e || e.ok !== true) throw harness('the last hunt\'s enter: ' + JSON.stringify(e));
  const sid = await one(db, 'select id from public.hunt_sessions where user_id = $1 and slot = $2 and ended_at is null', [uid, slot]);
  await db.query(`select public.hr_hunt_close($1, 'stamina', now(), true)`, [sid]);
  await db.query(`update public.hunt_sessions set entered_at = entered_at - interval '3 hours', hunt_from = hunt_from - interval '3 hours' where id = $1`, [sid]);
  await db.query(`update public.hunt_session_tally set paid_ms = 3600000, supplies = $2::jsonb, bought = '{}'::jsonb where session_id = $1`,
    [sid, JSON.stringify(typeof perHour === 'number' ? { cooked_shrimp: perHour } : perHour)]);
  await db.query(`update public.player_state set active_kind = 'idle', active_id = null where user_id = $1 and slot = $2`, [uid, slot]);
  await db.query('delete from public.hr_rate_counters where user_id = $1', [uid]);
}
const setStock = async (db, uid, slot, bag, storage) => {
  for (const [item, qty] of Object.entries(bag)) {
    await db.query('delete from public.player_inventory where user_id = $1 and slot = $2 and item_id = $3', [uid, slot, item]);
    if (qty > 0) await db.query('insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, $2, $3, $4)', [uid, slot, item, qty]);
  }
  for (const [item, qty] of Object.entries(storage)) {
    await db.query('delete from public.account_bank where user_id = $1 and item_id = $2', [uid, item]);
    if (qty > 0) await db.query('insert into public.account_bank (user_id, item_id, qty, updated_at) values ($1, $2, $3, now())', [uid, item, qty]);
  }
};

/* ── RS-START ─────────────────────────────────────────────────────────────── */
export async function startReading(db, M) {
  const out = {};
  for (const [path, stepMs] of [['viewed', 16000], ['closed', 120000]]) {
    out[path] = await H.inTx(db, async () => {
      await pinNow(db)(T0);
      const h = await H.hunter(db, M, { fromMs: T0, level: 24, row: ghouls, inv: { cooked_shrimp: 113 }, bag: [{ item: 'cooked_shrimp', qty: 113 }],
        gold: 100000, beforeEnter: async () => { await lastHunt(db, U, 0, 4); await setStock(db, U, 0, { cooked_shrimp: 113 }, { cooked_shrimp: 292 }); } });
      const start = await readOf(db, U, h.sid);
      const loaded = Number(await one(db, `select qty_loaded from public.hunt_bag where session_id = $1 and item_id = 'cooked_shrimp'`, [h.sid]));
      const fill = await one(db, `select public.hr_hunt_restock_need($1, 0, null, 'cooked_shrimp', null)`, [U]);
      await H.run(db, M, h.from, H.ticksOf(stepMs, 10 * MIN), { clock: pinNow(db) });
      return { start, loaded, fill, end: await readOf(db, U, h.sid) };
    });
  }
  return out;
}
export function startRed(x) {
  const out = [];
  for (const path of ['viewed', 'closed']) {
    const p = x[path];
    if (!p || !p.fill) { out.push(`RS-START harness: ${path} read ${JSON.stringify(p)}`); continue; }
    if (p.loaded !== p.fill.fill || p.start.storage !== 113 + 292 - p.fill.fill) {
      out.push(`RS-START the hunt set out with ${p.loaded} Cooked Shrimp and Storage kept ${p.start.storage}, want the fill mark ${p.fill.fill} from the bag's 113 and Storage's 292 (Storage keeps ${405 - p.fill.fill})`);
    }
    if (!(p.end.own > 0)) out.push(`RS-START ${path}: the hunt ate none of its own (${JSON.stringify(p.end)})`);
    if (p.end.store) out.push(`RS-START ${path}: it bought ${p.end.store} store food with ${p.end.left} of its own in hand and ${p.end.storage} in Storage`);
  }
  return out;
}

/* ── RS-SETTLE ────────────────────────────────────────────────────────────── */
const DEPOSIT_AT = 4 * MIN;
const DEPOSIT = 20;
const OWN0 = 20;
/* THE READING'S OWN DICE (lane/release-batch-1206): the pinned uuid counter outlives each reading's rolled-back transaction, so the session
   ids, and with them the swings, were whatever RS-START left. With lane/movement-dials's movement rules RS-START's leftover made the closed
   hunt eat all 20 of its own before the minute-4 deposit (a store buy the rule allows: Storage held nothing yet); read alone it ate 11.
   Each path now starts from one counter (the house pattern: CARRY-HORIZON's SEED), so the verdict is the rule's, not the order's. */
const SETTLE_SEED = 1000;
/* (45 min since 2026-12-23, 30 before: with its own Stand Fast the sword and shield had eaten 36 of its 40 by minute 30) */
const SETTLE_MIN = 45;
export async function settleReading(db, M) {
  const play = (stepMs) => H.inTx(db, async () => {
    await db.query(`select setval('public.hr_test_uuid_seq', $1::bigint, false)`, [SETTLE_SEED]);
    const clock = pinNow(db);
    await clock(T0);
    const h = await H.hunter(db, M, { fromMs: T0, level: 24, row: ghouls, inv: { cooked_shrimp: OWN0 }, bag: [{ item: 'cooked_shrimp', qty: OWN0 }], gold: 100000, talentAsks: true });
    const windows = [];
    for (const t of H.ticksOf(stepMs, SETTLE_MIN * MIN)(h.from)) {
      /* a job lands Storage goods between two saves: at minute 4, before the settle that ends there */
      if (t === h.from + DEPOSIT_AT) await setStock(db, U, 0, {}, { cooked_shrimp: DEPOSIT });
      const r = await H.settleTo(db, M, t, { clock });
      if (r.skipped === 'no_hunt') break;
      windows.push({ t: t - h.from, ...(await readOf(db, U, h.sid)) });
    }
    return { windows, pairs: (await pairsOf(db, U)).map((p) => ({ item: p.item_id, qty: Number(p.qty), side: p.meta && p.meta.side,
      session: !!p.session_id, atMs: Date.parse(p.at) - h.from, landsMs: p.meta && p.meta.lands_at ? Date.parse(p.meta.lands_at) - h.from : null })) };
  });
  return { viewed: await play(16000), closed: await play(120000) };
}
export function settleRed(x, tag = 'RS-SETTLE') {
  const out = [];
  for (const path of ['viewed', 'closed']) {
    const p = x[path];
    if (!p || !p.windows || !p.windows.length) { out.push(`${tag} harness: ${path} read nothing`); continue; }
    const last = p.windows[p.windows.length - 1];
    const firstBuy = p.windows.find((w) => w.store > 0);
    if (!firstBuy) { out.push(`${tag} CONTROL ${path}: the hunt never reached the store in ${SETTLE_MIN} minutes (${JSON.stringify(last)}): it ate too little to test`); continue; }
    if (firstBuy.own !== OWN0 + DEPOSIT || firstBuy.storage !== 0 || firstBuy.pending !== 0) {
      out.push(`${tag} ${path}: the first store food was bought at minute ${(firstBuy.t / MIN).toFixed(1)} with ${firstBuy.own} of its own eaten of ${OWN0 + DEPOSIT}, ${firstBuy.storage} in Storage and ${firstBuy.pending} on the way`);
    }
    if (last.own !== OWN0 + DEPOSIT) out.push(`${tag} ${path}: the hunt ate ${last.own} of its own, want all ${OWN0 + DEPOSIT}`);
    const dep = p.pairs.filter((q) => q.side === 'depot'), bag = p.pairs.filter((q) => q.side === 'bag');
    if (dep.length !== 1 || bag.length !== 1 || dep[0].qty !== -DEPOSIT || bag[0].qty !== DEPOSIT || dep[0].session || !bag[0].session || dep[0].item !== 'cooked_shrimp') {
      out.push(`${tag} ${path}: the journal holds ${JSON.stringify(p.pairs)}, want one matched depot_restock pair of ${DEPOSIT} Cooked Shrimp`);
    } else if (dep[0].atMs !== DEPOSIT_AT || !(dep[0].landsMs >= DEPOSIT_AT + 32000)) {
      out.push(`${tag} ${path}: the top-up was made at ${dep[0].atMs} ms and lands at ${dep[0].landsMs} ms, want the minute-4 settle and no sooner than 32 s past it (the seed horizon)`);
    }
    if (p.windows.some((w) => w.storage < 0 || w.left < 0)) out.push(`${tag} ${path}: a count went below zero`);
  }
  /* Each path is held to the RULE, not to the other path's numbers: this fixture's 16 s cut walks other blows than its 2 min cut with no
     Storage at all (measured 2026-12-06 at Level 24: 39 and 30 store food in 30 minutes, the same 64 kills; tests/storage-first.mjs
     SF2-BOTH's note), so equal totals would be a claim about the fixture, not about this file. */
  return out;
}

/* ── RS-LEAVE (SEC-S81, the Security review of S-81) ───────────────────────── */
/* A hunt told to leave closes at its press's horizon, before any top-up decided after the press can land: on the unfixed body a Leave
   with 200 Cooked Shrimp in Storage sent all 200 home to the leaving hero's bag (measured on the replay, 2026-12-06). The hunt sets out
   with 20 of its own and an empty Storage; at the first save past minute 2 a job lands 200 in Storage and the player presses Leave (the
   real verb); the saves run to the end. Both paths. */
const LEAVE_AT = 2 * MIN;
const LEAVE_STOCK = 200;
export async function leaveReading(db, M) {
  const play = (stepMs) => H.inTx(db, async () => {
    const clock = pinNow(db);
    await clock(T0);
    const h = await H.hunter(db, M, { fromMs: T0, level: 24, row: ghouls, inv: { cooked_shrimp: OWN0 }, bag: [{ item: 'cooked_shrimp', qty: OWN0 }], gold: 100000, talentAsks: true });
    let press = null, atPress = null;
    for (const t of H.ticksOf(stepMs, 10 * MIN)(h.from)) {
      const r = await H.settleTo(db, M, t, { clock });
      if (r.skipped === 'no_hunt') break;
      if (!press && t >= h.from + LEAVE_AT) {
        await setStock(db, U, 0, {}, { cooked_shrimp: LEAVE_STOCK });
        await clock(t);
        await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [U]);
        await db.query('delete from public.hr_rate_counters where user_id = $1', [U]);
        press = await one(db, 'select public.hr_hunt_leave(0, $1::uuid)', [idem()]);
        atPress = { ...(await readOf(db, U, h.sid)), loaded: Number(await one(db, `select qty_loaded from public.hunt_bag where session_id = $1 and item_id = 'cooked_shrimp'`, [h.sid])) };
        /* A SAVE INSIDE THE EXIT WINDOW (1191-leave-one-hero.sql: the leave lands 4 to 6 s after the press): the tick takes a pending leave at
           every fire and a viewed confirm saves one at once, so a settle runs 1 s after the press, before the hunt ends; it is the settle a
           top-up while leaving would come from */
        await H.settleTo(db, M, t + 1000, { clock });
      }
    }
    return { press: press && (press.ok === true ? 'ok' : press.error || JSON.stringify(press)), atPress, end: await readOf(db, U, h.sid),
      bag: Number(await one(db, `select coalesce(sum(qty), 0) from public.player_inventory where user_id = $1 and item_id = 'cooked_shrimp'`, [U])),
      low: await one(db, `select public.hr_hunt_restock_need($1, 0, null, 'cooked_shrimp', null)`, [U]), pairs: (await pairsOf(db, U)).length };
  });
  return { viewed: await play(16000), closed: await play(120000) };
}
export function leaveRed(x) {
  const out = [];
  for (const path of ['viewed', 'closed']) {
    const p = x[path];
    if (!p || p.press !== 'ok' || !p.atPress || !p.low) { out.push(`RS-LEAVE harness: ${path} pressed Leave ${p && p.press}, read ${JSON.stringify(p && p.atPress)}`); continue; }
    /* the control: at the press the line was spent from and under its low mark, with Storage holding its item, so an open hunt is topped up */
    if (!(p.atPress.loaded > p.atPress.left && p.atPress.left + p.atPress.pending < p.low.low && p.atPress.storage === LEAVE_STOCK)) {
      out.push(`RS-LEAVE CONTROL ${path}: at the press the line read ${JSON.stringify(p.atPress)} with the low mark ${p.low.low}: nothing to top up, so nothing is tested`);
      continue;
    }
    if (p.end.ended !== 'left') out.push(`RS-LEAVE ${path}: the hunt ended ${p.end.ended}, not left`);
    if (p.pairs || p.end.storage !== LEAVE_STOCK + OWN0 - p.end.own || p.bag) {
      out.push(`RS-LEAVE ${path}: a hunt told to leave was topped up from Storage: ${p.pairs} depot_restock row(s), Storage ${p.end.storage} of ${LEAVE_STOCK} and what came home (${OWN0} less the ${p.end.own} eaten), the bag ${p.bag}`);
    }
  }
  return out;
}

/* ── RS-TWO ───────────────────────────────────────────────────────────────── */
async function account(db, uid, n) {
  await db.query('insert into auth.users (id) values ($1) on conflict do nothing', [uid]);
  await db.query(`insert into public.hr_access_allowlist (user_id, note) values ($1, 'hunt-restock-storage') on conflict do nothing`, [uid]);
  await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [uid]);
  await db.query('update public.hr_hunt_config set enabled = true where id');
  for (let s = 0; s < n; s++) {
    const r = await one(db, 'select public.hr_create_character($1)', [s]);
    if (!r || (r.ok !== true && r.created !== true)) throw harness('hr_create_character refused: ' + JSON.stringify(r));
  }
  await db.query(`update public.player_state set active_kind = 'idle', active_id = null where user_id = $1`, [uid]);
  await db.query('delete from public.account_bank where user_id = $1', [uid]);
}
export async function twoReading(db) {
  return H.inTx(db, async () => {
    await account(db, B, 2);
    const sid = [];
    for (const slot of [0, 1]) {
      await setStock(db, B, slot, { cooked_shrimp: 160 }, {});
      await db.query('delete from public.hr_rate_counters where user_id = $1', [B]);
      const e = await one(db, `select public.hr_hunt_enter($1, $2, '[{"item": "cooked_shrimp", "qty": 160}]'::jsonb, 0, null, $3::uuid)`, [slot, HUNT, idem()]);
      if (!e || e.ok !== true) throw harness('RS-TWO enter ' + slot + ': ' + JSON.stringify(e));
      sid.push(await one(db, 'select id from public.hunt_sessions where user_id = $1 and slot = $2 and ended_at is null', [B, slot]));
    }
    const restock = (s) => one(db, 'select public.hr_hunt_depot_restock($1)', [s]);
    const eat = (s, left) => db.query(`update public.hunt_bag set qty_left = $2 where session_id = $1 and item_id = 'cooked_shrimp'`, [s, left]);
    const steps = [];
    const mark = async (what) => steps.push({ what, storage: Number(await one(db, `select coalesce((select qty from public.account_bank where user_id = $1 and item_id = 'cooked_shrimp'), 0)`, [B])),
      pending: [Number(await one(db, 'select coalesce(sum(qty), 0) from public.hunt_bag_pending where session_id = $1', [sid[0]])),
        Number(await one(db, 'select coalesce(sum(qty), 0) from public.hunt_bag_pending where session_id = $1', [sid[1]]))] });
    /* ROUND 1: both lines eaten to 140 (under the low mark), 200 in Storage: hero 0 settles first */
    await setStock(db, B, 0, {}, { cooked_shrimp: 200 });
    await eat(sid[0], 140); await eat(sid[1], 140);
    steps.push({ n: [await restock(sid[0]), await restock(sid[1])] }); await mark('both under the low mark, 200 in Storage');
    /* ROUND 2: a job lands 90, the player Withdraws 50 between two settles (hr_bank_move, under the same Storage key); hero 1 eats to 100 */
    await setStock(db, B, 0, {}, { cooked_shrimp: 90 });
    await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [B]);
    const w = await one(db, `select public.hr_bank_move(0, 'cooked_shrimp', 50, 'withdraw', $1::uuid)`, [idem()]);
    steps.push({ withdraw: w && w.ok });
    await eat(sid[1], 100);
    steps.push({ n: [await restock(sid[0]), await restock(sid[1])] }); await mark('40 in Storage after the Withdraw');
    const book = await one(db, `select jsonb_build_object(
        'storage', coalesce((select qty from public.account_bank where user_id = $1 and item_id = 'cooked_shrimp'), 0),
        'bags', coalesce((select sum(qty) from public.player_inventory where user_id = $1 and item_id = 'cooked_shrimp'), 0),
        'hunts', coalesce((select sum(b.qty_left) from public.hunt_bag b join public.hunt_sessions h on h.id = b.session_id where h.user_id = $1 and b.item_id = 'cooked_shrimp'), 0),
        'pending', coalesce((select sum(p.qty) from public.hunt_bag_pending p where p.user_id = $1 and p.item_id = 'cooked_shrimp'), 0),
        'depot', coalesce((select sum(qty) from public.player_ledger where user_id = $1 and intent = 'depot_restock' and meta->>'side' = 'depot'), 0),
        'bagside', coalesce((select sum(qty) from public.player_ledger where user_id = $1 and intent = 'depot_restock' and meta->>'side' = 'bag'), 0))`, [B]);
    return { steps, book, low: await one(db, `select public.hr_hunt_restock_need($1, 0, null, 'cooked_shrimp', null)`, [B]) };
  });
}
export function twoRed(x) {
  const out = [];
  const fill = x.low && x.low.fill;
  if (!fill) return ['RS-TWO harness: no marks'];
  const up = fill - 140;
  const [a, b] = [x.steps[0].n, x.steps[1]];
  /* hero 0 first: up to its fill mark from 140 (Storage keeps 200 less that); hero 1 takes what is left, never more */
  if (!sameJson(a, [1, 1]) || !sameJson(b.pending, [up, 200 - up]) || b.storage !== 0) {
    out.push(`RS-TWO the first round: top-ups ${JSON.stringify(a)}, pending ${JSON.stringify(b.pending)}, Storage ${b.storage}; want hero 0 to take ${up} and hero 1 the ${200 - up} left`);
  }
  if (x.steps[2].withdraw !== true) out.push('RS-TWO harness: the Withdraw was refused');
  /* 90 put in, 50 withdrawn: hero 0 (140 + its pending in hand, at its fill mark) wants none; hero 1 (100 + its pending, under the low
     mark) takes the 40 the Withdraw left */
  const c = x.steps[3].n, d = x.steps[4];
  if (!sameJson(c, [0, 1]) || !sameJson(d.pending, [up, 200 - up + 40]) || d.storage !== 0) {
    out.push(`RS-TWO the second round: top-ups ${JSON.stringify(c)}, pending ${JSON.stringify(d.pending)}, Storage ${d.storage}; want hero 0 none (its pending is in hand) and hero 1 the 40 the Withdraw left`);
  }
  /* every unit once: the depot side of the journal is what left Storage, the bag side what reached the hunts, and they match */
  if (Number(x.book.depot) !== -240 || Number(x.book.bagside) !== 240 || Number(x.book.pending) !== 240) {
    out.push(`RS-TWO the book reads ${JSON.stringify(x.book)}: want 240 out of Storage, 240 on the way, every pair matched`);
  }
  return out;
}

/* ── RS-RUNES ─────────────────────────────────────────────────────────────── */
export async function runesReading(db, M) {
  const cases = {
    ticked: { level: 45, own: ['carved_fire_rune'] },
    off: { level: 45, own: [] },
    locked: { level: 20, own: ['carved_fire_rune'] },
    lower: { level: 20, own: ['chalked_fire_rune', 'carved_fire_rune'] },
    best: { level: 45, own: ['chalked_fire_rune', 'carved_fire_rune'] },
  };
  const out = {};
  for (const [name, c] of Object.entries(cases)) {
    out[name] = await H.inTx(db, async () => {
      await account(db, B, 1);
      await db.query(`insert into public.player_skills (user_id, slot, skill_id, xp) values ($1, 0, 'magic', $2)
        on conflict (user_id, slot, skill_id) do update set xp = excluded.xp`, [B, M.XP.skillXpForLevel('magic', c.level)]);
      await db.query(`delete from public.player_equipment where user_id = $1 and slot = 0 and equip_slot in ('weapon', 'offhand', 'ammo')`, [B]);
      await db.query(`insert into public.player_equipment (user_id, slot, equip_slot, item_id) values ($1, 0, 'weapon', 'kindling_wand')`, [B]);
      const slots = [{ id: 'fb', action: { type: 'ability', id: 'fireball', own: c.own, store: 'plain_fire_rune', onEmpty: 'store' }, conditions: [], join: 'and' }];
      await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [B]);
      const put = await one(db, 'select public.hr_action_set_options(0, public.hr_hunt_active_set($1, 0), $2::jsonb, gen_random_uuid())', [B, JSON.stringify({ slots })]);
      await setStock(db, B, 0, {}, { chalked_fire_rune: 500, carved_fire_rune: 500 });
      await db.query('delete from public.hr_rate_counters where user_id = $1', [B]);
      const e = await one(db, `select public.hr_hunt_enter(0, $1, '[]'::jsonb, public.hr_hunt_active_set($2, 0), null, $3::uuid)`, [HUNT, B, idem()]);
      const bag = await one(db, `select coalesce(jsonb_object_agg(b.item_id, b.qty_loaded), '{}') from public.hunt_bag b join public.hunt_sessions h on h.id = b.session_id
        where h.user_id = $1 and h.slot = 0 and h.ended_at is null`, [B]);
      return { put: put && put.ok, enter: e && e.ok, bag, level: Number(await one(db, `select public.hr_skill_level('magic', xp) from public.player_skills where user_id = $1 and slot = 0 and skill_id = 'magic'`, [B])) };
    });
  }
  return out;
}
export function runesRed(x) {
  const out = [];
  for (const [name, r] of Object.entries(x)) if (!r.put || !r.enter) out.push(`RS-RUNES harness: ${name} put ${r.put}, enter ${r.enter}`);
  if (out.length) return out;
  if (x.ticked.level < 39 || x.locked.level >= 39) return [`RS-RUNES harness: Magic ${x.ticked.level} and ${x.locked.level}, want one over 39 and one under`];
  if (!(x.ticked.bag.carved_fire_rune > 0) || x.ticked.bag.chalked_fire_rune) out.push(`RS-RUNES the ticked Carved Fire Rune: the hunt carries ${JSON.stringify(x.ticked.bag)}`);
  if (x.off.bag.carved_fire_rune || x.off.bag.chalked_fire_rune) out.push(`RS-RUNES "Use carried runes" off: the hunt carries ${JSON.stringify(x.off.bag)}`);
  if (x.locked.bag.carved_fire_rune || x.locked.bag.chalked_fire_rune) out.push(`RS-RUNES a rune above the hero's Magic: the hunt carries ${JSON.stringify(x.locked.bag)}`);
  if (!(x.lower.bag.chalked_fire_rune > 0) || x.lower.bag.carved_fire_rune) out.push(`RS-RUNES both ticked at Magic ${x.lower.level}: the hunt carries ${JSON.stringify(x.lower.bag)}, want the Chalked it can cast`);
  if (!(x.best.bag.carved_fire_rune > 0) || x.best.bag.chalked_fire_rune) out.push(`RS-RUNES both ticked at Magic ${x.best.level}: the hunt carries ${JSON.stringify(x.best.bag)}, want the Carved, the best it can cast (abilities.js runeFor)`);
  return out;
}

/* ── RS-PACE ──────────────────────────────────────────────────────────────── */
/* An ammo line's marks follow its own pace: a hunt that shot 30 Iron Arrows in its first 10 minutes keeps 3 x 30 x 5/10 + 1 = 46 in hand
   and tops up to 91 (never the kind's ceiling of 755 and 1,505); a hero whose last hunt wore 2 whetstones an hour keeps 2 (the record
   wins over any rate given); no record at all is the rate the bar's data gives (one a swing, 1,800 an hour: 151 and 301), and with none
   given (the settle's call) no marks at all. */
export async function paceReading(db) {
  return H.inTx(db, async () => {
    await account(db, B, 1);
    await lastHunt(db, B, 0, { coarse_whetstone: 2 });
    await setStock(db, B, 0, { iron_arrows: 100 }, {});
    const e = await one(db, `select public.hr_hunt_enter(0, $1, '[{"item": "iron_arrows", "qty": 100}]'::jsonb, 0, null, $2::uuid)`, [HUNT, idem()]);
    if (!e || e.ok !== true) throw harness('RS-PACE enter: ' + JSON.stringify(e));
    const sid = await one(db, 'select id from public.hunt_sessions where user_id = $1 and slot = 0 and ended_at is null', [B]);
    await db.query(`update public.hunt_bag set qty_left = 70 where session_id = $1 and item_id = 'iron_arrows'`, [sid]);
    await db.query(`update public.hunt_sessions set settled_to = hunt_from + interval '10 minutes' where id = $1`, [sid]);
    return {
      arrows: await one(db, `select public.hr_hunt_restock_need($1, 0, $2, 'iron_arrows', null)`, [B, sid]),
      stone: await one(db, `select public.hr_hunt_restock_need($1, 0, $2, 'coarse_whetstone', 1800)`, [B, sid]),
      none: await one(db, `select public.hr_hunt_restock_need($1, 0, $2, 'steel_arrows', null)`, [B, sid]),
      rate: await one(db, `select public.hr_hunt_restock_need($1, 0, $2, 'steel_arrows', 1800)`, [B, sid]),
    };
  });
}
export function paceRed(x) {
  const out = [];
  if (!sameJson(x.arrows, { low: 46, fill: 91 })) out.push(`RS-PACE 30 Iron Arrows in 10 minutes keep ${JSON.stringify(x.arrows)}, want low 46 and fill 91`);
  if (!sameJson(x.stone, { low: 2, fill: 2 })) out.push(`RS-PACE 2 whetstones an hour keep ${JSON.stringify(x.stone)}, want 2 and 2 (the record, never the rate given)`);
  if (x.none !== null) out.push(`RS-PACE an ammo line with no record and no rate keeps ${JSON.stringify(x.none)}, want no marks`);
  if (!sameJson(x.rate, { low: 151, fill: 301 })) out.push(`RS-PACE an ammo line with no record at 1,800 an hour keeps ${JSON.stringify(x.rate)}, want 151 and 301`);
  return out;
}

/* ── RS-AMMO (the Security review of S-81, row 4) ──────────────────────────── */
/* THE DATA'S OWN NUMBERS: an hour of swings, a fill mark (10 minutes of an hour's rate, plus the one in hand), the engine's wear of a hone */
const HOUR = 3600000;
const fillOf = (perHour) => Math.floor((perHour * 600000 + HOUR - 1) / HOUR) + 1;
const honePerHour = (item, swingMs) => Math.ceil((HOUR / swingMs) * ammoPerShot(ITEMS[item]) - 1e-9);
const AMMO_STOCK = 500;
/* Through the real door, a fresh hero with no record, AMMO_STOCK of its ammo in Storage and none in the bag: what the hunt sets out with. */
export async function ammoReading(db) {
  const swingMs = Number(await one(db, `select public.hr_hunt_limit('swing_interval_ms')`));
  const cast = (await db.query(`select a.cd_ms, a.ammo, l.ms from public.hr_hunt_abilities a join public.hr_hunt_lanes l on l.lane = a.lane
    where a.ability_id = 'precision_shot' and a.active and l.active`)).rows[0] || null;
  const cases = {
    sword: { weapon: 'practice_sword', ammo: 'iron_arrows' },
    stone: { weapon: 'practice_sword', ammo: 'coarse_whetstone' },
    bow: { weapon: 'practice_bow', ammo: 'iron_arrows', bar: ['hunters_mark'] },
    casts: { weapon: 'practice_bow', ammo: 'iron_arrows', bar: ['hunters_mark', 'precision_shot'] },
    free: { weapon: 'practice_bow', ammo: 'bronze_arrows', bar: ['hunters_mark'] },
  };
  const out = { swingMs, cast };
  for (const [name, c] of Object.entries(cases)) {
    out[name] = await H.inTx(db, async () => {
      await account(db, B, 1);
      await db.query(`delete from public.player_equipment where user_id = $1 and slot = 0 and equip_slot in ('weapon', 'shield', 'ammo')`, [B]);
      await db.query(`insert into public.player_equipment (user_id, slot, equip_slot, item_id) values ($1, 0, 'weapon', $2), ($1, 0, 'ammo', $3)`,
        [B, c.weapon, c.ammo]);
      let put = true;
      if (c.bar) {
        const slots = c.bar.map((id) => ({ id: 's_' + id, action: { type: 'ability', id }, conditions: [], join: 'and' }));
        await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [B]);
        const r = await one(db, 'select public.hr_action_set_options(0, public.hr_hunt_active_set($1, 0), $2::jsonb, gen_random_uuid())', [B, JSON.stringify({ slots })]);
        put = !!(r && r.ok);
      }
      await setStock(db, B, 0, { [c.ammo]: 0 }, { [c.ammo]: AMMO_STOCK });
      await db.query('delete from public.hr_rate_counters where user_id = $1', [B]);
      const e = await one(db, `select public.hr_hunt_enter(0, $1, '[]'::jsonb, public.hr_hunt_active_set($2, 0), null, $3::uuid)`, [HUNT, B, idem()]);
      const carried = Number(await one(db, `select coalesce(sum(b.qty_loaded), 0) from public.hunt_bag b join public.hunt_sessions h on h.id = b.session_id
        where h.user_id = $1 and h.slot = 0 and h.ended_at is null and b.item_id = $2`, [B, c.ammo]));
      const storage = Number(await one(db, 'select coalesce((select qty from public.account_bank where user_id = $1 and item_id = $2), 0)', [B, c.ammo]));
      return { put, enter: e && e.ok === true ? true : JSON.stringify(e), carried, storage };
    });
  }
  return out;
}
export function ammoRed(x) {
  const out = [];
  for (const name of ['sword', 'stone', 'bow', 'casts', 'free']) {
    const r = x[name];
    if (!r || r.put !== true || r.enter !== true) out.push(`RS-AMMO harness: ${name} put ${r && r.put}, enter ${r && r.enter}`);
  }
  if (out.length) return out;
  if (!(x.swingMs > 0) || !x.cast) return [`RS-AMMO harness: swing ${x.swingMs}, precision_shot ${JSON.stringify(x.cast)}`];
  const swingsHour = Math.ceil(HOUR / x.swingMs);
  const castsHour = Math.ceil((HOUR * x.cast.ammo) / Math.max(x.cast.cd_ms, x.cast.ms));
  const want = {
    /* a sword looses no shot: its worn arrows stay in Storage (the unfixed body carried 301 to the hero) */
    sword: 0,
    /* the hone's wear a swing for 10 minutes, plus the one in hand (items.js ammoPerShot; the unfixed body carried 301) */
    stone: fillOf(honePerHour('coarse_whetstone', x.swingMs)),
    /* a bow's basic: one a swing; and a shot cast's ammo at its cooldown on top */
    bow: fillOf(swingsHour),
    casts: fillOf(swingsHour + castsHour),
    /* the free rung never depletes: one in hand keeps it loaded */
    free: 1,
  };
  for (const [name, n] of Object.entries(want)) {
    const r = x[name];
    if (r.carried !== n || r.storage !== AMMO_STOCK - n) {
      out.push(`RS-AMMO ${name}: the hunt set out with ${r.carried} and Storage kept ${r.storage} of ${AMMO_STOCK}, want ${n} carried (${AMMO_STOCK - n} kept)`);
    }
  }
  /* the page's and the engine's own count of the same (src/core/hunt/start-shots.js), which Equip Upgrades holds better ammo to */
  const js = [['hunters_mark'], ['hunters_mark', 'precision_shot']].map((bar) => startShots({ discipline: 'ranged', slots: bar.map((id) => ({ action: { type: 'ability', id } })) }));
  if (js[0] !== x.bow.carried || js[1] !== x.casts.carried) out.push(`RS-AMMO start-shots.js packs ${js} shots, and the server ${[x.bow.carried, x.casts.carried]}`);
  if (!(want.stone < 20) || !(want.casts > want.bow)) out.push(`RS-AMMO harness: the data's own numbers read whetstone ${want.stone}, bow ${want.bow}, casts ${want.casts}`);
  return out;
}

/* ── RS-DATA: THE AMMO CATALOGUE AT THE CHAIN'S END IS src/data's ─────────── */
/* SQL cannot import JS, so hr_hunt_ammo_use holds a literal: these rows, made by the engine's own readers of the data. Every own ammo-slot
   supply the swing clock wears (honeOf) or a role's shot looses (shootsItem), with items.js ammoPerShot in millionths. */
export function ammoUseRows() {
  const out = {};
  for (const id of Object.keys(SUPPLIES).sort()) {
    const def = ITEMS[id];
    if (!def || def.slot !== 'ammo') continue;
    const ppm = Math.round(ammoPerShot(def) * 1e6);
    if (honeOf({ ammo: id }, ITEMS)) { out[id] = { by: 'hone', ppm }; continue; }
    const roles = Object.keys(HUNT_ROLES).filter((r) => shootsItem(r, def)).sort();
    if (roles.length) out[id] = { by: 'shot', ppm, roles, ...(def.firedBy ? { arm: def.firedBy } : {}) };
  }
  return out;
}
export const dataReading = (db) => one(db, 'select public.hr_hunt_ammo_use()');
export function dataRed(got) {
  const want = ammoUseRows();
  if (sameJson(got, want)) return [];
  const keys = [...new Set([...Object.keys(want), ...Object.keys(got || {})])].sort();
  const diff = keys.filter((k) => !sameJson((got || {})[k] ?? null, want[k] ?? null)).map((k) => `${k}: server ${JSON.stringify((got || {})[k] ?? null)}, src/data ${JSON.stringify(want[k] ?? null)}`);
  return [`RS-DATA hr_hunt_ammo_use at the chain's end is not src/data's (a forward migration restates it; --print writes the block): ${diff.join('; ')}`];
}

/* ── RS-CLOCK (the Security review of S-81, row 5) ─────────────────────────── */
/* A settle that ran 300 ms before its restock decides (its lock waits, its members) lands the top-up at least 300 ms past the seed horizon
   counted from its start: an answer read meanwhile shows swings past that start. */
const CLOCK_MS = 300;
async function clockReading(db) {
  return H.inTx(db, async () => {
    await account(db, B, 1);
    await setStock(db, B, 0, { cooked_shrimp: 300 }, {});
    const e = await one(db, `select public.hr_hunt_enter(0, $1, '[{"item": "cooked_shrimp", "qty": 300}]'::jsonb, 0, null, $2::uuid)`, [HUNT, idem()]);
    if (!e || e.ok !== true) throw harness('RS-CLOCK enter: ' + JSON.stringify(e));
    const sid = await one(db, 'select id from public.hunt_sessions where user_id = $1 and slot = 0 and ended_at is null', [B]);
    await setStock(db, B, 0, {}, { cooked_shrimp: 500 });
    await db.query(`update public.hunt_bag set qty_left = 100 where session_id = $1 and item_id = 'cooked_shrimp'`, [sid]);
    await db.exec(`create or replace function pg_temp.hr_slow_restock(p uuid, p_ms int) returns jsonb language plpgsql as $f$
      declare v_lever timestamptz; v_n int;
      begin
        select public.hr_hunt_lever_at(s.user_id, s.slot) into v_lever from public.hunt_sessions s where s.id = p;
        perform pg_sleep(p_ms / 1000.0);
        v_n := public.hr_hunt_depot_restock(p);
        return jsonb_build_object('n', v_n, 'lag_ms', (select extract(epoch from (max(b.lands_at) - v_lever)) * 1000
                                                         from public.hunt_bag_pending b where b.session_id = p));
      end $f$`);
    const r = await one(db, 'select pg_temp.hr_slow_restock($1, $2)', [sid, CLOCK_MS]);
    return { n: r && r.n, lagMs: r && r.lag_ms !== null ? Number(r.lag_ms) : null };
  });
}
const clockRed = (x) => (x.n === 1 && x.lagMs >= CLOCK_MS ? []
  : [`RS-CLOCK a settle that ran ${CLOCK_MS} ms before its restock topped up ${x.n} line(s) (want 1) landing ${x.lagMs} ms past the horizon counted from its start (want ${CLOCK_MS} at least)`]);

/* ── THE GUARD ─────────────────────────────────────────────────────────────── */
async function readAll(db, M, { both = true } = {}) {
  return { start: both ? await startReading(db, M) : null, settle: both ? await settleReading(db, M) : null, leave: both ? await leaveReading(db, M) : null,
    two: await twoReading(db), runes: await runesReading(db, M), pace: await paceReading(db), yard: await yardReading(db), door: await doorReading(db),
    key: await keyReading(db), ammo: await ammoReading(db), data: await dataReading(db), clock: await clockReading(db) };
}
const redOf = (x) => [...(x.start ? startRed(x.start) : []), ...(x.settle ? settleRed(x.settle) : []), ...(x.leave ? leaveRed(x.leave) : []),
  ...twoRed(x.two), ...runesRed(x.runes), ...paceRed(x.pace), ...yardRed(x.yard), ...doorRed(x.door), ...keyRed(x.key),
  ...ammoRed(x.ammo), ...dataRed(x.data), ...clockRed(x.clock)];

async function boot() {
  const { db } = await bootReplay({});
  const M = await H.loadEdge(H.ROOT);
  await H.pinDice(db);
  return { db, M };
}

async function guard() {
  const { db, M } = await boot();
  const x = await readAll(db, M);
  const red = redOf(x);
  for (const r of red) console.log('  ✗ ' + r);
  if (!red.length) {
    const s = (p) => { const w = p.windows.find((v) => v.store > 0); return `first store food at minute ${(w.t / MIN).toFixed(1)} after ${w.own} own`; };
    console.log(`✓ hunt restock from Storage: RS-START (set out with ${x.start.viewed.loaded}, Storage kept ${x.start.viewed.start.storage}, no store food both paths), `
      + `RS-SETTLE (viewed ${s(x.settle.viewed)}, closed ${s(x.settle.closed)}, one pair, landed at the horizon), `
      + `RS-LEAVE (a Leave with ${LEAVE_STOCK} in Storage: Storage kept them, both paths), RS-TWO (one stack, two hunts, a Withdraw), `
      + `RS-RUNES (ticked, off, locked, lower, best), RS-PACE (arrows ${x.pace.arrows.low}/${x.pace.arrows.fill}, whetstones ${x.pace.stone.low}/${x.pace.stone.fill}), RS-YARD, RS-DOOR, RS-KEY, `
      + `RS-AMMO (a sword's Iron Arrows ${x.ammo.sword.carried}, a whetstone ${x.ammo.stone.carried}, a bow ${x.ammo.bow.carried}, with a shot cast ${x.ammo.casts.carried}, the free rung ${x.ammo.free.carried}), `
      + `RS-DATA (${Object.keys(x.data).length} rows), RS-CLOCK (landed ${Math.round(x.clock.lagMs)} ms on)`);
  }
  return red.length ? 1 : 0;
}

const sqlSwap = async (db, sig, from, to) => {
  const def = String(await one(db, 'select replace(pg_get_functiondef($1::regprocedure), chr(13), \'\')', [sig]));
  if (def.split(from).length !== 2) throw harness(`mutant anchor held ${def.split(from).length - 1} times in ${sig}`);
  await db.exec(def.replace(from, () => to));
  return () => db.exec(def);
};

async function mutate() {
  const { db, M } = await boot();
  const misses = [];
  const want = (name, red, arm) => { const ok = red.some((r) => r.startsWith(arm)); console.log((ok ? '  ✓ caught: ' : '  ✗ MISSED: ') + name); if (!ok) misses.push(name); };
  const clean = redOf(await readAll(db, M, { both: false }));
  if (clean.length) { console.error('HARNESS: the control is red: ' + clean[0]); return 2; }
  const APPLY = 'public.hr_hunt_apply_instance(uuid,bigint,jsonb,jsonb,uuid,integer)', DOOR = 'public.hr_hunt_enter_for(uuid,integer,text,jsonb,integer,integer)';
  const REST = 'public.hr_hunt_depot_restock(uuid)', TOP = 'public.hr_hunt_depot_topup(uuid,integer,uuid,jsonb,jsonb)', BAR = 'public.hr_hunt_restock_items(uuid,integer,jsonb)';
  const NEED = 'public.hr_hunt_restock_need(uuid,integer,uuid,text,bigint)', USE = 'public.hr_hunt_ammo_use()';
  for (const [name, sig, from, to, arm, read] of [
    ['the settle never restocks (the bug: Storage reached a hunt only at its start)', APPLY,
      '      perform public.hr_hunt_depot_restock((v_m->>\'session\')::uuid);\n', '      null;\n', 'RS-SETTLE', 'settle'],
    ['a training yard keeps its supplies topped up (it spends none)', REST,
      '  if exists (select 1 from public.hr_training_grounds t where t.hunt_id = v_s.hunt_id) then return 0; end if;\n', '', 'RS-YARD', 'yard'],
    ['a training yard sets out with supplies from Storage', TOP,
      '  if exists (select 1 from public.hunt_sessions h join public.hr_training_grounds t on t.hunt_id = h.hunt_id where h.id = p_session) then\n    return v_bag; end if;\n',
      '', 'RS-YARD', 'yard'],
    ['the restock lands at once, inside the swings already shown (C-1)', REST,
      '  v_at := public.hr_hunt_lever_at(v_s.user_id, v_s.slot) + (clock_timestamp() - statement_timestamp());\n', '  v_at := v_s.settled_to;\n', 'RS-SETTLE', 'settle'],
    ['the landing counts from the settle\'s start, not the clock (the S-81 review, row 5)', REST,
      'public.hr_hunt_lever_at(v_s.user_id, v_s.slot) + (clock_timestamp() - statement_timestamp());', 'public.hr_hunt_lever_at(v_s.user_id, v_s.slot);', 'RS-CLOCK', 'clock'],
    ['the restock debits no Storage (a dupe)', REST,
      '      update public.account_bank set qty = qty - v_n, updated_at = now() where user_id = v_s.user_id and item_id = v_r.item_id;\n', '      null;\n', 'RS-TWO', 'two'],
    ['the restock takes past what Storage holds', REST, 'v_n := least((v_need->>\'fill\')::bigint - v_have, v_stock, ', 'v_n := least((v_need->>\'fill\')::bigint - v_have, ', 'RS-TWO', 'two'],
    ['on the way does not count as in hand (a second top-up each settle)', REST,
      '    continue when v_need is null or v_r.qty_left + v_r.pend >= (v_need->>\'low\')::bigint;\n'
      + '    v_low := v_low || jsonb_build_object(\'item\', v_r.item_id, \'loaded\', v_r.qty_loaded, \'have\', v_r.qty_left + v_r.pend,\n',
      '    continue when v_need is null or v_r.qty_left >= (v_need->>\'low\')::bigint;\n'
      + '    v_low := v_low || jsonb_build_object(\'item\', v_r.item_id, \'loaded\', v_r.qty_loaded, \'have\', v_r.qty_left,\n', 'RS-TWO', 'two'],
    ['a hunt told to leave or change is topped up (SEC-S81: the account\'s Storage carried home to the leaving hero\'s bag)', REST,
      '  if v_s.leave_at is not null or v_s.change_at is not null then return 0; end if;\n', '', 'RS-LEAVE', 'leave'],
    ['the settle takes the account\'s Storage key whether or not a line is low', REST,
      '  if jsonb_array_length(v_low) = 0 then return 0; end if;\n', '', 'RS-KEY', 'key'],
    /* (read through RS-AMMO since 1197-party-storage-draw.sql: RS-START's food reaches its fill mark by the start's share, the top-up keeps
       the bar's ammo, which only it carries) */
    ['the start never tops up', DOOR, '  p_bag := public.hr_hunt_depot_topup(v_uid, p_slot, v_id, p_bag, v_pre);\n', '', 'RS-AMMO', 'ammo'],
    ['an unticked rune is carried', BAR, 'where jsonb_typeof(s.e->\'action\'->\'own\') = \'array\' and (s.e->\'action\'->\'own\') @> jsonb_build_array(k.key)',
      'where true', 'RS-RUNES', 'runes'],
    ['a rune above the hero\'s Magic is carried', BAR, 'and (k.value #>> \'{}\')::int <= coalesce(', 'and 0 <= coalesce(', 'RS-RUNES', 'runes'],
    ['the lowest tier first (not the engine\'s best castable)', BAR, 'order by (k.value #>> \'{}\')::int desc, k.key limit 1', 'order by (k.value #>> \'{}\')::int, k.key limit 1', 'RS-RUNES', 'runes'],
    ['a Carry on door is topped up past its card', TOP, '  if jsonb_typeof(p_pre) = \'object\' and p_pre = \'{}\'::jsonb then return v_bag; end if;\n', '', 'RS-DOOR', 'door'],
    /* (tests/storage-first.mjs held this one over food until 1197-party-storage-draw.sql made a food door's draw its share, which a door
       that drew again finds already in its bag: the card's mark now keeps the door's ammo top-up off) */
    ['the card\'s split is not the press\'s (each door tops its ammo up past the card)', 'public.hr_carry_on_plan_of(uuid,integer[])',
      '  perform set_config(\'hr.depot_share\', (v_g || jsonb_build_object(p_uid::text,', '  perform set_config(\'hr.depot_unused\', (v_g || jsonb_build_object(p_uid::text,', 'RS-DOOR', 'door'],
    ['the record is never read (every ammo line at its data rate, never its own pace)', NEED,
      '  if coalesce(v_used, 0) <= 0 or coalesce(v_over, 0) <= 0 then\n    if p_per_hour', '  if true then\n    if p_per_hour', 'RS-PACE', 'pace'],
    ['the session\'s own pace is never read (an old hunt\'s instead)', NEED,
      '  if p_session is not null then\n', '  if false then\n', 'RS-PACE', 'pace'],
    /* THE SECURITY REVIEW OF S-81, ROW 4: what a start carries with no record */
    ['no record held at one use a swing (the food default: 301 whetstones, the S-81 review\'s hoard)', NEED,
      '(p_per_hour * c_low_ms + c_hour_ms - 1) / c_hour_ms + 1),\n                              \'fill\', least(v_cf, (p_per_hour * c_fill_ms + c_hour_ms - 1) / c_hour_ms + 1)',
      'c_low_ms / v_tick + 1),\n                              \'fill\', least(v_cf, c_fill_ms / v_tick + 1)', 'RS-AMMO', 'ammo'],
    ['a worn ammo the weapon never looses is carried (a sword\'s Iron Arrows, the S-81 review)', BAR,
      'and jsonb_typeof(v_use->x.item->\'roles\') = \'array\' and (v_use->x.item->\'roles\') ? v_role', 'and true', 'RS-AMMO', 'ammo'],
    ['a worn whetstone held at one a swing (its wear never read)', BAR,
      '(c_hour * (v_use->w.item->>\'ppm\')::bigint + v_tick * 1000000 - 1) / (v_tick * 1000000)', '(c_hour + v_tick - 1) / v_tick', 'RS-AMMO', 'ammo'],
    ['a shot cast\'s ammo never counted (the casts left out)', BAR,
      '+ coalesce((select sum((c_hour * c.ammo + c.every_ms - 1) / c.every_ms) from casts c where c.ammo > 0), 0)::bigint', '+ 0', 'RS-AMMO', 'ammo'],
    ['the free rung held at one a swing (it never depletes)', BAR,
      'case when (v_use->x.item->>\'ppm\')::bigint > 0', 'case when true', 'RS-AMMO', 'ammo'],
    ['the ammo catalogue drifts from src/data (a whetstone worn at one a swing)', USE,
      '"coarse_whetstone":{"by":"hone","ppm":20000}', '"coarse_whetstone":{"by":"hone","ppm":1000000}', 'RS-DATA', 'data'],
  ]) {
    const back = await sqlSwap(db, sig, from, to);
    try {
      let red;
      try {
        if (read === 'settle') red = settleRed(await settleReading(db, M));
        else if (read === 'leave') red = leaveRed(await leaveReading(db, M));
        else if (read === 'start') red = startRed(await startReading(db, M));
        else if (read === 'two') red = twoRed(await twoReading(db));
        else if (read === 'runes') red = runesRed(await runesReading(db, M));
        else if (read === 'pace') red = paceRed(await paceReading(db));
        else if (read === 'yard') red = yardRed(await yardReading(db));
        else if (read === 'key') red = keyRed(await keyReading(db));
        else if (read === 'ammo') red = ammoRed(await ammoReading(db));
        else if (read === 'data') red = dataRed(await dataReading(db));
        else if (read === 'clock') red = clockRed(await clockReading(db));
        else red = doorRed(await doorReading(db));
      } catch (e) {
        /* a planted body the database itself refuses (a CHECK, a constraint) fails the arm it runs in: the settle would refuse too */
        if (e && e.harness) throw e;
        red = [`${arm} refused at the database: ${String(e && e.message || e).split('\n')[0]}`];
      }
      want(name, red, arm);
    } finally { await back(); }
  }
  console.log(misses.length ? misses.length + ' MISSED' : 'every mutant caught');
  return misses.length ? 1 : 0;
}

/* RS-YARD: a session on a training yard (hr_training_grounds) tops nothing up, however low its line and full its Storage */
async function yardReading(db) {
  return H.inTx(db, async () => {
    await account(db, B, 1);
    const yard = await one(db, 'select hunt_id from public.hr_training_grounds order by hunt_id limit 1');
    if (!yard) throw harness('RS-YARD: no training ground in the catalogue');
    await setStock(db, B, 0, { cooked_shrimp: 160 }, {});
    const e = await one(db, `select public.hr_hunt_enter(0, $1, '[{"item": "cooked_shrimp", "qty": 160}]'::jsonb, 0, null, $2::uuid)`, [HUNT, idem()]);
    if (!e || e.ok !== true) throw harness('RS-YARD enter: ' + JSON.stringify(e));
    const sid = await one(db, 'select id from public.hunt_sessions where user_id = $1 and slot = 0 and ended_at is null', [B]);
    await setStock(db, B, 0, {}, { cooked_shrimp: 500 });
    await db.query(`update public.hunt_bag set qty_left = 10 where session_id = $1 and item_id = 'cooked_shrimp'`, [sid]);
    const hunt = Number(await one(db, 'select public.hr_hunt_depot_restock($1)', [sid]));
    await db.query('delete from public.hunt_bag_pending where session_id = $1', [sid]);
    /* the start's top-up keeps ammo (a door's food and drink are its share since 1197-party-storage-draw.sql): a whetstone wearer's line */
    await whetstone(db, B);
    await setStock(db, B, 0, {}, { coarse_whetstone: 500 });
    const door = await one(db, `select public.hr_hunt_depot_topup($1, 0, $2, '[{"item": "coarse_whetstone", "qty": 1}]'::jsonb, null)`, [B, sid]);
    /* the same session on a training yard, its Storage full again */
    await setStock(db, B, 0, {}, { cooked_shrimp: 500, coarse_whetstone: 500 });
    await db.query('update public.hunt_sessions set hunt_id = $2 where id = $1', [sid, yard]);
    return { hunt, door, yard: Number(await one(db, 'select public.hr_hunt_depot_restock($1)', [sid])),
      yardDoor: await one(db, `select public.hr_hunt_depot_topup($1, 0, $2, '[{"item": "coarse_whetstone", "qty": 1}]'::jsonb, null)`, [B, sid]) };
  });
}
const yardRed = (x) => {
  const one1 = [{ item: 'coarse_whetstone', qty: 1 }];
  return x.hunt === 1 && x.yard === 0 && !sameJson(x.door, one1) && sameJson(x.yardDoor, one1) ? []
    : [`RS-YARD a hunt topped up ${x.hunt} line(s) at its settle (want 1) and its door read ${JSON.stringify(x.door)} (want more than 1 whetstone); a training yard ${x.yard} (want 0) and ${JSON.stringify(x.yardDoor)} (want the 1 untouched)`];
};
/* A hero wearing a Practice Sword and Coarse Whetstones (RS-AMMO's "stone": the bar's own ammo, which the start's top-up carries). */
async function whetstone(db, uid) {
  await db.query(`delete from public.player_equipment where user_id = $1 and slot = 0 and equip_slot in ('weapon', 'shield', 'ammo')`, [uid]);
  await db.query(`insert into public.player_equipment (user_id, slot, equip_slot, item_id) values ($1, 0, 'weapon', 'practice_sword'), ($1, 0, 'ammo', 'coarse_whetstone')`, [uid]);
}

/* RS-KEY: a settle whose spent lines are all in hand takes no Storage key (the account's own Withdraw, deposit or job never queues behind
   a settle that moves nothing); one with a line under its low mark takes it. Storage is filled after the door, so the door took none. */
async function keyReading(db) {
  return H.inTx(db, async () => {
    await account(db, B, 1);
    await setStock(db, B, 0, { cooked_shrimp: 300 }, {});
    const e = await one(db, `select public.hr_hunt_enter(0, $1, '[{"item": "cooked_shrimp", "qty": 300}]'::jsonb, 0, null, $2::uuid)`, [HUNT, idem()]);
    if (!e || e.ok !== true) throw harness('RS-KEY enter: ' + JSON.stringify(e));
    const sid = await one(db, 'select id from public.hunt_sessions where user_id = $1 and slot = 0 and ended_at is null', [B]);
    await setStock(db, B, 0, {}, { cooked_shrimp: 500 });
    const locks = async () => Number(await one(db, `select count(*) from pg_locks where locktype = 'advisory' and pid = pg_backend_pid()`));
    await db.query(`update public.hunt_bag set qty_left = 299 where session_id = $1 and item_id = 'cooked_shrimp'`, [sid]);
    const before = await locks();
    const inHand = Number(await one(db, 'select public.hr_hunt_depot_restock($1)', [sid]));
    const afterInHand = await locks();
    await db.query(`update public.hunt_bag set qty_left = 100 where session_id = $1 and item_id = 'cooked_shrimp'`, [sid]);
    const low = Number(await one(db, 'select public.hr_hunt_depot_restock($1)', [sid]));
    return { inHand, low, took: afterInHand - before, after: (await locks()) - before };
  });
}
const keyRed = (x) => (x.inHand === 0 && x.took === 0 && x.low === 1 && x.after === 1 ? []
  : [`RS-KEY a settle with its lines in hand topped up ${x.inHand} and took ${x.took} key(s) (want 0 and 0); one with a line low topped up ${x.low} and took ${x.after} (want 1 and 1)`]);

/* RS-DOOR: a door whose Storage Carry on withdrew itself is left alone: the top-up's own skip (an empty entry), a door no press decided
   (the control: it tops the same line up), and the real press (hr_carry_on): a whetstone wearer home from a hunt it set out on with 1,
   500 in Storage; the card asks none (its line came home whole) and the hunt carries exactly what the card said. Ammo, since the door's
   food and drink are its share (1197-party-storage-draw.sql) */
async function doorReading(db) {
  return H.inTx(db, async () => {
    await account(db, B, 1);
    await whetstone(db, B);
    await setStock(db, B, 0, {}, { coarse_whetstone: 500 });
    const line = '[{"item": "coarse_whetstone", "qty": 1}]';
    const direct = await one(db, `select public.hr_hunt_depot_topup($1, 0, null, $2::jsonb, '{}'::jsonb)`, [B, line]);
    const open = await one(db, `select public.hr_hunt_depot_topup($1, 0, null, $2::jsonb, null)`, [B, line]);
    await setStock(db, B, 0, { coarse_whetstone: 1 }, { coarse_whetstone: 0 });
    await db.query('delete from public.hr_rate_counters where user_id = $1', [B]);
    const e = await one(db, `select public.hr_hunt_enter(0, $1, $2::jsonb, public.hr_hunt_active_set($3, 0), null, $4::uuid)`, [HUNT, line, B, idem()]);
    if (!e || e.ok !== true) throw harness('RS-DOOR enter: ' + JSON.stringify(e));
    await db.query(`select public.hr_hunt_close(h.id, 'stamina', now(), true) from public.hunt_sessions h where h.user_id = $1 and h.ended_at is null`, [B]);
    await db.query(`update public.hunt_sessions set entered_at = entered_at - interval '1 hour' where user_id = $1 and ended_at is not null`, [B]);
    await setStock(db, B, 0, {}, { coarse_whetstone: 500 });
    const held = Number(await one(db, `select coalesce((select qty from public.player_inventory where user_id = $1 and slot = 0 and item_id = 'coarse_whetstone'), 0)`, [B]));
    const plan = await one(db, 'select public.hr_carry_on_plan_of($1, array[0])', [B]);
    await db.query('delete from public.hr_rate_counters where user_id = $1', [B]);
    const press = await one(db, 'select public.hr_carry_on(array[0], $1, $2::uuid) - \'envelopes\'', [Number(plan && plan.gold), idem()]);
    const card = (((plan && plan.heroes) || [])[0] || {}).storage || [];
    const carried = Number(await one(db, `select coalesce(sum(b.qty_loaded), 0) from public.hunt_bag b join public.hunt_sessions h on h.id = b.session_id
      where h.user_id = $1 and h.ended_at is null and b.item_id = 'coarse_whetstone'`, [B]));
    return { direct, open, held, card: card.filter((l) => l.item === 'coarse_whetstone').reduce((n, l) => n + Number(l.qty), 0),
      went: press && press.ok === true && press.went === 1, carried };
  });
}
const doorRed = (x) => {
  const one1 = [{ item: 'coarse_whetstone', qty: 1 }];
  if (!x.went) return ['RS-DOOR harness: the Carry on press did not send the hero'];
  const out = [];
  if (!sameJson(x.direct, one1)) out.push(`RS-DOOR a Carry on door was topped up: ${JSON.stringify(x.direct)}`);
  if (sameJson(x.open, one1)) out.push(`RS-DOOR CONTROL: a door no press decided left its low whetstone line at ${JSON.stringify(x.open)}`);
  if (x.carried !== x.held + x.card) out.push(`RS-DOOR the Carry on hunt carries ${x.carried} whetstones, the card said its ${x.held} and ${x.card} from Storage`);
  return out;
};

if (isMain(import.meta.url) && process.argv.includes('--print')) {
  console.log('  -- ⟦ammo-use⟧\n  select \'' + JSON.stringify(ammoUseRows()) + '\'::jsonb\n  -- ⟦/ammo-use⟧');
  process.exit(0);
}
if (isMain(import.meta.url)) {
  let code = 2;
  try { code = await (process.argv.includes('--mutate') ? mutate() : guard()); } catch (e) { console.error('hunt-restock-storage: HARNESS: ' + (e && e.stack || e)); code = 2; }
  await closeReplays();
  process.exit(code);
}
