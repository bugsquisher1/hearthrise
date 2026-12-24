// ════════════════════════════════════════════════════════════════════════
// tools/lib/side-by-side.mjs — THE JOBS OF smoke.yml THAT RUN THEIR GUARDS SEVERAL AT A TIME (2026-12-24).
//
// A runner has 4 cores and a guard keeps about one of them busy. A job says it runs side by side with two lines of its own:
//
//     defaults:
//       run:
//         shell: bash tools/ci-slot.sh {0}
//
// and `node tests/ci-shape.mjs --write` writes the rest: `background: true` on each of its guard steps, one `wait-all:` after the
// last of them (the uploads below read what they left), and `shell: bash` on its other run steps (an install belongs in the checkout
// itself, not in a guard's copy). tools/ci-slot.sh holds how many work at once and gives each its own copy of the tree.
// CI-SHAPE-13 is red when smoke.yml is not what this writes, so a hand-made background step, or one left waiting, never lands.
//
// A step stays in the foreground when it is set-up by what it does (SETUP: the others read what it checked) or no guard at all.
// Pure: text in, text out. The arms are in tests/ci-shape.mjs --selftest.
// ════════════════════════════════════════════════════════════════════════

export const SLOT_SHELL = 'bash tools/ci-slot.sh {0}';
export const WAIT_STEP = ['      - name: Every guard above has ended', '        wait-all:'];
export const BACKGROUND = '        background: true';
const PLAIN_SHELL = '        shell: bash';
const DEFAULTS = ['    defaults:', '      run:', `        shell: ${SLOT_SHELL}`];
const SETUP = /tests\/pglite-template\.mjs/;
const GUARD = /(?:^|\s)(?:node (?:tests|tools)\/|bash [\w./-]+\.sh)/;

/** Does this job's block (its lines) run side by side? */
export const isSlotted = (lines) => lines.some((l, i) => l === DEFAULTS[0] && lines[i + 1] === DEFAULTS[1] && lines[i + 2] === DEFAULTS[2]);

const code = (step) => step.filter((l) => !/^\s*#/.test(l));
const runs = (step) => code(step).some((l) => /^(?: {8}|      - )run:/.test(l));
/** Is this step (its lines) a guard that may run beside others? */
export const isGuardStep = (step) => runs(step) && !/^ {6}- name: Install /.test(step[0]) && GUARD.test(code(step).join('\n')) && !SETUP.test(code(step).join('\n'));

const before = (step, line, isAnchor) => {
  const at = step.findIndex((l) => isAnchor.test(l));
  return at < 0 ? step : [...step.slice(0, at), line, ...step.slice(at)];
};

function writeJob(lines) {
  const at = lines.indexOf('    steps:');
  if (at < 0 || !isSlotted(lines)) return lines;
  const head = lines.slice(0, at + 1);
  /* a comment or blank line above a step's dash goes with the step before it, as the file reads today */
  const steps = []; const lead = [];
  for (const l of lines.slice(at + 1)) {
    if (/^ {6}- /.test(l)) steps.push([l]);
    else if (steps.length) steps.at(-1).push(l); else lead.push(l);
  }
  const out = []; let last = -1;
  for (const s of steps) {
    if (isGuardStep(s)) { out.push(before(s, BACKGROUND, /^ {8}run:/)); last = out.length - 1; }
    else out.push(runs(s) && !s.includes(PLAIN_SHELL) && !SETUP.test(s.join('\n')) ? before(s, PLAIN_SHELL, /^ {8}run:/) : s);
  }
  if (last >= 0) {
    const s = out[last];
    let end = s.length;
    while (end > 0 && (!s[end - 1].trim() || /^ {2}#|^ {6}# (?!──)/.test(s[end - 1]))) end--;
    out[last] = [...s.slice(0, end), ...WAIT_STEP, ...s.slice(end)];
  }
  return [...head, ...lead, ...out.flat()];
}

/** The ids of the jobs that run side by side. */
export function slottedJobs(text) {
  const out = new Set(); let id = null; let block = [];
  const close = () => { if (id && isSlotted(block)) out.add(id); };
  for (const l of text.split('\n')) {
    const m = /^ {2}([A-Za-z0-9_-]+):\s*$/.exec(l);
    if (m) { close(); id = m[1]; block = []; }
    block.push(l);
  }
  close();
  return out;
}

/** The text without a background or wait line: what a region is placed in, and what sideBySide writes over. */
export const oneByOne = (text) => text.split('\n').filter((l) => l !== BACKGROUND && !WAIT_STEP.includes(l)).join('\n');

/** smoke.yml's text with every side-by-side job written as such. LF in, LF out; writing twice changes nothing. */
export function sideBySide(text) {
  const ls = oneByOne(text).split('\n');
  const at = ls.indexOf('jobs:');
  if (at < 0) return ls.join('\n');
  const out = ls.slice(0, at + 1);
  let job = [];
  for (const l of ls.slice(at + 1)) {
    if (/^ {2}[A-Za-z0-9_-]+:\s*$/.test(l)) { out.push(...writeJob(job)); job = []; }
    job.push(l);
  }
  out.push(...writeJob(job));
  return out.join('\n');
}
