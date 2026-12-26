#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/tally-daily.mjs — TAMSIN'S DAILY BOARD (1637-early-levels-tally-catalogue.generated.sql + 1555-tally-daily-board.sql).
//
//   node tests/tally-daily.mjs             the guard
//   node tests/tally-daily.mjs --selftest  every planted defect must turn its arm red
//
// The replayed chain and the real hunt settle (tests/hunt-sessions-settle.mjs harness), production untouched:
//   TD-1  BOARD    the server's board of a day is boardOf's, the same rule said here, over 400 days; at Levels 12, 16 and 24 no two days running post the same
//                  near board, and no Level goes three days without a near task that pays a cache; off, it is the board of before.
//   TD-2  OFF      the switch off: her view names no new task, no `daily`, no cache; a take on the road is refused; a new task is not_posted.
//   TD-3  POSTED   on: her view is today's board; a task sitting today out is refused not_posted, and nothing is written.
//   TD-4  CACHE    on a cache day the first pay brings the ground's cache (bag, its own ledger row, the claim); the second that day does not.
//   TD-5  ON HUNT  a task taken during a hunt: the window the take fell in counts nothing, the next one counts, with the hunt viewed and with
//                  the browser closed; it is paid in town, never on the hunt.
//   TD-6  ENTRY    the opening hunt takes none at its door, switch on or off (3024: the first day's own step takes the rats); elsewhere it takes a task posted today.
//   TD-8  STORAGE  (2340-tally-to-storage.sql) her pick and the cache with no slot in the bag go to Storage, the pick first into the bag's last slot; one
//                  of each, journalled as gone there, said by the section; Storage full too: nothing moves, and the next ask after room is made pays once.
//   TD-9  HUNT END a hunt that ends with a full bag pays into Storage, with the hunt viewed and with the browser closed.
//   TD-7  CLIENT   her window's readers: the row's cache, the daily answer, the paid row's cache; the near grounds first only on the daily board.
// ci-step: economy-selftests | Tally daily - Tamsin's board changes each day, pays one cache a day and is taken from on a hunt
// ci-run: node tests/tally-daily.mjs
// ci-run: node tools/mutant-gate.mjs node tests/tally-daily.mjs --selftest
// Exit: 0 green · 1 a red arm or a missed mutant.
// ════════════════════════════════════════════════════════════════════════
import { isMain } from './_is-main.mjs';
import { TALLY_TASKS, boardFacts } from '../src/data/tally-tasks.js';
import { DANGER_GROUNDS } from '../src/data/danger.js';
import { MONSTERS } from '../src/data/monsters.js';

/* the day the server counts from (hr_tally_today) */
const BOARD_EPOCH = '2026-01-01';
/** Her board on day `n` since BOARD_EPOCH: [{ id, hunt, cache }], what is posted and whether its ground pays a cache that day. The server's
    rule (hr_tally_board) said a second time; TD-1 holds the two equal. */
function boardOf(n, tasks = TALLY_TASKS) {
  const f = boardFacts(tasks);
  return tasks.filter((t) => f[t.id].turns === null || (n + f[t.id].groundOrd) % f[t.id].turns !== f[t.id].sits)
    .map((t) => Object.freeze({ id: t.id, hunt: t.hunt, cache: f[t.id].cache && (f[t.id].groundOrd + n + Math.floor(n / 5)) % 2 === 0 }));
}

