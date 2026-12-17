#!/usr/bin/env node
// ci-step: db-replay-4 | Account privacy - every account column classified, a deleted account leaves its party, the Market and its clan with nobody else losing anything, sign-up log hashed, signed-out reads closed
// ci-run: node tests/account-privacy.mjs
// ci-run: node tools/mutant-gate.mjs node tests/account-privacy.mjs --mutate
// ════════════════════════════════════════════════════════════════════════
// tests/account-privacy.mjs — EVERY COLUMN THAT CAN NAME AN ACCOUNT IS CLASSIFIED, AND DELETING ONE TAKES NOTHING FROM ANYONE ELSE.
//
//   node tests/account-privacy.mjs              the guard (whole chain)
//   node tests/account-privacy.mjs --before     the same arms on the chain just before this lane: every arm must be RED there
//   node tests/account-privacy.mjs --arm=<id>   one arm
//   node tests/account-privacy.mjs --mutate     every planted defect must be CAUGHT by the arm named for it
//
// mutant-anchors: supabase/migrations/1276-account-privacy.sql
//
// Ships with supabase/migrations/1275-signup-log-net.sql, 1276-account-privacy.sql, 1277-anon-listing-reads.sql (lane/privacy-deletion;
// docs/design/redesign/13-security-list.md S-123).
// 1276's §12 probes request, Cancel, the doors, export, purge, clan handover, the kept journals and the carried ban once, at apply.
// This adds what a §12 cannot:
//   AP-CLASS   at the chain's end hr_account_unmapped() is empty: every uuid column of every public table is in hr_account_data_map.
//              A failure names the column and prints the exact row to add (the moderation lane's reports table is the first customer).
//   AP-TEETH   AP-CLASS fails on a table it has never seen: a reports-like table is planted (rolled back) and both its account columns
//              must be named with the row to add, and the purge must refuse to run past them.
//   AP-MAP     every row of the map names a real column, and its rule is one that column can take (an array rule on an array, a clear
//              on a nullable column, a stand-in never through a foreign key, `fk` only where a key cascades or clears).
//   AP-GRACE   the client's words agree with the server: src/data/account-rules.js ACCOUNT_GRACE_DAYS, ACCOUNT_DELETE_WORD and
//              ACCOUNT_EXPORTS_PER_DAY against hr_account_grace() and the two verbs' bodies.
//   AP-WORLD   three accounts in one party out hunting, the leaver leading it, a Market listing of its own and another seller's held
//              for it. At the request: its hero leaves, the party stays with the other two (one of them leads), each is told, the
//              listing comes home; another account's export never names it. At the purge: the other two still hunt in the same
//              party, the held listing goes back to its seller, the journals keep their amounts under the stand-in, and no row names it.
//   AP-STARVE  the job's queue always moves, run by the two cron jobs' own commands: six due accounts that always fail, ahead of a
//              good one with a ledger longer than one step, take a turn each and the good one is purged on the seventh run; a run
//              that is rolled back whole (the statement timeout) still leaves the next run on the next account; the sweep of leaving
//              accounts is a job of its own and takes a fixed number a run, the longest unswept first, so every one is reached.
//   AP-KEEP    a long ledger's first step moves only the leaver's own ledger rows (its clan, led with another member, is untouched
//              until the final step) and marks the purge started, so Keep is refused purge_started from then on; a step that failed
//              and rolled back leaves no mark, and Keep still works.
//   AP-BAN     a banned account's request holds its email mark on its own row and files nothing: Keep takes it away, an unban
//              before the purge leaves no mark, and a purge with the ban standing files the mark of the email at the request and
//              the one it has at the purge.
//   AP-DUE     the purge's setting alone opens no journal: naming an account that is not leaving, or not yet due, moves no ledger,
//              Game Master, chat or sign-up row; the same update passes once its deletion is due (the shape is right).
//              The chat re-stamp arm moves a line's name alone, so an audience change cannot ride along outside a purge.
//   AP-NET     a sign-up stores the salted network hash and never the address (1275); the brake is keyed on the hash.
//   AP-ANON    a signed-out visitor holds no SELECT, on a table or on one of its columns, on any table or view with an account
//              column (1277): a column grant like profiles' is planted and 1277 must take it. The leaderboard and the invite
//              check, the two things the sign-in page reads, still answer.
// Exit: 0 green · 1 red · 2 harness.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { isMain } from './_is-main.mjs';
import { bootReplay, chainFiles, ROOT } from './schema-replay.mjs';

const V = '7a110000-0000-4000-8000-0000000000a1';   // leaves
const W = '7a110000-0000-4000-8000-0000000000b2';   // stays, sells to V
const X = '7a110000-0000-4000-8000-0000000000c3';   // stays
const CELLAR = 'mill_cellar', FOOD = 'cooked_shrimp';
const idem = () => crypto.randomUUID();

const q = async (db, sql, params) => (await db.query(sql, params)).rows;
const one = async (db, sql, params) => { const r = await q(db, sql, params); return r[0] ? Object.values(r[0])[0] : undefined; };
async function inTx(db, fn) {
  await db.query('begin');
  try { return await fn(); } finally { await db.query('rollback'); }
}
/* Signed in as `uid`. `fresh`: the token says it signed in with its password just now (the re-check the request asks for). */
async function claims(db, uid, fresh = false) {
  const c = uid ? { sub: uid, role: 'authenticated', ...(fresh ? { amr: [{ method: 'password', timestamp: Math.floor(Date.now() / 1000) }] } : {}) } : null;
  await db.query(`select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claims', $2, true)`, [uid || '', c ? JSON.stringify(c) : '']);
}
async function as(db, uid, sql, params, fresh = false) {
  await db.query('delete from public.hr_rate_counters where user_id = $1', [uid]);
  await claims(db, uid, fresh);
  try { return await one(db, sql, params); } finally { await claims(db, ''); }
}

/* ── THE ROW TO ADD ─────────────────────────────────────────────────────── */
const RULES = '      purge:  fk (its foreign key removes it) | delete (no key: the purge deletes the row) | clear (set it null, the row stays)\n'
  + '              | stand_in (the row stays under a random id) | array_remove (a uuid[] list) | none (it names no account)\n'
  + '      export: own (the player\'s own rows) | no (about them but someone else\'s: a report about them, a whisper to them)\n'
  + '              | withheld (theirs but kept out, say why: an internal security field)';
/* Column names that hold a person. Anything else with no foreign key to auth.users is suggested as no account id at all. */
const PERSON = /user|owner|_by$|^by_|actor|member|player|account|leader|reporter|target|reported|about|^from|from_|^to_|_to$|seller|buyer|author|founder|sender|recipient|friend|blocked|invite|creator|holder|subject|accused|maker|giver|winner|lead/;

