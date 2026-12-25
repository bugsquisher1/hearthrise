#!/usr/bin/env node
// tests/rare-lock-db.mjs — A LOCKED RARE STAYS, AS IT IS (2950-rare-lock.sql; owner, 2026-12-25, on a Rare's Item Details: "no lock?").
//
//   node tests/rare-lock-db.mjs            the guard
//   node tests/rare-lock-db.mjs --mutate   the proof: each planted SQL defect turns its case red
//
// THE MEASURE: the replayed chain (PGlite), every press as the client role (the Market's as the engine role, as the edge sends it).
//   RL-1 LOCK AND UNLOCK: a free, a worn and a stored Rare lock with one press; the envelope says so of those three alone; nothing but the mark
//        moves; the same press again writes nothing; unlocked, every row is as it was.
//   RL-2 WHOSE: another account's piece, a Hearth Mold, a sealed Rare or one on the Market in the list locks none of it; the table itself
//        refuses the mark on a listed piece.
//   RL-3 KEPT: the store sale, a Market listing, a gift, Break Down, Carry Over, a forging's check and a reroll each refuse item_locked,
//        name the item, and leave the row as it was. Unlocked, the store buys it.
//   RL-4 STILL USABLE: a locked Rare goes into Storage and out, is put on and taken off, and stays locked through it all.
//
// mutant-anchors: supabase/migrations/2950-rare-lock.sql
// ci-step: db-replay-17 | Rare lock - a locked Rare is never sold, listed, given, broken down, carried over, forged or rerolled (2950)
// ci-run: node tests/rare-lock-db.mjs
// ci-run: node tools/mutant-gate.mjs node tests/rare-lock-db.mjs --mutate
import { isMain } from './_is-main.mjs';
import { bootReplay, closeReplays } from './schema-replay.mjs';
import { fixture, jsBand, UID } from './market-pieces-db.mjs';

const idem = () => crypto.randomUUID();
const S = UID.S;
const one = async (db, sql, params) => { const r = (await db.query(sql, params)).rows[0]; return r ? Object.values(r)[0] : null; };
const short = (v) => JSON.stringify(v && v.ok === true ? { ok: true } : v).slice(0, 200);

/* ONE PRESS AS THE CLIENT: the JWT subject and the `authenticated` role, as PostgREST runs it (tests/rare-storage-db.mjs) */
async function asClient(db, uid, sql, params) {
  await db.query('delete from public.hr_rate_counters');
  await db.query("select set_config('request.jwt.claim.sub', $1, false), set_config('request.jwt.claims', $2, false)", [uid, JSON.stringify({ sub: uid, role: 'authenticated' })]);
  await db.exec('set role authenticated');
  try { return await one(db, sql, params); }
  finally {
    await db.exec('reset role');
    await db.query("select set_config('request.jwt.claim.sub', '', false), set_config('request.jwt.claims', '', false)");
  }
}
async function asEngine(db, sql, params) {
  await db.exec('set role hr_engine');
  try { return await one(db, sql, params); } finally { await db.exec('reset role'); }
}
const lock = (db, ids, on) => asClient(db, S, 'select public.hr_piece_lock(0, $1::uuid[], $2)', [ids, on]);
const store = (db, ids, on) => asClient(db, S, 'select public.hr_piece_store(0, $1::uuid[], $2)', [ids, on]);
const list = (db, id, ask) => asEngine(db, 'select public.hr_market_piece_list($1::uuid, 0, $2::uuid, $3::uuid, $4::bigint)', [S, idem(), id, String(ask)]);
const row = (db, id) => one(db, 'select to_jsonb(p) from public.trait_pieces p where p.id = $1', [id]);
const lockedRows = async (db) => (await db.query('select id from public.trait_pieces where locked order by id')).rows.map((r) => r.id).join();
/* everything a lock must leave alone: every piece but its mark, the bags, the bank, the purse and the journal */
const world = async (db) => JSON.stringify([
  (await db.query("select to_jsonb(p) - 'locked' as p from public.trait_pieces p order by id")).rows,
  (await db.query('select slot, item_id, qty::text as q from public.player_inventory where user_id = $1 order by 1, 2', [S])).rows,
  (await db.query('select to_jsonb(b) as b from public.account_bank b where user_id = $1 order by 1', [S])).rows,
  await one(db, 'select public.hr_purse_of($1::uuid)::text', [S]), await one(db, 'select count(*)::text from public.player_ledger where user_id = $1', [S])]);
