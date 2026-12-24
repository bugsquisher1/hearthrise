// ════════════════════════════════════════════════════════════════════════
// tools/lib/ci-history.mjs — WHAT tools/mutant-gate.mjs LEARNS FROM EARLIER RUNS.
//
// A NIGHTLY RED BLOCKS THE NEXT RELEASE (CLAUDE.md §3.6). Nothing enforced that: of the
// last ten nightlies six were red or cancelled and releases shipped over them. So a
// job the last sweep did not prove green runs every proof it holds on the next push,
// whatever the diff: red, cancelled, skipped, or not in that sweep at all (41497147816 was
// cancelled before "Hunt scene", which now lives in client-guards-2, a job it never ran).
// If the red is still there the push goes red; once it is fixed the push goes green. A
// sweep that cannot be read or is older than STALE_MS proves nothing, so every job runs in full.
//
// A COMMIT IS PROVED ONCE. Main's push re-ran the proofs the green release run had just
// run on the very same commit (41296159657 and 41302817036: 88 minutes each), holding
// the 20 runner slots a fix-forward needs. Plain guards still run there.
//
// A FIX-FORWARD RE-PROVES ONLY THE FIX. v0.2.80 took five pushes and v0.2.81 two, each
// re-running the whole release's proofs for a one-file fix: about 100 minutes a time. A
// job green at an earlier commit of this branch has proved everything up to it, so on the
// next push it is measured from that commit. A job that went red has no such commit and
// keeps the release's whole diff.
//
// NOTHING GITHUB ANSWERS IS TAKEN ON THE QUERY'S WORD (2026-11-28). A green is a base only when its row says it is: this workflow
// file, this branch, this repository and not a fork, a push, finished (BRANCH_RULES), and the job's row says the same run and commit
// and success. A row that says otherwise makes the whole answer unreadable, and the job runs every proof.
//
// A FULL GREEN IS A SWEEP (2026-11-04). A job the last nightly did not prove ran every proof
// on EVERY push until the next nightly, even after it had gone green in full: v0.2.84
// (41697486160) ran 14 jobs in full for that reason alone, and nightlies are late, dropped (none
// on 11-03) or cut short (41497147816: 6 jobs cancelled at their own limits, 1 red). The policy is
// what makes this safe to read back: from the moment the sweep stopped covering a job, every
// release or next push ran that job in full, so its green there IS a sweep of that job at that
// commit. The job goes back to its diff for 48 h, as after a nightly. A red still blocks: the
// newest finished result decides, so a red job has no green to find until the push that fixes it.
//
// NIGHTLY ONLY (Tyler 2026-11-19, architecture audit row 6; HR_RELEASE_PROOFS in smoke.yml). A release or next push
// proves only the guards whose own side moved (tests/, tools/, .github/); everything else is proved by the nightly
// sweep. So the sweep must have seen the code the release builds on: a sweep whose commit does not cover the release's
// base (sweepCovers) or that cannot be read BLOCKS the release (tools/mutant-gate.mjs --nightly-gate). One that cannot be
// read, or none, still puts every job in full (2026-11-28: a failed read is never good news); only the 48 h staleness
// no longer puts jobs in full. A job the sweep left red, or never ran, still
// runs every proof it holds on the push, so the release that carries the fix is red until the fix holds.
//
// GitHub is read through one child process so the gate can stay synchronous, the token
// stays out of argv, and a stalled API costs a bounded wait.
// ════════════════════════════════════════════════════════════════════════
import { spawnSync } from 'node:child_process';

export const STALE_MS = 48 * 3600 * 1000;
export const WORKFLOW = '.github/workflows/smoke.yml';
const LOOKBACK = 6;
/* A branch's runs read in one call, newest first: the greens are looked for in the last LOOKBACK finished pushes, the rest are the
   commits pushed since (lastGreenRun's `later`). */
