#!/usr/bin/env node
// tools/release-proven.mjs — IS THIS COMMIT ALREADY PROVED GREEN? AND MAY IT GO LIVE?
//
//   node tools/release-proven.mjs             smoke.yml's first job (release-proven): proven=true|false to $GITHUB_OUTPUT. A push to
//                                             main its release run proved, or a push of prose and apply notes over a proven
//                                             commit (records=true: --records judges the notes), skips the matrix. Otherwise idle=|a|b|
//                                             names the jobs with nothing to run on this commit (tools/lib/idle-jobs.mjs). The nightly, a
//                                             dispatch off release/** and an unproved main push first wait for the release runs in
//                                             flight. Anywhere but GitHub it says why nothing is skipped, exit 0.
//   node tools/release-proven.mjs --records   the record checks an apply's notes need (RECORD_CHECKS), in smoke.yml's first job
//   node tools/release-proven.mjs --gate      smoke.yml's last job (gate): one verdict on every job's result (NEEDS = toJSON(needs)). A job
//                                             skipped for having nothing to run is green only when this job works that out again itself
//   node tools/release-proven.mjs --deploy    pages.yml's first job (proof): exit 1 unless the commit is proven (tools/lib/release-proof.mjs)
//   node tools/release-proven.mjs --selftest  every decision on planted runs, events and files; each rule dropped in turn is caught
//
// WHY (lane/ci-speed, 2026-11-18). main is only pushed to a commit its release run already proved green (CLAUDE.md §3.3:
// release green, then push main). smoke.yml then ran the whole matrix again on that commit: 44029348045 held the runner slots
// for 31 min (229 job-min), 43715000064 for 2 h, while the Pages deploy and the next fix-forward queued behind it. Since 11-02
// tools/mutant-gate.mjs skipped main's PROOFS on a release run's say-so; this skips the whole run. Every other job `needs`
// release-proven and is skipped when it answers proven=true, so main's run is green in about a minute.
//
// IT CANNOT BE FOOLED INTO A SKIP. proven=true only when GitHub lists a run that meets every one of PROOF_RULES
// (tools/lib/ci-history.mjs, the same rule mutant-gate reads): this very commit, .github/workflows/smoke.yml, a release/**
// branch, event push (a dispatch can carry a rehearse_range that narrows its plan, and its inputs cannot be read back),
// completed with conclusion success, this repository (not a fork), not this run. Or the push holds only prose (docs/**, a .md the
// site does not serve) and an apply's notes (the sidecars, the live-hash baseline) over such a commit: the notes' own checks run in
// release-proven, and a red one fails that job and so the gate (Tyler, 2026-12-23). A read that fails, an answer that does not parse,
// or no such run: proven=false, and every job runs as it always did. A failure here can only cost a full run.
//
// RELEASES GO FIRST, THE PROOF COMES BEFORE THE DEPLOY (lane/release-safety, 2026-12-17, audit findings 1, 2 and 8). paths-ignore
// is gone: it started no run for v0.3.9 and v0.3.10, which went live with no release run at all. The gate job turns 97 results into
// the one check a ruleset on main can require. pages.yml deploys only what --deploy accepts. And a run that is not a release waits
// here, before its matrix takes the runners, while a release run is in flight (bounded by WAIT_MAX_MS, then it runs in full).
// A FEATURE BRANCH'S OWN RUN DOES NOT WAIT AND DOES NOT TAKE THE LINE (2026-12-24): started by hand while a release run is in flight, it
// plays only the tests its branch touches, in this job (--touched: guards-for --run), and every other job is skipped. The gate works
// out for itself that the run may (release-proof.mjs mayNarrow), and no reader takes a run by hand on a feature branch as proof.
// mutant-anchors: none — the selftest plants into planted run lists, fake GitHub answers and copies of the rule objects, never a file
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job client-guards, step "Release preflight, release-proven and the nightly line - their own proofs"):
//  THE RELEASE'S OWN SPEED TOOLS (lane/ci-speed, 2026-11-18), offline fixtures, under 2 s together: release-preflight
//  finds the pins (every --check twin in any job, mutant anchors, the CI shape) before a push; release-proven lets main
//  skip a commit a green release run proved and can be fooled by no planted run; nightly-health says when a red,
//  cancelled or stale nightly turns every release into a full sweep.
import { spawnSync } from 'node:child_process';
import { appendFileSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMain } from '../tests/_is-main.mjs';
import { parseWorkflow } from '../tests/run-ci-local.mjs';
import { REAL, decide as decideCommand, decideMode, ownSweep, planOf } from './mutant-gate.mjs';
import { idleJobs, makePin, pinnedIo, readPin } from './lib/idle-jobs.mjs';
import { PROOF_RULES, PREVIOUS_RULES, provedBy, readProved, githubReader, currentRuns, readNightly, previousRelease, runJobs, FRESH_RUNS } from './lib/ci-history.mjs';
import { mayRunFull } from './lib/last-look.mjs';
import {
  GATE_JOB, PROOF_JOB, JOB_IFS, jobClass, expected, gateVerdict, deployVerdict, planDocsOnly, releasesInFlight, yields, mayNarrow,
  servedBy, isDocs, isNote, filesBetween, testFixBase, sleepSync, EMERGENCY_MIN, RECORD_CHECKS,
} from './lib/release-proof.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
/* The longest a run waits for release runs before it runs in full anyway: a release run's wall time on a busy day (92 min,
   findings-ops 8) and its queue. smoke.yml's release-proven timeout-minutes sits above it. */
export const WAIT_MAX_MS = 120 * 60000;
const POLL_MS = 2 * 60000;

/** Whether this event may skip on a release run's proof. Pure. Null when it may; else the reason it runs in full. */
export function whyNotAsked(env) {
  if (env.GITHUB_ACTIONS !== 'true') return 'not a GitHub Actions run';
  if (env.GITHUB_EVENT_NAME !== 'push') return `a ${env.GITHUB_EVENT_NAME || 'unknown'} event runs in full (only a push to main can skip)`;
  if (env.GITHUB_REF !== 'refs/heads/main') return `a push to ${env.GITHUB_REF || 'an unknown ref'} runs in full (only main can skip)`;
  if (!/^[0-9a-f]{40}$/.test(env.GITHUB_SHA || '')) return 'no commit sha in the environment';
  return null;
}

/** { proven, why } for this environment; `read` is GitHub's answer for this commit (readProved), injectable. Never throws. */
export function decide(env, read = readProved, { asked = whyNotAsked } = {}) {
  const no = asked(env);
  if (no) return { proven: false, why: `${no}: every job runs` };
  let hit;
  try { hit = read(env); } catch (e) { return { proven: false, why: `GitHub could not be read (${String(e.message || e).slice(0, 160)}): every job runs` }; }
  if (!hit) return { proven: false, why: `no green release run of ${env.GITHUB_SHA.slice(0, 9)} on record: every job runs` };
  return { proven: true, why: `run ${hit.id} on ${hit.branch} proved ${env.GITHUB_SHA.slice(0, 9)} green: every job is skipped` };
}

/**
 * The whole first job: decide (a main push its release proved), then a push of prose and notes over a proven commit, then the wait for the
 * release runs in flight. `o`: { get, read, served, sleep, now, waitMax, log, docs, inFlight, mayYield, narrow }, each injectable; the last
 * four are the selftest's knobs. Never throws: a read that fails runs everything now.
 */
