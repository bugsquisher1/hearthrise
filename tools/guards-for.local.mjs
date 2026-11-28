// tools/guards-for.local.mjs — which tests does THIS diff touch, and are they green? (CLAUDE.md §3.3:
// "run locally only the guards the diff touches"). Run in a lane worktree.
//
//   node tools/guards-for.local.mjs              list the tests for the lane's own diff (its base below) + uncommitted changes
//   node tools/guards-for.local.mjs --run        run them one at a time, print only reds (last lines) + a tally, then the
//                                                proofs a RELEASE runs for this diff (no browser), and name the ones it skipped
//   node tools/guards-for.local.mjs --run --proofs     every proof the diff touches, as before 2026-11-21 (the nightly's share too)
//   node tools/guards-for.local.mjs --run --pages      with the page guards' proofs (one Chrome, a minute a mutant)
//   node tools/guards-for.local.mjs --run --no-proofs  the plain tests only (a quick loop while editing)
//   node tools/guards-for.local.mjs --remote     run this PUSHED branch's plan on GitHub instead of this PC: the whole matrix's
//                                                plain guards + the proofs a release would run for the lane's own diff. It ends at the
//                                                dispatch, so it EXITS 3: nothing is judged yet
//   node tools/guards-for.local.mjs --remote --wait [RUN]   the same (or RUN, already dispatched), ending with that run's own verdict
//                                                (about 30 min; start it in the background)
//   node tools/guards-for.local.mjs --base X     diff against X (default: the nearest of origin/set/v*, next and main)
//   node tools/guards-for.local.mjs --selftest
//
// THE EXIT CODE IS THE VERDICT (2026-11-28; tools/lib/run-verdict.mjs decides it, for --run and --remote alike):
//   0 everything it was asked for was judged, and green · 1 a red · 2 the run could not be made
//   3 nothing red, but something was NOT JUDGED: the list is the last thing printed. Report it as not judged, never as green.
// Not judged: a test past the 900 s cap or killed, an empty test list, every test run before the tree moved under it, a proof past its
// limit, a page guard's proof without --pages, proofs over uncommitted changes, a GitHub run not finished or of another commit.
//
// A test is picked when it changed itself, when its source names a changed file's basename, or when
// it imports a picked helper; migrations add the replay guards. The rule is tools/lib/guard-deps.mjs.
// Not a substitute for the GitHub run; a shortlist so a lane doesn't run all 240 files to check a 3-file fix.
//
// THE PROOFS (lane r-green-first, 2026-11-07): a lane whose change moved a mutant's anchor is the one that should find it, so
// --run ran every proof the diff touched (tools/mutant-gate.mjs's selection, through tools/preflight.local.mjs --proofs).
// LANES RUN LIGHT (Tyler 2026-11-21, after the 11-19 "nightly only" ruling): a release now proves only the guards whose own
// side moved (smoke.yml HR_RELEASE_PROOFS=nightly-only; the nightly sweep proves the rest), yet lanes kept running the rest
// here, eight at once on one PC (a 30-min browser --mutate, a 1,042 s schema-drift --mutate). So --run now proves exactly what
// a release proves of the lane's diff: preflight --proofs --as-release, which reads the switch from smoke.yml and filters the
// diff with mutant-gate.mjs's releaseScope (one rule, three callers), and names every touched proof it left to the nightly.
// --proofs is the old full run. --remote hands the same plan to GitHub: a workflow_dispatch rehearsal of the lane's own range
// (its base's merge base..HEAD), which the gate scopes by the same switch: never wider than a release.
// The proofs read COMMITTED files, as GitHub does: commit first.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { changedFiles, guardSources, touchedBy, importsOf } from './lib/guard-deps.mjs';
import { EXIT, ending, proofsOutcome, runVerdict, verdictLines, remoteVerdict, treeState, movedSince } from './lib/run-verdict.mjs';
import { isMain } from '../tests/_is-main.mjs';

/* The mapping is shared with tools/mutant-gate.mjs (CI's --mutate/--selftest gate): one rule, two callers. */
/* Never scheduled here, whatever the diff touches: run-ci-local is a way to reproduce a GitHub red, not a gate
   (CLAUDE.md §3.3), and on 2026-11-11 six lanes ran it at once because their diffs touched CI files. */
export const NEVER_SCHEDULED = Object.freeze(['tests/run-ci-local.mjs']);
/* NOT A CI TEST (2026-11-23, lane/ci-reds-orphans): a file tests/guards-unregistered.json names under `guards` is one no workflow
   runs (guard-hygiene RULE 3 keeps that true), by hand only: the *-world.mjs walks (minutes each, a browser and the replayed chain)
   and the retired T-03 party-class-xp-line. Lanes read their reds as the set's; they are named, never run, here. A
   `being-registered` entry is on its way into CI and still runs. */
export function byHandTools(root = process.cwd()) {
  try {
    const g = JSON.parse(readFileSync(join(root, 'tests/guards-unregistered.json'), 'utf8')).guards || {};
    return new Set(Object.entries(g).filter(([f, v]) => !f.startsWith('$') && v && v.disposition !== 'being-registered').map(([f]) => `tests/${f}`));
  } catch { return new Set(); }
}
export const pickTests = (entries, byHand = new Set()) => new Map([...entries]
  .filter(([t]) => t.startsWith('tests/') && !basename(t).startsWith('_') && !NEVER_SCHEDULED.includes(t) && !byHand.has(t)));

/** preflight.local.mjs's argv for this run's proofs, or null for none. The default is --as-release; --proofs is the old run. Pure. */
export function proofArgs(argv, base) {
  if (argv.includes('--no-proofs')) return null;
  return ['--proofs', '--plant', '--base', base, ...(argv.includes('--proofs') ? [] : ['--as-release']), ...(argv.includes('--pages') ? ['--pages'] : [])];
}

/* A base a lane can be cut from: a set, next, or main, on origin. Never the lane's own pushed branch (its merge base is HEAD). */
export const BASE_REF = /^origin\/(set\/v[\w.-]+|next|main)$/;
/**
 * The lane's base: the candidate whose merge base with HEAD is nearest (fewest commits to HEAD); on a tie the earlier candidate wins
 * (upstream, then the newest sets, next, main). Pure.
 * A ref whose TIP is HEAD is the nearest base there is (0 commits): the lane has not committed yet, so its diff is the worktree's.
 * (Until 2026-11-23 "a ref that holds HEAD is no base" skipped it, so a lane fresh from the set fell past the set and next to main,
 * whose diff is the whole set: 2,359 files, 473 tests.) A ref that holds HEAD and moved on (it took the lane in) is read as it stood
 * before (laneBase, firstWithout); one that could not be is no base.
 * @param {{ ref: string, tip?: string, mergeBase: string|null, ahead: number }[]} cands
 */
export function nearestBase(cands, head) {
  let best = null;
  for (const c of cands) {
    if (!BASE_REF.test(c.ref) || !c.mergeBase || !Number.isFinite(c.ahead)) continue;
    if (c.mergeBase === head && c.tip !== head) continue;
    if (!best || c.ahead < best.ahead) best = c;
  }
  return best;
}

/**
 * The newest commit of a first-parent line (newest first) that does NOT hold HEAD, by `holds(sha)`, or null when every commit holds it.
 * Holding HEAD is true for a prefix of the line (a descendant of a commit that holds HEAD holds it too), so it bisects. Pure.
 */
export function firstWithout(chain, holds) {
  if (!chain.length || holds(chain[chain.length - 1])) return null;
  if (!holds(chain[0])) return chain[0];
  let lo = 0, hi = chain.length - 1;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (holds(chain[mid])) lo = mid; else hi = mid; }
  return chain[hi];
}

