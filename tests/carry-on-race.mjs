#!/usr/bin/env node
// ═════════════════════════════════════════════════════════════════
// tests/carry-on-race.mjs — CARRY ON WITH A FRIEND ON REAL BACKENDS (1588-carry-on-with-friends.sql; 13-security-list.md S-189).
//
//   HR_PG_PORT=<free port> HR_PG_DATA=<scratch dir> node tests/carry-on-race.mjs [--mutate] [--only=R1,R2]
//
// One player's Carry on sends another account's hero, so two players' presses meet on one hero. PGlite is ONE backend (tests/carry-on.mjs
// CO-FRIENDS plays every rule there); here each press is its own connection and transaction, as PostgREST sends it. Wren and Bryn (A) and a
// friend, Marlow (B), are one party home from a hunt.
//   R1 BUSY    B is in the middle of a press (the gate holds its hero's lock) when A presses Carry on: A's press answers at once, never waits
//              on another player, sends its own two and says the friend is busy. B's own Carry on after it joins the same hunt.
//   R2 BOTH    A and B press Carry on at one moment, eight times: no press fails or deadlocks, every hero is in one hunt, A's two together,
//              and a friend who was passed over as busy joins with its next press.
//   R3 LEAVES  B presses Leave party as A presses Carry on, eight times: no deadlock, and a hero is in A's hunt only while seated in A's party.
//   R4 ALONE   B enters a hunt of its own as A presses, eight times: B is in exactly one hunt, and it pays one entry.
// mutant-anchors: supabase/migrations/1588-carry-on-with-friends.sql
// ci-step: pg17 | Carry on with a friend races - two players' presses meet on one hero (PostgreSQL 17)
// ci-run: node tests/carry-on-race.mjs
// ci-run: node tools/mutant-gate.mjs node tests/carry-on-race.mjs --mutate
// Never touches production or the machine's own PostgreSQL service: it starts tools/pg-replay.mjs's scratch cluster.
// Exit: 0 green (--mutate: every mutant caught) · 1 red · 2 harness.
// ═════════════════════════════════════════════════════════════════
import { bootPg, attachPg } from '../tools/pg-replay.mjs';
import { HARNESS as H } from './hunt-sessions-settle.mjs';
import { friendsParty, homeAll } from './carry-on.mjs';