const BRANCH_RUNS = 50;
/* Runs read for a full green, newest first. Most jobs stop at the first: the token's 1000 calls an hour are shared by every job. */
const FULL_LOOKBACK = 8;
const GET =`const u = process.env.HR_GATE_URL, t = process.env.HR_GATE_TOKEN;
const h = { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'hr-mutant-gate' };
if (t) h.Authorization = 'Bearer ' + t;
fetch(u, { headers: h, signal: AbortSignal.timeout(20000) }).then(async (r) => {
  if (!r.ok) { console.error('HTTP ' + r.status); process.exit(1); }
  process.stdout.write(await r.text());
}).catch((e) => { console.error(String(e.message || e)); process.exit(1); });`;

function ghGet(path, env) {
  let last = '';
  for (let i = 0; i < 3; i++) {
    const r = spawnSync(process.execPath, ['-e', GET], { encoding: 'utf8', maxBuffer: 5e7, timeout: 30000,
      env: { PATH: env.PATH, HR_GATE_TOKEN: env.HR_GATE_TOKEN || '', HR_GATE_URL: `https://api.github.com/repos/${env.GITHUB_REPOSITORY}${path}` } });
    if (r.status === 0) return JSON.parse(r.stdout);
    last = (r.stderr || r.error?.message || 'no answer').trim().split('\n')[0];
  }
  throw new Error(`GET ${path}: ${last}`);
}

/* A verdict a job reached. A job cut off at its own timeout-minutes reads `cancelled` too, so a
   cancelled sweep is passed over only when NO job reached one (see readNightly). */
const JUDGED = new Set(['success', 'failure', 'timed_out']);
/* Sweeps read past a cancelled one with no verdict, newest first: one jobs call each. */
const SWEEP_LOOKBACK = 4;

/*
 * Every job of one run, paged at 50. GitHub answers HTTP 502 for this run's jobs at per_page 80 or 100
 * (run 49147919628, 2026-12-14: 97 jobs, 50 and 60 answered, 80 and 100 refused), which read as "the
 * nightly could not be read" and put every release job in full. A stub with no total_count is one page.
 */
export const JOB_PAGE = 50;
export const JOB_PAGES = 10;
const jobsPath = (id, page) => `/actions/runs/${id}/jobs?per_page=${JOB_PAGE}&filter=latest&page=${page}`;
const lastPage = (r, jobs, all) => jobs.length < JOB_PAGE || !Number.isFinite(r.total_count) || all.length >= r.total_count;
/* `stop(jobs)`: a page that already answers the caller's question, so no later one is read. */
export function runJobs(get, id, stop = () => false) {
  const all = [];
  for (let page = 1; page <= JOB_PAGES; page++) {
    const r = get(jobsPath(id, page)) || {};
    const jobs = r.jobs || [];
    all.push(...jobs);
    if (lastPage(r, jobs, all) || stop(jobs)) break;
  }
  return all;
}
/* The same pages through an async get (tools/release-check.local.mjs). A page that cannot be read is null for the whole
   list: a red job on the unread page would otherwise go unnamed. */
export async function runJobsAsync(get, id) {
  const all = [];
  for (let page = 1; page <= JOB_PAGES; page++) {
    const r = await get(jobsPath(id, page));
    if (!r || !Array.isArray(r.jobs)) return null;
    all.push(...r.jobs);
    if (lastPage(r, r.jobs, all)) break;
  }
  return all;
}
/* One call for both sweep events: the token allows 1000 calls an hour and every job asks. */
function mainSweeps(get) {
  const runs = get('/actions/workflows/smoke.yml/runs?branch=main&status=completed&per_page=50').workflow_runs || [];
  return runs.filter((r) => r.event === 'schedule' || r.event === 'workflow_dispatch').sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at));
}
/**
 * With `only(run)`, no other sweep is looked at: its jobs are three calls more.
 * The last completed sweep on main: { at, id, jobs: { job name: conclusion } }, or null. A red
 * run no job explains proves nothing, so its list is empty. A sweep CANCELLED before any job
 * reached a verdict says nothing at all, so the sweep before it decides (11-10: dispatch
 * 42735502405 on main, cancelled at 5 min with 0 of 45 jobs judged, stood as the last nightly
 * for 15 h and put every job of four release runs in full; three were red for that alone). The
 * 48 h staleness still applies to whichever sweep decides. `get` is GitHub's answer, injectable for the selftest.
 * With `counts(jobs)` (night-proofs.mjs sweepJudged) only a sweep it says yes to is the last one, and with none in the lookback
 * there is none, and a red run no job explains is not one either. `failed` is every step that went red, [{ job, step }]. `unfinished`
 * is every other job that did not end green, [{ job, done, open }]: the steps it finished green, and those it listed and never judged. A
 * job cut off at its own limit reads `cancelled` with its running step at no conclusion at all (in-page-48, 50783271081), so nothing in
 * `failed` names it.
 */
