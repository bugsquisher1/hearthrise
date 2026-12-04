#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/bug-triage.mjs
//
// MUTATION PROOF for supabase/migrations/2026-08-17-bug-triage.sql, on real
// PostgreSQL in WASM (PGlite, in-process, no Docker, production untouched),
// plus the relay's writer-of-record check. (The client's src/bug-report.js and its
// delivery-order guard retired with the old client on 2026-10-17.)
//
// THE THREE CLAIMS UNDER TEST
//
//   1. THE FLOOD GAP IS REAL AND IS CLOSED. bug_report_submit holds a 6/hour +
//      20/day cap, but the direct-PostgREST FALLBACK insert never crosses that
//      RPC — it is admitted by the "bugs anyone submits" policy, whose only
//      condition is `auth.uid() = user_id`. BEFORE, this file drives 45 direct
//      inserts from one account and every one lands. If that flood does not
//      REPRODUCE, the run fails as a harness problem: a guard never shown the
//      door it closes is decoration.
//
//   2. TRIAGE STATE IS SERVER-OWNED. `resolved` is DERIVED from `status` and can
//      never disagree with it; `triaged_at` is the server clock and a caller
//      cannot backdate it; the status vocabulary is closed; and there is still
//      no client UPDATE path, so a reporter cannot mark their own bug fixed.
//
//   3. THE CLIENT DOES NOT DOUBLE-FILE. The relay ALREADY writes the row (via
//      bug_report_submit) before forwarding to Discord, so a second "also insert
//      to the table" would file every report TWICE and defeat the idempotency
//      key. submit() must call sendSupabase only as a FALLBACK — never
//      unconditionally, never in a Promise.all fan-out beside sendRelay.
//
//   4. THE DIRECT INSERT IS GONE AT THE CHAIN END (pre-EA Security review part D,
//      D-1, 2026-12-04). Claim 1's backstop counts created_at, a column that
//      insert wrote, so a backdated row (two days back, pre-marked fixed, 200 KB)
//      was never counted: 200 of 200 landed past it. On the REPLAYED chain an
//      admitted player's direct insert, backdated or not, is refused by the grant
//      (1032-approved-cuts.sql §5b), and bug_report_submit still files the report.
//      --mutate plants the old grant and policy back and requires RED.
//
// Every mutation is applied to the migration's REAL BYTES; a lift whose anchor
// stops matching ABORTS rather than silently stubbing.
//
//   node tests/bug-triage.mjs [--mutate]
// Exit: 0 clean · 1 assertion failed · 2 harness problem.
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job db-replay-12, step "Bug triage, feast catalogue drift, native dialogs — mutation proofs"):
//  BATCH 4 PROOF ARMS (2026-11-13, lane/a-audit-guards): plain runs in run-smoke.mjs. bug-triage --mutate 12 s
//  (plants into the tree; mutation-safety restores), clan-feast-catalogue-drift --selftest 4 s, native-dialog --mutate < 1 s.
// ════════════════════════════════════════════════════════════════════════

import { readFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMain } from './_is-main.mjs';

const ROOT = normalize(join(fileURLToPath(new URL('.', import.meta.url)), '..'));
const MIG = (f) => join(ROOT, 'supabase', 'migrations', f);
const LF = (s) => s.replace(/\r\n/g, '\n');

let problems = [];
let quiet = false;
const pass = (m) => { if (!quiet) process.stdout.write(`  ok    ${m}\n`); };
const fail = (m) => { problems.push(m); if (!quiet) process.stderr.write(`  FAIL  ${m}\n`); };
let harnessErr = null;
const harness = (m) => { harnessErr = m; throw new Error(`HARNESS: ${m}`); };

const UID_A = '00000000-0000-4000-a000-00000000000a';
const UID_B = '00000000-0000-4000-a000-00000000000b';

let PGlite;
try { ({ PGlite } = await import('@electric-sql/pglite')); }
catch { process.stderr.write('HARNESS: @electric-sql/pglite is not installed\n'); process.exit(2); }

const drBase  = LF(await readFile(MIG('2026-08-10-dr-bug-reports-base.sql'), 'utf8'));
const relay   = LF(await readFile(MIG('2026-08-11-bug-report-relay.sql'),    'utf8'));
const triage  = LF(await readFile(MIG('2026-08-17-bug-triage.sql'),          'utf8'));
const triageTool = LF(await readFile(join(ROOT, 'tools', 'triage-bugs.mjs'), 'utf8'));

// ── fixture: the platform floor + the two files that own bug_reports today ──
async function buildDb() {
  const d = await PGlite.create();
  await d.exec(`
    do $$ begin
      if not exists (select 1 from pg_roles where rolname='anon')          then create role anon nologin; end if;
      if not exists (select 1 from pg_roles where rolname='authenticated') then create role authenticated nologin; end if;
      if not exists (select 1 from pg_roles where rolname='service_role')  then create role service_role nologin bypassrls; end if;
      execute 'grant usage on schema public to anon, authenticated, service_role';
    end $$;
    create schema if not exists auth;
    create table auth.users (id uuid primary key);
    create or replace function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    insert into auth.users (id) values ('${UID_A}'), ('${UID_B}');
    -- profiles is the name authority bug_report_submit READS. Real one is made
    -- by schema.sql; only the shape the RPC touches is needed here.
    create table public.profiles (id uuid primary key, display_name text);
    insert into public.profiles values ('${UID_A}','Reporter A'), ('${UID_B}','Reporter B');
  `);
  await d.exec(drBase);
  await d.exec(relay);
  // The platform's default table grants — RLS is what decides, per the DR file's
  // note that these are platform-owned and deliberately not in a migration.
  await d.exec(`
    grant select, insert, update, delete on public.bug_reports to authenticated;
    grant usage, select on sequence public.bug_reports_id_seq to authenticated;`);
  return d;
}

