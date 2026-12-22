#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/hunt-equip-race.mjs — AN UPGRADE PUT ON IN A HUNT, ON A REAL POSTGRESQL 17, TWO CONNECTIONS AT ONCE: A PIECE MOVES ONCE, NEVER
//   TWICE, NEVER LOST (Security review of S-83, lane/sec-hunt-equip, 2026-12-06; supabase/migrations/1175-hunt-equip.sql hr_hunt_equip and
//   the hr_hunt_carry_land it restates).
//
//   node tests/hunt-equip-race.mjs                the proof; exit 0 = no piece duplicated, lost or stranded
//   node tests/hunt-equip-race.mjs --only=E1,E4a  those races
//   node tests/hunt-equip-race.mjs --mutate       every planted defect must go red, every control must stay green
//
// WHY NOT IN tests/hunt-sessions-settle.mjs. PGlite is ONE backend: its HUNT-EQUIP arm plays each order the locks admit one after the other,
// and so can never show that the locks admit ONLY those orders. This file runs the same chain, the same fixture and the real engine on a
// local PostgreSQL 17 cluster (tools/pg-replay.mjs), a separate backend per actor, and makes each overlap: a GATE connection holds the hero's
// character lock while the actors start, the watcher sees each actor's backend parked on a real Lock wait (pg_stat_activity), then the gate
// lets go and Postgres decides. A press goes as PostgREST sends it: one transaction, `authenticated`, the claim local.
//   E1   two presses at once, two keys, ONE ring for two ring slots: one lands, the other insufficient_item; one ring held, worn or on its way
//   E2   two presses at once, two keys, two helms for ONE slot: one lands, the other equip_pending; never a unique-key fault
//   E3   one key pressed twice at once: the second answers intent_in_flight at once and parks on nothing, the first lands, the ask-again
//        with the same key reads it (replayed); one journal row, one line on its way
//   E4a  a press and the settle that ENDS the hunt (its stamina), the press first: the piece comes home to the bag whole (hunt_equip_return)
//   E4b  the same, the settle first: the press answers no_hunt and moves nothing
//   E5a  a press for a slot whose earlier piece the racing settle LANDS, the press first: equip_pending, the earlier piece goes on
//   E5b  the same, the settle first: the earlier piece is on, the press is judged against it and lands later; and in both, no window
//        settled short of a piece's lands_at put it on
//   E6   a press and a Storage deposit of the hero's last helm at once: one lands, the other insufficient_item
//   E10  one Rare (1490-hunt-equip-pieces.sql), put on by the hunting hero and by the account's other hero in town at once: one wears or awaits
//        it, the other piece_worn or piece_escrowed; the row is the only copy and no base reaches a bag
//   E7   a party's settle (the instance lock, then each hero) with a press on each hero, two accounts: no deadlock, both land, both conserve
//   E8   a press and a carry (hr_hunt_restock) on one hero at once: both wait for one horizon; carry_at is the earliest of both pending tables
//   E9   the storm: every round a real settle, two presses, a replayed key and a Storage move all at once; the book after every round, and
//        at home every piece pressed has gone on or come back
// THE BOOK, after every race, for every gear item of the fixture: backpack + Storage + worn + on its way = what the hero began with; no line
// on its way under an ENDED session (stranded: it would never land or come home); an open session holding lines on their way has carry_at
// equal to the earliest of them (else the edge never cuts there and the landing trigger's WHEN never fires); the journal's pressed ops less
// its landed and returned ops = the lines on their way.
// THE TWO SERIALIZERS. Every 'hunt'-bucket press of an account upserts its rate bucket (hr_rpc_gate) and holds that row to commit, so two
// presses of one account queue there BY ACCIDENT. The contract is the character lock (hr_hunt_lock) and the bag row FOR UPDATE: the controls
// take the bucket out and must stay green on those alone.
// mutant-anchors: supabase/migrations/1490-hunt-equip-pieces.sql
// ci-step: pg17 | Hunt equip races - a piece moves once, never twice, never lost (PostgreSQL 17)
// ci-run: node tests/hunt-equip-race.mjs
// ci-run: node tools/mutant-gate.mjs node tests/hunt-equip-race.mjs --mutate
// Never touches production or the machine's own PostgreSQL service: it starts tools/pg-replay.mjs's scratch cluster. Env: HR_PG_PORT,
// HR_PG_DATA, HR_PG_BIN; HR_PG_TEMPLATE = an existing chain database to clone, 1175 applied over it, instead of the build of the whole chain.
// Exit: 0 green (--mutate: every mutant caught, every control green) · 1 red · 2 harness (no PostgreSQL 17 here: GitHub's pg17 job judges).
// ════════════════════════════════════════════════════════════════════════
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { bootPg, attachPg } from '../tools/pg-replay.mjs';
import { HARNESS as H } from './hunt-sessions-settle.mjs';

