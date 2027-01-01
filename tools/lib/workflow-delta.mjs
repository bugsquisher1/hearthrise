// ════════════════════════════════════════════════════════════════════════
// tools/lib/workflow-delta.mjs — WHAT A CHANGE OF smoke.yml, AND OF WHAT RUNS IT, RE-PROVES (Tyler 2026-11-28).
//
// The ruling: an earlier green run of a job stays its starting point when only workflow STEPS changed since, and the new, changed or
// moved steps re-prove in full. Any other workflow change is the FULL SWEEP of every job, and so is a change to the gate itself.
// tools/mutant-gate.mjs asks this of whatever commit a job is measured from: a green run, the merge base, main's previous tip, a
// rehearsal's start, and every pushed commit between that one and HEAD (a step moved and moved back over a red).
//
//   MOVED    a guard step (guardStep) that is new to its job, or runs other commands there now. It re-proves every proof it holds.
//   FRAME    every other line of smoke.yml: triggers, permissions, env:, a job's settings, setup and install steps, a step with any
//            other key or with shell syntax, the gate's own steps, the kept steps of a job in another order, a changed if:, a deleted
//            step. Any difference in it is the full sweep.
//   FRAME    files (frameFile): the gate and every file it loads (GATE_OWN), what GitHub reads to run the workflow (.github/**), and
//            what decides the tools a step gets (package.json, package-lock.json, the Node version files, .gitattributes).
//   LOST     a step that ran on a push at the release's base and now sits only in a job a push does not run (which did not run it
//            there). The full sweep, and the push is red. Measured from the release's base alone, never from a job's green.
//
// THE READER IS NARROW ON PURPOSE. smoke.yml is read line by line, and GitHub reads it as YAML. It reads the forms the file is written
// in (a key, a list item, a comment, a plain or single-quoted value or a short list that ends on its line, a `|` block) and refuses
// every other one: it throws, and the answer is the full sweep. So it refuses a character other than a space that YAML or a shell
// takes for a space or a line break, a value that goes on to the next line, a folded or marked block, an anchor, an alias, a tag, a
// merge key, a quoted key, a comment after a value. Only ASCII spaces are stripped, and nothing inside a block is.
//
// Pure: texts and lists in, answers out. Every rule here has an arm in tools/lib/gate-moves.selftest.mjs that goes red when the rule
// is taken out of this file (tools/mutant-gate.mjs --selftest).
// ════════════════════════════════════════════════════════════════════════
import { guardFileOf, isGated, isProofCommand, unwrapGate } from './guard-deps.mjs';
import { WORKFLOW } from './ci-history.mjs';
import { BACKGROUND } from './side-by-side.mjs';

export const SELF = 'tools/mutant-gate.mjs';
/** The gate and every file it loads: what a change to the gate itself is. The selftest holds this to the real imports. */
export const GATE_OWN = Object.freeze([SELF, 'tools/guard-anchors.mjs', 'tools/lib/ci-history.mjs', 'tools/lib/guard-deps.mjs',
  'tools/lib/mutant-scope.mjs', 'tools/lib/night-proofs.mjs', 'tools/lib/release-proof.mjs', 'tools/lib/idle-jobs.mjs', 'tools/lib/side-by-side.mjs', 'tools/lib/workflow-delta.mjs', 'tests/guard-hygiene.mjs', 'tests/run-ci-local.mjs', 'tests/_is-main.mjs',
  /* the fixture walk (lane/mutant-scope-harness, 2026-11-29): harness-deps reads a fixture's imports with the layering guard's parser */
  'tools/lib/harness-deps.mjs', 'tests/layering.mjs', 'tests/_js-strip.mjs']);
/* What picks the tools, the Node or the bytes a step runs with: npm's files, the Node version files, git's checkout attributes. */
const TOOLS_FILE = /(?:^|\/)(?:package\.json|package-lock\.json|npm-shrinkwrap\.json|\.npmrc|\.nvmrc|\.node-version|\.tool-versions|\.gitattributes|\.gitmodules|\.lfsconfig)$/;
/* A workflow file of .github: another one than smoke.yml is read only when smoke.yml calls it. */
const WORKFLOW_FILE = /^\.github\/workflows\/[^/]+\.ya?ml$/;

/**
 * Why a changed file is the full sweep, or null. `uses` are the local paths smoke.yml names (`./…`) at either end. smoke.yml itself is
 * read step by step instead (workflowDelta). Pure.
 */
