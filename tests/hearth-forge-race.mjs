#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/hearth-forge-race.mjs — ONE HEARTH MOLD PRESSED TWICE AT ONCE, ON REAL BACKENDS: THE RACE PGLITE CAN'T RUN
//   (Security read of supabase/migrations/2672-hearth-molds.sql, S-349, 2026-12-24.)
//
//   HR_PG_PORT=<free port> HR_PG_DATA=<scratch dir> node tests/hearth-forge-race.mjs [--mutate] [--only=R1,R3]
//
// PostgreSQL 17, real connections, each press its own transaction as PostgREST sends it, two heroes of one account (each its own hero lock). Each race is
// pinned open by a GATE until pg_stat_activity shows both presses parked on a Lock.
//   R1 one full mold forged onto two items at once: one lands, the other is unknown_mold; one fee, one mold spent, one item held
//   R2 both Traits of one offer picked at once: one lands, the other is no_offer; the item holds one new Trait and climbs once
//   R3 one stack of parts put in two molds at once: one lands, the other is short; every part is in one place
//   R4 a mold emptied while it is forged: either the parts come back or the item is held, never both
// THE SERIALIZERS. Two presses of one account already queue on its rate bucket (hr_rpc_gate) BY ACCIDENT; the CONTRACT is the row locks. So every race is played
// with the bucket taken out, and each mutant takes one lock out with it.
// mutant-anchors: supabase/migrations/2672-hearth-molds.sql
// ci-step: pg17 | Hearth forge races - one mold pressed twice at once, one lands (PostgreSQL 17)
// ci-run: node tests/hearth-forge-race.mjs
// ci-run: node tools/mutant-gate.mjs node tests/hearth-forge-race.mjs --mutate
// Never touches production or the machine's own PostgreSQL service: it starts tools/pg-replay.mjs's scratch cluster.
// Exit: 0 green (--mutate: every mutant caught) · 1 red · 2 harness.
// ════════════════════════════════════════════════════════════════════════
import { bootPg, attachPg } from '../tools/pg-replay.mjs';
import { ownHeroSlots } from './_slots.mjs';
import { forgeFee, moldParts } from '../src/core/hearth-mold.js';