const MUTATE = process.argv.includes('--mutate');
const ONLY = (process.argv.find((a) => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
const TEMPLATE = process.env.HR_PG_TEMPLATE || undefined;
const LANE_FILES = ['1175-hunt-equip.sql', '1490-hunt-equip-pieces.sql'];
const UID = H.UIDS[0];
const FROM = Date.UTC(2026, 9, 29, 12, 0, 0);
const SHRIMP = 'cooked_shrimp';
const EQUIP = 'public.hr_hunt_equip(integer,jsonb,uuid)';
const LAND = 'public.hr_hunt_carry_land()';
/* every gear item a race moves: the book counts each */
const GEAR = ['practice_sword', 'iron_sword', 'bronze_sword', 'bronze_platebody', 'bronze_helm', 'iron_helm', 'bronze_boots', 'iron_boots', 'copper_ring'];
const eat = (id) => ({ action: { type: 'consume', id }, conditions: [{ metric: 'self_hp_pct', op: 'lt', value: 60 }], join: 'and' });
const WORN = { weapon: 'practice_sword', body: 'bronze_platebody' };
const HERO = { fromMs: FROM, level: 10, gold: 100000, inv: { [SHRIMP]: 100, iron_sword: 1, bronze_helm: 1, iron_helm: 1, copper_ring: 1 },
  bag: [{ item: SHRIMP, qty: 30 }], options: { supply_source: 'mine', on_empty: 'switch', gold_floor: 0, slots: [eat(SHRIMP), eat('salted_shrimp')] } };
const idem = () => crypto.randomUUID();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const js = (x) => JSON.stringify(x);
const ok = (r) => !!r && r.ok === true;
const short = (r) => (r && typeof r === 'object' ? (ok(r) ? { ok: true, ...(r.replayed ? { replayed: true } : {}) } : r) : r);

/* A --mutate defect or a control's edit, planted in every world built while it is set. */
let PLANT = null;

/* ── THE WORLD: a fresh database, a hero hunting in `worn`, one connection per actor ── */
async function world(M, hero, worn = WORN) {
  const { db, name } = await bootPg({ template: TEMPLATE, log: (s) => console.log(s) });
  const conns = [];
  const open = async (label) => {
    const c = await attachPg(name);
    c.label = label;
    c.pid = (await c.query('select pg_backend_pid() as p')).rows[0].p;
    conns.push(c);
    return c;
  };
  const w = { db, name, conns, problems: [], notes: [] };
  if (TEMPLATE) for (const f of LANE_FILES) await db.exec(readFileSync(join(H.ROOT, 'supabase', 'migrations', f), 'utf8').replace(/\r\n/g, '\n'));
  await H.pinDice(db);
  if (PLANT) await PLANT(db);
  w.gate = await open('gate'); w.watch = await open('watch'); w.A = await open('A'); w.B = await open('B'); w.C = await open('C'); w.S = await open('settle');
  w.pin = async (ms) => { for (const c of [db, ...conns]) await c.query(`select set_config('hr.test_now', $1, false)`, [new Date(ms).toISOString()]); };
  await w.pin(FROM);
  /* THE WORN SET, written before anyone enters (a fixture's town-side seeding), for every hero of the world */
  const uids = hero.party ? H.UIDS.slice(0, hero.party.length) : [UID];
  const beforeEnter = async () => {
    for (const u of uids) {
      await db.query('delete from public.player_equipment where user_id = $1 and slot = 0', [u]);
      for (const [k, v] of Object.entries(worn)) await db.query('insert into public.player_equipment (user_id, slot, equip_slot, item_id) values ($1, 0, $2, $3)', [u, k, v]);
    }
  };
  await db.query('begin');
  w.h = await H.hunter(db, M, { ...hero, beforeEnter });
  await db.query('commit');
  /* what each hero began with: the book every race is audited against */
  w.start = {};
  for (const u of uids) w.start[u] = await gearBook(db, u);
  w.close = async () => { for (const c of conns) await c.close(); await db.close(); };
  return w;
}

/* One client intent, as PostgREST sends it: its own transaction, `authenticated`, the claim local to it. */
async function asClient(c, uid, sql, params) {
  await c.exec('begin');
  try {
    await c.query(`select set_config('request.jwt.claim.sub', $1, true)`, [uid]);
    await c.exec('set local role authenticated');
    const r = await c.query(sql, params);
    await c.exec('commit');
    return Object.values(r.rows[0])[0];
  } catch (e) { await c.exec('rollback').catch(() => {}); throw e; }
}
const equip = (c, ops, key = idem(), uid = UID) => asClient(c, uid, 'select public.hr_hunt_equip(0, $1::text::jsonb, $2::uuid) r', [js(ops), key]);
const carry = (c, qty, key = idem(), uid = UID) => asClient(c, uid, 'select public.hr_hunt_restock(0, $1::text, $2::bigint, $3::uuid) r', [SHRIMP, qty, key]);
const bankMove = (c, item, qty, dir = 'deposit', uid = UID) => asClient(c, uid, 'select public.hr_bank_move(0, $1::text, $2::bigint, $3::text, $4::uuid) r', [item, qty, dir, idem()]);
const leave = (c, uid = UID) => asClient(c, uid, 'select public.hr_hunt_leave(0, $1::uuid) r', [idem()]);
const guard = (p) => p.then((v) => v, (e) => ({ threw: String(e && e.message).split('\n')[0], code: e && e.code }));

/* THE GATE: holds the hero's character lock in an open transaction, both of hr_hunt_lock's first two steps. */
async function holdGate(w, uid = UID) {
  await w.gate.exec('begin');
  await w.gate.query('select pg_advisory_xact_lock(hashtextextended($1, 0))', [uid + ':0']);
  await w.gate.query('select 1 from public.player_state where user_id = $1 and slot = 0 for update', [uid]);
  return () => w.gate.exec('commit');
}
/* The actor's backend is parked on a real lock; the evidence is what Postgres says, not a sleep. */
async function parked(w, c, ms = 20000) {
  const t0 = Date.now();
  for (;;) {
    const r = (await w.watch.query(`select wait_event_type t, wait_event e, pg_blocking_pids(pid) b from pg_stat_activity where pid = $1`, [c.pid])).rows[0];
    if (r && r.t === 'Lock') return `${c.label} (pid ${c.pid}) waits on ${r.e}, blocked by ${js(r.b)}`;
    if (Date.now() - t0 > ms) { w.problems.push(`CONTROL: ${c.label} never parked on a lock (last ${js(r)}): it did not wait for the character lock`); return null; }
    await sleep(5);
  }
}
/* Start the actors in this order, each parked before the next starts, then let go. */
async function race(w, actors, uid = UID) {
  const open = await holdGate(w, uid);
  const running = [];
  for (const [c, fn] of actors) {
    running.push(guard(fn(c)));
    w.notes.push(await parked(w, c));
  }
  await open();
  return Promise.all(running);
}

/* A settle's read and engine on the settle connection, its commit left to race. A read that answers `nothing` (not due, below the floor)
   or `no_hunt` is benign: `quiet` turns it into null instead of a harness error (the storm and the run-outs; a race's own window throws). */
async function proposal(w, M, toMs, uid = UID, quiet = false) {
  await w.pin(toMs);
  const exec = H.makeExec(w.S);
  const plan = await M.HS.readHuntSettle({ exec, user: uid, slot: 0, grounds: H.groundsOf(M), atMs: toMs }, 'tick');
  if (plan.answer) {
    if (quiet && (plan.answer.outcome === 'nothing' || plan.answer.reason === 'no_hunt')) return null;
    throw new Error('read answered ' + js(plan.answer).slice(0, 300));
  }
  const p = await M.HS.proposeHuntSettle(plan, plan.toMs, 0);
  if (!p.out.accrued) {
    if (quiet) return null;
    throw new Error('propose answered ' + js(p.out).slice(0, 200));
  }
  return { toMs: plan.toMs, commit: (c) => M.HS.commitHuntSettle(H.makeExec(c), { ...p.commit, project: null }) };
}
const settle = async (w, M, toMs, uid = UID) => {
  const p = await proposal(w, M, toMs, uid, true);
  if (!p) return null;
  const res = await p.commit(w.S);
  if (!res || res.ok !== true) w.problems.push(`CONTROL: the settle to +${toMs - FROM} answered ${js(res).slice(0, 200)}`);
  return p;
};
const isOpen = async (w, sid) => (await w.db.query('select ended_at is null o from public.hunt_sessions where id = $1', [sid])).rows[0].o;
/* settle on (10 s steps from `from`) until the hunt is over or `upto` */
async function runOut(w, M, from, upto, uid = UID) {
  for (let t = from; t <= upto; t += 10000) {
    if (!(await isOpen(w, w.h.sids[H.UIDS.indexOf(uid)] || w.h.sid))) return;
    await settle(w, M, FROM + t, uid);
  }
}

/* ── THE BOOK ── */
async function gearBook(db, uid = UID) {
  const rows = (await db.query(`select g.item,
      coalesce((select qty from public.player_inventory where user_id = $1 and slot = 0 and item_id = g.item), 0)::bigint as held,
      coalesce((select qty from public.account_bank where user_id = $1 and item_id = g.item), 0)::bigint as bank,
      (select count(*) from public.player_equipment where user_id = $1 and slot = 0 and item_id = g.item)::bigint as worn,
      (select count(*) from public.hunt_equip_pending where user_id = $1 and slot = 0 and item_id = g.item)::bigint as pending
    from unnest(string_to_array($2::text, ',')) g(item)`, [uid, GEAR.join(',')])).rows;
  return Object.fromEntries(rows.map((r) => [r.item, { held: Number(r.held), bank: Number(r.bank), worn: Number(r.worn), pending: Number(r.pending) }]));
}
const unitsOf = (b) => b.held + b.bank + b.worn + b.pending;
/* What every race must leave: every gear unit the hero began with, nothing made, nothing lost, nothing stranded, the journal agreeing. */
async function audit(w, label, uid = UID) {
  const b = await gearBook(w.db, uid);
  const start = w.start[uid];
  for (const id of GEAR) {
    if (unitsOf(b[id]) !== unitsOf(start[id])) w.problems.push(`${label}: UNITS: ${id} backpack ${b[id].held} + Storage ${b[id].bank} + worn ${b[id].worn} + on its way ${b[id].pending} <> the ${unitsOf(start[id])} it began with`);
  }
  const s = (await w.db.query(`select
      (select count(*) from public.hunt_equip_pending p join public.hunt_sessions h on h.id = p.session_id where p.user_id = $1 and h.ended_at is not null)::int stranded,
      (select count(*) from public.hunt_equip_pending p where p.user_id = $1)::int pending,
      (select count(*) from public.hunt_sessions h where h.user_id = $1 and h.ended_at is null
          and exists (select 1 from public.hunt_equip_pending p where p.session_id = h.id)
          and h.carry_at is distinct from (select min(x.at) from (select min(p.lands_at) as at from public.hunt_equip_pending p where p.session_id = h.id
                                                                 union all select min(q.lands_at) from public.hunt_bag_pending q where q.session_id = h.id) x))::int bad_carry_at,
      coalesce((select sum(jsonb_array_length(meta->'ops')) from public.player_ledger where user_id = $1 and kind = 'equip' and intent = 'hunt_equip'), 0)::int pressed,
      coalesce((select sum(jsonb_array_length(meta->'ops')) from public.player_ledger where user_id = $1 and kind = 'equip' and intent in ('hunt_equip_land', 'hunt_equip_return')), 0)::int done`, [uid])).rows[0];
  if (s.stranded) w.problems.push(`${label}: STRANDED: ${s.stranded} piece(s) on their way under an ended session (never to land or come home)`);
  if (s.bad_carry_at) w.problems.push(`${label}: CARRY_AT: an open session holds pieces on their way with carry_at not the earliest of them`);
  if (s.pressed - s.done !== s.pending) w.problems.push(`${label}: JOURNAL: ${s.pressed} ops pressed less ${s.done} landed or returned <> ${s.pending} on their way`);
  return { book: b, ...s };
}
const at = async (w, sid) => Number((await w.db.query('select floor(extract(epoch from settled_to) * 1000)::bigint s from public.hunt_sessions where id = $1', [sid])).rows[0].s) - FROM;
const worn = async (w, uid = UID) => Object.fromEntries((await w.db.query('select equip_slot, item_id from public.player_equipment where user_id = $1 and slot = 0', [uid])).rows.map((r) => [r.equip_slot, r.item_id]));
const landsOf = (r) => (r && r.hunt_equip && Array.isArray(r.hunt_equip.pending) ? Math.max(...r.hunt_equip.pending.map((p) => Number(p.lands_at_ms))) - FROM : null);

/* ── THE RACES ── */
const RACES = {
  async E1(M) {
    const w = await world(M, HERO);
    await settle(w, M, FROM + 10000);
    await w.pin(FROM + 12000);
    const [a, b] = await race(w, [[w.A, (c) => equip(c, { ring1: 'copper_ring' })], [w.B, (c) => equip(c, { ring2: 'copper_ring' })]]);
    const landed = [a, b].filter(ok), refused = [a, b].filter((r) => r && r.error === 'insufficient_item');
    if (landed.length !== 1 || refused.length !== 1 || refused[0].have !== 0 || refused[0].need !== 1) w.problems.push(`E1: one ring for two slots answered ${js([short(a), short(b)])}`);
    const n = await audit(w, 'E1');
    if (n.book.copper_ring.pending !== 1 || n.book.copper_ring.held !== 0) w.problems.push(`E1: the ring is ${js(n.book.copper_ring)}`);
    await runOut(w, M, 20000, 90000);
    const m = await audit(w, 'E1 after the landing');
    if (m.book.copper_ring.worn !== 1 || m.pending) w.problems.push(`E1: after the landing the ring is ${js(m.book.copper_ring)}`);
    w.notes.push(`answers ${js([short(a), short(b)])}`);
    return w;
  },
  async E2(M) {
    const w = await world(M, HERO);
    await settle(w, M, FROM + 10000);
    await w.pin(FROM + 12000);
    const [a, b] = await race(w, [[w.A, (c) => equip(c, { helmet: 'bronze_helm' })], [w.B, (c) => equip(c, { helmet: 'iron_helm' })]]);
    if (!ok(a) || !b || b.error !== 'equip_pending') w.problems.push(`E2: two helms for one slot answered ${js([short(a), short(b)])}`);
    const n = await audit(w, 'E2');
    if (n.pending !== 1 || n.book.bronze_helm.pending !== 1 || n.book.iron_helm.held !== 1) w.problems.push(`E2: left ${js({ bronze: n.book.bronze_helm, iron: n.book.iron_helm })}`);
    w.notes.push(`answers ${js([short(a), short(b)])}`);
    return w;
  },
  async E3(M) {
    const w = await world(M, HERO);
    await settle(w, M, FROM + 10000);
    await w.pin(FROM + 12000);
    const key = idem();
    const open = await holdGate(w);
    const first = guard(equip(w.A, { helmet: 'bronze_helm' }, key));
    w.notes.push(await parked(w, w.A));
    /* the second press of the key, while the first holds it: answered at once, parked on nothing (a timer, so a press that parks after all
       is a red line here, never a hung race) */
    const secondP = guard(equip(w.B, { helmet: 'bronze_helm' }, key));
    let second = await Promise.race([secondP, sleep(15000).then(() => ({ timedOut: true }))]);
    if (second && second.timedOut) w.problems.push('E3: the second press of one key waited behind the first instead of answering at once');
    await open();
    const a = await first;
    if (second && second.timedOut) second = await secondP;
    const again = await guard(equip(w.C, { helmet: 'bronze_helm' }, key));
    if (!ok(a) || !second || second.error !== 'intent_in_flight' || !ok(again) || again.replayed !== true) {
      w.problems.push(`E3: one key twice answered ${js([short(a), short(second), short(again)])}`);
    }
    const n = await audit(w, 'E3');
    const rows = Number((await w.db.query(`select count(*)::int c from public.player_ledger where user_id = $1 and kind = 'equip'`, [UID])).rows[0].c);
    if (n.pending !== 1 || rows !== 1) w.problems.push(`E3: ONE KEY MOVED TWICE: ${n.pending} on their way, ${rows} journal rows`);
    w.notes.push(`answers ${js([short(a), short(second), short(again)])}`);
    return w;
  },
  E4a: (M) => pressAndEnd(M, 'press', 'E4a'),
  E4b: (M) => pressAndEnd(M, 'settle', 'E4b'),
  E5a: (M) => pressAndLanding(M, 'press', 'E5a'),
  E5b: (M) => pressAndLanding(M, 'settle', 'E5b'),
  async E6(M) {
    const w = await world(M, HERO);
    await settle(w, M, FROM + 10000);
    await w.pin(FROM + 12000);
    const [a, b] = await race(w, [[w.A, (c) => equip(c, { helmet: 'bronze_helm' })], [w.B, (c) => bankMove(c, 'bronze_helm', 1)]]);
    const landed = [a, b].filter(ok);
    if (landed.length !== 1 || [a, b].filter((r) => r && r.error === 'insufficient_item').length !== 1) w.problems.push(`E6: one helm, two movers answered ${js([short(a), short(b)])}`);
    const n = await audit(w, 'E6');
    if (n.book.bronze_helm.pending + n.book.bronze_helm.bank !== 1 || n.book.bronze_helm.held !== 0) w.problems.push(`E6: the helm is ${js(n.book.bronze_helm)}`);
    w.notes.push(`press ${ok(a) ? 'landed' : a && a.error}, deposit ${ok(b) ? 'landed' : b && b.error}`);
    return w;
  },
  async E10(M) {
    const w = await world(M, HERO);
    await w.db.query("update public.hr_flags set enabled = true where key = 'trait_pieces'");
    const made = await asClient(w.C, UID, 'select public.hr_create_character(1) r', []);
    await w.db.query("update public.player_state set active_kind = 'idle', active_id = null, level_xp = (select level_xp from public.player_state where user_id = $1 and slot = 0) where user_id = $1 and slot = 1", [UID]);
    const id = (await w.db.query(`insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, hunt_id, step, depth, instance_id, kill_unit, at_ms)
      values ($1, 0, 'bronze_boots', 'boots', 5, 'rare', jsonb_build_array(jsonb_build_object('id', (select trait_id from public.hr_piece_traits order by n limit 1), 'rank', 1)),
              'mill_cellar', 0, 1, gen_random_uuid(), 0, 1) returning id`, [UID])).rows[0].id;
    await settle(w, M, FROM + 10000);
    await w.pin(FROM + 12000);
    const [a, b] = await race(w, [[w.A, (c) => equip(c, { boots: { piece: id } })],
      [w.B, (c) => asClient(c, UID, "select public.hr_piece_wear(1, $1::uuid, 'boots', $2::uuid) r", [id, idem()])]]);
    if ([a, b].filter(ok).length !== 1 || ![a, b].some((r) => r && ['piece_worn', 'piece_escrowed'].includes(r.error))) w.problems.push(`E10: one Rare, two heroes answered ${js([made && made.ok, short(a), short(b)])}`);
    const n = (await w.db.query(`select (select count(*) from public.trait_pieces where user_id = $1)::int as rows, (select count(*) from public.hunt_equip_pending where piece_id = $2)::int as way,
      (select count(*) from public.trait_pieces where id = $2 and worn_slot = 1 and escrow is null)::int as worn, (select count(*) from public.player_inventory where user_id = $1 and item_id = 'bronze_boots')::int as bag`, [UID, id])).rows[0];
    if (n.rows !== 1 || n.way + n.worn !== 1 || n.bag !== 0) w.problems.push(`E10: the Rare is ${js(n)}`);
    w.notes.push(`hunt ${ok(a) ? 'landed' : a && a.error}, town ${ok(b) ? 'landed' : b && b.error}`);
    return w;
  },
  async E7(M) {
    const w = await world(M, { fromMs: FROM, party: [{ ...HERO }, { ...HERO }] });
    const [u0, u1] = H.UIDS;
    await settle(w, M, FROM + 10000);
    const p = await proposal(w, M, FROM + 20000);
    /* the settle holds the instance, takes hero 0, parks on hero 1's lock (the gate holds it); each hero's press queues behind */
    const open = await holdGate(w, u1);
    const running = guard(p.commit(w.S));
    w.notes.push(await parked(w, w.S));
    const press0 = guard(equip(w.A, { helmet: 'bronze_helm' }, idem(), u0));
    w.notes.push(await parked(w, w.A));
    const press1 = guard(equip(w.B, { helmet: 'iron_helm' }, idem(), u1));
    w.notes.push(await parked(w, w.B));
    await open();
    const [res, a, b] = await Promise.all([running, press0, press1]);
    if (!res || res.ok !== true) w.problems.push(`E7: the party's settle answered ${js(res).slice(0, 300)}`);
    if (!ok(a) || !ok(b)) w.problems.push(`E7: the presses answered ${js([short(a), short(b)])}`);
    for (const [i, u] of [u0, u1].entries()) {
      const n = await audit(w, `E7 hero ${i}`, u);
      if (n.pending !== 1) w.problems.push(`E7 hero ${i}: ${n.pending} pieces on their way, not 1`);
    }
    /* the next windows land both, each on its own hero */
    await runOut(w, M, 30000, 100000);
    for (const [i, u] of [u0, u1].entries()) {
      const n = await audit(w, `E7 hero ${i} after the landing`, u);
      const want = i ? 'iron_helm' : 'bronze_helm';
      if ((await worn(w, u)).helmet !== want || n.pending) w.problems.push(`E7 hero ${i}: wears ${js(await worn(w, u))}, ${n.pending} on their way`);
    }
    return w;
  },
  async E8(M) {
    const w = await world(M, HERO);
    await settle(w, M, FROM + 10000);
    await w.pin(FROM + 12000);
    const [a, b] = await race(w, [[w.A, (c) => equip(c, { helmet: 'bronze_helm' })], [w.B, (c) => carry(c, 10)]]);
    if (!ok(a) || !ok(b)) w.problems.push(`E8: a press and a carry answered ${js([short(a), short(b)])}`);
    await audit(w, 'E8');
    const lands = landsOf(a);
    await runOut(w, M, 20000, 100000);
    const n = await audit(w, 'E8 after the landing');
    if ((await worn(w)).helmet !== 'bronze_helm' || n.pending) w.problems.push(`E8: wears ${js(await worn(w))} with ${n.pending} on their way (lands +${lands} ms)`);
    const bag = (await w.db.query('select coalesce(sum(p.qty), 0)::int q from public.hunt_bag_pending p join public.hunt_sessions h on h.id = p.session_id where h.user_id = $1', [UID])).rows[0].q;
    if (bag !== 0) w.problems.push(`E8: ${bag} carried units still on their way after the landing`);
    return w;
  },
  async E9(M) {
    const w = await world(M, { ...HERO, inv: { ...HERO.inv, bronze_sword: 1, bronze_boots: 1, iron_boots: 1 } },
      { ...WORN, helmet: 'bronze_helm', boots: 'bronze_boots' });
    /* the pairs a slot alternates between: each press names the one the slot will not hold once every piece on its way is on */
    const PAIRS = { helmet: ['bronze_helm', 'iron_helm'], boots: ['bronze_boots', 'iron_boots'], weapon: ['practice_sword', 'iron_sword', 'bronze_sword'] };
    const SLOTS = Object.keys(PAIRS);
    const ROUNDS = 16;
    const landed = new Map(); const refused = {}; let lastKey = null; let lastOps = null; let stored = 0;
    const note = (r, key, ops) => {
      if (r && r.threw) w.problems.push(`E9: a press threw ${r.threw} (${r.code})`);
      else if (ok(r)) { if (!r.replayed) landed.set(key, ops); }
      else { const e = (r && r.error) || 'none'; refused[e] = (refused[e] || 0) + 1; }
    };
    let settled = 0;
    for (let i = 1; i <= ROUNDS; i++) {
      const p = await proposal(w, M, FROM + i * 10000, UID, true);
      if (p) settled++;
      const base = await worn(w);
      for (const r of (await w.db.query('select equip_slot, item_id from public.hunt_equip_pending where user_id = $1 order by id', [UID])).rows) base[r.equip_slot] = r.item_id;
      const opsFor = (s) => { const pair = PAIRS[s]; const k = pair.indexOf(base[s]); return { [s]: pair[(k + 1) % pair.length] }; };
      const opsA = opsFor(SLOTS[i % SLOTS.length]), opsB = opsFor(SLOTS[(i + 1) % SLOTS.length]);
      const ka = idem(), kb = idem();
      /* a settle, two presses, a replay of the last round's key and a Storage move of the spare sword, all on the wire together, unparked */
      const [res, a, b, again, bank] = await Promise.all([
        guard(p ? p.commit(w.S) : Promise.resolve({ ok: true, idle: true })), guard(equip(w.A, opsA, ka)), guard(equip(w.B, opsB, kb)),
        guard(lastKey ? equip(w.C, lastOps, lastKey) : Promise.resolve(null)),
        guard(i % 2 ? bankMove(w.gate, 'bronze_sword', 1, stored ? 'withdraw' : 'deposit') : Promise.resolve(null)),
      ]);
      if (!res || res.ok !== true) w.problems.push(`E9 round ${i}: the settle answered ${js(res).slice(0, 240)}`);
      note(a, ka, opsA); note(b, kb, opsB);
      /* the last round's key again: a key that LANDED answers replayed and moves nothing; a REFUSED key was never consumed (1175: a refusal
         writes nothing), so it may land now as a fresh press, and is counted as one */
      if (lastKey && again && again.threw) w.problems.push(`E9: a replay threw ${again.threw}`);
      else if (lastKey && again && landed.has(lastKey) && ok(again) && again.replayed !== true) w.problems.push('E9: ONE KEY MOVED TWICE: a landed key moved a piece again');
      else if (lastKey && again && !landed.has(lastKey) && ok(again)) {
        if (again.replayed === true) w.problems.push('E9: a refused key answered replayed');
        else landed.set(lastKey, lastOps);
      }
      if (bank && bank.threw) w.problems.push(`E9: a Storage move threw ${bank.threw}`);
      if (ok(bank)) stored = stored ? 0 : 1;
      lastKey = ka; lastOps = opsA;
      await audit(w, `E9 round ${i}`);
      /* the storm is faster than the real minute the `hunt` bucket counts: a press must reach the locks, not the limiter */
      await w.db.exec('delete from public.hr_rate_counters');
    }
    /* home: every piece pressed has gone on or come back */
    await settle(w, M, FROM + (ROUNDS + 1) * 10000);
    await w.pin(FROM + (ROUNDS + 1) * 10000 + 5000);
    const lv = await guard(leave(w.A));
    if (!ok(lv)) w.problems.push(`E9: the Leave answered ${js(lv).slice(0, 200)}`);
    await runOut(w, M, (ROUNDS + 2) * 10000, (ROUNDS + 20) * 10000);
    const n = await audit(w, 'E9 at home');
    if (await isOpen(w, w.h.sid)) w.problems.push('E9: CONTROL: the Leave never closed the hunt');
    if (n.pending) w.problems.push(`E9: ${n.pending} pieces still on their way at home`);
    if (!(landed.size >= 6)) w.problems.push(`E9: CONTROL: only ${landed.size} presses landed, so few raced a settle`);
    if (!(settled >= ROUNDS / 2)) w.problems.push(`E9: CONTROL: only ${settled} of ${ROUNDS} rounds had a window to settle`);
    w.notes.push(`${ROUNDS} rounds (${settled} with a settle): ${landed.size} presses landed, refused ${js(refused)}; at home wearing ${js(await worn(w))}`);
    return w;
  },
};

/* A PRESS AND THE SETTLE THAT ENDS THE HUNT (its stamina runs out inside the window). */
async function pressAndEnd(M, first, label) {
  const w = await world(M, { ...HERO, stamina: 25000 });
  await settle(w, M, FROM + 10000);
  const p = await proposal(w, M, FROM + 30000);
  const actors = [[w.A, (c) => equip(c, { helmet: 'bronze_helm', weapon: 'iron_sword' })], [w.S, (c) => p.commit(c)]];
  const [a, res] = first === 'press' ? await race(w, actors) : (await race(w, actors.slice().reverse())).reverse();
  if (!res || res.ok !== true) w.problems.push(`${label}: the settle answered ${js(res).slice(0, 300)}`);
  const s = (await w.db.query('select end_reason r from public.hunt_sessions where id = $1', [w.h.sid])).rows[0];
  if (s.r !== 'stamina') w.problems.push(`${label}: CONTROL: the window ended ${s.r}, not stamina`);
  if (first === 'press' ? !ok(a) : (!a || a.error !== 'no_hunt')) w.problems.push(`${label}: the press answered ${js(short(a)).slice(0, 240)}`);
  const n = await audit(w, label);
  if (n.pending || n.book.bronze_helm.held !== 1 || n.book.iron_sword.held !== 1 || (await worn(w)).weapon !== 'practice_sword') {
    w.problems.push(`${label}: the ended hunt left ${js({ helm: n.book.bronze_helm, sword: n.book.iron_sword, worn: await worn(w) })}`);
  }
  const intents = (await w.db.query(`select intent from public.player_ledger where user_id = $1 and kind = 'equip' order by id`, [UID])).rows.map((r) => r.intent).join(',');
  if (intents !== (first === 'press' ? 'hunt_equip,hunt_equip_return' : '')) w.problems.push(`${label}: the journal reads ${intents || 'nothing'}`);
  w.notes.push(`press: ${ok(a) ? 'landed' : a && a.error}; hunt ended ${s.r}; journal ${intents || 'none'}`);
  return w;
}

/* A PRESS FOR A SLOT WHOSE EARLIER PIECE THE RACING SETTLE LANDS. The earlier press goes at +12 s and lands at its seed horizon; the windows
   short of it must leave it on its way; the settle that reaches it races the second press. */
async function pressAndLanding(M, first, label) {
  const w = await world(M, HERO);
  await settle(w, M, FROM + 10000);
  await w.pin(FROM + 12000);
  const p1 = await guard(equip(w.A, { helmet: 'bronze_helm' }));
  const lands = landsOf(p1);
  if (!ok(p1) || !(lands >= 12000 + 32000)) { w.problems.push(`${label}: the first press answered ${js(short(p1))}, lands +${lands} ms`); return w; }
  /* every window settled short of the landing leaves the piece on its way */
  for (const t of [20000, 30000, 40000]) {
    if (t >= lands) break;
    await settle(w, M, FROM + t);
    if ((await worn(w)).helmet) w.problems.push(`${label}: settled to +${await at(w, w.h.sid)} ms, short of +${lands} ms, the helm is already on: it landed before its lands_at`);
  }
  /* the window that reaches the landing (the edge cuts it there), raced by a press for the same slot; a window the edge cut shorter
     still is settled first (none lands) */
  let p = await proposal(w, M, FROM + lands + 8000);
  for (let k = 0; k < 3 && p.toMs - FROM < lands; k++) {
    const r = await p.commit(w.S);
    if (!r || r.ok !== true) w.problems.push(`${label}: CONTROL: a window short of the landing answered ${js(r).slice(0, 200)}`);
    p = await proposal(w, M, FROM + lands + 8000);
  }
  if (p.toMs - FROM !== lands) w.problems.push(`${label}: CONTROL: the window was not cut at the landing (+${p.toMs - FROM} ms, lands +${lands} ms)`);
  const actors = [[w.B, (c) => equip(c, { helmet: 'iron_helm' })], [w.S, (c) => p.commit(c)]];
  const [b, res] = first === 'press' ? await race(w, actors) : (await race(w, actors.slice().reverse())).reverse();
  if (!res || res.ok !== true) w.problems.push(`${label}: the settle answered ${js(res).slice(0, 300)} (a press must cost it no retry)`);
  if (first === 'press' ? (!b || b.error !== 'equip_pending') : !ok(b)) w.problems.push(`${label}: the second press answered ${js(short(b))}`);
  const n = await audit(w, label);
  if ((await worn(w)).helmet !== 'bronze_helm') w.problems.push(`${label}: the window that reached +${lands} ms left the helmet ${js((await worn(w)).helmet)}`);
  if (n.pending !== (first === 'press' ? 0 : 1)) w.problems.push(`${label}: ${n.pending} pieces on their way after the landing`);
  /* the next windows land the second piece (the settle first), or nothing more (the press first) */
  await runOut(w, M, lands + 10000, lands + 90000);
  const m = await audit(w, `${label} after the next windows`);
  const want = first === 'press' ? 'bronze_helm' : 'iron_helm';
  if ((await worn(w)).helmet !== want || m.pending) w.problems.push(`${label}: at last wears ${js((await worn(w)).helmet)} with ${m.pending} on their way, want ${want}`);
  w.notes.push(`first press lands +${lands} ms; the second ${ok(b) ? 'landed' : b && b.error}`);
  return w;
}

/* ── MUTANTS AND CONTROLS: a body edited before each race runs (`fn`: its signature; `edits`: [find, replacement] pairs, each anchor found
   exactly once in the live body; written out in each entry so tests/mutant-anchors.mjs reads them). Each mutant must go red on its named
   problem; each control must stay green. ── */
const CONTROLS = {
  locks_alone: { fn: EQUIP, races: ['E1', 'E2', 'E6'], why: 'the character lock and the bag row alone (no rate bucket) keep every piece once',
    edits: [["  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;\n", '']] },
};
const MUTANTS = {
  no_debit: { fn: EQUIP, races: ['E1'], want: /UNITS/, why: 'the press never takes the piece out of the bag (a dupe)',
    edits: [['    delete from public.player_inventory where user_id = v_uid and slot = p_slot and item_id = v_item and qty <= v_need;\n    if not found then\n      update public.player_inventory set qty = qty - v_need where user_id = v_uid and slot = p_slot and item_id = v_item;\n    end if;\n', '    null;\n']] },
  no_hero_lock: { fn: EQUIP, races: ['E4b'], want: /the press answered|never parked/, why: 'the press takes no character lock (and no bucket)',
    edits: [["  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;\n", ''],
      ['  v_s := public.hr_hunt_lock(v_uid, p_slot);\n', '  select * into v_s from public.hunt_sessions where user_id = v_uid and slot = p_slot and ended_at is null;\n']] },
  lost_at_end: { fn: LAND, races: ['E4a'], want: /UNITS|ended hunt left/, why: 'a piece on its way is lost when the hunt ends first',
    edits: [['      if v_r.item_id is not null and v_r.piece_id is null then\n        insert into public.player_inventory as pi (user_id, slot, item_id, qty) values (new.user_id, new.slot, v_r.item_id, 1)\n          on conflict (user_id, slot, item_id) do update set qty = pi.qty + 1;\n      end if;\n', '']] },
  lands_early: { fn: LAND, races: ['E5b'], want: /landed before its lands_at/, why: 'a piece goes on at the next commit, before its lands_at',
    edits: [['  v_upto := new.settled_to;\n', "  v_upto := 'infinity'::timestamptz;\n"]] },
  slot_twice: { fn: EQUIP, races: ['E2'], want: /two helms for one slot/, why: 'a slot on its way takes a second piece',
    edits: [['    if exists (select 1 from public.hunt_equip_pending p where p.session_id = v_s.id and p.equip_slot = v_k) then\n', '    if false then\n']] },
  no_carry_at: { fn: EQUIP, races: ['E4a'], want: /STRANDED|CARRY_AT|ended hunt left/,
    why: 'the press leaves carry_at alone (the edge never cuts at the landing, the end never brings the piece home)',
    edits: [['  update public.hunt_sessions set carry_at = least(coalesce(carry_at, v_at), v_at), version = version + 1 where id = v_s.id;\n',
      '  update public.hunt_sessions set version = version + 1 where id = v_s.id;\n']] },
};
const plantOf = (m) => async (db) => {
  let def = String((await db.query('select pg_get_functiondef($1::regprocedure) d', [m.fn])).rows[0].d).split(String.fromCharCode(13)).join('');
  for (const [find, to] of m.edits) {
    if (def.split(find).length !== 2) throw new Error(`plant anchor not found exactly once in ${m.fn}: ${find.slice(0, 60)}`);
    def = def.replace(find, () => to);
  }
  await db.exec(def);
};

async function runOne(M, name) {
  const t0 = Date.now();
  let w;
  try { w = await RACES[name](M); }
  catch (e) { return { name, problems: [`HARNESS: ${String(e && e.stack || e).slice(0, 600)}`], notes: [], ms: Date.now() - t0 }; }
  const res = { name, problems: w.problems, notes: w.notes.filter(Boolean), ms: Date.now() - t0 };
  await w.close();
  return res;
}

async function main() {
  const M = await H.loadEdge(H.ROOT);
  const { db, name: probe } = await bootPg({ template: TEMPLATE, log: (m) => console.log(m) });
  console.log(`hunt-equip-race on ${String((await db.query('select version() v')).rows[0].v).split(',')[0]} (clones of ${probe.slice(0, 4)}…)`);
  await db.close();
  if (MUTATE) {
    let bad = 0;
    for (const c of Object.values(CONTROLS)) {
      for (const name of c.races) {
        PLANT = plantOf(c);
        const res = await runOne(M, name);
        PLANT = null;
        if (res.problems.length) { bad++; console.error(`✗ CONTROL ${name} went red on: ${c.why}  ${js(res.problems).slice(0, 400)}`); }
        else console.log(`✓ CONTROL ${name} stays green on: ${c.why}`);
      }
    }
    for (const m of Object.values(MUTANTS)) {
      for (const name of m.races) {
        PLANT = plantOf(m);
        const res = await runOne(M, name);
        PLANT = null;
        const hit = res.problems.find((p) => m.want.test(p) && !/^HARNESS/.test(p));
        if (hit) console.log(`✓ ${name} goes red on: ${m.why}  (${hit.slice(0, 160)})`);
        else { bad++; console.error(`✗ ${name} stayed green on: ${m.why}  ${js(res.problems).slice(0, 400)}`); }
      }
    }
    const n = Object.keys(MUTANTS).length, k = Object.keys(CONTROLS).length;
    console.log(bad ? `hunt-equip-race --mutate: ${bad} mutant(s) survived or control(s) red` : `hunt-equip-race --mutate: all ${n} mutants killed, ${k} control(s) green`);
    process.exit(bad ? 1 : 0);
  }
  let red = 0; let total = 0;
  for (const name of Object.keys(RACES)) {
    if (ONLY.length && !ONLY.includes(name)) continue;
    total++;
    const res = await runOne(M, name);
    const line = `${name} (${(res.ms / 1000).toFixed(1)} s)`;
    if (res.problems.length) { red++; console.error(`✗ ${line}`); for (const p of res.problems) console.error(`    ${p}`); }
    else console.log(`✓ ${line}`);
    for (const n of res.notes) console.log(`    ${n}`);
  }
  console.log(red ? `hunt-equip-race: ${red} of ${total} races red` : `hunt-equip-race: all ${total} races green, no piece duplicated, lost or stranded`);
  process.exit(red ? 1 : 0);
}

main().catch((e) => { console.error(`HARNESS: ${e && e.stack || e}`); process.exit(2); });
