#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/hunt-look.mjs — A WATCHED HUNT SIMULATED ONCE BETWEEN SAVES PLAYS THE SAME HUNT
// (supabase/functions/hr-accrue/hunt-look.js, supabase/migrations/1618-hunt-look-ahead.sql)
//
//   node tests/hunt-look.mjs [--only krell]     the guard
//   node tests/hunt-look.mjs --mutate [--what round]   every planted defect must go RED
//
// mutant-anchors: supabase/functions/hr-accrue/hunt-look.js supabase/functions/hr-accrue/hunt-settle.js supabase/migrations/1618-hunt-look-ahead.sql
//
// ci-step: db-replay-14 | Hunt look-ahead - a watched hunt simulated once between saves plays, checks and pays exactly the same hunt
// ci-run: node tests/hunt-look.mjs
// ci-run: node tools/mutant-gate.mjs node tests/hunt-look.mjs --mutate
//
// On the replayed chain with the shipped edge, the release's drop switches lit. Every hunt is played TWICE from one savepoint on the same
// dice: the look-ahead off (each check replays the hunt from its last save, the rule before 1618), then on.
//   PARITY   ★ per-player-cost's fours, a lone hero and a climb, on several dice: every check both ways name the same swing, clock and world
//              hash; after both are saved to one instant, every row a player could own is equal: XP, skills, gold, bag, gear, hp, tally,
//              the world. And no poll saves later with the look-ahead than without it (a death, a Level or a rare drop is told as soon)
//   ONCE     ★ the look-ahead simulates each saved second once (at most 1.05 of the span), where the replaying rule needs over 3
//   SPAN     ★ a closed hunt saved every 3 minutes (one settle's longest span) holds every row one saved every 90 s does
//   CUT      ★ and so does one whose every engine run the cut stops part way (hunt-settle.js HUNT_RUN_CUT_MS)
//   TEXT     ★ the world's text and hash, written without a copy, are the long way's to the byte at every swing of real fights
//   LEVEL    ★ a hero that gains a Level between two polls, mid-window: the save lands at the very poll it does without the look-ahead, from the
//              stored run (no engine), and holds the same rows
//   BOSS     ★ a boss's kill is saved at the first poll after it, from the stored run, and the hunt viewed or closed holds the same rows
//   NOTES    ★ a death, a boss killed, a certain end and a gain each end the kept checks at their own swing, and the run at the first swing past the ask
//   MOVED    ★ a hero's row written behind the version's back while a save is stored: the stored save is NOT used, the hunt settles on the
//              new input, as it would have with the look-ahead off
//   MATE     ★ a friend's setting pressed and a Leave pending: the next poll reads whole
//   TICK     ★ the browser closes and the world tick saves: the stored save is dead, nothing is paid twice
//   GRACE    ★ the tick leaves a watched hunt to its own page for one poll past the flush (1619), on both rosters
//   OLD DB   ★ a database without 1618 (42883): the poll settles as before
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync, mkdtempSync, cpSync, rmSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { isDeepStrictEqual } from 'node:util';
import { HARNESS } from './hunt-sessions-settle.mjs';
import { FIXTURES as COST, HEAVY_FOUR, oneAccountFour, lightSwitches } from './per-player-cost.mjs';
import { bootReplay } from './schema-replay.mjs';
import { isMain } from './_is-main.mjs';
import { huntAccrual } from './hunt-fixture.mjs';
import { accrueHunt } from '../supabase/functions/hr-accrue/accrue-hunt.js';
import * as WS from '../src/core/hunt/world-state.js';
import { worldHash, worldKey } from '../src/core/hunt-track.js';
import { MONSTERS } from '../src/data/monsters.js';

const { ROOT, loadEdge, pinDice, one, q, makeExec, groundsOf } = HARNESS;
const POLL_MS = 16000;   // src/session/config.js huntPollMs
const OFF_MS = 37;       // a real poll never lands on a swing's own instant
const argv = process.argv.slice(2);

/* per-player-cost's fixtures, and a strong four on a ground whose boss it fells within minutes (Chief Coppercap) */
const BOSS_FOUR = 'boss4_L80_coppercap_warrens';
const FIXTURES = { ...COST, [BOSS_FOUR]: { build: (db, M) => oneAccountFour(db, M, { ...HEAVY_FOUR, hunt: 'coppercap_warrens' }, 800) } };
const PLAN = Object.freeze([
  ['krell4_L80_deadly_watched', [0, 5]], ['party4_L20_millrace_sewer', [0, 3]], ['supply4_L50_hasks_ford_deadly', [0]],
  ['tower4_L80_climb', [0]], ['lone_L10_meadowbrook_thicket', [0, 4]],
]);

