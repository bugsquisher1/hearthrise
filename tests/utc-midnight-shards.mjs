#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/utc-midnight-shards.mjs — THE UTC MIDNIGHT REPLAY'S SHARDS HOLD EVERY ARM AND EVERY PROOF ONCE, EACH JOB IN BUDGET
//
// tests/utc-midnight-replay.mjs replays the whole migration chain once per arm (13 arms, plus the control in every shard)
// and twice more for its proof. On 2026-11-28 one replay of the 902-file chain took 189-193 s on the fallback run
// 46117646677 and up to 246 s on 46132371081, twice the 11-17 figure, so its two jobs (shard 1/2 + the proof, and shard
// 2/2 in db-replay-14) ran 34.6 of 35 min, were cancelled at 35 on 46132371081 and 46138211972, and set those runs' tail.
// Since 2026-12-23 three arms run on every run (--day, utc-midnight-replay) and the other ten at night (--night, four shards, -2..-5,
// behind the mutant gate), with a half of the proof in -4 and in -5.
// A split is the easiest way to lose a case (an arm no shard deals is a midnight nobody replays, and every job stays
// green), and a chain that keeps growing is the way the next job runs into its timeout. So, read from smoke.yml:
//
//   UTC-PLAN-1  every arm runs in exactly one plain run, the night's all cut one way, none empty
//   UTC-PLAN-2  every proof unit runs in exactly one --selftest shard, the same way
//   UTC-PLAN-3  this check itself runs exactly once
//   UTC-PLAN-6  the day's arms run on every run (no gate before them), and a night shard only behind the gate
//   UTC-PLAN-4  a job that holds a shard runs that guard alone, so its booking is its whole time
//   UTC-PLAN-5  a job that holds a shard is booked at most 75% of its timeout-minutes
//
// THE BOOKING. SETUP_S (checkout, npm install, the gate's plan: 89 s on a 2,144-file diff in 46132371081, the probe, the
// arms that stop at the target file) plus REPLAY_S for each whole-chain replay, scaled by the chain's bytes against
// CHAIN_BYTES. REPLAY_S is the slowest arm measured when the chain was
// CHAIN_BYTES (re-measured 2026-12-24: arms of 216 to 318 s over the five jobs of main's sweep 51590994229, the chain at 72.7 MB; the bytes had
// booked 452 s). A job whose steps run side by side (tools/lib/side-by-side.mjs) is booked as its steps fill its SLOTS places at once, in
// file order, tools/ci-slot.sh's default of three. The scaling undercounts a chain whose new files run heavier than its old ones (0.14 s a file on 11-17,
// 0.27 now), so re-measure REPLAY_S off a slow run's arm lines (each prints its seconds) when the chain grows by a third.
//
// The arms, the proof units and the dealing rule are tests/_utc-arms.mjs, the one list both files read. Every run also
// plants fourteen defects in memory, each of which must be red by its own rule. No database, no network, milliseconds.
//
// Exit: 0 green · 1 the shards are wrong or over budget · 2 harness (unparseable, or a planted defect went uncaught).
//
// ci-step: client-guards | UTC midnight replay shards - every arm and every proof in exactly one shard, each job within budget
// ci-run: node tests/utc-midnight-shards.mjs
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseWorkflow, WORKFLOW } from './run-ci-local.mjs';
import { isSlotted } from '../tools/lib/side-by-side.mjs';
import { PROOF_UNITS, SHARD_FLAG, armsOf, partOf, shardOf } from './_utc-arms.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const MIGDIR = join(ROOT, 'supabase', 'migrations');
const REPLAY_S = 318;
const CHAIN_BYTES = 72_731_896;   // supabase/migrations/*.sql in v0.3.45 (measured on main's sweep 51590994229), CR not counted
const SLOTS = 3;
const SETUP_S = 180;
const BUDGET_SHARE = 0.75;
const GUARD = 'tests/utc-midnight-replay.mjs';
const SELF = 'tests/utc-midnight-shards.mjs';
const GATE = 'node tools/mutant-gate.mjs ';

/** The chain's bytes (supabase/migrations/*.sql), CR not counted, so a Windows checkout books what a runner does. */
function chainBytes() {
  let n = 0;
  for (const f of readdirSync(MIGDIR)) {
    if (!f.endsWith('.sql')) continue;
    const b = readFileSync(join(MIGDIR, f));
    n += b.length;
    for (let i = b.indexOf(13); i >= 0; i = b.indexOf(13, i + 1)) n--;
  }
  return n;
}

