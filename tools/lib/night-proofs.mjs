// ════════════════════════════════════════════════════════════════════════
// tools/lib/night-proofs.mjs — WHAT WAITS FOR THE NIGHT (Tyler, 2026-12-23: "Yes, the whole list").
//
// A run spent 1,712 of its 2,293 machine-minutes breaking the code on purpose to see each test notice. "Nightly only"
// (HR_RELEASE_PROOFS=nightly-only, 2026-11-19) was meant to keep that off releases, and 29 of the 61 long runs of
// 12-20..12-22 were near-full sweeps all the same: an edit of smoke.yml outside its steps, a last nightly that was not green,
// a base the nightly had not seen. In the 46 red runs of those days 171 reds were a proof's own, and none was a fault in the game.
//
// THE RULE (HR_RELEASE_PROOFS: protected-only). On every run but the full sweep (the nightly, a sweep asked for by hand, a local run):
//   a plain test                 always runs, but for the few in NIGHT_RUNS
//   a proof, or a NIGHT_RUNS     runs when ITS OWN TEST WAS EDITED since the commit this job is measured from, or when the last
//                                nightly went red on it or was cut off before it, and the test is PROTECTED; otherwise the nightly runs it
// PROTECTED is every test that is not in OPEN: a new test is protected until somebody writes down why it need not be. OPEN holds
// the tests that judge how the game looks, reads or paces: a proof of theirs that breaks says nothing about anybody's items, gold,
// XP, saves, account or security, and the nightly says so the next morning.
// When the diff cannot be read, every protected proof runs (fail safe). Nothing here starts a full sweep, and a command a push
// stops running is still red (mutant-gate.mjs, STEPS MOVED, `lost`).
//
// tools/mutant-gate.mjs asks nightDecide per command; tests/night-proofs.mjs holds every rule and both lists to smoke.yml.
// ════════════════════════════════════════════════════════════════════════
import { PROOF_FLAG, guardFileOf, isGated, touchedBy, unwrapGate } from './guard-deps.mjs';
import { runKey } from './workflow-delta.mjs';

/** The plain runs that wait for the night: the command, as smoke.yml has it behind the gate -> why, and what still runs by day. */
const WALK = 'a walk of the whole game in a browser, minutes each; by day the rules it walks are proven in their own tests';
export const NIGHT_RUNS = Object.freeze({
  'node tests/lineup-v4.mjs --measure --shard=1/3': 'whole hunts by every mix of four, an hour of them: party balance, which no release waits for',
  'node tests/lineup-v4.mjs --measure --shard=2/3': 'whole hunts by every mix of four, an hour of them: party balance, which no release waits for',
  'node tests/lineup-v4.mjs --measure --shard=3/3': 'whole hunts by every mix of four, an hour of them: party balance, which no release waits for',
  'node tests/lineup-v4.mjs --joined=3 --keep-world': 'whole hunts by every mix of four, an hour of them: party balance, which no release waits for',
  'node tests/mutant-control.mjs': 'the clean half of the database proofs, which run at night; it proves nothing about the game',
  'node tests/pglite-template.mjs --verify --for=db-replay': 'the test database\'s own cache; every restore checks its fingerprint by day',
  'node tests/art-in-frames.mjs --every': 'every kind of control pressed and four looks at two sizes; each window and its tabs are read by day in the look that needs the most room',
  'node tests/art-in-frames.mjs --stages': 'whole tests of four other windows played again in that look; each of them runs by day in its own',
  'node tests/words-in-boxes.mjs --every --lang=en': 'every control of every window pressed at four sizes, ten minutes a language; each window and its tabs are read by day',
  'node tests/words-in-boxes.mjs --every --lang=pt': 'every control of every window pressed at four sizes, ten minutes a language; each window and its tabs are read by day',
  'node tests/words-in-boxes.mjs --every --lang=pl': 'every control of every window pressed at four sizes, ten minutes a language; each window and its tabs are read by day',
  'node tests/utc-midnight-replay.mjs --night --shard=1/4': 'ten more seconds around midnight; three clock times run by day',
  'node tests/utc-midnight-replay.mjs --night --shard=2/4': 'ten more seconds around midnight; three clock times run by day',
  'node tests/utc-midnight-replay.mjs --night --shard=3/4': 'ten more seconds around midnight; three clock times run by day',
  'node tests/utc-midnight-replay.mjs --night --shard=4/4': 'ten more seconds around midnight; three clock times run by day',
  'node tests/all-heroes-world.mjs': WALK,
  'node tests/away-recap-world.mjs': WALK,
  'node tests/bag-expand-world.mjs': WALK,
  'node tests/bug-digest-world.mjs': WALK,
  'node tests/char-wipe-world.mjs': WALK,
  'node tests/day-skip-world.mjs': WALK,
  'node tests/end-card-world.mjs': WALK,
  'node tests/gm-events-world.mjs': WALK,
  'node tests/gm-notices-world.mjs': WALK,
  'node tests/gm-scrolls-world.mjs': WALK,
  'node tests/gm-tools-world.mjs': WALK,
  'node tests/hearth-forge-world.mjs': WALK,
  'node tests/honor-roll-world.mjs': WALK,
  'node tests/lang-world.mjs': WALK,
  'node tests/next-step-world.mjs': WALK,
  'node tests/rare-open-world.mjs': WALK,
  'node tests/recruits-world.mjs': WALK,
  'node tests/signature-upgrade-world.mjs': WALK,
  'node tests/slot-doors-world.mjs': WALK,
  'node tests/temper-pane-world.mjs': WALK,
  'node tests/tower-world.mjs': WALK,
  'node tests/town-shows-world.mjs': WALK,
  'node tests/town-works-world.mjs': WALK,
  'node tests/work-board-world.mjs': WALK,
  'node tests/work-discovery-world.mjs': WALK,
});

