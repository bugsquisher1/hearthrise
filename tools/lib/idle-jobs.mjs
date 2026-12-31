// ═══════════════════════════════════════════════════════════════════════════
// tools/lib/idle-jobs.mjs — THE JOBS OF A RUN WITH NOTHING TO RUN (2026-12-23)
//
// Since the proofs moved to the night (night-proofs.mjs), 33 of smoke.yml's 100 jobs hold nothing but proofs that wait: by day each one
// took a runner, installed its tools, printed SKIP and ended. The account runs 40 jobs at once, so they stood in line before jobs that
// had something to say. smoke.yml's first job names them now, and their if: (workflow-delta.mjs idleIf) skips them.
//
// A SKIP IS EARNED, NEVER ASSUMED. A job is named only when every one of these holds, and anything else runs it:
//   IDLE-IF       it carries idleIf with its own name
//   IDLE-READ     every line of it is one this file knows: the setup below, or a command behind the gate. A plain test, an env:, a
//                 shell operator, a step or a key nobody taught this reader: the job runs. A second reader (run-ci-local
//                 parseWorkflow) must find the same commands
//   IDLE-PLAN     the plan the job's own first command would make (mutant-gate.mjs planOf, by the job's own name) skips every command
//   IDLE-SWEEP    the run is not a full sweep, and the rule is protected-only
//   IDLE-BLIND    the diff was read; nothing this push stopped running (`lost`); and the last nightly was read, since a proof it went
//                 red on is asked again. A rehearsal reads no nightly, and gates nothing
//   IDLE-NEEDS    a job that waits for another, and hands on or reads its work, is skipped with it or not at all
//   IDLE-SAME     the gate job works all of it out again on its own machine and must agree (release-proof.mjs gateVerdict)
// The two answers are an hour or more apart, so both read GitHub and main as they stood at one moment, the PIN: a nightly that ends in
// between, or a push to main, is not in either.
//
// Its arms and mutants: tests/idle-jobs.mjs.
// ═══════════════════════════════════════════════════════════════════════════
import { unwrapGate } from './guard-deps.mjs';
import { PLAIN_CMD, idleIf, runKey } from './workflow-delta.mjs';
import { GATE_JOB, PROOF_JOB, jobIfs } from './release-proof.mjs';

/* What a job may hold beside its gated commands: tools to run them with, and pictures of a failure. */
const USES = new Set(['actions/checkout@v4', 'actions/setup-node@v4', './.github/actions/playwright-chromium', './.github/actions/db-cache', 'actions/upload-artifact@v4', 'actions/download-artifact@v4']);
const SETUP = new Set(['npm install --no-audit --no-fund']);
const JOB_KEYS = { 'runs-on': /^ubuntu-latest$/, needs: /^(release-proven|\[release-proven(, [\w-]+)+\])$/, if: /./, 'timeout-minutes': /^\d+$/, steps: /^$/ };
/* The one variable a job may set: release-proven's answer, handed to every job (mutant-gate.mjs handed). */
const OWN_ENV = ['    env:', '      HR_OWN_SWEEP: ${{ needs.release-proven.outputs.sweep }}',
  /* the checkout's own: a stalled download is retried (2026-12-25; until 12-28 no line here knew it, so not one job was ever skipped) */
  '        env:', "          GIT_HTTP_LOW_SPEED_LIMIT: '1000000'", "          GIT_HTTP_LOW_SPEED_TIME: '60'"];
const STEP_KEYS = { name: /./, uses: /./, if: /./, run: /./, with: /^$/ };

