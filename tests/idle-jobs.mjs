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
//   IDLE-FILE    smoke.yml: every job with nothing but night work carries the if:, and the gate knows every if: in the file
//
// Every run also takes rules out of the sources, one at a time, each of which must turn its own arm red. No database, no network.
// Exit: 0 green · 1 a rule is broken, or one taken out went unnoticed · 2 harness.
//
// ci-step: client-guards | Jobs with nothing to run - a skip is earned, never assumed
// ci-run: node tests/idle-jobs.mjs
// ═══════════════════════════════════════════════════════════════════════════
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { load } from '../tools/lib/gate-moves.selftest.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const WF = '.github/workflows/smoke.yml';
const YML = readFileSync(join(ROOT, WF), 'utf8').replace(/\r\n/g, '\n');
const IJ = 'tools/lib/idle-jobs.mjs'; const RP = 'tools/lib/release-proof.mjs'; const WD = 'tools/lib/workflow-delta.mjs';
const RV = 'tools/release-proven.mjs'; const GT = 'tools/mutant-gate.mjs';

// ── a small workflow ──────────────────────────────────────────────────────
const GATED = 'node tools/mutant-gate.mjs ';
const SETUP = "      - uses: actions/checkout@v4\n        with:\n          persist-credentials: false\n\n      - uses: actions/setup-node@v4\n        with:\n          node-version: '20'\n\n      - name: Install node modules (no browser)\n        run: npm install --no-audit --no-fund\n\n";
const STEP = (name, ...cmds) => `      - name: ${name}\n        if: \${{ !cancelled() }}\n        run: |\n${cmds.map((c) => `          ${c}\n`).join('')}`;
const PUSH_IF = "${{ !cancelled() && needs.release-proven.outputs.proven != 'true' }}";
const IDLE_IF = (j) => `\${{ !cancelled() && needs.release-proven.outputs.proven != 'true' && !contains(needs.release-proven.outputs.idle, '|${j}|') }}`;
const JOB = (id, cond, ...steps) => `  ${id}:\n    runs-on: ubuntu-latest\n    needs: release-proven\n    if: ${cond}\n    timeout-minutes: 30\n\n    steps:\n${SETUP}${steps.join('\n')}\n`;
const GOLD = `${GATED}node tests/account-gold.mjs --mutate`; const LOOK = `${GATED}node tests/hunt-screen.mjs --mutate --shard=2/13`;
const NIGHT = `${GATED}node tests/mutant-control.mjs`;
const HEAD = 'name: smoke\non:\n  push:\n    branches: [main]\n\nenv:\n  HR_RELEASE_PROOFS: protected-only\n\njobs:\n'
  + "  release-proven:\n    if: ${{ github.event_name != 'pull_request' }}\n    runs-on: ubuntu-latest\n    timeout-minutes: 130\n\n    steps:\n      - name: Look\n        run: node tools/release-proven.mjs\n\n";
