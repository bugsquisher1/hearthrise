#!/usr/bin/env node
// tests/piece-sell-many-db.mjs — SEVERAL RARES SOLD IN ONE PRESS (3266-sell-many-rares.sql; a player with 78 Rares, 2026-12-27: "can we have a esier way to sell those?").
//
//   node tests/piece-sell-many-db.mjs            the guard
//   node tests/piece-sell-many-db.mjs --mutate   the proof: each planted SQL defect turns its case red
//
// THE MEASURE: the replayed chain (PGlite), every press as the client role.
//   SM-1 ONE BODY: at the chain's end hr_piece_sell_one is hr_piece_sell but for the account handed in and the rate gate, so a rule a later file
//        gives the one sale (a lock, a price, a limit) holds for the many; no client role reaches it.
//   SM-2 THE SALE: a day's whole count (40) goes in one press and one unit of the gate: every row gone, the purse up by the sum of the prices the section
//        showed, one journal row a Rare as a single sale writes it, the answer the finished state; the buyback lists them.
//   SM-3 AGAIN: the same press again answers replayed and pays nothing; the same key over another list never answers for it.
//   SM-4 ALL OR NONE: a locked, worn, stored or listed one, another account's, a wrong price or one past the day's count each refuse in hr_piece_sell's
//        own word, and no Rare, gold, bag or journal row moves. A malformed list is refused before the gate.
//
// mutant-anchors: supabase/migrations/3266-sell-many-rares.sql
// ci-step: db-replay-17 | Several Rares sold in one press - all or none, at the single sale's price and day count (3266)
// ci-run: node tests/piece-sell-many-db.mjs
// ci-run: node tools/mutant-gate.mjs node tests/piece-sell-many-db.mjs --mutate
import { isMain } from './_is-main.mjs';
import { bootReplay, closeReplays } from './schema-replay.mjs';
import { fixture, UID } from './market-pieces-db.mjs';

const idem = () => crypto.randomUUID();
const S = UID.S, MANY = 'public.hr_piece_sell_many(integer,uuid[],bigint[],uuid)', ONE = 'public.hr_piece_sell_one(uuid,integer,uuid,bigint,uuid)', SELL = 'public.hr_piece_sell(integer,uuid,bigint,uuid)';
const one = async (db, sql, params) => { const r = (await db.query(sql, params)).rows[0]; return r ? Object.values(r)[0] : null; };
const short = (v) => JSON.stringify(v && v.ok === true ? { ok: true, replayed: v.replayed } : v).slice(0, 200);
const bodyOf = async (db, fn) => String(await one(db, 'select prosrc from pg_proc where oid = $1::regprocedure', [fn])).replace(/\r/g, '');

/* ONE PRESS AS THE CLIENT: the JWT subject and the `authenticated` role, as PostgREST runs it */
async function press(db, sql, params) {
  await db.query('delete from public.hr_rate_counters');
  await db.query("select set_config('request.jwt.claim.sub', $1, false), set_config('request.jwt.claims', $2, false)", [S, JSON.stringify({ sub: S, role: 'authenticated' })]);
  await db.exec('set role authenticated');
  try { return await one(db, sql, params); }
  finally {
    await db.exec('reset role');
    await db.query("select set_config('request.jwt.claim.sub', '', false), set_config('request.jwt.claims', '', false)");
  }
}
const sell = (db, ids, gold, key = idem()) => press(db, 'select public.hr_piece_sell_many(0, $1::uuid[], $2::bigint[], $3::uuid)', [ids, gold, key]);
const world = async (db) => JSON.stringify([
  (await db.query('select to_jsonb(p) p from public.trait_pieces p order by id')).rows,
  (await db.query('select slot, item_id, qty::text q from public.player_inventory where user_id = $1 order by 1, 2', [S])).rows,
  await one(db, 'select public.hr_purse_of($1::uuid)::text', [S]), await one(db, 'select count(*)::text from public.player_ledger where user_id = $1', [S])]);