/** Every workflow command that runs the replay guard or this check: { job, cmd, kind: 'arms' | 'proof' | 'plan', part, gated, sh }. */
function utcCommands(jobs) {
  const out = [];
  for (const j of jobs) {
    for (const s of j.steps) {
      if (/^Install /.test(s.name || '')) continue;   // environment steps, as tests/ci-shape.mjs isInfraStep reads them
      for (const cmd of s.run) {
        const inner = cmd.startsWith(GATE) ? cmd.slice(GATE.length).trimStart() : cmd;
        if (inner === `node ${SELF}` || inner.startsWith(`node ${SELF} `)) { out.push({ job: j.name, cmd, kind: 'plan', sh: null }); continue; }
        if (inner !== `node ${GUARD}` && !inner.startsWith(`node ${GUARD} `)) continue;
        const m = SHARD_FLAG.exec(inner);
        out.push({ job: j.name, cmd, kind: /\s--selftest(?=\s|$)/.test(inner) ? 'proof' : 'arms', part: partOf(inner.split(' ')), gated: inner !== cmd, sh: m ? { k: +m[1], n: +m[2] } : null });
      }
    }
  }
  return out;
}

/**
 * The verdict on parsed jobs: { problems: [{ rule, message }], rows, replayS }. Pure. `pick` is the dealing rule (planted
 * wrong below), `bytes` the chain's size.
 */
const ARM_LISTS = { all: armsOf(0).map(([l]) => l), day: armsOf(0, 'day').map(([l]) => l), night: armsOf(0, 'night').map(([l]) => l) };
function planOf(jobs, { arms = ARM_LISTS, proofs = PROOF_UNITS, pick = shardOf, bytes = CHAIN_BYTES } = {}) {
  const problems = [];
  const fail = (rule, message) => problems.push({ rule, message });
  const cmds = utcCommands(jobs);
  const where = (c) => `${c.part ? `the ${c.part}'s ` : ''}${c.sh ? `${c.sh.k}/${c.sh.n}` : 'unsharded'} in ${c.job}`;
  const family = (rule, kind, items, what, listOf = () => items) => {
    const runs = cmds.filter((c) => c.kind === kind);
    for (const part of new Set(runs.map((c) => c.part))) {
      const ns = [...new Set(runs.filter((c) => c.part === part).map((c) => (c.sh ? c.sh.n : 1)))];
      if (ns.length > 1) fail(rule, `the ${what} runs are cut ${ns.join(' and ')} ways (${runs.map(where).join(', ')}): one list is dealt one way`);
    }
    const seen = new Map(items.map((x) => [x, []]));
    for (const c of runs) {
      const share = pick(listOf(c), c.sh);
      if (!share.length) fail(rule, `${where(c)} holds no ${what}: a job that proves nothing`);
      for (const x of share) if (seen.has(x)) seen.get(x).push(where(c));
    }
    for (const [x, at] of seen) {
      if (!at.length) fail(rule, `${what} "${x}" runs in no shard`);
      else if (at.length > 1) fail(rule, `${what} "${x}" runs ${at.length} times (${at.join(', ')})`);
    }
  };
  const armsOfRun = (c) => arms[c.part || 'all'];
  family('UTC-PLAN-1', 'arms', arms.all, 'arm', armsOfRun);
  if (!cmds.some((c) => c.kind === 'arms' && c.part === 'day')) fail('UTC-PLAN-6', 'no job runs the day\'s arms (--day): a run would replay no midnight at all');
  for (const c of cmds) {
    if (c.kind !== 'arms') continue;
    if (c.part === 'night' && !c.gated) fail('UTC-PLAN-6', `${where(c)} runs without the mutant gate, so every run pays for the night's arms`);
    if (c.part !== 'night' && c.gated) fail('UTC-PLAN-6', `${where(c)} runs behind the mutant gate, which only the night's arms may`);
  }
  family('UTC-PLAN-2', 'proof', proofs.map((p) => p.name), 'proof unit');
  const plans = cmds.filter((c) => c.kind === 'plan');
  if (plans.length !== 1) fail('UTC-PLAN-3', `${SELF} runs ${plans.length} times (${plans.map((c) => c.job).join(', ') || 'nowhere'}), not once`);

  const replayS = REPLAY_S * bytes / CHAIN_BYTES;
  const fullOf = new Map(proofs.map((p) => [p.name, p.full]));
  const rows = [];
  for (const j of jobs) {
    const mine = cmds.filter((c) => c.job === j.name && c.kind !== 'plan');
    if (!mine.length) continue;
    const others = j.steps.filter((s) => !/^Install /.test(s.name || '')).flatMap((s) => s.run)
      .filter((cmd) => !mine.some((c) => c.cmd === cmd));
    if (others.length) fail('UTC-PLAN-4', `${j.name} runs ${others.length} other command(s) beside its shard (${others[0]}): its booking would not be its time. Move them to a job with room`);
    const costOf = (c) => (c.kind === 'arms' ? 1 + pick(armsOfRun(c), c.sh).length
      : pick(proofs.map((p) => p.name), c.sh).reduce((n, x) => n + (fullOf.get(x) || 0), 0));
    const full = mine.reduce((n, c) => n + costOf(c), 0);
    /* how many replays the job waits for: all of them, or side by side the place that ends last */
    const places = new Array(j.slots || 1).fill(0);
    for (const s of j.steps) { const at = places.indexOf(Math.min(...places)); places[at] += mine.filter((c) => s.run.includes(c.cmd)).reduce((n, c) => n + costOf(c), 0); }
    const long = Math.max(...places), booked = (SETUP_S + long * replayS) / 60;
    const share = Number.isFinite(j.timeoutMinutes) ? booked / j.timeoutMinutes : Infinity;
    rows.push({ job: j.name, holds: mine.map((c) => `${c.part ? `${c.part} ` : ''}${c.kind} ${c.sh ? `${c.sh.k}/${c.sh.n}` : 'all'}`).join(' + '), full, booked, timeout: j.timeoutMinutes, share });
    if (!(share <= BUDGET_SHARE)) {
      fail('UTC-PLAN-5', `${j.name} is booked ${booked.toFixed(1)} min (${long} whole replays in a row at ${Math.round(replayS)} s + ${SETUP_S} s) of `
        + `timeout-minutes ${j.timeoutMinutes}, over ${BUDGET_SHARE * 100}%: raise it, or add a shard (the K/N in ${GUARD}'s ci-step headers, then node tests/ci-shape.mjs --write)`);
    }
  }
  return { problems, rows, replayS };
}