export function plan(env, o = {}) {
  const { get, served = () => false, sleep = sleepSync, now = Date.now, waitMax = WAIT_MAX_MS, log = () => {} } = o;
  const read = o.read || ((e) => readProved(e, get));
  const docs = o.docs || planDocsOnly;
  const inFlight = o.inFlight || releasesInFlight;
  const mayYield = o.mayYield || yields;
  const narrow = o.narrow || mayNarrow;
  if (env.GITHUB_ACTIONS !== 'true') return { proven: false, why: 'not a GitHub Actions run: every job runs' };
  let d = decide(env, read);
  if (d.proven) return d;
  if (env.GITHUB_EVENT_NAME === 'push' && /^[0-9a-f]{40}$/.test(env.GITHUB_SHA || '')) {
    try {
      const p = docs({ sha: env.GITHUB_SHA, get, repo: env.GITHUB_REPOSITORY, own: env.GITHUB_RUN_ID, served });
      if (p) return p;
    } catch (e) { d = { ...d, why: `${d.why} (the prose and notes check could not read GitHub: ${String(e.message || e).slice(0, 120)})` }; }
  }
  if (!mayYield(env)) return d;
  const start = now();
  for (;;) {
    let runs;
    try { runs = inFlight({ get, repo: env.GITHUB_REPOSITORY, own: env.GITHUB_RUN_ID }); }
    catch (e) { return { proven: false, why: `${d.why}; the release runs in flight could not be read (${String(e.message || e).slice(0, 120)}), so it waits no longer` }; }
    const waited = Math.round((now() - start) / 60000);
    if (!runs.length) return { ...d, why: waited ? `${d.why} (after ${waited} min behind release runs)` : d.why };
    if (!waited && narrow(env)) return { proven: true, touched: true, why: `release run(s) ${runs.map((r) => r.id).join(', ')} in flight: this run plays only the tests its branch touches, in this one job, and every other job is skipped. It is NO RECORD: for the wide check start it again after the release, or ask for the full sweep (rehearse_range=full), which waits` };
    if (now() - start >= waitMax) return { proven: false, why: `${d.why}; release run(s) ${runs.map((r) => r.id).join(', ')} still going after ${waited} min, so it runs in full now` };
    log(`release-proven: release run(s) ${runs.map((r) => `${r.id} (${r.branch}, ${r.status})`).join(', ')} in flight; this run waits before it takes the runners (${waited} min so far)`);
    sleep(POLL_MS);
    d = decide(env, read);
    if (d.proven) return { ...d, why: `${d.why} (after ${Math.round((now() - start) / 60000)} min behind its release run)` };
  }
}

// ── --selftest ─────────────────────────────────────────────────────────────
const SHA = 'a'.repeat(40);
const REPO = 'owner/game';
const run = (o = {}) => ({ id: 7, head_sha: SHA, path: '.github/workflows/smoke.yml', head_branch: 'release/v0.2.137', event: 'push',
  status: 'completed', conclusion: 'success', repository: { full_name: REPO }, head_repository: { full_name: REPO }, created_at: '2026-12-10T00:00:00Z', ...o });
const MAIN = { GITHUB_ACTIONS: 'true', GITHUB_EVENT_NAME: 'push', GITHUB_REF: 'refs/heads/main', GITHUB_SHA: SHA, GITHUB_RUN_ID: '99', GITHUB_REPOSITORY: REPO };
/* Each planted run must NOT prove the commit; [label, run]. */
const FOOLS = [
  ['another commit', run({ head_sha: 'b'.repeat(40) })],
  ['another workflow file', run({ path: '.github/workflows/pages.yml' })],
  ['the next branch', run({ head_branch: 'next' })],
  ['a lane branch named like a release', run({ head_branch: 'lane/release/x' })],
  ['a dispatch', run({ event: 'workflow_dispatch' })],
  ['a pull request from a branch named release/x', run({ event: 'pull_request' })],
  ['a red run', run({ conclusion: 'failure' })],
  ['a cancelled run', run({ conclusion: 'cancelled' })],
  ['a run still going', run({ status: 'in_progress', conclusion: null })],
  ['a fork\'s run', run({ head_repository: { full_name: 'someone/game' } })],
  ['this run itself', run({ id: 99 })],
];
/* Each environment must not skip even with a green release run on record; [label, env]. */
const EVENTS = [
  ['the nightly schedule', { ...MAIN, GITHUB_EVENT_NAME: 'schedule' }],
  ['a dispatch on main', { ...MAIN, GITHUB_EVENT_NAME: 'workflow_dispatch' }],
  ['a pull request', { ...MAIN, GITHUB_EVENT_NAME: 'pull_request', GITHUB_REF: 'refs/pull/1/merge' }],
  ['a push to a release branch', { ...MAIN, GITHUB_REF: 'refs/heads/release/v0.2.137' }],
  ['a push to next', { ...MAIN, GITHUB_REF: 'refs/heads/next' }],
  ['a local run', { ...MAIN, GITHUB_ACTIONS: '' }],
  ['no sha', { ...MAIN, GITHUB_SHA: '' }],
];

function checks(impl) {
  const ctx = { sha: SHA, own: '99', repo: REPO };
  const out = [[!!impl.provedBy([run()], ctx), 'a green release push of this commit proves it']];
  for (const [label, r] of FOOLS) out.push([!impl.provedBy([r], ctx), `${label} proves nothing`]);
  out.push([!!impl.provedBy([run({ conclusion: 'failure', id: 5 }), run({ id: 6 })], ctx), 'a green run beside a red one of the same commit proves it']);
  const green = () => ({ id: 7, branch: 'release/v0.2.137' });
  out.push([impl.decide(MAIN, green).proven === true, 'a push to main with a green release run skips']);
  for (const [label, env] of EVENTS) out.push([impl.decide(env, green).proven === false, `${label} runs in full`]);
  out.push([impl.decide(MAIN, () => null).proven === false, 'no green release run: main runs in full']);
  out.push([impl.decide(MAIN, () => { throw new Error('HTTP 502'); }).proven === false, 'a failed read runs in full']);
  out.push([/HTTP 502/.test(impl.decide(MAIN, () => { throw new Error('HTTP 502'); }).why), 'a failed read says why']);
  return out;
}