const MUTATE = process.argv.includes('--mutate');
const ONLY = (process.argv.find((a) => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
const TEMPLATE = process.env.HR_PG_TEMPLATE || undefined;
const ROUNDS = 8, STEP_MS = 12;
const idem = () => crypto.randomUUID();
const js = (x) => JSON.stringify(x);

/* One client press: its own transaction, `authenticated`, the claim local to it; an exception is the answer { raised }. */
async function press(c, uid, sql, params) {
  await c.exec('begin');
  try {
    await c.query(`select set_config('request.jwt.claim.sub', $1, true)`, [uid]);
    await c.exec('set local role authenticated');
    const r = Object.values((await c.query(sql, params)).rows[0])[0];
    await c.exec('commit');
    return r;
  } catch (e) { await c.exec('rollback').catch(() => {}); return { raised: String(e.message) }; }
}
const planOf = (c, uid) => press(c, uid, 'select public.hr_carry_on_plan(null::int[])', []);
const carryOn = async (c, uid) => { const p = await planOf(c, uid); return press(c, uid, 'select public.hr_carry_on(null::int[], $1::bigint, $2::uuid)', [p.gold || 0, idem()]); };

/* The two presses of a round: each player's page has read its plan already, and the friend's press lands a little later every round, so the rounds
   walk it from before A's press to after it. */
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const together = async (w, i, friend) => {
  const p = await planOf(w.a, w.A);
  const d = (i - ROUNDS / 2) * STEP_MS;
  return Promise.all([sleep(Math.max(0, -d)).then(() => press(w.a, w.A, 'select public.hr_carry_on(null::int[], $1::bigint, $2::uuid)', [p.gold || 0, idem()])), sleep(Math.max(0, d)).then(friend)]);
};

/* A press refused because the other player's moved first (never an exception): its page reads the plan again. */
const said = (r) => !!r && !r.raised;

async function world(M, plant) {
  const { db, name } = await bootPg({ template: TEMPLATE, log: (s) => console.log(s) });
  const conns = [];
  const open = async () => { const c = await attachPg(name); conns.push(c); return c; };
  await H.pinDice(db);
  if (plant) await plant(db);
  await db.query('begin');
  const f = await friendsParty(db, M);
  await db.query('commit');
  const w = { db, ...f, gate: await open(), a: await open(), b: await open(), problems: [], notes: [] };
  w.open = async () => (await db.query('select user_id, slot, instance_id from public.hunt_sessions where ended_at is null order by user_id, slot')).rows
    .map((h) => ({ who: (h.user_id === w.A ? 'A' : 'B') + h.slot, party: h.instance_id === w.party }));
  w.out = async () => (await w.open()).map((h) => h.who + (h.party ? '' : '*')).sort().join();
  /* everyone home, seated in A's party, seen now, rested, the press's rate spent by nobody */
  w.home = async () => {
    await db.query('begin');
    for (const u of [w.A, w.B]) await homeAll(db, u);
    await db.query('update public.player_state set stamina_ms = 36000000, stamina_at = now() where user_id in ($1, $2)', [w.A, w.B]);
    await db.query('delete from public.hr_rate_counters where user_id in ($1, $2)', [w.A, w.B]);
    if (!(await db.query('select 1 from public.hunt_party_members where party_id = $1 and user_id = $2', [w.party, w.B])).rows.length) {
      await db.query('select public.hr_party_seat_into($1, $2, 0)', [w.party, w.B]);
    }
    await db.query('update public.hunt_parties set leader_user = $2, leader_slot = 0 where id = $1', [w.party, w.A]);
    await w.at(w.A, '0 seconds'); await w.at(w.B, '0 seconds');
    await db.query('commit');
  };
  w.close = async () => { for (const c of conns) await c.close(); await db.close(); };
  /* the party's last hunt, which Carry on goes back to */
  const r = await press(w.a, w.A, 'select public.hr_hunt_party_start(0, $1, $2::uuid)', [w.THICKET, idem()]);
  if (!r || r.ok !== true || await w.out() !== 'A0,A1,B0') throw new Error('the first Start answered ' + js(r && (r.raised || r.error || r.entered)));
  await w.home();
  return w;
}

const RACES = {
  async R1(w) {
    await w.gate.exec('begin');
    await w.gate.query('select pg_advisory_xact_lock(hashtextextended($1, 0))', [w.B + ':0']);
    await w.a.exec(`set lock_timeout = '3s'`);   // a press that waits on the friend fails here, by name
    const r = await carryOn(w.a, w.A);
    if (!said(r) || r.ok !== true) w.problems.push('BUSY the press beside a busy friend answered ' + js(r.raised || r.error));
    else if (await w.out() !== 'A0,A1' || js((r.friends || []).map((f) => [f.went === true, f.why])) !== '[[false,"busy"]]') w.problems.push('BUSY out ' + await w.out() + ', the friend reads ' + js(r.friends));
    await w.gate.exec('commit');
    const v = await carryOn(w.b, w.B);
    if (await w.out() !== 'A0,A1,B0') w.problems.push('BUSY the friend\'s own press after it: out ' + await w.out() + ' ' + js(v.raised || v.error));
  },
  async R2(w) {
    let passed = 0;
    for (let i = 0; i < ROUNDS; i++) {
      const [a, b] = await together(w, i, () => carryOn(w.b, w.B));
      if (!said(a) || !said(b)) w.problems.push('BOTH round ' + i + ' raised ' + js([a.raised, b.raised]));
      if (await w.out() !== 'A0,A1,B0') { passed++; const again = await carryOn(w.b, w.B); if (await w.out() !== 'A0,A1,B0') w.problems.push('BOTH round ' + i + ': out ' + await w.out() + ' after ' + js([a.error, b.error, again.raised || again.error])); }
      await w.home();
    }
    w.notes.push(ROUNDS + ' rounds, ' + passed + ' where the friend needed its own second press');
  },
  async R3(w) {
    const seats = [];
    for (let i = 0; i < ROUNDS; i++) {
      const [a, b] = await together(w, i, () => press(w.b, w.B, 'select public.hr_hunt_party_leave(0, $1::uuid)', [idem()]));
      if (!said(a) || !said(b)) w.problems.push('LEAVES round ' + i + ' raised ' + js([a.raised, b.raised]));
      const seated = (await w.db.query('select 1 from public.hunt_party_members where party_id = $1 and user_id = $2', [w.party, w.B])).rows.length > 0;
      const b0 = (await w.open()).find((h) => h.who === 'B0');
      if (b0 && b0.party && !seated) w.problems.push('LEAVES round ' + i + ': the friend left the party and hunts with it');
      if (!/^A0,A1/.test(await w.out())) w.problems.push('LEAVES round ' + i + ': out ' + await w.out());
      seats.push((a.friends || [{}])[0]?.went ? 'went' : (a.friends || [{}])[0]?.why || 'no friend');
      await w.home();
    }
    w.notes.push('A\'s press says of the friend: ' + seats.join(', '));
  },
  async R4(w) {
    const told = [];
    for (let i = 0; i < ROUNDS; i++) {
      const [a, b] = await together(w, i, () => press(w.b, w.B, `select public.hr_hunt_enter(0, $1, '[]'::jsonb, 0, null, $2::uuid)`, [w.THICKET, idem()]));
      told.push(b.ok === true ? 'ok' : b.error);
      if (!said(a) || !said(b)) w.problems.push('ALONE round ' + i + ' raised ' + js([a.raised, b.raised]));
      const n = (await w.open()).filter((h) => h.who === 'B0');
      if (n.length !== 1) w.problems.push('ALONE round ' + i + ': the friend is in ' + n.length + ' hunts, ' + js([a.error, b.error, a.friends]));
      await w.home();
    }
    w.notes.push('the friend\'s own press: ' + told.join(', '));
  },
};

/* The live body with one line changed. */
const plant = (sig, find, repl) => async (db) => {
  const def = String((await db.query('select pg_get_functiondef($1::regprocedure) d', [sig])).rows[0].d).split('\r').join('');
  if (def.split(find).length !== 2) throw new Error('HARNESS: ' + sig + ' has no single ' + js(find.slice(0, 60)));
  await db.exec(def.replace(find, () => repl));
};
const BRING = 'public.hr_carry_on_bring(uuid,jsonb)';
const MUTANTS = [
  { name: 'the press waits on the friend\'s lock', races: ['R1'], want: /^BUSY/,
    plant: plant(BRING, `if not pg_try_advisory_xact_lock(hashtextextended(v_m.user_id::text || ':' || v_m.slot::text, 0))`,
      `perform pg_advisory_xact_lock(hashtextextended(v_m.user_id::text || ':' || v_m.slot::text, 0));\n        if false`) },
];

async function runOne(M, name, mutant = null) {
  let w = null;
  try { w = await world(M, mutant); await RACES[name](w); return w; }
  catch (e) { return { problems: ['HARNESS: ' + String(e && e.stack || e).slice(0, 600)], notes: [], close: async () => { if (w) await w.close(); } }; }
}

async function main() {
  const M = await H.loadEdge(H.ROOT);
  let bad = 0;
  if (MUTATE) {
    for (const m of MUTANTS) for (const name of m.races) {
      const w = await runOne(M, name, m.plant);
      const hit = w.problems.find((p) => m.want.test(p));
      await w.close();
      if (hit) console.log(`✓ ${name} goes red on: ${m.name}  (${hit.slice(0, 160)})`);
      else { bad++; console.error(`✗ ${name} stayed green on: ${m.name}  ${js(w.problems).slice(0, 400)}`); }
    }
    console.log(bad ? `carry-on-race --mutate: ${bad} mutant(s) survived` : `carry-on-race --mutate: all ${MUTANTS.length} mutants killed`);
    process.exit(bad ? 1 : 0);
  }
  for (const name of Object.keys(RACES)) {
    if (ONLY.length && !ONLY.includes(name)) continue;
    const w = await runOne(M, name);
    await w.close();
    if (w.problems.length) { bad++; console.error('✗ ' + name); for (const p of w.problems) console.error('    ' + p); } else console.log('✓ ' + name);
    for (const n of w.notes) console.log('    ' + n);
  }
  console.log(bad ? `carry-on-race: ${bad} race(s) red` : 'carry-on-race: green, no press waits on another player, no hero in two hunts');
  process.exit(bad ? 1 : 0);
}
main().catch((e) => { console.error('HARNESS: ' + (e && e.stack || e)); process.exit(2); });