export function readNightly(get, counts = null, only = () => true) {
  const sweeps = mainSweeps(get).slice(0, SWEEP_LOOKBACK).filter(only);
  if (!sweeps.length) return null;
  let run = counts ? null : sweeps[0];
  let list = null;
  for (const r of sweeps) {
    const jobs = runJobs(get, r.id);
    if (r === sweeps[0]) list = jobs;
    if (counts && !(explains(r, jobs) && counts(Object.fromEntries(jobs.map((j) => [j.name, j.conclusion]))))) continue;
    if (r.conclusion === 'cancelled' && !jobs.some((j) => JUDGED.has(j.conclusion))) continue;
    run = r; list = jobs;
    break;
  }
  if (!run) return null;
  /* Every sweep read was cancelled unjudged: the newest stands, and every job it did not prove runs in full. */
  const explained = explains(run, list);
  const failed = list.flatMap((j) => (j.steps || []).filter((s) => s.conclusion === 'failure').map((s) => ({ job: j.name, step: s.name })));
  const steps = (j, is) => (j.steps || []).filter((s) => is(s.conclusion)).map((s) => s.name);
  const unfinished = list.filter((j) => j.conclusion !== 'success').map((j) => ({ job: j.name, done: steps(j, (c) => c === 'success'), open: steps(j, (c) => c !== 'success' && c !== 'failure') }));
  return { at: run.updated_at, id: run.id, sha: run.head_sha, jobs: explained ? Object.fromEntries(list.map((j) => [j.name, j.conclusion])) : {}, failed, unfinished };
}
/* A run that is not green and has no job to say why: its list is not to be trusted. */
const explains = (run, jobs) => run.conclusion === 'success' || jobs.some((j) => j.conclusion !== 'success');

/* WHAT MAKES A RUN PROOF OF A COMMIT, one rule each, so tools/release-proven.mjs --selftest can drop each in turn and see a
   planted run get through. The query already asks for most of them; each is checked again on the answer, never trusted to the URL. */