/* ── a planted GitHub: commits, their files over each other, and runs ── */
const C = Object.fromEntries(['A', 'B', 'Cd', 'L', 'N', 'S', 'X', 'T', 'U', 'Y', 'Bx', 'M', 'Z', 'W', 'R2'].map((k, i) => [k, (i + 1).toString(16).padStart(2, '0').repeat(20)]));
const FILES = {   /* base...head: what stands between (ahead); anything absent is diverged */
  [`${C.A}...${C.B}`]: ['docs/notes.md', 'README.md'],
  [`${C.A}...${C.Cd}`]: ['src/app/boot.js'],
  [`${C.A}...${C.L}`]: ['legal/PRIVACY_POLICY.md'],
  [`${C.A}...${C.N}`]: ['supabase/migration-notes/1274-x.sql.json', 'tests/live-hash-drift.baseline.json'],
  [`${C.A}...${C.S}`]: ['supabase/migrations/1275-x.sql'],
  [`${C.X}...${C.T}`]: ['tests/account-gold.mjs'],
  [`${C.X}...${C.U}`]: ['tests/account-gold.mjs', 'src/core/gold.js'],
  [`${C.X}...${C.Y}`]: ['docs/why.md'],
  [`${C.X}...${C.Bx}`]: ['docs/why.md'],
  [`${C.A}...${C.M}`]: ['src/app/boot.js'],
  [`${C.A}...${C.W}`]: Array.from({ length: 300 }, (_, i) => `docs/many-${i}.md`),
};
const SERVED = servedBy(['*.html', 'src/**/*.js', 'legal/PRIVACY_POLICY.md']);
function world({ runs = [], fail = false } = {}) {
  const calls = [];
  const get = (path) => {
    calls.push(path);
    if (fail) throw new Error('HTTP 502');
    const rows = (pred) => ({ workflow_runs: runs.filter(pred) });
    let m;
    if ((m = /^\/compare\/([0-9a-f]{40})\.\.\.([0-9a-f]{40})$/.exec(path))) {
      if (m[1] === m[2]) return { status: 'identical', files: [] };
      const f = FILES[`${m[1]}...${m[2]}`];
      return f ? { status: 'ahead', files: f.map((filename) => ({ filename })) } : { status: 'diverged', files: [] };
    }
    if ((m = /^\/actions\/runs\?head_sha=([0-9a-f]{40})&event=push&status=success&per_page=50$/.exec(path))) return rows((r) => r.head_sha === m[1] && r.event === 'push' && r.conclusion === 'success');
    if ((m = /^\/actions\/runs\?head_sha=([0-9a-f]{40})&event=push&per_page=50$/.exec(path))) return rows((r) => r.head_sha === m[1] && r.event === 'push');
    if (path === '/actions/workflows/smoke.yml/runs?event=push&status=success&per_page=50') return rows((r) => r.event === 'push' && r.conclusion === 'success');
    if (path === '/actions/workflows/smoke.yml/runs?event=push&status=failure&per_page=30') return rows((r) => r.event === 'push' && r.conclusion === 'failure');
    if (path === '/actions/workflows/smoke.yml/runs?per_page=30') return rows(() => true);
    throw new Error(`the planted GitHub was asked something it does not know: ${path}`);
  };
  return { get, calls };
}
const R = (o) => run({ created_at: '2026-12-16T00:00:00Z', ...o });
const GREEN_A = R({ id: 10, head_sha: C.A, head_branch: 'release/v0.3.15' });
const RED_X = R({ id: 11, head_sha: C.X, head_branch: 'release/v0.3.12', conclusion: 'failure' });
const NEXT_CD = R({ id: 12, head_sha: C.Cd, head_branch: 'next' });
const DEPLOY = { GITHUB_ACTIONS: 'true', GITHUB_EVENT_NAME: 'push', GITHUB_REF: 'refs/heads/main', GITHUB_REPOSITORY: REPO, GITHUB_ACTOR: 'owner', GITHUB_RUN_ID: '500' };
const own = (sha, o = {}) => R({ id: 20, head_sha: sha, head_branch: 'release/v0.3.12', status: 'in_progress', conclusion: null, ...o });
/* [label, env, runs, ok?, extra world] */
const DEPLOYS = [
  ['P: a commit its own release run proved deploys', { GITHUB_SHA: C.A }, [GREEN_A], true],
  ['D: prose over a proven commit deploys', { GITHUB_SHA: C.B }, [GREEN_A], true],
  ['D: an apply\'s note commit (sidecars + live-hash baseline) over a proven commit deploys', { GITHUB_SHA: C.N }, [GREEN_A], true],
  ['code over a proven commit is refused', { GITHUB_SHA: C.Cd }, [GREEN_A], false],
  ['a served .md (legal) over a proven commit is refused', { GITHUB_SHA: C.L }, [GREEN_A], false],
  ['a staged migration over a proven commit is refused (not a note)', { GITHUB_SHA: C.S }, [GREEN_A], false],
  ['a green run on next proves nothing', { GITHUB_SHA: C.Cd }, [NEXT_CD], false],
  ['T: a test-only fix over a red release run, its own re-run going, deploys', { GITHUB_SHA: C.T }, [RED_X, own(C.T)], true],
  ['T: a test-only fix whose own re-run already went red is refused', { GITHUB_SHA: C.T }, [RED_X, own(C.T, { status: 'completed', conclusion: 'failure' })], false],
  ['T: a test-only fix with no release run of its own is refused', { GITHUB_SHA: C.T }, [RED_X], false],
  ['T: tests and code over a red run are refused', { GITHUB_SHA: C.U }, [RED_X, own(C.U)], false],
  ['T: prose alone over a red run is no test fix', { GITHUB_SHA: C.Y }, [RED_X, own(C.Y)], false],
  ['D: prose over a red run (no proven base) is refused', { GITHUB_SHA: C.Bx }, [RED_X], false],
  ['a cut-short compare (300 files) proves nothing', { GITHUB_SHA: C.W }, [GREEN_A], false],
  ['a run off main is refused', { GITHUB_SHA: C.A, GITHUB_REF: 'refs/heads/release/v0.3.15' }, [GREEN_A], false],
  ['E: a dispatch with an emergency reason deploys, said loudly', { GITHUB_SHA: C.Cd, GITHUB_EVENT_NAME: 'workflow_dispatch', HR_EMERGENCY_REASON: 'P0: sign-in broken for everyone' }, [], true],
  ['E: an emergency reason on a push counts for nothing', { GITHUB_SHA: C.Cd, HR_EMERGENCY_REASON: 'P0: sign-in broken for everyone' }, [GREEN_A], false],
  ['E: an emergency reason of a word is refused', { GITHUB_SHA: C.Cd, GITHUB_EVENT_NAME: 'workflow_dispatch', HR_EMERGENCY_REASON: 'urgent' }, [], false],
  ['a rollback dispatch to a proven commit of main deploys it', { GITHUB_SHA: C.M, GITHUB_EVENT_NAME: 'workflow_dispatch', HR_DEPLOY_SHA: C.A }, [GREEN_A], true],
  ['a rollback dispatch to a commit main does not hold is refused', { GITHUB_SHA: C.M, GITHUB_EVENT_NAME: 'workflow_dispatch', HR_DEPLOY_SHA: C.Z }, [R({ id: 13, head_sha: C.Z })], false],
  ['a read of GitHub that fails is refused', { GITHUB_SHA: C.A }, [GREEN_A], false, { fail: true }],
];
function deployChecks(rules) {
  return DEPLOYS.map(([label, env, runs, ok, extra]) => {
    const w = world({ runs, ...(extra || {}) });
    const v = deployVerdict({ env: { ...DEPLOY, ...env }, get: w.get, served: SERVED, sleep: () => {}, tries: 2 }, rules);
    const want = (env.HR_DEPLOY_SHA || env.GITHUB_SHA);
    return [v.ok === ok && (!v.emergency || /EMERGENCY/.test(v.why)) && (!v.ok || v.sha === want), `${label}${v.ok === ok ? '' : ` (got ${v.ok}: ${v.why})`}`];
  });
}

/* ── the gate, on a planted smoke.yml and planted results ── */
const GATE_YML = ['name: smoke', 'jobs:', `  ${PROOF_JOB}:`, `    if: ${JOB_IFS.proof}`, '  tests:', '    needs: release-proven', `    if: ${JOB_IFS.push}`,
  '  load:', '    needs: release-proven', `    if: ${JOB_IFS.sweep}`, `  ${GATE_JOB}:`, `    if: ${JOB_IFS.gate}`, ''].join('\n');
