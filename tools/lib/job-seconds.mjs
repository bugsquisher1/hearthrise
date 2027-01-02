// ════════════════════════════════════════════════════════════════════════
// tools/lib/job-seconds.mjs — HOW LONG EACH JOB OF smoke.yml TAKES, FROM ITS OWN COMMANDS' TIMES (2026-12-25).
//
// The jobs were listed by timeout-minutes, a limit a person typed: v0.3.50's run (51815862923) started in-page-74, its longest job at
// 59.9 minutes, 27 minutes in, because its limit said 60 while shorter jobs said 90 and more, and the whole run waited on it. Here a job
// is as long as its commands were on GitHub (tools/command-seconds.json, measured by `node tools/before-release.local.mjs --measure`).
// tests/ci-shape.mjs lists the jobs by this (CI-SHAPE-12) and refuses one whose time stands too near its limit (CI-SHAPE-20).
//
// Pure: a parsed workflow, its text and the seconds in, minutes out. The arms are in tests/ci-shape.mjs --selftest.
// ════════════════════════════════════════════════════════════════════════
import { unwrapGate } from './guard-deps.mjs';
import { isSlotted } from './side-by-side.mjs';

/* Checkout, Node and Chromium: 55 to 75 s a job on that run. */
export const SETUP_S = 75;
/* A command nobody has timed. In the order a new page test counts as four minutes, so an untimed job is never left for the last wave; against
   a job's limit it counts as none, since nobody knows. */
export const UNTIMED_S = 240;
/** The key a slotted job's own time is kept under: its guards share the machine, so none has a time of its own. */
export const jobKey = (name) => `job ${name}`;

/* A job's commands by the key their times are kept under. */
const commandsOf = (j) => j.steps.filter((s) => !/^Install /.test(s.name || '')).flatMap((s) => s.run).map((c) => unwrapGate(c).split(' #')[0].trim());
/** A job's commands nobody has timed: each is a guess of UNTIMED_S in its minutes. */
export const untimedOf = (job, seconds) => commandsOf(job).filter((c) => seconds[c] === undefined);

/** Seconds each job of the workflow takes: Map name -> seconds. A slotted job's is its last time, half its limit until one is measured. */
export function jobSeconds(lfText, jobs, seconds, untimed = UNTIMED_S) {
  const lines = lfText.split('\n'), out = new Map();
  for (const j of jobs) {
    const at = lines.indexOf(`  ${j.name}:`);
    let end = at + 1;
    while (end < lines.length && !/^ {2}[\w-]+:\s*$/.test(lines[end])) end++;
    if (isSlotted(lines.slice(at, end))) { out.set(j.name, seconds[jobKey(j.name)] ?? (j.timeoutMinutes || 0) * 30); continue; }
    out.set(j.name, SETUP_S + commandsOf(j).reduce((a, c) => a + (seconds[c] ?? untimed), 0));
  }
  return out;
}
