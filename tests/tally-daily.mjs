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
//   TD-4  CACHE    on a cache day the first pay brings the ground's cache (bag, its own ledger row, the claim); the second that day does not;
//                  a bag with room for one new stack and not two pays nothing (bag_full) and moves nothing.
//   TD-5  ON HUNT  a task taken during a hunt: the window the take fell in counts nothing, the next one counts, with the hunt viewed and with
//                  the browser closed; it is paid in town, never on the hunt.
//   TD-6  ENTRY    the opening hunt's own take is still the Cellar's rats, switch on or off; elsewhere it takes a task posted today.
//   TD-7  CLIENT   her window's readers: the row's cache, the daily answer, the paid row's cache; the near grounds first only on the daily board.
// ci-step: economy-selftests | Tally daily - Tamsin's board changes each day, pays one cache a day and is taken from on a hunt
// ci-run: node tests/tally-daily.mjs
// ci-run: node tools/mutant-gate.mjs node tests/tally-daily.mjs --selftest
// Exit: 0 green · 1 a red arm or a missed mutant.
// ════════════════════════════════════════════════════════════════════════
import { isMain } from './_is-main.mjs';
import { TALLY_TASKS, boardFacts } from '../src/data/tally-tasks.js';
import { DANGER_GROUNDS } from '../src/data/danger.js';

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
    /* room for one new stack: the piece and the cache are two */
    const stacks = Number(await one(db, 'select count(*)::text from public.player_inventory where user_id = $1 and slot = 0', [U]));
    await db.query('savepoint td4');
    await db.query('update public.player_state set bank_cap = $2 where user_id = $1 and slot = 0', [U, stacks + 1]);
    const tight = await rpc(db, U, 'select public.hr_tally_claim($1, 0, null)', [U]);
    if (!tight || tight.paid.length || tight.wait !== 'bag_full' || await caches(db, U)) out.push(`with room for one new stack of two she paid ${JSON.stringify(tight)}`);
    await db.query('rollback to savepoint td4');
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
    if (off !== CELLAR || on !== CELLAR) out.push(`the opening hunt takes ${off} with the switch off and ${on} with it on, want ${CELLAR}`);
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
};

/* fn, find, repl on the live body; the arm that must go red. */
export const MUTANTS = {
  board_never_turns: { arm: 'TD-1', why: 'every task is posted every day', db: ['public.hr_tally_board(boolean,integer)', 'else mod(p_day + t.ground_ord, t.turns) <> t.sits end', 'else true end'] },
  board_repeats: { arm: 'TD-1', why: 'the board holds for two days', db: ['public.hr_tally_board(boolean,integer)', 'mod(p_day + t.ground_ord, t.turns)', 'mod(p_day / 2 + t.ground_ord, t.turns)'] },
  off_shows_new: { arm: 'TD-2', why: 'the switch off still posts the new tasks', db: ['public.hr_tally_board(boolean,integer)', 'when not p_on then not t.daily', 'when not p_on then true'] },
  off_takes_on_hunt: { arm: 'TD-2', why: 'the switch off lets a task be taken on a hunt', db: ['public.hr_tally_blocker(uuid,integer,text,text,boolean)', "p_hunting := p_hunting and not public.hr_feature_on('tally_daily', p_user);", 'p_hunting := false;'] },
  takes_unposted: { arm: 'TD-3', why: 'a task sitting the day out is taken', db: ['public.hr_tally_accept(integer,text,text,uuid)', 'where d.task_id = p_task and not d.posted', 'where false'] },
  cache_every_pay: { arm: 'TD-4', why: 'the second pay of the day brings a cache too (the unique index or the count refuses it)', db: ['public.hr_tally_claim(uuid,integer,uuid)', 'and k.day = v_day and k.cache_item is not null)', 'and false)'] },
  cache_unjournalled: { arm: 'TD-4', why: 'the cache moves with no ledger row', db: ['public.hr_tally_claim(uuid,integer,uuid)', "    if v_cache is not null then\n      insert into public.player_inventory as pi (user_id, slot, item_id, qty) values (p_user, p_slot, v_cache, 1)\n        on conflict (user_id, slot, item_id) do update set qty = pi.qty + 1;\n", "    if v_cache is not null then\n      insert into public.player_inventory as pi (user_id, slot, item_id, qty) values (p_user, p_slot, v_cache, 1)\n        on conflict (user_id, slot, item_id) do update set qty = pi.qty + 1;\n    end if;\n    if false then\n"] },
  bag_counts_one: { arm: 'TD-4', why: 'the bag check forgets the cache is a stack', db: ['public.hr_tally_claim(uuid,integer,uuid)', 'if v_stacks + v_new > coalesce(v_cap, 0) then', 'if v_stacks + 1 > coalesce(v_cap, 0) then'] },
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