/** The world's text and hash as they are written now, against the long way round (a full copy, its JSON, the JSON read back). */
export function textDiff(world, ws = WS) {
  const long = JSON.stringify(ws.encode(world));
  return ws.encodeText(world) !== long ? 'encodeText is not the text of encode' : worldKey(world) !== worldHash(long) ? 'worldKey is not worldHash of the text' : null;
}
/** textDiff at every swing of real fights played by the engine: worlds in hand, not read back from a row. */
function texts() {
  let bad = null; let n = 0;
  for (const activeId of ['wolf', 'goblin', ...Object.keys(MONSTERS).filter((k) => MONSTERS[k].boss).slice(0, 3)].filter((k) => MONSTERS[k])) {
    const engine = { accrueHunt: (a) => accrueHunt({ ...a, onSwing: ({ world }) => { n += 1; bad = bad || textDiff(world); return bad !== null; } }) };
    for (let seed = 1; seed <= 8; seed++) huntAccrual({ activeKind: 'combat', activeId, accruedToMs: 1000000, nowMs: 2200000, seed, hp: 4000, levelXp: 5e6,
      skills: { defence: 5e6, sword: 5e6, hitpoints: 5e6 }, items: {} }, { engine });
  }
  return { bad: bad || (n < 500 ? `only ${n} worlds compared` : null), n };
}

/** Everything a player could own or see of the hunt, less what names the moment it was saved. */
async function holdings(db, fx) {
  const rows = async (sql) => (await q(db, sql, [fx.heroes.map((h) => h[0]), fx.heroes.map((h) => h[1])]));
  const mine = '(user_id, slot) in (select * from unnest($1::uuid[], $2::int[]))';
  const less = (r, keys) => { const o = { ...r }; for (const k of keys) delete o[k]; return o; };
  return {
    state: (await rows(`select * from public.player_state where ${mine} order by user_id, slot`)).map((r) => less(r, ['version', 'updated_at', 'created_at', 'last_seen_at'])),
    skills: await rows(`select user_id, slot, skill_id, xp from public.player_skills where ${mine} order by 1, 2, 3`),
    bag: await rows(`select user_id, slot, item_id, qty from public.player_inventory where ${mine} order by 1, 2, 3`),
    gear: await rows(`select user_id, slot, equip_slot, item_id from public.player_equipment where ${mine} order by 1, 2, 3`),
    gold: await q(db, 'select user_id, gold from public.account_wallet where user_id = any ($1::uuid[]) order by 1', [fx.heroes.map((h) => h[0])]),
    pieces: await q(db, `select user_id, found_slot, base, slot, item_level, rarity, traits, signature, depth, kill_unit, at_ms from public.trait_pieces
      where user_id = any ($1::uuid[]) order by at_ms, found_slot, base`, [fx.heroes.map((h) => h[0])]),
    ledger: await rows(`select user_id, slot, sum(gold)::text as gold, sum(xp)::text as xp from public.player_ledger where ${mine} group by 1, 2 order by 1, 2`),
    tally: (await rows(`select * from public.hunt_session_tally where ${mine} order by user_id, slot`)).map((r) => less(r, ['ledger_hwm', 'updated_at', 'report', 'session_id'])),
    instance: await q(db, `select i.world, i.world_swing, i.settled_to from public.hunt_instances i join public.hunt_sessions h on h.instance_id = i.id where h.id = $1`, [fx.sids[0]]),
    sessions: (await q(db, `select settled_to, swing_index, ended_at, end_reason from public.hunt_sessions where id = any ($1::uuid[]) order by slot, user_id`, [fx.sids])),
  };
}