const N = (proof, tests, load, proven) => ({ [PROOF_JOB]: { result: proof, outputs: proven ? { proven } : {} }, tests: { result: tests, outputs: {} }, load: { result: load, outputs: {} } });
const TOUCHED = (proof = 'success', rest = 'skipped', proven = 'true') => { const n = N(proof, rest, rest, proven); n[PROOF_JOB].outputs.touched = 'true'; return n; };
/* [label, needs, event, ok?, text, the gate's own mayNarrow] */
const GATES = [
  ['a push run with every job green is green', N('success', 'success', 'skipped', 'false'), 'push', true],
  ['a proven push (every job skipped) is green', N('success', 'skipped', 'skipped', 'true'), 'push', true],
  ['the nightly with the sweep-only job green is green', N('success', 'success', 'success', 'false'), 'schedule', true],
  ['a pull request (release-proven skipped) is green', N('skipped', 'success', 'skipped', ''), 'pull_request', true],
  ['a failed job is red', N('success', 'failure', 'skipped', 'false'), 'push', false],
  ['a cancelled job is red', N('success', 'cancelled', 'skipped', 'false'), 'push', false],
  ['a job skipped on a commit nothing proved is red', N('success', 'skipped', 'skipped', 'false'), 'push', false],
  ['the sweep-only job skipped on the nightly is red', N('success', 'success', 'skipped', 'false'), 'schedule', false],
  ['release-proven failed is red', N('failure', 'success', 'skipped', 'false'), 'push', false],
  ['proven on a schedule is red (the sweep never skips)', N('success', 'skipped', 'success', 'true'), 'schedule', false],
  ['a job missing from needs is red', (() => { const n = N('success', 'success', 'skipped', 'false'); delete n.load; return n; })(), 'push', false],
  ['a job in needs that smoke.yml does not run is red', { ...N('success', 'success', 'skipped', 'false'), ghost: { result: 'success' } }, 'push', false],
  ['a job with an if: the gate does not know is red', N('success', 'success', 'skipped', 'false'), 'push', false, GATE_YML.replace(`    if: ${JOB_IFS.push}`, "    if: ${{ always() && github.ref == 'refs/heads/main' }}")],
  ['no needs at all is red', null, 'push', false],
  ['a feature branch\'s run by hand, cut to its touched tests behind a release, is green', TOUCHED(), 'workflow_dispatch', true, null, true],
  ['the same run is red when the gate finds it may not be cut', TOUCHED(), 'workflow_dispatch', false, null, false],
  ['a push cut to its touched tests is red', TOUCHED(), 'push', false, null, false],
  ['a cut run whose tests went red is red', TOUCHED('failure'), 'workflow_dispatch', false, null, true],
  ['a cut run that skipped nothing is red', TOUCHED('success', 'success', 'false'), 'workflow_dispatch', false, null, true],
  ['a feature branch\'s run by hand that says proven with no word of its touched tests is red', N('success', 'skipped', 'skipped', 'true'), 'workflow_dispatch', false, null, true],
];
function gateChecks(k) {
  return GATES.map(([label, needs, event, ok, text, narrow]) => {
    const v = gateVerdict({ needs, text: text || GATE_YML, event, narrow }, k);
    return [v.ok === ok, `${label}${v.ok === ok ? '' : ` (got ${v.ok}: ${v.problems.join('; ')})`}`];
  });
}

/* ── the plan: the prose-only skip and the wait ── */
function planChecks(o = {}) {
  const out = [];
  const push = out.push.bind(out);
  /* a planted rule that loops or throws is a failed check, not a crashed harness */
  out.push = (fn) => { try { return push(typeof fn === 'function' ? fn() : fn); } catch (e) { return push([false, `threw: ${e.message}`]); } };
  const go = (env, runs, extra = {}) => {
    let t = 0; let sleeps = 0; const w = world({ runs });
    const r = plan({ ...MAIN, ...env }, { get: w.get, served: SERVED, now: () => t, sleep: (ms) => { sleeps++; t += ms; if (sleeps > 500) throw new Error('never stops waiting'); (extra.onSleep || (() => {}))(runs, sleeps); }, ...o, ...extra.o });
    return { ...r, sleeps };
  };
  const live = (id, branch = 'release/v0.3.16') => R({ id, head_sha: C.Cd, head_branch: branch, status: 'in_progress', conclusion: null });
  out.push(() => [go({ GITHUB_SHA: C.B, GITHUB_REF: 'refs/heads/release/v0.3.16' }, [GREEN_A]).proven === true, 'a prose-only push over a proven commit skips every job']);
  out.push(() => [!go({ GITHUB_SHA: C.B }, [GREEN_A]).records, 'prose asks for no record check']);
  out.push(() => { const r = go({ GITHUB_SHA: C.N }, [GREEN_A]); return [r.proven === true && r.records === true, 'an apply\'s notes over a proven commit skip every job and ask for the record checks']; });
  out.push(() => [go({ GITHUB_SHA: C.S }, [GREEN_A]).proven === false, 'a staged migration over a proven commit runs every job']);
  out.push(() => [go({ GITHUB_SHA: C.Cd, GITHUB_REF: 'refs/heads/release/v0.3.16' }, [GREEN_A]).proven === false, 'a code push over a proven commit runs every job']);
  out.push(() => [go({ GITHUB_SHA: C.L, GITHUB_REF: 'refs/heads/next' }, [GREEN_A]).proven === false, 'a served .md over a proven commit runs every job']);
  out.push(() => [go({ GITHUB_SHA: C.Bx, GITHUB_REF: 'refs/heads/next' }, [RED_X]).proven === false, 'prose over a commit nothing proved runs every job']);
  out.push(() => { const rel = go({ GITHUB_SHA: C.Cd, GITHUB_REF: 'refs/heads/release/v0.3.16' }, [GREEN_A, live(30, 'release/v0.3.17')]); return [rel.proven === false && rel.sleeps === 0, 'a release run never waits for another release run']; });
  out.push(() => { const night = go({ GITHUB_SHA: C.Cd, GITHUB_EVENT_NAME: 'schedule' }, [GREEN_A, live(31)], { onSleep: (runs, n) => { if (n === 3) runs.splice(1, 1); } }); return [night.proven === false && night.sleeps === 3, 'the nightly waits while a release run is in flight, then runs in full']; });
  const hand = (ref, more = {}, runs = [live(36)]) => go({ GITHUB_SHA: C.Cd, GITHUB_EVENT_NAME: 'workflow_dispatch', GITHUB_REF: `refs/heads/${ref}`, ...more }, runs, { onSleep: (rs, n) => { if (n === 2) rs.splice(0); } });
  out.push(() => { const r = hand('feat/x'); return [r.touched === true && r.proven === true && r.sleeps === 0 && /NO RECORD/.test(r.why), 'a feature branch started by hand behind a release plays its touched tests at once, and says it is no record']; });
  out.push(() => { const r = hand('feat/x', {}, []); return [!r.touched && r.proven === false && r.sleeps === 0, 'with no release in flight it runs every job, as before']; });
  out.push(() => { const r = hand('feat/x', { HR_MUTANT_GATE_RANGE: 'full' }); return [!r.touched && r.proven === false && r.sleeps === 2, 'a full sweep asked for by name waits for the release and then runs every job']; });
  out.push(() => [['main', 'next', 'set/v0.3.46'].every((b) => { const r = hand(b); return !r.touched && r.proven === false && r.sleeps === 2; }), 'a dispatch on main, next or a set waits and runs every job']);
  out.push(() => { const relDispatch = go({ GITHUB_SHA: C.Cd, GITHUB_EVENT_NAME: 'workflow_dispatch', GITHUB_REF: 'refs/heads/release/v0.3.16' }, [live(32, 'release/v0.3.17')]); return [relDispatch.sleeps === 0, 'a dispatch on release/** (a missing run started by hand) does not wait']; });
  out.push(() => { const mainWait = go({ GITHUB_SHA: C.T }, [RED_X, live(33)], { onSleep: (runs, n) => { if (n === 2) { runs.splice(1, 1); runs.push(R({ id: 34, head_sha: C.T, head_branch: 'release/v0.3.12' })); } } }); return [mainWait.proven === true && mainWait.sleeps === 2, 'a main push waits for its release run and then skips on its proof']; });
  out.push(() => { const forever = go({ GITHUB_SHA: C.Cd, GITHUB_EVENT_NAME: 'schedule' }, [live(35)]); return [forever.proven === false && forever.sleeps * POLL_MS >= WAIT_MAX_MS && forever.sleeps * POLL_MS <= WAIT_MAX_MS + POLL_MS, 'the wait ends at WAIT_MAX_MS and the run goes on in full']; });
  out.push(() => { const unread = (() => { let sleeps = 0; const r = plan({ ...MAIN, GITHUB_SHA: C.Cd, GITHUB_EVENT_NAME: 'schedule' }, { get: () => { throw new Error('HTTP 502'); }, served: SERVED, now: () => 0, sleep: () => { sleeps++; if (sleeps > 5) throw new Error('waits on a failed read'); }, ...o }); return { ...r, sleeps }; })();
  return [unread.proven === false && unread.sleeps === 0 && /could not be read/.test(unread.why), 'a failed read of the runs in flight waits for nothing and says why']; });
  return out;
}