const told = (env) => (env && env.pieces ? env.pieces.pieces.filter((p) => p.locked === true).map((p) => p.id).sort().join() : 'no section');

async function theCase(boot) {
  const problems = [];
  const { db } = await boot();
  const { P, base, cfg, R1 } = await fixture(db);
  await db.query("update public.player_state set active_kind = 'idle', active_id = null where user_id = $1", [S]);
  await db.query("update public.hr_flags set enabled = true where key in ('trait_pieces', 'piece_break', 'carry_over', 'trait_reroll')");
  const g = jsBand(cfg, 'rare', R1);

  /* RL-2 */
  const sealed = P.top, mold = P.twin;
  await db.query('update public.trait_pieces set unopened = true where id = $1', [sealed]);
  await db.query("update public.trait_pieces set rarity = 'mold', base = 'hearth_mold', slot = 'mold', traits = '[]'::jsonb where id = $1", [mold]);
  const up = await list(db, P.spare, g.floor);
  if (!up || up.ok !== true) throw new Error('HARNESS: the listing was refused: ' + short(up));
  for (const [name, id, want] of [['another account\'s piece', P.bs, 'unknown_piece'], ['a Hearth Mold', mold, 'unknown_piece'], ['a sealed Rare', sealed, 'piece_sealed'], ['a listed Rare', P.spare, 'piece_escrowed']]) {
    const r = await lock(db, [P.cheap, id], true);
    if (!r || r.error !== want) problems.push('RL-2 ' + name + ' answered ' + short(r));
    if (await lockedRows(db)) { problems.push('RL-2 a list with ' + name + ' locked something'); await db.query('update public.trait_pieces set locked = false where locked'); }
  }
  const forced = await db.query('update public.trait_pieces set locked = true where id = $1', [P.spare]).then(() => '', (e) => String(e.message));
  if (!/trait_pieces_locked_unlisted/.test(forced)) { problems.push('RL-2 a listed Rare took the mark'); await db.query('update public.trait_pieces set locked = false where locked'); }

  /* RL-1 */
  await store(db, [P.vr], true);
  const three = [P.cheap, P.worn, P.vr], was = await world(db), ver = () => one(db, 'select version::text from public.player_state where user_id = $1 and slot = 0', [S]);
  const on = await lock(db, three, true);
  if (!on || on.ok !== true || told(on) !== three.slice().sort().join()) problems.push('RL-1 the lock answered ' + short(on) + ', locked ' + told(on));
  if (await world(db) !== was) problems.push('RL-1 the lock changed a piece, a bag, the bank, the purse or the journal');
  const v0 = await ver(), again = await lock(db, three, true);
  if (!again || again.ok !== true || await ver() !== v0) problems.push('RL-1 the same press again wrote something: ' + short(again));
  await store(db, [P.vr], false);

  /* RL-3, a free Rare locked */
  const held = JSON.stringify(await row(db, P.cheap));
  for (const [name, ask] of [
    ['the store sale', () => asClient(db, S, 'select public.hr_piece_sell(0, $1::uuid, $2::bigint, $3::uuid)', [P.cheap, g.floor, idem()])],
    ['a Market listing', () => list(db, P.cheap, g.floor)],
    ['a gift', () => asClient(db, S, 'select public.hr_piece_give(0, $1::uuid, $2::uuid, 0, $3::uuid)', [P.cheap, UID.D, idem()])],
    ['Break Down', () => asClient(db, S, 'select public.hr_piece_break(0, $1::uuid, $2::uuid)', [P.cheap, idem()])],
    ['Carry Over', () => asClient(db, S, 'select public.hr_carry_over(0, $1::uuid, $2::text, 0, $3::uuid)', [P.cheap, base, idem()])],
    ['a forging\'s check', () => one(db, 'select public.hr_carry_piece_refusal(p) from public.trait_pieces p where id = $1', [P.cheap])],
    ['a reroll', () => asClient(db, S, 'select public.hr_trait_reroll(0, $1::uuid, 1, $2::uuid)', [P.cheap, idem()])]]) {
    const r = await ask();
    if (!r || r.error !== 'item_locked' || r.item_id !== base) problems.push('RL-3 ' + name + ' answered ' + short(r));
    if (JSON.stringify(await row(db, P.cheap)) !== held) { problems.push('RL-3 ' + name + ' took or changed the locked Rare'); return problems; }
  }

  /* RL-4 */
  const kept = async (what, r, ok) => { const p = await row(db, P.cheap); if (!r || r.ok !== true || !p.locked || !ok(p)) problems.push('RL-4 ' + what + ' answered ' + short(r) + ', locked ' + p.locked); };
  await kept('Storage', await store(db, [P.cheap], true), (p) => p.stored);
  await kept('out of Storage', await store(db, [P.cheap], false), (p) => !p.stored);
  const free = await lock(db, three, false);
  if (!free || free.ok !== true || told(free) !== '' || await lockedRows(db)) problems.push('RL-1 unlocking answered ' + short(free));
  await lock(db, [P.cheap], true);
  await db.query("delete from public.player_equipment where user_id = $1 and slot = 1 and equip_slot = 'body'", [S]);
  await kept('Equip', await asClient(db, S, "select public.hr_piece_wear(1, $1::uuid, 'body', $2::uuid)", [P.cheap, idem()]), (p) => p.worn_slot === 1);
  await db.query('update public.trait_pieces set worn_slot = null, worn_equip_slot = null, worn_at = null where id = $1', [P.cheap]);
  await lock(db, [P.cheap], false);
  const sold = await asClient(db, S, 'select public.hr_piece_sell(0, $1::uuid, $2::bigint, $3::uuid)', [P.cheap, g.floor, idem()]);
  if (!sold || sold.ok !== true) problems.push('RL-3 unlocked, the store sale answered ' + short(sold));
  return problems;
}