export const PROOF_RULES = Object.freeze([
  ['the same commit', (r, c) => !!c.sha && r.head_sha === c.sha],
  ['this workflow file', (r) => r.path === WORKFLOW],
  ['a release/** branch', (r) => /^release\//.test(r.head_branch || '')],
  ['a push, not a dispatch, a schedule or a pull request', (r) => r.event === 'push'],
  ['finished green', (r) => r.status === 'completed' && r.conclusion === 'success'],
  ['this repository, not a fork', (r, c) => !c.repo || (r.repository?.full_name === c.repo && r.head_repository?.full_name === c.repo)],
  ['not this run itself', (r, c) => String(r.id) !== String(c.own)],
]);

/** The first run in `runs` that proves commit `sha` green: { id, branch }, or null. Pure. */
export function provedBy(runs, { sha, own, repo }, rules = PROOF_RULES) {
  const hit = (runs || []).find((r) => rules.every(([, ok]) => ok(r, { sha, own, repo })));
  return hit ? { id: hit.id, branch: hit.head_branch } : null;
}

/* THE PREVIOUS RELEASE, WHEN MAIN ALREADY HOLDS THIS COMMIT (2026-11-19, architecture audit row 2). A release pushed with main,
   or re-run after a main-first fix, has HEAD as its merge base with main: an empty diff, so the gate fell back to the full sweep.
   That was four of the five green release runs 11-18..11-19 (44246539736, 44294333094, 44402194704, 44508243045), about 2,000
   job-minutes each. Its real base is what a normal push gets: the previous release on main, here the newest release/** push run of
   this workflow that went green on a STRICT ancestor of HEAD (a run of HEAD itself proves an empty diff again). The PROOF_RULES
   minus 'the same commit' decide what counts as green; `isAncestor(sha)` is git's answer, injectable for the selftest. */
export const PREVIOUS_RULES = Object.freeze(PROOF_RULES.filter(([name]) => name !== 'the same commit'));
/** Another push of a release, however it ended. */
export const RELEASE_RULES = Object.freeze(PREVIOUS_RULES.filter(([name]) => name !== 'finished green'));

/** { sha, id, branch } of the previous green release before `head`, or null. Pure but for `get` and `isAncestor`. */
export function previousRelease({ head, own, repo, get, isAncestor }, rules = PREVIOUS_RULES) {
  const runs = (get('/actions/workflows/smoke.yml/runs?event=push&status=success&per_page=50').workflow_runs || [])
    .filter((r) => rules.every(([, ok]) => ok(r, { own, repo })) && r.head_sha !== head)
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
  for (const r of runs) if (isAncestor(r.head_sha)) return { sha: r.head_sha, id: r.id, branch: r.head_branch };
  return null;
}

/** A green release run of smoke.yml on this very commit: { id, branch }, or null. Throws when GitHub cannot be read. */
export function readProved(env, get = githubReader(env)) {
  const runs = get(`/actions/runs?head_sha=${env.GITHUB_SHA}&event=push&status=success&per_page=50`).workflow_runs || [];
  return provedBy(runs, { sha: env.GITHUB_SHA, own: env.GITHUB_RUN_ID, repo: env.GITHUB_REPOSITORY });
}

/* Every status and conclusion GitHub gives a run. A run whose jobs reached a verdict ended one of JOBS_JUDGED ways: one that timed out
   or was cancelled may still hold a job that finished green before that. */
const LIVE = new Set(['queued', 'in_progress', 'waiting', 'requested', 'pending']);
const JOBS_JUDGED = new Set(['success', 'failure', 'cancelled', 'timed_out']);
const NEVER_JUDGED = new Set(['skipped', 'neutral', 'stale', 'action_required', 'startup_failure']);
/** What a row of a branch's runs must say, one rule each; a row that does not is an answer to some other question. */
export const BRANCH_RULES = Object.freeze([
  ['this workflow file', (r) => r.path === WORKFLOW],
  ['this branch', (r, c) => !!c.ref && r.head_branch === c.ref],
  ['this repository, not a fork', (r, c) => !!c.repo && r.repository?.full_name === c.repo && r.head_repository?.full_name === c.repo],
  ['a commit', (r) => /^[0-9a-f]{40}$/.test(r.head_sha)],
  ['a run id', (r) => Number.isInteger(r.id)],
  ['when it was created', (r) => Number.isFinite(Date.parse(r.created_at))],
  ['a status, and a conclusion once it is over', (r) => LIVE.has(r.status) || (r.status === 'completed' && (JOBS_JUDGED.has(r.conclusion) || NEVER_JUDGED.has(r.conclusion)))],
]);

/**
 * This branch's history for one job: { green, later, whole }. `green` is the newest earlier push whose job went green at a commit
 * `isAncestor` says HEAD is built on ({ id, sha }, or null: looked for in the last LOOKBACK finished pushes). `later` is every
 * commit pushed or dispatched here since it (every one listed, when there is none), newest first, this run's own apart. With no
 * `isAncestor` no green is looked for (a release started by hand). `whole`, with no green: the list goes back to the branch's first run. A row that breaks a BRANCH_RULES, or a job row that is another
 * run's, throws. `get` is GitHub's answer, injectable for the selftest.
 */
export function lastGreenRun({ job, ref, own, repo, isAncestor, get }, rules = BRANCH_RULES) {
  const rows = get(`/actions/workflows/smoke.yml/runs?branch=${encodeURIComponent(ref)}&per_page=${BRANCH_RUNS}`).workflow_runs;
  if (!Array.isArray(rows)) throw new Error('GitHub listed no runs of this branch');
  /* a fork's pull request from a branch of this name is listed too; it is nobody's push, and no row of ours */
  const runs = rows.filter((r) => r.event === 'push' || r.event === 'workflow_dispatch');
  for (const r of runs) {
    const broken = rules.find(([, ok]) => !ok(r, { ref, repo }));
    if (broken) throw new Error(`GitHub answered a run that is not ${broken[0]} (run ${r.id})`);
  }
  runs.sort((x, y) => Date.parse(y.created_at) - Date.parse(x.created_at));
  const others = runs.filter((r) => String(r.id) !== String(own));
  /* a run that never judged a job (a workflow file GitHub refused, a skipped run) can have seen no red */
  const shas = (list) => list.filter((r) => !NEVER_JUDGED.has(r.conclusion)).map((r) => r.head_sha);
  const pushes = isAncestor ? others.filter((r) => r.event === 'push' && r.status === 'completed').slice(0, LOOKBACK) : [];
  for (const run of pushes.filter((r) => JOBS_JUDGED.has(r.conclusion))) {
    const mine = runJobs(get, run.id).filter((j) => j.name === job);
    if (mine.length > 1) throw new Error(`GitHub answered ${mine.length} jobs named ${job} in run ${run.id}`);
    for (const j of mine) if (j.run_id !== run.id || j.head_sha !== run.head_sha) throw new Error(`GitHub answered another run's job for run ${run.id}`);
    if (!mine.some((j) => j.status === 'completed' && j.conclusion === 'success') || !isAncestor(run.head_sha)) continue;
    return { green: { id: run.id, sha: run.head_sha }, later: shas(others.slice(0, others.indexOf(run))) };
  }
  return { green: null, later: shas(others), whole: rows.length < BRANCH_RUNS };
}

/**
 * The moment pushes began running this job in full: the sweep's own end when it did not prove
 * the job, 48 h later when it did. Null when the history cannot say.
 */
export function fullSince(nightly, job) {
  const at = nightly && Date.parse(nightly.at);
  if (!Number.isFinite(at)) return null;
  return new Date(nightly.jobs?.[job] === 'success' ? at + STALE_MS : at).toISOString();
}

/**
 * The newest finished result of this job on a release or next push created after `since`, if green:
 * { id, sha, at, branch }, or null. A red there means no proof, whatever came before it; a cancelled run
 * says nothing either way. Main's push is no proof: it may have skipped its proofs on a release
 * run's say-so. `get` is GitHub's answer, injectable for the selftest. It counts a green as a sweep only because historyPolicy puts
 * the job in full on every push from `since` until one is green in full, under every HR_RELEASE_PROOFS value (an unreadable or
 * missing sweep included): a policy that leaves such a job scoped breaks it.
 */
export function lastFullGreen({ job, since, own, repo, get }) {
  if (!since) return null;
  const q = `/actions/workflows/smoke.yml/runs?event=push&status=completed&created=${encodeURIComponent(`>${since}`)}&per_page=${FULL_LOOKBACK * 2}`;
  const runs = (get(q).workflow_runs || [])
    .filter((r) => (/^release\//.test(r.head_branch) || r.head_branch === 'next') && String(r.id) !== String(own) && Date.parse(r.created_at) > Date.parse(since))
    .filter((r) => r.event === 'push' && r.status === 'completed' && BRANCH_RULES.every(([, ok]) => ok(r, { ref: r.head_branch, repo })))
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)).slice(0, FULL_LOOKBACK);
  for (const run of runs) {
    const seen = runJobs(get, run.id).find((j) => j.name === job && j.run_id === run.id && j.head_sha === run.head_sha);
    if (seen?.conclusion === 'success') return { id: run.id, sha: run.head_sha, at: run.created_at, branch: run.head_branch };
    if (seen?.conclusion === 'failure') return null;
  }
  return null;
}

/* What a push to main does not run the workflow for (smoke.yml paths-ignore): a sweep need not have seen it. */
export const SWEEP_IGNORED = (f) => /^docs\//.test(f) || /\.md$/.test(f);

/**
 * Did the sweep at `sweepSha` see the code at `base`? Yes when base is the sweep's commit or under it, or when the
 * sweep is under base and only paths-ignored files lie between. `isAncestor(a, b)` and `filesBetween(a, b)` are git's
 * answers, injectable for the selftest. Pure but for those.
 */
export function sweepCovers({ base, sweepSha, isAncestor, filesBetween }) {
  if (!base || !sweepSha) return false;
  if (base === sweepSha || isAncestor(base, sweepSha)) return true;
  if (!isAncestor(sweepSha, base)) return false;
  return filesBetween(sweepSha, base).every(SWEEP_IGNORED);
}

/* A RELEASE THAT WAS ITS OWN SWEEP (2026-12-24, tools/mutant-gate.mjs ownSweep). It proved its commit as a night on main does, and
   more strictly: every job of it ended green, the sweep-only ones too, which a push runs in no other case. So the next release may build
   on it. A skipped, cancelled or cut-off job, or any job of its own smoke.yml (`all`) that GitHub does not list, and it is no sweep. */
const RELEASE_SWEEPS = 5;
/** Did this run's jobs all end green, the sweep-only jobs (`sweepJobs`, smoke.yml's) among them? Pure. */
export function wasFull(jobs, sweepJobs, run, all) {
  return sweepJobs.length > 0 && all.length > sweepJobs.length
    && jobs.every((j) => j.status === 'completed' && j.conclusion === 'success' && j.run_id === run.id && j.head_sha === run.head_sha)
    && [...sweepJobs, ...all].every((name) => jobs.some((j) => j.name === name));
}
/** The newest green release run that was a full sweep and saw the code at `base`: { id, sha, branch }, or null. */
export function sweptRelease({ base, own, repo, get, sweepJobs, jobsAt, isAncestor, filesBetween, only = () => true }, rules = PREVIOUS_RULES, full = wasFull) {
  const runs = (get('/actions/workflows/smoke.yml/runs?event=push&status=success&per_page=50').workflow_runs || [])
    .filter((r) => rules.every(([, ok]) => ok(r, { own, repo })) && only(r))
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)).slice(0, RELEASE_SWEEPS);
  for (const r of runs) {
    if (sweepCovers({ base, sweepSha: r.head_sha, isAncestor, filesBetween }) && full(runJobs(get, r.id, (jobs) => jobs.some((j) => j.conclusion !== 'success')), sweepJobs, r, jobsAt(r.head_sha))) return { id: r.id, sha: r.head_sha, branch: r.head_branch };
  }
  return null;
}