/* ── A FILTERED LIST THAT IS DAYS OLD (2026-12-23, v0.3.40; ci-history.mjs currentRuns): GitHub leaves the newest runs out of every
   list it filters, and tells them all with no filter. Every deploy verdict must come out as it does on a current list. ── */
const NIGHT = { ...run({ id: 40, head_sha: C.A, head_branch: 'main', event: 'schedule', conclusion: 'failure', created_at: '2026-12-16T03:17:00Z' }), updated_at: '2026-12-16T05:00:00Z' };
const OLD_NIGHT = { ...NIGHT, id: 39, head_sha: C.Z, updated_at: '2026-12-10T05:00:00Z', created_at: '2026-12-10T03:17:00Z' };
function staleChecks(current) {
  const stale = (runs, o = {}) => {
    const all = world({ runs, ...o }).get;
    const old = world({ runs: o.old || [], ...o }).get;
    return current((path) => (path === FRESH_RUNS ? (o.freshFails ? (() => { throw new Error('HTTP 502'); })() : { workflow_runs: runs })
      : /\/jobs\?/.test(path) ? { jobs: [{ name: 'a', conclusion: 'failure', steps: [] }] }
      : /branch=main&status=completed/.test(path) ? { workflow_runs: o.old || [] }
      : /runs\?.*(status|event|head_sha)=/.test(path) ? old(path) : all(path)));
  };
  const verdict = (env, get) => deployVerdict({ env: { ...DEPLOY, ...env }, get, served: SERVED, sleep: () => {}, tries: 2 });
  const safe = (label, fn) => { try { return [fn() === true, label]; } catch (e) { return [false, `${label} (threw: ${e.message})`]; } };
  return [
    ...DEPLOYS.map(([label, env, runs, ok, extra]) => safe(`${label}, on a filtered list that lacks the newest runs`, () => verdict(env, stale(runs, extra)).ok === ok)),
    safe('a run the old list calls green and the current one red proves nothing', () => verdict({ GITHUB_SHA: C.A }, stale([{ ...GREEN_A, conclusion: 'failure' }], { old: [GREEN_A] })).ok === false),
    safe('a run only the filtered list still holds counts', () => verdict({ GITHUB_SHA: C.A }, stale([NEXT_CD], { old: [GREEN_A] })).ok === true),
    safe('the current list unread is a failed read, never an old answer', () => verdict({ GITHUB_SHA: C.A }, stale([GREEN_A], { old: [GREEN_A], freshFails: true })).ok === false),
    safe('the last sweep is the last one, and no other branch\'s run', () => readNightly(stale([NIGHT, { ...NIGHT, id: 41, head_branch: 'next', updated_at: '2026-12-16T06:00:00Z' }], { old: [OLD_NIGHT] })).id === NIGHT.id),
    safe('the previous release is the last one', () => previousRelease({ head: C.T, own: '99', repo: REPO, get: stale([GREEN_A]), isAncestor: (x) => x === C.A })?.sha === C.A),
    safe('a list keeps to the length asked for', () => stale(Array.from({ length: 80 }, (_, i) => R({ id: 100 + i })))('/actions/workflows/smoke.yml/runs?event=push&status=success&per_page=50').workflow_runs.length === 50),
  ];
}