/** Why --remote must not dispatch, or null. Pure. */
export function remoteRefusal({ branch, head, remoteSha, base }) {
  if (!branch || branch === 'HEAD') return 'HEAD is detached: check out the lane\'s branch first';
  if (/^(main|next)$|^release\/|^set\//.test(branch)) return `${branch} is not a lane branch: its runs are the Coordinator's (a push to release/** or next is gated already)`;
  if (!remoteSha) return `${branch} is not on origin: push it first (git push -u origin ${branch}); GitHub runs what origin holds`;
  if (remoteSha !== head) return `origin/${branch} is at ${remoteSha.slice(0, 9)} and HEAD at ${head.slice(0, 9)}: push first (git push origin ${branch}); GitHub runs what origin holds`;
  if (!/^[0-9a-f]{40}$/.test(base || '') || !/^[0-9a-f]{40}$/.test(head || '')) return 'no base commit: pass --base <origin/set/vX.Y.Z>';
  if (base === head) return 'the base already holds HEAD: there is nothing of the lane\'s to prove';
  return null;
}

/** The flags this tool takes. A flag it does not know is refused (exit 2): "--proof" for "--proofs" ran the light plan and read as the full one. */
const FLAGS = ['--run', '--proofs', '--no-proofs', '--pages', '--remote', '--wait', '--base', '--selftest'];
export const unknownFlags = (argv) => argv.filter((a) => a.startsWith('-') && !FLAGS.includes(a));

/** gh's argv for the dispatch: a rehearsal of the lane's own range (tools/mutant-gate.mjs decideMode), never the full sweep. Pure. */
export const dispatchArgs = (branch, base, head) => ['workflow', 'run', 'smoke.yml', '--ref', branch, '-f', `rehearse_range=${base}..${head}`];

/** The run that dispatch started: a workflow_dispatch of smoke.yml on this head that was not listed before it. Pure. */
export function pickRun(runs, { head, before }) {
  return (runs || []).filter((r) => r.headSha === head && r.event === 'workflow_dispatch' && !before.has(String(r.databaseId)))
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))[0] || null;
}

// ── the git and gh side ──────────────────────────────────────────────────────
const git = (args) => {
  const r = spawnSync('git', args, { encoding: 'utf8', maxBuffer: 1e8 });
  return r.status === 0 ? r.stdout.trim() : null;
};
const GH = process.env.HR_GH || (existsSync('C:/Program Files/GitHub CLI/gh.exe') ? 'C:/Program Files/GitHub CLI/gh.exe' : 'gh');
const gh = (args) => spawnSync(GH, args, { encoding: 'utf8', maxBuffer: 1e8 });

/* The candidates as git sees them; `at` is what the diff reads from (the ref, or the commit it stood at before it took the lane in). */
function laneBase(head) {
  const up = git(['rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{upstream}']) || '';
  /* only the version sets (a set named otherwise, origin/set/wave1, sorted first and took one of the six) */
  const sets = (git(['for-each-ref', '--sort=-version:refname', '--count=6', '--format=%(refname:short)', 'refs/remotes/origin/set/v*']) || '').split('\n').filter(Boolean);
  const refs = [...new Set([up, ...sets, 'origin/next', 'origin/main'].filter((r) => BASE_REF.test(r)))];
  const ahead = (mb) => (mb ? Number(git(['rev-list', '--count', `${mb}..HEAD`])) : NaN);
  const holds = (c) => spawnSync('git', ['merge-base', '--is-ancestor', head, c], { encoding: 'utf8' }).status === 0;
  const cands = refs.map((ref) => {
    const tip = git(['rev-parse', ref]);
    const mergeBase = git(['merge-base', ref, 'HEAD']);
    if (mergeBase !== head || tip === head) return { ref, tip, at: ref, mergeBase, ahead: ahead(mergeBase) };
    /* the ref took the lane in and moved on: read it as it stood before, so the lane's own commits are its diff */
    const chain = (git(['rev-list', '--first-parent', '--max-count=5000', ref]) || '').split('\n').filter(Boolean);
    const was = firstWithout(chain, holds);
    const mb = was ? git(['merge-base', was, 'HEAD']) : null;
    return was ? { ref, tip, at: was, mergeBase: mb, ahead: ahead(mb), before: true } : { ref, tip, at: ref, mergeBase, ahead: NaN };
  });
  return nearestBase(cands, head);
}

/* --remote --wait: how often GitHub is read, and for how long (the run's jobs time out long before). */
const WATCH_EVERY_MS = 60000;
const WATCH_MAX_MS = 3 * 3600000;
const LOST_READS = 10;   // GitHub unreadable this many times in a row: not judged

/** Wait for a GitHub run to end: its view, or the last one read when it has not. */
function watchRun(id, d) {
  let view = null, lost = 0;
  for (const t0 = d.now(); ; d.sleep(WATCH_EVERY_MS)) {
    const r = d.gh(['run', 'view', String(id), '--json', 'status,conclusion,headSha']);
    let v = null;
    if (r.status === 0) { try { v = JSON.parse(r.stdout); } catch { /* read again */ } }
    if (v) { view = v; lost = 0; } else if (++lost >= LOST_READS) return null;
    if (view && view.status === 'completed') return view;
    if (d.now() - t0 >= WATCH_MAX_MS) return view;
  }
}

function remote(base, args, d) {
  const { git, gh, log, err } = d;
  const branch = git(['rev-parse', '--abbrev-ref', 'HEAD']);
  const head = git(['rev-parse', 'HEAD']);
  const dirty = () => !!(git(['status', '--porcelain']) || '').trim();
  /* the verdict of run `id` as GitHub has it (`view`), its words last */
  const end = (id, view) => {
    const { code, why } = d.verdicts.remoteVerdict(view, { sha: head, head: git(['rev-parse', 'HEAD']), dirty: dirty() });
    log(`guards-for --remote: EXIT ${code}: GitHub run ${id}: ${why}`);
    if (code === EXIT.red) log(`  the red:  "${GH}" run view ${id} --log-failed`);
    if (code === EXIT.unjudged) { log('NOT JUDGED (1):'); log(`  GitHub run ${id}: ${why}. Wait for it:  node tools/guards-for.local.mjs --remote --wait ${id}`); }
    return code;
  };
  const wait = args.includes('--wait');
  const given = wait ? args[args.indexOf('--wait') + 1] : null;
  if (given && /^\d+$/.test(given)) return end(given, watchRun(given, d));
  const ls = branch && branch !== 'HEAD' ? git(['ls-remote', 'origin', `refs/heads/${branch}`]) : null;
  const remoteSha = ls ? ls.split(/\s+/)[0] : null;
  const baseSha = git(['merge-base', base, 'HEAD']);
  const no = remoteRefusal({ branch, head, remoteSha, base: baseSha });
  if (no) { err(`guards-for --remote: REFUSED: ${no}`); return EXIT.harness; }
  if (dirty()) log('guards-for --remote: uncommitted changes here are NOT in the run (GitHub runs the pushed commit)');
  const list = () => {
    const r = gh(['run', 'list', '--workflow', 'smoke.yml', '--branch', branch, '--event', 'workflow_dispatch', '--limit', '20', '--json', 'databaseId,headSha,event,createdAt,url,status']);
    if (r.status !== 0) throw new Error(`gh run list: ${(r.stderr || r.error?.message || '').trim().split('\n')[0]}`);
    return JSON.parse(r.stdout || '[]');
  };
  let before;
  try { before = new Set(list().map((r) => String(r.databaseId))); } catch (e) { err(`guards-for --remote: ${e.message} (gh: ${GH}; set HR_GH to its path)`); return EXIT.harness; }
  const dispatch = dispatchArgs(branch, baseSha, head);
  log(`guards-for --remote: ${branch} at ${head.slice(0, 9)}, base ${baseSha.slice(0, 9)} (merge base with ${base})\n  gh ${dispatch.join(' ')}`);
  const sent = gh(dispatch);
  if (sent.status !== 0) { err(`guards-for --remote: the dispatch failed: ${(sent.stderr || sent.stdout || '').trim()}`); return EXIT.harness; }
  /* gh prints the run's URL on newer versions; otherwise the new run is found in the list (GitHub lists it within seconds) */
  const said = /https:\/\/\S+\/actions\/runs\/(\d+)/.exec(`${sent.stdout}${sent.stderr}`);
  let found = said ? { databaseId: said[1], url: said[0] } : null;
  for (let i = 0; !found && i < 18; i++) {
    d.sleep(5000);
    try { found = pickRun(list(), { head, before }); } catch { /* listed on the next try */ }
  }
  if (!found) { err(`guards-for --remote: dispatched, but no run for ${head.slice(0, 9)} was listed after 90 s: "${GH}" run list --workflow smoke.yml --branch ${branch}`); return EXIT.unjudged; }
  const id = found.databaseId;
  log(`guards-for --remote: run ${id}  ${found.url || ''}`.trimEnd());
  log('  the plain guards of every job + the proofs a release would run for this diff; mutant-gate logs "a rehearsal of <base>..<head>"');
  return end(id, wait ? watchRun(id, d) : { status: 'dispatched', headSha: head });
}