const LOCK = 'public.hr_piece_lock(integer,uuid[],boolean)';
const NOT_LOCKED = (fn, v = 'v_p') => ({ fn, find: 'if ' + v + '.locked then', repl: 'if false then' });
const MUTANTS = [
  { name: 'the press asks no owner', fn: LOCK, find: 'where user_id = v_uid and id = any (p_pieces) and rarity', repl: 'where id = any (p_pieces) and rarity', want: /^RL-2 another/ },
  { name: 'a Hearth Mold locks', fn: LOCK, find: " and rarity <> 'mold'", repl: '', want: /^RL-2 a Hearth Mold/ },
  { name: 'a listed Rare is not asked about', fn: LOCK, find: "when v_p.escrow in ('market', 'forge')", repl: 'when false', want: /THREW|^RL-2 a listed/ },
  { name: 'a listed Rare may bear the mark', also: 'alter table public.trait_pieces drop constraint trait_pieces_locked_unlisted', want: /^RL-2 a listed Rare took/ },
  { name: 'the section says nothing', fn: 'public.hr_trait_pieces_view(uuid,integer)', find: 'case when p.locked then', repl: 'case when false then', want: /^RL-1 the lock answered/ },
  { name: 'the store buys it', ...NOT_LOCKED('public.hr_piece_sell(integer,uuid,bigint,uuid)'), want: /^RL-3 the store sale/ },
  { name: 'the Market lists it', ...NOT_LOCKED('public.hr_market_piece_list(uuid,integer,uuid,uuid,bigint)'), want: /THREW.*trait_pieces_locked_unlisted|^RL-3 a Market/ },
  { name: 'a gift takes it', ...NOT_LOCKED('public.hr_piece_give(integer,uuid,uuid,integer,uuid)'), want: /^RL-3 a gift/ },
  { name: 'Break Down, Carry Over and the forge take it', ...NOT_LOCKED('public.hr_carry_piece_refusal(public.trait_pieces)', 'p_piece'), want: /^RL-3 Break Down/ },
  { name: 'a reroll changes it', ...NOT_LOCKED('public.hr_reroll_refusal(public.trait_pieces,integer)', 'p_piece'), want: /^RL-3 a reroll/ },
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
    console.log('rare-lock-db --mutate: ' + (escaped ? escaped + ' ESCAPED' : MUTANTS.length + '/' + MUTANTS.length + ' caught'));
    process.exitCode = escaped ? 1 : 0;
    return;
  }
  const problems = await theCase(() => bootReplay());
  await closeReplays();
  for (const p of problems) console.log('  ✗ ' + p);
  console.log(problems.length ? 'rare-lock-db: ' + problems.length + ' problem(s)' : '✓ rare-lock-db: a locked Rare is kept as it is by everything that takes or changes one, is still worn and stored, and unlocks the row it was');
  process.exitCode = problems.length ? 1 : 0;
}
if (isMain(import.meta.url)) await main();