export function rowToAdd(u) {
  const fk = String(u.fk || '');
  /* a uuid with no tie to auth.users and no name of a person (a row, a line, a key): not an account id */
  const rowId = !fk && !PERSON.test(u.col);
  const purge = rowId ? 'none' : /\s[cn](,|$)/.test(fk) ? 'fk' : u.is_array ? 'array_remove' : 'delete';
  const other = rowId || /target|reported|about|^to_|_to$|blocked|subject|accused/.test(u.col);
  return `AP-CLASS public.${u.tbl}.${u.col} (${u.is_array ? 'uuid[]' : 'uuid'}${fk ? ', references ' + fk.replace(/ ([a-z])(,|$)/g, (_, k, e) => ' on delete ' + ({ c: 'cascade', n: 'set null', a: 'no action', r: 'restrict', d: 'set default' }[k] || k) + e) : ''}) `
    + 'is not in hr_account_data_map, so account deletion stops and data export leaves the table out. In the migration that adds it:\n'
    + `    insert into public.hr_account_data_map (tbl, col, purge, export, also, redact, why) values ('${u.tbl}', '${u.col}', '${purge}', '${other ? 'no' : 'own'}', '{}', '{}', '${rowId ? (u.col === 'id' ? 'A row id. Names no account.' : 'Not an account id: <what it names>.') : '<what it is and what deletion does to it>'}')\n`
    + '      on conflict (tbl, col) do update set purge = excluded.purge, export = excluded.export, also = excluded.also, redact = excluded.redact, why = excluded.why;\n'
    + RULES + '\n'
    + '      redact: columns of the player\'s own row to leave out of their export (a moderator\'s note, a device id)';
}
async function unclassified(db) {
  return (await q(db, 'select tbl, col, is_array, fk from public.hr_account_unmapped()')).map(rowToAdd);
}

