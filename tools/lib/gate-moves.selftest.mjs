// ════════════════════════════════════════════════════════════════════════
// tools/lib/gate-moves.selftest.mjs — STEPS MOVED, PROVED RULE BY RULE (tools/mutant-gate.mjs --selftest loads it).
//
// ARMS say what the gate answers for one input; every one must hold on the real code. MUTANTS take one rule out of the SOURCE
// (tools/lib/workflow-delta.mjs, tools/mutant-gate.mjs, tools/lib/ci-history.mjs, tests/mutant-control.mjs) and name the arm that has
// to go red for it. A mutant is never an input changed on both sides: until 2026-11-28 most were, and 47 of 76 rules could be taken
// out of the source with every arm still green. A mutated file that does not load, or an arm that throws, is the harness's failure and
// never a catch. Every mutant is played on copies of the gate's files in a temp folder; the tree is never written.
//
// The arms that plan a push read an in-memory repository and an in-memory GitHub (world()), handed to planFor as its `io` and `stand`
// arguments: no environment variable can do that, so no push can.
// mutant-anchors: none — every mutant is a temp copy of the gate's own files
// ════════════════════════════════════════════════════════════════════════
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const D = 'tools/lib/workflow-delta.mjs'; const G = 'tools/mutant-gate.mjs'; const H = 'tools/lib/ci-history.mjs'; const C = 'tests/mutant-control.mjs';
const WF = '.github/workflows/smoke.yml';

// ── the fixture ─────────────────────────────────────────────────────────────
const gated = (g, flag = '--mutate') => `node tools/mutant-gate.mjs node tests/${g}.mjs ${flag}`;
const OK = '${{ !cancelled() }}';
const STEP = (name, cmds, { cond = OK, pre = '', post = '', run = '|' } = {}) => `      # tests/${name}.mjs\n      - name: ${name}\n${cond ? `        if: ${cond}\n` : ''}${pre}        run: ${run}\n${cmds.map((c) => `          ${c}`).join('\n')}\n${post}`;
const ONE = (name, cmd, post = '') => `      - name: ${name}\n        run: ${cmd}\n${post}`;
const probe = (g, flag) => STEP(`Probe ${g.toUpperCase()}`, [`node tests/${g}.mjs`, gated(g, flag)]);
const SETUP = '      - uses: actions/checkout@v4\n\n      - uses: actions/setup-node@v4\n        with:\n          node-version: \'20\'\n\n      - name: Install\n        run: npm install\n\n'
  + '      - name: Heredoc\n        run: |\n          cat <<E\n            inner\n\n            # not a comment\n          E\n          echo \\\n            more\n\n';
const JOB = (id, steps, { head = '', setup = SETUP } = {}) => `  ${id}:\n    runs-on: ubuntu-latest\n${head}    timeout-minutes: 30\n\n    steps:\n${setup}${steps.join('\n')}`;
const PUSH = "    needs: release-proven\n    if: ${{ !cancelled() && needs.release-proven.outputs.proven != 'true' }}\n";
const NIGHT = "    needs: release-proven\n    if: ${{ !cancelled() && (github.event_name == 'schedule' || github.event_name == 'workflow_dispatch') }}\n";
const GATE = STEP('Nightly gate', ['node tools/mutant-gate.mjs --nightly-gate']);
const HEAD = '# the gate\'s fixture\nname: smoke\non:\n  push:\n    branches: [main, \'release/**\', next]\n  workflow_dispatch:\n\npermissions:\n  contents: read\n\nenv:\n  HR_RELEASE_PROOFS: nightly-only\n  HR_NOTE: |\n    # one\n\n    two\n\njobs:\n\n';
const WFT = (jobs, head = HEAD) => `${head}${jobs.join('\n')}`;
const [A, B, CC, DD, EE, N] = ['a', 'b', 'c', 'd', 'e', 'n'].map((g) => probe(g));
const x = (...s) => JOB('x', s, { head: PUSH }); const y = (...s) => JOB('y', s); const z = (...s) => JOB('z', s.length ? s : [GATE]); const night = (...s) => JOB('night', s, { head: NIGHT });
const BASE = WFT([x(A, B), y(CC, DD), z(), night()]);
const MOVE = WFT([x(A, B, CC), y(DD), z(), night()]);
const rep = (t, from, to) => { const r = t.replace(from, typeof to === 'function' ? to : () => to); if (r === t) throw new Error(`the fixture has no ${from}`); return r; };
/* one edit beside the move, so the answer can only come from the edit */
const also = (from, to) => rep(MOVE, from, to);

// ── an in-memory repository and GitHub ──────────────────────────────────────
class Repo {
  constructor() { this.c = new Map(); this.main = null; this.head = null; this.n = 0; this.gone = new Set(); this.fetched = []; this.shallow = false; }
  commit(parent, over) {
    const files = { ...(parent ? this.c.get(parent).files : {}) };
    for (const [k, v] of Object.entries(over)) { if (v === null) delete files[k]; else files[k] = v; }
    const sha = createHash('sha1').update(`${++this.n}`).digest('hex'); this.c.set(sha, { parent, files }); return sha;
  }
  anc(a, b) { for (let s = b; s; s = this.c.get(s).parent) if (s === a) return true; return false; }
  rev(r) {
    const s = r.replace(/\^\{commit\}$/, '');
    if (s === 'HEAD') return this.head; if (s === 'HEAD^') return this.c.get(this.head).parent; if (s === 'origin/main') return this.main;
    if (this.c.has(s) && !this.gone.has(s)) return s; throw new Error(`bad revision ${r}`);
  }
  paths(a, b) { const [p, q] = [this.c.get(this.rev(a)).files, this.c.get(this.rev(b)).files]; return [...new Set([...Object.keys(p), ...Object.keys(q)])].filter((k) => p[k] !== q[k]).sort(); }
  io() {
    return {
      git: (a) => {
        if (a[0] === 'rev-parse') return a[1] === '--is-shallow-repository' ? `${this.shallow}\n` : `${this.rev(a[a.length - 1])}\n`;
        if (a[0] === 'merge-base') { for (let s = this.rev(a[2]); s; s = this.c.get(s).parent) if (this.anc(s, this.rev(a[1]))) return `${s}\n`; throw new Error('no merge base'); }
        if (a[0] === 'show') { const i = a[1].indexOf(':'); const f = this.c.get(this.rev(a[1].slice(0, i))).files[a[1].slice(i + 1)]; if (f === undefined) throw new Error(`no ${a[1]}`); return f; }
        if (a[0] === 'diff') return this.paths(a[a.length - 2], a[a.length - 1]).map((p) => `${p}\0`).join('');
        throw new Error(`git ${a.join(' ')}`);
      },
      ok: (a) => {
        if (a[0] === 'fetch') { this.fetched.push(a); for (const r of a) { const m = /^\+([0-9a-f]{40}):/.exec(r); if (m && this.c.has(m[1])) this.gone.delete(m[1]); } return !a.some((r) => { const m = /^\+([0-9a-f]{40}):/.exec(r); return m && !this.c.has(m[1]); }); }
        if (a[0] === 'config') return true;
        if (a[0] === 'cat-file') { const s = a[2].replace(/\^\{commit\}$/, ''); return this.c.has(s) && !this.gone.has(s); }
        if (a[0] === 'merge-base') { try { return this.anc(this.rev(a[2]), this.rev(a[3])); } catch { return false; } }
        throw new Error(`git ${a.join(' ')}`);
      },
      /* as committedDiff answers: a file whose only change is its ?v= is no file of the diff */
      diff: (range) => { const [a, b] = range.split('..'); const at = (r, p) => (this.c.get(this.rev(r)).files[p] ?? '').replace(/\?v=[\d.]+/g, '?v='); return { files: this.paths(a, b).filter((p) => at(a, p) !== at(b, p)), regions: null }; },
      reader: () => () => { throw new Error('no GitHub in a selftest'); },
      select: (changed) => new Map(changed.filter((f) => /^tests\/\w+\.mjs$/.test(f)).map((f) => [f, 'changed'])),
    };
  }
}
const REPO = 'selftest/hearthrise'; const REF = 'release/v9.9.9';
/* GitHub's rows for these runs, newest first as it lists them; `over` breaks one row or one job's row */
const github = (runs, { ref = REF, row = {}, jobRow = {}, jobs: jobsOver, list } = {}) => (path) => {
  const m = /\/runs\/(\d+)\/jobs/.exec(path);
  if (m) {
    const r = runs.find((q) => String(q.id) === m[1]);
    return jobsOver ? jobsOver(r) : { jobs: Object.entries(r.jobs || {}).map(([name, conclusion]) => ({ name, status: 'completed', conclusion, run_id: r.id, head_sha: r.sha, ...jobRow })) };
  }
  if (list) return list;
  return { workflow_runs: runs.map((r) => ({ id: r.id, head_sha: r.sha, head_branch: ref, path: WF, event: r.event || 'push', status: r.status || 'completed', conclusion: r.conclusion === undefined ? (r.status ? null : 'failure') : r.conclusion,
    created_at: new Date(Date.UTC(2026, 10, 1) + r.id * 60000).toISOString(), repository: { full_name: REPO }, head_repository: { full_name: REPO }, ...row, ...(r.row || {}) })) };
};