/** Play `polls` watched polls from the hunt as it stands, then save it all. `look`: the look-ahead on. `at(k)`: something done before poll k. */
async function play(db, M, fx, { polls, look, at = null, exec = makeExec(db) }) {
  const [u, s] = fx.heroes[0];
  const start = Number(await one(db, 'select floor(extract(epoch from settled_to) * 1000)::bigint from public.hunt_sessions where id = $1', [fx.sids[0]]));
  const kinds = []; let sim = 0; let simMs = 0; let spanMs = 0; let first = true; let from = start; let put = null; let kind = null;
  const seen = async (text, params) => {
    const r = await exec(text, params);
    if (/hr_hunt_look\(/.test(text)) kind = r[0].look.look;
    if (/hr_hunt_look_put/.test(text)) put = JSON.parse(params[6]).settle.to;
    return r;
  };
  const out = []; let held = null; let n = 0;
  for (let k = 1; k <= polls; k++) {
    if (at) await at(k);
    put = null; kind = null; n = k;
    const now = start + k * POLL_MS + OFF_MS;
    const v = await M.HS.settleHunt({ exec: seen, user: u, slot: s, mode: 'settle', bucket: null, project: true, live: true, confirm: true, look,
      /* a save lands on the swing after the ask, up to 2 s on: the 15 s floor would turn the next poll away by the look-ahead's clock (the ask's), never by the
         plain read's (the wall's, minutes on), so it stands under both */
      minWindowMs: 13000, grounds: groundsOf(M), atMs: now, ...(held === null ? {} : { have: held }) });
    if (v.outcome !== 'paid' && v.outcome !== 'confirmed') { out.push({ k, outcome: v.outcome, reason: v.reason }); break; }
    if (v.body.state && Number.isSafeInteger(v.body.version)) held = v.body.version;
    kinds.push(kind);
    /* what this poll simulated: the look-ahead's whole span, nothing for a stored answer, or the window from the last save */
    sim += put ? Date.parse(put) - from : kind === 'check' || kind === 'paid' ? 0 : v.body.hunt_check.settled_to_ms - from;
    /* counted over whole save cycles, past the walk in (a hunt with no world yet has nothing to look ahead from) */
    if (v.outcome === 'paid') {
      const to = v.body.hunt_check.settled_to_ms;
      if (!first) { simMs += sim; spanMs += to - from; }
      first = false; sim = 0; from = to;
    }
    const c = v.body.hunt_check;
    out.push({ k, outcome: v.outcome, ended: !!v.ended, swing: c.world_swing, clock: c.settled_to_ms, hash: c.world_hash, seeds: c.seeds, behind: v.body.hunt_behind_ms || 0, saved: from });
    if (v.ended) break;
  }
  const last = start + n * POLL_MS + OFF_MS;
  if (!out[out.length - 1].ended) await M.HS.settleHunt({ exec: seen, user: u, slot: s, mode: 'settle', bucket: null, grounds: groundsOf(M), atMs: last, minWindowMs: 0 });
  return { start, polls: out, kinds, simMs, spanMs, holdings: await holdings(db, fx) };
}

const firstDiff = (a, b, at = '') => {
  if (isDeepStrictEqual(a, b)) return null;
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) { const d = firstDiff(a[k], b[k], `${at}.${k}`); if (d) return d; }
  }
  return `${at}: ${JSON.stringify(a)?.slice(0, 120)} / ${JSON.stringify(b)?.slice(0, 120)}`;
};

/* The hunt set back `secs`, so its polls are all in the past. */
async function backdate(db, fx, secs) {
  const t = `date_trunc('second', now() - make_interval(secs => ${Number(secs)}))`;
  await db.query(`update public.hunt_sessions set entered_at = ${t} - interval '1 minute', hunt_from = ${t}, settled_to = ${t}, next_swing_at = ${t} where id = any ($1::uuid[])`, [fx.sids]);
  await db.query(`update public.hunt_instances i set settled_to = ${t}, next_swing_at = ${t} from public.hunt_sessions h where h.instance_id = i.id and h.id = any ($1::uuid[])`, [fx.sids]);
}

