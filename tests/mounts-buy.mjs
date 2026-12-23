#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/mounts-buy.mjs — A TOWN MOUNT IS SOLD BY THE SERVER ONLY, ONCE AN ACCOUNT, AND NOTHING OF IT SHOWS WHILE THE SWITCH IS OFF
//   (1568-mounts-catalogue.generated.sql, 1569-mounts.sql, 1570-mounts-seen.sql; pre-EA Security list S-178).
//
//   node tests/mounts-buy.mjs            the guard (every arm)
//   node tests/mounts-buy.mjs --mutate   the proof: each SQL mutant planted in a live body must turn its own arm red
//
// mutant-anchors: none — every mutant is planted in a live function body read from the booted replay; no tracked file is patched
// ci-step: db-replay-16 | Town mounts - sold by the server only, once an account, dark while the switch is off (1568-1570)
// ci-run: node tools/gen-mounts.mjs --check
// ci-run: node tools/mutant-gate.mjs node tools/gen-mounts.mjs --selftest
// ci-run: node tests/mounts-buy.mjs
// ci-run: node tools/mutant-gate.mjs node tests/mounts-buy.mjs --mutate
//
// THE MEASURE: the replayed chain (PGlite), the real verbs called as PostgREST calls them (the JWT subject set, `set role authenticated`).
//   MT-DARK     as the chain leaves it the switch is off: hr_load's `mounts` is null, both verbs answer mounts_closed, a picked row shows
//               in no town look, and nothing moves
//   MT-TWIN     the shelf the section carries is src/data/mounts.js, in order, at its prices
//   MT-FORGE    a forged price, mount or slot moves nothing, and anon may neither buy nor pick
//   MT-BUY      the right press debits exactly the price, writes one row and one journal row, and answers the envelope: owned and ridden
//   MT-REPLAY   the same key charges nothing, a new key for the same mount is mount_owned, and a second press that waited on the lock
//               (the body with its first key read cut out) answers the first one's decision
//   MT-ACCOUNT  a second hero rides what the first bought without paying and rides nothing until it picks; a stranger's account owns nothing
//   MT-PICK     none, the same again (no version move), an unowned mount: a pick moves no gold and writes no journal
//   MT-GOLD     one gold short keeps nothing, and the same key buys once the purse holds the price
//   MT-SEEN     the town look names the ridden mount, and null for none
// Exit: 0 green · 1 a red arm or an escaped mutant · 2 a harness problem.
//
// WHAT IT CANNOT PROVE: true concurrency (PGlite is one backend). Two heroes of one account buying one mount at once meet on account_mounts'
// primary key; a real Postgres proves that wait and this file does not.
// ════════════════════════════════════════════════════════════════════════
import { isMain } from './_is-main.mjs';
import { bootReplay } from './schema-replay.mjs';
import { MOUNTS } from '../src/data/mounts.js';

const UID = '000000c0-0000-4000-a000-00000000a1f1', OTHER = '000000c0-0000-4000-a000-00000000a1f2';
const VERB = 'public.hr_mount_buy(integer,text,bigint,uuid)', PICK = 'public.hr_mount_pick(integer,text)';
const VIEW = 'public.hr_mounts_view(uuid,integer)', LOOK = 'public.hr_town_look(uuid,integer)';
const [A, B] = MOUNTS;
const BIG = 100000000;
const idem = () => crypto.randomUUID();
const one = async (db, sql, params) => { const r = (await db.query(sql, params)).rows[0]; return r ? Object.values(r)[0] : undefined; };