const MUTATE = process.argv.includes('--mutate');
const ONLY = (process.argv.find((a) => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
const idem = () => crypto.randomUUID(), sleep = (ms) => new Promise((r) => setTimeout(r, ms)), js = (x) => JSON.stringify(x);
const harness = (m) => Object.assign(new Error(m), { harness: true });
let serial = 0;

const FILL = 'public.hr_mold_fill(integer,uuid,jsonb,uuid)', EMPTY = 'public.hr_mold_empty(integer,uuid,uuid)';
const FORGE = 'public.hr_forge(integer,uuid,uuid,bigint,uuid)', PICK = 'public.hr_forge_pick(integer,uuid,text,uuid)';
const BUCKET = [FILL, EMPTY, FORGE, PICK].map((fn) => [fn, "if v_uid is not null and not public.hr_rpc_gate('hunt') then", 'if false then']);
const MUTANTS = {
  forge_no_row_lock: { race: 'R1', why: 'nothing holds the mold: both presses read it full, and both forge', edits: [[FORGE, 'perform 1 from public.trait_pieces where id in (p_mold, p_piece) and user_id = v_uid order by id for update;', 'null;']] },
  pick_no_lock: { race: 'R2', why: 'neither row is held: both presses read the offer open, and both answer it',
    edits: [[PICK, 'where id = p_piece and user_id = v_uid for update;', 'where id = p_piece and user_id = v_uid;'], [PICK, 'from public.hearth_forgings where piece_id = v_p.id for update;', 'from public.hearth_forgings where piece_id = v_p.id;']] },
  empty_no_lock: { race: 'R4', why: 'the parts are read before the lock: they come back from a mold already spent',
    edits: [[EMPTY, 'where id = p_mold and user_id = v_uid for update;', 'where id = p_mold and user_id = v_uid;'], [EMPTY, 'from public.hearth_molds where piece_id = v_p.id for update;', 'from public.hearth_molds where piece_id = v_p.id;']] },
};

const PARTS = moldParts(), NAMED = PARTS.find((p) => p.named && p.band === 1 && p.type === 'raider').item;
const plain = (type) => PARTS.find((p) => p.type === type && p.band === 0 && p.item !== NAMED).item;
const FULL = { [plain('raider')]: 1150, [plain('beast')]: 750, [NAMED]: 100 }, FEE = forgeFee({ itemLevel: 60, rarity: 'rare', traits: [{ rank: 2 }] });

async function world(plant) {
  const { db, name } = await bootPg({ template: process.env.HR_PG_TEMPLATE || undefined, log: (s) => console.log(s) });
  for (const [fn, find, repl] of [...BUCKET, ...((plant && plant.edits) || [])]) {
    const body = String((await db.query('select pg_get_functiondef($1::regprocedure) d', [fn])).rows[0].d).split(String.fromCharCode(13)).join('');
    if (body.split(find).length !== 2) throw harness('mutant anchor not found once: ' + find.slice(0, 80));
    await db.exec(body.replace(find, () => repl));
  }
  const conns = [], open = async () => { const c = await attachPg(name); c.pid = (await c.query('select pg_backend_pid() as p')).rows[0].p; conns.push(c); return c; };
  const w = { db, gate: await open(), watch: await open(), A: await open(), B: await open() };
  w.val = async (s, p) => Object.values((await db.query(s, p)).rows[0] || {})[0];
  w.close = async () => { for (const c of conns) await c.close().catch(() => {}); await db.close().catch(() => {}); };
  await db.query("update public.hr_flags set enabled = true where key in ('trait_pieces', 'hearth_molds')");
  return w;
}
/* one press, its own transaction, as the client role */
async function press(c, uid, sql, params) {
  await c.exec('begin');
  try {
    await c.query("select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claims', $2, true)", [uid, js({ sub: uid, role: 'authenticated' })]);
    await c.exec('set local role authenticated');
    const r = await c.query(sql, params);
    await c.exec('commit');
    return Object.values(r.rows[0])[0];
  } catch (e) { await c.exec('rollback').catch(() => {}); throw e; }
}
const forge = (c, u, slot, m, p) => press(c, u, 'select public.hr_forge($1::int, $2::uuid, $3::uuid, $4::bigint, $5::uuid) r', [slot, m, p, FEE, idem()]);
const pick = (c, u, slot, p, t) => press(c, u, 'select public.hr_forge_pick($1::int, $2::uuid, $3, $4::uuid) r', [slot, p, t, idem()]);
const fill = (c, u, slot, m, items) => press(c, u, 'select public.hr_mold_fill($1::int, $2::uuid, $3::jsonb, $4::uuid) r', [slot, m, js(items), idem()]);
const empty = (c, u, slot, m) => press(c, u, 'select public.hr_mold_empty($1::int, $2::uuid, $3::uuid) r', [slot, m, idem()]);
const said = (r) => js(r && typeof r === 'object' ? { ok: r.ok, error: r.error } : r);

/* two heroes of one account, and gold for five forgings */
async function account(w) {
  const u = '000000c0-0000-4000-a000-00002672' + String(++serial).padStart(4, '0'), q = (s, p) => w.db.query(s, p);
  await q('insert into auth.users (id) values ($1) on conflict (id) do nothing', [u]);
  await q("insert into public.hr_access_allowlist (user_id, note) values ($1, 'hearth-forge-race') on conflict (user_id) do nothing", [u]);
  const dye = await w.val('select min(idx) m from public.hr_outfit_dyes');
  for (const s of [0, 1]) {
    if (s === 1) await ownHeroSlots((sql, params) => w.db.query(sql, params), u, 1);
    const r = await press(w.watch, u, 'select public.hr_create_hero($1::int, $2, $3::jsonb, $4::uuid) r', [s, 'Smith' + 'abcdefghijklmnopqrstuvwxyz'[serial % 26] + 'ab'[s], js({ head: dye, body: dye, legs: dye, feet: dye }), idem()]);
    if (!r || r.ok !== true) throw harness('hr_create_hero: ' + js(r));
  }
  await q('update public.account_wallet set gold = $2 where user_id = $1', [u, FEE * 5]);
  return u;
}
let kill = 0;
const piece = (w, u, o) => w.val(`insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, hunt_id, step, depth, instance_id, kill_unit, at_ms)
  values ($1, 0, $2, $3, 60, $4, $5::jsonb, 'muster_barrows', 600, 3, gen_random_uuid(), $6, $7) returning id::text`, [u, o.base, o.slot, o.rarity, js(o.traits), ++kill, Date.now()]);
const rare = (w, u) => piece(w, u, { base: 'steel_platebody', slot: 'body', rarity: 'rare', traits: [{ id: 'first_rank', rank: 2 }] });
async function mold(w, u, parts = {}) {
  const id = await piece(w, u, { base: 'hearth_mold', slot: 'mold', rarity: 'mold', traits: [] });
  await w.db.query("insert into public.hearth_molds (piece_id, band, main, second, named, parts) values ($1, 1, 'raider', 'beast', $2, $3::jsonb)", [id, NAMED, js(parts)]);
  return id;
}
const gold = async (w, u) => Number(await w.val('select gold::text from public.account_wallet where user_id = $1', [u]));
const loose = async (w, u, item) => Number(await w.val(`select (coalesce((select sum(qty) from public.player_inventory where user_id = $1 and item_id = $2), 0)
  + coalesce((select sum(qty) from public.account_bank where user_id = $1 and item_id = $2), 0))::text`, [u, item]));
const inside = async (w, item) => Number(await w.val('select coalesce(sum((parts->>$1)::bigint), 0)::text from public.hearth_molds where forged_at is null', [item]));

/* until pg_stat_activity shows this press parked on a lock (true), or it answered first (false) */
async function parked(w, c, promise, ms = 15000) {
  let done = false;
  promise.then(() => { done = true; }, () => { done = true; });
  for (const until = Date.now() + ms; Date.now() < until;) {
    if (done) return false;
    const r = (await w.watch.query('select wait_event_type t from pg_stat_activity where pid = $1', [c.pid])).rows[0];
    if (r && r.t === 'Lock') return true;
    await sleep(25);
  }
  throw harness('a press neither parked nor answered within ' + ms + ' ms');
}
/* the gate holds `sql`'s row, the two presses park behind it one after the other, then it lets go */
async function race(w, sql, params, one, two) {
  await w.gate.exec('begin'); await w.gate.query(sql, params);
  const a = one(); const pa = await parked(w, w.A, a);
  const b = two(); const pb = await parked(w, w.B, b);
  await w.gate.exec('commit');
  if (!pa || !pb) throw harness('a press did not wait at the gate');
  const s = await Promise.race([Promise.allSettled([a, b]), sleep(30000).then(() => null)]);
  if (!s) return { problems: ['the two presses never finished'] };
  return { a: s[0].value, b: s[1].value, problems: s.map((x, i) => (x.status === 'rejected' ? ['first', 'second'][i] + ' press threw: ' + String(x.reason && x.reason.message).slice(0, 200) : null)).filter(Boolean) };
}
const landed = (s) => [s.a, s.b].filter((r) => r && r.ok === true).length;

const RACES = {
  R1: async (w) => {
    const u = await account(w), m = await mold(w, u, FULL), p = await rare(w, u), q = await rare(w, u), g = await gold(w, u);
    const s = await race(w, 'select 1 from public.hearth_molds where piece_id = $1 for update', [m], () => forge(w.A, u, 0, m, p), () => forge(w.B, u, 1, m, q));
    const out = [...s.problems], held = Number(await w.val("select count(*)::text from public.trait_pieces where user_id = $1 and escrow = 'forge'", [u]));
    if (landed(s) !== 1 || ![s.a, s.b].some((r) => r && r.error === 'unknown_mold')) out.push('ONE MOLD answered ' + said(s.a) + ' and ' + said(s.b));
    if (held !== 1 || await gold(w, u) !== g - FEE) out.push(held + ' items held for ' + (g - await gold(w, u)) + ' gp, one costs ' + FEE);
    return out;
  },
  R2: async (w) => {
    const u = await account(w), m = await mold(w, u, FULL), p = await rare(w, u), f = await forge(w.A, u, 0, m, p);
    if (!f || f.ok !== true) throw harness('the forging answered ' + said(f));
    const offer = await w.val('select offer from public.hearth_forgings where piece_id = $1', [p]);
    const s = await race(w, 'select 1 from public.hearth_forgings where piece_id = $1 for update', [p], () => pick(w.A, u, 0, p, offer[0]), () => pick(w.B, u, 1, p, offer[1]));
    const out = [...s.problems], x = (await w.db.query('select rarity, traits, escrow from public.trait_pieces where id = $1', [p])).rows[0];
    if (landed(s) !== 1 || ![s.a, s.b].some((r) => r && r.error === 'no_offer')) out.push('ONE OFFER answered ' + said(s.a) + ' and ' + said(s.b));
    if (x.rarity !== 'very_rare' || x.escrow || x.traits.length !== 2) out.push('the item is ' + js(x));
    if (Number(await w.val("select count(*)::text from public.player_ledger where user_id = $1 and intent like 'forge\\_pick:%'", [u])) !== 1) out.push('the pick is journalled more than once');
    return out;
  },
  R3: async (w) => {
    const u = await account(w), m = await mold(w, u), n = await mold(w, u), item = plain('raider');
    await w.db.query('insert into public.account_bank (user_id, item_id, qty) values ($1, $2, 300)', [u, item]);
    const s = await race(w, 'select 1 from public.account_bank where user_id = $1 and item_id = $2 for update', [u, item], () => fill(w.A, u, 0, m, { [item]: 200 }), () => fill(w.B, u, 1, n, { [item]: 200 }));
    const out = [...s.problems];
    if (landed(s) !== 1) out.push('ONE STACK answered ' + said(s.a) + ' and ' + said(s.b));
    if (await loose(w, u, item) !== 100 || await inside(w, item) !== 200) out.push('of 300 parts ' + await loose(w, u, item) + ' are loose and ' + await inside(w, item) + ' in molds');
    return out;
  },
  R4: async (w) => {
    const u = await account(w), m = await mold(w, u, FULL), p = await rare(w, u);
    const s = await race(w, 'select 1 from public.hearth_molds where piece_id = $1 for update', [m], () => forge(w.A, u, 0, m, p), () => empty(w.B, u, 1, m));
    const out = [...s.problems], back = await loose(w, u, NAMED), held = await w.val('select escrow from public.trait_pieces where id = $1', [p]);
    if (landed(s) !== 1) out.push('A MOLD FORGED AND EMPTIED answered ' + said(s.a) + ' and ' + said(s.b));
    if ((back > 0) === (held === 'forge')) out.push(back + ' parts came back and the item is ' + js(held));
    return out;
  },
};

async function runRace(id, plant) {
  const w = await world(plant);
  try { return await RACES[id](w); } catch (e) { if (e.harness) throw e; return ['threw: ' + String((e && e.stack) || e).slice(0, 500)]; } finally { await w.close(); }
}
async function main() {
  const wanted = (o) => Object.entries(o).filter(([id]) => !ONLY.length || ONLY.includes(id));
  let red = 0;
  if (!MUTATE) {
    for (const [id] of wanted(RACES)) { const p = await runRace(id, null); if (p.length) { red++; for (const m of p) console.error(`✗ ${id}: ${m}`); } else console.log(`✓ ${id}`); }
    console.log(red ? `hearth-forge-race: ${red} race(s) RED` : 'hearth-forge-race: all races green, one press lands');
    process.exit(red ? 1 : 0);
  }
  for (const [id, m] of wanted(MUTANTS)) {
    const p = await runRace(m.race, m);
    if (p.length) console.log(`✓ ${m.race} goes red on ${id}: ${m.why} (${p[0].slice(0, 140)})`); else { red++; console.error(`✗ ${m.race} stayed GREEN on ${id}: ${m.why}`); }
  }
  console.log(red ? `hearth-forge-race --mutate: ${red} survived` : `hearth-forge-race --mutate: all ${Object.keys(MUTANTS).length} caught`);
  process.exit(red ? 1 : 0);
}
main().catch((e) => { console.error('hearth-forge-race: HARNESS ' + String((e && e.message) || e).slice(0, 800)); process.exit(2); });