export async function suite(M, db, { only = null, quick = false } = {}) {
  const fails = []; const say = [];
  const arm = (label, bad, detail = '') => { console.log(`  ${bad ? 'RED' : 'ok '}  ${label}  ${bad || detail}`); if (bad) fails.push(label + ': ' + bad); };
  let dice0 = await q(db, 'select last_value::text as v, is_called as c from public.hr_test_uuid_seq');
  const rewind = (n = 0) => db.query(`select setval('public.hr_test_uuid_seq', $1::bigint, $2::boolean)`, [String(BigInt(dice0[0].v) + BigInt(n)), dice0[0].c]);
  const inPlace = async (sp, fn) => { await db.query(`savepoint ${sp}`); try { return await fn(); } finally { await db.query(`rollback to savepoint ${sp}`); } };
  const POLLS = quick ? 14 : 26;
  await db.query('begin');
  try {
    await lightSwitches(db);
    for (const [name, dice] of PLAN) {
      if (only && !name.includes(only)) continue;
      for (const offset of quick ? dice.slice(0, 1) : dice) {
        await rewind(offset);
        await inPlace('fx', async () => {
          const fx = await FIXTURES[name].build(db, M);
          await backdate(db, fx, (POLLS + 3) * (POLL_MS / 1000));
          const seq = await q(db, 'select last_value::text as v, is_called as c from public.hr_test_uuid_seq');
          const both = {};
          for (const look of [false, true]) {
            await db.query(`select setval('public.hr_test_uuid_seq', $1::bigint, $2::boolean)`, [seq[0].v, seq[0].c]);
            both[look] = await inPlace('way', () => play(db, M, fx, { polls: POLLS, look }));
          }
          const climb = name.startsWith('tower');   // a room falls inside almost every poll: each saves at once, nothing is left to store
          const a = both.false; const b = both.true; const tag = `${name} +${offset}`;
          let bad = null; let checks = 0;
          for (const [i, x] of a.polls.entries()) {
            const y = b.polls[i];
            if (!y) { bad = `poll ${x.k} is missing with the look-ahead`; break; }
            if (x.outcome === 'confirmed' && y.outcome === 'confirmed') { checks++; bad = firstDiff({ s: x.swing, c: x.clock, h: x.hash, d: x.seeds }, { s: y.swing, c: y.clock, h: y.hash, d: y.seeds }, `poll ${x.k}`); }
            if (x.outcome !== 'confirmed' && x.outcome !== 'paid') bad = firstDiff(x, y, `poll ${x.k}`);
            if (bad) break;
          }
          if (!bad && a.polls.length !== b.polls.length) bad = `${a.polls.length} polls without, ${b.polls.length} with`;
          if (!bad && checks < 4 && !climb) bad = `only ${checks} checks compared`;
          arm(`PARITY checks ${tag}`, bad, `${checks} checks equal, ${b.polls.filter((p) => p.outcome === 'paid').length} saves (${a.polls.filter((p) => p.outcome === 'paid').length} without)`);
          arm(`PARITY holdings ${tag}`, firstDiff(a.holdings, b.holdings), 'every row equal');
          arm(`TEXT ${tag}`, textDiff(WS.decodeStored(typeof b.holdings.instance[0].world === 'string' ? JSON.parse(b.holdings.instance[0].world) : b.holdings.instance[0].world)));
          const late = b.polls.find((y, i) => y.outcome === 'confirmed' && a.polls[i].outcome === 'paid' && a.polls[i].saved - (i ? a.polls[i - 1].saved : a.start) < 88000
            && !(b.polls[i - 1] && b.polls[i - 1].saved > (a.polls[i - 1] ? a.polls[i - 1].saved : a.start)));
          arm(`PARITY told as soon ${tag}`, late ? `poll ${late.k} saved without the look-ahead and only checked with it` : null);
          const r = (x) => (x.spanMs ? x.simMs / x.spanMs : 0);
          arm(`ONCE ${tag}`, r(b) > 1.05 ? `simulated ${r(b).toFixed(2)}x the span: ${b.kinds.join(' ')}` : !climb && (!b.kinds.includes('check') || !b.kinds.includes('paid')) ? 'no stored answer was used: ' + b.kinds.join(' ') : null,
            `${r(b).toFixed(2)}x the span simulated, ${r(a).toFixed(2)}x without`);
        });
      }
    }
    if (!only || only === 'text') { const text = texts(); arm('TEXT', text.bad, `${text.n} worlds, their text and hash as before to the byte`); }
    if (!only || only === 'notes') notes(M, arm);
    if (!only || only === 'boss') await boss(db, M, { arm, rewind, inPlace });
    if (!only || only === 'span') await spans(db, M, { arm, rewind, inPlace });
    if (!only || only === 'rules') await rules(db, M, { arm, rewind, inPlace });
  } finally { await db.query('rollback'); }
  return { fails, say };
}

/* THE NOTES a run keeps: a check for every swing until something must save at once, and the run's end at the first swing past the ask then. */
function notes(M, arm) {
  let world = null;   // one the engine played
  huntAccrual({ activeKind: 'combat', activeId: 'wolf', accruedToMs: 1000000, nowMs: 1060000, seed: 1, hp: 4000, levelXp: 5e6, skills: { defence: 5e6, sword: 5e6, hitpoints: 5e6 }, items: {} },
    { engine: { accrueHunt: (a) => accrueHunt({ ...a, onSwing: (at) => { world = at.world; return true; } }) } });
  const swing = (o) => ({ world, atMs: 100, events: [], ending: false, gained: false, ...o });
  const due = (o) => { const n = M.LK.lookNotes(M.HS.savesNow, 300); const stops = [n.onSwing(swing()), n.onSwing(swing({ atMs: 200, ...o })), n.onSwing(swing({ atMs: 300, ...o }))]; return `${n.steps.length} ${n.due()} ${stops.join()}`; };
  const stood = (kind) => ({ world: { ...world, units: [...world.units, { ...world.units[0], id: 9999, kind }] }, events: [{ type: 'hit' }, { type: 'kill', t: 9999 }] });
  const want = { quiet: [{ events: [{ type: 'hit' }] }, '3 false false,false,false'], 'a kill': [stood('wolf'), '3 false false,false,false'], 'a boss killed': [stood('chief_coppercap'), '1 true false,false,true'], death: [{ events: [{ type: 'hit' }, { type: 'death' }] }, '1 true false,false,true'],
    ending: [{ ending: true }, '1 true false,false,true'], gained: [{ gained: true }, '1 true false,false,true'] };
  const bad = Object.entries(want).filter(([, [o, w]]) => due(o) !== w).map(([k, [o, w]]) => `${k}: ${due(o)}, want ${w}`);
  arm('NOTES', bad.join(' | ') || null, 'a death, a boss killed, an end and a gain each end the quiet at their own swing, a lesser kill none');
}

