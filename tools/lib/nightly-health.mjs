#!/usr/bin/env node
// tools/lib/nightly-health.mjs — IS THE NIGHTLY SWEEP GREEN? One line, said where the Coordinator looks.
//
//   import { nightlyHealth } from './lib/nightly-health.mjs'   { state, loud, line, full } (tools/hooks/session-brief.mjs,
//                                                             tools/release-check.local.mjs, tools/release-preflight.local.mjs)
//   node tools/lib/nightly-health.mjs                         the line now, and the scheduled workflows' line (cached 30 min)
//   node tools/lib/nightly-health.mjs --selftest              green / red / cancelled / stale / none / unreadable on planted sweeps
//
// WHY (lane/ci-speed, 2026-11-18). tools/mutant-gate.mjs runs EVERY proof of a job on every release push when the last
// nightly did not prove that job green, and every proof of every job when that nightly cannot be read or is over 48 h old
// (tools/lib/ci-history.mjs). Of the six nightlies 11-12..11-17 four ended cancelled or red, three at a job's own timeout,
// so releases ran full sweeps (about 1,590 job-min, 145 min of wall time on 44144849725) and nobody saw why. This says it in
// the session brief, beside each release run and before each push. It reads the sweep with ci-history's own readNightly,
// so what it says is what the gate will do.
//
// CHEAP: the sweep list and that sweep's jobs, two calls, through `gh api` (authenticated) or else the public API, one
// attempt each with an 8 s limit, kept in the temp folder for 30 min. A failed read says UNREADABLE and is not cached.
// mutant-anchors: none — the selftest plants sweeps and copies of the verdict, never a file
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMain } from '../../tests/_is-main.mjs';
import { JOB_PAGE, JOB_PAGES, readNightly, runJobsAsync, STALE_MS } from './ci-history.mjs';

export const REPO = 'bugsquisher1/hearthrise';
const CACHE = join(tmpdir(), 'hr-nightly-health.json');
const TTL_MS = 30 * 60000;
/* Jobs with no proof in them: release-proven (the docs-only skip and the yield) and gate (the one required check, which only
   reads the other jobs' results): neither is a job a release re-proves, whatever it ended. */
const NO_PROOFS = new Set(['release-proven', 'gate']);
const RED = new Set(['failure', 'timed_out']);
/* GitHub lists at most 100 jobs a page. Every reader of a run's jobs (ci-history's readNightly, release-check's red jobs)
   pages through runJobs / runJobsAsync, JOB_PAGE at a time for at most JOB_PAGES pages: a job past that is never seen.
   The selftest holds smoke.yml under it and proves the async reader reads every page (103 jobs at the v0.3.36 set). */
export const JOBS_PAGE = JOB_PAGE * JOB_PAGES;

const hours = (ms) => (ms < 3600e3 ? `${Math.max(1, Math.round(ms / 60e3))} min` : `${Math.round(ms / 3600e3)} h`);

/**
 * The verdict. Pure. nightly: readNightly's answer ({ at, id, jobs: { name: conclusion } }) or null; error: why it could not be
 * read; off: the nightly is turned off, so no sweep is late; jobNames: smoke.yml's jobs now (a job the sweep never ran also runs in full). full: the job names a release push runs
 * in full because of the sweep, or 'all'.
 */
