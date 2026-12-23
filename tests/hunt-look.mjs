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
//   ROOM     ★ a worker part way through its CPU still looks ahead: the stored checks and saves are used, every row equal
//   SHORT    ★ a look-ahead the worker's room cut short is kept for the time it reaches, saved then, every row equal; one that ends before the
//              next check is not kept
//   CUT SHORT ★ a run the room stops before the instant asked about is saved for what it played: the hunt keeps up, one engine run a poll
//   BUSY     ★ a page in a worker with no room gets its hunt's last save as a check, with the seeds since: no engine run, nothing written, the
//              browser's own prediction agrees and plays on; an end it saw, a pending Leave and an old save are told the version alone
//   SEEDS    ★ every answer lets the view play 32 s past the ask and none past 34, the seed horizon every lever counts from (1052)
//   LOOKED   ★ (1815-look-rounds.sql) with the dial on a round of the tick runs the look-ahead and the page's asks run no engine at all; a page waits
//              three asks for a round, then runs its hunt itself, and a round that comes back takes over again; off, 1618 as it was; a round's own ask never counts as the player watching
//   STORE    ★ a read carries the store's price list once, a member at another price step keeps its own, and the engine gets what it always did
//   SLIM     ★ the world tick's save answers who ended and nothing else of a hero, and saves the same rows
//   LOST     ★ a save whose answer never came back (the tick's, an open page's own, the stored one's) is paid once: every row equal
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
import { COMBAT_BALANCE } from '../src/core/combat.js';
import { MONSTERS } from '../src/data/monsters.js';
import { ITEMS } from '../src/data/items.js';
import { createLiveEngine } from '../src/hunt-view/live-engine.js';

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
async function play(db, M, fx, { polls, look, since = 1, at = null, exec = makeExec(db), budget = null }) {
  const [u, s] = fx.heroes[0];
  const start = Number(await one(db, 'select floor(extract(epoch from settled_to) * 1000)::bigint from public.hunt_sessions where id = $1', [fx.sids[0]]));
  const kinds = []; let sim = 0; let simMs = 0; let spanMs = 0; let first = false; let from = start; let put = null; let kind = null;
  const seen = async (text, params) => {
    const r = await exec(text, params);
    if (/hr_hunt_look\(/.test(text)) kind = r[0].look.look;
    if (/hr_hunt_look_put/.test(text)) put = JSON.parse(params[6]).settle.to;
    return r;
  };
  const out = []; let held = null; let n = 0;
  for (let k = since; k <= polls; k++) {
    if (at) await at(k);
    put = null; kind = null; n = k;
    const now = start + k * POLL_MS + OFF_MS;
    let v = null;
    try { v = await M.HS.settleHunt({ exec: seen, user: u, slot: s, mode: 'settle', bucket: null, project: true, live: true, poll: true, confirm: true, look,
      /* a save lands on the swing after the ask, up to 2 s on: the 15 s floor would turn the next poll away by the look-ahead's clock (the ask's), never by the
         plain read's (the wall's, minutes on), so it stands under both */
      minWindowMs: 13000, grounds: groundsOf(M), atMs: now, ...(budget ? { budget: budget() } : {}), ...(held === null ? {} : { have: held }) }); } catch (e) { if (e.lost !== true) throw e; }
    if (!v || (v.error && v.error.lost === true)) { kinds.push('lost'); out.push({ k, outcome: 'lost' }); first = true; continue; }
    if (v.outcome !== 'paid' && v.outcome !== 'confirmed') { out.push({ k, outcome: v.outcome, reason: v.reason }); break; }
    if (v.body.state && Number.isSafeInteger(v.body.version)) held = v.body.version;
    kinds.push(kind);
    /* what this poll simulated: the look-ahead's whole span, nothing for a stored answer, or the window from the last save */
    sim += put ? Date.parse(put) - from : kind === 'check' || kind === 'paid' || kind === 'wait' ? 0 : v.body.hunt_check.settled_to_ms - from;
    /* counted over whole save cycles, the first included */
    if (v.outcome === 'paid') {
      const to = v.body.hunt_check.settled_to_ms;
      if (!first) { simMs += sim; spanMs += to - from; }
      first = false; sim = 0; from = to;
    }
    const c = v.body.hunt_check;
    out.push({ k, outcome: v.outcome, ended: !!v.ended, swing: c.world_swing, clock: c.settled_to_ms, hash: c.world_hash, seeds: c.seeds, behind: v.body.hunt_behind_ms || 0, saved: from,
      until: c.settled_to_ms + c.seeds.list.length * COMBAT_BALANCE.tickMs - now });
    if (v.ended) break;
  }
  const last = start + n * POLL_MS + OFF_MS;
  if (!out[out.length - 1].ended) await M.HS.settleHunt({ exec: seen, user: u, slot: s, mode: 'settle', bucket: null, grounds: groundsOf(M), atMs: last, minWindowMs: 0 });
  return { start, polls: out, kinds, simMs, spanMs, holdings: await holdings(db, fx) };
}

/* The view plays 32 s on from every answer, whichever way it was made, and never past the seed horizon every lever counts from (1052: now + 34 s). */
const seedsBad = (polls) => { const p = polls.find((x) => x.until !== undefined && !x.ended && !(x.until >= 32000 && x.until <= 34000)); return p ? `poll ${p.k} (${p.outcome}) holds seeds for ${p.until} ms past its ask` : null; };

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
          arm(`SEEDS ${tag}`, seedsBad(a.polls) || seedsBad(b.polls), 'every answer lets the view play 32 s on, none past 34');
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
    if (!only || only === 'room') { await room(db, M, { arm, rewind, inPlace }); await busy(db, M, { arm, rewind, inPlace }); }
    if (!only || only === 'looked') await looked(db, M, { arm, rewind, inPlace });
    if (!only || only === 'slim') { await slim(db, M, { arm, rewind, inPlace }); await lost(db, M, { arm, rewind, inPlace }); }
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

/* A WORKER PART WAY THROUGH ITS CPU: 900 of its 1,750 ms spent before each poll, and an engine clock that says each swing took `swingMs`. */
async function room(db, M, { arm, rewind, inPlace }) {
  const name = 'party4_L20_millrace_sewer';
  const spent = (swingMs) => () => { let t = 0; return M.HS.engineBudget(1e9, () => t, () => (t += swingMs), { ...M.HS.workerMeter(() => 0), cpuMs: 900 }); };
  const way = async (o) => {
    await rewind();
    return inPlace('fx', async () => {
      const fx = await FIXTURES[name].build(db, M);
      await backdate(db, fx, 18 * (POLL_MS / 1000));
      const r = await play(db, M, fx, { polls: 15, ...o });
      return { ...r, kept: Number(await one(db, 'select count(*) from public.hunt_look')) };
    });
  };
  const plain = await way({ look: false });
  const full = await way({ look: true });
  const saves = (x) => x.polls.filter((p) => p.outcome === 'paid').length;
  const part = await way({ look: true, budget: spent(1) });
  arm('ROOM', part.kinds.join(' ') !== full.kinds.join(' ') ? `answered ${part.kinds.join(' ')}, a fresh worker ${full.kinds.join(' ')}` : firstDiff(plain.holdings, part.holdings), part.kinds.join(' '));
  /* 770 ms of room at 20 ms a swing: some 76 s of the 90 */
  const short = await way({ look: true, budget: spent(20) });
  arm('SHORT', saves(short) <= saves(full) ? `the cut shortened nothing: ${saves(short)} saves, ${saves(full)} without it` : !short.kinds.includes('check') || !short.kinds.includes('paid') ? 'the short run was not used: ' + short.kinds.join(' ')
    : seedsBad(short.polls) || firstDiff(plain.holdings, short.holdings), `${saves(short)} saves for ${saves(full)}: ${short.kinds.join(' ')}`);
  /* ...and at 60 ms, 26 s: gone before the next check. Asked of poll 7, the first past the walk in's save (poll 6) */
  /* 26 s of room at every poll: from the second on, a run stops short of the ask. What it played is saved each time, so the hunt keeps up */
  const made = [];
  const cut = await way({ look: true, budget: () => { const b = spent(60)(); made.push(b); return b; } });
  const lag = Math.max(...cut.polls.map((p) => cut.start + p.k * POLL_MS - p.saved));
  arm('CUT SHORT', cut.polls.length !== 15 ? `answered ${cut.polls.length} of 15 polls` : lag > 48000 ? `left ${lag / 1000} s behind: ${cut.polls.map((p) => p.outcome).join(' ')}` : made.some((b) => b.runs > 1) ? 'a poll ran the engine twice' : seedsBad(cut.polls) || firstDiff(plain.holdings, cut.holdings), `never over ${Math.round(lag / 1000)} s behind, every row equal`);
  let n = 0;
  const brief = await way({ look: true, budget: () => spent(++n === 7 ? 60 : 1)(), polls: 7 });
  arm('SHORT unkept', brief.polls[5].outcome !== 'paid' || brief.polls[6].outcome !== 'confirmed' ? `answered ${brief.polls[5].outcome}, ${brief.polls[6].outcome}` : brief.kept ? 'a run that ends before the next check was stored' : null, 'answered, not stored');
}

/* A PAGE IN A WORKER WITH NO ROOM AT ALL, four polls in a row: told its hunt's last save as a check, with the seeds since, its view plays on and
   agrees with the server; no engine runs, nothing is written. */
async function busy(db, M, { arm, rewind, inPlace }) {
  const name = 'party4_L20_millrace_sewer';
  await rewind();
  await inPlace('fx', async () => {
    const fx = await FIXTURES[name].build(db, M);
    await backdate(db, fx, 20 * (POLL_MS / 1000));
    const saved = (await play(db, M, fx, { polls: 6, look: true })).polls[5].clock;
    const [u, s] = fx.heroes[0];
    const have = Number(await one(db, 'select version from public.player_state where user_id = $1 and slot = $2', [u, s]));
    const ask = async (k, { room = false, ...o } = {}) => {
      const budget = M.HS.engineBudget(1e9, undefined, undefined, { ...M.HS.workerMeter(() => 0), ...(room ? {} : { cpuMs: M.HS.WORKER_SAFE_MS }) });
      const v = await M.HS.settleHunt({ exec: makeExec(db), user: u, slot: s, mode: 'settle', bucket: null, project: true, live: true, poll: true, confirm: true, have,
        minWindowMs: 13000, grounds: groundsOf(M), atMs: saved + k * POLL_MS + OFF_MS, budget, ...o });
      return { v, runs: budget.runs, check: v.body.hunt_check };
    };
    const was = await holdings(db, fx);
    const view = createLiveEngine({ items: ITEMS, monsters: MONSTERS });
    view.seed((await ask(0, { minWindowMs: 1e15 })).v.body.hunt_live);
    let bad = null; let last = null;
    for (let k = 1; k <= 4 && !bad; k++) {
      const now = saved + k * POLL_MS + OFF_MS;
      view.advance(now, () => {});
      const a = await ask(k); last = a;
      const said = a.check ? view.reconcile(a.check) : a.v.outcome + '/' + a.v.reason;
      const left = view.seededUntil() - now;
      if (a.runs || a.v.body.reason !== 'confirmed' || a.v.body.accrued || a.v.body.hunt_slim !== true) bad = `poll ${k}: ${a.runs} runs, ${JSON.stringify(a.v.body).slice(0, 160)}`;
      else if (said !== 'match') bad = `poll ${k}: the view was told ${said}`;
      else if (!(left >= 32000 && left <= 34000)) bad = `poll ${k}: the view holds ${left} ms`;
    }
    arm('BUSY', bad || firstDiff(was, await holdings(db, fx)), 'four polls with no room: no engine run, nothing written, the view agrees and never stands still');
    /* the seeds end exactly where a run's own check ends them */
    const ran = await inPlace('ran', () => ask(4, { room: true }));
    const tail = last && last.check ? last.check.seeds.list.slice(-ran.check.seeds.list.length) : null;
    arm('BUSY seeds', !(ran.runs > 0) ? 'CONTROL: the poll with room ran no engine' : firstDiff({ to: ran.check.seeds.from + ran.check.seeds.list.length, tail: ran.check.seeds.list }, last && last.check ? { to: last.check.seeds.from + last.check.seeds.list.length, tail } : null), 'they end where a run\'s own check ends them');
    const none = async (what, k, o = {}) => { const a = await ask(k, o); return a.check || a.runs || a.v.reason !== 'cpu_worker' ? `${what}: ${a.v.outcome}/${a.v.reason}, ${a.runs} runs${a.check ? ', a check' : ''}` : null; };
    const said = [await none('an ask that saw the end', 3, { confirm: false, end: true }), await none('a save older than the view remembers', 9)];
    await db.query(`update public.hunt_sessions set leave_at = now() + interval '1 hour', version = version + 1 where id = $1`, [fx.sids[1]]);
    said.push(await none('a Leave pending', 3));
    arm('BUSY no check', said.find(Boolean) || null, 'an end, a pending Leave and an old save are told the version alone');
  });
}

/* THE SAVE ROUNDS RUN THE LOOK-AHEAD (1815-look-rounds.sql): a page's own ask runs no engine, a round of the tick does it between two asks. */
async function looked(db, M, { arm, rewind, inPlace }) {
  const wanted = async () => Number(await one(db, 'select count(*) from public.hunt_look where wanted')) > 0;
  /* one play of the ground, `look` as the edge sends it; `on`: the dial; `round(k)`: whether a round comes before poll k */
  const way = async (name, { polls = 15, since = 1, look = true, on = true, round = () => true, before = null, budget = null }) => {
    await rewind();
    return inPlace('fx', async () => {
      const fx = await FIXTURES[name].build(db, M);
      await backdate(db, fx, (polls + 3) * (POLL_MS / 1000));
      await db.query('update public.hr_tick_config set look_rounds = $1, save_every_s = 2 where id', [on]);
      const start = Number(await one(db, 'select floor(extract(epoch from settled_to) * 1000)::bigint from public.hunt_sessions where id = $1', [fx.sids[0]]));
      const said = []; const page = []; const rounds = [];
      const seen = () => one(db, `select coalesce(max(w::text), '') from public.hunt_watch w where w.user_id = $1 and w.slot = $2`, fx.heroes[1].slice(0, 2));
      const watched = await seen();
      /* the round's own ask, as tick.js makes it: any hero of the party */
      const ask = async (k) => {
        const b = budget ? budget() : M.HS.engineBudget(); rounds.push(b);
        const v = await M.HS.settleHunt({ exec: makeExec(db), user: fx.heroes[1][0], slot: fx.heroes[1][1], mode: 'tick', session: fx.sids[1], prepare: true, grounds: groundsOf(M),
          atMs: start + (k - 1) * POLL_MS + OFF_MS + 2000, budget: b });
        said.push(v.outcome === 'paid' ? 'saved' : v.reason);
        return v;
      };
      const r = await play(db, M, fx, { polls, since, look, budget: () => { const b = M.HS.engineBudget(); page.push(b); return b; }, at: async (k) => {
        if (before) await before(k, fx, ask);
        if (on && round(k) && await wanted()) await ask(k);
      } });
      return { ...r, said, pageRuns: page.map((b) => b.runs), roundRuns: rounds.map((b) => b.runs), wanted: await wanted(), watched: await seen() !== watched };
    });
  };
  const sum = (a) => a.reduce((x, y) => x + y, 0);
  for (const name of ['party4_L20_millrace_sewer', 'krell4_L80_deadly_watched']) {
    const plain = await way(name, { look: false, on: false });
    const on = await way(name, {});
    const saves = on.polls.filter((p) => p.outcome === 'paid').length;
    arm(`LOOKED ${name}`, on.kinds[0] !== 'wait' || on.kinds.includes('read') ? 'a page read its whole hunt: ' + on.kinds.join(' ') : on.watched ? "a round's ask marked its hero as watched" : sum(on.pageRuns) ? `the page ran ${sum(on.pageRuns)} fights itself: ${on.pageRuns.join(' ')}`
      : !(saves > 1) ? `${saves} saves` : on.roundRuns.some((n) => n !== 1) ? `a round ran ${on.roundRuns.join(' ')}` : on.kinds.slice(1).includes('wait') ? 'an ask after a save found nothing standing: ' + on.kinds.join(' ')
        : seedsBad(on.polls) || firstDiff(plain.holdings, on.holdings), `${saves} saves, no fight on the page's engine, ${sum(on.roundRuns)} on the rounds': ${on.kinds.join(' ')} | ${on.said.join(' ')}`);
  }
  const name = 'party4_L20_millrace_sewer';
  const plain = await way(name, { look: false, on: false });
  /* no round ever comes (the copies are missing, the tick is stopped): the page waits three asks in each stretch, then runs its hunt itself. Rounds that
     come back mid-hunt take the look-aheads over again. A page opened on a hunt whose save is long overdue waits for nobody. */
  const never = () => false;
  const late = await way(name, { round: never });
  arm('LOOKED late', late.kinds.join(' ') !== 'wait wait wait read check check paid wait wait read check check paid wait wait' ? 'answered ' + late.kinds.join(' ')
    : seedsBad(late.polls) || firstDiff(plain.holdings, late.holdings), `three asks wait, then the page runs its hunt: ${late.kinds.join(' ')}`);
  const back = await way(name, { round: (k) => k > 7 });
  const from = back.kinds.indexOf('paid', 6) + 1;
  arm('LOOKED back', !from || !back.said.includes('looked') || back.kinds.slice(from).some((k) => k !== 'check' && k !== 'paid') || sum(back.pageRuns.slice(from)) ? `the rounds said ${back.said.join(' ') || 'nothing'}, the page ${back.kinds.join(' ')} (${back.pageRuns.join(' ')} runs)`
    : seedsBad(back.polls) || firstDiff(plain.holdings, back.holdings), `${back.kinds.join(' ')} | ${back.said.join(' ')}`);
  const overdue = await way(name, { since: 8, polls: 9, round: never });
  arm('LOOKED overdue', overdue.kinds[0] !== 'read' || overdue.polls[0].outcome !== 'paid' ? `answered ${overdue.kinds.join(' ')} (${overdue.polls.map((p) => p.outcome).join(' ')})` : null, 'a page opened 128 s after the last save saves the hunt itself');
  /* the dial off: 1618 as it was, whatever the rounds do */
  const off = await way(name, { on: false });
  arm('LOOKED off', off.kinds.some((k) => k === 'wait') || off.wanted || !off.kinds.includes('read') ? 'answered ' + off.kinds.join(' ') + (off.wanted ? ', a mark left' : '') : null, off.kinds.join(' '));
  /* a second round on a hunt already looked ahead runs nothing; a hero moved since (any write) makes the next ask wait and a round run again; a round whose
     worker has 300 ms of room keeps nothing and says so, the mark standing for another */
  let twice = null; let brief = null;
  const touch = (h) => db.query('update public.player_state set version = version + 1 where user_id = $1 and slot = $2', h.slice(0, 2));
  const slow = () => { let t = 0; return M.HS.engineBudget(1e9, () => t, () => (t += 60), { ...M.HS.workerMeter(() => 0), cpuMs: 1360 }); };
  const moved = await way(name, { before: async (k, fx, ask) => {
    if (k === 5) twice = (await ask(k)).reason;
    if (k === 3) await touch(fx.heroes[2]);
  } });
  arm('LOOKED moved', twice !== 'look_held' ? 'a second round answered ' + twice : moved.kinds.slice(0, 6).join(' ') !== 'wait check wait check check paid' ? 'answered ' + moved.kinds.join(' ')
    : sum(moved.pageRuns) ? 'the page ran a fight' : moved.roundRuns[moved.said.indexOf('look_held')] !== 0 ? 'the second round ran the hunt again' : null, moved.kinds.join(' ') + ' | ' + moved.said.join(' '));
  const full = await way(name, { polls: 3, budget: slow });
  brief = full.said.join(' ');
  arm('LOOKED full', brief !== 'cpu_worker cpu_worker' || !full.wanted || full.kinds.join(' ') !== 'wait wait wait' ? `said ${brief}, answered ${full.kinds.join(' ')}${full.wanted ? '' : ', the mark is gone'}` : null, 'a round with too little room keeps nothing, frees the hunt, and the mark stands');
  /* 770 ms of room at 60 ms a swing: some 26 s a run, which a page's own look-ahead throws away: each round's is stored, saved at the page's next ask,
     and no fight is run twice */
  const part = () => { let t = 0; return M.HS.engineBudget(1e9, () => t, () => (t += 60), { ...M.HS.workerMeter(() => 0), cpuMs: 700 }); };
  const cut = await way(name, { budget: part });
  const slack = Math.max(...cut.polls.map((p) => cut.start + p.k * POLL_MS - p.saved));
  arm('LOOKED cut', cut.said.some((r) => r !== 'looked' && r !== 'saved') || cut.kinds.includes('read') ? `said ${cut.said.join(' ')}, answered ${cut.kinds.join(' ')}` : slack > 48000 ? `left ${slack / 1000} s behind`
    : sum(cut.pageRuns) ? 'the page ran a fight' : seedsBad(cut.polls), `${cut.kinds.join(' ')} | ${cut.said.join(' ')}`);
  /* a Leave pending is a save, on the round as on the page: never answered `wait` */
  const left = await way(name, { polls: 3, round: () => false, before: async (k, fx, ask) => {
    if (k === 2) {
      await db.query(`update public.hunt_sessions set leave_at = now() + interval '1 hour', version = version + 1 where id = $1`, [fx.sids[1]]);
      await touch(fx.heroes[1]);   // one transaction here, so the session's xmin says nothing: the hero's version stands in for it
    }
    if (k === 3) twice = (await ask(k)).outcome;
  } });
  arm('LOOKED leave', twice !== 'paid' || left.kinds.join(' ') !== 'wait read' || left.polls[1].outcome !== 'paid' ? `the round answered ${twice}, the page ${left.kinds.join(' ')} (${left.polls.map((p) => p.outcome).join(' ')})` : null, 'a round saves a hunt with a Leave pending; its page reads it whole and saves it');
}

/* WHAT A SAVE SENDS OVER THE WIRE: the store's list once, and the tick's answer without the heroes nobody shows. */
async function slim(db, M, { arm, rewind, inPlace }) {
  const name = 'party4_L20_millrace_sewer';
  await rewind();
  await inPlace('fx', async () => {
    const fx = await FIXTURES[name].build(db, M);
    await backdate(db, fx, 120);
    const [u, s] = fx.heroes[0]; const exec = makeExec(db);
    const whole = await one(db, 'select public.hr_hunt_instance_read($1::uuid, $2::int)', [u, s]);
    const read = async (sql, p) => (await exec(sql, p))[0];
    let bad = null;
    for (const [what, of] of [['tick', async () => (await read(M.HS.HUNT_READ_SQL, [u, s, null])).inst], ['viewed', async () => (await read(M.HS.HUNT_READ_WATCHED_SQL, [u, s, null])).inst],
      ['look', async () => (await read(M.LK.HUNT_LOOK_SQL, [u, s, null, null])).look.inst]]) {
      const got = await of();
      const lists = got.members.filter((m) => m.session.basics).length;
      if (lists !== 1) bad = bad || `${what}: ${lists} members carry the store's list, not one`;
      M.LK.withStore(got.members);
      const less = (i) => { const c = JSON.parse(JSON.stringify(i)); delete c.now_ms; return c; };
      bad = bad || firstDiff(less(whole), less(got), what);
    }
    arm('STORE one list', bad, 'the tick, a viewed ask and the look-ahead each read it once, and the engine is handed all four');
    const two = await one(db, `select ${M.LK.storeOnce('x.i')} from (select jsonb_set($1::jsonb, '{members,2,session,basics}', '{"other": {"kind": "heal", "price": 7}}'::jsonb) as i) x`, [JSON.stringify(whole)]);
    const has = two.members.map((m) => (m.session.basics ? Object.keys(m.session.basics).length : 0));
    M.LK.withStore(two.members);
    arm('STORE another step', has[0] < 2 || has[1] || has[2] !== 1 || has[3] ? 'lists kept: ' + has.join(' ') : Object.keys(two.members[2].session.basics).join() !== 'other' || !isDeepStrictEqual(two.members[3].session.basics, whole.members[3].session.basics) ? 'a member was handed another\'s list' : null, 'a member at another step keeps its own');
    /* the save: one savepoint each way, the whole answer (what a player's door reads) beside the tick's */
    const told = (v) => ({ outcome: v.outcome, reason: v.reason, ended: v.ended, covers: v.covers, behindMs: v.behindMs });
    for (const leaves of [false, true]) {
      const ways = {};
      for (const tick of [false, true]) {
        ways[tick] = await inPlace('way', async () => {
          if (leaves) await db.query(`update public.hunt_sessions set leave_at = settled_to + interval '30 seconds', version = version + 1 where id = $1`, [fx.sids[0]]);
          let bytes = 0;
          const v = await M.HS.settleHunt({ exec: async (t, p) => {
            const r = await exec(!tick && t === M.HS.HUNT_APPLY_TICK_SQL ? M.HS.HUNT_APPLY_SQL : t, p);
            if (M.HS.HUNT_APPLIES.includes(t)) bytes = JSON.stringify(r[0].res).length;
            return r;
          }, user: u, slot: s, mode: 'tick', grounds: groundsOf(M) });
          return { v, bytes, holdings: await holdings(db, fx) };
        });
      }
      arm(`SLIM ${leaves ? 'a hero leaves' : 'on it goes'}`, ways.true.v.outcome !== 'paid' ? 'the tick saved nothing: ' + ways.true.v.outcome : !!ways.false.v.ended !== leaves ? `ended ${ways.false.v.ended}`
        : ways.true.bytes * 5 > ways.false.bytes ? `${ways.true.bytes} bytes against ${ways.false.bytes}` : firstDiff(told(ways.false.v), told(ways.true.v)) || firstDiff(ways.false.holdings, ways.true.holdings),
      `${ways.true.bytes} bytes for ${ways.false.bytes}`);
    }
  });
}

/* THE ANSWER LOST: the statement landed and the connection died before its row came back, on the first save past 150 s. The next ask goes on
   from the row the database holds. */
async function lost(db, M, { arm, rewind, inPlace }) {
  const name = 'party4_L20_millrace_sewer'; const FIRES = 4;
  const dying = (exec, pick) => { let n = 0; const x = async (t, p) => {
    const r = await exec(t, p);
    if (n === 0 && pick(t, r)) { n = 1; throw Object.assign(new Error('the connection died'), { code: 'CONNECTION_CLOSED', lost: true }); }
    return r;
  }; x.lost = () => n; return x; };
  const way = async (fn) => { await rewind(); return inPlace('fx', async () => { const fx = await FIXTURES[name].build(db, M); await backdate(db, fx, 18 * (POLL_MS / 1000)); return fn(fx); }); };
  const tick = (pick) => way(async (fx) => {
    const [u, s] = fx.heroes[0]; const exec = dying(makeExec(db), pick); const said = [];
    const start = Number(await one(db, 'select floor(extract(epoch from settled_to) * 1000)::bigint from public.hunt_sessions where id = $1', [fx.sids[0]]));
    for (let k = 1; k <= FIRES; k++) { const v = await M.HS.settleHunt({ exec, user: u, slot: s, mode: 'tick', grounds: groundsOf(M), atMs: start + k * 60000 }); said.push(v.outcome + (v.reason ? ':' + v.reason : '')); }
    return { said, n: exec.lost(), holdings: await holdings(db, fx) };
  });
  let k = 0;
  const [a, b] = [await tick(() => false), await tick((t) => M.HS.HUNT_APPLIES.includes(t) && ++k === 2)];
  arm('LOST the tick', b.n !== 1 || !/^refused/.test(b.said[1]) ? 'no answer was lost: ' + b.said.join(' ') : firstDiff(a.holdings, b.holdings), b.said.join(' '));
  const page = (look, pick) => way(async (fx) => { const exec = dying(makeExec(db), pick); const r = await play(db, M, fx, { polls: 15, look, exec }); return { ...r, n: exec.lost() }; });
  for (const [what, look, pick] of [['an open page', false, (t) => M.HS.HUNT_APPLIES.includes(t)], ['the stored save', true, (t, r) => /hr_hunt_look\(/.test(t) && r[0].look.look === 'paid']]) {
    const [plain, cut] = [await page(look, () => false), await page(look, pick)];
    arm(`LOST ${what}`, cut.n !== 1 || !cut.kinds.includes('lost') ? 'no answer was lost: ' + cut.kinds.join(' ') : firstDiff(plain.holdings, cut.holdings), cut.kinds.join(' '));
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

  /* poll 1 looks ahead and the save is due at poll 6; the change lands before poll 3 (both ways save from the same instant until then, so the new
     input plays from the same swing) */
  const moved = await both(async (k, fx) => { if (k === 3) await db.query(`update public.player_skills set xp = xp * 9 + 50000 where user_id = $1 and slot = $2 and skill_id in ('defence', 'ranged', 'melee', 'magic')`, fx.heroes[1]); });
  arm('MOVED', moved.true.kinds[4] !== 'check' ? 'no check was stored to begin with' : moved.true.kinds[5] !== 'read' ? 'a stored save was paid on inputs that moved: ' + moved.true.kinds.join(' ')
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
  ['rules', 'the inputs are not proved', 'public.hr_hunt_look(uuid,integer,text,bigint)', 'v_l.digest = v_dig', 'v_dig is not null'],
  ['rules', 'a round read ahead of now moves the digest', 'public.hr_hunt_look_digest(jsonb,jsonb)', ", 'round_bonus']) k(k)", ']) k(k)'],
  ['rules', 'the tick takes a watched hunt at the flush', 'public.hr_hunt_roster_sharded(text,integer,integer)', 'then v_flush + v_grace', 'then v_flush'],
  ['rules', 'a moved session is not seen', 'public.hr_hunt_look(uuid,integer,text,bigint)', 'and l.sig = v_sig', ''],
  ['room', 'a worker past its first run looks no further', EDGE + 'hunt-settle.js', "if (workerFull(budget)) return null;\n  const notes", "if (runCutMs(budget) < HUNT_RUN_CUT_MS) return null;\n  const notes"],
  ['room', 'the look-ahead is never cut', EDGE + 'hunt-settle.js', 'onSwing(at) || swingClock() - s0 >= cutMs', 'onSwing(at)'],
  ['room', 'a run gone before the next check is stored', EDGE + 'hunt-settle.js', 'last[0] - plan.endMs >= LOOK_SLACK_MS;', 'true;'],
  ['room', 'a run stopped short of the ask is thrown away', EDGE + 'hunt-settle.js', 'return notes.due() || ranShort(plan, p.out) ? { p } : null;', 'return notes.due() ? { p } : null;'],
  ['room', 'a run that filled its worker is thrown away', EDGE + 'hunt-settle.js', 'if (o.poll === true && !degraded && !ahead && workerFull(budget)) {', 'if (o.poll === true && !degraded && workerFull(budget)) {'],
  ['room', 'a run stopped short saves nothing', EDGE + 'hunt-settle.js', "(ranShort(plan, out) ? 'cut' : null)", 'null'],
  ['room', 'a page in a full worker is told its version alone', EDGE + 'hunt-settle.js', 'if (check) return confirmedAs(o, plan, check);', ''],
  ['room', 'the last save hands out its own sixteen seeds', EDGE + 'hunt-settle.js', 'seeds: liveSeeds(inst, from, swingsPast(at, plan.endMs))', 'seeds: liveSeeds(inst, from)'],
  ['room', 'a page with a Leave pending is told to play on', EDGE + 'hunt-settle.js', 'o.confirm !== true || plan.pending ||', 'o.confirm !== true ||'],
  ['krell', 'the stored save hands out every seed it holds', EDGE + 'hunt-settle.js', 'list: end.seeds.list.slice(0, n)', 'list: end.seeds.list'],
  ['krell', 'the first window is played again at every poll', EDGE + 'hunt-settle.js', 'if (plan.pending || plan.look || !(plan', "if (plan.pending || plan.look || typeof plan.inst.world !== 'string' || !(plan"],
  ['looked', 'a page plays its hunt itself while the rounds look ahead', 'public.hr_hunt_look(uuid,integer,text,bigint)', 'if v_rounds and not v_tick and v_l.instance_id is null', 'if false'],
  ['looked', 'a page opened on an overdue hunt waits for a round', 'public.hr_hunt_look(uuid,integer,text,bigint)', 'between c_floor and v_upto - 1', '>= c_floor'],
  ['looked', 'a page waits for a round that never comes', 'public.hr_hunt_look(uuid,integer,text,bigint)', "l.at < excluded.at - interval '44 seconds'", 'false'],
  ['looked', 'a page that ran its hunt leaves the mark up', 'public.hr_hunt_look(uuid,integer,text,bigint)', 'wanted = not (l.wanted and l.world_swing = excluded.world_swing), at', 'wanted = true, at'],
  ['looked', "the save's own mark names the stretch before it", 'public.hr_hunt_look(uuid,integer,text,bigint)', "select i.id, i.world_swing, '', ''", "select i.id, v_i.world_swing, '', ''"],
  ['looked', 'a save asks for no look-ahead', 'public.hr_hunt_look(uuid,integer,text,bigint)', 'if v_rounds then   --', 'if false then   --'],
  ['looked', 'a round lands the stored save', 'public.hr_hunt_look(uuid,integer,text,bigint)', "if v_tick and v_l.instance_id is not null then return", 'if false then return'],
  ['looked', 'a mark over a stale look-ahead is not made', 'public.hr_hunt_look(uuid,integer,text,bigint)', '(not l.wanted and l.sig <> v_sig)', 'false'],
  ['looked', 'a page waits while a Leave is pending', 'public.hr_hunt_look(uuid,integer,text,bigint)', 'and (h.leave_at is not null or h.change_at is not null)) then', 'and false) then'],
  ['looked', 'a round throws a short run away', EDGE + 'hunt-settle.js', 'const keep = o.prepare === true || notes.due() ||', 'const keep = notes.due() ||'],
  ['looked', "a round's ask counts as the player watching", 'public.hr_hunt_look(uuid,integer,text,bigint)', 'if not v_tick then perform public.hr_hunt_watch_note', 'if true then perform public.hr_hunt_watch_note'],
  ['slim', 'every list is left out', EDGE + 'hunt-look.js', "m.n > 1 and m.v#>'{session,basics}' = ${x}#>'{members,0,session,basics}'", 'm.n > 1'],
  ['slim', 'the list is not put back', EDGE + 'hunt-look.js', 'm.session.basics = first;', ';'],
  ['slim', "the tick's save answers whole", EDGE + 'hunt-settle.js', 'c.tick && !c.project ? HUNT_APPLY_TICK_SQL : HUNT_APPLY_SQL', 'HUNT_APPLY_SQL'],
  ['slim', "the tick's save hides an end", EDGE + 'hunt-settle.js', "'hunt_settle', jsonb_build_object('ended', m.v->'hunt_settle'->'ended')", "'hunt_settle', jsonb_build_object('ended', null)"],
];
async function mutate() {
  let survived = 0; const only = argv.includes('--what') ? argv[argv.indexOf('--what') + 1] : '';
  const { db } = await bootReplay();
  await pinDice(db);
  for (const [group, what, path, find, repl] of MUTANTS) {
    if (!what.includes(only) && group !== only) continue;
    let root = ROOT; let tmp = null; let was = null;
    if (path.startsWith('public.')) {
      was = String(await one(db, 'select pg_get_functiondef($1::regprocedure)', [path]));
      if (was.split(find).length !== 2) throw new Error(`${what}: the anchor is not in ${path} once`);
      await db.exec(was.replace(find, repl));
    } else {
      tmp = mkdtempSync(join(tmpdir(), 'hunt-look-')); root = tmp;
      for (const d of ['src', 'supabase/functions']) cpSync(join(ROOT, d), join(tmp, d), { recursive: true });
      cpSync(join(ROOT, 'package.json'), join(tmp, 'package.json')); symlinkSync(join(ROOT, 'node_modules'), join(tmp, 'node_modules'));
      const src = readFileSync(join(tmp, path), 'utf8');
      if (src.split(find).length !== 2) throw new Error(`${what}: the anchor is not in ${path} once`);
      writeFileSync(join(tmp, path), src.replace(find, repl));
    }
    let r;
    try { r = await suite(await loadEdge(root), db, { only: group }); } catch (e) { r = { fails: [], threw: 'threw, so nothing was judged: ' + e.message }; } finally { if (tmp) rmSync(tmp, { recursive: true, force: true }); if (was) await db.exec(was); }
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