/** The gated commands of a job whose every line this reader knows: { cmds }, or { why } it must run. Pure. */
export function readJob(text, job) {
  const lines = String(text).replace(/\r\n/g, '\n').split('\n');
  const heads = lines.flatMap((l, i) => (l === `  ${job}:` ? [i] : []));
  if (heads.length !== 1) return { why: `smoke.yml names it ${heads.length} times` };
  const cmds = [];
  let block = null;
  const command = (c) => {
    if (SETUP.has(c)) return null;
    if (c === unwrapGate(c)) return `it runs a command that never waits (${c})`;
    if (!PLAIN_CMD.test(c)) return `a command this reader does not know (${c})`;
    cmds.push(c);
    return null;
  };
  for (const l of lines.slice(heads[0] + 1)) {
    if (!l.trim() || /^ *#/.test(l) || OWN_ENV.includes(l)) continue;
    const indent = l.length - l.trimStart().length;
    if (indent <= 2) break;
    if (block && indent > 8) { const no = block === 'run' && command(l.trim()); if (no) return { why: no }; continue; }
    block = null;
    const m = (indent === 4 ? /^ {4}([\w-]+):(?: (.*))?$/ : /^ {6}(?:- | {2})([\w-]+):(?: (.*))?$/).exec(l);
    const keys = indent === 4 ? JOB_KEYS : STEP_KEYS;
    const [key, value] = m ? [m[1], (m[2] || '').trim()] : [];
    if (!m || !Object.hasOwn(keys, key) || !keys[key].test(value)) return { why: `a line this reader does not know (${l.trim()})` };
    if (key === 'uses' && !USES.has(value)) return { why: `it uses ${value}` };
    if (key === 'with') block = 'with';
    if (key === 'run' && value === '|') block = 'run';
    else if (key === 'run') { const no = command(value); if (no) return { why: no }; }
  }
  return cmds.length ? { cmds } : { why: 'it holds no command behind the gate' };
}

/** Why a plan cannot say that a job has nothing to run, or null. `plan`: mutant-gate.mjs planOf's. Pure. */
export function whyBlind(plan) {
  if (!plan) return 'it has no plan';
  if (plan.full) return `the run is a full sweep (${plan.why})`;
  if (!plan.night) return 'the run is not under protected-only';
  if (plan.all) return `every protected proof runs: ${plan.all}`;
  if (!Array.isArray(plan.lost) || plan.lost.length) return 'this push no longer runs a command it ran before';
  if (!plan.rehearsal && !plan.nightly) return 'the last nightly could not be read';
  return null;
}

/**
 * { idle: Map(job -> why), busy: Map(job -> why) } over every job that carries idleIf. `jobs` is run-ci-local parseWorkflow(text), the
 * second reader; `planOf(job)` and `decide(cmd, plan)` are tools/mutant-gate.mjs's. A plan that throws leaves its job running.
 */
export function idleJobs({ text, jobs, planOf, decide }) {
  const idle = new Map(); const busy = new Map();
  for (const [job, cond] of jobIfs(text)) {
    if (cond !== idleIf(job)) continue;
    const { cmds, why } = readJob(text, job);
    if (why) { busy.set(job, why); continue; }
    const other = (jobs.find((j) => j.name === job)?.steps || []).flatMap((s) => s.run).filter((c) => !SETUP.has(c));
    if (other.join('\n') !== cmds.join('\n')) { busy.set(job, 'the two readers of smoke.yml find other commands in it'); continue; }
    let plan;
    try { plan = planOf(job); } catch (e) { busy.set(job, `its plan could not be made (${String(e.message || e).split('\n')[0]})`); continue; }
    const blind = whyBlind(plan);
    if (blind) { busy.set(job, blind); continue; }
    const runs = cmds.map((c) => [c, decide(c, plan)]).find(([, d]) => !d || d.run !== false);
    if (runs) busy.set(job, `${runKey(runs[0])}: ${runs[1]?.why}`);
    else idle.set(job, `${cmds.length} command(s), and every one of them waits for the nightly`);
  }
  const pairs = jobs.filter((j) => j.name !== GATE_JOB).flatMap((j) => (j.needs || []).filter((n) => n !== PROOF_JOB).map((n) => [j.name, n]));
  const run = (job, other) => { idle.delete(job); busy.set(job, `it works with ${other}, which runs`); };
  for (let more = true; more;) {
    more = false;
    for (const [a, b] of pairs) if (idle.has(a) !== idle.has(b)) { more = true; if (idle.has(a)) run(a, b); else run(b, a); }
  }
  return { idle, busy };
}

// ── THE PIN ─────────────────────────────────────────────────────────────────
const PIN = /^(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ) ([0-9a-f]{40})$/;
/** `<time> <main's commit>` as { at, main }. Throws on anything else. Pure. */
export function readPin(pin) {
  const m = PIN.exec(String(pin || ''));
  if (!m || !Number.isFinite(Date.parse(m[1]))) throw new Error('the moment both answers read GitHub at is not in release-proven\'s output');
  return { at: Date.parse(m[1]), main: m[2] };
}
export const makePin = (now, main) => { const p = `${new Date(now).toISOString().replace(/\.\d+Z$/, 'Z')} ${main}`; readPin(p); return p; };

/**
 * mutant-gate's git and GitHub (`io`) as they stood at the pin, each read, fetch, diff and file of a commit asked for once for every job. A run that ended
 * after it is still going: a list asked for finished runs has no row for it. main is the pin's commit. A read made after `until` throws.
 */
export function pinnedIo(io, { at, main }, { now = Date.now, until = Infinity } = {}) {
  const kept = new Map();
  const once = (key, make) => {
    if (!kept.has(key)) { try { kept.set(key, { value: make() }); } catch (error) { kept.set(key, { error }); } }
    const k = kept.get(key);
    if (k.error) throw k.error;
    return k.value;
  };
  const then = (path, r) => {
    if (!Array.isArray(r?.workflow_runs)) return r;
    const asked = /[?&]status=/.test(path);
    return { ...r, workflow_runs: r.workflow_runs.flatMap((w) => (w.status !== 'completed' || Date.parse(w.updated_at) <= at ? [w] : asked ? [] : [{ ...w, status: 'in_progress', conclusion: null }])) };
  };
  const mainIs = (a) => (a === '+refs/heads/main:refs/remotes/origin/main' ? `+${main}:refs/remotes/origin/main` : a);
  return {
    ...io,
    ok: (args) => (args[0] === 'fetch' ? once(JSON.stringify(args), () => io.ok(args.map(mainIs))) : io.ok(args)),
    git: (args) => (args[0] === 'show' ? once(JSON.stringify(args), () => io.git(args)) : io.git(args)),
    diff: (range) => once(`diff ${range}`, () => io.diff(range)),
    reader: (env) => { const get = io.reader(env); return (path) => once(path, () => { if (now() > until) throw new Error('reading GitHub took too long'); return then(path, get(path)); }); },
  };
}
