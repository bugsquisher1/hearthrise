#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/settle-merge.mjs — THE GENERATED FILES A MERGE STOPPED ON, WRITTEN AGAIN BY THEIR OWN TOOLS (2026-12-24).
//
//   node tools/settle-merge.mjs            in a merge that stopped: settles every generated file below, stages it, and lists what is
//                                          left for a person. Run it again after the last source conflict is settled
//
// Most records merge by themselves (.gitattributes merge=union). These few can't: a workflow's steps and a registry's nested rows would
// be woven together. Nothing in them is anybody's work, so either side is taken and the file's own tool writes it from the merged tree:
//   .github/workflows/smoke.yml     only the hunks wholly inside a SELF-REGISTERED region (the guards' headers write those); a conflict
//                                   anywhere else in the file is a person's, and the file is left as it was
//   the balance registries          tools/balance-program/levers.json and graph.json, their docs' tables, graph-findings.json (which its tool
//                                   only ever shortens: a finding the merge adds is still red)
// A tool reads the source, so nothing is written while any other file still holds a conflict. The files' own checks judge the result:
// this never lowers, accepts or re-measures anything.
// Its reader is proved by tests/merge-records.mjs (MR-4).
// Exit: 0 settled, or nothing to settle · 1 a person's conflict is left, or a tool failed · 2 not in a repository.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMain } from '../tests/_is-main.mjs';
import { REGION_OPEN, REGION_CLOSE } from './lib/ci-register.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const WORKFLOW = '.github/workflows/smoke.yml';
/* each group's files, the marks its generated parts stand between (null: the whole file is generated) and the commands that write them, in order */
const DOC_MARKS = { open: /^<!-- (GENERATED|graph):/, close: /^<!-- (END GENERATED|\/graph):/ };
export const GROUPS = Object.freeze([
  { files: { [WORKFLOW]: { open: (l) => l === REGION_OPEN, close: (l) => l === REGION_CLOSE }, 'tests/ci-shape.baseline.json': null }, run: [['tests/ci-shape.mjs', '--write']] },
  { files: { 'tools/balance-program/levers.json': null, 'docs/design/balance-baseline/02-lever-registry.md': DOC_MARKS,
    'tools/balance-program/graph.json': null, 'tools/balance-program/graph-findings.json': null, 'docs/design/balance-baseline/09-model-graph.md': DOC_MARKS },
  run: [['tools/balance-program/levers.mjs', '--write'], ['tools/balance-program/graph.mjs', '--write']] },
]);
const hits = (mark, l) => (typeof mark === 'function' ? mark(l) : mark.test(l));

/**
 * `text` with every conflict hunk that stands wholly between the marks resolved to our side: { text, left }, `left` the line numbers of the
 * hunks that do not (their file is a person's). A mark inside a hunk makes it a person's: which region it is in depends on the side. Pure.
 */
export function settleRegions(text, marks) {
  const out = [], left = [];
  let inside = false, side = null, start = 0, ours = [], marked = false;
  text.replace(/\r\n/g, '\n').split('\n').forEach((l, i) => {
    if (side === null) {
      if (l.startsWith('<<<<<<< ')) { side = 'ours'; start = i + 1; ours = []; marked = false; return; }
      if (hits(marks.open, l)) inside = true; else if (hits(marks.close, l)) inside = false;
      out.push(l);
      return;
    }
    if (l.startsWith('>>>>>>> ')) { if (!inside || marked) left.push(start); else out.push(...ours); side = null; return; }
    if (l.startsWith('||||||| ')) { side = 'base'; return; }
    if (l === '=======') { side = 'theirs'; return; }
    if (hits(marks.open, l) || hits(marks.close, l)) marked = true;
    if (side === 'ours') ours.push(l);
  });
  if (side !== null) left.push(start);
  return { text: out.join('\n'), left };
}

const git = (...args) => spawnSync('git', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 << 20 });

function settle() {
  const ls = git('diff', '--name-only', '--diff-filter=U', '-z');
  if (ls.status !== 0) { console.error('settle-merge: ' + (ls.stderr || 'git would not run').trim()); return 2; }
  const open = ls.stdout.split('\0').filter(Boolean);
  if (!open.length) { console.log('settle-merge: no file is in conflict'); return 0; }
  const mine = new Set(GROUPS.flatMap((g) => Object.keys(g.files)));
  const persons = open.filter((f) => !mine.has(f)), ready = new Map();
  for (const f of open.filter((x) => mine.has(x))) {
    const marks = GROUPS.find((g) => f in g.files).files[f];
    if (!marks) { const o = git('show', ':2:' + f); if (o.status !== 0) persons.push(f + ' (one side deleted it)'); else ready.set(f, o.stdout); continue; }
    const text = readFileSync(join(ROOT, f), 'utf8'), r = settleRegions(text, marks);
    if (r.left.length || !text.includes('<<<<<<< ')) persons.push(f + (r.left.length ? ' (line ' + r.left.join(', ') + ')' : '')); else ready.set(f, r.text);
  }
  if (persons.length) {
    console.log('settle-merge: settle these first, then run this again' + (ready.size ? ' for ' + [...ready.keys()].join(', ') : '') + ':');
    for (const f of persons) console.log('  ' + f);
    return 1;
  }
  for (const [f, text] of ready) writeFileSync(join(ROOT, f), text);
  for (const g of GROUPS.filter((x) => Object.keys(x.files).some((f) => ready.has(f)))) {
    for (const cmd of g.run) {
      const r = spawnSync(process.execPath, cmd, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 << 20 });
      if (r.status !== 0) { console.error('settle-merge: node ' + cmd.join(' ') + ' failed\n' + (r.stderr || r.stdout).trim().split('\n').slice(-8).join('\n')); return 1; }
    }
    const add = git('add', '--', ...Object.keys(g.files));
    if (add.status !== 0) { console.error('settle-merge: ' + add.stderr.trim()); return 1; }
    console.log('✓ ' + Object.keys(g.files).filter((f) => ready.has(f)).join(', ') + ': written by ' + g.run.map((c) => 'node ' + c.join(' ')).join(', then '));
  }
  console.log('settle-merge: nothing is left in conflict. Commit the merge');
  return 0;
}

if (isMain(import.meta.url)) process.exit(settle());