// ── --selftest ───────────────────────────────────────────────────────────────
function selftest() {
  const fails = [];
  const ok = (c, m) => { console.log(`  ${c ? 'ok      ' : 'FAILED  '} ${m}`); if (!c) fails.push(m); };
  const sha = (c) => c.repeat(40);
  const H = sha('f');
  const checks = (impl) => {
    const got = impl.pickTests([['tests/run-ci-local.mjs', 'ci'], ['tests/_helper.mjs', 'x'], ['tests/ci-shape.mjs', 'ci'], ['tools/x.mjs', 'y']]);
    const def = impl.proofArgs(['--run'], 'origin/set/v1');
    const all = impl.proofArgs(['--run', '--proofs', '--pages'], 'origin/set/v1');
    const cands = [{ ref: 'origin/lane/x', mergeBase: sha('e'), ahead: 0 }, { ref: 'origin/set/v0.2.144', mergeBase: sha('a'), ahead: 3 },
      { ref: 'origin/set/v0.2.143', mergeBase: sha('b'), ahead: 9 }, { ref: 'origin/next', mergeBase: sha('a'), ahead: 3 }, { ref: 'origin/main', mergeBase: sha('c'), ahead: 40 }];
    const refuse = (o) => impl.remoteRefusal({ branch: 'lane/c-x', head: H, remoteSha: H, base: sha('a'), ...o });
    const runs = [{ databaseId: 1, headSha: H, event: 'workflow_dispatch', createdAt: '2026-11-21T01:00:00Z' }, { databaseId: 2, headSha: sha('e'), event: 'workflow_dispatch', createdAt: '2026-11-21T01:05:00Z' },
      { databaseId: 3, headSha: H, event: 'workflow_dispatch', createdAt: '2026-11-21T01:04:00Z' }, { databaseId: 4, headSha: H, event: 'push', createdAt: '2026-11-21T01:06:00Z' }];
    const dis = impl.dispatchArgs('lane/c-x', sha('a'), H);
    /* BY THE REAL PATH (2026-11-23): an edit to tools/balance-program/levers/world.mjs pulled every tests/*-world.mjs (they import
       tools/qa/local-world.mjs) into a lane's list, by basename */
    const SRC = new Map([
      ['tests/walk-world.mjs', "import { openWorld } from '../tools/qa/local-world.mjs';\n"],
      ['tests/levers-x.mjs', "import { W } from '../tools/balance-program/levers/world.mjs';\n"],
      ['tests/data-x.mjs', "const s = readFileSync(join(ROOT, 'src/data/world.js'), 'utf8');\n"],
      ['tests/view-x.mjs', "const s = readFileSync(join(ROOT, 'src/world/local-world.js'), 'utf8');\n"],
      ['tests/member-x.mjs', "const m = await import(pathToFileURL(join(SRC, 'core', 'member.js')).href); const t = 'core/member.js';\n"],
      ['tests/fixture-x.mjs', "const f = 'tests/fixtures/member.js';\n"],
      ['tests/tick-x.mjs', 'const f = `${DIR}tick-contract.js`; const g = `${DIR}side-tick-gather.js`;\n'],
      ['tests/probe-x.mjs', "const PROBE = \"import('./tests/activity-seam.mjs').then((m) => m.runAll())\";\n"],
    ]);
    const tb = (f) => [...impl.touched([f], SRC).keys()].sort().join(',');
    const hand = impl.pickTests([['tests/char-wipe-world.mjs', 'x'], ['tests/ci-shape.mjs', 'y']], new Set(['tests/char-wipe-world.mjs']));
    return [
      [tb('tools/balance-program/levers/world.mjs') === 'tests/levers-x.mjs', 'an edit to levers/world.mjs picks its importer only, never a walk importing qa/local-world.mjs'],
      [tb('tools/qa/local-world.mjs') === 'tests/walk-world.mjs', 'an edit to qa/local-world.mjs picks the walk that imports it'],
      [tb('src/data/world.js') === 'tests/data-x.mjs', 'src/data/world.js picks the guard naming it, not one naming src/world/local-world.js'],
      [tb('src/core/member.js') === 'tests/member-x.mjs', 'a literal\'s directories bind as the tail of the real path (core/member.js names src/core/member.js; tests/fixtures/member.js does not)'],
      [tb('services/world-tick/tick-contract.js') === 'tests/tick-x.mjs' && tb('services/world-tick/tick-gather.js') === '',
        'a template\'s fill names a file (${DIR}tick-contract.js); side-tick-gather.js is not tick-gather.js'],
      [tb('tests/activity-seam.mjs') === 'tests/probe-x.mjs', 'a ./ import evaluated from the root (a probe string) still picks its importer'],
      [[...hand.keys()].join(',') === 'tests/ci-shape.mjs', 'a by-hand tool (tests/guards-unregistered.json) is named, never run'],
      [[...got.keys()].join(',') === 'tests/ci-shape.mjs', 'run-ci-local is never scheduled'],
      [def.includes('--as-release') && def.includes('--plant') && def[def.indexOf('--base') + 1] === 'origin/set/v1', '--run proves as a release does (--as-release), against the lane\'s base'],
      [!all.includes('--as-release') && all.includes('--pages') && all.includes('--proofs'), '--proofs is the old run: every touched proof (and --pages passes through)'],
      [impl.proofArgs(['--run', '--no-proofs'], 'b') === null, '--no-proofs runs no proof'],
      [impl.nearestBase(cands, H)?.ref === 'origin/set/v0.2.144', 'the base is the nearest set (a tie keeps the set before next; never the lane\'s own branch)'],
      /* 2026-11-23: a lane fresh from the set (no commit yet, HEAD is the set's tip, and next's) picked main, 1,753 commits back */
      [impl.nearestBase([{ ref: 'origin/set/v0.2.144', tip: H, mergeBase: H, ahead: 0 }, { ref: 'origin/next', tip: H, mergeBase: H, ahead: 0 },
        { ref: 'origin/main', tip: sha('c'), mergeBase: sha('c'), ahead: 1753 }], H)?.ref === 'origin/set/v0.2.144', 'a lane fresh from the set diffs against the set (its tip is HEAD: the nearest), never main'],
      [impl.nearestBase([{ ref: 'origin/set/v1', tip: sha('9'), mergeBase: H, ahead: 0 }, { ref: 'origin/main', tip: sha('c'), mergeBase: sha('c'), ahead: 5 }], H)?.ref === 'origin/main', 'a set that took HEAD in and moved on, unread, is no base'],
      [impl.nearestBase([{ ref: 'origin/set/v1', tip: sha('9'), at: sha('8'), mergeBase: sha('7'), ahead: 3, before: true }, { ref: 'origin/main', tip: sha('c'), mergeBase: sha('c'), ahead: 40 }], H)?.at === sha('8'),
        'a set that took the lane in is read as it stood before (nearer than main)'],
      [impl.firstWithout(['m4', 'm3', 'm2', 'm1', 'm0'], (c) => c === 'm4' || c === 'm3') === 'm2' && impl.firstWithout(['m1', 'm0'], () => true) === null
        && impl.firstWithout(['m1', 'm0'], () => false) === 'm1' && impl.firstWithout(['m9', 'm8', 'm7', 'm6', 'm5', 'm4', 'm3', 'm2'], (c) => c > 'm3') === 'm3',
        'the commit before a ref took the lane in: the newest on its first-parent line that does not hold HEAD'],
      [impl.nearestBase([], H) === null, 'no candidate, no base'],
      [refuse({}) === null, '--remote dispatches a pushed lane branch'],
      [/not on origin/.test(refuse({ remoteSha: null }) || '') && /push first/.test(refuse({ remoteSha: sha('d') }) || ''), '--remote refuses a branch not pushed, or pushed behind HEAD'],
      [['main', 'next', 'release/v0.2.144', 'set/v0.2.144', 'HEAD'].every((b) => refuse({ branch: b })), '--remote refuses main, next, a release, a set and a detached HEAD'],
      [refuse({ base: H }) && refuse({ base: null }), '--remote refuses an empty or missing base'],
      [dis.join(' ') === `workflow run smoke.yml --ref lane/c-x -f rehearse_range=${sha('a')}..${H}`, 'the dispatch is a rehearsal of the lane\'s own range on its own ref (never the full sweep)'],
      [impl.pickRun(runs, { head: H, before: new Set(['1']) })?.databaseId === 3 && impl.pickRun(runs, { head: H, before: new Set(['1', '3']) }) === null,
        'the run found is the new dispatch of this head, never an older one or a push'],
    ];
  };
  const real = { pickTests, proofArgs, nearestBase, firstWithout, remoteRefusal, dispatchArgs, pickRun, touched: (c, s) => touchedBy(c, s) };
  for (const [c, m] of checks(real)) ok(c, m);
  const by = byHandTools();
  ok(by.has('tests/party-class-xp-line.mjs') && by.has('tests/char-wipe-world.mjs') && !by.has('tests/ci-shape.mjs'), 'the by-hand list is tests/guards-unregistered.json\'s (the retired T-03 and the world walks), no CI guard');
  /* the basename rules this replaced: a stem anywhere at the end of a name, any directory */
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const stemOf = (p) => basename(p).replace(/\.(generated\.)?(js|mjs|ts|sql|css|html|json|sh)$/, '');
  const oldImports = (t, s) => ({ has: (h) => new RegExp(`(?:\\bfrom\\s*|\\bimport\\s*\\(\\s*)['"\`][^'"\`]*\\b${esc(stemOf(h))}\\.mjs['"\`]`).test(s) });
  const oldNames = (s, p) => new RegExp(`['"\`][^'"\`]*${esc(stemOf(p))}\\.(?:generated\\.)?(?:js|mjs|ts|sql|css|html|json|sh)`).test(s);
  const stemNames = (s, p) => new RegExp(`['"\`/]${esc(stemOf(p))}\\.(?:js|mjs)`).test(s);
  for (const [label, impl] of [
    ['imports matched by basename (local-world.mjs is world.mjs)', { ...real, touched: (c, s) => touchedBy(c, s, { imports: oldImports }) }],
    ['path strings matched by basename suffix', { ...real, touched: (c, s) => touchedBy(c, s, { names: oldNames }) }],
    ['path strings matched by file name, any directory', { ...real, touched: (c, s) => touchedBy(c, s, { names: stemNames }) }],
    ['a ./ import resolved against the importer only', { ...real, touched: (c, s) => touchedBy(c, s, {
      imports: (t, src) => new Set([...importsOf(t, src)].filter((p) => !src.includes(`'./${p}'`))) }) }],
    ['by-hand tools run', { ...real, pickTests: (e) => pickTests(e) }],
    ['run-ci-local is scheduled', { ...real, pickTests: (e) => new Map([...e].filter(([t]) => t.startsWith('tests/') && !basename(t).startsWith('_'))) }],
    ['--run proves every touched proof again', { ...real, proofArgs: (a, b) => proofArgs([...a, '--proofs'], b) }],
    ['--proofs is ignored', { ...real, proofArgs: (a, b) => proofArgs(a.filter((x) => x !== '--proofs'), b) }],
    ['--no-proofs is ignored', { ...real, proofArgs: (a, b) => proofArgs(a.filter((x) => x !== '--no-proofs'), b) }],
    ['the base is always main', { ...real, nearestBase: (c, h) => nearestBase(c.filter((x) => x.ref === 'origin/main'), h) }],
    ['the lane\'s own branch can be its base', { ...real, nearestBase: (c, h) => c.filter((x) => x.mergeBase && x.mergeBase !== h).sort((a, b) => a.ahead - b.ahead)[0] || null }],
    ['a ref holding HEAD is a base', { ...real, nearestBase: (c, h) => nearestBase(c.map((x) => ({ ...x, mergeBase: x.mergeBase === h ? sha('9') : x.mergeBase })), h) }],
    ['a ref at HEAD is no base (the 11-23 bug: a fresh lane fell to main)', { ...real, nearestBase: (c, h) => nearestBase(c.filter((x) => x.mergeBase !== h), h) }],
    ['the line\'s tip is read as the commit before', { ...real, firstWithout: (chain) => chain[0] || null }],
    ['the line\'s oldest is read as the commit before', { ...real, firstWithout: (chain, holds) => (chain.length && !holds(chain[chain.length - 1]) ? chain[chain.length - 1] : null) }],
    ['an unpushed branch is dispatched', { ...real, remoteRefusal: (o) => remoteRefusal({ ...o, remoteSha: o.head }) }],
    ['a release branch is dispatched', { ...real, remoteRefusal: (o) => (/^release\//.test(o.branch) ? null : remoteRefusal(o)) }],
    ['the dispatch is the full sweep', { ...real, dispatchArgs: (b) => ['workflow', 'run', 'smoke.yml', '--ref', b] }],
    ['an older run is reported', { ...real, pickRun: (r, o) => pickRun(r, { ...o, before: new Set() }) }],
  ]) {
    const missed = checks(impl).every(([c]) => c);
    console.log(`  ${missed ? 'MISSED  ' : 'CAUGHT  '} mutant: ${label}`);
    if (missed) fails.push(`mutant missed: ${label}`);
  }
  verdictSelftest(ok, fails);
  console.log(fails.length ? `guards-for --selftest FAILED: ${fails.length}` : 'guards-for --selftest: the lane proves what a release proves, --remote dispatches only a pushed lane\'s own range, the exit code says what was judged, every mutant caught');
  return fails.length ? 1 : 0;
}

/* THE EXIT CODE, ARM BY ARM (2026-11-28): main() itself, on a scratch repository (real git, real child processes, a 1.5 s cap) or handed a
   GitHub and a preflight of its own. Every arm is one a lane met or could; every mutant is a way back to a green nobody got, and each is
   judged on the arms that must catch it. */
function verdictSelftest(ok, fails) {
  const root = mkdtempSync(join(tmpdir(), 'hr-guards-for-self-'));
  const g = (...a) => { const r = spawnSync('git', ['-c', 'user.email=t@example.test', '-c', 'user.name=t', '-c', 'core.autocrlf=false', '-c', 'commit.gpgsign=false', ...a], { cwd: root, encoding: 'utf8' }); if (r.status !== 0) throw new Error(`git ${a.join(' ')}: ${r.stderr}`); return r.stdout.trim(); };
  const write = (o) => { for (const [f, body] of Object.entries(o)) { mkdirSync(join(root, f, '..'), { recursive: true }); writeFileSync(join(root, f), body); } };
  const commit = (o, m) => { write(o); g('add', '-A'); g('commit', '-qm', m); return g('rev-parse', 'HEAD'); };
  const NAMES = "const f = 'src/alpha.js';\n";
  const says = (code) => NAMES + `import { readFileSync, writeFileSync } from 'node:fs';\nimport { execSync } from 'node:child_process';\n${code}\n`;
  try {
    g('init', '-q');
    g('config', 'core.autocrlf', 'false');
    const C1 = commit({ 'src/alpha.js': 'a1\n', 'src/other.js': 'o1\n', 'docs/x.md': 'x\n', 'tests/aa.mjs': NAMES, 'tests/bb.mjs': NAMES }, 'one');
    const C2 = commit({ 'src/alpha.js': 'a2\n' }, 'two');
    const reset = () => { g('reset', '-q', '--hard', C2); g('clean', '-fdq'); };
    const sh = (c) => c.repeat(40);

    /* a run of main() on the scratch repository: { code, out, calls } */
    const local = (impl, args, o = {}) => {
      reset();
      if (o.commit) commit(o.commit, 'three');
      if (o.dirty) write(o.dirty);
      const out = [], calls = [];
      const rgit = (a) => { const r = spawnSync('git', a, { cwd: root, encoding: 'utf8' }); return r.status === 0 ? r.stdout.trim() : null; };
      const d = { ...live(root), git: rgit, capMs: 1500, log: (m) => out.push(...String(m).split('\n')), err: (m) => out.push(...String(m).split('\n')),
        proofs: (argv) => { calls.push(argv); if (o.during) o.during(); return o.proofs || { status: 0, signal: null, report: { green: 1, red: [], unjudged: [], pages: [] } }; } };
      const V = { ...d.verdicts, ...(impl.verdicts || {}) };
      const code = main(args, { ...d, verdicts: V, ...(impl.state ? { state: impl.state(d) } : {}), ...(impl.moved ? { moved: impl.moved(d) } : {}) });
      return { code, out, calls };
    };
    const RUN = ['--run', '--base', C1], PLAIN = [...RUN, '--no-proofs'];
    const R = (o) => ({ status: 0, signal: null, ...o, report: { green: 0, red: [], unjudged: [], pages: [], ...(o && o.report) } });
    /* the list is the last thing printed: nothing after its last line */
    const lastSays = (r, ...res) => { const at = r.out.findIndex((l) => /^NOT JUDGED \(\d+\):$/.test(l)); const tail = at < 0 ? [] : r.out.slice(at + 1);
      return at > 0 && /EXIT \d/.test(r.out[at - 1]) && tail.length === Number(/\d+/.exec(r.out[at])[0]) && res.every((re) => tail.some((l) => re.test(l))); };
    const noList = (r) => !r.out.some((l) => /^NOT JUDGED/.test(l));

    /* a run of main(--remote) on a git and a GitHub of its own */
    const away = (impl, args, o = {}) => {
      const out = [], sent = [];
      let clock = 0, reads = 0;
      const heads = [sh('f'), o.headNow || sh('f')];
      const views = o.views || [];
      const d = { ...live(root), git: (a) => (a.includes('--abbrev-ref') ? 'lane/x' : a[0] === 'ls-remote' ? sh('f') + '\trefs/heads/lane/x' : a[0] === 'merge-base' ? sh('a')
        : a[0] === 'status' ? (o.dirty ? ' M src/x.js' : '') : a[0] === 'rev-parse' ? (heads.length > 1 ? heads.shift() : heads[0]) : ''),
      gh: (a) => { if (a[0] === 'workflow') { sent.push(a); return { status: 0, stdout: 'https://github.com/o/r/actions/runs/77\n', stderr: '' }; }
        if (a[1] === 'list') return { status: 0, stdout: '[]', stderr: '' };
        const v = views[Math.min(reads++, views.length - 1)]; return v ? { status: 0, stdout: JSON.stringify({ headSha: sh('f'), ...v }), stderr: '' } : { status: 1, stdout: '', stderr: 'HTTP 502' }; },
      log: (m) => out.push(...String(m).split('\n')), err: (m) => out.push(...String(m).split('\n')), now: () => clock, sleep: (ms) => { clock += ms; } };
      /* main() reads HEAD once before --remote does */
      heads.unshift(sh('f'));
      const code = main(['--remote', '--base', 'origin/set/v1', ...args], { ...d, verdicts: { ...d.verdicts, ...(impl.verdicts || {}) } });
      return { code, out, sent, reads };
    };
    const busy = { status: 'in_progress', conclusion: null }, done = (conclusion) => ({ status: 'completed', conclusion });

    const ARMS = {
      'all green is 0, and lists nothing': (i) => { const r = local(i, PLAIN); return r.code === 0 && noList(r) && /EXIT 0/.test(r.out.at(-1)); },
      'green tests and green proofs are 0': (i) => { const r = local(i, RUN); return r.code === 0 && r.calls.length === 1 && noList(r); },
      'a red is 1': (i) => { const r = local(i, PLAIN, { commit: { 'tests/bb.mjs': says('process.exit(1);') } }); return r.code === 1 && /EXIT 1.*tests\/bb\.mjs/.test(r.out.at(-1)); },
      'a test past the cap is not judged: 3, never red': (i) => { const r = local(i, PLAIN, { commit: { 'tests/bb.mjs': says('setInterval(() => {}, 1000);') } }); return r.code === 3 && lastSays(r, /tests\/bb\.mjs: no verdict in 2 s/); },
      'a killed test is not judged': (i) => { const r = local(i, PLAIN, { commit: { 'tests/bb.mjs': says("process.kill(process.pid, 'SIGKILL');") } }); return (r.code === 3 && lastSays(r, /tests\/bb\.mjs/)) || (process.platform === 'win32' && r.code === 1); },
      'a test killed by a signal, or never started, is not judged (read off spawnSync: Windows has no signals to kill by)': (i) => {
        const e = (i.verdicts && i.verdicts.ending) || ending;
        return /SIGKILL/.test(e({ status: null, signal: 'SIGKILL' }, 1000).unjudged || '') && /ENOBUFS/.test(e({ status: null, signal: 'SIGTERM', error: { code: 'ENOBUFS' } }, 1000).unjudged || '');
      },
      'a file with a space in its name, and one deleted': (i) => {
        const r = local(i, PLAIN, { commit: { 'src/a name.js': 'n1\n', 'tests/bb.mjs': says("writeFileSync('src/a name.js', 'n2'); execSync('git rm -qf src/other.js');") } });
        return r.code === 3 && lastSays(r, /tests\/aa\.mjs: .*src\/a name\.js, src\/other\.js moved/);
      },
      'a red outranks a test past the cap, and the list is still last': (i) => { const r = local(i, PLAIN, { commit: { 'tests/aa.mjs': says('process.exit(1);'), 'tests/bb.mjs': says('setInterval(() => {}, 1000);') } }); return r.code === 1 && lastSays(r, /tests\/bb\.mjs/); },
      'an empty list is 3': (i) => { const r = local(i, ['--run', '--no-proofs', '--base', C2], { commit: { 'docs/x.md': 'y\n' } }); return r.code === 3 && lastSays(r, /0 tests is not a pass/); },
      'an empty list is 3 with every proof green': (i) => { const r = local(i, ['--run', '--base', C2], { commit: { 'docs/x.md': 'y\n' } }); return r.code === 3 && r.calls.length === 1; },
      'a touched file edited mid-run': (i) => { const r = local(i, PLAIN, { commit: { 'tests/bb.mjs': says("writeFileSync('src/alpha.js', 'a3\\n');") } }); return r.code === 3 && lastSays(r, /tests\/aa\.mjs: green on a tree that has moved since: src\/alpha\.js moved while tests\/bb\.mjs ran/, /tests\/bb\.mjs/); },
      'any other file edited mid-run': (i) => { const r = local(i, PLAIN, { commit: { 'tests/aa.mjs': says("writeFileSync('src/other.js', 'o2\\n');") } }); return r.code === 3 && lastSays(r, /tests\/aa\.mjs: green on a tree that has moved since: src\/other\.js/) && !r.out.slice(-1)[0].includes('tests/bb.mjs'); },
      'a new file mid-run': (i) => { const r = local(i, PLAIN, { commit: { 'tests/bb.mjs': says("writeFileSync('src/new.js', 'n');") } }); return r.code === 3 && lastSays(r, /src\/new\.js/); },
      'a file edited again while already dirty': (i) => { const r = local(i, PLAIN, { dirty: { 'src/other.js': 'o2\n' }, commit: { 'tests/bb.mjs': says("writeFileSync('src/other.js', 'o3\\n');") } }); return r.code === 3 && lastSays(r, /src\/other\.js/); },
      'edited and put back between two tests': (i) => { const r = local(i, PLAIN, { commit: { 'tests/aa.mjs': says("writeFileSync('src/other.js', 'o2\\n');"), 'tests/bb.mjs': says("writeFileSync('src/other.js', 'o1\\n');") } }); return r.code === 3 && lastSays(r, /tests\/aa\.mjs/, /tests\/bb\.mjs/); },
      'another commit mid-run': (i) => { const r = local(i, PLAIN, { commit: { 'tests/bb.mjs': says(`execSync('git checkout -q ${C2}');`) } }); return r.code === 3 && lastSays(r, /tests\/bb\.mjs moved while/); },
      'the same bytes committed mid-run moved nothing': (i) => { const r = local(i, PLAIN, { dirty: { 'src/other.js': 'o2\n' }, commit: { 'tests/bb.mjs': says("execSync('git -c user.email=t@example.test -c user.name=t -c commit.gpgsign=false commit -qam same');") } }); return r.code === 0 && noList(r); },
      'a red on a moved tree is still 1': (i) => { const r = local(i, PLAIN, { commit: { 'tests/bb.mjs': says("writeFileSync('src/alpha.js', 'a3\\n'); process.exit(1);") } }); return r.code === 1 && lastSays(r, /tests\/aa\.mjs/); },
      'proofs not judged are 3, listed last (the bug)': (i) => { const r = local(i, RUN, { proofs: R({ status: 3, report: { green: 27, unjudged: [{ what: 'node tests/p.mjs --mutate', why: 'past its limit at 1200 s' }, { what: 'node tests/q.mjs --selftest', why: 'the run ran out of time before it' }] } }) });
        return r.code === 3 && lastSays(r, /tests\/p\.mjs --mutate: past its limit/, /tests\/q\.mjs --selftest: the run ran out/); },
      'a red proof is 1': (i) => { const r = local(i, RUN, { proofs: R({ status: 1, report: { red: ['node tests/p.mjs --mutate (exit 1)'] } }) }); return r.code === 1 && /p\.mjs/.test(r.out.at(-1)); },
      'preflight exit 1 with no red in its report is 1': (i) => local(i, RUN, { proofs: R({ status: 1 }) }).code === 1,
      'preflight exit 3 with nothing in its report is 3': (i) => local(i, RUN, { proofs: R({ status: 3 }) }).code === 3,
      'preflight exit 2 is 2': (i) => { const r = local(i, RUN, { proofs: R({ status: 2 }) }); return r.code === 2 && lastSays(r, /the proofs: preflight could not run/); },
      'preflight with no report is 2': (i) => local(i, RUN, { proofs: { status: 0, signal: null, report: null } }).code === 2,
      'preflight killed is 3': (i) => local(i, RUN, { proofs: { status: null, signal: 'SIGTERM', report: null } }).code === 3,
      'a red test outranks proofs that could not run': (i) => local(i, RUN, { commit: { 'tests/bb.mjs': says('process.exit(1);') }, proofs: R({ status: 2 }) }).code === 1,
      'a page guard\'s proof left out is 3': (i) => { const r = local(i, RUN, { proofs: R({ report: { pages: ['node tests/page.mjs --mutate'] } }) }); return r.code === 3 && lastSays(r, /page\.mjs --mutate: a browser proof/); },
      'proofs over uncommitted changes are not run, and 3': (i) => { const r = local(i, RUN, { dirty: { 'src/other.js': 'o2\n' } }); return r.code === 3 && !r.calls.length && lastSays(r, /the proofs: not run: uncommitted/); },
      'HEAD moved under the proofs': (i) => { const r = local(i, RUN, { during: () => commit({ 'docs/x.md': 'z\n' }, 'under') }); return r.code === 3 && lastSays(r, /the proofs: HEAD moved/); },
      'a file edited under the proofs': (i) => { const r = local(i, RUN, { during: () => write({ 'src/other.js': 'o9\n' }) }); return r.code === 3 && lastSays(r, /moved while the proofs ran/); },
      'a base git does not know is 2': (i) => local(i, ['--run', '--base', 'origin/nope']).code === 2,
      'a flag it does not know is 2': (i) => { const r = local(i, [...RUN, '--proof']); return r.code === 2 && !r.calls.length && /unknown flag --proof/.test(r.out.join('\n')); },
      '--remote ends at the dispatch: 3': (i) => { const r = away(i, []); return r.code === 3 && r.sent.length === 1 && lastSays(r, /run 77.*--remote --wait 77/); },
      '--remote --wait: success is 0': (i) => { const r = away(i, ['--wait'], { views: [busy, busy, done('success')] }); return r.code === 0 && r.reads === 3 && /EXIT 0/.test(r.out.at(-1)); },
      '--remote --wait: failure is 1': (i) => away(i, ['--wait'], { views: [busy, done('failure')] }).code === 1,
      '--remote --wait: a timeout is 1': (i) => away(i, ['--wait'], { views: [done('timed_out')] }).code === 1,
      '--remote --wait: cancelled is 3': (i) => { const r = away(i, ['--wait'], { views: [done('cancelled')] }); return r.code === 3 && lastSays(r, /cancelled/); },
      '--remote --wait: a run that never ends is 3': (i) => away(i, ['--wait'], { views: [busy] }).code === 3,
      '--remote --wait: GitHub unreadable is 3': (i) => away(i, ['--wait'], { views: [null] }).code === 3,
      '--remote --wait: a bad read is read again': (i) => away(i, ['--wait'], { views: [busy, null, null, done('success')] }).code === 0,
      '--remote --wait: HEAD moved on is 3': (i) => away(i, ['--wait'], { views: [done('success')], headNow: sh('e') }).code === 3,
      '--remote --wait: uncommitted changes are 3': (i) => away(i, ['--wait'], { views: [done('success')], dirty: true }).code === 3,
      '--remote --wait RUN: reads that run and dispatches nothing': (i) => { const r = away(i, ['--wait', '77'], { views: [done('success')] }); return r.code === 0 && !r.sent.length; },
      '--remote --wait RUN: another commit\'s run is 3': (i) => away(i, ['--wait', '77'], { views: [{ ...done('success'), headSha: sh('b') }] }).code === 3,
    };
    for (const [name, arm] of Object.entries(ARMS)) ok(arm({}), name);

    const V = { unknownFlags, ending, proofsOutcome, runVerdict, verdictLines, remoteVerdict };
    const runV = (f) => ({ verdicts: { runVerdict: (o) => f(V.runVerdict(o), o) } });
    const proofsV = (f) => ({ verdicts: { proofsOutcome: (o) => f(o) } });
    const remoteV = (f) => ({ verdicts: { remoteVerdict: (v, o) => f(v, o) } });
    for (const [label, impl, ...arms] of [
      ['what was not judged exits 0 (the 2026-11-28 bug)', runV((v) => ({ ...v, code: v.code === 3 ? 0 : v.code })), 'proofs not judged are 3, listed last (the bug)'],
      ['a red with something unjudged is 3', runV((v) => ({ ...v, code: v.unjudged.length ? 3 : v.code })), 'a red outranks a test past the cap, and the list is still last'],
      ['a red exits 0', runV((v) => ({ ...v, code: v.code === 1 ? 0 : v.code })), 'a red is 1'],
      ['proofs that could not run exit 0', runV((v) => ({ ...v, code: v.code === 2 ? 0 : v.code })), 'preflight exit 2 is 2'],
      ['proofs that could not run hide a red', runV((v, o) => ({ ...v, code: o.proofs.harness ? 2 : v.code })), 'a red test outranks proofs that could not run'],
      ['0 tests is a pass', runV((v, o) => { const u = v.unjudged.filter((x) => x.what !== 'the plain tests'); return { ...v, unjudged: u, code: v.code === 3 && !u.length ? 0 : v.code, ...(o.plain.length ? {} : {}) }; }), 'an empty list is 3'],
      ['0 tests pass on green proofs', runV((v, o) => (!o.plain.length && o.proofs.green ? { ...v, code: 0, unjudged: [] } : v)), 'an empty list is 3 with every proof green'],
      ['the cap is a red', { verdicts: { ending: (r, c) => (r.status === 0 ? 'green' : r.error ? 'red' : V.ending(r, c)) } }, 'a test past the cap is not judged: 3, never red'],
      ['the cap is a green', { verdicts: { ending: (r, c) => (r.error ? 'green' : V.ending(r, c)) } }, 'a test past the cap is not judged: 3, never red'],
      ['a killed test is a red', { verdicts: { ending: (r) => (r.status === 0 ? 'green' : 'red') } }, 'a test killed by a signal, or never started, is not judged (read off spawnSync: Windows has no signals to kill by)'],
      ['every test is green',{ verdicts: { ending: () => 'green' } }, 'a red is 1'],
      ['the tree is not looked at', { moved: () => () => [] }, 'a touched file edited mid-run', 'a new file mid-run'],
      ['only HEAD is looked at', { state: (d) => () => ({ ...d.state(), dirty: new Map() }) }, 'a touched file edited mid-run'],
      ['only which files are dirty is looked at, not their bytes', { state: (d) => () => { const s = d.state(); return { ...s, dirty: new Map([...s.dirty.keys()].map((p) => [p, 'x'])) }; } }, 'a file edited again while already dirty'],
      ['only the touched file is looked at', { moved: (d) => (a, b) => d.moved(a, b).filter((p) => p === 'src/alpha.js') }, 'any other file edited mid-run'],
      ['the tree is looked at once, at the end', { state: (d) => { let n = 0; const first = []; return () => { const s = d.state(); if (!first.length) first.push(s); return ++n <= 2 ? first[0] : s; }; } }, 'edited and put back between two tests'],
      ['another commit moves nothing', { moved: (d) => (a, b) => (a.head === b.head ? d.moved(a, b) : []) }, 'another commit mid-run'],
      ['any commit moves the tree', { moved: (d) => (a, b) => (a.head === b.head ? d.moved(a, b) : ['HEAD']) }, 'the same bytes committed mid-run moved nothing'],
      ['a moved tree hides a red', runV((v, o) => (o.plain.some((p) => p.stale) ? { ...v, code: 3 } : v)), 'a red on a moved tree is still 1'],
      ['a moved tree is green', runV((v, o) => (o.plain.some((p) => p.stale) && v.code === 3 ? { ...v, code: 0 } : v)), 'a touched file edited mid-run', 'a file edited under the proofs'],
      ['the proofs run over uncommitted changes', proofsV((o) => V.proofsOutcome({ ...o, dirty: false, status: o.dirty ? 0 : o.status, report: o.dirty ? { green: 0, red: [], unjudged: [], pages: [] } : o.report })), 'proofs over uncommitted changes are not run, and 3'],
      ['the browser proofs left out count for nothing', proofsV((o) => V.proofsOutcome({ ...o, report: o.report && { ...o.report, pages: [] } })), 'a page guard\'s proof left out is 3'],
      ['HEAD may move under the proofs', proofsV((o) => V.proofsOutcome({ ...o, headMoved: false })), 'HEAD moved under the proofs'],
      ['no report reads as no red', proofsV((o) => V.proofsOutcome({ ...o, report: o.asked && !o.dirty && !o.report && o.status !== null ? { green: 0, red: [], unjudged: [], pages: [] } : o.report })), 'preflight with no report is 2'],
      ['a killed preflight reads as no red', proofsV((o) => V.proofsOutcome({ ...o, status: o.asked && o.status === null ? 0 : o.status, report: o.report || { green: 0, red: [], unjudged: [], pages: [] } })), 'preflight killed is 3'],
      ['preflight exit 1 is read off its report alone', proofsV((o) => V.proofsOutcome({ ...o, status: o.status === 1 ? 0 : o.status })), 'preflight exit 1 with no red in its report is 1'],
      ['preflight exit 3 is read off its report alone', proofsV((o) => V.proofsOutcome({ ...o, status: o.status === 3 ? 0 : o.status })), 'preflight exit 3 with nothing in its report is 3'],
      ['the proofs\' red is dropped', proofsV((o) => ({ ...V.proofsOutcome(o), red: [] })), 'a red proof is 1'],
      ['the list is not printed', { verdicts: { verdictLines: (v) => V.verdictLines(v).slice(0, 1) } }, 'proofs not judged are 3, listed last (the bug)'],
      ['the list is printed first', { verdicts: { verdictLines: (v) => { const [h, ...r] = V.verdictLines(v); return [...r, h]; } } }, 'proofs not judged are 3, listed last (the bug)'],
      ['a red prints no list', { verdicts: { verdictLines: (v) => V.verdictLines(v.code === 1 ? { ...v, unjudged: [] } : v) } }, 'a red outranks a test past the cap, and the list is still last'],
      ['a flag it does not know is ignored', { verdicts: { unknownFlags: () => [] } }, 'a flag it does not know is 2'],
      ['a dispatch is a green (--remote returned 0 at once)', remoteV((v, o) => (v && v.status === 'dispatched' ? { code: 0, why: '' } : V.remoteVerdict(v, o))), '--remote ends at the dispatch: 3'],
      ['a run still going is a green', remoteV((v, o) => (v && v.status !== 'completed' ? { code: 0, why: '' } : V.remoteVerdict(v, o))), '--remote --wait: a run that never ends is 3'],
      ['every finished run is a green', remoteV((v, o) => (v && v.status === 'completed' ? { code: 0, why: '' } : V.remoteVerdict(v, o))), '--remote --wait: failure is 1', '--remote --wait: cancelled is 3'],
      ['a timed-out run is not judged', remoteV((v, o) => (v && v.conclusion === 'timed_out' ? { code: 3, why: '' } : V.remoteVerdict(v, o))), '--remote --wait: a timeout is 1'],
      ['cancelled is a red', remoteV((v, o) => (v && v.conclusion === 'cancelled' ? { code: 1, why: '' } : V.remoteVerdict(v, o))), '--remote --wait: cancelled is 3'],
      ['an unreadable GitHub is a green', remoteV((v, o) => (v ? V.remoteVerdict(v, o) : { code: 0, why: '' })), '--remote --wait: GitHub unreadable is 3'],
      ['another commit\'s run is this one\'s', remoteV((v, o) => V.remoteVerdict(v && { ...v, headSha: o.sha }, o)), '--remote --wait RUN: another commit\'s run is 3'],
      ['HEAD may move past the run', remoteV((v, o) => V.remoteVerdict(v, { ...o, head: o.sha })), '--remote --wait: HEAD moved on is 3'],
      ['uncommitted changes ride on the run\'s green', remoteV((v, o) => V.remoteVerdict(v, { ...o, dirty: false })), '--remote --wait: uncommitted changes are 3'],
    ]) {
      const unknown = arms.filter((a) => !ARMS[a]);
      const missed = unknown.length > 0 || arms.some((a) => ARMS[a](impl));   // each named arm must go red
      console.log(`  ${missed ? 'MISSED  ' : 'CAUGHT  '} mutant: ${label}${unknown.length ? ` (no arm ${unknown.join(', ')})` : ''}`);
      if (missed) fails.push(`verdict mutant missed: ${label}`);
    }
  } finally { rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
}

// ── the CLI ──────────────────────────────────────────────────────────────────
/* What a run touches, in one object: --selftest hands main() a scratch repository, a short cap, a GitHub of its own and planted verdicts. */
const TEST_CAP_MS = 15 * 60000;
const live = (cwd = process.cwd()) => ({
  cwd, git, gh, capMs: TEST_CAP_MS,
  log: (m) => console.log(m), err: (m) => console.error(m), now: () => Date.now(),
  sleep: (ms) => spawnSync(process.execPath, ['-e', `setTimeout(() => {}, ${ms})`]),
  test: (t, capMs) => spawnSync(process.execPath, [t], { cwd, encoding: 'utf8', timeout: capMs, maxBuffer: 1e8 }),
  state: () => treeState(cwd), moved: (a, b) => movedSince(cwd, a, b),
  /* preflight's exit status and its --report (null when it wrote none) */
  proofs: (argv) => {
    const dir = mkdtempSync(join(tmpdir(), 'hr-guards-for-'));
    try {
      const out = join(dir, 'proofs.json');
      const p = spawnSync(process.execPath, [fileURLToPath(new URL('./preflight.local.mjs', import.meta.url)), ...argv, '--report', out], { stdio: 'inherit' });
      return { status: p.status, signal: p.signal, report: existsSync(out) ? JSON.parse(readFileSync(out, 'utf8')) : null };
    } finally { rmSync(dir, { recursive: true, force: true }); }
  },
  verdicts: { unknownFlags, ending, proofsOutcome, runVerdict, verdictLines, remoteVerdict },
});

export function main(args, d = live()) {
  const { log, err, verdicts: V } = d;
  const bad = V.unknownFlags(args);
  if (bad.length) { err(`guards-for: unknown flag ${bad.join(' ')} (it takes ${FLAGS.join(' ')})`); return EXIT.harness; }
  if (args.includes('--selftest')) return selftest();
  const t0 = d.now();
  const head = d.git(['rev-parse', 'HEAD']);
  const auto = args.includes('--base') ? null : laneBase(head);
  const base = args.includes('--base') ? args[args.indexOf('--base') + 1] : auto?.at || 'origin/main';
  if (args.includes('--remote')) return remote(base, args, d);
  let changed, touched;
  try {
    changed = changedFiles(d.cwd, `${base}...HEAD`, { worktree: true });
    touched = touchedBy(changed, guardSources(d.cwd));
  } catch (e) { err(`guards-for: the diff against ${base} could not be read: ${e.message.split('\n')[0]}`); return EXIT.harness; }
  const byHand = byHandTools(d.cwd);
  const pick = pickTests(touched, byHand);
  const list = [...pick.entries()].sort();
  const named = auto ? (auto.before ? `${auto.ref} as it stood before it took this lane in (${base.slice(0, 9)})` : auto.ref) : base;
  log(`${changed.length} changed files vs ${named}${auto ? ` (the nearest base: ${auto.ahead} commit(s) since its merge base${auto.ahead === 0 ? ', so the diff is the uncommitted work' : ''})` : ''} → ${list.length} tests`);
  const handOnly = [...touched.keys()].filter((t) => byHand.has(t)).sort();
  if (handOnly.length) log(`  not run (by-hand tools no workflow runs, tests/guards-unregistered.json): ${handOnly.join(' ')}`);
  if (!args.includes('--run')) {
    for (const [t, why] of list) log(`  node ${t}   (${why})`);
    log(`  + the proofs a release runs for this diff: node tools/preflight.local.mjs --proofs --as-release --list --base ${base}`);
    return 0;
  }

  const plain = [];
  let tree = d.state();
  /* THE TREE MOVED (one lane edited five files while its run was going, and read the old tree's greens as the new one's): every verdict
     so far is of a tree the lane no longer has. Looked at after each test, so a file edited and put back between two is seen. */
  const settle = (when) => {
    const now = d.state();
    const files = d.moved(tree, now);
    tree = now;
    if (!files.length) return;
    const what = `${files.slice(0, 5).join(', ')}${files.length > 5 ? ` and ${files.length - 5} more` : ''} moved ${when}`;
    log(`  ! ${what}: the ${plain.length} verdict(s) so far are of another tree`);
    for (const p of plain) p.stale = what;
  };
  for (const [t] of list) {
    const t1 = d.now();
    const r = d.test(t, d.capMs);
    const secs = Math.round((d.now() - t1) / 1000);
    const end = V.ending(r, d.capMs);
    plain.push({ test: t, end, stale: null });
    if (end === 'green') log(`  ✓ ${t} (${secs}s)`);
    else {
      const tail = ((r.stdout || '') + (r.stderr || '')).trim().split('\n').slice(-12).join('\n      ');
      log(`  ${end === 'red' ? `✗ ${t} exit ${r.status}` : `? ${t} NOT JUDGED: ${end.unjudged}`} (${secs}s)\n      ${tail}`);
    }
    settle(`while ${t} ran`);
  }
  const n = (k) => plain.filter((p) => (k === 'unjudged' ? p.end.unjudged : p.end === k)).length;
  log(`plain: ${n('green')} green, ${n('red')} red, ${n('unjudged')} not judged, of ${list.length}`);

  const pArgs = proofArgs(args, base);
  let proofs = V.proofsOutcome({ asked: false });
  if (pArgs) {
    const before = d.git(['rev-parse', 'HEAD']);
    if ((d.git(['status', '--porcelain']) || '').trim()) {
      log('\nguards-for: UNCOMMITTED changes: the proofs read commits, so none was run. Commit, then run again');
      proofs = V.proofsOutcome({ asked: true, dirty: true });
    } else {
      log(pArgs.includes('--as-release') ? '\nThe proofs a release runs for this diff:' : '\nEvery proof this diff touches (--proofs):');
      const p = d.proofs(pArgs);
      proofs = V.proofsOutcome({ asked: true, ...p, headMoved: d.git(['rev-parse', 'HEAD']) !== before });
      settle('while the proofs ran');
    }
  }
  const how = !pArgs ? 'no proofs (--no-proofs)' : pArgs.includes('--as-release')
    ? 'the proofs a release runs (guards whose own files moved); any touched proof listed as skipped is proved by GitHub\'s nightly sweep. --proofs runs them here, --remote runs this plan on GitHub'
    : 'every touched proof (--proofs)';
  log(`\nguards-for: ${list.length} plain test(s); ${how}. ${Math.round((d.now() - t0) / 1000)} s`);
  const v = V.runVerdict({ plain, proofs });
  for (const l of V.verdictLines(v)) log(l);
  return v.code;
}

if (isMain(import.meta.url)) process.exitCode = main(process.argv.slice(2));