async function as(db, sql, params, role = 'authenticated', uid = UID) {
  await db.query('delete from public.hr_rate_counters where user_id = $1', [uid]);
  await db.query("select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claims', $2, true)", [uid, JSON.stringify({ sub: uid, role })]);
  await db.query('savepoint mt_as');
  await db.exec('set role ' + role);
  try { const v = await one(db, sql, params); await db.exec('reset role'); await db.query('release savepoint mt_as'); return v; }
  catch (e) { await db.query('rollback to savepoint mt_as'); await db.exec('reset role'); return { thrown: String(e.message).split('\n')[0] }; }
  finally { await db.query("select set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claims', '', true)"); }
}
const buy = (db, slot, mount, price, key = idem(), role) => as(db, 'select public.hr_mount_buy($1, $2, $3::bigint, $4::uuid)', [slot, mount, price, key], role);
const pick = (db, slot, mount, role) => as(db, 'select public.hr_mount_pick($1, $2)', [slot, mount], role);
const load = (db, slot, uid) => as(db, 'select public.hr_load($1)', [slot], 'authenticated', uid);
const look = (db, slot) => one(db, 'select public.hr_town_look($1, $2)', [UID, slot]);
const version = async (db, slot) => Number(await one(db, 'select version from public.player_state where user_id = $1 and slot = $2', [UID, slot]));
const setPurse = (db, g) => db.query('update public.account_wallet set gold = $2 where user_id = $1', [UID, g]);
const open = (db) => db.query("update public.hr_feature_switches set scope = 'everyone' where switch_id = 'mounts'");
/* what a press may move */
const moved = async (db) => JSON.stringify([
  await one(db, 'select gold::text from public.account_wallet where user_id = $1', [UID]),
  await one(db, "select coalesce(string_agg(mount, ',' order by mount), '') from public.account_mounts where user_id = $1", [UID]),
  await one(db, "select coalesce(string_agg(slot || ':' || mount, ',' order by slot), '') from public.hero_mount_pick where user_id = $1", [UID]),
  await one(db, "select count(*)::int from public.player_ledger where user_id = $1 and intent like 'mount:%'", [UID]),
  await one(db, "select count(*)::int from public.player_intents where user_id = $1 and intent like 'mount:%'", [UID])]);

async function hero(db, slot, name, uid = UID) {
  const v = await as(db, 'select public.hr_create_character($1)', [slot], 'authenticated', uid);
  if (!v || v.ok !== true) throw new Error('hr_create_character(' + slot + ') answered ' + JSON.stringify(v).slice(0, 200));
  await db.query('insert into public.character_names (user_id, slot, name, canonical) values ($1, $2, $3, public.hr_canon_display_name($3))', [uid, slot, name]);
}
/* FIXTURE: two heroes of one account through the real verb, a stranger, a full purse */
async function account(db) {
  for (const u of [UID, OTHER]) {
    await db.query('insert into auth.users (id) values ($1) on conflict (id) do nothing', [u]);
    await db.query("insert into public.hr_access_allowlist (user_id, note) values ($1, 'mounts-buy test') on conflict (user_id) do nothing", [u]);
  }
  await hero(db, 0, 'Ridermere'); await hero(db, 1, 'Riderden'); await hero(db, 0, 'Walkerby', OTHER);
  await setPurse(db, BIG);
}

