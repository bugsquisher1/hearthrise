#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/mutant-gate.mjs — A PUSH RUNS THE MUTATION PROOFS ITS DIFF TOUCHES (CLAUDE.md §3.6).
//
// THE COST. Every push to release/**, next and main ran all ~200 --mutate/--selftest
// commands in .github/workflows/smoke.yml; hunt-screen --mutate alone is 63 mutants x
// ~61 s. A release took 45-70 min, and a mutant whose anchor an EARLIER change moved
// reddened every later, unrelated release. §3.6 says a release runs only the proofs
// for the guards its diff touches, and the full sweep runs nightly (smoke.yml's
// `schedule:`), where a red blocks the next release.
//
// SINCE 2026-12-23 (Tyler, "Yes, the whole list") THE SWITCH IS protected-only: every run but the full sweep proves only an edited
// (or last night's red) test that guards items, gold, XP, saves, accounts or security. tools/lib/night-proofs.mjs states that rule
// and holds its two lists. What follows down to NIGHTLY ONLY is how the values before it choose, and how any value reads a diff.
//
// THE GATE. Every proof command in smoke.yml is written
//     node tools/mutant-gate.mjs node tests/x.mjs --mutate
// and this decides, per command:
//   plain run (no --mutate/--selftest)   ALWAYS runs — the gate never skips a guard
//   schedule / workflow_dispatch / local runs everything (the full sweep); a release or next
//                                        started by hand is gated like its push (MODE)
//   push / pull_request                  runs when the diff touches the guard file, a
//                                        file it loads (tools/lib/guard-deps.mjs — the
//                                        mapping guards-for uses) or a file one of its
//                                        mutants anchors on (tools/guard-anchors.mjs). A
//                                        hub file named by >25 guards (play.html) counts
//                                        only through the mutants that anchor on a LINE
//                                        the diff really changed (2026-10-26: a release
//                                        that adds a modulepreload line re-proved every
//                                        guard with any literal anywhere in play.html).
//   The release cache-buster (`?v=` and build-info's version/date) is not a change —
//   not as a file (guard-deps cacheBusterOnly) and not as a line (changedLines).
// A skipped command prints why; nothing is skipped silently. When the diff cannot be
// computed (a shallow clone that will not deepen, no merge base, a commit main already
// holds with no green release before it to measure from), it FAILS SAFE: the full sweep, said out loud.
//
// THE HISTORY (tools/lib/ci-history.mjs). A job the last nightly did not prove green runs
// every proof it holds until a sweep proves it; a nightly that cannot be read, or is over
// 48 h old, makes every job full. A release or next push that went green in full is a sweep
// of that job, so it goes back to its diff. Main's push skips the proofs a green release run already
// ran on the very same commit; its plain runs still run. A job green at an earlier commit
// of this release branch is measured from that commit, so a fix-forward re-proves the fix.
//
// STEPS MOVED (Tyler 2026-11-28, "Yes, change the gate"). That earlier green stays the job's base when only smoke.yml's STEPS
// moved since it. Before, any edit of smoke.yml threw every green away: each job measured from main's merge base and re-proved
// every guard, past its timeout, and a cancelled job is never green, so the next run did it again (db-replay, 46117646677 and
// 46123337940). tools/lib/workflow-delta.mjs reads smoke.yml step by step and says what a change of it does, from WHATEVER commit the
// job is measured from (a green, the merge base, main's previous tip, a rehearsal's start) and from every commit pushed here since:
//   moved   a guard step new to its job, or whose commands changed: every proof it holds runs IN FULL (no mutant scope), under every
//           HR_RELEASE_PROOFS value, and tests/mutant-control.mjs controls its guard (every guard, when its own step moved).
//   frame   any other change of smoke.yml, of what GitHub reads to run it (.github/**), of what decides a step's tools (package.json,
//           package-lock.json, the Node version), or of the gate and the files it loads: THE FULL SWEEP, every proof of every job.
//   lost    a command that ran on a push at the RELEASE'S BASE (main's side, the base --nightly-gate reads; never a job's green or a
//           commit pushed since) and now sits only in a job a push does not run, which did not run it there: the full sweep, and
//           every gated proof and the "Nightly gate" step are red. By design a move OFF the push matrix stays red on every push
//           until main has it (main's merge base then holds the move, and nothing is lost): taking a step out of what a release
//           proves is an explicit decision on main, never a side effect of a release.
//   swept   a run of a guard (that guard and kind, any shard) the last nightly held in a job it did not prove green re-proves in full
//           in every job that runs one now, its own included, until a sweep proves it: adding a mutant or editing its
//           *.mutant-times.json re-deals mutants between shards. mutant-control controls its guard, whichever job runs it.
// A rehearsal of A..B is planned as a push measured from A. A branch history that cannot be read, or a commit of it that cannot be
// fetched, is the full sweep; so is a job with no green in its last 6 pushes on a branch that lists 50 runs or more (next), and a
// release or next started by hand there (THE BASE, below). The gate skips only a command smoke.yml registers word for word in that
// job: one spelled another way, or run through a wrapper, always runs, in full.
//
// NIGHTLY ONLY (Tyler 2026-11-19, architecture audit row 6). One line in smoke.yml's `env:`,
// HR_RELEASE_PROOFS, chooses what a release or next push proves:
//   nightly-only    only the guards whose own side moved (a file under tests/, tools/ or .github/: the guard,
//                   its harness, its mutant list, the gate); a change under src/, supabase/ or anywhere else is
//                   proved by the nightly sweep. The sweep must have seen the release's base: --nightly-gate (one
//                   step, client-guards) is RED when the last sweep cannot be read or its commit does not cover
//                   that base (ci-history.mjs sweepCovers), and the 48 h staleness no longer puts jobs in full. A
//                   sweep that cannot be read, or none, still does (a failed read is never good news).
//                   A job the sweep left red or never ran still runs every proof it holds, so the release that
//                   carries the fix stays red until the fix holds.
//   plain-only      the same, but no proof at all for the guard side either: a release runs its plain suites (and the jobs the
//                   sweep left red, in full); every proof the diff alone would pick waits for the nightly. One value away.
//   anything else   every guard the diff touches; a stale or unreadable nightly puts every job in full (before).
//   protected-only  what smoke.yml sets. Every push, pull request and rehearsal, main's push included (nothing but the nightly and a sweep
//                   asked for by hand is a full one): a proof runs when its test is PROTECTED and was itself edited since the job's
//                   base, or the last sweep went red on it or never finished it (its step, not its job). It also holds back the plain runs of NIGHT_RUNS.
//                   An unreadable diff runs every protected proof. STEPS MOVED starts no full sweep here; `lost` is still red.
//                   --nightly-gate is nightly-only's, and the sweep it reads must have judged nine jobs in ten.
// The two older values leave STEPS MOVED above as it is: its full sweep and its re-proved steps are the same under both.
// Plain runs always run either way. A dispatch with rehearse_range=full is the full sweep and needs no nightly.
// A LANE proves the same and no more (Tyler 2026-11-21): tools/guards-for.local.mjs --run runs the proofs releaseScope keeps of
// its own diff (preflight --proofs --as-release reads the switch from this file's text), and --remote dispatches a rehearsal of
// the lane's own range (its set base's merge base..HEAD), which this switch scopes like a release push.
//
// A REHEARSAL. `gh workflow run smoke.yml --ref <lane> -f rehearse_range=<sha>..<sha>` (not
// on main) runs this branch's guards under the plan an old release's diff gets: how to
// measure a change to this gate without touching release/** or main. It gates nothing.
// `-f rehearse_range=full` is the full sweep on any branch.
//
// THE BASE. release/**, next and pull requests: the merge base with main (for a
// release, the previous release on main). When main already holds the commit (a release
// pushed with main, or re-run after a main-first fix), that merge base is HEAD itself, so
// the base is the previous release by its green run (ci-history.mjs previousRelease).
// A push of release/** or next is measured from its job's newest green in the branch's last 6 pushes instead, when there is one;
// with none, from that merge base only when the branch lists fewer than 50 runs, and otherwise (next) it is the full sweep. A
// release or next started by hand looks for no green: the merge base on a short branch, the full sweep on next.
// main: the push's `before` (the previous tip of main). The diff is committed files only — a mutant that dirties the tree cannot
// widen or narrow a later decision. The plan is computed once per job and cached in
// $RUNNER_TEMP.
//
//   node tools/mutant-gate.mjs node tests/x.mjs --mutate   gate one command (CI)
//   node tools/mutant-gate.mjs --explain [--base REF | --range A..B | --files a,b] [--nightly-only] [--all]
//                                     which registered proofs a diff would run (as a push measured from its start: the
//                                     steps it moved re-proved, or the full sweep and why)
//   node tools/mutant-gate.mjs --nightly-gate   protected-only, nightly-only: red when the last sweep does not cover this push's base;
//                                     any value: red when a push loses a step
//   node tools/mutant-gate.mjs --selftest   the selection, the modes and the CLI,
//                                     each proved by a planted mutant
//   node tools/mutant-gate.mjs --rules-from <run log> tests/<guard>.mjs   refresh that guard's tests/<guard>.mutant-rules.json, and
//                                     no other file, from a full run of it (tools/lib/rules-from.mjs)
//
// mutant-anchors: .github/workflows/smoke.yml tools/lib/guard-deps.mjs tools/guard-anchors.mjs tools/lib/mutant-scope.mjs tools/lib/ci-history.mjs
// mutant-anchors: tools/lib/workflow-delta.mjs tools/lib/gate-moves.selftest.mjs tests/mutant-control.mjs tools/lib/rules-from.mjs
//
// ci-step: client-guards | Nightly gate - a release builds only on swept code
// ci-run: node tools/mutant-gate.mjs --nightly-gate
// ════════════════════════════════════════════════════════════════════════
import { spawnSync, execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync, mkdtempSync, mkdirSync, rmSync, readdirSync } from 'node:fs';
import { join, dirname, normalize } from 'node:path';
import { tmpdir } from 'node:os';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  PROOF_FLAG, GATE_PREFIX, isGated, unwrapGate, guardFileOf, touchedBy, guardSources, committedDiff, cacheBusterOnly, changedLines,
} from './lib/guard-deps.mjs';
import { scopedProofs, committedTexts, anchorLinesIn } from './guard-anchors.mjs';
import { scopeMutants, splitMutants, parseMutants, classifyRuleEdit } from './lib/mutant-scope.mjs';
import { fixtureSide, readHarness, harnessPicks, isFixture } from './lib/harness-deps.mjs';
import { readHistory, readNightly, readProved, historyPolicy, lastGreenRun, lastFullGreen, previousRelease, PREVIOUS_RULES, BRANCH_RULES, sweepCovers, sweptRelease, asOf, RELEASE_RULES, FRESH_RUNS, githubReader, STALE_MS, WORKFLOW as WORKFLOW_PATH } from './lib/ci-history.mjs';
import { pushVerdict, mergeVerdicts, reproveOf, registeredIn, runKey, sweptRed, workflowShape, lostSteps, SELF } from './lib/workflow-delta.mjs';
import { JOB_IFS, jobIfs } from './lib/release-proof.mjs';
import { pinnedIo } from './lib/idle-jobs.mjs';
import { editedGuards, nightDecide, redRuns, sweepJudged, sweepLeft, restsAtNight, waitsOnSweep } from './lib/night-proofs.mjs';
import { parseWorkflow, flatSteps } from '../tests/run-ci-local.mjs';
import { isMain } from '../tests/_is-main.mjs';

const ROOT = normalize(join(dirname(fileURLToPath(import.meta.url)), '..'));
const WORKFLOW = join(ROOT, '.github', 'workflows', 'smoke.yml');
const DEPTH = 400;
/* ~10% of the ~400 guard sources: play.html (~80 page guards) is a hub, items.js (~12) is not. */
const HUB_AT = 25;

// ── MODE ──────────────────────────────────────────────────────────────────
/* What stood in for the diff and for GitHub in this file's selftest until 2026-11-28, when a push could set them: an env: line reading
   HR_MUTANT_GATE_FILES: '' proved nothing, and HR_GATE_HISTORY could invent a green run. Nothing reads them now (the selftest hands
   planFor a stand-in, which no environment can), and a run that sets one is the full sweep. */
export const TEST_HOOKS = Object.freeze(['HR_MUTANT_GATE_FILES', 'HR_GATE_HISTORY']);
/** Full sweep or gated, from the environment alone. */
export function decideMode(env) {
  if (env.HR_MUTANT_GATE === 'all') return { full: true, why: 'HR_MUTANT_GATE=all' };
  if (env.GITHUB_ACTIONS !== 'true') return { full: true, why: 'not a GitHub Actions run — local runs prove everything' };
  const hook = TEST_HOOKS.find((k) => env[k] !== undefined);
  if (hook) return { full: true, why: `${hook} is set, and nothing may stand in for a push's diff or its history` };
  const ev = env.GITHUB_EVENT_NAME || '';
  if (ev === 'push' || ev === 'pull_request') return { full: false, event: ev };
  /* A release or next started by hand because its push started no run (an existing SHA on a new ref): gated, not the
     sweep (v0.2.101-103 were dispatched and ran as full sweeps, 76-78 min each against 35-53 for a push), but NOT the gate its
     push would have had: no earlier green is its base (greenBase), so it proves the release's whole diff from its merge base
     with main, and on a branch that lists 50 runs or more (next) it is the full sweep. `-f rehearse_range=full` asks for it. */
  if (ev === 'workflow_dispatch' && env.HR_MUTANT_GATE_RANGE === 'full') return { full: true, why: 'the dispatch asked for the full sweep' };
  if (ev === 'workflow_dispatch' && shipsFrom(env) && !env.HR_MUTANT_GATE_RANGE) return { full: false, event: ev, asPush: true };
  if (ev === 'workflow_dispatch' && env.HR_MUTANT_GATE_RANGE && env.GITHUB_REF_NAME !== 'main') return { full: false, event: ev, rehearsal: true };
  return { full: true, nightly: ev === 'schedule', why: `the ${ev || 'unknown'} event is the full sweep` };
}

/* NIGHTLY ONLY: the guard's own side, the only part of a diff a release or next push proves under it. */
export const GUARD_SIDE = /^(tests|tools|\.github)\//;
/** HR_RELEASE_PROOFS's values -> how much of a diff a release proves; any other value: all of it. */
export const RELEASE_PROOFS = Object.freeze({ 'protected-only': 'protected', 'nightly-only': 'guard-side', 'plain-only': 'plain' });
/**
 * What a release proves of `changed` under `how` (nightlyOnly's answer, or RELEASE_PROOFS[value]): { changed, deferred }, the
 * files the selection reads and how many the nightly sweep proves instead. The one rule: this gate's plan and a lane's local
 * default (tools/guards-for.local.mjs through tools/preflight.local.mjs --proofs --as-release) both call it. Pure.
 */
