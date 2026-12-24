// ════════════════════════════════════════════════════════════════════════
// tools/lib/release-proof.mjs — WHAT COUNTS AS PROOF BEFORE A COMMIT GOES LIVE, AND WHAT A WHOLE SMOKE RUN SAID.
//
// Pure decisions over GitHub's answers (an injectable `get(path)` returning the parsed JSON of /repos/<repo><path>), used by
// tools/release-proven.mjs in three places:
//   smoke.yml release-proven   proven=true skips the matrix: this commit's own green release run, or a commit of prose and apply notes
//                              over a proven one (planDocsOnly; the notes are judged by RECORD_CHECKS in that same job); a run that
//                              is not a release waits for the release runs in flight first
//                              (releasesInFlight)
//   smoke.yml gate             one verdict on every job's result (gateVerdict): the check a ruleset on main can require
//   pages.yml proof            the site deploys only a proven commit (deployVerdict), with the allowed cases and a logged bypass
//
// WHY (lane/release-safety, 2026-12-17, audit findings 1, 2 and 8). pages.yml deployed every push to main. v0.3.8 to v0.3.15:
// v0.3.9 and v0.3.10 had no release run at all (smoke.yml's paths-ignore started none) and v0.3.12 went live on a test-only fix
// before its re-run. Nothing on GitHub refused a commit no run had passed, and main had no branch protection to ask for one.
//
// A FAILED READ IS NEVER PROOF. deployVerdict refuses when GitHub cannot be read (the bypass is the way through); the skip and
// the yield fail toward running everything.
// ════════════════════════════════════════════════════════════════════════
import { PREVIOUS_RULES, PROOF_RULES, WORKFLOW, provedBy } from './ci-history.mjs';
import { idleIf } from './workflow-delta.mjs';

export const GATE_JOB = 'gate';
export const PROOF_JOB = 'release-proven';
/* The job-level if: of every smoke.yml job, word for word, and what the gate expects of a job that carries it. A fifth one, idleIf
   (workflow-delta.mjs), holds the job's own name: a job with nothing to run on this commit is skipped (idle-jobs.mjs). */
export const JOB_IFS = Object.freeze({
  push: "${{ !cancelled() && needs.release-proven.outputs.proven != 'true' }}",
  sweep: "${{ !cancelled() && needs.release-proven.outputs.proven != 'true' && (github.event_name == 'schedule' || github.event_name == 'workflow_dispatch' || needs.release-proven.outputs.sweep == 'true') }}",
  proof: "${{ github.event_name != 'pull_request' }}",
  gate: '${{ always() }}',
});