const ARMS = {
  async 'MT-DARK'(db, say) {
    await db.query('insert into public.account_mounts (user_id, mount, price, slot) values ($1, $2, 1, 0)', [UID, A.id]);
    await db.query('insert into public.hero_mount_pick (user_id, slot, mount) values ($1, 0, $2)', [UID, A.id]);
    const was = await moved(db), env = await load(db, 0);
    if (!env || env.ok !== true || !('mounts' in env) || env.mounts !== null) say('hr_load carries mounts ' + JSON.stringify(env && env.mounts) + ' with the switch off');
    for (const [n, v] of [['buy', await buy(db, 0, B.id, B.price)], ['pick', await pick(db, 0, null)]]) if (v.error !== 'mounts_closed') say('a ' + n + ' with the switch off answered ' + JSON.stringify(v).slice(0, 120));
    if ((await look(db, 0)).mount !== null) say('the town look names a mount with the switch off');
    if (await moved(db) !== was) say('a closed door moved something');
  },
  async 'MT-TWIN'(db, say) {
    await open(db);
    const got = (await load(db, 0)).mounts, want = MOUNTS.map((m) => ({ mount: m.id, price: m.price }));
    if (!got || JSON.stringify(got.mounts.map((m) => ({ mount: m.mount, price: m.price }))) !== JSON.stringify(want)) say('the shelf reads ' + JSON.stringify(got && got.mounts));
    if (!got || got.owned.length || got.riding !== null) say('a new account owns or rides ' + JSON.stringify(got));
  },
  async 'MT-FORGE'(db, say) {
    await open(db);
    const was = await moved(db);
    for (const [n, args, want] of [['one gold under', [0, A.id, A.price - 1], 'quote_changed'], ['one gold over', [0, A.id, A.price + 1], 'quote_changed'],
      ['another mount\'s price', [0, B.id, A.price], 'quote_changed'], ['no price', [0, A.id, null], 'bad_quote'], ['a negative price', [0, A.id, -5], 'bad_quote'],
      ['a mount the data does not name', [0, 'gold_dragon', 5], 'unknown_mount'], ['a quoted mount', [0, "a'b", 5], 'bad_mount'], ['slot 9', [9, A.id, A.price], 'bad_slot'],
      ['an empty slot', [3, A.id, A.price], 'no_character']]) {
      const v = await buy(db, ...args);
      if (v.error !== want) say(n + ' answered ' + JSON.stringify({ error: v.error, thrown: v.thrown }) + ', not ' + want);
    }
    for (const [n, v] of [['buy', await buy(db, 0, A.id, A.price, idem(), 'anon')], ['pick', await pick(db, 0, null, 'anon')]]) if (!v || !/permission denied/.test(v.thrown || '')) say('anon may ' + n);
    if (await moved(db) !== was) say('a forged press moved something');
  },
  async 'MT-BUY'(db, say) {
    await open(db);
    const ver = await version(db, 0), v = await buy(db, 0, A.id, A.price);
    if (v.ok !== true || !v.state || !v.mounts || v.mounts.riding !== A.id || v.mounts.owned.join() !== A.id || Number(v.state.gold) !== BIG - A.price
      || Number(v.version) !== ver + 1 || !v.charged || v.charged.gold !== A.price) say('the buy answered ' + JSON.stringify({ ...v, state: v.state && v.state.gold }).slice(0, 300));
    const want = JSON.stringify([String(BIG - A.price), A.id, '0:' + A.id, 1, 1]);
    if (await moved(db) !== want) say('the buy moved ' + await moved(db) + ', not ' + want);
    const j = (await db.query("select kind, gold::int, purse::int, gold_kind from public.player_ledger where user_id = $1 and intent like 'mount:%'", [UID])).rows[0];
    if (!j || j.kind !== 'shop' || j.gold_kind !== 'shop' || j.gold !== -A.price || j.purse !== BIG - A.price) say('the journal row reads ' + JSON.stringify(j));
  },
  async 'MT-REPLAY'(db, say) {
    await open(db);
    const key = idem();
    await buy(db, 0, A.id, A.price, key);
    const was = await moved(db);
    let v = await buy(db, 0, A.id, A.price, key);
    if (v.ok !== true || v.replayed !== true) say('the same key answered ' + JSON.stringify({ ok: v.ok, error: v.error }));
    v = await buy(db, 0, A.id, A.price);
    if (v.error !== 'mount_owned' || !v.state) say('a new key for an owned mount answered ' + v.error);
    const def = (await one(db, 'select pg_get_functiondef($1::regprocedure)', [VERB])).replace(/\r/g, ''), first = def.indexOf('v_r := public.hr_intent_replay');
    await db.exec(def.slice(0, first) + 'v_r := null;' + def.slice(def.indexOf(';', first) + 1));
    v = await buy(db, 0, A.id, A.price, key);
    if (v.ok !== true || v.replayed !== true) say('a second press that waited on the lock answered ' + JSON.stringify({ ok: v.ok, error: v.error }));
    if (await moved(db) !== was) say('a second press moved something');
  },
  async 'MT-ACCOUNT'(db, say) {
    await open(db);
    await buy(db, 0, A.id, A.price);
    let m = (await load(db, 1)).mounts;
    if (m.owned.join() !== A.id || m.riding !== null) say('the second hero reads ' + JSON.stringify(m));
    let v = await buy(db, 1, A.id, A.price);
    if (v.error !== 'mount_owned') say('a second hero buying the owned mount answered ' + JSON.stringify({ ok: v.ok, error: v.error }));
    v = await pick(db, 1, A.id);
    if (v.ok !== true || v.mounts.riding !== A.id || Number(v.state.gold) !== BIG - A.price) say('the second hero could not ride it: ' + v.error);
    m = (await load(db, 0, OTHER)).mounts;
    if (m.owned.length || m.riding !== null) say('another account reads ' + JSON.stringify(m));
  },
  async 'MT-PICK'(db, say) {
    await open(db);
    await buy(db, 0, A.id, A.price);
    const journal = () => one(db, 'select count(*)::int from public.player_ledger where user_id = $1', [UID]), rows = await journal();
    let ver = await version(db, 0), v = await pick(db, 0, null);
    if (v.ok !== true || v.mounts.riding !== null || await version(db, 0) !== ver + 1) say('a pick of none answered ' + JSON.stringify(v.mounts || v.error));
    ver = await version(db, 0); await pick(db, 0, null);
    v = await pick(db, 0, B.id);
    if (v.error !== 'mount_not_owned') say('an unowned mount answered ' + JSON.stringify({ ok: v.ok, error: v.error, thrown: v.thrown }));
    if (await version(db, 0) !== ver) say('a pick that changes nothing moved the version');
    v = await pick(db, 0, A.id);
    if (v.ok !== true || v.mounts.riding !== A.id || await version(db, 0) !== ver + 1) say('picking it back answered ' + JSON.stringify(v.mounts || v.error));
    if (Number(v.state.gold) !== BIG - A.price || await journal() !== rows) say('a pick moved gold or wrote the journal');
  },
  async 'MT-GOLD'(db, say) {
    await open(db);
    await setPurse(db, A.price - 1);
    const key = idem(), was = await moved(db);
    let v = await buy(db, 0, A.id, A.price, key);
    if (v.error !== 'insufficient_gold' || !v.detail || Number(v.detail.price) !== A.price) say('one gold short answered ' + JSON.stringify({ ok: v.ok, error: v.error }));
    if (await moved(db) !== was) say('one gold short kept ' + await moved(db));
    await setPurse(db, A.price);
    v = await buy(db, 0, A.id, A.price, key);
    if (v.ok !== true || Number(v.state.gold) !== 0) say('the same key with the gold answered ' + v.error);
  },
  async 'MT-SEEN'(db, say) {
    await open(db);
    if ((await look(db, 0)).mount !== null) say('a hero with no mount is seen on one');
    await buy(db, 0, A.id, A.price);
    if ((await look(db, 0)).mount !== A.id || (await look(db, 1)).mount !== null) say('the looks read ' + (await look(db, 0)).mount + ' and ' + (await look(db, 1)).mount);
  },
};