const SCREEN = 'how a screen looks and answers';
const WORLD = 'how the world and its art are drawn';
const PACE = 'balance and pace';
const SPEED = 'how fast a page is';
/** The tests whose proofs always wait for the night: the guard file -> what it judges. Every other test is protected. */
export const OPEN = Object.freeze({
  'tests/alpha-windows-frame.mjs': SCREEN,
  'tests/alpha-windows-hunts.mjs': SCREEN,
  'tests/alpha-windows-pure.mjs': SCREEN,
  'tests/alpha-windows-return.mjs': SCREEN,
  'tests/alpha-windows-storage.mjs': SCREEN,
  'tests/alpha-windows-work.mjs': SCREEN,
  'tests/boss-call-window.mjs': SCREEN,
  'tests/catacombs-window.mjs': SCREEN,
  'tests/character-window.mjs': SCREEN,
  'tests/death-popup.mjs': SCREEN,
  'tests/faction-window.mjs': SCREEN,
  'tests/farm-window.mjs': SCREEN,
  'tests/field-contrast.mjs': SCREEN,
  'tests/hero-names-iron.mjs': SCREEN,
  'tests/hud-reachable.mjs': SCREEN,
  'tests/hunt-floor-warning.mjs': SCREEN,
  'tests/hunt-screen.mjs': SCREEN,
  'tests/hunt-summary.mjs': SCREEN,
  'tests/interface-size.mjs': SCREEN,
  'tests/iron-centre.mjs': SCREEN,
  'tests/iron-item-look.mjs': SCREEN,
  'tests/iron-languages.mjs': SCREEN,
  'tests/iron-top.mjs': SCREEN,
  'tests/live-events-window.mjs': SCREEN,
  'tests/party-ui.mjs': SCREEN,
  'tests/phone-touch.mjs': SCREEN,
  'tests/pictures-back.mjs': SCREEN,
  'tests/preset-names.mjs': SCREEN,
  'tests/question-rows.mjs': SCREEN,
  'tests/talents-iron.mjs': SCREEN,
  'tests/say-why.mjs': SCREEN,
  'tests/services-window.mjs': SCREEN,
  'tests/shell-core.mjs': SCREEN,
  'tests/tally-window.mjs': SCREEN,
  'tests/top-bar.mjs': SCREEN,
  'tests/tower-window.mjs': SCREEN,
  'tests/wiki-window.mjs': SCREEN,
  'tests/window-camera.mjs': SCREEN,
  'tests/window-doors.mjs': SCREEN,
  'tests/window-focus.mjs': SCREEN,
  'tests/device-px.mjs': WORLD,
  'tests/hunt-scene.mjs': WORLD,
  'tests/hunt-scene-live.mjs': WORLD,
  'tests/outfit-masks.mjs': WORLD,
  'tests/town-walk.mjs': WORLD,
  'tests/strike-lays.mjs': WORLD,
  'tests/art-in-frames.mjs': SCREEN,
  'tests/words-in-boxes.mjs': SCREEN,
  'tests/world-assets.mjs': WORLD,
  'tests/world-core.mjs': WORLD,
  'tests/world-town-home.mjs': WORLD,
  'tests/balance-calibration.mjs': PACE,
  'tests/balance-guard.mjs': PACE,
  'tests/level-curve.mjs': PACE,
  'tests/lineup-v4.mjs': PACE,
  'tests/start-kit-pace.mjs': PACE,
  'tests/perf-budget.mjs': SPEED,
});

