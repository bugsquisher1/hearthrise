// tools/guards-for.local.mjs — which tests does THIS diff touch, and are they green? (CLAUDE.md §3.3:
// "run locally only the guards the diff touches"). Run in a lane worktree.
//
//   node tools/guards-for.local.mjs              list the tests for the lane's own diff (its base below) + uncommitted changes
//   node tools/guards-for.local.mjs --run        run them (4 at a time, below), print only reds (last lines) + a tally, then the
//                                                proofs a RELEASE runs for this diff (no browser), and name the ones it skipped
//   node tools/guards-for.local.mjs --run --jobs N     N slots (default min(4, cores/4)); --jobs 1 is the old one-at-a-time run
//   node tools/guards-for.local.mjs --run --no-cache   run every test, even one whose every input is a green's (fresh greens are still kept)
//   node tools/guards-for.local.mjs --run --proofs     every proof the diff touches, as before 2026-11-21 (the nightly's share too)
//   node tools/guards-for.local.mjs --run --pages      with the page guards' proofs (one Chrome, a minute a mutant)
//   node tools/guards-for.local.mjs --run --no-proofs  the plain tests only (a quick loop while editing)
//   node tools/guards-for.local.mjs --remote     run this PUSHED branch's plan on GitHub instead of this PC: the whole matrix's
//                                                plain guards + the proofs a release would run for the lane's own diff
//   node tools/guards-for.local.mjs --base X     diff against X (default: the nearest of origin/set/v*, next and main)
//   node tools/guards-for.local.mjs --selftest
//
// A test is picked when it changed itself, when its source names a changed file's basename, or when
// it imports a picked helper; migrations add the replay guards. The rule is tools/lib/guard-deps.mjs.
// THROUGH A FIXTURE (2026-11-29, lane/guards-for-engine): a test that loads a fixture runs what the fixture runs, down its
// imports (tools/lib/harness-deps.mjs): lane/a29-econ's danger.js reached tests/hunt-core/engine-parity.mjs only through
// fixtures/play-ground.mjs > accrual.js > … > danger.js, so it went red first on next. Below a fixture only: a test's
// own named file is not followed down its imports (that picks 280 to 370 of 530 tests for any core or data edit).
// Not a substitute for the GitHub run; a shortlist so a lane doesn't run all 240 files to check a 3-file fix.
//
// THE PROOFS (lane r-green-first, 2026-11-07): a lane whose change moved a mutant's anchor is the one that should find it, so
// --run ran every proof the diff touched (tools/mutant-gate.mjs's selection, through tools/preflight.local.mjs --proofs).
// LANES RUN LIGHT (Tyler 2026-11-21, after the 11-19 "nightly only" ruling; since 2026-12-23 protected-only): a release proves only
// the protected guards it edited (smoke.yml HR_RELEASE_PROOFS; the nightly sweep proves the rest), yet lanes kept running the rest
// here, eight at once on one PC (a 30-min browser --mutate, a 1,042 s schema-drift --mutate). So --run now proves exactly what
// a release proves of the lane's diff: preflight --proofs --as-release, which reads the switch from smoke.yml and filters the
// diff with mutant-gate.mjs's releaseScope and lib/night-proofs.mjs's lists (one rule, three callers), and names every touched proof it left to the nightly.
// --proofs is the old full run. --remote hands the same plan to GitHub: a workflow_dispatch rehearsal of the lane's own range
// (its base's merge base..HEAD), which the gate plans as a release push of that range: never wider than a release.
// The proofs read COMMITTED files, as GitHub does: commit first.
//
// N AT A TIME, A GREEN REUSED (lane/guards-for-parallel, 2026-12-07; approved 2026-10-20). Lanes hit 50-minute caps running their
// shortlists one by one under six lanes' load. The plain tests now run in a pool (tools/lib/test-pool.mjs: jobs slots, at most jobs/2
// browsers and jobs/2 PGlite boots at once, a test that keeps k cores busy takes k slots, a test seen writing inside the repo runs
// alone, a timed-out test dies with its whole tree), each traced (tools/lib/read-trace.mjs: every file, listing, copied tree and node
// child it read). A green is kept with that read set (tools/lib/test-verdicts.mjs, <git-common-dir>/hr-verdicts/tests) and reused,
// printed "cached", only while every byte of it is the same, on the same UTC day, Node and lockfile, by any lane on this PC. A red is
// never kept; neither is a run that started a program the trace cannot see into (git, esbuild), opened a socket off the machine, wrote
// in the repo, or read a file that moved while it ran. A red that ran beside a repo writer is re-run alone. The proofs keep their own
// rules (preflight), untouched. HR_VERDICT_CACHE=0 turns off the trace and the store (the pool stays).
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job client-guards, step "Guards-for and player-read - the local tools' own proofs"):
//  BATCH 5 PROOF ARMS (2026-11-13, lane/a-audit-guards): two local tools whose selftests are offline fixtures
//  (< 1 s each, measured locally). guards-for picks the tests a lane's diff loads; player-read lists the player
//  lines a release changed for the person who reads them.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync, mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { changedFiles, guardSources, touchedBy, importsOf } from './lib/guard-deps.mjs';
import { runPool, runNode, needsOf, defaultJobs } from './lib/test-pool.mjs';
import { verdictKey, lookup, record, judgeTrace, readTraceDir, memoFp, enabled as cacheOn, readProfile, writeProfile, storeDir } from './lib/test-verdicts.mjs';
import { tracedEnv, HOOKS_OK } from './lib/read-trace.mjs';
import { harnessGraph, harnessPicks, readHarness, isFixture } from './lib/harness-deps.mjs';
import { importsOf as moduleImports } from '../tests/layering.mjs';
import { isMain } from '../tests/_is-main.mjs';

/* The mapping is shared with tools/mutant-gate.mjs (CI's --mutate/--selftest gate): one rule, two callers. */
/* Never scheduled here, whatever the diff touches: run-ci-local is a way to reproduce a GitHub red, not a gate
   (CLAUDE.md §3.3), and on 2026-11-11 six lanes ran it at once because their diffs touched CI files. */