export function nightlyVerdict({ nightly, error = null, now, jobNames = [], off = false }) {
  if (off) return { state: 'off', loud: false, full: [], line: 'nightly: off (HR_SPARE_MINUTES); a release whose base no sweep has seen is its own full sweep' };
  const tail = 'until a nightly is green';
  if (error) return { state: 'unreadable', loud: true, full: 'all', line: `NIGHTLY UNREADABLE (${String(error).slice(0, 80)}): every release runs FULL proofs on every job ${tail}` };
  if (!nightly) return { state: 'none', loud: true, full: 'all', line: `NIGHTLY NONE on record: every release runs FULL proofs on every job ${tail}` };
  const age = now - Date.parse(nightly.at);
  const ref = `run ${nightly.id}, ${hours(age)} ago`;
  if (!(age <= STALE_MS)) return { state: 'stale', loud: true, full: 'all', line: `NIGHTLY STALE (>48 h: ${ref}): every release runs FULL proofs on every job ${tail}` };
  const jobs = nightly.jobs || {};
  const red = Object.keys(jobs).filter((n) => RED.has(jobs[n]));
  const cut = Object.keys(jobs).filter((n) => !NO_PROOFS.has(n) && !RED.has(jobs[n]) && jobs[n] !== 'success');
  const unseen = jobNames.filter((n) => !NO_PROOFS.has(n) && !(n in jobs));
  const full = [...red, ...cut, ...unseen];
  const also = unseen.length ? `; ${unseen.length} job(s) new since it run FULL too (${unseen.slice(0, 6).join(', ')}${unseen.length > 6 ? ', …' : ''})` : '';
  if (red.length) return { state: 'red', loud: true, full, line: `NIGHTLY RED (${ref}; ${red.join(', ')}${cut.length ? `; cancelled: ${cut.join(', ')}` : ''}): those jobs run FULL proofs on every release ${tail}${also}` };
  if (cut.length) return { state: 'cancelled', loud: true, full, line: `NIGHTLY CANCELLED (${ref}; ${cut.join(', ')} cut, a job past its timeout ends this way): those jobs run FULL proofs on every release ${tail}${also}` };
  return { state: 'green', loud: false, full, line: `nightly: green ${hours(age)} ago (run ${nightly.id})${also}` };
}

/* One GitHub read, synchronous, one attempt: `gh api` if it answers, else the public API. Throws with the reason. */
function ghBin() {
  const win = 'C:\\Program Files\\GitHub CLI\\gh.exe';
  return process.platform === 'win32' && existsSync(win) ? win : 'gh';
}
const PUBLIC = `fetch(process.env.U, { headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'hr-nightly-health' }, signal: AbortSignal.timeout(8000) })
  .then(async (r) => { if (!r.ok) { console.error('HTTP ' + r.status); process.exit(1); } process.stdout.write(await r.text()); })
  .catch((e) => { console.error(String(e.message || e)); process.exit(1); });`;
export function githubGet(path) {
  try {
    return JSON.parse(execFileSync(ghBin(), ['api', `repos/${REPO}${path}`], { encoding: 'utf8', timeout: 8000, maxBuffer: 5e7, stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true }));
  } catch { /* no gh, not signed in, or slow: the public API */ }
  const r = spawnSync(process.execPath, ['-e', PUBLIC], { encoding: 'utf8', timeout: 10000, maxBuffer: 5e7, env: { PATH: process.env.PATH, U: `https://api.github.com/repos/${REPO}${path}` } });
  if (r.status !== 0) throw new Error((r.stderr || r.error?.message || 'no answer').trim().split('\n')[0]);
  return JSON.parse(r.stdout);
}

/** smoke.yml's job names now, read from the file (no network). */
export function workflowJobs(root) {
  try {
    const text = readFileSync(join(root, '.github', 'workflows', 'smoke.yml'), 'utf8');
    const at = text.search(/^jobs:\s*$/m);
    return at < 0 ? [] : [...text.slice(at).matchAll(/^ {2}([A-Za-z0-9_-]+):\s*$/gm)].map((m) => m[1]);
  } catch { return []; }
}

/** Is the repository sparing its minutes (HR_SPARE_MINUTES, .github/workflows/nightly-sweep.yml)? Unset or unread is no: a sweep is then looked for. */
export function sparesMinutes(get = githubGet) {
  try { return get('/actions/variables/HR_SPARE_MINUTES').value === 'yes'; } catch { return false; }
}

/** The line, read through the 30-minute cache. get: GitHub (injectable); fresh: skip the cache. Never throws. */
export function nightlyHealth({ root = process.cwd(), get = githubGet, now = Date.now(), fresh = false, cache = CACHE } = {}) {
  let nightly = null, error = null, off = false;
  let cached = null;
  try { cached = fresh ? null : JSON.parse(readFileSync(cache, 'utf8')); } catch { /* none */ }
  if (cached && now - cached.readAt < TTL_MS) ({ nightly, off = false } = cached);
  else {
    try {
      off = sparesMinutes(get);
      nightly = off ? null : readNightly(get);
      try { writeFileSync(cache, JSON.stringify({ readAt: now, nightly, off })); } catch { /* the line still prints */ }
    } catch (e) { error = e.message || String(e); }
  }
  return nightlyVerdict({ nightly, error, now, jobNames: workflowJobs(root), off });
}

