#!/usr/bin/env node
// tests/rare-open-db.mjs — A RARE WAITS UNOPENED, IS NEVER LOST, AND OPENS BY HAND OR BY AUTO OPEN (1510-rare-open.sql; owner, 2026-12-22:
// "default it by letting them open them, and they stack up in a single square, or they can opt to auto open"; CLAUDE.md §4 both paths).
//
//   node tests/rare-open-db.mjs            the guard
//   node tests/rare-open-db.mjs --mutate   the proof: each planted SQL defect turns its case red
//
// THE MEASURE: the replayed chain (PGlite), the shipped settle, a four of steel on Muster Barrows on planted Rare hours
// (tests/trait-pieces-db.mjs's plant), every press as the client role. Seats 0 and 1 open by hand, seat 2 has Auto Open on, seat 3 never chose.
//   RO-1 BOTH PATHS: browser closed (the world tick, `fire`) and hunt viewed (`viewed`) land the same pieces with the same unopened marks:
//        every find of seats 0 and 1 unopened, every find of seats 2 and 3 opened.
//   RO-2 THE PRESSES, on what the closed hunt really dropped: another account's Rare is unknown_piece and stays unopened; one press opens
//        that one alone, with a full bag, moving no gold, bag line, piece or journal row; the same press again changes nothing; all opens the
//        rest; the answer is the envelope and its section agrees.
//   RO-3 NEVER STUCK: today's UI, which does not know the mark, sells an unopened Rare as it always did.
//   RO-4 AUTO OPEN on opens everything waiting and is remembered in the section; signed out is refused.
//
// mutant-anchors: supabase/migrations/1510-rare-open.sql
// ci-step: db-replay-17 | Rare open - unopened Rares land the same watched or closed, open by hand or by Auto Open, never lost (1510)
// ci-run: node tests/rare-open-db.mjs
// ci-run: node tools/mutant-gate.mjs node tests/rare-open-db.mjs --mutate
import { isMain } from './_is-main.mjs';
import { bootReplay, closeReplays } from './schema-replay.mjs';
import { prepare } from '../tools/settle-cost.mjs';
import { plant } from './hunt-core/fixtures/h1.js';
import { pityStep } from '../tools/gen-trait-pieces.mjs';
import * as DR from '../src/core/drop-rate.js';
import * as DH from '../src/data/drop-hours.js';
import * as PARTY from '../src/data/party.js';
import * as FLAME from '../src/data/inner-flame.js';
import * as DANGER from '../src/data/danger.js';
import { HUNT_GROUNDS } from '../src/data/hunt-grounds.js';

const MUSTER = 'muster_barrows';
const ANCHOR = Math.floor((Date.now() - (4 + 3) * 90000) / 1000) * 1000;
const GEAR = Object.freeze({ helmet: 'steel_helm', body: 'steel_platebody', pants: 'steel_platelegs', boots: 'steel_boots', weapon: 'steel_sword', shield: 'coppercap_shield' });
/* each seat's Auto Open: off (by hand), off, on, never chosen */
const CHOICE = Object.freeze([false, false, true, null]);
const PLANTED_RARE = 0.005;
const PLANTED_STEP = pityStep({ dr: DR, party: PARTY, flame: FLAME, danger: DANGER,
  dh: { ...DH, DROP_HOURS: { ...DH.DROP_HOURS, rarity: { ...DH.DROP_HOURS.rarity, rare: { ...DH.DROP_HOURS.rarity.rare, everyHours: PLANTED_RARE } } } } },
  HUNT_GROUNDS[MUSTER], 'rare');
const fastEdge = () => plant([
  ['src/data/drop-hours.js', 'rare: Object.freeze({ everyHours: 8, valueHours: 20, band', 'rare: Object.freeze({ everyHours: ' + PLANTED_RARE + ', valueHours: 20, band'],
  ['src/data/drop-hours.js', 'signature: Object.freeze({ everyHours: 45, band', 'signature: Object.freeze({ everyHours: 1e12, band'],
], ['supabase/functions/hr-accrue']);

const one = async (db, sql, params) => { const r = (await db.query(sql, params)).rows[0]; return r ? Object.values(r)[0] : null; };
const short = (v) => JSON.stringify(v && v.ok === true ? { ok: true } : v).slice(0, 160);