export const NEVER_SCHEDULED = Object.freeze(['tests/run-ci-local.mjs']);
/* NOT A CI TEST (2026-11-23, lane/ci-reds-orphans): a file tests/guards-unregistered.json names under `guards` is one no workflow
   runs (guard-hygiene RULE 3 keeps that true), by hand only: the *-world.mjs walks (minutes each, a browser and the replayed chain)
   and the retired T-03 party-class-xp-line (deleted 2026-12-12). Lanes read their reds as the set's; they are named, never run, here. A
   `being-registered` entry is on its way into CI and still runs. */
export function byHandTools(root = process.cwd()) {
  try {
    const g = JSON.parse(readFileSync(join(root, 'tests/guards-unregistered.json'), 'utf8')).guards || {};
    return new Set(Object.entries(g).filter(([f, v]) => !f.startsWith('$') && v && v.disposition !== 'being-registered').map(([f]) => `tests/${f}`));
  } catch { return new Set(); }
}
export const pickTests = (entries, byHand = new Set()) => new Map([...entries]
  .filter(([t]) => t.startsWith('tests/') && !basename(t).startsWith('_') && !NEVER_SCHEDULED.includes(t) && !byHand.has(t)));

/* THE PAGE'S GRAPH (lane/signin-weight, 2026-12-04). The guard that splits the page into its sign-in half and its game list reads every client
   module through its imports, never by its name, so touchedBy picks it for no client edit: qa15-social gave a sign-in module (social-watch.js)
   one import of the game's words, the whole text table (+39 KB gzip before the sign-in form), and its lane's shortlist held no guard that
   reads that. Any changed client module picks these; the site build's boot path (tools/build-site.mjs --check, SITE-10) is named beside them. */
export const GRAPH_GUARDS = Object.freeze(['tests/module-preload.mjs']);
export const clientModule = (f) => /^src\/.+\.js$/.test(f) && !f.startsWith('src/vendor/');
/* WHAT A PLAYER READS AND SEES (Tyler, 2026-12-20: the same writing and the same cluttered windows came back after every audit). Each reads the whole
   game, so no diff names it: any change to a module or a sheet picks all three, and no lane hands over without them. */
export const PLAYER_GUARDS = Object.freeze(['tests/plain-words.mjs', 'tests/read-receipts.mjs', 'tests/window-rules.mjs']);
export const playerFile = (f) => clientModule(f) || /^src\/.+\.css$/.test(f);

/** The shortlist's rule: guard-deps touchedBy, then every test a fixture's run reaches (harness-deps), touchedBy's reason first, then the
    page's graph guards for a changed client module. Pure. */
export function touchedFor(changed, sources, graph, graphGuards = GRAPH_GUARDS, playerGuards = PLAYER_GUARDS) {
  const t = touchedBy(changed, sources);
  for (const [k, why] of harnessPicks(changed, { graph, seeds: [...t.keys()] })) if (!t.has(k)) t.set(k, why);
  const client = changed.find(clientModule);
  if (client) for (const g of graphGuards) if (sources.has(g) && !t.has(g)) t.set(g, 'reads every client module\'s imports (' + basename(client) + ')');
  const seen = changed.find(playerFile);
  if (seen) for (const g of playerGuards) if (sources.has(g) && !t.has(g)) t.set(g, 'reads and opens the whole game as a player does (' + basename(seen) + ')');
  return t;
}

/* DO THE SCREEN TESTS' LAYOUT FAULTS STILL SHOW? (2026-12-24) v0.3.44 widened the windows and planted faults no longer showed at the sizes three
   suites open; every plain run stayed green and the release's own full sweep went red. A diff that moves a stylesheet plants them again
   here, many to a page run (tests/_alpha-windows.mjs --still-shows, some minutes a suite; --no-proofs leaves it out), for each picked suite on that harness. Pure. */
