#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/perf/memory-hunt.mjs — A HUNT KEPT IN MEMORY, THE FIRST WORKING VERSION (2026-12-24, server load and cost)
//
//   node tools/perf/memory-hunt.mjs [--hours 0.75] [--fixture krell4_L80_deadly_watched]      Linux, PostgreSQL 17 (tools/pg-replay.mjs)
//
// A bench, never a guard and never a server: it answers whether an always-on hunt server is worth building. One party's hunt is read once,
// played by the shipped engine in this process, asked about by its page from memory and saved every --save minutes through the same proven
// commit (hr_hunt_apply_instance). Against it, the same hunt from the same dice saved as the world tick does. It prints
//   SAME    every row a player could own after both ways: equal, or the first difference
//   CRASH   the process forgotten part way between two saves, a new one started from the database: the same rows again
//   COST    database and process CPU a party-hour, closed and with a page open (one check every 16 s, the whole character after each save)
// WHAT IT LEAVES OUT: settings changed mid-hunt, parties of several accounts, the page's own connection, sign-in, and two processes holding one hunt.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { HARNESS } from '../../tests/hunt-sessions-settle.mjs';
import { FIXTURES, lightSwitches } from '../../tests/per-player-cost.mjs';
import { bootPg } from '../pg-replay.mjs';
import { isMain } from '../../tests/_is-main.mjs';

const { ROOT, loadEdge, pinDice, groundsOf, one, q, makeExec } = HARNESS;
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i < 0 ? d : argv[i + 1]; };
const POLL_MS = 16000;

/** One party's hunt in this process: `load` reads it, `play` runs the engine to the next save, `check` answers a page, `save` commits. */
export class MemoryHunt {
  constructor({ exec, M, user, slot, saveMs }) { Object.assign(this, { exec, M, user, slot, saveMs, light: null, run: null, plan: null }); }

  async load(endMs) {
    const { M } = this;
    const plan = await M.HS.readHuntSettle({ exec: this.exec, user: this.user, slot: this.slot, bucket: null, grounds: groundsOf(M), atMs: endMs, minWindowMs: 0 }, 'tick');
    if (plan.answer) throw new Error('no hunt to hold: ' + JSON.stringify(plan.answer.reason));
    this.plan = plan;
    return plan;
  }

  /** The engine, once, to `toMs` or the first thing that must be saved at once. */
  async play(toMs) {
    const { M, plan } = this;
    const notes = M.LK.lookNotes(M.HS.savesNow, plan.fromMs);
    const peers = M.HS.huntPeerKeys(plan.inst, plan.members);
    this.run = await M.HS.proposeHuntSettle(plan, toMs, 0, null, notes.onSwing, undefined, Infinity);
    if (!this.run.out.accrued) throw new Error('the engine paid nothing: ' + this.run.out.reason);
    this.light = M.LK.lightOf(plan.inst, notes.steps, null, peers);
    return this.run.out.settledTo;
  }

  check(nowMs) { return this.light ? this.M.LK.checkFrom(this.light, nowMs) : null; }

  async save() {
    const res = await this.M.HS.commitHuntSettle(this.exec, { ...this.run.commit, tick: true });
    if (!res || res.ok !== true) throw new Error('the save was refused: ' + JSON.stringify(res).slice(0, 300));
    this.run = null;
  }
}