/* A BOSS KILLED (Tyler 2026-12-23: Chief Coppercap's loot came with the flush, a minute on): the first poll after his death saves, from the stored run with
   the look-ahead and from the poll's own without it, and both ways hold the rows of the hunt saved by the world tick alone (the browser closed). */
async function boss(db, M, { arm, rewind, inPlace }) {
  const POLLS = 22; const out = {}; let deaths = []; let k = 0;
  for (const way of ['kills', false, true, 'closed']) {
    await rewind();
    await inPlace('fx', async () => {
      const fx = await FIXTURES[BOSS_FOUR].build(db, M);
      await backdate(db, fx, (POLLS + 3) * (POLL_MS / 1000));
      const [u, s] = fx.heroes[0];
      const start = Number(await one(db, 'select floor(extract(epoch from settled_to) * 1000)::bigint from public.hunt_sessions where id = $1', [fx.sids[0]]));
      const last = start + POLLS * POLL_MS + OFF_MS;
      /* a mate's save four polls before his death: the flush is then due after it, so nothing but the kill saves poll k */
      const mate = async (j) => {
        if (j !== k - 4) return;
        const v = await M.HS.settleHunt({ exec: makeExec(db), user: fx.heroes[1][0], slot: fx.heroes[1][1], mode: 'tick', grounds: groundsOf(M), atMs: start + j * POLL_MS + OFF_MS - 20000 });
        if (v.outcome !== 'paid') throw new Error('the mate did not save: ' + v.outcome + '/' + v.reason);
      };
      if (way === false || way === true) { out[way] = await play(db, M, fx, { polls: POLLS, look: way, at: mate }); return; }
      for (let now = Math.min(start + 90000, last); ; now = Math.min(now + 90000, last)) {
        const v = await M.HS.settleHunt({ exec: makeExec(db), user: u, slot: s, bucket: null, grounds: groundsOf(M), atMs: now, minWindowMs: 0,
          ...(way === 'kills' ? { mode: 'settle', live: true, project: true } : { mode: 'tick' }) });
        if (v.outcome !== 'paid') throw new Error(`${way} at ${now - start} ms: ${v.outcome}/${v.reason}`);
        if (way === 'kills') deaths = deaths.concat((v.body.hunt_events || []).filter((e) => e.type === 'kill' && (MONSTERS[(v.body.hunt_units[e.t] || [])[0]] || {}).boss === true).map((e) => e.atMs - start));
        if (now >= last) break;
      }
      if (way === 'kills' && deaths.length) k = Math.ceil((deaths[0] - OFF_MS) / POLL_MS);
      if (way === 'closed') out.closed = { holdings: await holdings(db, fx) };
    });
  }
  const at = (x) => x.polls[k - 1] || {};
  const early = k > 5 && [false, true].every((w) => at(out[w]).outcome === 'paid' && at(out[w]).clock - (out[w].start + (k - 4) * POLL_MS + OFF_MS - 20000) < 88000);
  arm('BOSS', !deaths.length ? 'no boss fell' : !early ? `he fell ${deaths[0]} ms in and poll ${k} answered ${at(out.false).outcome} without the look-ahead, ${at(out.true).outcome} with it`
    : out.true.kinds[k - 1] !== 'paid' ? 'his save was not the stored run: ' + out.true.kinds.join(' ') : firstDiff(out.closed.holdings, out.true.holdings) || firstDiff(out.closed.holdings, out.false.holdings),
  `he fell ${deaths[0]} ms in, saved at poll ${k}; the same rows closed, checked and stored: ${out.true.kinds.join(' ')}`);
}