const CELLAR = 'cellar_giant_rats';
/* 12 is where the first turning tasks come near (Wickstead opens at 12; it was 10 until the early grounds' Levels): under it her near board is the Thicket's three and the Rat King every day */
const LEVELS = Object.freeze([12, 16, 24]);
const idem = () => crypto.randomUUID();
const q = async (db, sql, p) => (await db.query(sql, p)).rows;
const one = async (db, sql, p) => { const r = await q(db, sql, p); return r[0] ? Object.values(r[0])[0] : undefined; };
async function rpc(db, uid, sql, p) {
  await db.query("select set_config('request.jwt.claim.sub', $1, true)", [uid]);
  await db.query('delete from public.hr_rate_counters');
  return one(db, sql, p);
}
const accept = (db, uid, task) => rpc(db, uid, "select public.hr_tally_accept(0, $1, 'medium', $2::uuid)", [task, idem()]);
const view = (db, uid) => rpc(db, uid, 'select public.hr_tally_view(0)');
const collect = (db, uid) => rpc(db, uid, 'select public.hr_tally_collect(0, $1::uuid)', [idem()]);
const turnOn = (db) => db.query("update public.hr_feature_switches set scope = 'everyone', accounts = '{}' where switch_id = 'tally_daily'");
const held = (db, uid, task) => q(db, 'select kills, target, done_at, cache_item, taken_in from public.hero_tally_tasks where user_id = $1 and slot = 0 and task_id = $2', [uid, task]).then((r) => r[0] || null);
const finish = (db, uid, task) => db.query('update public.hero_tally_tasks set kills = target, done_at = now() where user_id = $1 and slot = 0 and task_id = $2', [uid, task]);
const atLevel = (db, M, uid, level) => db.query('update public.player_state set level_xp = $2 where user_id = $1 and slot = 0', [uid, M.XP.charXpForLevel(level)]);
const today = (db) => one(db, "select ((now() at time zone 'UTC')::date - $1::date)::int", [BOARD_EPOCH]);
const caches = async (db, uid) => Number(await one(db, "select coalesce(sum(qty), 0)::text from public.player_inventory where user_id = $1 and item_id like 'cache\\_%'", [uid]));
/* the grounds a four at this Level picks between: its own and the one before it */
const nearGrounds = (level) => Object.keys(DANGER_GROUNDS).filter((g) => g !== TALLY_TASKS[0].hunt && TALLY_TASKS.some((t) => t.hunt === g) && DANGER_GROUNDS[g].entryLevel <= level)
  .sort((a, b) => DANGER_GROUNDS[b].entryLevel - DANGER_GROUNDS[a].entryLevel).slice(0, 2);

