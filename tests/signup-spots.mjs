#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/signup-spots.mjs — THE SPOTS FOR NEW PLAYERS, AND HOW FAR EACH NEWCOMER GOT, ON THE REPLAYED CHAIN (3070, 3071; Tyler 2026-12-25).
//
//   node tests/signup-spots.mjs            the guard
//   node tests/signup-spots.mjs --mutate   the proof: each defect planted in a live body turns an arm red
//
// mutant-anchors: none — every mutant is planted in a live function body of the booted replay
// ci-step: db-replay-16 | Sign-up spots - so many new accounts and no more, sign-in untouched, and the newcomers' report names nobody (3070, 3071)
// ci-run: node tests/signup-spots.mjs
// ci-run: node tools/mutant-gate.mjs node tests/signup-spots.mjs --mutate
//
// THE FIXTURE: the replay's auth.users has neither created_at nor email_confirmed_at (the auth server's own columns), so the test adds them.
//   SP-BEFORE   accounts made before counting starts use no spot, and nobody is refused until it starts
//   SP-LAST     with one spot left one person gets in and the next is refused, by the hook and by the trigger, and no account is left behind
//   SP-HOLD     an email not confirmed holds its spot for an hour and frees it after; confirming late still works with every spot gone
//   SP-RAISE    raising the number lets the next one in at once; no limit lets everybody in; 0 closes sign-ups
//   SP-OLD      a sign-in, a reset or a changed address of an account there already is never asked (they only UPDATE auth.users)
//   SP-MAKER    a Game Master's own spare address uses no spot and is not in the report
//   SP-CODE     an invite code does not go around the limit
//   SP-SAME     the hook's refusal says nothing about the address
//   SP-HELD     at most ten unconfirmed emails hold a spot at once
//   SP-ONE      one person's addresses use one spot
//   SP-STEPS    the report puts each newcomer at the furthest step, once, with no id, name or address in it
//   SP-GONE     only somebody quiet for a day is counted as stopped, a fresh sign-up never
//   SP-LOCK     the trigger takes no lock: a sign-up never waits for another
// CANNOT PROVE: two sign-ups at the same instant (the replay is one connection); the count can then end a little over the number, by design.
// Exit: 0 green · 1 a red arm or an escaped mutant · 2 a harness problem.
// ════════════════════════════════════════════════════════════════════════
import { isMain } from './_is-main.mjs';
import { bootReplay } from './schema-replay.mjs';

const one = async (db, sql, params) => { const r = (await db.query(sql, params)).rows[0]; return r ? Object.values(r)[0] : undefined; };
const U = (n) => '000000c0-0000-4000-a000-00003070' + String(n).padStart(4, '0');
const mail = (n) => 'p' + n + '@example.org';
const FULL = /^All spots for new players are taken/;
const GATE = 'public.hr_signup_gate(jsonb)', TRIG = 'public.hr_beta_gate_on_auth_user()', COUNT = 'public.hr_signup_spots()', STEPS = 'public.hr_newcomer_steps(timestamptz)';

async function boot() {
  const { db } = await bootReplay();
  await db.exec(`alter table auth.users add column if not exists created_at timestamptz, add column if not exists email_confirmed_at timestamptz,
    add column if not exists raw_user_meta_data jsonb, add column if not exists raw_app_meta_data jsonb;`);
  return db;
}

