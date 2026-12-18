#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/launch-wipe.local.mjs — THE BETA'S DECLARED WIPE AND ITS OPENING, AS ONE RUNBOOK THAT RUNS (Tyler, 2026-12-17).
//
//   node tools/launch-wipe.local.mjs rehearse [--from <dir>]   production copied out read-only, rebuilt on this PC, the whole procedure run
//                                                             on the copy, what goes and stays counted -> ~/.hearthrise/launch/rehearsal.json
//   node tools/launch-wipe.local.mjs check                    read-only on production: is everything ready for `wipe`
//   node tools/launch-wipe.local.mjs wipe --go                ⚠ PRODUCTION: a fresh copy kept, then close, market off, both wipes, market on.
//                                                             The door stays SHUT after it (the allowlisted QA account can check the game)
//   node tools/launch-wipe.local.mjs open --go                ⚠ PRODUCTION: the door opens to every account. Never before OPENS_AT
//   node tools/launch-wipe.local.mjs --selftest               the refusals, on planted facts
//
// The order is 2027-02-25-character-wipe.sql's own; every write is one `node tools/apply-migration.mjs <file>`, and it stops at the first
// failure. A file that failed rolled back whole, so `wipe --go` runs again from the top: each step is a no-op once done.
// IRREVERSIBLE except by the daily backup or the copy this keeps. --go is refused in .claude/worktrees (CLAUDE.md §3.1), before its hour,
// and unless the rehearsal passed on these exact files.
// ci-step: client-guards | Launch wipe tool - every refusal it makes before the wipe
// ci-run: node tools/mutant-gate.mjs node tools/launch-wipe.local.mjs --selftest
// mutant-anchors: none — --selftest takes each refusal's fact away in turn; the SQL is proven by tests/char-wipe.mjs
// ════════════════════════════════════════════════════════════════════════
import { createHash } from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { isMain } from '../tests/_is-main.mjs';
import { bootReplay, ROOT } from '../tests/schema-replay.mjs';
import { liveSource, exportFrom, loadExport, restoreInto, kindRows } from './restore-drill.local.mjs';

export const OPENS_AT = Date.parse('2026-12-19T18:00:00Z');   // Saturday 12:00 PM Central, the hour the Discord post counts down to
export const WIPE_FROM = Date.parse('2026-12-19T02:00:00Z');   // Friday 8:00 PM Central (Tyler, 2026-12-17: wipe Friday, open Saturday)
export const STEPS = Object.freeze(['1304-beta-close.sql', '2027-02-14-market-off.sql', '2027-02-20-market-wipe.sql',
  '2027-02-25-character-wipe.sql', '2027-02-20-market-wipe-resume.sql', '2027-02-14-market-on.sql']);
export const OPEN_FILE = '1135-open-signups.sql';
const WIPE_KEY = 'character-wipe-2026-11';
const DIR = join(homedir(), '.hearthrise', 'launch');
const RECORD = join(DIR, 'rehearsal.json');
const text = (f) => readFileSync(join(ROOT, 'supabase', 'migrations', f), 'utf8').replace(/\r\n/g, '\n');
const filesHash = () => createHash('sha256').update([...STEPS, OPEN_FILE].map(text).join('\0')).digest('hex');

/** Why `verb` may not run, from facts: [why]. Pure. */
export function refusals(verb, f) {
  const out = [];
  if (f.worktree) out.push('--go runs from the Coordinator\'s checkout, never a lane worktree');
  if (verb === 'wipe') {
    if (f.now < WIPE_FROM) out.push(`too early: the wipe runs from ${new Date(WIPE_FROM).toISOString()}`);
    if (f.now >= OPENS_AT && f.wiped) out.push('the wipe is done and the opening has passed: running it again would only shut the door');
    if (f.rehearsed !== f.files) out.push('these files have not passed a rehearsal: run `rehearse` first');
    if (!(f.backupAgeH < 26)) out.push('no completed daily backup in the last 26 h');
    if (f.unknown.length) out.push('the wipe would refuse: ' + f.unknown.join(', '));
  } else {
    if (f.now < OPENS_AT) out.push(`too early: the doors open at ${new Date(OPENS_AT).toISOString()}`);
    if (!f.wiped) out.push('the wipe has not run: opening now would open the old game');
    if (!f.marketOn) out.push('the market is still off: finish `wipe --go` first');
  }
  return out;
}