async function theCase(boot) {
  const problems = [], { db } = await boot(), { P } = await fixture(db);
  await db.query("update public.player_state set active_kind = 'idle', active_id = null where user_id = $1", [S]);
  await db.query("update public.hr_flags set enabled = true where key = 'trait_pieces'");

  /* SM-1 */
  const gate = "  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;\n";
  if ((await bodyOf(db, SELL)).replace('v_uid uuid := auth.uid();', 'v_uid uuid := p_uid;').replace(gate, '') !== await bodyOf(db, ONE)) {
    problems.push('SM-1 hr_piece_sell moved and hr_piece_sell_one did not: end the file that moved it with §1 of 3266');
  }
  for (const role of ['anon', 'authenticated', 'service_role', 'hr_engine']) {
    if (await one(db, "select has_function_privilege($1, $2, 'execute')", [role, ONE])) problems.push('SM-1 ' + role + ' may sell for an account it names');
  }

  /* 42 Rares of the account's own, two of each price */
  const ids = [];
  for (let i = 0; i < 42; i++) {
    ids.push(await one(db, `insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, hunt_id, step, depth, instance_id, kill_unit, at_ms)
      select user_id, 0, base, slot, 20 + $2::int, 'rare', traits, hunt_id, step, depth, gen_random_uuid(), $3::int, at_ms from public.trait_pieces where id = $1 returning id`, [P.cheap, Math.floor(i / 2), 900 + i]));
  }
  const sec = await one(db, 'select public.hr_trait_pieces_view($1::uuid, 0)', [S]), priceOf = new Map(sec.pieces.map((p) => [p.id, p.sell])), g = (list) => list.map((id) => priceOf.get(id));
  const max = Number(await one(db, 'select sell_day from public.hr_piece_value_rules')), day = ids.slice(0, max), purse = async () => Number(await one(db, 'select public.hr_purse_of($1)', [S]));
  if (max !== 40 || new Set(g(ids)).size < 10) throw new Error('HARNESS: ' + max + ' a day, prices ' + g(ids).slice(0, 6));

  /* SM-4 */
  const was = await world(db), [a, b, c] = ids, set = (sql) => db.query('update public.trait_pieces set ' + sql + ' where id = $1', [c]);
  for (const [what, want, on, off] of [
    ['a locked Rare', 'item_locked', 'locked = true', 'locked = false'], ['a stored Rare', 'piece_stored', 'stored = true', 'stored = false'],
    ['a listed Rare', 'piece_escrowed', "escrow = 'market'", 'escrow = null'],
    ['a worn Rare', 'piece_worn', "worn_slot = 0, worn_equip_slot = 'ring2', worn_at = now()", 'worn_slot = null, worn_equip_slot = null, worn_at = null']]) {
    await set(on);
    const r = await sell(db, [a, b, c], g([a, b, c]));
    await set(off);
    if (!r || r.error !== want || r.piece !== c) problems.push('SM-4 ' + what + ' answered ' + short(r));
    if (await world(db) !== was) return [...problems, 'SM-4 a press with ' + what + ' moved something'];
  }
  for (const [what, want, list, gold] of [
    ['another account\'s Rare', 'unknown_piece', [a, P.bs], g([a, a])], ['a wrong price', 'quote_changed', [a, b, c], [priceOf.get(a), priceOf.get(b), priceOf.get(c) + 1]],
    ['one past the day\'s count', 'sell_day_cap', ids.slice(0, max + 1), g(ids.slice(0, max + 1))], ['one named twice', 'bad_pieces', [a, a], g([a, a])], ['no Rare', 'bad_pieces', [], []],
    ['a price short', 'bad_quote', [a, b], g([a])]]) {
    const r = await sell(db, list, gold);
    if (!r || r.error !== want) problems.push('SM-4 ' + what + ' answered ' + short(r));
    if (await world(db) !== was) return [...problems, 'SM-4 a press with ' + what + ' moved something'];
  }

  /* SM-2 */
  const gated = () => one(db, 'select coalesce(sum(n), 0)::int from public.hr_rate_counters where bucket = $1', ['rpc:hunt']);
  const p0 = await purse(), key = idem(), n0 = await gated(), sum = g(day).reduce((n, x) => n + x, 0), ok = await sell(db, day, g(day), key);
  if (!ok || ok.ok !== true) return [...problems, 'SM-2 a day\'s Rares answered ' + short(ok)];
  if (await gated() !== n0 + 1) problems.push('SM-2 the press spent ' + (await gated() - n0) + ' units of the gate');
  if (await purse() !== p0 + sum) problems.push('SM-2 the press paid ' + (await purse() - p0) + ', the prices come to ' + sum);
  const left = Number(await one(db, 'select count(*) from public.trait_pieces where id = any ($1::uuid[])', [day]));
  if (left || !ok.pieces || ok.pieces.sell_left !== 0 || ok.pieces.pieces.some((p) => day.includes(p.id))) problems.push('SM-2 ' + left + ' sold Rares are still rows, or the answer is not the finished state');
  const led = (await db.query("select intent, gold::int gold, meta->>'piece' piece, meta->>'reason' reason from public.player_ledger where user_id = $1 and kind = 'shop' and intent like 'piece\\_sell:%'", [S])).rows.filter((r) => day.includes(r.piece));
  if (led.length !== day.length || led.some((r) => r.intent !== 'piece_sell:' + r.piece || r.gold !== priceOf.get(r.piece) || r.reason !== 'piece_sell')) problems.push('SM-2 the journal holds ' + led.length + ' of the ' + day.length + ' sales as single ones');
  if (((await one(db, 'select public.hr_store_sales_of($1)', [S])) || []).length !== 10) problems.push('SM-2 the buyback does not list the last ten');

  /* SM-3 */
  const after = await world(db), again = await sell(db, day, g(day), key);
  if (!again || again.ok !== true || again.replayed !== true || await world(db) !== after) problems.push('SM-3 the same press again answered ' + short(again) + ' or paid again');
  await db.query('update public.hr_piece_value_rules set sell_day = 60 where id');
  const rest = ids.slice(max), other = await sell(db, rest, g(rest), key);
  if (!other || other.ok !== true || other.replayed || await purse() !== p0 + sum + g(rest).reduce((n, x) => n + x, 0)) problems.push('SM-3 the key answered for another list: ' + short(other));
  return problems;
}