/* ONE PRESS AS THE CLIENT: the JWT subject and the `authenticated` role, as PostgREST runs it (tests/piece-give-db.mjs) */
async function asClient(db, uid, sql, params) {
  await db.query("select set_config('request.jwt.claim.sub', $1, false), set_config('request.jwt.claims', $2, false)", [uid || '', uid ? JSON.stringify({ sub: uid, role: 'authenticated' }) : '']);
  await db.exec('set role authenticated');
  try { return await one(db, sql, params); }
  finally {
    await db.exec('reset role');
    await db.query("select set_config('request.jwt.claim.sub', '', false), set_config('request.jwt.claims', '', false)");
  }
}
const open = (db, uid, piece) => asClient(db, uid, 'select public.hr_piece_open(0, $1::uuid)', [piece]);
const autoOpen = (db, uid, on) => asClient(db, uid, 'select public.hr_piece_auto_open(0, $1)', [on]);
const waiting = async (db, uid) => (await db.query('select id::text as id from public.trait_pieces where user_id = $1 and unopened order by id', [uid])).rows.map((r) => r.id);
/* everything an opening must leave alone: the purse, the bag, the pieces themselves and the journal */
const held = async (db, uid) => JSON.stringify([
  await one(db, 'select public.hr_purse_of($1::uuid)::text', [uid]),
  (await db.query('select item_id, qty::text as qty from public.player_inventory where user_id = $1 and slot = 0 order by 1', [uid])).rows,
  (await db.query("select to_jsonb(p) - 'unopened' as p from public.trait_pieces p where user_id = $1 order by id", [uid])).rows,
  await one(db, 'select count(*)::text from public.player_ledger where user_id = $1', [uid])]);
const fillBag = (db, uid) => db.query(`update public.player_state set bank_cap = greatest(1, (select count(*) from public.player_inventory i where i.user_id = $1 and i.slot = 0))
  where user_id = $1 and slot = 0`, [uid]);

const before = async ({ db, uids, asUser, one: q, idem }) => {
  for (const uid of uids) {
    await db.query('insert into public.hunt_density (user_id, slot, hunt_id, density, danger_held) values ($1, 0, $2, 0, 20) on conflict (user_id, slot, hunt_id) do update set danger_held = excluded.danger_held', [uid, MUSTER]);
  }
  await asUser(uids[0]);
  const r = await q(db, 'select public.hr_hunt_risk_set(0, $1, $2::uuid)', ['steady', idem()]);
  if (!r || r.ok !== true) throw new Error('HARNESS: the stance was refused: ' + short(r));
  await db.query('update public.hr_piece_grounds set pity_step_rare = $2 where hunt_id = $1', [MUSTER, PLANTED_STEP]);
  for (const [i, on] of CHOICE.entries()) {
    if (on === null) continue;
    const a = await autoOpen(db, uids[i], on);
    if (!a || a.ok !== true) throw new Error('HARNESS: Auto Open was refused: ' + short(a));
  }
};

async function door(boot, which, edgeRoot) {
  const { db } = await boot();
  const run = await prepare({ heroes: 4, windows: 4, hunt: MUSTER, door: which, db, level: 60, anchorMs: ANCHOR, gear: GEAR, edgeRoot, beforeEnter: before });
  await run.warm();
  for (let w = 2; w <= 5; w++) await run.step(w);
  const inst = (await db.query('select id, refusals from public.hunt_instances where hunt_id = $1', [MUSTER])).rows[0];
  const pieces = (await db.query(`select p.user_id, p.at_ms::text as at, p.kill_unit::text as kill, p.base, p.traits, p.unopened from public.trait_pieces p
    where p.instance_id = $1 order by p.at_ms, p.kill_unit, p.user_id`, [inst.id])).rows;
  return { db, inst, pieces: pieces.map((p) => ({ ...p, seat: run.users.indexOf(p.user_id) })), users: run.users };
}