async function run(db, plant) {
  const bad = [], ok = (c, m) => { if (!c) bad.push(m); };
  await db.exec('begin');
  try {
    if (plant) {
      const def = (await one(db, `select pg_get_functiondef('${plant.fn}'::regprocedure)`)).replace(/\r/g, '');
      if (def.split(plant.was).length !== 2) throw new Error('HARNESS: ' + plant.id + ' does not find its line once');
      await db.exec(def.replace(plant.was, () => plant.now));
    }
    await db.exec(`select set_config('hearthrise.invite_gate_force', 'yes', true); update public.hr_settings set value = 'off' where key = 'beta_gate';
      insert into public.beta_invites (code, note) values ('ZZSPOTS-000', 'probe');`);
    const from = (iso) => db.query("update public.hr_settings set value = $1 where key = 'signup_spots_from'", [iso]);
    const hour = (h) => new Date(Date.now() + h * 3600e3).toISOString().slice(0, 19) + 'Z';
    const hook = async (n, o = {}) => (await one(db, 'select public.hr_signup_gate($1::jsonb)', [JSON.stringify({ metadata: { ip_address: '198.51.100.' + n },
      user: { email: mail(n), user_metadata: o.code ? { invite_code: o.code } : {} } })])).error || null;
    const join = async (n, o = {}) => {   // what the auth server does once the hook let it: one row
      await db.exec('savepoint j');
      try { await db.query('insert into auth.users (id, email, created_at, email_confirmed_at, raw_user_meta_data) values ($1, $2, $3, $4, $5)', [U(n), mail(n), o.at || new Date().toISOString(), o.confirmed || null, o.code ? { invite_code: o.code } : {}]); await db.exec('release savepoint j'); return ''; }
      catch (e) { await db.exec('rollback to savepoint j'); return String(e.message); }
    };
    const set = (n) => one(db, 'select public.hr_signup_spots_set($1)', [n]);
    const there = (n) => one(db, 'select count(*)::int from auth.users where id = $1', [U(n)]);
    const day = new Date().toISOString();

    await from(hour(24)); await set(0);
    ok(!(await hook(1)) && !(await join(1, { confirmed: day })), 'SP-BEFORE: refused before counting starts');
    await db.query("update auth.users set created_at = now() - interval '2 days' where id = $1", [U(1)]);
    await from(hour(-24));
    let s = await set(2);
    ok(s.confirmed === 0 && s.held === 0 && s.left === 2, 'SP-BEFORE: an earlier account uses a spot: ' + JSON.stringify(s));

    ok(!(await hook(2)) && !(await join(2, { confirmed: day })), 'SP-LAST: the first of two spots is refused');
    ok(!(await hook(3)) && !(await join(3)), 'SP-LAST: the last spot is refused');
    let h = await hook(4), t = await join(4);
    ok(h && h.http_code === 403 && FULL.test(h.message), 'SP-LAST: the hook lets one more in: ' + JSON.stringify(h));
    ok(FULL.test(t) && (await there(4)) === 0, 'SP-LAST: the trigger lets one more in: ' + t);
    ok((await one(db, "select count(*)::int from public.beta_signup_log where outcome = 'refused_spots_full'")) === 1, 'SP-LAST: a refusal is not in the sign-up log once');

    s = await one(db, 'select public.hr_signup_spots()');
    ok(s.held === 1 && s.left === 0, 'SP-HOLD: an email just sent holds no spot: ' + JSON.stringify(s));
    h = await hook(5, { code: 'ZZSPOTS-000' });
    ok(h && FULL.test(h.message) && FULL.test(await join(5, { code: 'ZZSPOTS-000' })), 'SP-CODE: an invite code goes around the limit');
    ok(JSON.stringify(await hook(2)) === JSON.stringify(await hook(6)), 'SP-SAME: the refusal differs by address');
    await db.query("update auth.users set created_at = now() - interval '61 minutes' where id = $1", [U(3)]);
    ok(!(await hook(4)) && !(await join(4, { confirmed: day })), 'SP-HOLD: a spot is still held after its hour');
    await db.query('update auth.users set email_confirmed_at = now() where id = $1', [U(3)]);
    s = await one(db, 'select public.hr_signup_spots()');
    ok(s.confirmed === 3 && s.left === -1, 'SP-HOLD: a late confirmation is not counted: ' + JSON.stringify(s));
    await db.query('update auth.users set email = $2, raw_user_meta_data = $3 where id = $1', [U(1), 'other@example.org', { language: 'pl-PL' }]);
    ok((await one(db, 'select email from auth.users where id = $1', [U(1)])) === 'other@example.org', 'SP-OLD: an account there already is asked for a spot');

    const gm = async (n, address) => { await db.query('insert into auth.users (id, email, created_at, email_confirmed_at) values ($1, $2, $3, $3)', [U(n), address, new Date(Date.now() - 48 * 3600e3).toISOString()]); };
    await db.exec("select set_config('hearthrise.invite_gate_force', '', true)");   // the owner's own hand, not a sign-up
    await gm(90, 'maker+gm@example.org'); await db.query('insert into public.hr_gm_accounts (user_id, note) values ($1, $2)', [U(90), 'probe']);
    await db.query('insert into auth.users (id, email, created_at, email_confirmed_at) values ($1, $2, now(), now())', [U(91), 'maker+spare@example.org']);
    await db.exec("select set_config('hearthrise.invite_gate_force', 'yes', true)");
    ok((await one(db, 'select public.hr_signup_spots()')).confirmed === 3, 'SP-MAKER: a spare address of the maker uses a spot');

    await db.exec("savepoint more; select set_config('hearthrise.invite_gate_force', '', true)");
    await db.query('insert into auth.users (id, email, created_at, email_confirmed_at) values ($1, $2, now(), now()), ($3, $4, now(), now())', [U(20), 'p2+a@example.org', U(21), 'P2+b@example.org']);
    ok((await one(db, 'select public.hr_signup_spots()')).confirmed === 3, 'SP-ONE: a second address of one person uses a spot');
    for (let i = 30; i < 45; i++) await db.query('insert into auth.users (id, email, created_at) values ($1, $2, now())', [U(i), mail(i)]);
    s = await set(40);
    ok(s.held === 15 && s.left === 27, 'SP-HELD: fifteen unconfirmed emails hold ' + JSON.stringify(s));
    await db.exec('rollback to savepoint more');

    await set(4);
    ok(!(await hook(7)) && !(await join(7)), 'SP-RAISE: a raised number lets nobody in');
    ok(FULL.test(await join(8)), 'SP-RAISE: a raised number is no limit');
    await set(null);
    ok(!(await hook(8)) && !(await join(8)), 'SP-RAISE: no limit still refuses');
    await set(0);
    ok(!!(await hook(9)), 'SP-RAISE: 0 lets one in');
    const src = await one(db, `select prosrc from pg_proc where oid = '${TRIG}'::regprocedure`);
    ok(src.includes('public.hr_signup_spots() ->>') && !/pg_advisory|for update|lock table/i.test(src), 'SP-LOCK: the trigger makes sign-ups wait for each other');

    const steps = async () => (await db.query('select * from public.hr_newcomer_steps()')).rows;
    await db.query('insert into public.profiles (id) select id from auth.users where id::text like $1 on conflict do nothing', ['000000c0-0000-4000-a000-00003070%']);
    await db.query("update public.profiles p set created_at = u.created_at from auth.users u where u.id = p.id and u.id::text like '000000c0-0000-4000-a000-00003070%'");
    let r = await steps();
    ok(r.length === 5 && r.every((x) => Number(x.step) === (x.reached === 'Confirmed the email' ? 2 : 1)) && r.filter((x) => x.step === 2).length === 3, 'SP-STEPS: ' + JSON.stringify(r.map((x) => [x.step, x.reached])));
    const uid = U(2);
    await db.query('insert into public.hr_access_allowlist (user_id, note) values ($1, $2) on conflict do nothing', [uid, 'probe']);
    await db.query("select set_config('request.jwt.claim.sub', $1::text, true), set_config('request.jwt.claims', json_build_object('sub', $1::text, 'role', 'authenticated')::text, true)", [uid]);
    const made = await one(db, 'select public.hr_create_character(0)');
    if (!made.ok) throw new Error('HARNESS: hr_create_character answered ' + made.error);
    await db.query('insert into public.hunt_bests (user_id, slot, hunt_id, mode, xp_h, xp_session, balance_h, balance_session) values ($1, 0, $2, $3, 1, $1, 1, $1)', [uid, 'millrace_sewer', 'party']).catch(async (e) => { throw new Error('HARNESS: hunt_bests ' + e.message); });
    await db.query("insert into public.player_ledger (user_id, slot, kind, intent, gold, gold_in, xp_in, qty_in, gems_in) values ($1, 0, 'trade', $2, 0, 0, 0, 0, 0)", [uid, 'market_list:cooked_shrimp:5:for:' + U(4)]);
    r = await steps();
    ok(r.some((x) => x.last_did === 'market_list:cooked_shrimp:5'), 'SP-STEPS: the last press reads ' + JSON.stringify(r.map((x) => x.last_did)));
    ok(r.some((x) => x.step === 7 && x.reached === 'Hunted in The Sewer'), 'SP-STEPS: a hero who hunted in The Sewer reads ' + JSON.stringify(r.map((x) => x.step)));
    ok(!/[0-9a-f]{8}-[0-9a-f]{4}|@/.test(JSON.stringify(r)), 'SP-STEPS: the report names somebody');
    const f = (await db.query('select * from public.hr_newcomer_funnel()')).rows.map((x) => Number(x.people)).join(' ');
    ok(f === '5 3 1 1 1 1 1 0', 'SP-STEPS: the counts read ' + f);
    const gone = async () => (await db.query('select * from public.hr_newcomer_funnel()')).rows.map((x) => Number(x.stopped_here)).join(' ');
    ok((await gone()) === '0 0 0 0 0 0 0 0', 'SP-GONE: somebody who signed up today counts as stopped: ' + await gone());
    await from(hour(-72));
    ok((await gone()) === '0 1 0 0 0 0 0 0', 'SP-GONE: somebody quiet for two days does not count as stopped: ' + await gone());
  } finally { await db.exec('rollback'); }
  return bad;
}