const TAIL = "  gate:\n    needs: [release-proven, day, gold, look, night, load]\n    if: ${{ always() }}\n    runs-on: ubuntu-latest\n    timeout-minutes: 5\n\n    steps:\n      - name: Verdict\n        run: node tools/release-proven.mjs --gate\n";
const JOBS = {
  day: JOB('day', PUSH_IF, STEP('Town', 'node tests/town-read.mjs', `${GATED}node tests/town-read.mjs --mutate`)),
  gold: JOB('gold', IDLE_IF('gold'), STEP('Gold proofs', GOLD)),
  look: JOB('look', IDLE_IF('look'), STEP('Look proofs', LOOK)),
  night: JOB('night', IDLE_IF('night'), STEP('Control', NIGHT, `${NIGHT} --mutate`)),
  load: JOB('load', "${{ !cancelled() && (github.event_name == 'schedule' || github.event_name == 'workflow_dispatch') }}", STEP('Load', 'node tests/load.mjs')),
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
function repo({ text = TEXT, was = text, files = ['src/core/a.js'], sweeps = [SWEEP(1, '05:00:00', ok())], down = false, blind = false, main = MAIN } = {}) {
  const fetched = [];
  return {
    fetched,
    git: (a) => {
      const q = a.join(' ');
      if (a[0] === 'ls-remote') return `${main}\trefs/heads/main\n`;
      if (q === 'rev-parse --is-shallow-repository') return 'false\n';
      if (a[0] === 'rev-parse') return `${SHA}\n`;
      if (a[0] === 'merge-base') return `${BASE}\n`;
      if (a[0] === 'show') return a[1].startsWith(BASE) ? was : text;
      throw new Error(`git ${q}`);
    },
    ok: (a) => { if (a[0] === 'fetch') fetched.push(a.join(' ')); return true; },
    diff: () => { if (blind) throw new Error('no such commit'); return { files, regions: null }; },
    reader: () => (path) => {
      if (down) throw new Error('HTTP 502');
      if (path.includes('?branch=main&status=completed')) return { workflow_runs: sweeps.map((s) => s.run) };
      if (path.includes('?branch=')) return { workflow_runs: [] };
      const m = /^\/actions\/runs\/(\d+)\/jobs/.exec(path);
      if (m) { const jobs = sweeps.find((s) => String(s.run.id) === m[1]).jobs; return { total_count: jobs.length, jobs }; }
      if (path.includes('head_sha=')) return { workflow_runs: [] };
      throw new Error(`the small GitHub was asked ${path}`);
    },
  };
}
const ENV = { GITHUB_ACTIONS: 'true', HR_RELEASE_PROOFS: 'protected-only', GITHUB_EVENT_NAME: 'push', GITHUB_REF_NAME: 'release/v9.9.9', GITHUB_REF: 'refs/heads/release/v9.9.9',
  GITHUB_SHA: SHA, GITHUB_RUN_ID: '9', GITHUB_REPOSITORY: 'owner/game' };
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
  return [
    ['IDLE-SKIP', 'the jobs whose proofs wait are named, and no other', () => named() === ALL3],
    ['IDLE-SKIP', 'the gate is green on the run that skipped them', () => green({ list: ALL3 })],
    ['IDLE-SKIP', 'a rehearsal of a lane skips them too', () => named({}, REHEARSE) === ALL3 && green({ list: ALL3, env: REHEARSE })],
    ['IDLE-EDIT', 'an edited protected test keeps its job; an edited look test\'s waits', () => named({ files: ['tests/account-gold.mjs', 'tests/hunt-screen.mjs'] }) === '|look|night|'],
    ['IDLE-EDIT', 'forced: the job of an edited test skipped is red', () => forced(edited, 'gold')],
    ['IDLE-PLAIN', 'a plain test keeps its job', () => named({ text: plain }) === '|look|night|' && named({ text: behind }) === '|look|night|'],
    ['IDLE-PLAIN', 'forced: a job with a plain test skipped is red', () => forced({ text: plain }, 'gold') && forced({ text: behind }, 'gold')],
    ['IDLE-PLAIN', 'the first reader stops at a plain test by itself', () => /never waits/.test(I.readJob(plain, 'gold').why)],
    ...odd.flatMap(([what, [from, to]]) => { const w = { text: plus('gold', from, to) }; return [
      ['IDLE-READ', `${what} keeps the job`, () => !named(w).includes('|gold|')],
      ['IDLE-READ', `forced: ${what}, skipped, is red`, () => forced(w, 'gold')]]; }),
    ['IDLE-READ', 'two readers that find other commands keep the job', () => {
      const r = I.idleJobs({ text: TEXT, jobs: parse(plain), planOf: (j) => M.planOf(ENV, j, I.pinnedIo(repo(), I.readPin(first().pin))), decide: M.decide });
      return !r.idle.has('gold') && r.idle.has('look'); }],
    ['IDLE-NEEDS', 'two jobs that work together wait together', () => named({ text: paired }) === ALL3 && green({ list: ALL3, w: { text: paired } })],
    ['IDLE-NEEDS', 'a job runs when the job it waits for runs', () => named({ ...edited, text: paired }) === '|look|' && forced({ ...edited, text: paired }, 'night')],
    ['IDLE-NEEDS', 'a job runs when the job that waits for it runs', () => named({ text: pairedPlain }) === '|look|' && forced({ text: pairedPlain }, 'gold')],
    ['IDLE-RED', 'a proof the last nightly went red on, or was cut off before, keeps its job', () => named(nightlyRed) === '|look|night|' && named(cut) === '|look|night|'],
    ['IDLE-RED', 'forced: its job skipped is red', () => forced(nightlyRed, 'gold') && forced(cut, 'gold')],
    ['IDLE-BLIND', 'no nightly, or one that cannot be read, skips nothing', () => named({ sweeps: [] }) === '' && named({ down: true }) === ''],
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
    ['IDLE-FILE', 'every job of smoke.yml with night work alone carries its if:', () => { const plan = { night: true, selected: {}, red: {}, lost: [], nightly: 1 }; const miss = [...P.jobIfs(YML)].filter(([j, c]) => { const r = I.readJob(YML, j); return c !== W.idleIf(j) && r.cmds?.every((x) => !M.decide(x, plan).run); }).map(([j]) => j); if (miss.length) say(`give these jobs their idleIf (tools/lib/workflow-delta.mjs): ${miss.join(', ')}`); return !miss.length; }],
    ['IDLE-FILE', 'the gate knows every if: of smoke.yml, and the first job hands its answer on', () => [...P.jobIfs(YML)].every(([j, c]) => P.jobClass(c, j)) && [...P.jobIfs(YML)].some(([j, c]) => P.jobClass(c, j) === 'idle')
      && ['      idle: ${{ steps.look.outputs.idle }}', '      idle_pin: ${{ steps.look.outputs.idle_pin }}'].every((l) => YML.split('\n').filter((x) => x === l).length === 1)],
  ];
}

/* Rules taken out of the sources: [the arm that must go red, what was taken out, file, from, to]. */
const MUTANTS = [
  ['IDLE-SKIP', 'every job runs', IJ, 'else idle.set(job,', 'else busy.set(job,'],
  ['IDLE-SKIP', 'a rehearsal waits for a nightly', IJ, '!plan.rehearsal && ', ''],
  ['IDLE-EDIT', 'the plan is not asked', IJ, '!d || d.run !== false', 'false'],
  ['IDLE-PLAIN', 'a plain command is no command', IJ, 'if (c === unwrapGate(c)) return', 'if (c === unwrapGate(c)) return null; if (false) return'],
  ['IDLE-READ', 'a command with more on its line passes', IJ, 'if (!PLAIN_CMD.test(c)) return', 'if (false) return'],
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
  ['IDLE-BLIND', 'a job with no plan is idle', IJ, "if (!plan) return 'it has no plan';", "if (!plan || plan.all) return null;"],
];

// ── the run ───────────────────────────────────────────────────────────────
const dirs = []; const log = console.log; let said = [];
const say = (m) => said.push(m);
async function world(edit = (f, t) => t) {
  const dir = mkdtempSync(join(tmpdir(), 'hr-idle-')); dirs.push(dir);
  const { W, GT: M } = await load(ROOT, dir, edit);
  for (const f of [IJ, RP, RV]) {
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
