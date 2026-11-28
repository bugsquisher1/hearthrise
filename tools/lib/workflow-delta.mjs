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
//   LOST     a step that ran on a push and now sits only in a job a push does not run. The full sweep, and the push is red.
//
// THE READER IS NARROW ON PURPOSE. smoke.yml is read line by line, and GitHub reads it as YAML. Every form the two could read
// differently is refused (it throws, and the answer is the full sweep): a character other than a space that YAML or a shell takes for
// a space or a line break, a quoted or flow value that does not end on its line, a value that goes on to the next line, a block scalar
// with an indent or keep mark, an anchor, an alias, a tag, a merge key, a quoted key. Only ASCII spaces are stripped, and nothing
// inside a block scalar is.
//
// Pure: texts and lists in, answers out. Every rule here has an arm in tools/lib/gate-moves.selftest.mjs that goes red when the rule
// is taken out of this file (tools/mutant-gate.mjs --selftest).
// ════════════════════════════════════════════════════════════════════════
import { GATE_PREFIX, guardFileOf, isGated, isProofCommand, unwrapGate } from './guard-deps.mjs';
import { WORKFLOW } from './ci-history.mjs';

export const SELF = 'tools/mutant-gate.mjs';
/** The gate and every file it loads: what a change to the gate itself is. The selftest holds this to the real imports. */
export const GATE_OWN = Object.freeze([SELF, 'tools/guard-anchors.mjs', 'tools/lib/ci-history.mjs', 'tools/lib/guard-deps.mjs',
  'tools/lib/mutant-scope.mjs', 'tools/lib/workflow-delta.mjs', 'tests/guard-hygiene.mjs', 'tests/run-ci-local.mjs', 'tests/_is-main.mjs']);
/* What picks the tools, the Node or the bytes a step runs with: npm's files, the Node version files, git's checkout attributes. */
const TOOLS_FILE = /(?:^|\/)(?:package\.json|package-lock\.json|npm-shrinkwrap\.json|\.npmrc|\.nvmrc|\.node-version|\.tool-versions|\.gitattributes|\.gitmodules|\.lfsconfig)$/;

/**
 * Why a changed file is the full sweep, or null. `uses` are the local paths smoke.yml names (`uses: ./…`) at either end: another
 * workflow's file counts only when smoke.yml calls it; everything else GitHub could read to run the workflow always does. Pure.
 */
export function frameFile(path, uses = []) {
  if (GATE_OWN.includes(path)) return `the gate itself changed (${path})`;
  if (path === WORKFLOW) return null;
  const called = uses.some((u) => path === u || path.startsWith(`${u}/`));
  const otherWorkflow = /^\.github\/workflows\/[^/]+\.ya?ml$/.test(path);
  if (called || (path.startsWith('.github/') && !otherWorkflow) || /(?:^|\/)action\.ya?ml$/.test(path)) return `${path} changed, which GitHub reads to run the workflow`;
  return TOOLS_FILE.test(path) ? `${path} changed, which decides what a step runs with` : null;
}

/* A guard command the gate meets word for word in its own argv: the program, one script path written in full (no `.`, `..` or empty
   segment), and flags. No quotes, expansions, pipes, env prefixes, continued lines, Node flags, or a second command as an argument. */
const PLAIN_CMD = /^(?:node tools\/mutant-gate\.mjs )?(?:node (?:tests|tools)(?:\/\w[\w.-]*)+\.m?js|bash (?:(?:tests|tools)\/)?(?:\w[\w.-]*\/)*\w[\w.-]*\.sh)(?: --[a-z][\w-]*(?:=[\w./:,@%+-]+)?)*$/;
const CANCELLED = '        if: ${{ !cancelled() }}';
/** The words of a command, the gate's own wrapper taken off: how a command in smoke.yml meets the argv the gate is handed. */
export const runKey = (cmd) => unwrapGate(String(cmd).trim()).split(/ +/).join(' ');

/* A guard by its command, set-up by what it does: the other chain guards of its job read the snapshot it checked (CI-SHAPE-4). */
const SETUP = Object.freeze(['tests/pglite-template.mjs']);
/* A step that can move: `- name:`, perhaps `if: ${{ !cancelled() }}`, and a `run:` of plain guard commands, in that order and
   nothing else; not the gate's own, and none of SETUP. Any other step (setup, installs, other keys, shell syntax) is frame: null. */