const ARMS = {
  'TD-1': async (db) => {
    const out = [];
    const days = await q(db, 'select d, b.task_id, b.posted, b.cache_item from generate_series(355, 755) d cross join lateral public.hr_tally_board(true, d) b');
    const byDay = new Map();
    for (const r of days) { if (!byDay.has(r.d)) byDay.set(r.d, {}); if (r.posted) byDay.get(r.d)[r.task_id] = !!r.cache_item; }
    for (const [d, got] of byDay) {
      const want = Object.fromEntries(boardOf(d).map((t) => [t.id, t.cache]));
      if (Object.keys(want).length !== Object.keys(got).length || Object.keys(want).some((k) => got[k] !== want[k])) { out.push(`day ${d}: the server posts ${JSON.stringify(got)}, the data ${JSON.stringify(want)}`); break; }
    }
    for (const level of LEVELS) {
      const near = nearGrounds(level), of = (d) => TALLY_TASKS.filter((t) => near.includes(t.hunt) && t.id in byDay.get(d)).map((t) => t.id + (byDay.get(d)[t.id] ? '+' : '')).join();
      let dry = 0;
      for (let d = 355; d < 755; d++) {
        const tasks = (x) => of(x).replace(/\+/g, '');
        if (tasks(d) === tasks(d + 1)) { out.push(`Level ${level}: days ${d} and ${d + 1} post the same tasks near it: ${tasks(d)}`); break; }
        dry = of(d).includes('+') ? 0 : dry + 1;
        if (dry >= 3) { out.push(`Level ${level}: three days running to ${d} no task near it pays a cache`); break; }
      }
    }
    const off = await q(db, 'select task_id, cache_item from public.hr_tally_board(false, 356) where posted');
    const before = TALLY_TASKS.filter((t) => !t.daily).map((t) => t.id).sort().join();
    if (off.map((r) => r.task_id).sort().join() !== before || off.some((r) => r.cache_item)) out.push('off, the board is not the one of before: ' + JSON.stringify(off));
    return out;
  },

  'TD-2': async (db, M, X) => {
    const out = [], U = X.H.UIDS[0], fresh = TALLY_TASKS.find((t) => t.daily).id;
    await X.H.hunter(db, M, { ...X.H.STRONG, minutesAgo: 4, beforeEnter: async () => {
      await atLevel(db, M, U, 4);
      const v = await view(db, U);
      if (v.daily || v.board.some((r) => r.cache || TALLY_TASKS.find((t) => t.id === r.task).daily)) out.push('off, her board shows the daily one: ' + JSON.stringify(v.board.map((r) => r.task)));
      const r = await accept(db, U, fresh);
      if (!r || r.error !== 'not_posted' || await held(db, U, fresh)) out.push('off, a new task answered ' + JSON.stringify(r));
    } });
    const r = await accept(db, U, CELLAR);
    if (!r || r.error !== 'tally_in_town') out.push('off, a take on the hunt answered ' + JSON.stringify(r));
    return out;
  },

  'TD-3': async (db, M, X) => {
    const out = [], U = X.H.UIDS[0];
    await turnOn(db);
    await X.H.character(db, M, U, {});
    await atLevel(db, M, U, 16);
    const day = boardOf(await today(db)), v = await view(db, U);
    const outgrown = DANGER_GROUNDS[TALLY_TASKS[0].hunt] && TALLY_TASKS.filter((t) => t.hunt === TALLY_TASKS[0].hunt).map((t) => t.id);
    const want = day.filter((t) => !outgrown.includes(t.id)).map((t) => t.id + (t.cache ? '+' : '')).sort().join();
    const got = v.board.filter((r) => !outgrown.includes(r.task)).map((r) => r.task + (r.cache ? '+' : '')).sort().join();
    if (got !== want) out.push(`her board shows ${got}, today's is ${want}`);
    if (!v.daily || v.daily.cache_paid !== false) out.push('her answer does not say today\'s cache is open: ' + JSON.stringify(v.daily));
    const sits = TALLY_TASKS.find((t) => !day.some((d) => d.id === t.id));
    const r = await accept(db, U, sits.id);
    if (!r || r.error !== 'not_posted' || await held(db, U, sits.id)) out.push(`${sits.id} sits today out, its take answered ` + JSON.stringify(r));
    if (!X.W.REFUSAL_WORDS.not_posted) out.push('not_posted has no words');
    return out;
  },

  'TD-4': async (db, M, X) => {
    const out = [], U = X.H.UIDS[0];
    await turnOn(db);
    await X.H.character(db, M, U, {});
    await atLevel(db, M, U, 34);
    const pays = boardOf(await today(db)).filter((t) => t.cache).slice(0, 2);
    if (pays.length < 2) return ['CONTROL: today\'s board has fewer than two tasks that pay a cache'];
    for (const t of pays) { const r = await accept(db, U, t.id); if (!r || r.ok !== true) out.push(`CONTROL: ${t.id} was refused ` + JSON.stringify(r)); await finish(db, U, t.id); }
    await db.query("update public.hero_tally_tasks set done_at = done_at + interval '1 second' where user_id = $1 and task_id = $2", [U, pays[1].id]);
    const v = await collect(db, U);
    if (!v || !v.paid || v.paid.length !== 2) return out.concat('CONTROL: the visit answered ' + JSON.stringify(v));
    const want = await one(db, 'select cache_item from public.hr_tally_tasks where task_id = $1', [pays[0].id]);
    if (v.paid[0].cache !== want || v.paid[1].cache) out.push(`the day's two pays brought ${v.paid[0].cache} and ${v.paid[1].cache}, want ${want} once`);
    if (await caches(db, U) !== 1) out.push(`the bag holds ${await caches(db, U)} caches, want 1`);
    const led = await q(db, "select item_id, qty::int, gold::int, meta from public.player_ledger where user_id = $1 and intent like 'tally\\_cache:%'", [U]);
    if (led.length !== 1 || led[0].item_id !== want || led[0].qty !== 1 || led[0].gold !== 0 || !led[0].meta.claim) out.push('the cache\'s ledger row reads ' + JSON.stringify(led));
    const claims = await q(db, 'select cache_item from public.hero_tally_claims where user_id = $1 order by ordinal', [U]);
    if (claims.map((c) => c.cache_item).join() !== want + ',') out.push('the claims read ' + JSON.stringify(claims));
    if ((await view(db, U)).daily.cache_paid !== true) out.push('her board still says the cache is open after she paid it');
    return out;
  },

  'TD-5': async (db, M, X) => {
    const out = [], H = X.H, U = H.UIDS[0];
    await turnOn(db);
    const h = await H.hunter(db, M, { ...H.STRONG, minutesAgo: 12 });
    const exec = H.makeExec(db);
    await db.query('savepoint td5');
    for (const door of ['closed', 'viewed']) {
      const go = (t) => M.HS.settleHunt({ exec, user: U, slot: 0, grounds: H.groundsOf(M), atMs: t,
        ...(door === 'closed' ? { mode: 'tick', session: h.sid } : { mode: 'settle', bucket: null, project: true, live: true, minWindowMs: 0 }) });
      const rats = async () => Number(await one(db, "select coalesce((select value from public.player_progress where user_id = $1 and slot = 0 and kind = 'stat' and key = 'ev:kill_monster:rat' and period_key = ''), 0)::text", [U]));
      if (await held(db, U, CELLAR)) await rpc(db, U, 'select public.hr_tally_drop(0, $1, $2::uuid)', [CELLAR, idem()]);
      await go(h.from + 2 * 60000);
      const r = await accept(db, U, CELLAR);
      if (!r || r.ok !== true) { out.push(`${door}: the take on the hunt answered ` + JSON.stringify(r)); await db.query('rollback to savepoint td5'); continue; }
      const t0 = await held(db, U, CELLAR);
      if (t0.taken_in !== h.sid || t0.kills !== 0) out.push(`${door}: the take reads ` + JSON.stringify(t0));
      /* the harness's hunt runs in the past: the take is put at 3 minutes, inside the window from 2 to 4; the count is raised past the cap */
      await db.query('update public.hero_tally_tasks set taken_at = to_timestamp($2::bigint / 1000.0), target = 500 where user_id = $1', [U, h.from + 3 * 60000]);
      const k0 = await rats();
      await go(h.from + 4 * 60000);
      const k1 = await rats(), a = await held(db, U, CELLAR);
      if (!(k1 > k0)) out.push(`${door}: CONTROL: no rat died in the take's window`);
      if (a.kills !== 0) out.push(`${door}: the window the take fell in counted ${a.kills}`);
      await go(h.from + 6 * 60000);
      const k2 = await rats(), b = await held(db, U, CELLAR);
      if (!(k2 > k1) || b.kills !== k2 - k1) out.push(`${door}: after the take it counted ${b.kills} of ${k2 - k1} rats`);
      await finish(db, U, CELLAR);
      await go(h.from + 8 * 60000);
      const c = await collect(db, U);
      if (!c || c.error !== 'tally_pays_in_town' || (await q(db, 'select 1 from public.hero_tally_claims where user_id = $1', [U])).length) out.push(`${door}: she paid on the hunt: ` + JSON.stringify(c));
      await db.query('rollback to savepoint td5');
    }
    return out;
  },

  'TD-6': async (db, M, X) => {
    const out = [], [U, V] = X.H.UIDS;
    await X.H.character(db, M, U, {});
    await X.H.character(db, M, V, {});
    const entry = (u, g) => rpc(db, u, 'select public.hr_tally_take_on_entry($1, 0, $2)', [u, g]);
    const off = await entry(U, 'mill_cellar');
    await turnOn(db);
    const on = await entry(V, 'mill_cellar');
    /* the tutorial's hunt gives none at its door (3024-no-cellar-task-at-the-door.sql): the client takes the first task where the lesson names it (src/app/first-entry.js) */
    if (off !== null || on !== null) out.push(`the opening hunt takes ${off} with the switch off and ${on} with it on, want none at the Cellar's door`);
    await atLevel(db, M, V, 34);
    const n = await today(db);
    for (const g of new Set(TALLY_TASKS.filter((t) => t.daily).map((t) => t.hunt))) {
      await db.query('savepoint td6');
      await db.query('delete from public.hero_tally_tasks where user_id = $1', [V]);
      const got = await entry(V, g);
      if (!got || !boardOf(n).some((t) => t.id === got)) out.push(`the entry at ${g} took ${got}, which is not posted today`);
      await db.query('rollback to savepoint td6');
    }
    return out;
  },

  'TD-7': async (db, M, X) => {
    const out = [], U = X.H.UIDS[0];
    await turnOn(db);
    await X.H.character(db, M, U, {});
    await atLevel(db, M, U, 24);
    const pay = boardOf(await today(db)).find((t) => t.cache);
    await accept(db, U, pay.id);
    await finish(db, U, pay.id);
    const paid = await collect(db, U);
    const env = await one(db, "select public.hr_state_of($1, 0)->'tally'", [U]);
    const s = X.S.tallyOf({ read: (k) => (k === 'tally' ? env : undefined) });
    if (!s || !s.recent[0] || s.recent[0].cache !== paid.paid[0].cache) out.push('the client reads the paid cache as ' + JSON.stringify(s && s.recent));
    const raw = await view(db, U);
    const ans = await X.I.tallyBoard({ server: { rpc: async () => ({ ok: true, body: raw }) } }, X.session());
    if (!ans || ans.ok !== true || !ans.daily || ans.daily.cachePaid !== true) out.push('the client reads her answer as ' + JSON.stringify(ans && { ok: ans.ok, error: ans.error, daily: ans.daily }));
    else if (ans.board.map((r) => r.task + r.cache).join() !== raw.board.map((r) => r.task + (r.cache || null)).join()) out.push('the client reads other caches than her board: ' + JSON.stringify(ans.board.map((r) => r.cache)));
    const near = X.WIN.foldBoard(raw.board.map((r) => ({ ...r, bandMin: r.band_min })), 24, true).near, plain = X.WIN.foldBoard(raw.board.map((r) => ({ ...r, bandMin: r.band_min })), 24).near;
    if (!near.length || near[0].bandMin !== Math.max(...near.map((r) => r.bandMin).filter((n) => n <= 24))) out.push('the daily board does not open on the ground nearest Level 24: ' + JSON.stringify(near.map((r) => r.bandMin)));
    if (plain.map((r) => r.task).join() !== raw.board.filter((r) => !r.held && plain.some((p) => p.task === r.task)).map((r) => r.task).join()) out.push('off, the board changed its order');
    return out;
  },

  'TD-8': async (db, M, X) => {
    const out = [], U = X.H.UIDS[0];
    await turnOn(db);
    await X.H.character(db, M, U, {});
    await atLevel(db, M, U, 34);
    const task = boardOf(await today(db)).find((t) => t.cache).id;
    await accept(db, U, task);
    await finish(db, U, task);
    const pick = await one(db, 'select public.hr_tally_held_pick($1, 0, $2)', [U, task]);
    await db.query("insert into public.player_inventory (user_id, slot, item_id, qty) select $1, 0, i.item_id, 1 from public.hr_items i where i.item_id <> $2 and i.item_id like 'bronze\\_%' order by i.item_id limit 3 on conflict do nothing", [U, pick.item]);
    const cache = (await held(db, U, task)).cache_item, gold = Number(await one(db, 'select gold from public.hero_tally_tasks where user_id = $1', [U]));
    const stacks = Number(await one(db, 'select count(*)::text from public.player_inventory where user_id = $1 and slot = 0', [U]));
    const cap = (n) => db.query('update public.player_state set bank_cap = $2 where user_id = $1 and slot = 0', [U, n]);
    const at = async () => ({ bag: await one(db, "select coalesce(jsonb_object_agg(item_id, qty), '{}') from public.player_inventory where user_id = $1 and slot = 0 and item_id = any ($2)", [U, [pick.item, cache]]),
      storage: await one(db, "select coalesce(jsonb_object_agg(item_id, qty), '{}') from public.account_bank where user_id = $1 and item_id = any ($2)", [U, [pick.item, cache]]),
      gold: Number(await one(db, 'select public.hr_purse_of($1)::text', [U])), claims: Number(await one(db, 'select count(*)::text from public.hero_tally_claims where user_id = $1', [U])) });
    const g0 = (await at()).gold;
    /* free slots in the bag; what then sits in the bag and in Storage */
    for (const [free, bag, storage, stored] of [
      [2, { [pick.item]: pick.qty, [cache]: 1 }, {}, null],
      [1, { [pick.item]: pick.qty }, { [cache]: 1 }, [cache]],
      [0, {}, { [pick.item]: pick.qty, [cache]: 1 }, [pick.item, cache]],
      [-1, {}, { [pick.item]: pick.qty, [cache]: 1 }, [pick.item, cache]]]) {
      await db.query('savepoint td8');
      await cap(stacks + free);
      const v = await collect(db, U), again = await collect(db, U), a = await at();
      const same = (x, y) => JSON.stringify(Object.entries(x).sort()) === JSON.stringify(Object.entries(y).sort());
      if (!v.paid || v.paid.length !== 1 || again.paid.length || a.claims !== 1 || a.gold !== g0 + gold) out.push(`${free} free: she paid ${JSON.stringify([v.paid, again.paid])}, ${a.gold - g0} gp of ${gold}`);
      if (!same(a.bag, bag) || !same(a.storage, storage)) out.push(`${free} free: the bag got ${JSON.stringify(a.bag)} and Storage ${JSON.stringify(a.storage)}`);
      const said = X.S.parseTally(await one(db, "select public.hr_state_of($1, 0)->'tally'", [U])).recent[0].stored;
      if (JSON.stringify(said) !== JSON.stringify(stored || [])) out.push(`${free} free: the window is told ${JSON.stringify(said)}`);
      const led = await q(db, "select item_id, meta->>'to' as dest from public.player_ledger where user_id = $1 and intent ~ '^tally_(pay|cache):' and item_id = any ($2)", [U, [pick.item, cache]]);
      if (led.length !== 2 || led.some((l) => (l.dest === 'storage') !== (stored || []).includes(l.item_id))) out.push(`${free} free: the ledger says ${JSON.stringify(led)}`);
      await db.query('rollback to savepoint td8');
    }
    /* STORAGE FULL TOO: room for one kind and two are owed, then none; nothing moves; then room, and one pay */
    await db.query('delete from public.account_bank where user_id = $1', [U]);
    await db.query('delete from public.account_storage_chests where user_id = $1', [U]);
    await cap(stacks);
    for (const room of [1, 0]) {
      await db.query('delete from public.account_bank where user_id = $1', [U]);
      await db.query("insert into public.account_bank (user_id, item_id, qty) select $1, i.item_id, 1 from public.hr_items i where i.item_id <> all ($2) order by i.item_id limit public.hr_storage_room_cap($1) - $3::int", [U, [pick.item, cache], room]);
      const v = await collect(db, U), a = await at(), h = await one(db, 'select wait from public.hero_tally_tasks where user_id = $1', [U]);
      if (v.paid.length || v.wait !== 'bag_full' || h !== 'bag_full' || a.claims || a.gold !== g0 || Object.keys({ ...a.bag, ...a.storage }).length) out.push(`Storage with room for ${room} of two: ${JSON.stringify([v.paid, v.wait, h, a])}`);
    }
    await db.query('delete from public.account_bank where user_id = $1', [U]);
    const v = await collect(db, U), a = await at();
    if (v.paid.length !== 1 || a.storage[pick.item] !== pick.qty || a.storage[cache] !== 1 || a.claims !== 1) out.push('once Storage had room she paid ' + JSON.stringify([v, a]));
    return out;
  },

  'TD-9': async (db, M, X) => {
    const out = [], H = X.H, U = H.UIDS[0];
    const h = await H.hunter(db, M, { ...H.STRONG, minutesAgo: 12, beforeEnter: async () => {
      const r = await accept(db, U, CELLAR);
      if (!r || r.ok !== true) out.push('CONTROL: the take answered ' + JSON.stringify(r));
    } });
    const exec = H.makeExec(db);
    await db.query('savepoint td9');
    for (const door of ['closed', 'viewed']) {
      const go = (t) => M.HS.settleHunt({ exec, user: U, slot: 0, grounds: H.groundsOf(M), atMs: t,
        ...(door === 'closed' ? { mode: 'tick', session: h.sid } : { mode: 'settle', bucket: null, project: true, live: true, minWindowMs: 0 }) });
      await go(h.from + 2 * 60000);
      await finish(db, U, CELLAR);
      const pick = await one(db, 'select public.hr_tally_held_pick($1, 0, $2)', [U, CELLAR]);
      const left = await rpc(db, U, 'select public.hr_hunt_leave(0, $1::uuid)', [idem()]);
      if (!left || left.ok !== true) out.push(`${door}: CONTROL: the Leave answered ` + JSON.stringify(left));
      /* the first two minutes' finds leave the bag: a rat gives most of its kinds at every kill now, and a kind already in the bag never fills it */
      await db.query("delete from public.player_inventory where user_id = $1 and slot = 0 and item_id = any ($2)", [U, ['rat', 'wolf'].flatMap((m) => MONSTERS[m].drops.map((d) => d.id))]);
      await db.query('update public.player_state set bank_cap = 1 where user_id = $1 and slot = 0', [U]);
      await db.query("insert into public.player_inventory (user_id, slot, item_id, qty) select $1, 0, i.item_id, 1 from public.hr_items i where i.item_id <> $2 and i.kind is distinct from 'supply' order by i.item_id limit 2 on conflict do nothing", [U, pick.item]);
      /* Storage full too, the pay's own kind in it: only then does a full bag end the hunt (2580-hunt-loot-to-storage.sql), and the pay still has its place */
      await db.query("insert into public.account_bank (user_id, item_id, qty) values ($1, $2, 1)", [U, pick.item]);
      await db.query("insert into public.account_bank (user_id, item_id, qty) select $1, i.item_id, 1 from public.hr_items i where i.item_id <> $2 order by i.item_id limit public.hr_storage_room_cap($1) - 1", [U, pick.item]);
      for (let m = 4; m <= 12 && !(await one(db, 'select ended_at from public.hunt_sessions where id = $1', [h.sid])); m += 2) await go(h.from + m * 60000);
      if (!(await one(db, 'select ended_at from public.hunt_sessions where id = $1', [h.sid]))) out.push(`${door}: CONTROL: the hunt did not end`);
      const n = Number(await one(db, 'select coalesce(sum(qty), 0)::text from public.account_bank where user_id = $1 and item_id = $2', [U, pick.item])) - 1;
      const claims = await q(db, 'select stored_items, session_id from public.hero_tally_claims where user_id = $1', [U]);
      if (n !== pick.qty || claims.length !== 1 || claims[0].session_id !== h.sid || (claims[0].stored_items || []).join() !== pick.item) out.push(`${door}: Storage holds ${n} ${pick.item} of ${pick.qty}, the claims read ${JSON.stringify(claims)}`);
      await db.query('rollback to savepoint td9');
    }
    return out;
  },
};