export const STILL_SHOWS = Object.freeze(['--mutate', '--still-shows']);
export function stillShows(changed, tests, sources) {
  if (!changed.some((f) => /^src\/.+\.css$/.test(f))) return [];
  return tests.filter((t) => { const s = sources.get(t) || ''; return /from '\.\/_alpha-windows\.mjs'/.test(s) && /\bmutate\(g\)/.test(s) && /\.css'/.test(s); }).map((t) => [t, ...STILL_SHOWS]);
}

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

/** gh's argv for the dispatch: a rehearsal of the lane's own range (tools/mutant-gate.mjs decideMode), never rehearse_range=full. The
    range is planned as its push would be: one that changes the gate, or the workflow beyond its steps, is the full sweep there too. Pure. */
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

function remote(base) {
  const branch = git(['rev-parse', '--abbrev-ref', 'HEAD']);
  const head = git(['rev-parse', 'HEAD']);
  const ls = branch && branch !== 'HEAD' ? git(['ls-remote', 'origin', `refs/heads/${branch}`]) : null;
  const remoteSha = ls ? ls.split(/\s+/)[0] : null;
  const baseSha = git(['merge-base', base, 'HEAD']);
  const no = remoteRefusal({ branch, head, remoteSha, base: baseSha });
  if (no) { console.error(`guards-for --remote: REFUSED: ${no}`); return 2; }
  if ((git(['status', '--porcelain']) || '').trim()) console.log('guards-for --remote: uncommitted changes here are NOT in the run (GitHub runs the pushed commit)');
  const list = () => {
    const r = gh(['run', 'list', '--workflow', 'smoke.yml', '--branch', branch, '--event', 'workflow_dispatch', '--limit', '20', '--json', 'databaseId,headSha,event,createdAt,url,status']);
    if (r.status !== 0) throw new Error(`gh run list: ${(r.stderr || r.error?.message || '').trim().split('\n')[0]}`);
    return JSON.parse(r.stdout || '[]');
  };
  let before;
  try { before = new Set(list().map((r) => String(r.databaseId))); } catch (e) { console.error(`guards-for --remote: ${e.message} (gh: ${GH}; set HR_GH to its path)`); return 2; }
  const args = dispatchArgs(branch, baseSha, head);
  console.log(`guards-for --remote: ${branch} at ${head.slice(0, 9)}, base ${baseSha.slice(0, 9)} (merge base with ${base})\n  gh ${args.join(' ')}`);
  const d = gh(args);
  if (d.status !== 0) { console.error(`guards-for --remote: the dispatch failed: ${(d.stderr || d.stdout || '').trim()}`); return 2; }
  /* gh prints the run's URL on newer versions; otherwise the new run is found in the list (GitHub lists it within seconds) */
  const said = /https:\/\/\S+\/actions\/runs\/(\d+)/.exec(`${d.stdout}${d.stderr}`);
  let run = said ? { databaseId: said[1], url: said[0] } : null;
  for (let i = 0; !run && i < 18; i++) {
    spawnSync(process.execPath, ['-e', 'setTimeout(() => {}, 5000)']);
    try { run = pickRun(list(), { head, before }); } catch { /* listed on the next try */ }
  }
  if (!run) { console.error(`guards-for --remote: dispatched, but no run for ${head.slice(0, 9)} was listed after 90 s: "${GH}" run list --workflow smoke.yml --branch ${branch}`); return 3; }
  const id = run.databaseId;
  console.log(`guards-for --remote: run ${id}  ${run.url || ''}`.trimEnd());
  console.log('  the plain guards of every job + the proofs a release would run for this diff (every proof, when the diff changes the gate or the workflow beyond its steps); mutant-gate logs "a rehearsal of <base>..<head>"');
  console.log(`  wait for it:  "${GH}" run watch ${id} --exit-status --compact --interval 60`);
  console.log(`  a red:        "${GH}" run view ${id} --log-failed`);
  return 0;
}

// ── --selftest ───────────────────────────────────────────────────────────────
/* THROUGH A FIXTURE, in miniature: the shape lane/a29-econ's diff met. engine-parity loads play-ground.mjs by a path string, the fixture
   names accrual.js and start-kit.js, and danger.js is three imports below accrual.js; h9.js has a name too short for namesPath and
   imports a helper; a tool loads the fixture by a path and a test imports the tool. unit-sim and roster-ui name a module above the
   edited data themselves: a test's own name is not followed down its imports (LEAN). */
const HARNESS_FILES = new Map([
  ['tests/hunt-core/fixtures/play-ground.mjs', "export async function loadPlay(root) {\n  const AC = await import(u('supabase/functions/hr-accrue/accrual.js'));\n"
    + "  const { START_BAR } = await import(u('src/data/start-kit.js'));\n  const env = JSON.parse(readFileSync(join(root, 'tests/fixtures/hunt-envelope.json'), 'utf8'));\n}\n"],
  ['tests/hunt-core/fixtures/h9.js', "import { batch } from '../../_mutant-batch.mjs';\n"],
  ['supabase/functions/hr-accrue/accrual.js', "import { simulateHuntInstance } from '../../../src/core/combat-sim.js';\n"],
  ['src/core/combat-sim.js', "import { dangerOn } from './hunt/danger.js';\n"],
  ['src/core/hunt/danger.js', "import { DANGER } from '../../data/danger.js';\n"],
  ['src/data/danger.js', 'export const DANGER = {};\n'],
  ['src/data/start-kit.js', 'export const START_BAR = [];\n'],
  ['src/shell/windows/party-roster.js', "import { DANGER } from '../../data/danger.js';\n"],
]);
const HARNESS_SOURCES = new Map([
  ['tests/hunt-core/engine-parity.mjs', "const { loadPlay } = await import(pathToFileURL(join(ROOT, 'tests/hunt-core/fixtures/play-ground.mjs')).href);\n"],
  ['tests/hunt-core/uses-h9.mjs', "import { plant } from './fixtures/h9.js';\n"],
  ['tests/_mutant-batch.mjs', "const r = readFileSync(join(ROOT, 'src/core/hunt-seed.js'), 'utf8');\n"],
  ['tests/hunt-core/danger.mjs', "import { dangerOn } from '../../src/core/hunt/danger.js';\n"],
  ['tests/unit-sim.mjs', "import { simulateHuntInstance } from '../src/core/combat-sim.js';\n"],
  ['tests/roster-ui.mjs', "const s = readFileSync(join(ROOT, 'src/shell/windows/party-roster.js'), 'utf8');\n"],
  ['tools/balance-program/cell.mjs', "const P = join(ROOT, 'tests/hunt-core/fixtures/play-ground.mjs');\n"],
  ['tests/cell-bands.mjs', "import { cell } from '../tools/balance-program/cell.mjs';\n"],
]);
/* lane/a29-econ's diff as the set took it in (3d29c5cb8, first parent): guards-for listed 81 tests and not engine-parity */
const ECON_DIFF = Object.freeze(['.claude/coordination/CONFLICTS.md', '.github/workflows/smoke.yml', 'docs/design/balance-baseline/02-lever-registry.md',
  'docs/design/balance-baseline/09-model-graph.md', 'docs/design/redesign/13-security-list.md', 'src/core/hunt/danger.js', 'src/data/danger.js', 'src/data/start-kit.js',
  'src/data/text/party.js', 'src/shell/windows/party-roster.js', 'supabase/migration-notes/1037-first-hour-kit-lines.generated.sql.json',
  'supabase/migration-notes/1061-danger-grounds-danger-catalogue.generated.sql.json', 'supabase/migration-notes/1085-bench-cut-items-catalogue.generated.sql.json',
  'supabase/migrations/1037-first-hour-kit-lines.generated.sql', 'supabase/migrations/1061-danger-grounds-danger-catalogue.generated.sql',
  'supabase/migrations/1085-bench-cut-items-catalogue.generated.sql', 'tests/ci-shape.baseline.json', 'tests/hunt-core/consumables.mjs', 'tests/hunt-core/danger.mjs',
  'tests/party-pay.mjs', 'tests/party-ui.mjs', 'tools/balance-program/graph.json', 'tools/balance-program/graph/moves.mjs', 'tools/balance-program/levers.json',
  'tools/balance-program/levers/world.mjs', 'tools/balance-program/redesign/held-four.mjs']);
/* The real tree's graph, read once; each implementation's answer per diff, once (the mutants share the real one). */
const TREE = fileURLToPath(new URL('..', import.meta.url));
let treeGraph = null;
const treeMemo = new Map();
function realHarness(impl, changed, via = 'harness') {
  if (!treeGraph) { const s = guardSources(TREE); treeGraph = { sources: s, graph: readHarness(TREE, s) }; }
  const fn = impl[via];
  if (!treeMemo.has(fn)) treeMemo.set(fn, new Map());
  const m = treeMemo.get(fn), key = changed.join('\n');
  if (!m.has(key)) m.set(key, via === 'harness' ? fn(changed, { graph: treeGraph.graph, seeds: [] }) : fn(changed, treeGraph.sources, treeGraph.graph));
  return m.get(key);
}

async function selftest() {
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
      ['tests/release-plan.mjs', "const NOTES = join(ROOT, 'supabase', 'migration-notes');\n"],
      ['tests/patch-chain-guard.mjs', '// reads the chain through tools/lib/apply-order.mjs'],
    ]);
    const tb = (f) => [...impl.touched([f], SRC).keys()].sort().join(',');
    const hand = impl.pickTests([['tests/char-wipe-world.mjs', 'x'], ['tests/ci-shape.mjs', 'y']], new Set(['tests/char-wipe-world.mjs']));
    /* THROUGH A FIXTURE (2026-11-29): the econ lane's shape in miniature, then the real tree */
    const hg = impl.graphOf(HARNESS_FILES, HARNESS_SOURCES);
    const hp = (c, seeds = []) => impl.harness(c, { graph: hg, seeds });
    const has = (m, ...ts) => ts.every((t) => m.has(t));
    const viaDanger = hp(['src/core/hunt/danger.js']);
    const viaFixture = hp(['tests/hunt-core/fixtures/play-ground.mjs']);
    const lean = hp(['src/data/danger.js']);
    const onTree = (c, via) => realHarness(impl, c, via);
    const EP = 'tests/hunt-core/engine-parity.mjs';
    return [
      [has(viaDanger, 'tests/hunt-core/engine-parity.mjs') && /play-ground\.mjs > accrual\.js > combat-sim\.js > danger\.js/.test(viaDanger.get('tests/hunt-core/engine-parity.mjs') || ''),
        'an engine edit picks the test whose fixture runs it, down the imports (engine-parity > play-ground.mjs by a path > accrual.js > combat-sim.js > danger.js)'],
      [has(hp(['src/data/start-kit.js']), 'tests/hunt-core/engine-parity.mjs'), 'a data row a fixture names picks the test that loads the fixture'],
      [has(viaFixture, 'tests/hunt-core/engine-parity.mjs', 'tools/balance-program/cell.mjs', 'tests/cell-bands.mjs'), 'a changed fixture picks what loads it by a path, and the importers of a tool that does'],
      [has(hp(['src/core/rng.js'], ['tests/_mutant-batch.mjs']), 'tests/hunt-core/uses-h9.mjs'), 'a helper touchedBy picked that a fixture imports hits the fixture; h9.js is found by its resolved import (no name under four letters)'],
      [has(hp(['tests/fixtures/hunt-envelope.json']), 'tests/hunt-core/engine-parity.mjs'), 'a data file a fixture reads picks the test that loads the fixture'],
      [(() => { const t = impl.touchedFor(['src/core/hunt/danger.js'], HARNESS_SOURCES, hg); return t.get('tests/hunt-core/danger.mjs') === 'loads danger.js' && t.has('tests/hunt-core/engine-parity.mjs'); })()
        && impl.touchedFor(['src/core/hunt-seed.js'], HARNESS_SOURCES, hg).has('tests/hunt-core/uses-h9.mjs'),
        'the shortlist is touchedBy\'s picks (its reason first) and the fixtures\', seeded with touchedBy\'s helpers'],
      [onTree(['src/core/hunt/danger.js'], 'touchedFor').has(EP), 'BY THE REAL TREE: the shortlist main() lists for a danger.js edit holds engine-parity'],
      [(() => { const s = new Map([['tests/module-preload.mjs', '// reads the page'], ['tests/other.mjs', '// names nothing']]);
        const t = impl.touchedFor(['src/shell/social-watch.js'], s, hg), v = impl.touchedFor(['src/vendor/x-1.0.0.js', 'tests/other.mjs'], s, hg);
        return t.has('tests/module-preload.mjs') && !t.has('tests/other.mjs') && !v.has('tests/module-preload.mjs'); })(),
        'a client module\'s edit picks the page\'s graph guard (qa15-social: social-watch.js gained the whole text table, +39 KB to the sign-in form, and no test was listed); a vendor file does not'],
      [(() => { const s = new Map([...PLAYER_GUARDS, 'tests/other.mjs'].map((g) => [g, '// names nothing'])), all = (c) => PLAYER_GUARDS.every((g) => impl.touchedFor(c, s, hg).has(g));
        return all(['src/shell/social-watch.js']) && all(['src/styles/work.css']) && !all(['supabase/migrations/1-x.sql']); })(),
        'a module\'s or a sheet\'s edit picks the three guards that read and open the game as a player does (lane/plain-words); a migration does not'],
      [!lean.has('tests/unit-sim.mjs') && !lean.has('tests/roster-ui.mjs') && hp(['src/shell/windows/party-roster.js']).size === 0,
        'LEAN: a test\'s own named file is not followed down its imports (unit-sim names combat-sim.js; roster-ui a window that imports the edited data)'],
      [['src/core/hunt/danger.js', 'src/core/combat-sim.js', 'src/data/monsters.js', 'src/data/danger.js', 'src/data/start-kit.js'].every((f) => onTree([f]).has(EP)),
        'BY THE REAL TREE: an edit to hunt/danger.js, combat-sim.js, data/monsters.js, data/danger.js or start-kit.js picks engine-parity'],
      [onTree(ECON_DIFF).has(EP), 'BY THE REAL TREE: lane/a29-econ\'s diff (3d29c5cb8, red first on next in run 46316557986) picks engine-parity'],
      [![...onTree(['src/shell/windows/party-roster.js', 'src/styles/hunt.css']).keys()].some((t) => t.startsWith('tests/hunt-core/')),
        'BY THE REAL TREE, LEAN: a window and a stylesheet reach no hunt-core test through a fixture'],
      [(() => { const s = new Map([['tests/a-iron.mjs', "import { mutate } from './_alpha-windows.mjs';\nX = 'src/styles/a.css';\nmutate(g)"], ['tests/b.mjs', "'src/styles/a.css'"], ['tests/c-iron.mjs', "import { pageRun } from './_alpha-windows.mjs';\n'src/styles/a.css'"]]);
        const go = (c) => impl.still(c, [...s.keys()], s).map((x) => x.join(' ')).join();
        return go(['src/styles/a.css']) === 'tests/a-iron.mjs --mutate --still-shows' && go(['src/shell/a.js', 'docs/a.css']) === ''; })(),
        'a stylesheet\'s edit asks each picked screen test on the shared harness whether its layout faults still show; no other edit does'],
      [tb('tools/balance-program/levers/world.mjs') === 'tests/levers-x.mjs', 'an edit to levers/world.mjs picks its importer only, never a walk importing qa/local-world.mjs'],
      [tb('supabase/migration-notes/1195-x.sql.json').split(',').includes('tests/release-plan.mjs'),
        'a changed apply note picks the release plan, which reads every note\'s words as its dependencies (12-11: a "folded into" reached GitHub)'],
      [tb('supabase/migrations/1700-x.sql').split(',').includes('tests/patch-chain-guard.mjs'),
        'a migration picks the patch-chain guard (12-23: 1640 spliced two bodies already two deep, and only GitHub said so)'],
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
      [dis.join(' ') === `workflow run smoke.yml --ref lane/c-x -f rehearse_range=${sha('a')}..${H}`, 'the dispatch is a rehearsal of the lane\'s own range on its own ref (never rehearse_range=full)'],
      [impl.pickRun(runs, { head: H, before: new Set(['1']) })?.databaseId === 3 && impl.pickRun(runs, { head: H, before: new Set(['1', '3']) }) === null,
        'the run found is the new dispatch of this head, never an older one or a push'],
    ];
  };
  const real = { pickTests, proofArgs, nearestBase, firstWithout, remoteRefusal, dispatchArgs, pickRun, touched: (c, s) => touchedBy(c, s),
    graphOf: (f, s) => harnessGraph(f, s), harness: harnessPicks, touchedFor, still: stillShows };
  const isModule = (f) => /\.(m?js|ts)$/.test(f);
  for (const [c, m] of checks(real)) ok(c, m);
  const by = byHandTools();
  ok(by.has('tests/char-wipe-world.mjs') && !by.has('tests/ci-shape.mjs'), 'the by-hand list is tests/guards-unregistered.json\'s (the world walks), no CI guard');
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
    ['a layout edit asks no screen test whether its faults still show', { ...real, still: () => [] }],
    ['every edit asks', { ...real, still: (c, t, s) => stillShows(['src/x.css'], t, s) }],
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
    ['the dispatch is the full sweep whatever the diff', { ...real, dispatchArgs: (b) => ['workflow', 'run', 'smoke.yml', '--ref', b] }],
    ['an older run is reported', { ...real, pickRun: (r, o) => pickRun(r, { ...o, before: new Set() }) }],
    /* THROUGH A FIXTURE (2026-11-29) */
    ['fixtures are not followed (the 11-29 gap: the econ lane\'s danger.js went red first on next)', { ...real, harness: () => new Map() }],
    ['main lists touchedBy alone', { ...real, touchedFor: (c, s) => touchedBy(c, s) }],
    ['a client module\'s edit skips what a player reads and sees (lane/plain-words)', { ...real, touchedFor: (c, s, g) => touchedFor(c, s, g, GRAPH_GUARDS, []) }],
    ['a client module\'s edit picks no page-graph guard (lane/signin-weight)', { ...real, touchedFor: (c, s, g) => touchedFor(c, s, g, []) }],
    ['a fixture loaded by a path string is not followed (engine-parity\'s join(ROOT, …play-ground.mjs))', { ...real, harness: (c, o) => harnessPicks(c, o, { loads: () => false }) }],
    ['the engine\'s imports below a fixture are not followed (only what it names)', { ...real,
      graphOf: (f, s) => harnessGraph(f, s, { imports: (rel, text) => (isFixture(rel) ? moduleImports(rel, text) : []) }) }],
    ['a changed fixture picks nothing', { ...real, harness: (c, o) => harnessPicks(c.filter((f) => !isFixture(f)), o) }],
    ['touchedBy\'s helpers do not seed the fixtures', { ...real, harness: (c, o) => harnessPicks(c, { ...o, seeds: [] }) }],
    ['a fixture imported by its resolved path is not found (h1.js: no name under four letters)', { ...real, harness: (c, o) => harnessPicks(c, { ...o, graph: { ...o.graph, loaders: new Map() } }) }],
    ['a picked tool\'s importers are not picked', { ...real, harness: (c, o) => harnessPicks(c, { ...o, graph: { ...o.graph, importers: new Map() } }) }],
    ['a data file a fixture reads is not followed', { ...real, harness: (c, o) => harnessPicks(c.filter(isModule), o) }],
    ['NOT LEAN: every test\'s named file is followed down its imports (280 to 370 of 530 tests for a core edit)', { ...real,
      graphOf: (f, s) => harnessGraph(f, s, { harness: (p) => isFixture(p) || p.startsWith('tests/') }) }],
  ]) {
    const missed = checks(impl).every(([c]) => c);
    console.log(`  ${missed ? 'MISSED  ' : 'CAUGHT  '} mutant: ${label}`);
    if (missed) fails.push(`mutant missed: ${label}`);
  }
  await plainSelftest(ok, fails);
  console.log(fails.length ? `guards-for --selftest FAILED: ${fails.length}` : 'guards-for --selftest: the lane proves what a release proves, a test runs what its fixture runs, --remote dispatches only a pushed lane\'s own range, --run reuses only a green whose inputs held, every mutant caught');
  return fails.length ? 1 : 0;
}