// ── EVERY OTHER SCHEDULED WORKFLOW ─────────────────────────────────────────
// WHY (lane/release-safety, 2026-12-17, audit finding 8). The line above watched one scheduled workflow. Keep Supabase Warm
// ran green every day for four months doing nothing: its secrets were never set, so it said "skipping" and exited 0 (and the
// view it pinged was dropped 2026-08-13). daily-devlog skipped green the same way on a stale NOW.md. A scheduled job that
// skips itself, goes red, stops running or is switched off now says so beside the nightly, every session.
/** smoke.yml's sweep is the nightly line's; every other workflow with a schedule: [{ file, name, crons, text }]. */
export function scheduledWorkflows(root) {
  const dir = join(root, '.github', 'workflows');
  let files = [];
  try { files = readdirSync(dir).filter((f) => /\.ya?ml$/.test(f) && f !== 'smoke.yml').sort(); } catch { return []; }
  return files.map((file) => {
    const text = readFileSync(join(dir, file), 'utf8').replace(/\r\n/g, '\n');
    const crons = [...text.matchAll(/^\s*-\s*cron:\s*['"]([^'"]+)['"]/gm)].map((m) => m[1]);
    return { file, name: (text.match(/^name:\s*(.+)$/m) || [])[1]?.trim() || file, crons, text };
  }).filter((w) => w.crons.length && /^\s{2}schedule:/m.test(w.text));
}
/** Hours between two runs of a cron line: a week over its weekdays, a month when it names days, else 24 over its hours (*: 1, /n: n). Pure. */
export function cronPeriodH(cron) {
  const [, hour = '*', dom = '*', mon = '*', dow = '*'] = String(cron).trim().split(/\s+/);
  if (dom !== '*' || mon !== '*') return 24 * 31;
  if (dow !== '*') return 24 * 7 / dow.split(',').reduce((n, d) => { const [a, b = a] = d.split('-').map(Number); return n + b - a + 1; }, 0);
  if (hour === '*') return 1;
  const step = /^\*\/(\d+)$/.exec(hour);
  if (step) return Number(step[1]);
  return 24 / hour.split(',').length;
}
/**
 * The secrets a script checks for and then exits 0 without: [NAME]. A missing secret is red, not a green skip. Pure.
 * Reads `VAR: ${{ secrets.NAME }}` and an `exit 0` within three lines after a `-z "$VAR"` test.
 */
export function selfSkips(text) {
  const vars = [...String(text).matchAll(/^\s*([A-Z_][A-Z0-9_]*):\s*\$\{\{\s*secrets\.([A-Z_][A-Z0-9_]*)\s*\}\}/gm)].map((m) => [m[1], m[2]]);
  const lines = String(text).split('\n');
  return [...new Set(vars.filter(([v]) => lines.some((l, i) => new RegExp(`-z\\s+"?\\$\\{?${v}(:-)?\\}?"?`).test(l)
    && lines.slice(i, i + 4).some((x) => /\bexit 0\b/.test(x)))).map(([, s]) => s))];
}
const SCHED_RED = new Set(['failure', 'timed_out', 'cancelled', 'startup_failure', 'action_required']);
/**
 * One verdict for every scheduled workflow. Pure. workflows: scheduledWorkflows; state: { [file]: GitHub's state, 'active' when
 * on }; last: { [file]: the newest scheduled run (or null) }; error: why GitHub could not be read. spare: HR_SPARE_MINUTES is on, so a
 * workflow that reads it is late by its rarest line, and a run it skipped is no fault. { loud, line, problems }.
 */