/* ON A RELEASE THAT IS ITS OWN SWEEP TOO (2026-12-28). v0.3.58's first full run went red in 13 parts and 10 of them were nothing but a planted fault of a
   look, wording or balance test that no longer showed; none was a fault in the game. The tests themselves still run on every release. A proof of
   an OPEN test, and an OPEN test's night run, wait for the nightly there as well, except where the screen is one a player buys on: */
export const BUYS = Object.freeze(['tests/services-window.mjs', 'tests/farm-window.mjs', 'tests/alpha-windows-work.mjs']);
/** Does this command wait for the nightly even on a release that proves everything? What the nightly finds red is asked by the next look
    before a release (tools/before-release.local.mjs), which no release run starts without. Pure. */
export function waitsOnSweep(cmd, guard = guardFileOf(cmd), { open = OPEN, nights = NIGHT_RUNS, buys = BUYS } = {}) {
  const inner = unwrapGate(cmd);
  return !!guard && !isProtected(guard, open) && !buys.includes(norm(guard)) && (PROOF_FLAG.test(inner) || Object.hasOwn(nights, runKey(inner)));
}

/* THE OLD INTERFACE'S LOOK TESTS (Tyler, 2026-12-29: "get rid of the old ui"). A computer draws the new one alone; a phone and a tablet still draw
   these windows, so every one of the tests goes on running by day. Nobody changes the old windows now, and their planted faults were about 500 of
   the night's machine-minutes: one of these proofs runs when something it reads changed (the look before a release asks it), never every night.
   They go with the old windows, once a phone has the new ones. */
export const OLD_LOOK = Object.freeze([
  'alpha-windows-frame', 'alpha-windows-hunts', 'alpha-windows-return', 'alpha-windows-storage', 'boss-call-window', 'catacombs-window',
  'character-window', 'death-popup', 'device-px', 'faction-window', 'field-contrast', 'hud-reachable', 'hunt-screen', 'live-events-window',
  'party-ui', 'preset-names', 'question-rows', 'say-why', 'tally-window', 'top-bar', 'tower-window', 'town-walk', 'wiki-window', 'window-camera',
  'window-doors'
].map((n) => `tests/${n}.mjs`));
/** Is this a proof the nightly leaves to the look before a release? Pure. */
export const restsAtNight = (cmd, guard = guardFileOf(cmd), old = OLD_LOOK) => !!guard && old.includes(norm(guard)) && PROOF_FLAG.test(unwrapGate(cmd));

