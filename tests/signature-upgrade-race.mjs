#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/signature-upgrade-race.mjs — ONE WEAPON OR ONE SIGNATURE PRESSED TWICE AT ONCE, ON REAL BACKENDS: THE RACE PGLITE CAN'T RUN
//   (Security read of supabase/migrations/2833-signature-upgrade.sql, S-375, 2026-12-25.)
//
//   HR_PG_PORT=<free port> HR_PG_DATA=<scratch dir> node tests/signature-upgrade-race.mjs [--mutate] [--only=R1,R3]
//
// PostgreSQL 17, real connections, each press its own transaction, two heroes of one account (each its own hero lock). Each race is pinned open by a GATE
// until pg_stat_activity shows both presses parked on a Lock.
//   R1 the account's one better weapon, in Storage, put into two Signatures at once by two heroes: one lands, the other is no_base; one fee, one weapon
//   R2 one Signature upgraded by one hero while the other lists it on the Market, the upgrade first: both answer, never a listed piece that changed
//      after its listing, never a fee for a piece that did not change
//   R3 the same, the listing first: the upgrade is piece_escrowed and moves nothing
// THE SERIALIZERS. Two presses of one account already queue on its rate bucket (hr_rpc_gate) BY ACCIDENT; the CONTRACT is the account's Storage key and the row locks. So every race is
// played with the bucket taken out, and each mutant takes one lock out with it.
// mutant-anchors: supabase/migrations/2833-signature-upgrade.sql
// ci-step: pg17 | Signature upgrade races - one weapon or one Signature pressed twice at once (PostgreSQL 17)
// ci-run: node tests/signature-upgrade-race.mjs
// ci-run: node tools/mutant-gate.mjs node tests/signature-upgrade-race.mjs --mutate
// Never touches production or the machine's own PostgreSQL service: it starts tools/pg-replay.mjs's scratch cluster.
// Exit: 0 green (--mutate: every mutant caught) · 1 red · 2 harness.
// ════════════════════════════════════════════════════════════════════════
import { bootPg, attachPg } from '../tools/pg-replay.mjs';
import { ownHeroSlots } from './_slots.mjs';
import { upgradeFee } from '../src/core/signature-upgrade.js';
import { ITEMS } from '../src/data/items.js';

