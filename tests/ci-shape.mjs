// ════════════════════════════════════════════════════════════════════════
// tests/ci-shape.mjs — EVERY GUARD RUNS, IN EXACTLY ONE JOB
//
// ── WHY THIS EXISTS ─────────────────────────────────────────────────────────
// On 2026-09-07 the `smoke` workflow was split from ONE sequential job of 58
// commands into a MATRIX of five, so CI's wall clock is the slowest family
// rather than the sum (the b514 run took 50.2 min and was CANCELLED by its own
// timeout — a red build with no failing assertion in it).
//
// A split is the single easiest way to LOSE a guard. Before it, "is this guard
// in CI?" was answered by one list; after it, a step can be dropped while
// moving, land in two jobs and be paid for twice, or be added to a job while
// `run-ci-local` — which DERIVES its list from this file (CLAUDE.md §5) — stops
// enumerating it. None of those is visible in a green Actions page: four jobs
// go green and the fifth simply never had the step.
//
// This repository has shipped a guard that asserted nothing twelve times. So
// the split ships with the thing that would notice:
//
//   CI-SHAPE-1  the workflow parses, into more than one job, with no job name twice (GitHub refuses
//               such a file before any job starts: run 41009307704, a red with no jobs at all)
//   CI-SHAPE-2  every job declares timeout-minutes (a job with no budget can
//               hang for six hours and bill the whole account for it)
//   CI-SHAPE-3  every job checks out the repository
//   CI-SHAPE-4  no guard command runs in TWO jobs (paid for twice, and a red
//               one reads as two unrelated failures)
//   CI-SHAPE-5  no registered command has vanished from every job (LOST)
//   CI-SHAPE-6  no command runs that is not registered (UNREGISTERED)
//   CI-SHAPE-7  no command changed family without the record changing with it
//   CI-SHAPE-8  `run-ci-local --list` still enumerates every command in the
//               matrix — the local half of the gate cannot be weaker than CI
//   CI-SHAPE-9  every --mutate/--selftest command runs through the mutant gate
//               (`node tools/mutant-gate.mjs node tests/x.mjs --mutate`, CLAUDE.md
//               §3.6) — an ungated proof re-runs on every push and is the cost
//               the gate exists to remove
//   CI-SHAPE-10 no PLAIN guard run goes through the gate — plain runs always run,
//               and a gated one could be skipped on a push that did not touch it;
//               only the few listed to wait for the night may (tools/lib/night-proofs.mjs NIGHT_RUNS, Tyler 2026-12-23)
//   CI-SHAPE-11 every apt-get update/install and `playwright install` a composite
//               action (.github/actions/*/action.yml) runs has a `timeout` (run
//               42758317717: an install step sat silent 43 min, past its job's limit)
//   CI-SHAPE-17 an action that fetches through apt drops packages.microsoft.com before its first
//               fetch (nightly 49672520214: its 403 failed apt-get update; nothing here needs it)
//   CI-SHAPE-12 jobs are listed by the minutes they take (tools/lib/job-seconds.mjs, from tools/command-seconds.json), never
//               rising, so GitHub, which starts queued jobs in file order, starts the long ones first; a job others
//               `needs` stands first (lane/ci-speed, 2026-11-18; by timeout-minutes until 2026-12-25, when v0.3.50's
//               longest job, 59.9 min, started 27 min in and the run waited on it). tests/ci-first.json may name jobs that go before
//               the rest, with the reason: a corrected release waits only for the jobs that were red. The list moves
//               jobs, never drops one; they stand right after the needed ones, longest first among themselves, and
//               every other job keeps the rule. Empty by default; --write puts the jobs where the list says
//   CI-SHAPE-13 the workflow is what the guards' headers write (tools/lib/ci-register.mjs): a guard
//               registers itself with `// ci-step: <job> | <name>` and `// ci-run: <cmd>` lines, and
//               --write generates its step into its job's SELF-REGISTERED region. Red on a header naming
//               a job the file lacks, a generated step with no header behind it, a region edited by
//               hand, or a header not written yet (architecture audit 2026-11-19, row 8)
//   CI-SHAPE-14 a proof split into shards (`--shard=K/N`) runs every shard 1..N exactly once, all with one N:
//               a shard left out is a third of a proof that never runs, and every other job stays green
//               (lane/ci-reds-1127, 2026-11-27, when the Call out and HUD proofs were split across jobs)
//   CI-SHAPE-15 the workflow file stays at or under WORKFLOW_MAX_BYTES as committed (LF): GitHub refused it at 513,354 bytes
//               with "a workflow file issue", on the push and the dispatch alike, and no job ran (46157655675, 46157668627;
//               508,182 ran), while our lenient parser read it fine (lane/ci-inpage-shard, 2026-11-28)
//   CI-SHAPE-16 a step's note is ONE line of at most STEP_NOTE_MAX characters: every comment line inside a job's steps (outside a
//               run: block and the generated regions) counted from one step to the next. The file reached 506,963 bytes of its
//               508,000 with 208 KB of step prose, most of it the story of the guard its run: line names; that prose lives in
//               the guard's own header (under "CI notes, moved from .github/workflows/smoke.yml"), a note on no one step in its
//               job's comment, and the file went to about 324,000 bytes (lane/workflow-room, 2026-12-03)
//   CI-SHAPE-18 THE GATE (lane/release-safety, 2026-12-17): the job `gate` stands last, needs every other job and nothing else
//               (one line, which --write writes), runs on always() with every step on always(), and runs
//               `node tools/release-proven.mjs --gate` with NEEDS = toJSON(needs); and every other job carries an if: the gate
//               knows (tools/lib/release-proof.mjs JOB_IFS). A ruleset on main can require that one check, so a job it does
//               not need is a result nobody reads, and a step on !cancelled() turns a cancelled run into a skipped, green check
//   CI-SHAPE-19 an upload stands after its job's last guard: one above the generated region saves what was there before that region's
//               guards ran, so their failure pictures were lost in ten jobs, and the lineup readings were handed on empty (2026-12-23)
//
//   CI-SHAPE-20 no job's own minutes stand over HEADROOM of its timeout-minutes: in-page-74 ended at 59.9 of its 60 (51815862923), a
//               second from a red with every test in it green
//   CI-SHAPE-21 every checkout gives up on a download under 1 MB a second for a minute, and actions/checkout then asks again (three
//               tries): in-page-76 sat 51 minutes in one that takes 25 s, on 51815862923 and again on 51828547526, and was cancelled
//               at its limit with no guard to blame. --write puts the line in
//   CI-SHAPE-22 no comment stands above a job: the notes were a quarter of a file that is refused whole past CI-SHAPE-15's limit. They are
//               in tests/ci-job-notes.txt, where --write moves any that is written here (tools/lib/job-notes.mjs)
//
// ── THE REGISTER ────────────────────────────────────────────────────────────
// tests/ci-shape.baseline.json maps every guard command to the job that owns
// it. It is NOT a second copy of the workflow: it holds no flags, no order and
// no comments, and it exists for exactly one reason — so that a command that
// DISAPPEARS is loud. A file that is merely derived cannot tell you what is
// missing, because what is missing is not in it.
//
// It is regenerated with `--write`, deliberately a separate act: moving a guard
// between families is normal and takes two seconds; deleting one silently is
// what this refuses.
//
// Environment steps (`Install …`) are exempt from CI-SHAPE-4/5/6/7 and named as
// such: `npm install` legitimately runs in four jobs and is not a guard.
//
// Credential-free, database-free, milliseconds. --selftest plants ten defects
// — one per assertion — and requires each to be caught BY ITS NAMED ASSERTION,
// plus two NEGATIVE CONTROLS (a comment-only edit and a whitespace edit) that
// must stay silent. A shape guard that has never been red is decoration.
//
// Exit: 0 green · 1 the shape is wrong · 2 harness (unparseable, or --selftest
// could not plant a defect).
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job client-guards, step "CI shape - every guard command in exactly one job"):
//  THE SHAPE OF THIS FILE IS ITSELF A GUARD. The matrix above is six jobs;
//  a step can be dropped while moving between them, land in two jobs, or be
//  added while run-ci-local stops enumerating it -- and none of those shows
//  up as red, because four jobs go green and the fifth simply never had the
//  step. This asserts the partition: every guard command in exactly one job,
//  every registered command still present, every job with a timeout and a
//  checkout, and run-ci-local --list still covering the whole matrix.
//  --selftest plants one defect per assertion and two negative controls.
// ════════════════════════════════════════════════════════════════════════