const norm = (p) => p.replace(/\\/g, '/').replace(/^\.\//, '');
export const isProtected = (guard, open = OPEN) => !Object.hasOwn(open, norm(guard));

/**
 * Is `file` the test `guard` itself: the file, a file of its name beside it (its *.mutant-rules.json, its fixture), or a file of its
 * own folder (tests/<name>/, and for a folder's run-all.mjs the folder)? Pure.
 */
export function ownFile(guard, file) {
  const g = norm(guard);
  if (file === g) return true;
  const stem = g.replace(/\.\w+$/, '');
  return file.startsWith(`${stem}.`) || file.startsWith(`${stem}/`) || (g.endsWith('/run-all.mjs') && file.startsWith(g.slice(0, -'run-all.mjs'.length)));
}

/**
 * guard -> why, for the guards of `guards` that were edited: by their own files (ownFile), and a tool's (tools/) also by a tools/
 * file it loads: a selftest of a tool proves the tool, whose code is its lib's. Pure but for `sources` (guard-deps guardSources).
 */
export function editedGuards(changed, guards, sources = new Map()) {
  const out = new Map();
  for (const g of new Set(guards.filter(Boolean).map(norm))) {
    const f = changed.find((c) => ownFile(g, c));
    if (f) out.set(g, f === g ? 'the test was edited' : `${f} is its own`);
  }
  const tools = changed.filter((f) => f.startsWith('tools/'));
  if (tools.length) for (const [g, why] of touchedBy(tools, sources)) if (g.startsWith('tools/') && !out.has(g)) out.set(g, `a tool it loads was edited: ${why}`);
  return out;
}

/**
 * The runs the last nightly did not prove, as smoke.yml has them now: { run (runKey) -> why }. `failed` and `unfinished` are the
 * sweep's (ci-history.mjs readNightly) and `steps` smoke.yml's ({ job, name, run }, run-ci-local flatSteps). A step is known by its
 * name, wherever it sits now. A step stops at its first red, so every run of it behind the gate is asked again.
 * A JOB CUT OFF IS ASKED AGAIN TOO (the safety review, 2026-12-23): it has no red step to name, so each of its steps that did not
 * finish green counts, the listed ones by name and those smoke.yml has in that job by their absence from what it finished. Pure.
 */
export function redRuns({ failed = [], unfinished = [] }, steps, id = '?') {
  const red = new Set(failed.map((f) => f.step));
  const open = new Set(unfinished.flatMap((u) => u.open));
  const done = new Map(unfinished.map((u) => [u.job, new Set(u.done)]));
  const out = {};
  for (const s of steps) {
    const cut = open.has(s.name) || (done.has(s.job) && !done.get(s.job).has(s.name));
    const why = red.has(s.name) ? 'went red on' : cut ? 'was cut off before it finished' : null;
    if (why) for (const c of s.run) if (isGated(c)) out[runKey(c)] = `the last nightly (${id}) ${why} "${s.name}"`;
  }
  return out;
}

/** Run or skip one command under the rule. `plan`: { all: why|null, proved, selected: { guard: why }, red: { run: why } }. Pure. */
export function nightDecide(cmd, plan, guard = guardFileOf(cmd), { open = OPEN, nights = NIGHT_RUNS } = {}) {
  const inner = unwrapGate(cmd);
  const key = runKey(inner);
  const proof = PROOF_FLAG.test(inner);
  if (!proof && !Object.hasOwn(nights, key)) return { run: true, why: 'a plain run — always runs' };
  if (plan.proved) return { run: false, why: `run ${plan.proved.id} on ${plan.proved.branch} proved this exact commit` };
  if (!guard) return { run: true, why: 'the guard file could not be read from the command — runs (fail safe)' };
  if (!isProtected(guard, open)) return { run: false, why: `it judges ${open[norm(guard)]}: always the nightly's` };
  if (plan.red && Object.hasOwn(plan.red, key)) return { run: true, inFull: true, why: plan.red[key] };
  if (proof && plan.all) return { run: true, inFull: true, why: `every protected proof: ${plan.all}` };
  const why = (plan.selected || {})[norm(guard)];
  return why ? { run: true, why } : { run: false, why: proof ? 'its test was not edited' : nights[key] };
}

/** The tests/ files with no run by day, and why that is right. */
export const PROOF_IS_THE_TEST = Object.freeze({
  'tests/run-ci-local.mjs': 'a tool that runs smoke.yml\'s steps on a PC; its selftest runs when it is edited',
  'tests/mutation-proof.mjs': 'the driver other proofs run on; without --selftest it does nothing, and its selftest runs when it is edited',
});
const SMOKE = 'tests/run-smoke.mjs';
/** The tests run-smoke.mjs plays itself: it imports one and calls something it imported, or starts its file. `source` is its text. Pure. */
export function playedInside(source) {
  const code = source.replace(/^\s*\/\/.*$/gm, '');
  const out = new Set([...code.matchAll(/join\(ROOT, 'tests', '([\w-]+\.mjs)'\)/g)].map((m) => `tests/${m[1]}`));
  for (const m of code.matchAll(/(?:^import \{([^}]*)\} from |const \{([^}]*)\} = await import\()'\.\/([\w-]+\.mjs)'/gm)) {
    const names = (m[1] || m[2]).split(',').map((x) => x.split(/ as |:/).pop().trim()).filter(Boolean);
    if (names.some((n) => new RegExp(`\\b${n}\\(`).test(code))) out.add(`tests/${m[3]}`);
  }
  return out;
}
/**
 * The tests whose proof waits for the night and that nothing plays by day. A proof plays the test's own checks first, and thirty tests
 * (the Market, purchases, equipping, character slots) stand in smoke.yml with nothing but a proof: run-smoke.mjs plays them by day, and
 * one it stopped calling would be gone until the night. `cmds` is every command of smoke.yml, `smoke` the text of run-smoke.mjs. Pure.
 */