async function asUser(d, uid) {
  await d.exec(`reset role; select set_config('request.jwt.claim.sub', '${uid}', false); set role authenticated;`);
}
async function asOperator(d) {
  await d.exec(`reset role; select set_config('request.jwt.claim.sub', '', false);`);
}
async function attempt(d, sql) {
  try { const r = await d.exec(sql); return { ok: true, r }; }
  catch (e) {
    return {
      ok: false,
      code: e.code || (e.cause && e.cause.code) || String(e.message).match(/\b([0-9A-Z]{5})\b/)?.[1],
      message: String(e.message),
    };
  }
}
const one = async (d, sql) => (await d.query(sql)).rows[0];

// The EXACT payload shape src/bug-report.js sendSupabase() puts on the wire.
const directInsert = (uid, n) => `
  insert into public.bug_reports (user_id, build_version, summary, description, state, errors)
  values ('${uid}', 'v0.9.2-beta (b363)', 'flood ${n}', 'desc',
          '{"activeTab":"combat","viewport":"1920x1080","metrics":{"dpr":2}}'::jsonb,
          '[{"level":"error","msg":"boom"}]'::jsonb)`;

async function run() {
  const db = await buildDb();
  pass('fixture up: dr-bug-reports-base + bug-report-relay, RLS on, authenticated granted');

  // ── BEFORE: the flood must reproduce, or this guard proves nothing ────────
  if (!quiet) process.stdout.write('── BEFORE (relay posture): the unrated fallback path\n');
  await asUser(db, UID_A);
  {
    const first = await attempt(db, directInsert(UID_A, 0));
    if (!first.ok) harness(`the direct-insert fallback did not reproduce (${first.code} ${first.message})`);

    for (let i = 1; i < 45; i++) {
      const r = await attempt(db, directInsert(UID_A, i));
      if (!r.ok) harness(`the flood stopped early at ${i} (${r.code}) — cannot prove the gap`);
    }
    const n = Number((await one(db, `select count(*) c from public.bug_reports where user_id='${UID_A}'`)).c);
    if (n !== 45) harness(`expected 45 flooded rows, found ${n}`);
    pass(`THE GAP: 45 direct inserts from one account all land — the RPC's 20/day never sees this path`);

    // control: the forged author IS already refused, so the gap is rate, not identity
    const forged = await attempt(db, directInsert(UID_B, 99));
    if (forged.ok) fail('CONTROL: a forged user_id was accepted — the INSERT policy is not pinning the author');
    else pass(`CONTROL: a forged user_id is already refused (${forged.code}) — the open door is RATE, not identity`);
  }

  // ── APPLY ────────────────────────────────────────────────────────────────
  if (!quiet) process.stdout.write('── APPLY 2026-08-17-bug-triage.sql\n');
  await asOperator(db);
  {
    const r = await attempt(db, triage);
    if (!r.ok) { fail(`the triage migration REFUSED TO APPLY: ${r.code || ''} ${r.message}`); return; }
    pass('triage migration applied, its own §4 self-verification passed');
  }

  // ── AFTER (1): the backstop ──────────────────────────────────────────────
  if (!quiet) process.stdout.write('── AFTER: the per-user backstop\n');
  await asUser(db, UID_A);
  {
    // 45 rows already exist for A, which is past the 40/day backstop.
    const over = await attempt(db, directInsert(UID_A, 100));
    if (over.ok) fail('the 46th direct insert still landed — the backstop is not on the insert path');
    else pass(`a flooding account is now refused by the backstop (${over.code})`);

    // CONTROL: the cap is PER USER, not global. A global cap would let one
    // abuser silence every other player's reports — a worse bug than the flood.
    await asUser(db, UID_B);
    const other = await attempt(db, directInsert(UID_B, 0));
    if (!other.ok) fail(`CONTROL: a different account was refused (${other.code}) — the cap is global, not per-user`);
    else pass('CONTROL: a different account still reports fine — the cap is per-user');

    // CONTROL: operator work carries no JWT and must not be throttled.
    await asOperator(db);
    const op = await attempt(db, `insert into public.bug_reports (user_id, summary, source)
                                  values ('${UID_A}', 'operator import', 'import')`);
    if (!op.ok) fail(`CONTROL: an operator insert was throttled (${op.code}) — backfills would fail`);
    else pass('CONTROL: operator/service-role inserts are exempt (no auth.uid())');
  }

  // ── AFTER (2): triage state is server-owned ──────────────────────────────
  if (!quiet) process.stdout.write('── AFTER: triage state\n');
  await asOperator(db);
  {
    const row = await one(db, `select status, resolved, triaged_at, state->>'activeTab' tab,
                                      jsonb_array_length(errors) errs
                                 from public.bug_reports where summary='flood 0'`);
    if (row.status !== 'new') fail(`a fresh report's status is ${row.status}, expected 'new'`);
    else if (row.resolved !== false) fail('a fresh report is already resolved');
    else if (row.triaged_at !== null) fail('a fresh report already has a triaged_at');
    else if (row.tab !== 'combat' || Number(row.errs) !== 1) fail('the client payload did not round-trip through state/errors jsonb');
    else pass("ROUND-TRIP: the client's real payload lands as status='new', resolved=false, triaged_at=null, state+errors intact");

    // resolved is DERIVED — set status only, and the legacy bit must follow.
    await db.exec(`update public.bug_reports set status='fixed', triage_note='fixed in b364' where summary='flood 0'`);
    const fixed = await one(db, `select status, resolved, triaged_at, triage_note from public.bug_reports where summary='flood 0'`);
    if (fixed.resolved !== true) fail("status='fixed' did not derive resolved=true — the two fields can disagree");
    else if (!fixed.triaged_at) fail('triaged_at was not stamped on the status change');
    else if (fixed.triage_note !== 'fixed in b364') fail('triage_note did not persist');
    else pass("status='fixed' derives resolved=true, stamps triaged_at, and keeps the note");

    // ...and back, so the derivation is not a one-way latch.
    await db.exec(`update public.bug_reports set status='new' where summary='flood 0'`);
    const back = await one(db, `select resolved, triaged_at from public.bug_reports where summary='flood 0'`);
    if (back.resolved !== false || back.triaged_at !== null) fail('reopening a report left resolved/triaged_at stale — the derivation is one-way');
    else pass('reopening derives resolved=false and clears triaged_at — the mirror tracks both directions');

    // A caller cannot backdate a triage.
    await db.exec(`update public.bug_reports set status='wontfix', triaged_at='1999-01-01' where summary='flood 1'`);
    const dated = await one(db, `select triaged_at, resolved from public.bug_reports where summary='flood 1'`);
    if (new Date(dated.triaged_at).getUTCFullYear() === 1999) fail('a caller backdated triaged_at — it is not the server clock');
    else if (dated.resolved !== true) fail("status='wontfix' did not derive resolved=true");
    else pass("a supplied triaged_at is overwritten with now(); 'wontfix' also resolves");

    // The vocabulary is closed.
    const bogus = await attempt(db, `update public.bug_reports set status='maybe' where summary='flood 2'`);
    if (bogus.ok) fail("status='maybe' was accepted — the status vocabulary is open to typos");
    else pass(`an unknown status is refused (${bogus.code}) — the vocabulary is closed`);
  }

  // ── AFTER (3): the client still cannot touch triage state ────────────────
  await asUser(db, UID_A);
  {
    const upd = await db.query(`update public.bug_reports set status='fixed' where user_id='${UID_A}' returning id`);
    if (upd.rows.length > 0) fail('a reporter updated their own report — triage state is client-writable');
    else pass('a reporter cannot mark their own bug fixed — no client UPDATE policy (0 rows)');

    const del = await db.query(`delete from public.bug_reports where user_id='${UID_A}' returning id`);
    if (del.rows.length > 0) fail('a reporter deleted their own report — reports are not append-only');
    else pass('a reporter cannot delete a report — still append-only');
  }

  // The RPC arity is untouched: no overload, so PostgREST resolution is stable.
  await asOperator(db);
  {
    const n = Number((await one(db, `select count(*) c from pg_proc p join pg_namespace ns on ns.oid=p.pronamespace
                                      where ns.nspname='public' and p.proname='bug_report_submit'`)).c);
    if (n !== 1) fail(`bug_report_submit now has ${n} overloads — PostgREST resolution is ambiguous`);
    else pass('bug_report_submit is still exactly ONE function — no accidental overload');
  }

  await db.close();
}