/** `get` as it stood when this run was created: a run that ended later is on no list of runs. A re-run job reads what the first did. */
export const asOf = (get, at) => (path) => {
  const r = get(path);
  return Array.isArray(r?.workflow_runs) ? { ...r, workflow_runs: r.workflow_runs.filter((w) => w.status !== 'completed' || Date.parse(w.updated_at) <= at) } : r;
};

/* A LIST GITHUB FILTERS CAN BE DAYS OLD (2026-12-23, v0.3.40). `runs?status=...` and its kin are answered from a search index, and
   between 20:19 and 20:25 that index left out every run since 12-20: no red run under the test-only fix (pages refused the release three
   times), no sweep under the nightly gate, no previous release to measure from (every job proved everything, and one ran out of time).
   The same list with no filter is current. So a filtered answer is never taken alone: the newest runs, asked for with no filter, are
   laid over it and the query's own filters are applied here. A row in both is the fresh one. If either read fails, the read fails. */
export const FRESH_RUNS = '/actions/workflows/smoke.yml/runs?per_page=100';
const FRESH_MS = 20000;
const RUNS_QUERY = /^\/actions\/(?:workflows\/smoke\.yml\/)?runs\?(.+)$/;
const FILTERS = Object.freeze({
  event: (r, v) => r.event === v,
  branch: (r, v) => r.head_branch === v,
  head_sha: (r, v) => r.head_sha === v,
  status: (r, v) => r.status === v || r.conclusion === v,
  created: (r, v) => Date.parse(r.created_at) > Date.parse(v.replace(/^>/, '')),
});
/** `get`, with every filtered list of runs made current. `now` is the clock the fresh list is kept by (FRESH_MS), injectable. */
export function currentRuns(get, now = Date.now) {
  let kept = null;
  const fresh = () => {
    if (!kept || now() - kept.at > FRESH_MS) kept = { at: now(), rows: get(FRESH_RUNS)?.workflow_runs };
    if (!Array.isArray(kept.rows)) { kept = null; throw new Error('GitHub listed no runs'); }
    return kept.rows;
  };
  return (path) => {
    if (path === FRESH_RUNS) return { workflow_runs: fresh() };
    const m = RUNS_QUERY.exec(path);
    const q = m && new URLSearchParams(m[1]);
    const asked = q ? [...q].filter(([k]) => k !== 'per_page') : [];
    /* a filter nobody taught this list (a page number, an actor) is GitHub's alone, as before */
    if (!asked.length || asked.some(([k, v]) => !Object.hasOwn(FILTERS, k) || (k === 'created' && !/^>\d{4}-/.test(v)))) return get(path);
    const answer = get(path);
    if (!Array.isArray(answer?.workflow_runs)) return answer;
    const rows = new Map(answer.workflow_runs.map((r) => [r.id, r]));
    for (const r of fresh()) rows.set(r.id, r);
    const list = [...rows.values()].filter((r) => asked.every(([k, v]) => FILTERS[k](r, v)))
      .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)).slice(0, Number(q.get('per_page')) || 30);
    return { ...answer, workflow_runs: list };
  };
}