function guardStep([first, ...rest]) {
  const name = /^ {6}- name: (\S.*)$/.exec(first);
  const cond = rest[0] === CANCELLED ? rest.shift() : '';
  const run = /^ {8}run: (.+)$/.exec(rest.shift() || '');
  if (!name || !run) return null;
  const body = rest.filter(Boolean);
  const cmds = run[1] === '|' ? body.map((l) => l.replace(/^ {10}(?=\S)/, '')) : [run[1], ...body];
  return cmds.length && cmds.every((c) => PLAIN_CMD.test(c) && ![SELF, ...SETUP].includes(guardFileOf(c))) ? { name: name[1], cond, cmds } : null;
}

/* Every character but a space and a line feed that a YAML reader, GitHub or a shell could take for a space, a line break or nothing
   at all: Unicode's separators and its control, format and unassigned characters, and the mark a broken byte is decoded to. */
const REFUSED = /(?![ \n])[\p{Z}\p{C}\uFFFD]/u;
/* A value that ends on its own line: empty, a quoted scalar, a flow list of scalars, or plain words (no `: `, no indicator first). */
const VALUE = /^(?:'(?:[^']|'')*'(?: +#.*)?|"(?:[^"\\]|\\.)*"(?: +#.*)?|\[(?:[^[\]{}'"#&*!|>]|'[^']*')*\](?: +#.*)?|(?![-?] )[^\s'"[\]{}&*!|>%@`,#?:-](?:(?!: | #).)*(?<!:)(?: +#.*)?|[-:?][^\s](?:(?!: | #).)*(?<!:)(?: +#.*)?)$/;
const BLOCK = /^[|>]-?(?: +#.*)?$/;
/* What a job that a push to release/** or next runs carries: this if: and this needs: (smoke.yml's own words), or neither key. */
const PUSH_IF = "${{ !cancelled() && needs.release-proven.outputs.proven != 'true' }}";
const PUSH_NEEDS = 'release-proven';
/** Does a push to release/** or next run this job? An if: or needs: nobody taught this reader is no. */
export const runsOnPush = (job) => (job.if === undefined && job.needs === undefined) || (job.if === PUSH_IF && job.needs === PUSH_NEEDS);

/**
 * smoke.yml in parts: { frame, jobs: Map(id -> { steps: Map(name -> step), order, body, if, needs }), uses }. `steps` are the guard
 * steps (guardStep); `frame` is every other line of the file, and `body` a job's frame-step lines; `order` is its frame and guard
 * steps as they run; `uses` the local paths it calls. Comment and blank lines are in none of them, except inside a block scalar,
 * whose lines are content. What it cannot place throws, and the answer is the full sweep. Pure.
 */
export function workflowShape(text) {
  const src = String(text).replace(/\r\n/g, '\n');
  const odd = REFUSED.exec(src);
  if (odd) throw new Error(`line ${src.slice(0, odd.index).split('\n').length}: the character U+${odd[0].codePointAt(0).toString(16).toUpperCase().padStart(4, '0')}, which is read as a space or a line break in one place and not in another`);
  const frame = []; const jobs = new Map(); const uses = new Set();
  let inJobs = false; let job = null; let inSteps = false; let step = null; let block = -1; let blanks = 0;
  const put = (l) => (step || frame).push(l);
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
    if (block >= 0) {
      const deeper = indent > block;
      if (raw.length === indent && !deeper) { blanks++; continue; }
      if (deeper) { for (; blanks > 0; blanks--) put(''); put(raw); continue; }
      block = -1; blanks = 0;
    }
    const line = raw.replace(/ +$/, '');
    if (!line) continue;
    /* a comment deeper than a step's dash stays in its step, and makes it frame */
    if (line[indent] === '#') { if (indent > 6) put(line); continue; }
    const m = /^ *(- )?(?:([A-Za-z_][\w-]*):(?: +(\S.*))?|(\S.*))$/.exec(line);
    if (!m || (m[2] === undefined && !m[1])) no('neither a key, an item nor a comment (a value that goes on to a second line?)');
    const key = m[2]; const value = (key === undefined ? m[4] : m[3]) || '';
    const opens = BLOCK.test(value);
    if (opens ? key === undefined : value && !VALUE.test(value)) no(`a value this reader will not read ("${value.slice(0, 40)}")`);
    if (indent <= 6) close();
    if (indent === 0) { inJobs = line === 'jobs:'; inSteps = false; } else if (inJobs && indent === 2) {
      const id = /^ {2}([A-Za-z0-9_-]+):$/.exec(line);
      if (!id || jobs.has(id[1])) no('a new job id was expected');
      job = { steps: new Map(), order: [], body: [] }; jobs.set(id[1], job); inSteps = false;
    } else if (inJobs && indent === 4) {
      inSteps = line === '    steps:';
      if (key === 'if' || key === 'needs') { if (job[key] !== undefined) no(`two ${key}: keys on one job`); job[key] = value; }
    }
    if (key === 'uses' && /^['"]?\.\//.test(value)) uses.add(value.replace(/ +#.*$/, '').replace(/^['"]?\.\//, '').replace(/['"]$/, '').replace(/\/+$/, ''));
    if (inSteps && indent > 4 && !step && !line.startsWith('      - ')) no('a step was expected');
    if (inSteps && line.startsWith('      - ')) step = [line]; else put(line);
    /* `key: |` (or >, |-, >-): the lines below, deeper than the key, are its content */
    if (opens) block = m[1] ? indent + 2 : indent;
  }
  close();
  if (!jobs.size) throw new Error('no jobs: block');
  return { frame, jobs, uses: [...uses] };
}

const guardSteps = (shape) => [...shape.jobs].flatMap(([id, j]) => [...j.steps.values()].map((s) => ({ ...s, job: id })));
/* What a command proves or checks, whatever flags it carries: losing the last one is a deletion, not a change. */
const coverOf = (cmd) => (isProofCommand(cmd) ? `the ${/--(?:mutate|selftest)(?![\w-])/.exec(cmd)[0]} proof of ${guardFileOf(cmd)}` : `the plain run of ${guardFileOf(cmd)}`);
/* Everything a job runs or names: its guard steps' commands, and its frame steps' lines word for word. */
const linesOf = (j) => [...[...j.steps.values()].flatMap((s) => s.cmds), ...j.body.map((l) => l.trim().replace(/^- /, '').replace(/^run: /, '')).filter((l) => l && l[0] !== '#')].map(runKey);

/** What ran on a push at `a` and at `b` sits only in jobs a push does not run: the commands and lines lost. Shapes in. Pure. */
export function lostSteps(a, b) {
  const at = (shape, push) => new Set([...shape.jobs.values()].filter((j) => runsOnPush(j) === push).flatMap(linesOf));
  const now = at(b, true); const off = at(b, false);
  return [...at(a, true)].filter((l) => !now.has(l) && off.has(l));
}

/**
 * What smoke.yml's change from `baseText` to `headText` re-proves of job `job`: { full, why, steps, moved, lost }. full: something
 * other than guard steps changed (whichever job it is in), and every proof of every job runs. Otherwise `moved` is every job's steps
 * that are new to it or run other commands now, and `steps` job `job`'s own, to re-prove in full. `lost`: see lostSteps. Pure.
 */
export function workflowDelta(baseText, headText, job) {
  let a; let b;
  try { a = workflowShape(baseText); b = workflowShape(headText); } catch (e) { return { full: true, why: `smoke.yml could not be read step by step (${e.message})`, steps: [], moved: [], lost: [] }; }
  const lost = lostSteps(a, b);
  const full = (why) => ({ full: true, why, steps: [], moved: [], lost });
  const n = Math.max(a.frame.length, b.frame.length);
  for (let i = 0; i < n; i++) if (a.frame[i] !== b.frame[i]) return full(`more than guard steps changed in smoke.yml ("${(b.frame[i] ?? a.frame[i]).trim().slice(0, 70)}")`);
  if (!b.jobs.has(job)) return full(`job ${job} is not in smoke.yml`);
  const kept = (j, other) => j.order.filter((x) => x.startsWith('frame ') || other.steps.has(x)).join('\n');
  const moved = [];
  for (const [id, jb] of b.jobs) {
    const ja = a.jobs.get(id);
    if (kept(ja, jb) !== kept(jb, ja)) return full(`the steps of job ${id} run in another order`);
    for (const [name, s] of jb.steps) {
      const old = ja.steps.get(name);
      const from = old ? null : [...a.jobs].find(([, j]) => j.steps.has(name));
      const was = old || (from && from[1].steps.get(name));
      if (was && was.cond !== s.cond) return full(`the step "${name}" of job ${id} changed its if:`);
      if (old && old.cmds.join('\n') === s.cmds.join('\n')) continue;
      if (!runsOnPush(jb)) return full(`the step "${name}" is new or changed in job ${id}, which a push does not run`);
      moved.push({ job: id, step: name, why: old ? 'changed its run: commands' : from ? `moved here from job ${from[0]}` : 'is new to this job', cmds: s.cmds, proofs: s.cmds.filter(isProofCommand) });
    }
  }
  /* DELETED: a step gone from its job that neither moved (to a job that lacked it) nor has every command still run; and a guard's last
     plain run, or last proof, gone from a step that stayed */
  const nowRun = new Set(guardSteps(b).flatMap((s) => s.cmds.map(runKey)));
  const nowCover = new Set(guardSteps(b).flatMap((s) => s.cmds.map(coverOf)));
  for (const s of guardSteps(a)) {
    const gone = !b.jobs.get(s.job).steps.has(s.name);
    if (gone && !moved.some((m) => m.step === s.name) && !s.cmds.every((c) => nowRun.has(runKey(c)))) return full(`the step "${s.name}" of job ${s.job} was deleted`);
    const cut = s.cmds.map(coverOf).find((c) => !nowCover.has(c));
    if (cut) return full(`${cut} was deleted from the step "${s.name}" of job ${s.job}`);
  }
  const steps = moved.filter((m) => m.job === job);
  return { full: false, why: `${steps.length} step(s) of job ${job} moved`, steps, moved, lost };
}

/**
 * What the commits between an earlier commit and HEAD re-prove of job `job`: `files` is every path they touch, and `read()` gives
 * smoke.yml at both ends. The same answer as workflowDelta, full for a frame file too. Pure.
 */
export function pushVerdict({ files, job, read }) {
  const { base, head } = read();
  const d = files.includes(WORKFLOW) ? workflowDelta(base, head, job) : { full: false, why: 'smoke.yml did not change', steps: [], moved: [], lost: [] };
  const uses = [base, head].flatMap((t) => { try { return workflowShape(t).uses; } catch { return []; } });
  const why = files.map((f) => frameFile(f, uses)).find(Boolean);
  return why ? { full: true, why, steps: [], moved: [], lost: d.lost } : d;
}

/** Several verdicts of one job (its base's, and one for each commit pushed since) as one: any full is full, the steps add up. Pure. */
export function mergeVerdicts(list) {
  const lost = [...new Set(list.flatMap((v) => v.lost))];
  const full = list.find((v) => v.full);
  if (full) return { full: true, why: full.why, steps: [], moved: [], lost };
  const once = (rows) => [...new Map(rows.map((s) => [`${s.job}\n${s.step}`, s])).values()];
  return { full: false, why: list[0].why, steps: once(list.flatMap((v) => v.steps)), moved: once(list.flatMap((v) => v.moved)), lost };
}

/**
 * A STEP THE LAST SWEEP LEFT RED, IN A JOB IT DID NOT PROVE GREEN, THAT NOW LIVES IN JOB `job`: re-proved on every push until a sweep
 * proves it, as it would be had it stayed. `jobs` is the sweep's own list (job -> conclusion), `sweepText` smoke.yml at its commit.
 * A command the sweep's file holds is judged by the jobs that held it; one it does not hold (another shard, another flag), by every
 * job that held the same run of the same guard. Throws when a text cannot be read. Pure.
 */
export function sweptRed({ sweepText, headText, job, jobs, id }) {
  const a = workflowShape(sweepText); const b = workflowShape(headText);
  const runsOf = (j) => linesOf(j).filter((l) => /^(?:node|bash) /.test(l));
  const held = [...a.jobs].flatMap(([k, j]) => runsOf(j).map((c) => ({ c, k, cover: coverOf(c) })));
  const out = [];
  for (const c of runsOf(b.jobs.get(job))) {
    const same = held.filter((h) => h.c === c);
    if (same.some((h) => h.k === job)) continue;
    const red = (same.length ? same : held.filter((h) => h.cover === coverOf(c))).filter((h) => jobs[h.k] !== 'success');
    if (red.length) out.push({ job, step: c, why: `sat in job ${red[0].k}, which the last nightly (${id}) did not prove green`, cmds: [c], proofs: isProofCommand(c) ? [c] : [] });
  }
  return out;
}

/** A plan's `reprove`: this job's steps' proof commands, each with why; and `guards`, every guard file a step moved in ANY job runs
    (tests/mutant-control.mjs controls them, whichever job its own step is in). Pure. */
export function reproveOf(steps, moved = steps) {
  const commands = {};
  for (const s of steps) for (const c of s.proofs) commands[runKey(c)] = `smoke.yml's step "${s.step}" ${s.why}`;
  const guards = [...new Set([...steps, ...moved].flatMap((s) => s.cmds.map(guardFileOf)))];
  return { commands, guards, steps: steps.map((s) => ({ step: s.step, why: s.why, proofs: s.proofs.length })) };
}

/** Job `job`'s gated proof commands in this text, as the gate meets them: the only ones it may ever skip. Throws when unreadable. Pure. */
export function registeredIn(text, job) {
  const j = workflowShape(text).jobs.get(job);
  const lines = j ? [...[...j.steps.values()].flatMap((s) => s.cmds), ...j.body.map((l) => l.trim().replace(/^- /, '').replace(/^run: /, ''))] : [];
  return lines.filter((l) => l.startsWith(GATE_PREFIX) && isGated(l) && isProofCommand(l)).map(runKey);
}