// ── 4. THE TABLE'S OTHER DOOR IS SHUT, ON THE REPLAYED CHAIN (pre-EA Security review part D, D-1 High, 2026-12-04) ──
// The reviewer's exploit (.claude/coordination/security-review-2026-12-04/part-d.md, probe BR): an admitted player's own PostgREST insert
// with created_at two days back, status 'fixed', resolved true and a 200 KB description. The 40-a-day backstop counts created_at, a
// column that insert wrote, so after it refused row 41, 200 of 200 backdated rows landed, every one hidden from triage, and the disk is
// the one shared database's. Since 1032-approved-cuts.sql §5b the table takes NO client write: the run above reproduces the old
// posture on its own three files; this arm reads the CHAIN END, where every direct insert, backdated or not, is refused by the grant
// (42501 permission denied, never a row policy's refusal), while the relay's bug_report_submit still files the report.
const D1_UID = '000000c0-0000-4000-a000-00005ec0d001';
/* --mutate: the door as it stood (1003 kept it, 2026-08-11's policy admitted it) must turn this arm red */
const D1_PLANT = 'grant insert on public.bug_reports to authenticated;\n'
  + 'grant usage, select on sequence public.bug_reports_id_seq to authenticated;\n'
  + 'create policy "bugs anyone submits" on public.bug_reports for insert to authenticated with check (auth.uid() = user_id)';