export function scheduledVerdict({ workflows, state = {}, last = {}, error = null, now, spare = false }) {
  const problems = [];
  for (const w of workflows) {
    const skips = selfSkips(w.text);
    if (skips.length) problems.push(`${w.name}: SKIPS GREEN without ${skips.join(', ')} (a missing secret must be red)`);
    if (error) continue;
    if (state[w.file] && state[w.file] !== 'active') { problems.push(`${w.name}: OFF (${state[w.file]})`); continue; }
    const r = last[w.file];
    const sparing = spare && /vars\.HR_SPARE_MINUTES/.test(w.text);
    const period = Math[sparing ? 'max' : 'min'](...w.crons.map(cronPeriodH));
    if (!r) { problems.push(`${w.name}: NEVER RAN on its schedule`); continue; }
    if (sparing && r.conclusion === 'skipped') continue;
    const age = now - Date.parse(r.created_at);
    if (r.status === 'completed' && SCHED_RED.has(r.conclusion)) problems.push(`${w.name}: RED (${r.conclusion} ${hours(age)} ago, run ${r.id})`);
    else if (r.status === 'completed' && r.conclusion !== 'success') problems.push(`${w.name}: SKIPPED (${r.conclusion} ${hours(age)} ago, run ${r.id})`);
    else if (!(age <= (2 * period + 6) * 3600e3)) problems.push(`${w.name}: STALE (last ran ${hours(age)} ago, every ${period} h)`);
  }
  if (error) problems.push(`scheduled runs UNREADABLE (${String(error).slice(0, 80)})`);
  return { loud: problems.length > 0, problems,
    line: problems.length ? `SCHEDULED WORKFLOWS: ${problems.join('; ')}` : `scheduled: ${workflows.length} workflow(s) green on time (${workflows.map((w) => w.name).join(', ')})` };
}
const SCHED_CACHE = join(tmpdir(), 'hr-scheduled-health.json');
/** The line, through the same 30-minute cache. get: GitHub (injectable). Never throws. */
export function scheduledHealth({ root = process.cwd(), get = githubGet, now = Date.now(), fresh = false, cache = SCHED_CACHE } = {}) {
  const workflows = scheduledWorkflows(root);
  let read = null, error = null;
  try { read = fresh ? null : JSON.parse(readFileSync(cache, 'utf8')); } catch { /* none */ }
  if (!(read && now - read.readAt < TTL_MS && read.files === workflows.map((w) => w.file).join())) {
    try {
      const state = Object.fromEntries((get('/actions/workflows?per_page=100').workflows || []).map((w) => [String(w.path).split('/').pop(), w.state]));
      const last = Object.fromEntries(workflows.map((w) => [w.file, (get(`/actions/workflows/${w.file}/runs?event=schedule&per_page=10`).workflow_runs || [])]));
      const spare = sparesMinutes(get);
      /* sparing, the newest run may be one it skipped: the newest that ran is the one to judge */
      for (const f of Object.keys(last)) last[f] = (spare && last[f].find((r) => r.conclusion !== 'skipped')) || last[f][0] || null;
      read = { readAt: now, spare, files: workflows.map((w) => w.file).join(), state, last };
      try { writeFileSync(cache, JSON.stringify(read)); } catch { /* the line still prints */ }
    } catch (e) { read = null; error = e.message || String(e); }
  }
  return scheduledVerdict({ workflows, state: read?.state, last: read?.last, spare: read?.spare, error, now });
}

