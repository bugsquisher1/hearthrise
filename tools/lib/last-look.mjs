// ════════════════════════════════════════════════════════════════════════
// tools/lib/last-look.mjs — WHERE THE NEXT LOOK BEFORE A RELEASE STARTS (2026-12-28).
//
// v0.3.58 took two full runs of two hours each, and every red was a test the update had outdated. tools/before-release.local.mjs could have
// named them in an hour, but it measured from main every time: 1,562 checks, more than its machines had time for. So a look now starts at
// the nearest commit below HEAD that was already judged whole, by an earlier look or by a full sweep, and asks only
//   (1) what changed since that commit, and
//   (2) what that run left: every check that was red there, was cut off, or never had its turn.
// The last nightly's reds are asked too, until a look made after it has them green: a red of the night is fixed before the next full run.
//
// THE CHAIN HOLDS because a look that itself started from an earlier one asked that one's leftovers first. One made against a base named by
// hand asked less, says so (`whole: false`) and starts nothing.
//
// Pure: runs, jobs and logs in, a plan out. The arms are in tools/before-release.local.mjs --selftest.
// ════════════════════════════════════════════════════════════════════════
import { guardFileOf, unwrapGate } from './guard-deps.mjs';
import { sweepJudged } from './night-proofs.mjs';
import { GATE_JOB, PROOF_JOB } from './release-proof.mjs';

/* One line a machine of a look ends with, whatever its verdict. */
export const SAID = 'before-release: LEFT ';
export const sayLeft = (left, whole, took = {}) => `${SAID}${JSON.stringify({ whole: !!whole, left, took })}`;
/** What one machine's log says it left: { whole, left: [command], took: { command: seconds } }, or null when it never said (it died, or it is an older look). */
export function leftIn(log) {
  const l = String(log || '').split('\n').filter((x) => x.includes(SAID)).at(-1);
  if (!l) return null;
  try { const v = JSON.parse(l.slice(l.indexOf(SAID) + SAID.length)); return Array.isArray(v.left) ? { whole: v.whole === true, left: v.left, took: v.took || {} } : null; } catch { return null; }
}

/** The machines of a look, and the job that plans it (.github/workflows/lane-tests.yml). A base named by hand gives that job another name. */
export const MACHINE_JOB = /^before \(\d+\)$/;
export const PLAN_JOB = 'plan';
/** A look's leftovers, or null when it judged nothing whole. `logOf(jobId)` reads a job's log. */
export function leftOfLook(jobs, logOf) {
  const mine = jobs.filter((j) => MACHINE_JOB.test(j.name));
  if (!mine.length || !jobs.some((j) => j.name === PLAN_JOB)) return null;
  if (!mine.every((j) => j.conclusion === 'success' || j.conclusion === 'failure')) return null;
  const left = new Set();
  for (const j of mine) { const s = leftIn(logOf(j.id)); if (!s?.whole) return null; for (const c of s.left) left.add(c); }
  return [...left];
}

/** What every check of a look took there, one stopped included: { command: seconds }. The next look's machines are counted by it. */
export const tookOfLook = (jobs, logOf) => Object.assign({}, ...jobs.filter((j) => MACHINE_JOB.test(j.name)).map((j) => leftIn(logOf(j.id))?.took || {}));

const cmdOf = (c) => unwrapGate(c).split(' #')[0].trim();
/**
 * A full sweep's leftovers: the commands of every step that did not end green. A step stops at its first red, so all of a red step's are asked. A
 * step smoke.yml no longer has under that name is every command its job holds now: its fault may sit under another name.
 * Null when the run judged too little to start from. `steps`: flatSteps of HEAD's smoke.yml.
 */
export function leftOfSweep(jobs, steps) {
  const own = jobs.filter((j) => j.name !== GATE_JOB && j.name !== PROOF_JOB);
  const judged = Object.fromEntries(own.map((j) => [j.name, j.conclusion]));
  if (own.filter((j) => j.conclusion === 'skipped').length > own.length / 2 || !sweepJudged(judged)) return null;
  const out = new Set();
  const add = (list) => { for (const s of list) for (const c of s.run) if (guardFileOf(cmdOf(c))) out.add(cmdOf(c)); };
  for (const j of own) {
    if (j.conclusion === 'success' || j.conclusion === 'skipped') continue;
    const bad = (j.steps || []).filter((s) => s.conclusion !== 'success' && !/^(?:Post |Set up job|Complete job|Every guard above has ended)/.test(s.name));
    if (!bad.length) add(steps.filter((s) => s.job === j.name));
    for (const b of bad) {
      const here = steps.filter((s) => s.job === j.name && s.name === b.name);
      const now = here.length ? here : steps.filter((s) => s.name === b.name);
      if (now.length) add(now); else if (b.conclusion === 'failure') add(steps.filter((s) => s.job === j.name));
    }
  }
  return [...out];
}

/**
 * Where to start: { sha, left, why } or null for the base. `runs`: [{ id, sha, kind: 'look' | 'sweep', at, end, left() }], `moved(sha)`:
 * how many files changed from it to HEAD, or null when HEAD does not stand on it. The nearest judged commit wins, and everything judged at
 * that commit is owed together: a look can be green where the full run then went red.
 */