async function chainEndGuard(plant = null) {
  let bootReplay;
  try { ({ bootReplay } = await import('./schema-replay.mjs')); }
  catch (e) { harness(`tests/schema-replay.mjs would not load: ${e?.message || e}`); }
  let db;
  try { ({ db } = await bootReplay()); }
  catch (e) { harness(`the chain would not replay: ${String(e?.message || e).slice(0, 300)}`); }
  const q = async (sql, args) => (await db.query(sql, args)).rows;
  if (!quiet) process.stdout.write('── the chain end: the direct insert (Security part D, D-1)\n');
  await db.exec('begin');
  try {
    if (plant) await db.exec(plant);
    await q('insert into auth.users (id) values ($1) on conflict do nothing', [D1_UID]);
    await q(`insert into public.profiles (id, display_name) values ($1, 'Probe Reporter') on conflict (id) do nothing`, [D1_UID]);
    await q(`insert into public.hr_access_allowlist (user_id, note) values ($1, 'bug-triage D-1') on conflict (user_id) do nothing`, [D1_UID]);
    await q(`select set_config('request.jwt.claim.sub', $1, true)`, [D1_UID]);
    await db.exec('set local role authenticated');
    const filed = (await q(`select public.bug_report_submit('probe report', 'what happened', 'v0', '{}'::jsonb, '[]'::jsonb, null) as r`))[0].r;
    if (!filed || filed.ok !== true || filed.status !== 'accepted') fail(`D-1 CONTROL: the relay's RPC no longer files a report: ${JSON.stringify(filed)}`);
    else pass('D-1 CONTROL: bug_report_submit, the relay\'s door, still files the report (accepted)');
    const tries = [
      ['backdated two days, pre-marked fixed, a 200 KB description',
        `insert into public.bug_reports (user_id, summary, description, created_at, status, resolved)
         values ($1, 'probe backdated', repeat('x', 200000), now() - interval '2 days', 'fixed', true)`],
      ['dated now', `insert into public.bug_reports (user_id, summary) values ($1, 'probe now')`],
    ];
    for (const [what, sql] of tries) {
      await db.exec('savepoint d1');
      let res;
      try { await q(sql, [D1_UID]); res = 'LANDED'; await db.exec('release savepoint d1'); }
      catch (e) {
        await db.exec('rollback to savepoint d1');
        /* the TABLE's grant, checked before any sequence, row policy or trigger: nothing of the row is read */
        res = /permission denied for table bug_reports/i.test(String(e?.message)) ? 'refused' : `refused by something else: ${String(e?.message).slice(0, 160)}`;
      }
      if (res !== 'refused') fail(`D-1: an admitted player's direct insert (${what}) ${res} — the backstop counts created_at, which that insert writes (part-d D-1)`);
      else pass(`D-1: a direct insert (${what}) is refused by the grant (permission denied)`);
    }
    await db.exec('reset role');
    const n = Number((await q('select count(*)::int as n from public.bug_reports where user_id = $1', [D1_UID]))[0].n);
    if (n !== 1) fail(`D-1: the account holds ${n} report row(s), want the relay's one`);
    else pass('D-1: the account holds exactly the one report the relay filed');
  } finally {
    await db.exec('rollback');
    await db.exec('reset role').catch(() => {});
  }
}

/* --mutate for arm 4: the old door planted back must turn it red */
async function chainMutate() {
  process.stdout.write('\n── MUTATION: the direct insert planted back must turn the chain-end arm red\n');
  const before = problems.length;
  const wasQuiet = quiet;
  quiet = true;
  try { await chainEndGuard(D1_PLANT); } finally { quiet = wasQuiet; }
  const caught = problems.length - before;
  problems.length = before;
  if (!caught) { process.stderr.write('  RED     direct-insert-regranted: SLIPPED — the grant and policy of 2026-08-11 back, and the arm stayed green\n'); return 1; }
  process.stdout.write(`  ok      direct-insert-regranted: caught (${caught}) — a backdated, pre-marked "fixed" row lands past the backstop\n`);
  return 0;
}

// ── The relay is the writer of record ──────────────────────────────────────
function relayWriterGuard() {
  // The relay is the writer of record; a comment is not a guarantee, so assert
  // the RPC the relay calls is the one that writes.
  if (!/insert\s+into\s+public\.bug_reports/i.test(relay)) {
    fail('bug_report_submit no longer inserts the row — the relay path would report to Discord and store nothing');
  } else pass('bug_report_submit is the writer of record on the relay path');
}

// ── The operator CLI's vocabulary must BE the schema's vocabulary ──────────
// tools/triage-bugs.mjs holds a STATUSES array and the migration holds a CHECK
// constraint: two copies of one list, with no other reason to agree. The tool
// re-verifies against the live constraint at write time, but that check only
// fires when someone runs `mark` against a reachable database — this one fires
// in the suite, offline, on every build.
function toolVocabularyGuard() {
  const m = triageTool.match(/const STATUSES = \[([^\]]*)\]/);
  if (!m) harness('could not lift STATUSES out of tools/triage-bugs.mjs — the anchor has moved');
  const tool = [...m[1].matchAll(/'([a-z]+)'/g)].map((x) => x[1]).sort();

  const c = triage.match(/check \(status in \(([^)]*)\)\)/);
  if (!c) harness('could not lift the status CHECK out of the migration — the anchor has moved');
  const schema = [...c[1].matchAll(/'([a-z]+)'/g)].map((x) => x[1]).sort();

  if (tool.join(',') !== schema.join(',')) {
    fail(`triage-bugs.mjs offers [${tool}] but bug_reports_status_chk allows [${schema}] — a status the tool believes in would be refused at write time`);
  } else pass(`the CLI and the CHECK constraint agree on the vocabulary [${schema}]`);

  // The CLI must not write the derived fields; doing so would let an operator
  // produce a row whose `resolved` bit contradicts its status.
  if (/set[^;]*\b(resolved|triaged_at)\s*=/.test(triageTool.replace(/^\s*\/\/.*$/gm, ''))) {
    fail('triage-bugs.mjs writes resolved/triaged_at directly — those are trigger-derived and would be overwritten or made inconsistent');
  } else pass('the CLI writes only status/triage_note — resolved and triaged_at stay server-derived');
}

