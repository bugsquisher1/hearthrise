#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/tally-party-race.mjs — TAMSIN'S TALLY IN A PARTY ON REAL BACKENDS: A REMOVAL, AN ANSWER AND A SECOND TAKER AT THE LEADER'S TAKE
//   (Security review of 1177, reviewed as 1175, lane/sec-tally, 2026-12-06; supabase/migrations/1177-tally-party.sql SEC-TALLY,
//   docs/design/redesign/13-security-list.md S-82).
//
//   HR_PG_PORT=<free port> HR_PG_DATA=<scratch dir> node tests/tally-party-race.mjs [--mutate] [--only=R1,R2]
//
// PostgreSQL 17, real connections, each press its own transaction as PostgREST sends it (`authenticated`, the claim local). Each race is
// pinned open by a GATE connection that holds the lock the presses meet, until pg_stat_activity shows each press parked on a Lock, so the
// interleaving is the one named, every run. tests/tally-party.mjs plays every rule on PGlite, ONE backend, where a second press can only
// run after the first committed. Every race seats three accounts through the real doors (invite, accept): A opened the party (A wears
// the crown), B is set to "Auto-accept the party leader's choices", C is a guest.
//   R1 REMOVED B is removed (the crown's Remove, from a second tab) while A's take is between reading the seats and taking for B (the
//              gate: an expired card of B's that A's sweep must delete first). The removal waits for the take (A holds the party's row),
//              or B holds nothing. Never both: a removed hero written by its old leader. (B's own Leave already queued behind the take
//              before 1177's change, by accident: its "left" notice to A's hero waits on that hero's lock. A Remove, a Disband and the
//              company Start's own-hero move write no notice to the taker, so only the party's row orders them.)
//   R2 ANSWER  B presses Take on its card for the task (C offered it) while A, the crown, takes the same task (the gate: B's card row).
//              Both presses answer: no deadlock aborts the follower's press (the follower's backend is set to look for a deadlock
//              first, so a cycle can only show as its failed press). B holds the task once; no hero lists a card for a task it holds.
//   R3 TWICE   B answers one card from two tabs at once, Take then No thanks (the gate: the card's row): one lands, the other reads
//              ask_gone; B holds the task and one journal row, or nothing.
//   R4 TWO     A (the crown) and C (a guest who out-levels A, so hr_party_lead_of names C) take the same task at once (the gate: the
//              catalogue row both inserts check their key against). B holds it once, through A's take (`follow`, by A), never C's;
//              both presses answer; no hero lists a card for it.
//   R5 NO      (SEC-S84, 1182-tally-decline-remembered.sql, Security 2026-12-07) B says No thanks to C's task while A, the crown, takes it
//              from its own card, so A's ask asks B again. The gate: an uncommitted player_intents row on B's own key parks B's No AFTER it
//              marked the card, before its commit; A's ask reads no No and waits on the card's row in its upsert. The No commits first: the
//              upsert must leave it (`where a.declined_at is null`): B holds nothing, its tombstone stands, no card is listed.
// THE BUCKET. Every 'hunt' press of an account upserts its rate row (hr_rpc_gate -> hr_rate_ok) and holds it to commit, so R3's two
//   presses of ONE account also queue there, by accident. Its control takes the bucket out: the hero's lock alone must hold, and the
//   concurrency mutant takes the bucket out with the defect it plants.
// mutant-anchors: supabase/migrations/1177-tally-party.sql supabase/migrations/1182-tally-decline-remembered.sql
// ci-step: pg17 | Tally party races - a removal, an answer and a second taker at the leader's take (PostgreSQL 17)
// ci-run: node tests/tally-party-race.mjs
// ci-run: node tools/mutant-gate.mjs node tests/tally-party-race.mjs --mutate
// Never touches production or the machine's own PostgreSQL service: it starts tools/pg-replay.mjs's scratch cluster. HR_PG_TEMPLATE = an
// existing chain database to clone, 1177 and 1182 applied over it, instead of the build of the whole chain.
// Exit: 0 green (--mutate: every mutant caught, every control green) · 1 red · 2 harness.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bootPg, attachPg } from '../tools/pg-replay.mjs';
import { charXpForLevel } from '../src/core/xp.js';
import { answerVerdict, caseMiss, harnessFail } from './_mutant-verdict.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const MUTATE = process.argv.includes('--mutate');
const ONLY = (process.argv.find((a) => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
const TEMPLATE = process.env.HR_PG_TEMPLATE || undefined;
const LANE_FILES = ['1177-tally-party.sql', '1182-tally-decline-remembered.sql'];
const CELLAR = 'cellar_giant_rats';
const ASK_PARTY = 'public.hr_tally_ask_party(uuid,integer,text)';
const ANSWER = 'public.hr_tally_ask_answer(integer,uuid,boolean,uuid)';
const idem = () => crypto.randomUUID();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const js = (x) => JSON.stringify(x);
const harness = (m) => Object.assign(new Error(m), { harness: true });
const L = 'abcdefghijklmnopqrstuvwxyz';
let serial = 0;
const newUser = () => '000000c1-0000-4000-a000-0000117' + String(++serial).padStart(5, '0');

/* ── THE PLANTS: each a list of [function, find, replacement] in that function's live body, every anchor found exactly once ── */
const BUCKET = "  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;\n";
const HERO_FIRST = '  perform public.hr_hunt_lock(v_uid, p_slot);\n';
const CARD_LOCK = 'where a.id = p_ask and a.user_id = v_uid and a.slot = p_slot for update;';
const PARTY_HELD = '  perform 1 from public.hunt_parties p where p.id = v_party and p.closed_at is null for key share skip locked;\n';
const CROWN = 'select p.leader_user = p_user and p.leader_slot = p_slot into v_is_lead from public.hunt_parties p where p.id = v_party;';
const UPSERT_GUARDED = 'reason = excluded.reason, at = now()\n          where a.declined_at is null;';
const CONTROLS = {
  hero_lock_alone: { race: 'R3', why: 'with no rate bucket in the way, the hero\'s lock alone lets one answer of a card land', edits: [[ANSWER, BUCKET, '']] },
};
const MUTANTS = {
  party_unheld: { race: 'R1', why: 'the party\'s row is not held: a follower removed while the take was in flight is written anyway',
    edits: [[ASK_PARTY, PARTY_HELD, '']] },
  card_before_hero: { race: 'R2', why: 'the card is locked before the hero (the old order): the follower\'s Take deadlocks with the crown\'s take',
    edits: [[ANSWER, HERO_FIRST, '']] },
  card_unguarded: { race: 'R3', why: 'no bucket, no hero lock and no card lock: both tabs read the card, and both answers land',
    edits: [[ANSWER, BUCKET, ''], [ANSWER, HERO_FIRST, ''], [ANSWER, CARD_LOCK, 'where a.id = p_ask and a.user_id = v_uid and a.slot = p_slot;']] },
  follow_lead_of: { race: 'R4', why: 'the follower follows hr_party_lead_of (the out-levelling guest), not the crown',
    edits: [[ASK_PARTY, CROWN, 'select l.user_id = p_user and l.slot = p_slot into v_is_lead from public.hr_party_lead_of(v_party) l;']] },
  upsert_unguarded: { race: 'R5', why: 'the re-ask\'s card upsert writes over the card unguarded (1182 as first written): a No that commits while the ask waits is erased',
    edits: [[ASK_PARTY, UPSERT_GUARDED, 'reason = excluded.reason, at = now(),\n              declined_at = null;']] },
};

async function world(plant) {
  const { db, name } = await bootPg({ template: TEMPLATE, log: (s) => console.log(s) });
  if (TEMPLATE) for (const f of LANE_FILES) await db.exec(readFileSync(join(ROOT, 'supabase', 'migrations', f), 'utf8').replace(/\r\n/g, '\n'));
  if (plant) {
    const bodies = new Map();
    for (const [fn, find, repl] of plant.edits) {
      if (!bodies.has(fn)) bodies.set(fn, String((await db.query('select pg_get_functiondef($1::regprocedure) d', [fn])).rows[0].d).split(String.fromCharCode(13)).join(''));
      const body = bodies.get(fn);
      if (body.split(find).length !== 2) throw harness('mutant anchor not found once in ' + fn + ': ' + find.slice(0, 80));
      bodies.set(fn, body.replace(find, () => repl));
    }
    for (const body of bodies.values()) await db.exec(body);
  }
  const conns = [];
  const open = async () => { const c = await attachPg(name); c.pid = (await c.query('select pg_backend_pid() as p')).rows[0].p; conns.push(c); return c; };
  const w = { db, name, conns };
  w.gate = await open(); w.watch = await open(); w.P1 = await open(); w.P2 = await open();
  w.close = async () => { for (const c of conns) await c.close().catch(() => {}); await db.close().catch(() => {}); };
  return w;
}

/* One client intent, as PostgREST sends it: its own transaction, `authenticated`, the claim local to it. `pre`: statements the
   superuser session runs first, local to the press (R2's deadlock_timeout). */
async function asClient(c, uid, sql, params, pre = []) {
  await c.exec('begin');
  try {
    for (const s of pre) await c.exec(s);
    await c.query(`select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claims', $2, true), set_config('request.headers', $3, true)`,
      [uid, js({ sub: uid, role: 'authenticated' }), js({ 'cf-connecting-ip': '198.51.100.' + (parseInt(uid.slice(-2), 16) % 200 + 10) })]);
    await c.exec('set local role authenticated');
    const r = await c.query(sql, params);
    await c.exec('commit');
    return Object.values(r.rows[0])[0];
  } catch (e) { await c.exec('rollback').catch(() => {}); throw e; }
}
/* an answer without the sections it carries (rule 11): the races read only its decision */
const bare = (r) => (r && typeof r === 'object' ? Object.fromEntries(Object.entries(r).filter(([k]) => !['tally', 'tally_party', 'envelope', 'party'].includes(k))) : r);
const takeAs = (c, uid, task, pre) => asClient(c, uid, 'select public.hr_tally_accept(0, $1, null, $2::uuid) r', [task, idem()], pre).then(bare);
const answerAs = (c, uid, ask, take, pre) => asClient(c, uid, 'select public.hr_tally_ask_answer(0, $1::uuid, $2::boolean, $3::uuid) r', [ask, take, idem()], pre).then(bare);
const kickAs = (c, uid, seat) => asClient(c, uid, 'select public.hr_hunt_party_kick(0, $1::int, $2::uuid) r', [seat, idem()]).then(bare);

const holds = async (w, u, task) => (await w.db.query('select exists (select 1 from public.hero_tally_tasks where user_id = $1 and slot = 0 and task_id = $2) h', [u, task])).rows[0].h;
const takesOf = async (w, u, task) => (await w.db.query('select meta from public.player_ledger where user_id = $1 and slot = 0 and intent = $2 order by at, id', [u, 'tally_accept:' + task])).rows.map((r) => r.meta);
const listed = async (w, u) => (await w.db.query('select public.hr_tally_party_view($1::uuid, 0) v', [u])).rows[0].v.asks;
const seated = async (w, pid, u) => (await w.db.query('select exists (select 1 from public.hunt_party_members where party_id = $1 and user_id = $2) m', [pid, u])).rows[0].m;

async function account(w) {
  const u = newUser();
  await w.db.query('insert into auth.users (id) values ($1) on conflict (id) do nothing', [u]);
  await w.db.query(`insert into public.hr_access_allowlist (user_id, note) values ($1, 'tally-party-race') on conflict (user_id) do nothing`, [u]);
  const dye = (await w.db.query('select min(idx) m from public.hr_outfit_dyes')).rows[0].m;
  const r = await asClient(w.watch, u, 'select public.hr_create_hero(0, $1, $2::jsonb, $3::uuid) r',
    ['Tally' + L[Math.floor(serial / 26) % 26] + L[serial % 26], js({ head: dye, body: dye, legs: dye, feet: dye }), idem()]);
  if (!r || r.ok !== true) throw harness('hr_create_hero: ' + js(r));
  /* every hero has picked the armor weight Tamsin picks for (a take without one answers weight_needed) */
  await w.db.query("insert into public.hero_tally (user_id, slot, weight) values ($1, 0, 'light') on conflict (user_id, slot) do update set weight = 'light'", [u]);
  return u;
}

/* A party through the real doors: A invites B and C by account, each accepts; B turns on "Auto-accept the party leader's choices". */
async function party(w) {
  const A = await account(w), B = await account(w), C = await account(w);
  let pid = null;
  for (const u of [B, C]) {
    const inv = await asClient(w.watch, A, 'select public.hr_hunt_party_invite_player(0, $1::uuid, 0, $2::uuid) r', [u, idem()]);
    if (!inv || inv.ok !== true) throw harness('invite: ' + js(inv));
    pid = (await w.db.query('select public.hr_hunt_party_of($1::uuid, 0)::text p', [A])).rows[0].p;
    const iid = ((await w.db.query('select id::text i from public.hunt_party_invites where party_id = $1 and to_user = $2 and to_slot = 0', [pid, u])).rows[0] || {}).i;
    const acc = await asClient(w.watch, u, 'select public.hr_hunt_party_accept(0, $1::uuid, $2::uuid) r', [iid, idem()]);
    if (!acc || acc.ok !== true) throw harness('accept: ' + js(acc));
  }
  const f = await asClient(w.watch, B, 'select public.hr_party_follow_set(0, true, $1::uuid) r', [idem()]);
  if (!f || f.ok !== true) throw harness('follow: ' + js(f));
  const crown = (await w.db.query('select leader_user::text u, lead_pin_user from public.hunt_parties where id = $1', [pid])).rows[0];
  if (!crown || crown.u !== A || crown.lead_pin_user !== null) throw harness('the opener does not wear the crown: ' + js(crown));
  return { A, B, C, pid };
}
/* C takes the task first: C is not the crown, so B (and A) get a card for it; B's card */
async function cardFromC(w, P) {
  const rc = await takeAs(w.watch, P.C, CELLAR);
  if (!rc || rc.ok !== true) throw harness('C\'s take answered ' + js(rc));
  const card = (await listed(w, P.B)).find((a) => a.task === CELLAR);
  if (!card || (await holds(w, P.B, CELLAR))) throw harness('B was not asked about C\'s task: ' + js(await listed(w, P.B)));
  return card;
}

/* until pg_stat_activity shows this press parked on a lock (true), or it answered first (false) */
async function blocked(w, c, promise, ms = 15000) {
  let done = false;
  promise.then(() => { done = true; }, () => { done = true; });
  const until = Date.now() + ms;
  while (Date.now() < until) {
    if (done) return false;
    const r = (await w.watch.query('select wait_event_type t from pg_stat_activity where pid = $1', [c.pid])).rows[0];
    if (r && r.t === 'Lock') return true;
    await sleep(25);
  }
  throw harness('a press neither parked nor answered within ' + ms + ' ms');
}
/* both answers, or what stopped them: { a, b } values, or a list of problems */
async function both(pa, pb) {
  const settled = await Promise.race([Promise.allSettled([pa, pb]), sleep(30000).then(() => null)]);
  if (!settled) return { problems: ['the two presses never finished (a deadlock nobody broke, or a lost wake)'] };
  const dead = settled.map((s, i) => (s.status === 'rejected' ? ['first', 'second'][i] + ' press threw: ' + String(s.reason && s.reason.message).slice(0, 200) : null)).filter(Boolean);
  if (dead.length) return { problems: dead };
  return { a: settled[0].value, b: settled[1].value, problems: [] };
}
async function noCardsFor(w, P, task) {
  const out = [];
  for (const [who, u] of [['A', P.A], ['B', P.B], ['C', P.C]]) {
    const l = (await listed(w, u)).filter((a) => a.task === task);
    if (l.length && (await holds(w, u, task))) out.push(who + ' lists a card for a task it holds (Take could only be refused already_held): ' + js(l));
  }
  return out;
}

const RACES = {
  R1: async (w) => {
    const out = [];
    const P = await party(w);
    const other = (await w.db.query('select task_id t from public.hr_tally_tasks where task_id <> $1 order by ord limit 1', [CELLAR])).rows[0].t;
    /* an expired card of B's: A's take sweeps B's expired cards before it takes for B, so a gate on it parks A there */
    const stale = (await w.db.query(`insert into public.hero_tally_asks (user_id, slot, task_id, party_id, from_user, from_slot, at)
      values ($1, 0, $2, $3, $4, 0, now() - interval '25 hours') returning id::text i`, [P.B, other, P.pid, P.C])).rows[0].i;
    await w.gate.exec('begin');
    await w.gate.query('select 1 from public.hero_tally_asks where id = $1 for update', [stale]);
    const seatB = (await w.db.query('select seat from public.hunt_party_members where party_id = $1 and user_id = $2', [P.pid, P.B])).rows[0].seat;
    const pa = takeAs(w.P1, P.A, CELLAR);
    const ba = await blocked(w, w.P1, pa);
    /* the crown removes B from a second tab (a 'party' press, its own key: nothing of the take's queues it) */
    const pb = kickAs(w.P2, P.A, seatB);
    const bb = await blocked(w, w.P2, pb);
    await w.gate.exec('commit');
    const r = await both(pa, pb);
    if (!ba) out.push('HARNESS the race never opened: the crown\'s take did not park on the gate');
    if (r.problems.length) return out.concat(r.problems);
    if (!r.a || r.a.ok !== true) out.push('the crown\'s take answered ' + js(r.a));
    if (!r.b || r.b.ok !== true) out.push('the Remove answered ' + js(r.b));
    if (await seated(w, P.pid, P.B)) out.push('B is still seated after the Remove');
    const held = await holds(w, P.B, CELLAR);
    const rows = await takesOf(w, P.B, CELLAR);
    /* the Remove waited for the take: B was a member when the take landed (it holds the task, or the take asked it), either is right */
    if (held && !bb) out.push('A REMOVED HERO WRITTEN: the Remove landed while the crown\'s take was in flight, and B holds the task anyway: ' + js(rows));
    if (held && (rows.length !== 1 || rows[0].via !== 'follow' || rows[0].by_user !== P.A || rows[0].party !== P.pid)) out.push('B\'s journal reads ' + js(rows));
    if ((await listed(w, P.B)).length) out.push('B, out of the party, lists a card: ' + js(await listed(w, P.B)));
    return out;
  },
  R2: async (w) => {
    const out = [];
    const P = await party(w);
    const card = await cardFromC(w, P);
    await w.gate.exec('begin');
    await w.gate.query('select 1 from public.hero_tally_asks where id = $1 for update', [card.id]);
    /* the follower's backend looks for a deadlock first: a cycle can only show as its failed press */
    const pb = answerAs(w.P2, P.B, card.id, true, ["set local deadlock_timeout = '50ms'"]);
    const bb = await blocked(w, w.P2, pb);
    const pa = takeAs(w.P1, P.A, CELLAR, ["set local deadlock_timeout = '60s'"]);
    const ba = await blocked(w, w.P1, pa);
    await w.gate.exec('commit');
    const r = await both(pb, pa);
    if (!ba || !bb) out.push('HARNESS the race never opened: ' + js({ crown: ba, follower: bb }));
    if (r.problems.length) return out.concat(r.problems);
    if (!r.b || r.b.ok !== true) out.push('the crown\'s take answered ' + js(r.b));
    if (!r.a || (r.a.ok !== true && r.a.error !== 'ask_gone')) out.push('the follower\'s Take answered ' + js(r.a));
    const rows = await takesOf(w, P.B, CELLAR);
    if (!(await holds(w, P.B, CELLAR)) || rows.length !== 1) out.push('B holds the task with ' + rows.length + ' journal row(s): ' + js(rows));
    return out.concat(await noCardsFor(w, P, CELLAR));
  },
  R3: async (w) => {
    const out = [];
    const P = await party(w);
    const card = await cardFromC(w, P);
    await w.gate.exec('begin');
    await w.gate.query('select 1 from public.hero_tally_asks where id = $1 for update', [card.id]);
    const p1 = answerAs(w.P1, P.B, card.id, true);
    const b1 = await blocked(w, w.P1, p1);
    const p2 = answerAs(w.P2, P.B, card.id, false);
    const b2 = await blocked(w, w.P2, p2);
    await w.gate.exec('commit');
    const r = await both(p1, p2);
    if (!b1 || !b2) out.push('HARNESS the race never opened: ' + js({ take: b1, decline: b2 }));
    if (r.problems.length) return out.concat(r.problems);
    const landed = [r.a, r.b].filter((x) => x && x.ok === true);
    const gone = [r.a, r.b].filter((x) => x && x.error === 'ask_gone');
    if (landed.length !== 1 || gone.length !== 1) return out.concat('ONE CARD ANSWERED TWICE AT ONCE: ' + js([r.a, r.b]));
    const took = landed[0].declined !== true;
    const rows = await takesOf(w, P.B, CELLAR);
    if ((await holds(w, P.B, CELLAR)) !== took || rows.length !== (took ? 1 : 0)) out.push('the answer that landed (' + (took ? 'Take' : 'No thanks') + ') left B holding '
      + (await holds(w, P.B, CELLAR)) + ' with ' + rows.length + ' journal row(s)');
    if (took && (rows[0].via !== 'ask' || rows[0].from_user !== P.C)) out.push('B\'s row reads ' + js(rows));
    if ((await listed(w, P.B)).some((a) => a.task === CELLAR)) out.push('the card still stands after one answer landed');
    return out;
  },
  R4: async (w) => {
    const out = [];
    const P = await party(w);
    await w.db.query('update public.player_state set level_xp = $2 where user_id = $1 and slot = 0', [P.C, charXpForLevel(4)]);
    const lead = (await w.db.query('select user_id::text u from public.hr_party_lead_of($1::uuid)', [P.pid])).rows[0];
    if (!lead || lead.u !== P.C) throw harness('hr_party_lead_of does not name the out-levelling guest: ' + js(lead));
    /* the gate: the catalogue row each take's insert checks its key against (FOR KEY SHARE), held FOR UPDATE */
    await w.gate.exec('begin');
    await w.gate.query('select 1 from public.hr_tally_tasks where task_id = $1 for update', [CELLAR]);
    const pa = takeAs(w.P1, P.A, CELLAR);
    const ba = await blocked(w, w.P1, pa);
    const pc = takeAs(w.P2, P.C, CELLAR);
    const bc = await blocked(w, w.P2, pc);
    await w.gate.exec('commit');
    const r = await both(pa, pc);
    if (!ba || !bc) out.push('HARNESS the race never opened: ' + js({ crown: ba, guest: bc }));
    if (r.problems.length) return out.concat(r.problems);
    if (!r.a || r.a.ok !== true) out.push('the crown\'s take answered ' + js(r.a));
    if (!r.b || r.b.ok !== true) out.push('the guest\'s take answered ' + js(r.b));
    const rows = await takesOf(w, P.B, CELLAR);
    if (!(await holds(w, P.B, CELLAR)) || rows.length !== 1 || rows[0].via !== 'follow' || rows[0].by_user !== P.A) {
      out.push('THE FOLLOWER\'S LEADER: B should hold the task once, through the crown A\'s take; its journal reads ' + js(rows)
        + (rows.some((m) => m && m.by_user === P.C) ? ' (the guest C wrote it)' : ''));
    }
    return out.concat(await noCardsFor(w, P, CELLAR));
  },
  R5: async (w) => {
    const out = [];
    const P = await party(w);
    const card = await cardFromC(w, P);
    const cardA = (await listed(w, P.A)).find((a) => a.task === CELLAR);
    if (!cardA) throw harness('A was not asked about C\'s task: ' + js(await listed(w, P.A)));
    /* the gate: B's own key, held uncommitted, so B's No parks at its intents row, after it marked the card and before it commits */
    const key = idem();
    await w.gate.exec('begin');
    await w.gate.query(`insert into public.player_intents (user_id, intent_id, slot, intent, result, at) values ($1, $2, 0, 'race-gate', '{}'::jsonb, now())`, [P.B, key]);
    const pb = asClient(w.P2, P.B, 'select public.hr_tally_ask_answer(0, $1::uuid, false, $2::uuid) r', [card.id, key]).then(bare);
    const bb = await blocked(w, w.P2, pb);
    /* the crown takes it from its own card: its ask reads no No for B (uncommitted) and waits on B's card in its upsert */
    const pa = answerAs(w.P1, P.A, cardA.id, true);
    const ba = await blocked(w, w.P1, pa);
    await w.gate.exec('rollback');
    const r = await both(pb, pa);
    if (!bb || !ba) out.push('HARNESS the race never opened: ' + js({ no: bb, crown: ba }));
    if (r.problems.length) return out.concat(r.problems);
    if (!r.a || r.a.ok !== true || r.a.declined !== true) out.push('B\'s No thanks answered ' + js(r.a));
    if (!r.b || r.b.ok !== true) out.push('the crown\'s Take answered ' + js(r.b));
    const row = (await w.db.query('select declined_at is not null d from public.hero_tally_asks where user_id = $1 and slot = 0 and task_id = $2', [P.B, CELLAR])).rows[0];
    if (!row || row.d !== true) out.push('THE RE-ASK OVER A NO: B\'s No, committed while the crown\'s ask waited on its card, was written over: ' + js(row));
    if ((await listed(w, P.B)).some((a) => a.task === CELLAR)) out.push('B lists a card for a task it said No thanks to');
    if (await holds(w, P.B, CELLAR)) out.push('B holds a task it said No thanks to');
    return out;
  },
};

async function runRace(id, plant) {
  const w = await world(plant);
  try { return await RACES[id](w); } catch (e) { if (e.harness) throw e; return [harnessFail('the race', e)]; } finally { await w.close(); }
}
const harnessed = (p) => p.some((x) => answerVerdict([x]).kind === 'harness');

async function main() {
  if (!MUTATE) {
    let red = 0, n = 0, harness = 0;
    for (const id of Object.keys(RACES)) {
      if (ONLY.length && !ONLY.includes(id)) continue;
      n++;
      const p = await runRace(id, null);
      if (p.length) { red++; if (harnessed(p)) harness++; for (const m of p) console.error(`✗ ${id}: ${m}`); } else console.log(`✓ ${id}`);
    }
    console.log(red ? `tally-party-race: ${red} of ${n} race(s) red (${harness} HARNESS)` : `tally-party-race: all ${n} races green`);
    process.exit(harness ? 2 : red ? 1 : 0);
  }
  let missed = 0;
  for (const [id, m] of Object.entries(CONTROLS)) {
    if (ONLY.length && !ONLY.includes(id)) continue;
    const p = await runRace(m.race, m);
    if (p.length) { console.error(`✗ the control ${id} went RED: ${p.join('; ').slice(0, 300)}`); missed++; }
    else console.log(`✓ control ${id}: ${m.why}`);
  }
  /* judged by tests/_mutant-verdict.mjs: a catch is the race's own red line; a throw, or a race that never opened, is HARNESS */
  for (const [id, m] of Object.entries(MUTANTS)) {
    if (ONLY.length && !ONLY.includes(id)) continue;
    const p = await runRace(m.race, m);
    const miss = caseMiss(id + ': ' + m.why, m.race, harnessed(p) ? answerVerdict(p.filter((x) => answerVerdict([x]).kind === 'harness')) : answerVerdict(p, m.race));
    if (miss) { console.error('✗ ' + miss); missed++; } else console.log(`✓ ${m.race} goes red on ${id}: ${m.why} (${p[0].slice(0, 140)})`);
  }
  console.log(missed ? `tally-party-race --mutate: ${missed} survived or red` : `tally-party-race --mutate: all ${Object.keys(MUTANTS).length} caught, ${Object.keys(CONTROLS).length} controls green`);
  process.exit(missed ? 1 : 0);
}

main().catch((e) => { console.error('tally-party-race: HARNESS ' + String(e && e.message || e).slice(0, 800)); process.exit(2); });