const CLAIM = 'public.hr_tally_claim(uuid,integer,uuid)';
/* fn, find, repl on the live body; the arm that must go red. */
export const MUTANTS = {
  board_never_turns: { arm: 'TD-1', why: 'every task is posted every day', db: ['public.hr_tally_board(boolean,integer)', 'else mod(p_day + t.ground_ord, t.turns) <> t.sits end', 'else true end'] },
  board_repeats: { arm: 'TD-1', why: 'the board holds for two days', db: ['public.hr_tally_board(boolean,integer)', 'mod(p_day + t.ground_ord, t.turns)', 'mod(p_day / 2 + t.ground_ord, t.turns)'] },
  off_shows_new: { arm: 'TD-2', why: 'the switch off still posts the new tasks', db: ['public.hr_tally_board(boolean,integer)', 'when not p_on then not t.daily', 'when not p_on then true'] },
  off_takes_on_hunt: { arm: 'TD-2', why: 'the switch off lets a task be taken on a hunt', db: ['public.hr_tally_blocker(uuid,integer,text,text,boolean)', "p_hunting := p_hunting and not public.hr_feature_on('tally_daily', p_user);", 'p_hunting := false;'] },
  takes_unposted: { arm: 'TD-3', why: 'a task sitting the day out is taken', db: ['public.hr_tally_accept(integer,text,text,uuid)', 'where d.task_id = p_task and not d.posted', 'where false'] },
  cache_every_pay: { arm: 'TD-4', why: 'the second pay of the day brings a cache too (the unique index or the count refuses it)', db: ['public.hr_tally_claim(uuid,integer,uuid)', 'and k.day = v_day and k.cache_item is not null)', 'and false)'] },
  cache_unjournalled: { arm: 'TD-4', why: 'the cache moves with no ledger row', db: [CLAIM, "      insert into public.player_ledger (user_id, slot, kind, intent, item_id, qty, gold, qty_in, meta, session_id)\n", "    end if;\n    if false then\n      insert into public.player_ledger (user_id, slot, kind, intent, item_id, qty, gold, qty_in, meta, session_id)\n"] },
  storage_doubles: { arm: 'TD-8', why: 'what went to Storage lands in the bag too', db: [CLAIM, "    if v_pick->>'item' = any (v_stored) then\n", "    if v_pick->>'item' = any (v_stored) then\n      insert into public.player_inventory (user_id, slot, item_id, qty) values (p_user, p_slot, v_pick->>'item', 1) on conflict do nothing;\n"] },
  storage_loses_cache: { arm: 'TD-8', why: 'the cache with no slot goes nowhere', db: [CLAIM, 'values (p_user, v_cache, 1, now())', 'select p_user, v_cache, 1, now() where false'] },
  slot_forgotten: { arm: 'TD-8', why: 'a free slot is not used: both go to Storage', db: [CLAIM, "v_stored := v_new[greatest(0, coalesce(v_cap, 0) - v_stacks - coalesce(nullif(current_setting('hr.tally_spare', true), ''), '0')::int) + 1 : ];", 'v_stored := v_new;'] },
  storage_over_room: { arm: 'TD-8', why: 'a full Storage is written past its room', db: [CLAIM, '> greatest(public.hr_storage_room_cap(p_user), public.hr_storage_room_used(p_user)) then', '> 100000 then'] },
  storage_unsaid: { arm: 'TD-8', why: 'the section never says what went to Storage', db: ['public.hr_tally_section(uuid,integer)', "case when k.stored_items is null then '{}'::jsonb", "case when true then '{}'::jsonb"] },
  settle_waits_again: { arm: 'TD-9', why: 'a hunt that ends with a full bag leaves its pay waiting', db: [CLAIM, "then v_why := 'storage_busy'; continue; end if;", "or p_session is not null then v_why := 'storage_busy'; continue; end if;"] },
  counts_before_take: { arm: 'TD-5', why: 'kills made before the take are paid for', db: ['public.hr_tally_count(uuid,integer,uuid,jsonb)', 'and (t.taken_in is distinct from p_session or v_from >= t.taken_at)', ''] },
  never_counts: { arm: 'TD-5', why: 'a task taken on a hunt never counts in it', db: ['public.hr_tally_count(uuid,integer,uuid,jsonb)', 'or v_from >= t.taken_at)', 'or false)'] },
  entry_takes_unposted: { arm: 'TD-6', why: 'the entry takes the ground\'s first task whether posted or not', db: ['public.hr_tally_take_on_entry(uuid,integer,text)', 'on d.task_id = t.task_id and d.posted', 'on d.task_id = t.task_id and not d.posted'] },
  section_hides_cache: { arm: 'TD-7', why: 'the paid list never says the cache', db: ['public.hr_tally_section(uuid,integer)', "case when k.cache_item is null then '{}'::jsonb", "case when true then '{}'::jsonb"] },
};