/* --run, end to end with a fake process runner over a planted repo: the runner writes the trace a real run of the test would (its
   file and what it read), so the store, the pool and the writer rule are the real ones. */
async function plainSelftest(ok, fails) {
  const root = mkdtempSync(join(tmpdir(), 'hr-guards-for-plain-'));
  const W = (rel, text) => { mkdirSync(join(root, rel, '..'), { recursive: true }); writeFileSync(join(root, rel), text); };
  for (const [rel, text] of [['package-lock.json', '{}'], ['tests/a.mjs', 'a'], ['tests/b.mjs', 'b'], ['tests/c.mjs', 'c'], ['tests/w.mjs', 'w'], ['tests/r.mjs', 'r'],
    ['src/x.js', 'x'], ['src/y.js', 'y']]) W(rel, text);
  const hashOf = (rel) => createHash('sha256').update(readFileSync(join(root, rel))).digest('hex').slice(0, 32);
  /* name → [status (or a function of what runs beside it), what it reads, what it writes, ms] */
  const PLAN = { 'tests/a.mjs': [0, ['src/x.js'], [], 5], 'tests/b.mjs': [0, ['src/y.js'], [], 5], 'tests/c.mjs': [1, ['src/x.js'], [], 5],
    'tests/w.mjs': [0, ['src/x.js'], ['src/out.txt'], 60], 'tests/r.mjs': [(beside) => (beside.has('tests/w.mjs') ? 1 : 0), ['src/y.js'], [], 20] };
  const running = new Set();
  let calls = [];
  const start = async (argv, { env }) => {
    const [name] = argv;
    const [status, reads, writes, ms] = PLAN[name];
    calls.push({ name, traced: Boolean(env.HR_READ_TRACE) });
    running.add(name);
    if (env.HR_READ_TRACE) {
      writeFileSync(join(env.HR_READ_TRACE, `${process.pid}-0.trace`), [`f\t${join(root, name)}\t${hashOf(name)}`, ...reads.map((r) => `f\t${join(root, r)}\t${hashOf(r)}`),
        ...writes.map((w) => `w\t${join(root, w)}`)].join('\n') + '\n');
    }
    await new Promise((r) => setTimeout(r, ms));
    const verdict = typeof status === 'function' ? status(running) : status;   // what ran beside it, as it ends
    running.delete(name);
    return { status: verdict, ms, out: verdict ? `${name} red` : '' };
  };
  const go = async (impl, names, o = {}) => {
    calls = [];
    const lines = [];
    const r = await impl.runPlain(names.map((n) => [n]), { root, jobs: 2, cache: 'on', where: 'lane/selftest', log: (l) => lines.push(l), start, store: join(root, 'store'), ...o });
    return { ...r, lines: lines.join('\n'), ran: calls.map((c) => c.name).sort().join(','), calls };
  };
  const checks = async (impl) => {
    rmSync(join(root, 'store'), { recursive: true, force: true });   // the store, pinned inside the planted repo (never a real one)
    const out = [];
    const first = await go(impl, ['tests/a.mjs', 'tests/b.mjs']);
    const again = await go(impl, ['tests/a.mjs', 'tests/b.mjs']);
    out.push([first.ran === 'tests/a.mjs,tests/b.mjs' && first.red === 0 && again.ran === '' && /✓ tests\/a\.mjs \(cached: green .* on lane\/selftest/.test(again.lines),
      'a green re-run with every byte the same is reused, printed "cached" (and where it was green)']);
    W('src/x.js', 'x2');
    const moved = await go(impl, ['tests/a.mjs', 'tests/b.mjs']);
    W('src/x.js', 'x');
    out.push([moved.ran === 'tests/a.mjs', 'a byte in what one test read re-runs that test only']);
    const red1 = await go(impl, ['tests/c.mjs']), red2 = await go(impl, ['tests/c.mjs']);
    out.push([red1.red === 1 && red2.red === 1 && red2.ran === 'tests/c.mjs' && /✗ tests\/c\.mjs exit 1/.test(red2.lines), 'a red is never reused: it runs and is read every time']);
    const fresh = await go(impl, ['tests/a.mjs', 'tests/b.mjs'], { cache: 'refresh' });
    out.push([fresh.ran === 'tests/a.mjs,tests/b.mjs', '--no-cache runs every test']);
    const off = await go(impl, ['tests/a.mjs'], { cache: 'off' });
    out.push([off.ran === 'tests/a.mjs' && off.calls.every((c) => !c.traced), 'HR_VERDICT_CACHE=0 runs untraced (the run as it was, N at a time)']);
    const pair = await go(impl, ['tests/w.mjs', 'tests/r.mjs'], { cache: 'refresh' });
    out.push([pair.red === 0 && /↻ tests\/r\.mjs was red beside tests\/w\.mjs, which wrote @\/src\/out\.txt/.test(pair.lines) && /✓ tests\/r\.mjs \(\d+s\) \(alone\)/.test(pair.lines),
      'a red beside a test that wrote inside the repo is re-run alone, and that run is the verdict']);
    const wLater = await go(impl, ['tests/w.mjs', 'tests/r.mjs'], { cache: 'refresh' });
    out.push([!/↻/.test(wLater.lines) && wLater.red === 0, 'the writer is learned (the profile) and runs alone from then on']);
    rmSync(join(root, 'store'), { recursive: true, force: true });
    const besideKeep = await go(impl, ['tests/w.mjs', 'tests/a.mjs'], { profile: {} });
    const besideAgain = await go(impl, ['tests/a.mjs'], { profile: {} });
    out.push([/not kept, so they run every time: .*tests\/a\.mjs \(ran beside tests\/w\.mjs/.test(besideKeep.summary.join('\n')) && besideAgain.ran === 'tests/a.mjs',
      'a green that ran beside a repo writer is not kept (it read a tree in motion)']);
    out.push([exitCode(0, 0) === 0 && exitCode(1, 0) === 1 && exitCode(0, 1) === 1 && exitCode(0, 2) === 1 && exitCode(0, 3) === 0, 'the exit is as before: a red test or proof run is 1; proofs left to GitHub are not red']);
    out.push([jobsArg(['--run', '--jobs', '3']) === 3 && jobsArg(['--jobs', '0']) === null && jobsArg(['--jobs', 'x']) === null && jobsArg([], 20) === 4 && jobsArg([], 4) === 1,
      '--jobs N, or min(4, cores/4)']);
    return out;
  };
  try {
    const real = { runPlain };
    for (const [c, m] of await checks(real)) ok(c, m);
    for (const [label, impl] of [
      ['--no-cache still reuses', { runPlain: (r, o) => runPlain(r, { ...o, cache: o.cache === 'refresh' ? 'on' : o.cache }) }],
      ['HR_VERDICT_CACHE=0 still traces', { runPlain: (r, o) => runPlain(r, { ...o, cache: o.cache === 'off' ? 'refresh' : o.cache }) }],
      ['a red beside a repo writer is not re-run alone', { runPlain: (r, o) => runPlain(r, { ...o, rules: { rerunAlone: false } }) }],
      ['a green beside a repo writer is kept', { runPlain: (r, o) => runPlain(r, { ...o, rules: { keepBeside: true } }) }],
      ['the profile is never read (a writer never learned)', { runPlain: (r, o) => runPlain(r, { ...o, profile: {} }) }],
    ]) {
      const missed = (await checks(impl)).every(([c]) => c);
      console.log(`  ${missed ? 'MISSED  ' : 'CAUGHT  '} mutant: ${label}`);
      if (missed) fails.push(`mutant missed: ${label}`);
    }
  } finally { rmSync(root, { recursive: true, force: true }); }
}

// ── --run: the plain tests, N at a time, a green with byte-identical inputs reused ─────────────────
/** The run's exit: 1 on a red plain test or a red proof run (1, or 2 its harness); 0 otherwise (3, proofs left to GitHub, is not red). Pure. */
export const exitCode = (red, proofs) => (red || proofs === 1 || proofs === 2 ? 1 : 0);
/** --jobs N, or the default; null for a value that is not a whole number of 1 or more. Pure but for the PC's cores. */
export function jobsArg(args, cores) {
  const i = args.indexOf('--jobs');
  if (i < 0) return defaultJobs(cores);
  const n = Number(args[i + 1]);
  return Number.isInteger(n) && n >= 1 ? n : null;
}
const ago = (at) => { const m = Math.round((Date.now() - at) / 60000); return m < 60 ? `${m} min ago` : `${Math.floor(m / 60)} h ${m % 60} min ago`; };
const isRepoWrite = (w) => w.startsWith('@/');

/**
 * Runs the plain tests (`runs`: argv lists) through the pool and the verdict store. cache: 'on' (reuse, keep), 'refresh' (run all, keep),
 * 'off' (no trace, no store: the run before 2026-12-07, N at a time). `start` is the process runner (the selftest's fake).
 * Resolves { red, summary: [lines] }; prints one line per test as it ends (cached ones first).
 */
export async function runPlain(runs, { root, jobs, cache = 'on', where = '?', log = console.log, start = runNode, timeoutMs = 15 * 60000, profile, store = storeDir(root),
  rules: { rerunAlone = true, keepBeside = false } = {} } = {}) {
  const t0 = Date.now();
  const traced = cache !== 'off';
  const known = profile || (traced ? readProfile(root, store) : {});
  const fp = memoFp();
  const items = [], hits = [];
  for (const argv of runs) {
    const name = argv.join(' ');
    const key = traced ? verdictKey(argv, { root }) : null;
    const hit = cache === 'on' ? lookup(key, { root, fp, dir: store }) : null;
    if (hit) hits.push({ name, hit });
    else items.push({ name, argv, key, ...needsOf(argv[0], root, known) });
  }
  for (const { name, hit } of hits.sort((a, b) => (a.name < b.name ? -1 : 1))) {
    log(`  ✓ ${name} (cached: green ${ago(hit.at)} on ${hit.where}, every byte it read the same; ${Math.round(hit.ms / 1000)}s not spent)`);
  }
  const traces = traced ? mkdtempSync(join(tmpdir(), 'hr-guards-for-')) : null;
  let n = 0;
  const one = async (it) => {
    const td = traced ? join(traces, String(++n)) : null;
    if (td) mkdirSync(td);
    const t1 = Date.now();
    const r = await start(it.argv, { cwd: root, env: td ? tracedEnv(process.env, td) : process.env, timeoutMs });
    r.span = [t1, Date.now()];
    if (td) {
      try { r.judged = judgeTrace(readTraceDir(td), { root, traceDir: td, entry: it.argv[0] }); }
      catch (e) { r.judged = { reads: [], writes: [], why: `its trace could not be read (${e.code || e.message})` }; }
    }
    return r;
  };
  let red = 0;
  const say = (it, r, note = '') => {
    const secs = Math.round(r.ms / 1000);
    if (r.status === 0) { log(`  ✓ ${it.name} (${secs}s)${note}`); return; }
    const tail = String(r.out || '').trim().split('\n').slice(-12).join('\n      ');
    log(`  ✗ ${it.name} exit ${r.status ?? 'timeout'} (${secs}s)${note}\n      ${tail}`);
  };
  const results = await runPool(items, { jobs, start: one, onDone: (it, r) => say(it, r) });
  /* a test that wrote inside the repo while another ran: the other read a tree in motion. Its red is re-run alone (the verdict of
     record); its green is not kept. The writer runs alone from now on (the profile). */
  const spanOf = (it) => results.get(it.name).span;
  const writers = items.filter((it) => (results.get(it.name).judged?.writes || []).some(isRepoWrite));
  const beside = (it) => writers.find((w) => w !== it && spanOf(w)[0] < spanOf(it)[1] && spanOf(it)[0] < spanOf(w)[1]);
  for (const it of items) {
    const w = beside(it);
    if (results.get(it.name).status === 0 || !w || !rerunAlone) continue;
    log(`  ↻ ${it.name} was red beside ${w.name}, which wrote ${(results.get(w.name).judged.writes.find(isRepoWrite))} inside the repo: re-run alone`);
    const r = await one(it);
    r.alone = true;
    results.set(it.name, r);
    say(it, r, ' (alone)');
  }
  for (const it of items) if (results.get(it.name).status !== 0) red++;
  /* keep the greens; learn what each test needed */
  const summary = [];
  let kept = 0;
  const notKept = [];
  if (traced) {
    const seen = {};
    for (const it of items) {
      const r = results.get(it.name), j = r.judged;
      const file = it.argv[0];
      seen[file] = { ms: r.ms, at: Date.now(), ...(j?.cpuMs && r.ms ? { par: Math.round((j.cpuMs / r.ms) * 10) / 10 } : {}), ...(j?.browser ? { browser: true } : {}),
        ...(j?.reads.some(([k, p]) => k === 'p' && /@electric-sql[\\/]pglite$/.test(p)) ? { db: true } : {}),
        ...((j?.writes || []).some(isRepoWrite) ? { writesRepo: j.writes.find(isRepoWrite) } : {}) };
      if (r.status !== 0) continue;
      const why = j?.why || (!r.alone && !keepBeside && beside(it) ? `ran beside ${beside(it).name}, which wrote inside the repo` : null);
      if (why) { notKept.push(`${it.name} (${why})`); continue; }
      if (record(it.key, { test: it.name, status: 0, ms: r.ms, reads: j.reads, where }, { root, dir: store })) kept++;
    }
    writeProfile(seen, root, store);
    rmSync(traces, { recursive: true, force: true });
  }
  const spent = items.reduce((s, it) => s + (results.get(it.name).ms || 0), 0);
  summary.push(`  ${items.length} ran, ${jobs} at a time (${Math.round(spent / 1000)} s of test time in ${Math.round((Date.now() - t0) / 1000)} s)`
    + (cache === 'on' ? `; ${hits.length} reused (cached; --no-cache runs them); ${kept} green(s) kept`
      : cache === 'refresh' ? `; none reused (--no-cache); ${kept} green(s) kept` : '; no cache'));
  if (notKept.length) summary.push(`  greens not kept, so they run every time: ${notKept.slice(0, 6).join('; ')}${notKept.length > 6 ? `; +${notKept.length - 6} more` : ''}`);
  return { red, summary, results, hits };
}

// ── the CLI ──────────────────────────────────────────────────────────────────
async function main(args) {
  if (args.includes('--selftest')) return selftest();
  const t0 = Date.now();
  const head = git(['rev-parse', 'HEAD']);
  const auto = args.includes('--base') ? null : laneBase(head);
  const base = args.includes('--base') ? args[args.indexOf('--base') + 1] : auto?.at || 'origin/main';
  if (args.includes('--remote')) return remote(base);
  const changed = changedFiles(process.cwd(), `${base}...HEAD`, { worktree: true });
  const sources = guardSources(process.cwd());
  const touched = touchedFor(changed, sources, readHarness(process.cwd(), sources));
  const byHand = byHandTools();
  const pick = pickTests(touched, byHand);
  const list = [...pick.entries()].sort();
  const named = auto ? (auto.before ? `${auto.ref} as it stood before it took this lane in (${base.slice(0, 9)})` : auto.ref) : base;
  console.log(`${changed.length} changed files vs ${named}${auto ? ` (the nearest base: ${auto.ahead} commit(s) since its merge base${auto.ahead === 0 ? ', so the diff is the uncommitted work' : ''})` : ''} → ${list.length} tests`);
  const handOnly = [...touched.keys()].filter((t) => byHand.has(t)).sort();
  if (handOnly.length) console.log(`  not run (by-hand tools no workflow runs, tests/guards-unregistered.json): ${handOnly.join(' ')}`);
  /* the boot path's weight is the site build's (SITE-10), judged only on the default delivery: esbuild, a devDependency (borrow an install) */
  const site = changed.some((f) => clientModule(f) || /^[^/]+\.html$/.test(f) || /^src\/.+\.css$/.test(f)) ? ['tools/build-site.mjs', '--check'] : null;
  const still = args.includes('--no-proofs') ? [] : stillShows(changed, list.map(([t]) => t), sources);
  if (!args.includes('--run')) {
    for (const [t, why] of list) console.log(`  node ${t}   (${why})`);
    if (site) console.log(`  node ${site.join(' ')}   (a page, client module or stylesheet changed: SITE-10, the boot path's weight; needs esbuild)`);
    for (const s of still) console.log(`  node ${s.join(' ')}   (a stylesheet changed: do this suite's planted layout faults still show?)`);
    console.log(`  + the proofs a release runs for this diff: node tools/preflight.local.mjs --proofs --as-release --list --base ${base}`);
    return 0;
  }

  const runs = list.map(([t]) => [t]).concat(site ? [site] : [], still);
  const jobs = jobsArg(args);
  if (jobs === null) { console.error('guards-for: --jobs wants a whole number of 1 or more'); return 2; }
  const cache = !cacheOn() || !HOOKS_OK ? 'off' : args.includes('--no-cache') ? 'refresh' : 'on';
  if (cacheOn() && !HOOKS_OK) console.log(`guards-for: the cache needs Node 22.15+ (module.registerHooks) to see imports; this is ${process.version}, so nothing is reused or kept`);
  const where = git(['rev-parse', '--abbrev-ref', 'HEAD']) || basename(process.cwd());
  const plain = await runPlain(runs, { root: process.cwd(), jobs, cache, where });
  const red = plain.red;
  console.log(red ? `RED: ${red} of ${runs.length}` : `GREEN: ${runs.length} of ${runs.length}`);
  for (const l of plain.summary) console.log(l);

  let proofs = 0;
  const pArgs = proofArgs(args, base);
  if (pArgs) {
    const dirty = (spawnSync('git', ['status', '--porcelain'], { encoding: 'utf8' }).stdout || '').trim();
    if (dirty) console.log('\nguards-for: UNCOMMITTED changes are not in the proofs\' diff (GitHub reads commits): commit, then run again');
    console.log(pArgs.includes('--as-release') ? '\nThe proofs a release runs for this diff:' : '\nEvery proof this diff touches (--proofs):');
    const p = spawnSync(process.execPath, [fileURLToPath(new URL('./preflight.local.mjs', import.meta.url)), ...pArgs], { stdio: 'inherit' });
    proofs = p.status ?? 1;
    if (proofs === 3) console.log('guards-for: some proofs were NOT JUDGED here; GitHub will judge them');
  }
  const how = !pArgs ? 'no proofs (--no-proofs)' : pArgs.includes('--as-release')
    ? 'the proofs a release runs (the protected guards you edited); any touched proof listed as skipped is proved by GitHub\'s nightly sweep. --proofs runs them here, --remote runs this plan on GitHub'
    : 'every touched proof (--proofs)';
  console.log(`\nguards-for: ${list.length} plain test(s) ${red ? `RED ${red}` : 'green'}; ${how}. ${Math.round((Date.now() - t0) / 1000)} s`);
  return exitCode(red, proofs);
}

if (isMain(import.meta.url)) process.exitCode = await main(process.argv.slice(2));
