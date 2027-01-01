#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// tests/idle-jobs.mjs — A JOB IS SKIPPED ONLY WHEN IT HAS NOTHING TO RUN (2026-12-23)
//
// By day 33 of smoke.yml's 100 jobs hold only proofs that wait for the night. smoke.yml's first job names them (tools/lib/idle-jobs.mjs)
// and GitHub skips them, so a skipped job no longer always means a commit that was proved before. The one way that could cost a player
// something is a job skipped with a test in it that had to run. So every kind of skip is played here on a small workflow, first as
// the first job decides it, then with that decision FORCED wrong, where the gate has to go red:
//
//   IDLE-SKIP    a push of the game alone skips the jobs whose proofs wait, and the gate is green
//   IDLE-EDIT    a protected test that was edited runs its proof; a look test's proof waits all the same
//   IDLE-PLAIN   a plain test, behind the gate or not, keeps its job running
//   IDLE-READ    so does any line nobody taught the reader, and two readers that disagree
//   IDLE-RED     so does a proof the last nightly went red on, or was cut off before
//   IDLE-BLIND   no nightly, one that cannot be read, a diff that cannot be read, a command this push lost: no job is skipped
//   IDLE-SWEEP   a full sweep, and any other rule than protected-only, skips nothing
//   IDLE-NAME    a job's if: holds its own name, or neither the gate nor the reader of lost steps takes it
//   IDLE-FORCE   the gate is red on every skip it does not confirm for itself, whatever the first job said
//   IDLE-LIST    the gate is red on a list, a pin or an answer from GitHub that it cannot read, and on a job that was not skipped as named
//   IDLE-PIN     both answers see GitHub and main as they stood at one moment
//   OWN-*        a release whose base no sweep saw is its own full sweep (tools/mutant-gate.mjs ownSweep): every job proves everything, none is
//                skipped, all must be green, and the gate asks for itself. It covers the next release only if every job of it ended green
//   IDLE-FILE    smoke.yml: every job with nothing but night work carries the if:, and the gate knows every if: in the file
//
// Every run also takes rules out of the sources, one at a time, each of which must turn its own arm red. No database, no network.
// Exit: 0 green · 1 a rule is broken, or one taken out went unnoticed · 2 harness.
//
// ci-step: client-guards | Jobs with nothing to run - a skip is earned, never assumed
// ci-run: node tests/idle-jobs.mjs
// ═══════════════════════════════════════════════════════════════════════════
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { load } from '../tools/lib/gate-moves.selftest.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const WF = '.github/workflows/smoke.yml';
const YML = readFileSync(join(ROOT, WF), 'utf8').replace(/\r\n/g, '\n');
const IJ = 'tools/lib/idle-jobs.mjs'; const RP = 'tools/lib/release-proof.mjs'; const WD = 'tools/lib/workflow-delta.mjs';
const RV = 'tools/release-proven.mjs'; const GT = 'tools/mutant-gate.mjs'; const HI = 'tools/lib/ci-history.mjs';

// ── a small workflow ──────────────────────────────────────────────────────
const GATED = 'node tools/mutant-gate.mjs ';
const SETUP = "      - uses: actions/checkout@v4\n        with:\n          persist-credentials: false\n\n      - uses: actions/setup-node@v4\n        with:\n          node-version: '20'\n\n      - name: Install node modules (no browser)\n        run: npm install --no-audit --no-fund\n\n";
const STEP = (name, ...cmds) => `      - name: ${name}\n        if: \${{ !cancelled() }}\n        run: |\n${cmds.map((c) => `          ${c}\n`).join('')}`;
const PUSH_IF = "${{ !cancelled() && needs.release-proven.outputs.proven != 'true' }}";
const IDLE_IF = (j) => `\${{ !cancelled() && needs.release-proven.outputs.proven != 'true' && !contains(needs.release-proven.outputs.idle, '|${j}|') }}`;
const JOB = (id, cond, ...steps) => `  ${id}:\n    runs-on: ubuntu-latest\n    needs: release-proven\n    env:\n      HR_OWN_SWEEP: \${{ needs.release-proven.outputs.sweep }}\n    if: ${cond}\n    timeout-minutes: 30\n\n    steps:\n${SETUP}${steps.join('\n')}\n`;
const GOLD = `${GATED}node tests/account-gold.mjs --mutate`; const LOOK = `${GATED}node tests/hunt-summary.mjs --mutate --shard=2/13`;
const NIGHT = `${GATED}node tests/mutant-control.mjs`;
const HEAD = 'name: smoke\non:\n  push:\n    branches: [main]\n\nenv:\n  HR_RELEASE_PROOFS: protected-only\n\njobs:\n'
  + "  release-proven:\n    if: ${{ github.event_name != 'pull_request' }}\n    runs-on: ubuntu-latest\n    timeout-minutes: 130\n\n    steps:\n      - name: Look\n        run: node tools/release-proven.mjs\n\n";
const TAIL = "  gate:\n    needs: [release-proven, day, gold, look, night, load]\n    if: ${{ always() }}\n    runs-on: ubuntu-latest\n    timeout-minutes: 5\n\n    steps:\n      - name: Verdict\n        run: node tools/release-proven.mjs --gate\n";
const JOBS = {
  day: JOB('day', PUSH_IF, STEP('Town', 'node tests/town-read.mjs', `${GATED}node tests/town-read.mjs --mutate`)),
  gold: JOB('gold', IDLE_IF('gold'), STEP('Gold proofs', GOLD)),
  look: JOB('look', IDLE_IF('look'), STEP('Look proofs', LOOK)),
  night: JOB('night', IDLE_IF('night'), STEP('Control', NIGHT, `${NIGHT} --mutate`)),
  load: JOB('load', "${{ !cancelled() && needs.release-proven.outputs.proven != 'true' && (github.event_name == 'schedule' || github.event_name == 'workflow_dispatch' || needs.release-proven.outputs.sweep == 'true') }}", STEP('Load', 'node tests/load.mjs')),
};
const SMALL = (over = {}) => HEAD + Object.values({ ...JOBS, ...over }).join('\n') + TAIL;
const TEXT = SMALL();
const plus = (job, from, to) => { const t = JOBS[job].replace(from, () => to); if (t === JOBS[job]) throw new Error(`the small workflow has no ${from}`); return SMALL({ [job]: t }); };