export function frameFile(path, uses = []) {
  if (GATE_OWN.includes(path)) return `the gate itself changed (${path})`;
  const called = uses.some((u) => path === u || path.startsWith(`${u}/`));
  if (called || (path.startsWith('.github/') && !WORKFLOW_FILE.test(path)) || /(?:^|\/)action\.ya?ml$/.test(path)) return `${path} changed, which GitHub reads to run the workflow`;
  return TOOLS_FILE.test(path) ? `${path} changed, which decides what a step runs with` : null;
}

/* A guard command the gate meets word for word in its own argv: the program, one script path written in full (no `.`, `..` or empty
   segment), and flags, each with its value behind a `=` but `--part K/N`. No quotes, expansions, pipes, env prefixes, continued lines, Node flags, or a second command as an argument. */
export const PLAIN_CMD = /^(?:node tools\/mutant-gate\.mjs )?(?:node (?:tests|tools)(?:\/\w[\w.-]*)+\.m?js|bash (?:\w[\w.-]*\/)*\w[\w.-]*\.sh)(?: --part \d+\/\d+| --[a-z][a-z-]*(?:=[\w./:,-]+)?)*$/;
const CANCELLED = '        if: ${{ !cancelled() }}';
/* A guard by its command, set-up by what it does: the other chain guards of its job read the snapshot it checked (CI-SHAPE-4). */
const SETUP = Object.freeze(['tests/pglite-template.mjs']);
/** The words of a command, the gate's own wrapper taken off: how a command in smoke.yml meets the argv the gate is handed. */
export const runKey = (cmd) => unwrapGate(cmd.trim()).split(/ +/).join(' ');

/* A step that can move: `- name:`, perhaps `if: ${{ !cancelled() }}`, and a `run:` of plain guard commands, in that order and
   nothing else; not the gate's own, and none of SETUP. Any other step (setup, installs, other keys, shell syntax) is frame: null. */
function guardStep([first, ...rest]) {
  const cond = rest[0] === CANCELLED ? rest.shift() : '';
  /* WHEN a guard runs, never whether: beside the others of its job (tools/lib/side-by-side.mjs), or after them */
  if (rest[0] === BACKGROUND) rest.shift();
  const run = String(rest.shift());
  if (!first.startsWith('      - name: ') || !run.startsWith('        run: ')) return null;
  const one = run.slice('        run: '.length);
  const body = rest.filter(Boolean);
  const cmds = one === '|' ? body.map((l) => (l.startsWith('          ') ? l.slice(10) : l)) : [one, ...body];
  return cmds.length && cmds.every((c) => PLAIN_CMD.test(c) && ![SELF, ...SETUP].includes(guardFileOf(c))) ? { name: first.slice('      - name: '.length), cond, cmds } : null;
}

/* Every character but a space and a line feed that a YAML reader, GitHub or a shell could take for a space, a line break or nothing
   at all: Unicode's separators and its control, format and unassigned characters, and the mark a broken byte is decoded to. */
const REFUSED = /(?![ \n])[\p{Z}\p{C}\uFFFD]/u;
/* A value that ends on its own line: single-quoted, a list of plain or single-quoted words, or plain words with no `: ` and no ` #`
   in them, whose first character no YAML reader takes for anything else. */
const VALUE = /^(?:'[^']*'|\[(?:[\w, /-]|'[\w*/-]*')*\]|[\w$./](?:(?!: | #).)*(?<!:))$/;
/* What a job that a push to release/** or next runs carries: this if: and this needs: (smoke.yml's own words), or neither key. */
const PUSH_IF = "${{ !cancelled() && needs.release-proven.outputs.proven != 'true' }}";
const PUSH_NEEDS = /^(?:release-proven|\[ *(?:release-proven|'release-proven') *\])$/;
/** The if: of a job that release-proven may name as having nothing to run on this commit (tools/lib/idle-jobs.mjs). It holds the job's own name. */
export const idleIf = (id) => `\${{ !cancelled() && needs.release-proven.outputs.proven != 'true' && !contains(needs.release-proven.outputs.idle, '|${id}|') }}`;
/* The if: of a job a push runs: the one they all carry, or its own idleIf, which skips it only when it has nothing to run. */
const pushIf = (job) => job.if === PUSH_IF || job.if === idleIf(job.id);
/** Does a push to release/** or next run this job? An if: or needs: nobody taught this reader is no. needs: names that one job, bare
    or as a list of it alone (`[release-proven]`, `[ 'release-proven' ]`). A list with other jobs after it is read only beside `jobs`, the
    shape's own: the if: holds !cancelled(), so GitHub runs the job however they end, and each must itself be one a push runs. */