export function startAt(runs, { moved, tries = 8 }) {
  const near = runs.map((r) => ({ ...r, n: moved(r.sha) })).filter((r) => r.n !== null).sort((a, b) => a.n - b.n || Date.parse(b.at) - Date.parse(a.at)).slice(0, tries);
  let got = null;
  for (const r of near) {
    if (got && r.sha !== got.sha) break;
    /* two looks at one commit: the later one settles what the earlier left */
    if (got?.kinds.has(r.kind)) continue;
    const left = r.left();
    if (!left) continue;
    got ??= { sha: r.sha, left: new Set(), from: [], kinds: new Set(), at: r.at };
    got.kinds.add(r.kind);
    got.from.push(r);
    for (const c of left) got.left.add(c);
  }
  if (!got) return null;
  /* a look made after the full run at the same commit asked that run's reds: only what it left is still owed */
  const look = got.from.find((r) => r.kind === 'look'), sweep = got.from.find((r) => r.kind === 'sweep');
  const left = look && sweep && Date.parse(look.at) >= Date.parse(sweep.end) ? new Set(look.left()) : got.left;
  return { sha: got.sha, left: [...left], at: got.at, why: got.from.map((r) => `${r.kind === 'look' ? 'look' : 'full run'} ${r.id}`).join(' and ') };
}

/**
 * The jobs whose last full run came near their limit: { over, near } of { job, took, limit, share }. `took` is moved to HEAD's smoke.yml by the
 * two files' own estimates (job-seconds.mjs), so work that left the job no longer counts. A job cut off took at least its limit. `known`: HEAD's
 * jobs with every command timed (NaN where one is not): one whose commands moved is no longer than they take. The old file's cut half had no time of
 * its own, so its guess made 45 minutes 170 (52508261433).
 */
export const OVER = 0.95, NEAR = 0.8;
export function nearLimits(jobs, limits, { was = new Map(), now = new Map(), known = new Map() } = {}) {
  const rows = jobs.filter((j) => limits.get(j.name) && j.started_at && j.completed_at && j.conclusion !== 'skipped').map((j) => {
    const min = (Date.parse(j.completed_at) - Date.parse(j.started_at)) / 60000;
    const a = was.get(j.name), b = now.get(j.name), own = known.get(j.name);
    const took = Math.min(min * (a && b ? b / a : 1), a && b && a !== b && own > 0 ? own / 60 : Infinity);
    return { job: j.name, took: Math.round(took), limit: limits.get(j.name), share: took / limits.get(j.name) };
  }).sort((a, b) => b.share - a.share);
  return { over: rows.filter((r) => r.share >= OVER), near: rows.filter((r) => r.share >= NEAR && r.share < OVER) };
}
/** A job over its limit, in words. `untimed`: its commands with no time yet; then the minutes are a guess, and a raised limit would only hide it
 *  (pg17: 10 real minutes read as "took 39", because four new tests counted 4 minutes each, 53268779259). */
export const sayOver = (j, run, untimed = []) => (untimed.length
  ? `RED ${j.job} is GUESSED at ${j.took} of its ${j.limit} minutes: ${untimed.length} of its commands have no time yet and count as 4 minutes each. `
    + `Write their real seconds in tools/command-seconds.json, and touch the limit only if it is still over: ${untimed.join(', ')}`
  : `RED ${j.job} took about ${j.took} of its ${j.limit} minutes in full run ${run}: raise its limit or move a step out, or it is cut off again`);

/* ── A FULL RUN WAITS FOR A GREEN LOOK (2026-12-28, Tyler: "start checking tests before we run them") ───────────────────────────────── */
/* A commit message line that starts the run all the same. It needs its reason, and the run prints it. */
export const WITHOUT = /^Full run without a look: (\S.{9,})$/m;
/**
 * May this full run start? { ok, why }. `looks`: the lane-tests.yml runs of this commit or of one that only prose and notes separate from it,
 * [{ id, conclusion, jobs }]; `message`: HEAD's commit message. Only a look that is green whole says yes. Pure.
 */
export function mayRunFull({ looks, message = '' }) {
  const by = WITHOUT.exec(String(message).replace(/\r/g, ''))?.[1];
  if (by) return { ok: true, why: `started WITHOUT a look at its touched tests, by its commit message: ${by}` };
  const green = looks.find((r) => r.conclusion === 'success' && r.jobs.some((j) => j.name === PLAN_JOB && j.conclusion === 'success')
    && r.jobs.some((j) => MACHINE_JOB.test(j.name)) && r.jobs.filter((j) => MACHINE_JOB.test(j.name)).every((j) => j.conclusion === 'success'));
  if (green) return { ok: true, why: `look ${green.id} is green on everything this work touches` };
  return { ok: false, why: `this is a full run of about two hours on every machine, and no green look at the touched tests exists for this commit${looks.length ? ` (${looks.map((r) => `${r.id}: ${r.conclusion || 'still running'}`).join(', ')})` : ''}. `
    + 'Run `node tools/before-release.local.mjs --remote`, fix what it names, then push again. For an emergency, a commit message line "Full run without a look: <reason>"' };
}