/** What a player could own of the hunt, less what names the moment it was saved. */
async function holdings(db, fx) {
  const us = fx.heroes.map((h) => h[0]); const ss = fx.heroes.map((h) => h[1]);
  const mine = '(user_id, slot) in (select * from unnest($1::uuid[], $2::int[]))';
  const drop = (rows, keys) => rows.map((r) => Object.fromEntries(Object.entries(r).filter(([k]) => !keys.includes(k))));
  return {
    state: drop(await q(db, `select * from public.player_state where ${mine} order by user_id, slot`, [us, ss]), ['version', 'updated_at', 'created_at', 'last_seen_at']),
    skills: await q(db, `select user_id, slot, skill_id, xp from public.player_skills where ${mine} order by 1, 2, 3`, [us, ss]),
    bag: await q(db, `select user_id, slot, item_id, qty from public.player_inventory where ${mine} order by 1, 2, 3`, [us, ss]),
    ledger: await q(db, `select slot, kind, intent, sum(gold)::text as gold, count(*) filter (where false) as n from public.player_ledger where ${mine} group by 1, 2, 3 order by 1, 2, 3`, [us, ss]),
    gold: await q(db, 'select user_id, gold from public.account_wallet where user_id = any ($1::uuid[]) order by 1', [us]),
    pieces: await q(db, `select user_id, found_slot, base, slot, item_level, rarity, traits, signature, at_ms from public.trait_pieces where user_id = any ($1::uuid[]) order by at_ms, found_slot, base`, [us]),
    tally: drop(await q(db, `select * from public.hunt_session_tally where ${mine} order by user_id, slot`, [us, ss]), ['ledger_hwm', 'updated_at', 'report', 'session_id']),
    world: await q(db, 'select i.world, i.world_swing, i.settled_to from public.hunt_instances i join public.hunt_sessions h on h.instance_id = i.id where h.id = $1', [fx.sids[0]]),
  };
}
const diff = (a, b) => { const all = []; for (const k of Object.keys(a)) if (!isDeepStrictEqual(a[k], b[k])) { const i = a[k].findIndex((r, n) => !isDeepStrictEqual(r, b[k][n])); const x = a[k][i] || {}; const y = b[k][i] || {};
  all.push(`${k}[${i}] ` + Object.keys({ ...x, ...y }).filter((c) => !isDeepStrictEqual(x[c], y[c])).map((c) => `${c}: ${JSON.stringify(x[c])?.slice(0, 80)} / ${JSON.stringify(y[c])?.slice(0, 80)}`).join(', ')); } return all.join(' | ') || null; };