async function run(db) {
  const problems = [];
  for (const [name, arm] of Object.entries(ARMS)) {
    await db.exec('begin');
    try { await account(db); await arm(db, (m) => problems.push(name + ' ' + m)); }
    catch (e) { problems.push(name + ' threw ' + String(e && e.message).slice(0, 200)); }
    finally { await db.exec('rollback'); }
  }
  return problems;
}

const CLAIM_BACK = '    delete from public.account_mounts where user_id = v_uid and mount = p_mount;\n    return public.hr_note_rejection(c_verb, p_slot, public.hr_state_of(v_uid, p_slot)';
const MUTANTS = [
  { name: 'the buy ignores the switch', fn: VERB, find: "  if not public.hr_feature_on('mounts', v_uid) then", repl: '  if false then', want: /^MT-DARK / },
  { name: 'the pick ignores the switch', fn: PICK, find: "  if not public.hr_feature_on('mounts', v_uid) then", repl: '  if false then', want: /^MT-DARK / },
  { name: 'the section ignores the switch', fn: VIEW, find: "  if not public.hr_feature_on('mounts', p_user) then return null; end if;", repl: '', want: /^MT-DARK / },
  { name: 'the town look ignores the switch', fn: LOOK, find: "case when public.hr_feature_on('mounts', p_user)", repl: 'case when true', want: /^MT-DARK / },
  { name: 'the price is not compared', fn: VERB, find: '  if v_price <> p_price then', repl: '  if false then', want: /^MT-FORGE / },
  { name: 'the purse is never debited', fn: VERB, find: 'public.hr_purse_move(v_uid, -v_price, 0)', repl: 'public.hr_purse_move(v_uid, 0, 0)', want: /^MT-(BUY|GOLD) / },
  { name: 'no journal row', fn: VERB, find: '  insert into public.player_ledger (user_id, slot, kind, intent, gold, gold_in, xp_in, qty_in, purse, gold_kind, meta)\n  values (', repl: '  perform (', want: /^MT-BUY / },
  { name: 'the mount bought is not ridden', fn: VERB, find: '  insert into public.hero_mount_pick (user_id, slot, mount) values (v_uid, p_slot, p_mount)\n  on conflict (user_id, slot) do update set mount = excluded.mount, picked_at = now();', repl: '', want: /^MT-(BUY|SEEN) / },
  { name: 'a short purse keeps the mount', fn: VERB, find: CLAIM_BACK, repl: CLAIM_BACK.split('\n')[1], want: /^MT-GOLD / },
  { name: 'a short purse keeps the key', fn: VERB, find: '    delete from public.player_intents where user_id = v_uid and intent_id = p_idem;\n', repl: '', want: /^MT-GOLD / },
  { name: 'the key is not read again under the lock', fn: VERB, find: "(2027-04-19-key-under-lock.sql).\n  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);", repl: '\n  v_r := null;', want: /^MT-REPLAY / },
  { name: 'the section shows every account\'s mounts', fn: VIEW, find: ' where a.user_id = p_user)', repl: ')', want: /^MT-ACCOUNT / },
  { name: 'the same choice again bumps the version', fn: PICK, find: '  if v_cur is distinct from p_mount then', repl: '  if true then', want: /^MT-PICK / },
  { name: 'the pick does not ask what is owned', fn: PICK, find: '  if p_mount is not null and not exists (select 1 from public.account_mounts a where a.user_id = v_uid and a.mount = p_mount) then', repl: '  if false then', want: /^MT-PICK / },
];