function scheduledSelftest(now) {
  const fails = [];
  const at = (h) => new Date(now - h * 3600e3).toISOString();
  const wf = (file, cron, body = '        run: echo hi') => ({ file, name: file, crons: [cron], text: `name: ${file}\non:\n  schedule:\n    - cron: '${cron}'\njobs:\n  a:\n    steps:\n${body}\n` });
  const skipBody = `      - env:\n          URL: \${{ secrets.SUPABASE_URL }}\n        run: |\n          if [ -z "$URL" ]; then\n            echo skipping\n            exit 0\n          fi`;
  const loudBody = `      - env:\n          URL: \${{ secrets.SUPABASE_URL }}\n        run: |\n          if [ -z "$URL" ]; then\n            echo "::error::no secret"\n            exit 1\n          fi`;
  const daily = wf('daily.yml', '0 11 * * *');
  const ok = { id: 1, status: 'completed', conclusion: 'success', created_at: at(3) };
  const sparer = { ...wf('warm.yml', '23 */3 * * *', "        if: vars.HR_SPARE_MINUTES"), crons: ['23 */3 * * *', '23 1,2,4,5,7,8,10,11,13,14,16,17,19,20,22,23 * * *'] };
  const cases = (v) => [
    [v({ workflows: [daily], state: { 'daily.yml': 'active' }, last: { 'daily.yml': ok }, now }), (r) => !r.loud && /1 workflow\(s\) green/.test(r.line), 'a daily one green 3 h ago: quiet'],
    [v({ workflows: [daily], last: { 'daily.yml': { ...ok, conclusion: 'failure' } }, now }), (r) => r.loud && /RED \(failure/.test(r.line), 'a red run: RED, loud'],
    [v({ workflows: [daily], last: { 'daily.yml': { ...ok, created_at: at(55) } }, now }), (r) => r.loud && /STALE/.test(r.line), 'a daily one 55 h old: STALE'],
    [v({ workflows: [daily], last: { 'daily.yml': { ...ok, created_at: at(29) } }, now }), (r) => !r.loud, 'a daily one 29 h old (GitHub runs a schedule late): not stale'],
    [v({ workflows: [daily], last: { 'daily.yml': { ...ok, conclusion: 'skipped' } }, now }), (r) => r.loud && /SKIPPED/.test(r.line), 'a run whose jobs were skipped: SKIPPED'],
    [v({ workflows: [daily], last: { 'daily.yml': null }, now }), (r) => r.loud && /NEVER RAN/.test(r.line), 'no scheduled run at all: NEVER RAN'],
    [v({ workflows: [daily], state: { 'daily.yml': 'disabled_inactivity' }, last: { 'daily.yml': ok }, now }), (r) => r.loud && /OFF \(disabled_inactivity\)/.test(r.line), 'a workflow GitHub switched off: OFF'],
    [v({ workflows: [wf('warm.yml', '0 11 * * *', skipBody)], last: { 'warm.yml': ok }, now }), (r) => r.loud && /SKIPS GREEN without SUPABASE_URL/.test(r.line), 'a green run that exits 0 without its secret: SKIPS GREEN'],
    [v({ workflows: [wf('warm.yml', '0 11 * * *', loudBody)], last: { 'warm.yml': ok }, now }), (r) => !r.loud, 'a script that fails without its secret: quiet'],
    [v({ workflows: [daily], error: 'HTTP 502', now }), (r) => r.loud && /UNREADABLE \(HTTP 502/.test(r.line), 'GitHub unread: UNREADABLE, never green'],
    [v({ workflows: [wf('weekly.yml', '0 4 * * 1')], last: { 'weekly.yml': { ...ok, created_at: at(150) } }, now }), (r) => !r.loud, 'a weekly one 150 h old: on time'],
    [v({ workflows: [sparer], last: { 'warm.yml': { ...ok, created_at: at(10) } }, now }), (r) => r.loud && /STALE/.test(r.line), 'an hourly one 10 h old: STALE'],
    [v({ workflows: [sparer], last: { 'warm.yml': { ...ok, created_at: at(10) } }, now, spare: true }), (r) => !r.loud, 'the same, three-hourly while minutes are spared: on time'],
    [v({ workflows: [sparer], last: { 'warm.yml': { ...ok, created_at: at(13) } }, now, spare: true }), (r) => r.loud && /STALE/.test(r.line), 'sparing, 13 h old: STALE'],
    [v({ workflows: [sparer], last: { 'warm.yml': { ...ok, conclusion: 'skipped' } }, now, spare: true }), (r) => !r.loud, 'sparing, a run it skipped: quiet'],
    [v({ workflows: [daily], last: { 'daily.yml': { ...ok, conclusion: 'skipped' } }, now, spare: true }), (r) => r.loud, 'sparing, a skipped run of a workflow that never reads the switch: SKIPPED'],
    [v({ workflows: [wf('days.yml', '0 4 * * 0,2-6')], last: { 'days.yml': { ...ok, created_at: at(70) } }, now }), (r) => r.loud && /STALE/.test(r.line), 'one that runs six days a week, 70 h old: STALE'],
  ];
  for (const [r, pass, label] of cases(scheduledVerdict)) { const g = pass(r); console.log(`  ${g ? 'ok      ' : 'FAILED  '} ${label}`); if (!g) fails.push(label); }
  const mutants = [
    ['a missing secret skip reads green', (o) => scheduledVerdict({ ...o, workflows: o.workflows.map((w) => ({ ...w, text: w.text.replace(/secrets\./g, 'vars.') })) })],
    ['staleness is never checked', (o) => scheduledVerdict({ ...o, now: o.last && Object.values(o.last)[0] ? Date.parse(Object.values(o.last)[0].created_at) + 3600e3 : o.now })],
    ['a switched-off workflow counts as on', (o) => scheduledVerdict({ ...o, state: {} })],
    ['a failed read reads green', (o) => scheduledVerdict({ ...o, error: null })],
    ['only failure is red', (o) => scheduledVerdict({ ...o, last: Object.fromEntries(Object.entries(o.last || {}).map(([k, r]) => [k, r && r.conclusion === 'failure' ? { ...r, conclusion: 'success' } : r])) })],
    ['a skipped run reads green', (o) => scheduledVerdict({ ...o, last: Object.fromEntries(Object.entries(o.last || {}).map(([k, r]) => [k, r && r.conclusion === 'skipped' ? { ...r, conclusion: 'success' } : r])) })],
    ['the switch is never heard', (o) => scheduledVerdict({ ...o, spare: false })],
    ['the switch covers every workflow', (o) => scheduledVerdict({ ...o, workflows: o.workflows.map((w) => ({ ...w, text: w.text + 'vars.HR_SPARE_MINUTES' })) })],
    ['every cron counts as weekly', (o) => scheduledVerdict({ ...o, workflows: o.workflows.map((w) => ({ ...w, crons: w.crons.map(() => '0 4 * * 1') })) })],
  ];
  for (const [label, impl] of mutants) {
    const missed = cases(impl).every(([r, pass]) => pass(r));
    console.log(`  ${missed ? 'MISSED  ' : 'CAUGHT  '} mutant: ${label}`);
    if (missed) fails.push(`mutant missed: ${label}`);
  }
  /* the real tree: no scheduled workflow skips itself green */
  const real = scheduledWorkflows(join(dirname(fileURLToPath(import.meta.url)), '..', '..')).filter((w) => selfSkips(w.text).length);
  console.log(`  ${real.length ? 'FAILED  ' : 'ok      '} no scheduled workflow in .github/workflows skips itself green${real.length ? `: ${real.map((w) => `${w.file} (${selfSkips(w.text).join(', ')})`).join(', ')}` : ''}`);
  if (real.length) fails.push('a real workflow skips itself green');
  return { fails, mutants: mutants.length };
}

// ── --selftest ─────────────────────────────────────────────────────────────
async function selftest() {
  const now = Date.parse('2026-11-18T12:00:00Z');
  const at = (h) => new Date(now - h * 3600e3).toISOString();
  const names = ['release-proven', 'in-page', 'db-replay', 'client-guards'];
  const sweep = (jobs, h = 5) => ({ at: at(h), id: 1, jobs: { 'release-proven': 'skipped', ...jobs } });
  const ok = { 'in-page': 'success', 'db-replay': 'success', 'client-guards': 'success' };
  const cases = (v) => [
    [v({ nightly: sweep(ok), now, jobNames: names }), (r) => r.state === 'green' && !r.loud && /green 5 h ago/.test(r.line) && r.full.length === 0, 'a green sweep 5 h old: green, quiet, nothing full'],
    [v({ nightly: sweep({ ...ok, 'db-replay': 'failure' }), now, jobNames: names }), (r) => r.state === 'red' && r.loud && /db-replay/.test(r.line) && r.full.join() === 'db-replay', 'a red job: RED, loud, that job named and full'],
    [v({ nightly: sweep({ ...ok, 'db-replay': 'timed_out' }), now, jobNames: names }), (r) => r.state === 'red', 'a timed-out job reads red'],
    [v({ nightly: sweep({ ...ok, 'in-page': 'cancelled' }), now, jobNames: names }), (r) => r.state === 'cancelled' && r.loud && /in-page/.test(r.line) && r.full.join() === 'in-page', 'a job cut at its timeout: CANCELLED, loud, named'],
    [v({ nightly: sweep(ok, 49), now, jobNames: names }), (r) => r.state === 'stale' && r.loud && r.full === 'all', 'a green sweep 49 h old: STALE, every job full'],
    [v({ nightly: null, now, jobNames: names }), (r) => r.state === 'none' && r.loud && r.full === 'all', 'no sweep on record: NONE, every job full'],
    [v({ nightly: sweep(ok), error: 'HTTP 502', now, jobNames: names }), (r) => r.state === 'unreadable' && r.loud && /HTTP 502/.test(r.line) && r.full === 'all', 'a failed read: UNREADABLE, says why, every job full'],
    [v({ nightly: sweep({ 'in-page': 'success' }), now, jobNames: names }), (r) => r.state === 'green' && r.full.join() === 'db-replay,client-guards' && /2 job\(s\) new/.test(r.line), 'jobs the sweep never ran are named and full'],
    [v({ nightly: sweep(ok, 400), now, jobNames: names, off: true }), (r) => r.state === 'off' && !r.loud && r.full.length === 0, 'the nightly turned off: OFF, quiet, whatever the last sweep\'s age'],
    [v({ nightly: sweep(ok), now, jobNames: names }), (r) => !r.full.includes('release-proven'), 'the release-proven gate (skipped on a sweep, no proofs) is not a problem'],
  ];
  const fails = [];
  for (const [r, pass, label] of cases(nightlyVerdict)) { const g = pass(r); console.log(`  ${g ? 'ok      ' : 'FAILED  '} ${label}`); if (!g) fails.push(label); }
  const mutants = [
    ['a cancelled job reads green', (o) => { const r = nightlyVerdict(o); return r.state === 'cancelled' ? { ...r, state: 'green', loud: false } : r; }],
    ['a red job reads cancelled', (o) => { const r = nightlyVerdict(o); return r.state === 'red' ? { ...r, state: 'cancelled' } : r; }],
    ['staleness is never checked', (o) => nightlyVerdict({ ...o, now: Date.parse(o.nightly?.at || o.now) + 3600e3 })],
    ['a failed read falls back to the cached sweep', (o) => nightlyVerdict({ ...o, error: null })],
    ['a loud state prints quietly', (o) => ({ ...nightlyVerdict(o), loud: false })],
    ['a nightly that is off is called late', (o) => nightlyVerdict({ ...o, off: false })],
    ['new jobs are not counted', (o) => nightlyVerdict({ ...o, jobNames: [] })],
    ['the gate job counts as cut', (o) => { const r = nightlyVerdict(o); return { ...r, full: r.full === 'all' ? r.full : [...r.full, 'release-proven'] }; }],
  ];
  for (const [label, impl] of mutants) {
    const missed = cases(impl).every(([r, pass]) => pass(r));
    console.log(`  ${missed ? 'MISSED  ' : 'CAUGHT  '} mutant: ${label}`);
    if (missed) fails.push(`mutant missed: ${label}`);
  }
  /* the cache: a fresh read is kept and served, a failed read is not kept */
  const file = join(tmpdir(), `hr-nightly-selftest-${process.pid}.json`);
  let calls = 0;
  const get = (p) => { calls++; return p.includes('/jobs') ? { jobs: [{ name: 'in-page', conclusion: 'success' }] } : { workflow_runs: [{ id: 5, event: 'schedule', conclusion: 'success', updated_at: at(2) }] }; };
  const a = nightlyHealth({ get, now, cache: file, fresh: true });
  const b = nightlyHealth({ get: () => { throw new Error('no network'); }, now: now + 60e3, cache: file });
  const c = nightlyHealth({ get: () => { throw new Error('no network'); }, now: now + TTL_MS + 60e3, cache: file });
  const cacheOk = a.state === 'green' && calls === 3 && b.state === 'green' && c.state === 'unreadable';
  console.log(`  ${cacheOk ? 'ok      ' : 'FAILED  '} three calls read the switch and a sweep; inside 30 min the cache answers; past it a failed read says UNREADABLE`);
  if (!cacheOk) fails.push('cache');
  rmSync(file, { force: true });
  /* every job of smoke.yml fits the one page of jobs each reader asks for */
  const n = workflowJobs(join(dirname(fileURLToPath(import.meta.url)), '..', '..')).length;
  const fits = n > 1 && n <= JOBS_PAGE;
  console.log(`  ${fits ? 'ok      ' : 'FAILED  '} smoke.yml's ${n} jobs fit the pages each reader asks for (${JOBS_PAGE}); past them, a job is never read`);
  if (!fits) fails.push('jobs page');
  /* the async reader (release-check) reads every page, and an unread page is no list at all */
  const paged = (total, broken = 0) => (p) => {
    const page = Number(/[?&]page=(\d+)/.exec(p)?.[1]);
    if (page === broken) return Promise.resolve(null);
    const jobs = Array.from({ length: Math.max(0, Math.min(JOB_PAGE, total - (page - 1) * JOB_PAGE)) }, (_, i) => ({ name: `j${(page - 1) * JOB_PAGE + i}`, conclusion: 'success' }));
    return Promise.resolve({ total_count: total, jobs });
  };
  const pageCases = async (read) => [
    [(await read(paged(n), 1))?.length === n, `the async reader names all ${n} jobs of a smoke.yml run`],
    [(await read(paged(JOB_PAGE * 2 + 3, 3), 1)) === null, 'a page that cannot be read makes the list unreadable, not short'],
  ];
  /* and release-check reads its red jobs through it, not a one-page call of its own */
  const rc = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'release-check.local.mjs'), 'utf8');
  const wired = /^\s*jobs: \(id\) => runJobsAsync\(api, id\),$/m.test(rc) && !/\/jobs\?/.test(rc);
  console.log(`  ${wired ? 'ok      ' : 'FAILED  '} release-check reads a run's jobs through runJobsAsync, every page`);
  if (!wired) fails.push('release-check pages');
  for (const [g, label] of await pageCases(runJobsAsync)) { console.log(`  ${g ? 'ok      ' : 'FAILED  '} ${label}`); if (!g) fails.push(label); }
  const pageMutants = [
    ['the async reader reads one page', async (get, id) => (await get(`/actions/runs/${id}/jobs?per_page=${JOB_PAGE}&page=1`))?.jobs || null],
    ['an unread page ends the list short', async (get, id) => { const all = []; for (let page = 1; page <= JOB_PAGES; page++) { const r = await get(`/actions/runs/${id}/jobs?per_page=${JOB_PAGE}&page=${page}`); if (!r) break; all.push(...r.jobs); if (r.jobs.length < JOB_PAGE) break; } return all; }],
  ];
  for (const [label, impl] of pageMutants) {
    const missed = (await pageCases(impl)).every(([g]) => g);
    console.log(`  ${missed ? 'MISSED  ' : 'CAUGHT  '} mutant: ${label}`);
    if (missed) fails.push(`mutant missed: ${label}`);
  }
  console.log('  -- every other scheduled workflow');
  const sched = scheduledSelftest(now);
  fails.push(...sched.fails);
  console.log(fails.length ? `\nnightly-health --selftest: ${fails.length} failed` : `\nnightly-health --selftest: green, red, cancelled, stale, none and unreadable read right; ${mutants.length}/${mutants.length} sweep mutants, ${pageMutants.length}/${pageMutants.length} job-page mutants and ${sched.mutants}/${sched.mutants} scheduled-workflow mutants caught`);
  return fails.length ? 1 : 0;
}

if (isMain(import.meta.url)) {
  if (process.argv.includes('--selftest')) process.exit(await selftest());
  const fresh = process.argv.includes('--fresh');
  console.log(nightlyHealth({ fresh }).line);
  console.log(scheduledHealth({ fresh }).line);
}
