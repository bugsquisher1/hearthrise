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
//                                   anywhere else is tried again on the three versions without what --write writes: the regions, the jobs' order
//                                   and the gate's needs, and without the job notes (a branch from before 2027-01-01 meets one in every
//                                   region). What still meets is a person's, and the file is left as it was
//   the balance registries          tools/balance-program/levers.json and graph.json, their docs' tables, graph-findings.json (which its tool
//                                   only ever shortens: a finding the merge adds is still red)
// A tool reads the source, so nothing is written while any other file still holds a conflict. The files' own checks judge the result:
// this never lowers, accepts or re-measures anything.
// Its reader is proved by tests/merge-records.mjs (MR-4).
// Exit: 0 settled, or nothing to settle · 1 a person's conflict is left, or a tool failed · 2 not in a repository.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMain } from '../tests/_is-main.mjs';
import { isOpen, isClose, stripRegions } from './lib/ci-register.mjs';
import { oneByOne } from './lib/side-by-side.mjs';
import { GATE_JOB } from './lib/release-proof.mjs';
import { NOTES_FILE, liftNotes, addNotes } from './lib/job-notes.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const WORKFLOW = '.github/workflows/smoke.yml';
/* each group's files, the marks its generated parts stand between (null: the whole file is generated) and the commands that write them, in order */
const DOC_MARKS = { open: /^<!-- (GENERATED|graph):/, close: /^<!-- (END GENERATED|\/graph):/ };
export const GROUPS = Object.freeze([
  { files: { [WORKFLOW]: { open: isOpen, close: isClose }, 'tests/ci-shape.baseline.json': null }, run: [['tests/ci-shape.mjs', '--write']] },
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

/* the jobs by name and the gate's needs emptied: --write puts both as they go (CI-SHAPE-12, -18), so a job one side moved is no conflict. */
function inOrder(text) {
  const [head, ...jobs] = text.slice(text.indexOf('\njobs:\n') + 1).split(/^(?= {2}[A-Za-z0-9_-]+:\s*$)/m);
  const needless = (j) => (j.startsWith(`  ${GATE_JOB}:`) ? j.replace(/^ {4}needs: \[.*\]$/m, '    needs: []') : j);
  return text.slice(0, text.indexOf('\njobs:\n') + 1) + head + jobs.map((j) => needless(j).trimEnd() + '\n\n').sort().join('');
}

/**
 * smoke.yml from its three versions with what the tools write taken out of each: { text, notes }, the merged file without its regions and the
 * job notes their side has and the base had not; null when people's own lines still meet.
 */
export function joinWorkflow(base, ours, theirs) {
  const bare = (t) => { const v = liftNotes(stripRegions(oneByOne(t.replace(/\r\n/g, '\n')))); return { ...v, text: inOrder(v.text) }; };
  const [b, o, t] = [base, ours, theirs].map(bare), dir = mkdtempSync(join(tmpdir(), 'hr-settle-'));
  try {
    const paths = [['ours', o], ['base', b], ['theirs', t]].map(([name, v]) => { const p = join(dir, name); writeFileSync(p, v.text); return p; });
    const r = spawnSync('git', ['merge-file', '-p', '-q', ...paths], { encoding: 'utf8', maxBuffer: 64 << 20 });
    if (r.status !== 0) return null;
    const added = (v) => [...v.notes].map(([job, lines]) => [job, lines.filter((l) => !(b.notes.get(job) || []).includes(l))]);
    return { text: r.stdout, notes: [...added(o), ...added(t)].filter(([, lines]) => lines.length) };
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

/** The commands a side added, or both sides kept, that the result doesn't run: a step written by hand inside a region goes with it. Pure. */
export function lostCommands(base, ours, theirs, result) {
  const cmds = (t) => new Set(t.split(/\r?\n/).map((l) => l.trim().replace(/^(?:- )?run: /, '')).filter((l) => /^(?:node|bash) /.test(l)));
  const [b, o, t, r] = [base, ours, theirs, result].map(cmds);
  return [...new Set([...o, ...t])].filter((c) => !r.has(c) && (!b.has(c) || (o.has(c) && t.has(c))));
}

const git = (...args) => spawnSync('git', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 << 20 });

function settle() {
  const ls = git('diff', '--name-only', '--diff-filter=U', '-z');
  if (ls.status !== 0) { console.error('settle-merge: ' + (ls.stderr || 'git would not run').trim()); return 2; }
  const open = ls.stdout.split('\0').filter(Boolean);
  if (!open.length) { console.log('settle-merge: no file is in conflict'); return 0; }
  const mine = new Set(GROUPS.flatMap((g) => Object.keys(g.files)));
  const persons = open.filter((f) => !mine.has(f)), ready = new Map();
  let notes = [];
  for (const f of open.filter((x) => mine.has(x))) {
    const marks = GROUPS.find((g) => f in g.files).files[f];
    if (!marks) { const o = git('show', ':2:' + f); if (o.status !== 0) persons.push(f + ' (one side deleted it)'); else ready.set(f, o.stdout); continue; }
    const text = readFileSync(join(ROOT, f), 'utf8'), r = settleRegions(text, marks);
    const [b, o, t] = f === WORKFLOW && r.left.length ? [1, 2, 3].map((n) => git('show', ':' + n + ':' + f)) : [];
    const joined = b && ![b, o, t].some((x) => x.status !== 0) ? joinWorkflow(b.stdout, o.stdout, t.stdout) : null;
    if (joined) { ready.set(f, joined.text); notes = joined.notes; } else if (r.left.length || !text.includes('<<<<<<< ')) persons.push(f + (r.left.length ? ' (line ' + r.left.join(', ') + ')' : '')); else ready.set(f, r.text);
  }
  if (persons.length) {
    console.log('settle-merge: settle these first, then run this again' + (ready.size ? ' for ' + [...ready.keys()].join(', ') : '') + ':');
    for (const f of persons) console.log('  ' + f);
    return 1;
  }
  const sidesText = [1, 2, 3].map((n) => git('show', ':' + n + ':' + WORKFLOW).stdout);
  for (const [f, text] of ready) writeFileSync(join(ROOT, f), text);
  if (notes.length) writeFileSync(join(ROOT, NOTES_FILE), addNotes(readFileSync(join(ROOT, NOTES_FILE), 'utf8'), notes));
  for (const g of GROUPS.filter((x) => Object.keys(x.files).some((f) => ready.has(f)))) {
    for (const cmd of g.run) {
      const r = spawnSync(process.execPath, cmd, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 << 20 });
      if (r.status !== 0) { console.error('settle-merge: node ' + cmd.join(' ') + ' failed\n' + (r.stderr || r.stdout).trim().split('\n').slice(-8).join('\n')); return 1; }
    }
    const add = git('add', '--', ...Object.keys(g.files), ...(WORKFLOW in g.files ? [NOTES_FILE] : []));
    if (add.status !== 0) { console.error('settle-merge: ' + add.stderr.trim()); return 1; }
    console.log('✓ ' + Object.keys(g.files).filter((f) => ready.has(f)).join(', ') + ': written by ' + g.run.map((c) => 'node ' + c.join(' ')).join(', then '));
  }
  if (ready.has(WORKFLOW)) {
    const lost = lostCommands(...sidesText, readFileSync(join(ROOT, WORKFLOW), 'utf8'));
    if (lost.length) { console.error('settle-merge: a side runs these and the result does not. Give each a header or a place outside the region:\n  ' + lost.join('\n  ')); return 1; }
  }
  console.log('settle-merge: nothing is left in conflict. Commit the merge');
  return 0;
}

if (isMain(import.meta.url)) process.exit(settle());