/* ── THE ARMS ───────────────────────────────────────────────────────────── */
const ARMS = {
  async 'AP-CLASS'(db) { return unclassified(db); },

  async 'AP-TEETH'(db) {
    const bad = [];
    await inTx(db, async () => {
      await db.query(`create table public.ap_reports_probe (id uuid primary key default gen_random_uuid(),
        reporter_id uuid not null references auth.users (id) on delete cascade, target_id uuid not null, line_id uuid, body text)`);
      const got = await unclassified(db);
      const want = [
        `values ('ap_reports_probe', 'id', 'none', 'no', '{}', '{}', 'A row id. Names no account.')`,
        `values ('ap_reports_probe', 'line_id', 'none', 'no', '{}', '{}', 'Not an account id: `,
        `values ('ap_reports_probe', 'reporter_id', 'fk', 'own', '{}', '{}', `,
        `values ('ap_reports_probe', 'target_id', 'delete', 'no', '{}', '{}', `,
      ];
      if (got.length !== 4 || want.some((w, i) => !got[i] || !got[i].includes(w)) || got.some((g) => !g.includes('on conflict (tbl, col) do update'))) {
        bad.push('AP-TEETH a planted reports table was not named with its rows to add: ' + JSON.stringify(got).slice(0, 400));
      }
      await db.query('savepoint p');
      try {
        await db.query(`insert into auth.users (id, email) values ($1, 'ap-teeth@invalid.test')`, [V]);
        await db.query(`insert into public.hr_account_deletions (user_id, requested_at, purge_at) values ($1, now() - interval '8 days', now() - interval '1 second')`, [V]);
        await db.query('select public.hr_account_purge($1)', [V]);
        bad.push('AP-TEETH the purge ran past an unclassified column');
      } catch (e) {
        if (e.code !== 'HR762') bad.push('AP-TEETH the purge refused for another reason: ' + e.message);
      }
      await db.query('rollback to savepoint p');
    });
    return bad;
  },

  async 'AP-MAP'(db) {
    const bad = [];
    const rows = await q(db, `
      select m.tbl, m.col, m.purge, m.export, m.also, m.redact, a.atttypid::regtype::text as typ, a.attnotnull as notnull,
             (select string_agg(k.confdeltype::text, '') from pg_constraint k where k.conrelid = a.attrelid and k.contype = 'f' and a.attnum = any (k.conkey)) as fk,
             (select array_agg(x) from unnest(m.also || m.redact) x
               where not exists (select 1 from pg_attribute b where b.attrelid = to_regclass('public.' || quote_ident(m.tbl)) and b.attname = x and not b.attisdropped)) as missing
        from public.hr_account_data_map m
        left join pg_attribute a on a.attrelid = to_regclass('public.' || quote_ident(m.tbl)) and a.attname = m.col and not a.attisdropped`);
    if (rows.length < 250) bad.push(`AP-MAP the map holds ${rows.length} rows (the chain has more than 250 account columns)`);
    for (const r of rows) {
      const at = `AP-MAP ${r.tbl}.${r.col} (${r.purge})`;
      if (!r.typ) { bad.push(`${at}: names no column (delete the row in the migration that dropped it)`); continue; }
      if (r.missing && r.missing.length) bad.push(`${at}: also/redact name columns that are not there: ${r.missing.join(', ')}`);
      if (r.purge === 'array_remove' ? r.typ !== 'uuid[]' : r.purge !== 'none' && r.typ === 'uuid[]') bad.push(`${at}: the rule does not fit a ${r.typ}`);
      if (r.purge === 'clear' && r.notnull) bad.push(`${at}: cleared, but NOT NULL`);
      if (r.purge === 'stand_in' && r.fk) bad.push(`${at}: a stand-in through a foreign key would be refused`);
      if (r.purge === 'fk' && !/[cn]/.test(r.fk || '')) bad.push(`${at}: no foreign key cascades or clears it`);
      if (r.purge === 'none' && r.export !== 'no') bad.push(`${at}: names no account but is exported as an account column`);
    }
    return bad;
  },

  async 'AP-GRACE'(db) {
    const bad = [];
    const R = await import(pathToFileURL(join(ROOT, 'src', 'data', 'account-rules.js')).href);
    const days = Number(await one(db, `select extract(day from public.hr_account_grace())::int`));
    if (days !== R.ACCOUNT_GRACE_DAYS) bad.push(`AP-GRACE the server keeps ${days} days, the client says ${R.ACCOUNT_GRACE_DAYS}`);
    const req = String(await one(db, `select prosrc from pg_proc where oid = 'public.hr_account_delete_request(text,uuid)'::regprocedure`));
    if (!req.includes(`p_confirm is distinct from '${R.ACCOUNT_DELETE_WORD}'`)) bad.push(`AP-GRACE the server does not ask for the word ${R.ACCOUNT_DELETE_WORD}`);
    const exp = String(await one(db, `select prosrc from pg_proc where oid = 'public.hr_account_export()'::regprocedure`));
    if (!exp.includes(`c_day constant int := ${R.ACCOUNT_EXPORTS_PER_DAY};`)) bad.push(`AP-GRACE the server's daily export count is not ${R.ACCOUNT_EXPORTS_PER_DAY}`);
    return bad;
  },

  async 'AP-WORLD'(db) {
    const bad = [];
    await inTx(db, async () => {
      await db.query('update public.hr_hunt_config set enabled = true where id');
      for (const [u, name] of [[V, 'Vessa'], [W, 'Wendel'], [X, 'Xara']]) {
        await db.query('insert into auth.users (id, email) values ($1, $2)', [u, name.toLowerCase() + '@invalid.test']);
        await db.query(`insert into public.hr_access_allowlist (user_id, note) values ($1, 'account-privacy test') on conflict (user_id) do nothing`, [u]);
        await db.query('insert into public.profiles (id, display_name) values ($1, $2) on conflict (id) do update set display_name = excluded.display_name', [u, name]);
        await claims(db, u);
        const c = await one(db, 'select public.hr_create_character(0)');
        if (!c || c.ok !== true) throw new Error('HARNESS: hero refused: ' + JSON.stringify(c));
      }
      await claims(db, '');
      await db.query(`update public.player_state set active_kind = 'idle', active_id = null, stamina_ms = 36000000, stamina_at = now() where user_id = any ($1::uuid[])`, [[V, W, X]]);
      await db.query('delete from public.player_inventory where user_id = any ($1::uuid[])', [[V, W, X]]);
      for (const u of [V, W, X]) await db.query('insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, 0, $2, 40)', [u, FOOD]);
      for (const u of [W, X]) {
        const r = await as(db, V, 'select public.hr_hunt_party_invite_player(0, $1::uuid, 0, $2::uuid)', [u, idem()]);
        if (!r || r.ok !== true) throw new Error('HARNESS: the invite answered ' + JSON.stringify(r));
        const inv = await one(db, 'select id from public.hunt_party_invites where to_user = $1 order by created_at desc limit 1', [u]);
        const a = await as(db, u, 'select public.hr_hunt_party_accept(0, $1::uuid, $2::uuid)', [inv, idem()]);
        if (!a || a.ok !== true) throw new Error('HARNESS: the accept answered ' + JSON.stringify(a));
      }
      const party = await one(db, 'select public.hr_hunt_party_of($1::uuid, 0)', [V]);
      const st = await as(db, V, 'select public.hr_hunt_party_start(0, $1, $2::uuid)', [CELLAR, idem()]);
      if (!st || st.ok !== true) throw new Error('HARNESS: the party start answered ' + JSON.stringify(st).slice(0, 300));
      const open0 = await q(db, 'select user_id, instance_id from public.hunt_sessions where ended_at is null and user_id = any ($1::uuid[])', [[V, W, X]]);
      if (open0.length !== 3 || new Set(open0.map((o) => o.instance_id)).size !== 1) throw new Error('HARNESS: the three are not out as one party: ' + JSON.stringify(open0));
      const inst = open0[0].instance_id;
      /* the Market, as fixtures (the list verb's level gate is not this lane's): V's own stack, and W's stack held for V. A listable
         item: an unlistable one comes home by the sweep's other reason and would hide a listing the request forgot. */
      const ITEM = await one(db, 'select item_id from public.hr_market_items where listable order by item_id limit 1');
      if (!ITEM) throw new Error('HARNESS: the Market lists nothing');
      await db.query(`set local session_replication_role = replica`);
      await db.query(`insert into public.market_listings (user_id, slot, source, item_id, qty, qty_listed, ask_each, fee, expires_at, reserved_for)
                      values ($1, 0, 'storage', $3, 5, 5, 10, 1, now() + interval '2 days', null),
                             ($2, 0, 'storage', $3, 7, 7, 10, 1, now() + interval '2 days', $1)`, [V, W, ITEM]);
      await db.query(`set local session_replication_role = origin`);
      const bank = (u) => one(db, 'select coalesce(sum(qty), 0)::int from public.account_bank where user_id = $1 and item_id = $2', [u, ITEM]);
      const vBank0 = await bank(V), wBank0 = await bank(W);

      /* THE REQUEST */
      const req = await as(db, V, `select public.hr_account_delete_request('DELETE', $1::uuid)`, [idem()], true);
      if (!req || req.ok !== true) { bad.push('AP-WORLD the request answered ' + JSON.stringify(req)); return; }
      const vs = await q(db, 'select leave_at, ended_at from public.hunt_sessions where user_id = $1 and instance_id = $2', [V, inst]);
      if (!vs.length || vs.some((s) => s.leave_at === null && s.ended_at === null)) bad.push('AP-WORLD the leaver\'s hero is still hunting with no Leave');
      const others = await q(db, 'select user_id from public.hunt_sessions where instance_id = $1 and ended_at is null and leave_at is null and user_id <> $2', [inst, V]);
      if (others.length !== 2) bad.push(`AP-WORLD at the request ${others.length} of the other two still hunt`);
      const seats = await q(db, 'select user_id from public.hunt_party_members where party_id = $1', [party]);
      const p = (await q(db, 'select leader_user, closed_at from public.hunt_parties where id = $1', [party]))[0] || {};
      if (seats.some((s) => s.user_id === V) || seats.length !== 2 || p.closed_at || ![W, X].includes(p.leader_user)) {
        bad.push('AP-WORLD the party did not go on with the other two, one of them leading: ' + JSON.stringify({ seats, p }));
      }
      const told = await q(db, `select user_id from public.party_notices where kind = 'left' and actor_user = $1`, [V]);
      if (![W, X].every((u) => told.some((t) => t.user_id === u))) bad.push('AP-WORLD the other two were not told the leaver left');
      if (await one(db, 'select count(*)::int from public.market_listings where user_id = $1', [V]) !== 0 || await bank(V) !== vBank0 + 5) {
        bad.push('AP-WORLD the leaver\'s own listing did not come home');
      }
      const xp = await as(db, W, 'select public.hr_account_export()');
      if (!xp || xp.ok !== true || JSON.stringify(xp).includes(V)) bad.push('AP-WORLD another account\'s export ' + (xp && xp.ok ? 'names the leaver' : 'answered ' + JSON.stringify(xp).slice(0, 200)));
      for (const path of ['/rest/v1/rpc/hr_account_keep', '/rest/v1/rpc/hr_account_export']) {
        await db.query(`select set_config('request.path', $1, true)`, [path]);
        await claims(db, V);
        await db.query('savepoint door');
        try { await db.query('select public.hr_access_check()'); } catch (e) { bad.push(`AP-WORLD the door refused ${path}: ${e.message}`); }
        await db.query('rollback to savepoint door');
      }
      await db.query(`select set_config('request.path', '/rest/v1/rpc/hr_hunt_party_start', true)`);
      await db.query('savepoint door');
      try { await db.query('select public.hr_access_check()'); bad.push('AP-WORLD the door let a leaving account start a hunt'); }
      catch (e) { if (!String(e.message).includes('hr_account_leaving')) bad.push('AP-WORLD the door answered ' + e.message); }
      await db.query('rollback to savepoint door');
      await claims(db, '');
      await db.query(`select set_config('request.path', '', true)`);

      /* THE PURGE, seven days on */
      const stand = await one(db, 'select stand_in from public.hr_account_deletions where user_id = $1', [V]);
      const vLedger = Number(await one(db, 'select count(*) from public.player_ledger where user_id = $1', [V]));
      await db.query(`update public.hr_account_deletions set requested_at = now() - interval '8 days', purge_at = now() - interval '1 second' where user_id = $1`, [V]);
      await one(db, 'select public.hr_account_purge_arm()');
      const run = await one(db, 'select public.hr_account_purge_run()');
      if (!run || run.purged !== 1 || run.failed !== 0) {
        const why = await q(db, `select message, detail from public.maintenance_alerts where ref like 'account-privacy:%' order by id desc limit 1`);
        bad.push('AP-WORLD the job answered ' + JSON.stringify(run) + ' ' + JSON.stringify(why));
        return;
      }
      if (await one(db, 'select count(*)::int from auth.users where id = $1', [V]) !== 0) bad.push('AP-WORLD the account is still there');
      const still = await q(db, 'select user_id from public.hunt_sessions where instance_id = $1 and ended_at is null', [inst]);
      if (still.length !== 2 || still.some((s) => s.user_id === V)) bad.push(`AP-WORLD after the purge ${still.length} of the other two still hunt`);
      if (await one(db, 'select count(*)::int from public.hunt_instances where id = $1', [inst]) !== 1) bad.push('AP-WORLD the other two lost their hunt\'s world');
      if (await one(db, 'select count(*)::int from public.hunt_party_members where party_id = $1', [party]) !== 2) bad.push('AP-WORLD the other two lost their party');
      if (await one(db, 'select count(*)::int from public.market_listings where reserved_for = $1', [V]) !== 0 || await bank(W) !== wBank0 + 7) {
        bad.push('AP-WORLD the listing held for the leaver did not go back to its seller');
      }
      if (Number(await one(db, 'select count(*) from public.player_ledger where user_id = $1', [stand])) < vLedger) bad.push('AP-WORLD the ledger was not kept under the stand-in');
      for (const u of [W, X]) {
        if (await one(db, 'select count(*)::int from public.player_state where user_id = $1', [u]) !== 1) bad.push('AP-WORLD a bystander lost a hero');
      }
    });
    return bad;
  },

  async 'AP-STARVE'(db) {
    const bad = [];
    const jobs = Object.fromEntries((await q(db, `select jobname, schedule, command from cron.job where jobname in ('hr-account-purge-arm', 'hr-account-purge', 'hr-account-sweep')`)).map((j) => [j.jobname, j]));
    if (!jobs['hr-account-purge-arm'] || !jobs['hr-account-purge'] || !jobs['hr-account-sweep']) return ['AP-STARVE the purge is not three cron jobs (hr-account-purge-arm, hr-account-purge, hr-account-sweep): ' + Object.keys(jobs).join(', ')];
    /* one tick of the schedule: each job's own command, each its own statement; `killed` rolls the work back whole */
    const tick = async (killed = false) => {
      await db.exec(jobs['hr-account-purge-arm'].command);
      await db.query('savepoint work');
      await db.exec(jobs['hr-account-purge'].command);
      const target = await one(db, 'select user_id from public.hr_account_deletions where last_try_at is not null order by last_try_at desc limit 1');
      await db.query(killed ? 'rollback to savepoint work' : 'release savepoint work');
      return target;
    };
    const body = async (fn) => String(await one(db, 'select prosrc from pg_proc where oid = $1::regprocedure', [fn]));
    const batch = Number((/c_batch constant int := (\d+);/.exec(await body('public.hr_account_purge(uuid)')) || [])[1]);
    const sweep = Number((/c_sweep constant int := (\d+);/.exec(await body('public.hr_account_purge_arm()')) || [])[1]);
    if (!(batch > 0 && batch <= 5000)) bad.push(`AP-STARVE a ledger step is ${batch} rows (at most 5,000, or one step outlives the timeout)`);
    if (!(sweep > 0 && sweep <= 50)) return [...bad, `AP-STARVE the sweep takes ${sweep} accounts a run`];
    const u = (i) => `5a000000-0000-4000-8000-${String(i).padStart(12, '0')}`;
    const leaving = async (id, daysAgo, gm) => {
      await db.query('insert into auth.users (id, email) values ($1, $2)', [id, `ap-starve-${id.slice(-4)}@invalid.test`]);
      if (gm) await db.query(`insert into public.hr_gm_accounts (user_id, note) values ($1, 'account-privacy test: a purge that always fails')`, [id]);
      await db.query(`insert into public.hr_account_deletions (user_id, requested_at, purge_at)
                      values ($1, now() - make_interval(days => $2::int + 7), now() - make_interval(days => $2::int) - interval '1 second')`, [id, daysAgo]);
    };

    /* (1) SIX THAT ALWAYS FAIL, AHEAD OF ONE THAT CAN GO (its ledger longer than one step) */
    await inTx(db, async () => {
      for (let i = 1; i <= 6; i++) await leaving(u(i), 20 - i, true);
      const good = u(7);
      await leaving(good, 0, false);
      await db.query(`insert into public.player_ledger (user_id, slot, kind, intent, gold, purse, gold_kind, meta)
                      select $1, 0, 'admin', 'probe', null, null, null, '{}'::jsonb from generate_series(1, $2::int)`, [good, batch + 1]);
      for (let t = 1; t <= 7; t++) await tick();
      if (await one(db, 'select count(*)::int from auth.users where id = $1', [good]) !== 0) {
        const left = await q(db, 'select user_id, tries from public.hr_account_deletions order by purge_at');
        bad.push('AP-STARVE six accounts that always fail held the queue: the good one was not purged in seven runs ' + JSON.stringify(left));
      }
      const tried = await q(db, 'select d.tries, exists (select 1 from public.maintenance_alerts a where a.ref like $1 || d.stand_in::text || $2) as alerted from public.hr_account_deletions d', ['account-privacy:purge:', ':%']);
      if (tried.length !== 6 || tried.some((r) => r.tries !== 1 || !r.alerted)) bad.push('AP-STARVE the failing six were not each tried once and alerted: ' + JSON.stringify(tried));
    });

    /* (2) A RUN KILLED WHOLE STILL MOVES THE QUEUE */
    await inTx(db, async () => {
      for (let i = 1; i <= 3; i++) await leaving(u(10 + i), 10 - i, true);
      const first = await tick(true), second = await tick(true);
      if (!first || first === second) bad.push(`AP-STARVE a run rolled back whole left the next run on the same account (${first} then ${second})`);
    });

    /* (3) THE SWEEP: a fixed number a run, the longest unswept first */
    await inTx(db, async () => {
      for (let i = 1; i <= sweep + 5; i++) {
        const id = u(100 + i);
        await db.query('insert into auth.users (id, email) values ($1, $2)', [id, `ap-sweep-${i}@invalid.test`]);
        await db.query(`insert into public.hr_account_deletions (user_id, requested_at, purge_at) values ($1, now() - make_interval(mins => $2::int), now() + interval '6 days')`, [id, 1000 - i]);
      }
      await db.exec(jobs['hr-account-purge-arm'].command);
      const n1 = await one(db, 'select count(*)::int from public.hr_account_deletions where swept_at is not null');
      if (n1 !== sweep) bad.push(`AP-STARVE one run swept ${n1} of ${sweep + 5} leaving accounts (want ${sweep}: the sweep is bounded)`);
      await db.exec(jobs['hr-account-sweep'].command);
      await db.exec(jobs['hr-account-purge-arm'].command);
      const never = await one(db, 'select count(*)::int from public.hr_account_deletions where swept_at is null');
      if (never !== 0) bad.push(`AP-STARVE after two runs ${never} leaving accounts were never swept (the longest unswept go first)`);
    });
    return bad;
  },

  async 'AP-KEEP'(db) {
    const bad = [];
    const batch = Number((/c_batch constant int := (\d+);/.exec(String(await one(db, `select prosrc from pg_proc where oid = 'public.hr_account_purge(uuid)'::regprocedure`))) || [])[1]);
    if (!(batch > 0)) return ['AP-KEEP HARNESS: no c_batch in hr_account_purge'];
    const K = '5a000000-0000-4000-8000-0000000000e1', M = '5a000000-0000-4000-8000-0000000000e2', L = '5a000000-0000-4000-8000-0000000000e3';
    const CLAN = '5a000000-0000-4000-8000-0000000000ec';
    const longLeaver = async (id) => {
      await db.query('insert into auth.users (id, email) values ($1, $2)', [id, `ap-keep-${id.slice(-2)}@invalid.test`]);
      await db.query(`insert into public.hr_account_deletions (user_id, requested_at, purge_at) values ($1, now() - interval '8 days', now() - interval '1 second')`, [id]);
      await db.query(`insert into public.player_ledger (user_id, slot, kind, intent, gold, purse, gold_kind, meta)
                      select $1, 0, 'admin', 'probe', null, null, null, '{}'::jsonb from generate_series(1, $2::int)`, [id, batch + 1]);
    };
    const keep = (id) => as(db, id, 'select public.hr_account_keep($1::uuid)', [idem()]);
    const clan = () => q(db, 'select (select created_by from public.clans where id = $1) as founder, m.user_id, m.role from public.clan_members m where m.clan_id = $1 order by m.user_id', [CLAN]);

    /* (1) THE FIRST STEP MOVES ONLY THE LEAVER'S LEDGER, AND FROM THEN ON KEEP IS REFUSED */
    await inTx(db, async () => {
      await longLeaver(K);
      await db.query(`insert into auth.users (id, email) values ($1, 'ap-keep-m@invalid.test')`, [M]);
      await db.query(`insert into public.clans (id, name, created_by) values ($1, 'Probehold Kesh', $2)`, [CLAN, K]);
      await db.query(`insert into public.clan_members (clan_id, user_id, role) values ($1, $2, 'leader'), ($1, $3, 'member')`, [CLAN, K, M]);
      const clan0 = JSON.stringify(await clan());
      const first = await one(db, 'select public.hr_account_purge($1)', [K]);
      if (!first || first.status !== 'more') { bad.push('AP-KEEP HARNESS-SHAPE a ledger longer than a step answered ' + JSON.stringify(first)); return; }
      if (JSON.stringify(await clan()) !== clan0) bad.push('AP-KEEP a step that left ledger to move already touched the clan other players use: ' + JSON.stringify(await clan()));
      if (!await one(db, 'select purge_started_at is not null from public.hr_account_deletions where user_id = $1', [K])) bad.push('AP-KEEP rows moved and the purge is not marked started');
      const k = await keep(K);
      if (!k || k.error !== 'purge_started') bad.push('AP-KEEP Keep after rows had moved answered ' + JSON.stringify(k) + ', want purge_started');
      if (!await one(db, 'select count(*)::int from public.hr_account_deletions where user_id = $1', [K])) bad.push('AP-KEEP Keep after a partial purge took the account back with its rows under the stand-in');
      const last = await one(db, 'select public.hr_account_purge($1)', [K]);
      if (!last || last.status !== 'purged') bad.push('AP-KEEP the final step answered ' + JSON.stringify(last));
      const after = await clan();
      if (after.length !== 1 || after[0].user_id !== M || after[0].role !== 'leader' || after[0].founder !== M) bad.push('AP-KEEP the final step did not hand the clan on: ' + JSON.stringify(after));
    });

    /* (2) A STEP THAT FAILED AND ROLLED BACK DOES NOT BLOCK KEEP */
    await inTx(db, async () => {
      await longLeaver(L);
      await db.exec(`create function public.ap_keep_fail() returns trigger language plpgsql as $f$ begin raise exception 'a planted failure'; end $f$;
        create trigger ap_keep_fail after update on public.player_ledger for each row when (old.user_id = '${L}'::uuid) execute function public.ap_keep_fail();`);
      await one(db, 'select public.hr_account_purge_arm()');
      const run = await one(db, 'select public.hr_account_purge_run()');
      if (!run || run.failed !== 1) { bad.push('AP-KEEP HARNESS-SHAPE the planted failure did not fail the step: ' + JSON.stringify(run)); return; }
      if (await one(db, 'select purge_started_at is not null from public.hr_account_deletions where user_id = $1', [L])) bad.push('AP-KEEP a purge that failed and rolled back left the purge marked started');
      await db.exec('drop trigger ap_keep_fail on public.player_ledger; drop function public.ap_keep_fail();');
      const k = await keep(L);
      if (!k || k.kept !== true) bad.push('AP-KEEP a purge that only failed blocked Keep: ' + JSON.stringify(k));
    });
    return bad;
  },

  async 'AP-BAN'(db) {
    const bad = [];
    const B = (n) => `5a000000-0000-4000-8000-0000000000f${n}`;
    const marks = () => one(db, 'select count(*)::int from public.hr_ban_marks');
    const banned = async (n, email) => {
      await db.query('insert into auth.users (id, email) values ($1, $2)', [B(n), email]);
      await db.query('insert into public.hr_bans (user_id) values ($1)', [B(n)]);
      const r = await as(db, B(n), `select public.hr_account_delete_request('DELETE', $1::uuid)`, [idem()], true);
      if (!r || r.ok !== true) throw new Error('HARNESS: a banned account\'s request answered ' + JSON.stringify(r));
    };
    const due = (n) => db.query(`update public.hr_account_deletions set requested_at = now() - interval '8 days', purge_at = now() - interval '1 second' where user_id = $1`, [B(n)]);
    const purge = async (n) => { const r = await one(db, 'select public.hr_account_purge($1)', [B(n)]); if (!r || r.status !== 'purged') throw new Error('HARNESS: the purge answered ' + JSON.stringify(r)); };
    const markOf = (email) => one(db, 'select count(*)::int from public.hr_ban_marks where mark = public.hr_ban_mark($1)', [email]);
    await inTx(db, async () => {
      const m0 = await marks();
      /* (1) the request files nothing, holds the mark on its row; Keep takes it away */
      await banned(1, 'ap-ban-one@invalid.test');
      if (await marks() !== m0) bad.push('AP-BAN the request filed a ban mark before the purge');
      if (!await one(db, 'select ban_mark is not null from public.hr_account_deletions where user_id = $1', [B(1)])) bad.push('AP-BAN the request did not hold the email\'s mark on its own row');
      const k = await as(db, B(1), 'select public.hr_account_keep($1::uuid)', [idem()]);
      if (!k || k.kept !== true) bad.push('AP-BAN HARNESS-SHAPE Keep answered ' + JSON.stringify(k));
      if (await marks() !== m0 || await markOf('ap-ban-one@invalid.test')) bad.push('AP-BAN a kept account left a ban mark');
      /* (2) unbanned before the purge: no mark */
      await banned(2, 'ap-ban-two@invalid.test');
      await db.query('delete from public.hr_bans where user_id = $1', [B(2)]);
      await due(2);
      await purge(2);
      if (await marks() !== m0) bad.push('AP-BAN an account unbanned before its purge left a ban mark');
      /* (3) still banned, its email changed in the seven days: both emails marked */
      await banned(3, 'ap-ban-three@invalid.test');
      await db.query(`update auth.users set email = 'ap-ban-three-new@invalid.test' where id = $1`, [B(3)]);
      await due(3);
      await purge(3);
      if (!await markOf('ap-ban-three@invalid.test')) bad.push('AP-BAN the email it had at the request was not marked at the purge');
      if (!await markOf('ap-ban-three-new@invalid.test')) bad.push('AP-BAN the email it had at the purge was not marked');
    });
    return bad;
  },

  async 'AP-DUE'(db) {
    const bad = [];
    const Y = '5a000000-0000-4000-8000-0000000000d1', S = '5a000000-0000-4000-8000-0000000000d2';
    await inTx(db, async () => {
      await db.query(`insert into auth.users (id, email) values ($1, 'ap-due@invalid.test'), ($2, 'ap-due-w@invalid.test')`, [Y, W]);
      await db.query(`insert into public.player_ledger (user_id, slot, kind, intent, gold, purse, gold_kind, meta) values ($1, 0, 'admin', 'probe:x', null, null, null, '{"k": 1}'::jsonb)`, [Y]);
      await db.query(`insert into public.hr_gm_log (actor, verb, target_user, target_slot, reason, outcome, result) values ($1, 'probe', $2, 0, 'a typed reason', 'ok', '{}'::jsonb)`, [Y, W]);
      const line = await one(db, `insert into public.chat_messages (channel, from_id, from_name, body, audience) values ('party', $2, 'Probe', 'a line', array[$1, $2]::uuid[]) returning id`, [Y, W]);
      await db.query(`insert into public.beta_signup_log (outcome, user_id, email_domain) values ('bypass_admin', $1, 'invalid.test')`, [Y]);
      const moves = {
        player_ledger: [`update public.player_ledger set user_id = $2, meta = '{}'::jsonb, intent = split_part(intent, ':', 1) where user_id = $1`, [Y, S]],
        hr_gm_log: [`update public.hr_gm_log set actor = $2, reason = null, result = null where actor = $1`, [Y, S]],
        chat_messages: ['update public.chat_messages set audience = array_remove(audience, $1) where id = $2', [Y, line]],
        beta_signup_log: ['update public.beta_signup_log set user_id = null, code = null, detail = null, email_domain = null where user_id = $1', [Y]],
      };
      const tryAll = async () => {
        const moved = [];
        for (const [t, [sql, params]] of Object.entries(moves)) {
          await db.query('savepoint m');
          try { if ((await db.query(sql, params)).affectedRows > 0) moved.push(t); } catch { /* refused */ }
          await db.query('rollback to savepoint m');
        }
        return moved;
      };
      /* the name re-stamp's arm moves the name alone: a line's audience can't ride along with it */
      const NAME = "left(coalesce(nullif(btrim(coalesce((select pr.display_name from public.profiles pr where pr.id = $2), '')), ''), 'Adventurer'), 24)";
      for (const [what, sql, want] of [['the re-stamp', `update public.chat_messages set from_name = ${NAME} where id = $1`, true],
                                        ['a re-stamp carrying an audience change', `update public.chat_messages set from_name = ${NAME}, audience = array_remove(audience, $3) where id = $1`, false]]) {
        await db.query('savepoint r');
        let ok = true;
        try { await db.query(sql, sql.includes('$3') ? [line, W, Y] : [line, W]); } catch { ok = false; }
        await db.query('rollback to savepoint r');
        if (ok !== want) bad.push(want ? `AP-DUE HARNESS-SHAPE ${what} was refused` : `AP-DUE ${what} passed the chat journal outside a purge`);
      }
      await db.query(`select set_config('hr.account_purge', $1, true)`, [Y + ':' + S]);
      let moved = await tryAll();
      if (moved.length) bad.push('AP-DUE a forged purge setting moved rows of an account that is not leaving: ' + moved.join(', '));
      await db.query(`insert into public.hr_account_deletions (user_id, stand_in, requested_at, purge_at) values ($1, $2, now(), now() + interval '7 days')`, [Y, S]);
      moved = await tryAll();
      if (moved.length) bad.push('AP-DUE the purge setting moved rows of an account inside its seven days: ' + moved.join(', '));
      await db.query(`update public.hr_account_deletions set requested_at = now() - interval '8 days', purge_at = now() - interval '1 second' where user_id = $1`, [Y]);
      moved = await tryAll();
      if (moved.length !== 4) bad.push('AP-DUE HARNESS-SHAPE once due, the purge\'s own updates moved only: ' + (moved.join(', ') || 'nothing'));
      await db.query(`select set_config('hr.account_purge', '', true)`);
    });
    return bad;
  },

  async 'AP-NET'(db) {
    const bad = [];
    const ip = '203.0.113.77';
    await inTx(db, async () => {
      const ev = { user: { email: 'ap-net@invalid.test', user_metadata: { invite_code: 'NO-SUCH-AP' } }, metadata: { ip_address: ip } };
      await one(db, 'select public.hr_signup_gate($1::jsonb)', [JSON.stringify(ev)]);
      const rows = await q(db, `select to_jsonb(l)::text as t, l.net = public.hr_play_net_hash($1) as hashed from public.beta_signup_log l where l.at = now()`, [ip]);
      if (!rows.length) bad.push('AP-NET the gate wrote no row');
      if (rows.some((r) => r.t.includes(ip))) bad.push('AP-NET a sign-up row holds the raw network address');
      if (rows.some((r) => r.hashed !== true)) bad.push('AP-NET a sign-up row does not hold the salted network hash');
      if (Number(await one(db, `select count(*) from public.hr_rate_counters where user_id = md5('beta-signup-ip:' || $1)::uuid`, [ip])) !== 0) {
        bad.push('AP-NET a sign-up brake is keyed on the raw address');
      }
    });
    return bad;
  },

  async 'AP-ANON'(db) {
    const bad = [];
    const OPEN = `
      select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace and n.nspname = 'public'
       where c.relkind in ('r', 'p', 'v', 'm') and has_any_column_privilege('anon', c.oid, 'select')
         and exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
                      and a.atttypid in ('uuid'::regtype, 'uuid[]'::regtype))
       order by 1`;
    const open = await q(db, OPEN);
    if (open.length) bad.push('AP-ANON a signed-out visitor can read account columns of: ' + open.map((r) => r.relname).join(', '));
    /* production's shape: anon holds SELECT on three COLUMNS of profiles, no table grant. 1277 must take it, and say so itself. */
    await inTx(db, async () => {
      await db.query('grant select (id, display_name, clan_id) on public.profiles to anon');
      if (await one(db, `select has_table_privilege('anon', 'public.profiles', 'select')`) || !await one(db, `select has_any_column_privilege('anon', 'public.profiles', 'select')`)) {
        throw new Error('HARNESS: the planted column grant is not a column grant');
      }
      try { await db.exec(anonSql()); } catch (e) { bad.push('AP-ANON 1277 refused on a column grant: ' + String(e.message).slice(0, 200)); return; }
      const still = await q(db, OPEN);
      if (still.length) bad.push('AP-ANON a column grant survived 1277: anon still reads ' + still.map((r) => r.relname).join(', '));
    });
    await inTx(db, async () => {
      await db.query('set local role anon');
      try { await db.query(`select public.hr_leaderboard('total', 5, 0)`); } catch (e) { bad.push('AP-ANON the leaderboard refused a signed-out visitor: ' + e.message); }
      try { await db.query(`select public.beta_invite_check('NO-SUCH-AP')`); } catch (e) { bad.push('AP-ANON the invite check refused a signed-out visitor: ' + e.message); }
    });
    return bad;
  },
};