async function main() {
  const name = opt('fixture', 'krell4_L80_deadly_watched'); const TOTAL = Math.round(Number(opt('hours', 0.75)) * 60) * 60000;
  const { db } = await bootPg({}); const M = await loadEdge(ROOT);
  await pinDice(db);
  const pid = Number(await one(db, 'select pg_backend_pid()'));
  const dbMs = () => Number(readFileSync(`/proc/${pid}/schedstat`, 'utf8').split(' ')[0]) / 1e6;
  const cpu = () => { const u = process.cpuUsage(); return (u.user + u.system) / 1000; };
  await db.query('begin'); await lightSwitches(db);
  const fx = await FIXTURES[name].build(db, M);
  for (const [u, s] of fx.heroes) await db.query(`insert into public.hero_talents (user_id, slot, weapons, hearth) select $1::uuid, $2::int, s->'weapons', s->'hearth' from (select public.hr_talent_now($1::uuid, $2::int) s) x
    on conflict (user_id, slot) do update set weapons = excluded.weapons, hearth = excluded.hearth`, [u, s]);
  await db.query(`update public.hunt_sessions set entered_at = now() - make_interval(secs => $2 + 60), hunt_from = date_trunc('second', now()) - make_interval(secs => $2), settled_to = date_trunc('second', now()) - make_interval(secs => $2),
    next_swing_at = date_trunc('second', now()) - make_interval(secs => $2) where id = any ($1::uuid[])`, [fx.sids, TOTAL / 1000 + 60]);
  await db.query('update public.hunt_instances i set settled_to = h.settled_to, next_swing_at = h.settled_to from public.hunt_sessions h where h.instance_id = i.id and h.id = any ($1::uuid[])', [fx.sids]);
  await db.query('commit'); await db.exec('analyze');
  const [user, slot] = fx.heroes[0]; const exec = makeExec(db);
  const at = async () => Number(await one(db, 'select floor(extract(epoch from settled_to) * 1000)::bigint from public.hunt_sessions where id = $1', [fx.sids[0]]));
  const start = await at(); const end = start + TOTAL; const seq = await q(db, 'select last_value::text as v, is_called as c from public.hr_test_uuid_seq');
  const inPlace = async (fn) => { await db.query('begin'); await db.query(`select setval('public.hr_test_uuid_seq', $1::bigint, $2::boolean)`, [seq[0].v, seq[0].c]); try { return await fn(); } finally { await db.query('rollback'); } };
  const cost = (d, p, saves) => ({ saves, db: Math.round(d / (TOTAL / 3600000)), process: Math.round(p / (TOTAL / 3600000)) });

  const today = async (step) => inPlace(async () => {
    const d0 = dbMs(); const p0 = cpu(); let saves = 0;
    for (let now = start + step; now <= end; now += step) for (let i = 0; await at() < now && i < 40; i++) { const v = await M.HS.settleHunt({ exec, user, slot, mode: 'tick', grounds: groundsOf(M), atMs: now, budget: M.HS.engineBudget(1e9, null, () => 0) });
      if (v.outcome !== 'paid') throw new Error(`today at ${now - start}: ${v.outcome}/${v.reason}`); saves += 1; if (v.ended) break; }
    const c = cost(dbMs() - d0, cpu() - p0, saves);
    return { ...c, holdings: await holdings(db, fx) };
  });
  const memory = async ({ saveMs, watched = false, crash = 0 }) => inPlace(async () => {
    const d0 = dbMs(); const p0 = cpu(); let saves = 0; let checks = 0; let seen = 0; let crashes = 0; let bytes = 0;
    let hunt = new MemoryHunt({ exec, M, user, slot, saveMs });
    let from = start;
    while (from < end) {
      await hunt.load(end);
      const to = await hunt.play(Math.min(from + saveMs, end));
      if (crash && ++seen === crash) { crashes += 1; hunt = new MemoryHunt({ exec, M, user, slot, saveMs }); continue; }   // everything since the last save is forgotten here
      if (watched) for (let now = from + POLL_MS; now < to; now += POLL_MS) if (hunt.check(now)) checks += 1;
      await hunt.save(); saves += 1;
      if (watched) bytes += JSON.stringify((await exec(M.HS.HUNT_STATE_SQL, [user, slot]))[0].state).length;
      from = to;
    }
    const c = cost(dbMs() - d0, cpu() - p0, saves);
    return { ...c, checks, crashes, kb: Math.round(bytes / 1024), holdings: await holdings(db, fx) };
  });
  const show = (what, r) => console.log(`${what.padEnd(44)} saves ${String(r.saves).padStart(3)}   database ${String(r.db).padStart(5)} ms   process ${String(r.process).padStart(5)} ms a party-hour${r.checks ? `   ${r.checks} checks from memory` : ''}`);
  await today(180000);   // warm
  const base = await today(90000); show('today, closed, saved every 90 s', base);
  const three = await today(180000); show('today, closed, saved every 3 min', three);
  const said = [['90 s against 3 min, today', diff(base.holdings, three.holdings)]];
  let ten = null;
  for (const min of [3, 5, 10]) for (const watched of [false, true]) {
    const r = await memory({ saveMs: min * 60000, watched });
    show(`memory, ${watched ? 'page open' : 'closed'}, saved every ${min} min`, r);
    if (min === 10 && !watched) ten = r;
    said.push([`${min} min ${watched ? 'page open' : 'closed'}`, diff(base.holdings, r.holdings)]);
  }
  const fell = await memory({ saveMs: 600000, crash: 3 });
  said.push([`a crash in the third stretch (${fell.crashes}), against 10 min without one`, diff(ten.holdings, fell.holdings)]);
  for (const [what, d] of said) console.log(`${d ? '✗ DIFFERS' : '✓ SAME'}  ${what}${d ? ': ' + d : ''}`);
  await db.close(); process.exit(said.some(([, d]) => d) ? 1 : 0);
}
if (isMain(import.meta.url)) await main();