/* ── WHAT A FILE IS ────────────────────────────────────────────────────── */
// The glob tools/build-site.mjs publishSet reads PUBLISH with: a star stays in one folder, two stars and a slash are any depth.
const globRe = (g) => new RegExp('^' + g.split('**/').map((part) => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[^/]*')).join('(?:[^/]+/)*') + '$');
/** A path test for the files the site serves (build-site's PUBLISH rows). */
export const servedBy = (rows) => { const res = rows.map(globRe); return (path) => res.some((r) => r.test(path)); };
/** Prose: docs/** or any .md, and not a file the site serves (legal/*.md is read by the sign-in screens). */
export const isDocs = (served) => (f) => (/^docs\//.test(f) || /\.md$/i.test(f)) && !served(f);
/** An apply's note commit (CLAUDE.md §3.3 lane C): the sidecars and the live-hash baseline. */
export const isNote = (f) => /^supabase\/migration-notes\/[^/]+\.json$/.test(f) || f === 'tests/live-hash-drift.baseline.json';
/** A test or guard file (the §3.3 test-only fix), never one the site serves. */
export const isTest = (served) => (f) => /^tests\//.test(f) && !served(f);

/* ── GITHUB'S ANSWERS, CHECKED ON THE ANSWER ─────────────────────────── */
const SHA = /^[0-9a-f]{40}$/;
const LIVE = new Set(['queued', 'in_progress', 'waiting', 'requested', 'pending']);
const RED = new Set(['failure', 'timed_out', 'cancelled', 'startup_failure', 'action_required']);
const RELEASE = /^release\/[^/]+/;
/** A row that is this repository's smoke.yml run on a release/** branch, pushed or dispatched. */
export const isReleaseRow = (r, repo) => r?.path === WORKFLOW && RELEASE.test(r.head_branch || '')
  && (r.event === 'push' || r.event === 'workflow_dispatch') && r.repository?.full_name === repo && r.head_repository?.full_name === repo;

/**
 * The files between two commits, as GitHub's compare says: { status, files } where files holds both names of a rename, or null
 * when `head` does not stand on `base` (diverged, behind) or the answer is cut short (300 files or more: GitHub lists no more).
 */
export function filesBetween(get, base, head) {
  if (!SHA.test(base) || !SHA.test(head)) throw new Error('filesBetween wants two full commit ids');
  const c = get(`/compare/${base}...${head}`) || {};
  if (c.status === 'identical') return { status: 'identical', files: [] };
  if (c.status !== 'ahead' || !Array.isArray(c.files) || c.files.length >= 300) return null;
  return { status: 'ahead', files: [...new Set(c.files.flatMap((f) => [f.filename, f.previous_filename].filter(Boolean)))] };
}

export const GREEN_RELEASES = '/actions/workflows/smoke.yml/runs?event=push&status=success&per_page=50';
/**
 * The newest green release run (PREVIOUS_RULES: smoke.yml, release/**, a push, green, this repository) whose commit `sha` stands
 * on with only `allow`ed files between: { sha, id, branch, files }, or null. At most `limit` compares. Throws when GitHub cannot
 * be read. `list`, `rules` and `compare` are the query, the rules and the compare, each injectable for the selftest's mutants.
 */
export function provenBase({ sha, get, repo, own = '', allow, limit = 6, list = GREEN_RELEASES, rules = PREVIOUS_RULES, compare = filesBetween }) {
  const runs = (get(list).workflow_runs || [])
    .filter((r) => rules.every(([, ok]) => ok(r, { own, repo })) && SHA.test(r.head_sha || ''))
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
  const seen = new Set();
  for (const r of runs) {
    if (seen.has(r.head_sha) || seen.size >= limit) continue;
    seen.add(r.head_sha);
    const d = compare(get, r.head_sha, sha);
    if (d && d.files.every(allow)) return { sha: r.head_sha, id: r.id, branch: r.head_branch, files: d.files };
  }
  return null;
}

/** A green release run of `sha` itself (PROOF_RULES): { id, branch }, or null. Throws when GitHub cannot be read. */
export function provenItself({ sha, get, repo, own = '', rules = PROOF_RULES }) {
  const runs = get(`/actions/runs?head_sha=${sha}&event=push&status=success&per_page=50`).workflow_runs || [];
  return provedBy(runs, { sha, own, repo }, rules);
}

/* ── smoke.yml release-proven: THE DOCS-ONLY SKIP AND THE YIELD ──────── */
/**
 * What smoke.yml's paths-ignore did, without its trap: a push of prose only (docs/**, *.md the site does not serve) over a proven
 * commit runs no job. paths-ignore started NO run at all on a big first push (GitHub reads 300 files of a push: v0.2.93, v0.3.7,
 * v0.3.9, v0.3.10), and a commit with no run can never be proven. Now every push starts a run, and this is its first job.
 */
export function planDocsOnly({ sha, get, repo, own, served, allow = (f) => isDocs(served)(f) || isNote(f), base: how = {} }) {
  const base = provenBase({ sha, get, repo, own, allow, ...how });
  if (!base) return null;
  const records = base.files.some(isNote);
  return { proven: true, records, why: `only ${records ? 'apply notes and prose' : 'prose'} (${base.files.length} file(s)) over ${base.sha.slice(0, 9)}, which run ${base.id} on ${base.branch} proved green: every other job is skipped${records ? ', and this one runs the record checks' : ''}` };
}
/** What an apply's notes can break (Tyler, 2026-12-23): the order they give, their names, the release they plan, and the hashes they
    say production holds. A note commit on main ran the whole matrix for them, 89 to 287 minutes each (12-20 to 12-22). */
export const RECORD_CHECKS = Object.freeze(['tests/apply-order-honesty.mjs', 'tests/migration-names.mjs', 'tests/release-plan.mjs', 'tests/live-hash-drift.mjs']);

/** The smoke.yml runs of release/** still going, this run apart: [{ id, branch, status }]. One call. Throws when unread. */
export function releasesInFlight({ get, repo, own = '' }) {
  return (get('/actions/workflows/smoke.yml/runs?per_page=30').workflow_runs || [])
    .filter((r) => isReleaseRow(r, repo) && LIVE.has(r.status) && String(r.id) !== String(own))
    .map((r) => ({ id: r.id, branch: r.head_branch, status: r.status }));
}

/**
 * Does this run wait for the release runs in flight before it starts its matrix? A release run never waits (not even a dispatch on
 * release/**, which is release-check starting a missing run); the nightly, a hand sweep or lane rehearsal (a dispatch), and a push to
 * main its release has not proved yet do (findings-ops 8: main's own push run 49840311160 and hand sweep 49841786909 held the
 * runners while v0.3.15's release run queued, 92 min of wall for 31 of work). Pure.
 */
export function yields(env) {
  if (RELEASE.test((env.GITHUB_REF || '').replace(/^refs\/heads\//, ''))) return false;
  if (env.GITHUB_EVENT_NAME === 'schedule' || env.GITHUB_EVENT_NAME === 'workflow_dispatch') return true;
  return env.GITHUB_EVENT_NAME === 'push' && env.GITHUB_REF === 'refs/heads/main';
}

/**
 * May this run give the machines up to a release and play only the tests its branch touches? (2026-12-24: feature runs of 70 machines
 * and releases of 110 stood in one line for the account's 40.) Only a run nothing reads as proof: one started by hand on a branch that is
 * not main, next, a release or a set, and that did not ask for the full sweep or another interface by name. Never a push. Pure.
 */
export function mayNarrow(env) {
  const branch = /^refs\/heads\/(.+)$/.exec(env.GITHUB_REF || '')?.[1];
  return env.GITHUB_EVENT_NAME === 'workflow_dispatch' && !!branch && !/^(main|next)$|^(release|set)\//.test(branch)
    && (env.HR_MUTANT_GATE_RANGE || '') !== 'full' && !env.HR_SITE_UI;
}

/* ── smoke.yml gate: ONE VERDICT ON THE WHOLE RUN ────────────────────── */
/** smoke.yml's jobs and each one's job-level if: (undefined when it has none), in file order. Pure. */
export function jobIfs(text) {
  const out = new Map();
  let inJobs = false; let job = null;
  for (const raw of String(text).replace(/\r\n/g, '\n').split('\n')) {
    if (/^\S/.test(raw)) { inJobs = raw === 'jobs:'; job = null; continue; }
    if (!inJobs) continue;
    const j = /^ {2}([A-Za-z0-9_-]+):\s*$/.exec(raw);
    if (j) { job = j[1]; out.set(job, undefined); continue; }
    const f = /^ {4}if: (.+?)\s*$/.exec(raw);
    if (f && job) out.set(job, f[1]);
  }
  return out;
}

/** The class of a job's if: ('push' | 'idle' | 'sweep' | 'proof' | 'gate'), or null for an if: the gate cannot judge. Pure. */
export function jobClass(ifText, name) {
  const cls = ifText === idleIf(name) ? 'idle' : Object.keys(JOB_IFS).find((k) => JOB_IFS[k] === ifText) || null;
  if (cls === 'proof' && name !== PROOF_JOB) return null;
  if (cls === 'gate' && name !== GATE_JOB) return null;
  if (name === PROOF_JOB && cls !== 'proof') return null;
  if (name === GATE_JOB && cls !== 'gate') return null;
  return cls;
}

/** The results a job of this class may end with on this event; `idle`: release-proven named it as having nothing to run; `sweep`: it said
    this release is its own full sweep. Pure. */
export function expected(cls, event, proven, idle = false, sweep = false) {
  if (cls === 'proof') return event === 'pull_request' ? ['skipped'] : ['success'];
  if (cls === 'push') return proven ? ['skipped'] : ['success'];
  if (cls === 'idle') return proven || idle ? ['skipped'] : ['success'];
  if (cls === 'sweep') return !proven && (event === 'schedule' || event === 'workflow_dispatch' || sweep) ? ['success'] : ['skipped'];
  return [];
}

/** release-proven's idle output, `|a|b|`, as names; null when it is no such list. Pure. */
export function idleList(output) {
  if (!output) return [];
  const m = /^\|((?:[a-z0-9-]+\|)+)$/.exec(String(output));
  const names = m ? m[1].slice(0, -1).split('|') : [];
  return m && new Set(names).size === names.length ? names : null;
}

/**
 * The gate. needs: GitHub's `needs` context (toJSON), every job but the gate; text: smoke.yml as checked out; event: the run's.
 * Green only when the jobs named are exactly smoke.yml's, none failed or was cancelled, and each ended as its class must:
 * a skip is green only where the file skips it: a proven commit, a sweep-only job off the sweep, or a job with nothing to run.
 * THAT LAST ONE IS NEVER TAKEN ON release-proven's WORD. `confirm(pin)` is this gate's own answer to the same question, worked out
 * again on its own machine (tools/lib/idle-jobs.mjs): { idle: Map(job -> why), busy: Map(job -> why) }. A job release-proven named and
 * the gate cannot confirm is red; so is every one of them when the gate has no answer. { ok, problems }. Pure but for `confirm`.
 * NOR IS THE SWEEP. `owes()` is the gate's own answer to whether this release must be its own full sweep (tools/mutant-gate.mjs
 * ownSweep). release-proven's answer went to every job, so one that is not the gate's own, either way, is red; so is one nobody can work out.
 */
export const GATE_RULES = Object.freeze({ jobClass, expected, exact: true, provenAnyEvent: false, confirmIdle: true, confirmSweep: true, confirmNarrow: true });
export function gateVerdict({ needs, text, event, confirm = null, owes = () => ({ owed: false }), narrow = false }, k = {}) {
  const K = { ...GATE_RULES, ...k };
  const problems = [];
  if (!needs || typeof needs !== 'object' || Array.isArray(needs)) return { ok: false, problems: ['no needs context to judge (NEEDS is not a JSON object)'] };
  const ifs = jobIfs(text);
  const jobs = [...ifs.keys()].filter((j) => j !== GATE_JOB);
  if (!ifs.has(GATE_JOB)) problems.push('smoke.yml has no gate job, so this verdict judges some other file');
  if (K.exact) {
    for (const j of jobs) if (!(j in needs)) problems.push(`job ${j} is in smoke.yml and not in the gate's needs: its result is unseen`);
    for (const j of Object.keys(needs)) if (!ifs.has(j) || j === GATE_JOB) problems.push(`the needs context names ${j}, which smoke.yml does not run`);
  }
  const proven = needs[PROOF_JOB]?.outputs?.proven === 'true';
  /* `narrow` is the gate's own mayNarrow: a run that may stand for something never skips its jobs for a release's sake */
  const touched = needs[PROOF_JOB]?.outputs?.touched === 'true';
  if (touched && (!K.confirmNarrow || narrow)) { if (!proven) problems.push('release-proven said this run plays only the tests its branch touches, and did not skip its jobs'); } else if (touched) problems.push('release-proven cut this run to the tests its branch touches, and it is no run by hand on a feature branch');
  else if (proven && event !== 'push' && !K.provenAnyEvent) problems.push(`release-proven said proven on a ${event} event, where it never may`);
  if (proven && needs[PROOF_JOB]?.result !== 'success') problems.push('release-proven said proven and did not succeed');
  const named = idleList(needs[PROOF_JOB]?.outputs?.idle);
  if (!named) problems.push('release-proven\'s list of jobs with nothing to run cannot be read');
  const idle = new Set(named || []);
  if (idle.size && needs[PROOF_JOB]?.result !== 'success') problems.push('release-proven named jobs with nothing to run and did not succeed');
  for (const j of idle) if (K.jobClass(ifs.get(j), j) !== 'idle') problems.push(`release-proven said job ${j} has nothing to run, and smoke.yml has no such job that may be skipped`);
  if (idle.size && !proven && K.confirmIdle) {
    let now = null;
    try { now = confirm && confirm(needs[PROOF_JOB].outputs.idle_pin); } catch (e) { problems.push(`the gate could not work out for itself which jobs have nothing to run (${String(e.message || e).split('\n')[0].slice(0, 200)}): re-run this job`); }
    for (const j of idle) if (!now?.idle?.has(j)) problems.push(`job ${j} was skipped as having nothing to run, and the gate does not confirm it: ${now?.busy?.get(j) || 'it has no answer of its own'}`);
  }
  const sweep = needs[PROOF_JOB]?.outputs?.sweep === 'true';
  if (sweep && (event !== 'push' || proven || idle.size)) problems.push('release-proven said this run is its own full sweep, and it is no push that runs every job');
  if (!proven && event === 'push' && K.confirmSweep) {
    try { const o = owes(); if (o.owed !== sweep) problems.push(sweep ? `this run was told it is its own full sweep and the gate does not confirm it: ${o.why}` : `this release had to be its own full sweep and was not run as one: ${o.why}`); } catch (e) { problems.push(`the gate could not work out whether a sweep saw this release's base (${String(e.message || e).split('\n')[0].slice(0, 200)}): re-run this job`); }
  }
  for (const j of jobs) {
    if (!(j in needs)) continue;
    const result = needs[j]?.result;
    const cls = K.jobClass(ifs.get(j), j);
    if (!cls) { problems.push(`job ${j} carries an if: the gate cannot judge (${ifs.get(j) ?? 'none'}): add its class to JOB_IFS`); continue; }
    const want = K.expected(cls, event, proven, idle.has(j), sweep);
    if (!want.includes(result)) problems.push(`job ${j} (${cls}) ended ${result || 'with no result'}, want ${want.join(' or ')}`);
  }
  return { ok: problems.length === 0, problems };
}

/* ── pages.yml proof: THE SITE DEPLOYS A PROVEN COMMIT ───────────────── */
export const EMERGENCY_MIN = 12;

/**
 * May pages.yml deploy? env: the pages run's (GITHUB_EVENT_NAME, GITHUB_REF, GITHUB_SHA, GITHUB_REPOSITORY, GITHUB_ACTOR) plus
 * HR_DEPLOY_SHA (the dispatch input deploy_sha, a client rollback to an older commit of main) and HR_EMERGENCY_REASON (the dispatch
 * input emergency_reason). Allowed, in order:
 *   E  a dispatch with an emergency reason: deployed, and said loudly with who and why (the run log and its summary keep it)
 *   P  a green release run of the commit itself (PROOF_RULES)
 *   D  only prose or an apply's note commit over a proven commit (docs/**, *.md the site does not serve, the sidecars and the
 *      live-hash baseline): the site's files are the proven commit's
 *   T  a test-only fix (CLAUDE.md §3.3, 2026-10-19): only tests/** (and prose or notes) over a commit whose release run went red,
 *      and this commit's own release run started and not red; that re-run judges it after the fact
 * Anything else, a commit main does not hold, and a read of GitHub that fails: refused. { ok, why, emergency? }. `sleep(ms)` waits
 * for T's own run to be listed (GitHub lists a run a minute or two after the push). Never throws.
 */
export function deployVerdict({ env, get, served, sleep = () => {}, tries = 4 }, k = {}) {
  const K = { ...DEPLOY_RULES, ...k };
  const repo = env.GITHUB_REPOSITORY || '';
  const head = env.GITHUB_SHA || '';
  const target = (env.HR_DEPLOY_SHA || '').trim() || head;
  const refuse = (why) => ({ ok: false, why: `REFUSED: ${why}` });
  if (K.mainOnly && env.GITHUB_REF !== 'refs/heads/main') return refuse(`pages deploys main only, and this run is on ${env.GITHUB_REF || 'no ref'}`);
  if (!SHA.test(target) || !SHA.test(head)) return refuse(`no full commit id to judge (${target || 'none'})`);
  const reason = String(env.HR_EMERGENCY_REASON || '').trim();
  const docs = K.isDocs(served);
  try {
    if (target !== head && K.onMainOnly) {
      const d = K.compare(get, target, head);
      if (!d) return refuse(`${target.slice(0, 9)} is not a commit of main (main at ${head.slice(0, 9)} does not stand on it)`);
    }
    if (reason) {
      if (K.emergencyOnDispatchOnly && env.GITHUB_EVENT_NAME !== 'workflow_dispatch') return refuse('an emergency reason counts only on a dispatch');
      if (reason.length < K.emergencyMin) return refuse(`an emergency deploy says why in at least ${K.emergencyMin} characters`);
      return { ok: true, sha: target, emergency: true, why: `EMERGENCY DEPLOY of ${target.slice(0, 9)} by ${env.GITHUB_ACTOR || 'someone'}, no proof asked: ${reason}` };
    }
    const own = provenItself({ sha: target, get, repo, rules: K.proofRules });
    if (own) return { ok: true, sha: target, why: `run ${own.id} on ${own.branch} proved ${target.slice(0, 9)} green` };
    const base = provenBase({ sha: target, get, repo, allow: (f) => docs(f) || K.isNote(f), compare: K.compare });
    if (base) return { ok: true, sha: target, why: `${target.slice(0, 9)} changes no served file over ${base.sha.slice(0, 9)} (run ${base.id} on ${base.branch}, green): ${base.files.length} prose or note file(s)` };
    const fix = K.testFix({ sha: target, get, repo, served, isDocs: K.isDocs, isNote: K.isNote, compare: K.compare });
    if (fix) {
      for (let i = 0; i < tries; i++) {
        const mine = (get(`/actions/runs?head_sha=${target}&event=push&per_page=50`).workflow_runs || []).filter((r) => isReleaseRow(r, repo) && r.head_sha === target);
        const red = mine.find((r) => r.status === 'completed' && RED.has(r.conclusion));
        if (red && K.ownRedRefuses) return refuse(`${target.slice(0, 9)} is a test-only fix over ${fix.sha.slice(0, 9)}, and its own release run ${red.id} already ended ${red.conclusion}`);
        if (mine.length || !K.ownRunRequired) return { ok: true, sha: target, why: `${target.slice(0, 9)} is a test-only fix (${fix.files.length} file(s)) over ${fix.sha.slice(0, 9)}, whose run ${fix.id} went red; its own release run ${mine[0]?.id} (${mine[0]?.status}) judges it after the fact (CLAUDE.md §3.3)` };
        if (i < tries - 1) sleep(45000);
      }
      return refuse(`${target.slice(0, 9)} is a test-only fix over ${fix.sha.slice(0, 9)}, but no release run of it has started: push it to its release/** branch first`);
    }
    return refuse(`no green release run of ${target.slice(0, 9)}, no proven commit under it with only prose or notes between, and no red release run under it with only tests between. Push it to release/vX.Y.Z, let that run go green, then dispatch pages again`);
  } catch (e) {
    if (!K.failedReadRefuses) return { ok: true, sha: target, why: 'unread' };
    return refuse(`GitHub could not be read (${String(e?.message || e).slice(0, 160)}), and a failed read is never proof. Re-run the workflow; an emergency_reason dispatch deploys without proof`);
  }
}

/**
 * The newest red release run (finished failure) whose commit `sha` stands on with only tests (and prose or notes) between, at
 * least one of them a test (`needTest`): { sha, id, files }, or null. Throws when GitHub cannot be read.
 */
export function testFixBase({ sha, get, repo, served, limit = 4, needTest = true, isDocs: docsOf = isDocs, isNote: note = isNote, compare = filesBetween }) {
  const runs = (get('/actions/workflows/smoke.yml/runs?event=push&status=failure&per_page=30').workflow_runs || [])
    .filter((r) => isReleaseRow(r, repo) && r.event === 'push' && r.status === 'completed' && r.conclusion === 'failure' && SHA.test(r.head_sha || '') && r.head_sha !== sha)
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
  const test = isTest(served);
  const docs = docsOf(served);
  const ok = (f) => test(f) || docs(f) || note(f);
  const seen = new Set();
  for (const r of runs) {
    if (seen.has(r.head_sha) || seen.size >= limit) continue;
    seen.add(r.head_sha);
    const d = compare(get, r.head_sha, sha);
    if (d && d.status === 'ahead' && d.files.length && d.files.every(ok) && (!needTest || d.files.some(test))) return { sha: r.head_sha, id: r.id, files: d.files };
  }
  return null;
}

/* Every rule of deployVerdict, by name, so tools/release-proven.mjs --selftest can take each out in turn. */
export const DEPLOY_RULES = Object.freeze({
  mainOnly: true, onMainOnly: true, emergencyOnDispatchOnly: true, emergencyMin: EMERGENCY_MIN, isDocs, isNote, compare: filesBetween,
  testFix: testFixBase, ownRunRequired: true, ownRedRefuses: true, failedReadRefuses: true, proofRules: PROOF_RULES,
});

/** Waits `ms` without a timer (the callers are synchronous, as tools/lib/ci-history.mjs's reads are). */
export const sleepSync = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, Math.max(0, ms));

export { PROOF_RULES, PREVIOUS_RULES };