export function nothingByDay(cmds, smoke, { but = PROOF_IS_THE_TEST } = {}) {
  const day = new Set(); const proved = new Set();
  for (const c of cmds) {
    const inner = unwrapGate(c); const g = guardFileOf(inner);
    if (!g || !norm(g).startsWith('tests/')) continue;
    if (PROOF_FLAG.test(inner)) { if (isGated(c)) proved.add(norm(g)); } else day.add(norm(g));
  }
  if (day.has(SMOKE)) for (const g of playedInside(smoke)) day.add(g);
  return [...proved].filter((g) => !day.has(g) && !Object.hasOwn(but, g));
}

/* THE NIGHTLY GATE under this rule is the one it was: a release needs a sweep on main that saw its base (tools/mutant-gate.mjs
   nightlyGate, ci-history.mjs sweepCovers). A release proves less by day now, so that sweep must also have judged nearly every job; one
   cut down to a few does not count, and what it went red on or never finished is asked again (redRuns). */
export const SWEEP_JUDGED = 0.9;
const VERDICT = new Set(['success', 'failure', 'timed_out']);
/** Did this sweep judge enough of its jobs to count: { jobs: { name: conclusion } }? A skipped job is no part of it. Pure. */
export function sweepJudged(jobs) {
  const all = Object.values(jobs || {}).filter((c) => c !== 'skipped');
  return all.length > 0 && all.filter((c) => VERDICT.has(c)).length >= all.length * SWEEP_JUDGED;
}
/** What the sweep `n` left for the release to prove, in words for the "Nightly gate" step. Pure. */
export function sweepLeft(n) {
  const red = (n.failed || []).map((f) => f.step);
  const cut = (n.unfinished || []).filter((u) => (n.jobs || {})[u.job] !== 'failure').map((u) => u.job);
  const few = (list, by) => `${list.slice(0, 5).join(by)}${list.length > 5 ? `${by}…` : ''}`;
  return `${cut.length ? `; ${cut.length} job(s) were cut off, whose unfinished protected proofs run here: ${few(cut, ', ')}` : ''}${red.length ? `; it went red on ${red.length} step(s), whose protected proofs run here: ${few(red, ' | ')}` : ''}`;
}
