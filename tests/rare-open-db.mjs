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
//   RO-3 NEVER STUCK: the mark is no hold: the account can still sell an unopened Rare at the store's price.
//   RO-4 AUTO OPEN on opens everything waiting and is remembered in the section; signed out is refused.
//   RO-5 SEALED (1511-rare-sealed.sql; owner: "Unopened seals must not inadvertently reveal their contents"), on both doors: nothing a client
//        can be sent names an unopened Rare's item or Trait: the envelope, the orders that fit it, and every row of every player table the
//        client role may read itself, its own and (as another account) the finder's. CONTROL: once opened, the envelope and the tables do.
//
// mutant-anchors: supabase/migrations/1510-rare-open.sql, supabase/migrations/1511-rare-sealed.sql
// ci-step: db-replay | Rare open - unopened Rares land the same watched or closed, open by hand or by Auto Open, never lost, never named (1510, 1511)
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
/* EVERYTHING THE CLIENT ROLE CAN READ OF PLAYERS, as `uid`: each table with a player's id in it that authenticated may select, under its own
   policies, and the envelope: its rows by table, so a leak is named by where it is */
async function readable(db, uid) {
  const tables = (await db.query(`select distinct c.relname as t from pg_class c join pg_namespace n on n.oid = c.relnamespace join pg_attribute a on a.attrelid = c.oid
    where n.nspname = 'public' and c.relkind in ('r', 'v', 'p') and a.attname in ('user_id', 'from_id', 'seller_id', 'owner_id') and not a.attisdropped
      and has_table_privilege('authenticated', c.oid, 'select') order by 1`)).rows.map((x) => x.t);
  const out = { envelope: [JSON.stringify(await one(db, 'select public.hr_state_of($1::uuid, 0)', [uid]))] };
  for (const t of tables) out[t] = await asClient(db, uid, `select coalesce(jsonb_agg(to_jsonb(x)::text), '[]'::jsonb) from public.${t} x`, []);
  return out;
}
/* where a piece is named: a row of its finder's with one of its Traits, or with its own id and its item */
const namedIn = (seen, pieces) => Object.entries(seen).filter(([t, rows]) => pieces.some((p) => rows.some((row) => (t === 'envelope' || row.includes(p.user_id))
  && (p.traits.some((x) => row.includes('"' + x.id + '"') || row.includes('[[trait:' + x.id + ':')) || (row.includes(p.id) && row.includes('"' + p.base + '"')))))).map(([t]) => t);
/* THE SAME PIECE, PLAIN: since plain pieces drop as themselves (3196-plain-gear), a hero can find a plain Mithril Sword on the hunt that sealed a Rare one.
   The settle's journal says what was found plain (delta.i): that many are the hero's own to read, so they leave the envelope before a sealed Rare is
   looked for, and one more than the journal says stays in and is a name told. */