export const runsOnPush = (job, jobs = null) => (job.if === undefined && job.needs === undefined) || (pushIf(job) && PUSH_NEEDS.test(String(job.needs))) || waitsOnPush(job, jobs);
function waitsOnPush(job, jobs) {
  const list = jobs && pushIf(job) && /^\[[\w-]+(?:, [\w-]+)+\]$/.test(String(job.needs)) ? job.needs.slice(1, -1).split(', ') : [];
  return list[0] === 'release-proven' && list.slice(1).every((id) => jobs.has(id) && runsOnPush(jobs.get(id)));
}

/**
 * smoke.yml in parts: { frame, jobs: Map(id -> { steps: Map(name -> step), order, body, if, needs }), uses }. `steps` are the guard
 * steps (guardStep); `frame` is every other line of the file, and `body` a job's frame-step lines; `order` is its frame and guard
 * steps as they run; `uses` the local paths it names. Comment and blank lines are in none of them, except inside a block, whose
 * lines are content. What it cannot place throws, and the answer is the full sweep. Pure.
 */
export function workflowShape(text) {
  const src = String(text).replace(/\r\n/g, '\n');
  const odd = REFUSED.exec(src);
  if (odd) throw new Error(`the character U+${odd[0].codePointAt(0).toString(16)}, which is read as a space or a line break in one place and not in another`);
  const frame = []; const jobs = new Map(); const uses = new Set();
  let inJobs = false; let job = null; let inSteps = false; let step = null; let block = null;
  const put = (l) => (step || frame).push(l);
  /* a block's last blank lines are no content of it */
  const endBlock = () => { const to = step || frame; block = null; to.length = to.findLastIndex((l) => l !== '') + 1; };
  const close = () => {
    if (!step) return;
    const s = guardStep([...step]);
    if (s && job.steps.has(s.name)) throw new Error(`two steps named "${s.name}" in one job`);
    if (s) job.steps.set(s.name, s); else { frame.push(...step); job.body.push(...step); }
    job.order.push(s ? s.name : `frame ${step[0]}`);
    step = null;
  };
  for (const [i, raw] of src.split('\n').entries()) {
    const no = (what) => { throw new Error(`line ${i + 1}: ${what}`); };
    const indent = raw.length - raw.trimStart().length;
    if (block !== null) {
      if (indent > block) { put(raw); continue; }
      if (raw.length === indent) { put(''); continue; }
      endBlock();
    }
    const line = raw.replace(/ +$/, '');
    if (!line) continue;
    /* a comment deeper than a step's dash stays in its step, and makes it frame */
    if (line[indent] === '#') { if (indent > 6) put(line); continue; }
    const dash = line.startsWith('- ', indent);
    const rest = line.slice(dash ? indent + 2 : indent);
    const pair = /^([A-Za-z][\w-]*):(?: (.+))?$/.exec(rest);
    if (!pair && !dash) no('neither a key, an item nor a comment (a value that goes on to a second line?)');
    const key = pair ? pair[1] : ''; const value = pair ? pair[2] : rest;
    const opens = pair && value === '|';
    if (!opens && !VALUE.test(String(value))) no(`a value this reader will not read (${value})`);
    if (indent <= 6) close();
    if (indent === 0) { inJobs = line === 'jobs:'; inSteps = false; } else if (inJobs && indent === 2) {
      if (dash || value !== undefined || jobs.has(key)) no('a new job id was expected');
      job = { id: key, steps: new Map(), order: [], body: [] }; jobs.set(key, job);
    } else if (inJobs && indent === 4) {
      inSteps = line === '    steps:';
      if (key === 'if' || key === 'needs') { if (job[key] !== undefined) no(`two ${key}: keys on one job`); job[key] = value; }
    }
    const local = /^'?\.\/([^']*?)\/?'?$/.exec(value);
    if (local) uses.add(local[1]);
    if (inSteps && indent > 4 && !step && !line.startsWith('      - ')) no('a step was expected');
    if (inSteps && line.startsWith('      - ')) step = [line]; else put(line);
    /* `key: |`: the lines below, deeper than the key, are its content */
    if (opens) block = dash ? indent + 2 : indent;
  }
  endBlock();
  close();
  if (!jobs.size) throw new Error('no jobs: block');
  return { frame, jobs, uses: [...uses] };
}

