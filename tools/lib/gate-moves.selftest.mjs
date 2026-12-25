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
const NIGHT = "    needs: release-proven\n    if: ${{ !cancelled() && needs.release-proven.outputs.proven != 'true' && (github.event_name == 'schedule' || github.event_name == 'workflow_dispatch' || needs.release-proven.outputs.sweep == 'true') }}\n";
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
    const s = r.replace(/\^\{commit\}$/, '').replace(/^tags\//, '');
    if (/^[0-9a-f]{40}\^$/.test(s)) return this.c.get(s.slice(0, 40)).parent;
    if (s === 'HEAD') return this.head; if (s === 'HEAD^') return this.c.get(this.head).parent; if (s === 'origin/main') return this.main;
    if (this.c.has(s) && !this.gone.has(s)) return s; throw new Error(`bad revision ${r}`);
  }
  paths(a, b) { const [p, q] = [this.c.get(this.rev(a)).files, this.c.get(this.rev(b)).files]; return [...new Set([...Object.keys(p), ...Object.keys(q)])].filter((k) => p[k] !== q[k]).sort(); }
  io() {
    return {
      throwaway: !this.pc,
      git: (a) => {
        if (a[0] === 'rev-parse') return a[1] === '--is-shallow-repository' ? `${this.shallow}\n` : `${this.rev(a[a.length - 1])}\n`;
        if (a[0] === 'merge-base' && this.far > 0 && !this.deep) throw new Error('no merge base in 50 commits');
        if (a[0] === 'merge-base') { for (let s = this.rev(a[2]); s; s = this.c.get(s).parent) if (this.anc(s, this.rev(a[1]))) return `${s}\n`; throw new Error('no merge base'); }
        if (a[0] === 'show') { const i = a[1].indexOf(':'); const f = this.c.get(this.rev(a[1].slice(0, i))).files[a[1].slice(i + 1)]; if (f === undefined) throw new Error(`no ${a[1]}`); return f; }
        if (a[0] === 'diff' && a.slice(1, 4).join() === '--name-only,-z,--no-renames' && a.length === 6) return this.paths(a[4], a[5]).map((p) => `${p}\0`).join('');
        throw new Error(`git ${a.join(' ')}`);
      },
      ok: (a) => {
        if (a[0] === 'fetch') { this.fetched.push(a); if (this.refuse && a.includes('--filter=blob:none')) return false; if (this.offline) return false; if (a.includes('--depth=400')) this.deep = true; if (a.some((q) => /^\+/.test(q) && !/^\+(?:[0-9a-f]{40}|other|refs\/heads\/[\w./-]+):refs\/(?:hr-gate|remotes\/origin)\/[\w-]+$/.test(q))) return false; for (const r of a) { const m = /^\+([0-9a-f]{40}):/.exec(r); if (m && this.c.has(m[1])) this.gone.delete(m[1]); } return !a.some((r) => { const m = /^\+([0-9a-f]{40}):/.exec(r); return m && !this.c.has(m[1]); }); }
        if (a[0] === 'config') { this.fetched.push(a); return true; }
        if (a[0] === 'cat-file') { try { this.rev(a[2]); return true; } catch { return false; } }
        if (a[0] === 'merge-base' && a[1] === '--is-ancestor' && a.length === 4) { if (this.hide && !this.deep) return false; try { return this.anc(this.rev(a[2]), this.rev(a[3])); } catch { return false; } }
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
  /* what a push at `head` LOST since the release's base `base` */
  const L = (head, base = BASE) => W.lostSteps(W.workflowShape(base), W.workflowShape(head));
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
  arm('SM-5c', 'blank lines at the end of the file, after a frame script, are no change', () => { const t = WFT([x(A, B), y(CC, DD), JOB('z', ['      - name: Sh\n        run: |\n          echo\n'])]); return same(`${t}\n\n`, t); });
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
  arm('SM-19', 'a bash guard and a nested tools path are guard commands', () => only(d(WFT([x(A, B, STEP('Sh', ['bash bump-version.sh --check', 'node tools/lib/de-ep.x.mjs --selftest', 'bash tools/a-b/c.d/e-f.g.sh', 'node tests/j.js --shard-plan --json=a-b/c.d:e,f'])), y(CC, DD), z(), night()])), ['Sh']));
  arm('SM-20', 'a step with no if: can move too', () => only(d(WFT([x(A, B, STEP('Probe N', [gated('n')], { cond: '' })), y(CC, DD), z(), night()])), ['Probe N']));
  arm('SM-21', 'a blank line inside a guard step\'s block is no command', () => only(d(WFT([x(A, B, STEP('Probe N', ['node tests/n.mjs', '', gated('n')]).replace('          \n', '\n')), y(CC, DD), z(), night()])), ['Probe N']));

  // ── the frame: each of these, beside the same move, is the full sweep of every job ──
  const F = (id, label, head, base) => arm(id, `${label}: the full sweep of every job`, () => back(typeof head === 'function' ? head() : head, base));
  F('F-proofs', 'HR_RELEASE_PROOFS', also('HR_RELEASE_PROOFS: nightly-only', 'HR_RELEASE_PROOFS: plain-only'));
  F('F-first', 'the first line of the file', also('name: smoke\n', 'name: other\n'));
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
  F('F-no-name', 'a step that does not start with its name', withX(`      - id: nn\n        run: ${gated('n')}\n`));
  F('F-run-key', 'a step whose other key is as long as run:', withX(`      - name: Probe N\n        ran: ${gated('n')}\n`));
  F('F-nine', 'a script indented by nine', withX(`      - name: Probe N\n        run: |\n         Xnode tests/n.mjs\n`));
  F('F-later', 'a step-like list under a top-level key after the jobs', `${WFT([x(A, B), night(), y(CC, DD)])}\nlater:\n  a:\n    b:\n      - name: Probe Z\n        run: node tests/z.mjs --x\n`, `${WFT([x(A, B), night(), y(CC, DD)])}\nlater:\n  a:\n    b:\n      - name: Probe Z\n        run: node tests/z.mjs\n`);
  arm('F-short-line', 'a line of spaces shorter than its script is a blank line of it', () => same(rep(BASE, '            inner\n\n', '            inner\n  \n'), BASE));
  arm('F-kept-twin', 'a kept step\'s if: is compared with its own, not with its namesake\'s in another job', () => { const t = WFT([x(STEP('Twin', ['node tests/a.mjs', gated('a')], { cond: '' }), B), y(STEP('Twin', ['node tests/c.mjs', gated('c')]), DD), z(), night()]); return same(rep(t, '# the gate\'s fixture', '# another'), t); });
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
  form('V-keep-mark', 'a block that keeps its last lines', 'HR_NOTE: |\n    # one\n\n    two\n', 'HR_NOTE: |+\n    a: b\n');
  form('V-fold', 'a folded block', 'HR_NOTE: |\n    # one\n\n    two\n', 'HR_NOTE: >\n    a: b\n');
  form('V-fold-strip', 'a folded, stripped block', 'HR_NOTE: |\n    # one\n\n    two\n', 'HR_NOTE: >-\n    a: b\n');
  form('V-strip', 'a stripped block', 'HR_NOTE: |\n    # one\n\n    two\n', 'HR_NOTE: |-\n    a: b\n');
  form('V-head-comment', 'a block header with a comment after it', 'HR_NOTE: |\n    # one\n\n    two\n', 'HR_NOTE: | # c\n    a: b\n');
  form('V-comment', 'a comment after a value', 'contents: read\n', 'contents: read # c\n');
  form('V-flow-quote', 'a list whose quoted word runs on', "[main, 'release/**', next]", "[main, 'release, next]");
  form('V-flow-star', 'an alias in a list', "[main, 'release/**', next]", '[main, *a]');
  form('V-pct', 'a value that starts with %', 'contents: read\n', 'contents: %read\n');
  form('V-tick', 'a value that starts with a backtick', 'contents: read\n', 'contents: `read\n');
  form('V-quest', 'a value that starts with ?', 'contents: read\n', 'contents: ?read\n');
  form('V-dashval', 'a value that starts with a dash', 'contents: read\n', 'contents: -read\n');
  form('V-key-space', 'a key that holds a space', 'contents: read\n', 'con tents: read\n');
  form('V-nospace', 'a key with no space after it', 'contents: read\n', 'contents:read\n');
  form('V-job-dash', 'a job that is a list item', '  y:\n', '  - y:\n');
  arm('V-steps-elsewhere', 'a steps: key outside the jobs holds no steps, and its lines are frame', () => { const t = also('  workflow_dispatch:\n', '  workflow_dispatch:\n    steps:\n      - name: z\n        run: node tests/z.mjs\n'); return only(d(t, 'x', t), []) && back(rep(t, 'tests/z.mjs', 'tests/y.mjs'), t); });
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
  arm('V-ok', 'the forms smoke.yml is written in are read', () => {
    const t = also('contents: read\n', "contents: 'it is # quoted: yes'\n  e: [p, 'q*/-r', s/t-u]\n  g: ${{ github.x && '!' != 'y' }}\n  h:\n    - 'docs/**'\n    - plain words\n    - k: v\n  p: ./x/y\n  s: /usr/bin\n  n: 5\n");
    return only(d(t, 'x', t), []) && W.workflowShape(t).jobs.size === 4 && back(rep(t, 'plain words', 'other words'), t);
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
  arm('OFF-1', 'a step moved into a job a push does not run: the full sweep, and the step is lost', () => { const t = WFT([x(A), y(CC, DD), z(), night(B)]); return back(t) && L(t).join('|') === 'node tests/b.mjs|node tests/b.mjs --mutate'; });
  arm('OFF-2', 'it is lost beside a frame change too', () => L(rep(WFT([x(A), y(CC, DD), z(), night(B)]), 'contents: read', 'contents: write')).length === 2);
  arm('OFF-3', 'a step deleted is the full sweep and nothing lost', () => { const t = WFT([x(A), y(CC, DD), z(), night()]); return d(t).full && !L(t).length; });
  arm('OFF-4', 'a job that stops running on a push loses every step it alone ran', () => L(rep(BASE, PUSH, NIGHT)).includes('node tests/a.mjs --mutate'));
  arm('OFF-5', 'a frame step that moves there is lost', () => L(WFT([x(A, B), y(CC, DD), JOB('z', []), night(GATE)])).includes('node tools/mutant-gate.mjs --nightly-gate'));
  arm('OFF-6', 'a one-line frame step that moves there is lost', () => { const S = ONE('Sh', 'npm run check'); return L(WFT([x(A, B), y(CC, DD), z(), night(S)]), WFT([x(A, B, S), y(CC, DD), z(), night()])).includes('npm run check'); });
  arm('OFF-6b', 'a line of a frame step\'s other keys that only a nightly job keeps is no command lost', () => { const U = '      - name: Up\n        if: failure()\n        uses: actions/upload-artifact@v4\n        with:\n          path: x.json\n'; return !L(WFT([x(A, B), y(CC, DD), z(), night(U)]), WFT([x(A, B, U), y(CC, DD), z(), night()])).length; });
  arm('OFF-6c', 'a script\'s lines are lost, its comments and blank lines are not, and a key after it is no line of it', () => { const S = '      - name: Sh\n        run: |\n          # note\n          one --a\n\n          two --b\n        shell: bash\n'; return L(WFT([x(A, B), y(CC, DD), z(), night(S)]), WFT([x(A, B, S), y(CC, DD), z(), night()])).join('|') === 'one --a|two --b'; });
  arm('OFF-6d', 'a `- run: |` step\'s lines are lost too', () => L(WFT([x(A, B), y(CC, DD), z(), night('      - run: |\n          one --a\n')]), WFT([x(A, B, '      - run: |\n          one --a\n'), y(CC, DD), z(), night()])).join() === 'one --a');
  arm('OFF-7', 'a step that moves there but still runs in a push job is not lost', () => !L(WFT([x(A, B), y(CC, DD), z(), night(B)])).length);
  /* item 4 (review 2026-11-28): a command an off-push job already ran is no loss */
  arm('LOST-ci', 'npm install changed to npm ci on the push jobs only: nothing lost (the nightly job ran npm install already)', () => { const ci = (id, s, o = {}) => JOB(id, s, { ...o, setup: rep(SETUP, 'npm install', 'npm ci') }); const t = WFT([ci('x', [A, B], { head: PUSH }), ci('y', [CC, DD]), ci('z', [GATE]), night()]); return back(t) && !L(t).length && L(WFT([ci('x', [A, B], { head: PUSH }), ci('y', [CC, DD]), ci('z', [GATE]), JOB('night', [ONE('Old', 'npm install')], { head: NIGHT, setup: rep(SETUP, 'npm install', 'npm ci') })]), WFT([x(A, B), y(CC, DD), z(), JOB('night', [], { head: NIGHT, setup: rep(SETUP, 'npm install', 'npm ci') })])).join() === 'npm install'; });
  F('OFF-8', 'a new step in a job a push does not run', WFT([x(A, B), y(CC, DD), z(), night(N)]));
  arm('OFF-9', 'runsOnPush: no if: and no needs:, or smoke.yml\'s own pair; nothing else', () => {
    const [p, n] = [PUSH, NIGHT].map((h) => /needs: (.*)\n.*if: (.*)\n/.exec(h).slice(1));
    const r = (needs, i) => W.runsOnPush({ needs, if: i });
    return r(undefined, undefined) && r(p[0], p[1]) && !r(n[0], n[1]) && !r(undefined, p[1]) && !r(p[0], undefined) && !r('perf', p[1]) && !r(p[0], `${p[1]} `);
  });
  /* item 5 (review 2026-11-28): needs: as a list of release-proven alone */
  arm('OFF-list', 'needs: [release-proven] (bare, quoted, spaced) runs on a push like the bare id; a list with another job, or another job, does not', () => {
    const i = /if: (.*)\n/.exec(PUSH)[1]; const r = (needs) => W.runsOnPush({ needs, if: i });
    const shape = W.workflowShape(WFT([JOB('x', [A], { head: rep(PUSH, 'needs: release-proven', 'needs: [release-proven]') }), y(CC), z(), night()]));
    return ['release-proven', '[release-proven]', "['release-proven']", '[ release-proven ]'].every(r) && !['[release-proven, perf]', '[perf]', '[]', 'release-proven-2', '[release-proven]x', "['release-proven]"].some(r) && W.runsOnPush(shape.jobs.get('x'));
  });
  /* Lineups (V4)'s judge waits for the three jobs that measure (2026-12-23) */
  {
    const wait = (list, head = PUSH) => rep(head, 'needs: release-proven', `needs: ${list}`);
    const at = (list, o = {}) => WFT([x(A, B), JOB('y', [CC, DD], { head: wait(list, o.head) }), z(), night()]);
    const runs = (list, o) => { const { jobs } = W.workflowShape(at(list, o)); return W.runsOnPush(jobs.get('y'), jobs); };
    arm('OFF-wait', 'a job that waits for others too runs on a push when each of them does; not behind a nightly job, itself, a job that is not there, or without release-proven first', () =>
      runs('[release-proven, x]') && !['[release-proven, night]', '[release-proven, x, night]', '[release-proven, y]', '[release-proven, nobody]', '[x, release-proven]', '[x, x]'].some((l) => runs(l)) && !runs('[release-proven, x]', { head: NIGHT }));
    arm('OFF-wait-lost', 'a job that now waits for another push job lost nothing, and its changed step moved; one that now waits for a nightly job lost its commands', () =>
      !L(at('[release-proven, x]')).length && L(at('[release-proven, night]')).length > 0
      && !W.workflowDelta(at('[release-proven, x]'), WFT([x(A, B), JOB('y', [CC, N], { head: wait('[release-proven, x]') }), z(), night()]), 'y').why?.includes('a push does not run'));
  }
  arm('OFF-10', 'the job\'s own if: and needs: are the ones read, not a step\'s', () => { const j = W.workflowShape(BASE).jobs; return W.runsOnPush(j.get('x')) && W.runsOnPush(j.get('y')) && !W.runsOnPush(j.get('night')); });

  // ── the files beside smoke.yml ────────────────────────────────────────────
  const frame = (p, uses) => !!W.frameFile(p, uses);
  for (const f of ['tools/mutant-gate.mjs', 'tools/guard-anchors.mjs', 'tools/lib/ci-history.mjs', 'tools/lib/git-auth.mjs', 'tools/lib/guard-deps.mjs', 'tools/lib/mutant-scope.mjs', 'tools/lib/night-proofs.mjs', 'tools/lib/release-proof.mjs', 'tools/lib/idle-jobs.mjs', 'tools/lib/side-by-side.mjs', 'tools/lib/workflow-delta.mjs', 'tests/guard-hygiene.mjs', 'tests/run-ci-local.mjs', 'tests/_is-main.mjs', 'tools/lib/harness-deps.mjs', 'tests/layering.mjs', 'tests/_js-strip.mjs']) arm(`OWN-${f}`, `an edit of ${f} is the full sweep (the gate itself)`, () => /^the gate itself/.test(W.frameFile(f) || ''));
  arm('OWN-all', 'GATE_OWN is every file the gate loads, by its real imports', () => {
    const seen = new Set(); const walk = (f) => { if (seen.has(f)) return; seen.add(f); for (const m of readFileSync(join(root, f), 'utf8').matchAll(/^(?:import|\}) .*?from '(\.{1,2}\/[^']+\.mjs)';?$|^import [^']*'(\.{1,2}\/[^']+\.mjs)';?$/gm)) walk(join(dirname(f), m[1] || m[2]).replace(/\\/g, '/')); };
    walk(G); return seen.size > 5 && [...seen].every((f) => W.GATE_OWN.includes(f));
  });
  for (const f of ['.github/actions/postgres-17/action.yml', '.github/actions/x/run.sh', '.github/CODEOWNERS', 'tools/act/action.yaml', 'action.yml']) arm(`GH-${f}`, `${f} is read to run the workflow: the full sweep`, () => frame(f));
  for (const f of ['package.json', 'package-lock.json', 'npm-shrinkwrap.json', '.npmrc', '.nvmrc', '.node-version', '.tool-versions', '.gitattributes', '.gitmodules', '.lfsconfig', 'services/x/package.json']) arm(`TOOL-${f}`, `${f} decides what a step runs with: the full sweep`, () => frame(f));
  arm('GH-other', 'another workflow, a guard, a source file and a look-alike are none of these', () => !['.github/workflows/pages.yml', '.github/workflows/x.yaml', 'tests/a.mjs', 'src/x.js', 'tests/package.json.mjs', 'src/mypackage.json', 'tools/transaction.yml', 'tools/action.yml.md', 'package.json.bak', 'tests/fixtures/a.npmrc', WF].some((f) => frame(f)));
  arm('GH-called', 'another workflow smoke.yml calls, and a local action outside .github with everything beside it, are', () => frame('.github/workflows/x.yml', ['.github/workflows/x.yml']) && frame('tools/act/run.sh', ['tools/act']) && !frame('tools/actor/run.sh', ['tools/act']) && !frame('tools/act', []));
  arm('GH-nested', 'a file under .github/workflows that is no workflow of its own is read', () => ['.github/workflows/lib/x.yml', '.github/workflows/x.sh', '.github/x/.github/workflows/y.yml', '.github/workflows/x.yml.sh'].every((f) => frame(f)));
  const verdict = (files, texts = {}) => W.pushVerdict({ files, job: 'x', read: () => ({ base: BASE, head: MOVE, ...texts }) });
  arm('PV-1', 'a diff that leaves smoke.yml alone re-proves nothing', () => only(verdict(['src/a.js']), []));
  arm('PV-2', 'a step-only smoke.yml change re-proves its moved step', () => only(verdict([WF, 'src/a.js']), ['Probe C']));
  arm('PV-3', 'a frame file is the full sweep, with or without smoke.yml', () => verdict([WF, G]).full && verdict([G]).full && verdict(['src/a.js', 'package.json']).full);
  const ACT = (t) => rep(t, '      - uses: actions/checkout@v4\n', "      - uses: './tools/act/'\n");
  arm('PV-5', 'a local action smoke.yml names at the base alone, or at HEAD alone, is read', () => verdict(['tools/act/run.sh'], { base: ACT(BASE), head: BASE }).full && verdict(['tools/act/run.sh'], { base: BASE, head: ACT(BASE) }).full && !verdict(['tools/act/run.sh']).full);
  arm('PV-6', 'a local path is read bare or quoted, its last slash off; another value is none', () => ['./a/b', "'./a/b'", './a/b/', "'./a/b/'"].every((u) => W.workflowShape(rep(BASE, 'uses: actions/checkout@v4', `uses: ${u}`)).uses.join() === 'a/b') && !W.workflowShape(rep(BASE, 'uses: actions/checkout@v4', 'uses: x/./y')).uses.length);
  arm('PV-9', 'a frame file beside a moved step is the full sweep, and lists no step to re-prove', () => { const r = verdict([WF, 'package.json']); return r.full && !r.steps.length && !r.moved.length; });
  arm('PV-7', 'a smoke.yml that cannot be read takes its frame file\'s answer', () => verdict(['tools/act/run.sh', WF], { head: 'bad' }).full);
  arm('PV-8', 'smoke.yml changed and unreadable, nothing else: the full sweep', () => verdict([WF], { head: 'bad' }).full);
  const V = (o) => ({ full: false, why: 'w', steps: [], moved: [], ...o });
  const st = (step, job = 'x') => ({ job, step, why: 'w', cmds: [`node tests/${step}.mjs`], proofs: [] });
  arm('MG-1', 'several verdicts: any full is full', () => { const r = W.mergeVerdicts([V(), V({ full: true, why: 'f' })]); return r.full && r.why === 'f'; });
  arm('MG-2', 'several verdicts: the steps add up, each once', () => { const r = { steps: [], moved: [], ...W.mergeVerdicts([V({ steps: [st('a')], moved: [st('a'), st('a', 'y')] }), V({ steps: [st('a'), st('b')], moved: [st('b')] })]) }; return !r.full && r.steps.map((s) => s.step).join() === 'a,b' && r.moved.map((s) => s.job + s.step).join() === 'xa,ya,xb'; });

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
  arm('RG-plain', 'a plain run always runs, registered or not, and in no mutant scope of its own', () => [REG, ['node tests/a.mjs'], undefined].every((registered) => { const r = GT.decide('node tests/a.mjs', { full: false, selected: {}, registered }); return r.run && !r.inFull; }));
  for (const [k, c] of Object.entries({ dot: 'node tests/./a.mjs --mutate', slash: 'node tests//a.mjs --mutate', wrapper: 'node tests/b.mjs --mutate', flags: 'node -r./x.js tests/a.mjs --mutate', value: 'node tests/a.mjs --mutate=0' })) arm(`RG-${k}`, `a command it does not register word for word (${c}) runs, in full`, () => { const r = GT.decide(c, { full: false, selected: { 'tests/a.mjs': 'x', 'tests/b.mjs': 'x' }, registered: REG }); return r.run && r.inFull === true; });
  arm('RG-2', 'the registered commands are this job\'s gated proofs, guard steps\' and frame steps\' alike', () => {
    const t = WFT([x(A, STEP('Frame', [gated('f'), gated('f', '--selftest')], { pre: '        env:\n          HR_A: b\n' }), ONE('One', gated('o'), '        shell: bash\n'), STEP('Bare', ['node tests/u.mjs --mutate', 'node tests/v.mjs', 'node tools/mutant-gate.mjs node tests/w.mjs --check'])), y(B), z(), night()]);
    return W.registeredIn(t, 'x').sort().join('|') === 'node tests/a.mjs --mutate|node tests/f.mjs --mutate|node tests/f.mjs --selftest|node tests/o.mjs --mutate' && (() => { try { W.registeredIn(t, 'nojob'); return false; } catch (e) { return /job nojob is not in smoke\.yml/.test(e.message); } })();
  });
  for (const [k, c] of Object.entries({ pdot: 'node tests/./n.mjs --mutate', pup: 'node tests/../tests/n.mjs --mutate', pslash: 'node tests//n.mjs --mutate', dot: 'node tools/./mutant-gate.mjs node tests/n.mjs --mutate', slash: 'node tools//mutant-gate.mjs node tests/n.mjs --mutate', up: 'node tools/../tools/mutant-gate.mjs node tests/n.mjs --mutate', lead: 'node ./tests/n.mjs --mutate', sh: 'bash tools/gated.sh node tests/n.mjs --mutate', mjs: 'node tools/gated.mjs node tests/n.mjs --mutate', word: 'node tests/n.mjs mutate', flags: 'node tools/mutant-gate.mjs node -r./tests/x.js tests/n.mjs --mutate', src: 'node src/n.js --mutate', ext: 'node tests/n --mutate', twice: 'node tools/mutant-gate.mjs node tools/mutant-gate.mjs node tests/n.mjs --mutate', bashmjs: 'bash tests/n.mjs --mutate', shortflag: 'node tests/n.mjs -x', flagword: 'node tests/n.mjs --x=a;b' })) F(`SP-${k}`, `a command spelled ${c}`, withX(STEP('Probe N', [c])));

  // ── the step the last nightly left red ────────────────────────────────────
  const swept = (o) => W.sweptRed({ sweepText: BASE, headText: MOVE, job: 'x', jobs: { x: 'success', y: 'failure', z: 'success', night: 'success' }, id: 5, ...o });
  arm('SR-1', 'a step the sweep held in a job it left red, in another job now: re-proved, its plain run named too', () => { const r = swept(); return r.map((s) => s.step).join('|') === 'node tests/c.mjs|node tests/c.mjs --mutate' && r[1].proofs.length === 1 && !r[0].proofs.length && r[1].cmds.join() === 'node tests/c.mjs --mutate' && r.every((s) => s.job === 'x') && /job y, which the last nightly \(5\)/.test(r[0].why); });
  arm('SR-2', 'one it held in a job it proved green is not', () => !swept({ jobs: { x: 'success', y: 'success', z: 'success', night: 'success' } }).length);
  arm('SR-3', 'a run still in its own job is re-proved when that job is one the sweep left red (a re-deal can bring a red mutant back to it), and not when it proved it', () => swept({ headText: BASE, job: 'y' }).map((s) => s.step).join('|') === 'node tests/c.mjs|node tests/c.mjs --mutate|node tests/d.mjs|node tests/d.mjs --mutate' && !swept({ headText: BASE, job: 'x' }).length);
  arm('SR-4', 'a job the sweep cancelled, skipped or never ran is not green', () => ['cancelled', 'skipped', undefined].every((c) => swept({ jobs: { x: 'success', y: c, z: 'success', night: 'success' } }).length === 2));
  arm('SR-5b', 'a command the sweep\'s file does not hold is judged by every job that ran the same proof of its guard', () => {
    const head = WFT([x(A, B, probe('c', '--mutate --shard=1/2')), y(DD), z(), night()]);
    return swept({ headText: head }).map((s) => s.step).join('|') === 'node tests/c.mjs|node tests/c.mjs --mutate --shard=1/2';
  });
  arm('SR-5', 'a shard that came from a red job is re-proved, and so is the shard of its guard its new job held', () => {
    const s = (n, h) => STEP(`S${n}`, [gated('s', `--mutate --shard=${h}/2`)]);
    return swept({ sweepText: WFT([x(s(1, 1)), y(s(2, 2)), z(), night()]), headText: WFT([x(s(1, 1), s(2, 2)), y(CC), z(), night()]) }).map((q) => q.step).join('|') === 'node tests/s.mjs --mutate --shard=1/2|node tests/s.mjs --mutate --shard=2/2';
  });
  arm('SR-10', 'a shell line the sweep left in a red job is no step of this one', () => { const S = STEP('Sh', ['echo one'], { pre: '        shell: bash\n' }); return !swept({ sweepText: WFT([x(A, B), y(CC, DD, S), z(), night()]), headText: WFT([x(A, B, S), y(CC, DD), z(), night()]) }).length; });
  arm('SR-6', 'but not one that ran another kind of it, nor a new guard', () => !swept({ headText: WFT([x(A, B, STEP('New', [gated('c', '--selftest'), gated('n')])), y(CC, DD), z(), night()]) }).length);
  arm('SR-7', 'a shard that stayed in a job the sweep proved is re-proved when another shard of its guard sat in a red job (a re-deal can move a red mutant into it)', () => {
    const t = WFT([x(STEP('S1', [gated('s', '--mutate --shard=1/2')])), y(STEP('S2', [gated('s', '--mutate --shard=2/2')])), z(), night()]);
    const r = swept({ sweepText: t, headText: t });
    return r.map((q) => q.step).join('|') === 'node tests/s.mjs --mutate --shard=1/2' && /a run of tests\/s\.mjs --mutate sat in job y/.test(r[0].why);
  });
  arm('SR-all', 'with no job asked, every job\'s runs the sweep left red, each with its own job', () => swept({ job: undefined }).map((s) => `${s.job} ${s.step}`).join('|') === 'x node tests/c.mjs|x node tests/c.mjs --mutate|y node tests/d.mjs|y node tests/d.mjs --mutate');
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
  arm('P-1', 'a step-only move keeps the green base and re-proves only the moved step', () => { const r = world(); const p = push(r, moved(r), { runs: [green(1, r.p0)] }); return !p.full && p.base === r.p0 && r.fetched.every((f) => f.some((q) => q.startsWith('+')) && !f.some((q) => /refs\/hr-gate\/(?:green|later|sweep)/.test(q))) && runs(p, 'c') === 'FULL' && runs(p, 'a') === 'SKIP' && /was green here in run 1; 1 step\(s\) of this job moved/.test(p.how); });
  arm('P-new', 'a new step, and a renamed one, is re-proved on a push and nothing else is', () => { const r = world(); const p = push(r, r.commit(r.p0, { [WF]: WFT([x(A, B, EE), y(CC, DD), z(), night()]) }), { runs: [green(1, r.p0)] }); const q = push(r, r.commit(r.p0, { [WF]: rep(BASE, 'name: Probe B', 'name: Probe B2') }), { runs: [green(1, r.p0)] }); return !p.full && runs(p, 'e') === 'FULL' && runs(p, 'a') === 'SKIP' && !q.full && runs(q, 'b') === 'FULL' && runs(q, 'a') === 'SKIP'; });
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
  arm('P-back', 'a step moved and moved back over a red is re-proved (its old job was red too, so its base is before the move)', () => { const r = world(); const p1 = moved(r); const p2 = r.commit(p1, { [WF]: BASE }); const p = push(r, p2, { job: 'y', runs: [green(2, p1, { x: 'failure', y: 'failure' }), green(1, r.p0)] }); return !p.full && p.base === r.p0 && !r.fetched.some((f) => f.some((q) => /refs\/hr-gate\/later/.test(q))) && runs(p, 'c') === 'FULL' && runs(p, 'd') === 'SKIP'; });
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
  arm('P-night-sha', 'a red sweep that names no commit (or a broken one) is the full sweep; a green one needs none', () => { const r = world(); const at = (n) => push(r, r.commit(r.p0, { 'src/x.js': '3' }), { runs: [green(1, r.p0)], nightly: n }); const red = NIGHTLY(r, { ...ALLOK, y: 'failure' }); return at({ ...red, sha: undefined }).full === true && at({ ...red, sha: 'abc' }).full === true && at({ ...red, sha: 'HEAD' }).full === true && !at({ ...NIGHTLY(r), sha: undefined }).full; });
  arm('P-night-absent', 'a job of the sweep\'s file its list does not name is not green either', () => { const r = world(); const { y: _y, ...jobs } = ALLOK; const p1 = moved(r); return runs(push(r, r.commit(p1, { 'src/x.js': '3' }), { runs: [green(2, p1)], nightly: NIGHTLY(r, jobs) }), 'c') === 'FULL'; });
  arm('P-night-full', 'a green in full since a red sweep puts the job back to its diff, and says so', () => { const r = world(); const nightly = { ...NIGHTLY(r, { ...ALLOK, x: 'failure' }), at: new Date(Date.now() - 3600e3).toISOString() }; const p = push(r, moved(r), { runs: [green(1, r.p0)], history: { nightly, fullGreen: { id: 8, sha: 'a', branch: REF, at: new Date().toISOString() } } }); return !p.full && /green in full in run 8/.test(p.said) && runs(p, 'c') === 'FULL'; });
  arm('P-proved', 'main skips what a release run of this very commit proved', () => { const r = world(); const p = push(r, moved(r), { env: { GITHUB_REF_NAME: 'main' }, history: { nightly: NIGHTLY(r), proved: { id: 7, branch: REF } } }); return !p.full && (p.proved || {}).id === 7 && runs(p, 'c') === 'SKIP'; });
  arm('P-proved-touched', 'nor what the diff touches', () => !GT.decide(gated('a'), { full: false, proved: { id: 7, branch: REF }, selected: { 'tests/a.mjs': 'x' } }).run);
  arm('P-lost', 'a push that loses a step is the full sweep and says what is lost, in every job, a nightly-red one too', () => { const r = world(); const s = r.commit(r.p0, { [WF]: WFT([x(A), y(CC, DD), z(), night(B)]) }); return JOBS.every((job) => [ALLOK, { ...ALLOK, [job]: 'failure' }].every((jobs) => { const p = push(r, s, { job, runs: [green(1, r.p0)], nightly: NIGHTLY(r, jobs) }); return p.full && (p.lost || []).length === 2; })); });
  arm('LOST-base', 'a step moved into a push job, then main\'s file restored: nothing lost (measured from the release\'s base, not from the green)', () => { const M0 = WFT([x(A), y(CC, DD), z(), night(B)]); const r = world(M0); const p1 = r.commit(r.p0, { [WF]: WFT([x(A, B), y(CC, DD), z(), night()]) }); const p2 = r.commit(p1, { [WF]: M0 }); const p = push(r, p2, { runs: [green(2, p1), green(1, r.p0)] }); const q = push(r, p2, { job: 'y', runs: [green(2, p1), green(1, r.p0)] }); const s = push(r, p2, { runs: [green(2, p1, { x: 'failure' }), green(1, r.p0)] }); return [p, q, s].every((o) => o.full === true && Array.isArray(o.lost) && !o.lost.length); });
  arm('LOST-green', 'a step lost since the release\'s base is lost on a push whose green had already lost it: the full sweep, and red', () => { const r = world(); const p1 = r.commit(r.p0, { [WF]: WFT([x(A), y(CC, DD), z(), night(B)]) }); const p2 = r.commit(p1, { 'src/x.js': '9' }); const p = push(r, p2, { runs: [green(2, p1), green(1, r.p0)] }); return p.full === true && (p.lost || []).length === 2 && /release's base/.test(p.why); });
  arm('SR-every', 'mutant-control controls the guard of a run swept red in ANY job, and this job re-proves only its own', () => { const r = world(); const p1 = r.commit(r.p0, { [WF]: MOVE }); const p2 = r.commit(p1, { 'src/x.js': '9' }); const p = push(r, p2, { job: 'z', runs: [green(2, p1), green(1, r.p0)], nightly: NIGHTLY(r, { ...ALLOK, y: 'failure' }) }); return !p.full && p.reprove.guards.includes('tests/c.mjs') && !p.reprove.steps.length && !Object.keys(p.reprove.commands).length; });
  arm('P-night-err', 'a nightly that cannot be read, or none, is the full sweep of a nightly-only push, and the log says why', () => { const r = world(); const s = r.commit(r.p0, { 'src/x.js': '3' }); const a = push(r, s, { runs: [green(1, r.p0)], history: { nightlyError: 'HTTP 502' } }); const b = push(r, s, { runs: [green(1, r.p0)], history: { nightly: null } }); return a.full === true && /could not be read \(HTTP 502\)/.test(a.said) && b.full === true && /no nightly sweep on record/.test(b.said); });
  arm('HP-1', 'historyPolicy: a sweep that cannot be read, or none, is full under every HR_RELEASE_PROOFS value, and says why', () => [true, false].every((nightlyOnly) => { const o = { job: 'x', event: 'push', ref: REF, now: Date.now(), nightlyOnly }; const e = HI.historyPolicy({ nightlyError: 'HTTP 502' }, o); const n = HI.historyPolicy({ nightly: null }, o); return e.full === true && /could not be read \(HTTP 502\)/.test(e.why) && n.full === true && /no nightly/.test(n.why); }));
  arm('P-lost-cache', 'and the job\'s second gate command reads it off the plan\'s cache', () => { const r = world(); const s = r.commit(r.p0, { [WF]: WFT([x(A), y(CC, DD), z(), night(B)]) }); return (push(r, s, { runs: [green(1, r.p0)], times: 2 }).lost || []).length === 2; });
  arm('P-reg', 'a command this job does not register runs in full on a real push', () => { const r = world(); const p = push(r, r.commit(r.p0, { 'src/x.js': '3' }), { runs: [green(1, r.p0)] }); return runs(p, 'a') === 'SKIP' && runs(p, 'zz') === 'FULL' && GT.decide('node tests/./a.mjs --mutate', p).run && GT.decide('node tests/a.mjs', p).run; });
  arm('P-map', 'a guard map that cannot be built is the full sweep', () => { const r = world(); r.head = moved(r); const io = { ...r.io(), select: () => { throw new Error('map'); } }; const log = console.log; console.log = () => {}; try { return GT.planFor({ GITHUB_ACTIONS: 'true', GITHUB_EVENT_NAME: 'push', GITHUB_REF_NAME: REF, GITHUB_SHA: r.head, GITHUB_JOB: 'x', GITHUB_RUN_ID: '900', GITHUB_REPOSITORY: REPO, RUNNER_TEMP: tmp, HR_RELEASE_PROOFS: 'nightly-only' }, { io, stand: { history: { nightly: NIGHTLY(r) }, get: github([]), turn: ++turn } }).full === true; } finally { console.log = log; } });
  arm('P-base-none', 'a base that cannot be found is the full sweep', () => { const r = world(); const s = moved(r); r.main = r.commit(null, { [WF]: BASE }); return push(r, s).full === true; });
  arm('P-head-unreadable', 'a smoke.yml that cannot be read at HEAD is the full sweep, though nothing in the diff names it', () => { const r = world('bad'); return push(r, r.commit(r.p0, { 'src/x.js': '3' }), { runs: [green(1, r.p0)] }).full === true; });
  arm('P-key', 'a plan is cached for its own job, run, attempt, switch and range alone', () => {
    const r = world(); const s = moved(r); const nightly = NIGHTLY(r); const at = (env, job = 'x') => push(r, s, { job, nightly, runs: [green(1, r.p0)], env, deps: { turn: 'shared' } });
    const p = at({}); return !p.full && runs(p, 'c') === 'FULL' && runs(at({}, 'y'), 'd') === 'SKIP' && ['GITHUB_SHA', 'GITHUB_BASE_REF', 'HR_MUTANT_GATE_RANGE'].every((k) => at({ [k]: 'other' }).said !== '') && at({ GITHUB_RUN_ID: '901' }).said !== '' && at({ GITHUB_RUN_ATTEMPT: '2' }).said !== '' && at({ HR_RELEASE_PROOFS: '' }).said !== '' && at({ GITHUB_REF_NAME: 'next' }).said !== '' && at({ GITHUB_EVENT_NAME: 'workflow_dispatch' }).said !== '' && at({}).said === '';
  });
  let asked = 0; const rehearse = (r, a, b, o = {}) => push(r, b, { env: { GITHUB_EVENT_NAME: 'workflow_dispatch', GITHUB_REF_NAME: 'lane/x', HR_MUTANT_GATE_RANGE: `${a}..${b}` }, history: null, get: () => { asked++; throw new Error('a rehearsal asks for no history'); }, ...o });
  arm('P-rehearse', 'a rehearsal of A..B is planned as a push measured from A: the moved step in full, nothing else', () => { asked = 0; const r = world(); const p = rehearse(r, r.p0, moved(r)); return !asked && !p.full && p.base === r.p0 && /a rehearsal of/.test(p.how) && runs(p, 'c') === 'FULL' && runs(p, 'a') === 'SKIP'; });
  arm('P-rehearse-frame', 'a rehearsal of a frame change is the full sweep', () => { const r = world(); return rehearse(r, r.p0, r.commit(r.p0, frameEdits.timeout)).full === true; });
  arm('P-rehearse-tip', 'a rehearsal reads the range\'s own tip, and registers the checkout\'s commands', () => { const r = world(); const tip = r.commit(r.p0, { 'tests/a.mjs': '1' }); const head = moved(r, tip); const p = push(r, head, { env: { GITHUB_EVENT_NAME: 'workflow_dispatch', GITHUB_REF_NAME: 'lane/x', HR_MUTANT_GATE_RANGE: `${r.p0}..${tip}` }, history: null }); return !p.full && p.changed.join() === 'tests/a.mjs' && runs(p, 'c') === 'SKIP' && p.registered.includes('node tests/c.mjs --mutate'); });
  arm('P-rehearse-bad', 'a range that is not two full shas is the full sweep', () => { const r = world(); const s = moved(r); return ['a..b', `${r.p0}..`, `x${r.p0}..${s}`, `${r.p0}..${s}x`, `${r.p0}...${s}`].every((range) => push(r, s, { env: { GITHUB_EVENT_NAME: 'workflow_dispatch', GITHUB_REF_NAME: 'lane/x', HR_MUTANT_GATE_RANGE: range }, history: null }).full === true); });
  arm('P-rehearse-fetch', 'a rehearsal fetches both ends', () => ['base', 'tip'].every((end) => { const r = world(); const s = moved(r); const head = r.commit(s, { 'src/x.js': '8' }); r.gone.add(end === 'base' ? r.p0 : s); const p = push(r, head, { env: { GITHUB_EVENT_NAME: 'workflow_dispatch', GITHUB_REF_NAME: 'lane/x', HR_MUTANT_GATE_RANGE: `${r.p0}..${s}` }, history: null }); return !p.full && runs(p, 'c') === 'FULL'; }));
  arm('P-cache', 'the plan is kept under RUNNER_TEMP', () => { const r = world(); const p = push(r, moved(r), { runs: [green(1, r.p0)] }); return dirname(p.cachePath) === tmp; });
  const abs = join(tmp, 'extra.sh').replace(/\\/g, '/');
  arm('P-extra', 'a guard outside the map is read for the diff on every command, and picked when the diff touches it alone', () => { writeFileSync(abs, 'echo hi\n'); const r = world(); const at = (files, extraGuards) => push(r, r.p0, { deps: { files, extraGuards }, env: { HR_RELEASE_PROOFS: '' } }).selected; return abs in at([abs], [abs]) && !(abs in at(['src/x.js'], [abs])) && !(abs in at([abs], [])) && !('tests/zz.mjs' in at(['tests/zz.mjs'].slice(1), ['tests/zz.mjs'])); });
  arm('P-reader', 'with no stand-in, GitHub is asked, by the reader of this run\'s environment', () => {
    const r = world(); r.head = moved(r); const log = console.log; console.log = () => {}; let env = null;
    const e = { GITHUB_ACTIONS: 'true', GITHUB_EVENT_NAME: 'push', GITHUB_REF_NAME: REF, GITHUB_SHA: r.head, GITHUB_JOB: 'x', GITHUB_RUN_ID: '900', GITHUB_REPOSITORY: REPO, RUNNER_TEMP: tmp, HR_RELEASE_PROOFS: 'nightly-only', SEQ: `${++turn}` };
    const g = github([green(1, r.p0)]); const read = (p) => (/status=completed&per_page=50/.test(p) ? { workflow_runs: [{ id: 77, event: 'schedule', status: 'completed', conclusion: 'failure', head_sha: r.root, updated_at: new Date().toISOString() }] } : /runs\/77\/jobs/.test(p) ? { jobs: Object.entries({ ...ALLOK, y: 'failure' }).map(([name, conclusion]) => ({ name, conclusion })) } : g(p));
    try { const p = GT.planFor({ ...e, GITHUB_RUN_ID: `r${turn}` }, { io: { ...r.io(), reader: (x2) => { env = x2; return read; } } }); const y2 = GT.planFor({ ...e, GITHUB_JOB: 'y', GITHUB_RUN_ID: `r${turn}` }, { io: { ...r.io(), reader: () => read } }); return !p.full && p.base === r.p0 && runs(p, 'c') === 'FULL' && env.GITHUB_JOB === 'x' && y2.full && /did not prove job y/.test(y2.why); } finally { console.log = log; }
  });
  arm('P-select', 'the selection is handed the diff, its base and its lines, and a rehearsal\'s own texts', () => {
    const r = world(); const tip = r.commit(r.p0, { 'tests/a.mjs': '1' }); let got = null; const io = (x2) => ({ ...x2.io(), select: (changed, o) => { got = { changed, ...o }; return new Map(); }, diff: () => ({ files: ['tests/a.mjs'], regions: 'lines' }) });
    const at = (range) => { r.head = tip; const log = console.log; console.log = () => {}; try { return GT.planFor({ GITHUB_ACTIONS: 'true', GITHUB_EVENT_NAME: range ? 'workflow_dispatch' : 'push', GITHUB_REF_NAME: range ? 'lane/x' : REF, GITHUB_SHA: tip, GITHUB_JOB: 'x', GITHUB_RUN_ID: `s${++turn}`, GITHUB_REPOSITORY: REPO, RUNNER_TEMP: tmp, HR_RELEASE_PROOFS: 'nightly-only', ...(range ? { HR_MUTANT_GATE_RANGE: range } : {}) }, { io: io(r), stand: { history: range ? null : { nightly: NIGHTLY(r) }, get: github([green(1, r.p0)]), turn: ++turn } }); } finally { console.log = log; } };
    at(''); const push1 = got; at(`${r.p0}..${tip}`); const re = got;
    return push1.changed.join() === 'tests/a.mjs' && push1.base === r.p0 && push1.regions === 'lines' && push1.read === undefined && typeof re.read === 'function' && re.base === r.p0;
  });
  for (const k of ['HR_MUTANT_GATE_FILES', 'HR_GATE_HISTORY']) for (const v of ['', 'x', '{}']) arm(`HOOK-${k}-${v}`, `${k}='${v}' on a push is refused: the full sweep`, () => { const r = world(); const p = push(r, r.commit(r.p0, { 'src/x.js': '3' }), { runs: [green(1, r.p0)], env: { [k]: v } }); return p.full === true && p.why.startsWith(`${k} is set`); });
  arm('HOOK-off', 'neither hook set: the push is gated', () => { const r = world(); return !push(r, r.commit(r.p0, { 'src/x.js': '3' }), { runs: [green(1, r.p0)] }).full; });

  // ── the modes, the main side and the fetches (shallow, as a runner's checkout is) ──
  const mode = (o) => GT.decideMode({ GITHUB_ACTIONS: 'true', ...o });
  const hand = (ref, range = '') => mode({ GITHUB_EVENT_NAME: 'workflow_dispatch', GITHUB_REF_NAME: ref, HR_MUTANT_GATE_RANGE: range });
  arm('MO-1', 'a run outside GitHub, HR_MUTANT_GATE=all, the schedule and any other event are the full sweep', () => GT.decideMode({}).full && GT.decideMode({ GITHUB_ACTIONS: 'true' }).full && GT.decideMode({ GITHUB_EVENT_NAME: 'push' }).full && mode({ GITHUB_EVENT_NAME: 'push', HR_MUTANT_GATE: 'all' }).full && mode({ GITHUB_EVENT_NAME: 'schedule', GITHUB_REF_NAME: 'lane/x', HR_MUTANT_GATE_RANGE: 'a..b' }).full && mode({ GITHUB_EVENT_NAME: 'merge_group' }).full);
  arm('MO-2', 'a push and a pull request are gated, whatever a range says', () => ['push', 'pull_request'].every((e) => ['', 'full', 'a..b'].every((r) => { const m = mode({ GITHUB_EVENT_NAME: e, GITHUB_REF_NAME: 'release/v1', HR_MUTANT_GATE_RANGE: r }); return !m.full && !m.rehearsal && m.event === e; })));
  arm('MO-3', 'a release or next started by hand with no range is gated like its push; a lane or main is the full sweep', () => ['release/v1', 'next'].every((r) => !hand(r).full && !hand(r).rehearsal) && ['main', 'lane/x', 'lane/release/v1', 'xnext'].every((r) => hand(r).full) && mode({ GITHUB_EVENT_NAME: 'workflow_dispatch' }).full);
  arm('MO-4', 'a range is a rehearsal anywhere but main; rehearse_range=full is the full sweep anywhere', () => ['lane/x', 'release/v1', 'next'].every((r) => hand(r, 'a..b').rehearsal === true && hand(r, 'full').full === true) && hand('main', 'a..b').full === true && hand('main', 'full').full === true);
  const on = (o, v = 'nightly-only') => GT.nightlyOnly({ GITHUB_ACTIONS: 'true', GITHUB_EVENT_NAME: 'push', HR_RELEASE_PROOFS: v, ...o });
  arm('MO-5', 'the switch governs a release or next push and a rehearsal, and nothing else', () => ['release/v1', 'next'].every((r) => on({ GITHUB_REF_NAME: r }) === 'guard-side' && on({ GITHUB_REF_NAME: r }, 'plain-only') === 'plain' && on({ GITHUB_REF_NAME: r }, '') === false && on({ GITHUB_REF_NAME: r }, 'x') === false) && ['main', 'lane/release/v1', undefined].every((r) => on({ GITHUB_REF_NAME: r }) === false) && on({ GITHUB_EVENT_NAME: 'workflow_dispatch', GITHUB_REF_NAME: 'lane/x', HR_MUTANT_GATE_RANGE: 'a..b' }) === 'guard-side' && on({ GITHUB_EVENT_NAME: 'schedule', GITHUB_REF_NAME: 'next' }) === false);
  arm('MO-6', 'what a release proves: the guard side, nothing, or the whole diff', () => { const L = ['src/a.js', 'tests/a.mjs', 'tools/b.mjs', '.github/w.yml', 'x/tests/a.mjs']; const s = (h) => { const r = GT.releaseScope(L, h); return `${r.changed.join()} ${r.deferred}`; }; return s('guard-side') === 'tests/a.mjs,tools/b.mjs,.github/w.yml 2' && s('plain') === ' 2' && s(undefined) === `${L.join()} 0` && s(false) === `${L.join()} 0`; });
  const shallow = (o = {}) => Object.assign(world(), { shallow: true }, o);
  const CFG = ['config,remote.origin.promisor,true', 'config,remote.origin.partialclonefilter,blob:none'];
  arm('FE-1', 'in a shallow checkout a fetch is blobless, tagless and 50 deep, from origin, of this head and main', () => { const r = shallow(); const s = moved(r); push(r, s, { runs: [green(1, r.p0)] }); const f = r.fetched.map((q) => q.join()); return f[0] === CFG[0] && f[1] === CFG[1] && f[2] === `fetch,--no-tags,--quiet,--filter=blob:none,--depth=50,origin,+${s}:refs/hr-gate/head,+refs/heads/main:refs/remotes/origin/main`; });
  arm('FE-2', 'a server that refuses the filter is asked again without it', () => { const r = shallow({ refuse: true }); const s = moved(r); const p = push(r, s, { runs: [green(1, r.p0)] }); return !p.full && r.fetched[3].join() === `fetch,--no-tags,--quiet,--depth=50,origin,+${s}:refs/hr-gate/head,+refs/heads/main:refs/remotes/origin/main`; });
  arm('FE-3', 'a fetch that fails, shallow or not, is the full sweep', () => [true, false].every((sh) => { const r = Object.assign(world(), { shallow: sh, offline: true }); return push(r, moved(r), { runs: [green(1, r.p0)] }).full === true; }));
  arm('FE-4', 'in a whole checkout a fetch asks for no depth', () => { const r = world(); const s = moved(r); push(r, s, { runs: [green(1, r.p0)] }); return r.fetched[0].join() === `fetch,--no-tags,--quiet,origin,+${s}:refs/hr-gate/head,+refs/heads/main:refs/remotes/origin/main`; });
  arm('FE-11', 'on a PC a shallow repository is never fetched by depth, and its config is left alone', () => { const r = shallow({ pc: true }); const s = moved(r); const at = (b) => `${b}..${s}`; push(r, s, { runs: [green(1, r.p0)] }); push(r, s, { env: { GITHUB_EVENT_NAME: 'workflow_dispatch', GITHUB_REF_NAME: 'lane/x', HR_MUTANT_GATE_RANGE: at(r.p0) } }); return r.fetched.length > 1 && r.fetched.every((f) => f[0] === 'fetch' && !f.some((q) => /^--(?:depth|filter)/.test(q))); });
  arm('FE-5', 'a merge base further back than 50 is fetched for 400 deep', () => { const r = shallow({ far: 1 }); const p = push(r, moved(r), { runs: [] }); return !p.full && p.base === r.root && r.fetched.some((f) => f.includes('--depth=400')); });
  arm('FE-6', 'a merge base within 50 asks for no more', () => { const r = shallow(); const p = push(r, moved(r), { runs: [] }); return !p.full && !r.fetched.some((f) => f.includes('--depth=400')); });
  arm('FE-7', 'main\'s push fetches its head and its before, two deep', () => { const r = shallow(); const ev = join(tmp, `event-${++turn}.json`); writeFileSync(ev, JSON.stringify({ before: r.p0 })); const s = moved(r); r.gone.add(r.p0); const p = push(r, s, { env: { GITHUB_REF_NAME: 'main', GITHUB_EVENT_PATH: ev } }); return !p.full && p.base === r.p0 && r.fetched.some((f) => f.join() === `fetch,--no-tags,--quiet,--filter=blob:none,--depth=2,origin,+${s}:refs/hr-gate/head,+${r.p0}:refs/hr-gate/before`); });
  arm('FE-8', 'a green, a later commit and the sweep\'s commit the checkout lacks are fetched 50, 1 and 1 deep', () => { const r = shallow(); const n = r.commit(r.root, { 'src/x.js': 'n' }); const p1 = moved(r); const s = r.commit(p1, { [WF]: BASE }); for (const c of [r.p0, p1, n]) r.gone.add(c); const p = push(r, s, { job: 'y', runs: [green(2, p1, { y: 'failure' }), green(1, r.p0)], nightly: { ...NIGHTLY(r), sha: n } }); const at = (c) => r.fetched.find((f) => f.some((q) => q.startsWith(`+${c}:`))) || []; return !p.full && runs(p, 'c') === 'FULL' && at(r.p0).includes('--depth=50') && at(p1).includes('--depth=1') && at(n).includes('--depth=1'); });
  arm('FE-9', 'a pull request is measured from its own base branch', () => { const r = world(); const s = moved(r); const asked2 = []; const io = r.io(); const at = (ref) => { r.head = s; const log = console.log; console.log = () => {}; try { GT.planFor({ GITHUB_ACTIONS: 'true', GITHUB_EVENT_NAME: 'pull_request', GITHUB_REF_NAME: '7/merge', GITHUB_BASE_REF: ref, GITHUB_SHA: s, GITHUB_JOB: 'x', GITHUB_RUN_ID: `q${++turn}`, GITHUB_REPOSITORY: REPO, RUNNER_TEMP: tmp }, { io: { ...io, ok: (a) => { asked2.push(a.join()); return io.ok(a); } }, stand: { history: { nightly: NIGHTLY(r) }, get: github([]), turn: ++turn } }); } finally { console.log = log; } return asked2.splice(0).some((a) => a.includes(`+refs/heads/${ref || 'main'}:refs/remotes/origin/${ref || 'main'}`)); }; return at('next') && at(''); });
  arm('FE-10', 'a push whose head the environment does not name is HEAD', () => { const r = world(); const s = moved(r); const p = push(r, s, { runs: [green(1, r.p0)], env: { GITHUB_SHA: '' } }); return !p.full && r.fetched[0].includes(`+${s}:refs/hr-gate/head`); });
  const rel = (r, o = {}) => ({ id: 40, sha: r.p0, conclusion: 'success', row: { head_branch: 'release/v9.9.8' }, jobs: ALLOK, ...o });
  const held = (r, s, runs2, o = {}) => { r.main = s; const g = github(runs2, { ref: REF }); return push(r, s, { get: (p) => (/event=push&status=success/.test(p) ? g(p) : github([])(p)), ...o }); };
  arm('PR-1', 'a commit main already holds is measured from the previous green release, its moved step re-proved', () => { const r = world(); const s = moved(r); const p = held(r, s, [rel(r)]); return !p.full && p.base === r.p0 && /the previous release/.test(p.how) && runs(p, 'c') === 'FULL'; });
  arm('PR-2', 'with no such release, or none that HEAD is built on, the full sweep', () => { const r = world(); const s = moved(r); const side = r.commit(r.root, { 'src/x.js': 's' }); return held(r, s, []).full === true && held(r, s, [rel(r, { sha: side })]).full === true && held(r, s, [rel(r, { sha: 'f'.repeat(40) })]).full === true && held(r, s, [rel(r, { sha: 'HEAD^' })]).full === true; });
  arm('PR-3', 'a previous release the checkout lacks is fetched', () => { const r = world(); const s = moved(r); r.gone.add(r.p0); const p = held(r, s, [rel(r)]); return !p.full && p.base === r.p0 && r.fetched.some((f) => f.includes(`+${r.p0}:refs/hr-gate/previous`)); });
  arm('PR-6', 'in a shallow checkout that stops short of it, the history is deepened once, whatever the number of releases asked about', () => { const r = Object.assign(world(), { shallow: true, hide: true }); const s = moved(r); const p = held(r, s, [rel(r)]); const deep = () => r.fetched.filter((f) => f.includes('--depth=400')).length; const n = deep(); const q = Object.assign(world(), { shallow: true, hide: true }); const s2 = moved(q); const none = held(q, s2, [rel(q, { id: 41, sha: q.commit(null, { [WF]: BASE }) }), rel(q, { id: 42, sha: q.commit(null, { [WF]: BASE }) })]); return !p.full && p.base === r.p0 && n === 1 && none.full === true && q.fetched.filter((f) => f.includes('--depth=400')).length === 1; });
  arm('PR-7', 'in a whole checkout nothing is deepened', () => { const r = Object.assign(world(), { hide: true }); const s = moved(r); return held(r, s, [rel(r)]).full === true && !r.fetched.some((f) => f.includes('--depth=400')); });
  arm('PR-4', 'a GitHub that cannot be read for it is the full sweep', () => { const r = world(); const s = moved(r); r.main = s; return push(r, s, { get: (p) => { if (/status=success/.test(p)) throw new Error('HTTP 502'); return github([])(p); } }).full === true; });
  arm('PR-5', 'a commit ahead of main is measured from the merge base, whatever releases there are', () => { const r = world(); const p = push(r, moved(r), { get: (q) => (/status=success/.test(q) ? { workflow_runs: [] } : github([])(q)) }); return !p.full && p.base === r.root; });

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
  arm('API-empty', 'an answer with no list of runs: the full sweep', () => [{}, { workflow_runs: null }].every((list) => { const p = answer({ list })[1]; return p.full === true && /GitHub listed no runs of this branch/.test(p.why); }));
  arm('API-throws', 'a GitHub that cannot be read: the full sweep', () => { const r = world(); return push(r, moved(r), { get: () => { throw new Error('HTTP 502'); } }).full === true; });
  arm('API-jobs-throw', 'a job list that cannot be read: the full sweep', () => answer({ jobs: () => { throw new Error('HTTP 502'); } })[1].full === true);
  arm('API-sha-ref', 'a commit that is no full sha, though git would read it: the full sweep', () => answer({ row: { head_sha: 'HEAD' }, jobRow: { head_sha: 'HEAD' } })[1].full === true);
  for (const s of ['queued', 'in_progress', 'waiting', 'requested', 'pending']) arm(`API-live-${s}`, `a run that is ${s} is a row like any other`, () => { const r = world(); const p = push(r, moved(r), { runs: [{ id: 2, sha: r.p0, status: s }, green(1, r.p0)] }); return !p.full && p.base === r.p0; });
  for (const c of ['skipped', 'neutral', 'stale', 'action_required', 'startup_failure']) arm(`API-never-${c}`, `a run that ended ${c} judged nothing: no green, and no commit that could have seen a red`, () => { const r = world(); const bad2 = r.commit(r.p0, { [WF]: 'bad' }); const s = r.commit(bad2, { [WF]: BASE }); const p = push(r, s, { runs: [{ id: 2, sha: bad2, conclusion: c, jobs: ALLOK }, green(1, r.p0)] }); return !p.full && p.base === r.p0; });
  arm('API-live-green', 'a run still going is no green, whatever conclusion it carries', () => { const [r, p] = answer({ row: { status: 'in_progress', conclusion: 'success' } }); return !p.full && p.base === r.root; });
  arm('API-ref', 'no branch in the environment matches no row', () => answer({ row: { head_branch: undefined } }, { env: { GITHUB_REF_NAME: undefined } })[1].full === true);
  arm('API-repo2', 'no repository in the environment matches no row', () => answer({ row: { repository: undefined, head_repository: undefined } }, { env: { GITHUB_REPOSITORY: undefined } })[1].full === true);
  arm('API-sha-ends', 'a commit named with anything before or after its sha: the full sweep', () => ['^', ''].map((after) => { const r = world(); const s = moved(r); const name = after ? `${s}^` : `tags/${r.p0}`; return push(r, s, { runs: [{ id: 1, sha: name, jobs: ALLOK }] }).full; }).every((f) => f === true));
  arm('API-order', 'the newest green counts, whatever order GitHub lists them in', () => { const r = world(); const p1 = moved(r); const s = r.commit(p1, { 'src/x.js': '3' }); return push(r, s, { runs: [green(1, r.p0), green(2, p1)] }).base === p1; });
  arm('API-ask', 'the branch asked about is this one, by its whole name', () => { const r = world(); const asked = []; const g = github([green(1, r.p0)]); push(r, moved(r), { get: (p) => { asked.push(p); return g(p); } }); return asked[0].includes(`branch=${encodeURIComponent(REF)}&`); });
  const full = (row = {}, job = {}) => HI.lastFullGreen({ job: 'x', since: '2026-10-01T00:00:00Z', own: 9, repo: REPO, get: (p) => (/\/jobs/.test(p) ? { jobs: [{ name: 'x', conclusion: 'success', run_id: 3, head_sha: 'a'.repeat(40), ...job }] } : github([{ id: 3, sha: 'a'.repeat(40), conclusion: 'success', row }])(p)) });
  arm('FG-ok', 'a full green GitHub answers in full is one', () => (full() || {}).id === 3);
  const fg = (runs2, o = {}) => HI.lastFullGreen({ job: 'x', since: '2026-10-01T00:00:00Z', own: 9, repo: REPO, get: (p) => { const m = /runs\/(\d+)\/jobs/.exec(p); if (m) { const r = runs2.find((q) => String(q.id) === m[1]); return { jobs: [{ name: 'other', conclusion: 'success', run_id: r.id, head_sha: r.sha }, ...(r.c ? [{ name: 'x', conclusion: r.c, run_id: r.id, head_sha: r.sha }] : [])] }; } return { workflow_runs: runs2.map((r) => ({ ...github([{ id: r.id, sha: r.sha, conclusion: 'failure' }])('').workflow_runs[0], head_branch: r.b || REF, ...(r.at ? { created_at: r.at } : {}) })) }; }, ...o });
  const run3 = (id, c, o = {}) => ({ id, c, sha: String(id % 10).repeat(40), ...o });
  arm('FG-first', 'the newest finished result decides: a green, or a red over an older green; a cancelled one says nothing', () => (fg([run3(1, 'success'), run3(2, 'success')]) || {}).id === 2 && fg([run3(1, 'success'), run3(2, 'failure')]) === null && (fg([run3(1, 'success'), run3(2, 'cancelled')]) || {}).id === 1);
  arm('FG-branch', 'a release and next count, main and a lane do not', () => (fg([run3(1, 'success', { b: 'next' })]) || {}).branch === 'next' && (fg([run3(1, 'success')]) || {}).branch === REF && ['main', 'lane/release/x', 'xnext'].every((b) => fg([run3(1, 'success', { b })]) === null));
  arm('FG-since', 'only a run created after the sweep counts, and no sweep is no proof', () => fg([run3(1, 'success', { at: '2026-09-30T00:00:00Z' })]) === null && fg([run3(1, 'success', { at: '2026-10-01T00:00:00Z' })]) === null && fg([run3(1, 'success')], { since: null }) === null && HI.lastFullGreen({ job: 'x', since: null, own: 9, repo: REPO, get: () => { throw new Error('asked'); } }) === null);
  arm('FG-own', 'this run is no proof of itself', () => fg([run3(9, 'success')]) === null);
  arm('FG-none', 'a job no run holds, and an answer with no runs, is no proof', () => fg([run3(1, null)]) === null && HI.lastFullGreen({ job: 'x', since: '2026-10-01T00:00:00Z', own: 9, repo: REPO, get: () => ({}) }) === null);
  arm('FG-look', 'eight runs are looked back on', () => fg([run3(1, 'success'), ...Array.from({ length: 8 }, (_, i) => run3(i + 12, 'cancelled'))]) === null && (fg([run3(1, 'success'), ...Array.from({ length: 7 }, (_, i) => run3(i + 12, 'cancelled'))]) || {}).id === 1);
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
  arm('CT-6', 'a full plan, no plan and a plan with no selection control everything', () => [{ full: true }, { full: true, selected: {}, reprove: reprove() }, null, undefined, { full: false, reprove: reprove() }, { full: false, selected: null, reprove: reprove() }, { full: false, selected: 'x', reprove: reprove() }].every((p) => ctl(p) === 'tests/c.mjs,tests/d.mjs'));
  const CSTEP = STEP('Mutant control', [`node ${C}`, `node tools/mutant-gate.mjs node ${C} --selftest`]);
  arm('CT-7', 'a release red on its control, then the control step alone moved: every guard is controlled (x was green, y was red)', () => { const r = world(WFT([x(A, B), y(CC, DD, CSTEP), z(), night()])); const p0 = r.commit(r.root, { 'tests/c.mjs': 'vacuous' }); const p1 = r.commit(p0, { [WF]: WFT([x(A, B, CSTEP), y(CC, DD), z(), night()]) }); return ctl(push(r, p1, { runs: [green(1, p0, { y: 'failure' })] })) === 'tests/c.mjs,tests/d.mjs'; });
  arm('CT-8', 'a guard\'s step moved between two other jobs: the job that holds the control controls it', () => { const r = world(); return ctl(push(r, moved(r), { job: 'z', runs: [green(1, r.p0)] })) === 'tests/c.mjs'; });
  arm('CT-9', 'a step the nightly left red beside the control is controlled where it lives now, and so is every run still in the red job', () => { const r = world(); const p1 = moved(r); return ctl(push(r, r.commit(p1, { 'src/x.js': '3' }), { runs: [green(2, p1)], nightly: NIGHTLY(r, { ...ALLOK, y: 'failure' }) })) === 'tests/c.mjs,tests/d.mjs'; });

  // ── the gate's own answer ─────────────────────────────────────────────────
  const probeFile = join(tmp, 'probe.mjs');
  const gate = (r, sha, o = {}) => {
    r.head = sha;
    const e = { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, GITHUB_ACTIONS: 'true', GITHUB_EVENT_NAME: 'push', GITHUB_REF_NAME: REF, GITHUB_SHA: sha, GITHUB_JOB: 'x', GITHUB_RUN_ID: '900', GITHUB_REPOSITORY: REPO, RUNNER_TEMP: tmp, HR_RELEASE_PROOFS: 'nightly-only', ...o.env };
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
  arm('EX-5', 'a proof the diff touches gets the plan as its scope', () => { const r = world(); return gate(r, r.p0, { env: { HR_RELEASE_PROOFS: '' }, stand: { files: [probeFile.replace(/\\/g, '/')] } })[0] === 5; });
  arm('EX-6', 'a scope the environment carries never reaches a full run', () => { const r = world(); return gate(r, r.commit(r.p0, frameEdits.timeout), { env: { HR_MUTANT_SCOPE: 'stale.json' } })[0] === 6; });
  arm('EX-7', 'a skipped proof says so, and is 0 with no run', () => { const r = world(); const [code, said] = gate(r, r.p0, { stand: { files: ['x'] } }); return code === 0 && /SKIP .*not touched by this diff/.test(said); });
  arm('EX-4', 'a command no job registers is run with no scope', () => { const r = world(); return gate(r, r.commit(r.p0, { 'src/x.js': '3' }))[0] === 6; });
  arm('LL-1', 'what a lost step is told names it, and none is nothing', () => GT.lostLine([]) === '' && GT.lostLine(undefined) === '' && /no longer runs 4 command\(s\).*: a \| b \| c \| …/.test(GT.lostLine(['a', 'b', 'c', 'd'])));
  const ng = (texts, env = {}) => GT.nightlyGate({ GITHUB_ACTIONS: 'true', GITHUB_EVENT_NAME: 'push', GITHUB_REF_NAME: REF, HR_RELEASE_PROOFS: 'nightly-only', ...env }, { history: { nightly: { at: new Date().toISOString(), id: 5, sha: 's', jobs: {} } }, base: () => ({ sha: 'b' }), git: { isAncestor: () => true, filesBetween: () => [] }, texts: () => texts });
  arm('NG-1', 'the nightly gate: a release that loses a step since its base is BLOCKED, whatever its last push did', () => { const r = ng([BASE, WFT([x(A), y(CC, DD), z(), night(B)])]); return !r.ok && /no longer runs 2 command/.test(r.why); });
  arm('NG-2', 'the nightly gate: one that loses nothing is open, and a smoke.yml that cannot be read is BLOCKED', () => ng([BASE, MOVE]).ok && !ng([BASE, 'bad']).ok && !ng(['bad', BASE]).ok);

  const ngOf = (o, env = {}) => { try { return GT.nightlyGate({ GITHUB_ACTIONS: 'true', GITHUB_EVENT_NAME: 'push', GITHUB_REF_NAME: REF, HR_RELEASE_PROOFS: 'nightly-only', ...env }, { base: () => ({ sha: 'b' }), git: { isAncestor: () => true, filesBetween: () => [] }, texts: () => [BASE, BASE], ...o }); } catch { return { ok: 'threw' }; } };
  const SWEPT = { nightly: { at: 'now', id: 5, sha: 's', jobs: { x: 'failure', y: 'success' } } };
  const ngIo = (r, sha, nightly, o = {}) => { r.head = sha; return GT.nightlyGate({ GITHUB_ACTIONS: 'true', GITHUB_EVENT_NAME: 'push', GITHUB_REF_NAME: REF, GITHUB_SHA: sha, GITHUB_REPOSITORY: REPO, HR_RELEASE_PROOFS: 'nightly-only' }, { io: { ...r.io(), reader: () => (p) => (/\/jobs/.test(p) ? { jobs: Object.entries(ALLOK).map(([name, conclusion]) => ({ name, conclusion })) } : { workflow_runs: nightly ? [{ id: 5, event: 'schedule', status: 'completed', conclusion: 'failure', head_sha: nightly, updated_at: new Date().toISOString() }] : [] }) }, ...o }); };
  arm('NG-9', 'the nightly gate off git and GitHub: open on a sweep of the base or of a commit on it, BLOCKED on one under it, and on none', () => { const at = (f) => { const r = world(); r.main = r.p0; const s = r.commit(r.p0, { 'src/x.js': '5' }); const n = f(r); return ngIo(r, s, n).ok; }; return at((r) => r.p0) === true && at((r) => r.commit(r.p0, { 'src/x.js': 'on' })) === true && at((r) => r.root) === false && at(() => null) === false; });
  arm('NG-10', 'the nightly gate off git: only docs between the sweep and the base is covered', () => { const r = world(); r.main = r.commit(r.root, { 'docs/a.md': '1' }); return ngIo(r, r.commit(r.main, { 'src/x.js': '5' }), r.root).ok === true; });
  arm('NG-11', 'the nightly gate fetches a sweep the checkout lacks, 400 deep, and asks for none it holds', () => { const go = (gone) => { const r = world(); r.shallow = true; r.main = r.p0; const n = r.commit(r.p0, { 'src/x.js': 'on' }); const s = r.commit(r.p0, { 'src/x.js': '5' }); if (gone) r.gone.add(n); return [ngIo(r, s, n).ok, r.fetched.filter((f) => f.some((q) => /hr-gate\/nightly/.test(q)))]; }; const [a, fa] = go(true); const [b, fb] = go(false); return a === true && fa.length === 1 && fa[0].includes('--depth=400') && b === true && !fb.length; });
  arm('NG-12', 'the nightly gate off git: a step deleted by one push and put in a nightly job by the next is lost', () => { const r = world(); r.main = r.root; const p1 = r.commit(r.p0, { [WF]: WFT([x(A), y(CC, DD), z(), night()]) }); const p2 = r.commit(p1, { [WF]: WFT([x(A), y(CC, DD), z(), night(B)]) }); const g = ngIo(r, p2, r.root); const p = push(r, p2, { runs: [green(2, p1), green(1, r.p0)] }); return g.ok === false && /no longer runs 2 command/.test(g.why) && p.full === true && (p.lost || []).length === 2; });
  arm('NG-5', 'the nightly gate: open on a sweep that covers the base, naming the jobs it left red', () => { const r = ngOf({ history: SWEPT }); return r.ok === true && /left red re-prove in full in their own jobs: x \(failure\)$/.test(r.why); });
  arm('NG-6', 'the nightly gate: BLOCKED on a sweep that cannot be read, none, or one that names no commit', () => ngOf({ history: { nightlyError: 'HTTP 502', nightly: SWEPT.nightly } }).ok === false && ngOf({ history: { nightly: null } }).ok === false && ngOf({ history: { nightly: { ...SWEPT.nightly, sha: undefined } } }).ok === false);
  arm('NG-7', 'the nightly gate: BLOCKED when the base cannot be found, the sweep never saw it, or git cannot say', () => ngOf({ history: SWEPT, base: () => { throw new Error('no base'); } }).ok === false && ngOf({ history: SWEPT, git: { isAncestor: () => false, filesBetween: () => [] } }).ok === false && ngOf({ history: SWEPT, git: { isAncestor: () => { throw new Error('git'); } } }).ok === false);
  arm('NG-8', 'the nightly gate has nothing to say of a full sweep, the switch off, main, a lane or a rehearsal', () => [{ GITHUB_EVENT_NAME: 'schedule' }, { HR_RELEASE_PROOFS: '' }, { GITHUB_REF_NAME: 'main' }, { GITHUB_EVENT_NAME: 'workflow_dispatch', GITHUB_REF_NAME: 'lane/x', HR_MUTANT_GATE_RANGE: 'a..b' }].every((e) => ngOf({ history: { nightly: null } }, e).ok === true));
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
  arm('REAL-4', 'the real smoke.yml, that step moved into a job a push does not run: the full sweep, and it is lost', () => { const m = realMove(); return d(m.off, m.from, m.t).full && L(m.off, m.t).length > 0; });
  return out;
}

// ── the mutants: one rule out of the source each ────────────────────────────
/** [the arm that goes red, the rule taken out, the file, from, to]. `from` must stand in the file exactly once. */
export const MUTANTS = [];
const mut = (id, label, file, from, to) => MUTANTS.push([id, label, file, from, to]);
const R = String.raw;

// tools/lib/workflow-delta.mjs: the reader
const CMDS = R`(?: --[a-z][a-z-]*(?:=[\w./:,-]+)?)*$/;`; const PATHS = R`(?:node (?:tests|tools)(?:\/\w[\w.-]*)+\.m?js`;
mut('F-prefix', 'an env prefix on a command is accepted', D, R`const PLAIN_CMD = /^(?:node tools`, R`const PLAIN_CMD = /^(?:[A-Z_]+=\S+ )*(?:node tools`);
mut('SP-pdot', 'a path segment may be a dot', D, PATHS, R`(?:node (?:tests|tools)(?:\/[\w.-]+)+\.m?js`);
mut('SP-pup', 'a path segment may be two dots', D, PATHS, R`(?:node (?:tests|tools)(?:\/(?:\w[\w.-]*|\.\.))+\.m?js`);
mut('SP-pslash', 'a path segment may be empty', D, PATHS, R`(?:node (?:tests|tools)(?:\/+\w[\w.-]*)+\.m?js`);
mut('SP-src', 'a script anywhere is a guard', D, R`(?:node (?:tests|tools)(?:\/`, R`(?:node (?:tests|tools|src)(?:\/`);
mut('SP-ext', 'a guard needs no extension', D, R`)+\.m?js|bash`, R`)+(?:\.m?js)?|bash`);
mut('SP-sh', 'a second command is an argument (a wrapper)', D, CMDS, R`(?: (?:node|bash)? ?[\w./=:,@%+-]+)*$/;`);
mut('SP-mjs', 'a bare word is an argument', D, CMDS, R`(?: [\w./=:,@%+-]+)*$/;`);
mut('SP-word', 'a bare word is an argument (one word)', D, CMDS, R`(?: (?:--)?[a-z][a-z-]*(?:=[\w./:,-]+)?)*$/;`);
mut('SP-shortflag', 'a one-dash flag is an argument', D, R`(?: --[a-z][a-z-]*(?:=`, R`(?: --?[a-z][a-z-]*(?:=`);
mut('SP-flagword', 'a flag\'s value may hold shell syntax', D, R`(?:=[\w./:,-]+)?)*$/;`, R`(?:=\S+)?)*$/;`);
mut('SP-lead', 'a path may start with ./', D, R`(?:node (?:tests|tools)(?:`, R`(?:node (?:\.\/)?(?:tests|tools)(?:`);
mut('SP-flags', 'node may carry flags before the guard', D, R`)?(?:node (?:tests|tools)`, R`)?(?:node (?:-\S+ )?(?:tests|tools)`);
mut('SP-bashmjs', 'bash may run a module', D, R`)*\w[\w.-]*\.sh)`, R`)*\w[\w.-]*\.(?:sh|mjs))`);
mut('F-prefix', 'a command may start later in its line', D, R`const PLAIN_CMD = /^(?:node`, R`const PLAIN_CMD = /(?:node`);
mut('F-tail-or-true', 'a command may carry any tail', D, CMDS, R`(?: .*)?$/;`);
mut('F-tail-pipe', 'a command may end in a pipe', D, R`?)*$/;
const CANCELLED`, R`?)*(?: \| .*)?$/;
const CANCELLED`);
mut('F-npx', 'a command may be any program', D, R`)?(?:node (?:tests`, R`)?(?:npx .*|node (?:tests`);
mut('SM-19', 'a bash guard is not a guard command', D, R`|bash (?:\w[\w.-]*\/)*\w[\w.-]*\.sh)`, R`)`);
mut('SM-19', 'a bash guard is at the root only', D, R`|bash (?:\w[\w.-]*\/)*\w`, R`|bash \w`);
mut('SM-19', 'a .js guard is not a guard command', D, R`)+\.m?js|bash`, R`)+\.mjs|bash`);
mut('SM-19', 'a flag may have no value', D, R`(?:=[\w./:,-]+)?)*$/;`, R`)*$/;`);
for (const [k, f, t] of [['a dot', R`(?:\/\w[\w.-]*)+\.m?js`, R`(?:\/\w[\w-]*)+\.m?js`], ['a dash', R`(?:\/\w[\w.-]*)+\.m?js`, R`(?:\/\w[\w.]*)+\.m?js`], ['a dash in a folder', R`bash (?:\w[\w.-]*\/)*`, R`bash (?:\w[\w.]*\/)*`], ['a dot in a folder', R`bash (?:\w[\w.-]*\/)*`, R`bash (?:\w[\w-]*\/)*`], ['a dash in a script', R`\/)*\w[\w.-]*\.sh`, R`\/)*\w[\w.]*\.sh`], ['a dot in a script', R`\/)*\w[\w.-]*\.sh`, R`\/)*\w[\w-]*\.sh`], ['a dash in a flag', R`--[a-z][a-z-]*`, R`--[a-z][a-z]*`], ['a dot in a value', R`(?:=[\w./:,-]+)?`, R`(?:=[\w/:,-]+)?`], ['a slash in a value', R`(?:=[\w./:,-]+)?`, R`(?:=[\w.:,-]+)?`], ['a colon in a value', R`(?:=[\w./:,-]+)?`, R`(?:=[\w./,-]+)?`], ['a comma in a value', R`(?:=[\w./:,-]+)?`, R`(?:=[\w./:-]+)?`], ['a dash in a value', R`(?:=[\w./:,-]+)?`, R`(?:=[\w./:,]+)?`], ['tools/', R`(?:node (?:tests|tools)(?:\/`, R`(?:node (?:tests)(?:\/`]]) mut('SM-19', `a guard command may not carry ${k}`, D, f, t);
mut('F-new-if', 'any if: is the one a guard step may carry', D, R`const cond = rest[0] === CANCELLED ? rest.shift() : '';`, R`const cond = /^ {8}if: /.test(rest[0] || '') ? rest.shift() : '';`);
mut('SM-1', 'no if: is the one a guard step may carry', D, R`const cond = rest[0] === CANCELLED ? rest.shift() : '';`, R`const cond = '';`);
mut('F-run-first', 'other keys before run: are skipped', D, R`const run = String(rest.shift());`, R`while (rest.length && !rest[0].startsWith('        run: ')) rest.shift(); const run = String(rest.shift());`);
mut('F-run-key', 'any key is the run: key', D, R` || !run.startsWith('        run: ')) return null;`, R`) return null;`);
mut('F-no-name', 'a step needs no name', D, R`if (!first.startsWith('      - name: ') || !run`, R`if (!run`);
mut('SM-21', 'a blank line in a step\'s block is a command', D, R`const body = rest.filter(Boolean);`, R`const body = rest;`);
mut('F-in-comment', 'a comment line in a run: block is dropped', D, R`const body = rest.filter(Boolean);`, R`const body = rest.filter((l) => l && !/^ *#/.test(l));`);
mut('F-continued', 'a continued line is joined', D, R`const body = rest.filter(Boolean);`, R`const body = rest.filter(Boolean).join('\n').replace(/ \\\n +/g, ' ').split('\n');`);
mut('F-deeper', 'lines at any depth inside run: | are commands', D, R`(l.startsWith('          ') ? l.slice(10) : l)`, R`l.trim()`);
mut('F-nine', 'a line at any depth loses ten characters', D, R`(l.startsWith('          ') ? l.slice(10) : l)`, R`l.slice(10)`);
mut('F-after-block', 'keys after a run: | block are ignored', D, R`? body.map((l) =>`, R`? body.filter((q) => /^ {10}/.test(q)).map((l) =>`);
mut('F-after-one', 'keys after a one-line run: are ignored', D, R`: [one, ...body];`, R`: [one];`);
mut('F-empty-run', 'a step with no command is a guard step', D, R`return cmds.length && cmds.every(`, R`return cmds.every(`);
mut('F-tail-semi', 'one plain command makes a guard step', D, R`cmds.every((c) => PLAIN_CMD.test(c) && ![SELF, ...SETUP].includes(guardFileOf(c)))`, R`PLAIN_CMD.test(cmds[0].replace(/ ; true| ;.*/, ''))`);
mut('F-gate-self', 'the gate\'s own steps can move', D, R`![SELF, ...SETUP].includes(`, R`![...SETUP].includes(`);
mut('F-setup-step', 'the snapshot\'s step can move', D, R`![SELF, ...SETUP].includes(`, R`![SELF].includes(`);
for (const [k, from, to] of [['R-nbsp', '[\\p{Z}\\p{C}\\uFFFD]', '[\\p{Zl}\\p{Zp}\\p{C}\\uFFFD]'], ['R-ls', '[\\p{Z}\\p{C}\\uFFFD]', '[\\p{Zs}\\p{Zp}\\p{C}\\uFFFD]'], ['R-ps', '[\\p{Z}\\p{C}\\uFFFD]', '[\\p{Zs}\\p{Zl}\\p{C}\\uFFFD]'], ['R-nel', '[\\p{Z}\\p{C}\\uFFFD]', '[\\p{Z}\\p{Cf}\\uFFFD]'], ['R-bom', '[\\p{Z}\\p{C}\\uFFFD]', '[\\p{Z}\\p{Cc}\\uFFFD]'], ['R-broken', '\\p{C}\\uFFFD]', '\\p{C}]'], ['R-tab', '(?![ \\n])', '(?![ \\n\\t])'], ['R-cr', '(?![ \\n])', '(?![ \\n\\r])']]) mut(k, `a character is not refused (${k})`, D, from, to);
mut('R-ideo', 'only the first refused kind is looked for', D, R`(?![ \n])[\p{Z}\p{C}\uFFFD]`, R`(?![ \n])[  \p{Zl}\p{Zp}\p{C}\uFFFD]`);
mut('R-nbsp-cmd', 'no character is refused', D, R`if (odd) throw new Error(`, R`if (false) throw new Error(`);
mut('SM-10', 'CRLF is not read as LF', D, R`String(text).replace(/\r\n/g, '\n')`, R`String(text)`);
mut('R-cr-key', 'every CR is dropped, a lone one too', D, R`String(text).replace(/\r\n/g, '\n')`, R`String(text).replace(/\r/g, '')`);
const VAL = R`const VALUE = /^(?:'[^']*'|\[(?:[\w, /-]|'[\w*/-]*')*\]|[\w$./](?:(?!: | #).)*(?<!:))$/;`;
const val = (id, label, to) => mut(id, label, D, VAL, `const VALUE = ${to};`);
val('V-sq', 'a single-quoted value may run on', R`/^(?:'[^']*'?|\[(?:[\w, /-]|'[\w*/-]*')*\]|[\w$./](?:(?!: | #).)*(?<!:))$/`);
val('V-after-quote', 'words may follow a quoted value', R`/^(?:'[^']*'.*|\[(?:[\w, /-]|'[\w*/-]*')*\]|[\w$./](?:(?!: | #).)*(?<!:))$/`);
val('V-ok', 'a quoted value is not read', R`/^(?:\[(?:[\w, /-]|'[\w*/-]*')*\]|[\w$./](?:(?!: | #).)*(?<!:))$/`);
val('V-flow', 'a list may run on', R`/^(?:'[^']*'|\[(?:[\w, /-]|'[\w*/-]*')*\]?|[\w$./](?:(?!: | #).)*(?<!:))$/`);
val('V-flow-quote', 'a quoted word of a list may run on', R`/^(?:'[^']*'|\[(?:[\w, /-]|'[\w*/-]*'?)*\]|[\w$./](?:(?!: | #).)*(?<!:))$/`);
val('V-flow-star', 'an alias in a list is read', R`/^(?:'[^']*'|\[(?:[\w, */-]|'[\w*/-]*')*\]|[\w$./](?:(?!: | #).)*(?<!:))$/`);
val('V-after-flow', 'words may follow a list', R`/^(?:'[^']*'|\[(?:[\w, /-]|'[\w*/-]*')*\].*|[\w$./](?:(?!: | #).)*(?<!:))$/`);
val('V-ok', 'a list is not read', R`/^(?:'[^']*'|[\w$./](?:(?!: | #).)*(?<!:))$/`);
for (const [id, c] of [['V-dq', '"'], ['V-map', '{'], ['V-anchor', '&'], ['V-alias', '*'], ['V-tag', '!'], ['V-keep-mark', '|'], ['V-fold', '>'], ['V-reserved', '@'], ['V-pct', '%'], ['V-tick', '`'], ['V-quest', '?'], ['V-dashval', '-']]) val(id, `a value may start with ${c}`, R`/^(?:'[^']*'|\[(?:[\w, /-]|'[\w*/-]*')*\]|[\w$./` + (c === '-' ? '\\-' : c) + R`](?:(?!: | #).)*(?<!:))$/`);
val('V-colon', 'a plain value may hold ": "', R`/^(?:'[^']*'|\[(?:[\w, /-]|'[\w*/-]*')*\]|[\w$./](?:(?! #).)*(?<!:))$/`);
val('V-comment', 'a plain value may hold " #"', R`/^(?:'[^']*'|\[(?:[\w, /-]|'[\w*/-]*')*\]|[\w$./](?:(?!: ).)*(?<!:))$/`);
val('V-colon-end', 'a plain value may end in ":"', R`/^(?:'[^']*'|\[(?:[\w, /-]|'[\w*/-]*')*\]|[\w$./](?:(?!: | #).)*)$/`);
for (const [k, to] of [['$', R`[\w./]`], ['.', R`[\w$/]`], ['/', R`[\w$.]`]]) val('V-ok', `a plain value may not start with ${k}`, R`/^(?:'[^']*'|\[(?:[\w, /-]|'[\w*/-]*')*\]|` + to + R`(?:(?!: | #).)*(?<!:))$/`);
for (const [k, to] of [['a comma', R`[\w /-]`], ['a space', R`[\w,/-]`], ['a slash', R`[\w, -]`], ['a dash', R`[\w, /]`]]) val('V-ok', `a list may not hold ${k}`, R`/^(?:'[^']*'|\[(?:` + to + R`|'[\w*/-]*')*\]|[\w$./](?:(?!: | #).)*(?<!:))$/`);
for (const [k, to] of [['a star', R`[\w/-]`], ['a slash', R`[\w*-]`], ['a dash', R`[\w*/]`]]) val('V-ok', `a quoted word of a list may not hold ${k}`, R`/^(?:'[^']*'|\[(?:[\w, /-]|'` + to + R`*')*\]|[\w$./](?:(?!: | #).)*(?<!:))$/`);
mut('V-indent-mark', 'an indent mark is read', D, R`const opens = pair && value === '|';`, R`const opens = pair && /^\|\d?$/.test(value);`);
mut('V-keep-mark', 'a keep mark is read', D, R`const opens = pair && value === '|';`, R`const opens = pair && /^\|\+?$/.test(value);`);
mut('V-fold', 'a folded block is read', D, R`const opens = pair && value === '|';`, R`const opens = pair && /^[|>]$/.test(value);`);
mut('V-item-block', 'a list item may be a block', D, R`const opens = pair && value === '|';`, R`const opens = value === '|';`);
mut('V-anchor', 'no value is refused', D, R`if (!opens && !VALUE.test(String(value))) no(`, R`if (false) no(`);
mut('V-key-space', 'a key may hold a space', D, R`/^([A-Za-z][\w-]*):(?: (.+))?$/`, R`/([A-Za-z][\w-]*):(?: (.+))?$/`);
mut('V-nospace', 'a key needs no space after it', D, R`/^([A-Za-z][\w-]*):(?: (.+))?$/`, R`/^([A-Za-z][\w-]*):(?: (.+))?/`);
mut('SM-1', 'a key may hold no dash', D, R`/^([A-Za-z][\w-]*):(?: (.+))?$/`, R`/^([A-Za-z]\w*):(?: (.+))?$/`);
mut('SM-1', 'a key may hold no capital', D, R`/^([A-Za-z][\w-]*):(?: (.+))?$/`, R`/^([a-z][\w-]*):(?: (.+))?$/`);
mut('V-plain', 'a line that is no key and no item is read', D, R`if (!pair && !dash) no(`, R`if (false) no(`);
mut('DUP-new', 'two steps of one name: the second wins', D, 'if (s && job.steps.has(s.name)) throw new Error(', 'if (false) throw new Error(');
mut('F-install', 'frame steps are not compared', D, R`else { frame.push(...step); job.body.push(...step); }`, R`else { frame.push(step[0]); job.body.push(...step); }`);
mut('OFF-5', 'frame steps are not read for what a push loses', D, R`else { frame.push(...step); job.body.push(...step); }`, R`else { frame.push(...step); }`);
mut('F-above', 'frame steps have no place in the order', D, "job.order.push(s ? s.name : `frame ${step[0]}`);", 'if (s) job.order.push(s.name);');
mut('F-order', 'guard steps have no place in the order', D, "job.order.push(s ? s.name : `frame ${step[0]}`);", "if (!s) job.order.push(`frame ${step[0]}`);");
mut('F-heredoc', 'the lines of a block are read without their depth', D, R`if (indent > block) { put(raw); continue; }`, R`if (indent > block) { put(raw.trim()); continue; }`);
mut('F-heredoc-blank', 'blank lines inside a block are dropped', D, R`if (raw.length === indent) { put(''); continue; }`, R`if (raw.length === indent) continue;`);
mut('F-heredoc-space', 'the lines of a block lose their trailing spaces', D, R`if (indent > block) { put(raw); continue; }`, R`if (indent > block) { put(raw.replace(/ +$/, '')); continue; }`);
mut('F-space-line', 'a line of spaces in a block is a blank line', D, R`if (indent > block) { put(raw); continue; }`, R`if (indent > block && raw.length !== indent) { put(raw); continue; }`);
mut('SM-1', 'blocks are not recognised', D, R`if (opens) block = dash ? indent + 2 : indent;`, R``);
mut('SM-5b', 'blank lines at the end of a block are content', D, R`to.length = to.findLastIndex((l) => l !== '') + 1;`, R``);
mut('SM-5b', 'only one blank line at the end of a block is no content', D, R`to.length = to.findLastIndex((l) => l !== '') + 1;`, R`if (to.at(-1) === '') to.pop();`);
mut('SM-5c', 'the blank lines at the end of a step\'s block are taken off the frame', D, R`const to = step || frame; block`, R`const to = frame; block`);
mut('SM-5c', 'the blank lines at the end of the file are content', D, R`  endBlock();
  close();`, R`  close();`);
mut('F-short-line', 'a line of spaces shorter than its block ends it', D, R`if (raw.length === indent) { put(''); continue; }`, R`if (raw === '') { put(''); continue; }`);
mut('R-trail', 'trailing spaces are content everywhere', D, R`const line = raw.replace(/ +$/, '');`, R`const line = raw;`);
mut('SM-5b', 'blank lines are content', D, R`if (!line) continue;`, R`if (!line) { put(line); continue; }`);
mut('SM-5', 'comments are content', D, R`if (line[indent] === '#') { if (indent > 6) put(line); continue; }`, R`if (line[indent] === '#') { put(line); continue; }`);
mut('F-comment-deep', 'a comment at any depth is dropped', D, R`if (line[indent] === '#') { if (indent > 6) put(line); continue; }`, R`if (line[indent] === '#') continue;`);
mut('V-dup-job', 'two jobs of one id: the second wins', D, R`if (dash || value !== undefined || jobs.has(key)) no(`, R`if (dash || value !== undefined) no(`);
mut('V-job-junk', 'a job line with a value is a job', D, R`if (dash || value !== undefined || jobs.has(key)) no(`, R`if (dash || jobs.has(key)) no(`);
mut('V-job-dash', 'a list item is a job', D, R`if (dash || value !== undefined || jobs.has(key)) no(`, R`if (value !== undefined || jobs.has(key)) no(`);
mut('SM-1', 'the jobs are not found', D, R`{ inJobs = line === 'jobs:'; inSteps = false; }`, R`{ inJobs = false; inSteps = false; }`);
mut('F-later', 'the steps of the last job never end', D, R`{ inJobs = line === 'jobs:'; inSteps = false; }`, R`{ inJobs = line === 'jobs:'; }`);
mut('V-steps-elsewhere', 'steps: is found outside the jobs', D, R`else if (inJobs && indent === 4) {`, R`else if (indent === 4) {`);
mut('V-steps-elsewhere', 'an id is found outside the jobs', D, R`else if (inJobs && indent === 2) {`, R`else if (indent === 2) {`);
mut('OFF-4', 'a job\'s if: is not read', D, R`if (key === 'if' || key === 'needs') {`, R`if (key === 'needs') {`);
mut('OFF-10', 'a job\'s needs: is not read', D, R`if (key === 'if' || key === 'needs') {`, R`if (key === 'if') {`);
mut('OFF-9', 'a job\'s needs: does not matter', D, R`(pushIf(job) && PUSH_NEEDS.test(String(job.needs)))`, R`pushIf(job)`);
mut('OFF-9', 'any if: runs on a push', D, R`(pushIf(job) && PUSH_NEEDS.test(String(job.needs)))`, R`(PUSH_NEEDS.test(String(job.needs)))`);
mut('OFF-list', 'needs: is read only as the bare id', D, R`const PUSH_NEEDS = /^(?:release-proven|\[ *(?:release-proven|'release-proven') *\])$/;`, R`const PUSH_NEEDS = /^release-proven$/;`);
mut('OFF-list', 'any list is a list of release-proven', D, R`const PUSH_NEEDS = /^(?:release-proven|\[ *(?:release-proven|'release-proven') *\])$/;`, R`const PUSH_NEEDS = /^(?:release-proven|\[.*\])$/;`);
mut('OFF-list', 'needs: is not anchored at its end', D, R`const PUSH_NEEDS = /^(?:release-proven|\[ *(?:release-proven|'release-proven') *\])$/;`, R`const PUSH_NEEDS = /^(?:release-proven|\[ *(?:release-proven|'release-proven') *\])/;`);
mut('OFF-9', 'a job with no if: runs on a push, whatever it needs', D, R`(job.if === undefined && job.needs === undefined)`, R`(job.if === undefined)`);
mut('OFF-9', 'a job with no needs: runs on a push, whatever its if:', D, R`(job.if === undefined && job.needs === undefined)`, R`(job.needs === undefined)`);
mut('V-twice-if', 'two if: keys on one job: the second wins', D, 'if (job[key] !== undefined) no(`two ${key}: keys on one job`); job[key] = value;', 'job[key] = value;');
const LOCAL = R`const local = /^'?\.\/([^']*?)\/?'?$/.exec(value);`;
mut('PV-6', 'a quoted local path is not read', D, LOCAL, R`const local = /^\.\/([^']*?)\/?$/.exec(value);`);
mut('PV-6', 'a local path keeps its last slash', D, LOCAL, R`const local = /^'?\.\/([^']*?)'?$/.exec(value);`);
mut('PV-6', 'a local path may start later in the value', D, LOCAL, R`const local = /'?\.\/([^']*?)\/?'?$/.exec(value);`);
mut('PV-5', 'no local path is read', D, R`if (local) uses.add(local[1]);`, R``);
mut('F-no-step', 'a line under steps: that is no step is read', D, R`if (inSteps && indent > 4 && !step && !line.startsWith('      - ')) no('a step was expected');`, R`if (inSteps && indent > 4 && !step && !line.startsWith('      - ')) continue;`);
mut('V-step-depth', 'a line at a step\'s depth belongs to the step before it', D, R`if (indent <= 6) close();`, R`if (indent <= 4 || line.startsWith('      - ')) close();`);
mut('V-dash-key', 'a `- key: |` block starts at the dash', D, R`block = dash ? indent + 2 : indent;`, R`block = indent;`);
mut('F-last', 'the last step of the file is lost', D, R`  close();
  if (!jobs.size)`, R`  if (!jobs.size)`);
mut('SM-7c', 'a file with no jobs is read', D, R`if (!jobs.size) throw new Error('no jobs: block');`, R``);

// the delta
mut('SM-7', 'an unreadable HEAD is no change', D, R`try { a = workflowShape(baseText); b = workflowShape(headText); } catch (e) {`, R`try { a = workflowShape(baseText); try { b = workflowShape(headText); } catch { b = a; } } catch (e) {`);
mut('SM-7b', 'an unreadable BASE is no change', D, R`try { a = workflowShape(baseText); b = workflowShape(headText); } catch (e) {`, R`try { b = workflowShape(headText); try { a = workflowShape(baseText); } catch { a = b; } } catch (e) {`);
mut('SM-7', 'a file that cannot be read keeps the base', D, R`{ return { full: true, why: ` + '`smoke.yml could not', R`{ return { full: false, why: ` + '`smoke.yml could not');
mut('F-end-key', 'lines added at the end are not compared', D, R`[...now, ...was].findIndex(`, R`[...was].findIndex(`);
mut('F-job-cut', 'lines removed from the end are not compared', D, R`[...now, ...was].findIndex(`, R`[...now].findIndex(`);
mut('F-double', 'the frame is compared as a set', D, R`findIndex((_, i) => was[i] !== now[i]);`, R`findIndex((l) => !was.includes(l) || !now.includes(l));`);
mut('F-swap', 'the frame is compared sorted', D, R`const was = a.frame; const now = b.frame;`, R`const was = a.frame.sort(); const now = b.frame.sort();`);
mut('F-env', 'the frame is not compared', D, R`if (at >= 0) return full(`, R`if (false) return full(`);
mut('SM-6', 'a job not in the file is judged', D, 'if (!b.jobs.has(job)) return full(`job ${job} is not in smoke.yml`);', '');
mut('F-order', 'the order of the kept steps does not matter', D, R`if (kept(ja, jb) !== kept(jb, ja)) return`, R`if (false) return`);
mut('F-order-other', 'the order is checked only in the job asked about', D, R`if (kept(ja, jb) !== kept(jb, ja)) return`, R`if (id === job && kept(ja, jb) !== kept(jb, ja)) return`);
mut('F-above', 'the order of frame steps against guard steps does not matter', D, R`x.startsWith('frame ') || other.steps.has(x)`, R`other.steps.has(x)`);
mut('SM-1', 'a step that left or came is an order change', D, R`j.order.filter((x) => x.startsWith('frame ') || other.steps.has(x)).join`, R`j.order.join`);
mut('F-kept-bare', 'a kept step\'s if: dropped is no change', D, R`if (before.cond !== s.cond) return`, R`if (!old && before.cond !== s.cond) return`);
mut('F-moved-bare', 'a moved step\'s if: dropped is no change', D, R`if (before.cond !== s.cond) return`, R`if (old && old.cond !== s.cond) return`);
mut('F-moved-bare', 'a changed if: counts only in the job asked about', D, R`if (before.cond !== s.cond) return`, R`if (id === job && before.cond !== s.cond) return`);
mut('F-kept-bare', 'a kept step is compared with the step of its name in another job', D, R`const before = old || from?.[1].steps.get(name) || s;`, R`const before = from?.[1].steps.get('nothing') || s;`);
mut('F-kept-twin', 'a kept step\'s if: is compared with its namesake\'s', D, R`const before = old || from?.[1].steps.get(name) || s;`, R`const before = from?.[1].steps.get(name) || s;`);
const SAME = R`if (old && old.cmds.join('\n') === s.cmds.join('\n')) continue;`;
mut('SM-15', 'commands are compared as a set', D, SAME, R`if (old && [...old.cmds].sort().join('\n') === [...s.cmds].sort().join('\n')) continue;`);
mut('SM-16', 'only the proof commands are compared', D, SAME, R`if (old && old.cmds.filter(isProofCommand).join('\n') === s.cmds.filter(isProofCommand).join('\n')) continue;`);
mut('SM-3', 'a changed step: only when the command count moved', D, SAME, R`if (old && old.cmds.length === s.cmds.length) continue;`);
mut('SM-3', 'a changed step is no change', D, SAME, R`if (old) continue;`);
mut('SM-2', 'a kept step is re-proved too', D, SAME, R``);
mut('SM-4', 'a new step is no change', D, SAME, R`if (!from || (old && old.cmds.join('\n') === s.cmds.join('\n'))) continue;`);
mut('SM-1', 'a step that only changed jobs is no change', D, SAME, R`if ((old || from) && before.cmds.join('\n') === s.cmds.join('\n')) continue;`);
mut('SM-12', 'a step that moved and changed is no change', D, SAME, R`if ((old && old.cmds.join('\n') === s.cmds.join('\n')) || (from && before.cmds.join('\n') !== s.cmds.join('\n'))) continue;`);
mut('SM-13', 'a renamed step is no change', D, SAME, R`if ((old && old.cmds.join('\n') === s.cmds.join('\n')) || (!old && [...ja.steps.values()].some((q) => q.cmds.join('\n') === s.cmds.join('\n')))) continue;`);
mut('SM-14', 'a copied step is no change', D, SAME, R`if ((old && old.cmds.join('\n') === s.cmds.join('\n')) || (from && b.jobs.get(from[0]).steps.has(name))) continue;`);
mut('OFF-8', 'a step in a job a push does not run is moved like any other', D, R`if (!runsOnPush(jb, b.jobs)) return full(`, R`if (false) return full(`);
mut('OFF-wait', 'a job may wait for any job', D, R`jobs.has(id) && runsOnPush(jobs.get(id))`, R`true`);
mut('OFF-wait', 'release-proven need not be among them', D, R`return list[0] === 'release-proven' && list.slice(1)`, R`return list.length > 0 && list.slice(1)`);
mut('OFF-wait', 'its if: does not matter', D, R`jobs && pushIf(job) && /^`, R`jobs && /^`);
mut('OFF-wait-lost', 'the lost commands are read without the other jobs', D, R`runsOnPush(j, shape.jobs) === push`, R`runsOnPush(j) === push`);
mut('OFF-wait-lost', 'a changed step is read without the other jobs', D, R`if (!runsOnPush(jb, b.jobs)) return full(`, R`if (!runsOnPush(jb)) return full(`);
mut('SM-11', 'only the first proof of a moved step is re-proved', D, R`proofs: s.cmds.filter(isProofCommand) });`, R`proofs: s.cmds.filter(isProofCommand).slice(0, 1) });`);
mut('SM-11', 'only --mutate is re-proved', D, R`proofs: s.cmds.filter(isProofCommand) });`, R`proofs: s.cmds.filter((c) => /--mutate/.test(c)) });`);
mut('SM-11', 'only the first moved step of a job is re-proved', D, R`      moved.push({ job: id, step: name`, R`      if (!moved.length) moved.push({ job: id, step: name`);
mut('SM-17', 'a moved step\'s plain runs are not named', D, R`cmds: s.cmds, proofs:`, R`cmds: s.cmds.filter(isProofCommand), proofs:`);
mut('SM-17', 'only the asked job\'s moved steps are known', D, R`steps: moved.filter((m) => m.job === job), moved };`, R`steps: moved.filter((m) => m.job === job), moved: moved.filter((m) => m.job === job) };`);
mut('SM-2', 'every job re-proves the moved step', D, R`steps: moved.filter((m) => m.job === job), moved`, R`steps: moved, moved`);
const GONE = R`if (!moved.some((m) => m.step === s.name) && !s.cmds.every((c) => nowRun.includes(c))) return`;
mut('DEL-5', 'a deleted step is no change', D, GONE, R`if (false) return`);
mut('SM-12', 'a moved step that changed is a deleted one', D, GONE, R`if (!s.cmds.every((c) => nowRun.includes(c))) return`);
mut('SM-13', 'a renamed step is a deleted one', D, GONE, R`if (!moved.some((m) => m.step === s.name)) return`);
mut('DEL-6', 'a step one of whose commands still runs is not deleted', D, GONE, R`if (!moved.some((m) => m.step === s.name) && !s.cmds.some((c) => nowRun.includes(c))) return`);
mut('DEL-8', 'a step deleted is found by its name in any job', D, GONE, R`if (!moved.some((m) => m.step === s.name) && ![...b.jobs.values()].some((j) => j.steps.has(s.name)) && !s.cmds.every((c) => nowRun.includes(c))) return`);
const CUT = R`const cut = s.cmds.find((c) => !nowRun.some((n) => coverOf(n) === coverOf(c)));`;
mut('DEL-2', 'a guard\'s last proof may go', D, CUT, R`const cut = s.cmds.find((c) => !isProofCommand(c) && !nowRun.some((n) => coverOf(n) === coverOf(c)));`);
mut('DEL-3', 'a guard\'s last plain run may go', D, CUT, R`const cut = s.cmds.find((c) => isProofCommand(c) && !nowRun.some((n) => coverOf(n) === coverOf(c)));`);
mut('DEL-4', 'any proof of a guard stands for every proof of it', D, R`.find((w) => ['--mutate', '--selftest'].includes(w)) || ''}`, R`.find((w) => ['--mutate', '--selftest'].includes(w)) ? 'x' : ''}`);
mut('DEL-2', 'a guard\'s file does not matter', D, 'const coverOf = (cmd) => `${guardFileOf(cmd)} ', 'const coverOf = (cmd) => `${\'\'} ');
mut('OFF-1', 'nothing is ever lost', D, R`return [...at(a, true)].filter((l) => !now.has(l) && off.has(l) && !was.has(l));`, R`return [];`);
mut('OFF-7', 'a step that also runs where a push skips it is lost', D, R`.filter((l) => !now.has(l) && off.has(l) && !was.has(l))`, R`.filter((l) => off.has(l) && !was.has(l))`);
mut('OFF-3', 'a deleted step is lost', D, R`.filter((l) => !now.has(l) && off.has(l) && !was.has(l))`, R`.filter((l) => !now.has(l) && !was.has(l))`);
mut('LOST-ci', 'a command an off-push job already ran is lost when the push jobs stop running it', D, R`&& off.has(l) && !was.has(l))`, R`&& off.has(l))`);
mut('OFF-6', 'a one-line frame step is not read for what is lost', D, R`if (cmd) out.push(cmd);`, R``);
mut('OFF-6b', 'a frame step\'s other keys are commands', D, R`if (cmd) out.push(cmd);`, R`out.push(cmd || l.trim());`);
mut('OFF-6c', 'a frame step\'s script is not read for what is lost', D, R`if (block && (!l || l.startsWith('         '))) { out.push(l.trim()); continue; }`, R``);
mut('OFF-6c', 'a key after a script is a line of it', D, R`if (block && (!l || l.startsWith('         ')))`, R`if (block)`);
mut('OFF-6c', 'a script ends at its first blank line', D, R`if (block && (!l || l.startsWith('         ')))`, R`if (block && l.startsWith('         '))`);
mut('OFF-6c', 'a script\'s comments are commands', D, R`return out.filter((l) => !l.startsWith('#'));`, R`return out;`);

mut('OFF-6d', 'a `- run: |` step has no lines', D, R`['        run: ', '      - run: '].find(`, R`['        run: '].find(`);
mut('OFF-6', 'only a `- run:` step has lines', D, R`['        run: ', '      - run: '].find(`, R`['      - run: '].find(`);

// the files beside smoke.yml
for (const f of ['tools/guard-anchors.mjs', 'tools/lib/ci-history.mjs', 'tools/lib/git-auth.mjs', 'tools/lib/mutant-scope.mjs', 'tools/lib/night-proofs.mjs', 'tools/lib/release-proof.mjs', 'tools/lib/idle-jobs.mjs', 'tools/lib/side-by-side.mjs', 'tools/lib/workflow-delta.mjs', 'tests/guard-hygiene.mjs', 'tests/run-ci-local.mjs', 'tools/lib/harness-deps.mjs', 'tests/layering.mjs']) mut(`OWN-${f}`, `${f} is not the gate's own`, D, `'${f}', `, '');
mut('OWN-tools/lib/guard-deps.mjs', 'tools/lib/guard-deps.mjs is not the gate\'s own', D, ", 'tools/lib/guard-deps.mjs',", ',');
mut('OWN-tests/_is-main.mjs', 'tests/_is-main.mjs is not the gate\'s own', D, ", 'tests/_is-main.mjs',", ',');
mut('OWN-tests/_js-strip.mjs', 'tests/_js-strip.mjs is not the gate\'s own', D, ", 'tests/_js-strip.mjs']", ']');
mut('OWN-tools/mutant-gate.mjs', 'the gate is not its own', D, 'Object.freeze([SELF, ', 'Object.freeze([');
mut('OWN-all', 'a file the gate loads is not the gate\'s own', D, "'tools/lib/mutant-scope.mjs', ", '');
mut('PV-3', 'a gate edit is no change', D, 'if (GATE_OWN.includes(path)) return `the gate itself changed (${path})`;', '');
for (const [k, from] of [['package.json', R`package\.json|`], ['package-lock.json', R`package-lock\.json|`], ['npm-shrinkwrap.json', R`npm-shrinkwrap\.json|`], ['.npmrc', R`\.npmrc|`], ['.nvmrc', R`\.nvmrc|`], ['.node-version', R`\.node-version|`], ['.tool-versions', R`\.tool-versions|`], ['.gitattributes', R`\.gitattributes|`], ['.gitmodules', R`\.gitmodules|`]]) mut(`TOOL-${k}`, `${k} is no frame file`, D, from, '');
mut('TOOL-.lfsconfig', '.lfsconfig is no frame file', D, R`|\.lfsconfig)$/;`, R`)$/;`);
mut('TOOL-services/x/package.json', 'only the root\'s own files count', D, R`const TOOLS_FILE = /(?:^|\/)(?:`, R`const TOOLS_FILE = /^(?:`);
mut('GH-other', 'a file that only ends like one counts', D, R`const TOOLS_FILE = /(?:^|\/)(?:`, R`const TOOLS_FILE = /(?:`);
mut('GH-other', 'a file that only starts like one counts', D, R`|\.lfsconfig)$/;`, R`|\.lfsconfig)/;`);
mut('GH-.github/actions/x/run.sh', '.github is not read', D, R`(path.startsWith('.github/') && !WORKFLOW_FILE.test(path))`, R`false`);
mut('GH-other', 'every workflow file is read', D, R`(path.startsWith('.github/') && !WORKFLOW_FILE.test(path))`, R`path.startsWith('.github/')`);
mut('GH-other', 'any file that is no workflow is read', D, R`(path.startsWith('.github/') && !WORKFLOW_FILE.test(path))`, R`!WORKFLOW_FILE.test(path)`);
const WFILE = R`/^\.github\/workflows\/[^/]+\.ya?ml$/`;
mut('GH-nested', 'anything under .github/workflows is another workflow', D, WFILE, R`/^\.github\/workflows\//`);
mut('GH-nested', 'a folder named like it deeper down holds workflows', D, WFILE, R`/\.github\/workflows\/[^/]+\.ya?ml$/`);
mut('GH-nested', 'a file that only starts like a workflow is one', D, WFILE, R`/^\.github\/workflows\/[^/]+\.ya?ml/`);
mut('GH-other', 'a .yaml workflow is read', D, WFILE, R`/^\.github\/workflows\/[^/]+\.yml$/`);
const ACTION = R`/(?:^|\/)action\.ya?ml$/.test(path)`;
mut('GH-tools/act/action.yaml', 'an action file outside .github is not read', D, R` || ${ACTION}) return`, R`) return`);
mut('GH-action.yml', 'an action file at the root is not read', D, ACTION, R`/\/action\.ya?ml$/.test(path)`);
mut('GH-tools/act/action.yaml', 'an action file is read at the root only', D, ACTION, R`/^action\.ya?ml$/.test(path)`);
mut('GH-other', 'a file that only ends like an action is read', D, ACTION, R`/action\.ya?ml$/.test(path)`);
mut('GH-other', 'a file that only starts like an action is read', D, ACTION, R`/(?:^|\/)action\.ya?ml/.test(path)`);
mut('GH-tools/act/action.yaml', 'an action.yaml is not read', D, ACTION, R`/(?:^|\/)action\.yml$/.test(path)`);
mut('GH-called', 'what smoke.yml names is not read', D, R`if (called || (path`, R`if ((path`);
mut('GH-called', 'only a named path itself is read', D, 'path === u || path.startsWith(`${u}/`)', 'path === u');
mut('GH-called', 'only what stands under a named path is read', D, 'path === u || path.startsWith(`${u}/`)', 'path.startsWith(`${u}/`)');
mut('GH-called', 'a path that starts like a named one is read', D, 'path.startsWith(`${u}/`)', 'path.startsWith(u)');
mut('PV-2', 'a smoke.yml change is not read', D, R`const d = files.includes(WORKFLOW) ? workflowDelta(base, head, job) : {`, R`const d = false ? workflowDelta(base, head, job) : {`);
mut('PV-1', 'smoke.yml is read whatever changed', D, R`const d = files.includes(WORKFLOW) ? workflowDelta(base, head, job) : {`, R`const d = true ? workflowDelta(base, head, job) : {`);
mut('PV-2', 'the base and the head are swapped', D, R`workflowDelta(base, head, job) : {`, R`workflowDelta(head, base, job) : {`);
mut('PV-5', 'what HEAD names is not read', D, R`[base, head].flatMap((t)`, R`[base].flatMap((t)`);
mut('PV-5', 'what the base named is not read', D, R`[base, head].flatMap((t)`, R`[head].flatMap((t)`);
mut('PV-3', 'a frame file is no change', D, R`return why ? { ...d, full: true, why, steps: [], moved: [] } : d;`, R`return d;`);
mut('PV-9', 'a frame file\'s verdict re-proves its steps too', D, R`return why ? { ...d, full: true, why, steps: [], moved: [] } : d;`, R`return why ? { ...d, full: true, why } : d;`);
mut('PV-3', 'a frame file counts only when smoke.yml changed too', D, R`const why = files.map((f) => frameFile(f, uses)).find(Boolean);`, R`const why = files.includes(WORKFLOW) && files.map((f) => frameFile(f, uses)).find(Boolean);`);
mut('MG-1', 'a full verdict among several is not full', D, R`if (full) return full;`, R``);
mut('MG-2', 'only the first verdict\'s steps count', D, R`steps: once(list.flatMap((v) => v.steps))`, R`steps: once(list[0].steps)`);
mut('MG-2', 'only the first verdict\'s moved steps count', D, R`moved: once(list.flatMap((v) => v.moved))`, R`moved: once(list[0].moved)`);
mut('MG-2', 'a step two verdicts name is there twice', D, R`const once = (rows) => rows.filter(`, R`const once = (rows) => rows || rows.filter(`);
mut('MG-2', 'a step is one whatever its job', D, R`q.job === s.job && q.step === s.step`, R`q.step === s.step`);
mut('MG-2', 'a step is one whatever its name', D, R`q.job === s.job && q.step === s.step`, R`q.job === s.job`);

// the plan's pieces
mut('RP-4', 'only the last step is re-proved', D, R`for (const s of steps) for (const c of s.proofs) commands`, R`for (const s of steps.slice(-1)) for (const c of s.proofs) commands`);
mut('RP-4', 'only the first command of each step is re-proved', D, R`for (const s of steps) for (const c of s.proofs) commands`, R`for (const s of steps) for (const c of s.proofs.slice(0, 1)) commands`);
mut('RP-3', 'the guards are this job\'s alone', D, R`guards: [...new Set(moved.flatMap(`, R`guards: [...new Set(steps.flatMap(`);
mut('RP-3', 'a guard is named twice', D, R`guards: [...new Set(moved.flatMap((s) => s.cmds.map(guardFileOf)))]`, R`guards: moved.flatMap((s) => s.cmds.map(guardFileOf))`);
mut('RK-1', 'the key keeps the gate\'s own wrapper', D, R`unwrapGate(cmd.trim()).split(/ +/).join(' ')`, R`cmd.trim().split(/ +/).join(' ')`);
mut('RK-1', 'the key keeps every space', D, R`unwrapGate(cmd.trim()).split(/ +/).join(' ')`, R`unwrapGate(cmd.trim())`);
mut('RK-1', 'the key is not trimmed', D, R`unwrapGate(cmd.trim()).split(/ +/)`, R`unwrapGate(cmd).split(/ +/)`);
mut('RP-2', 'the key is the guard file alone', D, R`unwrapGate(cmd.trim()).split(/ +/).join(' ')`, R`String(guardFileOf(cmd.trim()))`);
mut('RG-2', 'a frame step\'s proofs are not registered', D, R`.flatMap((s) => s.cmds), ...runLines(j.body)].filter(`, R`.flatMap((s) => s.cmds)].filter(`);
mut('RG-2', 'a guard step\'s proofs are not registered', D, R`return [...[...j.steps.values()].flatMap((s) => s.cmds), ...runLines(j.body)].filter(`, R`return [...runLines(j.body)].filter(`);
mut('RG-2', 'an ungated proof is registered', D, R`.filter((l) => isGated(l) && isProofCommand(l))`, R`.filter((l) => isProofCommand(l))`);
mut('RG-2', 'a gated plain run is registered', D, R`.filter((l) => isGated(l) && isProofCommand(l))`, R`.filter((l) => isGated(l))`);
mut('RG-2', 'every job\'s proofs are this one\'s', D, R`const j = workflowShape(text).jobs.get(job);`, R`const all = workflowShape(text).jobs; const j = { steps: new Map([...all.values()].flatMap((q) => [...q.steps])), body: [...all.values()].flatMap((q) => q.body) };`);

// the step the nightly left red
mut('SR-1', 'a step the nightly left red is forgotten once it moves', D, R`if (!red) continue;`, R`continue;`);
mut('SR-2', 'a step the nightly proved is re-proved too', D, R`coverOf(h.c) === coverOf(c) && jobs[h.k] !== 'success');`, R`coverOf(h.c) === coverOf(c));`);
mut('SR-3', 'a run still in its own job is that job\'s own rule (before 2026-11-28)', D, R`      const red = held.find(`, R`      if (held.some((h) => h.k === k && h.c === c)) continue; const red = held.find(`);
mut('SR-5', 'a run whose job held another shard of its guard stayed', D, R`      const red = held.find(`, R`      if (held.some((h) => h.k === k && coverOf(h.c) === coverOf(c))) continue; const red = held.find(`);
mut('SR-7', 'a run a proved job still holds is that job\'s own rule', D, R`      const red = held.find(`, R`      if (jobs[k] === 'success' && held.some((h) => h.k === k && h.c === c)) continue; const red = held.find(`);
mut('SR-1', 'a step any job held stayed', D, R`      const red = held.find(`, R`      if (held.some((h) => h.c === c)) continue; const red = held.find(`);
mut('SR-all', 'with no job asked, no job is read', D, R`job === undefined ? head : [[job, head.get(job)]]`, R`job === undefined ? [] : [[job, head.get(job)]]`);
mut('SR-all', 'every run is filed under the job asked', D, R`out.push({ job: k, step: c,`, R`out.push({ job, step: c,`);
mut('SR-4', 'only a failed job is red', D, R`jobs[h.k] !== 'success'`, R`jobs[h.k] === 'failure'`);
mut('SR-5b', 'a command the sweep does not hold is not looked for', D, R`coverOf(h.c) === coverOf(c) && jobs`, R`h.c === c && jobs`);
mut('SR-6', 'any run of the guard stands for this one', D, R`coverOf(h.c) === coverOf(c) && jobs`, R`guardFileOf(h.c) === guardFileOf(c) && jobs`);
mut('SR-8', 'a frame step\'s commands are not the sweep\'s', D, R`const runsOf = (j) => linesOf(j).filter(guardFileOf);`, R`const runsOf = (j) => [...j.steps.values()].flatMap((s) => s.cmds.map(runKey));`);
mut('SR-10', 'a line of a script is a step', D, R`const runsOf = (j) => linesOf(j).filter(guardFileOf);`, R`const runsOf = (j) => linesOf(j);`);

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
mut('P-pr', 'a pull request asks for a branch\'s history', G, R`if (ev === 'pull_request') return { ...b, later: [], release: b.sha };`, R``);
mut('P-1', 'no green is a base', G, 'if (green) return { sha: green.sha,', 'if (false) return { sha: green.sha,');
mut('P-anc', 'a green that is not an ancestor is a base', G, R`return io.ok(['merge-base', '--is-ancestor', sha, 'HEAD']);
  };
  const { green`, R`return true;
  };
  const { green`);
mut('FE-11', 'a PC\'s own repository is cut to the depth a runner fetches', G, R`if (!io.throwaway || gitOut(`, R`if (gitOut(`);
mut('FE-1', 'no checkout is ever fetched by depth', G, R`if (!io.throwaway || gitOut(io, ['rev-parse', '--is-shallow-repository']) !== 'true') {`, 'if (true) {');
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
mut('P-head1', 'the delta is measured from HEAD^', G, R`read: () => ({ base: workflowAt(io, from), head }) }))), lost };`, R`read: () => ({ base: workflowAt(io, 'HEAD^'), head }) }))), lost };`);
mut('P-head1', 'the changed files are read from HEAD^', G, R`pushVerdict({ files: pathsBetween(io, from, tip), job,`, R`pushVerdict({ files: pathsBetween(io, 'HEAD^', tip), job,`);
mut('P-2', 'the verdict is asked for another job', G, R`pushVerdict({ files: pathsBetween(io, from, tip), job,`, R`pushVerdict({ files: pathsBetween(io, from, tip), job: 'x',`);
mut('P-back-forced', 'a commit the checkout lacks is passed over', G, R`const list = [...new Set(later)];`, R`const list = [...new Set(later)].filter((s) => holds(io, s));`);
mut('P-back-forced', 'a commit the checkout lacks is not fetched', G, R`if (missing.length) fetchHistory(`, R`if (false) fetchHistory(`);
mut('P-old', 'a commit main already holds was pushed since', G, R`return list.filter((s) => !io.ok(['merge-base', '--is-ancestor', s, base]));`, R`return list;`);
mut('P-trim', 'smoke.yml is trimmed before it is read', G, "const workflowAt = (io, rev) => io.git(['show', `${rev}:${WORKFLOW_PATH}`]);", "const workflowAt = (io, rev) => io.git(['show', `${rev}:${WORKFLOW_PATH}`]).trim();");
mut('P-bump', 'the changed files are the diff\'s, with the cache-buster dropped', G, R`const pathsBetween = (io, a, b) => io.git(['diff', '--name-only', '-z', '--no-renames', a, b]).split('\0');`, 'const pathsBetween = (io, a, b) => io.diff(`${a}..${b}`).files;');
mut('P-frame-timeout', 'a full verdict is not the full sweep', G, R`if (v.full) return { full: true, why:`, R`if (false) return { full: true, why:`);
mut('P-frame-gate', 'a frame file is the full sweep of no job but this one\'s moved steps', G, R`if (v.full) return { full: true, why:`, R`if (v.full && /smoke\.yml/.test(v.why)) return { full: true, why:`);
mut('P-lost', 'a push that loses a step does not say so', G, "or a commit pushed here after it`, lost: v.lost };", "or a commit pushed here after it` };");
mut('P-lost-cache', 'the lost steps are not kept in the plan\'s cache', G, R`try { writeFileSync(cache, JSON.stringify(plan)); } catch`, R`try { writeFileSync(cache, JSON.stringify({ ...plan, lost: undefined })); } catch`);
mut('P-3', 'the plan\'s reprove is not kept in the cache', G, R`try { writeFileSync(cache, JSON.stringify(plan)); } catch`, R`try { writeFileSync(cache, JSON.stringify({ ...plan, reprove: undefined })); } catch`);
mut('P-1', 'the moved steps never reach the plan', G, R`const steps = [...d.v.steps, ...d.swept.filter((s) => s.job === job)];`, R`const steps = [...d.swept.filter((s) => s.job === job)];`);
mut('P-night-since', 'what the nightly left red never reaches the plan', G, R`const steps = [...d.v.steps, ...d.swept.filter((s) => s.job === job)];`, R`const steps = [...d.v.steps];`);
mut('CT-8', 'the other jobs\' moved steps never reach the plan', G, R`reprove: reproveOf(steps, [...d.v.moved, ...d.swept])`, R`reprove: reproveOf(steps)`);
mut('P-plain', 'under plain-only the moved steps wait for the nightly', G, R`const steps = [...d.v.steps, ...d.swept.filter((s) => s.job === job)];`, R`const steps = only === 'plain' ? [] : [...d.v.steps, ...d.swept.filter((s) => s.job === job)];`);
mut('P-off', 'with no HR_RELEASE_PROOFS the moved steps are dropped', G, R`const steps = [...d.v.steps, ...d.swept.filter((s) => s.job === job)];`, R`const steps = only ? [...d.v.steps, ...d.swept.filter((s) => s.job === job)] : [];`);
mut('P-1', 'under nightly-only the moved steps are dropped', G, R`const steps = [...d.v.steps, ...d.swept.filter((s) => s.job === job)];`, R`const steps = only === 'guard-side' ? [] : [...d.v.steps, ...d.swept.filter((s) => s.job === job)];`);
mut('P-plain-frame', 'under plain-only a frame change is no sweep', G, R`if (v.full) return { full: true, why:`, R`if (v.full && only !== 'plain') return { full: true, why:`);
mut('P-reg', 'the job\'s commands never reach the plan', G, R`, registered: d.registered };`, R` };`);
mut('P-rehearse-tip', 'a rehearsal registers the range\'s commands', G, R`registered: registeredIn(workflowAt(io, 'HEAD'), job) };`, R`registered: registeredIn(workflowAt(io, tip || 'HEAD'), job) };`);
mut('P-rehearse-tip', 'a rehearsal reads the checkout', G, R`const v = movedSince({ base, release, later, tip: tip || 'HEAD', job }, io);`, R`const v = movedSince({ base, release, later, tip: 'HEAD', job }, io);`);
mut('LOST-base', 'what a push lost is read from the job\'s green', G, R`const v = movedSince({ base, release, later,`, R`const v = movedSince({ base, release: base, later,`);
mut('LOST-base', 'a release or next push carries no release base', G, R`return { ...greenBase(env, io, get, b), release: b.sha };`, R`return greenBase(env, io, get, b);`);
mut('LOST-base', 'what a push lost is read from every commit pushed since too', G, R`const lost = was === head ? [] : lostSteps(workflowShape(was), workflowShape(head));`, R`const lost = [release, ...pushedSince(io, base, later)].flatMap((from) => { const w = workflowAt(io, from); return w === head ? [] : lostSteps(workflowShape(w), workflowShape(head)); });`);
mut('LOST-green', 'a step lost since the release base is no full sweep when the green lost it too', G, R`if (v.lost.length) return { full: true,`, R`if (false) return { full: true,`);
mut('SR-every', 'mutant-control controls only this job\'s swept guards', G, R`reprove: reproveOf(steps, [...d.v.moved, ...d.swept])`, R`reprove: reproveOf(steps, [...d.v.moved, ...d.swept.filter((s) => s.job === job)])`);
mut('SR-every', 'every job\'s swept runs re-prove in this job', G, R`const steps = [...d.v.steps, ...d.swept.filter((s) => s.job === job)];`, R`const steps = [...d.v.steps, ...d.swept];`);
mut('HP-1', 'an unreadable sweep leaves a nightly-only job scoped', H, R`if (history.nightlyError) return { full: true,`, R`if (history.nightlyError) return nightlyOnly ? {} : { full: true,`);
mut('HP-1', 'no sweep leaves a nightly-only job scoped', H, R`if (!n) return { full: true,`, R`if (!n) return nightlyOnly ? {} : { full: true,`);
mut('P-night-err', 'an unreadable sweep is good news under nightly-only', H, R`if (history.nightlyError) return { full: true,`, R`if (history.nightlyError) return nightlyOnly ? {} : { full: true,`);
mut('P-rehearse', 'a rehearsal re-proves no moved step', G, R`const steps = [...d.v.steps, ...d.swept.filter((s) => s.job === job)];`, R`const steps = mode.rehearsal ? [] : [...d.v.steps, ...d.swept.filter((s) => s.job === job)];`);
mut('P-rehearse-frame', 'a rehearsal of a frame change is no sweep', G, R`if (v.full) return { full: true, why:`, R`if (v.full && !mode.rehearsal) return { full: true, why:`);
mut('P-rehearse-bad', 'any range is a range', G, R`if (!m) throw new Error(`, R`if (!m) return { base: gitOut(io, ['rev-parse', 'HEAD^']), tip: gitOut(io, ['rev-parse', 'HEAD']) }; if (!m) throw new Error(`);
mut('P-night', 'a job the nightly left red is judged by its diff', G, R`if (policy.full) return { full: true, why: policy.why };`, R`if (false) return { full: true, why: policy.why };`);
mut('P-lost', 'a nightly-red job does not ask what moved', G, R`  let d;
  try {
    if (stand?.files)`, R`  let d; if (policy.full) return { full: true, why: policy.why };
  try {
    if (stand?.files)`);
mut('P-proved', 'main re-proves a proved commit', G, R`if (policy.proved) return {`, R`if (false) return {`);
mut('P-night-sha', 'a red sweep that names no commit left nothing red', G, 'if (!SHA.test(nightly.sha)) throw new Error(', 'if (!SHA.test(nightly.sha)) return []; if (false) throw new Error(');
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
for (const [k, from] of [['another workflow file', "  ['this workflow file', (r) => r.path === WORKFLOW],\n  ['this branch'"], ['another branch', "  ['this branch', (r, c) => !!c.ref && r.head_branch === c.ref],\n"], ['a fork', "  ['this repository, not a fork', (r, c) => !!c.repo && r.repository?.full_name === c.repo && r.head_repository?.full_name === c.repo],\n  ['a commit'"], ['sha-ref', "  ['a commit', (r) => /^[0-9a-f]{40}$/.test(r.head_sha)],\n"], ['no id', "  ['a run id', (r) => Number.isInteger(r.id)],\n"], ['no time', "  ['when it was created', (r) => Number.isFinite(Date.parse(r.created_at))],\n"], ['an unknown status', "  ['a status, and a conclusion once it is over', (r) => LIVE.has(r.status) || (r.status === 'completed' && (JOBS_JUDGED.has(r.conclusion) || NEVER_JUDGED.has(r.conclusion)))],\n"]]) mut(`API-${k}`, `a run's row is not checked for ${k}`, H, from, /\n {2}\['/.test(from) ? `  ['${from.split("  ['").pop()}` : '');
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
const FILES = ['tools/mutant-gate.mjs', 'tools/lib/night-proofs.mjs', 'tools/lib/release-proof.mjs', 'tools/lib/idle-jobs.mjs', 'tools/lib/side-by-side.mjs', 'tools/guard-anchors.mjs', 'tools/lib/ci-history.mjs', 'tools/lib/git-auth.mjs', 'tools/lib/guard-deps.mjs', 'tools/lib/mutant-scope.mjs', D, 'tests/guard-hygiene.mjs', 'tests/run-ci-local.mjs', 'tests/_is-main.mjs',
  'tools/lib/harness-deps.mjs', 'tests/layering.mjs', 'tests/_js-strip.mjs', C];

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