const MUTANTS = [
  { id: 'hook-off', fn: GATE, was: "->> 'left')::int <= 0 then", now: "->> 'left')::int < 0 then" },
  { id: 'trigger-off', fn: TRIG, was: "->> 'left')::int < 0 then", now: "->> 'left')::int < -1 then" },
  { id: 'trigger-refuses-the-last', fn: TRIG, was: "->> 'left')::int < 0 then", now: "->> 'left')::int <= 0 then" },
  { id: 'no-hold', fn: COUNT, was: "interval '1 hour'", now: "interval '-1 day'" },
  { id: 'held-for-good', fn: COUNT, was: "interval '1 hour'", now: "interval '1 year'" },
  { id: 'counts-everybody', fn: COUNT, was: "where (x.u ->> 'created_at')::timestamptz >= v_from", now: 'where true' },
  { id: 'maker-counts', fn: COUNT, was: 'public.hr_ban_mark(m.email) =', now: "'\\x00'::bytea =" },
  { id: 'refuses-before-it-starts', fn: COUNT, was: 'case when now() >= v_from then', now: 'case when true then' },
  { id: 'report-names', fn: STEPS, was: 'f.lv, f.tip, f.did,', now: 'f.lv, f.id::text, f.did,' },
  { id: 'holds-everything', fn: COUNT, was: 'least(v_held, 10)', now: 'v_held' },
  { id: 'every-address-a-spot', fn: COUNT, was: "coalesce(encode(public.hr_ban_mark(x.u ->> 'email'), 'hex'), x.u ->> 'id')", now: "x.u ->> 'id'" },
  { id: 'locks-again', fn: TRIG, was: "if (public.hr_signup_spots() ->> 'left')::int < 0", now: "perform pg_advisory_xact_lock(1); if (public.hr_signup_spots() ->> 'left')::int < 0" },
  { id: 'press-names', fn: STEPS, was: "'', 'gi')", now: "'\\&', 'gi')" },
  { id: 'fresh-is-gone', fn: STEPS, was: 'coalesce(f.seen, f.at)', now: 'f.seen' },
  { id: 'step-lost', fn: STEPS, was: 'when f.sewer then 7 ', now: '' },
];

async function main() {
  const db = await boot();
  if (process.argv.includes('--mutate')) {
    let escaped = 0;
    for (const m of MUTANTS) {
      let bad; try { bad = await run(db, m); } catch (e) { if (/^HARNESS/.test(e.message)) throw e; bad = [e.message]; }
      if (!bad.length) escaped++;
      console.log((bad.length ? 'caught  ' : 'ESCAPED ') + m.id + (bad.length ? ': ' + bad[0].slice(0, 110) : ''));
    }
    process.exit(escaped ? 1 : 0);
  }
  const bad = await run(db);
  for (const b of bad) console.error('✗ ' + b);
  if (!bad.length) console.log('sign-up spots: before the day, the last spot, the hold, raising, one person, codes, sign-in and the report: all green');
  process.exit(bad.length ? 1 : 0);
}
if (isMain(import.meta.url)) main().catch((e) => { console.error(e.stack || e.message); process.exit(2); });