/* A CLOSED HUNT, saved by the world tick every 90 s, every 180 s, and by an engine the run's cut stops every half minute or so: one hunt. */
async function spans(db, M, { arm, rewind, inPlace }) {
  const TOTAL = 720000; const LONG = M.HS.HUNT_SETTLE_SPAN_MS;
  for (const name of ['krell4_L80_deadly_closed', 'party4_L20_millrace_sewer', 'supply4_L50_hasks_ford_deadly']) {
    const way = async (step, budget = null) => {
      await rewind();
      return inPlace('fx', async () => {
        const fx = await FIXTURES[name].build(db, M);
        await backdate(db, fx, TOTAL / 1000 + 60);
        const [u, s] = fx.heroes[0];
        const at = async () => Number(await one(db, 'select floor(extract(epoch from settled_to) * 1000)::bigint from public.hunt_sessions where id = $1', [fx.sids[0]]));
        const start = await at(); let saves = 0;
        for (let now = start + step; now <= start + TOTAL; now += step) {
          for (let i = 0; await at() < now; i++) {
            const v = await M.HS.settleHunt({ exec: makeExec(db), user: u, slot: s, mode: 'tick', grounds: groundsOf(M), atMs: now, budget: budget ? budget() : M.HS.engineBudget(1e9, null, () => 0) });
            if (v.outcome !== 'paid' || i > 40) throw new Error(`${name} at ${now - start} ms: ${v.outcome}/${v.reason}`);
            saves += 1;
          }
        }
        return { saves, holdings: await holdings(db, fx) };
      });
    };
    const base = await way(90000);
    const three = await way(LONG);
    arm(`SPAN ${name}`, three.saves !== TOTAL / LONG ? `${three.saves} saves of ${LONG / 60000} minutes` : firstDiff(base.holdings, three.holdings), `${three.saves} saves hold every row ${base.saves} do`);
    /* a clock that says each swing took 60 ms: the cut stops a run about every 17 swings */
    const slow = await way(LONG, () => { let t = 0; return M.HS.engineBudget(1e9, null, () => (t += 60)); });
    arm(`CUT ${name}`, slow.saves < 15 ? `the cut stopped nothing: ${slow.saves} saves` : firstDiff(base.holdings, slow.holdings), `${slow.saves} saves of a run cut short hold them too`);
  }
}