async function lessPlain(db, uid, env) {
  const found = {};
  for (const { i } of (await db.query("select meta->'delta'->'i' as i from public.player_ledger where user_id = $1 and slot = 0 and meta->'delta' ? 'i'", [uid])).rows) for (const [id, n] of Object.entries(i)) found[id] = (found[id] || 0) + n;
  const e = JSON.parse(env), places = [e.inventory, e.hunt?.session?.tally?.loot, e.hunt_analyzer?.hero?.loot];
  if (Array.isArray(e.hunt?.loot)) e.hunt.loot = e.hunt.loot.filter((l) => !(found[l.item] && l.count <= found[l.item]));
  for (const o of places) for (const id of Object.keys(o || {})) if (found[id] && Number(o[id]) <= found[id]) delete o[id];
  for (const id of Object.keys(found)) if (e.shop?.bids && !(e.inventory && id in e.inventory)) delete e.shop.bids[id];   // what the Shop pays for what the bag holds
  return JSON.stringify(e);
}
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
  const run = await prepare({ heroes: 4, windows: 4, hunt: MUSTER, door: which, still: true, db, level: 60, anchorMs: ANCHOR, gear: GEAR, edgeRoot, beforeEnter: before });
  await run.warm();
  for (let w = 2; w <= 5; w++) await run.step(w);
  const inst = (await db.query('select id, refusals from public.hunt_instances where hunt_id = $1', [MUSTER])).rows[0];
  const pieces = (await db.query(`select p.id::text as id, p.user_id, p.at_ms::text as at, p.kill_unit::text as kill, p.base, p.traits, p.unopened from public.trait_pieces p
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

    /* RO-5 */
    for (const [name, r] of [['browser closed', closed], ['hunt viewed', viewed]]) {
      const [a, b] = r.users, shut = r.pieces.filter((p) => p.seat === 0);
      for (const [who, uid] of [['its own account', a], ['another account', b]]) {
        const seen = await readable(r.db, uid);
        if (!seen.player_ledger || !seen.chat_messages || !seen.chat_messages.some((x) => x.includes('Rare Seal.'))) problems.push('RO-5 CONTROL: ' + name + ', ' + who + ' reads no line of a sealed Rare');
        if (who === 'its own account') seen.envelope = [await lessPlain(r.db, uid, seen.envelope[0])];
        const at = namedIn(who === 'another account' ? { ...seen, envelope: [] } : seen, shut);
        if (at.length) problems.push('RO-5 ' + name + ': an unopened Rare is named to ' + who + ' in ' + at.join(', '));
      }
      const p0 = shut[0], want = async () => { await r.db.query("select set_config('request.jwt.claim.sub', $1, false)", [a]); const v = await one(r.db, 'select public.hr_market_piece_wants($1::uuid, 0, $2::uuid[])', [a, [p0.id]]);
        await r.db.query("select set_config('request.jwt.claim.sub', '', false)"); return JSON.stringify(v.wants || v); };
      await r.db.query('update public.hr_market_config set enabled = true');
      await r.db.query("insert into public.market_wanted (user_id, slot, kind, crit, max_each, qty_wanted, qty_left, held, fee, expires_at) select $1::uuid, 0, 'piece', jsonb_build_object('slot', p.slot, 'rarity', p.rarity, 'min_rank', 1, 'traits', '[]'::jsonb), b.floor_ask, 1, 1, b.floor_ask, 1, now() + interval '1 day' from public.trait_pieces p cross join lateral public.hr_market_piece_band(p.rarity, p.item_level, p.traits) b where p.id = $2::uuid", [b, p0.id]);
      const sealed = await want();
      if (sealed !== '{}') problems.push('RO-5 ' + name + ': the orders that fit an unopened Rare were told: ' + sealed);
      await r.db.query('update public.trait_pieces set unopened = false where id = $1::uuid', [p0.id]);
      const open = await readable(r.db, a);
      open.envelope = [await lessPlain(r.db, a, open.envelope[0])];
      const at = namedIn(open, [p0]);
      if (!at.includes('envelope') || !at.includes('trait_pieces') || await want() === '{}') problems.push('RO-5 CONTROL: ' + name + ', an opened Rare is told in ' + (at.join(', ') || 'nothing') + ', orders ' + await want());
      await r.db.query('update public.trait_pieces set unopened = true where id = $1::uuid', [p0.id]);
      await r.db.query('delete from public.market_wanted where user_id = $1::uuid', [b]);
    }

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
    const sellable = (await db.query(`select p.id::text as id, public.hr_piece_store_bid(p.rarity, p.item_level, (select coalesce(max((t.value->>'rank')::int), 1)
      from jsonb_array_elements(p.traits) t)) as sell from public.trait_pieces p where p.user_id = $1 and p.unopened order by p.id`, [b])).rows.find((p) => p.sell != null);
    if (!sellable) problems.push('RO-3 CONTROL: no unopened Rare the store buys');
    else {
      await db.query('delete from public.hunt_sessions where user_id = $1', [b]);
      await db.query("update public.player_state set active_kind = 'idle', active_id = null where user_id = $1", [b]);
      const s = await asClient(db, b, 'select public.hr_piece_sell(0, $1::uuid, $2, $3::uuid)', [sellable.id, sellable.sell, crypto.randomUUID()]);
      if (!s || s.ok !== true || (await waiting(db, b)).includes(sellable.id)) problems.push('RO-3 an unopened Rare could not be sold: ' + short(s));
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
const LAND = 'public.hr_trait_pieces_land(text,uuid,integer,uuid,uuid,jsonb,jsonb,timestamp with time zone,timestamp with time zone)';
const MUTANTS = [
  { name: 'the section names an unopened Rare', fn: VIEW, find: 'case when p.unopened then', repl: 'case when false then', want: /^RO-5 .*its own account in .*envelope/ },
  { name: 'the event and the line name it', fn: LAND, find: 'returning id, unopened into v_id, v_shut;\n    exception', repl: 'returning id, false into v_id, v_shut;\n    exception', want: /^RO-5 .*hunt_session_events/ },
  { name: 'the line names it to everyone', fn: 'public.hr_world_notice_rare()', find: "case when v_p.unopened then ''", repl: "case when false then ''", want: /^RO-5 .*another account in .*chat_messages/ },
  { name: 'the orders that fit it are told', fn: 'public.hr_market_piece_wants(uuid,integer,uuid[])', find: ' and not p.unopened', repl: '', want: /^RO-5 .*orders/ },
  { name: 'the table gives its row', also: 'alter policy trait_pieces_own on public.trait_pieces using (user_id = (select auth.uid()))', want: /^RO-5 .*trait_pieces/ },
  { name: 'the journal gives its landing row', also: 'alter policy "player_ledger own read" on public.player_ledger using ((select auth.uid()) = user_id)', want: /^RO-5 .*player_ledger/ },
  { name: 'a find lands unopened for an account that never chose', fn: MARK, find: 'c.rares_auto_open is false)', repl: 'c.rares_auto_open is not true) or not exists (select 1 from public.company_plans c where c.user_id = new.user_id)', want: /^RO-1 .*seat 3/ },
  { name: 'a find ignores Auto Open', fn: MARK, find: ' and c.rares_auto_open is false', repl: '', want: /^RO-1 .*seat 2/ },
  { name: 'no find lands unopened', also: 'drop trigger hr_piece_unopened_found on public.trait_pieces', want: /^RO-1 .*seat 0/ },
  { name: 'one press opens every Rare', fn: OPEN, find: 'update public.trait_pieces set unopened = false where user_id = v_uid and unopened and (p_piece is null or id = p_piece);',
    repl: 'update public.trait_pieces set unopened = false where user_id = v_uid and unopened;', want: /^RO-2 one press/ },
  { name: 'opening all reaches every account', fn: OPEN, find: 'update public.trait_pieces set unopened = false where user_id = v_uid and unopened', repl: 'update public.trait_pieces set unopened = false where unopened', want: /^RO-2 opening all reached/ },
  { name: 'the press asks no owner', fn: OPEN, find: 'where id = p_piece and user_id = v_uid) then', repl: 'where id = p_piece) then', want: /^RO-2 another account/ },
  { name: 'the section says nothing of the mark', fn: VIEW, find: "'at_ms', p.at_ms, 'unopened', true)", repl: "'at_ms', p.at_ms)", want: /^RO-2 the answer's section/ },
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
