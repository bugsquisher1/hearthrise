#!/usr/bin/env node
/**
 * Coordinator one-screen tool (CLAUDE.md §9, local only, no secrets): re-seed tests/live-hash-drift.baseline.json after a
 * staged-SQL merge WITHOUT losing the STAGED whys. `live-hash-drift --write --no-live` resets every divergent entry's `why`
 * to a "REVIEW <date>" placeholder; this keeps a backup, writes, restores each old why whose sig and replay md5 are
 * unchanged, writes a STAGED why from `touched_by` for a new divergence, then runs the guard and apply-order-honesty.
 *
 *   node tools/live-hash-reseed.local.mjs [--release vX.Y.Z]
 *
 * The release defaults to the set branch's own name (set/vX.Y.Z); off a set branch, --release is required.
 * A new divergence is called STAGED only when the last file that wrote the function is itself STAGED. After an APPLIED one the server was
 * changed by something else, and that is left as REVIEW: a person reads it (January 5 plan, 2026-12-29).
 * Exit 0 only when the guard and apply-order-honesty both exit 0. Never touches production (--no-live only).
 */
// ci-step: client-guards | Live hash reseed calls STAGED only what a staged file wrote last
// ci-run: node tools/mutant-gate.mjs node tools/live-hash-reseed.local.mjs --selftest
// mutant-anchors: none — --selftest plants each wrong rule itself
import { readFileSync, writeFileSync, copyFileSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BASE = join(ROOT, 'tests', 'live-hash-drift.baseline.json');
/** The staged files behind a new divergence, oldest first, or null when the last file to write it is applied or has no note. Pure. */
export function stagedBehind(touched, noteOf) {
  const files = (touched || []).filter((f) => /^\d{4}-/.test(f) && !/^20\d\d-\d\d-\d\d-/.test(f)), staged = files.filter((f) => /^STAGED\b/.test(noteOf(f)));
  return staged.length && staged.at(-1) === (touched || []).at(-1) ? staged : null;
}
const noteOf = (f) => { const p = join(ROOT, 'supabase', 'migration-notes', f + '.json'); return existsSync(p) ? String(JSON.parse(readFileSync(p, 'utf8')).note || '') : ''; };
if (process.argv.includes('--selftest')) {
  const notes = { '3590-a.sql': 'APPLIED 2026-12-28', '3600-b.sql': 'STAGED, NOT APPLIED', '3601-c.sql': 'STAGED' }, note = (f) => notes[f] || '';
  const bites = (fn) => [
    fn(['3590-a.sql', '3600-b.sql', '3601-c.sql'], note)?.join() === '3600-b.sql,3601-c.sql' ? '' : 'the staged files alone are named',
    fn(['3600-b.sql', '3590-a.sql'], note) === null ? '' : 'an applied file wrote it last, and it is called STAGED',
    fn(['3600-b.sql', '3700-none.sql'], note) === null ? '' : 'a file with no note wrote it last, and it is called STAGED',
    fn(['3600-b.sql', '2026-12-01-old.sql'], note) === null ? '' : 'an old dated file wrote it last, and it is called STAGED',
    fn(undefined, note) === null ? '' : 'nothing wrote it, and it is called STAGED'].filter(Boolean);
  const planted = [['any numbered file is staged', (t) => (t || []).filter((f) => /^\d{4}-/.test(f))], ['one staged file anywhere is enough', (t, n) => { const x = (t || []).filter((f) => /^STAGED/.test(n(f))); return x.length ? x : null; }], ['nothing is ever staged', () => null]];
  const reds = bites(stagedBehind), missed = planted.filter(([, fn]) => !bites(fn).length).map(([n]) => n);
  for (const m of [...reds, ...missed.map((n) => 'MISSED ' + n)]) console.log('  ✗ ' + m);
  console.log(reds.length || missed.length ? 'live-hash-reseed --selftest: RED' : 'live-hash-reseed --selftest: STAGED only where a staged file wrote last; ' + planted.length + '/' + planted.length + ' planted faults caught');
  process.exit(reds.length || missed.length ? 1 : 0);
}
const at = process.argv.indexOf('--release');
const branch = spawnSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).stdout?.trim() || '';
const onSet = /^set\/(v\d+\.\d+\.\d+)$/.exec(branch);
const release = at > 0 ? process.argv[at + 1] : onSet ? onSet[1] : null;
if (!release) { console.error(`live-hash-reseed: name the release with --release vX.Y.Z (branch "${branch}" is not set/vX.Y.Z)`); process.exit(2); }
const run = (args) => spawnSync(process.execPath, args, { cwd: ROOT, encoding: 'utf8' });

const backup = join(tmpdir(), `live-hash-backup-${Date.now()}.json`);
copyFileSync(BASE, backup);
const w = run(['tests/live-hash-drift.mjs', '--write', '--no-live']);
if (w.status !== 0) { console.error(w.stdout + w.stderr); console.error(`--write exited ${w.status}; backup at ${backup}`); process.exit(1); }

const now = JSON.parse(readFileSync(BASE, 'utf8'));
const old = JSON.parse(readFileSync(backup, 'utf8'));
const bySig = new Map(old.functions.map((e) => [e.sig, e]));
let restored = 0, written = 0; const left = [];
for (const e of now.functions) {
  if (!(typeof e.why === 'string' && /^REVIEW\b/.test(e.why))) continue;
  const o = bySig.get(e.sig);
  if (o && o.why && !/^REVIEW\b/.test(o.why) && o.replay && e.replay && o.replay.md5 === e.replay.md5) { e.why = o.why; restored++; continue; }
  const files = stagedBehind(e.touched_by, noteOf);
  if (files) {
    e.why = `STAGED for the ${release} release by ${files.join(', ')} (production frozen on the live version; staged server changes apply together at the release). Live is the current body${e.live ? '' : ' (absent on production)'}, replay is the staged body from ${files[files.length - 1]}.`;
    written++; continue;
  }
  left.push(e.sig);
}
writeFileSync(BASE, JSON.stringify(now, null, 2) + '\n');
console.log(`restored ${restored}, written ${written}${left.length ? `, LEFT as REVIEW (write a why by hand): ${left.join('; ')}` : ''}`);

const g = run(['tests/live-hash-drift.mjs', '--no-live']);
const a = run(['tests/apply-order-honesty.mjs']);
console.log(`live-hash-drift --no-live: ${g.status}   apply-order-honesty: ${a.status}`);
if (g.status !== 0) console.error(g.stdout.split('\n').filter((l) => /RED|✗/.test(l)).slice(0, 10).join('\n'));
if (a.status !== 0) console.error(a.stdout.split('\n').slice(-6).join('\n'));
process.exit(g.status === 0 && a.status === 0 && !left.length ? 0 : 1);
