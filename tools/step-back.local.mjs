#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/step-back.local.mjs — THE WAY BACK FOR A RELEASE THAT CHANGES TABLES: A SMALL COPY BEFORE IT, ONE COMMAND AFTER. DRY RUN UNLESS --go.
//
//   node tools/step-back.local.mjs keep --release <name> --from <main sha> --to <release sha> [--go]
//        right before the release's first file: a copy, inside the database, of every definition and of the rows its files rewrite (under a second)
//   node tools/step-back.local.mjs status             what is kept, and since when (read only)
//   node tools/step-back.local.mjs back [--try|--go]  tables, rows and functions as they stood, in one transaction (about a second; every save waits
//        for it). --try does it all, checks it and rolls it back: nothing changes. The engine goes back right after (tools/rollback.local.mjs edge)
//   node tools/step-back.local.mjs drop [--go]        the copy deleted: once the release has stood for a few days, or before the next keep
//   node tools/step-back.local.mjs give-back [--go]   once the release is on again: the new items the step back set aside go to their owners' Storage
//   node tools/step-back.local.mjs sql keep|back|give-back ...  prints the script and sends nothing, for a rehearsal on a local copy
//
// Players keep every hunt, item and coin since the release. What cannot come back is in docs/design/restore-runbook.md, A3. Coordinator only: it
// writes to production, so --go and --try are refused in a lane worktree (tools/hooks/bash-guard.mjs denies them too). tests/step-back.mjs proves it.
// ════════════════════════════════════════════════════════════════════════
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { inWorktree } from './ship-release.local.mjs';
import { catalogueTables, keepSql, backSql, giveBackSql, KEPT_QUERY, ASIDE_QUERY, ASIDE_SCHEMA, DROP_SQL, KEEP_SCHEMA } from './lib/step-back.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const URL_Q = 'https://api.supabase.com/v1/projects/nezapsylztqbbwuwembx/database/query';
const TRIED = 'STEP BACK TRIED';
const argv = process.argv.slice(2);
const opt = (k) => { const i = argv.indexOf(`--${k}`); return i >= 0 ? argv[i + 1] : ''; };
const go = argv.includes('--go');

async function q(query, readOnly = false) {
  const token = readFileSync(join(homedir(), '.supabase-token'), 'utf8').trim();
  const r = await fetch(URL_Q, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(readOnly ? { query: `begin read only; ${query};`, read_only: true } : { query }) });
  const text = await r.text();
  if (!r.ok) throw new Error(`HTTP ${r.status}: ${text.slice(0, 1200)}`);
  return JSON.parse(text);
}

/** The server files the release adds, and the catalogue tables they rewrite. */
function releaseTables() {
  const from = opt('from'), to = opt('to'), release = opt('release');
  if (!from || !to || !release) throw new Error('keep wants --release <name> --from <main sha> --to <release sha>');
  const git = (...a) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28 });
  const files = git('diff', '--name-only', '--diff-filter=A', from, to, '--', 'supabase/migrations').split('\n').filter((f) => f.endsWith('.sql'));
  if (!files.length) throw new Error(`no server file is new between ${from} and ${to}: nothing to keep`);
  return { release, files, tables: catalogueTables(files.map((f) => git('show', `${to}:${f}`))) };
}

async function kept() {
  const [has] = await q(`select to_regnamespace('${KEEP_SCHEMA}') is not null as has`, true);
  return has.has ? (await q(KEPT_QUERY, true))[0].kept : null;
}

async function main() {
  const [cmd, what] = argv;
  if (cmd === 'sql') { console.log(what === 'back' ? backSql() : what === 'give-back' ? giveBackSql() : keepSql(releaseTables())); return 0; }
  if (!['keep', 'status', 'back', 'give-back', 'drop'].includes(cmd)) { console.error('usage: node tools/step-back.local.mjs keep | status | back | give-back | drop | sql   (the header says more)'); return 2; }
  if ((go || argv.includes('--try')) && inWorktree(process.cwd())) { console.error('This writes to production: it runs from the Coordinator\'s checkout, never a lane worktree (CLAUDE.md §3.1)'); return 2; }
  const now = await kept();
  console.log(now ? `kept: ${JSON.stringify(now)}` : 'kept: nothing');
  const [aside] = await q(`select to_regclass('${ASIDE_SCHEMA}.rows') is not null as has`, true);
  const waiting = aside.has ? await q(ASIDE_QUERY, true) : [];
  for (const w of waiting) console.log(`set aside for their owners: ${JSON.stringify(w)}`);
  if (cmd === 'status') return 0;
  if (cmd === 'give-back') {
    if (!waiting.length) { console.log('Nothing is set aside.'); return 0; }
    if (!go) { console.log('Dry run. Add --go once the release that brought these items is on again.'); return 0; }
    console.log(`GIVEN BACK: ${JSON.stringify(await q(giveBackSql()))}`); return 0;
  }
  if (cmd === 'keep') {
    if (now) { console.error('A copy is already there. Delete it first (drop --go) if that release is settled.'); return 1; }
    const r = releaseTables();
    console.log(`${r.release}: ${r.files.length} server files, ${r.tables.length} catalogue tables:\n  ${r.tables.join(' ')}`);
    if (!go) { console.log('Dry run. Add --go to take the copy.'); return 0; }
    await q(keepSql(r));
    console.log(`KEPT: ${JSON.stringify(await kept())}`);
    return 0;
  }
  if (!now) { console.error('Nothing is kept, so there is nothing to go back to.'); return 1; }
  if (cmd === 'drop') {
    if (!go) { console.log('Dry run. Add --go to delete the copy: the release then has no step back.'); return 0; }
    await q(DROP_SQL); console.log('DROPPED'); return 0;
  }
  if (argv.includes('--try')) {
    try { await q(`${backSql()}\ndo $try$ begin raise exception '${TRIED}: %', (select said from sb_said); end $try$;`); } catch (e) {
      if (!e.message.includes(TRIED)) throw e;
      console.log(`${e.message.slice(e.message.indexOf(TRIED), 1200)}\nIt all reads back as kept. Rolled back: nothing changed.`); return 0;
    }
    throw new Error('the try did not roll back: read status now');
  }
  if (!go) { console.log('Dry run. --try runs it and rolls it back; --go does it.'); return 0; }
  console.log(`STEPPED BACK: ${JSON.stringify(await q(backSql()))}\nNow the engine, at once: node tools/rollback.local.mjs edge --go   then the site: node tools/rollback.local.mjs client --go`);
  return 0;
}
main().then((c) => { process.exitCode = c; }, (e) => { console.error('FAILED:', e.message); process.exitCode = 1; });