/** ghGet bound to this run's environment, its filtered lists of runs made current. */
export const githubReader = (env) => currentRuns((path) => ghGet(path, env));

/**
 * Everything the policy reads. No environment variable stands in for GitHub: a push could set it (tools/mutant-gate.mjs TEST_HOOKS).
 * A failed read never counts as good news: { nightlyError } goes full; no proof goes unproved.
 */
export function readHistory(env, get = githubReader(env)) {
  const out = { nightly: null, nightlyError: null, proved: null, fullGreen: null };
  try { out.nightly = readNightly(get); } catch (e) { out.nightlyError = e.message; }
  if (env.GITHUB_EVENT_NAME === 'push' && env.GITHUB_REF_NAME === 'main') {
    try { out.proved = readProved(env, get); } catch { /* not proved: the push's own diff decides */ }
  }
  /* Only a job the sweep leaves in full asks: a proved, fresh job costs no calls. A failed read is no proof. */
  if (env.GITHUB_EVENT_NAME === 'push' && out.nightly && !out.proved
    && !(out.nightly.jobs?.[env.GITHUB_JOB] === 'success' && Date.now() - Date.parse(out.nightly.at) <= STALE_MS)) {
    try {
      out.fullGreen = lastFullGreen({ job: env.GITHUB_JOB, since: fullSince(out.nightly, env.GITHUB_JOB), own: env.GITHUB_RUN_ID, repo: env.GITHUB_REPOSITORY, get });
    } catch { /* no proof: the job stays full */ }
  }
  return out;
}