// ── THE SERVER'S HALF OF THE QUEUE — hr_rejections in `list` (b370) ────────
// On 2026-08-17, 51 aggregated `unknown_skill` rejections at severity
// `incident` sat in hr_rejections all night and were read by nobody, because
// the triage loop only ever looked at bug_reports. A player-filed report needs
// a player to notice, care and type; the server already knew. tools/
// triage-bugs.mjs now reads both.
//
// ⚠ THE ASSERTION THAT MATTERS IS THE SHAPE OF THE THRESHOLD, and it is the
//   one a reviewer would wave through. hr_rejections keys on (user, slot, day,
//   code) with a counter, so that night's 51 was NOT one row of n=51 — it was
//   several rows of single digits across players and two dates. A threshold
//   applied per ROW (`where n >= 5`) looks correct, reads correctly in review,
//   and would have shown NOTHING. So the fixture below reproduces the real
//   distribution and R1 requires it to surface; MUTATIONS' `per-row-threshold`
//   plants the plausible-looking version and requires RED.
//
// The queries are imported from the tool itself — the real bytes — which is
// why that file grew a main guard: it used to dispatch its CLI at import time,
// so this test could not have existed.
let TOOL_BUST = 0;
const rejectionsDdl = (() => {
  const src = LF(readFileSync(MIG('2026-08-11-player-state.sql'), 'utf8'));
  const i = src.indexOf('create table if not exists public.hr_rejections (');
  if (i < 0) return null;
  const j = src.indexOf('\n);', i);
  return j < 0 ? null : src.slice(i, j + 3);
})();