/* A four on a quiet ground, for the arms that move something under a stored look-ahead. */
async function rules(db, M, { arm, rewind, inPlace }) {
  const name = 'party4_L20_millrace_sewer';
  const both = async (at) => {
    const out = {};
    for (const look of [false, true]) {
      await rewind();
      await inPlace('fx', async () => {
        const fx = await FIXTURES[name].build(db, M);
        await backdate(db, fx, 18 * (POLL_MS / 1000));
        out[look] = await play(db, M, fx, { polls: 15, look, at: (k) => at(k, fx) });
      });
    }
    return out;
  };
  /* hero 1 left a little short of a Level: by how much, from what the same four earns in a plain play of the same dice */
  let short = 0;
  const xpOf = (fx) => one(db, 'select level_xp from public.player_state where user_id = $1 and slot = $2', fx.heroes[0]).then(Number);
  await rewind();
  await inPlace('fx', async () => {
    const fx = await FIXTURES[name].build(db, M);
    await backdate(db, fx, 18 * (POLL_MS / 1000));
    const was = await xpOf(fx);
    await play(db, M, fx, { polls: 10, look: false });
    short = await xpOf(fx) - was;
  });
  const level = await both(async (k, fx) => { if (k === 1) await db.query('update public.player_state set level_xp = $3 where user_id = $1 and slot = $2', [...fx.heroes[0], M.XP.charXpForLevel(21) - short]); });
  const savedAt = (x) => x.polls.filter((p) => p.outcome === 'paid').map((p) => p.k).join(',');
  const early = level.true.polls.find((p, i, all) => p.outcome === 'paid' && level.true.kinds[i] === 'paid' && p.saved - Math.max(level.true.start, ...all.slice(0, i).map((x) => x.saved)) < 88000);
  arm('LEVEL', savedAt(level.false) !== savedAt(level.true) ? `saved at polls ${savedAt(level.true)}, without the look-ahead at ${savedAt(level.false)}` : !early ? `no stored save landed before the flush (saves at polls ${savedAt(level.true)}, ${short} short): ${level.true.kinds.join(' ')}`
    : firstDiff(level.false.holdings, level.true.holdings), `saves at polls ${savedAt(level.true)}: ${level.true.kinds.join(' ')}`);

  /* the walk in is saved at poll 6 and poll 7 looks ahead; the change lands before poll 9 */
  const moved = await both(async (k, fx) => { if (k === 9) await db.query(`update public.player_skills set xp = xp * 9 + 50000 where user_id = $1 and slot = $2 and skill_id in ('defence', 'ranged', 'melee', 'magic')`, fx.heroes[1]); });
  arm('MOVED', moved.true.kinds.indexOf('paid') >= 0 && moved.true.kinds.indexOf('paid') < 12 ? 'a stored save was paid on inputs that moved: ' + moved.true.kinds.join(' ')
    : firstDiff(moved.false.holdings, moved.true.holdings), moved.true.kinds.join(' '));

  const mate = await both(async (k, fx) => { if (k === 9) await db.query(`update public.hunt_sessions set leave_at = now() + interval '1 hour', version = version + 1 where id = $1`, [fx.sids[1]]); });
  arm('MATE', mate.true.kinds[7] !== 'check' ? 'no check was stored to begin with' : mate.true.kinds.slice(8).some((x) => x !== 'read') ? 'a poll with a Leave pending was answered from the store: ' + mate.true.kinds.join(' ')
    : firstDiff(mate.false.holdings, mate.true.holdings), mate.true.kinds.join(' '));

  /* A TAVERN ROUND RUNNING (1629): its window is read an hour ahead of now, so its end moves with every ask (here by hand: this clock stands
     still); past the stored span it changes nothing, and the stored save must still be paid */
  const plain = await both(async () => {});
  const round = await both(async (k, fx) => {
    if (k === 1) {
      await db.query(`update public.hr_feature_switches set scope = 'everyone' where switch_id = 'round_bonus'`);
      await db.query(`insert into public.account_round_hours (user_id, from_at, until_at, pm) values ($1, now() - interval '2 hours', now() + interval '1 minute', 1050)`, [fx.heroes[0][0]]);
    } else await db.query(`update public.account_round_hours set until_at = now() + make_interval(mins => $2) where user_id = $1`, [fx.heroes[0][0], k]);
  });
  arm('ROUND', !round.true.kinds.includes('paid') ? 'no stored save was paid while a round ran: ' + round.true.kinds.join(' ')
    : !firstDiff(plain.false.holdings, round.false.holdings) ? 'the round changed nothing' : firstDiff(round.false.holdings, round.true.holdings), round.true.kinds.join(' '));

  /* THE PAGE SAVES FIRST (1619): both rosters leave a hunt open in a client to its page for a poll past the flush, and a closed one flush x fold_windows */
  await inPlace('fx', async () => {
    const fx = await FIXTURES[name].build(db, M);
    const taken = async (fn, behindS, seen) => {
      let n = 0;
      await inPlace('r', async () => {
        await backdate(db, fx, behindS);
        await db.query('delete from public.hunt_tick_lease'); await db.query('delete from public.character_presence');
        if (seen) await db.query('insert into public.character_presence (user_id, slot, seen_at) select h.user_id, h.slot, now() from public.hunt_sessions h where h.id = any ($1::uuid[])', [fx.sids]);
        n = Number(await one(db, `select count(*) from public.${fn} r where r.session_id = any ($1::uuid[])`, [fx.sids]));
      });
      return n;
    };
    let bad = null;
    for (const fn of ["hr_hunt_roster_sharded('t', 12)", "hr_hunt_roster('t')"]) for (const [behind, seen, want, fold] of [[100, true, 0, 1], [108, true, 4, 1], [88, false, 0, 1], [92, false, 4, 1], [108, true, 4, 2], [108, false, 0, 2], [182, false, 4, 2]]) {
      await db.query('update public.hr_tick_config set fold_windows = $1, catchup_windows = greatest(catchup_windows, $1) where id', [fold]);
      const n = await taken(fn, behind, seen);
      if (n !== want) bad = bad || `${fn}: ${n} of 4 taken ${behind} s behind, ${seen ? 'open in a client' : 'closed'}, want ${want}`;
    }
    arm('GRACE', bad, 'the tick takes an open hunt a poll past the flush, a closed one at flush x fold_windows');
  });

  const tick = await both(async (k, fx) => {
    if (k !== 9) return;
    const start = Number(await one(db, 'select floor(extract(epoch from settled_to) * 1000)::bigint from public.hunt_sessions where id = $1', [fx.sids[0]]));
    const [u, s] = fx.heroes[2];
    const v = await M.HS.settleHunt({ exec: makeExec(db), user: u, slot: s, mode: 'tick', grounds: groundsOf(M), atMs: start + 20000 });
    if (v.outcome !== 'paid') throw new Error('the tick did not save: ' + v.outcome + '/' + v.reason);
  });
  arm('TICK', tick.true.kinds[7] !== 'check' ? 'no check was stored to begin with' : tick.true.kinds[8] !== 'read' ? 'the poll after the tick used the dead row: ' + tick.true.kinds.join(' ') : firstDiff(tick.false.holdings, tick.true.holdings), tick.true.kinds.join(' '));

  await rewind();
  await inPlace('fx', async () => {
    const fx = await FIXTURES[name].build(db, M);
    await backdate(db, fx, 18 * (POLL_MS / 1000));
    await db.query('drop function public.hr_hunt_look(uuid, integer, text, bigint)');
    /* every statement in its own savepoint, as each is its own transaction on the edge */
    const exec = async (t, p) => {
      await db.exec('savepoint st; set role hr_engine');
      try { const r = (await db.query(t, p)).rows; await db.exec('reset role'); return r; } catch (e) { await db.exec('rollback to savepoint st'); throw e; }
    };
    const v = await play(db, M, fx, { polls: 3, look: true, exec });
    arm('OLD DB', v.polls.every((p) => p.outcome === 'confirmed' || p.outcome === 'paid') && v.polls.length === 3 ? null : JSON.stringify(v.polls));
  });
}