async function facts(src) {
  const pre = execFileSync(process.execPath, [join(ROOT, 'tests', 'char-wipe.mjs'), '--preflight-sql'], { encoding: 'utf8', maxBuffer: 1 << 24 });
  const rows = await src.read(pre.split('\n').filter((l) => !l.startsWith('--')).join('\n').trim().replace(/;$/, ''));
  const [s] = await src.read(`select (select count(*) from public.hr_wipe_log where wipe_key = '${WIPE_KEY}')::int as wiped,
    (select enabled from public.hr_market_config) as market_on, (select enabled from public.hr_flags where key = 'closed_mode') as closed,
    (select count(*) from public.player_state)::int as heroes, (select count(*) from auth.users)::int as accounts`);
  const b = (await src.api('projects/nezapsylztqbbwuwembx/database/backups')).body?.backups || [];
  const newest = Math.max(0, ...b.filter((x) => x.status === 'COMPLETED').map((x) => Date.parse(x.inserted_at)));
  return { now: Date.now(), worktree: /[\\/]\.claude[\\/]worktrees[\\/]/.test(ROOT + '/'), files: filesHash(),
    rehearsed: existsSync(RECORD) ? JSON.parse(readFileSync(RECORD, 'utf8')).files : null, backupAgeH: (Date.now() - newest) / 3600e3,
    wiped: s.wiped === 1, marketOn: s.market_on === true, closed: s.closed === true, heroes: s.heroes, accounts: s.accounts,
    /* step 0 closes the door itself, and a finished wipe is a re-run's no-op: neither is a blocker here */
    unknown: rows.filter((r) => !['closed_mode off', 'already wiped'].includes(r.what) && !(s.wiped === 1)).map((r) => `${r.what} ${r.what_table}`) };
}

async function copyOut(src, tag) {
  const dir = join(DIR, `${tag}-${new Date().toISOString().replace(/[:.]/g, '-')}`);
  mkdirSync(dir, { recursive: true });
  const ex = await exportFrom(src, dir);
  const bad = ex.pages.filter((p) => p.n !== p.want_n || p.h !== p.want_h);
  if (bad.length) throw new Error('launch-wipe: the copy does not add up: ' + bad.map((p) => p.t).join(', '));
  return { dir, ex };
}

const COUNT = (t) => `select count(*)::int as n from ${t}`;
async function rehearse(from) {
  const { dir } = from ? { dir: from } : await copyOut(liveSource(), 'rehearsal');
  const ex = loadExport(dir);
  const { db } = await bootReplay({ liveCalendar: true });
  await restoreInto(db, dir);
  const n = async (t) => (await db.query(COUNT(t))).rows[0].n;
  const KEPT = ['auth.users', 'public.profiles', 'public.friend_links', 'public.friend_requests', 'public.chat_blocks', 'public.bug_reports',
    'public.hr_bans', 'public.beta_signup_log', 'public.account_crowns', 'public.account_looks', 'public.hr_items', 'public.hr_hunts'];
  const before = {}; for (const t of KEPT) before[t] = await n(t);
  const red = [];
  for (const f of [...STEPS, OPEN_FILE]) {
    try { await db.exec('begin;\n' + text(f) + '\ncommit;'); console.log('  ok   ' + f); } catch (e) {
      await db.exec('rollback'); console.log(`  RED  ${f}: ${String(e.message).split('\n')[0]}`); red.push(f); break;
    }
  }
  const log = (await db.query(`select removed from public.hr_wipe_log where wipe_key = $1`, [WIPE_KEY])).rows[0]?.removed || {};
  if (!red.length) {
    for (const t of ['player_state', 'player_inventory', 'account_wallet', 'account_bank', 'trait_pieces', 'hunt_sessions', 'character_names', 'market_listings', 'leaderboard_ranked']) {
      if (await n('public.' + t)) red.push(`${t} is not empty`);
    }
    for (const t of KEPT) if ((await n(t)) !== before[t]) red.push(`${t}: ${before[t]} before, ${await n(t)} after`);
    const a = (await db.query(`select public.hr_admitted('00000000-0000-4000-8000-0000000013ff') as open, (select enabled from public.hr_market_config) as market`)).rows[0];
    if (!a.open) red.push('a new account is not admitted after the opening');
    if (!a.market) red.push('the market is off after the procedure');
  }
  const gone = Object.entries(log).filter(([, v]) => Number(v) > 0).sort((x, y) => y[1] - x[1]);
  console.log(`\nON A COPY OF PRODUCTION (${kindRows(ex.rows, 'env').length} heroes, export in ${dir}):`);
  console.log('  goes:  ' + (gone.map(([t, v]) => `${t} ${v}`).join(', ') || 'nothing recorded'));
  console.log('  stays: ' + KEPT.map((t) => `${t.replace('public.', '')} ${before[t]}`).join(', '));
  for (const r of red) console.log('  RED ' + r);
  if (!red.length) { mkdirSync(DIR, { recursive: true }); writeFileSync(RECORD, JSON.stringify({ at: new Date().toISOString(), files: filesHash(), gone: log, kept: before }, null, 2)); }
  console.log(red.length ? 'rehearsal RED' : 'rehearsal green');
  await db.close();
  return red.length ? 1 : 0;
}