let bad = 0;
const ok = (label, cond) => { console.log(`  ${cond ? 'ok   ' : 'FAIL '} ${label}`); if (!cond) bad++; };

console.log('\nUTC MIDNIGHT REPLAY SHARDS (smoke.yml)\n');
let jobs;
try {
  const text = readFileSync(WORKFLOW, 'utf8').replace(/\r/g, '');
  jobs = parseWorkflow(text);
  const blocks = new Map(text.slice(text.indexOf('\njobs:')).split(/^(?= {2}[A-Za-z0-9_-]+:\s*$)/m).map((b) => [b.trim().split(':')[0], b.split('\n')]));
  for (const j of jobs) if (blocks.has(j.name) && isSlotted(blocks.get(j.name))) j.slots = SLOTS;
} catch (e) { console.error(`  HARNESS: ${e.message}`); process.exit(2); }
const labels = armsOf(0).map(([l]) => l);
if (new Set(labels).size !== labels.length || new Set(PROOF_UNITS.map((p) => p.name)).size !== PROOF_UNITS.length) {
  console.error('  HARNESS: two arms or two proof units share a name, so the plan cannot tell them apart');
  process.exit(2);
}
const bytes = chainBytes();
const real = planOf(jobs, { bytes });
console.log(`  ..    chain ${(bytes / 1e6).toFixed(1)} MB: one whole replay booked ${Math.round(real.replayS)} s, plus ${SETUP_S} s a job\n`);
for (const r of real.rows) {
  console.log(`  ..    ${r.job.padEnd(22)} ${r.holds.padEnd(32)} ${String(r.full).padStart(2)} replays  `
    + `${r.booked.toFixed(1).padStart(5)} of ${r.timeout} min (${Math.round(r.share * 100)}%)`);
}
console.log('');
const byRule = (rule) => real.problems.filter((p) => p.rule === rule);
ok(`every arm runs in exactly one shard (${labels.length} arms)`, !byRule('UTC-PLAN-1').length);
ok(`every proof unit runs in exactly one shard (${PROOF_UNITS.length} units)`, !byRule('UTC-PLAN-2').length);
ok('this check runs once', !byRule('UTC-PLAN-3').length);
ok(`the day's ${ARM_LISTS.day.length} arms run on every run, the night's ${ARM_LISTS.night.length} only behind the gate`, !byRule('UTC-PLAN-6').length);
ok('every shard\'s job runs that guard alone', !byRule('UTC-PLAN-4').length);
ok(`every shard's job is booked within ${BUDGET_SHARE * 100}% of its timeout`, !byRule('UTC-PLAN-5').length);
for (const p of real.problems) console.error(`        ${p.rule}: ${p.message}`);