import { readFile, writeFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { ROOT, WORKFLOW, parseWorkflow, flatSteps, buildPlan, SKIP } from './run-ci-local.mjs';
import { isGated, isProofCommand, unwrapGate, GATE_PREFIX } from '../tools/lib/guard-deps.mjs';
import { NIGHT_RUNS } from '../tools/lib/night-proofs.mjs';
import { readHeaders, generate, regionSteps, headerSteps, REGION_OPEN, REGION_CLOSE } from '../tools/lib/ci-register.mjs';
import { NOTES_FILE, liftNotes, addNotes } from '../tools/lib/job-notes.mjs';
import { BACKGROUND, SLOT_SHELL, WAIT_STEP } from '../tools/lib/side-by-side.mjs';
import { jobSeconds } from '../tools/lib/job-seconds.mjs';
import { GATE_JOB, JOB_IFS, jobIfs, jobClass } from '../tools/lib/release-proof.mjs';

/* CI-SHAPE-18's words: the gate's own if:, its verdict command and the env line that hands it every result. */
const GATE_RUN = 'node tools/release-proven.mjs --gate';
const GATE_ENV = 'NEEDS: ${{ toJSON(needs) }}';

/** The gate job's lines (LF text in), from its `  gate:` line to the next job or the end: { start, lines }, or null. Pure. */
export function gateBlock(lfText) {
  const ls = lfText.split('\n');
  const jobsAt = ls.indexOf('jobs:');
  const start = ls.findIndex((l, i) => i > jobsAt && l === `  ${GATE_JOB}:`);
  if (jobsAt < 0 || start < 0) return null;
  let end = start + 1;
  while (end < ls.length && !/^ {0,2}[A-Za-z0-9_-]+:\s*$/.test(ls[end]) && !/^\S/.test(ls[end])) end++;
  return { start, lines: ls.slice(start, end) };
}

/** smoke.yml with the gate's needs: line written to every other job, in file order (LF text in and out). Pure. */
export function writeGateNeeds(lfText) {
  let g = gateBlock(lfText);
  if (!g) return lfText;
  /* The gate stands last. Two lanes that each add a job at the end of the file merge with one of those jobs below the gate:
     move the gate, with the comment block right above it, back to the end (its block's trailing blanks and the next job's
     comments stay with that job). */
  const raw = lfText.split('\n');
  if (raw.slice(g.start + g.lines.length).some((l) => /^ {2}[A-Za-z0-9_-]+:\s*$/.test(l))) {
    let top = g.start;
    while (top > 0 && /^ {2}#/.test(raw[top - 1])) top--;
    let end = g.start + g.lines.length;
    while (end > g.start + 1 && (raw[end - 1] === '' || /^ {2}#/.test(raw[end - 1]))) end--;
    const rest = [...raw.slice(0, top), ...raw.slice(end)];
    while (rest.length && rest[rest.length - 1] === '') rest.pop();
    lfText = [...rest, '', ...raw.slice(top, end), ''].join('\n');
    g = gateBlock(lfText);
  }
  const names = parseWorkflow(lfText).map((j) => j.name).filter((n) => n !== GATE_JOB);
  const ls = lfText.split('\n');
  const line = `    needs: [${names.join(', ')}]`;
  const at = g.lines.findIndex((l) => /^ {4}needs:/.test(l));
  if (at >= 0) ls[g.start + at] = line; else ls.splice(g.start + 1, 0, line);
  return ls.join('\n');
}

/** CI-SHAPE-18's problems, as sentences. Pure: the workflow's LF text and its parsed jobs in. */
export function gateProblems(lfText, jobs) {
  const out = [];
  const gate = jobs.find((j) => j.name === GATE_JOB);
  if (!gate) return [`no job "${GATE_JOB}": nothing turns this run's results into the one check a ruleset on main can require`];
  if (jobs[jobs.length - 1].name !== GATE_JOB) out.push(`job "${GATE_JOB}" is not the last job: it stands last, where a job added below it is seen to be missing from its needs`);
  const others = jobs.map((j) => j.name).filter((n) => n !== GATE_JOB);
  const needs = gate.needs || [];
  const missing = others.filter((n) => !needs.includes(n));
  const extra = needs.filter((n) => !others.includes(n));
  const twice = needs.filter((n, i) => needs.indexOf(n) !== i);
  if (missing.length) out.push(`the gate does not need ${missing.join(', ')}: a red there would leave the gate green. Run --write`);
  if (extra.length) out.push(`the gate needs ${extra.join(', ')}, which smoke.yml does not run (GitHub refuses the file). Run --write`);
  if (twice.length) out.push(`the gate needs ${[...new Set(twice)].join(', ')} twice. Run --write`);
  const g = gateBlock(lfText);
  const lines = g ? g.lines : [];
  if (lines.filter((l) => l === `    if: ${JOB_IFS.gate}`).length !== 1) out.push(`the gate's own if: is not "${JOB_IFS.gate}": on a failed or cancelled run it would be skipped, and a skipped required check passes`);
  const steps = [];
  for (const l of lines) { if (/^ {6}- /.test(l)) steps.push([l]); else if (steps.length && /^ {8,}\S/.test(l)) steps[steps.length - 1].push(l); }
  if (!steps.length) out.push('the gate has no steps');
  steps.forEach((st, i) => {
    if (!st.includes(`        if: ${JOB_IFS.gate}`)) out.push(`gate step ${i + 1} (${st[0].trim()}) does not run on ${JOB_IFS.gate}: on a cancelled run it is skipped, and a job of skipped steps ends green`);
  });
  const verdict = steps.find((st) => st.includes(`        run: ${GATE_RUN}`));
  if (!verdict) out.push(`no gate step runs "${GATE_RUN}"`);
  else if (!verdict.includes(`          ${GATE_ENV}`)) out.push(`the gate's verdict step does not set "${GATE_ENV}": it would judge nothing`);
  for (const [job, cond] of jobIfs(lfText)) {
    if (job !== GATE_JOB && !jobClass(cond, job)) out.push(`job "${job}" carries an if: the gate cannot judge (${cond ?? 'none'}): give it one of tools/lib/release-proof.mjs JOB_IFS, or teach the gate its class`);
  }
  return out;
}

/** tests/ci-first.json: the jobs that go before the rest, and why (CI-SHAPE-12). */
const FIRST_PATH = join(ROOT, 'tests', 'ci-first.json');
const NO_FIRST = Object.freeze({ why: '', jobs: [] });
/* CI-SHAPE-20: a job's machine is not always the same: of 43 jobs played by both 51815862923 and 51828547526, five took 1.25 times as long the
   second time or more, the worst 1.86. This leaves room for half as long again. */
const HEADROOM = 0.65;

/** The jobs in the order CI-SHAPE-12 asks: the needed ones, the list's, the rest (each longest first), the gate last. Pure. */
function jobOrder(jobs, first, took) {
  const needed = new Set(jobs.filter((j) => j.name !== GATE_JOB).flatMap((j) => j.needs || []));
  const rank = (j) => (j.name === GATE_JOB ? 3 : needed.has(j.name) ? 0 : first.jobs.includes(j.name) ? 1 : 2);
  const long = (j) => (rank(j) === 1 || rank(j) === 2 ? took.get(j.name) || 0 : 0);
  return [...jobs].sort((a, b) => rank(a) - rank(b) || long(b) - long(a));
}

const CHECKOUT = /^( *)(- )?uses: actions\/checkout@.*\n(?! *env:\n *GIT_HTTP_LOW_SPEED_LIMIT: '1000000'\n *GIT_HTTP_LOW_SPEED_TIME: '60'\n)/gm;
/** The workflow with git's low-speed limit on every checkout (CI-SHAPE-21; LF text in and out). Pure. */
export const limitCheckouts = (lfText) => lfText.replace(CHECKOUT, (all, pad, dash) => {
  const key = `${pad}${dash ? '  ' : ''}`;
  /* a block, never `{ … }`: the release gate's own reader (tools/lib/workflow-delta.mjs) refuses that form and blocks the push */
  return `${all}${key}env:\n${key}  GIT_HTTP_LOW_SPEED_LIMIT: '1000000'\n${key}  GIT_HTTP_LOW_SPEED_TIME: '60'\n`;
});

/** smoke.yml with its jobs moved to that order, each with the comment lines right above it (LF text in and out). Pure. */
export function placeJobs(lfText, first, seconds = {}) {
  const jobs = parseWorkflow(lfText), names = jobs.map((j) => j.name), ls = lfText.split('\n'), from = ls.indexOf('jobs:');
  if (from < 0 || new Set(names).size !== names.length) return lfText;
  const starts = names.map((n) => {
    let at = ls.findIndex((l, i) => i > from && l === `  ${n}:`);
    while (at > from + 1 && /^ {2}#/.test(ls[at - 1])) at--;
    return at;
  });
  if (starts.some((at, i) => at < 0 || (i && at <= starts[i - 1]))) return lfText;
  const block = new Map(names.map((n, i) => [n, ls.slice(starts[i], starts[i + 1])]));
  return [...ls.slice(0, starts[0]), ...jobOrder(jobs, first, jobSeconds(lfText, jobs, seconds)).flatMap((j) => block.get(j.name))].join('\n');
}

const BASELINE_PATH = join(ROOT, 'tests', 'ci-shape.baseline.json');
/** A mutant shard on a command line (` --shard=K/N` or ` --part K/N`, CI-SHAPE-14). */
const SHARD_FLAG = /\s--(?:shard=|part )(\d+)\/(\d+)(?=\s|$)/;
/* CI-SHAPE-15: the largest smoke.yml GitHub was seen to run (508,182 bytes, set/v0.2.144 at 124f5f9bb), rounded down; it refused
   513,354. A red here is fixed by making the file smaller (a repeated note said once, a job's narrative cut to its numbers, a family
   moved to a reusable workflow), never by raising this past a size GitHub has not been seen to take. */
const WORKFLOW_MAX_BYTES = 508_000;
/* CI-SHAPE-16: a step's note, the whole line with its indent. One line of this is a pointer or a short why; anything longer is the
   guard's story, and that is told once, in the guard's own header. */
const STEP_NOTE_MAX = 120;

/**
 * CI-SHAPE-16's reader. Every run of comment lines inside a job's `steps:` — from one step's `- ` line to the next, so a note
 * split by blank lines or sitting inside a step is one note — that is more than one line, or one line longer than STEP_NOTE_MAX.
 * Block content (a `#` in a `run: |` is the shell's) and the generated SELF-REGISTERED regions (CI-SHAPE-13's) are not notes.
 * Pure: text in, [{ job, line, lines, longest, before }] out.
 */
export function longStepNotes(workflowText, max = STEP_NOTE_MAX) {
  const out = [];
  let block = -1; let inJobs = false; let inSteps = false; let job = null; let region = false; let note = [];
  const judge = (before) => {
    if (note.length > 1 || note.some((n) => n.text.length > max)) {
      out.push({ job, line: note[0].line, lines: note.length, longest: Math.max(...note.map((n) => n.text.length)), before });
    }
    note = [];
  };
  workflowText.split('\r\n').join('\n').split('\n').forEach((raw, i) => {
    const indent = raw.length - raw.trimStart().length;
    if (block >= 0) { if (raw.trim() === '' || indent > block) return; block = -1; }
    if (raw === REGION_OPEN) { judge('the generated region'); region = true; return; }
    if (raw === REGION_CLOSE) { region = false; return; }
    if (region || raw.trim() === '') return;
    const comment = raw.trimStart().startsWith('#');
    if (!comment && indent === 0) { judge('the end of the jobs'); inJobs = raw === 'jobs:'; inSteps = false; return; }
    if (!inJobs) return;
    if (!comment && indent === 2) { judge('the next job'); job = raw.trim().replace(/:$/, ''); inSteps = false; return; }
    if (!comment && indent === 4) { judge('the job\'s next key'); inSteps = raw === '    steps:'; return; }
    if (!inSteps) return;
    if (comment) { if (indent >= 6) note.push({ line: i + 1, text: raw }); return; }
    if (/^ {6}- /.test(raw)) judge(`step "${raw.trim().replace(/^- (?:name|uses): /, '')}"`);
    const m = /^(\s*)(?:-\s+)?[A-Za-z][\w-]*:\s*[|>][-+]?\s*$/.exec(raw);
    if (m) block = m[1].length + (/^\s*-\s/.test(raw) ? 2 : 0);
  });
  judge('the end of the file');
  return out;
}

/** An environment step, not a guard. Derived from the step NAME, never a list. */
export function isInfraStep(step) {
  return /^Install /.test(step.name || '');
}

/** [{ cmd, job, step }] for every guard command in the matrix. */
export function guardCommands(jobs) {
  const out = [];
  for (const s of flatSteps(jobs)) {
    if (isInfraStep(s)) continue;
    for (const cmd of s.run) out.push({ cmd, job: s.job, step: s.name });
  }
  return out;
}

/* A fetch over the network that can stall with no output: apt's index and packages, and Playwright's browser download. */
const NET_FETCH = /\b(?:apt-get|apt)\s+(?:-\S+\s+)*(?:update|install|upgrade|dist-upgrade)\b|\bplaywright\s+install\b/;
const DEADLINE = /\btimeout\s+(?:-{1,2}[\w-]+(?:[=\s]+\d+[smhd]?)?\s+)*\d+[smhd]?\s/;

/** [{ line, cmd }] for every shell line of a composite action's `run:` steps (inline or block), comments dropped. */
export function actionRunLines(text) {
  const out = [];
  let block = -1;
  text.split(/\r?\n/).forEach((raw, i) => {
    const indent = raw.match(/^ */)[0].length;
    if (block >= 0 && (raw.trim() === '' || indent > block)) {
      const cmd = raw.trim();
      if (cmd && !cmd.startsWith('#')) out.push({ line: i + 1, cmd });
      return;
    }
    block = -1;
    const m = /^(\s*)(?:-\s+)?run:\s*(.*)$/.exec(raw);
    if (!m) return;
    if (/^[|>][-+]?\s*$/.test(m[2])) block = m[1].length + (/^\s*-\s+run:/.test(raw) ? 2 : 0);
    else if (m[2].trim()) out.push({ line: i + 1, cmd: m[2].trim() });
  });
  return out;
}

/**
 * The whole verdict, as data. Pure: text in, problems out — which is what lets
 * --selftest plant a defect in a COPY of the workflow and require this to see it.
 *
 * @param {object} o
 * @param {string} o.workflowText
 * @param {object} o.baseline      { commands: { cmd: job } }
 * @param {string} o.listText      the output of `run-ci-local --list`
 * @param {{path: string, text: string}[]} [o.actions]  the composite actions (.github/actions/*\/action.yml)
 * @param {{steps: object[], errors: object[]}} [o.headers]  the guards' ci-step headers (tools/lib/ci-register.mjs); none = CI-SHAPE-13 not judged
 * @param {{why: string, jobs: string[]}} [o.first]  tests/ci-first.json; none = no job goes before the rest
 * @param {object} [o.seconds]  tools/command-seconds.json; none = CI-SHAPE-20 not judged
 * @param {number} [o.maxBytes]  CI-SHAPE-15's cap (WORKFLOW_MAX_BYTES), injectable for the selftest
 * @returns {{problems: {check:string, message:string}[], jobs: any[]}}
 */
export function analyse({ workflowText, baseline, listText, actions = [], headers = null, first = NO_FIRST, seconds = null, maxBytes = WORKFLOW_MAX_BYTES }) {
  const problems = [];
  const fail = (check, message) => problems.push({ check, message });

  let jobs;
  try { jobs = parseWorkflow(workflowText); } catch (e) {
    fail('CI-SHAPE-1', `the workflow does not parse: ${e.message}`);
    return { problems, jobs: [] };
  }
  if (jobs.length < 2) {
    fail('CI-SHAPE-1', `the workflow parsed to ${jobs.length} job(s); the matrix is the point — `
      + 'one job means the split has been undone and the wall clock is back to the sum.');
  }
  const twice = jobs.map((j) => j.name).filter((n, i, all) => all.indexOf(n) !== i);
  if (twice.length) fail('CI-SHAPE-1', `job name(s) ${[...new Set(twice)].join(', ')} appear twice: GitHub will not load the workflow at all.`);
  const bytes = Buffer.byteLength(workflowText.split('\r\n').join('\n'));
  if (bytes > maxBytes) {
    fail('CI-SHAPE-15', `the workflow is ${bytes.toLocaleString('en-US')} bytes as committed, over ${maxBytes.toLocaleString('en-US')}: GitHub refuses a file `
      + 'this size with "a workflow file issue" and runs no job on any push. Make it smaller (WORKFLOW_MAX_BYTES says how), never raise the cap.');
  }
  for (const n of longStepNotes(workflowText)) {
    fail('CI-SHAPE-16', `job "${n.job}" line ${n.line}: a note of ${n.lines} line(s), the longest ${n.longest} characters, above ${n.before}. `
      + `A step's note is one line of at most ${STEP_NOTE_MAX} characters: what a guard proves, costs and why it sits here goes in the `
      + 'guard\'s own header (the file its run: line names, under "CI notes"), and a note on no one step in its job\'s comment.');
  }

  for (const j of jobs) {
    if (!Number.isFinite(j.timeoutMinutes)) {
      fail('CI-SHAPE-2', `job "${j.name}" declares no timeout-minutes. A job with no budget `
        + 'hangs for the runner default (6 hours) and presents as "still running", not as red.');
    }
    if (!j.steps.some((s) => (s.uses || '').startsWith('actions/checkout'))) {
      fail('CI-SHAPE-3', `job "${j.name}" never checks out the repository — every step in it is `
        + 'running against an empty workspace.');
    }
  }

  // CI-SHAPE-21 — a stuck download ends by itself.
  const lf = workflowText.split('\r\n').join('\n'), bare = [...lf.matchAll(CHECKOUT)].length;
  if (bare) fail('CI-SHAPE-21', `${bare} checkout(s) have no low-speed limit: a stuck download then holds the job to its timeout. Run --write`);

  // CI-SHAPE-22 — the jobs' notes stand in their own file.
  const noted = [...liftNotes(lf).notes.keys()];
  if (noted.length) fail('CI-SHAPE-22', `${noted.join(', ')}: a comment stands above the job. Its notes go in ${NOTES_FILE}. Run --write, which moves them`);

  // CI-SHAPE-12 — longest first. GitHub starts queued jobs roughly in file order, so a long job left for the
  // last wave sets the run's tail (lane/ci-speed, 2026-11-18): the file lists jobs by the time each takes, never
  // rising; a job other jobs `needs` stands first, however short.
  const took = jobSeconds(lf, jobs, seconds || {}), min = (j, of = took) => Math.round(of.get(j.name) / 6) / 10;
  const timed = jobSeconds(lf, jobs, seconds || {}, 0);
  /* the gate needs every job and stands last (CI-SHAPE-18): its needs make no job "needed", and it is no part of the order */
  const needed = new Set(jobs.filter((j) => j.name !== GATE_JOB).flatMap((j) => j.needs || []));
  /* the list's jobs before all others: a reason, real jobs, each once, and none below a job that isn't on it */
  const goes = new Set(first.jobs);
  if (first.jobs.length && !String(first.why || '').trim()) fail('CI-SHAPE-12', 'tests/ci-first.json lists jobs that go first and gives no reason ("why")');
  const odd = first.jobs.filter((n, i) => n === GATE_JOB || needed.has(n) || !jobs.some((j) => j.name === n) || first.jobs.indexOf(n) !== i);
  if (odd.length) fail('CI-SHAPE-12', `tests/ci-first.json lists ${odd.join(', ')}: not a job of the workflow the list can move, or named twice`);
  const rest = jobs.findIndex((j) => j.name !== GATE_JOB && !needed.has(j.name) && !goes.has(j.name));
  const late = rest < 0 ? [] : jobs.slice(rest).filter((j) => goes.has(j.name)).map((j) => j.name);
  if (late.length) fail('CI-SHAPE-12', `${late.join(', ')} go first (tests/ci-first.json) and stand below "${jobs[rest].name}", which doesn't. Run --write`);
  let prev = null;
  for (const j of jobs) {
    if (seconds && Number.isFinite(j.timeoutMinutes) && min(j, timed) > HEADROOM * j.timeoutMinutes) {
      fail('CI-SHAPE-20', `job "${j.name}" takes ${min(j, timed)} min of its timeout-minutes ${j.timeoutMinutes}: on a slow machine it is cancelled with `
        + `every test in it green. Give it ${Math.ceil(min(j, timed) / HEADROOM)}, or move a guard out (its ci-step header, then --write)`);
    }
    if (j.name === GATE_JOB || needed.has(j.name)) continue;
    if (prev && goes.has(prev.name) && !goes.has(j.name)) prev = null;   // the rest starts its own order
    if (prev && took.get(j.name) > took.get(prev.name)) {
      fail('CI-SHAPE-12', `job "${j.name}" (${min(j)} min) is listed after "${prev.name}" `
        + `(${min(prev)}). Jobs go longest first: GitHub starts them in file order, and a long job in the last `
        + 'wave sets the run\'s wall time. Run --write.');
    }
    prev = j;
  }

  // CI-SHAPE-19 — an upload saves what the guards left, so it comes after the last of them.
  for (const j of jobs) {
    const last = j.steps.findLastIndex((x) => guardCommands([{ ...j, steps: [x] }]).length);
    const early = j.steps.findIndex((x) => /^actions\/upload-artifact@/.test(x.uses || ''));
    if (early >= 0 && early < last) fail('CI-SHAPE-19', `job "${j.name}" uploads in "${j.steps[early].name}" before "${j.steps[last].name}" runs, so nothing that guard writes is saved. Move the upload to the end of the job.`);
  }

  // CI-SHAPE-18 — the one check: last, needing every job, always(), judging every if:.
  for (const m of gateProblems(workflowText.split('\r\n').join('\n'), jobs)) fail('CI-SHAPE-18', `${m}.`);

  const cmds = guardCommands(jobs);

  // CI-SHAPE-4 — one command, one job.
  const byCmd = new Map();
  for (const c of cmds) {
    if (!byCmd.has(c.cmd)) byCmd.set(c.cmd, []);
    byCmd.get(c.cmd).push(c);
  }
  for (const [cmd, uses] of byCmd) {
    const jobsFor = [...new Set(uses.map((u) => u.job))];
    if (jobsFor.length > 1) {
      fail('CI-SHAPE-4', `"${cmd}" runs in ${jobsFor.length} jobs (${jobsFor.join(', ')}). `
        + 'Every command belongs to exactly one family; a duplicate is paid for twice and a red '
        + 'one reads as two unrelated failures.');
    } else if (uses.length > 1) {
      fail('CI-SHAPE-4', `"${cmd}" runs ${uses.length} times inside job "${jobsFor[0]}" `
        + `(steps: ${[...new Set(uses.map((u) => u.step))].join(' | ')}).`);
    }
  }

  // CI-SHAPE-5/6/7 — against the register.
  const registered = new Map(Object.entries((baseline && baseline.commands) || {}));
  for (const [cmd, job] of registered) {
    const found = byCmd.get(cmd);
    if (!found) {
      fail('CI-SHAPE-5', `"${cmd}" is registered (job "${job}") and now runs in NO job. `
        + 'A guard that stopped running is the failure mode of a matrix split. If the removal '
        + 'is deliberate, re-run with --write in the same commit.');
    } else if (found[0].job !== job) {
      fail('CI-SHAPE-7', `"${cmd}" moved from job "${job}" to "${found[0].job}" without the `
        + 'register moving with it. Rebalancing families is fine — re-run with --write.');
    }
  }
  for (const [cmd, uses] of byCmd) {
    if (!registered.has(cmd)) {
      fail('CI-SHAPE-6', `"${cmd}" (job "${uses[0].job}", step "${uses[0].step}") is not in `
        + 'tests/ci-shape.baseline.json. Register it with --write so a later edit that deletes '
        + 'it is loud.');
    }
  }

  // CI-SHAPE-8 — the local half enumerates the whole matrix.
  if (typeof listText === 'string') {
    const skipped = new Set(SKIP.map(([n]) => n));
    const listed = new Set(
      listText.split('\n').map((l) => l.trim()).filter((l) => l.startsWith('node ') || l.startsWith('bash ')));
    for (const c of cmds) {
      if (skipped.has(c.step)) continue;
      if (!listed.has(c.cmd)) {
        fail('CI-SHAPE-8', `run-ci-local --list does not enumerate "${c.cmd}" (job "${c.job}"). `
          + 'The local gate would then be strictly weaker than CI — the exact P0 that '
          + 'tests/run-ci-local.mjs was written to close.');
      }
    }
  }

  // CI-SHAPE-9/10 — every proof through the mutant gate, no plain run through it.
  for (const c of cmds) {
    if (isProofCommand(c.cmd) && !isGated(c.cmd)) {
      fail('CI-SHAPE-9', `"${c.cmd}" (job "${c.job}") is a mutation proof that does not run through `
        + `the mutant gate. Write it "${GATE_PREFIX}${c.cmd}": a push then re-proves it only when its `
        + 'diff touches the guard, and the nightly sweep always does (CLAUDE.md §3.6).');
    } else if (!isProofCommand(c.cmd) && isGated(c.cmd) && !Object.hasOwn(NIGHT_RUNS, unwrapGate(c.cmd))) {
      fail('CI-SHAPE-10', `"${c.cmd}" (job "${c.job}") is a PLAIN guard run behind the mutant gate. `
        + 'Plain runs always run; drop the gate prefix (one that waits for the night is listed, with why, in tools/lib/night-proofs.mjs).');
    }
  }

  // CI-SHAPE-11 — a network fetch in a composite action has a deadline.
  for (const a of actions) {
    for (const { line, cmd } of actionRunLines(a.text)) {
      /* A quoted string is a message, not a call ("::warning::apt-get update did not finish"). */
      const bare = cmd.replace(/"(?:[^"\\]|\\.)*"|'[^']*'/g, '""');
      const net = NET_FETCH.exec(bare);
      if (!net) continue;
      const by = DEADLINE.exec(bare);
      if (by && by.index < net.index) continue;
      fail('CI-SHAPE-11', `${a.path}:${line} fetches with no deadline: "${cmd}". A stalled mirror then holds `
        + 'the job silent until its timeout-minutes (run 42758317717: 43 min, no test run). Run it under '
        + '`timeout <seconds>`, and say what happens when the deadline passes.');
    }
  }

  // CI-SHAPE-17 — apt-get update fails whole when one source is refused, so a source nothing here uses goes first.
  for (const a of actions) {
    const runs = actionRunLines(a.text);
    const first = runs.find(({ cmd }) => NET_FETCH.test(cmd.replace(/"(?:[^"\\]|\\.)*"|'[^']*'/g, '""')));
    if (!first) continue;
    const drop = runs.find(({ cmd }) => /^sudo find \/etc\/apt\/sources\.list\.d .*packages\\\.microsoft\\\.com.* -delete\b/.test(cmd));
    if (drop && drop.line < first.line) continue;
    fail('CI-SHAPE-17', `${a.path}:${first.line} reads apt with packages.microsoft.com still a source: "${first.cmd}". Its 403 `
      + 'fails the whole index refresh (nightly 49672520214). Delete that source before the first fetch.');
  }

  // CI-SHAPE-14 — a sharded proof runs every shard once. The family is the command with its --shard=K/N taken out.
  const families = new Map();
  for (const c of cmds) {
    const m = SHARD_FLAG.exec(c.cmd);
    if (!m) continue;
    const fam = c.cmd.replace(SHARD_FLAG, ' --shard=K/N');
    if (!families.has(fam)) families.set(fam, []);
    families.get(fam).push({ k: +m[1], n: +m[2], job: c.job });
  }
  for (const [fam, got] of families) {
    const ns = [...new Set(got.map((x) => x.n))];
    if (ns.length !== 1) { fail('CI-SHAPE-14', `"${fam}" runs with shard counts ${ns.join(' and ')} (${got.map((x) => `${x.k}/${x.n} in ${x.job}`).join(', ')}). One proof is cut one way: every shard says the same N.`); continue; }
    const n = ns[0];
    const missing = [], extra = [];
    for (let k = 1; k <= n; k++) if (!got.some((x) => x.k === k)) missing.push(`${k}/${n}`);
    for (const x of got) if (x.k < 1 || x.k > n) extra.push(`${x.k}/${x.n}`);
    if (missing.length || extra.length) {
      fail('CI-SHAPE-14', `"${fam}" ${missing.length ? `never runs shard ${missing.join(', ')}` : ''}${missing.length && extra.length ? ' and ' : ''}${extra.length ? `runs a shard outside 1..${n} (${extra.join(', ')})` : ''}. `
        + 'A shard left out is part of a proof that never runs while every job stays green: register every K of the N.');
    }
  }

  // CI-SHAPE-13 — the workflow is what the headers write.
  if (headers) {
    for (const e of headers.errors) fail('CI-SHAPE-13', `${e.file}:${e.line} ${e.message}.`);
    const gen = generate(workflowText, headers.steps);
    for (const p of gen.problems) fail('CI-SHAPE-13', `${p.message}. Name a job the workflow has, or add the job.`);
    const have = workflowText.split('\r\n').join('\n');
    if (gen.text !== have) {
      const key = (x) => `${x.name} | ${x.run.join(' ; ')}`;
      const fileOf = new Map(headers.steps.map((x) => [key(x), x.file]));
      const want = new Set(regionSteps(gen.text).map(key));
      const got = regionSteps(have);
      const named = [];
      for (const x of got) {
        if (!want.has(key(x))) named.push(`smoke.yml runs the self-registered step "${x.name}" (${x.run[0] || 'no command'}) that no guard header writes (a job without a header): put the header back, or regenerate`);
      }
      const gotKeys = new Set(got.map(key));
      for (const k of want) if (!gotKeys.has(k)) named.push(`a guard header registers "${k}" (${fileOf.get(k)}) and smoke.yml does not run it yet`);
      if (!named.length) named.push('a SELF-REGISTERED region differs from what the headers write (edited by hand, or moved)');
      for (const m of named) fail('CI-SHAPE-13', `${m}. Steps in a SELF-REGISTERED region come only from guard headers: `
        + 'edit the header and run `node tests/ci-shape.mjs --write`, never the region.');
    }
  }

  return { problems, jobs };
}

// ── the runners ───────────────────────────────────────────────────────────
async function readFirst() {
  const f = JSON.parse(await readFile(FIRST_PATH, 'utf8'));
  if (!Array.isArray(f.jobs)) throw Object.assign(new Error('tests/ci-first.json has no "jobs" list'), { harness: true });
  return f;
}

const readSeconds = async () => JSON.parse(await readFile(join(ROOT, 'tools', 'command-seconds.json'), 'utf8'));

async function readBaseline() {
  try { return JSON.parse(await readFile(BASELINE_PATH, 'utf8')); }
  catch { return { commands: {} }; }
}

/** Every composite action the workflow can use: [{ path, text }]. */
async function readActions() {
  const dir = join(ROOT, '.github', 'actions');
  const out = [];
  for (const d of await readdir(dir, { withFileTypes: true }).catch(() => [])) {
    if (!d.isDirectory()) continue;
    const path = `.github/actions/${d.name}/action.yml`;
    try { out.push({ path, text: (await readFile(join(ROOT, path), 'utf8')).split('\r\n').join('\n') }); } catch { /* no action.yml */ }
  }
  return out;
}

function localList() {
  const r = spawnSync(process.execPath, [join(ROOT, 'tests', 'run-ci-local.mjs'), '--list'],
    { cwd: ROOT, encoding: 'utf8' });
  if (r.status !== 0) {
    const e = new Error('`node tests/run-ci-local.mjs --list` exited '
      + `${r.status}: ${(r.stderr || '').trim().split('\n')[0]}`);
    e.harness = true; throw e;
  }
  return r.stdout;
}

async function runReport({ write }) {
  let workflowText = await readFile(WORKFLOW, 'utf8');
  const headers = readHeaders(ROOT);
  const first = await readFirst(), seconds = await readSeconds();

  if (write) {
    /* the guards' headers first (CI-SHAPE-13), in the file's own line ends; a header that cannot be written stops here */
    const gen = generate(workflowText, headers.steps);
    const bad = [...headers.errors.map((e) => `${e.file}:${e.line} ${e.message}`), ...gen.problems.map((p) => p.message)];
    if (bad.length) { for (const m of bad) console.error(`ci-shape --write: ${m}`); return 1; }
    /* then the jobs' order (CI-SHAPE-12) and the gate's needs: every other job, in file order (CI-SHAPE-18) */
    const lifted = liftNotes(gen.text.split('\r\n').join('\n'));
    if (lifted.notes.size) await writeFile(join(ROOT, NOTES_FILE), addNotes(await readFile(join(ROOT, NOTES_FILE), 'utf8').catch(() => ''), lifted.notes));
    const lf = writeGateNeeds(placeJobs(writeGateNeeds(limitCheckouts(lifted.text)), first, seconds));
    const text = workflowText.includes('\r\n') ? lf.split('\n').join('\r\n') : lf;
    if (text !== workflowText) { await writeFile(WORKFLOW, text); workflowText = text; }
    console.log(`ci-shape: ${headers.steps.length} self-registered step(s) written from guard headers -> .github/workflows/smoke.yml`);
  }
  const jobs = parseWorkflow(workflowText);

  if (write) {
    const commands = {};
    /* in the alphabet's order, not the file's: two branches' new guards then land on different lines, and git keeps both when they
       touch (.gitattributes merge=union). A merge can only leave a line too many or a wrong job, and both are red here */
    for (const c of guardCommands(jobs).sort((a, b) => (a.cmd < b.cmd ? -1 : a.cmd > b.cmd ? 1 : 0))) commands[c.cmd] = c.job;
    const payload = {
      _why: 'THE REGISTER of every guard command in .github/workflows/smoke.yml and the matrix '
        + 'job that owns it. Regenerated by `node tests/ci-shape.mjs --write`; never hand-edited '
        + 'to make a red build green. Its only job is to make a command that DISAPPEARS loud — a '
        + 'derived list cannot tell you what is missing, because what is missing is not in it.',
      _generated_by: 'node tests/ci-shape.mjs --write',
      commands,
    };
    await writeFile(BASELINE_PATH, `${JSON.stringify(payload, null, 2)}\n`);
    console.log(`ci-shape: registered ${Object.keys(commands).length} command(s) across `
      + `${jobs.length} job(s) -> tests/ci-shape.baseline.json`);
    return 0;
  }

  const baseline = await readBaseline();
  const listText = localList();
  const actions = await readActions();
  const { problems } = analyse({ workflowText, baseline, listText, actions, headers, first, seconds });

  const cmds = guardCommands(jobs);
  console.log('CI SHAPE — .github/workflows/smoke.yml\n');
  for (const j of jobs) {
    const n = j.steps.filter((s) => s.run.length).length;
    const c = j.steps.reduce((a, s) => a + s.run.length, 0);
    console.log(`  ${j.name.padEnd(20)} ${String(n).padStart(3)} step(s)  `
      + `${String(c).padStart(3)} command(s)  timeout ${j.timeoutMinutes ?? '—'}m`);
  }
  console.log(`\n  ${cmds.length} guard command(s), `
    + `${new Set(cmds.map((x) => x.cmd)).size} distinct, across ${jobs.length} job(s)`);
  const bytes = Buffer.byteLength(workflowText.split('\r\n').join('\n'));
  console.log(`  smoke.yml ${bytes.toLocaleString('en-US')} bytes as committed, ${(WORKFLOW_MAX_BYTES - bytes).toLocaleString('en-US')} under CI-SHAPE-15's ${WORKFLOW_MAX_BYTES.toLocaleString('en-US')}`);

  if (!problems.length) {
    console.log(`\n  ok — every guard command runs in exactly one job, the register agrees, ${headers.steps.length} step(s) are their guards' headers, and`);
    console.log(`       run-ci-local --list enumerates the whole matrix; ${actions.length} composite action(s) fetch under a deadline.`);
    return 0;
  }
  console.log('');
  for (const p of problems) console.log(`  ${p.check}  ${p.message}`);
  console.log(`\n  ${problems.length} problem(s). Guards are never loosened to get green `
    + '(CLAUDE.md §2): fix the workflow, or --write if the change was deliberate.');
  return 1;
}

// ── --selftest: one planted defect per assertion, plus two controls ────────
async function selftest() {
  const workflowText = (await readFile(WORKFLOW, 'utf8')).split('\r\n').join('\n');
  const jobs = parseWorkflow(workflowText);
  const baseline = { commands: {} };
  for (const c of guardCommands(jobs)) baseline.commands[c.cmd] = c.job;
  const listOf = (text) => buildPlan(parseWorkflow(text))
    .filter((p) => !p.skipped).flatMap((p) => p.cmds).map((c) => `      ${c}`).join('\n');
  const listText = listOf(workflowText);
  const actions = await readActions();
  if (!actions.length) { console.error('SELFTEST HARNESS: no .github/actions/*/action.yml to read'); process.exit(2); }

  const headers = readHeaders(ROOT);
  if (!headers.steps.length) { console.error('SELFTEST HARNESS: no guard carries a "// ci-step:" header, so CI-SHAPE-13 has nothing to plant against'); process.exit(2); }
  const first = await readFirst(), seconds = await readSeconds();
  const clean = analyse({ workflowText, baseline, listText, actions, headers, first, seconds });
  if (clean.problems.length) {
    console.error('SELFTEST HARNESS: the UNMUTATED workflow already reports problems, so every');
    console.error('  "caught" below would be meaningless. Fix the real shape first:');
    for (const p of clean.problems) console.error(`    ${p.check}  ${p.message}`);
    process.exit(2);
  }
  console.log('ci-shape --selftest — false-positive floor: the real workflow reports 0 problems\n');

  const lines = workflowText.split('\n');

  /** Remove the whole `- name:/if:/run:` step whose run line is exactly `cmd`. */
  const dropStep = (cmd) => {
    const ls = [...lines];
    const at = ls.findIndex((l) => l.trim() === `run: ${cmd}`);
    if (at < 0) throw harness(`--selftest could not find the step running "${cmd}"`);
    let start = at;
    while (start >= 0 && !/^      - name:/.test(ls[start])) start--;
    if (start < 0) throw harness(`--selftest could not find the "- name:" of "${cmd}"`);
    ls.splice(start, at - start + 1);
    return ls.join('\n');
  };
  /** Insert raw lines immediately after the named job's `steps:`. */
  const insertInJob = (jobName, extra) => {
    const ls = [...lines];
    const at = ls.findIndex((l) => l === `  ${jobName}:`);
    if (at < 0) throw harness(`--selftest: no job "${jobName}"`);
    const st = ls.findIndex((l, i) => i > at && l === '    steps:');
    if (st < 0) throw harness(`--selftest: job "${jobName}" has no steps:`);
    ls.splice(st + 1, 0, ...extra);
    return ls.join('\n');
  };
  const dropLine = (pred, what) => {
    const ls = [...lines];
    const at = ls.findIndex(pred);
    if (at < 0) throw harness(`--selftest could not find ${what}`);
    ls.splice(at, 1);
    return ls.join('\n');
  };
  const harness = (m) => { const e = new Error(m); e.harness = true; return e; };
  /** Raw lines inserted directly above the named job's FIRST step (edge: its checkout, which carries no note). */
  const aboveFirstStep = (jobName, extra) => {
    const ls = [...lines];
    const at = ls.findIndex((l) => l === `  ${jobName}:`);
    if (at < 0) throw harness(`--selftest: no job "${jobName}"`);
    const st = ls.findIndex((l, i) => i > at && /^ {6}- /.test(l));
    if (st < 0) throw harness(`--selftest: job "${jobName}" has no step`);
    if (/^ {6}#/.test(ls[st - 1])) throw harness(`--selftest: job "${jobName}"'s first step already carries a note, so a planted one is not judged alone`);
    ls.splice(st, 0, ...extra);
    return ls.join('\n');
  };
  /** Raw lines inserted after the last step of the job ABOVE the named one (under that job's steps, over the named job's comment). */
  const afterLastStepAbove = (jobName, extra) => {
    const ls = [...lines];
    let at = ls.findIndex((l) => l === `  ${jobName}:`);
    if (at < 0) throw harness(`--selftest: no job "${jobName}"`);
    while (at > 0 && (/^ {2}#/.test(ls[at - 1]) || ls[at - 1].trim() === '')) at--;
    if (!/^ {6,}\S/.test(ls[at - 1])) throw harness(`--selftest: the job above "${jobName}" does not end on a step line`);
    ls.splice(at, 0, ...extra);
    return ls.join('\n');
  };
  /** The actions, with ONE edit to the browser install action (structural: its deadlines are measurements and move). */
  const inAction = (re, to) => actions.map((a) => {
    if (!a.path.includes('/playwright-chromium/')) return a;
    const hits = a.text.match(new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g')) || [];
    if (hits.length !== 1) throw harness(`--selftest: ${re} matches ${hits.length} time(s) in ${a.path}, not once`);
    return { ...a, text: a.text.replace(re, to) };
  });

  const PROBE = 'node tests/rpc-resolution.mjs';
  const JWT = 'node tests/edge-jwt-gate.mjs --strict';

  const EDGE = 'node tests/edge-jwt-gate.mjs --strict';   // a command of the shortest job
  const arms = [
    ['two jobs with one name, so GitHub refuses the file', 'CI-SHAPE-1', () => ({
      workflowText: workflowText.replace(/^ {2}client-guards-2:$/m, '  client-guards:'), baseline, listText,
    })],
    ['the workflow grown one byte past the size GitHub takes (46157668627: refused, no job ran)', 'CI-SHAPE-15', () => {
      const pad = WORKFLOW_MAX_BYTES - Buffer.byteLength(workflowText) + 1;
      if (pad < 1) throw harness('--selftest: the real workflow is already over WORKFLOW_MAX_BYTES');
      const wf = insertInJob('edge', [`      # ${'x'.repeat(Math.max(0, pad - 9))}`]);
      return { workflowText: wf, baseline, listText: listOf(wf) };
    }],
    ['a guard\'s story written back above its step (two note lines: the prose that filled the file to 506,963 bytes)', 'CI-SHAPE-16', () => {
      const wf = aboveFirstStep('edge', ['      # A PLANTED STORY: what the guard proves, measured locally,', '      # and the lane that moved it here.']);
      return { workflowText: wf, baseline, listText: listOf(wf) };
    }],
    ['one note line a character past STEP_NOTE_MAX', 'CI-SHAPE-16', () => {
      const line = `      # ${'y'.repeat(STEP_NOTE_MAX - 8 + 1)}`;
      if (line.length !== STEP_NOTE_MAX + 1) throw harness(`--selftest: the planted note is ${line.length} characters, not ${STEP_NOTE_MAX + 1}`);
      const wf = aboveFirstStep('edge', [line]);
      return { workflowText: wf, baseline, listText: listOf(wf) };
    }],
    ['a note on no one step, left under a job\'s last step', 'CI-SHAPE-16', () => {
      const wf = afterLastStepAbove('edge', ['', '      # A PLANTED NOTE on no step: a retired guard\'s history,', '      # two lines of it.']);
      return { workflowText: wf, baseline, listText: listOf(wf) };
    }],
    ['the matrix collapsed back to something unparseable', 'CI-SHAPE-1', () => ({
      workflowText: dropLine((l) => l === 'jobs:', 'the "jobs:" line'), baseline, listText,
    })],
    ['a registered guard deleted while moving jobs', 'CI-SHAPE-5', () => ({
      workflowText: dropStep(PROBE), baseline, listText,
    })],
    ['the same guard command left in TWO jobs', 'CI-SHAPE-4', () => {
      const wf = insertInJob('client-guards', [
        '      - name: Duplicated probe (planted)',
        `        run: ${PROBE}`,
      ]);
      return { workflowText: wf, baseline, listText: listOf(wf) };
    }],
    ['a new guard step nobody registered', 'CI-SHAPE-6', () => {
      const wf = insertInJob('client-guards', [
        '      - name: Unregistered probe (planted)',
        '        run: node tests/not-a-registered-guard.mjs',
      ]);
      return { workflowText: wf, baseline, listText: listOf(wf) };
    }],
    ['a guard moved to another family, register not updated', 'CI-SHAPE-7', () => ({
      workflowText,
      baseline: { commands: { ...baseline.commands, [JWT]: 'a-job-that-does-not-own-it' } },
      listText,
    })],
    ['a job with no timeout-minutes', 'CI-SHAPE-2', () => {
      // Structural, not by value: the budgets are measurements and they move.
      const ls = [...lines];
      const at = ls.indexOf('  edge:');
      const to = ls.findIndex((l, i) => i > at && /^    timeout-minutes:/.test(l));
      if (to < 0) throw harness('--selftest could not find the edge job timeout');
      ls.splice(to, 1);
      return { workflowText: ls.join('\n'), baseline, listText };
    }],
    ['a job that never checks out the repository', 'CI-SHAPE-3', () => {
      // Remove the checkout of the LAST job (edge) only.
      const ls = [...lines];
      const at = ls.findIndex((l) => l === '  edge:');
      const co = ls.findIndex((l, i) => i > at && l.trim() === '- uses: actions/checkout@v4');
      if (co < 0) throw harness('--selftest could not find the edge job checkout');
      ls.splice(co, 1);
      return { workflowText: ls.join('\n'), baseline, listText };
    }],
    ['a --mutate step that skips the mutant gate', 'CI-SHAPE-9', () => {
      const cmd = 'node tests/not-a-registered-guard.mjs --mutate';
      const wf = insertInJob('client-guards', ['      - name: Ungated mutant (planted)', `        run: ${cmd}`]);
      return { workflowText: wf, baseline: { commands: { ...baseline.commands, [cmd]: 'client-guards' } }, listText: listOf(wf) };
    }],
    ['a plain guard run behind the mutant gate', 'CI-SHAPE-10', () => {
      const cmd = `${GATE_PREFIX}node tests/not-a-registered-guard.mjs`;
      const wf = insertInJob('client-guards', ['      - name: Gated plain run (planted)', `        run: ${cmd}`]);
      return { workflowText: wf, baseline: { commands: { ...baseline.commands, [cmd]: 'client-guards' } }, listText: listOf(wf) };
    }],
    ['run-ci-local --list stops enumerating a command', 'CI-SHAPE-8', () => ({
      workflowText, baseline,
      listText: listText.split('\n').filter((l) => l.trim() !== PROBE).join('\n'),
    })],
    ['the seed\'s apt-get update without its deadline (run 42758317717)', 'CI-SHAPE-11', () => ({
      workflowText, baseline, listText, actions: inAction(/\btimeout\s+(?:-k\s+\d+\s+)?\d+\s+(sudo apt-get update\b)/, '$1'),
    })],
    ['the browser install without its deadline', 'CI-SHAPE-11', () => ({
      workflowText, baseline, listText, actions: inAction(/\btimeout\s+(?:-k\s+\d+\s+)?\d+\s+(npx playwright install\b)/, '$1'),
    })],
    ['the Microsoft apt source left in place (nightly 49672520214)', 'CI-SHAPE-17', () => ({
      workflowText, baseline, listText, actions: inAction(/^ *sudo find \/etc\/apt\/sources\.list\.d .*-delete.*$/m, ''),
    })],
    ['a long job left at the end of the file (the last wave sets the tail)', 'CI-SHAPE-12', () => ({ workflowText, baseline, listText, seconds: { ...seconds, [EDGE]: 9999 } })],
    ['a note written above a job', 'CI-SHAPE-22', () => ({ workflowText: workflowText.replace('\n  edge:\n', '\n  # planted: 12 minutes on a runner\n  edge:\n'), baseline, listText })],
    ['a checkout with no low-speed limit', 'CI-SHAPE-21', () => ({ workflowText: workflowText.replace(/\n *env:\r?\n *GIT_HTTP_LOW_SPEED_LIMIT[^\n]*\n[^\n]*/, ''), baseline, listText })],
    ['a job a minute from its limit', 'CI-SHAPE-20', () => {
      const ls = [...lines], at = ls.indexOf('  edge:');
      ls[ls.findIndex((l, i) => i > at && /^ {4}timeout-minutes:/.test(l))] = '    timeout-minutes: 2';
      return { workflowText: ls.join('\n'), baseline, listText };
    }],
    ['a job on the goes-first list left at the end of the file', 'CI-SHAPE-12', () => ({ workflowText: placeJobs(workflowText, NO_FIRST, seconds), baseline, listText, first: { why: 'planted', jobs: ['edge'] } })],
    ['a short job moved to the top with no entry on the list', 'CI-SHAPE-12', () => ({ workflowText: placeJobs(workflowText, { why: 'planted', jobs: ['edge'] }, seconds), baseline, listText, first: NO_FIRST })],
    ['the rest no longer longest first under a list', 'CI-SHAPE-12', () => ({
      workflowText: placeJobs(workflowText, { why: 'planted', jobs: ['client-guards'] }, seconds), baseline, listText, first: { why: 'planted', jobs: ['client-guards'] }, seconds: { ...seconds, [EDGE]: 9998 } })],
    ['the listed jobs themselves out of order', 'CI-SHAPE-12', () => ({
      workflowText: placeJobs(workflowText, { why: 'planted', jobs: ['edge', 'client-guards'] }, seconds), baseline, listText, first: { why: 'planted', jobs: ['edge', 'client-guards'] }, seconds: { ...seconds, [EDGE]: 9999 } })],
    ['a goes-first list with no reason', 'CI-SHAPE-12', () => ({ workflowText: placeJobs(workflowText, { why: '', jobs: ['edge'] }, seconds), baseline, listText, first: { why: ' ', jobs: ['edge'] } })],
    ['a goes-first list naming a job the workflow lacks', 'CI-SHAPE-12', () => ({ workflowText: placeJobs(workflowText, NO_FIRST, seconds), baseline, listText, first: { why: 'planted', jobs: ['no-such-job'] } })],
    ['an upload above the guards whose files it saves (nothing is saved)', 'CI-SHAPE-19', () => {
      const ls = [...lines];
      const up = ls.findIndex((l, i) => /^ {8}uses: actions\/upload-artifact@/.test(l) && ls.slice(0, i).findLastIndex((x) => /END SELF-REGISTERED/.test(x)) > ls.slice(0, i).findLastIndex((x) => /^ {2}[\w-]+:$/.test(x)));
      const from = ls.slice(0, up + 1).findLastIndex((l) => /^ {6}- /.test(l)); const to = ls.findIndex((l, i) => i > up && !/^ {8}/.test(l));
      const region = ls.slice(0, from).findLastIndex((l) => /SELF-REGISTERED GUARDS: generated/.test(l));
      if (up < 0 || region < 0) throw harness('--selftest: no job uploads after a SELF-REGISTERED region');
      ls.splice(region, 0, ...ls.splice(from, to - from));
      return { workflowText: ls.join('\n'), baseline, listText };
    }],
    ...gateArms(),
    ['a sharded proof with one shard cut another way (its last shard never runs)', 'CI-SHAPE-14', () => {
      // Structural: the matrix's first sharded proof, its K/N rewritten K/(N+1) in the workflow, so shard N+1 is never run.
      const c = guardCommands(jobs).find((x) => SHARD_FLAG.test(x.cmd));
      if (!c) throw harness('--selftest: no command in the matrix runs with --shard=K/N');
      const m = SHARD_FLAG.exec(c.cmd);
      const moved = c.cmd.replace(SHARD_FLAG, ` --shard=${m[1]}/${+m[2] + 1}`);
      if (workflowText.split(c.cmd).length !== 2) throw harness(`--selftest: "${c.cmd}" is not in the workflow exactly once`);
      const wf = workflowText.replace(c.cmd, () => moved);
      const { [c.cmd]: _gone, ...rest } = baseline.commands;
      return { workflowText: wf, baseline: { commands: { ...rest, [moved]: c.job } }, listText: listOf(wf) };
    }],
    ['a sharded proof with one shard left out (the same N, one K never registered)', 'CI-SHAPE-14', () => {
      // Structural: the matrix's first sharded proof loses its --shard, so its family never runs that K (the rest keep their N).
      const c = guardCommands(jobs).find((x) => SHARD_FLAG.test(x.cmd));
      if (!c) throw harness('--selftest: no command in the matrix runs with --shard=K/N');
      const gone = c.cmd.replace(SHARD_FLAG, ' --planted-unsharded');
      if (workflowText.split(c.cmd).length !== 2) throw harness(`--selftest: "${c.cmd}" is not in the workflow exactly once`);
      const wf = workflowText.replace(c.cmd, () => gone);
      const { [c.cmd]: _gone, ...rest } = baseline.commands;
      return { workflowText: wf, baseline: { commands: { ...rest, [gone]: c.job } }, listText: listOf(wf) };
    }],
  ];

  /* CI-SHAPE-13: the headers, planted wrong in turn (the workflow left as it is), and a region edited by hand. */
  const firstRun = headers.steps[0].run[0];
  const withHeaders = (h, wf = workflowText) => ({ workflowText: wf, baseline, listText: listOf(wf), headers: h });
  arms.push(
    ['a header naming a job the workflow does not have (a header without a job)', 'CI-SHAPE-13', () => withHeaders({ ...headers,
      steps: [...headers.steps, { file: 'tests/zz-planted.mjs', line: 2, job: 'no-such-job', name: 'Planted', run: ['node tests/zz-planted.mjs'] }] })],
    ['a self-registered step whose guard lost its header (a job without a header)', 'CI-SHAPE-13', () => withHeaders({ ...headers, steps: headers.steps.slice(1) })],
    ['a new header nobody wrote into the workflow', 'CI-SHAPE-13', () => withHeaders({ ...headers,
      steps: [...headers.steps, { ...headers.steps[0], file: 'tests/zz-planted.mjs', name: 'Planted', run: ['node tests/zz-planted.mjs'] }] })],
    ['a self-registered step edited by hand', 'CI-SHAPE-13', () => {
      const at = lines.findIndex((l) => l.trim() === firstRun);
      if (at < 0) throw harness(`--selftest: the region does not run "${firstRun}"`);
      const ls = [...lines]; ls[at] += ' --planted';
      return withHeaders(headers, ls.join('\n'));
    }],
    ['a header line that is not "<job> | <step name>"', 'CI-SHAPE-13', () => withHeaders({ ...headers,
      errors: [...headers.errors, { file: 'tests/zz-planted.mjs', line: 2, message: '"// ci-step: client-guards" is not "// ci-step: <job> | <step name>"' }] })],
    ['a step name with ": " in it, which GitHub reads as invalid YAML and refuses the whole workflow (2026-11-22)', 'CI-SHAPE-13', () => {
      const h = headerSteps('tests/zz-planted.mjs', ['// ci-step: client-guards | Planted: a colon and a space', '// ci-run: node tests/zz-planted.mjs', ''].join('\n'));
      if (!h.errors.length) throw harness('--selftest: the header reader took a step name with ": " (tools/lib/ci-register.mjs headerSteps)');
      return withHeaders({ ...headers, errors: [...headers.errors, ...h.errors] });
    }],
    /* the side-by-side jobs (tools/lib/side-by-side.mjs), each line of theirs wrong in turn */
    ...[['a guard of a side-by-side job left in the foreground (it holds the others up)', BACKGROUND, () => []],
      ['a side-by-side job that never waits (its uploads read before the guards end)', WAIT_STEP[1], () => []],
      ['a background step in a job that runs one at a time (the guards share one tree)', `        shell: ${SLOT_SHELL}`, () => ['        shell: bash']],
    ].map(([label, line, to]) => [label, 'CI-SHAPE-13', () => {
      const at = lines.indexOf(line);
      if (at < 0) throw harness(`--selftest: no "${line.trim()}" in the workflow`);
      const ls = [...lines]; ls.splice(at, 1, ...to());
      return withHeaders(headers, ls.join('\n'));
    }]),
  );

  /* CI-SHAPE-18: the gate planted wrong, one way at a time (the workflow's own gate block, edited) */
  function gateArms() {
    const g = gateBlock(workflowText);
    if (!g) throw harness('--selftest: smoke.yml has no gate job to plant against');
    const at = (pred, what) => { const i = lines.findIndex((l, k) => k >= g.start && pred(l)); if (i < 0) throw harness(`--selftest: the gate has no ${what}`); return i; };
    const edit = (fn) => { const ls = [...lines]; fn(ls); const wf = ls.join('\n'); return { workflowText: wf, baseline, listText: listOf(wf) }; };
    const needsAt = at((l) => /^ {4}needs:/.test(l), 'needs: line');
    return [
      ['no gate job at all (nothing a ruleset can require)', 'CI-SHAPE-18', () => edit((ls) => ls.splice(g.start, g.lines.length))],
      ['the gate moved above the last job', 'CI-SHAPE-18', () => edit((ls) => {
        const block = ls.splice(g.start, g.lines.length);
        const edge = ls.indexOf('  edge:');
        if (edge < 0) throw harness('--selftest: no edge job');
        ls.splice(edge, 0, ...block, '');
      })],
      ['the gate not needing one job (a red there leaves the gate green)', 'CI-SHAPE-18', () => edit((ls) => { ls[needsAt] = ls[needsAt].replace(/, edge(?=[,\]])/, ''); if (ls[needsAt] === lines[needsAt]) throw harness('--selftest: the gate\'s needs do not name edge'); })],
      ['the gate needing a job smoke.yml does not run', 'CI-SHAPE-18', () => edit((ls) => { ls[needsAt] = ls[needsAt].replace(/\]$/, ', no-such-job]'); })],
      ['the gate on !cancelled() (a cancelled run skips it, and a skipped required check passes)', 'CI-SHAPE-18', () => edit((ls) => { ls[at((l) => l === `    if: ${JOB_IFS.gate}`, 'own if:')] = '    if: ${{ !cancelled() }}'; })],
      ['the verdict step on !cancelled()', 'CI-SHAPE-18', () => edit((ls) => { const r = at((l) => l === `        run: ${GATE_RUN}`, 'verdict run:'); const i = ls.findLastIndex((l, k) => k < r && l === `        if: ${JOB_IFS.gate}`); ls[i] = '        if: ${{ !cancelled() }}'; })],
      ['the checkout step with no if: (skipped on a cancelled run)', 'CI-SHAPE-18', () => edit((ls) => { ls.splice(at((l) => l === `        if: ${JOB_IFS.gate}`, 'step if:'), 1); })],
      ['the verdict command changed', 'CI-SHAPE-18', () => edit((ls) => { ls[at((l) => l === `        run: ${GATE_RUN}`, 'verdict run:')] = '        run: node tools/release-proven.mjs'; })],
      ['the verdict step handed no results', 'CI-SHAPE-18', () => edit((ls) => { ls.splice(at((l) => l === `          ${GATE_ENV}`, 'NEEDS env'), 1); })],
      ['a job with an if: the gate cannot judge', 'CI-SHAPE-18', () => edit((ls) => {
        const edge = ls.indexOf('  edge:');
        const i = ls.findIndex((l, k) => k > edge && /^ {4}if:/.test(l));
        if (edge < 0 || i < 0) throw harness('--selftest: the edge job has no if:');
        ls[i] = "    if: ${{ !cancelled() && github.ref == 'refs/heads/main' }}";
      })],
    ];
  }

  const controls = [
    ['NEGATIVE CONTROL: two short jobs on the list and at the top, the rest longest first', () => {
      const f = { why: 'planted', jobs: ['edge', 'client-guards'] };
      return { workflowText: placeJobs(workflowText, f, seconds), baseline, listText, first: f };
    }],
    ['NEGATIVE CONTROL: the list emptied and the jobs put back', () => ({ workflowText: placeJobs(workflowText, NO_FIRST, seconds), baseline, listText, first: NO_FIRST })],
    ['NEGATIVE CONTROL: a comment added inside a job', () => ({
      workflowText: insertInJob('edge', ['      # a harmless note']), baseline, listText,
    })],
    ['NEGATIVE CONTROL: a blank line added inside a job', () => ({
      workflowText: insertInJob('edge', ['']), baseline, listText,
    })],
    ['NEGATIVE CONTROL: a step note of exactly STEP_NOTE_MAX characters, and shell comments in a run: block', () => {
      const note = `      # ${'z'.repeat(STEP_NOTE_MAX - 8)}`;
      if (note.length !== STEP_NOTE_MAX) throw harness(`--selftest: the control note is ${note.length} characters, not ${STEP_NOTE_MAX}`);
      const ls = aboveFirstStep('edge', [note]).split('\n');
      const job = ls.indexOf('  edge:');
      const run = ls.findIndex((l, i) => i > job && l === '        run: |');
      if (run < 0) throw harness('--selftest: the edge job has no `run: |` block to put a shell comment in');
      ls.splice(run + 1, 0, '          # the shell\'s own comment, block content and no note,', '          # two lines of it');
      return { workflowText: ls.join('\n'), baseline, listText };
    }],
    ['NEGATIVE CONTROL: a comment and a message in an action\'s shell that name apt-get update', () => ({
      workflowText, baseline, listText,
      actions: inAction(/^( *)seed=\(\)$/m, '$1seed=()\n$1# sudo apt-get update -qq (a note, not a call)\n$1echo "sudo apt-get update is next"'),
    })],
  ];

  let bad = 0;
  for (const [label, check, mutate] of arms) {
    let got;
    try { got = analyse({ actions, first, seconds, ...mutate() }); } catch (e) {
      console.error(`  HARNESS  ${label} — ${e.message}`);
      process.exit(2);
    }
    const hit = got.problems.filter((p) => p.check === check);
    const others = got.problems.filter((p) => p.check !== check);
    if (hit.length) {
      console.log(`  CAUGHT   ${label}\n           ${check}: ${hit[0].message.split('. ')[0]}.`);
      if (others.length) {
        console.log(`           (also reported: ${[...new Set(others.map((o) => o.check))].join(', ')})`);
      }
    } else {
      bad++;
      console.log(`  MISSED   ${label} — ${check} never fired`
        + (got.problems.length ? ` (only: ${[...new Set(got.problems.map((p) => p.check))].join(', ')})` : ' (no problem at all)'));
    }
  }
  for (const [label, mutate] of controls) {
    const got = analyse({ actions, first, seconds, ...mutate() });
    if (got.problems.length) {
      bad++;
      console.log(`  FALSE +  ${label} — reported `
        + got.problems.map((p) => p.check).join(', '));
    } else {
      console.log(`  silent   ${label}`);
    }
  }

  /* the list only moves jobs: the same jobs, each line kept, and an emptied list gives the old order back */
  {
    const sorted = (t) => t.split('\n').sort().join('\n'), plain = placeJobs(workflowText, NO_FIRST, seconds), moved = placeJobs(plain, { why: 'planted', jobs: ['edge'] }, seconds);
    const ok = moved !== plain && sorted(moved) === sorted(plain) && placeJobs(moved, NO_FIRST, seconds) === plain && parseWorkflow(moved).length === jobs.length;
    console.log(`  ${ok ? 'ok      ' : 'FAILED  '} a list moves its jobs whole, and emptied puts every job back`);
    if (!ok) bad++;
  }

  /* --write repairs what a merge does to the gate: a job two lanes appended lands below it, and its needs miss that job */
  {
    const ls = workflowText.split('\n');
    const merged = [...ls, '  # a job a merge appended below the gate', '  zz-merged:', '    runs-on: ubuntu-latest', '    needs: release-proven',
      `    if: ${JOB_IFS.push}`, '    timeout-minutes: 5', '    steps:', '      - run: node tests/zz-merged.mjs', ''].join('\n');
    const fixed = writeGateNeeds(merged);
    const jobs = parseWorkflow(fixed);
    const probs = gateProblems(fixed, jobs);
    const moved = jobs[jobs.length - 1].name === GATE_JOB && fixed.includes('  # a job a merge appended below the gate\n  zz-merged:') && !probs.length && gateProblems(merged, parseWorkflow(merged)).length > 0;
    console.log(`  ${moved ? 'ok      ' : 'FAILED  '} --write moves a gate a merge left above a job back to the end, needing that job${moved ? '' : ` (${probs.join('; ') || 'not moved'})`}`);
    if (!moved) bad++;
  }

  console.log(`\n  ${bad ? `${bad} arm(s) FAILED` : `all ${arms.length} defects caught by their named `
    + `assertion, all ${controls.length} controls silent`}`);
  return bad ? 1 : 0;
}

const argv = process.argv.slice(2);
try {
  const code = argv.includes('--selftest')
    ? await selftest()
    : await runReport({ write: argv.includes('--write') });
  process.exit(code);
} catch (e) {
  console.error(e.message);
  process.exit(e.harness ? 2 : 1);
}