async function theCase(boot) {
  const problems = [];
  const edge = fastEdge();
  try {
    const closed = await door(boot, 'fire', edge.root);
    const viewed = await door(boot, 'viewed', edge.root);
    for (const [name, r] of [['browser closed', closed], ['hunt viewed', viewed]]) {
      if (Number(r.inst.refusals) !== 0) problems.push('RO-1 ' + name + ': ' + r.inst.refusals + ' window(s) refused');
      for (const [i, on] of CHOICE.entries()) {
        const mine = r.pieces.filter((p) => p.seat === i);
        if (!mine.length) problems.push('RO-1 CONTROL: ' + name + ', seat ' + i + ' found no Rare on the planted hours');
        if (mine.some((p) => p.unopened !== (on === false))) problems.push('RO-1 ' + name + ': seat ' + i + ' (Auto Open ' + on + ') landed ' + mine.filter((p) => p.unopened).length + ' of ' + mine.length + ' unopened');
      }
    }
    const canon = (r) => JSON.stringify(r.pieces.map((p) => [p.seat, p.at, p.kill, p.base, p.traits, p.unopened]));
    if (canon(closed) !== canon(viewed)) problems.push('RO-1 the two doors landed different finds');
    console.log('  RO-1 finds by seat ' + CHOICE.map((_, i) => closed.pieces.filter((p) => p.seat === i).length).join('/') + ', unopened ' + closed.pieces.filter((p) => p.unopened).length
      + '; doors ' + (canon(closed) === canon(viewed) ? 'identical' : 'DIFFER'));

    const { db, users: [a, b, c, d] } = closed;
    /* RO-2 */
    await fillBag(db, a);
    const was = await waiting(db, a), bWas = await waiting(db, b), holds = await held(db, a);
    const other = await open(db, b, was[0]);
    if (!other || other.error !== 'unknown_piece' || (await waiting(db, a)).length !== was.length) problems.push('RO-2 another account opened a Rare: ' + short(other));
    const r1 = await open(db, a, was[0]);
    const left = await waiting(db, a);
    if (!r1 || r1.ok !== true || left.join() !== was.slice(1).join()) problems.push('RO-2 one press with a full bag left ' + left.length + ' of ' + was.length + ' waiting: ' + short(r1));
    const said = r1 && r1.pieces ? r1.pieces.pieces.filter((p) => p.unopened === true).map((p) => p.id).sort() : null;
    if (!said || said.join() !== left.join() || r1.pieces.auto_open !== false) problems.push('RO-2 the answer\'s section disagrees with the server');
    const ver = await one(db, 'select version::text from public.player_state where user_id = $1 and slot = 0', [a]);
    const again = await open(db, a, was[0]);
    if (!again || again.ok !== true || await one(db, 'select version::text from public.player_state where user_id = $1 and slot = 0', [a]) !== ver) problems.push('RO-2 the same press again changed something: ' + short(again));
    const all = await open(db, a, null);
    if (!all || all.ok !== true || (await waiting(db, a)).length) problems.push('RO-2 opening all left one: ' + short(all));
    if ((await waiting(db, b)).join() !== bWas.join()) problems.push('RO-2 opening all reached another account');
    if (await held(db, a) !== holds) problems.push('RO-2 an opening moved gold, a bag line, a piece or the journal');

    /* RO-3: the hunt is over for b, who sells one unopened */
    const sellable = (await one(db, 'select public.hr_trait_pieces_view($1::uuid, 0)', [b])).pieces.find((p) => p.unopened && p.sell != null);
    if (!sellable) problems.push('RO-3 CONTROL: no unopened Rare the store buys');
    else {
      await db.query('delete from public.hunt_sessions where user_id = $1', [b]);
      await db.query("update public.player_state set active_kind = 'idle', active_id = null where user_id = $1", [b]);
      const s = await asClient(db, b, 'select public.hr_piece_sell(0, $1::uuid, $2, $3::uuid)', [sellable.id, sellable.sell, crypto.randomUUID()]);
      if (!s || s.ok !== true || (await waiting(db, b)).includes(sellable.id)) problems.push('RO-3 an unopened Rare could not be sold by a client that does not know the mark: ' + short(s));
    }

    /* RO-4 */
    if (!(await waiting(db, b)).length) problems.push('RO-4 CONTROL: nothing waits before Auto Open');
    const on = await autoOpen(db, b, true);
    if (!on || on.ok !== true || (await waiting(db, b)).length || !on.pieces || on.pieces.auto_open !== true) problems.push('RO-4 Auto Open left a Rare waiting or was not remembered: ' + short(on));
    const sec = async (u) => (await one(db, 'select public.hr_trait_pieces_view($1::uuid, 0)', [u])).auto_open;
    if (await sec(c) !== true || await sec(d) !== null) problems.push('RO-4 the section misreads the choice');
    const out = await asClient(db, null, 'select public.hr_piece_open(0, null)', []);
    if (!out || out.error !== 'not_signed_in') problems.push('RO-4 a signed-out press answered ' + short(out));
  } finally { edge.done(); }
  return problems;
}