/** The arms, against one set of the gate's modules. [id, label, () => true|false]. */
export function arms(M, { root, tmp }) {
  const { W, GT, HI, CT } = M;
  const out = [];
  const arm = (id, label, fn) => out.push([id, label, fn]);
  const d = (head, job = 'x', base = BASE) => W.workflowDelta(base, head, job);
  const JOBS = ['x', 'y', 'z'];
  const back = (head, base = BASE) => head !== base && JOBS.every((j) => d(head, j, base).full);
  const only = (r, names) => !r.full && r.steps.map((s) => s.step).join('|') === names.join('|');
  const same = (head, base) => head !== base && JOBS.every((j) => only(d(head, j, base), []));
  const withX = (...s) => WFT([x(A, B, CC, ...s), y(DD), z(), night()]);

  // ── the steps ─────────────────────────────────────────────────────────────
  arm('SM-1', 'a step moved from job y to job x: x re-proves that step alone', () => { const r = d(MOVE); return only(r, ['Probe C']) && r.steps[0].why === 'moved here from job y' && r.steps[0].proofs.join() === gated('c'); });
  arm('SM-2', 'the job it left, and a job it never touched, re-prove nothing', () => only(d(MOVE, 'y'), []) && only(d(MOVE, 'z'), []));
  arm('SM-3', 'a step whose run: commands changed is re-proved', () => { const r = d(WFT([x(probe('a', '--mutate --shard=1/2'), B), y(CC, DD), z(), night()])); return only(r, ['Probe A']) && /^changed/.test(r.steps[0].why); });
  arm('SM-4', 'a new step is re-proved', () => { const r = d(WFT([x(A, B, EE), y(CC, DD), z(), night()])); return only(r, ['Probe E']) && /^is new/.test(r.steps[0].why); });
  arm('SM-5', 'comment and blank lines are no change', () => same(rep(rep(BASE, '      # tests/Probe B.mjs\n', '      # tests/Probe B.mjs, a note\n\n      # and another\n'), '# the gate\'s fixture', '# the gate\'s fixture, reworded'), BASE));
  arm('SM-5b', 'a blank line more at the end of a script, or between two keys, is no change', () => same(rep(BASE, '            more\n\n', '            more\n\n\n\n'), BASE) && same(rep(BASE, 'contents: read\n', 'contents: read\n\n\n'), BASE));
  arm('SM-6', 'a job not in the file is the full sweep', () => d(BASE, 'w').full);
  arm('SM-7', 'a HEAD that cannot be read is the full sweep', () => d('jobs:\n  x:\n   bad\n').full);
  arm('SM-7b', 'a BASE that cannot be read is the full sweep', () => d(BASE, 'x', 'jobs:\n  x:\n   bad\n').full);
  arm('SM-7c', 'a file with no jobs: block is the full sweep, at both ends', () => d('name: x\n', 'x', 'name: x\n').full && /no jobs/.test(d('name: x\n', 'x', 'name: x\n').why));
  arm('SM-10', 'a CRLF checkout is no change, at either end', () => same(BASE.replace(/\n/g, '\r\n'), BASE) && only(d(MOVE, 'x', BASE.replace(/\n/g, '\r\n')), ['Probe C']));
  arm('SM-11', 'two steps moved re-prove both, every proof each holds, --mutate and --selftest', () => {
    const two = STEP('Probe B', ['node tests/b.mjs', gated('b'), gated('b', '--selftest')]);
    const r = d(WFT([x(), y(CC, DD, A, two), z(), night()]), 'y', WFT([x(A, two), y(CC, DD), z(), night()]));
    return only(r, ['Probe A', 'Probe B']) && Object.keys(W.reproveOf(r.steps).commands).join('|') === 'node tests/a.mjs --mutate|node tests/b.mjs --mutate|node tests/b.mjs --selftest';
  });
  arm('SM-12', 'a step moved and changed is re-proved', () => only(d(WFT([x(A, B, probe('c', '--mutate --shard=1/2')), y(DD), z(), night()])), ['Probe C']));
  arm('SM-13', 'a step renamed (its commands unchanged) is re-proved', () => only(d(rep(BASE, 'name: Probe B', 'name: Probe B2')), ['Probe B2']));
  arm('SM-14', 'a step copied into another job is re-proved there', () => only(d(WFT([x(A, B), y(CC, DD, A), z(), night()]), 'y'), ['Probe A']));
  arm('SM-15', 'the same commands in another order are a change', () => only(d(WFT([x(STEP('Probe A', [gated('a'), 'node tests/a.mjs']), B), y(CC, DD), z(), night()])), ['Probe A']));
  arm('SM-16', 'a changed plain command is a change', () => only(d(WFT([x(STEP('Probe A', ['node tests/a.mjs --keep-world', gated('a')]), B), y(CC, DD), z(), night()])), ['Probe A']));
  arm('SM-17', 'moved says where and what of every job, whichever job is asked', () => { const r = d(MOVE, 'z'); return r.moved.map((m) => `${m.job} ${m.step} ${m.cmds.length}`).join() === 'x Probe C 2'; });
  arm('SM-18', 'a one-line run: step moves like a block one', () => only(d(WFT([x(A, B, ONE('Line', gated('l'))), y(CC, DD), z(), night()]), 'x', WFT([x(A, B), y(CC, DD, ONE('Line', gated('l'))), z(), night()])), ['Line']));
  arm('SM-19', 'a bash guard and a nested tools path are guard commands', () => only(d(WFT([x(A, B, STEP('Sh', ['bash bump-version.sh --check', 'node tools/lib/deep.mjs --selftest', 'bash tools/a/b.sh', 'node tests/j.js'])), y(CC, DD), z(), night()])), ['Sh']));
  arm('SM-20', 'a step with no if: can move too', () => only(d(WFT([x(A, B, STEP('Probe N', [gated('n')], { cond: '' })), y(CC, DD), z(), night()])), ['Probe N']));
  arm('SM-21', 'a blank line inside a guard step\'s block is no command', () => only(d(WFT([x(A, B, STEP('Probe N', ['node tests/n.mjs', '', gated('n')]).replace('          \n', '\n')), y(CC, DD), z(), night()])), ['Probe N']));

  // ── the frame: each of these, beside the same move, is the full sweep of every job ──
  const F = (id, label, head, base) => arm(id, `${label}: the full sweep of every job`, () => back(typeof head === 'function' ? head() : head, base));
  F('F-proofs', 'HR_RELEASE_PROOFS', also('HR_RELEASE_PROOFS: nightly-only', 'HR_RELEASE_PROOFS: plain-only'));
  F('F-env', 'a line in the top-level env:', also('env:\n  HR_', 'env:\n  HR_MUTANT_GATE: all\n  HR_'));
  F('F-trigger', 'a trigger', also("[main, 'release/**', next]", '[main]'));
  F('F-permissions', 'the permissions', also('contents: read', 'contents: write'));
  F('F-jobenv', 'a job\'s env:', also('    timeout-minutes: 30\n', '    timeout-minutes: 30\n    env:\n      HR_PG_BIN: /usr/bin\n'));
  F('F-timeout', 'another job\'s timeout-minutes', also(/(  y:\n.*\n    timeout-minutes: )30/, (m, p) => `${p}31`));
  F('F-runner', 'a runner image', also('ubuntu-latest', 'ubuntu-24.04'));
  F('F-job', 'a job added', WFT([x(A, B, CC), JOB('w', [N]), y(DD), z(), night()]));
  F('F-job-end', 'a job added at the end', `${MOVE}\n${JOB('w', [N], { setup: '' })}`);
  F('F-job-cut', 'a job removed from the end', MOVE, `${BASE}\n${JOB('w', [], { setup: '' })}`);
  F('F-swap', 'two jobs\' timeouts swapped (the same lines, another order)', WFT([x(A, B, CC), rep(y(DD), '30', '41'), z(), night()]).replace('timeout-minutes: 30', 'timeout-minutes: 40'), WFT([x(A, B), rep(y(CC, DD), '30', '40'), z(), night()]).replace('timeout-minutes: 30', 'timeout-minutes: 41'));
  F('F-double', 'a job\'s own line doubled', also('    timeout-minutes: 30\n', '    timeout-minutes: 30\n    timeout-minutes: 30\n'));
  F('F-setup', 'a setup step (the Node version)', also("node-version: '20'", "node-version: '22'"));
  F('F-install', 'an install step', also('npm install', 'npm install --omit=dev'));
  F('F-gate', 'the gate\'s own step moved', WFT([x(A, B, CC), y(DD, GATE), JOB('z', []), night()]));
  F('F-gate-edit', 'the gate\'s own step edited', also('--nightly-gate', '--explain'));
  F('F-gate-self', 'a step that runs the gate\'s own selftest is frame', WFT([x(A, B, CC, STEP('Gate', ['node tools/mutant-gate.mjs node tools/mutant-gate.mjs --selftest'])), y(DD), z(), night()]));
  F('F-setup-step', 'the step that checks the chain\'s snapshot moved to another job', WFT([x(A, B, CC, STEP('Snap', ['node tests/pglite-template.mjs --verify --for=x'])), y(DD), z(), night()]), WFT([x(A, B), y(CC, DD, STEP('Snap', ['node tests/pglite-template.mjs --verify --for=x'])), z(), night()]));
  F('F-kept-if', 'a kept step\'s if:', also('if: ${{ !cancelled() }}', 'if: ${{ always() }}'));
  F('F-kept-bare', 'a kept step\'s if: dropped', WFT([x(STEP('Probe A', ['node tests/a.mjs', gated('a')], { cond: '' }), B, CC), y(DD), z(), night()]));
  F('F-moved-if', 'a moved step\'s if: (it would never run)', WFT([x(A, B, rep(CC, OK, 'false')), y(DD), z(), night()]));
  F('F-moved-bare', 'a moved step\'s if: dropped', WFT([x(A, B, STEP('Probe C', ['node tests/c.mjs', gated('c')], { cond: '' })), y(DD), z(), night()]));
  F('F-new-if', 'a new step with if: false', withX(STEP('Probe N', [gated('n')], { cond: 'false' })));
  F('F-quoted', 'a quoted key on a kept step', WFT([x(rep(A, '        run', '        "if": false\n        run'), B, CC), y(DD), z(), night()]));
  F('F-stepenv', 'a new step with its own env:', withX(STEP('Probe N', [gated('n')], { pre: '        env:\n          HR_MUTANT_GATE_FILES: x\n' })));
  F('F-after-one', 'a key after a one-line run: (continue-on-error)', withX(ONE('Probe N', gated('n'), '        continue-on-error: true\n')));
  F('F-after-block', 'a key after a run: | block (continue-on-error)', withX(STEP('Probe N', [gated('n')], { post: '        continue-on-error: true\n' })));
  F('F-after-kept', 'a key after a kept step\'s run: block', WFT([x(STEP('Probe A', ['node tests/a.mjs', gated('a')], { post: '        continue-on-error: true\n' }), B, CC), y(DD), z(), night()]));
  for (const [k, tail] of Object.entries({ 'or-true': '|| true', pipe: '| tee x', semi: '; true', and: '&& echo', file: '> x', sub: '$(cat x)', tick: '`x`', amp: '&', var: '$X', glob: 'tests/*.mjs', quote: '"--x"', cont: '\\' })) F(`F-tail-${k}`, `a command that ends in ${tail}`, withX(STEP('Probe N', [`${gated('n')} ${tail}`])));
  F('F-prefix', 'a new step with an env prefix on its command', withX(STEP('Probe N', [`HR_X=1 ${gated('n')}`])));
  F('F-npx', 'a command that is another program', withX(STEP('Probe N', ['npx x --mutate'])));
  F('F-npm', 'npm is not a guard command', withX(STEP('Probe N', ['npm install'])));
  F('F-continued', 'a new step with a continued line', withX(STEP('Probe N', ['node tools/mutant-gate.mjs node tests/n.mjs \\', '  --mutate'])));
  F('F-fold', 'a run: > block', withX(STEP('Probe N', [gated('n')], { run: '>' })));
  F('F-strip', 'a run: |- block', withX(STEP('Probe N', [gated('n')], { run: '|-' })));
  F('F-deeper', 'a deeper line in a run: block', withX(STEP('Probe N', ['node tests/n.mjs', `  ${gated('n')}`])));
  F('F-in-comment', 'a comment line in a run: block', withX(STEP('Probe N', ['# note', gated('n')])));
  F('F-comment-deep', 'a comment deeper than the dash inside a step', withX(STEP('Probe N', [gated('n')], { pre: '        # note\n' })));
  F('F-empty-run', 'a step whose block holds no command', withX('      - name: Probe N\n        run: |\n'));
  F('F-no-name', 'a step that does not start with its name', withX(`      - run: ${gated('n')}\n`));
  F('F-run-first', 'a step whose run: is not its next key', withX(`      - name: Probe N\n        id: n\n        run: ${gated('n')}\n`));
  F('F-heredoc', 'the indentation inside a script', also('            inner', '          inner'));
  F('F-heredoc-blank', 'a blank line inside a script', also('            inner\n\n', '            inner\n'));
  F('F-heredoc-hash', 'a # line inside a script', also('# not a comment', '# not a comment either'));
  F('F-heredoc-space', 'a trailing space after a heredoc\'s end', also('          E\n', '          E \n'));
  F('F-cont-space', 'a trailing space after a line continuation in a script', also('echo \\\n', 'echo \\ \n'));
  F('F-space-line', 'a line of spaces inside a script', also('            inner\n\n', '            inner\n             \n'));
  F('F-space-tail', 'a line of spaces at the end of a script', also('            more\n\n', '            more\n              \n'));
  F('F-note-hash', 'a # line inside a block value', also('    # one\n', '    # ONE\n'));
  F('F-note-blank', 'a blank line inside a block value', also('    # one\n\n', '    # one\n'));
  F('F-order', 'the order of a job\'s kept steps', WFT([x(B, A, CC), y(DD), z(), night()]));
  F('F-order-other', 'the order of ANOTHER job\'s kept steps', WFT([x(A, B, CC), y(STEP('Probe E', [gated('e')]), DD), z(), night()]), WFT([x(A, B), y(DD, STEP('Probe E', [gated('e')]), CC), z(), night()]));
  F('F-above', 'kept steps moved above Install', rep(rep(MOVE, `${A}\n`, ''), '      - name: Install\n', `${A}      - name: Install\n`));
  F('F-dup-step', 'two steps of one name in a job', withX(STEP('Probe B', [gated('n')])));
  F('F-dup-job', 'two jobs of one id', `${MOVE}\n${JOB('y', [N])}`);
  F('F-job-form', 'a job header that does not parse', also('  y:\n', '  y: &y\n'));
  F('F-job-junk', 'a job line that is no id', also('  y:\n', '  y: yes\n'));
  F('F-no-step', 'a line under steps: that is no step', also('    steps:\n      - uses: actions/checkout@v4\n', '    steps:\n        junk: 1\n      - uses: actions/checkout@v4\n'));
  F('F-tab', 'a tab in the indentation', also('      - name: Install\n', '      - name: Install\n\t# x\n'));
  F('F-twice-if', 'two if: keys on one job', also('    timeout-minutes: 30\n', '    if: ${{ always() }}\n    timeout-minutes: 30\n'));

  // ── what GitHub reads differently: refused ────────────────────────────────
  const odd = (id, label, ch, text) => arm(id, `${label} is refused, whatever it stands in`, () => { const t = text || also('# the gate\'s fixture', `# the gate\'s${ch}fixture`); const r = d(t); return t.includes(ch) && r.full && /could not be read/.test(r.why); });
  for (const [k, ch] of Object.entries({ nbsp: '\u00a0', nel: '\u0085', ls: '\u2028', ps: '\u2029', cr: '\r', tab: '\t', bom: '\ufeff', vt: '\u000b', ff: '\u000c', zwsp: '\u200b', ideo: '\u3000', nul: '\u0000', broken: '\ufffd', shy: '\u00ad', ogham: '\u1680' })) odd(`R-${k}`, `U+${ch.codePointAt(0).toString(16)}`, ch);
  odd('R-nbsp-cmd', 'a no-break space after a command', '\u00a0', also(gated('a'), `${gated('a')}\u00a0`));
  odd('R-cr-key', 'a lone CR in a comment, then a key', '\r', also('    timeout-minutes: 30\n', '    # budget\r    continue-on-error: true\n    timeout-minutes: 30\n'));
  odd('R-tab-block', 'a tab before a block header\'s comment', '\t', also('run: |\n          cat', 'run: |\t# c\n          cat'));
  arm('R-printable', 'dashes, boxes, arrows and emoji are text', () => same(rep(BASE, '# the gate\'s fixture', '# the gate — ── → ✓ ⚠ µ é 漢 fixture'), BASE));
  arm('R-trail', 'trailing ASCII spaces outside a script are no change', () => same(rep(rep(BASE, 'contents: read\n', 'contents: read  \n'), `        run: |\n          node tests/a.mjs`, `        run: |  \n          node tests/a.mjs`), BASE));
  const form = (id, label, from, to) => arm(id, `${label} is refused`, () => { const t = also(from, to); const r = d(t, 'x', t); return r.full && /could not be read/.test(r.why); });
  form('V-dq', 'a double-quoted value that goes on to the next line', 'contents: read\n', 'contents: "re\n    # two\n    ad: x"\n');
  form('V-sq', 'a single-quoted value that goes on to the next line', 'contents: read\n', "contents: 're\n    # two\n    ad: x'\n");
  form('V-flow', 'a flow list that goes on to the next line', "[main, 'release/**', next]", "[main,\n      # x\n      k: next]");
  form('V-map', 'a flow mapping', 'contents: read\n', 'contents: {a, b}\n');
  form('V-plain', 'a plain value that goes on to the next line', 'contents: read\n', 'contents: read\n    more words\n');
  form('V-plain-blank', 'a plain value that goes on after a blank line', 'contents: read\n', 'contents: read\n\n    more words\n');
  form('V-indent-mark', 'a block scalar with an indent mark', 'HR_NOTE: |\n', 'HR_NOTE: |2\n');
  form('V-keep-mark', 'a block scalar that keeps its last lines', 'HR_NOTE: |\n    # one\n\n    two\n', 'HR_NOTE: |+\n    a: b\n');
  form('V-anchor', 'an anchor', 'contents: read\n', 'contents: &a read\n');
  form('V-alias', 'an alias', 'contents: read\n', 'contents: *a\n');
  form('V-tag', 'a tag', 'contents: read\n', 'contents: !!str read\n');
  form('V-merge', 'a merge key', 'contents: read\n', 'contents: read\n  <<: *a\n');
  form('V-qkey', 'a quoted key', 'contents: read\n', '"contents": read\n');
  form('V-item-block', 'a block scalar that is a list item', '  workflow_dispatch:\n', '  workflow_dispatch:\n    - |\n        x\n');
  form('V-colon', 'a plain value that holds ": "', 'contents: read\n', 'contents: read: x\n');
  form('V-colon-end', 'a plain value that ends in ":"', 'contents: read\n', 'contents: read:\n');
  form('V-after-quote', 'words after a quoted value', 'contents: read\n', "contents: 'read' x\n");
  form('V-after-dquote', 'words after a double-quoted value', 'contents: read\n', 'contents: "read" x\n');
  form('V-after-flow', 'words after a flow list', "'release/**', next]", "'release/**', next] x");
  form('V-reserved', 'a reserved indicator first', 'contents: read\n', 'contents: @read\n');
  form('V-dashes', 'a document marker', '\njobs:\n', '\n---\njobs:\n');
  form('V-item-colon', 'a list item that holds ": "', '  workflow_dispatch:\n', '  workflow_dispatch:\n    - a b: c\n');
  form('V-quoted-name', 'a step name that opens a quote the next step closes', '      - name: Probe A\n', '      - name: "Probe A\n');
  form('V-dup-job', 'two jobs of one id', '  night:\n', '  x:\n');
  form('V-job-junk', 'a job line that is no id', '  y:\n', '  y: yes\n');
  form('V-twice-if', 'two if: keys on one job', '    timeout-minutes: 30\n', '    if: ${{ always() }}\n    timeout-minutes: 30\n');
  form('V-dash-key', 'an anchor on a key after a `- key: |` block', '      - name: Install\n        run: npm install\n', '      - run: |\n          echo\n        shell: &a bash\n');
  form('V-step-depth', 'a step\'s line at a step\'s depth', '        run: npm install\n', '      run: npm install\n');
  arm('V-ok', 'the forms smoke.yml is written in are read: quoted, flow list, expression, item, comment after a value, >-', () => {
    const t = also('contents: read\n', "contents: 'it''s' # c\n  a: \"b \\\" c\" # d\n  e: [p, 'q r', s] # f\n  g: ${{ github.x && '!' != 'y' }}\n  h:\n    - 'docs/**'\n    - plain words\n    - k: v\n  i: -x\n  j: >-\n    folded\n  k: | # c\n    text\n  l: ?x\n  m: :x\n");
    return only(d(t, 'x', t), []) && W.workflowShape(t).jobs.size === 4;
  });
  arm('V-k', 'a change under a >- block, and under a | block with a comment after it, is a change', () => {
    const t = also('contents: read\n', 'contents: read\n  j: >-\n    # folded\n  k: | # c\n    # text\n');
    return back(rep(t, '# folded', '# other'), t) && back(rep(t, '# text', '# other'), t);
  });
  arm('V-dash-block', 'the lines under `- key: |` run to the key\'s column, and a key after them is a key', () => {
    const t = also('      - name: Install\n        run: npm install\n', '      - run: |\n          echo # one\n        # a comment in the step\n        shell: bash\n');
    return back(rep(t, '        shell: bash\n', '        shell: sh\n'), t) && !d(t, 'x', t).full && back(rep(t, '        # a comment in the step\n', '        # another\n'), t);
  });

  // ── deleted ───────────────────────────────────────────────────────────────
  F('DUP-new', 'two new steps of one name', withX(STEP('Probe N', [gated('n')]), STEP('Probe N', [gated('m')])));
  F('F-end-key', 'a top-level key added at the end', `${MOVE}\nlater:\n  a: b\n`);
  F('F-last', 'the last step of the file', WFT([x(A, B, CC), y(DD), JOB('z', [rep(GATE, '--nightly-gate', '--explain')])]), WFT([x(A, B), y(CC, DD), z()]));
  F('DEL-1', 'a step deleted', WFT([x(A, B), y(CC), z(), night()]));
  F('DEL-2', 'a step\'s proof deleted from it', WFT([x(STEP('Probe A', ['node tests/a.mjs']), B), y(CC, DD), z(), night()]));
  F('DEL-3', 'a step\'s plain run deleted from it', WFT([x(STEP('Probe A', [gated('a')]), B), y(CC, DD), z(), night()]));
  F('DEL-4', 'a step\'s --selftest deleted, its --mutate kept', WFT([x(A, B), y(CC, DD), z(), night()]), WFT([x(STEP('Probe A', ['node tests/a.mjs', gated('a'), gated('a', '--selftest')]), B), y(CC, DD), z(), night()]));
  F('DEL-5', 'a step deleted whose guard is run by another step', WFT([x(A, B), y(CC, DD), z(), night()]), WFT([x(A, B, STEP('Shard 2', [gated('a', '--mutate --shard=2/2')])), y(CC, DD), z(), night()]));
  F('DEL-6', 'a step renamed and changed at once', WFT([x(A, STEP('Probe B2', ['node tests/b.mjs', gated('b', '--mutate --shard=1/2')])), y(CC, DD), z(), night()]));
  arm('DEL-7', 'a step split in two is moved, not deleted', () => only(d(WFT([x(A, STEP('B plain', ['node tests/b.mjs']), STEP('B proof', [gated('b')])), y(CC, DD), z(), night()])), ['B plain', 'B proof']));
  F('DEL-8', 'a step of a name another job keeps, deleted', WFT([x(A, B), y(CC, DD), z(), night()]), WFT([x(A, B, STEP('Probe C', ['node tests/c.mjs', gated('c', '--mutate --for=x')])), y(CC, DD), z(), night()]));

  // ── a job a push does not run ─────────────────────────────────────────────
  arm('OFF-1', 'a step moved into a job a push does not run: the full sweep, and the step is lost', () => { const t = WFT([x(A), y(CC, DD), z(), night(B)]); return back(t) && d(t, 'z').lost.join('|') === 'node tests/b.mjs|node tests/b.mjs --mutate'; });
  arm('OFF-2', 'it is lost beside a frame change too', () => d(rep(WFT([x(A), y(CC, DD), z(), night(B)]), 'contents: read', 'contents: write')).lost.length === 2);
  arm('OFF-3', 'a step deleted is the full sweep and nothing lost', () => { const r = d(WFT([x(A), y(CC, DD), z(), night()])); return r.full && !r.lost.length; });
  arm('OFF-4', 'a job that stops running on a push loses every step it alone ran', () => d(rep(BASE, PUSH, NIGHT)).lost.includes('node tests/a.mjs --mutate'));
  arm('OFF-5', 'a frame step that moves there is lost', () => d(WFT([x(A, B), y(CC, DD), JOB('z', []), night(GATE)])).lost.includes('node tools/mutant-gate.mjs --nightly-gate'));
  arm('OFF-6', 'a one-line frame step that moves there is lost', () => { const S = ONE('Sh', 'npm run check'); return d(WFT([x(A, B), y(CC, DD), z(), night(S)]), 'x', WFT([x(A, B, S), y(CC, DD), z(), night()])).lost.includes('npm run check'); });
  arm('OFF-7', 'a step that moves there but still runs in a push job is not lost', () => !d(WFT([x(A, B), y(CC, DD), z(), night(B)])).lost.length);
  F('OFF-8', 'a new step in a job a push does not run', WFT([x(A, B), y(CC, DD), z(), night(N)]));
  arm('OFF-9', 'runsOnPush: no if: and no needs:, or smoke.yml\'s own pair; nothing else', () => {
    const [p, n] = [PUSH, NIGHT].map((h) => /needs: (.*)\n.*if: (.*)\n/.exec(h).slice(1));
    const r = (needs, i) => W.runsOnPush({ needs, if: i });
    return r(undefined, undefined) && r(p[0], p[1]) && !r(n[0], n[1]) && !r(undefined, p[1]) && !r(p[0], undefined) && !r('perf', p[1]) && !r(p[0], `${p[1]} `);
  });
  arm('OFF-10', 'the job\'s own if: and needs: are the ones read, not a step\'s', () => { const j = W.workflowShape(BASE).jobs; return W.runsOnPush(j.get('x')) && W.runsOnPush(j.get('y')) && !W.runsOnPush(j.get('night')); });

  // ── the files beside smoke.yml ────────────────────────────────────────────
  const frame = (p, uses) => !!W.frameFile(p, uses);
  for (const f of ['tools/mutant-gate.mjs', 'tools/guard-anchors.mjs', 'tools/lib/ci-history.mjs', 'tools/lib/guard-deps.mjs', 'tools/lib/mutant-scope.mjs', 'tools/lib/workflow-delta.mjs', 'tests/guard-hygiene.mjs', 'tests/run-ci-local.mjs', 'tests/_is-main.mjs']) arm(`OWN-${f}`, `an edit of ${f} is the full sweep (the gate itself)`, () => /^the gate itself/.test(W.frameFile(f) || ''));
  arm('OWN-all', 'GATE_OWN is every file the gate loads, by its real imports', () => {
    const seen = new Set(); const walk = (f) => { if (seen.has(f)) return; seen.add(f); for (const m of readFileSync(join(root, f), 'utf8').matchAll(/^(?:import|\}) .*?from '(\.{1,2}\/[^']+\.mjs)';?$|^import [^']*'(\.{1,2}\/[^']+\.mjs)';?$/gm)) walk(join(dirname(f), m[1] || m[2]).replace(/\\/g, '/')); };
    walk(G); return seen.size > 5 && [...seen].every((f) => W.GATE_OWN.includes(f));
  });
  for (const f of ['.github/actions/postgres-17/action.yml', '.github/actions/x/run.sh', '.github/CODEOWNERS', 'tools/act/action.yaml', 'action.yml']) arm(`GH-${f}`, `${f} is read to run the workflow: the full sweep`, () => frame(f));
  for (const f of ['package.json', 'package-lock.json', 'npm-shrinkwrap.json', '.npmrc', '.nvmrc', '.node-version', '.tool-versions', '.gitattributes', '.gitmodules', '.lfsconfig', 'services/x/package.json']) arm(`TOOL-${f}`, `${f} decides what a step runs with: the full sweep`, () => frame(f));
  arm('GH-other', 'another workflow, a guard, a source file and a look-alike are none of these', () => !['.github/workflows/pages.yml', '.github/workflows/x.yaml', 'tests/a.mjs', 'src/x.js', 'tests/package.json.mjs', 'src/mypackage.json', 'tools/transaction.yml', 'tests/fixtures/a.npmrc', WF].some((f) => frame(f)));
  arm('GH-called', 'another workflow smoke.yml calls, and a local action outside .github with everything beside it, are', () => frame('.github/workflows/x.yml', ['.github/workflows/x.yml']) && frame('tools/act/run.sh', ['tools/act']) && !frame('tools/actor/run.sh', ['tools/act']) && !frame('tools/act', []));
  arm('GH-nested', 'a file under .github/workflows that is no workflow of its own is read', () => frame('.github/workflows/lib/x.yml') && frame('.github/workflows/x.sh'));
  const verdict = (files, texts = {}) => W.pushVerdict({ files, job: 'x', read: () => ({ base: BASE, head: MOVE, ...texts }) });
  arm('PV-1', 'a diff that leaves smoke.yml alone re-proves nothing', () => only(verdict(['src/a.js']), []));
  arm('PV-2', 'a step-only smoke.yml change re-proves its moved step', () => only(verdict([WF, 'src/a.js']), ['Probe C']));
  arm('PV-3', 'a frame file is the full sweep, with or without smoke.yml', () => verdict([WF, G]).full && verdict([G]).full && verdict(['src/a.js', 'package.json']).full);
  arm('PV-4', 'a step lost beside a frame file is still lost', () => verdict([WF, 'package.json'], { head: WFT([x(A), y(CC, DD), z(), night(B)]) }).lost.length === 2);
  const ACT = (t) => rep(t, '      - uses: actions/checkout@v4\n', "      - uses: './tools/act/' # local\n");
  arm('PV-5', 'a local action smoke.yml names at the base alone, or at HEAD alone, is read', () => verdict(['tools/act/run.sh'], { base: ACT(BASE), head: BASE }).full && verdict(['tools/act/run.sh'], { base: BASE, head: ACT(BASE) }).full && !verdict(['tools/act/run.sh']).full);
  arm('PV-6', 'a called path is read off a bare, quoted and commented uses: alike', () => ['./a/b', "'./a/b'", '"./a/b/" # c', './a/b # c'].every((u) => W.workflowShape(rep(BASE, 'uses: actions/checkout@v4', `uses: ${u}`)).uses.join() === 'a/b'));
  arm('PV-7', 'a smoke.yml that cannot be read takes its frame file\'s answer', () => verdict(['tools/act/run.sh', WF], { head: 'bad' }).full);
  arm('PV-8', 'smoke.yml changed and unreadable, nothing else: the full sweep', () => verdict([WF], { head: 'bad' }).full);
  const V = (o) => ({ full: false, why: 'w', steps: [], moved: [], lost: [], ...o });
  const st = (step, job = 'x') => ({ job, step, why: 'w', cmds: [`node tests/${step}.mjs`], proofs: [] });
  arm('MG-1', 'several verdicts: any full is full, and every lost step counts', () => { const r = W.mergeVerdicts([V({ lost: ['l'] }), V({ full: true, why: 'f', lost: ['m', 'l'] })]); return r.full && r.why === 'f' && r.lost.join() === 'l,m'; });
  arm('MG-2', 'several verdicts: the steps add up, each once', () => { const r = W.mergeVerdicts([V({ steps: [st('a')], moved: [st('a'), st('a', 'y')] }), V({ steps: [st('a'), st('b')], moved: [st('b')], lost: ['l'] })]); return !r.full && r.steps.map((s) => s.step).join() === 'a,b' && r.moved.map((s) => s.job + s.step).join() === 'xa,ya,xb' && r.lost.join() === 'l'; });

  // ── the plan's pieces ─────────────────────────────────────────────────────
  const planOfMove = () => ({ full: false, selected: { 'tests/c.mjs': 'changed' }, reprove: W.reproveOf(d(MOVE).steps) });
  arm('RP-1', 'the moved step\'s proof runs in full (no mutant scope), though the diff touches its guard too', () => { const c = GT.decide(gated('c'), planOfMove()); return c.run && c.inFull === true && /^re-proved in full: smoke\.yml's step "Probe C" moved here from job y/.test(c.why); });
  arm('RP-2', 'a step that did not move, and another command of the moved guard, are still judged by the diff', () => { const o = GT.decide(gated('c', '--selftest'), planOfMove()); return !GT.decide(gated('a'), planOfMove()).run && o.run && !o.inFull; });
  arm('RP-3', 'the guards a moved step runs are in the plan, its plain runs\' too, from every job', () => W.reproveOf([], d(MOVE, 'z').moved).guards.join() === 'tests/c.mjs' && W.reproveOf([{ step: 's', why: 'w', cmds: ['node tests/p.mjs', gated('q')], proofs: [gated('q')] }]).guards.join() === 'tests/p.mjs,tests/q.mjs');
  arm('RP-4', 'every proof of every moved step is a command of the plan, as the gate meets it', () => Object.keys(W.reproveOf([{ step: 's', why: 'w', cmds: [], proofs: [gated('a'), gated('b')] }, { step: 't', why: 'w', cmds: [], proofs: [gated('c', '--selftest')] }]).commands).join() === 'node tests/a.mjs --mutate,node tests/b.mjs --mutate,node tests/c.mjs --selftest');
  arm('RP-5', 'the plan says which steps and how many proofs', () => JSON.stringify(W.reproveOf(d(MOVE).steps).steps) === '[{"step":"Probe C","why":"moved here from job y","proofs":1}]');
  arm('RP-6', 'a name every object has is no re-proved command', () => !GT.decide('node --mutate', { full: false, selected: {}, reprove: { commands: {} } }).inFull && !GT.decide('toString --mutate', { full: false, selected: {}, reprove: { commands: {} } }).inFull);
  arm('RK-1', 'a command is keyed by its words, the gate\'s wrapper taken off', () => W.runKey(` ${gated('a')} `) === 'node tests/a.mjs --mutate' && W.runKey('node  tests/a.mjs   --mutate') === 'node tests/a.mjs --mutate');
  const REG = ['node tests/a.mjs --mutate'];
  arm('RG-1', 'a command this job registers is judged by the diff', () => !GT.decide('node tests/a.mjs --mutate', { full: false, selected: {}, registered: REG }).run);
  for (const [k, c] of Object.entries({ dot: 'node tests/./a.mjs --mutate', slash: 'node tests//a.mjs --mutate', wrapper: 'node tests/b.mjs --mutate', flags: 'node -r./x.js tests/a.mjs --mutate', value: 'node tests/a.mjs --mutate=0' })) arm(`RG-${k}`, `a command it does not register word for word (${c}) runs, in full`, () => { const r = GT.decide(c, { full: false, selected: { 'tests/a.mjs': 'x', 'tests/b.mjs': 'x' }, registered: REG }); return r.run && r.inFull === true; });
  arm('RG-2', 'the registered commands are this job\'s gated proofs, guard steps\' and frame steps\' alike', () => {
    const t = WFT([x(A, STEP('Frame', [gated('f'), gated('f', '--selftest')], { pre: '        env:\n          HR_A: b\n' }), ONE('One', gated('o'), '        shell: bash\n'), STEP('Bare', ['node tests/u.mjs --mutate', 'node tests/v.mjs'])), y(B), z(), night()]);
    return W.registeredIn(t, 'x').sort().join('|') === 'node tests/a.mjs --mutate|node tests/f.mjs --mutate|node tests/f.mjs --selftest|node tests/o.mjs --mutate' && !W.registeredIn(t, 'nojob').length;
  });
  for (const [k, c] of Object.entries({ pdot: 'node tests/./n.mjs --mutate', pup: 'node tests/../tests/n.mjs --mutate', pslash: 'node tests//n.mjs --mutate', dot: 'node tools/./mutant-gate.mjs node tests/n.mjs --mutate', slash: 'node tools//mutant-gate.mjs node tests/n.mjs --mutate', up: 'node tools/../tools/mutant-gate.mjs node tests/n.mjs --mutate', lead: 'node ./tests/n.mjs --mutate', sh: 'bash tools/gated.sh node tests/n.mjs --mutate', mjs: 'node tools/gated.mjs node tests/n.mjs --mutate', word: 'node tests/n.mjs mutate', flags: 'node tools/mutant-gate.mjs node -r./tests/x.js tests/n.mjs --mutate', src: 'node src/n.js --mutate', ext: 'node tests/n --mutate', twice: 'node tools/mutant-gate.mjs node tools/mutant-gate.mjs node tests/n.mjs --mutate', bashmjs: 'bash tests/n.mjs --mutate', shortflag: 'node tests/n.mjs -x', flagword: 'node tests/n.mjs --x=a;b' })) F(`SP-${k}`, `a command spelled ${c}`, withX(STEP('Probe N', [c])));

  // ── the step the last nightly left red ────────────────────────────────────
  const swept = (o) => W.sweptRed({ sweepText: BASE, headText: MOVE, job: 'x', jobs: { x: 'success', y: 'failure', z: 'success', night: 'success' }, id: 5, ...o });
  arm('SR-1', 'a step the sweep held in a job it left red, in another job now: re-proved, its plain run named too', () => { const r = swept(); return r.map((s) => s.step).join('|') === 'node tests/c.mjs|node tests/c.mjs --mutate' && r[1].proofs.length === 1 && !r[0].proofs.length && r[1].cmds.join() === 'node tests/c.mjs --mutate' && /job y, which the last nightly \(5\)/.test(r[0].why); });
  arm('SR-2', 'one it held in a job it proved green is not', () => !swept({ jobs: { x: 'success', y: 'success', z: 'success', night: 'success' } }).length);
  arm('SR-3', 'one still in its own job is that job\'s own rule', () => !swept({ headText: BASE, job: 'y' }).length);
  arm('SR-4', 'a job the sweep cancelled, skipped or never ran is not green', () => ['cancelled', 'skipped', undefined].every((c) => swept({ jobs: { x: 'success', y: c, z: 'success', night: 'success' } }).length === 2));
  arm('SR-5', 'a command the sweep\'s file does not hold is judged by every job that ran the same proof of its guard', () => {
    const head = WFT([x(A, B, probe('c', '--mutate --shard=1/2')), y(DD), z(), night()]);
    return swept({ headText: head }).map((s) => s.step).join('|') === 'node tests/c.mjs|node tests/c.mjs --mutate --shard=1/2';
  });
  arm('SR-6', 'but not one that ran another kind of it, nor a new guard', () => !swept({ headText: WFT([x(A, B, STEP('New', [gated('c', '--selftest'), gated('n')])), y(CC, DD), z(), night()]) }).length);
  arm('SR-7', 'a shard that stayed in its own job is not re-proved for another shard\'s red job', () => {
    const t = WFT([x(STEP('S1', [gated('s', '--mutate --shard=1/2')])), y(STEP('S2', [gated('s', '--mutate --shard=2/2')])), z(), night()]);
    return !swept({ sweepText: t, headText: t }).length;
  });
  arm('SR-8', 'a frame step the sweep left red is found by its command too', () => {
    const f = STEP('Frame', [gated('f')], { pre: '        env:\n          HR_A: b\n' });
    return swept({ sweepText: WFT([x(A, B), y(CC, DD, f), z(), night()]), headText: WFT([x(A, B, f), y(CC, DD), z(), night()]) }).map((s) => s.step).join('|') === 'node tests/f.mjs --mutate';
  });
  arm('SR-9', 'a text that cannot be read throws (the caller sweeps in full)', () => { try { swept({ sweepText: 'bad' }); return false; } catch (e) { return /no jobs|neither a key/.test(e.message); } });

  // ── a push, planned end to end (in-memory git and GitHub) ─────────────────
  let turn = 0;
  const files0 = { [WF]: BASE, 'src/x.js': '0', 'package.json': '{}', 'tests/c.mjs': '0', [G]: 'g' };
  const world = (text = BASE) => { const r = new Repo(); r.root = r.commit(null, { ...files0, [WF]: text }); r.main = r.root; r.p0 = r.commit(r.root, { 'src/x.js': '1' }); return r; };
  const ALLOK = { x: 'success', y: 'success', z: 'success', night: 'success' };
  const green = (id, sha, over = {}) => ({ id, sha, jobs: { ...ALLOK, ...over } });
  const NIGHTLY = (r, jobs = ALLOK) => ({ at: new Date().toISOString(), id: 5, sha: r.root, jobs });
  /* one job of one push at `sha`: its plan; `o.runs` is the branch's history */
  const push = (r, sha, { job = 'x', runs = [], nightly = NIGHTLY(r), env = {}, get, gh, history, times = 1, deps = {} } = {}) => {
    r.head = sha;
    const e = { GITHUB_ACTIONS: 'true', GITHUB_EVENT_NAME: 'push', GITHUB_REF_NAME: REF, GITHUB_SHA: sha, GITHUB_JOB: job, GITHUB_RUN_ID: '900', GITHUB_REPOSITORY: REPO, RUNNER_TEMP: tmp, HR_RELEASE_PROOFS: 'nightly-only', HR_MUTANT_GATE: '', ...env };
    const stand = { history: history === undefined ? { nightly } : history, get: get || github(runs, gh), turn: deps.turn ?? ++turn, ...(deps.files ? { files: deps.files } : {}) };
    const log = console.log; const said = []; console.log = (...a) => said.push(a.join(' '));
    let plan; try { for (let i = 0; i < times; i++) plan = GT.planFor(e, { io: r.io(), stand, extraGuards: deps.extraGuards || [] }); } finally { console.log = log; }
    return Object.assign(plan, { said: said.join('\n') });
  };
  const runs = (plan, g, flag) => { const r = GT.decide(gated(g, flag), plan); return r.run ? (r.inFull || plan.full ? 'FULL' : 'RUN') : 'SKIP'; };
  const moved = (r, from = r.p0, over = {}) => r.commit(from, { [WF]: MOVE, ...over });
  arm('P-1', 'a step-only move keeps the green base and re-proves only the moved step', () => { const r = world(); const p = push(r, moved(r), { runs: [green(1, r.p0)] }); return !p.full && p.base === r.p0 && runs(p, 'c') === 'FULL' && runs(p, 'a') === 'SKIP' && /was green here in run 1; 1 step\(s\) of this job moved/.test(p.how); });
  arm('P-2', 'the job it left keeps its base and re-proves nothing', () => { const r = world(); const p = push(r, moved(r), { job: 'y', runs: [green(1, r.p0)] }); return !p.full && p.base === r.p0 && !p.reprove.steps.length && runs(p, 'd') === 'SKIP'; });
  arm('P-3', 'the re-prove survives the plan\'s cache (the moved step is the job\'s second gate command)', () => { const r = world(); const p = push(r, moved(r), { runs: [green(1, r.p0)], times: 2 }); return !p.full && runs(p, 'c') === 'FULL' && runs(p, 'a') === 'SKIP' && p.reprove.guards.join() === 'tests/c.mjs'; });
  const frameEdits = { timeout: { [WF]: also('timeout-minutes: 30', 'timeout-minutes: 35') }, node: { [WF]: rep(BASE, "'20'", "'22'") }, gate: { [G]: 'h' }, 'gate+move': { [G]: 'h', [WF]: MOVE }, lock: { 'package.json': '{ }' }, deleted: { [WF]: WFT([x(A, B), y(CC), z(), night()]) } };
  for (const [k, over] of Object.entries(frameEdits)) arm(`P-frame-${k}`, `${k} since a green: the full sweep, every proof of every job`, () => { const r = world(); const s = r.commit(r.p0, over); return JOBS.every((j) => { const p = push(r, s, { job: j, runs: [green(1, r.p0)] }); return p.full && ['a', 'b', 'c'].every((g) => runs(p, g) === 'FULL'); }); });
  arm('P-bump', 'a change that reads as a cache-buster in a frame file is still the full sweep', () => { const r = world(); const act = '.github/actions/a/action.yml'; const q = r.commit(r.p0, { [act]: 'curl x?v=1' }); return push(r, r.commit(q, { [act]: 'curl x?v=2' }), { runs: [green(1, q)] }).full === true; });
  arm('P-trim', 'a no-break space at the very end of smoke.yml is read', () => { const r = world(); return push(r, r.commit(r.p0, { [WF]: `${BASE}\u00a0` }), { runs: [green(1, r.p0)] }).full === true; });
  arm('P-first', 'the first push of a branch: the moved step is re-proved from the merge base', () => { const r = world(); const p = push(r, moved(r), { runs: [] }); return !p.full && p.base === r.root && runs(p, 'c') === 'FULL' && runs(p, 'a') === 'SKIP'; });
  arm('P-first-frame', 'the first push of a branch with a frame change: the full sweep', () => { const r = world(); return push(r, r.commit(r.p0, frameEdits.timeout), { runs: [] }).full === true; });
  arm('P-dispatch', 'a release started by hand: the moved step is re-proved, from the whole release', () => { const r = world(); const p = push(r, moved(r), { runs: [green(1, r.p0)], env: { GITHUB_EVENT_NAME: 'workflow_dispatch' } }); return !p.full && p.base === r.root && runs(p, 'c') === 'FULL'; });
  arm('P-pr', 'a pull request: the moved step is re-proved', () => { const r = world(); const p = push(r, moved(r), { runs: [green(1, r.p0)], env: { GITHUB_EVENT_NAME: 'pull_request', GITHUB_REF_NAME: '7/merge' }, get: () => { throw new Error('a pull request asks for no history'); } }); return !p.full && p.base === r.root && runs(p, 'c') === 'FULL'; });
  arm('P-main', 'a push to main: the moved step is re-proved from its before', () => {
    const r = world(); const ev = join(tmp, `event-${++turn}.json`); writeFileSync(ev, JSON.stringify({ before: r.p0 }));
    const p = push(r, moved(r), { env: { GITHUB_REF_NAME: 'main', GITHUB_EVENT_PATH: ev } }); return !p.full && p.base === r.p0 && /previous tip of main/.test(p.how) && runs(p, 'c') === 'FULL';
  });
  arm('P-main-none', 'a push to main that carries no before (or a zero one) is measured from HEAD^', () => {
    const r = world(); const ev = join(tmp, `event-${++turn}.json`); writeFileSync(ev, JSON.stringify({ before: '0'.repeat(40) })); const s = moved(r);
    const at = (path) => push(r, s, { env: { GITHUB_REF_NAME: 'main', GITHUB_EVENT_PATH: path } }); return [at(ev), at(join(tmp, 'none.json'))].every((p) => !p.full && p.base === r.p0 && /HEAD\^/.test(p.how) && runs(p, 'c') === 'FULL');
  });
  arm('P-next', 'a push to next is planned like a release\'s', () => { const r = world(); const p = push(r, moved(r), { runs: [green(1, r.p0)], env: { GITHUB_REF_NAME: 'next' }, gh: { ref: 'next' } }); return !p.full && p.base === r.p0 && runs(p, 'c') === 'FULL'; });
  arm('P-head1', 'the delta is measured from the green, not from HEAD^ (P1 moved the step and was cancelled, P2 touched src)', () => { const r = world(); const p1 = moved(r); const p2 = r.commit(p1, { 'src/x.js': '3' }); const p = push(r, p2, { runs: [green(2, p1, { x: 'cancelled' }), green(1, r.p0)] }); return p.base === r.p0 && runs(p, 'c') === 'FULL'; });
  arm('P-six', 'a job not green in its last six runs: the moved step is re-proved from the merge base', () => { const r = world(); let s = moved(r); const h = [green(1, r.p0)]; for (let i = 2; i < 9; i++) { h.unshift(green(i, s, { x: 'cancelled' })); s = r.commit(s, { 'src/x.js': `${i}` }); } const p = push(r, s, { runs: h }); return !p.full && p.base === r.root && runs(p, 'c') === 'FULL'; });
  arm('P-chain', 'the green that re-proved the moved step is the next push\'s base, and it is not re-proved again', () => { const r = world(); const p1 = moved(r); const p = push(r, r.commit(p1, { 'src/x.js': '3' }), { runs: [green(2, p1), green(1, r.p0)] }); return p.base === p1 && runs(p, 'c') === 'SKIP'; });
  arm('P-back', 'a step moved and moved back over a red is re-proved (its old job was red too, so its base is before the move)', () => { const r = world(); const p1 = moved(r); const p2 = r.commit(p1, { [WF]: BASE }); const p = push(r, p2, { job: 'y', runs: [green(2, p1, { x: 'failure', y: 'failure' }), green(1, r.p0)] }); return !p.full && p.base === r.p0 && runs(p, 'c') === 'FULL' && runs(p, 'd') === 'SKIP'; });
  arm('P-back-live', 'the same, while the run that moved it is still going', () => { const r = world(); const p1 = moved(r); const p2 = r.commit(p1, { [WF]: BASE }); return runs(push(r, p2, { job: 'y', runs: [{ id: 2, sha: p1, status: 'in_progress' }, green(1, r.p0)] }), 'c') === 'FULL'; });
  arm('P-back-hand', 'the same, when the run that moved it was started by hand', () => { const r = world(); const p1 = moved(r); const p2 = r.commit(p1, { [WF]: BASE }); return runs(push(r, p2, { job: 'y', runs: [{ ...green(2, p1), event: 'workflow_dispatch' }, green(1, r.p0)] }), 'c') === 'FULL'; });
  arm('P-back-none', 'the same, when no run of the branch was green', () => { const r = world(); const p1 = moved(r); const p2 = r.commit(p1, { [WF]: BASE }); const p = push(r, p2, { job: 'y', runs: [green(2, p1, { y: 'failure' }), green(1, r.p0, { y: 'failure' })] }); return p.base === r.root && runs(p, 'c') === 'FULL'; });
  arm('P-back-byhand', 'the same, on a release started by hand', () => { const r = world(); const p1 = moved(r); const p2 = r.commit(p1, { [WF]: BASE }); return runs(push(r, p2, { job: 'y', runs: [green(2, p1), green(1, r.p0)], env: { GITHUB_EVENT_NAME: 'workflow_dispatch' } }), 'c') === 'FULL'; });
  arm('P-back-forced', 'the same, when the commit that moved it was force-pushed away', () => { const r = world(); const p1 = moved(r); const p2 = r.commit(r.p0, { 'src/x.js': '3' }); r.gone.add(p1); const p = push(r, p2, { job: 'y', runs: [green(2, p1, { y: 'failure' }), green(1, r.p0)] }); return !p.full && p.base === r.p0 && runs(p, 'c') === 'FULL'; });
  arm('P-back-lost', 'and when that commit can no longer be fetched, the full sweep', () => { const r = world(); const p2 = r.commit(r.p0, { 'src/x.js': '3' }); return push(r, p2, { job: 'y', runs: [green(2, 'e'.repeat(40), { y: 'failure' }), green(1, r.p0)] }).full === true; });
  arm('P-back-frame', 'a frame change made and undone over a red is the full sweep', () => { const r = world(); const p1 = r.commit(r.p0, frameEdits.timeout); const p2 = r.commit(p1, { [WF]: BASE }); return push(r, p2, { runs: [green(2, p1, { x: 'failure' }), green(1, r.p0)] }).full === true; });
  arm('P-back-refused', 'a commit whose run judged nothing (GitHub refused its workflow file) is no such commit', () => { const r = world(); const p1 = r.commit(r.p0, { [WF]: 'bad' }); const p2 = r.commit(p1, { [WF]: BASE }); const p = push(r, p2, { runs: [{ id: 2, sha: p1, conclusion: 'startup_failure' }, green(1, r.p0)] }); return !p.full && p.base === r.p0; });
  arm('P-old', 'commits main already holds are the branch\'s life before this base', () => { const r = world(); const old = r.commit(r.root, frameEdits.timeout); const m = r.commit(old, { [WF]: BASE }); r.main = m; const s = r.commit(m, { 'src/x.js': '9' }); const p = push(r, s, { runs: [green(1, old, { x: 'failure' })] }); return !p.full && p.base === m; });
  arm('P-older', 'a commit pushed before the green, and force-pushed away since, was not pushed since', () => { const r = world(); const side = r.commit(r.root, frameEdits.timeout); const s = r.commit(r.p0, { 'src/x.js': '3' }); const p = push(r, s, { runs: [green(2, r.p0), green(1, side, { x: 'failure' })] }); return !p.full && p.base === r.p0; });
  arm('P-again', 'HEAD\'s own earlier run is not a commit pushed since', () => { const r = world(); const s = r.commit(r.p0, { 'src/x.js': '3' }); const p = push(r, s, { runs: [green(2, s, { x: 'failure' }), green(1, r.p0)] }); return !p.full && p.base === r.p0; });
  arm('P-window', 'a branch with more runs than one list holds and no recent green is the full sweep', () => { const r = world(); const s = r.commit(r.p0, { 'src/x.js': '3' }); const many = (n) => Array.from({ length: n }, (_, i) => green(100 - i, r.p0, { x: 'failure' })); return push(r, s, { runs: many(50) }).full === true && !push(r, s, { runs: many(49) }).full; });
  arm('P-window-green', 'a recent green answers for a branch however many runs it has', () => { const r = world(); const s = r.commit(r.p0, { 'src/x.js': '3' }); return !push(r, s, { runs: [green(200, r.p0), ...Array.from({ length: 49 }, (_, i) => green(100 - i, r.p0, { x: 'failure' }))] }).full; });
  arm('P-anc', 'a green on a commit HEAD is not built on is no base', () => { const r = world(); const side = moved(r, r.root); const p = push(r, moved(r), { runs: [green(2, side), green(1, r.p0)] }); return p.base === r.p0 && runs(p, 'c') === 'FULL'; });
  arm('P-fetch', 'a green commit the checkout lacks is fetched before it is asked about', () => { const r = world(); const s = moved(r); r.gone.add(r.p0); const p = push(r, s, { runs: [green(1, r.p0)] }); return p.base === r.p0 && r.fetched.some((f) => f.some((q) => q.startsWith(`+${r.p0}:`))); });
  arm('P-own', 'this run\'s own row is no green', () => { const r = world(); const s = moved(r); const p = push(r, s, { runs: [green(900, s), green(1, r.p0)] }); return p.base === r.p0 && runs(p, 'c') === 'FULL'; });
  arm('P-job', 'a green of another job is no green of this one', () => { const r = world(); const p = push(r, moved(r), { runs: [green(1, r.p0, { x: 'failure' })] }); return p.base === r.root && runs(p, 'c') === 'FULL'; });
  arm('P-off', 'with HR_RELEASE_PROOFS unset the moved step is re-proved too', () => { const r = world(); const p = push(r, moved(r), { runs: [green(1, r.p0)], env: { HR_RELEASE_PROOFS: '' } }); return !p.full && runs(p, 'c') === 'FULL'; });
  arm('P-plain', 'under plain-only the moved step is re-proved, and nothing the diff alone picks is', () => { const r = world(); const p = push(r, moved(r, r.p0, { 'tests/a.mjs': '9' }), { runs: [green(1, r.p0)], env: { HR_RELEASE_PROOFS: 'plain-only' } }); return !p.full && runs(p, 'c') === 'FULL' && runs(p, 'a') === 'SKIP'; });
  arm('P-plain-frame', 'under plain-only a frame change is the full sweep', () => { const r = world(); return push(r, r.commit(r.p0, frameEdits.timeout), { runs: [green(1, r.p0)], env: { HR_RELEASE_PROOFS: 'plain-only' } }).full === true; });
  arm('P-flip', 'plain-only and back: the push that flips it is the full sweep', () => { const plain = rep(BASE, 'nightly-only', 'plain-only'); const r = world(plain); const p1 = r.commit(r.p0, { [WF]: rep(MOVE, 'nightly-only', 'plain-only') }); const p2 = r.commit(p1, { [WF]: MOVE }); return push(r, p2, { runs: [green(2, p1), green(1, r.p0)] }).full === true; });
  arm('P-touched', 'under nightly-only the guard side the diff moved still runs, scoped, and src waits', () => { const r = world(); const p = push(r, r.commit(r.p0, { 'tests/a.mjs': '9', 'src/x.js': '9' }), { runs: [green(1, r.p0)] }); return runs(p, 'a') === 'RUN' && p.changed.join() === 'tests/a.mjs' && p.deferred === 1; });
  arm('P-night', 'a job the last nightly left red runs every proof, whatever moved', () => { const r = world(); const p = push(r, moved(r), { runs: [green(1, r.p0)], nightly: NIGHTLY(r, { ...ALLOK, x: 'failure' }) }); return p.full && /did not prove job x green/.test(p.why); });
  arm('P-night-moved', 'a step the nightly left red, moved by this very release: re-proved on its first push', () => { const r = world(); const p = push(r, moved(r, r.root), { nightly: NIGHTLY(r, { ...ALLOK, y: 'failure' }) }); return !p.full && runs(p, 'c') === 'FULL'; });
  arm('P-night-since', 'a step the nightly left red AFTER the push that moved it: still re-proved, its plain run\'s guard controlled', () => { const r = world(); const p1 = moved(r); const p = push(r, r.commit(p1, { 'src/x.js': '3' }), { runs: [green(2, p1)], nightly: NIGHTLY(r, { ...ALLOK, y: 'failure' }) }); return !p.full && p.base === p1 && runs(p, 'c') === 'FULL' && runs(p, 'a') === 'SKIP' && p.reprove.guards.includes('tests/c.mjs'); });
  arm('P-night-none', 'nothing of it when the sweep proved that job', () => { const r = world(); const p1 = moved(r); return runs(push(r, r.commit(p1, { 'src/x.js': '3' }), { runs: [green(2, p1)] }), 'c') === 'SKIP'; });
  arm('P-night-fetch', 'the sweep\'s commit is fetched when the checkout lacks it', () => { const r = world(); const n = r.commit(r.root, { 'src/x.js': 'n' }); r.gone.add(n); const p1 = moved(r); const p = push(r, r.commit(p1, { 'src/x.js': '3' }), { runs: [green(2, p1)], nightly: { ...NIGHTLY(r, { ...ALLOK, y: 'failure' }), sha: n } }); return runs(p, 'c') === 'FULL' && !p.full; });
  arm('P-night-sha', 'a red sweep that names no commit (or a broken one) is the full sweep; a green one needs none', () => { const r = world(); const at = (n) => push(r, r.commit(r.p0, { 'src/x.js': '3' }), { runs: [green(1, r.p0)], nightly: n }); const red = NIGHTLY(r, { ...ALLOK, y: 'failure' }); return at({ ...red, sha: undefined }).full === true && at({ ...red, sha: 'abc' }).full === true && !at({ ...NIGHTLY(r), sha: undefined }).full; });
  arm('P-night-absent', 'a job of the sweep\'s file its list does not name is not green either', () => { const r = world(); const { y: _y, ...jobs } = ALLOK; const p1 = moved(r); return runs(push(r, r.commit(p1, { 'src/x.js': '3' }), { runs: [green(2, p1)], nightly: NIGHTLY(r, jobs) }), 'c') === 'FULL'; });
  arm('P-night-full', 'a green in full since a red sweep puts the job back to its diff, and says so', () => { const r = world(); const nightly = { ...NIGHTLY(r, { ...ALLOK, x: 'failure' }), at: new Date(Date.now() - 3600e3).toISOString() }; const p = push(r, moved(r), { runs: [green(1, r.p0)], history: { nightly, fullGreen: { id: 8, sha: 'a', branch: REF, at: new Date().toISOString() } } }); return !p.full && /green in full in run 8/.test(p.said) && runs(p, 'c') === 'FULL'; });
  arm('P-proved', 'main skips what a release run of this very commit proved', () => { const r = world(); const p = push(r, moved(r), { env: { GITHUB_REF_NAME: 'main' }, history: { nightly: NIGHTLY(r), proved: { id: 7, branch: REF } } }); return !p.full && (p.proved || {}).id === 7 && runs(p, 'c') === 'SKIP'; });
  arm('P-lost', 'a push that loses a step is the full sweep and says what is lost, in every job, a nightly-red one too', () => { const r = world(); const s = r.commit(r.p0, { [WF]: WFT([x(A), y(CC, DD), z(), night(B)]) }); return JOBS.every((job) => [ALLOK, { ...ALLOK, [job]: 'failure' }].every((jobs) => { const p = push(r, s, { job, runs: [green(1, r.p0)], nightly: NIGHTLY(r, jobs) }); return p.full && (p.lost || []).length === 2; })); });
  arm('P-lost-cache', 'and the job\'s second gate command reads it off the plan\'s cache', () => { const r = world(); const s = r.commit(r.p0, { [WF]: WFT([x(A), y(CC, DD), z(), night(B)]) }); return (push(r, s, { runs: [green(1, r.p0)], times: 2 }).lost || []).length === 2; });
  arm('P-reg', 'a command this job does not register runs in full on a real push', () => { const r = world(); const p = push(r, r.commit(r.p0, { 'src/x.js': '3' }), { runs: [green(1, r.p0)] }); return runs(p, 'a') === 'SKIP' && runs(p, 'zz') === 'FULL' && GT.decide('node tests/./a.mjs --mutate', p).run && GT.decide('node tests/a.mjs', p).run; });
  arm('P-map', 'a guard map that cannot be built is the full sweep', () => { const r = world(); r.head = moved(r); const io = { ...r.io(), select: () => { throw new Error('map'); } }; const log = console.log; console.log = () => {}; try { return GT.planFor({ GITHUB_ACTIONS: 'true', GITHUB_EVENT_NAME: 'push', GITHUB_REF_NAME: REF, GITHUB_SHA: r.head, GITHUB_JOB: 'x', GITHUB_RUN_ID: '900', GITHUB_REPOSITORY: REPO, RUNNER_TEMP: tmp, HR_RELEASE_PROOFS: 'nightly-only' }, { io, stand: { history: { nightly: NIGHTLY(r) }, get: github([]), turn: ++turn } }).full === true; } finally { console.log = log; } });
  arm('P-base-none', 'a base that cannot be found is the full sweep', () => { const r = world(); const s = moved(r); r.main = r.commit(null, { [WF]: BASE }); return push(r, s).full === true; });
  arm('P-head-unreadable', 'a smoke.yml that cannot be read at HEAD is the full sweep, though nothing in the diff names it', () => { const r = world('bad'); return push(r, r.commit(r.p0, { 'src/x.js': '3' }), { runs: [green(1, r.p0)] }).full === true; });
  arm('P-key', 'a plan is cached for its own job, run, attempt, switch and range alone', () => {
    const r = world(); const s = moved(r); const nightly = NIGHTLY(r); const at = (env, job = 'x') => push(r, s, { job, nightly, runs: [green(1, r.p0)], env, deps: { turn: 'shared' } });
    const p = at({}); return !p.full && runs(p, 'c') === 'FULL' && runs(at({}, 'y'), 'd') === 'SKIP' && at({ GITHUB_RUN_ID: '901' }).said !== '' && at({ GITHUB_RUN_ATTEMPT: '2' }).said !== '' && at({ HR_RELEASE_PROOFS: '' }).said !== '' && at({ GITHUB_REF_NAME: 'next' }).said !== '' && at({ GITHUB_EVENT_NAME: 'workflow_dispatch' }).said !== '' && at({}).said === '';
  });
  const rehearse = (r, a, b, o = {}) => push(r, b, { env: { GITHUB_EVENT_NAME: 'workflow_dispatch', GITHUB_REF_NAME: 'lane/x', HR_MUTANT_GATE_RANGE: `${a}..${b}` }, history: null, get: () => { throw new Error('a rehearsal asks for no history'); }, ...o });
  arm('P-rehearse', 'a rehearsal of A..B is planned as a push measured from A: the moved step in full, nothing else', () => { const r = world(); const p = rehearse(r, r.p0, moved(r)); return !p.full && p.base === r.p0 && /a rehearsal of/.test(p.how) && runs(p, 'c') === 'FULL' && runs(p, 'a') === 'SKIP'; });
  arm('P-rehearse-frame', 'a rehearsal of a frame change is the full sweep', () => { const r = world(); return rehearse(r, r.p0, r.commit(r.p0, frameEdits.timeout)).full === true; });
  arm('P-rehearse-tip', 'a rehearsal reads the range\'s own tip, and registers the checkout\'s commands', () => { const r = world(); const tip = r.commit(r.p0, { 'tests/a.mjs': '1' }); const head = moved(r, tip); const p = push(r, head, { env: { GITHUB_EVENT_NAME: 'workflow_dispatch', GITHUB_REF_NAME: 'lane/x', HR_MUTANT_GATE_RANGE: `${r.p0}..${tip}` }, history: null }); return !p.full && p.changed.join() === 'tests/a.mjs' && runs(p, 'c') === 'SKIP' && p.registered.includes('node tests/c.mjs --mutate'); });
  arm('P-rehearse-bad', 'a range that is not two full shas is the full sweep', () => { const r = world(); const s = moved(r); return push(r, s, { env: { GITHUB_EVENT_NAME: 'workflow_dispatch', GITHUB_REF_NAME: 'lane/x', HR_MUTANT_GATE_RANGE: 'a..b' }, history: null }).full === true; });
  arm('P-extra', 'a guard outside the map is read for the diff on every command', () => { const r = world(); const p = push(r, r.commit(r.p0, { 'tests/a.mjs': '9' }), { runs: [green(1, r.p0)], deps: { extraGuards: ['bump-version.sh'] } }); return !p.full && !('bump-version.sh' in p.selected); });
  for (const k of ['HR_MUTANT_GATE_FILES', 'HR_GATE_HISTORY']) for (const v of ['', 'x', '{}']) arm(`HOOK-${k}-${v}`, `${k}='${v}' on a push is refused: the full sweep`, () => { const r = world(); const p = push(r, r.commit(r.p0, { 'src/x.js': '3' }), { runs: [green(1, r.p0)], env: { [k]: v } }); return p.full === true && p.why.startsWith(`${k} is set`); });
  arm('HOOK-off', 'neither hook set: the push is gated', () => { const r = world(); return !push(r, r.commit(r.p0, { 'src/x.js': '3' }), { runs: [green(1, r.p0)] }).full; });

  // ── what GitHub answers ───────────────────────────────────────────────────
  const answer = (gh, o = {}) => { const r = world(); return [r, push(r, moved(r), { runs: [green(1, r.p0)], gh, ...o })]; };
  arm('API-ok', 'a healthy answer is a base', () => { const [r, p] = answer({}); return !p.full && p.base === r.p0; });
  const bad = { 'another workflow file': { path: '.github/workflows/perf-measure.yml' }, 'another branch': { head_branch: 'lane/other' }, 'another repository': { repository: { full_name: 'o/r' } }, 'a fork': { head_repository: { full_name: 'fork/r' } }, 'no commit': { head_sha: undefined }, 'a short commit': { head_sha: 'abc' }, 'no id': { id: undefined }, 'no time': { created_at: 'x' }, 'an unknown status': { status: 'done' }, 'completed with no conclusion': { status: 'completed', conclusion: null }, 'an unknown conclusion': { conclusion: 'great' } };
  for (const [k, row] of Object.entries(bad)) arm(`API-${k}`, `a run that says ${k}: the full sweep`, () => answer({ row })[1].full === true);
  arm('API-repo', 'no repository in the environment: the full sweep', () => answer({}, { env: { GITHUB_REPOSITORY: undefined } })[1].full === true);
  for (const [k, row] of Object.entries({ 'a pull request': { event: 'pull_request' }, 'a schedule': { event: 'schedule' }, 'a run by hand': { event: 'workflow_dispatch' }, 'still going': { status: 'in_progress', conclusion: null }, 'a skipped run': { conclusion: 'skipped' }, 'a refused workflow file': { conclusion: 'startup_failure' } })) arm(`API-not-${k}`, `${k} is no green base, and the moved step still runs`, () => { const [r, p] = answer({ row }); return !p.full && p.base === r.root && runs(p, 'c') === 'FULL'; });
  arm('API-fork-pr', 'a fork\'s pull request from a branch of this name does not break the list', () => { const r = world(); const p = push(r, moved(r), { runs: [{ id: 3, sha: r.p0, event: 'pull_request', row: { head_repository: { full_name: 'fork/r' } } }, green(1, r.p0)] }); return !p.full && p.base === r.p0; });
  for (const c of ['success', 'failure', 'cancelled', 'timed_out']) arm(`API-run-${c}`, `a job green in a run that ended ${c} is a base`, () => { const [r, p] = answer({ row: { conclusion: c } }); return !p.full && p.base === r.p0; });
  for (const c of ['failure', 'cancelled', 'skipped', 'neutral', null]) arm(`API-job-${c}`, `a job that ended ${c} is no base`, () => { const [r, p] = answer({ jobRow: { conclusion: c } }); return !p.full && p.base === r.root; });
  arm('API-job-live', 'a job row still going is no base, whatever conclusion it carries', () => { const [r, p] = answer({ jobRow: { status: 'in_progress' } }); return !p.full && p.base === r.root; });
  arm('API-job-run', 'a job row of another run: the full sweep', () => answer({ jobRow: { run_id: 2 } })[1].full === true);
  arm('API-job-sha', 'a job row of another commit: the full sweep', () => answer({ jobRow: { head_sha: 'f'.repeat(40) } })[1].full === true);
  arm('API-two', 'two jobs of this name: the full sweep', () => answer({ jobs: (r) => ({ jobs: ['failure', 'success'].map((conclusion) => ({ name: 'x', status: 'completed', conclusion, run_id: r.id, head_sha: r.sha })) }) })[1].full === true);
  arm('API-cut', 'a list of jobs cut short of this one is no base', () => { const [r, p] = answer({ jobs: () => ({ jobs: [] }) }); return !p.full && p.base === r.root; });
  arm('API-nojobs', 'an answer with no jobs at all is no base', () => { const [r, p] = answer({ jobs: () => ({}) }); return !p.full && p.base === r.root; });
  arm('API-empty', 'an answer with no list of runs: the full sweep', () => answer({ list: {} })[1].full === true && answer({ list: { workflow_runs: null } })[1].full === true);
  arm('API-throws', 'a GitHub that cannot be read: the full sweep', () => { const r = world(); return push(r, moved(r), { get: () => { throw new Error('HTTP 502'); } }).full === true; });
  arm('API-jobs-throw', 'a job list that cannot be read: the full sweep', () => answer({ jobs: () => { throw new Error('HTTP 502'); } })[1].full === true);
  arm('API-sha-ref', 'a commit that is no full sha, though git would read it: the full sweep', () => answer({ row: { head_sha: 'HEAD' }, jobRow: { head_sha: 'HEAD' } })[1].full === true);
  arm('API-order', 'the newest green counts, whatever order GitHub lists them in', () => { const r = world(); const p1 = moved(r); const s = r.commit(p1, { 'src/x.js': '3' }); return push(r, s, { runs: [green(1, r.p0), green(2, p1)] }).base === p1; });
  arm('API-ask', 'the branch asked about is this one, by its whole name', () => { const r = world(); const asked = []; const g = github([green(1, r.p0)]); push(r, moved(r), { get: (p) => { asked.push(p); return g(p); } }); return asked[0].includes(`branch=${encodeURIComponent(REF)}&`); });
  const full = (row = {}, job = {}) => HI.lastFullGreen({ job: 'x', since: '2026-10-01T00:00:00Z', own: 9, repo: REPO, get: (p) => (/\/jobs/.test(p) ? { jobs: [{ name: 'x', conclusion: 'success', run_id: 3, head_sha: 'a'.repeat(40), ...job }] } : github([{ id: 3, sha: 'a'.repeat(40), conclusion: 'success', row }])(p)) });
  arm('FG-ok', 'a full green GitHub answers in full is one', () => (full() || {}).id === 3);
  for (const [k, row] of Object.entries({ path: { path: 'x.yml' }, fork: { head_repository: { full_name: 'f/r' } }, event: { event: 'workflow_dispatch' }, status: { status: 'in_progress', conclusion: null } })) arm(`FG-${k}`, `a full green whose ${k} is not a push of this workflow here proves nothing`, () => full(row) === null);
  arm('FG-job', 'a full green whose job row is another run\'s, or another commit\'s, proves nothing', () => full({}, { run_id: 4 }) === null && full({}, { head_sha: 'b'.repeat(40) }) === null);

  // ── tests/mutant-control.mjs, the plan's other reader ─────────────────────
  const LIST = [['tests/c.mjs', '--mutate'], ['tests/d.mjs', '--selftest']];
  const ctl = (plan) => CT.scopedControls(LIST, plan).map(([f]) => f).join();
  const reprove = (...guards) => ({ commands: {}, guards, steps: [] });
  arm('CT-1', 'a guard whose step moved is controlled, whichever job its step is in', () => ctl({ full: false, selected: {}, reprove: reprove('tests/d.mjs') }) === 'tests/d.mjs');
  arm('CT-2', 'the control\'s own step moved: every guard is controlled', () => ctl({ full: false, selected: {}, reprove: reprove(C) }) === 'tests/c.mjs,tests/d.mjs');
  arm('CT-3', 'the control\'s own file changed: every guard is controlled', () => ctl({ full: false, selected: { [C]: 'changed' }, reprove: reprove() }) === 'tests/c.mjs,tests/d.mjs');
  arm('CT-4', 'a touched guard is controlled beside a moved one, and nothing else', () => ctl({ full: false, selected: { 'tests/c.mjs': 'x' }, reprove: reprove('tests/z.mjs') }) === 'tests/c.mjs' && ctl({ full: false, selected: {}, reprove: reprove() }) === '');
  arm('CT-5', 'a plan that cannot say what moved controls everything; a proved commit controls nothing', () => ctl({ full: false, selected: {} }) === 'tests/c.mjs,tests/d.mjs' && ctl({ full: false, selected: {}, reprove: {} }) === 'tests/c.mjs,tests/d.mjs' && ctl({ full: false, selected: {}, proved: { id: 1 } }) === '');
  arm('CT-6', 'a full plan, no plan and a plan with no selection control everything', () => [{ full: true }, { full: true, selected: {}, reprove: reprove() }, null, { full: false, reprove: reprove() }].every((p) => ctl(p) === 'tests/c.mjs,tests/d.mjs'));
  const CSTEP = STEP('Mutant control', [`node ${C}`, `node tools/mutant-gate.mjs node ${C} --selftest`]);
  arm('CT-7', 'a release red on its control, then the control step alone moved: every guard is controlled (x was green, y was red)', () => { const r = world(WFT([x(A, B), y(CC, DD, CSTEP), z(), night()])); const p0 = r.commit(r.root, { 'tests/c.mjs': 'vacuous' }); const p1 = r.commit(p0, { [WF]: WFT([x(A, B, CSTEP), y(CC, DD), z(), night()]) }); return ctl(push(r, p1, { runs: [green(1, p0, { y: 'failure' })] })) === 'tests/c.mjs,tests/d.mjs'; });
  arm('CT-8', 'a guard\'s step moved between two other jobs: the job that holds the control controls it', () => { const r = world(); return ctl(push(r, moved(r), { job: 'z', runs: [green(1, r.p0)] })) === 'tests/c.mjs'; });
  arm('CT-9', 'a step the nightly left red beside the control is controlled where it lives now', () => { const r = world(); const p1 = moved(r); return ctl(push(r, r.commit(p1, { 'src/x.js': '3' }), { runs: [green(2, p1)], nightly: NIGHTLY(r, { ...ALLOK, y: 'failure' }) })) === 'tests/c.mjs'; });

  // ── the gate's own answer ─────────────────────────────────────────────────
  const probeFile = join(tmp, 'probe.mjs');
  const gate = (r, sha, o = {}) => {
    r.head = sha;
    const e = { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, GITHUB_ACTIONS: 'true', GITHUB_EVENT_NAME: 'push', GITHUB_REF_NAME: REF, GITHUB_SHA: sha, GITHUB_JOB: 'x', GITHUB_RUN_ID: '900', GITHUB_REPOSITORY: REPO, RUNNER_TEMP: tmp, HR_RELEASE_PROOFS: 'nightly-only' };
    const said = []; const [l, er] = [console.log, console.error]; console.log = (...a) => said.push(a.join(' ')); console.error = (...a) => said.push(a.join(' '));
    try { return [GT.gate(['node', probeFile.replace(/\\/g, '/'), '--mutate'], e, { io: r.io(), stand: { history: { nightly: NIGHTLY(r) }, get: github([green(1, r.p0)]), turn: ++turn, ...o.stand } }), said.join('\n')]; } finally { console.log = l; console.error = er; }
  };
  arm('EX-0', 'a full plan hands a guard no scope and returns its exit code', () => { const r = world(); return gate(r, r.commit(r.p0, frameEdits.timeout))[0] === 6; });
  arm('EX-1', 'a push that loses a step is red in every gated proof, after it ran', () => { const r = world(); writeFileSync(`${probeFile}.zero`, ''); try { const [code, said] = gate(r, r.commit(r.p0, { [WF]: WFT([x(A), y(CC, DD), z(), night(B)]) })); return code === 1 && /RED — a push to a release or next no longer runs 2 command/.test(said) && /RUN /.test(said); } finally { rmSync(`${probeFile}.zero`); } });
  arm('EX-2', 'a green proof on a push that loses nothing is green', () => { const r = world(); writeFileSync(`${probeFile}.zero`, ''); try { return gate(r, r.commit(r.p0, frameEdits.timeout))[0] === 0; } finally { rmSync(`${probeFile}.zero`); } });
  arm('EX-3', 'a touched proof gets its scope; one re-proved in full gets none', () => {
    const r = world(); const key = `node ${probeFile.replace(/\\/g, '/')} --mutate`;
    const scoped = gate(r, r.p0, { stand: { files: ['x'] } })[0]; /* a stand-in diff that touches nothing: skipped */
    const t = (o) => { const p = { full: false, selected: { [probeFile.replace(/\\/g, '/')]: 'changed' }, changed: [], reprove: { commands: o ? { [key]: 'moved' } : {}, guards: [], steps: [] } }; return GT.decide(key, p); };
    return scoped === 0 && t(true).inFull === true && !t(false).inFull;
  });
  arm('EX-4', 'a command no job registers is run with no scope', () => { const r = world(); return gate(r, r.commit(r.p0, { 'src/x.js': '3' }))[0] === 6; });
  arm('LL-1', 'what a lost step is told names it, and none is nothing', () => GT.lostLine([]) === '' && GT.lostLine(undefined) === '' && /no longer runs 4 command\(s\).*: a \| b \| c \| …/.test(GT.lostLine(['a', 'b', 'c', 'd'])));
  const ng = (texts, env = {}) => GT.nightlyGate({ GITHUB_ACTIONS: 'true', GITHUB_EVENT_NAME: 'push', GITHUB_REF_NAME: REF, HR_RELEASE_PROOFS: 'nightly-only', ...env }, { history: { nightly: { at: new Date().toISOString(), id: 5, sha: 's', jobs: {} } }, base: () => ({ sha: 'b' }), git: { isAncestor: () => true, filesBetween: () => [] }, texts: () => texts });
  arm('NG-1', 'the nightly gate: a release that loses a step since its base is BLOCKED, whatever its last push did', () => { const r = ng([BASE, WFT([x(A), y(CC, DD), z(), night(B)])]); return !r.ok && /no longer runs 2 command/.test(r.why); });
  arm('NG-2', 'the nightly gate: one that loses nothing is open, and a smoke.yml that cannot be read is BLOCKED', () => ng([BASE, MOVE]).ok && !ng([BASE, 'bad']).ok && !ng(['bad', BASE]).ok);

  const ngStep = (r, sha, ok, env = {}) => {
    r.head = sha; const [l, er] = [console.log, console.error]; console.log = () => {}; console.error = () => {};
    const e = { GITHUB_ACTIONS: 'true', GITHUB_EVENT_NAME: 'push', GITHUB_REF_NAME: REF, GITHUB_SHA: sha, GITHUB_JOB: 'z', GITHUB_RUN_ID: '900', GITHUB_REPOSITORY: REPO, RUNNER_TEMP: tmp, HR_RELEASE_PROOFS: 'nightly-only', ...env };
    try { return GT.nightlyStep(e, { o: { history: { nightly: { at: new Date().toISOString(), id: 5, sha: 's', jobs: {} } }, base: () => ({ sha: 'b' }), git: { isAncestor: () => ok, filesBetween: () => ['x.js'] }, texts: () => [BASE, BASE] }, deps: { io: r.io(), stand: { history: { nightly: NIGHTLY(r) }, get: github([green(1, r.p0)]), turn: ++turn } } }); } finally { console.log = l; console.error = er; }
  };
  arm('NG-3', 'the "Nightly gate" step: 0 when the gate is open, 1 when it is not', () => { const r = world(); const s = r.commit(r.p0, { 'src/x.js': '3' }); return ngStep(r, s, true) === 0 && ngStep(r, s, false) === 1; });
  arm('NG-4', 'the "Nightly gate" step is red on a push that loses a step, under any HR_RELEASE_PROOFS', () => ['nightly-only', 'plain-only', ''].every((v) => { const r = world(); return ngStep(r, r.commit(r.p0, { [WF]: WFT([x(A), y(CC, DD), z(), night(B)]) }), true, { HR_RELEASE_PROOFS: v }) === 1; }));

  // ── the real smoke.yml ────────────────────────────────────────────────────
  const real = () => readFileSync(join(root, WF), 'utf8').replace(/\r\n/g, '\n');
  let memo = null;
  const realMove = () => {
    if (memo) return memo;
    const t = real(); const jobs = [...W.workflowShape(t).jobs]; const proofs = (j) => [...j.steps.values()].filter((s) => s.cmds.some((c) => /--(?:mutate|selftest)/.test(c))).map((s) => s.name);
    const [from, fj] = jobs.find(([, j]) => W.runsOnPush(j) && proofs(j).length >= 2); const step = proofs(fj).pop(); const [to] = jobs.find(([id, j]) => id !== from && W.runsOnPush(j) && proofs(j).length);
    const lines = t.split('\n'); const end = (ls, id) => { const at = ls.indexOf(`  ${id}:`); const k = ls.findIndex((l, i) => i > at && /^ {0,2}\S/.test(l)); return k < 0 ? ls.length : k; };
    const open = lines.findIndex((l, i) => i > lines.indexOf(`  ${from}:`) && l === `      - name: ${step}`); const close = lines.findIndex((l, i) => i > open && /^ {0,6}\S/.test(l));
    const into = (id) => { const rest = [...lines.slice(0, open), ...lines.slice(close)]; const e = end(rest, id); return [...rest.slice(0, e), ...lines.slice(open, close), ...rest.slice(e)].join('\n'); };
    memo = { t, jobs: jobs.map(([id]) => id), from, to, step, head: into(to), off: into(jobs.find(([, j]) => !W.runsOnPush(j) && j.if !== undefined)[0]) };
    return memo;
  };
  arm('REAL-1', 'the real smoke.yml is read step by step, and every gated proof of it is registered in its job', () => { const t = real(); const s = W.workflowShape(t); const n = [...s.jobs.keys()].reduce((k, j) => k + W.registeredIn(t, j).length, 0); return s.jobs.size > 80 && n === GT.registeredProofs(t).filter((p) => p.cmd.startsWith('node tools/mutant-gate.mjs ')).length && n > 500; });
  arm('REAL-2', 'the real smoke.yml, one proof step moved: its new job re-proves that step alone, the others nothing', () => { const m = realMove(); const r = d(m.head, m.to, m.t); return only(r, [m.step]) && r.steps[0].why === `moved here from job ${m.from}` && m.jobs.filter((j, i) => j !== m.to && (j === m.from || i % 9 === 0)).every((j) => only(d(m.head, j, m.t), [])); });
  arm('REAL-3', 'the real smoke.yml, the same move and that job\'s timeout raised: the full sweep', () => { const m = realMove(); const t = m.head.replace(new RegExp(`(\\n  ${m.to}:\\n(?: {4}.*\\n)*? {4}timeout-minutes: )(\\d+)`), (_, p, n) => `${p}${Number(n) + 1}`); return t !== m.head && [m.from, m.to].every((j) => d(t, j, m.t).full); });
  arm('REAL-4', 'the real smoke.yml, that step moved into a job a push does not run: the full sweep, and it is lost', () => { const m = realMove(); const r = d(m.off, m.from, m.t); return r.full && r.lost.length > 0; });
  return out;
}

// ── the mutants: one rule out of the source each ────────────────────────────
/** [the arm that goes red, the rule taken out, the file, from, to]. `from` must stand in the file exactly once. */
export const MUTANTS = [];
const mut = (id, label, file, from, to) => MUTANTS.push([id, label, file, from, to]);
const R = String.raw;

// tools/lib/workflow-delta.mjs: the reader
mut('F-prefix', 'an env prefix on a command is accepted', D, R`const PLAIN_CMD = /^(?:node tools`, R`const PLAIN_CMD = /^(?:[A-Z_]+=\S+ )*(?:node tools`);
mut('SP-pdot', 'a path segment may be a dot', D, R`(?:node (?:tests|tools)(?:\/\w[\w.-]*)+\.m?js`, R`(?:node (?:tests|tools)(?:\/[\w.-]+)+\.m?js`);
mut('SP-pup', 'a path segment may be two dots', D, R`(?:node (?:tests|tools)(?:\/\w[\w.-]*)+\.m?js`, R`(?:node (?:tests|tools)(?:\/(?:\w[\w.-]*|\.\.))+\.m?js`);
mut('SP-pslash', 'a path segment may be empty', D, R`(?:node (?:tests|tools)(?:\/\w[\w.-]*)+\.m?js`, R`(?:node (?:tests|tools)(?:\/+\w[\w.-]*)+\.m?js`);
mut('SP-src', 'a script anywhere is a guard', D, R`(?:node (?:tests|tools)(?:\/`, R`(?:node (?:tests|tools|src)(?:\/`);
mut('SP-ext', 'a guard needs no extension', D, R`)+\.m?js|bash`, R`)+(?:\.m?js)?|bash`);
mut('SP-sh', 'a second command is an argument (a wrapper)', D, R`(?: --[a-z][\w-]*(?:=[\w./:,@%+-]+)?)*$/;`, R`(?: (?:node|bash)? ?[\w./=:,@%+-]+)*$/;`);
mut('SP-mjs', 'a bare word is an argument', D, R`(?: --[a-z][\w-]*(?:=[\w./:,@%+-]+)?)*$/;`, R`(?: [\w./=:,@%+-]+)*$/;`);
mut('SP-word', 'a bare word is an argument (one word)', D, R`(?: --[a-z][\w-]*(?:=[\w./:,@%+-]+)?)*$/;`, R`(?: (?:--)?[a-z][\w-]*(?:=[\w./:,@%+-]+)?)*$/;`);
mut('SP-shortflag', 'a one-dash flag is an argument', D, R`(?: --[a-z][\w-]*(?:=`, R`(?: --?[a-z][\w-]*(?:=`);
mut('SP-flagword', 'a flag\'s value may hold shell syntax', D, R`(?:=[\w./:,@%+-]+)?)*$/;`, R`(?:=\S+)?)*$/;`);
mut('SP-lead', 'a path may start with ./', D, R`(?:node (?:tests|tools)(?:`, R`(?:node (?:\.\/)?(?:tests|tools)(?:`);
mut('SP-flags', 'node may carry flags before the guard', D, R`)?(?:node (?:tests|tools)`, R`)?(?:node (?:-\S+ )?(?:tests|tools)`);
mut('SP-bashmjs', 'bash may run a module', D, R`)*\w[\w.-]*\.sh)`, R`)*\w[\w.-]*\.(?:sh|mjs))`);
mut('F-tail-or-true', 'a command may carry any tail', D, R`(?: --[a-z][\w-]*(?:=[\w./:,@%+-]+)?)*$/;`, R`(?: .*)?$/;`);
mut('F-tail-pipe', 'a command may end in a pipe', D, R`?)*$/;
const CANCELLED`, R`?)*(?: \| .*)?$/;
const CANCELLED`);
mut('F-npx', 'a command may be any program', D, R`)?(?:node (?:tests`, R`)?(?:npx .*|node (?:tests`);
mut('SM-19', 'a bash guard is not a guard command', D, R`|bash (?:(?:tests|tools)\/)?(?:\w[\w.-]*\/)*\w[\w.-]*\.sh)`, R`)`);
mut('SM-19', 'a .js guard is not a guard command', D, R`)+\.m?js|bash`, R`)+\.mjs|bash`);
mut('F-new-if', 'any if: is the one a guard step may carry', D, R`const cond = rest[0] === CANCELLED ? rest.shift() : '';`, R`const cond = /^ {8}if: /.test(rest[0] || '') ? rest.shift() : '';`);
mut('SM-1', 'no if: is the one a guard step may carry', D, R`const cond = rest[0] === CANCELLED ? rest.shift() : '';`, R`const cond = '';`);
mut('F-run-first', 'other keys before run: are skipped', D, R`const run = /^ {8}run: (.+)$/.exec(rest.shift() || '');`, R`while (rest.length && !/^ {8}run: /.test(rest[0])) rest.shift(); const run = /^ {8}run: (.+)$/.exec(rest.shift() || '');`);
mut('F-no-name', 'a step needs no name', D, R`const name = /^ {6}- name: (\S.*)$/.exec(first);`, R`const name = /^ {6}- (?:name|run): (\S.*)$/.exec(first); if (/^ {6}- run: /.test(first)) rest.unshift(first.replace('      - ', '        '));`);
mut('SM-21', 'a blank line in a step\'s block is a command', D, R`const body = rest.filter(Boolean);`, R`const body = rest;`);
mut('F-in-comment', 'a comment line in a run: block is dropped', D, R`const body = rest.filter(Boolean);`, R`const body = rest.filter((l) => l && !/^ *#/.test(l));`);
mut('F-continued', 'a continued line is joined', D, R`const body = rest.filter(Boolean);`, R`const body = rest.filter(Boolean).join('\n').replace(/ \\\n +/g, ' ').split('\n');`);
mut('F-fold', 'a run: > block is read as |', D, R`const cmds = run[1] === '|' ? body`, R`const cmds = /^[|>]$/.test(run[1]) ? body`);
mut('F-strip', 'a run: |- block is read as |', D, R`const cmds = run[1] === '|' ? body`, R`const cmds = /^\|-?$/.test(run[1]) ? body`);
mut('F-deeper', 'lines at any depth inside run: | are commands', D, R`l.replace(/^ {10}(?=\S)/, '')`, R`l.trim()`);
mut('F-after-block', 'keys after a run: | block are ignored', D, R`body.map((l) => l.replace(/^ {10}(?=\S)/, ''))`, R`body.filter((l) => /^ {10}/.test(l)).map((l) => l.replace(/^ {10}(?=\S)/, ''))`);
mut('F-after-one', 'keys after a one-line run: are ignored', D, R`: [run[1], ...body];`, R`: [run[1]];`);
mut('F-empty-run', 'a step with no command is a guard step', D, R`return cmds.length && cmds.every(`, R`return cmds.every(`);
mut('F-tail-semi', 'one plain command makes a guard step', D, R`cmds.every((c) => PLAIN_CMD.test(c) && ![SELF, ...SETUP].includes(guardFileOf(c)))`, R`(PLAIN_CMD.test(cmds[0]) || PLAIN_CMD.test(cmds[0].replace(/ ; true| ;.*/, '')))`);
mut('F-gate-self', 'the gate\'s own steps can move', D, R`![SELF, ...SETUP].includes(`, R`![...SETUP].includes(`);
mut('F-setup-step', 'the snapshot\'s step can move', D, R`![SELF, ...SETUP].includes(`, R`![SELF].includes(`);
for (const [k, from, to] of [['R-nbsp', '[\\p{Z}\\p{C}\\uFFFD]', '[\\p{Zl}\\p{Zp}\\p{C}\\uFFFD]'], ['R-ls', '[\\p{Z}\\p{C}\\uFFFD]', '[\\p{Zs}\\p{Zp}\\p{C}\\uFFFD]'], ['R-ps', '[\\p{Z}\\p{C}\\uFFFD]', '[\\p{Zs}\\p{Zl}\\p{C}\\uFFFD]'], ['R-nel', '[\\p{Z}\\p{C}\\uFFFD]', '[\\p{Z}\\p{Cf}\\uFFFD]'], ['R-bom', '[\\p{Z}\\p{C}\\uFFFD]', '[\\p{Z}\\p{Cc}\\uFFFD]'], ['R-broken', '\\p{C}\\uFFFD]', '\\p{C}]'], ['R-tab', '(?![ \\n])', '(?![ \\n\\t])'], ['R-cr', '(?![ \\n])', '(?![ \\n\\r])']]) mut(k, `a character is not refused (${k})`, D, from, to);
mut('R-ideo', 'only the first refused kind is looked for', D, R`(?![ \n])[\p{Z}\p{C}\uFFFD]`, R`(?![ \n])[\u00a0\u1680\p{Zl}\p{Zp}\p{C}\uFFFD]`);
mut('R-nbsp-cmd', 'no character is refused', D, R`if (odd) throw new Error(`, R`if (false) throw new Error(`);
mut('SM-10', 'CRLF is not read as LF', D, R`String(text).replace(/\r\n/g, '\n')`, R`String(text)`);
mut('R-cr-key', 'every CR is dropped, a lone one too', D, R`String(text).replace(/\r\n/g, '\n')`, R`String(text).replace(/\r/g, '')`);
mut('V-sq', 'a single-quoted value may run on', D, R`^(?:'(?:[^']|'')*'(?: +#.*)?|`, R`^(?:'(?:[^']|'')*'?(?: +#.*)?|`);
mut('V-dq', 'a double-quoted value may run on', D, R`|"(?:[^"\\]|\\.)*"(?: +#.*)?|`, R`|"(?:[^"\\]|\\.)*"?(?: +#.*)?|`);
mut('V-after-quote', 'words may follow a quoted value', D, R`^(?:'(?:[^']|'')*'(?: +#.*)?|`, R`^(?:'(?:[^']|'')*'.*|`);
mut('V-after-dquote', 'words may follow a double-quoted value', D, R`|"(?:[^"\\]|\\.)*"(?: +#.*)?|`, R`|"(?:[^"\\]|\\.)*".*|`);
mut('V-flow', 'a flow list may run on', D, R`|'[^']*')*\](?: +#.*)?|`, R`|'[^']*')*\]?(?: +#.*)?|`);
mut('V-after-flow', 'words may follow a flow list', D, R`|'[^']*')*\](?: +#.*)?|`, R`|'[^']*')*\].*|`);
mut('V-map', 'a flow mapping is read', D, R`[^\s'"[\]{}&*!|>%@`, R`[^\s'"[\]}&*!|>%@`);
mut('V-anchor', 'an anchor is read', D, R`[^\s'"[\]{}&*!|>%@`, R`[^\s'"[\]{}*!|>%@`);
mut('V-alias', 'an alias is read', D, R`[^\s'"[\]{}&*!|>%@`, R`[^\s'"[\]{}&!|>%@`);
mut('V-tag', 'a tag is read', D, R`[^\s'"[\]{}&*!|>%@`, R`[^\s'"[\]{}&*|>%@`);
mut('V-keep-mark', 'a keep mark is read (as plain words)', D, R`[^\s'"[\]{}&*!|>%@`, R`[^\s'"[\]{}&*!>%@`);
mut('V-reserved', 'a reserved indicator is read', D, R`{}&*!|>%@` + '`,#', R`{}&*!|>%` + '`,#');
mut('V-keep-mark', 'a keep mark is read', D, R`const BLOCK = /^[|>]-?(?`, R`const BLOCK = /^[|>][-+]?(?`);
mut('V-indent-mark', 'an indent mark is read', D, R`const BLOCK = /^[|>]-?(?`, R`const BLOCK = /^[|>]-?\d?(?`);
mut('V-ok', 'a strip mark is not a block', D, R`const BLOCK = /^[|>]-?(?`, R`const BLOCK = /^[|>](?`);
mut('V-ok', 'a block header with a comment after it is not one', D, R`const BLOCK = /^[|>]-?(?: +#.*)?$/;`, R`const BLOCK = /^[|>]-?$/;`);
mut('V-ok', 'a folded block is not one', D, R`const BLOCK = /^[|>]-?(?`, R`const BLOCK = /^[|]-?(?`);
mut('V-colon', 'a plain value may hold ": "', D, R`,#?:-](?:(?!: | #).)*(?<!:)(?: +#.*)?|`, R`,#?:-](?:(?! #).)*(?<!:)(?: +#.*)?|`);
mut('V-colon-end', 'a plain value may end in ":"', D, R`,#?:-](?:(?!: | #).)*(?<!:)(?: +#.*)?|`, R`,#?:-](?:(?!: | #).)*(?: +#.*)?|`);
mut('V-ok', 'a value may not start with a dash and a letter', D, R`|[-:?][^\s](?:(?!: | #).)*(?<!:)(?: +#.*)?)$/;`, R`)$/;`);
mut('DUP-new', 'two steps of one name: the second wins', D, 'if (s && job.steps.has(s.name)) throw new Error(', 'if (false) throw new Error(');
mut('F-install', 'frame steps are not compared', D, R`else { frame.push(...step); job.body.push(...step); }`, R`else { frame.push(step[0]); job.body.push(...step); }`);
mut('OFF-5', 'frame steps are not read for what a push loses', D, R`else { frame.push(...step); job.body.push(...step); }`, R`else { frame.push(...step); }`);
mut('F-above', 'frame steps have no place in the order', D, "job.order.push(s ? s.name : `frame ${step[0]}`);", 'if (s) job.order.push(s.name);');
mut('F-order', 'guard steps have no place in the order', D, "job.order.push(s ? s.name : `frame ${step[0]}`);", "if (!s) job.order.push(`frame ${step[0]}`);");
mut('F-heredoc', 'the lines of a block are read without their depth', D, R`for (; blanks > 0; blanks--) put(''); put(raw); continue; }`, R`for (; blanks > 0; blanks--) put(''); put(raw.trim()); continue; }`);
mut('SM-1', 'block scalars are not recognised', D, R`if (opens) block = m[1] ? indent + 2 : indent;`, R`if (opens) block = -1;`);
mut('F-heredoc-blank', 'blank lines inside a block are dropped', D, R`for (; blanks > 0; blanks--) put(''); put(raw)`, R`blanks = 0; put(raw)`);
mut('F-space-line', 'a line of spaces in a block is a blank line', D, R`if (raw.length === indent && !deeper) { blanks++; continue; }`, R`if (raw.length === indent) { blanks++; continue; }`);
mut('F-heredoc-space', 'the lines of a block lose their trailing spaces', D, R`put(''); put(raw); continue; }`, R`put(''); put(raw.replace(/ +$/, '')); continue; }`);
mut('SM-5b', 'blank lines at the end of a block are content', D, R`block = -1; blanks = 0;
    }`, R`for (; blanks > 0; blanks--) put(''); block = -1;
    }`);
mut('R-trail', 'trailing spaces are content everywhere', D, R`const line = raw.replace(/ +$/, '');`, R`const line = raw;`);
mut('SM-5b', 'blank lines are content', D, R`if (!line) continue;`, R`if (!line) { put(line); continue; }`);
mut('SM-5', 'comments are content', D, R`if (line[indent] === '#') { if (indent > 6) put(line); continue; }`, R`if (line[indent] === '#') { put(line); continue; }`);
mut('F-comment-deep', 'a comment at any depth is dropped', D, R`if (line[indent] === '#') { if (indent > 6) put(line); continue; }`, R`if (line[indent] === '#') continue;`);
mut('V-plain', 'a line that is no key and no item is read', D, R`if (!m || (m[2] === undefined && !m[1])) no(`, R`if (!m) no(`);
mut('V-item-block', 'a list item may be a block', D, R`if (opens ? key === undefined : value`, R`if (opens ? false : value`);
mut('V-anchor', 'no value is refused', D, R`: value && !VALUE.test(value)) no(`, R`: false) no(`);
mut('V-dup-job', 'two jobs of one id: the second wins', D, R`if (!id || jobs.has(id[1])) no(`, R`if (!id) no(`);
mut('V-job-junk', 'a job line that is no id is passed over', D, R`if (!id || jobs.has(id[1])) no('a new job id was expected');`, R`if (!id) continue; if (jobs.has(id[1])) no('a new job id was expected');`);
mut('SM-1', 'the jobs are not found', D, R`{ inJobs = line === 'jobs:'; inSteps = false; }`, R`{ inJobs = false; inSteps = false; }`);
mut('OFF-4', 'a job\'s if: is not read', D, R`if (key === 'if' || key === 'needs') {`, R`if (key === 'needs') {`);
mut('OFF-9', 'a job\'s needs: does not matter', D, R`(job.if === PUSH_IF && job.needs === PUSH_NEEDS)`, R`(job.if === PUSH_IF)`);
mut('OFF-9', 'any if: runs on a push', D, R`(job.if === PUSH_IF && job.needs === PUSH_NEEDS)`, R`(job.needs === PUSH_NEEDS)`);
mut('OFF-9', 'a job with no if: runs on a push, whatever it needs', D, R`(job.if === undefined && job.needs === undefined)`, R`(job.if === undefined)`);
mut('OFF-9', 'a job with no needs: runs on a push, whatever its if:', D, R`(job.if === undefined && job.needs === undefined)`, R`(job.needs === undefined)`);
mut('V-twice-if', 'two if: keys on one job: the second wins', D, 'if (job[key] !== undefined) no(`two ${key}: keys on one job`); job[key] = value;', 'job[key] = value;');
mut('PV-6', 'a quoted or commented uses: is not read', D, R`if (key === 'uses' && /^['"]?\.\//.test(value)) uses.add(value.replace(/ +#.*$/, '').replace(/^['"]?\.\//, '').replace(/['"]$/, '').replace(/\/+$/, ''));`, R`if (key === 'uses' && /^\.\//.test(value)) uses.add(value.replace(/^\.\//, ''));`);
mut('PV-5', 'no uses: is read', D, R`if (key === 'uses' && `, R`if (false && `);
mut('F-no-step', 'a line under steps: that is no step is read', D, R`if (inSteps && indent > 4 && !step && !line.startsWith('      - ')) no('a step was expected');`, R`if (inSteps && indent > 4 && !step && !line.startsWith('      - ')) continue;`);
mut('V-step-depth', 'a line at a step\'s depth belongs to the step before it', D, R`if (indent <= 6) close();`, R`if (indent <= 4 || line.startsWith('      - ')) close();`);
mut('V-dash-key', 'a `- key: |` block starts at the dash', D, R`block = m[1] ? indent + 2 : indent;`, R`block = indent;`);
mut('F-last', 'the last step of the file is lost', D, R`  close();
  if (!jobs.size)`, R`  if (!jobs.size)`);
mut('SM-7c', 'a file with no jobs is read', D, R`if (!jobs.size) throw new Error('no jobs: block');`, R``);

// the delta
mut('SM-7', 'an unreadable HEAD is no change', D, R`try { a = workflowShape(baseText); b = workflowShape(headText); } catch (e) {`, R`try { a = workflowShape(baseText); try { b = workflowShape(headText); } catch { b = a; } } catch (e) {`);
mut('SM-7b', 'an unreadable BASE is no change', D, R`try { a = workflowShape(baseText); b = workflowShape(headText); } catch (e) {`, R`try { b = workflowShape(headText); try { a = workflowShape(baseText); } catch { a = b; } } catch (e) {`);
mut('SM-7', 'a file that cannot be read keeps the base', D, R`{ return { full: true, why: ` + '`smoke.yml could not', R`{ return { full: false, why: ` + '`smoke.yml could not');
mut('F-end-key', 'lines added at the end are not compared', D, R`const n = Math.max(a.frame.length, b.frame.length);`, R`const n = a.frame.length;`);
mut('F-job-cut', 'lines removed from the end are not compared', D, R`const n = Math.max(a.frame.length, b.frame.length);`, R`const n = b.frame.length;`);
mut('F-double', 'the frame is compared as a set', D, R`for (let i = 0; i < n; i++) if (a.frame[i] !== b.frame[i]) return`, R`const SA = new Set(a.frame); const SB = new Set(b.frame); for (let i = 0; i < n; i++) if ((a.frame[i] !== undefined && !SB.has(a.frame[i])) || (b.frame[i] !== undefined && !SA.has(b.frame[i]))) return`);
mut('F-swap', 'the frame is compared sorted', D, R`const n = Math.max(a.frame.length, b.frame.length);`, R`a.frame.sort(); b.frame.sort(); const n = Math.max(a.frame.length, b.frame.length);`);
mut('F-env', 'the frame is not compared', D, R`if (a.frame[i] !== b.frame[i]) return`, R`if (false) return`);
mut('SM-6', 'a job not in the file is judged', D, 'if (!b.jobs.has(job)) return full(`job ${job} is not in smoke.yml`);', '');
mut('F-order', 'the order of the kept steps does not matter', D, R`if (kept(ja, jb) !== kept(jb, ja)) return`, R`if (false) return`);
mut('F-order-other', 'the order is checked only in the job asked about', D, R`if (kept(ja, jb) !== kept(jb, ja)) return`, R`if (id === job && kept(ja, jb) !== kept(jb, ja)) return`);
mut('F-above', 'the order of frame steps against guard steps does not matter', D, R`x.startsWith('frame ') || other.steps.has(x)`, R`other.steps.has(x)`);
mut('SM-1', 'a step that left or came is an order change', D, R`j.order.filter((x) => x.startsWith('frame ') || other.steps.has(x)).join`, R`j.order.join`);
mut('F-kept-bare', 'a kept step\'s if: dropped is no change', D, R`if (was && was.cond !== s.cond) return`, R`if (!old && was && was.cond !== s.cond) return`);
mut('F-moved-bare', 'a moved step\'s if: dropped is no change', D, R`if (was && was.cond !== s.cond) return`, R`if (old && old.cond !== s.cond) return`);
mut('F-moved-bare', 'a changed if: counts only in the job asked about', D, R`if (was && was.cond !== s.cond) return`, R`if (id === job && was && was.cond !== s.cond) return`);
mut('SM-15', 'commands are compared as a set', D, R`old.cmds.join('\n') === s.cmds.join('\n')`, R`[...old.cmds].sort().join('\n') === [...s.cmds].sort().join('\n')`);
mut('SM-16', 'only the proof commands are compared', D, R`old.cmds.join('\n') === s.cmds.join('\n')`, R`old.cmds.filter(isProofCommand).join('\n') === s.cmds.filter(isProofCommand).join('\n')`);
mut('SM-3', 'a changed step: only when the command count moved', D, R`old.cmds.join('\n') === s.cmds.join('\n')`, R`old.cmds.length === s.cmds.length`);
mut('SM-3', 'a changed step is no change', D, R`if (old && old.cmds.join('\n') === s.cmds.join('\n')) continue;`, R`if (old) continue;`);
mut('SM-2', 'a kept step is re-proved too', D, R`if (old && old.cmds.join('\n') === s.cmds.join('\n')) continue;`, R``);
mut('SM-4', 'a new step is no change', D, R`if (old && old.cmds.join('\n') === s.cmds.join('\n')) continue;`, R`if (!was || (old && old.cmds.join('\n') === s.cmds.join('\n'))) continue;`);
mut('SM-1', 'a step that only changed jobs is no change', D, R`if (old && old.cmds.join('\n') === s.cmds.join('\n')) continue;`, R`if (was && was.cmds.join('\n') === s.cmds.join('\n')) continue;`);
mut('SM-12', 'a step that moved and changed is no change', D, R`if (old && old.cmds.join('\n') === s.cmds.join('\n')) continue;`, R`if ((old && old.cmds.join('\n') === s.cmds.join('\n')) || (from && was.cmds.join('\n') !== s.cmds.join('\n'))) continue;`);
mut('SM-13', 'a renamed step is no change', D, R`if (old && old.cmds.join('\n') === s.cmds.join('\n')) continue;`, R`if ((old && old.cmds.join('\n') === s.cmds.join('\n')) || (!old && [...ja.steps.values()].some((q) => q.cmds.join('\n') === s.cmds.join('\n')))) continue;`);
mut('SM-14', 'a copied step is no change', D, R`if (old && old.cmds.join('\n') === s.cmds.join('\n')) continue;`, R`if ((old && old.cmds.join('\n') === s.cmds.join('\n')) || (from && b.jobs.get(from[0]).steps.has(name))) continue;`);
mut('OFF-8', 'a step in a job a push does not run is moved like any other', D, R`if (!runsOnPush(jb)) return full(`, R`if (false) return full(`);
mut('SM-11', 'only the first proof of a moved step is re-proved', D, R`proofs: s.cmds.filter(isProofCommand) });`, R`proofs: s.cmds.filter(isProofCommand).slice(0, 1) });`);
mut('SM-11', 'only --mutate is re-proved', D, R`proofs: s.cmds.filter(isProofCommand) });`, R`proofs: s.cmds.filter((c) => /--mutate/.test(c)) });`);
mut('SM-11', 'only the first moved step of a job is re-proved', D, R`      moved.push({ job: id, step: name`, R`      if (!moved.length) moved.push({ job: id, step: name`);
mut('RP-3', 'a moved step\'s plain runs are not in the plan', D, R`cmds: s.cmds, proofs:`, R`cmds: s.cmds.filter(isProofCommand).slice(1), proofs:`);
mut('SM-17', 'only the asked job\'s moved steps are known', D, R`const steps = moved.filter((m) => m.job === job);`, R`const steps = moved.filter((m) => m.job === job); moved.length = 0; moved.push(...steps);`);
mut('SM-2', 'every job re-proves the moved step', D, R`const steps = moved.filter((m) => m.job === job);`, R`const steps = moved;`);
mut('DEL-5', 'a deleted step is no change', D, R`if (gone && !moved.some((m) => m.step === s.name) && !s.cmds.every((c) => nowRun.has(runKey(c)))) return`, R`if (false) return`);
mut('SM-12', 'a moved step that changed is a deleted one', D, R`if (gone && !moved.some((m) => m.step === s.name) && !s.cmds`, R`if (gone && !s.cmds`);
mut('SM-13', 'a renamed step is a deleted one', D, R` && !s.cmds.every((c) => nowRun.has(runKey(c)))) return`, R`) return`);
mut('DEL-6', 'a step one of whose commands still runs is not deleted', D, R`!s.cmds.every((c) => nowRun.has(runKey(c)))`, R`!s.cmds.some((c) => nowRun.has(runKey(c)))`);
mut('DEL-8', 'a step deleted is found by its name in any job', D, R`const gone = !b.jobs.get(s.job).steps.has(s.name);`, R`const gone = ![...b.jobs.values()].some((j) => j.steps.has(s.name));`);
mut('DEL-2', 'a guard\'s last proof may go', D, R`const cut = s.cmds.map(coverOf).find((c) => !nowCover.has(c));`, R`const cut = s.cmds.map(coverOf).find((c) => /^the plain/.test(c) && !nowCover.has(c));`);
mut('DEL-3', 'a guard\'s last plain run may go', D, R`const cut = s.cmds.map(coverOf).find((c) => !nowCover.has(c));`, R`const cut = s.cmds.map(coverOf).find((c) => !/^the plain/.test(c) && !nowCover.has(c));`);
mut('DEL-4', 'any proof of a guard stands for every proof of it', D, '`the ${/--(?:mutate|selftest)(?![\\w-])/.exec(cmd)[0]} proof of ${guardFileOf(cmd)}`', '`the proof of ${guardFileOf(cmd)}`');
mut('OFF-1', 'nothing is ever lost', D, R`return [...at(a, true)].filter((l) => !now.has(l) && off.has(l));`, R`return [];`);
mut('OFF-7', 'a step that also runs where a push skips it is lost', D, R`.filter((l) => !now.has(l) && off.has(l))`, R`.filter((l) => off.has(l))`);
mut('OFF-3', 'a deleted step is lost', D, R`.filter((l) => !now.has(l) && off.has(l))`, R`.filter((l) => !now.has(l))`);
mut('OFF-2', 'nothing is lost beside a frame change', D, R`const full = (why) => ({ full: true, why, steps: [], moved: [], lost });`, R`const full = (why) => ({ full: true, why, steps: [], moved: [], lost: /more than guard/.test(why) ? [] : lost });`);
mut('OFF-6', 'a one-line frame step is not read for what is lost', D, R`...j.body.map((l) => l.trim().replace(/^- /, '').replace(/^run: /, '')).filter((l) => l && l[0] !== '#')].map(runKey);`, R`...j.body.map((l) => l.trim()).filter((l) => l && l[0] !== '#' && !/run: /.test(l))].map(runKey);`);

// the files beside smoke.yml
for (const f of ['tools/guard-anchors.mjs', 'tools/lib/ci-history.mjs', 'tools/lib/mutant-scope.mjs', 'tools/lib/workflow-delta.mjs', 'tests/guard-hygiene.mjs', 'tests/run-ci-local.mjs']) mut(`OWN-${f}`, `${f} is not the gate's own`, D, `'${f}', `, '');
mut('OWN-tools/lib/guard-deps.mjs', 'tools/lib/guard-deps.mjs is not the gate\'s own', D, ", 'tools/lib/guard-deps.mjs',", ',');
mut('OWN-tests/_is-main.mjs', 'tests/_is-main.mjs is not the gate\'s own', D, ", 'tests/_is-main.mjs']", ']');
mut('OWN-tools/mutant-gate.mjs', 'the gate is not its own', D, 'Object.freeze([SELF, ', 'Object.freeze([');
mut('OWN-all', 'a file the gate loads is not the gate\'s own', D, "'tools/lib/mutant-scope.mjs', ", '');
mut('PV-3', 'a gate edit is no change', D, 'if (GATE_OWN.includes(path)) return `the gate itself changed (${path})`;', '');
mut('GH-other', 'smoke.yml itself is a frame file', D, R`if (path === WORKFLOW) return null;`, R`if (path === WORKFLOW) return 'x';`);
for (const [k, from] of [['package.json', R`package\.json|`], ['package-lock.json', R`package-lock\.json|`], ['npm-shrinkwrap.json', R`npm-shrinkwrap\.json|`], ['.npmrc', R`\.npmrc|`], ['.nvmrc', R`\.nvmrc|`], ['.node-version', R`\.node-version|`], ['.tool-versions', R`\.tool-versions|`], ['.gitattributes', R`\.gitattributes|`], ['.gitmodules', R`\.gitmodules|`]]) mut(`TOOL-${k}`, `${k} is no frame file`, D, from, '');
mut('TOOL-.lfsconfig', '.lfsconfig is no frame file', D, R`|\.lfsconfig)$/;`, R`)$/;`);
mut('TOOL-services/x/package.json', 'only the root\'s own files count', D, R`const TOOLS_FILE = /(?:^|\/)(?:`, R`const TOOLS_FILE = /^(?:`);
mut('GH-other', 'a file that only ends like one counts', D, R`const TOOLS_FILE = /(?:^|\/)(?:`, R`const TOOLS_FILE = /(?:`);
mut('GH-.github/actions/x/run.sh', '.github is not read', D, R`(path.startsWith('.github/') && !otherWorkflow)`, R`false`);
mut('GH-other', 'every workflow file is read', D, R`(path.startsWith('.github/') && !otherWorkflow)`, R`path.startsWith('.github/')`);
mut('GH-nested', 'anything under .github/workflows is another workflow', D, R`/^\.github\/workflows\/[^/]+\.ya?ml$/`, R`/^\.github\/workflows\//`);
mut('GH-tools/act/action.yaml', 'an action file outside .github is not read', D, R` || /(?:^|\/)action\.ya?ml$/.test(path)) return`, R`) return`);
mut('GH-called', 'what smoke.yml calls is not read', D, R`if (called || (path`, R`if ((path`);
mut('GH-called', 'only a called path itself is read', D, 'path === u || path.startsWith(`${u}/`)', 'path === u');
mut('GH-called', 'a path that starts like a called one is read', D, 'path.startsWith(`${u}/`)', 'path.startsWith(u)');
mut('PV-2', 'a smoke.yml change is not read', D, R`const d = files.includes(WORKFLOW) ? workflowDelta(base, head, job) : {`, R`const d = false ? workflowDelta(base, head, job) : {`);
mut('PV-1', 'smoke.yml is read whatever changed', D, R`const d = files.includes(WORKFLOW) ? workflowDelta(base, head, job) : {`, R`const d = true ? workflowDelta(base, head, job) : {`);
mut('PV-2', 'the base and the head are swapped', D, R`workflowDelta(base, head, job) : {`, R`workflowDelta(head, base, job) : {`);
mut('PV-5', 'what HEAD calls is not read', D, R`[base, head].flatMap((t)`, R`[base].flatMap((t)`);
mut('PV-5', 'what the base called is not read', D, R`[base, head].flatMap((t)`, R`[head].flatMap((t)`);
mut('PV-3', 'a frame file is no change', D, R`return why ? { full: true, why, steps: [], moved: [], lost: d.lost } : d;`, R`return d;`);
mut('PV-4', 'nothing is lost beside a frame file', D, R`moved: [], lost: d.lost } : d;`, R`moved: [], lost: [] } : d;`);
mut('PV-3', 'a frame file counts only when smoke.yml changed too', D, R`.find(Boolean);
  return why`, R`.find(Boolean) && files.includes(WORKFLOW) && 'x';
  return why`);
mut('MG-1', 'a full verdict among several is not full', D, R`if (full) return { full: true, why: full.why, steps: [], moved: [], lost };`, R``);
mut('MG-1', 'only the first verdict\'s lost steps count', D, R`const lost = [...new Set(list.flatMap((v) => v.lost))];`, R`const lost = list[0].lost;`);
mut('MG-2', 'only the first verdict\'s steps count', D, R`steps: once(list.flatMap((v) => v.steps))`, R`steps: once(list[0].steps)`);
mut('MG-2', 'only the first verdict\'s moved steps count', D, R`moved: once(list.flatMap((v) => v.moved))`, R`moved: once(list[0].moved)`);
mut('MG-2', 'a step two verdicts name is there twice', D, R`const once = (rows) => [...new Map(`, R`const once = (rows) => rows || [...new Map(`);

// the plan's pieces
mut('RP-4', 'only the last step is re-proved', D, R`for (const s of steps) for (const c of s.proofs) commands`, R`for (const s of steps.slice(-1)) for (const c of s.proofs) commands`);
mut('RP-4', 'only the first command of each step is re-proved', D, R`for (const s of steps) for (const c of s.proofs) commands`, R`for (const s of steps) for (const c of s.proofs.slice(0, 1)) commands`);
mut('RP-3', 'the guards are this job\'s alone', D, R`[...new Set([...steps, ...moved].flatMap`, R`[...new Set([...steps].flatMap`);
mut('RP-3', 'a step the nightly left red is no guard of the plan', D, R`[...new Set([...steps, ...moved].flatMap`, R`[...new Set([...moved].slice(1).flatMap`);
mut('RK-1', 'the key keeps the gate\'s own wrapper', D, R`unwrapGate(String(cmd).trim()).split(/ +/).join(' ')`, R`String(cmd).trim().split(/ +/).join(' ')`);
mut('RK-1', 'the key keeps every space', D, R`unwrapGate(String(cmd).trim()).split(/ +/).join(' ')`, R`unwrapGate(String(cmd).trim())`);
mut('RK-1', 'the key is not trimmed', D, R`unwrapGate(String(cmd).trim()).split(/ +/)`, R`unwrapGate(String(cmd)).split(/ +/)`);
mut('RP-2', 'the key is the guard file alone', D, R`unwrapGate(String(cmd).trim()).split(/ +/).join(' ')`, R`guardFileOf(String(cmd).trim()) || ''`);
mut('RG-2', 'a frame step\'s proofs are not registered', D, R`.flatMap((s) => s.cmds), ...j.body.map((l) => l.trim().replace(/^- /, '').replace(/^run: /, ''))] : [];`, R`.flatMap((s) => s.cmds)] : [];`);
mut('RG-2', 'a guard step\'s proofs are not registered', D, R`const lines = j ? [...[...j.steps.values()].flatMap((s) => s.cmds), ...j.body`, R`const lines = j ? [...j.body`);
mut('RG-2', 'an ungated proof is registered', D, R`l.startsWith(GATE_PREFIX) && isGated(l) && isProofCommand(l)`, R`/^node /.test(l) && isProofCommand(l)`);
mut('RG-2', 'every job\'s proofs are this one\'s', D, R`const j = workflowShape(text).jobs.get(job);`, R`const all = workflowShape(text).jobs; const j = { steps: new Map([...all.values()].flatMap((q) => [...q.steps])), body: [...all.values()].flatMap((q) => q.body) };`);

// the step the nightly left red
mut('SR-1', 'a step the nightly left red is forgotten once it moves', D, R`if (red.length) out.push(`, R`if (false) out.push(`);
mut('SR-2', 'a step the nightly proved is re-proved too', D, R`.filter((h) => jobs[h.k] !== 'success');`, R`;`);
mut('SR-3', 'a step still in its own job is re-proved by this rule', D, R`if (same.some((h) => h.k === job)) continue;`, R``);
mut('SR-4', 'only a failed job is red', D, R`jobs[h.k] !== 'success'`, R`jobs[h.k] === 'failure'`);
mut('SR-5', 'a command the sweep does not hold is not looked for', D, R`(same.length ? same : held.filter((h) => h.cover === coverOf(c)))`, R`same`);
mut('SR-6', 'any run of the guard stands for this one', D, R`held.filter((h) => h.cover === coverOf(c))`, R`held.filter((h) => guardFileOf(h.c) === guardFileOf(c))`);
mut('SR-7', 'a command is judged by every job that ran its proof', D, R`if (same.some((h) => h.k === job)) continue;
    const red = (same.length ? same : held`, R`const red = (held`);
mut('SR-8', 'a frame step\'s commands are not the sweep\'s', D, R`const runsOf = (j) => linesOf(j).filter(`, R`const runsOf = (j) => [...j.steps.values()].flatMap((s) => s.cmds.map(runKey)).filter(`);

// tools/mutant-gate.mjs
mut('RP-1', 'a touched guard is scoped before the re-prove is looked at', G, R`if (plan.reprove && Object.hasOwn(plan.reprove.commands, key)) return`, R`if (plan.reprove && !(plan.selected || {})[norm(guard || '')] && Object.hasOwn(plan.reprove.commands, key)) return`);
mut('RP-1', 'the moved step runs with the diff\'s scope', G, 'return { run: true, inFull: true, why: `re-proved in full:', 'return { run: true, inFull: false, why: `re-proved in full:');
mut('RP-1', 'the moved step is not re-proved', G, R`if (plan.reprove && Object.hasOwn(plan.reprove.commands, key)) return`, R`if (false) return`);
mut('RP-6', 'a re-proved command is looked up on the object\'s own parents', G, R`Object.hasOwn(plan.reprove.commands, key)) return`, R`plan.reprove.commands[key.split(' ')[0]]) return`);
mut('RG-slash', 'a command the job does not register is judged by the diff', G, R`if (plan.registered && !plan.registered.includes(key)) return`, R`if (false) return`);
mut('RG-wrapper', 'a command the job does not register runs with the diff\'s scope', G, "return { run: true, inFull: true, why: 'smoke.yml registers", "return { run: true, inFull: false, why: 'smoke.yml registers");
for (const k of ['HR_MUTANT_GATE_FILES', 'HR_GATE_HISTORY']) mut(`HOOK-${k}-`, `${k} is not refused`, G, `TEST_HOOKS = Object.freeze(['HR_MUTANT_GATE_FILES', 'HR_GATE_HISTORY']);`, `TEST_HOOKS = Object.freeze(['${k === 'HR_GATE_HISTORY' ? 'HR_MUTANT_GATE_FILES' : 'HR_GATE_HISTORY'}']);`);
mut('HOOK-HR_MUTANT_GATE_FILES-', 'an empty hook is not a hook', G, R`TEST_HOOKS.find((k) => env[k] !== undefined);`, R`TEST_HOOKS.find((k) => env[k]);`);
mut('HOOK-HR_GATE_HISTORY-x', 'no hook is refused', G, R`if (hook) return { full: true,`, R`if (false) return { full: true,`);
mut('P-main', 'main\'s before is not read', G, R`try { before = JSON.parse(readFileSync(env.GITHUB_EVENT_PATH, 'utf8')).before || null; }`, R`try { before = null; }`);
mut('P-main-none', 'a zero before is a commit', G, R`if (before && ZERO.test(before)) before = null;`, R``);
mut('P-pr', 'a pull request asks for a branch\'s history', G, R`if (ev === 'pull_request') return { ...b, later: [] };`, R``);
mut('P-1', 'no green is a base', G, 'if (green) return { sha: green.sha,', 'if (false) return { sha: green.sha,');
mut('P-anc', 'a green that is not an ancestor is a base', G, R`return io.ok(['merge-base', '--is-ancestor', sha, 'HEAD']);
  };
  const { green`, R`return true;
  };
  const { green`);
mut('P-fetch', 'a green the checkout lacks is not fetched', G, 'if (!holds(io, sha)) fetchHistory(io, [`+${sha}:refs/hr-gate/green`], 50);', '');
mut('P-own', 'this very run counts as a green run', G, R`own: env.GITHUB_RUN_ID, repo: env.GITHUB_REPOSITORY, get,
    isAncestor`, R`own: null, repo: env.GITHUB_REPOSITORY, get,
    isAncestor`);
mut('P-job', 'the green of another job is this one\'s', G, R`lastGreenRun({ job: env.GITHUB_JOB,`, R`lastGreenRun({ job: 'y',`);
mut('P-dispatch', 'a release started by hand is measured from a green too', G, R`isAncestor: env.GITHUB_EVENT_NAME === 'push' ? isAncestor : null });`, R`isAncestor });`);
mut('P-window', 'a list that does not reach the branch\'s start is whole', G, R`if (!whole) throw new Error(`, R`if (false) throw new Error(`);
mut('P-back-none', 'with no green, what was pushed since is not asked about', G, R`return { ...b, later };`, R`return { ...b, later: [] };`);
mut('P-back', 'what was pushed since the green is not asked about', G, 'was green here in run ${green.id}`, later };', 'was green here in run ${green.id}`, later: [] };');
mut('P-back', 'the base alone is asked about', G, R`[base, ...pushedSince(io, base, later)].map(`, R`[base].map(`);
mut('P-head1', 'the delta is measured from HEAD^', G, R`read: () => ({ base: workflowAt(io, from), head }) })));`, R`read: () => ({ base: workflowAt(io, 'HEAD^'), head }) })));`);
mut('P-head1', 'the changed files are read from HEAD^', G, R`pushVerdict({ files: pathsBetween(io, from, tip), job,`, R`pushVerdict({ files: pathsBetween(io, 'HEAD^', tip), job,`);
mut('P-2', 'the verdict is asked for another job', G, R`pushVerdict({ files: pathsBetween(io, from, tip), job,`, R`pushVerdict({ files: pathsBetween(io, from, tip), job: 'x',`);
mut('P-back-forced', 'a commit the checkout lacks is passed over', G, R`const list = [...new Set(later)];`, R`const list = [...new Set(later)].filter((s) => holds(io, s));`);
mut('P-back-forced', 'a commit the checkout lacks is not fetched', G, R`if (missing.length) fetchHistory(`, R`if (false) fetchHistory(`);
mut('P-old', 'a commit main already holds was pushed since', G, R`return list.filter((s) => !io.ok(['merge-base', '--is-ancestor', s, base]));`, R`return list;`);
mut('P-trim', 'smoke.yml is trimmed before it is read', G, "const workflowAt = (io, rev) => io.git(['show', `${rev}:${WORKFLOW_PATH}`]);", "const workflowAt = (io, rev) => io.git(['show', `${rev}:${WORKFLOW_PATH}`]).trim();");
mut('P-bump', 'the changed files are the diff\'s, with the cache-buster dropped', G, R`const pathsBetween = (io, a, b) => io.git(['diff', '--name-only', '-z', '--no-renames', a, b]).split('\0').filter(Boolean);`, 'const pathsBetween = (io, a, b) => io.diff(`${a}..${b}`).files;');
mut('P-frame-timeout', 'a full verdict is not the full sweep', G, R`if (v.full) return { full: true, why:`, R`if (false) return { full: true, why:`);
mut('P-frame-gate', 'a frame file is the full sweep of no job but this one\'s moved steps', G, R`if (v.full) return { full: true, why:`, R`if (v.full && /smoke\.yml/.test(v.why)) return { full: true, why:`);
mut('P-lost', 'a push that loses a step does not say so', G, "or a commit pushed here after it`, lost: v.lost };", "or a commit pushed here after it` };");
mut('P-lost-cache', 'the lost steps are not kept in the plan\'s cache', G, R`try { writeFileSync(cache, JSON.stringify(plan)); } catch`, R`try { writeFileSync(cache, JSON.stringify({ ...plan, lost: undefined })); } catch`);
mut('P-3', 'the plan\'s reprove is not kept in the cache', G, R`try { writeFileSync(cache, JSON.stringify(plan)); } catch`, R`try { writeFileSync(cache, JSON.stringify({ ...plan, reprove: undefined })); } catch`);
mut('P-1', 'the moved steps never reach the plan', G, R`const steps = [...d.v.steps, ...d.swept];`, R`const steps = [...d.swept];`);
mut('P-night-since', 'what the nightly left red never reaches the plan', G, R`const steps = [...d.v.steps, ...d.swept];`, R`const steps = [...d.v.steps];`);
mut('CT-8', 'the other jobs\' moved steps never reach the plan', G, R`reprove: reproveOf(steps, [...d.v.moved, ...d.swept])`, R`reprove: reproveOf(steps)`);
mut('P-plain', 'under plain-only the moved steps wait for the nightly', G, R`const steps = [...d.v.steps, ...d.swept];`, R`const steps = only === 'plain' ? [] : [...d.v.steps, ...d.swept];`);
mut('P-off', 'with no HR_RELEASE_PROOFS the moved steps are dropped', G, R`const steps = [...d.v.steps, ...d.swept];`, R`const steps = only ? [...d.v.steps, ...d.swept] : [];`);
mut('P-1', 'under nightly-only the moved steps are dropped', G, R`const steps = [...d.v.steps, ...d.swept];`, R`const steps = only === 'guard-side' ? [] : [...d.v.steps, ...d.swept];`);
mut('P-plain-frame', 'under plain-only a frame change is no sweep', G, R`if (v.full) return { full: true, why:`, R`if (v.full && only !== 'plain') return { full: true, why:`);
mut('P-reg', 'the job\'s commands never reach the plan', G, R`...(d.registered ? { registered: d.registered } : {}) };`, R`};`);
mut('P-rehearse-tip', 'a rehearsal registers the range\'s commands', G, R`registered: registeredIn(workflowAt(io, 'HEAD'), job) };`, R`registered: registeredIn(workflowAt(io, tip || 'HEAD'), job) };`);
mut('P-rehearse-tip', 'a rehearsal reads the checkout', G, R`const v = movedSince({ base, later, tip: tip || 'HEAD', job }, io);`, R`const v = movedSince({ base, later, tip: 'HEAD', job }, io);`);
mut('P-rehearse', 'a rehearsal re-proves no moved step', G, R`const steps = [...d.v.steps, ...d.swept];`, R`const steps = mode.rehearsal ? [] : [...d.v.steps, ...d.swept];`);
mut('P-rehearse-frame', 'a rehearsal of a frame change is no sweep', G, R`if (v.full) return { full: true, why:`, R`if (v.full && !mode.rehearsal) return { full: true, why:`);
mut('P-rehearse-bad', 'any range is a range', G, R`if (!m) throw new Error(`, R`if (!m) return { base: gitOut(io, ['rev-parse', 'HEAD^']), tip: gitOut(io, ['rev-parse', 'HEAD']) }; if (!m) throw new Error(`);
mut('P-night', 'a job the nightly left red is judged by its diff', G, R`if (policy.full) return { full: true, why: policy.why };`, R`if (false) return { full: true, why: policy.why };`);
mut('P-lost', 'a nightly-red job does not ask what moved', G, R`  let d;
  try {
    if (stand?.files)`, R`  let d; if (policy.full) return { full: true, why: policy.why };
  try {
    if (stand?.files)`);
mut('P-proved', 'main re-proves a proved commit', G, R`if (policy.proved) return {`, R`if (false) return {`);
mut('P-night-sha', 'a red sweep that names no commit left nothing red', G, "if (!SHA.test(nightly.sha || '')) throw new Error(", "if (!SHA.test(nightly.sha || '')) return []; if (false) throw new Error(");
mut('P-night-fetch', 'the sweep\'s commit is not fetched', G, 'if (!holds(io, nightly.sha)) fetchHistory(', 'if (false) fetchHistory(');
mut('P-night-absent', 'a job the sweep\'s list does not name is green', G, R`if (!nightly || (!red && nightly.sha === undefined)) return [];`, R`if (!nightly || !red) return [];`);
mut('P-base-none', 'a base that cannot be found proves nothing', G, "return { full: true, why: policy.full ? policy.why : `the diff could not be computed", "return { full: false, selected: {}, changed: [], how: 'x', reprove: { commands: {}, guards: [], steps: [] }, why: policy.full ? policy.why : `the diff could not be computed");
mut('P-map', 'a guard map that cannot be built selects nothing', G, "return { full: true, why: `the guard map could not be built", "return { full: false, selected: {}, changed: [], how: 'x', reprove: { commands: {}, guards: [], steps: [] }, why: `the guard map could not be built");
for (const k of ['GITHUB_JOB', 'GITHUB_RUN_ID', 'GITHUB_RUN_ATTEMPT', 'HR_RELEASE_PROOFS', 'GITHUB_EVENT_NAME', 'GITHUB_REF_NAME']) mut('P-key', `the plan's cache is not keyed by ${k}`, G, k === 'GITHUB_JOB' ? 'env.GITHUB_BASE_REF, env.GITHUB_JOB,' : k === 'GITHUB_RUN_ID' ? '    env.GITHUB_RUN_ID, env.GITHUB_RUN_ATTEMPT,' : k === 'GITHUB_RUN_ATTEMPT' ? 'env.GITHUB_RUN_ID, env.GITHUB_RUN_ATTEMPT,' : k === 'HR_RELEASE_PROOFS' ? 'env.GITHUB_RUN_ATTEMPT, env.HR_RELEASE_PROOFS,' : 'JSON.stringify([env.GITHUB_SHA, env.GITHUB_EVENT_NAME, env.GITHUB_REF_NAME,',
  k === 'GITHUB_JOB' ? 'env.GITHUB_BASE_REF,' : k === 'GITHUB_RUN_ID' ? '    env.GITHUB_RUN_ATTEMPT,' : k === 'GITHUB_RUN_ATTEMPT' ? 'env.GITHUB_RUN_ID,' : k === 'HR_RELEASE_PROOFS' ? 'env.GITHUB_RUN_ATTEMPT,' : k === 'GITHUB_EVENT_NAME' ? 'JSON.stringify([env.GITHUB_SHA, env.GITHUB_REF_NAME,' : 'JSON.stringify([env.GITHUB_SHA, env.GITHUB_EVENT_NAME,');
mut('EX-1', 'a push that loses a step is not red', G, R`return (r.status === null ? 1 : r.status) || (red ? 1 : 0);`, R`return (r.status === null ? 1 : r.status);`);
mut('EX-0', 'a guard\'s exit code is dropped', G, R`return (r.status === null ? 1 : r.status) || (red ? 1 : 0);`, R`return red ? 1 : 0;`);
mut('EX-4', 'a command run in full gets the diff\'s scope', G, R`if (!plan.full && plan.cachePath && !d.inFull) child`, R`if (!plan.full && plan.cachePath) child`);
mut('LL-1', 'a lost step is told nothing', G, R`=> (lost && lost.length ?`, R`=> (false ?`);
mut('NG-1', 'the nightly gate does not ask what the release loses', G, R`if (lost.length) return { ok: false, why: `, R`if (false) return { ok: false, why: `);
mut('NG-2', 'a smoke.yml that cannot be read loses nothing', G, R`return { ok: false, why: ` + '`smoke.yml could not be read', R`return { ok: true, why: ` + '`smoke.yml could not be read');

mut('NG-3', 'the step is green whatever the gate says', G, R`return r.ok && !red ? 0 : 1;`, R`return !red ? 0 : 1;`);
mut('NG-4', 'the step does not ask what this push loses', G, R`return r.ok && !red ? 0 : 1;`, R`return r.ok ? 0 : 1;`);

// tools/lib/ci-history.mjs
for (const [k, from] of [['another workflow file', "  ['this workflow file', (r) => r.path === WORKFLOW],\n  ['this branch'"], ['another branch', "  ['this branch', (r, c) => !!c.ref && r.head_branch === c.ref],\n"], ['a fork', "  ['this repository, not a fork', (r, c) => !!c.repo && r.repository?.full_name === c.repo && r.head_repository?.full_name === c.repo],\n  ['a commit'"], ['sha-ref', "  ['a commit', (r) => /^[0-9a-f]{40}$/.test(r.head_sha || '')],\n"], ['no id', "  ['a run id', (r) => Number.isInteger(r.id)],\n"], ['no time', "  ['when it was created', (r) => Number.isFinite(Date.parse(r.created_at))],\n"], ['an unknown status', "  ['a status, and a conclusion once it is over', (r) => LIVE.has(r.status) || (r.status === 'completed' && (JOBS_JUDGED.has(r.conclusion) || NEVER_JUDGED.has(r.conclusion)))],\n"]]) mut(`API-${k}`, `a run's row is not checked for ${k}`, H, from, /\n {2}\['/.test(from) ? `  ['${from.split("  ['").pop()}` : '');
mut('API-repo', 'no repository is this one', H, R`['this repository, not a fork', (r, c) => !!c.repo && r`, R`['this repository, not a fork', (r, c) => !c.repo || r`);
mut('API-another repository', 'only the fork\'s side is checked', H, R`!!c.repo && r.repository?.full_name === c.repo && r.head`, R`!!c.repo && r.head`);
mut('API-fork-pr', 'a pull request\'s row is a row of ours', H, R`rows.filter((r) => r.event === 'push' || r.event === 'workflow_dispatch');`, R`rows;`);
mut('P-back-hand', 'a run started by hand pushed nothing', H, R`rows.filter((r) => r.event === 'push' || r.event === 'workflow_dispatch');`, R`rows.filter((r) => r.event === 'push');`);
mut('API-another branch', 'a row that breaks a rule is read all the same', H, R`if (broken) throw new Error(`, R`if (false) throw new Error(`);
mut('API-order', 'the order GitHub lists them in is the order', H, R`runs.sort((x, y) => Date.parse(y.created_at) - Date.parse(x.created_at));
  const others`, R`const others`);
mut('P-own', 'this run counts (the history)', H, R`const others = runs.filter((r) => String(r.id) !== String(own));`, R`const others = runs;`);
mut('P-back-refused', 'a run that judged nothing saw a red', H, R`list.filter((r) => !NEVER_JUDGED.has(r.conclusion)).map(`, R`list.map(`);
mut('API-not-a run by hand', 'a run started by hand is a green', H, R`others.filter((r) => r.event === 'push' && r.status === 'completed').slice`, R`others.filter((r) => r.status === 'completed').slice`);
mut('API-not-still going', 'a run still going is a green', H, R`others.filter((r) => r.event === 'push' && r.status === 'completed').slice`, R`others.filter((r) => r.event === 'push').map((r) => ({ ...r, conclusion: r.conclusion || 'success' })).slice`);
mut('P-six', 'every run is looked back on', H, R`.slice(0, LOOKBACK) : [];`, R`: [];`);
mut('P-dispatch', 'a green is looked for with nothing to check it by', H, R`const pushes = isAncestor ? others`, R`isAncestor ||= () => true; const pushes = true ? others`);
mut('API-not-a skipped run', 'a run that judged no job is a green', H, R`pushes.filter((r) => JOBS_JUDGED.has(r.conclusion))`, R`pushes`);
mut('API-two', 'one of two jobs of this name is enough', H, R`if (mine.length > 1) throw`, R`if (false) throw`);
mut('API-job-run', 'a job row of another run counts', H, R`if (j.run_id !== run.id || j.head_sha !== run.head_sha) throw`, R`if (j.head_sha !== run.head_sha) throw`);
mut('API-job-sha', 'a job row of another commit counts', H, R`if (j.run_id !== run.id || j.head_sha !== run.head_sha) throw`, R`if (j.run_id !== run.id) throw`);
mut('API-job-live', 'a job still going counts', H, R`mine.some((j) => j.status === 'completed' && j.conclusion === 'success')`, R`mine.some((j) => j.conclusion === 'success')`);
mut('API-job-failure', 'a job that ended counts', H, R`mine.some((j) => j.status === 'completed' && j.conclusion === 'success')`, R`mine.some((j) => j.status === 'completed')`);
mut('API-cut', 'a job that is not there counts', H, R`if (!mine.some((j) => j.status === 'completed' && j.conclusion === 'success') || !isAncestor`, R`if (mine.some((j) => j.status !== 'completed' || j.conclusion !== 'success') || !isAncestor`);
mut('P-anc', 'a green on any commit counts (the history)', H, R` || !isAncestor(run.head_sha)) continue;`, R`) continue;`);
mut('P-back', 'what was pushed since the green is not listed', H, R`later: shas(others.slice(0, others.indexOf(run))) };`, R`later: [] };`);
mut('P-older', 'everything pushed was pushed since', H, R`later: shas(others.slice(0, others.indexOf(run))) };`, R`later: shas(others) };`);
mut('P-back-none', 'with no green nothing was pushed since', H, R`return { green: null, later: shas(others), whole`, R`return { green: null, later: [], whole`);
mut('P-window', 'a full list is whole (the history)', H, R`whole: rows.length < BRANCH_RUNS };`, R`whole: true };`);
mut('P-window-green', 'a full list is asked about before its green is', G, R`if (green) return { sha: green.sha,`, R`if (!whole) throw new Error('x'); if (green) return { sha: green.sha,`);
mut('API-empty', 'no list of runs is an empty one', H, R`if (!Array.isArray(rows)) throw new Error('GitHub listed no runs of this branch');`, R`if (!Array.isArray(rows)) return { green: null, later: [], whole: true };`);
mut('API-ask', 'the runs of every branch are asked for', H, 'runs?branch=${encodeURIComponent(ref)}&per_page=${BRANCH_RUNS}', 'runs?per_page=${BRANCH_RUNS}');
mut('FG-event', 'a full green by hand counts', H, R`.filter((r) => r.event === 'push' && r.status === 'completed' && BRANCH_RULES`, R`.filter((r) => r.status === 'completed' && BRANCH_RULES`);
mut('FG-status', 'a full green still going counts', H, R`.filter((r) => r.event === 'push' && r.status === 'completed' && BRANCH_RULES`, R`.filter((r) => r.event === 'push' && BRANCH_RULES`);
mut('FG-fork', 'a full green of a fork counts', H, R`BRANCH_RULES.every(([, ok]) => ok(r, { ref: r.head_branch, repo })))`, R`true)`);
mut('FG-path', 'a full green of another workflow counts', H, R`BRANCH_RULES.every(([, ok]) => ok(r, { ref: r.head_branch, repo })))`, R`BRANCH_RULES.slice(1).every(([, ok]) => ok(r, { ref: r.head_branch, repo })))`);
mut('FG-job', 'a full green\'s job row is taken on its name', H, R`.find((j) => j.name === job && j.run_id === run.id && j.head_sha === run.head_sha);`, R`.find((j) => j.name === job);`);
mut('FG-job', 'a full green\'s job row is taken on its run', H, R`j.name === job && j.run_id === run.id && j.head_sha === run.head_sha);`, R`j.name === job && j.run_id === run.id);`);

// tests/mutant-control.mjs
mut('CT-1', 'the control reads only what the diff selects', C, R`|| moved.includes(f));`, R`);`);
mut('CT-2', 'the control\'s own move controls nothing more', C, R`if (moved.includes(OWN) || Object.hasOwn(plan.selected, OWN)) return list;`, R`if (Object.hasOwn(plan.selected, OWN)) return list;`);
mut('CT-3', 'the control\'s own edit controls nothing more', C, R`if (moved.includes(OWN) || Object.hasOwn(plan.selected, OWN)) return list;`, R`if (moved.includes(OWN)) return list;`);
mut('CT-4', 'every guard is controlled whatever moved', C, R`return list.filter(([f]) =>`, R`return list.filter(([f]) => true ||`);
mut('CT-4', 'a touched guard is not controlled', C, R`Object.hasOwn(plan.selected, f) || moved`, R`moved`);
mut('CT-5', 'a plan that cannot say what moved moved nothing', C, R`if (!Array.isArray(moved)) return list;`, R`if (!Array.isArray(moved)) return list.filter(([f]) => Object.hasOwn(plan.selected, f));`);
mut('CT-5', 'a proved commit is controlled', C, R`if (plan.proved) return [];`, R``);
mut('CT-6', 'a full plan controls what it selects', C, R`if (!plan || plan.full || `, R`if (!plan || `);

// ── the runner ──────────────────────────────────────────────────────────────
/* the gate's files, as a mutated copy needs them beside each other */
const FILES = ['tools/mutant-gate.mjs', 'tools/guard-anchors.mjs', 'tools/lib/ci-history.mjs', 'tools/lib/guard-deps.mjs', 'tools/lib/mutant-scope.mjs', D, 'tests/guard-hygiene.mjs', 'tests/run-ci-local.mjs', 'tests/_is-main.mjs', C];

/** The gate's modules from a copy of its files in `dir`, one file edited by `edit` (file, text) -> text. */
export async function load(root, dir, edit = (f, t) => t) {
  for (const f of FILES) {
    const to = join(dir, f); mkdirSync(dirname(to), { recursive: true });
    const text = readFileSync(join(root, f), 'utf8').replace(/\r\n/g, '\n'); const now = edit(f, text);
    if (now === text) copyFileSync(join(root, f), to); else writeFileSync(to, now);
  }
  const at = (f) => import(pathToFileURL(join(dir, f)).href);
  return { W: await at(D), GT: await at(G), HI: await at(H), CT: await at(C) };
}

/** Every arm on the real code, then every mutant against the arm named for it. Returns the failure count. */
export async function movesSelftest(root, { only = null, log = console.log } = {}) {
  const tmp = mkdtempSync(join(tmpdir(), 'hr-gate-moves-'));
  let bad = 0; let caught = 0;
  /* exits 6 with no scope and 5 with one; 0 when its marker says so */
  writeFileSync(join(tmp, 'probe.mjs'), 'import { existsSync } from "node:fs";\nprocess.exit(existsSync(`${process.argv[1]}.zero`) ? 0 : process.env.HR_MUTANT_SCOPE ? 5 : 6);\n');
  try {
    const run = ([id, label, fn]) => { try { return [id, label, fn() === true, null]; } catch (e) { return [id, label, false, String(e.message).split('\n')[0]]; } };
    const real = arms(await load(root, join(tmp, 'real')), { root, tmp });
    const ids = real.map(([id]) => id);
    for (const id of ids) if (ids.indexOf(id) !== ids.lastIndexOf(id)) { bad++; log(`  FAILED   steps moved: two arms are named ${id}`); }
    for (const a of real) { const [id, label, ok, threw] = run(a); if (!ok) { bad++; log(`  FAILED   steps moved: ${id} ${label}${threw ? ` (threw: ${threw})` : ''}`); } }
    log(`  ${bad ? 'FAILED  ' : 'ok      '} steps moved: ${real.length - bad} of ${real.length} arms hold on the real code`);
    for (const [i, [id, label, file, from, to]] of MUTANTS.entries()) {
      if (only && !only.includes(i)) continue;
      let why = null; let red = false;
      const dir = join(tmp, `m${i}`);
      try {
        const M = await load(root, dir, (f, t) => { if (f !== file) return t; const n = t.split(from).length - 1; if (n !== 1) throw new Error(`its text stands ${n} time(s) in ${file}`); return t.replace(from, () => to); });
        const a = arms(M, { root, tmp: dir }).find(([x2]) => x2 === id);
        if (!a) throw new Error(`no arm is named ${id}`);
        copyFileSync(join(tmp, 'probe.mjs'), join(dir, 'probe.mjs'));
        const [, , ok, threw] = run(a);
        if (threw) why = `the arm threw: ${threw}`; else red = !ok;
      } catch (e) { why = String(e.message).split('\n')[0]; }
      rmSync(dir, { recursive: true, force: true });
      if (red) { caught++; continue; }
      bad++;
      log(`  ${why ? 'HARNESS ' : 'MISSED  '} steps-moved mutant: ${label} (${id}${why ? `: ${why}` : ' held'})`);
    }
    log(`  ${caught === (only ? only.length : MUTANTS.length) ? 'CAUGHT  ' : 'MISSED  '} steps moved: ${caught} of ${only ? only.length : MUTANTS.length} rules taken out of the source, each red on the arm named for it`);
  } finally { rmSync(tmp, { recursive: true, force: true }); }
  return bad;
}