/* 1277 as written (--mutate swaps in a planted copy). */
let ANON_SQL = null;
const anonSql = () => ANON_SQL ?? readFileSync(join(ROOT, 'supabase', 'migrations', '1277-anon-listing-reads.sql'), 'utf8');

/* ── --mutate: each defect planted at the chain's end (a body, a map row, a job or 1277's text), its arm must name it ─────────── */
const MUTANTS = [
  { name: 'party_kept', arm: 'AP-WORLD', want: /did not go on with the other two|still hunting/, fn: 'public.hr_account_quiet(uuid,boolean)',
    find: 'from public.hunt_party_members m where m.user_id = p_user order by m.party_id, m.seat loop', replace: 'from public.hunt_party_members m where false order by m.party_id, m.seat loop' },
  { name: 'own_listing_kept', arm: 'AP-WORLD', want: /own listing did not come home/, fn: 'public.hr_account_quiet(uuid,boolean)',
    find: 'update public.market_listings set expires_at = now() where user_id = p_user and expires_at > now();', replace: '' },
  { name: 'held_listing_kept', arm: 'AP-WORLD', want: /the job answered|held for the leaver/, fn: 'public.hr_account_purge(uuid)',
    find: 'where l.reserved_for = p_user order by 1 loop', replace: 'where false order by 1 loop' },
  { name: 'export_names_others', arm: 'AP-WORLD', want: /export names the leaver/, fn: 'public.hr_account_export()',
    find: 'public.hr_account_export_scrub(to_jsonb(x) - $2, $1)', replace: 'to_jsonb(x)' },
  { name: 'door_open', arm: 'AP-WORLD', want: /door let a leaving account/, fn: 'public.hr_access_check()',
    find: "    if v_rpc in ('hr_account_keep', 'hr_account_delete_request', 'hr_account_export') then return; end if;", replace: '    return;' },
  { name: 'oldest_due_first', arm: 'AP-STARVE', want: /held the queue/, fn: 'public.hr_account_purge_arm()',
    find: 'order by x.last_try_at asc nulls first, x.purge_at, x.user_id limit 1', replace: 'order by x.purge_at, x.user_id limit 1' },
  { name: 'one_step_a_run', arm: 'AP-STARVE', want: /held the queue/, fn: 'public.hr_account_purge_run()',
    find: "exit when v_status is distinct from 'more' or clock_timestamp() - v_start > c_budget;", replace: 'exit;' },
  { name: 'stamp_with_the_work', arm: 'AP-STARVE', want: /rolled back whole left the next run on the same account/,
    sql: "update cron.job set command = 'select 1' where jobname = 'hr-account-purge-arm'; update cron.job set command = 'select public.hr_account_purge_arm(); select public.hr_account_purge_run()' where jobname = 'hr-account-purge'",
    undo: "update cron.job set command = 'select public.hr_account_purge_arm()' where jobname = 'hr-account-purge-arm'; update cron.job set command = 'select public.hr_account_purge_run()' where jobname = 'hr-account-purge'" },
  { name: 'sweep_all', arm: 'AP-STARVE', want: /the sweep is bounded/, fn: 'public.hr_account_purge_arm()',
    find: 'limit c_sweep);', replace: ');' },
  { name: 'sweep_same_first', arm: 'AP-STARVE', want: /never swept/, fn: 'public.hr_account_purge_arm()',
    find: 'order by x.swept_at asc nulls first, x.requested_at, x.user_id limit c_sweep', replace: 'order by x.requested_at, x.user_id limit c_sweep' },
  { name: 'setting_alone', arm: 'AP-DUE', want: /not leaving/, fn: 'public.hr_account_purge_due(uuid,uuid)',
    find: 'select p_owner is not null and p_stand is not null and exists (', replace: 'select true or exists (' },
  { name: 'restamp_moves_more', arm: 'AP-DUE', want: /carrying an audience change passed/, fn: 'public.hr_chat_immutable()',
    find: "     and (to_jsonb(new) - 'from_name') = (to_jsonb(old) - 'from_name')\n",
    replace: "     and new.id = old.id and new.channel = old.channel and new.from_id is not distinct from old.from_id\n     and new.body = old.body and new.mentions is not distinct from old.mentions and new.created_at = old.created_at\n" },
  { name: 'keep_after_partial', arm: 'AP-KEEP', want: /Keep after rows had moved answered/, fn: 'public.hr_account_keep(uuid)',
    find: 'and d.purge_started_at is not null) then', replace: 'and false) then' },
  { name: 'started_outside_step', arm: 'AP-KEEP', want: /failed and rolled back left the purge marked started|only failed blocked Keep/, fn: 'public.hr_account_purge_run()',
    find: '  if found then\n    loop\n', replace: '  if found then\n    update public.hr_account_deletions set purge_started_at = coalesce(purge_started_at, now()) where user_id = r.user_id;\n    loop\n' },
  { name: 'clan_before_ledger', arm: 'AP-KEEP', want: /already touched the clan/, fn: 'public.hr_account_purge(uuid)',
    find: '  -- (1) THE LEDGER, IN BATCHES, BEFORE ANYTHING ELSE.', replace: '  update public.clan_members set role = \'member\' where user_id = p_user;\n  -- (1) THE LEDGER, IN BATCHES, BEFORE ANYTHING ELSE.' },
  { name: 'mark_at_request', arm: 'AP-BAN', want: /the request filed a ban mark/, fn: 'public.hr_account_delete_request(text,uuid)',
    find: '    update public.hr_account_deletions set ban_mark = public.hr_ban_mark((select u.email from auth.users u where u.id = v_uid))\n     where user_id = v_uid;\n',
    replace: '    insert into public.hr_ban_marks (mark, banned_at) values (public.hr_ban_mark((select u.email from auth.users u where u.id = v_uid)), now()) on conflict do nothing;\n' },
  { name: 'mark_after_unban', arm: 'AP-BAN', want: /unbanned before its purge left a ban mark/, fn: 'public.hr_account_purge(uuid)',
    find: '  -- THE BAN STAYS WITH THE EMAIL, before the email goes',
    replace: '  insert into public.hr_ban_marks (mark, banned_at) select v_d.ban_mark, now() where v_d.ban_mark is not null on conflict do nothing;\n  -- THE BAN STAYS WITH THE EMAIL, before the email goes' },
  { name: 'request_mark_dropped', arm: 'AP-BAN', want: /the email it had at the request was not marked/, fn: 'public.hr_account_purge(uuid)',
    find: 'unnest(array[v_mark, v_d.ban_mark])', replace: 'unnest(array[v_mark])' },
  { name: 'column_grant_missed', arm: 'AP-ANON', want: /a column grant survived 1277/,
    file: (t) => t.split('has_any_column_privilege').join('has_table_privilege').replace(/    for k in select a\.attname[\s\S]*?end loop;\n/, '') },
  { name: 'column_unjudged', arm: 'AP-CLASS', want: /chat_messages\.from_id .*is not in hr_account_data_map/,
    sql: "delete from public.hr_account_data_map where tbl = 'chat_messages' and col = 'from_id'",
    undo: "insert into public.hr_account_data_map (tbl, col, purge, export, why) values ('chat_messages', 'from_id', 'delete', 'own', 'restored by --mutate')" },
];
async function mutate(db) {
  let escaped = 0;
  for (const m of MUTANTS) {
    let def = null;
    if (m.fn) {
      def = String(await one(db, 'select pg_get_functiondef($1::regprocedure)', [m.fn])).split('\r').join('');
      if (def.split(m.find).length !== 2) { console.error(`HARNESS: ${m.fn} has no single ${JSON.stringify(m.find.slice(0, 70))}`); process.exit(2); }
      await db.exec(def.replace(m.find, () => m.replace));
    } else if (m.file) {
      const t = anonSql().split('\r').join('');
      ANON_SQL = m.file(t);
      if (ANON_SQL === t || ANON_SQL.includes('revoke select (%I)')) { console.error(`HARNESS: ${m.name} planted nothing in 1277`); process.exit(2); }
    } else await db.exec(m.sql);
    let got;
    try { got = await ARMS[m.arm](db); } catch (e) { got = [m.arm + ' raised: ' + e.message]; }
    finally { if (m.file) ANON_SQL = null; else await db.exec(def || m.undo); }
    const hit = got.some((x) => m.want.test(x));
    if (!hit) escaped++;
    console.log(`  ${hit ? 'caught ' : 'ESCAPED'} ${m.name}: ${String(got[0] || 'every check held').slice(0, 160)}`);
  }
  console.log(escaped ? `account-privacy --mutate: ${escaped} ESCAPED` : `account-privacy --mutate: ${MUTANTS.length}/${MUTANTS.length} caught`);
  return escaped;
}