async function runArm(db, M, X, id, mutant) {
  await db.query('begin');
  try {
    if (mutant) {
      const [fn, find, repl] = mutant.db;
      const def = String(await one(db, 'select pg_get_functiondef($1::regprocedure)', [fn])).replace(/\r/g, '');
      if (def.split(find).length !== 2) return { harness: `anchor not found once in ${fn}: ${find.slice(0, 80)}` };
      await db.exec(def.replace(find, () => repl));
    }
    return { red: await ARMS[id](db, M, X) };
  } catch (e) { return { red: ['threw: ' + String((e && e.stack) || e).slice(0, 400)] }; }
  finally { await db.query('rollback'); }
}

async function main() {
  const { CharacterSession } = await import('../src/session/character-session.js');
  const { bootReplay } = await import('./schema-replay.mjs');
  const { HARNESS: H } = await import('./hunt-sessions-settle.mjs');
  const { db } = await bootReplay();
  await H.pinDice(db);
  const M = await H.loadEdge(H.ROOT);
  const X = { H, session: () => new CharacterSession({ slot: 0, uid: H.UIDS[0], server: {}, now: () => 1e6, setTimer: () => null, clearTimer: () => {} }), S: await import('../src/session/tally-sections.js'), I: await import('../src/session/tally-intents.js'),
    W: await import('../src/data/refusal-words.js'), WIN: await import('../src/shell/windows/tally.js') };
  let bad = 0;
  if (!process.argv.includes('--selftest')) {
    for (const id of Object.keys(ARMS)) {
      const { red } = await runArm(db, M, X, id, null);
      if (red.length) { bad++; for (const m of red) console.error(`✗ ${id}: ${m}`); } else console.log(`✓ ${id}`);
    }
    console.log(bad ? `tally-daily: ${bad} arm(s) red` : `tally-daily: all ${Object.keys(ARMS).length} arms green`);
  } else {
    for (const [id, m] of Object.entries(MUTANTS)) {
      const r = await runArm(db, M, X, m.arm, m);
      if (r.harness) { bad++; console.error(`✗ ${id}: harness: ${r.harness}`); }
      else if (r.red.length) console.log(`✓ ${m.arm} goes red on ${id}: ${m.why}`);
      else { bad++; console.error(`✗ ${m.arm} stayed GREEN on ${id}: ${m.why}`); }
    }
    console.log(bad ? `tally-daily --selftest: ${bad} mutant(s) survived` : `tally-daily --selftest: all ${Object.keys(MUTANTS).length} mutants killed`);
  }
  process.exit(bad ? 1 : 0);
}

if (isMain(import.meta.url)) main();