/** { full, why } | { proved } | { sweptBy } | {} — what the history does to this job's plan. Pure. */
export function historyPolicy(history, { job, event, ref, now, nightlyOnly = false }) {
  if (event === 'push' && ref === 'main' && history.proved) return { proved: history.proved };
  /* A failed read never counts as good news, under EVERY HR_RELEASE_PROOFS value: an unreadable or missing sweep puts the job in full
     (and --nightly-gate blocks a nightly-only release too). A job left scoped here would go green scoped, and lastFullGreen would read
     that green back as a sweep of the job. Only nightly-only's 48 h staleness is the gate step's alone. */
  if (history.nightlyError) return { full: true, why: `the last nightly could not be read (${history.nightlyError}) — fail safe` };
  const n = history.nightly;
  if (!n) return { full: true, why: 'no nightly sweep on record — fail safe' };
  const seen = n.jobs?.[job];
  const stale = !nightlyOnly && !(now - Date.parse(n.at) <= STALE_MS);
  if (!stale && seen === 'success') return {};
  /* A full green since the sweep stopped covering this job (lastFullGreen), itself under 48 h old. */
  const g = history.fullGreen;
  const since = fullSince(n, job);
  if (g && since && Date.parse(g.at) > Date.parse(since) && now - Date.parse(g.at) <= STALE_MS) return { sweptBy: g };
  if (stale) return { full: true, why: `the last nightly (${n.id}, ${n.at}) is over 48 h old — fail safe` };
  return { full: true, why: `the last nightly (${n.id}) did not prove job ${job} green (${seen || 'not in that sweep'}) — a red nightly blocks the next release until fixed` };
}