const guardSteps = (shape) => [...shape.jobs.values()].flatMap((j) => [...j.steps.values()]);
/* What a command proves or checks, whatever its other flags: losing the last one of a kind is a deletion, not a change. */
const coverOf = (cmd) => `${guardFileOf(cmd)} ${cmd.split(' ').find((w) => ['--mutate', '--selftest'].includes(w)) || ''}`;
/* The lines a job's frame steps hand a shell: what stands under their run: keys, and nothing of their other keys (an upload's `with:`
   that only a nightly job keeps is no command a push lost). */
function runLines(body) {
  const out = []; let block = false;
  for (const l of body) {
    if (block && (!l || l.startsWith('         '))) { out.push(l.trim()); continue; }
    const lead = ['        run: ', '      - run: '].find((p) => l.startsWith(p));
    const cmd = lead && l.slice(lead.length);
    block = cmd === '|';
    if (cmd) out.push(cmd);
  }
  return out.filter((l) => !l.startsWith('#'));
}
/* Every command a job runs: its guard steps' and its frame steps'. */
const linesOf = (j) => [...[...j.steps.values()].flatMap((s) => s.cmds), ...runLines(j.body)].map(runKey);

/**
 * What ran on a push at `a` and at `b` sits only in jobs a push does not run, which did not run it at `a`: the commands lost. `a` is
 * the release's base (tools/mutant-gate.mjs, the same base as its --nightly-gate), never a job's green or a later commit: a step moved
 * into a push job and moved back to where main has it lost nothing. A command an off-push job already ran is no loss either (npm
 * install changed to npm ci on the push jobs only). Shapes in. Pure.
 */
export function lostSteps(a, b) {
  const at = (shape, push) => new Set([...shape.jobs.values()].filter((j) => runsOnPush(j, shape.jobs) === push).flatMap(linesOf));
  const now = at(b, true); const off = at(b, false); const was = at(a, false);
  return [...at(a, true)].filter((l) => !now.has(l) && off.has(l) && !was.has(l));
}

/**
 * What smoke.yml's change from `baseText` to `headText` re-proves of job `job`: { full, why, steps, moved }. full: something
 * other than guard steps changed (whichever job it is in), and every proof of every job runs. Otherwise `moved` is every job's steps
 * that are new to it or run other commands now, and `steps` job `job`'s own, to re-prove in full. What a push LOST is lostSteps', from
 * the release's base alone. Pure.
 */
export function workflowDelta(baseText, headText, job) {
  let a; let b;
  try { a = workflowShape(baseText); b = workflowShape(headText); } catch (e) { return { full: true, why: `smoke.yml could not be read step by step (${e.message})`, steps: [], moved: [] }; }
  const full = (why) => ({ full: true, why, steps: [], moved: [] });
  const was = a.frame; const now = b.frame;
  const at = [...now, ...was].findIndex((_, i) => was[i] !== now[i]);
  if (at >= 0) return full(`more than guard steps changed in smoke.yml ("${now[at]}", where it had "${was[at]}")`);
  if (!b.jobs.has(job)) return full(`job ${job} is not in smoke.yml`);
  const kept = (j, other) => j.order.filter((x) => x.startsWith('frame ') || other.steps.has(x)).join('\n');
  const moved = [];
  for (const [id, jb] of b.jobs) {
    const ja = a.jobs.get(id);
    if (kept(ja, jb) !== kept(jb, ja)) return full(`the steps of job ${id} run in another order`);
    for (const [name, s] of jb.steps) {
      const old = ja.steps.get(name);
      const from = [...a.jobs].find(([, j]) => j.steps.has(name));
      const before = old || from?.[1].steps.get(name) || s;
      if (before.cond !== s.cond) return full(`the step "${name}" of job ${id} changed its if:`);
      if (old && old.cmds.join('\n') === s.cmds.join('\n')) continue;
      if (!runsOnPush(jb, b.jobs)) return full(`the step "${name}" is new or changed in job ${id}, which a push does not run`);
      moved.push({ job: id, step: name, why: old ? 'changed its run: commands' : `${from ? `moved here from job ${from[0]}` : 'is new to this job'}`, cmds: s.cmds, proofs: s.cmds.filter(isProofCommand) });
    }
  }
  /* DELETED: a step that neither moved nor has every command still run; and a guard's last plain run, or last proof, gone from a step
     that stayed */
  const nowRun = guardSteps(b).flatMap((s) => s.cmds);
  for (const s of guardSteps(a)) {
    if (!moved.some((m) => m.step === s.name) && !s.cmds.every((c) => nowRun.includes(c))) return full(`the step "${s.name}" was deleted`);
    const cut = s.cmds.find((c) => !nowRun.some((n) => coverOf(n) === coverOf(c)));
    if (cut) return full(`${cut} was deleted from the step "${s.name}"`);
  }
  return { full: false, why: 'only guard steps changed in smoke.yml', steps: moved.filter((m) => m.job === job), moved };
}