const MARK = 'public.hr_piece_unopened()';
const OPEN = 'public.hr_piece_open(integer,uuid)';
const AUTO = 'public.hr_piece_auto_open(integer,boolean)';
const VIEW = 'public.hr_trait_pieces_view(uuid,integer)';
const MUTANTS = [
  { name: 'a find lands unopened for an account that never chose', fn: MARK, find: 'c.rares_auto_open is false)', repl: 'c.rares_auto_open is not true) or not exists (select 1 from public.company_plans c where c.user_id = new.user_id)', want: /^RO-1 .*seat 3/ },
  { name: 'a find ignores Auto Open', fn: MARK, find: ' and c.rares_auto_open is false', repl: '', want: /^RO-1 .*seat 2/ },
  { name: 'no find lands unopened', also: 'drop trigger hr_piece_unopened_found on public.trait_pieces', want: /^RO-1 .*seat 0/ },
  { name: 'one press opens every Rare', fn: OPEN, find: 'update public.trait_pieces set unopened = false where user_id = v_uid and unopened and (p_piece is null or id = p_piece);',
    repl: 'update public.trait_pieces set unopened = false where user_id = v_uid and unopened;', want: /^RO-2 one press/ },
  { name: 'opening all reaches every account', fn: OPEN, find: 'update public.trait_pieces set unopened = false where user_id = v_uid and unopened', repl: 'update public.trait_pieces set unopened = false where unopened', want: /^RO-2 opening all reached/ },
  { name: 'the press asks no owner', fn: OPEN, find: 'where id = p_piece and user_id = v_uid) then', repl: 'where id = p_piece) then', want: /^RO-2 another account/ },
  { name: 'the section says nothing of the mark', fn: VIEW, find: 'case when p.unopened then', repl: 'case when false then', want: /^RO-2 the answer's section/ },
  { name: 'Auto Open leaves what waits', fn: AUTO, find: '  if p_on then', repl: '  if false then', want: /^RO-4 Auto Open left/ },
];

async function main() {
  if (process.argv.includes('--mutate')) {
    let escaped = 0;
    for (const m of MUTANTS) {
      const boot = async () => {
        const b = await bootReplay();
        if (m.fn) {
          const def = (await one(b.db, 'select pg_get_functiondef($1::regprocedure)', [m.fn])).replace(/\r/g, '');
          if (!def.includes(m.find)) throw new Error('HARNESS: ' + m.fn + ' has no ' + JSON.stringify(m.find.slice(0, 60)));
          await b.db.exec(def.replace(m.find, () => m.repl));
        }
        if (m.also) await b.db.exec(m.also);
        return b;
      };
      let got = [];
      try { got = await theCase(boot); } catch (e) { got = ['THREW ' + String(e && e.message).slice(0, 200)]; }
      await closeReplays();
      if (got.some((p) => /HARNESS/.test(p))) { console.log('  HARNESS ' + m.name + ': ' + got[0]); process.exitCode = 2; return; }
      const hit = got.find((p) => m.want.test(p));
      if (!hit) escaped++;
      console.log('  ' + (hit ? 'caught ' : 'ESCAPED') + ' ' + m.name + ': ' + (hit || got[0] || 'every check held').slice(0, 160));
    }
    console.log('rare-open-db --mutate: ' + (escaped ? escaped + ' ESCAPED' : MUTANTS.length + '/' + MUTANTS.length + ' caught'));
    process.exitCode = escaped ? 1 : 0;
    return;
  }
  const problems = await theCase(() => bootReplay());
  await closeReplays();
  for (const p of problems) console.log('FAIL  ' + p);
  console.log(problems.length ? 'rare-open-db: ' + problems.length + ' FAILED' : 'rare-open-db: green (unopened Rares land the same watched or closed, open one, all or by Auto Open, a full bag never stops an opening, none is stuck)');
  process.exitCode = problems.length ? 1 : 0;
}

if (isMain(import.meta.url)) main().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(1); });