async function rejectionQueueGuard() {
  if (!rejectionsDdl) harness('could not lift the hr_rejections DDL out of player-state.sql');
  /* Cache-busted so the tool mutants below load the MUTATED bytes. Safe here in
     a way it is not in tests/live-settlement.mjs: triage-bugs.mjs imports only
     node builtins, so there is no transitive module left resident to make a
     planted defect "slip". */
  const { incidentsQuery, formatIncidents, sanitiseIncidents } =
    await import(`../tools/triage-bugs.mjs?bust=${TOOL_BUST}`);

  const d = await PGlite.create();
  await d.exec(rejectionsDdl);
  const rows = [
    // THE NIGHT ITSELF: 51 across three characters and two days, no single row
    // anywhere near a per-row threshold of 10.
    [UID_A, 0, '2026-08-17', 'unknown_skill', 'incident', 'accrue', 9],
    [UID_A, 1, '2026-08-17', 'unknown_skill', 'incident', 'accrue', 8],
    [UID_B, 0, '2026-08-17', 'unknown_skill', 'incident', 'accrue', 9],
    [UID_A, 0, '2026-08-18', 'unknown_skill', 'incident', 'accrue', 8],
    [UID_B, 0, '2026-08-18', 'unknown_skill', 'incident', 'equip',  9],
    [UID_B, 1, '2026-08-18', 'unknown_skill', 'incident', 'accrue', 8],
    // Ordinary contention, loud, and NOT an incident. Must never surface: an
    // alert that fires for normal play is an alert nobody reads.
    [UID_A, 0, '2026-08-18', 'version_conflict', 'normal', 'accrue', 4000],
    // A real incident code below the threshold — one misclick, not an outage.
    [UID_A, 0, '2026-08-18', 'wrong_slot', 'incident', 'equip', 2],
  ];
  for (const [u, s, day, code, sev, intent, n] of rows) {
    await d.query(
      `insert into public.hr_rejections (user_id, slot, day, code, severity, intent, n,
                                         first_at, last_at, last_detail)
       values ($1,$2,$3::date,$4,$5,$6,$7, now() - interval '2 days', now() - interval '1 hour',
               jsonb_build_object('skill_id','stonemason'))`,
      [u, s, day, code, sev, intent, n]);
  }
  // THE LEAK (Security S2): hr_apply records `forbidden_impersonation` with
  // jsonb_build_object('claimed_user', p_user, 'role', v_role) — a THIRD
  // PARTY's raw uuid — and last_detail is passed through to both output paths.
  await d.query(
    `insert into public.hr_rejections (user_id, slot, day, code, severity, intent, n,
                                       first_at, last_at, last_detail)
     values ($1, 0, '2026-08-18'::date, 'forbidden_impersonation', 'incident', 'apply', 40,
             now() - interval '2 days', now() - interval '1 hour',
             jsonb_build_object('claimed_user', $2::text, 'role', 'hr_engine',
                                'nested', jsonb_build_object('who', $2::text)))`,
    [UID_A, UID_B]);

  /* ...and the case that reaches the OTHER defence. The allowlist drops
     `claimed_user` before the uuid regex ever sees it, so on the fixture above
     alone the regex is dead code that reads as protection — measured: the
     `uuid-passthrough` mutant SLIPPED until this row existed. `seller_unavailable`
     is a real incident code and its natural detail is a market listing id,
     which IS a uuid sitting under an allowlisted key. That is the shape the
     regex is actually for. */
  await d.query(
    `insert into public.hr_rejections (user_id, slot, day, code, severity, intent, n,
                                       first_at, last_at, last_detail)
     values ($1, 0, '2026-08-18'::date, 'seller_unavailable', 'incident', 'market', 30,
             now() - interval '2 days', now() - interval '1 hour',
             jsonb_build_object('listing', $2::text, 'item_id', 'oak_log'))`,
    [UID_A, '11111111-2222-4333-8444-555555555555']);

  // ...and one that is old enough to be out of the window entirely.
  await d.query(
    `insert into public.hr_rejections (user_id, slot, day, code, severity, intent, n,
                                       first_at, last_at)
     values ($1, 7, '2026-01-01'::date, 'gold_clamp', 'incident', 'accrue', 900,
             now() - interval '200 days', now() - interval '120 days')`, [UID_A]);

  const run = async (opts) => (await d.query(incidentsQuery(opts))).rows;

  // R1 — the night surfaces at a threshold that no single row clears.
  const r1 = await run({ minN: 10, days: 7 });
  const skill = r1.find((r) => r.code === 'unknown_skill');
  if (!skill) {
    fail('R1: 51 unknown_skill rejections spread over 6 aggregate rows did NOT surface at --min-n 10 '
      + '— the threshold is being applied per ROW, which is exactly how the 2026-08-17 incident '
      + 'stayed invisible all night');
  } else if (Number(skill.total) !== 51) {
    fail(`R1: unknown_skill totalled ${skill.total}, expected 51 — the aggregate is not summing n`);
  } else pass('R1: 51 rejections across 6 rows, 3 characters and 2 days surface as one 51× line');

  // R2 — `normal` never surfaces, however loud.
  if (r1.some((r) => r.code === 'version_conflict')) {
    fail('R2: version_conflict (severity=normal, n=4000) surfaced as an incident — optimistic '
      + 'concurrency is ordinary play, and an alert that fires for it is an alert nobody reads');
  } else pass('R2: a 4000× severity=normal code does not surface');

  // R3 — a real incident code under the threshold stays quiet.
  if (r1.some((r) => r.code === 'wrong_slot')) {
    fail('R3: wrong_slot (n=2) surfaced at --min-n 10 — the threshold does nothing');
  } else pass('R3: an incident code below the threshold stays quiet');
  // ...and appears once the threshold is lowered, which is what proves R3 was
  // the threshold and not a filter that drops the row for some other reason.
  if (!(await run({ minN: 2, days: 7 })).some((r) => r.code === 'wrong_slot')) {
    fail('R3: wrong_slot does not surface even at --min-n 2 — it is being excluded for a reason '
      + 'that has nothing to do with the threshold, and R3 above passed for the wrong reason');
  } else pass('R3: ...and it surfaces at --min-n 2 — the threshold is what was filtering it');

  // R4 — the time window is real.
  if (r1.some((r) => r.code === 'gold_clamp')) {
    fail('R4: a 120-day-old gold_clamp surfaced in a 7-day window');
  } else pass('R4: a 120-day-old incident is outside the 7-day window');
  if (!(await run({ minN: 10, days: 365 })).some((r) => r.code === 'gold_clamp')) {
    fail('R4: gold_clamp does not surface even at --days 365 — the window is not what excluded it');
  } else pass('R4: ...and it surfaces at --days 365');

  // R5 — characters are counted by (user, slot), not by user.
  if (Number(skill?.characters) !== 4) {
    fail(`R5: unknown_skill reports ${skill?.characters} character(s), expected 4 — a player with `
      + 'two characters must count twice, because the refusal is per character');
  } else pass('R5: distinct characters are counted as (user_id, slot) pairs');

  // R6 — the rendering an operator actually reads says the number out loud.
  const text = formatIncidents(r1, { minN: 10, days: 7 }).join('\n');
  if (!text.includes('unknown_skill') || !text.includes('51')) {
    fail(`R6: the rendered incident block does not name the code and its count:\n${text}`);
  } else pass('R6: the rendered block names the code, the count and the character count');
  if (!formatIncidents([], {}).join('\n').includes('no severity=incident')) {
    fail('R6: an empty result renders nothing — an all-clear must be printed, or a silent tool and '
      + 'a healthy server look identical');
  } else pass('R6: an empty result renders an explicit all-clear');

  // ── R8 — NO PLAYER UUID REACHES EITHER OUTPUT PATH (Security S2) ────────
  // Both paths, in one assertion each, because a redaction applied to only the
  // human render while `--json` still carries the id is the version of this
  // fix that passes a skim. The CONTROL first: the raw row must actually
  // contain the uuid, or R8 is asserting the absence of something that was
  // never there.
  const rawImp = (await d.query(incidentsQuery({ minN: 10, days: 7 })))
    .rows.find((r) => r.code === 'forbidden_impersonation');
  if (!rawImp || !JSON.stringify(rawImp.last_detail).includes(UID_B)) {
    fail('R8 CONTROL: the raw query row does not carry the impersonation uuid — the fixture is not '
      + 'reproducing the leak, so R8 below would pass for the wrong reason');
  } else pass('R8 CONTROL: the raw query row does carry a third party\'s uuid — the leak is real');

  const rawAll = (await d.query(incidentsQuery({ minN: 10, days: 7 }))).rows;
  const rawSeller = rawAll.find((r) => r.code === 'seller_unavailable');
  if (!rawSeller || !JSON.stringify(rawSeller.last_detail).includes('11111111-2222')) {
    fail('R8 CONTROL: the raw seller_unavailable row does not carry a uuid under an ALLOWLISTED '
      + 'key — the uuid regex is untested and the `uuid-passthrough` mutant would slip');
  } else pass('R8 CONTROL: a uuid sits under an allowlisted key (listing) — the regex has work to do');

  const clean = sanitiseIncidents(rawAll);
  const jsonBlob = JSON.stringify(clean);
  if (new RegExp('[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}', 'i')
    .test(jsonBlob)) {
    fail(`R8: a uuid survives into the --json blob:\n${jsonBlob}`);
  } else pass('R8: no uuid survives sanitiseIncidents — the --json path is clean');
  if (jsonBlob.includes(UID_B) || jsonBlob.includes(UID_A)) {
    fail('R8: a known player uuid appears verbatim in the --json blob');
  } else pass('R8: neither fixture uuid appears verbatim in --json');

  const impText = formatIncidents(clean, { minN: 10, days: 7 }).join('\n');
  if (new RegExp('[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}', 'i')
    .test(impText)) {
    fail(`R8: a uuid survives into the rendered operator output:\n${impText}`);
  } else pass('R8: no uuid survives into the rendered operator output');
  // ...and the redaction must not be a blanket blackout: the code and the count
  // are the entire point of the line, and a fix that hides them would be
  // "secure" and useless.
  if (!impText.includes('forbidden_impersonation') || !impText.includes('40')) {
    fail(`R8: redaction removed the code or the count — the line is now useless:\n${impText}`);
  } else pass('R8: the code, the count and the safe keys survive redaction');
  // An UNLISTED key must be dropped even when its value looks harmless — the
  // allowlist is what protects against a detail key that does not exist yet.
  const future = sanitiseIncidents([{ last_detail: { email: 'a@b.c', skill_id: 'mining' } }]);
  if (JSON.stringify(future).includes('a@b.c')) {
    fail('R8: an unlisted detail key (email) passed through — the allowlist is not being applied, '
      + 'so the NEXT identifying field hr_apply records will leak');
  } else pass('R8: an unlisted detail key is dropped; a listed one survives');

  // R7 — `list` actually calls it. A query nobody invokes is a query that
  // proves nothing, and this is the exact failure the change exists to fix.
  const listBody = triageTool.slice(triageTool.indexOf('async function list()'),
    triageTool.indexOf('// ── one report, in full'));
  if (!/incidentsQuery\(/.test(listBody) || !/formatIncidents\(/.test(listBody)) {
    fail('R7: `list` does not call incidentsQuery/formatIncidents — the server half of the queue '
      + 'is unreachable from the command the triage loop actually runs');
  } else pass('R7: `list` reads hr_rejections and renders it');
  /* And it must redact BEFORE the --json branch. This is a source read rather
     than a behavioural one on purpose: formatIncidents re-sanitises
     defensively, so a `list` that forgot would still LOOK clean in the human
     render while `--json` leaked — the exact asymmetry R8 cannot see. */
  if (!/sanitiseIncidents\(/.test(listBody)) {
    fail('R7: `list` does not call sanitiseIncidents — its --json branch prints the raw rows, '
      + "including forbidden_impersonation's claimed_user uuid");
  } else pass('R7: `list` sanitises before either output branch');

  await d.close();
}

// ── MUTATION: the migration's self-verify must be a real commit gate ───────
const MUTATIONS = {
  'no-trigger': {
    find: `create trigger bug_reports_insert_guard_trg`,
    repl: `create trigger bug_reports_insert_guard_trg_DISABLED`,
    why: 'the backstop trigger is never attached to the table',
  },
  'open-vocab': {
    find: `check (status in ('new','triaged','fixed','wontfix'));`,
    repl: `check (status is not null);`,
    why: 'the status vocabulary is left open to typos',
  },
  'client-update': {
    find: `-- ── 4. Self-verification`,
    repl: `create policy "bugs own updatable" on public.bug_reports for update to authenticated using (auth.uid() = user_id);\n-- ── 4. Self-verification`,
    why: 'a client UPDATE policy makes triage state reporter-writable',
  },
};

async function mutate() {
  process.stdout.write('\n── MUTATION: each planted defect must be caught by the migration\'s own §4\n');
  let bad = 0;
  for (const [id, m] of Object.entries(MUTATIONS)) {
    if (!triage.includes(m.find)) { process.stderr.write(`  HARNESS  ${id}: anchor not found — fix the anchor\n`); bad++; continue; }
    const broken = triage.replace(m.find, m.repl);
    const d = await buildDb();
    await d.exec(`grant select, insert, update, delete on public.bug_reports to authenticated;
                  grant usage, select on sequence public.bug_reports_id_seq to authenticated;`);
    const r = await attempt(d, broken);
    if (r.ok) { process.stderr.write(`  RED     ${id}: APPLIED CLEAN — ${m.why}, and §4 did not notice\n`); bad++; }
    else process.stdout.write(`  ok      ${id}: refused (${r.code}) — ${m.why}\n`);
    await d.close();
  }
  return bad;
}

/* ── MUTATION: the incident read must be graded, not admired ───────────────
   Three defects, each the plausible-looking version of a line in
   incidentsQuery(). They edit the REAL tool file (restored and hash-verified
   by tests/mutation-safety.mjs, which exists because a sibling harness once
   left an item-duplication bug in the deployed engine after a timeout).

   ⚠⚠ DO NOT RUN `--mutate` CONCURRENTLY WITH THE SMOKE SUITE OR WITH ANOTHER
     MUTATION HARNESS. It edits tools/triage-bugs.mjs in place; anything reading
     that file meanwhile sees the mutated bytes, and two interleaved restores
     can leave mutation-safety.mjs hash-verifying a snapshot the other run is
     still holding. Serially, on an otherwise idle tree. */
const TOOL_MUTATIONS = {
  'per-row-threshold': {
    find: 'having sum(n) >=',
    repl: 'having max(n) >=',
    why: 'the threshold is applied per aggregate ROW, so the real 2026-08-17 distribution '
      + '(single digits across players and days) stays invisible',
  },
  'severity-ignored': {
    find: "where severity = 'incident'",
    repl: 'where true',
    why: 'ordinary version_conflict contention floods the incident view until nobody reads it',
  },
  'no-window': {
    find: "\n       and last_at > now() - interval '${d} days'",
    repl: '',
    why: 'a months-dead incident is reported as current',
  },
  'detail-passthrough': {
    find: '      if (!DETAIL_KEYS.has(k)) { out[k] = \'[redacted]\'; continue; }',
    repl: '',
    why: "the detail allowlist is dropped, so forbidden_impersonation's claimed_user uuid "
      + 'reaches the operator terminal and the --json blob (Security S2)',
  },
  'uuid-passthrough': {
    find: "  if (typeof v === 'string') return v.replace(UUIDISH, '[uuid redacted]');",
    repl: "  if (typeof v === 'string') return v;",
    why: 'a uuid inside an ALLOWLISTED key is printed verbatim',
  },
};

async function toolMutate() {
  process.stdout.write('\n── MUTATION: the hr_rejections incident read\n');
  const { writeFileSync } = await import('node:fs');
  const { snapshot, assertNoResidue, noteDirtyTree } =
    await import('./mutation-safety.mjs');
  const path = join(ROOT, 'tools', 'triage-bugs.mjs');
  assertNoResidue(Object.values(TOOL_MUTATIONS)
    .map((m) => ({ file: path, from: m.find, to: m.repl })));
  noteDirtyTree(['tools/triage-bugs.mjs'], { cwd: ROOT });
  const original = snapshot(path);
  let bad = 0;
  for (const [id, m] of Object.entries(TOOL_MUTATIONS)) {
    const hits = original.split(m.find).length - 1;
    if (hits !== 1) {
      process.stderr.write(`  HARNESS  ${id}: anchor matched ${hits} times, must match 1\n`);
      bad++; continue;
    }
    const before = problems.length;
    try {
      writeFileSync(path, original.replace(m.find, m.repl), 'utf8');
      TOOL_BUST++;
      await rejectionQueueGuard();
    } catch (e) {
      problems.push(`${id}: the mutated tool threw — ${e?.message || e}`);
    } finally {
      writeFileSync(path, original, 'utf8');
    }
    if (problems.length === before) {
      process.stderr.write(`  RED     ${id}: SLIPPED — ${m.why}\n`); bad++;
    } else {
      process.stdout.write(`  ok      ${id}: caught (${problems.length - before}) — ${m.why}\n`);
      problems.length = before; // the mutant's failures are not the build's
    }
  }
  TOOL_BUST++;
  return bad;
}

export async function bugTriageGuard() {
  problems = []; quiet = true; harnessErr = null;
  try { relayWriterGuard(); toolVocabularyGuard(); await rejectionQueueGuard(); await run(); await chainEndGuard(); return problems; }
  catch (e) { return [harnessErr ? `bug-triage harness: ${harnessErr}` : `bug-triage guard failed to run — ${e?.message || e}`]; }
  finally { quiet = false; }
}

// ── CLI ────────────────────────────────────────────────────────────────────
if (isMain(import.meta.url)) {
  let code = 0;
  try {
    process.stdout.write('── the relay writes the row\n');
    relayWriterGuard();
    toolVocabularyGuard();
    process.stdout.write('\n── the server\'s half of the queue (hr_rejections in `list`)\n');
    await rejectionQueueGuard();
    await run();
    await chainEndGuard();
  } catch (e) {
    process.stderr.write(`${e.message}\n`);
    process.exit(2);
  }
  if (process.argv.includes('--mutate')) {
    const bad = await mutate() + await toolMutate() + await chainMutate();
    if (bad) { process.stderr.write(`\n${bad} mutation(s) NOT caught\n`); code = 1; }
  }
  if (problems.length) { process.stderr.write(`\nbug-triage: ${problems.length} FAILURE(S)\n`); code = 1; }
  else process.stdout.write('\nbug-triage: clean\n');
  process.exit(code);
}