/* ── the look before a full run ── */
const LOOK_ENV = { ...MAIN, GITHUB_REF: 'refs/heads/release/v0.3.16', GITHUB_REF_NAME: 'release/v0.3.16', GITHUB_SHA: SHA };
function lookChecks(impl) {
  const OTHER = 'd'.repeat(40);
  const look = (o = {}) => ({ id: 50, head_sha: SHA, conclusion: 'success', path: '.github/workflows/lane-tests.yml', head_repository: { full_name: REPO }, ...o });
  const GOOD = [['plan', 'success'], ['before (1)', 'success'], ['before (2)', 'success'], ['touched', 'skipped']];
  const ask = (runs, { jobs = GOOD, files = [], message = 'a release', fail = false } = {}) => impl.lookFor(LOOK_ENV, { served: SERVED, get: (path) => {
    if (fail) throw new Error('HTTP 502');
    if (/lane-tests/.test(path)) return { workflow_runs: runs };
    if (/\/jobs\?/.test(path)) return { total_count: jobs.length, jobs: jobs.map(([name, conclusion], id) => ({ id, name, conclusion })) };
    if (/\/compare\//.test(path)) return { status: 'ahead', files: files.map((filename) => ({ filename })) };
    return { commit: { message } };
  } });
  const DISPATCH = { GITHUB_ACTIONS: 'true', GITHUB_EVENT_NAME: 'workflow_dispatch', GITHUB_REF: 'refs/heads/claude/x', GITHUB_REF_NAME: 'claude/x' };
  return [
    [impl.isWholeRun(LOOK_ENV, 'true') && !impl.isWholeRun(LOOK_ENV, 'false') && !impl.isWholeRun(LOOK_ENV, ''), 'a release that is its own full sweep needs one; a short one, or one nobody could work out, does not'],
    [impl.isWholeRun(DISPATCH, 'false') && !impl.isWholeRun({ ...DISPATCH, HR_MUTANT_GATE_RANGE: 'full' }, 'false') && !impl.isWholeRun({ ...DISPATCH, HR_MUTANT_GATE_RANGE: `${SHA}..${OTHER}` }, 'false'), 'a whole run started by hand on a feature branch needs one; one asked for as full, or for a lane\'s own diff, does not'],
    [!impl.isWholeRun({ ...LOOK_ENV, GITHUB_EVENT_NAME: 'schedule', GITHUB_REF: 'refs/heads/main' }, 'false') && !impl.isWholeRun({ ...DISPATCH, GITHUB_REF: 'refs/heads/main' }, 'false'), 'the nightly and main never do'],
    [ask([look()]).ok === true, 'a green look at this commit starts it'],
    [ask([]).ok === false && /before-release/.test(ask([]).why), 'no look: refused, and it says what to run'],
    [ask([look({ conclusion: 'failure' })], { jobs: [['plan', 'success'], ['before (1)', 'failure']] }).ok === false, 'a red look does not'],
    [ask([look({ conclusion: null })], { jobs: [['plan', 'success'], ['before (1)', null]] }).ok === false, 'one still running does not'],
    [ask([look()], { jobs: [['plan', 'skipped'], ['before', 'skipped'], ['touched', 'success']] }).ok === false, 'a green run of named tests is no look'],
    [ask([look()], { jobs: [['plan against a named base', 'success'], ['before (1)', 'success']] }).ok === false, 'nor is one against a base named by hand'],
    [ask([look({ head_sha: OTHER })], { files: ['docs/a.md'] }).ok === true && ask([look({ head_sha: OTHER })], { files: ['docs/a.md', 'src/a.js'] }).ok === false, 'a look counts across prose and notes alone, never across code'],
    [ask([look({ head_repository: { full_name: 'fork/game' } })]).ok === false, 'a fork\'s look does not count'],
    [ask([], { message: 'x\n\nFull run without a look: the server is down for players' }).ok === true && ask([], { message: 'Full run without a look: ' }).ok === false, 'a commit message may ask for it with its reason, never without one'],
    [ask([look()], { fail: true }).ok === true, 'GitHub unread stops nothing'],
  ];
}
const LOOK_MUTANTS = [
  ['a release is never asked for a look', { isWholeRun: () => false }],
  ['every run is asked', { isWholeRun: () => true }],
  ['every full run starts', { lookFor: () => ({ ok: true, why: 'before-release' }) }],
  ['any commit\'s look will do', { lookFor: (env, o) => lookFor(env, { ...o, served: () => false, get: (p) => { const r = o.get(p); return /lane-tests/.test(p) ? { workflow_runs: r.workflow_runs.map((x) => ({ ...x, head_sha: env.GITHUB_SHA })) } : r; } }) }],
];

function selftest() {
  const fails = [];
  const report = (list, prefix) => { for (const [ok, label] of list) { console.log(`  ${ok ? 'ok      ' : 'FAILED  '} ${prefix}${label}`); if (!ok) fails.push(label); } };
  report(checks({ provedBy, decide }), '');
  report(gateChecks(), 'gate: ');
  report(deployChecks(), 'deploy: ');
  report(planChecks(), 'plan: ');
  report(recordChecks(records), 'records: ');
  report(staleChecks(currentRuns), 'stale list: ');
  report(lookChecks({ isWholeRun, lookFor }), 'look: ');
  /* the served set the deploy uses is build-site's own, and it serves the legal pages and no doc */
  const missed = [];
  const caught = (label, green) => { console.log(`  ${green ? 'MISSED  ' : 'CAUGHT  '} mutant: ${label}`); if (green) missed.push(label); };
  const allOk = (list) => list.every(([ok]) => ok);
  const planted = [
    ...PROOF_RULES.map(([name]) => [`the rule "${name}" dropped`, { provedBy: (r, c) => provedBy(r, c, PROOF_RULES.filter(([n]) => n !== name)), decide }]),
    ['any run proves the commit', { provedBy: (r) => (r.length ? { id: 1, branch: 'x' } : null), decide }],
    ['every event may skip', { provedBy, decide: (env, read) => decide(env, read, { asked: (e) => (e.GITHUB_SHA ? null : 'no sha') }) }],
    ['a push to any branch may skip', { provedBy, decide: (env, read) => decide(env, read, { asked: (e) => (e.GITHUB_ACTIONS === 'true' && e.GITHUB_EVENT_NAME === 'push' && e.GITHUB_SHA ? null : 'x') }) }],
    ['a failed read counts as proved', { provedBy, decide: (env, read) => decide(env, (e) => { try { return read(e); } catch { return { id: 0, branch: '?' }; } }) }],
    ['a failed read is silent', { provedBy, decide: (env, read) => { const d = decide(env, read); return { ...d, why: d.why.replace(/\(.*\)/, '') }; } }],
  ];
  for (const [label, impl] of planted) caught(label, allOk(checks(impl)));
  const G = { jobClass, expected, exact: true };
  const gateMutants = [
    ['the gate takes a failed job', { ...G, expected: (c, e, p) => [...expected(c, e, p), 'failure'] }],
    ['the gate takes a cancelled job', { ...G, expected: (c, e, p) => [...expected(c, e, p), 'cancelled'] }],
    ['the gate takes any skip (a required check a skipped run satisfies)', { ...G, expected: (c, e, p) => [...expected(c, e, p), 'skipped'] }],
    ['the gate does not hold needs to smoke.yml\'s jobs', { ...G, exact: false }],
    ['the gate judges an unknown if: as a push job', { ...G, jobClass: (i, n) => jobClass(i, n) || 'push' }],
    ['the gate takes release-proven\'s word on any event', { ...G, provenAnyEvent: true }],
    ['the gate takes release-proven\'s word that a run may be cut to its touched tests', { ...G, confirmNarrow: false }],
  ];
  for (const [label, k] of gateMutants) caught(label, allOk(gateChecks(k)));
  const deployMutants = [
    ['a served .md counts as prose', { isDocs: () => (f) => /^docs\//.test(f) || /\.md$/.test(f) }],
    ['anything under supabase/ or tests/ counts as a note', { isNote: (f) => isNote(f) || /^(supabase|tests)\//.test(f) }],
    ['a test-only fix needs no release run of its own', { ownRunRequired: false }],
    ['a test-only fix whose own run went red still deploys', { ownRedRefuses: false }],
    ['a test-only fix needs no test in it', { testFix: (o) => testFixBase({ ...o, needTest: false }) }],
    ['an emergency reason counts on a push', { emergencyOnDispatchOnly: false }],
    ['an emergency reason may be a word', { emergencyMin: 1 }],
    ['a rollback may deploy a commit main does not hold', { onMainOnly: false }],
    ['pages may deploy a ref other than main', { mainOnly: false }],
    ['a cut-short compare counts', { compare: (get, a, b) => { const c = get(`/compare/${a}...${b}`) || {}; return c.status === 'ahead' ? { status: 'ahead', files: c.files.map((f) => f.filename) } : filesBetween(get, a, b); } }],
    ['a failed read deploys', { failedReadRefuses: false }],
    ['a green run on any branch proves the commit', { proofRules: PROOF_RULES.filter(([n]) => n !== 'a release/** branch') }],
  ];
  for (const [label, k] of deployMutants) caught(label, allOk(deployChecks(k)));
  const planMutants = [
    ['a release run waits too', { mayYield: (env) => yields(env) || /^refs\/heads\/release\//.test(env.GITHUB_REF || '') }],
    ['a code push over a proven commit counts as prose', { docs: (o) => planDocsOnly({ ...o, allow: () => true }) }],
    ['an apply\'s notes skip with no record check', { docs: (o) => { const p = planDocsOnly(o); return p && { ...p, records: false }; } }],
    ['prose asks for the record checks', { docs: (o) => { const p = planDocsOnly(o); return p && { ...p, records: true }; } }],
    ['a staged migration counts as a note', { docs: (o) => planDocsOnly({ ...o, allow: (f) => isDocs(o.served)(f) || /^supabase\//.test(f) || isNote(f) }) }],
    ['prose over a commit nothing proved skips', { docs: (o) => planDocsOnly({ ...o, base: { list: '/actions/workflows/smoke.yml/runs?per_page=30', rules: PREVIOUS_RULES.filter(([n]) => n !== 'finished green') } }) }],
    ['a failed read of the runs in flight is waited on', { inFlight: (o) => { try { return releasesInFlight(o); } catch { return [{ id: 0, branch: '?', status: 'unread' }]; } } }],
    ['the wait has no end', { waitMax: Infinity }],
    ['a feature branch\'s run waits and then takes every machine', { narrow: () => false }],
    ['any run behind a release is cut to its touched tests', { narrow: () => true }],
    ['a full sweep asked for by name is cut', { narrow: (env) => mayNarrow({ ...env, HR_MUTANT_GATE_RANGE: '' }) }],
    ['a dispatch on main or a set is cut', { narrow: (env) => mayNarrow({ ...env, GITHUB_REF: 'refs/heads/x' }) }],
    ['a main push does not look again for its proof after the wait', { read: () => null }],
  ];
  for (const [label, o] of planMutants) caught(label, allOk(planChecks(o)));
  const recordMutants = [
    ['a red record check passes', (o) => { records(o); return 0; }],
    ['the last record check is not run', (o) => records({ ...o, files: RECORD_CHECKS.slice(0, -1) })],
    ['the first red one ends it', (o) => { let red = false; return records({ ...o, run: (f) => (red ? 0 : (red = o.run(f) !== 0) ? 1 : 0) }); }],
  ];
  for (const [label, impl] of recordMutants) caught(label, allOk(recordChecks(impl)));
  const swallow = (get) => { try { return get(FRESH_RUNS).workflow_runs; } catch { return []; } };
  const staleMutants = [
    ['a filtered list is taken alone', (get) => get],
    ['the current list\'s rows are not filtered', (get) => (path) => (/runs\?.*(status|event|head_sha|branch)=/.test(path) ? { workflow_runs: get(FRESH_RUNS).workflow_runs } : get(path))],
    ['an unread current list is passed over', (get) => currentRuns((path) => (path === FRESH_RUNS ? { workflow_runs: swallow(get) } : get(path)))],
    ['the old row wins over the current one', (get) => (path) => { const a = get(path); return Array.isArray(a?.workflow_runs) && a.workflow_runs.length ? a : currentRuns(get)(path); }],
  ];
  for (const [label, impl] of staleMutants) caught(label, allOk(staleChecks(impl)));
  for (const [label, o] of LOOK_MUTANTS) caught(label, allOk(lookChecks({ isWholeRun, lookFor, ...o })));
  const total = LOOK_MUTANTS.length + staleMutants.length + recordMutants.length + planted.length + gateMutants.length + deployMutants.length + planMutants.length;
  console.log(fails.length || missed.length
    ? `\nrelease-proven --selftest: ${fails.length} check(s) failed, ${missed.length} mutant(s) missed`
    : `\nrelease-proven --selftest: ${checks({ provedBy, decide }).length + GATES.length + DEPLOYS.length + planChecks().length + recordChecks(records).length + staleChecks(currentRuns).length} checks green, ${total}/${total} mutants caught`);
  return fails.length || missed.length ? 1 : 0;
}

/* ── the record checks ── */
/** Every record check, one after another, each one's output shown; 1 when any is red (or could not run: exit 2). */
function records({ files = RECORD_CHECKS, run: go = (f) => spawnSync(process.execPath, [f], { cwd: ROOT, stdio: 'inherit' }).status, log = console.log } = {}) {
  const red = files.filter((f) => { log(`\n── ${f}`); return go(f) !== 0; });
  log(red.length ? `\nrecord checks: RED (${red.join(', ')})` : `\nrecord checks: ${files.length} green`);
  return red.length ? 1 : 0;
}
function recordChecks(impl) {
  const go = (bad) => { const ran = []; const code = impl({ run: (f) => { ran.push(f); return bad.includes(f) ? 1 : 0; }, log: () => {} }); return { code, ran: ran.join() }; };
  const all = RECORD_CHECKS.join();
  return [
    [go([]).code === 0 && go([]).ran === all, 'every record check runs, and all green is green'],
    ...RECORD_CHECKS.map((f) => [go([f]).code === 1 && go([f]).ran === all, `${f} red is red, and the others still run`]),
  ];
}

/** The tests this branch touches, on this machine: the history a one-commit checkout lacks, then guards-for --run against the range's base,
    or its own nearest. None of this run's switches reach the tests: they are read as on a lane's own machine. */
function touchedTests(env) {
  const go = (cmd, args, o = {}) => spawnSync(cmd, args, { cwd: ROOT, stdio: 'inherit', ...o }).status ?? 1;
  if (go('git', ['fetch', '-q', '--unshallow', 'origin', '+refs/heads/*:refs/remotes/origin/*'])) return 1;
  const base = /^([0-9a-f]{40})\.\.[0-9a-f]{40}$/.exec(env.HR_MUTANT_GATE_RANGE || '')?.[1];
  const clean = Object.fromEntries(Object.entries(env).filter(([k]) => !/^HR_(GATE_TOKEN|MUTANT_GATE_RANGE|RELEASE_PROOFS|SITE_UI|OWN_SWEEP)$/.test(k)));
  return go(process.execPath, ['tools/guards-for.local.mjs', '--run', '--jobs', '3', ...(base ? ['--base', base] : [])], { env: clean });
}

/* ── the jobs ── */
const out = (env, line) => { if (env.GITHUB_STEP_SUMMARY) appendFileSync(env.GITHUB_STEP_SUMMARY, `${line}\n`); };

async function served() {
  const { PUBLISH } = await import('./build-site.mjs');
  return servedBy(PUBLISH);
}

/* ── the jobs with nothing to run (tools/lib/idle-jobs.mjs) ── */
/* No read of GitHub starts after this: an outage, and every job runs (the gate: red, re-run it). One read may still take its 90 s, so the
   gate's timeout-minutes is this, 90 s, its setup and ownSweep, which took 68 s off a one-commit checkout (2026-12-24). */
const IDLE_MAX_MS = 150000;
/** Which jobs have nothing to run in this run, as GitHub and main stood at `pin`: idleJobs' answer. Both the first job and the gate ask it. */
export function idleAt(env, pin, text, { io = REAL, now = Date.now } = {}) {
  const at = pinnedIo(io, readPin(pin), { now, until: now() + IDLE_MAX_MS });
  return idleJobs({ text, jobs: parseWorkflow(text), planOf: (job) => planOf(env, job, at), decide: decideCommand });
}
/** The first job's answer: { list: '|a|b|' or '', pin, lines }. A full sweep, a pull request or anything that throws names no job. */
export function idleNow(env, text, o = {}) {
  const { io = REAL, now = Date.now } = o;
  const none = (why) => ({ list: '', pin: '', lines: [`no job is skipped for having nothing to run: ${why}`] });
  if (env.GITHUB_ACTIONS !== 'true') return none('not a GitHub Actions run');
  const mode = decideMode(env);
  if (mode.full) return none(mode.why);
  try {
    const main = io.git(['ls-remote', 'origin', 'refs/heads/main']).split(/\s/)[0];
    const pin = makePin(now(), main);
    const { idle, busy } = idleAt(env, pin, text, o);
    return { list: idle.size ? `|${[...idle.keys()].join('|')}|` : '', pin,
      lines: [`${idle.size} job(s) have nothing to run on this commit and are skipped`, ...[...idle].map(([j, why]) => `  skipped ${j}: ${why}`), ...[...busy].map(([j, why]) => `  runs    ${j}: ${why}`)] };
  } catch (e) { return none(String(e.message || e).split('\n')[0]); }
}
/** Must this release run be its own full sweep? { sweep: 'true' | 'false' | '', line }. '' is an answer nobody could work out: every job proves everything, and the gate asks again. */
export function sweepNow(env, ask = ownSweep) {
  try { const o = ask(env); return { sweep: String(o.owed === true), line: o.owed ? `this run is the full sweep of its commit: ${o.why}` : `no sweep of its own: ${o.why}` }; } catch (e) { return { sweep: '', line: `whether a sweep saw this base could not be read (${String(e.message || e).split('\n')[0]}): every job proves everything, and the gate asks again` }; }
}
/* ── a full run waits for a green look at what it touches (tools/lib/last-look.mjs, 2026-12-28) ── */
const LOOKS = '/actions/workflows/lane-tests.yml/runs?event=workflow_dispatch&per_page=100';
/** Is this one of the two-hour runs: a release that is its own full sweep, or a whole run started by hand on a feature branch? One asked for as
    `full` by name was meant. A release whose sweep nobody could work out runs as ever: a failed read stops nothing. Pure. */
export function isWholeRun(env, sweep) {
  if (env.GITHUB_EVENT_NAME === 'push') return sweep === 'true';
  return mayNarrow(env) && decideMode(env).full;
}
/** May it start? { ok, why }. Throws nothing: GitHub unread is a yes that says so. */
export function lookFor(env, { get, served: is }) {
  try {
    const same = (r) => { if (r.head_sha === env.GITHUB_SHA) return true; const d = filesBetween(get, r.head_sha, env.GITHUB_SHA); return !!d && d.files.every((f) => isDocs(is)(f) || isNote(f)); };
    const near = (r) => { try { return same(r); } catch { return false; } };
    const mine = (get(LOOKS).workflow_runs || []).filter((r) => r.head_repository?.full_name === env.GITHUB_REPOSITORY && r.path === '.github/workflows/lane-tests.yml');
    const here = mine.filter((r) => r.head_sha === env.GITHUB_SHA);
    const looks = [...here, ...mine.filter((r) => r.conclusion === 'success' && !here.includes(r)).slice(0, 10).filter(near)].map((r) => ({ id: r.id, conclusion: r.conclusion, jobs: runJobs(get, r.id) }));
    return mayRunFull({ looks: looks.filter((l) => l.jobs.some((j) => /^before/.test(j.name) && j.conclusion !== 'skipped')), message: get(`/commits/${env.GITHUB_SHA}`).commit?.message });
  } catch (e) { return { ok: true, why: `whether a look is green could not be read (${String(e.message || e).split('\n')[0].slice(0, 120)}), so this run starts as it always did` }; }
}
const workflowText = () => readFileSync(join(ROOT, '.github', 'workflows', 'smoke.yml'), 'utf8');

function gate(env) {
  if (env.GITHUB_ACTIONS !== 'true') { console.log('gate: not a GitHub Actions run; it judges a run\'s job results on GitHub only'); return 0; }
  let needs = null;
  try { needs = JSON.parse(env.NEEDS || ''); } catch { /* judged below as no needs */ }
  const text = workflowText();
  const v = gateVerdict({ needs, text, event: env.GITHUB_EVENT_NAME, narrow: mayNarrow(env), confirm: (pin) => idleAt({ ...env, HR_OWN_SWEEP: needs?.[PROOF_JOB]?.outputs?.sweep }, pin, text), owes: () => ownSweep(env) });
  const n = needs && typeof needs === 'object' ? Object.keys(needs).length : 0;
  if (v.ok && needs[PROOF_JOB].outputs?.touched === 'true') { const say = 'gate: GREEN on the tests this branch touches, and on no other: a release run was in flight. This run is no record'; console.log(`::notice title=gate::${say}`); out(env, say); return 0; }
  if (v.ok) { console.log(`gate: GREEN, ${n} job(s) ended as smoke.yml says they must on a ${env.GITHUB_EVENT_NAME} run`); out(env, `gate: GREEN (${n} jobs)`); return 0; }
  for (const p of v.problems) console.log(`::error title=gate::${p}`);
  console.log(`gate: RED, ${v.problems.length} problem(s)`);
  out(env, `gate: RED\n\n${v.problems.map((p) => `- ${p}`).join('\n')}`);
  return 1;
}

async function deploy(env) {
  if (env.GITHUB_ACTIONS !== 'true') { console.error('release-proven --deploy: judges a pages.yml run on GitHub only'); return 2; }
  const v = deployVerdict({ env, get: githubReader(env), served: await served(), sleep: sleepSync });
  if (v.emergency) { console.log(`::warning title=Emergency deploy::${v.why}`); out(env, `## ${v.why}`); if (env.GITHUB_OUTPUT) appendFileSync(env.GITHUB_OUTPUT, `sha=${v.sha}\n`); return 0; }
  if (!v.ok) { console.log(`::error title=Not proven::${v.why}`); out(env, `pages proof: ${v.why}`); return 1; }
  console.log(`pages proof: ${v.why}`); out(env, `pages proof: ${v.why}`);
  if (env.GITHUB_OUTPUT) appendFileSync(env.GITHUB_OUTPUT, `sha=${v.sha}\n`);
  return 0;
}

async function main(argv) {
  if (argv.includes('--selftest')) return selftest();
  const env = process.env;
  if (argv.includes('--gate')) return gate(env);
  if (argv.includes('--deploy')) return deploy(env);
  if (argv.includes('--records')) return records();
  if (argv.includes('--touched')) return touchedTests(env);
  const d = env.GITHUB_ACTIONS === 'true'
    ? plan(env, { get: githubReader(env), served: await served(), log: (l) => console.log(l) })
    : plan(env);
  console.log(`release-proven: ${d.why}`);
  const own = d.proven ? { sweep: 'false', line: '' } : sweepNow(env);
  if (!d.proven && isWholeRun(env, own.sweep)) {
    const l = lookFor(env, { get: githubReader(env), served: await served() });
    console.log(`release-proven: ${l.why}`); out(env, `release-proven: ${l.why}`);
    if (!l.ok) {
      /* proven with a red job: every other job is skipped, and the gate is red on it (release-proof.mjs gateVerdict) */
      if (env.GITHUB_OUTPUT) appendFileSync(env.GITHUB_OUTPUT, 'proven=true\nrecords=false\ntouched=false\nidle=\nidle_pin=\nsweep=false\n');
      console.log(`::error title=Look at the touched tests first::${l.why}`);
      return 1;
    }
  }
  const idle = d.proven ? { list: '', pin: '', lines: [] } : idleNow({ ...env, HR_OWN_SWEEP: own.sweep }, workflowText());
  for (const l of [...idle.lines, own.line].filter(Boolean)) console.log(`release-proven: ${l}`);
  if (env.GITHUB_OUTPUT) appendFileSync(env.GITHUB_OUTPUT, `proven=${d.proven ? 'true' : 'false'}\nrecords=${d.records ? 'true' : 'false'}\ntouched=${d.touched ? 'true' : 'false'}\nidle=${idle.list}\nidle_pin=${idle.pin}\nsweep=${own.sweep}\n`);
  out(env, [`release-proven: ${d.why}`, ...idle.lines.slice(0, 1), ...(own.sweep === 'false' ? [] : [own.line])].join('\n\n'));
  return 0;
}

if (isMain(import.meta.url)) process.exitCode = await main(process.argv.slice(2));

export { EMERGENCY_MIN, isDocs };