async function main() {
  const { db } = await bootReplay();
  if (process.argv.includes('--mutate')) {
    let escaped = 0;
    for (const m of MUTANTS) {
      const def = await one(db, 'select pg_get_functiondef($1::regprocedure)', [m.fn]), body = def.replace(/\r/g, '');
      if (body.split(m.find).length !== 2) { console.log('  HARNESS ' + m.name + ': no single anchor in ' + m.fn); process.exitCode = 2; return; }
      await db.exec(body.replace(m.find, () => m.repl));
      const got = await run(db), hit = got.find((x) => m.want.test(x));
      await db.exec(def);
      if (!hit) escaped++;
      console.log('  ' + (hit ? 'caught ' : 'ESCAPED') + ' ' + m.name + ': ' + (hit || got[0] || 'every check held').slice(0, 170));
    }
    const left = await run(db);
    if (left.length) { console.log('  HARNESS the bodies were not put back: ' + left[0]); process.exitCode = 2; return; }
    console.log(`mounts-buy --mutate: ${MUTANTS.length - escaped}/${MUTANTS.length} caught`);
    process.exitCode = escaped ? 1 : 0;
    return;
  }
  const problems = await run(db);
  for (const p of problems) console.log('FAIL  ' + p);
  console.log(problems.length ? `mounts-buy: ${problems.length} FAILED` : `mounts-buy: green (${Object.keys(ARMS).length} arms)`);
  process.exitCode = problems.length ? 1 : 0;
}

if (isMain(import.meta.url)) main().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(2); });