// ── a small GitHub and git ────────────────────────────────────────────────
const [SHA, BASE, MAIN, SWEPT] = ['a', 'b', 'c', 'd'].map((c) => c.repeat(40));
const T = (s) => Date.parse(`2026-12-23T${s}Z`);
const SWEEP = (id, at, jobs, conclusion = 'success') => ({ run: { id, event: 'schedule', status: 'completed', conclusion, updated_at: `2026-12-23T${at}Z`, head_sha: SWEPT }, jobs });
/* a sweep counts when nine jobs in ten were judged, so it holds more jobs than the small workflow does */
const ok = () => ['day', 'gold', 'look', 'night', 'load', 'release-proven', 'gate', 'j1', 'j2', 'j3', 'j4', 'j5'].map((name) => ({ name, conclusion: 'success', steps: [] }));
const bad = (name, step, conclusion = 'failure') => ok().map((j) => (j.name === name ? { ...j, conclusion: conclusion === 'failure' ? 'failure' : 'cancelled', steps: [{ name: step, conclusion }] } : j));
const RUN = { id: 9, event: 'push', status: 'in_progress', conclusion: null, head_branch: 'release/v9.9.9', head_sha: SHA, created_at: '2026-12-23T07:59:00Z', updated_at: '2026-12-23T07:59:00Z' };
const PUSHED = (sha, at) => ({ id: Date.parse(at), event: 'push', status: 'completed', conclusion: 'success', head_branch: 'main', head_sha: sha, created_at: at, updated_at: at });
/* `apart`: commits the release's base does not hold; `off`: commits HEAD does not stand on; `lacks`: commits no release swept holds; `bases`: the merge base with another main; `pushes`: main's own */
function repo({ releases = [], earlier = [], apart = [], off = [], lacks = [], bases = {}, start = MAIN, pushes = [PUSHED(MAIN, '2026-12-23T01:30:00Z')], unseen = [], me = RUN, text = TEXT, was = text, files = ['src/core/a.js'], sweeps = [SWEEP(1, '05:00:00', ok())], down = false, blind = false, main = MAIN } = {}) {
  const fetched = []; let at = start;
  return {
    fetched, main: () => at,
    git: (a) => {
      const q = a.join(' ');
      if (a[0] === 'ls-remote') return `${main}\trefs/heads/main\n`;
      if (q === 'rev-parse --is-shallow-repository') return 'false\n';
      if (q === 'rev-parse refs/remotes/origin/main') return `${at}\n`;
      if (a[0] === 'rev-parse') return `${SHA}\n`;
      if (a[0] === 'rev-list') return [SHA, ...apart.filter((c) => !off.includes(c))].join('\n');
      if (a[0] === 'merge-base') return `${bases[at] || BASE}\n`;
      if (a[0] === 'show') return a[1].startsWith(BASE) ? was : text;
      throw new Error(`git ${q}`);
    },
    ok: (a) => {
      if (a[0] === 'fetch') { fetched.push(a.join(' ')); const m = a.find((x) => x.endsWith(':refs/remotes/origin/main')); if (m) at = m.startsWith('+refs/') ? main : m.slice(1, 41); }
      if (a[0] === 'update-ref') at = a[2];
      if (a[0] !== 'merge-base') return true;
      return !((a[2] !== SWEPT && unseen.includes(a[3])) || (a[3] === BASE && apart.includes(a[2])) || (![BASE, 'HEAD'].includes(a[3]) && lacks.includes(a[2])));
    },
    diff: () => { if (blind) throw new Error('no such commit'); return { files, regions: null }; },
    reader: () => (path) => {
      if (down) throw new Error('HTTP 502');
      if (path.includes('?branch=main&status=completed')) return { workflow_runs: sweeps.map((s) => s.run) };
      if (path.endsWith('/runs?per_page=100')) return { workflow_runs: [me] };
      if (path.includes('event=push&status=success')) return { workflow_runs: releases.map((s) => s.run) };
      if (path.includes('?branch=main&event=push')) return { workflow_runs: pushes };
      if (path.includes('event=push&per_page=100')) return { workflow_runs: path.includes('page=2') || path.includes('page=3') ? [] : earlier.filter((e) => path.includes('?event') || path.includes(encodeURIComponent(e.head_branch))) };
      if (path.includes('?branch=')) return { workflow_runs: [] };
      const m = /^\/actions\/runs\/(\d+)\/jobs/.exec(path);
      if (m) { const jobs = [...sweeps, ...releases].find((s) => String(s.run.id) === m[1]).jobs; return { total_count: jobs.length, jobs }; }
      if (path.includes('head_sha=')) return { workflow_runs: [] };
      throw new Error(`the small GitHub was asked ${path}`);
    },
  };
}
const ENV = { GITHUB_ACTIONS: 'true', HR_RELEASE_PROOFS: 'protected-only', GITHUB_EVENT_NAME: 'push', GITHUB_REF_NAME: 'release/v9.9.9', GITHUB_REF: 'refs/heads/release/v9.9.9',
  GITHUB_SHA: SHA, GITHUB_RUN_ID: '9', GITHUB_REPOSITORY: 'owner/game', HR_OWN_SWEEP: 'false' };
const REHEARSE = { GITHUB_EVENT_NAME: 'workflow_dispatch', GITHUB_REF_NAME: 'lane', HR_MUTANT_GATE_RANGE: `${BASE}..${SHA}` };
const ALL3 = '|gold|look|night|';