export function releaseScope(changed, how) {
  if (!how) return { changed: [...changed], deferred: 0 };
  const own = changed.filter((p) => GUARD_SIDE.test(p));
  return { changed: how === 'plain' ? [] : own, deferred: changed.length - own.length };
}
/** The HR_RELEASE_PROOFS value smoke.yml's top-level `env:` sets, or null: a local tool reads the switch CI reads. Pure. */
export function releaseProofsOf(workflowText) {
  /* a Windows checkout (core.autocrlf) hands this CRLF */
  const env = /^env:[ \t]*\n((?:[ \t]+.*\n|[ \t]*\n)*)/m.exec(String(workflowText).replace(/\r\n/g, '\n'));
  const m = env && /^[ \t]+HR_RELEASE_PROOFS:[ \t]*['"]?([\w-]+)['"]?[ \t]*(?:#.*)?$/m.exec(env[1]);
  return m ? m[1] : null;
}
/**
 * Does the switch govern this run, and how? 'protected' (protected-only) for every gated run, a pull request's and main's push too;
 * 'guard-side' (nightly-only) or 'plain' (plain-only) for a release or next push (or its dispatch), or a rehearsal of one; false otherwise.
 */
export function nightlyOnly(env, mode = decideMode(env)) {
  const how = RELEASE_PROOFS[env.HR_RELEASE_PROOFS];
  if (!how || mode.full) return false;
  if (how === 'protected') return how;
  return mode.rehearsal || shipsFrom(env) ? how : false;
}
/** Is this run's branch one a release ships from? (A pull request's ref is its merge ref, never one of these.) */
const shipsFrom = (env) => /^release\//.test(env.GITHUB_REF_NAME || '') || env.GITHUB_REF_NAME === 'next';

// ── THE DIFF ──────────────────────────────────────────────────────────────
/* Where the diff and GitHub come from. The selftest hands planFor a stand-in of the same shape; nothing in the environment can. */
export const REAL = Object.freeze({
  git: (args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1e8 }),
  ok: (args) => spawnSync('git', args, { cwd: ROOT, encoding: 'utf8' }).status === 0,
  diff: (range) => committedDiff(ROOT, range),
  reader: githubReader,
  select: (changed, o) => selectGuards(changed, o),
  /* GitHub's own machine, whose checkout is thrown away. GITHUB_ACTIONS does not say so: a rehearsal on a PC sets it. */
  throwaway: process.env.RUNNER_ENVIRONMENT === 'github-hosted',
});
const gitOut = (io, args) => io.git(args).trim();
const ZERO = /^0+$/;
const SHA = /^[0-9a-f]{40}$/;
const norm = (p) => p.replace(/\\/g, '/').replace(/^\.\//, '');

/** Deepen a shallow checkout enough to diff (trees only when the server allows it). */
/* actions/checkout leaves a depth-1 clone. History is fetched as commits and trees only
   (the remote becomes a promisor, so the few blobs the diff reads — the changed files'
   base side — come lazily; the repository is public, no credential is needed), 50 deep
   first, deepened once to DEPTH if the merge base is further back. A failure throws, and
   the caller fails safe to the full sweep.
   ONLY A RUNNER'S CHECKOUT IS FETCHED BY DEPTH (2026-12-24). A rehearsal on a PC whose repository had one shallow edge fetched
   depth 1 into it: that cuts every branch the commit is on, for every worktree at once, and left origin a promisor in .git/config.
   Anywhere else a fetch adds what is missing and cuts nothing. */
function fetchHistory(io, refspecs, depth) {
  if (!io.throwaway || gitOut(io, ['rev-parse', '--is-shallow-repository']) !== 'true') {
    if (!io.ok(['fetch', '--no-tags', '--quiet', 'origin', ...refspecs])) throw new Error(`git fetch ${refspecs.join(' ')} failed`);
    return;
  }
  io.ok(['config', 'remote.origin.promisor', 'true']);
  io.ok(['config', 'remote.origin.partialclonefilter', 'blob:none']);
  const args = ['fetch', '--no-tags', '--quiet', `--depth=${depth}`, 'origin', ...refspecs];
  if (io.ok([...args.slice(0, 3), '--filter=blob:none', ...args.slice(3)])) return;
  if (!io.ok(args)) throw new Error(`git fetch --depth=${depth} ${refspecs.join(' ')} failed`);
}
const holds = (io, sha) => io.ok(['cat-file', '-e', `${sha}^{commit}`]);

/**
 * { sha, how, later, release } — the commit this push is measured against; the commits pushed to its branch since (`later`): a
 * step moved at one of them and moved back by now was red there for all we know; and the release's base (`release`: main's side,
 * the base --nightly-gate reads, whatever green the job is measured from), which alone says what a push LOST. Throws when it cannot
 * be found.
 */
export function ciBase(env, io = REAL, get = io.reader(env)) {
  const ev = env.GITHUB_EVENT_NAME;
  const head = env.GITHUB_SHA || gitOut(io, ['rev-parse', 'HEAD']);
  if (ev === 'push' && env.GITHUB_REF_NAME === 'main') {
    let before = null;
    try { before = JSON.parse(readFileSync(env.GITHUB_EVENT_PATH, 'utf8')).before || null; } catch { /* no event file */ }
    if (before && ZERO.test(before)) before = null;
    fetchHistory(io, [`+${head}:refs/hr-gate/head`, ...(before ? [`+${before}:refs/hr-gate/before`] : [])], 2);
    const main = (sha, how) => ({ sha, how, later: [], release: sha });
    if (before) return main(gitOut(io, ['rev-parse', '--verify', `${before}^{commit}`]), 'the previous tip of main (the push\'s before)');
    return main(gitOut(io, ['rev-parse', '--verify', 'HEAD^']), 'HEAD^ (the push carried no before)');
  }
  const b = releaseBase(env, io, get, head);
  if (ev === 'pull_request') return { ...b, later: [], release: b.sha };
  return { ...greenBase(env, io, get, b), release: b.sha };
}

/** { sha, how } — the main side of a release, next or PR push: the merge base, or the previous release when main holds HEAD. */
function releaseBase(env, io = REAL, get = io.reader(env), head = env.GITHUB_SHA || gitOut(io, ['rev-parse', 'HEAD'])) {
  const ev = env.GITHUB_EVENT_NAME;
  const branch = ev === 'pull_request' ? (env.GITHUB_BASE_REF || 'main') : 'main';
  const refspecs = [`+${head}:refs/hr-gate/head`, `+refs/heads/${branch}:refs/remotes/origin/${branch}`];
  const how = `the merge base of origin/${branch} and HEAD`;
  fetchHistory(io, refspecs, 50);
  let sha = null;
  try { sha = gitOut(io, ['merge-base', `origin/${branch}`, 'HEAD']); } catch { /* further back than 50 */ }
  if (!sha) { fetchHistory(io, refspecs, DEPTH); try { sha = gitOut(io, ['merge-base', `origin/${branch}`, 'HEAD']); } catch { /* further back than DEPTH */ } }
  /* a long-lived release set runs thousands of commits past main (4,601 on 2026-12-05): the whole history, blobless, finds it */
  if (!sha) { fetchHistory(io, refspecs, 2147483647); sha = gitOut(io, ['merge-base', `origin/${branch}`, 'HEAD']); }
  const tip = gitOut(io, ['rev-parse', 'HEAD']);
  const prev = sha === tip ? previousReleaseBase(env, io, get, tip, refspecs) : null;
  if (!prev) usableBase(sha, tip);
  return prev || { sha, how };
}

/* Main already holds this commit: the previous release, by the newest green release run on a strict ancestor of HEAD
   (ci-history.mjs previousRelease). Null when none is found or GitHub cannot be read, and the caller fails safe as before. */
function previousReleaseBase(env, io, get, head, refspecs) {
  try {
    const deeper = [DEPTH, 2147483647];
    const isAncestor = (sha) => {
      if (!SHA.test(sha)) return false;
      if (!holds(io, sha)) fetchHistory(io, [`+${sha}:refs/hr-gate/previous`], 50);
      if (io.ok(['merge-base', '--is-ancestor', sha, head])) return true;
      /* a shallow history may stop short of it: deepen, then take the whole of it (blobless), as the merge base does */
      while (deeper.length && gitOut(io, ['rev-parse', '--is-shallow-repository']) === 'true') {
        fetchHistory(io, [...refspecs, `+${sha}:refs/hr-gate/previous`], deeper.shift());
        if (io.ok(['merge-base', '--is-ancestor', sha, head])) return true;
      }
      return false;
    };
    const p = previousRelease({ head, own: env.GITHUB_RUN_ID, repo: env.GITHUB_REPOSITORY, get, isAncestor });
    return p ? { sha: p.sha, how: `the previous release: main already holds this commit, and run ${p.id} on ${p.branch} went green at ${p.sha.slice(0, 9)}` } : null;
  } catch { return null; }
}

/* A job green at an earlier commit of this branch is measured from there (ci-history.mjs lastGreenRun), whatever moved since: STEPS
   MOVED says what that costs. Only a push is: a release started by hand keeps the release's whole diff `b`, and so does a job with no
   green. Either way `later` is what was pushed here since that base. Anything unreadable throws, and the caller sweeps in full. */
function greenBase(env, io, get, b) {
  const isAncestor = (sha) => {
    if (!holds(io, sha)) fetchHistory(io, [`+${sha}:refs/hr-gate/green`], 50);
    return io.ok(['merge-base', '--is-ancestor', sha, 'HEAD']);
  };
  const { green, later, whole } = lastGreenRun({ job: env.GITHUB_JOB, ref: env.GITHUB_REF_NAME, own: env.GITHUB_RUN_ID, repo: env.GITHUB_REPOSITORY, get,
    isAncestor: env.GITHUB_EVENT_NAME === 'push' ? isAncestor : null });
  if (green) return { sha: green.sha, how: `job ${env.GITHUB_JOB} was green here in run ${green.id}`, later };
  if (!whole) throw new Error(`job ${env.GITHUB_JOB} has no recent green here, and this branch has more runs than one list holds`);
  return { ...b, later };
}

/* The commits of `later` worth asking about: each once, and none the base is built on (the branch's life before it). */
function pushedSince(io, base, later) {
  const list = [...new Set(later)];
  const missing = list.filter((s) => !holds(io, s));
  if (missing.length) fetchHistory(io, missing.map((s, i) => `+${s}:refs/hr-gate/later-${i}`), 1);
  return list.filter((s) => !io.ok(['merge-base', '--is-ancestor', s, base]));
}

/** smoke.yml at a commit, byte for byte: a trim would lose a character at its end that the reader refuses. */
const workflowAt = (io, rev) => io.git(['show', `${rev}:${WORKFLOW_PATH}`]);
/* Every path two commits differ in, the cache-buster's too: `?v=` in an action's URL is no bump. */
const pathsBetween = (io, a, b) => io.git(['diff', '--name-only', '-z', '--no-renames', a, b]).split('\0');

/**
 * STEPS MOVED for job `job` measured from `base` (and from each commit of `later`) to `tip`: workflow-delta's one answer, and `lost`,
 * what a push no longer runs, from the release's base `release` alone (lostSteps). A text the reader refuses throws: the full sweep.
 */
export function movedSince({ base, release = base, later = [], tip = 'HEAD', job }, io = REAL) {
  const head = workflowAt(io, tip);
  const was = workflowAt(io, release);
  const lost = was === head ? [] : lostSteps(workflowShape(was), workflowShape(head));
  return { ...mergeVerdicts([base, ...pushedSince(io, base, later)].map((from) => pushVerdict({ files: pathsBetween(io, from, tip), job, read: () => ({ base: workflowAt(io, from), head }) }))), lost };
}

/* The runs the last nightly left in a job it did not prove green, as they sit in EVERY job now (workflow-delta sweptRed). */
function sweptRedHere(io, nightly, tip) {
  const red = nightly && Object.values(nightly.jobs).some((c) => c !== 'success');
  if (!nightly || (!red && nightly.sha === undefined)) return [];
  if (!SHA.test(nightly.sha)) throw new Error(`the last nightly (${nightly.id}) names no commit`);
  if (!holds(io, nightly.sha)) fetchHistory(io, [`+${nightly.sha}:refs/hr-gate/sweep`], 1);
  return sweptRed({ sweepText: workflowAt(io, nightly.sha), headText: workflowAt(io, tip), jobs: nightly.jobs, id: nightly.id });
}

/* Main already holds this commit (a release and main pushed together: run 41327717372 went
   green in 22 min with every proof skipped). The diff is empty and proves nothing. */
export function usableBase(mergeBase, head) {
  if (mergeBase === head) throw new Error('main already holds this commit, so its diff is empty');
  return mergeBase;
}

/* A rehearsal's two ends, fetched by full SHA. */
function rehearsalRange(io, range) {
  const m = /^([0-9a-f]{40})\.\.([0-9a-f]{40})$/.exec(range);
  if (!m) throw new Error(`rehearse_range must be <40 hex>..<40 hex>, got ${range}`);
  fetchHistory(io, [`+${m[1]}:refs/hr-gate/before`, `+${m[2]}:refs/hr-gate/tip`], 1);
  return { base: m[1], tip: m[2] };
}

// ── THE SELECTION ─────────────────────────────────────────────────────────
/** What a moved fixture reaches on this tree (harness-deps fixtureSide over the fixtures alone); nothing to read when the diff has no
    tests/ or tools/ file. */
export function treeFixtures(changed, src) {
  return changed.some((f) => /^(tests|tools)\//.test(f)) ? fixtureSide(changed, { graph: readHarness(ROOT, src, { engine: false }) }) : new Map();
}

/**
 * guard file -> why, for every guard the diff touches.
 * @param {string[]} changed
 * @param {{ base?: string|null, extraGuards?: string[], sources?: Map<string,string>, anchors?: boolean,
 *   regions?: Map<string,{whole:boolean,base:number[][],head:number[][]}>|null,
 *   read?: (rel: string) => { head: string|null, base: string|null } }} o
 *   `regions` (changedLines' map of the same diff) turns on the line view for the hubs;
 *   without it a hub is judged whole-file, as before. `fixtures(changed, src)` is the guards a moved fixture reaches
 *   (injectable for the selftest; the default reads this tree's fixtures).
 */
export function selectGuards(changed, { base = null, extraGuards = [], sources = null, anchors = true, regions = null, read = undefined, fixtures = treeFixtures } = {}) {
  const src = new Map(sources || guardSources(ROOT));
  /* A guard outside tests/ and tools/ .mjs (bash bump-version.sh) still has a source to read. */
  for (const g of extraGuards) {
    if (src.has(g)) continue;
    try { src.set(g, readFileSync(g.match(/^[A-Za-z]:|^\//) ? g : join(ROOT, g), 'utf8')); } catch { /* not a file */ }
  }
  /* A hub (named by more than HUB_AT guards) is judged by the mutants that anchor on it —
     on the lines the diff really changed (guard-anchors' line view), when the diff has them. */
  const hubs = [];
  const out = new Map(touchedBy(changed, src, { hubAt: HUB_AT, hubs }));
  /* A FIXTURE UNDER A GUARD (lane/mutant-scope-harness, 2026-11-29): a moved fixture, or a tests/tools helper one loads, is the
     guard's own side when the guard loads that fixture by a path string or a .js import, which touchedBy does not follow
     (tools/lib/harness-deps.mjs fixtureSide). Only the diff's tests/ and tools/ files count, never a src/ edit a fixture runs. */
  for (const [t, why] of fixtures(changed, src)) if (!out.has(t)) out.set(t, why);
  if (anchors && changed.length) {
    const lines = regions ? { files: hubs, regions, read } : null;
    for (const s of scopedProofs(ROOT, { changed, base, lines }).steps) {
      /* Its migration scope re-runs replay guards PLAINLY (arm null) — and plain runs always run here. */
      if (!s.arm || !PROOF_FLAG.test(s.arm)) continue;
      if (!out.has(s.guard)) out.set(s.guard, `a mutant anchors on ${s.because.slice(0, 2).join(', ')}`);
    }
  }
  return out;
}

/** Run or skip one command against a plan ({ full, why } or { selected }). */
export function decide(cmd, plan, guard = guardFileOf(cmd)) {
  const inner = unwrapGate(cmd);
  if (plan.night) return nightDecide(cmd, plan, guard);
  if (plan.full && plan.release && waitsOnSweep(cmd, guard)) return { run: false, why: 'it judges how the game looks, reads or paces: the nightly\'s, on a release too' };
  if (plan.full && plan.nightly && restsAtNight(cmd, guard)) return { run: false, why: 'the old interface\'s look: asked by the look before a release when something it reads changed' };
  if (!PROOF_FLAG.test(inner)) return { run: true, why: 'a plain run — always runs' };
  if (plan.proved) return { run: false, why: `run ${plan.proved.id} on ${plan.proved.branch} proved this exact commit` };
  if (plan.full) return { run: true, why: `full sweep: ${plan.why}` };
  /* STEPS MOVED: a step new to this job or changed since the base re-proves every mutant it holds, never only the diff's; and a
     command this job's smoke.yml does not spell this way (a wrapper's, `tools/./x`) is one no rule here has read: it runs, in full */
  const key = runKey(inner);
  if (plan.reprove && Object.hasOwn(plan.reprove.commands, key)) return { run: true, inFull: true, why: `re-proved in full: ${plan.reprove.commands[key]}` };
  if (plan.registered && !plan.registered.includes(key)) return { run: true, inFull: true, why: 'smoke.yml registers no such command in this job, word for word — runs in full (fail safe)' };
  if (!guard) return { run: true, why: 'the guard file could not be read from the command — runs (fail safe)' };
  const why = (plan.selected || {})[norm(guard)];
  return why ? { run: true, why: `touched: ${why}` } : { run: false, why: 'not touched by this diff' };
}

/**
 * The plan of one gated run, uncached: { full, why, lost } | { proved } | { base, changed, selected, reprove, registered, ... }.
 * `stand` is the selftest's stand-in { files?, history?, get? }, and `io` its git: arguments, never the environment.
 */
function makePlan(env, mode, io, stand) {
  const get = stand?.get || io.reader(env);
  const only = nightlyOnly(env, mode);
  if (only === 'protected') return nightPlan(env, mode, io, get, stand);
  const job = env.GITHUB_JOB;
  /* A stand-in diff is hermetic unless it hands over a history; a rehearsal has no release to block. */
  const history = !mode.rehearsal && (!stand?.files || stand.history) ? stand?.history || readHistory(env, get) : null;
  const policy = history ? historyPolicy(history, { job, event: env.GITHUB_EVENT_NAME, ref: env.GITHUB_REF_NAME, now: Date.now(), nightlyOnly: only }) : {};
  if (policy.sweptBy) console.log(`mutant-gate: job ${job} went green in full in run ${policy.sweptBy.id} (${policy.sweptBy.branch}): back to its diff`);
  if (policy.proved) return { full: false, proved: policy.proved, selected: {} };
  let d;
  try {
    if (stand?.files) d = { base: null, tip: null, how: 'a stand-in diff', files: stand.files, regions: null, v: { full: false, steps: [], moved: [], lost: [] }, swept: [] };
    else {
      let base; let tip = null; let how; let later = []; let release;
      if (mode.rehearsal) { ({ base, tip } = rehearsalRange(io, env.HR_MUTANT_GATE_RANGE)); release = base; how = `a rehearsal of ${env.HR_MUTANT_GATE_RANGE}`; } else ({ sha: base, how, later, release } = ciBase(env, io, get));
      /* asked whatever the nightly says, so a push that loses a step is red in every job; what it lost is the release base's word */
      const v = movedSince({ base, release, later, tip: tip || 'HEAD', job }, io);
      if (v.full) return { full: true, why: `${v.why} since ${base.slice(0, 9)} (${how}) or a commit pushed here after it`, lost: v.lost };
      if (v.lost.length) return { full: true, why: `a push no longer runs what it ran at the release's base ${release.slice(0, 9)}`, lost: v.lost };
      d = { base, tip, how, v, ...io.diff(`${base}..${tip || 'HEAD'}`), swept: sweptRedHere(io, history && history.nightly, 'HEAD'), registered: registeredIn(workflowAt(io, 'HEAD'), job) };
    }
  } catch (e) {
    return { full: true, why: policy.full ? policy.why : `the diff could not be computed (${e.message.split('\n')[0]}) — fail safe` };
  }
  if (policy.full) return { full: true, why: policy.why };
  /* NIGHTLY ONLY: the rest of the diff is the nightly sweep's to prove; the moved steps never wait for it */
  const scope = releaseScope(d.files, only);
  /* this job's own runs re-prove in full; mutant-control controls the guard of a run swept red in ANY job (reprove.guards) */
  const steps = [...d.v.steps, ...d.swept.filter((s) => s.job === job)];
  const plan = { full: false, base: d.base, tip: d.tip, how: `${d.how}${d.v.steps.length ? `; ${d.v.steps.length} step(s) of this job moved in smoke.yml since` : ''}`,
    changed: scope.changed, deferred: scope.deferred, selected: {}, reprove: reproveOf(steps, [...d.v.moved, ...d.swept]), registered: d.registered };
  try {
    const read = plan.tip ? (rel) => committedTexts(ROOT, plan.base, rel, plan.tip) : undefined;
    plan.selected = Object.fromEntries(io.select(plan.changed, { base: plan.base, regions: d.regions, read }));
  } catch (e) {
    return { full: true, why: `the guard map could not be built (${e.message.split('\n')[0]}) — fail safe` };
  }
  return plan;
}

/**
 * PROTECTED ONLY (tools/lib/night-proofs.mjs, the rule): the plan of one gated run under it. No answer here is the full sweep: a diff
 * nobody can read is `all`, every protected proof; a history nobody can read costs the runs the last nightly did not prove, and
 * --nightly-gate says so in its own step. `lost` is what a push no longer runs since the release's base, red as under every value.
 */
function nightPlan(env, mode, io, get, stand) {
  const told = stand ? null : handed(env, mode);
  if (told) return told;
  const plan = { full: false, night: true, all: null, base: null, tip: null, how: '', changed: [], deferred: 0, selected: {}, red: {}, nightly: null, lost: [] };
  if (env.GITHUB_EVENT_NAME === 'push' && env.GITHUB_REF_NAME === 'main') {
    let proved = null;
    try { proved = stand?.history ? stand.history.proved : readProved(env, get); } catch { /* not proved: the push's own diff decides */ }
    if (proved) return { ...plan, proved };
  }
  const text = () => (stand?.workflow ?? readFileSync(WORKFLOW, 'utf8'));
  if (!mode.rehearsal) {
    try {
      const n = stand?.history ? stand.history.nightly : stand?.files ? null : readNightly(get, sweepJudged);
      if (n) Object.assign(plan, { red: redRuns(n, flatSteps(parseWorkflow(text())), n.id), nightly: n.id });
    } catch (e) { console.log(`mutant-gate: the last nightly could not be read (${String(e.message).split('\n')[0]}): what it did not prove is not asked again here`); }
  }
  try {
    let files; let release = null;
    if (stand?.files) { files = stand.files; plan.how = 'a stand-in diff'; } else if (mode.rehearsal) {
      const { base, tip } = rehearsalRange(io, env.HR_MUTANT_GATE_RANGE);
      Object.assign(plan, { base, tip, how: `a rehearsal of ${env.HR_MUTANT_GATE_RANGE}` });
      release = base;
      ({ files } = io.diff(`${base}..${tip}`));
    } else {
      const b = nightBase(env, io, get);
      Object.assign(plan, { base: b.sha, how: b.how });
      release = b.release;
      ({ files } = io.diff(`${b.sha}..HEAD`));
    }
    const scope = releaseScope(files, 'protected');
    Object.assign(plan, { changed: scope.changed, deferred: scope.deferred });
    const guards = registeredGated(text()).map(guardFileOf);
    plan.selected = editedOnce(files, guards);
    if (release) {
      const [was, now] = [workflowAt(io, release), workflowAt(io, plan.tip || 'HEAD')];
      if (was !== now) plan.lost = lostSteps(workflowShape(was), workflowShape(now));
    }
  } catch (e) {
    plan.all = `the diff could not be read (${String(e.message).split('\n')[0]}) — fail safe`;
  }
  return plan;
}

/* One process may plan 33 jobs (planOf), and most of them share one diff: the walk over the tools' imports takes 3 s of each. */
const edits = new Map();
function editedOnce(files, guards) {
  const key = JSON.stringify([files, guards]);
  if (!edits.has(key)) edits.set(key, Object.fromEntries(editedGuards(files, guards, guardSources(ROOT))));
  return { ...edits.get(key) };
}

/* ciBase, but a job with no green to measure from on a branch longer than one list (next) is measured from the release's base: the
   edits are the question here, and every one since main is in that diff. */
function nightBase(env, io, get) {
  if (env.GITHUB_EVENT_NAME === 'push' && env.GITHUB_REF_NAME === 'main') return ciBase(env, io, get);
  const b = releaseBase(env, io, get);
  if (env.GITHUB_EVENT_NAME === 'pull_request') return { ...b, release: b.sha };
  let from = b;
  try { from = greenBase(env, io, get, b); } catch { /* no green to measure from */ }
  return { ...from, release: b.sha };
}

/** The plan the first gated command of `job` would make in this run, for a job that has not started (tools/lib/idle-jobs.mjs). Never cached. */
export function planOf(env, job, io = REAL, stand = null) {
  const e = { ...env, GITHUB_JOB: job };
  const mode = decideMode(e);
  return mode.full ? mode : { rehearsal: !!mode.rehearsal, ...makePlan(e, mode, io, stand) };
}

/** The job's plan; computed once (cached under $RUNNER_TEMP), always fails safe to the full sweep. */
export function planFor(env, { extraGuards = [], io = REAL, stand = null } = {}) {
  const mode = decideMode(env);
  if (mode.full) return mode;
  const key = createHash('sha256').update(JSON.stringify([env.GITHUB_SHA, env.GITHUB_EVENT_NAME, env.GITHUB_REF_NAME, env.GITHUB_BASE_REF, env.GITHUB_JOB,
    env.GITHUB_RUN_ID, env.GITHUB_RUN_ATTEMPT, env.HR_RELEASE_PROOFS, env.HR_MUTANT_GATE_RANGE, stand])).digest('hex');
  const cache = join(env.RUNNER_TEMP || tmpdir(), `hr-mutant-gate-${key}.json`);
  let plan = null;
  try { plan = JSON.parse(readFileSync(cache, 'utf8')); } catch { /* first command of the job */ }
  if (!plan) {
    plan = makePlan(env, mode, io, stand);
    try { writeFileSync(cache, JSON.stringify(plan)); } catch { /* recomputed next time */ }
    if (plan.full) console.log(`mutant-gate: ${plan.why}`);
    else if (plan.night) nightSays(plan, mode, env);
    else if (plan.proved) console.log(`mutant-gate: run ${plan.proved.id} on ${plan.proved.branch} proved this exact commit; plain runs only`);
    else {
      const sel = Object.keys(plan.selected);
      console.log(`mutant-gate: ${mode.event} on ${env.GITHUB_REF_NAME || '?'} — base ${String(plan.base || '-').slice(0, 9)} `
        + `(${plan.how}); ${plan.changed.length} changed file(s)${plan.deferred ? ` on the guard side, ${plan.deferred} more proved by the nightly sweep (HR_RELEASE_PROOFS=${env.HR_RELEASE_PROOFS})` : ''}; ${sel.length} guard(s) touched`);
      for (const f of plan.changed.slice(0, 40)) console.log(`mutant-gate:   changed ${f}`);
      if (plan.changed.length > 40) console.log(`mutant-gate:   … +${plan.changed.length - 40} more`);
      for (const s of plan.reprove.steps) console.log(`mutant-gate:   re-proves in full smoke.yml's step "${s.step}" (it ${s.why}): ${s.proofs} proof(s)`);
    }
  }
  /* A wrapped guard outside the shared source map (bash bump-version.sh): judged on its own text. */
  if (!plan.full && !plan.proved && !plan.night) {
    for (const g of extraGuards.map(norm)) {
      if (g in plan.selected || /^(tests|tools)\/.+\.mjs$/.test(g)) continue;
      let text = null;
      try { text = readFileSync(/^[A-Za-z]:|^\//.test(g) ? g : join(ROOT, g), 'utf8'); } catch { /* not a file */ }
      const why = text === null ? null : touchedBy(plan.changed, new Map([[g, text]])).get(g);
      if (why) plan.selected[g] = why;
    }
  }
  if (existsSync(cache)) plan.cachePath = cache;
  return plan;
}

function nightSays(plan, mode, env) {
  const say = (m) => console.log(`mutant-gate: ${m}`);
  if (plan.proved) { say(`run ${plan.proved.id} on ${plan.proved.branch} proved this exact commit; plain runs only`); return; }
  if (plan.all) { say(`every protected proof runs: ${plan.all}`); return; }
  const sel = Object.entries(plan.selected);
  say(`${mode.event} on ${env.GITHUB_REF_NAME || '?'} — base ${String(plan.base || '-').slice(0, 9)} (${plan.how}); `
    + `${sel.length} test(s) with proofs edited since; the rest of the proofs are the nightly's (HR_RELEASE_PROOFS=${env.HR_RELEASE_PROOFS})`);
  for (const [g, why] of sel.slice(0, 40)) say(`  edited ${g} (${why})`);
  if (sel.length > 40) say(`  … +${sel.length - 40} more`);
  for (const [c, why] of Object.entries(plan.red)) say(`  asks again ${c}: ${why}`);
}

/** What a push that loses a step is told, or ''. Pure. */
export const lostLine = (lost) => (lost && lost.length ? `RED — a push to a release or next no longer runs ${lost.length} command(s) it ran before, which sit now only in a job a push skips: ${lost.slice(0, 3).join(' | ')}${lost.length > 3 ? ' | …' : ''}` : '');

// ── the CLI ───────────────────────────────────────────────────────────────
export function gate(argv, env = process.env, deps = {}) {
  const guard = argv[1];
  const cmd = argv.join(' ');
  const plan = planFor(env, { extraGuards: guard ? [guard] : [], ...deps });
  const red = lostLine(plan.lost);
  if (red) console.error(`mutant-gate: ${red}`);
  const d = decide(cmd, plan, guard);
  if (!d.run) {
    console.log(`mutant-gate: SKIP  ${cmd} — ${d.why} (the nightly sweep runs it)`);
    return 0;
  }
  console.log(`mutant-gate: RUN   ${cmd} — ${d.why}`);
  /* The diff goes with it, so a guard with a long mutant list runs only the mutants the
     diff touches (tools/lib/mutant-scope.mjs); the full sweep hands over no scope. */
  const child = { ...env };
  delete child.HR_MUTANT_SCOPE;
  if (!plan.full && plan.cachePath && !d.inFull) child.HR_MUTANT_SCOPE = plan.cachePath;
  const r = spawnSync(argv[0] === 'node' ? process.execPath : argv[0], argv.slice(1), { stdio: 'inherit', cwd: process.cwd(), env: child });
  if (r.error) { console.error(`mutant-gate: could not start ${argv[0]}: ${r.error.message}`); return 2; }
  return (r.status === null ? 1 : r.status) || (red ? 1 : 0);
}

/* git's two answers sweepCovers asks for, a commit the checkout lacks fetched first */
const sweepGit = (io) => ({
  isAncestor: (a, b) => {
    for (const s of [a, b]) if (!holds(io, s)) fetchHistory(io, [`+${s}:refs/hr-gate/nightly`], DEPTH);
    return io.ok(['merge-base', '--is-ancestor', a, b]);
  },
  filesBetween: (a, b) => io.diff(`${a}..${b}`).files,
});
/** The green release run that was its own sweep and saw `base`, or null (ci-history.mjs sweptRelease). */
const releaseSweep = (env, io, get, base, only = undefined) => sweptRelease({ base, only, own: env.GITHUB_RUN_ID, repo: env.GITHUB_REPOSITORY, get, ...sweepGit(io),
  sweepJobs: sweepOnly(workflowAt(io, 'HEAD')), jobsAt: (sha) => [...jobIfs(workflowAt(io, sha)).keys()] });
const sweepOnly = (text) => [...jobIfs(text)].filter(([, cond]) => cond === JOB_IFS.sweep).map(([j]) => j);
const releasePush = (env, mode) => !mode.full && !mode.rehearsal && nightlyOnly(env, mode) === 'protected' && env.GITHUB_EVENT_NAME === 'push' && /^release\//.test(env.GITHUB_REF_NAME || '');

/* release-proven works the answer out once and smoke.yml hands it to every job (`env: HR_OWN_SWEEP`), so no two jobs of a run can differ and
   none spends calls on it. No answer (that job failed, or could not read GitHub) is the full sweep. The gate job asks again for itself and is
   red on an answer that is not its own, whichever way it is wrong (release-proof.mjs gateVerdict). */
function handed(env, mode) {
  if (!releasePush(env, mode) || env.HR_OWN_SWEEP === 'false') return null;
  return { full: true, release: true, lost: [], why: env.HR_OWN_SWEEP === 'true' ? 'this release run is the full sweep of its commit: no sweep had seen its base' : 'nobody said whether a sweep saw this release\'s base — fail safe' };
}
/** Is this run on GitHub a full sweep: the nightly, one by hand, or a release that is its own? A test with a night size asks this and nothing else. */
export function fullSweep(env = process.env) {
  if (env.GITHUB_ACTIONS !== 'true') return false;
  const mode = decideMode(env);
  return mode.full || handed(env, mode) !== null;
}

/* WHAT A RELEASE OWES IT GOES ON OWING. A release that was its own sweep and went red may have found a fault only a full sweep looks for. Were
   it pushed again after a sweep of main (which never saw its commits) had covered its base, the short run would ship it green. So the sweeps
   of main are read as they stood when the first release push of this work was made: any on this branch, or of a commit HEAD stands on, that
   main does not hold. ANOTHER RELEASE'S GREEN SWEEP DOES NOT SETTLE IT: v0.3.45 stands on v0.3.44 and goes red as its own sweep, v0.3.44 goes
   green as its own, and that one never saw what v0.3.45 added. So a sweep of a release made since counts only if it was of this work: made
   after each push of it that had not gone green, on a commit that holds that push, or, for one HEAD no longer stands on, on its branch. */
const PUSH_PAGES = [1, 2, 3];
function firstPush(env, io, get, base, at) {
  const rows = [`branch=${encodeURIComponent(env.GITHUB_REF_NAME)}&event=push&per_page=100`, ...PUSH_PAGES.map((n) => `event=push&per_page=100&page=${n}`)]
    .flatMap((q) => get(`/actions/workflows/smoke.yml/runs?${q}`).workflow_runs || []);
  const mine = rows.filter((r) => RELEASE_RULES.every(([, ok]) => ok(r, { own: env.GITHUB_RUN_ID, repo: env.GITHUB_REPOSITORY })) && Date.parse(r.created_at) < at);
  if (!mine.length) return { first: at, settles: () => true };
  fetchHistory(io, [`+${env.GITHUB_SHA}:refs/hr-gate/whole`], 2147483647);
  /* one list, not two questions of git a run: 300 pushes took over a minute (2026-12-24) */
  const ours = new Set(gitOut(io, ['rev-list', `${base}..HEAD`]).split('\n'));
  const shipped = (sha) => holds(io, sha) && io.ok(['merge-base', '--is-ancestor', sha, base]);
  const work = mine.filter((r) => ours.has(r.head_sha) || (r.head_branch === env.GITHUB_REF_NAME && !shipped(r.head_sha)));
  const first = Math.min(at, ...work.map((r) => Date.parse(r.created_at)));
  const open = work.filter((r) => !(r.status === 'completed' && r.conclusion === 'success' && Date.parse(r.updated_at) <= at));
  const within = (sha, r) => { try { return sweepGit(io).isAncestor(sha, r.head_sha); } catch { return false; } };
  const settles = (r) => Date.parse(r.updated_at) <= first || open.every((p) => Date.parse(r.created_at) >= Date.parse(p.created_at)
    && (within(p.head_sha, r) || (!ours.has(p.head_sha) && r.head_branch === p.head_branch)));
  return { first, settles };
}

/**
 * THE RELEASE IS ITS OWN SWEEP (2026-12-24): { owed, why, base }. v0.3.41 and v0.3.42 were green in 38 minutes and then stood two hours for a
 * sweep of main, because none had seen the commit they were built on. Such a release now proves everything itself: every proof
 * of every job and the sweep-only jobs, on the very commit that ships, and all of it must be green (release-proof.mjs PROOF_RULES), where a
 * sweep on main may be a tenth cut off. One whose base a sweep did see is measured from its diff, as before.
 *
 * WHOEVER ASKS, AND WHEN, GETS ONE ANSWER: GitHub and main are read as they stood when this run was CREATED. main is the commit of
 * its newest push run by then, so a release below this one that ships half way moves nothing. Only a push to release/** under
 * protected-only asks: a dispatch proves no commit. Throws when unread.
 */
export function ownSweep(env, { io = REAL, get: ask = io.reader(env), mode = decideMode(env) } = {}) {
  if (!releasePush(env, mode)) return { owed: false, why: 'not a push to a release branch', base: null };
  const me = (ask(FRESH_RUNS)?.workflow_runs || []).find((r) => String(r.id) === String(env.GITHUB_RUN_ID)) || ask(`/actions/runs/${env.GITHUB_RUN_ID}`);
  const at = Date.parse(me?.created_at);
  if (String(me?.id) !== String(env.GITHUB_RUN_ID) || me.head_sha !== env.GITHUB_SHA || !Number.isFinite(at)) throw new Error('GitHub answered another run for this one');
  const main = (ask('/actions/workflows/smoke.yml/runs?branch=main&event=push&per_page=50').workflow_runs || []).filter((r) => Date.parse(r.created_at) <= at)
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))[0]?.head_sha;
  if (!SHA.test(main || '')) throw new Error('GitHub lists no push to main from before this run');
  const then = pinnedIo(io, { at, main });
  let was = null;
  try { was = gitOut(io, ['rev-parse', 'refs/remotes/origin/main']); } catch { /* the checkout has none yet */ }
  try {
    const base = releaseBase(env, then, asOf(ask, at)).sha;
    const { first, settles } = firstPush(env, then, ask, base, at);
    const n = readNightly(asOf(ask, first), sweepJudged, (r) => sweepCovers({ base, sweepSha: r.head_sha, ...sweepGit(then) }));
    if (n) return { owed: false, base, why: `sweep ${n.id} on main saw its base ${base.slice(0, 9)}${sweepLeft(n)}` };
    const r = releaseSweep(env, then, asOf(ask, at), base, settles);
    if (r) return { owed: false, base, why: `release run ${r.id} (${r.branch}) was a full sweep and saw its base ${base.slice(0, 9)}` };
    return { owed: true, base, why: `no sweep had seen this release's base ${base.slice(0, 9)} when ${first < at ? 'it was first pushed, and no full sweep of it has gone green since' : 'it was pushed'}, so every job proves everything here` };
  } finally { if (was) io.ok(['update-ref', 'refs/remotes/origin/main', was]); }
}

/**
 * NIGHTLY ONLY's one block: { ok, why }. Red when the last sweep cannot be read, or its commit does not cover this push's base
 * (ci-history.mjs sweepCovers): the release would otherwise ship code no sweep has proved. Red too when the release loses a step
 * since that base, in however many pushes (STEPS MOVED). `o` injects the history, the base, git, smoke.yml, or the io and get all four are read through, for the selftest. Anything that is not a nightly-only release push passes, and says why.
 */
export function nightlyGate(env, o = {}) {
  const io = o.io || REAL; const get = o.get || io.reader(env);
  const mode = decideMode(env);
  if (mode.full) return { ok: true, why: `a full sweep needs no nightly (${mode.why})` };
  if (!nightlyOnly(env, mode) || mode.rehearsal || !shipsFrom(env)) {
    return { ok: true, why: `not a release or next push under HR_RELEASE_PROOFS=protected-only, nightly-only or plain-only (it is ${env.HR_RELEASE_PROOFS || 'unset'}, ref ${env.GITHUB_REF_NAME || '?'}): nothing to gate` };
  }
  const fix = 'to clear it: push this commit to a release branch, whose run is then the full sweep, or run the sweep on main (gh workflow run smoke.yml --ref main) and re-run this job';
  const night = nightlyOnly(env, mode) === 'protected';
  let own = null;
  if (!o.history && releasePush(env, mode)) {
    try { own = ownSweep(env, { io, get, mode }); } catch (e) { return { ok: false, why: `whether a sweep saw this release's base could not be read (${String(e.message).split('\n')[0]}): re-run this job` }; }
  }
  let n = null;
  try {
    const h = own ? { nightly: null } : o.history || { nightly: readNightly(get, night ? sweepJudged : undefined) };
    if (h.nightlyError) throw new Error(h.nightlyError);
    n = h.nightly;
  } catch (e) { return { ok: false, why: `the last nightly sweep could not be read (${String(e.message).split('\n')[0]}): re-run this job` }; }
  const seen = !!(n && n.sha);
  if (!seen && !night) return { ok: false, why: `no nightly sweep on record with its commit — ${fix}` };
  let base;
  try { base = own ? own.base : (o.base || ((e) => releaseBase(e, io, get)))(env).sha; } catch (e) { return { ok: false, why: `this push's base could not be found (${String(e.message).split('\n')[0]}) — ${fix}` }; }
  const git = o.git || sweepGit(io);
  let covered = false;
  try { covered = seen && sweepCovers({ base, sweepSha: n.sha, ...git }); } catch { covered = false; }
  const red = Object.entries(n?.jobs || {}).filter(([, c]) => c !== 'success').map(([j, c]) => `${j} (${c})`);
  /* a base another release's own sweep covers is as good as swept, and a release push has its answer from ownSweep */
  let other = own && `${own.owed ? 'this run is the sweep: ' : ''}${own.why}${own.owed ? '. The gate job is green only when every job is' : ''}`;
  if (!covered && night && !own && !o.history) {
    try {
      const r = releaseSweep(env, io, get, base);
      other = r && `release run ${r.id} on ${r.branch} was a full sweep and covers base ${base.slice(0, 9)}`;
    } catch (e) { return { ok: false, why: `whether a release run swept this base could not be read (${String(e.message).split('\n')[0]}): re-run this job` }; }
  }
  if (!covered && !other) return !seen ? { ok: false, why: `no nightly sweep on record with its commit — ${fix}` } : { ok: false, why: `the last nightly sweep (run ${n.id}, ${n.at}, commit ${n.sha.slice(0, 9)}) never saw this push's base ${base.slice(0, 9)}, so no sweep has proved the code it builds on — ${fix}` };
  let lost;
  try { lost = lostSteps(...(o.texts || (() => [workflowAt(io, base), workflowAt(io, 'HEAD')]))().map(workflowShape)); } catch (e) { return { ok: false, why: `smoke.yml could not be read step by step, so nothing says this release still runs every step (${String(e.message).split('\n')[0]})` }; }
  if (lost.length) return { ok: false, why: `since this release's base ${base.slice(0, 9)}: ${lostLine(lost)}` };
  if (other) return { ok: true, why: other };
  return { ok: true, why: `the last nightly sweep (run ${n.id}, commit ${n.sha.slice(0, 9)}) covers base ${base.slice(0, 9)}${night ? sweepLeft(n) : red.length ? `; the jobs it left red re-prove in full in their own jobs: ${red.join(', ')}` : ''}` };
}

/** The "Nightly gate" step's exit code: the gate above, and (whatever HR_RELEASE_PROOFS says) red when this push loses a step. */
export function nightlyStep(env, { o = {}, deps = {} } = {}) {
  const r = nightlyGate(env, o);
  const red = lostLine(planFor(env, deps).lost);
  console.log(`mutant-gate: ${r.ok ? 'nightly gate open' : 'BLOCKED'} — ${r.why}`);
  if (red) console.error(`mutant-gate: ${red}`);
  return r.ok && !red ? 0 : 1;
}

/** Every command behind the gate in smoke.yml's text: the proofs, and the plain runs that wait for the night. */
export const registeredGated = (text) => flatSteps(parseWorkflow(text)).flatMap((s) => s.run).filter(isGated);

/** Every proof command registered in smoke.yml, with its job. */
export function registeredProofs(text = readFileSync(WORKFLOW, 'utf8')) {
  const out = [];
  for (const s of flatSteps(parseWorkflow(text))) for (const cmd of s.run) if (PROOF_FLAG.test(unwrapGate(cmd))) out.push({ cmd, job: s.job, step: s.name });
  return out;
}

function explain(argv) {
  const at = (f) => (argv.includes(f) ? argv[argv.indexOf(f) + 1] : null);
  const files = at('--files');
  let changed; let base = null; let regions = null; let read; let tip = 'HEAD';
  if (files !== null) changed = files.split(',').map((s) => s.trim()).filter(Boolean);
  else if (at('--range')) {
    const [a, b] = at('--range').split('..');
    base = gitOut(REAL, ['rev-parse', a]);
    tip = gitOut(REAL, ['rev-parse', b || 'HEAD']);
    ({ files: changed, regions } = committedDiff(ROOT, `${base}..${tip}`));
    /* The tip's texts, not HEAD's: the regions describe base..tip. */
    read = (rel) => committedTexts(ROOT, base, rel, tip);
  } else {
    base = gitOut(REAL, ['merge-base', at('--base') || 'origin/main', 'HEAD']);
    ({ files: changed, regions } = committedDiff(ROOT, `${base}..HEAD`));
  }
  /* STEPS MOVED: each job's plan as a push measured from `base` (nothing to read it from with --files) */
  const texts = base ? { base: workflowAt(REAL, base), head: workflowAt(REAL, tip) } : null;
  const paths = base ? pathsBetween(REAL, base, tip) : [];
  const verdicts = new Map();
  const verdictOf = (job) => {
    if (!verdicts.has(job)) verdicts.set(job, texts ? pushVerdict({ files: paths, job, read: () => texts }) : { full: false, steps: [], moved: [] });
    return verdicts.get(job);
  };
  /* --nightly-only: the plan a release gets under HR_RELEASE_PROOFS=nightly-only (its guard side only) */
  if (argv.includes('--nightly-only')) changed = releaseScope(changed, 'guard-side').changed;
  /* a range's own tip registers its proofs: its jobs are the ones whose bases are judged */
  const proofs = registeredProofs(texts && tip !== 'HEAD' ? texts.head : undefined);
  const guards = [...new Set(proofs.map((p) => guardFileOf(p.cmd)))];
  const plan = { full: false, selected: Object.fromEntries(selectGuards(changed, { base, extraGuards: guards, regions, read })) };
  let n = 0;
  for (const p of proofs) {
    const v = verdictOf(p.job);
    const d = decide(p.cmd, v.full ? v : { ...plan, reprove: reproveOf(v.steps, v.moved) });
    if (d.run) n++;
    if (d.run || argv.includes('--all')) console.log(`${d.run ? 'RUN ' : 'skip'}  ${p.job.padEnd(20)} ${unwrapGate(p.cmd)}   (${d.why})`);
  }
  const sweep = [...verdicts.values()].find((v) => v.full);
  if (sweep) console.log(`\nthe FULL SWEEP of every job on a push measured from ${String(base).slice(0, 9)}: ${sweep.why}`);
  /* what it LOSES, from `base` (the release's, as a push measured from it) */
  let red = '';
  try { if (texts && texts.base !== texts.head) red = lostLine(lostSteps(workflowShape(texts.base), workflowShape(texts.head))); } catch { /* the delta above is the full sweep, and says why */ }
  if (red) console.log(red);
  console.log(`\n${changed.length} changed file(s) → ${n} of ${proofs.length} registered proof command(s) run.`);
  return 0;
}

// ── --rules-from, PROVED (tools/lib/rules-from.mjs) ───────────────────────
/* A fixture tree: the guard asked about (an old sidecar), another opted-in guard (its sidecar), one with none, and one whose MUTANTS
   names a constant as lost-answers' does (PK). The log is a GitHub log line, a local one, a CRLF one, an escape. */
const RF_GUARD = (rows, pre = '') => `// mutant-rule-functions: checks\n${pre}const MUTANTS = [\n${rows.map((r) => `  ${JSON.stringify(r)},`).join('\n')}\n];\n`;
const RF_TREE = {
  'tests/asked.mjs': RF_GUARD([['AR-1 one', 'src/a.js', 'x', 'y'], ['AR-2 two', 'src/a.js', 'x', 'z'], ['AR-3 three', 'src/a.js', 'x', 'w']]),
  'tests/asked.mutant-rules.json': '{\n  "AR-1 one": "AR-9"\n}\n',
  'tests/other.mjs': RF_GUARD([['OT-1 other', 'src/a.js', 'x', 'y']]),
  'tests/other.mutant-rules.json': '{\n  "OT-1 other": "OT-1"\n}\n',
  'tests/fresh.mjs': RF_GUARD([['FR-1 fresh', 'src/a.js', 'x', 'y']]),
  'tests/lost.mjs': `// mutant-rule-functions: checks\nconst PK = 'src/a.js';\nconst MUTANTS = [\n  ['PK-1 a constant', PK, 'x', 'y'],\n];\n`,
  'src/a.js': 'x\n',
  'run.log': 'in-page-7\tUNKNOWN STEP\t2026-12-04T10:00:00.0000000Z   ✓ AR-1 one — caught (AR-1)\n  ✓ AR-2 two — caught (AR-2 [844x390])\n'
    + '  ✓ AR-3 three — caught (AR-3)\r\n  ✓ OT-1 other — caught (OT-7)\n  ✓ FR-1 fresh — caught (FR-1)\n  ✓ PK-1 a constant — caught (PK-1)\n  ✗ AR-4 four — ESCAPED\n',
  'other.log': '  ✓ OT-1 other — caught (OT-7)\n',
};
const RF_WANT = '{\n  "AR-1 one": "AR-1",\n  "AR-2 two": "AR-2",\n  "AR-3 three": "AR-3"\n}\n';
/* Each takes one rule out of tools/lib/rules-from.mjs; its label opens with the arm that must go red for it. */
const RULES_FROM_MUTANTS = [
  ['RF-2 another guard\'s sidecar is written beside the asked one', 'tools/lib/rules-from.mjs', 'writeFileSync(join(root, out), body);',
    "writeFileSync(join(root, out), body); writeFileSync(join(root, out.replace(/[^/]+$/, 'other.mutant-rules.json')), body);"],
  ['RF-3 a MUTANTS that does not read as data throws', 'tools/lib/rules-from.mjs', '} catch (e) {\n    log(`  ✗ ${guard}\'s MUTANTS', '} catch (e) {\n    throw e; log(`  ✗ ${guard}\'s MUTANTS'],
  ['RF-4 a log that caught none blanks the sidecar', 'tools/lib/rules-from.mjs', 'if (!rows.length) {', 'if (false) {'],
  ['RF-1 the rule id keeps its viewport', 'tools/lib/rules-from.mjs', "caught.set(m[1], m[2].split(' ')[0]);", 'caught.set(m[1], m[2]);'],
];
/* The tool before 2026-12-04, as it ran: every opted-in guard of the tree, from whatever log (the incident, kept as a mutant). */
function rulesFromBefore([logPath], { root, log }) {
  const caught = new Map();
  for (const l of readFileSync(logPath, 'utf8').split('\n')) { const m = /✓ (.*) — caught \(([^)]+)\)\s*$/.exec(l); if (m) caught.set(m[1], m[2].split(' ')[0]); }
  for (const [guard] of guardSources(root)) {
    const raw = readFileSync(join(root, guard), 'utf8');
    const split = /^\/\/ mutant-rule-functions:/m.test(raw) && splitMutants(raw);
    if (!split) continue;
    const names = parseMutants(split.block).map((m) => m[0]);
    const rows = names.filter((n) => caught.has(n)).sort().map((n) => `  ${JSON.stringify(n)}: ${JSON.stringify(caught.get(n))}`);
    writeFileSync(join(root, guard.replace(/\.mjs$/, '.mutant-rules.json')), `{\n${rows.join(',\n')}\n}\n`);
    log(`  ${guard}: ${rows.length} of ${names.length} mutants on record`);
  }
  return 0;
}

/** The arms against one implementation: [id, label, ok, why]. A fresh tree per arm; a throw is red (the tool must complete). */
function rulesFromArms(impl, dir) {
  let n = 0;
  const tree = () => {
    const root = join(dir, `t${++n}`);
    for (const [f, t] of Object.entries(RF_TREE)) { mkdirSync(dirname(join(root, f)), { recursive: true }); writeFileSync(join(root, f), t); }
    return root;
  };
  const files = (root, rel = '') => {
    const out = new Map();
    for (const e of readdirSync(join(root, rel), { withFileTypes: true })) {
      const p = rel ? `${rel}/${e.name}` : e.name;
      if (e.isDirectory()) for (const [k, v] of files(root, p)) out.set(k, v); else out.set(p, readFileSync(join(root, p), 'utf8'));
    }
    return out;
  };
  /* what one call did: its code (or what it threw) and every file it added, removed or changed */
  const call = (args) => {
    const root = tree(); const was = files(root);
    let code = null; let threw = null;
    try { code = impl(args(root), { root, log: () => {} }); } catch (e) { threw = String(e.message).split('\n')[0]; }
    const now = files(root);
    const moved = [...new Set([...was.keys(), ...now.keys()])].filter((k) => was.get(k) !== now.get(k)).sort();
    return { code, threw, moved, now };
  };
  const said = (r) => `${r.threw ? `threw: ${r.threw}` : `exit ${r.code}`}, moved ${r.moved.join(', ') || 'nothing'}`;
  const asked = call((root) => [join(root, 'run.log'), 'tests/asked.mjs']);
  const lost = call((root) => [join(root, 'run.log'), 'tests/lost.mjs']);
  const none = call((root) => [join(root, 'other.log'), 'tests/asked.mjs']);
  return [
    ['RF-1', 'it completes: exit 0, the asked guard\'s rows read from every caught line (a GitHub log, CRLF, a viewport), the id alone',
      !asked.threw && asked.code === 0 && asked.now.get('tests/asked.mutant-rules.json') === RF_WANT, said(asked)],
    ['RF-2', 'it touches no other file: only tests/asked.mutant-rules.json moves, though the log caught the other guards\' mutants too',
      asked.moved.join() === 'tests/asked.mutant-rules.json', said(asked)],
    ['RF-3', 'a guard whose MUTANTS names a constant (lost-answers\' PK) is refused, exit 2, before any write',
      !lost.threw && lost.code === 2 && !lost.moved.length, said(lost)],
    ['RF-4', 'a log that caught none of the guard\'s mutants leaves its sidecar alone, exit 1',
      !none.threw && none.code === 1 && !none.moved.length, said(none)],
  ];
}

/** The arms on the real tool, then each mutant red on the arm it names. Returns the failure count. */
async function rulesFromSelftest() {
  const { rulesFrom } = await import('./lib/rules-from.mjs');
  const dir = mkdtempSync(join(tmpdir(), 'hr-rules-from-'));
  let bad = 0;
  try {
    for (const [id, label, ok, why] of rulesFromArms(rulesFrom, join(dir, 'real'))) {
      if (!ok) bad++;
      console.log(`  ${ok ? 'ok      ' : 'FAILED  '} rules-from ${id}: ${label}${ok ? '' : ` (${why})`}`);
    }
    const scope = pathToFileURL(join(ROOT, 'tools', 'lib', 'mutant-scope.mjs')).href;
    const mutants = [['RF-1 RF-2', 'the tool before 2026-12-04 (every opted-in guard of the tree)', async () => rulesFromBefore]];
    for (const [i, [label, file, from, to]] of RULES_FROM_MUTANTS.entries()) {
      mutants.push([label.split(' ')[0], label.slice(label.indexOf(' ') + 1), async () => {
        const text = readFileSync(join(ROOT, file), 'utf8').replace(/\r\n/g, '\n');
        const at = text.split(from).length - 1;
        if (at !== 1) throw new Error(`its anchor stands ${at} time(s) in ${file}`);
        const copy = join(dir, `rules-from-m${i}.mjs`);
        writeFileSync(copy, text.replace(from, () => to).replace("from './mutant-scope.mjs'", () => `from ${JSON.stringify(scope)}`));
        return (await import(pathToFileURL(copy).href)).rulesFrom;
      }]);
    }
    for (const [i, [id, label, load]] of mutants.entries()) {
      let red = false; let why = null;
      try {
        /* red on EVERY arm it names */
        const arms = rulesFromArms(await load(), join(dir, `m${i}`)).filter(([x]) => id.split(' ').includes(x));
        if (arms.length !== id.split(' ').length) throw new Error(`no arm is named ${id}`);
        red = arms.every(([, , ok]) => !ok); why = arms.map(([x, , , w]) => `${x} ${w}`).join('; ');
      } catch (e) { why = `HARNESS: ${String(e.message).split('\n')[0]}`; }
      if (!red) bad++;
      console.log(`  ${red ? 'CAUGHT  ' : 'MISSED  '} rules-from mutant: ${label} (${id}${red ? `: ${why}` : why ? `: ${why}` : ' held'})`);
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
  return bad;
}

// ── --selftest ────────────────────────────────────────────────────────────

/* The properties, against an implementation; the real one must pass them all and
   every planted mutant must fail at least one. */
function properties(impl, proofs) {
  const fails = [];
  const expect = (c, m) => { if (!c) fails.push(m); };
  const find = (guard, flag) => {
    const p = proofs.find((x) => guardFileOf(x.cmd) === guard && unwrapGate(x.cmd).includes(flag));
    if (!p) throw Object.assign(new Error(`smoke.yml registers no "${guard} ${flag}" — the selftest's fixture moved`), { harness: true });
    return p.cmd;
  };
  const planOf = (changed) => ({ full: false, selected: Object.fromEntries(impl.selectGuards(changed, { extraGuards: proofs.map((p) => guardFileOf(p.cmd)) })) });
  const runs = (plan, cmd) => impl.decide(cmd, plan).run;

  /* 1. live-engine.js re-proves the two hunt guards that load it, and nothing unrelated. */
  const live = planOf(['src/hunt-view/live-engine.js']);
  expect(runs(live, find('tests/hunt-live.mjs', '--mutate')), 'a diff touching src/hunt-view/live-engine.js runs hunt-live --mutate');
  expect(runs(live, find('tests/hunt-scene-live.mjs', '--mutate')), 'a diff touching src/hunt-view/live-engine.js runs hunt-scene-live --mutate');
  expect(!runs(live, find('tests/chat-social.mjs', '--mutate')), 'a diff touching src/hunt-view/live-engine.js skips chat-social --mutate');
  /* 2. An empty diff runs no proof at all, and every plain run still runs. */
  const none = planOf([]);
  const ran = proofs.filter((p) => runs(none, p.cmd));
  expect(ran.length === 0, `a diff touching nothing runs no proof (ran ${ran.length}: ${ran.slice(0, 2).map((p) => unwrapGate(p.cmd)).join(' | ')})`);
  expect(runs(none, 'node tests/hunt-live.mjs'), 'a plain run always runs, even on an empty diff');
  expect(runs(none, `${GATE_PREFIX}node tests/hunt-live.mjs`), 'a plain run wrapped in the gate still runs');
  /* 3. A guard's own file re-proves it; a shared helper re-proves its importers. */
  const own = planOf(['tests/chat-social.mjs']);
  expect(runs(own, find('tests/chat-social.mjs', '--mutate')) && !runs(own, find('tests/hunt-live.mjs', '--mutate')),
    'a diff touching tests/chat-social.mjs runs its --mutate and not hunt-live\'s');
  const helper = planOf(['tests/_chrome.mjs']);
  expect(runs(helper, find('tests/client-boot.mjs', '--mutate')), 'a diff touching tests/_chrome.mjs runs client-boot --mutate (it imports the helper)');
  /* 4. The modes: the nightly and a manual run are the full sweep; a push or PR is gated; local runs prove everything. */
  const gh = (ev) => impl.decideMode({ GITHUB_ACTIONS: 'true', GITHUB_EVENT_NAME: ev });
  expect(gh('schedule').full && gh('workflow_dispatch').full, 'schedule and workflow_dispatch are the full sweep');
  expect(!gh('push').full && !gh('pull_request').full, 'push and pull_request are gated');
  const byHand = (ref, range = '') => impl.decideMode({ GITHUB_ACTIONS: 'true', GITHUB_EVENT_NAME: 'workflow_dispatch', GITHUB_REF_NAME: ref, HR_MUTANT_GATE_RANGE: range });
  expect(!byHand('release/v0.2.101').full && !byHand('next').full, 'a release or next started by hand, no range, is gated like its push');
  expect(byHand('main').full && byHand('lane/x').full, 'a dispatch on main or a lane with no range is the full sweep');
  expect(byHand('release/v0.2.101', 'full').full && byHand('main', 'full').full, 'rehearse_range=full asks for the full sweep anywhere');
  expect(impl.decideMode({}).full, 'outside GitHub Actions everything runs');
  const full = gh('schedule');
  expect(proofs.every((p) => impl.decide(p.cmd, gh('workflow_dispatch')).run && impl.decide(p.cmd, full).run === !restsAtNight(p.cmd)), 'the full sweep runs every registered proof, the nightly all but the old interface\'s look (night-proofs.mjs OLD_LOOK)');
  return fails;
}

/* THE LINE VIEW, END TO END (2026-10-26). The real play.html in a scratch repository, and four
   commits on it: every `?v=` bumped (BUMP); the bump plus one new modulepreload line (PRELOAD —
   what a release that adds a module looks like); one line a guard anchors on edited, its anchor
   kept (EDIT); that line deleted (DELETE). The guard G is DERIVED, never named: a registered
   proof the whole-file view runs on PRELOAD and the line view skips. Returns the failure count. */
async function lineViewSelftest() {
  const { stampPage } = await import('./lib/version-stamp.mjs');
  const HUB = 'play.html';
  /* Stamped as a release page was, by the build's own stamp (tools/lib/version-stamp.mjs): since the flag day the source carries
     no `?v=`, so BUMP bumped nothing and its mutant could not be caught (red on set/v0.2.144). The gate still reads both states. */
  const text = stampPage(readFileSync(join(ROOT, HUB), 'utf8').replace(/\r\n/g, '\n'), '1.0.0');
  const PRE = '<link rel="modulepreload" href="';
  const lines = text.split('\n');
  const at = lines.findIndex((l) => l.startsWith(PRE));
  if (at < 0) { console.log(`  FAILED   line view: ${HUB} has no "${PRE}" line — the fixture moved`); return 1; }
  const bump = (t) => t.replace(/\?v=[0-9A-Za-z._-]+/g, '?v=9.9.9');
  const dir = mkdtempSync(join(tmpdir(), 'hr-gate-lines-'));
  const g = (...a) => {
    const r = spawnSync('git', a, { cwd: dir, encoding: 'utf8', maxBuffer: 1e8 });
    if (r.status !== 0) throw Object.assign(new Error(`git ${a.join(' ')}: ${r.stderr}`), { harness: true });
    return r.stdout.trim();
  };
  let bad = 0;
  try {
    g('init', '-q', '-b', 'main'); g('config', 'user.email', 'selftest@example.test'); g('config', 'user.name', 'selftest');
    g('config', 'commit.gpgsign', 'false'); g('config', 'core.autocrlf', 'false');
    const commit = (t, from) => {
      if (from) g('checkout', '-q', from);
      writeFileSync(join(dir, HUB), t); g('add', '-A'); g('commit', '-qm', 'x', '--allow-empty'); return g('rev-parse', 'HEAD');
    };
    const base = commit(text);
    const ins = [...lines]; ins.splice(at + 1, 0, `${PRE}src/zz-gate-probe.js?v=9.9.9">`);
    const preload = commit(bump(ins.join('\n')), base);
    const sources = guardSources(ROOT);
    const extraGuards = registeredProofs().map((p) => guardFileOf(p.cmd));
    const real = {
      diff: (b, tip) => committedDiff(dir, `${b}..${tip}`),
      read: (b, tip) => (rel) => committedTexts(dir, b, rel, tip),
    };
    const memo = new Map();
    const select = (key, d, read) => {
      if (!memo.has(key)) memo.set(key, new Set(selectGuards(d.files, { base: null, sources, extraGuards, regions: d.regions, read }).keys()));
      return memo.get(key);
    };
    /* The whole-file view of PRELOAD (no regions) — what the gate did before this lane. */
    const whole = new Set(selectGuards([HUB], { base: null, sources, extraGuards }).keys());
    const preD = real.diff(base, preload);
    const preLine = select('real:preload', preD, real.read(base, preload));
    const skipped = [...whole].filter((x) => !preLine.has(x)).sort();
    const G = skipped.map((x) => ({ guard: x, at: anchorLinesIn(ROOT, x, text) })).find((x) => x.at.length);
    if (!G) { console.log('  FAILED   line view: no guard the whole-file view runs on PRELOAD is skipped by the line view'); return 1; }
    const L = G.at[0];
    const edited = [...lines]; edited[L - 1] += ' <!-- gate probe -->';
    const edit = commit(edited.join('\n'), base);
    const dropped = lines.filter((_, i) => i !== L - 1);
    const del = commit(dropped.join('\n'), base);
    const bumped = commit(bump(text), base);
    const onInserted = [...whole].filter((x) => anchorLinesIn(ROOT, x, bump(ins.join('\n'))).includes(at + 2));

    /* The properties, against an implementation { diff, read } (the line map and the texts). */
    const props = (impl, tag) => {
      const out = [];
      const d0 = impl.diff(base, bumped);
      out.push([!d0.files.includes(HUB), `BUMP: a diff that only bumps every \`?v=\` in ${HUB} changes no file (files: ${d0.files.join(', ') || 'none'})`]);
      if (!out[0][0]) return out;
      const pl = tag === 'real' ? preLine : select(`${tag}:preload`, impl.diff(base, preload), impl.read(base, preload));
      out.push([[...whole].some((x) => !pl.has(x)) && onInserted.every((x) => pl.has(x)),
        `PRELOAD: ${HUB} gains one modulepreload line — the ${onInserted.length} guard(s) anchored on that line run (${onInserted.slice(0, 2).join(', ')}), `
        + `${G.guard} (anchored on line ${L}) does not`]);
      if (!out[1][0]) return out;
      out.push([select(`${tag}:edit`, impl.diff(base, edit), impl.read(base, edit)).has(G.guard), `EDIT: line ${L}, which ${G.guard} anchors on, edited (its anchor kept) — ${G.guard} runs`]);
      if (!out[2][0]) return out;
      out.push([select(`${tag}:del`, impl.diff(base, del), impl.read(base, del)).has(G.guard), `DELETE: line ${L} removed — ${G.guard} runs`]);
      return out;
    };
    for (const [ok, label] of props(real, 'real')) { if (!ok) bad++; console.log(`  ${ok ? 'ok      ' : 'FAILED  '} line view: ${label}`); }
    const strip = (d, side) => ({ ...d, regions: new Map([...d.regions].map(([k, v]) => [k, { ...v, [side]: [] }])) });
    const mutants = [
      ['the line view is off (a hub is judged whole-file)', { ...real, diff: (b, t) => ({ ...real.diff(b, t), regions: null }) }],
      ['a `?v=` bump is a changed line', { ...real, diff: (b, t) => {
        const regions = changedLines(g('diff', '-U0', '--no-color', '--no-ext-diff', '--no-renames', `${b}..${t}`).replace(/\?v=/g, '?w='));
        return { files: [...regions].filter(([, r]) => r.whole || r.base.length || r.head.length).map(([p]) => p), regions };
      } }],
      ['the changed lines are never consulted (only anchor counts)', { ...real, diff: (b, t) => strip(strip(real.diff(b, t), 'head'), 'base') }],
      ['the base side is never read', { diff: (b, t) => strip(real.diff(b, t), 'base'),
        read: (b, t) => (rel) => { const x = real.read(b, t)(rel); return { head: x.head, base: x.head }; } }],
    ];
    for (const [label, impl] of mutants) {
      const caught = props(impl, label).some(([ok]) => !ok);
      if (!caught) bad++;
      console.log(`  ${caught ? 'CAUGHT  ' : 'MISSED  '} line-view mutant: ${label}`);
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
  return bad;
}

async function selftest() {
  const proofs = registeredProofs();
  /* Memoised: the anchor catalogue costs seconds, and every mutant re-asks the same diffs. */
  const memo = new Map();
  const memoSelect = (ch, o) => {
    const k = JSON.stringify(ch);
    if (!memo.has(k)) memo.set(k, selectGuards(ch, o));
    return memo.get(k);
  };
  const real = { decideMode, decide, selectGuards: memoSelect };
  const base = properties(real, proofs);
  if (base.length) {
    console.log('mutant-gate --selftest: the REAL gate fails its own properties:');
    for (const f of base) console.log(`  FAIL  ${f}`);
    return 1;
  }
  console.log(`mutant-gate --selftest — the real gate holds every property over ${proofs.length} registered proof command(s)\n`);
  const mutants = [
    ['the map goes blind (nothing is ever touched)', { ...real, selectGuards: () => new Map() }],
    ['the gate runs every proof whatever the diff', { ...real, decide: () => ({ run: true, why: 'mutant' }) }],
    ['the nightly is gated like a push', { ...real, decideMode: (env) => ({ ...decideMode(env), full: env.GITHUB_ACTIONS !== 'true' }) }],
    ['a release started by hand is the full sweep again (v0.2.101-103, 77 min each)',
      { ...real, decideMode: (env) => (env.GITHUB_EVENT_NAME === 'workflow_dispatch' && !env.HR_MUTANT_GATE_RANGE ? { full: true, why: 'mutant' } : decideMode(env)) }],
    ['every dispatch is gated, main too', { ...real, decideMode: (env) => (env.GITHUB_EVENT_NAME === 'workflow_dispatch' && env.HR_MUTANT_GATE_RANGE !== 'full'
      ? { full: false, event: 'workflow_dispatch', asPush: true } : decideMode(env)) }],
    ['rehearse_range=full is read as a range', { ...real, decideMode: (env) => decideMode(env.HR_MUTANT_GATE_RANGE === 'full' ? { ...env, HR_MUTANT_GATE_RANGE: 'x..y' } : env) }],
    ['a plain run is gated like a proof', { ...real, decide: (cmd, plan, g) => (PROOF_FLAG.test(unwrapGate(cmd)) || plan.full
      ? decide(cmd, plan, g) : { run: !!plan.selected[guardFileOf(cmd)], why: 'mutant' }) }],
    ['a change under tests/ is ignored (a guard\'s own edit never re-proves it)',
      { ...real, selectGuards: (ch, o) => real.selectGuards(ch.filter((f) => !f.startsWith('tests/')), o) }],
  ];
  let bad = 0;
  for (const [label, impl] of mutants) {
    const f = properties(impl, proofs);
    if (f.length) console.log(`  CAUGHT   ${label}\n           ${f[0]}`);
    else { bad++; console.log(`  MISSED   ${label} — every property still held`); }
  }

  /* hunt-screen's mutant scope (tools/lib/mutant-scope.mjs): an edit to character-session.js runs
     exactly the mutants that patch it; an edited entry runs that entry; any other edit to the
     guard or a tests/ helper it loads runs all; no scope runs all. */
  {
    const HS = 'tests/hunt-screen.mjs';
    const head = readFileSync(join(ROOT, HS), 'utf8').replace(/\r\n/g, '\n');
    const list = parseMutants(splitMutants(head).block);
    const sources = guardSources(ROOT);
    const SESSION = 'src/session/character-session.js';
    const want = list.filter((m) => m[1] === SESSION).map((m) => m[0]);
    const victim = list.find((m) => m[1] !== SESSION);
    /* the name as the source spells it (single-quoted entries escape their apostrophes: "Configure\'s heads ..." led the list on 12-07 and
       the JSON spelling matched nothing, so the "edit" was no edit) */
    const spelt = JSON.stringify(victim[0]).slice(1, -1).replace(/'/g, "\\'");
    if (!head.includes(spelt)) throw new Error(`mutant-gate selftest: the victim ${JSON.stringify(victim[0])} is not found as the source spells it`);
    const edited = head.replace(spelt, `${victim[0].replace(/'/g, "\\'")} (old)`);
    const harnessEdit = head.replace('function scripted() {', 'function scripted() {\n  const older = 1;');
    const runnerEdit = head.replace('async function main() {', 'async function main() {\n  const older = 1;');
    const commentEdit = head.replace('async function main() {', '// an older comment\nasync function main() {');
    const run = (fn, changed, baseSource) => fn({ guard: HS, root: ROOT, changed, base: null, headSource: head, baseSource, sources });
    const same = (s, names) => !s.all && s.keep.size === names.length && names.every((n) => s.keep.has(n));
    /* what a runner edit ran besides its canaries: a mutant renamed or added with no row in the sidecar (v0.2.111) */
    const beyond = (s) => (s.all || !s.why ? [] : [...s.why].filter(([, w]) => !/^a canary/.test(w)).map(([n, w]) => `"${n}" (${w})`));
    const runnerSays = (s) => (beyond(s).length ? ` — it also ran ${beyond(s).join(', ')}: give it its row in ${HS.replace(/\.mjs$/, '.mutant-rules.json')}` : '');
    const scopeChecks = (fn) => [
      [want.length > 0 && same(run(fn, [SESSION]), want), `an edit to ${SESSION} runs only its ${want.length} mutant(s) of ${list.length}`],
      [same(run(fn, [HS], edited), [victim[0]]), 'an edited (renamed) mutant entry runs that mutant alone'],
      [run(fn, [HS], harnessEdit).all, 'an edit to a hunt-screen helper runs every mutant'],
      ((s) => [!s.all && s.keep.size === 3, `an edit to the loop that plants and judges runs the three canaries${runnerSays(s)}`])(run(fn, [HS], runnerEdit)),
      [run(fn, ['tests/_client-harness.mjs']).all, 'an edit to tests/_client-harness.mjs (the harness it imports) runs every mutant'],
      [run(fn, null).all, 'no scope (nightly, manual, local) runs every mutant'],
      [same(run(fn, ['src/shell/chat.js']), []), 'an edit no mutant patches runs none'],
      [same(run(fn, [HS], commentEdit), []), 'a comment outside MUTANTS moves no mutant'],
    ];
    for (const [ok, label] of scopeChecks(scopeMutants)) { if (!ok) bad++; console.log(`  ${ok ? 'ok      ' : 'FAILED  '} scope: ${label}`); }
    const scopeMutantsOf = [
      ['every mutant runs whatever the diff', () => ({ all: true, why: 'mutant' })],
      ['the patched file is never read', (o) => scopeMutants({ ...o, changed: o.changed && o.changed.filter((f) => f.startsWith('tests/')) })],
      ['an edited entry is not compared with the base', (o) => scopeMutants({ ...o, baseSource: o.headSource })],
      ['the harness is ignored', (o) => { const s = scopeMutants(o); return s.all && o.changed ? { all: false, keep: new Set(), why: new Map() } : s; }],
    ];
    for (const [label, fn] of scopeMutantsOf) {
      const missed = scopeChecks(fn).every(([ok]) => ok);
      if (missed) bad++;
      console.log(`  ${missed ? 'MISSED  ' : 'CAUGHT  '} scope mutant: ${label}`);
    }

    /* THE RULE EDIT, on the real guard: the edited rule's mutants run, a mutant with no rule on
       record runs, three canaries run, and everything it cannot classify runs all of them. */
    const lines = head.split('\n');
    const start = lines.findIndex((l) => l.trim() === '/* mutant-rules-start */');
    const ruleLine = lines.find((l, i) => i > start && /fails\.push\('HS-13 /.test(l) && (l.match(/\bHS-\d+/g) || []).length === 1);
    const helperLine = lines.slice(0, start).reverse().find((l) => /^ {2,}const \w+ = /.test(l));
    const recorded = Object.fromEntries(list.slice(1).map((m, i) => [m[0], i % 2 ? 'HS-13' : 'HS-999']));
    const edited13 = head.replace(ruleLine, `${ruleLine} `);
    const helperEdit = head.replace(helperLine, `${helperLine} `);
    const statementEdit = `${head}\nglobalThis.older = 1;\n`;
    const noHeader = head.replace(/^\/\/ mutant-rule-functions:.*\n/m, '');
    const ruleRun = (fn, o) => fn({ guard: HS, root: ROOT, changed: [HS], base: null, sources, rules: recorded, ...o });
    const ruleChecks = (fn) => {
      const s = ruleRun(fn, { headSource: head, baseSource: edited13 });
      const wanted = list.filter((m, i) => i > 0 && (i - 1) % 2).map((m) => m[0]);
      const others = s.all ? list.length : list.filter((m, i) => i > 0 && !((i - 1) % 2) && s.keep.has(m[0])).length;
      /* THE CANARY ARM NEEDS ITS OWN FIXTURE (2026-11-10, main run 42815689973 and release run 42802974372 red here).
         The three canaries are a hash of the guard's own text over ALL names, so with half the list recorded on the
         edited rule they all fall inside that half about one text in eight, `others` reads 0 and this arm fails on a
         gate that is right: v0.2.114's three new mutants re-rolled the hash onto that case. Here ONE mutant is on the
         edited rule, so at most two of the three canaries can be it or the unrecorded one: at least one stands outside. */
      const lone = Object.fromEntries(list.slice(1).map((m, i) => [m[0], i ? 'HS-999' : 'HS-13']));
      const c = ruleRun(fn, { headSource: head, baseSource: edited13, rules: lone });
      const outside = c.all ? 0 : list.slice(2).filter((m) => c.keep.has(m[0])).length;
      return [
        [!s.all && wanted.every((n) => s.keep.has(n)), 'a rule edit runs every mutant that rule catches'],
        [!s.all && s.keep.has(list[0][0]), 'a rule edit runs a mutant with no rule on record'],
        [!s.all && others <= 3, 'a rule edit leaves other rules\' mutants to the nightly, bar the canaries'],
        [!c.all && outside >= 1 && outside <= 3, 'a rule edit runs canaries from outside the rule'],
        [ruleRun(fn, { headSource: head, baseSource: helperEdit }).all, 'a helper above mutant-rules-start runs every mutant'],
        [ruleRun(fn, { headSource: statementEdit, baseSource: head }).all, 'a new top-level statement runs every mutant'],
        [ruleRun(fn, { headSource: noHeader, baseSource: noHeader.replace(ruleLine, `${ruleLine} `) }).all, 'a guard with no opt-in header runs every mutant'],
      ];
    };
    for (const [ok, label] of ruleChecks(scopeMutants)) { if (!ok) bad++; console.log(`  ${ok ? 'ok      ' : 'FAILED  '} rule edit: ${label}`); }
    const dropWhy = (rx) => (o) => {
      const s = scopeMutants(o);
      return s.all ? s : { all: false, keep: new Set([...s.keep].filter((n) => !rx.test(s.why.get(n)))), why: s.why };
    };
    for (const [label, fn] of [
      ['the edited rule\'s mutants do not run', dropWhy(/^its rule /)],
      ['a mutant with no rule on record does not run', dropWhy(/^no rule on record/)],
      ['the canaries do not run', dropWhy(/^a canary/)],
      ['a rule edit runs every mutant', (o) => { const s = scopeMutants(o); return s.keep && s.keep.size ? { all: true, why: 'mutant' } : s; }],
      ['nothing is ever unclassifiable', (o) => { const s = scopeMutants(o); return s.all ? { all: false, keep: new Set(list.map((m) => m[0]).slice(0, 2)), why: new Map() } : s; }],
    ]) {
      const missed = ruleChecks(fn).every(([ok]) => ok);
      if (missed) bad++;
      console.log(`  ${missed ? 'MISSED  ' : 'CAUGHT  '} rule edit mutant: ${label}`);
    }
    /* The classifier alone, on the smallest text that shows each answer. */
    const G = '// mutant-rule-functions: rules\n';
    const text = (rule, helper = 'const h = 1;') => `${G}function rules() {\n  ${helper}\n  /* mutant-rules-start */\n  if (a) fails.push('AW-1 one');\n  ${rule}\n  if (b) fails.push('AW-2 two');\n}\nfunction other() {\n  return 1;\n}\n`;
    const classifyChecks = (fn) => {
      const near = fn(text('const x = 1;'), text('const x = 2;'));
      const own = fn(`${text('')}`, `${text("if (c) fails.push('AW-3 three');")}`);
      return [
        [near.ok && near.rules.has('AW-1') && near.rules.has('AW-2'), 'a changed line with no id belongs to the named rules beside it'],
        [own.ok && own.rules.has('AW-3') && !own.rules.has('AW-1'), 'a changed line with an id belongs to that rule'],
        [!fn(text('', 'const h = 1;'), text('', 'const h = 2;')).ok, 'a helper above the start line is the harness'],
        [!fn(`${G}function rules() {\n  const x = 1;\n}\n`, `${G}function rules() {\n  const x = 2;\n}\n`).ok, 'a changed line with no rule id anywhere near is unclassifiable'],
        [!fn(text(''), text('').replace('return 1;', 'return 2;')).ok, 'a function the header does not list is the harness'],
        [!fn(text(''), text('').replace(/function other[\s\S]*$/, '')).ok, 'a removed function is the harness'],
        [(fn(`// mutant-runner-functions: other\n${text('')}`, `// mutant-runner-functions: other\n${text('').replace('return 1;', 'return 2;')}`).rules || { size: 1 }).size === 0, 'a runner function the header lists changes no rule'],
        [(fn(text(''), text('').replace('function other', '// a comment\nfunction other')).rules || { size: 1 }).size === 0, 'a comment names no rule and moves nothing'],
      ];
    };
    for (const [ok, label] of classifyChecks(classifyRuleEdit)) { if (!ok) bad++; console.log(`  ${ok ? 'ok      ' : 'FAILED  '} classify: ${label}`); }
    for (const [label, fn] of [
      ['every edit is a rule edit', (a, b) => { const r = classifyRuleEdit(a, b); return r.ok ? r : { ok: true, rules: new Set(['AW-1']) }; }],
      ['no edit is a rule edit', () => ({ ok: false, why: 'mutant' })],
      ['the neighbours of a changed line are not read', (a, b) => { const r = classifyRuleEdit(a, b); return r.ok ? { ok: true, rules: new Set([...r.rules].filter((x) => x !== 'AW-2')) } : r; }],
    ]) {
      const missed = classifyChecks(fn).every(([ok]) => ok);
      if (missed) bad++;
      console.log(`  ${missed ? 'MISSED  ' : 'CAUGHT  '} classify mutant: ${label}`);
    }

    /* A server guard is never narrowed when its server or combat file moved; a client guard is. */
    const headOf = (g) => readFileSync(join(ROOT, g), 'utf8').replace(/\r\n/g, '\n');
    const strictRun = (fn, guard, changed) => fn({ guard, root: ROOT, changed, base: null, headSource: headOf(guard), sources });
    const SG = 'tests/hunt-scene-live.mjs'; const CG = 'tests/hunts-iron.mjs';
    const strictChecks = (fn) => [
      [strictRun(fn, SG, ['src/data/items.js']).all, 'hunt-scene-live (mutants in src/core) runs every mutant when combat\'s data moves'],
      [strictRun(fn, SG, ['src/core/combat-sim.js']).all, 'hunt-scene-live runs every mutant when the combat engine moves'],
      [!strictRun(fn, CG, ['src/data/items.js']).all, 'hunts-iron (client mutants only) stays scoped'],
    ];
    for (const [ok, label] of strictChecks(scopeMutants)) { if (!ok) bad++; console.log(`  ${ok ? 'ok      ' : 'FAILED  '} server guard: ${label}`); }
    for (const [label, fn] of [
      ['a server guard is narrowed like any other', (o) => scopeMutants({ ...o, strict: () => false })],
      ['every guard counts as a server guard', (o) => (scopeMutants({ ...o, strict: () => false }).all ? scopeMutants(o) : { all: true, why: 'mutant' })],
    ]) {
      const missed = strictChecks(fn).every(([ok]) => ok);
      if (missed) bad++;
      console.log(`  ${missed ? 'MISSED  ' : 'CAUGHT  '} server guard mutant: ${label}`);
    }
  }

  /* THE HISTORY: a job the last sweep did not prove runs in full, an unreadable or old sweep
     makes every job full, and only main may skip what a release run proved of this commit. */
  {
    const now = Date.parse('2026-11-02T12:00:00Z');
    const green = { at: '2026-11-02T01:00:00Z', id: 1, jobs: { perf: 'success', edge: 'success' } };
    const redIn = { at: '2026-11-02T01:00:00Z', id: 2, jobs: { perf: 'failure', edge: 'success' } };
    const ask = (fn, h, o = {}) => fn({ nightly: null, nightlyError: null, proved: null, ...h }, { job: 'perf', event: 'push', ref: 'release/v0.0.1', now, ...o });
    const proved = { id: 9, branch: 'release/v0.0.1' };
    /* A sweep 54 h ago that proved perf: pushes ran perf in full from 11-02 06:00, its 48 h later. */
    const old = { at: '2026-10-31T06:00:00Z', id: 3, jobs: { perf: 'success' } };
    const since = (id) => ({ id, sha: 'a', branch: 'release/v0.0.1', at: '2026-11-02T07:00:00Z' });
    const histChecks = (fn) => [
      [!ask(fn, { nightly: green }).full && !ask(fn, { nightly: green }).proved, 'a green sweep leaves the push to its diff'],
      [ask(fn, { nightly: redIn }).full === true, 'a job the sweep left red runs every proof'],
      [!ask(fn, { nightly: redIn }, { job: 'edge' }).full, 'a job the sweep proved green stays scoped'],
      [ask(fn, { nightly: green }, { job: 'client-guards-2' }).full === true, 'a job absent from a green sweep runs every proof'],
      [ask(fn, { nightly: redIn }, { job: 'client-guards-2' }).full === true, 'a job absent from a red sweep runs every proof'],
      [ask(fn, { nightly: { ...green, jobs: { perf: 'skipped' } } }).full === true, 'a job the sweep skipped runs every proof'],
      [ask(fn, { nightly: { ...green, at: '2026-10-31T11:00:00Z' } }).full === true, 'a sweep over 48 h old makes every job full'],
      [!ask(fn, { nightly: { ...green, at: new Date(now - STALE_MS + 60000).toISOString() } }).full, 'a sweep just under 48 h old still counts'],
      [ask(fn, { nightlyError: 'HTTP 500' }).full === true, 'a sweep that cannot be read makes every job full'],
      [ask(fn, {}).full === true, 'no sweep on record makes every job full'],
      [!!ask(fn, { nightly: redIn, proved }, { ref: 'main' }).proved, 'main skips what a release run proved of this commit'],
      [!ask(fn, { nightly: green, proved }).proved, 'a release branch never skips on another run\'s say-so'],
      [!ask(fn, { nightly: green }, { ref: 'main' }).proved, 'main with no proving run keeps its own diff'],
      [!ask(fn, { nightly: redIn, fullGreen: since(3) }).full, 'a job the sweep left red, green in full since, is back to its diff'],
      [ask(fn, { nightly: redIn, fullGreen: { ...since(3), at: '2026-11-01T23:00:00Z' } }).full === true, 'a green from before that sweep proves nothing'],
      [ask(fn, { nightly: old, fullGreen: since(3) }).full !== true && ask(fn, { nightly: old, fullGreen: null }).full === true, 'an old sweep: a full green since is the proof, and none means full'],
      [ask(fn, { nightly: old, fullGreen: { ...since(3), at: '2026-11-02T02:00:00Z' } }).full === true, 'an old sweep that proved the job: a push inside its 48 h ran only its diff, so it is no proof'],
      [ask(fn, { nightly: { ...old, jobs: {} }, fullGreen: { ...since(3), at: '2026-11-02T02:00:00Z' } }).full !== true, 'an old sweep that did not prove the job: every push since ran it in full'],
      [ask(fn, { nightly: { ...old, jobs: {} }, fullGreen: { ...since(3), at: '2026-10-31T11:00:00Z' } }).full === true, 'a full green over 48 h old has gone stale too'],
    ];
    for (const [ok, label] of histChecks(historyPolicy)) { if (!ok) bad++; console.log(`  ${ok ? 'ok      ' : 'FAILED  '} history: ${label}`); }
    const off = (from, to) => (h, o) => { const r = historyPolicy(h, o); return from(r, h) ? to : r; };
    for (const [label, fn] of [
      ['a red sweep is ignored', off((r) => /did not prove/.test(r.why || ''), {})],
      ['a job absent from the sweep counts as proved', off((r) => /not in that sweep/.test(r.why || ''), {})],
      ['a skipped job counts as proved', off((r) => /\(skipped\)/.test(r.why || ''), {})],
      ['an old sweep counts', off((r) => /over 48 h/.test(r.why || ''), {})],
      ['an unreadable sweep counts as green', off((r) => /could not be read/.test(r.why || ''), {})],
      ['no sweep counts as green', off((r) => /no nightly/.test(r.why || ''), {})],
      ['any branch may skip', (h, o) => historyPolicy(h, { ...o, ref: h.proved ? 'main' : o.ref })],
      ['main never skips', (h, o) => historyPolicy({ ...h, proved: null }, o)],
      ['a full green is ignored', (h, o) => historyPolicy({ ...h, fullGreen: null }, o)],
      ['a full green from before the sweep counts', (h, o) => historyPolicy({ ...h, fullGreen: h.fullGreen && { ...h.fullGreen, at: new Date(o.now - 60000).toISOString() } }, o)],
      ['a full green counts however old', (h, o) => { const r = historyPolicy(h, o); return r.full && h.fullGreen && Date.parse(h.fullGreen.at) > Date.parse(h.nightly?.at) ? { sweptBy: h.fullGreen } : r; }],
      ['a push inside the 48 h of a sweep that proved the job counts', (h, o) => historyPolicy(h.nightly ? { ...h, nightly: { ...h.nightly, jobs: {} } } : h, o)],
    ]) {
      const missed = histChecks(fn).every(([ok]) => ok);
      if (missed) bad++;
      console.log(`  ${missed ? 'MISSED  ' : 'CAUGHT  '} history mutant: ${label}`);
    }
    /* The whole read, as a push's first gated command makes it. */
    {
      const at = new Date(Date.now() - 3600e3).toISOString();
      let asked = 0;
      const answers = (nightlyJobs, green) => (path) => {
        if (/runs\/7\/jobs/.test(path)) return { jobs: Object.entries(nightlyJobs).map(([name, conclusion]) => ({ name, conclusion })) };
        if (/runs\/8\/jobs/.test(path)) { asked++; return { jobs: [{ name: 'red-job', conclusion: green, run_id: 8, head_sha: 'a'.repeat(40) }] }; }
        if (/created=/.test(path)) return { workflow_runs: [{ id: 8, head_branch: 'release/v0.0.1', head_sha: 'a'.repeat(40), created_at: new Date().toISOString(), path: WORKFLOW_PATH, event: 'push', status: 'completed', conclusion: 'failure', repository: { full_name: 'o/r' }, head_repository: { full_name: 'o/r' } }] };
        return { workflow_runs: [{ id: 7, event: 'schedule', conclusion: 'failure', updated_at: at }] };
      };
      const env = (job) => ({ GITHUB_EVENT_NAME: 'push', GITHUB_REF_NAME: 'release/v0.0.2', GITHUB_JOB: job, GITHUB_RUN_ID: '9', GITHUB_REPOSITORY: 'o/r' });
      const good = readHistory(env('red-job'), answers({ 'red-job': 'failure', fine: 'success' }, 'success'));
      const stillRed = readHistory(env('red-job'), answers({ 'red-job': 'failure', fine: 'success' }, 'failure'));
      asked = 0;
      const proved = readHistory(env('fine'), answers({ 'red-job': 'failure', fine: 'success' }, 'success'));
      const broke = readHistory(env('red-job'), (p) => { if (/created=/.test(p)) throw new Error('HTTP 500'); return answers({ 'red-job': 'failure' }, 'success')(p); });
      for (const [ok, label] of [
        [(good.fullGreen || {}).id === 8 && historyPolicy(good, { job: 'red-job', event: 'push', ref: 'release/v0.0.2', now: Date.now() }).sweptBy, 'a push reads the full green of a job the sweep left red, and goes back to its diff'],
        [stillRed.fullGreen === null && historyPolicy(stillRed, { job: 'red-job', event: 'push', ref: 'release/v0.0.2', now: Date.now() }).full === true, 'a job still red stays full'],
        [asked === 0 && proved.fullGreen === null, 'a job the sweep proved asks GitHub nothing more'],
        [broke.fullGreen === null && historyPolicy(broke, { job: 'red-job', event: 'push', ref: 'release/v0.0.2', now: Date.now() }).full === true, 'a read that fails is no proof'],
      ]) { if (!ok) bad++; console.log(`  ${ok ? 'ok      ' : 'FAILED  '} the read: ${label}`); }
    }
    /* The full green as GitHub answers it: newest finished result first, release and next only, after the sweep. */
    const FULL_REPO = { path: WORKFLOW_PATH, event: 'push', status: 'completed', conclusion: 'failure', repository: { full_name: 'o/r' }, head_repository: { full_name: 'o/r' } };
    const fullRuns = [
      [16, 'release/v0.0.3', '2026-11-02T09'], [15, 'main', '2026-11-02T08'], [14, 'release/v0.0.3', '2026-11-02T07'],
      [13, 'next', '2026-11-02T06'], [12, 'release/v0.0.2', '2026-11-02T05'], [11, 'release/v0.0.1', '2026-11-01T05'],
    ].map(([id, head_branch, at]) => ({ ...FULL_REPO, id, head_branch, head_sha: String(id).repeat(20), created_at: `${at}:00:00Z` }));
    const FULL = { 16: { a: 'cancelled', b: 'failure', c: 'cancelled', d: 'cancelled' }, 15: { a: 'success', b: 'success', c: 'success', d: 'success' },
      14: { a: 'success', b: 'success', c: 'cancelled', d: 'cancelled' }, 13: { c: 'success', d: 'cancelled' }, 12: { c: 'failure', d: 'cancelled' }, 11: { d: 'success' } };
    const fullGet = (path) => {
      const m = /runs\/(\d+)\/jobs/.exec(path);
      if (m) return { jobs: Object.entries(FULL[m[1]] || {}).map(([name, conclusion]) => ({ name, conclusion, run_id: Number(m[1]), head_sha: m[1].repeat(20) })) };
      return { workflow_runs: fullRuns };
    };
    const fullChecks = (fn) => {
      const pick = (o) => fn({ job: 'a', since: '2026-11-02T01:00:00Z', own: 99, repo: 'o/r', get: fullGet, ...o });
      return [
        [(pick() || {}).id === 14, 'a cancelled run is passed over, and the newest green on a release counts'],
        [pick({ job: 'b' }) === null, 'a red newer than a green leaves no proof'],
        [(pick({ job: 'c' }) || {}).id === 13, 'a next push counts, and an older red does not unprove it'],
        [pick({ job: 'd' }) === null, 'a push from before the sweep is no proof'],
        [(pick({ own: 14 }) || {}).id !== 14, 'this run itself never counts'],
        [pick({ job: 'none' }) === null, 'a job no run holds has no proof'],
        [pick({ since: null }) === null, 'no sweep to count from means no proof'],
      ];
    };
    for (const [ok, label] of fullChecks(lastFullGreen)) { if (!ok) bad++; console.log(`  ${ok ? 'ok      ' : 'FAILED  '} full green: ${label}`); }
    for (const [label, fn] of [
      ['a red job counts as green', (o) => lastFullGreen({ ...o, get: (p) => { const r = o.get(p); return r.jobs ? { jobs: r.jobs.map((j) => ({ ...j, conclusion: 'success' })) } : r; } })],
      ['a cancelled job counts as green', (o) => lastFullGreen({ ...o, get: (p) => { const r = o.get(p); return r.jobs ? { jobs: r.jobs.map((j) => (j.conclusion === 'cancelled' ? { ...j, conclusion: 'success' } : j)) } : r; } })],
      ['a red is passed over to an older green', (o) => lastFullGreen({ ...o, get: (p) => { const r = o.get(p); return r.jobs ? { jobs: r.jobs.filter((j) => j.conclusion !== 'failure') } : r; } })],
      ['main\'s push counts', (o) => lastFullGreen({ ...o, get: (p) => { const r = o.get(p); return r.workflow_runs ? { workflow_runs: r.workflow_runs.map((x) => ({ ...x, head_branch: 'release/x' })) } : r; } })],
      ['next is not read', (o) => lastFullGreen({ ...o, get: (p) => { const r = o.get(p); return r.workflow_runs ? { workflow_runs: r.workflow_runs.filter((x) => x.head_branch !== 'next') } : r; } })],
      ['this run counts', (o) => lastFullGreen({ ...o, own: -1 })],
      ['a push from before the sweep counts', (o) => lastFullGreen({ ...o, since: '2026-10-01T00:00:00Z' })],
    ]) {
      const missed = fullChecks(fn).every(([ok]) => ok);
      if (missed) bad++;
      console.log(`  ${missed ? 'MISSED  ' : 'CAUGHT  '} full green mutant: ${label}`);
    }
    /* The sweep as GitHub answers it, shaped like 41497147816: main's job list has no client-guards-2. */
    const sweep = (conclusion, jobs, more = []) => (path) => (/\/jobs\?/.test(path)
      ? { jobs: Object.entries(jobs).map(([name, c]) => ({ name, conclusion: c })) }
      : { workflow_runs: [{ id: 7, event: 'schedule', conclusion, updated_at: '2026-11-02T01:00:00Z' }, ...more] });
    const redSweep = sweep('failure', { edge: 'success', 'client-guards': 'cancelled', perf: 'failure' });
    /* 42735502405 (11-10): a dispatch on main cancelled before any job finished, newer than a real sweep (7). */
    const after = (jobs9) => (path) => {
      const m = /runs\/(\d+)\/jobs/.exec(path);
      if (m) return { jobs: Object.entries(m[1] === '9' ? jobs9 : { edge: 'success', perf: 'failure' }).map(([name, c]) => ({ name, conclusion: c })) };
      return { workflow_runs: [{ id: 7, event: 'schedule', conclusion: 'failure', updated_at: '2026-11-02T01:00:00Z' },
        { id: 9, event: 'workflow_dispatch', conclusion: 'cancelled', updated_at: '2026-11-02T03:00:00Z' }] };
    };
    const unjudged = after({ edge: 'cancelled', perf: 'cancelled', 'client-guards-2': 'skipped' });
    const cutShort = after({ edge: 'success', perf: 'cancelled' });
    const nightlyChecks = (read) => {
      const policy = (get, job) => historyPolicy({ nightly: read(get), nightlyError: null, proved: null }, { job, event: 'push', ref: 'release/v0.0.1', now });
      const greenSweep = sweep('success', { edge: 'success' });
      return [
        [(read(unjudged) || {}).id === 7 && !policy(unjudged, 'edge').full && policy(unjudged, 'perf').full === true,
          'a sweep cancelled before any job reached a verdict says nothing: the sweep before it decides'],
        [(read(cutShort) || {}).id === 9 && policy(cutShort, 'perf').full === true && !policy(cutShort, 'edge').full,
          'a sweep cut short with a job judged counts, and its cancelled jobs run every proof'],
        [policy(redSweep, 'client-guards-2').full === true, 'a job a red sweep never ran runs every proof'],
        [policy(greenSweep, 'client-guards-2').full === true, 'a job a green sweep never ran runs every proof'],
        [policy(redSweep, 'client-guards').full === true && policy(redSweep, 'perf').full === true, 'a cancelled or failed job runs every proof'],
        [!policy(redSweep, 'edge').full && !policy(greenSweep, 'edge').full, 'a job the sweep proved green stays scoped, red sweep or green'],
        [policy(sweep('failure', { edge: 'success' }), 'edge').full === true, 'a red run no job explains makes every job full'],
        [read(() => ({ workflow_runs: [{ id: 1, event: 'push', conclusion: 'success', updated_at: '2026-11-02T01:00:00Z' }] })) === null, 'a push is not a sweep'],
        [(read(sweep('success', { edge: 'success' }, [{ id: 8, event: 'workflow_dispatch', conclusion: 'success', updated_at: '2026-11-02T02:00:00Z' }])) || {}).id === 8, 'the newest sweep is the one that counts'],
      ];
    };
    for (const [ok, label] of nightlyChecks(readNightly)) { if (!ok) bad++; console.log(`  ${ok ? 'ok      ' : 'FAILED  '} nightly: ${label}`); }
    const runsAs = (f) => (get) => readNightly((p) => { const x = get(p); return x.workflow_runs ? { workflow_runs: f(x.workflow_runs) } : x; });
    for (const [label, read] of [
      ['a green sweep proves every job, listed or not', (get) => {
        const n = readNightly(get);
        return n && get('runs').workflow_runs[0].conclusion === 'success' ? { ...n, jobs: new Proxy({}, { get: () => 'success' }) } : n;
      }],
      ['a red job counts as green', (get) => readNightly((p) => { const x = get(p); return x.jobs ? { jobs: x.jobs.map((j) => ({ ...j, conclusion: 'success' })) } : x; })],
      ['a red run no job explains keeps its green jobs', runsAs((rs) => rs.map((r) => ({ ...r, conclusion: 'success' })))],
      ['a push counts as a sweep', runsAs((rs) => rs.map((r) => ({ ...r, event: 'schedule' })))],
      ['the first sweep listed counts, not the newest', runsAs((rs) => rs.slice(0, 1))],
      ['a sweep cancelled with no verdict still counts (as a red one)', runsAs((rs) => rs.map((r) => (r.conclusion === 'cancelled' ? { ...r, conclusion: 'failure' } : r)))],
      ['a cancelled sweep is passed over though a job was judged', (get) => readNightly((p) => { const x = get(p); return x.jobs && /runs\/9\//.test(p) ? { jobs: x.jobs.map((j) => ({ ...j, conclusion: 'cancelled' })) } : x; })],
    ]) {
      const missed = nightlyChecks(read).every(([ok]) => ok);
      if (missed) bad++;
      console.log(`  ${missed ? 'MISSED  ' : 'CAUGHT  '} nightly mutant: ${label}`);
    }
    /* A fix-forward: the newest green job at a usable commit, never a red one, never this run. */
    const FAKE = { 5: 'failure', 4: 'success', 3: 'success' };
    const shaOf = (id) => String(id).repeat(40).slice(0, 40);
    const rowOf = (id, o = {}) => ({ id, head_sha: shaOf(id), head_branch: 'release/v0.0.1', path: WORKFLOW_PATH, event: 'push', status: 'completed', conclusion: 'failure',
      created_at: `2026-11-02T0${id}:00:00Z`, repository: { full_name: 'o/r' }, head_repository: { full_name: 'o/r' }, ...o });
    const get = (path) => {
      const m = /runs\/(\d+)\/jobs/.exec(path);
      if (m) return { jobs: [['j', FAKE[m[1]]], ['other', 'failure']].map(([name, conclusion]) => ({ name, conclusion, status: 'completed', run_id: Number(m[1]), head_sha: shaOf(m[1]) })) };
      return { workflow_runs: [6, 5, 4, 3].map((id) => rowOf(id)) };
    };
    const greenChecks = (fn) => {
      const pick = (o) => fn({ job: 'j', ref: 'release/v0.0.1', own: 6, repo: 'o/r', isAncestor: () => true, get, ...o });
      const id = (r) => (r.green || {}).id;
      return [
        [id(pick()) === 4, 'a job red in the newest run is measured from its last green one'],
        [pick().later.join() === shaOf(5), 'and what was pushed since it is the red run\'s commit'],
        [id(pick({ isAncestor: (s) => s !== shaOf(4) })) === 3, 'a commit that cannot be used (not an ancestor) is passed over'],
        [pick({ job: 'other' }).green === null, 'a job never green keeps the whole diff'],
        [pick({ isAncestor: () => false }).green === null, 'no usable commit keeps the whole diff'],
        [id(pick({ own: 4 })) === 3, 'this run itself never counts'],
      ];
    };
    for (const [ok, label] of greenChecks(lastGreenRun)) { if (!ok) bad++; console.log(`  ${ok ? 'ok      ' : 'FAILED  '} fix-forward: ${label}`); }
    for (const [label, fn] of [
      ['a red job counts as green', (o) => lastGreenRun({ ...o, get: (p) => { const r = o.get(p); return r.jobs ? { jobs: r.jobs.map((j) => ({ ...j, conclusion: 'success' })) } : r; } })],
      ['any commit is usable', (o) => lastGreenRun({ ...o, isAncestor: () => true })],
      ['this run counts', (o) => lastGreenRun({ ...o, own: -1 })],
      ...BRANCH_RULES.map(([name]) => [`the rule "${name}" refuses every row`, (o) => { try { return lastGreenRun(o, BRANCH_RULES.map(([n, ok]) => [n, n === name ? () => false : ok])); } catch { return { green: null, later: [] }; } }]),
    ]) {
      const missed = greenChecks(fn).every(([ok]) => ok);
      if (missed) bad++;
      console.log(`  ${missed ? 'MISSED  ' : 'CAUGHT  '} fix-forward mutant: ${label}`);
    }
    /* A guard imported for its harness: hunt-scene-live imports hunt-live's HARNESS, not its rules. */
    {
      const live = readFileSync(join(ROOT, 'tests/hunt-live.mjs'), 'utf8').replace(/\r\n/g, '\n');
      const ruleAt = live.indexOf('function rules(M) {');
      const idLine = live.slice(ruleAt).split('\n').find((l) => /^\s*ok\('LV-[0-9A-Z]/.test(l));
      const inRule = live.replace(idLine, `${idLine} void 0;`);
      /* A line with no rule id near it: v0.2.86's edit of a fixture row inside rules(). */
      const inRow = live.replace("  const key = (s) => s.u + ','", "  const key = (s) => '' + s.u + ','");
      const inHarness = live.replace('async function load(base) {\n', 'async function load(base) {\n  void 0;\n');
      const noHeader = live.replace('// mutant-rule-functions: rules\n', '');
      const scene = (fn, base, head = live) => fn({ guard: 'tests/hunt-scene-live.mjs', root: ROOT, changed: ['tests/hunt-live.mjs'], base: null, helperText: () => ({ head, base }) });
      const checks = (fn) => [
        [!!idLine && inRule !== live && inHarness !== live && inRow !== live, 'the fixture has a rule line, a row and a harness line to edit'],
        [!scene(fn, inRule).all && scene(fn, inRule).keep.size === 0, 'an edit of a rule in an imported guard moves none of its importer\'s mutants'],
        [!scene(fn, inRow).all && scene(fn, inRow).keep.size === 0, 'nor does an edit in a rule function that names no rule'],
        [scene(fn, inHarness).all === true, 'an edit of what it exports runs every mutant'],
        [scene(fn, noHeader, noHeader.replace(idLine, `${idLine} void 0;`)).all === true, 'an imported guard that lists no rule functions is harness'],
        [scene(fn, null).all === true, 'a side that cannot be read is harness'],
      ];
      for (const [ok, label] of checks(scopeMutants)) { if (!ok) bad++; console.log(`  ${ok ? 'ok      ' : 'FAILED  '} imported guard: ${label}`); }
      for (const [label, fn] of [
        ['any edit of an imported guard is harness', (o) => scopeMutants({ ...o, helperText: () => ({ head: o.helperText().head, base: null }) })],
        ['no edit of an imported guard is harness', (o) => scopeMutants({ ...o, changed: [] })],
      ]) {
        const missed = checks(fn).every(([ok]) => ok);
        if (missed) bad++;
        console.log(`  ${missed ? 'MISSED  ' : 'CAUGHT  '} imported guard mutant: ${label}`);
      }
    }
    const baseChecks = (fn) => {
      let threw = false;
      try { fn('abc', 'abc'); } catch { threw = true; }
      return [[threw, 'a commit main already holds has no usable base'], [fn('abc', 'def') === 'abc', 'a commit ahead of main is measured from the merge base']];
    };
    for (const [ok, label] of baseChecks(usableBase)) { if (!ok) bad++; console.log(`  ${ok ? 'ok      ' : 'FAILED  '} base: ${label}`); }
    const missedBase = baseChecks((a) => a).every(([ok]) => ok);
    if (missedBase) bad++;
    console.log(`  ${missedBase ? 'MISSED  ' : 'CAUGHT  '} base mutant: an empty diff counts as a diff`);
    /* THE PREVIOUS RELEASE (main already holds HEAD): the shape of v0.2.141's green run 44508243045 — HEAD 6657f0826 pushed with
       main, the previous release's green run at 51ca4d461 — newest first, with every run that must NOT be the base beside it. */
    {
      const sha = (c) => c.repeat(40);
      const HEAD = sha('6'), PREV = sha('5'), OLDER = sha('4'), LATER = sha('7');
      const run = (id, h, extra = {}) => ({ id, head_sha: h, head_branch: 'release/v0.2.140', path: WORKFLOW_PATH, event: 'push', status: 'completed',
        conclusion: 'success', created_at: new Date(Date.UTC(2026, 10, 18, 0, id)).toISOString(), ...extra });
      const runs = [
        run(9, HEAD, { head_branch: 'release/v0.2.141' }), // this very commit, an earlier green: an empty diff again
        run(8, LATER, { head_branch: 'release/v0.2.142' }), // a later release, not under HEAD
        run(7, PREV, { conclusion: 'failure', head_branch: 'release/v0.2.141' }), // red
        run(6, PREV, { event: 'workflow_dispatch' }), // a dispatch, not the push gate
        run(5, PREV, { head_branch: 'next' }), // not a release
        run(4, PREV), // THE ONE
        run(3, OLDER, { head_branch: 'release/v0.2.139' }), // older, also under HEAD
      ];
      const ancestors = new Set([PREV, OLDER, HEAD]);
      const ask = (fn) => fn({ head: HEAD, own: 99, get: () => ({ workflow_runs: runs }), isAncestor: (s) => ancestors.has(s) });
      const prevChecks = (fn) => {
        const p = ask(fn);
        return [[!!p && p.sha === PREV && p.id === 4, `the base is the previous release's green push run (got ${p ? `${p.id} ${p.sha.slice(0, 1)}` : 'none'})`],
          [fn({ head: HEAD, own: 99, get: () => ({ workflow_runs: runs.filter((r) => r.id !== 4 && r.id !== 3) }), isAncestor: (s) => ancestors.has(s) }) === null,
            'no green release under HEAD: no base, and the gate fails safe']];
      };
      for (const [ok, label] of prevChecks(previousRelease)) { if (!ok) bad++; console.log(`  ${ok ? 'ok      ' : 'FAILED  '} previous release: ${label}`); }
      const drop = (name) => (o) => previousRelease(o, PREVIOUS_RULES.filter(([n]) => n !== name));
      for (const [label, fn] of [
        ['no base when main holds HEAD (the fail safe that ran 4 of 5 green releases in full)', () => null],
        ['a run of HEAD itself is a base (an empty diff again)', (o) => { const r = o.get().workflow_runs.find((x) => x.conclusion === 'success'); return { sha: r.head_sha, id: r.id }; }],
        ['any green release is a base, under HEAD or not', (o) => previousRelease({ ...o, isAncestor: () => true })],
        ['a red run is a base', drop('finished green')],
        ['a dispatch is a base', drop('a push, not a dispatch, a schedule or a pull request')],
        ['next is a base', drop('a release/** branch')],
        ['the oldest green release is the base (a wider diff)', (o) => previousRelease({ ...o, get: () => ({ workflow_runs: o.get().workflow_runs.map((r) => ({ ...r, created_at: new Date(Date.UTC(2026, 10, 18, 0, 60 - r.id)).toISOString() })) }) })],
      ]) {
        const missed = prevChecks(fn).every(([ok]) => ok);
        if (missed) bad++;
        console.log(`  ${missed ? 'MISSED  ' : 'CAUGHT  '} previous-release mutant: ${label}`);
      }
    }
    /* NIGHTLY ONLY (HR_RELEASE_PROOFS, Tyler 2026-11-19): which runs it governs, what the policy does with a stale or red sweep,
       when a sweep covers a base, and the gate's verdicts. Each property is planted wrong in turn. */
    {
      const sha = (c) => c.repeat(40);
      const BASE = sha('b'), SWEEP = sha('c'), OLD = sha('a'), DOCS = sha('d'), CODE = sha('e'), ELSE = sha('f');
      /* history: OLD -> BASE -> SWEEP on main (code between OLD and BASE); OLD -> DOCS (docs only between) and OLD -> CODE (code
         between) are two other bases; ELSE is unrelated. filesBetween(a, b) is what lies between a and b, keyed by the later end. */
      const above = { [BASE]: [OLD], [SWEEP]: [BASE, OLD], [DOCS]: [OLD], [CODE]: [OLD] };
      const realGit = { isAncestor: (a, b) => (above[b] || []).includes(a),
        filesBetween: (a, b) => (b === DOCS ? ['docs/x.md', 'CHANGELOG.md'] : b === CODE ? ['docs/x.md', 'src/a.js'] : ['src/b.js']) };
      const rel = { GITHUB_ACTIONS: 'true', GITHUB_EVENT_NAME: 'push', GITHUB_REF_NAME: 'release/v0.2.150', HR_RELEASE_PROOFS: 'nightly-only' };
      const now = Date.parse('2026-11-20T12:00:00Z');
      const fresh = '2026-11-20T03:30:00Z', old = '2026-11-16T03:30:00Z';
      const night = (at, jobs, s = SWEEP) => ({ nightly: { at, id: 5, sha: s, jobs } });
      const nightlyChecks = ({ only, policy, covers, gate }) => {
        const pol = (h, o) => policy(h, { job: 'j', event: 'push', ref: 'release/v0.2.150', now, ...o });
        const ONE = 'jobs:\n  a:\n    steps:\n      - name: x\n        run: node tests/x.mjs\n';
        const g = (h, env = rel, b = BASE, git = realGit) => gate(env, { history: h, base: () => ({ sha: b }), git, texts: () => [ONE, ONE] }).ok;
        return [
          [only(rel) && !only({ ...rel, HR_RELEASE_PROOFS: '' }) && !only({ ...rel, GITHUB_REF_NAME: 'main' }) && only({ ...rel, GITHUB_REF_NAME: 'next' })
            && only({ ...rel, HR_RELEASE_PROOFS: 'plain-only' }) === 'plain' && only(rel) === 'guard-side' && !only({ ...rel, GITHUB_EVENT_NAME: 'schedule' }) && !only({ ...rel, GITHUB_EVENT_NAME: 'pull_request', GITHUB_REF_NAME: 'lane/x' }),
          'nightly-only governs release/** and next pushes with the switch on, never main, a PR, the schedule or the switch off'],
          [!pol(night(old, { j: 'success' }), { nightlyOnly: true }).full && pol(night(old, { j: 'success' })).full,
          'a sweep over 48 h old puts no job in full under nightly-only (the gate step judges it); before, it did'],
          [[true, false].every((nightlyOnly) => [{ nightlyError: 'HTTP 502' }, { nightly: null }].every((h) => { const r = pol(h, { nightlyOnly }); return r.full === true && /fail safe/.test(r.why) && (!h.nightlyError || r.why.includes('HTTP 502')); })),
          'an unreadable sweep, or none, puts every job in full under every value, and says why (a failed read is never good news)'],
          [!!pol(night(fresh, { j: 'failure' }), { nightlyOnly: true }).full && !!pol(night(fresh, {}), { nightlyOnly: true }).full,
          'a job the sweep left red, or never ran, still runs in full under nightly-only (the release carrying the fix proves it)'],
          [covers({ base: BASE, sweepSha: SWEEP, ...realGit }) && covers({ base: BASE, sweepSha: BASE, ...realGit }) && covers({ base: BASE, sweepSha: DOCS, ...realGit }) === false
            && covers({ base: BASE, sweepSha: OLD, ...realGit }) === false && covers({ base: BASE, sweepSha: ELSE, ...realGit }) === false,
          'a sweep covers its own commit and anything under it, nothing it never saw, nothing unrelated'],
          [covers({ base: DOCS, sweepSha: OLD, ...realGit }) && !covers({ base: CODE, sweepSha: OLD, ...realGit }),
          'a sweep under the base covers it only when docs and .md files alone lie between'],
          [g(night(fresh, { j: 'success' })) && g(night(old, { j: 'failure' })), 'a sweep that saw the base opens the gate, however old, red jobs or not'],
          [!g(night(fresh, { j: 'success' }, OLD)), 'a sweep older than the base BLOCKS (the sweep cannot be skipped by never running it)'],
          [!g({ nightlyError: 'HTTP 502' }) && !g({ nightly: null }), 'a sweep that cannot be read, or none, BLOCKS'],
          [g(night(fresh, {}, OLD), { ...rel, HR_RELEASE_PROOFS: '' }) && g(night(fresh, {}, OLD), { ...rel, GITHUB_REF_NAME: 'main' })
            && g(night(fresh, {}, OLD), { ...rel, GITHUB_EVENT_NAME: 'workflow_dispatch', HR_MUTANT_GATE_RANGE: 'full' }),
          'the switch off, main, and a full-sweep dispatch pass the gate'],
        ];
      };
      const realN = { only: nightlyOnly, policy: historyPolicy, covers: sweepCovers, gate: nightlyGate };
      for (const [ok, label] of nightlyChecks(realN)) { if (!ok) bad++; console.log(`  ${ok ? 'ok      ' : 'FAILED  '} nightly-only: ${label}`); }
      for (const [label, impl] of [
        ['the switch is ignored (every release is gated as before)', { ...realN, only: () => false }],
        ['main is governed too', { ...realN, only: (env) => nightlyOnly({ ...env, GITHUB_REF_NAME: env.GITHUB_REF_NAME === 'main' ? 'next' : env.GITHUB_REF_NAME }) }],
        ['a stale sweep still puts every job in full', { ...realN, policy: (h, o) => historyPolicy(h, { ...o, nightlyOnly: false }) }],
        ['a red job is trusted under nightly-only (the fix is never proved)', { ...realN, policy: (h, o) => (o.nightlyOnly ? {} : historyPolicy(h, o)) }],
        ['an unreadable sweep, or none, leaves a job scoped under nightly-only (its green read back as a sweep)', { ...realN, policy: (h, o) => (o.nightlyOnly && (h.nightlyError || !h.nightly) ? {} : historyPolicy(h, o)) }],
        ['any sweep covers any base', { ...realN, covers: () => true }],
        ['code between the sweep and the base is ignored', { ...realN, covers: (o) => sweepCovers({ ...o, filesBetween: () => [] }) }],
        ['a docs-only commit after the sweep blocks every release', { ...realN, covers: (o) => sweepCovers({ ...o, filesBetween: (a, b) => o.filesBetween(a, b).concat('src/x.js') }) }],
        ['the gate never blocks', { ...realN, gate: () => ({ ok: true }) }],
        ['an unreadable sweep opens the gate', { ...realN, gate: (env, o) => (o.history.nightlyError || !o.history.nightly ? { ok: true } : nightlyGate(env, o)) }],
      ]) {
        const missed = nightlyChecks(impl).every(([ok]) => ok);
        if (missed) bad++;
        console.log(`  ${missed ? 'MISSED  ' : 'CAUGHT  '} nightly-only mutant: ${label}`);
      }
    }
    /* A LANE PROVES WHAT ITS RELEASE WOULD (lane/c-lane-tests-light, Tyler 2026-11-21): releaseScope is the one filter (this gate's
       plan, and tools/guards-for.local.mjs's local default through preflight --proofs --as-release); the switch is read from
       smoke.yml's top-level env: as CI reads it; and a lane's `guards-for --remote` dispatch (a rehearsal of its own range) is
       scoped by the same switch, never wider. Each property is planted wrong in turn. */
    {
      const D = ['src/shell/a.js', 'tests/foo.mjs', 'tools/lib/x.mjs', '.github/workflows/smoke.yml', 'supabase/migrations/1-a.sql', 'play.html'];
      const wf = (v) => `name: smoke\non:\n  push:\n\nenv:\n  HR_GATE_TOKEN: x\n  HR_RELEASE_PROOFS: ${v}\n\njobs:\n  a:\n    env:\n      HR_RELEASE_PROOFS: plain-only\n`;
      const lane = { GITHUB_ACTIONS: 'true', GITHUB_EVENT_NAME: 'workflow_dispatch', GITHUB_REF_NAME: 'lane/x', HR_MUTANT_GATE_RANGE: `${'a'.repeat(40)}..${'b'.repeat(40)}`, HR_RELEASE_PROOFS: 'nightly-only' };
      const scopeChecks = ({ scope, read, only }) => {
        const g = scope(D, 'guard-side'), p = scope(D, 'plain'), a = scope(D, undefined), s = scope(['src/shell/a.js', 'src/shell/b.js'], 'guard-side');
        return [
          [g.changed.join() === 'tests/foo.mjs,tools/lib/x.mjs,.github/workflows/smoke.yml' && g.deferred === 3, 'guard-side keeps tests/, tools/ and .github/ and leaves the rest to the sweep'],
          [!s.changed.length && s.deferred === 2, 'a src/shell-only diff proves nothing'],
          [!p.changed.length && p.deferred === 3, 'plain-only proves nothing, and counts the code it leaves'],
          [a.changed.length === D.length && a.deferred === 0, 'with the switch off, the whole diff'],
          [read(wf('nightly-only')) === 'nightly-only' && read(wf("'plain-only' # a note")) === 'plain-only' && read('name: x\njobs:\n  a:\n    env:\n      HR_RELEASE_PROOFS: plain-only\n') === null,
            'the switch is read from the top-level env: alone (a job\'s env: is not the switch)'],
          [read(wf('plain-only').replace(/\n/g, '\r\n')) === 'plain-only', 'a CRLF checkout (core.autocrlf on Windows) reads the same switch'],
          [read(readFileSync(WORKFLOW, 'utf8')) !== null, `the real smoke.yml's switch is found (${read(readFileSync(WORKFLOW, 'utf8'))})`],
          [only(lane) === 'guard-side' && only({ ...lane, HR_RELEASE_PROOFS: 'plain-only' }) === 'plain' && !only({ ...lane, HR_RELEASE_PROOFS: '' }) && !only({ ...lane, HR_MUTANT_GATE_RANGE: 'full' }),
            'a lane\'s rehearsal of its own range is scoped by the switch like a release; rehearse_range=full is the sweep'],
        ];
      };
      const realS = { scope: releaseScope, read: releaseProofsOf, only: nightlyOnly };
      for (const [ok, label] of scopeChecks(realS)) { if (!ok) bad++; console.log(`  ${ok ? 'ok      ' : 'FAILED  '} release scope: ${label}`); }
      for (const [label, impl] of [
        ['guard-side proves the whole diff', { ...realS, scope: (c, how) => releaseScope(c, how === 'guard-side' ? undefined : how) }],
        ['plain-only proves the guard side', { ...realS, scope: (c, how) => releaseScope(c, how === 'plain' ? 'guard-side' : how) }],
        ['src/ counts as the guard side', { ...realS, scope: (c, how) => (how ? { changed: how === 'plain' ? [] : c.filter((p) => /^(src|tests|tools|\.github)\//.test(p)), deferred: c.filter((p) => !/^(src|tests|tools|\.github)\//.test(p)).length } : releaseScope(c, how)) }],
        ['the sweep\'s share is not counted', { ...realS, scope: (c, how) => ({ ...releaseScope(c, how), deferred: 0 }) }],
        ['the switch off still narrows', { ...realS, scope: (c, how) => releaseScope(c, how || 'guard-side') }],
        ['a job\'s env: is read as the switch', { ...realS, read: (t) => /HR_RELEASE_PROOFS:\s*['"]?([\w-]+)/.exec(t)?.[1] ?? null }],
        ['a quoted value or a trailing note hides the switch', { ...realS, read: (t) => /^ {2}HR_RELEASE_PROOFS: ([\w-]+)$/m.exec(t)?.[1] ?? null }],
        ['CRLF hides the switch', { ...realS, read: (t) => (/\r\n/.test(t) ? null : releaseProofsOf(t)) }],
        ['a lane\'s rehearsal proves its whole diff', { ...realS, only: (env) => (decideMode(env).rehearsal ? false : nightlyOnly(env)) }],
      ]) {
        const missed = scopeChecks(impl).every(([ok]) => ok);
        if (missed) bad++;
        console.log(`  ${missed ? 'MISSED  ' : 'CAUGHT  '} release-scope mutant: ${label}`);
      }
    }
    /* A rehearsal gates a lane's run under an old diff; on main the dispatch stays the full sweep. */
    const dis = (ref) => decideMode({ GITHUB_ACTIONS: 'true', GITHUB_EVENT_NAME: 'workflow_dispatch', GITHUB_REF_NAME: ref, HR_MUTANT_GATE_RANGE: 'a..b' });
    const rehearsalOk = dis('lane/x').rehearsal === true && dis('main').full === true
      && decideMode({ GITHUB_ACTIONS: 'true', GITHUB_EVENT_NAME: 'schedule', GITHUB_REF_NAME: 'lane/x', HR_MUTANT_GATE_RANGE: 'a..b' }).full === true;
    if (!rehearsalOk) bad++;
    console.log(`  ${rehearsalOk ? 'ok      ' : 'FAILED  '} rehearsal: a dispatch with a range is gated, except on main; the schedule never is`);
  }

  /* A FIXTURE UNDER A GUARD (lane/mutant-scope-harness, 2026-11-29), on the real tree. A moved fixture is the own side of each guard
     that loads it: by a path string (settle-properties' join(ROOT, 'tests/hunt-core/fixtures/play-ground.mjs')), by a .js import
     (boss-hall's './hunt-core/fixtures/h1.js'), through a fixture that imports it (h4.js > h1.js) or as a helper a fixture loads
     (h1.js > tests/_mutant-batch.mjs). The gate's selection runs that guard's proofs and its mutant scope runs every mutant; a src/
     edit a fixture runs moves neither (LEAN: the nightly's, or an anchor's). Anchors off, so a catch is the fixture rule's alone. */
  {
    const sources = guardSources(ROOT);
    const proofs = registeredProofs();
    const PG = 'tests/hunt-core/fixtures/play-ground.mjs', H1 = 'tests/hunt-core/fixtures/h1.js', BATCH = 'tests/_mutant-batch.mjs', DANGER = 'src/core/hunt/danger.js';
    const SP = 'tests/settle-properties.mjs', BH = 'tests/boss-hall.mjs', EP = 'tests/hunt-core/engine-parity.mjs';
    const PROBE = 'tests/zz-fixture-probe.mjs';
    const probe = ["import { join } from 'node:path';", "import { hero } from './hunt-core/fixtures/h4.js';",
      `const { loadPlay } = await import(pathToFileURL(join(ROOT, '${PG}')).href);`, 'const MUTANTS = [', "  ['a chat line', 'src/shell/chat.js', 'a', 'b'],", '];', ''].join('\n');
    let full = null;
    /* the engine's graph too (src/ and the edge), for the mutants that follow a src/ edit down a fixture */
    const fullGraph = () => full || (full = readHarness(ROOT, new Map([...sources, [PROBE, probe]])));
    const own = (c) => c.filter((f) => /^(tests|tools)\//.test(f));
    const SP_MUTATE = proofs.find((p) => guardFileOf(p.cmd) === SP && /--mutate/.test(p.cmd));
    const fixtureChecks = ({ fixtures, scope }) => {
      const sel = (c) => selectGuards(c, { sources, anchors: false, ...(fixtures ? { fixtures } : {}) });
      const pg = sel([PG]); const h1 = sel([H1]); const batch = sel([BATCH]); const danger = sel([DANGER]); const mixed = sel([DANGER, 'tests/chat-social.mjs']);
      const sc = (changed) => scope({ guard: PROBE, root: ROOT, changed, base: null, headSource: probe, sources, strict: () => false });
      const a = sc([PG]); const b = sc([H1]); const c = sc([BATCH]); const d = sc([DANGER]); const e = sc(['src/shell/chat.js']);
      return [
        [pg.has(SP) && pg.has(EP) && /play-ground\.mjs/.test(pg.get(SP) || ''), 'a moved fixture picks the guards naming it in a path string (settle-properties, engine-parity)'],
        [pg.has('tests/rule-slots.mjs'), 'and the importers of a tool that loads it (rule-slots imports progression-grid.mjs)'],
        [h1.has(BH), 'a moved fixture picks a guard importing it by its .js path (boss-hall: h1.js has no name under four letters)'],
        [batch.has(BH) && /h1\.js > _mutant-batch\.mjs/.test(batch.get(BH) || ''), 'a moved helper a fixture loads picks the guard that loads the fixture (h1.js > _mutant-batch.mjs)'],
        [!danger.has(EP) && !danger.has(SP), 'LEAN: a src/ edit a fixture runs (play-ground.mjs > accrual.js > … > danger.js) picks no guard through it'],
        [mixed.has('tests/chat-social.mjs') && !mixed.has(EP), 'LEAN in a mixed diff: a tests/ edit beside it lets no src/ edit through a fixture'],
        [!!SP_MUTATE && decide(SP_MUTATE.cmd, { full: false, selected: Object.fromEntries(pg) }).run, 'so a play-ground.mjs edit runs settle-properties --mutate at release'],
        [a.all && /the harness moved: loads play-ground\.mjs/.test(a.why), 'the mutant scope: a fixture the guard loads by a path string moved runs every mutant'],
        [b.all && /h4\.js/.test(b.why), 'a fixture under a fixture it imports (h4.js > h1.js) runs every mutant'],
        [c.all, 'a helper a loaded fixture loads (h1.js > _mutant-batch.mjs) runs every mutant'],
        [!d.all && d.keep.size === 0, 'LEAN: a src/ edit the fixture runs moves no mutant of the scope'],
        [!e.all && e.keep.has('a chat line'), 'and an anchor still narrows (the scope is not all-or-nothing)'],
      ];
    };
    const realF = { fixtures: null, scope: scopeMutants };
    for (const [ok, label] of fixtureChecks(realF)) { if (!ok) bad++; console.log(`  ${ok ? 'ok      ' : 'FAILED  '} fixture: ${label}`); }
    const viaEngine = (c, s) => harnessPicks(c, { graph: fullGraph(), seeds: touchedBy(c, s).keys() });
    for (const [label, impl] of [
      ['the gate reads touchedBy alone (a moved fixture is no guard\'s side)', { ...realF, fixtures: () => new Map() }],
      ['the gate follows a src/ edit down a fixture (the engine is the harness)', { ...realF, fixtures: viaEngine }],
      ['the gate counts a moved fixture, not a helper one loads', { ...realF, fixtures: (c, s) => treeFixtures(c.filter(isFixture), s) }],
      ['the gate starts the walk from the whole diff, its src/ included', { ...realF, fixtures: (c, s) => (own(c).length ? viaEngine(c, s) : new Map()) }],
      ['the scope reads touchedBy alone', { ...realF, scope: (o) => scopeMutants({ ...o, fixtures: () => new Map() }) }],
      ['the scope follows a src/ edit down a fixture', { ...realF, scope: (o) => scopeMutants({ ...o, fixtures: (h, s) => harnessPicks(o.changed, { graph: fullGraph(), seeds: touchedBy(o.changed, s).keys() }) }) }],
    ]) {
      const missed = fixtureChecks(impl).every(([ok]) => ok);
      if (missed) bad++;
      console.log(`  ${missed ? 'MISSED  ' : 'CAUGHT  '} fixture mutant: ${label}`);
    }
  }

  /* STEPS MOVED (Tyler 2026-11-28): every rule of tools/lib/workflow-delta.mjs, of the plan here, of a green's row and of the control,
     held by an arm and taken out of the source in turn. */
  bad += await (await import('./lib/gate-moves.selftest.mjs')).movesSelftest(ROOT);

  /* The cache-buster: a release's `?v=` bump is not a change; anything else in the same file is. */
  const hdr = (p) => `diff --git a/${p} b/${p}\nindex 1..2 100644\n--- a/${p}\n+++ b/${p}\n`;
  const bump = `${hdr('src/a.js')}@@ -1 +1 @@\n-import x from './b.js?v=0.2.22';\n+import x from './b.js?v=0.2.23';\n`
    + `${hdr('src/build-info.js')}@@ -16,2 +16,2 @@\n-  version:   '0.2.22',\n-  cache:     '0.2.22',\n+  version:   '0.2.23',\n+  cache:     '0.2.23',\n`
    + `${hdr('src/c.js')}@@ -1 +1 @@\n-import y from './d.js?v=0.2.22';\n+import y from './e.js?v=0.2.23';\n`
    + `${hdr('m.sql')}@@ -3,0 +3 @@\n--- a removed comment\n@@ -9 +9 @@\n-x ?v=1\n+x ?v=2\n`;
  const busterChecks = (fn) => {
    const s = fn(bump);
    return [
      [s.has('src/a.js') && s.has('src/build-info.js'), 'a `?v=` bump (and build-info\'s version) is not a change'],
      [!s.has('src/c.js'), 'a bump that also renames the import is a change'],
      [!s.has('m.sql'), 'a removed `-- comment` line after @@ is content, not a header'],
    ];
  };
  for (const [ok, label] of busterChecks(cacheBusterOnly)) { if (!ok) bad++; console.log(`  ${ok ? 'ok      ' : 'FAILED  '} cache-buster: ${label}`); }
  for (const [label, fn] of [['the detector never fires', () => new Set()],
    ['the detector calls every diffed file bump-only', (t) => new Set([...t.matchAll(/^diff --git a\/\S+ b\/(\S+)$/gm)].map((x) => x[1]))]]) {
    const missed = busterChecks(fn).every(([ok]) => ok);
    if (missed) bad++;
    console.log(`  ${missed ? 'MISSED  ' : 'CAUGHT  '} cache-buster mutant: ${label}`);
  }

  /* changedLines: one hunk that bumps two preload hrefs and adds one between them has changed
     exactly the added line; a rewritten line is a change on both sides. */
  const mixed = `${hdr('p.html')}@@ -2,2 +2,3 @@\n-<link href="a.js?v=0.2.22">\n-<link href="b.js?v=0.2.22">\n`
    + '+<link href="a.js?v=0.2.23">\n+<link href="new.js?v=0.2.23">\n+<link href="b.js?v=0.2.23">\n'
    + `${hdr('q.js')}@@ -7 +7 @@\n-const x = 1;\n+const x = 2;\n`;
  const lineChecks = (fn) => {
    const r = fn(mixed);
    const p = r.get('p.html'); const q = r.get('q.js');
    return [
      [!!p && !p.whole && JSON.stringify(p.head) === '[[3,3]]' && !p.base.length, 'a `?v=` bump beside an added line: only the added line changed (head 3)'],
      [!!q && JSON.stringify(q.base) === '[[7,7]]' && JSON.stringify(q.head) === '[[7,7]]', 'a rewritten line changed on both sides (base 7, head 7)'],
    ];
  };
  for (const [ok, label] of lineChecks(changedLines)) { if (!ok) bad++; console.log(`  ${ok ? 'ok      ' : 'FAILED  '} lines: ${label}`); }
  for (const [label, fn] of [
    ['every +/- line is a change (no pairing)', (t) => changedLines(t.replace(/\?v=/g, '?w='))],
    ['a hunk is changed whole', (t) => new Map([...changedLines(t)].map(([k, v]) => [k, { ...v, whole: true }]))],
  ]) {
    const missed = lineChecks(fn).every(([ok]) => ok);
    if (missed) bad++;
    console.log(`  ${missed ? 'MISSED  ' : 'CAUGHT  '} lines mutant: ${label}`);
  }

  bad += await lineViewSelftest();
  bad += await rulesFromSelftest();

  /* The CLI, end to end: a skipped proof prints why and exits 0 without running; a
     touched proof runs and its exit code comes back; the plan is cached per job. */
  const dir = mkdtempSync(join(tmpdir(), 'hr-mutant-gate-'));
  try {
    const probe = join(dir, 'probe-guard.mjs');
    writeFileSync(probe, 'process.exit(process.argv.includes("--mutate") ? 7 : 3);\n');
    /* HERMETIC: the child gets this process's env minus the runner's own (GITHUB_*, RUNNER_*, ACTIONS_*, CI, HR_*), and each case
       sets what it reads. On GitHub they leaked in: GITHUB_REPOSITORY made the stand-in release run below a fork's, so the base
       fell back and the case was red there only (release/v0.2.143, run 44826074129); green here said nothing of GitHub. */
    const RUNNER_ENV = /^(?:GITHUB_|RUNNER_|ACTIONS_|HR_)|^CI$/i;
    const hermetic = () => Object.fromEntries(Object.entries(process.env).filter(([k]) => !RUNNER_ENV.test(k)));
    const env = (extra = {}) => ({ ...hermetic(), GITHUB_ACTIONS: 'true', GITHUB_EVENT_NAME: 'push', GITHUB_REF_NAME: 'release/v0.0.0', GITHUB_REPOSITORY: 'selftest/hearthrise',
      GITHUB_SHA: 'selftest', RUNNER_TEMP: dir, HR_MUTANT_GATE: '', HR_RELEASE_PROOFS: '', ...extra });
    const node = (args, e) => spawnSync(process.execPath, args, { cwd: ROOT, encoding: 'utf8', env: e });
    const cli = (args, e) => node([fileURLToPath(import.meta.url), ...args], e);
    /* A stand-in diff or history is an ARGUMENT of gate(), which no environment variable can be: a driver hands it over.
       stand: { files?, history?, runs? (GitHub's rows of this branch, or of the releases), jobs? (run id -> { job: conclusion }) } */
    const driver = join(dir, 'driver.mjs');
    writeFileSync(driver, "import { readFileSync } from 'node:fs';\n"
      + `import { gate } from ${JSON.stringify(import.meta.url)};\n`
      + 'const [file, ...argv] = process.argv.slice(2);\nconst s = JSON.parse(readFileSync(file, "utf8"));\n'
      + 'const get = (path) => { const m = /runs\\/(\\d+)\\/jobs/.exec(path); const r = m && (s.runs || []).find((x) => String(x.id) === m[1]);\n'
      + '  return m ? { jobs: Object.entries((s.jobs || {})[m[1]] || {}).map(([name, conclusion]) => ({ name, conclusion, status: "completed", run_id: r.id, head_sha: r.head_sha })) } : { workflow_runs: s.runs || [] }; };\n'
      + 'process.exit(gate(argv, process.env, { stand: { files: s.files, history: s.history, get } }));\n');
    let nth = 0;
    const gated = (args, stand, e = {}) => { const f = join(dir, `stand-${++nth}.json`); writeFileSync(f, JSON.stringify(stand)); return node([driver, f, ...args], env({ GITHUB_SHA: `selftest-${nth}`, ...e })); };
    const probeKey = probe.replace(/\\/g, '/');
    const REPO = { full_name: 'selftest/hearthrise' };
    const row = (id, sha, branch, conclusion = 'success') => ({ id, head_sha: sha, head_branch: branch, path: WORKFLOW_PATH, event: 'push', status: 'completed', conclusion,
      created_at: new Date(Date.UTC(2026, 10, 1) + id * 60000).toISOString(), repository: REPO, head_repository: REPO });
    /* a scratch repository that is its own origin: the real git, the real fetches, nothing cloned */
    const scratch = (name) => {
      const at = join(dir, name);
      const g = (...a) => { const r = spawnSync('git', a, { cwd: name ? at : dir, encoding: 'utf8' }); if (r.status !== 0) throw Object.assign(new Error(`git ${a.join(' ')}: ${r.stderr}`), { harness: true }); return r.stdout.trim(); };
      mkdirSync(at); g('init', '-q', '-b', 'main');
      for (const [k, v] of [['user.email', 'selftest@example.test'], ['user.name', 'selftest'], ['commit.gpgsign', 'false'], ['core.autocrlf', 'false']]) g('config', k, v);
      g('remote', 'add', 'origin', at);
      const commit = (files, msg) => { for (const [rel, text] of Object.entries(files)) { mkdirSync(dirname(join(at, rel)), { recursive: true }); writeFileSync(join(at, rel), text); } g('add', '-A'); g('commit', '-qm', msg); return g('rev-parse', 'HEAD'); };
      return { at, g, commit, env: { GIT_DIR: join(at, '.git') } };
    };
    /* STEPS MOVED's scratch repository (made once, for the arms below). */
    let steps = null;
    const stepRepo = () => {
      if (steps) return steps;
      const r = scratch('steps');
      const A = 'tests/probe-a.mjs'; const C = 'tests/probe-c.mjs';
      const step = (name, guard) => `      - name: ${name}\n        if: \${{ !cancelled() }}\n        run: |\n          node ${guard}\n          node tools/mutant-gate.mjs node ${guard} --mutate\n`;
      const job = (id, body) => `  ${id}:\n    runs-on: ubuntu-latest\n    timeout-minutes: 30\n\n    steps:\n      - uses: actions/checkout@v4\n${body}`;
      const wf = (x, y, extra = '', n = '') => `name: smoke\non:\n  push:\n\nenv:\n  HR_RELEASE_PROOFS: nightly-only\n${extra}\njobs:\n${job('x', x)}\n${job('y', y)}\n`
        + `${job('z', '      - name: Nightly gate\n        run: node tools/mutant-gate.mjs --nightly-gate\n')}\n${job('n', n).replace('    timeout', "    if: ${{ github.event_name == 'schedule' }}\n    timeout")}`;
      const [SA, SC] = [step('Probe A', A), step('Probe C', C)];
      const root = r.commit({ [WORKFLOW_PATH]: wf(SA, SC) }, 'root');
      r.g('checkout', '-q', '-b', 'release/v0.0.2'); const green = r.commit({ 'green.txt': 'green' }, 'green');
      const push = (name, files) => { r.g('checkout', '-q', '-b', name, green); return r.commit(files, name); };
      const at = { move: push('h-move', { [WORKFLOW_PATH]: wf(SA + SC, '') }), env: push('h-env', { [WORKFLOW_PATH]: wf(SA + SC, '', "  HR_PG_MAX_CONNECTIONS: '100'\n") }),
        gate: push('h-gate', { [SELF]: '// another gate\n' }), lost: push('h-lost', { [WORKFLOW_PATH]: wf(SA, '', '', SC) }) };
      /* the probes the steps hold, beside the scratch checkout the gate spawns them from: C says whether it got a scope */
      const cwd = join(dir, 'probes'); mkdirSync(join(cwd, 'tests'), { recursive: true });
      writeFileSync(join(cwd, A), 'process.exit(process.argv.includes("--mutate") ? 7 : 3);\n'); writeFileSync(join(cwd, C), 'process.exit(process.env.HR_MUTANT_SCOPE ? 5 : 6);\n');
      /* one push of job x: HEAD at `sha`, the branch's green run 4 at GREEN, the last sweep green for x unless told otherwise; `rehearse`:
         a lane's dispatch of GREEN..sha instead (no history read, as on GitHub) */
      const run = (sha, guard, { nightly = 'success', proofs = 'nightly-only', rehearse = false, first = false } = {}) => {
        r.g('checkout', '-q', sha);
        const f = join(dir, `stand-${++nth}.json`);
        writeFileSync(f, JSON.stringify({ history: { nightly: { at: new Date().toISOString(), id: 5, sha: root, jobs: { x: nightly, y: 'success', z: 'success', n: 'success' } } }, runs: first ? [] : [row(4, green, 'release/v0.0.2')], jobs: { 4: { x: 'success' } } }));
        return spawnSync(process.execPath, [driver, f, 'node', guard, '--mutate'], { cwd, encoding: 'utf8', env: env({ GITHUB_SHA: sha, GITHUB_JOB: 'x', ...r.env, GITHUB_REF_NAME: 'release/v0.0.2', GITHUB_RUN_ID: `9${nth}`, HR_RELEASE_PROOFS: proofs,
          ...(rehearse ? { GITHUB_EVENT_NAME: 'workflow_dispatch', GITHUB_REF_NAME: 'lane/x', HR_MUTANT_GATE_RANGE: `${green}..${sha}` } : {}) }) });
      };
      steps = { root, green, A, C, at, run };
      return steps;
    };
    const checks = [
      ['an untouched proof is skipped, says why, exits 0', () => {
        const r = gated(['node', probe, '--mutate'], { files: [] });
        return r.status === 0 && /SKIP .*not touched by this diff/.test(r.stdout);
      }],
      ['a touched proof runs and its exit code comes back', () => {
        const r = gated(['node', probe, '--mutate'], { files: [probeKey] });
        return r.status === 7 && /RUN .*touched: changed/.test(r.stdout);
      }],
      ['a plain run on an empty diff runs', () => gated(['node', probe], { files: [] }).status === 3],
      ['the nightly runs the untouched proof', () => gated(['node', probe, '--mutate'], { files: [] }, { GITHUB_EVENT_NAME: 'schedule' }).status === 7],
      ['a gated run hands the guard its diff (HR_MUTANT_SCOPE); the nightly hands none', () => {
        const sp = join(dir, 'probe-scope.mjs');
        writeFileSync(sp, 'import { readFileSync } from "node:fs";\nconst p = process.env.HR_MUTANT_SCOPE;\n'
          + 'process.exit(!p ? 6 : JSON.parse(readFileSync(p, "utf8")).changed.length === 1 ? 5 : 4);\n');
        const k = sp.replace(/\\/g, '/');
        return gated(['node', sp, '--mutate'], { files: [k] }).status === 5
          && gated(['node', sp, '--mutate'], { files: [k] }, { GITHUB_EVENT_NAME: 'schedule', HR_MUTANT_SCOPE: join(dir, 'stale.json') }).status === 6;
      }],
      ['a test hook set on a push is refused: the real CLI runs every proof and says which', () => TEST_HOOKS.every((k) => {
        const r = cli(['node', probe, '--mutate'], env({ [k]: '', GITHUB_SHA: `selftest-${k}` }));
        return r.status === 7 && new RegExp(`full sweep: ${k} is set`).test(r.stdout);
      })],
      ['a job the last nightly left red runs an untouched proof; another job skips it', () => {
        const history = { nightly: { at: new Date().toISOString(), id: 5, jobs: { 'red-job': 'failure', 'other-job': 'success' } } };
        const red = gated(['node', probe, '--mutate'], { files: [], history }, { GITHUB_JOB: 'red-job' });
        const other = gated(['node', probe, '--mutate'], { files: [], history }, { GITHUB_JOB: 'other-job' });
        return red.status === 7 && /did not prove job red-job green/.test(red.stdout) && other.status === 0 && /SKIP/.test(other.stdout);
      }],
      ['a job the last nightly never ran runs an untouched proof', () => {
        const r = gated(['node', probe, '--mutate'], { files: [], history: { nightly: { at: new Date().toISOString(), id: 5, jobs: { 'other-job': 'success' } } } }, { GITHUB_JOB: 'new-job' });
        return r.status === 7 && /did not prove job new-job green \(not in that sweep\)/.test(r.stdout);
      }],
      ['a job the last nightly left red, green in full since, skips an untouched proof; with none it runs', () => {
        const nightly = { at: new Date(Date.now() - 3600e3).toISOString(), id: 5, jobs: { 'red-job': 'failure' } };
        const fullGreen = { id: 88, sha: 'a', branch: 'release/v0.0.1', at: new Date(Date.now() - 600e3).toISOString() };
        const swept = gated(['node', probe, '--mutate'], { files: [], history: { nightly, fullGreen } }, { GITHUB_JOB: 'red-job' });
        const not = gated(['node', probe, '--mutate'], { files: [], history: { nightly } }, { GITHUB_JOB: 'red-job' });
        return swept.status === 0 && /went green in full in run 88/.test(swept.stdout) && /SKIP/.test(swept.stdout) && not.status === 7;
      }],
      ['main skips a proof a release run proved of this commit; its plain run still runs', () => {
        const stand = { files: [probeKey], history: { nightly: { at: new Date().toISOString(), id: 5, jobs: {} }, proved: { id: 77, branch: 'release/v0.0.1' } } };
        const e = { GITHUB_REF_NAME: 'main', GITHUB_JOB: 'x' };
        const proof = gated(['node', probe, '--mutate'], stand, e);
        return proof.status === 0 && /SKIP .*run 77 on release\/v0\.0\.1 proved this exact commit/.test(proof.stdout) && gated(['node', probe], stand, e).status === 3;
      }],
      ['a release main already holds is measured from the previous release, not swept in full (v0.2.141, run 44508243045)', () => {
        /* a scratch repository: root -> the previous release (green) -> this release, and main already at this release */
        const s = scratch('retry'); const wf = { [WORKFLOW_PATH]: `name: smoke\n\njobs:\n  x:\n    steps:\n      - name: p\n        run: node tools/mutant-gate.mjs node tests/probe-a.mjs --mutate\n` };
        s.commit({ ...wf, 'root.txt': 'r' }, 'root');
        const prev = s.commit({ 'previous-release.txt': 'p' }, 'previous');
        const head = s.commit({ 'this-release.txt': 't' }, 'this');
        mkdirSync(join(dir, 'retry-cwd', 'tests'), { recursive: true }); writeFileSync(join(dir, 'retry-cwd', 'tests', 'probe-a.mjs'), 'process.exit(7);\n');
        const f = join(dir, 'retry.json');
        writeFileSync(f, JSON.stringify({ history: { nightly: { at: new Date().toISOString(), id: 5, sha: prev, jobs: { x: 'success' } } }, runs: [row(4, prev, 'release/v0.0.2')], jobs: { 4: { x: 'failure' } } }));
        const r = spawnSync(process.execPath, [driver, f, 'node', 'tests/probe-a.mjs', '--mutate'], { cwd: join(dir, 'retry-cwd'), encoding: 'utf8',
          env: env({ GITHUB_SHA: head, GITHUB_JOB: 'x', ...s.env, GITHUB_REF_NAME: 'release/v0.0.2', GITHUB_RUN_ID: '9' }) });
        return r.status === 0 && r.stdout.includes(`base ${prev.slice(0, 9)} (the previous release`) && /1 changed file/.test(r.stdout) && /SKIP/.test(r.stdout);
      }],
      ['nightly-only: a release re-proves what its guard side moved, and leaves src to the nightly; plain-only neither; switched off, both', () => {
        const HL = `${GATE_PREFIX}node tests/hunt-live.mjs --mutate`, CB = `${GATE_PREFIX}node tests/client-boot.mjs --mutate`;
        const plan = (files, sw) => planFor({ GITHUB_ACTIONS: 'true', GITHUB_EVENT_NAME: 'push', GITHUB_REF_NAME: 'release/v0.0.0', RUNNER_TEMP: dir,
          GITHUB_SHA: 'selftest-only', HR_RELEASE_PROOFS: sw }, { stand: { files: [files] } });
        const runs = (files, sw, cmd) => decide(cmd, plan(files, sw)).run;
        return !runs('src/hunt-view/live-engine.js', 'nightly-only', HL) && runs('src/hunt-view/live-engine.js', '', HL)
          && runs('tests/hunt-live.mjs', 'nightly-only', HL) && runs('tests/_chrome.mjs', 'nightly-only', CB) && !runs('tests/hunt-live.mjs', 'plain-only', HL)
          && /proved by the nightly sweep/.test(gated(['node', probe, '--mutate'], { files: ['src/a.js'] }, { HR_RELEASE_PROOFS: 'nightly-only' }).stdout);
      }],
      ['--nightly-gate: red when the sweep cannot be read under nightly-only, open when switched off', () => {
        const e = (sw) => env({ HR_RELEASE_PROOFS: sw, GITHUB_REPOSITORY: 'selftest/none', HR_GATE_URL: 'x', GIT_DIR: join(dir, 'not-a-repo') });
        const on = nightlyGate(e('nightly-only'), { history: { nightlyError: 'HTTP 502' } }); const off = nightlyGate(e(''), { history: { nightlyError: 'HTTP 502' } });
        return !on.ok && /could not be read/.test(on.why) && off.ok && /nothing to gate/.test(off.why);
      }],
      ['a push whose base cannot be found fails safe to the full sweep', () => {
        const r = gated(['node', probe, '--mutate'], { history: { nightly: { at: new Date().toISOString(), id: 5, jobs: { x: 'success' } } } },
          { GITHUB_JOB: 'x', GITHUB_EVENT_PATH: join(dir, 'missing.json'), GITHUB_REF_NAME: 'main', GIT_DIR: join(dir, 'not-a-repo') });
        return r.status === 7 && /fail safe/.test(r.stdout);
      }],
      /* STEPS MOVED, end to end, on the real git: main at ROOT, a release branch green for job x at GREEN, and four pushes on it (a step
         moved from job y to job x; that move plus an env: line; an edit of this gate; a step moved to a job a push does not run). The
         gate runs the two probe guards the steps hold: A, which stayed in x, and C, which moved (6 = it ran with no mutant scope). */
      ['STEPS MOVED: a step-only move keeps the green base and re-proves only the moved step, in full', () => {
        const s = stepRepo(); const c = s.run(s.at.move, s.C); const a = s.run(s.at.move, s.A);
        return c.status === 6 && c.stdout.includes(`base ${s.green.slice(0, 9)} (job x was green here in run 4; 1 step(s) of this job moved`)
          && /RUN .*re-proved in full: smoke\.yml's step "Probe C" moved here from job y/.test(c.stdout) && a.status === 0 && /SKIP .*not touched by this diff/.test(a.stdout);
      }],
      ['STEPS MOVED: the first push of the branch re-proves it too, measured from main', () => {
        const s = stepRepo(); const c = s.run(s.at.move, s.C, { first: true }); const a = s.run(s.at.move, s.A, { first: true });
        return c.status === 6 && c.stdout.includes(`base ${s.root.slice(0, 9)} (the merge base`) && /re-proved in full/.test(c.stdout) && a.status === 0;
      }],
      ['STEPS MOVED: an env: line beside the move is the full sweep', () => {
        const s = stepRepo(); const c = s.run(s.at.env, s.C); const a = s.run(s.at.env, s.A);
        return c.status === 6 && a.status === 7 && /full sweep: more than guard steps changed in smoke\.yml \(" +HR_PG_MAX_CONNECTIONS/.test(a.stdout);
      }],
      ['STEPS MOVED: an edit of the gate itself is the full sweep', () => {
        const s = stepRepo(); const a = s.run(s.at.gate, s.A);
        return a.status === 7 && /full sweep: the gate itself changed \(tools\/mutant-gate\.mjs\)/.test(a.stdout);
      }],
      ['STEPS MOVED: a step moved to a job a push does not run is the full sweep, and a green proof of it is red', () => {
        const s = stepRepo(); const zero = join(dir, 'probes', 'tests', 'probe-a.mjs'); const was = readFileSync(zero, 'utf8'); writeFileSync(zero, 'process.exit(0);\n');
        try { const a = s.run(s.at.lost, s.A); return a.status === 1 && /full sweep/.test(a.stdout) && /RED .*no longer runs 2 command/.test(a.stderr); } finally { writeFileSync(zero, was); }
      }],
      ['STEPS MOVED: a nightly that left the job red still runs every proof in it', () => {
        const s = stepRepo(); const a = s.run(s.at.move, s.A, { nightly: 'failure' });
        return a.status === 7 && /full sweep: the last nightly \(5\) did not prove job x green/.test(a.stdout);
      }],
      ['STEPS MOVED: under plain-only the moved step is re-proved all the same', () => {
        const s = stepRepo(); const c = s.run(s.at.move, s.C, { proofs: 'plain-only' }); const a = s.run(s.at.move, s.A, { proofs: 'plain-only' });
        return c.status === 6 && a.status === 0;
      }],
      ['STEPS MOVED: a rehearsal of GREEN..the move is planned as a push from that green (the moved step in full); of GREEN..the env: edit, as the full sweep', () => {
        const s = stepRepo(); const c = s.run(s.at.move, s.C, { rehearse: true }); const a = s.run(s.at.move, s.A, { rehearse: true }); const e = s.run(s.at.env, s.A, { rehearse: true });
        return c.status === 6 && /a rehearsal of/.test(c.stdout) && a.status === 0 && e.status === 7 && /full sweep: more than guard steps changed/.test(e.stdout);
      }],
    ];
    for (const [label, fn] of checks) {
      const ok = fn();
      if (!ok) bad++;
      console.log(`  ${ok ? 'ok      ' : 'FAILED  '} CLI: ${label}`);
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }

  console.log(`\n  ${bad ? `${bad} check(s) FAILED` : `all ${mutants.length} mutants caught, the CLI holds end to end`}`);
  return bad ? 1 : 0;
}

if (isMain(import.meta.url)) {
  const argv = process.argv.slice(2);
  let code;
  try {
    if (argv[0] === 'node' || argv[0] === 'bash') code = gate(argv);
    else if (argv.includes('--selftest')) code = await selftest();
    else if (argv.includes('--nightly-gate')) code = nightlyStep(process.env);
    else if (argv[0] === '--plan') { planFor(process.env); code = 0; }   /* tools/ci-slot.sh: the job's one plan, before its steps start side by side */
    else if (argv.includes('--explain')) code = explain(argv);
    /* loaded here only: no gating decision reads it, so it is not the gate's own (workflow-delta GATE_OWN) */
    else if (argv[0] === '--rules-from') code = (await import('./lib/rules-from.mjs')).rulesFrom(argv.slice(1), { root: ROOT });
    else { console.error('usage: node tools/mutant-gate.mjs node <guard> --mutate … | --explain [--base REF | --files a,b] [--all] | --selftest | --rules-from <run log> tests/<guard>.mjs'); code = 2; }
  } catch (e) {
    console.error(`mutant-gate: ${e.message}`);
    code = e.harness ? 2 : 1;
  }
  process.exit(code);
}