/* Planted defects, each red by its own rule (a check that has never been red is not a guard). */
const copy = () => JSON.parse(JSON.stringify(jobs));
const runsOf = (js, kind) => utcCommands(js).filter((c) => c.kind === kind);
const stepOf = (js, cmd) => js.flatMap((j) => j.steps).find((s) => s.run.includes(cmd));
const drop = (js, cmd) => { const s = stepOf(js, cmd); s.run = s.run.filter((x) => x !== cmd); return js; };
const last = (js, kind) => runsOf(js, kind).sort((a, b) => (b.sh ? b.sh.k : 0) - (a.sh ? a.sh.k : 0))[0];
const planted = [
  ['a plain shard dropped (its arms never replay)', 'UTC-PLAN-1', () => { const js = copy(); return planOf(drop(js, last(js, 'arms').cmd), { bytes }); }],
  ['a plain shard registered twice', 'UTC-PLAN-1', () => {
    const js = copy(); const [a, b] = runsOf(js, 'arms'); stepOf(js, b.cmd).run.push(a.cmd); return planOf(js, { bytes });
  }],
  ['one plain shard cut another way', 'UTC-PLAN-1', () => {
    const js = copy(); const c = runsOf(js, 'arms').find((x) => x.sh); const s = stepOf(js, c.cmd);
    s.run = s.run.map((x) => (x === c.cmd ? x.replace(SHARD_FLAG, ` --shard=${c.sh.k}/${c.sh.n + 1}`) : x)); return planOf(js, { bytes });
  }],
  ['an unsharded run beside the shards (every arm twice)', 'UTC-PLAN-1', () => {
    const js = copy(); stepOf(js, runsOf(js, 'arms')[0].cmd).run.push(`node ${GUARD}`); return planOf(js, { bytes });
  }],
  ['the day\'s arms gone from the workflow', 'UTC-PLAN-6', () => { const js = copy(); return planOf(drop(js, runsOf(js, 'arms').find((c) => c.part === 'day').cmd), { bytes }); }],
  ['a night shard with no gate before it', 'UTC-PLAN-6', () => {
    const js = copy(); const c = last(js, 'arms'); const st = stepOf(js, c.cmd); st.run = st.run.map((x) => (x === c.cmd ? x.slice(GATE.length) : x)); return planOf(js, { bytes });
  }],
  ['a dealing rule that drops the last arm', 'UTC-PLAN-1', () => planOf(copy(), { bytes, pick: (l, sh) => shardOf(l, sh).filter((x) => x !== l[l.length - 1]) })],
  ['a dealing rule that gives the first arm to every shard', 'UTC-PLAN-1', () => planOf(copy(), { bytes, pick: (l, sh) => [...new Set([l[0], ...shardOf(l, sh)])] })],
  ['a proof shard dropped', 'UTC-PLAN-2', () => { const js = copy(); return planOf(drop(js, last(js, 'proof').cmd), { bytes }); }],
  ['this check unregistered', 'UTC-PLAN-3', () => { const js = copy(); return planOf(drop(js, runsOf(js, 'plan')[0].cmd), { bytes }); }],
  ['another guard in a shard\'s job', 'UTC-PLAN-4', () => {
    const js = copy(); stepOf(js, runsOf(js, 'arms')[0].cmd).run.push('node tests/zz-planted.mjs'); return planOf(js, { bytes });
  }],
  ['a shard\'s job given a 10-minute timeout', 'UTC-PLAN-5', () => {
    const js = copy(); js.find((j) => j.name === runsOf(js, 'arms')[0].job).timeoutMinutes = 10; return planOf(js, { bytes });
  }],
  ['the night\'s job run one step at a time', 'UTC-PLAN-5', () => {
    const js = copy(); delete js.find((j) => j.name === last(js, 'arms').job).slots; return planOf(js, { bytes });
  }],
  ['the chain grown to three times its bytes', 'UTC-PLAN-5', () => planOf(copy(), { bytes: bytes * 3 })],
];
console.log('');
let missed = 0;
for (const [name, rule, run] of planted) {
  let got;
  try { got = run().problems; } catch (e) { console.error(`  HARNESS: could not plant "${name}": ${e.message}`); process.exit(2); }
  const hit = got.find((p) => p.rule === rule);
  console.log(`  ${hit ? 'caught ' : 'MISSED '} planted: ${name}${hit ? ` (${rule})` : ` (expected ${rule}; got ${got.map((p) => p.rule).join(', ') || 'nothing'})`}`);
  if (!hit) missed++;
}
if (missed) { console.error(`\n${missed} planted defect(s) not caught by their rule\n`); process.exit(2); }
if (bad) { console.error(`\n${bad} red\n`); process.exit(1); }
console.log('\ngreen\n');