/* ── THE MUTANTS: one line of the shipped edge or the migration changed; the group named first must go red ── */
const EDGE = 'supabase/functions/hr-accrue/';
const MUTANTS = [
  ['krell', 'a check one swing early', EDGE + 'hunt-look.js', 'Math.ceil((nowMs - light.at) / COMBAT_BALANCE.tickMs)', 'Math.floor((nowMs - light.at) / COMBAT_BALANCE.tickMs)'],
  ['notes', 'a due event does not end the quiet', EDGE + 'hunt-look.js', 'due = savesNow(events[seen], kindOf);', 'due = false;'],
  ['notes', 'a boss killed does not end the quiet', EDGE + 'hunt-settle.js', 'SAVE_NOW_EVENTS.includes(ev.type) || bossKill(ev, kindOf));', 'SAVE_NOW_EVENTS.includes(ev.type));'],
  ['boss', 'the look-ahead cannot name a unit', EDGE + 'hunt-look.js', '(world.units.find((u) => u.id === id) || {}).kind;', 'undefined;'],
  ['notes', 'a certain end does not end the quiet', EDGE + 'hunt-look.js', 'due = due || ending || gained;', 'due = due || gained;'],
  ['notes', 'a Level does not end the quiet', EDGE + 'hunt-look.js', 'due = due || ending || gained;', 'due = due || ending;'],
  ['span', 'the cut stops nothing', EDGE + 'accrue-hunt.js', '{ onSwing: () => inp.stopRun() }', '{}'],
  ['rules', 'the inputs are not proved', null, 'v_l.digest = v_dig', 'v_dig is not null'],
  ['rules', 'a round read ahead of now moves the digest', null, ", 'round_bonus']) k(k)", ']) k(k)'],
  ['rules', 'the tick takes a watched hunt at the flush', 'public.hr_hunt_roster_sharded(text,integer,integer)', 'then v_flush + v_grace', 'then v_flush'],
  ['rules', 'a moved session is not seen', null, 'and l.sig = v_sig', ''],
];
async function mutate() {
  let survived = 0; const only = argv.includes('--what') ? argv[argv.indexOf('--what') + 1] : '';
  const { db } = await bootReplay();
  await pinDice(db);
  const file = '1618-hunt-look-ahead.sql';
  const sql = readFileSync(join(ROOT, 'supabase/migrations', file), 'utf8');
  const fnOf = (text) => text.slice(text.indexOf('create or replace function public.hr_hunt_look_digest('), text.indexOf('-- ── §3 THE STORE'));
  for (const [group, what, path, find, repl] of MUTANTS) {
    if (!what.includes(only)) continue;
    let root = ROOT; let tmp = null; let was = null;
    if (path && path.startsWith('public.')) {
      was = String(await one(db, 'select pg_get_functiondef($1::regprocedure)', [path]));
      if (was.split(find).length !== 2) throw new Error(`${what}: the anchor is not in ${path} once`);
      await db.exec(was.replace(find, repl));
    } else if (path) {
      tmp = mkdtempSync(join(tmpdir(), 'hunt-look-')); root = tmp;
      for (const d of ['src', 'supabase/functions']) cpSync(join(ROOT, d), join(tmp, d), { recursive: true });
      cpSync(join(ROOT, 'package.json'), join(tmp, 'package.json')); symlinkSync(join(ROOT, 'node_modules'), join(tmp, 'node_modules'));
      const src = readFileSync(join(tmp, path), 'utf8');
      if (src.split(find).length !== 2) throw new Error(`${what}: the anchor is not in ${path} once`);
      writeFileSync(join(tmp, path), src.replace(find, repl));
    } else {
      if (fnOf(sql).split(find).length !== 2) throw new Error(`${what}: the anchor is not in ${file} once`);
      await db.exec(fnOf(sql).replace(find, repl));
    }
    let r;
    try { r = await suite(await loadEdge(root), db, { only: group }); } catch (e) { r = { fails: [], threw: 'threw, so nothing was judged: ' + e.message }; } finally { if (tmp) rmSync(tmp, { recursive: true, force: true }); if (was) await db.exec(was); else if (!path) await db.exec(fnOf(sql)); }
    console.log(`  ${r.fails.length ? 'KILLED  ' : 'SURVIVED'}  ${what}  ${(r.fails[0] || r.threw || '').slice(0, 160)}`);
    if (!r.fails.length) survived += 1;
  }
  return survived ? 1 : 0;
}

async function main() {
  if (argv.includes('--mutate')) return mutate();
  const { db } = await bootReplay();
  await pinDice(db);
  const i = argv.indexOf('--only');
  const r = await suite(await loadEdge(ROOT), db, { only: i >= 0 ? argv[i + 1] : null });
  for (const l of r.say) console.log(l);
  console.log(r.fails.length ? `hunt-look: ${r.fails.length} RED` : 'hunt-look: green');
  return r.fails.length ? 1 : 0;
}
if (isMain(import.meta.url)) main().then((c) => process.exit(c), (e) => { console.error(e && e.stack || e); process.exit(1); });