/**
 * What the commits between an earlier commit and HEAD re-prove of job `job`: `files` is every path they touch, and `read()` gives
 * smoke.yml at both ends. The same answer as workflowDelta, full for a frame file too. Pure.
 */
export function pushVerdict({ files, job, read }) {
  const { base, head } = read();
  const d = files.includes(WORKFLOW) ? workflowDelta(base, head, job) : { full: false, why: 'smoke.yml did not change', steps: [], moved: [] };
  const uses = [base, head].flatMap((t) => { try { return workflowShape(t).uses; } catch { return []; } });
  const why = files.map((f) => frameFile(f, uses)).find(Boolean);
  return why ? { ...d, full: true, why, steps: [], moved: [] } : d;
}

/** Several verdicts of one job (its base's, and one for each commit pushed since) as one: any full is full, the steps add up. Pure. */
export function mergeVerdicts(list) {
  const full = list.find((v) => v.full);
  if (full) return full;
  const once = (rows) => rows.filter((s, i) => rows.findIndex((q) => q.job === s.job && q.step === s.step) === i);
  return { ...list[0], steps: once(list.flatMap((v) => v.steps)), moved: once(list.flatMap((v) => v.moved)) };
}

/**
 * A RUN OF A GUARD THE LAST SWEEP LEFT IN A JOB IT DID NOT PROVE GREEN: re-proved in full in job `job` (every job, when `job` is
 * not given) on every push until a sweep proves it. `jobs` is the sweep's own list (job -> conclusion), `sweepText` smoke.yml at its
 * commit. A command is judged by every job of the sweep that held a run of the same guard and kind (coverOf: another shard's too),
 * wherever it sits now, its own job included: a mutant list or its *.mutant-times.json re-deals mutants between shards, so a mutant
 * red in one shard's job can land in a shard whose job the sweep proved, under the same command. Throws when a text cannot be read.
 * Pure.
 */
export function sweptRed({ sweepText, headText, job, jobs, id }) {
  const runsOf = (j) => linesOf(j).filter(guardFileOf);
  const held = [...workflowShape(sweepText).jobs].flatMap(([k, j]) => runsOf(j).map((c) => ({ c, k })));
  const head = workflowShape(headText).jobs;
  const out = [];
  for (const [k, j] of job === undefined ? head : [[job, head.get(job)]]) {
    for (const c of runsOf(j)) {
      const red = held.find((h) => coverOf(h.c) === coverOf(c) && jobs[h.k] !== 'success');
      /* no job the sweep left unproved held a run of this guard and kind: this job's own rule (ci-history historyPolicy) */
      if (!red) continue;
      out.push({ job: k, step: c, why: `a run of ${coverOf(c).trim()} sat in job ${red.k}, which the last nightly (${id}) did not prove green`, cmds: [c], proofs: [c].filter(isProofCommand) });
    }
  }
  return out;
}

/** A plan's `reprove`: this job's steps' proof commands, each with why; and `guards`, every guard file a step moved, or swept red
    (sweptRed), in ANY job runs (tests/mutant-control.mjs controls them, whichever job its own step is in). Pure. */
export function reproveOf(steps, moved = steps) {
  const commands = {};
  for (const s of steps) for (const c of s.proofs) commands[runKey(c)] = `smoke.yml's step "${s.step}" ${s.why}`;
  return { commands, guards: [...new Set(moved.flatMap((s) => s.cmds.map(guardFileOf)))], steps: steps.map((s) => ({ step: s.step, why: s.why, proofs: s.proofs.length })) };
}

/** Job `job`'s gated proof commands in this text, as the gate meets them: the only ones it may ever skip. Throws when unreadable. Pure. */
export function registeredIn(text, job) {
  const j = workflowShape(text).jobs.get(job);
  if (!j) throw new Error(`job ${job} is not in smoke.yml`);
  return [...[...j.steps.values()].flatMap((s) => s.cmds), ...runLines(j.body)].filter((l) => isGated(l) && isProofCommand(l)).map(runKey);
}