// ── the arms ──────────────────────────────────────────────────────────────
function arms({ V, P, I, W, M, parse }) {
  /* the first job's answer in this world: '|a|b|' */
  const first = (w = {}, env = {}) => V.idleNow({ ...ENV, ...env }, w.text || TEXT, { io: w.io || repo(w), now: () => T('08:00:00') });
  const named = (w, env) => first(w, env).list;
  /* GitHub plays the file: a job named is skipped, a sweep job is skipped by day, the rest end green. Then the gate judges, in its own world. */
  const run = ({ list, pin = first().pin, w = {}, env = {}, results = {}, proof = {}, confirm = undefined, text = w.text || TEXT }) => {
    const e = { ...ENV, ...env }; const event = e.GITHUB_EVENT_NAME; const sweep = event === 'schedule' || event === 'workflow_dispatch';
    const needs = Object.fromEntries([...P.jobIfs(text).keys()].filter((j) => j !== 'gate').map((j) => [j, { outputs: {}, result: results[j] || (String(list).includes(`|${j}|`) || (j === 'load' && !sweep) ? 'skipped' : 'success') }]));
    needs['release-proven'] = { result: 'success', outputs: { proven: 'false', idle: list, idle_pin: pin }, ...proof };
    return P.gateVerdict({ needs, text, event, confirm: confirm === undefined ? (p) => V.idleAt(e, p, text, { io: w.io || repo(w), now: () => T('09:00:00') }) : confirm });
  };
  const green = (o) => run(o).ok === true; const red = (o) => run(o).ok === false;
  const forced = (w, job, env) => red({ list: `|${job}|`, w, env });
  const edited = { files: ['tests/account-gold.mjs'] };
  const plain = plus('gold', GOLD, `${GOLD}\n          node tests/town-read.mjs`); const behind = plus('gold', GOLD, `${GOLD}\n          ${GATED}node tests/town-read.mjs`);
  const odd = [
    ['a command after another', [GOLD, `${GOLD} && node tests/town-read.mjs`]], ['a variable for the step', ['        run: |', "        env:\n          HR_MUTANT_GATE: 'all'\n        run: |"]],
    ['a file behind a part', [GOLD, `${GOLD} --part 1/2 tests/town-read.mjs`]], ['a word behind another flag', [GOLD, `${GOLD} --only 1/2`]],
    ['a variable for the job', ['    timeout-minutes: 30', '    env:\n      HR_RELEASE_PROOFS: all\n    timeout-minutes: 30']], ['another action', ['      - uses: actions/setup-node@v4', '      - uses: someone/tests@v1\n\n      - uses: actions/setup-node@v4']],
    ['another machine', ['ubuntu-latest', 'self-hosted']], ['another need', ['needs: release-proven', 'needs: [release-proven, day]']], ['another install', ['npm install --no-audit --no-fund', 'npm install --no-audit --no-fund && npm test']],
    ['a step no reader knows', [GOLD, `${GOLD}\n\n      - run: >\n          node tests/town-read.mjs`]], ['another shell', ['        run: |', '        shell: bash\n        run: |']],
  ];
  const lostWas = SMALL({ day: JOB('day', PUSH_IF, STEP('Town', 'node tests/load.mjs')), load: JOBS.load.replace('node tests/load.mjs', 'node tests/other.mjs') });
  const nightlyRed = { sweeps: [SWEEP(1, '05:00:00', bad('gold', 'Gold proofs'), 'failure')] };
  const cut = { sweeps: [SWEEP(1, '05:00:00', bad('gold', 'Gold proofs', null), 'cancelled')] };
  const late = { sweeps: [SWEEP(2, '08:30:00', bad('gold', 'Gold proofs'), 'failure'), SWEEP(1, '05:00:00', ok())] };
  const paired = plus('night', 'needs: release-proven', 'needs: [release-proven, gold]');
  const pairedPlain = paired.replace(`${NIGHT} --mutate`, `${NIGHT} --mutate\n          node tests/town-read.mjs`);
  const wrong = plus('gold', "'|gold|'", "'|look|'");
  /* A RELEASE NO SWEEP SAW IS ITS OWN SWEEP: GitHub plays it (`results` ends a job another way), then the gate asks for itself, `later` in its own world. */
  const unswept = { unseen: [SWEPT] };
  const own = (w = {}, env = {}) => { const e = { ...ENV, ...env }; return V.sweepNow(e, (x) => M.ownSweep(x, { io: w.io || repo(w) })).sweep === 'true'; };
  const told = (w = {}) => V.sweepNow(ENV, (x) => M.ownSweep(x, { io: repo(w) })).sweep;
  const release = ({ w = {}, later = w, env = {}, results = {}, sweep = own(w, env), list = '', text = TEXT }) => {
    const e = { ...ENV, ...env };
    const needs = Object.fromEntries([...P.jobIfs(text).keys()].filter((j) => j !== 'gate').map((j) => [j, { outputs: {}, result: results[j] || (j === 'load' && !sweep ? 'skipped' : 'success') }]));
    needs['release-proven'] = { result: 'success', outputs: { proven: 'false', idle: list, idle_pin: first().pin, sweep: String(sweep) } };
    return P.gateVerdict({ needs, text, event: e.GITHUB_EVENT_NAME, confirm: (p) => V.idleAt({ ...e, HR_OWN_SWEEP: String(sweep) }, p, text, { io: repo(later) }), owes: () => M.ownSweep(e, { io: later.io || repo(later) }) });
  };
  const plan = (w, job = 'gold', env = {}) => M.planOf({ ...ENV, HR_OWN_SWEEP: told(w), ...env }, job, repo(w));
  const step = (w, env = {}) => M.nightlyGate({ ...ENV, ...env }, { io: repo(w) });
  /* a release that went green on the commit this one is built on; `jobs` as it ended */
  const past = (jobs = ok(), over = {}) => { const run = { id: 7, event: 'push', status: 'completed', conclusion: 'success', path: WF, head_branch: 'release/v9.9.8', head_sha: BASE, created_at: '2026-12-23T01:00:00Z', updated_at: '2026-12-23T03:00:00Z', repository: { full_name: 'owner/game' }, head_repository: { full_name: 'owner/game' }, ...over };
    return { run, jobs: jobs.map((j) => ({ status: 'completed', run_id: run.id, head_sha: run.head_sha, ...j })) }; };
  const on = (...a) => ({ ...unswept, releases: [past(...a)] });
  /* pushed at 04:00, before main's sweep of 05:00, and red */
  const OLD = '9'.repeat(40); const NEW = '8'.repeat(40);
  const since = (o = {}) => ({ releases: [past(ok(), { head_sha: OLD, created_at: '2026-12-23T06:00:00Z', updated_at: '2026-12-23T07:00:00Z', ...o })] });
  const owing = (o = {}) => ({ apart: [OLD], earlier: [{ ...past([], { id: 6, head_branch: 'release/v9.9.9', head_sha: OLD, created_at: '2026-12-23T04:00:00Z', conclusion: 'failure', ...o }).run }] });
  const ended = (name, conclusion) => ok().map((j) => (j.name === name ? { ...j, conclusion } : j));
  const lateSweep = { unseen: [SWEPT], sweeps: [{ ...SWEEP(3, '08:30:00', ok()), run: { ...SWEEP(3, '08:30:00', ok()).run, head_sha: 'e'.repeat(40) } }, SWEEP(1, '05:00:00', ok())] };
  return [
    ['IDLE-SKIP', 'the jobs whose proofs wait are named, and no other', () => named() === ALL3],
    ['IDLE-SKIP', 'the gate is green on the run that skipped them', () => green({ list: ALL3 })],
    ['IDLE-SKIP', 'a rehearsal of a lane skips them too', () => named({}, REHEARSE) === ALL3 && green({ list: ALL3, env: REHEARSE })],
    ['IDLE-EDIT', 'an edited protected test keeps its job; an edited look test\'s waits', () => named({ files: ['tests/account-gold.mjs', 'tests/hunt-summary.mjs'] }) === '|look|night|'],
    ['IDLE-EDIT', 'forced: the job of an edited test skipped is red', () => forced(edited, 'gold')],
    ['IDLE-PLAIN', 'a plain test keeps its job', () => named({ text: plain }) === '|look|night|' && named({ text: behind }) === '|look|night|'],
    ['IDLE-PLAIN', 'forced: a job with a plain test skipped is red', () => forced({ text: plain }, 'gold') && forced({ text: behind }, 'gold')],
    ['IDLE-PLAIN', 'the first reader stops at a plain test by itself', () => /never waits/.test(I.readJob(plain, 'gold').why)],
    ...odd.flatMap(([what, [from, to]]) => { const w = { text: plus('gold', from, to) }; return [
      ['IDLE-READ', `${what} keeps the job`, () => !named(w).includes('|gold|')],
      ['IDLE-READ', `forced: ${what}, skipped, is red`, () => forced(w, 'gold')]]; }),
    ['IDLE-READ', 'a proof cut in parts, `--part K/N`, waits like any other', () => named({ text: plus('look', LOOK, `${GATED}node tests/hunt-screen.mjs --selftest --part 1/2`) }) === ALL3],
    ['IDLE-READ', 'two readers that find other commands keep the job', () => {
      const r = I.idleJobs({ text: TEXT, jobs: parse(plain), planOf: (j) => M.planOf(ENV, j, I.pinnedIo(repo(), I.readPin(first().pin))), decide: M.decide });
      return !r.idle.has('gold') && r.idle.has('look'); }],
    ['IDLE-NEEDS', 'two jobs that work together wait together', () => named({ text: paired }) === ALL3 && green({ list: ALL3, w: { text: paired } })],
    ['IDLE-NEEDS', 'a job runs when the job it waits for runs', () => named({ ...edited, text: paired }) === '|look|' && forced({ ...edited, text: paired }, 'night')],
    ['IDLE-NEEDS', 'a job runs when the job that waits for it runs', () => named({ text: pairedPlain }) === '|look|' && forced({ text: pairedPlain }, 'gold')],
    ['IDLE-RED', 'a proof the last nightly went red on, or was cut off before, keeps its job', () => named(nightlyRed) === '|look|night|' && named(cut) === '|look|night|'],
    ['IDLE-RED', 'forced: its job skipped is red', () => forced(nightlyRed, 'gold') && forced(cut, 'gold')],
    ['IDLE-BLIND', 'no nightly, or one that cannot be read, skips nothing', () => named({ sweeps: [] }) === '' && named({ down: true }) === ''],
    ['IDLE-BLIND', 'a plan with no nightly names no job by itself', () => !!I.whyBlind({ night: true, lost: [], nightly: null })],
    ['IDLE-BLIND', 'a diff that cannot be read skips nothing', () => named({ blind: true }) === ''],
    ['IDLE-BLIND', 'a push that lost a command skips nothing', () => named({ was: lostWas }) === ''],
    ['IDLE-BLIND', 'main\'s commit that cannot be read skips nothing', () => named({ main: '' }) === ''],
    ['IDLE-BLIND', 'forced: a skip in any of these is red', () => [{ sweeps: [] }, { down: true }, { blind: true }, { was: lostWas }].every((w) => forced(w, 'look'))],
    ['IDLE-SWEEP', 'the nightly, a sweep by hand and an older rule skip nothing', () => [{ GITHUB_EVENT_NAME: 'schedule' }, { GITHUB_EVENT_NAME: 'workflow_dispatch', GITHUB_REF_NAME: 'main' },
      { GITHUB_EVENT_NAME: 'workflow_dispatch', GITHUB_REF_NAME: 'lane', HR_MUTANT_GATE_RANGE: 'full' }, { HR_RELEASE_PROOFS: 'nightly-only' }, { GITHUB_ACTIONS: '' }].every((e) => named({}, e) === '')],
    ['IDLE-SWEEP', 'the plan of a sweep, or of an older rule, names no job by itself', () => { const p = { night: true, lost: [], nightly: 1 }; return I.whyBlind(p) === null && !!I.whyBlind({ ...p, full: true }) && !!I.whyBlind({ ...p, night: false }) && /schedule event/.test(M.planOf({ ...ENV, GITHUB_EVENT_NAME: 'schedule' }, 'gold', repo()).why); }],
    ['IDLE-SWEEP', 'forced: a job skipped on the nightly is red', () => forced({}, 'look', { GITHUB_EVENT_NAME: 'schedule' })],
    ['IDLE-NAME', 'an if: with another job\'s name is no if: the gate knows', () => red({ list: '', text: wrong, w: { text: wrong } }) && !named({ text: wrong }).includes('|gold|')],
    ['IDLE-NAME', 'a push runs a job on its own if:, and not one on another\'s', () => { const j = (t) => W.workflowShape(t).jobs.get('gold'); return W.runsOnPush(j(TEXT)) && !W.runsOnPush(j(wrong)); }],
    ['IDLE-FORCE', 'a job on the if: that was skipped and never named is red', () => red({ list: '|look|night|', results: { gold: 'skipped' } })],
    ['IDLE-FORCE', 'a plain job named is red', () => red({ list: '|day|' })],
    ['IDLE-FORCE', 'a plain job named is red though it ran, and though the gate\'s own answer agreed', () => red({ list: '|day|', results: { day: 'success' }, confirm: () => ({ idle: new Map([['day', '']]), busy: new Map() }) })],
    ['IDLE-FORCE', 'a job smoke.yml does not have, named, is red', () => red({ list: '|ghost|' })],
    ['IDLE-FORCE', 'a list the gate has no answer of its own to is red', () => red({ list: ALL3, confirm: null }) && red({ list: ALL3, confirm: () => null })],
    ['IDLE-FORCE', 'a list from a first job that failed is red', () => run({ list: ALL3, proof: { result: 'failure', outputs: { proven: 'false', idle: ALL3, idle_pin: first().pin } } }).problems.some((p) => /did not succeed/.test(p))],
    ['IDLE-LIST', 'a named job that ran, failed or was cancelled is red', () => ['success', 'failure', 'cancelled'].every((r) => red({ list: ALL3, results: { gold: r } }))],
    ['IDLE-LIST', 'a list that cannot be read is red', () => ['gold', '|gold', 'gold|', '||', '|gold|gold|', '|gold look|', '|*|'].every((list) => run({ list }).problems.some((p) => /cannot be read/.test(p)))],
    ['IDLE-LIST', 'a missing or broken pin is red', () => ['', '2026-12-23T08:00:00Z', `yesterday ${MAIN}`, `2026-99-23T08:00:00Z ${MAIN}`].every((pin) => red({ list: ALL3, pin }))],
    ['IDLE-LIST', 'GitHub down at the gate is red, and says to run it again', () => red({ list: ALL3, w: { down: true } }) && run({ list: ALL3, pin: '' }).problems.some((p) => /re-run this job/.test(p))],
    ['IDLE-PIN', 'a nightly that ends red while the run goes on changes neither answer', () => named(late) === ALL3 && green({ list: ALL3, w: late })],
    ['IDLE-PIN', 'main is the pin\'s commit, wherever it moved to', () => { const io = repo({ main: 'e'.repeat(40) }); V.idleAt(ENV, first().pin, TEXT, { io, now: () => T('09:00:00') }); return io.fetched.some((f) => f.includes(`+${MAIN}:refs/remotes/origin/main`)) && !io.fetched.some((f) => f.includes('+refs/heads/main:')); }],
    ['IDLE-PIN', 'a run of the branch that ended after the pin is still going', () => { const rows = [{ status: 'completed', conclusion: 'success', updated_at: '2026-12-23T08:30:00Z' }]; const io = I.pinnedIo({ ...repo(), reader: () => () => ({ workflow_runs: rows }) }, I.readPin(first().pin)); return io.reader({})('/x?branch=release')?.workflow_runs[0].status === 'in_progress'; }],
    ['IDLE-PIN', 'an outage ends: past the limit no read is made', () => { let n = 0; const io = I.pinnedIo({ ...repo(), reader: () => () => { n++; return {}; } }, I.readPin(first().pin), { now: () => 2, until: 1 }); try { io.reader({})('/x'); return false; } catch { return n === 0; } }],
    ['OWN-OWES', 'a release whose base no sweep saw is its own sweep: every job proves everything and none is idle', () => own(unswept) && ['gold', 'look', 'night'].every((j) => plan(unswept, j).full === true) && first(unswept, { HR_OWN_SWEEP: 'true' }).list === '' && M.decide(NIGHT, plan(unswept, 'night')).run !== false],
    ['OWN-OWES', 'no sweep on record is the same', () => own({ sweeps: [] }) && plan({ sweeps: [] }).full === true],
    ['OWN-OWES', 'its Nightly gate opens, and its gate is green when every job is', () => step(unswept).ok === true && /this run is the sweep/.test(step(unswept).why) && release({ w: unswept }).ok === true],
    ['OWN-SWEPT', 'a release whose base a sweep saw is measured from its diff, as before', () => !own() && !plan({}).full && release({}).ok === true && /saw its base/.test(step({}).why)],
    ['OWN-WHO', 'only a push to a release branch is its own sweep: next stays blocked, and a dispatch, a lane and main are none', () => !own(unswept, { GITHUB_REF_NAME: 'next' }) && step(unswept, { GITHUB_REF_NAME: 'next' }).ok === false
      && [REHEARSE, { GITHUB_REF_NAME: 'main' }, { GITHUB_REF_NAME: 'lane/release/x' }, { GITHUB_EVENT_NAME: 'schedule' }, { GITHUB_EVENT_NAME: 'workflow_dispatch' }, { HR_RELEASE_PROOFS: 'nightly-only' }].every((e) => !own(unswept, e))],
    ['OWN-GREEN', 'one job failed, cancelled or skipped is red, the sweep-only job too', () => ['day', 'gold', 'night', 'load'].every((j) => ['failure', 'cancelled', 'skipped'].every((r) => release({ w: unswept, results: { [j]: r } }).ok === false))],
    ['OWN-TOLD', 'a first job that did not say so is red, though every job ended green', () => release({ w: unswept, sweep: false }).problems.some((p) => /had to be its own full sweep/.test(p))],
    ['OWN-TOLD', 'a sweep that names idle jobs, or on another event, is red', () => release({ w: unswept, list: '|look|', results: { look: 'skipped' } }).ok === false && ['schedule', 'workflow_dispatch', 'pull_request'].every((x) => release({ w: unswept, sweep: true, env: { GITHUB_EVENT_NAME: x } }).ok === false)],
    ['OWN-BLIND', 'GitHub down: every job proves everything, the Nightly gate is shut and the gate is red', () => plan({ down: true }).full === true && !own({ down: true }) && step({ down: true }).ok === false && release({ w: { down: true } }).problems.some((p) => /could not work out/.test(p))],
    ['OWN-BLIND', 'an answer about another run, or this run on another commit, is no answer', () => [{ id: 10 }, { head_sha: BASE }, { created_at: undefined }].every((o) => { const w = { ...unswept, me: { ...RUN, ...o } }; return plan(w).full === true && !own(w) && release({ w }).ok === false && step(w).ok === false; })],
    ['OWN-PIN', 'a sweep that ends while the release runs changes no job\'s answer', () => own(lateSweep) && plan(lateSweep).full === true && release({ w: lateSweep }).ok === true],
    ['OWN-TOLD', 'an answer the gate does not share is red, whichever way it is wrong', () => release({ w: {}, later: unswept }).ok === false && release({ w: unswept, later: {} }).problems.some((p) => /does not confirm it/.test(p))],
    ['OWN-TOLD', 'each job goes by the answer it was handed, asks GitHub nothing for it, and proves everything on none', () => { const quiet = { ...repo(), reader: () => () => { throw new Error('asked'); } }; const p = (v) => M.planOf({ ...ENV, HR_OWN_SWEEP: v }, 'gold', quiet).full === true;
      return p('true') && p('') && p(undefined) && p('no') && !p('false') && !M.planOf({ ...ENV, HR_OWN_SWEEP: 'true', GITHUB_REF_NAME: 'next' }, 'gold', repo()).full; }],
    ['OWN-PIN', 'a release below this one that ships half way moves nothing: main is its commit when the run was made', () => {
      const low = 'e'.repeat(40); const w = { bases: { [low]: low }, main: low, start: SWEPT, pushes: [PUSHED(low, '2026-12-23T08:20:00Z'), PUSHED(MAIN, '2026-12-23T01:30:00Z'), PUSHED(SWEPT, '2026-12-22T01:30:00Z')], unseen: [] };
      const io = repo(w); const o = M.ownSweep(ENV, { io }); return o.base === BASE && !o.owed && io.main() === SWEPT && release({ w: {}, later: w }).ok === true && step(w).ok === true; }],
    ['OWN-PIN', 'no push to main from before the run is no answer', () => told({ pushes: [] }) === '' && told({ pushes: [PUSHED(MAIN, '2026-12-23T08:20:00Z')] }) === ''],
    ['OWN-OWING', 'a release that was its own sweep stays so when a sweep of main covers its base later: its red may be one only a full sweep sees', () => ['failure', 'cancelled'].every((c) => own(owing({ conclusion: c })) && plan(owing({ conclusion: c })).full === true) && release({ w: owing(), sweep: false }).ok === false],
    ['OWN-OWING', 'on a second release branch of the same work, and on the same branch rewritten, too', () => own(owing({ head_branch: 'release/v9.9.7' })) && own({ ...owing(), off: [OLD] })],
    ['OWN-OWING', 'not for another release\'s work, one main holds, a lane\'s run, a dispatch or a fork', () => !own({ ...owing({ head_branch: 'release/v9.9.7' }), off: [OLD] }) && !own({ ...owing(), apart: [] })
      && [{ head_branch: 'lane/x' }, { event: 'workflow_dispatch' }, { head_repository: { full_name: 'other/game' } }].every((o) => !own(owing(o)))],
    ['OWN-OWING', 'nor when a sweep had covered the base before its first push, or a full sweep of the release has gone green since', () => !own(owing({ created_at: '2026-12-23T05:30:00Z' })) && !own({ ...owing(), ...since() })],
    ['OWN-OTHER', 'another release\'s green sweep, which covers the base and never saw this one\'s red push, settles nothing', () => own({ ...owing(), ...since({ head_branch: 'release/v9.9.8' }), lacks: [OLD] }) && own({ ...owing(), ...since({ head_sha: BASE, head_branch: 'release/v9.9.8' }), lacks: [OLD] })
      && release({ w: { ...owing(), ...since({ head_sha: BASE }), lacks: [OLD] }, sweep: false }).ok === false],
    ['OWN-OTHER', 'one that holds the red push does, on any release branch; so does one that ended before this work was first pushed', () => !own({ ...owing(), ...since({ head_branch: 'release/v9.9.7' }) })
      && !own({ ...owing(), ...since({ head_sha: BASE, created_at: '2026-12-23T01:00:00Z', updated_at: '2026-12-23T03:00:00Z' }), lacks: [OLD] })],
    ['OWN-OTHER', 'one made before the red push does not, and each red push counts, one still going too', () => own({ ...owing(), ...since({ created_at: '2026-12-23T03:30:00Z' }) })
      && ['failure', null].every((c) => { const w = owing(); const two = { ...w.earlier[0], id: 5, head_sha: NEW, created_at: '2026-12-23T04:30:00Z', conclusion: c, status: c ? 'completed' : 'in_progress' }; return own({ ...w, ...since(), apart: [OLD, NEW], earlier: [...w.earlier, two], lacks: [NEW] }); })],
    ['OWN-OTHER', 'a branch rewritten since is settled by a later full sweep on that branch, and by no other', () => { const w = { ...owing(), off: [OLD], lacks: [OLD] }; return !own({ ...w, ...since({ head_branch: 'release/v9.9.9' }) }) && own({ ...w, ...since({ head_branch: 'release/v9.9.8' }) })
      && own({ ...w, off: [], ...since({ head_branch: 'release/v9.9.9' }) }); }],
    ['OWN-SIZE', 'a test with a night size has it on every full sweep and on no other run', () => {
      const f = (o) => M.fullSweep({ ...ENV, ...o });
      return f({ GITHUB_EVENT_NAME: 'schedule', GITHUB_REF_NAME: 'main' }) && f({ GITHUB_EVENT_NAME: 'workflow_dispatch', GITHUB_REF_NAME: 'main' }) && f({ HR_OWN_SWEEP: 'true' }) && f({ HR_OWN_SWEEP: '' })
        && !f({}) && !f(REHEARSE) && !f({ GITHUB_REF_NAME: 'main', HR_OWN_SWEEP: 'true' }) && !f({ GITHUB_EVENT_NAME: 'pull_request' }) && !f({ GITHUB_ACTIONS: '', GITHUB_EVENT_NAME: 'schedule' }); }],
    ['OWN-SIZE', 'no test asks for the nightly by its event\'s name', () => {
      const asks = (t) => /GITHUB_EVENT_NAME\s*[=!]==?|[=!]==?\s*(?:process\.)?env\.GITHUB_EVENT_NAME|env\[['"]GITHUB_EVENT_NAME/.test(t);
      const bad = readdirSync(join(ROOT, 'tests')).filter((f) => f.endsWith('.mjs') && f !== 'idle-jobs.mjs' && asks(readFileSync(join(ROOT, 'tests', f), 'utf8')));
      if (bad.length) throw new Error(`${bad.join(', ')}: ask tools/mutant-gate.mjs fullSweep`);
      return asks("const N = process.env.GITHUB_EVENT_NAME === 'schedule';") && asks("if ('schedule' === env.GITHUB_EVENT_NAME)") && !asks("{ GITHUB_EVENT_NAME: 'schedule' }")
        && ['settle-properties', 'balance-guard'].every((f) => /\|\| fullSweep\(\)/.test(readFileSync(join(ROOT, 'tests', `${f}.mjs`), 'utf8'))); }],
    ['OWN-NEXT', 'a release that was a full sweep covers the next one built on it', () => !own(on()) && !plan(on()).full && step(on()).ok === true && release({ w: on() }).ok === true && step(on(), { GITHUB_REF_NAME: 'next' }).ok === true],
    ['OWN-NEXT', 'one with a job skipped, cancelled or missing its sweep-only job does not', () => [on(ended('load', 'skipped')), on(ended('gold', 'skipped')), on(ended('day', 'cancelled')), on(ok().filter((j) => j.name !== 'load')), on(ok().filter((j) => j.name !== 'day')), on([])].every((w) => own(w) && step(w, { GITHUB_REF_NAME: 'next' }).ok === false)],
    ['OWN-NEXT', 'nor one still going, red, on another branch, file, event or repository, or whose jobs are another run\'s or commit\'s', () => [{ status: 'in_progress' }, { conclusion: 'cancelled' }, { conclusion: 'failure' }, { head_branch: 'lane/x' }, { path: '.github/workflows/other.yml' }, { event: 'workflow_dispatch' }, { head_repository: { full_name: 'other/game' } }].every((o) => own(on(ok(), o)))
      && own(on(ok().map((j) => ({ ...j, run_id: 6 })))) && own(on(ok().map((j) => ({ ...j, head_sha: SWEPT })))) && own(on(ok().map((j) => ({ ...j, status: 'in_progress' }))))],
    ['OWN-NEXT', 'nor one of a commit this base does not stand on', () => { const w = on(ok(), { head_sha: 'f'.repeat(40) }); return own({ ...w, unseen: [SWEPT, 'f'.repeat(40)] }) && !own(w); }],
    ['OWN-SWEPT', 'a sweep of the base that was mostly cut off is no sweep of it', () => own({ sweeps: [{ ...SWEEP(1, '05:00:00', ok().map((j, i) => (i < 6 ? j : { ...j, conclusion: 'cancelled' })), 'cancelled') }] })],
    ['OWN-LOST', 'a release that is its own sweep and lost a command is still blocked', () => { const r = step({ ...unswept, was: lostWas }); return r.ok === false && /no longer runs/.test(r.why); }],
    ['OWN-FILE', 'smoke.yml hands the answer on, and its sweep-only jobs run on it', () => YML.split('\n').filter((l) => l === '      sweep: ${{ steps.look.outputs.sweep }}').length === 1 && [...P.jobIfs(YML)].filter(([j, c]) => P.jobClass(c, j) === 'sweep').length >= 2],
    ['OWN-FILE', 'every job of smoke.yml but the first and the gate is handed the answer, and nothing else sets it', () => {
      const has = (t) => { const parts = t.split(/^ {2}(?=[\w-]+:$)/m); const line = '    env:\n      HR_OWN_SWEEP: ${{ needs.release-proven.outputs.sweep }}\n';
        const miss = [...P.jobIfs(t).keys()].filter((j) => (parts.filter((p) => p.startsWith(`${j}:\n`) && p.includes(line)).length === 1) !== !['release-proven', 'gate'].includes(j));
        return !miss.length && t.split('HR_OWN_SWEEP:').length === t.split(line).length; };
      return has(YML) && !has(YML.replace('    env:\n      HR_OWN_SWEEP: ${{ needs.release-proven.outputs.sweep }}\n', '')) && !has(`${YML}\n          HR_OWN_SWEEP: 'false'\n`); }],
    ['OWN-FILE', 'a line of smoke.yml that asks for the nightly asks for the release\'s own sweep too', () => YML.split('\n').filter((l) => !/^ *#/.test(l) && /event_name [=!]= 'schedule'/.test(l)).every((l) => l.includes("needs.release-proven.outputs.sweep == 'true'"))],
    ['IDLE-FILE', 'every job of smoke.yml with night work alone carries its if:', () => { const plan = { night: true, selected: {}, red: {}, lost: [], nightly: 1 }; const miss = [...P.jobIfs(YML)].filter(([j, c]) => { const r = I.readJob(YML, j); return c !== W.idleIf(j) && r.cmds?.every((x) => !M.decide(x, plan).run); }).map(([j]) => j); if (miss.length) say(`give these jobs their idleIf (tools/lib/workflow-delta.mjs): ${miss.join(', ')}`); return !miss.length; }],
    ['IDLE-FILE', 'this reader can read every job of smoke.yml that may be skipped (from 12-25 to 12-28 it knew none, and none was)', () => { const blind = [...P.jobIfs(YML)].filter(([j, c]) => c === W.idleIf(j)).map(([j]) => [j, I.readJob(YML, j).why]).filter(([, y]) => y && !/never waits|\(defaults:\)/.test(y)); if (blind.length) say(blind.map((b) => b.join(': ')).join('\n')); return !blind.length; }],
    ['IDLE-FILE', 'the gate knows every if: of smoke.yml, and the first job hands its answer on', () => [...P.jobIfs(YML)].every(([j, c]) => P.jobClass(c, j)) && [...P.jobIfs(YML)].some(([j, c]) => P.jobClass(c, j) === 'idle')
      && ['      idle: ${{ steps.look.outputs.idle }}', '      idle_pin: ${{ steps.look.outputs.idle_pin }}'].every((l) => YML.split('\n').filter((x) => x === l).length === 1)],
  ];
}

/* Rules taken out of the sources: [the arm that must go red, what was taken out, file, from, to]. */
const MUTANTS = [
  ['IDLE-FILE', 'the checkout\'s retry keeps every job running', IJ, "  '        env:', \"          GIT_HTTP", "  \"          GIT_HTTP"],
  ['IDLE-SKIP', 'every job runs', IJ, 'else idle.set(job,', 'else busy.set(job,'],
  ['IDLE-SKIP', 'a rehearsal waits for a nightly', IJ, '!plan.rehearsal && ', ''],
  ['IDLE-EDIT', 'the plan is not asked', IJ, '!d || d.run !== false', 'false'],
  ['IDLE-PLAIN', 'a plain command is no command', IJ, 'if (c === unwrapGate(c)) return', 'if (c === unwrapGate(c)) return null; if (false) return'],
  ['IDLE-READ', 'a command with more on its line passes', IJ, 'if (!PLAIN_CMD.test(c)) return', 'if (false) return'],
  ['IDLE-READ', 'a part is a command nobody knows', WD, ' --part \\d+\\/\\d+| ', ' '],
  ['IDLE-READ', 'any flag takes a word', WD, ' --part \\d+\\/\\d+| ', ' --[a-z]+ \\d+\\/\\d+| '],
  ['IDLE-READ', 'a line nobody knows is passed over', IJ, 'if (!m || !Object.hasOwn(keys, key) || !keys[key].test(value)) return { why: `a line this reader does not know (${l.trim()})` };', 'if (!m) continue;'],
  ['IDLE-READ', 'any action is setup', IJ, "if (key === 'uses' && !USES.has(value)) return", 'if (false) return'],
  ['IDLE-READ', 'one reader is enough', IJ, "if (other.join('\\n') !== cmds.join('\\n'))", 'if (false)'],
  ['IDLE-NEEDS', 'a job that waits for another is skipped alone', IJ, 'if (idle.has(a) !== idle.has(b)) {', 'if (idle.has(b) && !idle.has(a)) {'],
  ['IDLE-NEEDS', 'a job another waits for is skipped alone', IJ, 'if (idle.has(a) !== idle.has(b)) {', 'if (idle.has(a) && !idle.has(b)) {'],
  ['IDLE-RED', 'the nightly\'s reds are not read', GT, 'Object.assign(plan, { red: redRuns(n, flatSteps(parseWorkflow(text())), n.id), nightly: n.id })', 'Object.assign(plan, { nightly: n.id })'],
  ['IDLE-BLIND', 'an unread nightly is a good one', IJ, 'if (!plan.rehearsal && !plan.nightly) return', 'if (false) return'],
  ['IDLE-BLIND', 'an unread diff is an empty one', IJ, 'if (plan.all) return', 'if (false) return'],
  ['IDLE-BLIND', 'a lost command is not looked at', IJ, 'if (!Array.isArray(plan.lost) || plan.lost.length) return', 'if (false) return'],
  ['IDLE-SWEEP', 'a sweep is a push', IJ, 'if (plan.full) return', 'if (false) return'],
  ['IDLE-SWEEP', 'any rule will do', IJ, "if (!plan.night) return", 'if (false) return'],
  ['IDLE-NAME', 'any job\'s name will do for the gate', RP, "ifText === idleIf(name) ? 'idle' :", "/outputs\\.idle/.test(ifText) ? 'idle' :"],
  ['IDLE-NAME', 'any job\'s name will do for a push', WD, 'job.if === idleIf(job.id)', "/outputs\\.idle/.test(job.if)"],
  ['IDLE-EDIT', 'the gate takes the first job\'s word (an edited test)', RP, 'provenAnyEvent: false, confirmIdle: true', 'provenAnyEvent: false, confirmIdle: false'],
  ['IDLE-PLAIN', 'the gate takes the first job\'s word (a plain test)', RP, 'provenAnyEvent: false, confirmIdle: true', 'provenAnyEvent: false, confirmIdle: false'],
  ['IDLE-RED', 'the gate takes the first job\'s word (a red nightly)', RP, 'provenAnyEvent: false, confirmIdle: true', 'provenAnyEvent: false, confirmIdle: false'],
  ['IDLE-BLIND', 'the gate takes the first job\'s word (no answer)', RP, 'provenAnyEvent: false, confirmIdle: true', 'provenAnyEvent: false, confirmIdle: false'],
  ['IDLE-SWEEP', 'the gate takes the first job\'s word (the nightly)', RP, 'provenAnyEvent: false, confirmIdle: true', 'provenAnyEvent: false, confirmIdle: false'],
  ['IDLE-FORCE', 'the gate passes what it does not confirm', RP, 'for (const j of idle) if (!now?.idle?.has(j))', 'for (const j of []) if (!now?.idle?.has(j))'],
  ['IDLE-FORCE', 'a job on the if: may always be skipped', RP, "if (cls === 'idle') return proven || idle ?", "if (cls === 'idle') return true ?"],
  ['IDLE-FORCE', 'any job may be named', RP, "if (K.jobClass(ifs.get(j), j) !== 'idle') problems.push(", "if (false) problems.push("],
  ['IDLE-FORCE', 'a first job that failed may name jobs', RP, "if (idle.size && needs[PROOF_JOB]?.result !== 'success') problems.push(", 'if (false) problems.push('],
  ['IDLE-LIST', 'a named job may end as it likes', RP, "if (cls === 'idle') return proven || idle ? ['skipped']", "if (cls === 'idle') return proven || idle ? ['skipped', 'success']"],
  ['IDLE-LIST', 'a list that cannot be read is an empty one', RP, 'if (!named) problems.push(', 'if (false) problems.push('],
  ['IDLE-LIST', 'a job named twice is named once', RP, 'm && new Set(names).size === names.length ?', 'm ?'],
  ['IDLE-LIST', 'any pin will do', IJ, 'if (!m || !Number.isFinite(Date.parse(m[1]))) throw new Error(', 'if (!m) return { at: Date.now(), main: null }; if (false) throw new Error('],
  ['IDLE-PIN', 'the gate reads GitHub as it stands now', IJ, "w.status !== 'completed' || Date.parse(w.updated_at) <= at ?", 'true ?'],
  ['IDLE-PIN', 'the gate reads main as it stands now', IJ, 'io.ok(args.map(mainIs))', 'io.ok(args)'],
  ['IDLE-PIN', 'an outage has no end', IJ, 'if (now() > until) throw', 'if (false) throw'],
  ['IDLE-SKIP', 'the first job names nobody', RV, 'list: idle.size ? ', 'list: false ? '],
  ['IDLE-SWEEP', 'the first job looks on a sweep too, by the plan of a push', GT, 'return mode.full ? mode : {', 'return {'],
  ['OWN-OWES', 'the plan does not listen', GT, 'if (told) return told;', ''],
  ['OWN-OWES', 'the Nightly gate does not ask', GT, 'if (!o.history && releasePush(env, mode)) {', 'if (false) {'],
  ['OWN-SWEPT', 'a sweep of the base is not looked at', GT, '  if (n) return', '  if (false) return'],
  ['OWN-SWEPT', 'a sweep nobody judged will do', GT, 'readNightly(asOf(ask, first), sweepJudged, (r)', 'readNightly(asOf(ask, first), null, (r)'],
  ['OWN-WHO', 'next is a release', GT, "env.GITHUB_EVENT_NAME === 'push' && /^release\\//.test(env.GITHUB_REF_NAME || '');", "env.GITHUB_EVENT_NAME === 'push';"],
  ['OWN-WHO', 'a dispatch is a push', GT, "=== 'protected' && env.GITHUB_EVENT_NAME === 'push' &&", "=== 'protected' &&"],
  ['OWN-GREEN', 'a sweep-only job may be skipped on it', RP, "|| sweep) ? ['success']", "|| sweep) ? ['success', 'skipped']"],
  ['OWN-TOLD', 'the gate takes the first job\'s word', RP, 'confirmSweep: true', 'confirmSweep: false'],
  ['OWN-TOLD', 'a sweep on any event will do', RP, "if (sweep && (event !== 'push' || proven || idle.size))", 'if (false)'],
  ['OWN-BLIND', 'an answer nobody has is no', RV, "return { sweep: '', line: `whether", "return { sweep: 'false', line: `whether"],
  ['OWN-TOLD', 'no answer handed is no', GT, "|| env.HR_OWN_SWEEP === 'false') return null;", "|| env.HR_OWN_SWEEP !== 'true') return null;"],
  ['OWN-TOLD', 'the gate looks one way only', RP, 'if (o.owed !== sweep) problems', 'if (o.owed && !sweep) problems'],
  ['OWN-PIN', 'main is where it is now', GT, 'releaseBase(env, then, asOf(ask, at))', 'releaseBase(env, io, asOf(ask, at))'],
  ['OWN-PIN', 'main\'s newest push is its commit, whenever', GT, '.filter((r) => Date.parse(r.created_at) <= at)', ''],
  ['OWN-PIN', 'the checkout\'s main stays pinned', GT, "if (was) io.ok(['update-ref'", "if (false) io.ok(['update-ref'"],
  ['OWN-OWING', 'an earlier push is forgotten', GT, 'const { first, settles } = firstPush(env, then, ask, base, at);', 'const first = at; const settles = () => true;'],
  ['OWN-OWING', 'only this branch is looked at', GT, 'ours.has(r.head_sha) || (r', '(r'],
  ['OWN-OWING', 'only what HEAD stands on is looked at', GT, 'r.head_branch === env.GITHUB_REF_NAME && !shipped', 'false && !shipped'],
  ['OWN-OWING', 'a push main holds counts', GT, ' && !shipped(r.head_sha))', ')'],
  ['OWN-OWING', 'any run counts', GT, 'RELEASE_RULES.every(([, ok]) => ok(r, { own: env.GITHUB_RUN_ID, repo: env.GITHUB_REPOSITORY })) && ', ''],
  ['OWN-OWING', 'a green full sweep settles nothing', GT, 'releaseSweep(env, then, asOf(ask, at), base,', 'releaseSweep(env, then, asOf(ask, first), base,'],
  ['OWN-OTHER', 'any release\'s sweep settles it', GT, 'asOf(ask, at), base, settles)', 'asOf(ask, at), base)'],
  ['OWN-OTHER', 'one from before this work does not count', GT, 'Date.parse(r.updated_at) <= first || open', 'open'],
  ['OWN-OTHER', 'one from before the red counts', GT, 'Date.parse(r.created_at) >= Date.parse(p.created_at)\n    && (', '('],
  ['OWN-OTHER', 'one red push is enough', GT, 'open.every((p)', 'open.some((p)'],
  ['OWN-OTHER', 'a push still going is a green one', GT, "!(r.status === 'completed' && r.conclusion === 'success' && Date.parse(r.updated_at) <= at)", "r.status === 'completed' && r.conclusion !== 'success'"],
  ['OWN-OTHER', 'the branch is enough, whatever HEAD stands on', GT, '!ours.has(p.head_sha) && r.head_branch === p.head_branch', 'r.head_branch === p.head_branch'],
  ['OWN-OTHER', 'a rewritten branch is never settled', GT, ' || (!ours.has(p.head_sha) && r.head_branch === p.head_branch)', ''],
  ['OWN-SIZE', 'a release\'s own sweep has the day\'s size', GT, 'return mode.full || handed(env, mode) !== null;', 'return mode.full;'],
  ['OWN-SIZE', 'only the nightly has the night\'s size', GT, 'return mode.full || handed(env, mode) !== null;', "return env.GITHUB_EVENT_NAME === 'schedule' || handed(env, mode) !== null;"],
  ['OWN-BLIND', 'the gate passes what it cannot work out', RP, 'problems.push(`the gate could not work out whether', 'void (`the gate could not work out whether'],
  ['OWN-BLIND', 'any run is this run', GT, '|| me.head_sha !== env.GITHUB_SHA ||', '||'],
  ['OWN-PIN', 'sweeps are read as they stand now', HI, "r.workflow_runs.filter((w) => w.status !== 'completed' || Date.parse(w.updated_at) <= at)", 'r.workflow_runs'],
  ['OWN-NEXT', 'no release is a sweep', HI, "return { id: r.id, sha: r.head_sha, branch: r.head_branch };\n  }", 'return null;\n  }'],
  ['OWN-NEXT', 'a green release is a sweep', HI, "&& full(runJobs(get, r.id, (jobs) => jobs.some((j) => j.conclusion !== 'success')), sweepJobs, r, jobsAt(r.head_sha))", ''],
  ['OWN-NEXT', 'its sweep-only jobs are not looked for', HI, '&& [...sweepJobs, ...all].every((name) => jobs.some((j) => j.name === name))', ''],
  ['OWN-NEXT', 'a job of the file that is not listed is not missed', HI, '[...sweepJobs, ...all].every', '[...sweepJobs].every'],
  ['OWN-NEXT', 'a skipped job is a green one', HI, "j.status === 'completed' && j.conclusion === 'success' && j.run_id", "j.status === 'completed' && j.conclusion !== 'failure' && j.run_id"],
  ['OWN-NEXT', 'another run\'s jobs will do', HI, "'success' && j.run_id === run.id && j", "'success' && j"],
  ['OWN-NEXT', 'another commit\'s jobs will do', HI, 'j.run_id === run.id && j.head_sha === run.head_sha)\n', 'j.run_id === run.id)\n'],
  ['OWN-NEXT', 'any green run will do', HI, '.filter((r) => rules.every(([, ok]) => ok(r, { own, repo })) && only(r))', '.filter((r) => only(r))'],
  ['OWN-NEXT', 'its commit is not looked at', HI, 'if (sweepCovers({ base, sweepSha: r.head_sha, isAncestor, filesBetween }) &&', 'if ('],
  ['OWN-LOST', 'its own sweep opens the gate before the steps are counted', GT, '  let lost;\n  try { lost = lostSteps(...(o.texts', '  if (other) return { ok: true, why: other };\n  let lost;\n  try { lost = lostSteps(...(o.texts'],
  ['IDLE-BLIND', 'a job with no plan is idle', IJ, "if (!plan) return 'it has no plan';", "if (!plan || plan.all) return null;"],
];

// ── the run ───────────────────────────────────────────────────────────────
const dirs = []; const log = console.log; let said = [];
const say = (m) => said.push(m);
async function world(edit = (f, t) => t) {
  const dir = mkdtempSync(join(tmpdir(), 'hr-idle-')); dirs.push(dir);
  const { W, GT: M } = await load(ROOT, dir, edit);
  for (const f of [IJ, RP, RV, 'tools/lib/last-look.mjs']) {
    const text = readFileSync(join(ROOT, f), 'utf8').replace(/\r\n/g, '\n'); const now = edit(f, text);
    mkdirSync(dirname(join(dir, f)), { recursive: true });
    if (now === text) copyFileSync(join(ROOT, f), join(dir, f)); else writeFileSync(join(dir, f), now);
  }
  mkdirSync(dirname(join(dir, WF)), { recursive: true }); writeFileSync(join(dir, WF), TEXT);
  const at = (f) => import(pathToFileURL(join(dir, f)).href);
  return arms({ W, M, V: await at(RV), P: await at(RP), I: await at(IJ), parse: (await at('tests/run-ci-local.mjs')).parseWorkflow });
}
const play = (list) => { console.log = () => {}; try { return list.map(([id, label, fn]) => { try { return [id, label, fn() === true, '']; } catch (e) { return [id, label, false, ` (threw: ${String(e.message).split('\n')[0]})`]; } }); } finally { console.log = log; } };

let failed = 0; let missed = 0;
try {
  log('\nJOBS WITH NOTHING TO RUN (tools/lib/idle-jobs.mjs)\n');
  for (const [id, label, good, why] of play(await world())) { log(`  ${good ? 'ok   ' : 'FAIL '} ${id}: ${label}${why}`); if (!good) failed++; }
  for (const m of said) log(`        ${m}`);
  if (!failed) {
    log('');
    for (const [id, label, file, from, to] of MUTANTS) {
      const count = readFileSync(join(ROOT, file), 'utf8').replace(/\r\n/g, '\n').split(from).length - 1;
      if (count !== 1) { log(`  HARNESS: "${label}": its text stands ${count} time(s) in ${file}`); process.exitCode = 2; continue; }
      const list = (await world((f, t) => (f === file ? t.replace(from, () => to) : t))).filter(([x]) => x === id && !(file === GT && x === 'IDLE-FILE'));
      const hit = play(list).filter(([, , good]) => !good);
      if (!hit.length) missed++;
      log(`  ${hit.length ? 'caught ' : 'MISSED '} ${label} (${id}${hit.length ? `: ${hit[0][1]}` : ' held'})`);
    }
  }
} finally { for (const d of dirs) rmSync(d, { recursive: true, force: true }); }
if (failed || missed) { console.error(`\n${failed} red, ${missed} not noticed\n`); process.exitCode = 1; } else if (!process.exitCode) log('\ngreen\n');