const MUTANTS = [
  { name: 'a later file moves the one sale alone', fn: SELL, find: 'if v_p.locked then', repl: 'if v_p.locked and true then', want: /^SM-1/ },
  { name: 'a client may name the account', also: 'grant execute on function ' + ONE + ' to authenticated', want: /^SM-1 authenticated/ },
  { name: 'a refusal keeps what was sold before it', fn: MANY, find: "raise exception using errcode = 'HRM66', message = 'piece_sell_many: one was refused'; end if;", repl: 'return v_r; end if;',
    order: true, want: /^SM-4/ },
  { name: 'the press asks no owner', fn: MANY, find: 'where user_id = v_uid and id = any (p_pieces) order by', repl: 'where id = any (p_pieces) order by',
    also: "do $m$ begin execute replace(pg_get_functiondef('" + ONE + "'::regprocedure), 'id = p_piece and user_id = v_uid', 'id = p_piece'); end $m$", want: /^SM-4 .*another/ },
  { name: 'the replay is not read', fn: MANY, find: "if coalesce(v_r->>'ok', 'false') = 'true' then return public.hr_state_of", repl: 'if false then return public.hr_state_of', want: /^SM-3 the same press/ },
  { name: 'the answer is not the state', fn: MANY, find: "case when v_i < cardinality(p_pieces) then 'instance' else '' end", repl: "'instance'", want: /^SM-2/ },
];

async function main() {
  if (process.argv.includes('--mutate')) {
    let escaped = 0;
    for (const m of MUTANTS) {
      const boot = async () => {
        const b = await bootReplay();
        if (m.fn) {
          let def = (await one(b.db, 'select pg_get_functiondef($1::regprocedure)', [m.fn])).replace(/\r/g, '');
          if (!def.includes(m.find)) throw new Error('HARNESS: ' + m.fn + ' has no ' + JSON.stringify(m.find.slice(0, 60)));
          def = def.replace(m.find, () => m.repl);
          if (m.order) def = def.replace('order by (p.worn_slot', 'order by not (p.worn_slot');            // the good ones first, so a sale stands before the refusal
          await b.db.exec(def);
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
    console.log('piece-sell-many-db --mutate: ' + (escaped ? escaped + ' ESCAPED' : MUTANTS.length + '/' + MUTANTS.length + ' caught'));
    process.exitCode = escaped ? 1 : 0;
    return;
  }
  const problems = await theCase(() => bootReplay());
  await closeReplays();
  for (const p of problems) console.log('  ✗ ' + p);
  console.log(problems.length ? 'piece-sell-many-db: ' + problems.length + ' problem(s)' : '✓ piece-sell-many-db: a day\'s Rares sell in one press, all or none, each at its own price and journalled as a single sale');
  process.exitCode = problems.length ? 1 : 0;
}
if (isMain(import.meta.url)) await main();