function apply(f) {
  console.log(`\n── ${f}`);
  const r = spawnSync(process.execPath, [join(ROOT, 'tools', 'apply-migration.mjs'), f], { stdio: 'inherit' });
  if (r.status !== 0) throw new Error(`STOPPED at ${f} (it rolled back whole). Production: the steps above are applied, this one and those after are not. Undo the close with ${OPEN_FILE}.`);
}

async function main() {
  const [verb] = process.argv.slice(2);
  const go = process.argv.includes('--go');
  if (verb === 'rehearse') { const i = process.argv.indexOf('--from'); return rehearse(i > 0 ? process.argv[i + 1] : null); }
  if (!['check', 'wipe', 'open'].includes(verb)) { console.error('usage: rehearse [--from dir] | check | wipe --go | open --go | --selftest'); return 2; }
  const src = liveSource();
  const f = await facts(src);
  console.log(JSON.stringify({ ...f, now: new Date(f.now).toISOString(), backupAgeH: +f.backupAgeH.toFixed(1) }, null, 1));
  const why = refusals(verb === 'open' ? 'open' : 'wipe', f);
  for (const w of why) console.log('  NOT READY: ' + w);
  if (verb === 'check') return why.length ? 1 : 0;
  if (why.length || !go) { console.log(go ? 'refused' : 'dry run: nothing changed (--go runs it)'); return why.length ? 1 : 0; }
  if (verb === 'open') { apply(OPEN_FILE); } else {
    if (!f.wiped) console.log('pre-wipe copy kept in ' + (await copyOut(src, 'pre-wipe')).dir);
    for (const s of STEPS) apply(s);
  }
  const a = await facts(src);
  const ok = verb === 'open' ? a.wiped && !a.closed && a.marketOn : a.wiped && a.closed && a.marketOn && a.heroes === 0 && a.accounts === f.accounts;
  console.log(`\n${ok ? 'DONE' : 'CHECK BY HAND'}: wiped ${a.wiped}, door ${a.closed ? 'shut' : 'open'}, market ${a.marketOn ? 'on' : 'off'}, heroes ${a.heroes}, accounts ${a.accounts}`);
  return ok ? 0 : 1;
}

function selftest() {
  const W = { now: WIPE_FROM, worktree: false, files: 'h', rehearsed: 'h', backupAgeH: 8, unknown: [], wiped: false, marketOn: true };
  const O = { ...W, now: OPENS_AT, wiped: true };
  const cases = [['wipe', {}, 0], ['wipe', { worktree: true }, 1], ['wipe', { now: WIPE_FROM - 1 }, 1], ['wipe', { rehearsed: null }, 1],
    ['wipe', { rehearsed: 'other' }, 1], ['wipe', { backupAgeH: 30 }, 1], ['wipe', { backupAgeH: NaN }, 1], ['wipe', { unknown: ['on no list x'] }, 1], ['wipe', { now: OPENS_AT, wiped: true }, 1], ['wipe', { now: OPENS_AT - 1, wiped: true }, 0],
    ['open', {}, 0], ['open', { now: OPENS_AT - 1 }, 1], ['open', { wiped: false }, 1], ['open', { marketOn: false }, 1], ['open', { worktree: true }, 1]];
  const bad = cases.filter(([v, d, want]) => refusals(v, { ...(v === 'open' ? O : W), ...d }).length !== want);
  for (const b of bad) console.log('  RED ' + JSON.stringify(b));
  console.log(bad.length ? 'launch-wipe selftest RED' : `launch-wipe selftest green: ${cases.length} cases`);
  return bad.length ? 1 : 0;
}

if (isMain(import.meta.url)) {
  (process.argv.includes('--selftest') ? Promise.resolve(selftest()) : main()).then((c) => process.exit(c), (e) => { console.error(String(e.stack || e)); process.exit(2); });
}