async function main() {
  const before = process.argv.includes('--before');
  const only = (process.argv.find((a) => a.startsWith('--arm=')) || '').slice(6);
  let db;
  try {
    let upTo;
    if (before) {
      const names = (await chainFiles()).map(([f]) => f);
      const i = names.findIndex((f) => /-signup-log-net\.sql$/.test(f));
      if (i < 1) throw new Error('cannot find this lane\'s first migration (*-signup-log-net.sql) in the chain');
      upTo = names[i - 1];
    }
    ({ db } = await bootReplay(upTo ? { upTo } : {}));
  } catch (e) { console.error('account-privacy: the chain would not replay: ' + String(e.message).slice(0, 600)); process.exit(2); }
  if (process.argv.includes('--mutate')) process.exit((await mutate(db)) ? 1 : 0);
  const bad = [], ran = [];
  for (const [name, arm] of Object.entries(ARMS)) {
    if (only && name !== only) continue;
    ran.push(name);
    let got;
    try { got = await arm(db); } catch (e) {
      if (!before && /^HARNESS/.test(e.message)) { console.error(name + ' ' + e.message); process.exit(2); }
      got = [`${name} raised: ${String(e.message).slice(0, 300)}`];
    }
    console.log((got.length ? '✗ ' : '✓ ') + name);
    bad.push(...got);
  }
  await db.close?.().catch?.(() => {});
  for (const p of bad) console.log('FAIL  ' + p);
  if (before) {
    const red = ran.filter((n) => bad.some((b) => b.startsWith(n) || b.startsWith(n.replace('AP-TEETH', 'AP-CLASS'))));
    console.log(`account-privacy --before: ${red.length}/${ran.length} arms red on the chain without this lane (${red.join(', ')})`);
    process.exit(red.length === ran.length ? 1 : 0);
  }
  console.log(bad.length ? `account-privacy: ${bad.length} FAILED` : 'account-privacy: green (' + ran.join(', ') + ')');
  process.exit(bad.length ? 1 : 0);
}

if (isMain(import.meta.url)) main().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(2); });