const MUTATE = process.argv.includes('--mutate');
const ONLY = (process.argv.find((a) => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
const idem = () => crypto.randomUUID(), sleep = (ms) => new Promise((r) => setTimeout(r, ms)), js = (x) => JSON.stringify(x);
const harness = (m) => Object.assign(new Error(m), { harness: true });
let serial = 0;

const UP = 'public.hr_signature_upgrade(integer,uuid,text,bigint,uuid)';
const BUCKET = [[UP, "if not public.hr_rpc_gate('hunt') then", 'if false then']];
const MUTANTS = {
  piece_no_lock: { race: 'R3', why: 'nothing holds the piece or the account: it is read before the listing lands, and a listed Signature changes under its buyer',
    edits: [[UP, "perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || v_uid::text, 0));", 'null;'], [UP, 'where id = p_piece and user_id = v_uid for update;', 'where id = p_piece and user_id = v_uid;']] },
  take_not_checked: { race: 'R1', why: 'the take\'s answer is not read: one weapon goes into two Signatures',
    edits: [[UP, "if coalesce(v_take->>'ok', 'false') <> 'true' then", 'if false then']] },
};
const WEAPON = 'steel_warhammer', BASE = 'klappas_club', FEE = upgradeFee('weapon', ITEMS[WEAPON].iL), ASK = 50000;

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
  await db.query("update public.hr_flags set enabled = true where key in ('trait_pieces', 'signature_upgrade')");
  await db.query('update public.hr_market_config set enabled = true');
  return w;
}
/* one press, its own transaction, as the client role (or the engine's, for the Market) */
async function press(c, uid, sql, params, role = 'authenticated') {
  await c.exec('begin');
  try {
    await c.query("select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claims', $2, true)", [uid, js({ sub: uid, role })]);
    await c.exec('set local role ' + role);
    const r = await c.query(sql, params);
    await c.exec('commit');
    return Object.values(r.rows[0])[0];
  } catch (e) { await c.exec('rollback').catch(() => {}); throw e; }
}
const upgrade = (c, u, slot, p) => press(c, u, 'select public.hr_signature_upgrade($1::int, $2::uuid, $3, $4::bigint, $5::uuid) r', [slot, p, WEAPON, FEE, idem()]);
const list = (c, u, slot, p) => press(c, u, 'select public.hr_market_piece_list($1::uuid, $2::int, $3::uuid, $4::uuid, $5::bigint) r', [u, slot, idem(), p, ASK], 'hr_engine');
const said = (r) => js(r && typeof r === 'object' ? { ok: r.ok, error: r.error } : r);

/* two heroes of one account, old enough for the Market, and gold for five upgrades */
async function account(w) {
  const u = '000000c0-0000-4000-a000-00002833' + String(++serial).padStart(4, '0'), q = (s, p) => w.db.query(s, p);
  await q('insert into auth.users (id) values ($1) on conflict (id) do nothing', [u]);
  await q("insert into public.hr_access_allowlist (user_id, note) values ($1, 'signature-upgrade-race') on conflict (user_id) do nothing", [u]);
  const dye = await w.val('select min(idx) m from public.hr_outfit_dyes');
  for (const s of [0, 1]) {
    if (s === 1) await ownHeroSlots((sql, params) => w.db.query(sql, params), u, 1);
    const r = await press(w.watch, u, 'select public.hr_create_hero($1::int, $2, $3::jsonb, $4::uuid) r', [s, 'Smith' + 'abcdefghijklmnopqrstuvwxyz'[serial % 26] + 'ab'[s], js({ head: dye, body: dye, legs: dye, feet: dye }), idem()]);
    if (!r || r.ok !== true) throw harness('hr_create_hero: ' + js(r));
  }
  await q('update public.account_wallet set gold = $2 where user_id = $1', [u, FEE * 5]);
  await q('update public.player_state set level_xp = 100000000 where user_id = $1', [u]);
  return u;
}
let kill = 0;
const signature = (w, u) => w.val(`insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, signature, hunt_id, step, depth, instance_id, kill_unit, at_ms)
  values ($1, 0, $2, 'weapon', $3, 'signature', '[]'::jsonb, $2, 'meadowbrook_thicket', 0, 1, gen_random_uuid(), $4, $5) returning id::text`, [u, BASE, ITEMS[BASE].iL, ++kill, Date.now()]);
const store = (w, u, n) => w.db.query('insert into public.account_bank (user_id, item_id, qty) values ($1, $2, $3)', [u, WEAPON, n]);
const gold = async (w, u) => Number(await w.val('select gold::text from public.account_wallet where user_id = $1', [u]));
const left = async (w, u) => Number(await w.val(`select (coalesce((select sum(qty) from public.player_inventory where user_id = $1 and item_id = $2), 0)
  + coalesce((select sum(qty) from public.account_bank where user_id = $1 and item_id = $2), 0))::text`, [u, WEAPON]));
const pieceOf = async (w, p) => (await w.db.query('select base, item_level, escrow from public.trait_pieces where id = $1', [p])).rows[0];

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

/* R2 and R3: one Signature, an upgrade and a listing at once, in the order `first` names */
async function listed(w, first) {
  const u = await account(w), p = await signature(w, u), g = await gold(w, u);
  await store(w, u, 1);
  const up = (c, slot) => () => upgrade(c, u, slot, p), li = (c, slot) => () => list(c, u, slot, p);
  const s = await race(w, 'select 1 from public.trait_pieces where id = $1 for update', [p], first === 'upgrade' ? up(w.A, 0) : li(w.A, 0), first === 'upgrade' ? li(w.B, 1) : up(w.B, 1));
  const out = [...s.problems], x = await pieceOf(w, p), n = await left(w, u), [rise, sale] = first === 'upgrade' ? [s.a, s.b] : [s.b, s.a];
  if (!sale || sale.ok !== true) out.push('the listing answered ' + said(sale));
  if (first === 'upgrade' ? !rise || rise.ok !== true : !rise || rise.error !== 'piece_escrowed') out.push('the upgrade answered ' + said(rise));
  const changed = x.base === WEAPON;
  if (changed !== (first === 'upgrade') || x.escrow !== 'market' || n !== (changed ? 0 : 1)) out.push('the piece is ' + js(x) + ' with ' + n + ' weapon(s) left');
  const spent = g - await gold(w, u), paid = Number(await w.val("select coalesce(-sum(gold), 0)::text from public.player_ledger where user_id = $1 and intent like 'signature\\_upgrade:%'", [u]));
  if (paid !== (changed ? FEE : 0) || spent < paid) out.push('the upgrade took ' + paid + ' gp of ' + spent);
  return out;
}

const RACES = {
  R1: async (w) => {
    const u = await account(w), p = await signature(w, u), q = await signature(w, u), g = await gold(w, u);
    await store(w, u, 1);
    const s = await race(w, 'select 1 from public.account_bank where user_id = $1 and item_id = $2 for update', [u, WEAPON], () => upgrade(w.A, u, 0, p), () => upgrade(w.B, u, 1, q));
    const out = [...s.problems], up = [await pieceOf(w, p), await pieceOf(w, q)].filter((x) => x.base === WEAPON).length;
    if (landed(s) !== 1 || ![s.a, s.b].some((r) => r && r.error === 'no_base')) out.push('ONE WEAPON answered ' + said(s.a) + ' and ' + said(s.b));
    if (up !== 1 || await left(w, u) !== 0 || await gold(w, u) !== g - FEE) out.push(up + ' Signatures rose for ' + (g - await gold(w, u)) + ' gp, one costs ' + FEE + '; ' + await left(w, u) + ' weapon(s) left');
    return out;
  },
  R2: (w) => listed(w, 'upgrade'),
  R3: (w) => listed(w, 'listing'),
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
    console.log(red ? `signature-upgrade-race: ${red} race(s) RED` : 'signature-upgrade-race: all races green, one press lands');
    process.exit(red ? 1 : 0);
  }
  for (const [id, m] of wanted(MUTANTS)) {
    const p = await runRace(m.race, m);
    if (p.length) console.log(`✓ ${m.race} goes red on ${id}: ${m.why} (${p[0].slice(0, 140)})`); else { red++; console.error(`✗ ${m.race} stayed GREEN on ${id}: ${m.why}`); }
  }
  console.log(red ? `signature-upgrade-race --mutate: ${red} survived` : `signature-upgrade-race --mutate: all ${Object.keys(MUTANTS).length} caught`);
  process.exit(red ? 1 : 0);
}
main().catch((e) => { console.error('signature-upgrade-race: HARNESS ' + String((e && e.message) || e).slice(0, 800)); process.exit(2); });
