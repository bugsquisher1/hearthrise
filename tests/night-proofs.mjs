#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/night-proofs.mjs — WHAT WAITS FOR THE NIGHT, AND WHAT MUST NOT (Tyler, 2026-12-23: "Yes, the whole list")
//
// tools/lib/night-proofs.mjs says which mutation proofs and which plain tests a run leaves to the nightly. Two ways it could go
// wrong cost a player something: a plain test, or a protected test's proof after an edit, is skipped by day (nobody sees a hole in a
// test of gold or accounts until it is live), or the night's list grows a test that never waits anywhere. So, on the rule itself,
// on the gate's plans under it, and on smoke.yml:
//
//   NP-PLAIN    a plain test always runs by day, whatever the plan
//   NP-EDIT     a protected test's proof runs when its own file, or a file of its name beside it, was edited, and not otherwise
//   NP-SRC      a change of the game alone runs no proof
//   NP-OPEN     a look, wording or balance test's proof waits, edited or not; a test nobody listed is protected
//   NP-OWN      a release that is its own sweep leaves the look, wording and balance proofs to the night, and nothing else: every plain run is played; a screen a player buys on stays
//   NP-REST     the nightly leaves out the old interface's look proofs, and nothing else; a sweep by hand proves them
//   NP-NIGHT    a listed plain run waits, and runs when its own protected test was edited
//   NP-BLIND    a diff that cannot be read runs every protected proof
//   NP-RED      a protected proof the last nightly went red on runs again, in full
//   NP-CUT      a job the last nightly cut off is no pass: its protected proofs that did not finish green run again; so does a job with
//               no steps to show, and a red run no job explains is not a nightly
//   NP-TOOL     a tool's selftest runs when a file the tool loads was edited
//   NP-WHO      pull requests, main, releases and rehearsals follow the rule; the nightly, a sweep by hand and a local run prove all
//   NP-FRAME    an edit of smoke.yml's frame or of package.json starts no full sweep
//   NP-PROVED   main's push of a commit a release run proved runs its plain tests and nothing else
//   NP-LOST     a command that a push stops running is still red
//   NP-SWEEP    a release is red when no sweep has finished for three days, and a sweep that judged too little does not count
//   NP-LISTS    smoke.yml sets the rule; every entry of both lists names a test that is there, behind the gate
//   NP-DAY      every test under tests/ with a proof that waits is also played by day, in its own step or inside run-smoke.mjs
//   NP-MONEY    the tests of gold, items, trade, accounts, saves, sign-in and the live database are protected
//
// Every run also takes rules out of the two sources, one at a time, each of which must turn its own arm red. No database, no network.
// Exit: 0 green · 1 a rule is broken, or one taken out went unnoticed · 2 harness.
//
// ci-step: client-guards | What waits for the night - plain tests and edited protected proofs never do
// ci-run: node tests/night-proofs.mjs
// ════════════════════════════════════════════════════════════════════════
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { load } from '../tools/lib/gate-moves.selftest.mjs';
import { flatSteps, parseWorkflow } from './run-ci-local.mjs';
import { GATE_PREFIX, guardFileOf, isGated, isProofCommand, unwrapGate } from '../tools/lib/guard-deps.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const WF = '.github/workflows/smoke.yml';
const YML = readFileSync(join(ROOT, WF), 'utf8').replace(/\r\n/g, '\n');
const FLAT = flatSteps(parseWorkflow(YML));
const COMMANDS = FLAT.flatMap((s) => s.run);
const SMOKE = readFileSync(join(ROOT, 'tests/run-smoke.mjs'), 'utf8').replace(/\r\n/g, '\n');
const NP = 'tools/lib/night-proofs.mjs';
const HIST = 'tools/lib/ci-history.mjs';
const GT = 'tools/mutant-gate.mjs';
const G = GATE_PREFIX;

const HOUR = 3600 * 1000;
const NOW = Date.parse('2026-12-23T12:00:00Z');
const GH = { GITHUB_ACTIONS: 'true', HR_RELEASE_PROOFS: 'protected-only', GITHUB_JOB: 'x', GITHUB_SHA: 'a'.repeat(40), GITHUB_RUN_ID: '1' };
const PUSH = { ...GH, GITHUB_EVENT_NAME: 'push', GITHUB_REF_NAME: 'release/v9.9.9' };
const GOLD = 'tests/account-gold.mjs';
const LOOK = 'tests/hunt-screen.mjs';
const [A, B] = ['1'.repeat(40), '2'.repeat(40)];

/** A two-job smoke.yml: `cmd` in the push job, or (`off`) in the nightly's own. */
const twoJobs = (cmd, off) => `on:\n  push:\n\njobs:\n  x:\n    runs-on: ubuntu-latest\n    steps:\n      - name: Kept\n        run: node tests/kept.mjs\n${off ? '' : `      - name: Moved\n        run: ${cmd}\n`}`
  + `  night:\n    runs-on: ubuntu-latest\n    if: github.event_name == 'schedule'\n    steps:\n      - name: Night\n        run: node tests/night.mjs\n${off ? `      - name: Moved\n        run: ${cmd}\n` : ''}`;

/** The arms against one copy of the gate: [id, says, holds]. A throw is a red arm. */
function arms({ N, M, HI }) {
  const out = [];
  const arm = (id, says, f) => { let ok = false; let why = ''; try { ok = f() === true; } catch (e) { why = ` (${String(e.message).split('\n')[0]})`; } out.push([id, says + why, ok]); };
  let n = 0;
  /* A fresh cache a call: planFor writes its plan under RUNNER_TEMP, keyed by the run and the stand-in. */
  const plan = (stand, env = PUSH) => M.planFor({ ...env, RUNNER_TEMP: dir, GITHUB_RUN_ATTEMPT: String(++n) }, { stand: { workflow: YML, ...stand } });
  const runs = (cmd, p) => M.decide(cmd, p).run;
  const files = (...f) => plan({ files: f });
  const proof = (g) => `${G}node ${g} --mutate`;
  const nights = Object.keys(N.NIGHT_RUNS);
  const utc = `${G}${nights.find((c) => c.includes('utc-midnight'))}`;
  const nightly = (jobs, failed = [], at = NOW - 5 * HOUR) => ({ id: 7, at: new Date(at).toISOString(), sha: A, jobs, failed });

  arm('NP-PLAIN', 'a plain test runs whatever the plan', () => [files('src/a.js'), files(GOLD), plan({ files: [], history: { nightly: null } })]
    .every((p) => runs(`node ${GOLD}`, p) && runs(`node ${LOOK}`, p) && runs(`${G}node tests/nobody-listed-this.mjs`, p)));
  arm('NP-EDIT', 'the test itself, its sidecar or its folder edited runs its proof; another test edited does not', () => runs(proof(GOLD), files(GOLD))
    && runs(proof(GOLD), files('tests/account-gold.mutant-rules.json')) && runs(proof('tests/hunt-core/run-all.mjs'), files('tests/hunt-core/leash.mjs'))
    && !runs(proof(GOLD), files('tests/account-gold-more.mjs', 'tests/account.mjs', LOOK)) && !runs(proof(GOLD), files()));
  arm('NP-SRC', 'a change of the game alone runs no proof at all', () => {
    const p = files('src/core/combat-sim.js', 'supabase/migrations/9999-x.sql', 'play.html');
    return M.registeredProofs(YML).every((x) => !runs(x.cmd, p));
  });
  arm('NP-OPEN', 'a screen test\'s proof waits though it was edited; one nobody listed is protected', () => !runs(proof(LOOK), files(LOOK))
    && !runs(proof(LOOK), plan({ files: [], history: { nightly: nightly({ x: 'failure' }, [{ job: 'x', step: stepOf(LOOK) }]) } }))
    && N.isProtected('tests/written-tomorrow.mjs') && N.isProtected(GOLD) && !N.isProtected(LOOK));
  arm('NP-OWN', 'a release that proves everything leaves look, wording and balance proofs to the nightly; every other proof, a buying screen\'s and every plain run, the night\'s own too, stay', () => {
    const own = M.planFor({ ...PUSH, HR_OWN_SWEEP: 'true', RUNNER_TEMP: dir, GITHUB_RUN_ATTEMPT: String(++n) });
    const night = M.decideMode({ ...GH, GITHUB_EVENT_NAME: 'schedule', GITHUB_REF_NAME: 'main' });
    const waits = M.registeredGated(YML).filter((c) => !runs(c, own)); const files = [...new Set(waits.map(guardFileOf))];
    return own.full === true && waits.length > 20 && waits.every((c) => isProofCommand(unwrapGate(c))) && nights.every((c) => runs(`${G}${c}`, own)) && files.every((g) => Object.hasOwn(N.OPEN, g)) && !files.some((g) => MONEY.includes(g) || N.BUYS.includes(g))
      && N.BUYS.every((g) => runs(proof(g), own) && Object.hasOwn(N.OPEN, g)) && runs(proof(GOLD), own) && runs(utc, own) && runs(`node ${LOOK}`, own) && !runs(proof(LOOK), own) && waits.every((c) => runs(c, night) || N.restsAtNight(c));
  });
  arm('NP-REST', 'the nightly leaves out the proofs of the old interface\'s look tests and no other; each still plays plain, and a sweep asked for by hand proves them', () => {
    const night = M.decideMode({ ...GH, GITHUB_EVENT_NAME: 'schedule', GITHUB_REF_NAME: 'main' }), hand = M.decideMode({ ...GH, GITHUB_EVENT_NAME: 'workflow_dispatch', GITHUB_REF_NAME: 'main' });
    const rest = M.registeredGated(YML).filter((c) => !runs(c, night)); const files = new Set(rest.map(guardFileOf));
    return rest.length > 20 && rest.every((c) => isProofCommand(unwrapGate(c)) && runs(c, hand)) && N.OLD_LOOK.every((g) => runs(`node ${g}`, night) && Object.hasOwn(N.OPEN, g) && !N.BUYS.includes(g)
      && /^\/\/ site-ui: today\b/m.test(readFileSync(join(ROOT, g), 'utf8'))) && [...files].every((g) => N.OLD_LOOK.includes(g));
  });
  arm('NP-NIGHT', 'a listed plain run waits by day, and runs when its own test was edited, but for the balance test', () => nights.every((c) => !runs(`${G}${c}`, files('src/a.js', GOLD)))
    && runs(utc, files('tests/utc-midnight-replay.mjs')) && !runs(`${G}${nights[0]}`, files('tests/lineup-v4.mjs')));
  arm('NP-BLIND', 'an unreadable diff runs every protected proof, and nothing of the look or the night', () => {
    const p = M.planFor({ ...PUSH, RUNNER_TEMP: dir, GITHUB_RUN_ATTEMPT: String(++n) }, { stand: { workflow: YML, history: { nightly: null } }, io: { git: () => { throw new Error('no history'); }, ok: () => false, reader: () => () => ({}), diff: () => { throw new Error('no diff'); } } });
    return !p.full && !!p.all && runs(proof(GOLD), p) && !runs(proof(LOOK), p) && !runs(utc, p);
  });
  arm('NP-RED', 'a protected proof in a step the last nightly went red on runs, in full; its neighbours do not', () => {
    const p = plan({ files: [], history: { nightly: nightly({ x: 'failure' }, [{ job: 'x', step: stepOf(GOLD) }]) } });
    const d = M.decide(proofOf(GOLD), p);
    return d.run && d.inFull === true && !runs(proofOf('tests/market-v2.mjs'), p);
  });
  arm('NP-CUT', 'a job the nightly cut off runs its unfinished protected proofs again, and no other job\'s; a red run nothing explains is no nightly', () => {
    const inJob = (j) => FLAT.filter((s) => s.job === j);
    const proofs = (steps) => steps.flatMap((s) => s.run).filter((c) => isGated(c) && isProofCommand(c) && N.isProtected(guardFileOf(c)));
    /* as GitHub lists it: green steps, then the running one and all after it with no conclusion */
    const CUT = 'db-replay-10'; const BARE = 'artisan-selftest';
    const at = inJob(CUT).findIndex((s, i) => i > 0 && proofs(inJob(CUT).slice(0, i)).length && proofs(inJob(CUT).slice(i)).length);
    const jobs = [...new Set(FLAT.map((s) => s.job))].map((name) => ({ name, conclusion: name === CUT || name === BARE ? 'cancelled' : 'success',
      steps: name === BARE ? [] : inJob(name).map((s, i) => ({ name: s.name, conclusion: name === CUT && i >= at ? null : 'success' })) }));
    const list = [{ id: 5, h: 2, jobs: jobs.map((j) => ({ ...j, conclusion: 'success' })) }, { id: 4, h: 9, jobs }]
      .map((r) => ({ ...r, event: 'schedule', conclusion: 'cancelled', status: 'completed', head_sha: A, updated_at: new Date(NOW - r.h * HOUR).toISOString() }));
    const read = HI.readNightly((path) => { const m = /runs\/(\d+)\/jobs/.exec(path); return m ? { jobs: list.find((r) => String(r.id) === m[1]).jobs } : { workflow_runs: list }; }, N.sweepJudged);
    const p = plan({ files: [], history: { nightly: read } });
    const again = [...proofs(inJob(CUT).slice(at)), ...proofs(inJob(BARE))];
    const rest = proofs(FLAT.filter((s) => s.job !== CUT && s.job !== BARE)).concat(proofs(inJob(CUT).slice(0, at)));
    return at > 0 && read.id === 4 && proofs(inJob(BARE)).length > 0 && again.every((c) => M.decide(c, p).inFull === true && /cut off/.test(M.decide(c, p).why))
      && rest.filter((c) => !again.includes(c)).every((c) => !runs(c, p)) && new RegExp(`2 job.*${CUT}`).test(N.sweepLeft(read).replace(BARE, CUT));
  });
  arm('NP-TOOL', 'a tool\'s selftest runs when a file it loads was edited; a test that loads the same file waits', () => runs(`${G}node ${GT} --selftest`, files('tools/lib/ci-history.mjs'))
    && [...N.editedGuards(['tools/lib/x.mjs'], [], new Map([['tools/a.mjs', "import './lib/x.mjs';\n"], ['tests/b.mjs', "import '../tools/lib/x.mjs';\n"]])).keys()].join() === 'tools/a.mjs');
  arm('NP-WHO', 'the rule governs every push, pull request and rehearsal, and no sweep', () => {
    const how = (e) => M.nightlyOnly({ ...GH, ...e });
    const day = [PUSH, { GITHUB_EVENT_NAME: 'push', GITHUB_REF_NAME: 'main' }, { GITHUB_EVENT_NAME: 'push', GITHUB_REF_NAME: 'next' }, { GITHUB_EVENT_NAME: 'pull_request', GITHUB_REF_NAME: '3/merge' },
      { GITHUB_EVENT_NAME: 'workflow_dispatch', GITHUB_REF_NAME: 'lane', HR_MUTANT_GATE_RANGE: `${A}..${B}` }];
    const all = [{ GITHUB_EVENT_NAME: 'schedule', GITHUB_REF_NAME: 'main' }, { GITHUB_EVENT_NAME: 'workflow_dispatch', GITHUB_REF_NAME: 'main' }, { GITHUB_EVENT_NAME: 'workflow_dispatch', GITHUB_REF_NAME: 'lane', HR_MUTANT_GATE_RANGE: 'full' }, { ...PUSH, GITHUB_ACTIONS: '' }];
    return day.every((e) => how(e) === 'protected') && all.every((e) => how(e) === false && M.decideMode({ ...GH, ...e }).full)
      && [proof('tests/iron-top.mjs'), utc, proof(GOLD)].every((c) => runs(c, M.decideMode({ ...GH, ...all[0] })));
  });
  arm('NP-FRAME', 'an edit of smoke.yml, package.json or the gate starts no full sweep', () => {
    const p = files(WF, 'package.json', '.github/actions/x/action.yml', GT);
    return !p.full && !p.all && !runs(proof(GOLD), p) && !runs(utc, p);
  });
  arm('NP-PROVED', 'main\'s push of a proved commit runs its plain tests alone', () => {
    const p = plan({ files: [GOLD], history: { proved: { id: 9, branch: 'release/v9.9.9' } } }, { ...GH, GITHUB_EVENT_NAME: 'push', GITHUB_REF_NAME: 'main' });
    return runs(`node ${GOLD}`, p) && !runs(proof(GOLD), p) && !runs(utc, p) && /run 9 on release\/v9\.9\.9/.test(M.decide(proof(GOLD), p).why);
  });
  arm('NP-LOST', 'a command moved off the push jobs since the release\'s base is red, and one that stayed is not', () => {
    const cmd = 'node tests/moved.mjs';
    const at = (head) => M.planFor({ ...GH, GITHUB_EVENT_NAME: 'workflow_dispatch', GITHUB_REF_NAME: 'lane', HR_MUTANT_GATE_RANGE: `${A}..${B}`, RUNNER_TEMP: dir, GITHUB_RUN_ATTEMPT: String(++n) }, { stand: { workflow: head },
      io: { git: (a) => (a[0] === 'show' ? (a[1].startsWith(A) ? twoJobs(cmd, false) : head) : 'false'), ok: () => true, reader: () => () => ({}), diff: () => ({ files: [] }) } });
    return at(twoJobs(cmd, true)).lost.join() === cmd && !at(twoJobs(cmd, false)).lost.length && /RED/.test(M.lostLine(at(twoJobs(cmd, true)).lost));
  });
  arm('NP-SWEEP', 'the nightly gate: a sweep on main that saw the release\'s base opens it, red steps named; one that did not, none, one nobody can read, or a mostly cancelled one does not', () => {
    /* main is A, then B, then C; the release is built on B */
    const main = [A, B, 'c'.repeat(40)]; const git = { isAncestor: (a, b) => main.indexOf(a) <= main.indexOf(b), filesBetween: () => ['src/a.js'] };
    const gate = (nightlySweep, env = PUSH, over = {}) => M.nightlyGate(env, { history: { nightly: nightlySweep, ...over }, base: () => ({ sha: B }), git, texts: () => [YML, YML] });
    const swept = (sha, ...rest) => ({ ...nightly({ x: 'success' }, ...rest), sha });
    const redOne = { ...swept(B, [{ job: 'x', step: 'Step S' }]), jobs: { x: 'failure' } };
    const run = (id, hoursAgo, conclusions) => ({ id, event: 'schedule', conclusion: 'cancelled', status: 'completed', head_sha: A, updated_at: new Date(NOW - hoursAgo * HOUR).toISOString(), conclusions });
    const list = [run(3, 2, ['success', 'cancelled', 'cancelled']), run(2, 30, [...Array(19).fill('success'), 'cancelled']), run(1, 50, Array(20).fill('success'))];
    const get = (path) => { const m = /runs\/(\d+)\/jobs/.exec(path); return m ? { jobs: list.find((r) => String(r.id) === m[1]).conclusions.map((c, i) => ({ name: `j${i}`, conclusion: c, steps: i === 0 ? [{ name: 'S', conclusion: 'failure' }] : [] })) } : { workflow_runs: list }; };
    const read = HI.readNightly(get, N.sweepJudged);
    return gate(swept(B)).ok && gate(swept(main[2])).ok && gate(redOne).ok && /Step S/.test(gate(redOne).why)
      && !gate(swept(A)).ok && !gate(swept(A, [], NOW)).ok && /never saw this push's base/.test(gate(swept(A)).why) && !gate(null).ok && !gate(null, PUSH, { nightlyError: 'HTTP 502' }).ok
      && gate(null, { ...GH, GITHUB_EVENT_NAME: 'pull_request', GITHUB_REF_NAME: '3/merge' }).ok && gate(null, { ...PUSH, GITHUB_REF_NAME: 'main' }).ok
      && read.id === 2 && read.failed.length === 1 && read.failed[0].step === 'S' && !N.sweepJudged({}) && N.sweepJudged({ a: 'success', b: 'skipped' });
  });
  arm('NP-LISTS', 'smoke.yml sets protected-only; each open test is there with a proof behind the gate; each night run is there once, behind the gate, with why', () => {
    const cmds = M.registeredGated(YML);
    const proved = new Set(cmds.filter(isProofCommand).map(guardFileOf));
    const stale = [...Object.keys(N.OPEN).filter((g) => !existsSync(join(ROOT, g)) || !proved.has(g)), ...nights.filter((c) => cmds.filter((x) => unwrapGate(x) === c).length !== 1),
      ...cmds.filter((c) => !isProofCommand(c) && !Object.hasOwn(N.NIGHT_RUNS, unwrapGate(c)))];
    if (stale.length) throw new Error(`stale: ${stale.join(', ')}`);
    return M.releaseProofsOf(YML) === 'protected-only' && [...Object.values(N.OPEN), ...Object.values(N.NIGHT_RUNS)].every((w) => typeof w === 'string' && w.length > 10);
  });
  arm('NP-DAY', 'every test with a proof that waits is played by day too, in its own step or inside run-smoke; one that is not is named', () => {
    const none = N.nothingByDay(COMMANDS, SMOKE);
    if (none.length) throw new Error(`only a proof runs: ${none.join(', ')}`);
    const less = (cmd) => N.nothingByDay(COMMANDS.filter((c) => c !== cmd), SMOKE);
    const uncalled = N.nothingByDay(COMMANDS, SMOKE.replace('await marketV2Guard()', '{}'));
    return less(`node ${GOLD}`).join() === GOLD && uncalled.join() === 'tests/market-v2.mjs' && less('node tests/run-smoke.mjs').includes('tests/unlock-buy.mjs')
      && Object.keys(N.PROOF_IS_THE_TEST).every((g) => existsSync(join(ROOT, g)) && COMMANDS.some((c) => guardFileOf(unwrapGate(c)) === g));
  });
  arm('NP-MONEY', 'the tests of items, gold, XP, trade, saves, accounts and security are protected', () => {
    const open = MONEY.filter((g) => !N.isProtected(g));
    const gone = MONEY.filter((g) => !existsSync(join(ROOT, g)));
    if (open.length || gone.length) throw new Error(`open: ${open.join(', ') || '-'}; gone: ${gone.join(', ') || '-'}`);
    return true;
  });
  return out;
}

/* The promise, by name: none of these may be put on the open list. */
const MONEY = ['account-gold', 'account-wallet', 'account-depot', 'account-privacy', 'auth-lock', 'client-boot', 'session-core', 'conservation-fuzz', 'market-v2', 'market-edge', 'market-pieces-db',
  'market-wanted-db', 'market-race', 'player-offers', 'crowns-store', 'unlock-buy', 'gold-intents', 'piece-verbs-db', 'piece-give-db', 'item-give', 'trait-pieces-db', 'loot-dispatch', 'hearthfind-roll',
  'personal-loot-db', 'settle-properties', 'settle-hooks', 'hunt-sessions-settle', 'xp-frac-carry', 'ledger-hours', 'intent-mismatch', 'key-under-lock', 'world-tick-double-pay', 'world-tick-token-leak',
  'world-tick-writer-authz', 'edge-jwt-gate', 'readonly-rpc', 'leaderboard-server-source', 'schema-drift', 'live-hash-drift', 'restore-census', 'store-day-budget', 'start-kits', 'closed-rebuild',
  'temper-pane', 'ground-pack', 'return-load', 'chat-social', 'instant-press', 'alpha-windows-inventory'].map((x) => `tests/${x}.mjs`);

/** smoke.yml's step, and its first proof command, for a test. */
const STEPS = [...YML.matchAll(/^ {6}- name: (.+)\n((?: {8}.*\n)+)/gm)].map((m) => ({ name: m[1], cmds: m[2].split('\n').map((l) => l.trim().replace(/^run: /, '')).filter(isGated) }));
const proofOf = (g) => STEPS.flatMap((s) => s.cmds).find((c) => isProofCommand(c) && guardFileOf(c) === g);
const stepOf = (g) => STEPS.find((s) => s.cmds.includes(proofOf(g)))?.name;

/* Rules taken out of the sources: [the arm that must go red, what was taken out, file, from, to]. */
const MUTANTS = [
  ['NP-OWN', 'a release that proves everything proves the look too', GT, 'if (plan.full && plan.release && waitsOnSweep(cmd, guard))', 'if (false)'],
  ['NP-OWN', 'a night\'s plain measurement is left out of a release nobody swept', NP, '&& PROOF_FLAG.test(unwrapGate(cmd));\n}\n\n/* THE OLD', '&& (PROOF_FLAG.test(unwrapGate(cmd)) || Object.hasOwn(NIGHT_RUNS, runKey(unwrapGate(cmd))));\n}\n\n/* THE OLD'],
  ['NP-OWN', 'the nightly leaves them out as well', GT, 'if (plan.full && plan.release && waitsOnSweep(cmd, guard))', 'if (plan.full && waitsOnSweep(cmd, guard))'],
  ['NP-REST', 'the nightly rests every look proof', GT, 'plan.nightly && restsAtNight(cmd, guard)', 'plan.nightly && waitsOnSweep(cmd, guard)'],
  ['NP-REST', 'a sweep by hand rests them too', GT, 'plan.full && plan.nightly && restsAtNight', 'plan.full && restsAtNight'],
  ['NP-REST', 'their plain runs rest as well', NP, 'old.includes(norm(guard)) && PROOF_FLAG.test(unwrapGate(cmd))', 'old.includes(norm(guard))'],
  ['NP-OWN', 'every proof waits', NP, '!isProtected(guard, open) && !buys', '!buys'],
  ['NP-OWN', 'a buying screen waits', NP, ' && !buys.includes(norm(guard))', ''],
  ['NP-PLAIN', 'a plain run nobody listed waits for the night', NP, 'if (!proof && !Object.hasOwn(nights, key)) return', 'if (false) return'],
  ['NP-EDIT', 'an edited test is not looked at', NP, "return why ? { run: true, why } :", "return false ? { run: true, why } :"],
  ['NP-EDIT', 'a sidecar is nobody\'s', NP, 'file.startsWith(`${stem}.`) || ', ''],
  ['NP-EDIT', 'a name that only starts the same is the test\'s', NP, 'file.startsWith(`${stem}.`)', 'file.startsWith(stem)'],
  ['NP-EDIT', 'a folder\'s files are not its run-all\'s', NP, "(g.endsWith('/run-all.mjs') && ", '(false && '],
  ['NP-SRC', 'the whole diff picks proofs, as before', GT, 'plan.selected = editedOnce(files, guards);', 'plan.selected = Object.fromEntries(selectGuards(files, { anchors: false }));'],
  ['NP-OPEN', 'the open list is not read', NP, 'if (!isProtected(guard, open)) return', 'if (false) return'],
  ['NP-OPEN', 'a test nobody listed is open', NP, 'isProtected = (guard, open = OPEN) => !Object.hasOwn(open, norm(guard))', "isProtected = (guard) => guard === 'tests/account-gold.mjs'"],
  ['NP-NIGHT', 'the night\'s plain runs run by day', NP, 'if (!proof && !Object.hasOwn(nights, key)) return', 'if (!proof) return'],
  ['NP-BLIND', 'a diff nobody can read proves nothing', NP, 'if (proof && plan.all) return', 'if (false) return'],
  ['NP-BLIND', 'a diff nobody can read drags the night in', NP, 'if (proof && plan.all) return', 'if (plan.all) return'],
  ['NP-RED', 'the nightly\'s reds are not asked again', NP, 'const why = red.has(s.name) ?', 'const why = false ?'],
  ['NP-RED', 'a red nightly asks every proof again', NP, 'const why = red.has(s.name) ?', 'const why = red.size ?'],
  ['NP-CUT', 'a job cut off in the night passes', NP, 'const cut = open.has(s.name) || ', 'const cut = false && '],
  ['NP-CUT', 'a cut-off job with no steps to show passes', NP, 'open.has(s.name) || (done.has(s.job) && !done.get(s.job).has(s.name))', 'open.has(s.name)'],
  ['NP-CUT', 'a cut-off job runs what it had finished green again', NP, '!done.get(s.job).has(s.name)', 'true'],
  ['NP-CUT', 'the reader names no cut-off job', HIST, "list.filter((j) => j.conclusion !== 'success').map((j) => ({ job", 'list.filter(() => false).map((j) => ({ job'],
  ['NP-CUT', 'a red run nothing explains is the last nightly', HIST, '!(explains(r, jobs) && counts(', '!(counts('],
  ['NP-TOOL', 'a tool\'s own files are not followed', NP, 'if (tools.length) for', 'if (false) for'],
  ['NP-TOOL', 'every test that loads an edited tool file runs its proof', NP, "if (g.startsWith('tools/') && !out.has(g))", 'if (!out.has(g))'],
  ['NP-WHO', 'main and pull requests keep the older rule', GT, "  if (how === 'protected') return how;\n", ''],
  ['NP-FRAME', 'an edit of smoke.yml is an unreadable diff', GT, "    const scope = releaseScope(files, 'protected');", "    if (files.includes('.github/workflows/smoke.yml')) throw new Error('frame');\n    const scope = releaseScope(files, 'protected');"],
  ['NP-PROVED', 'a proved commit is proved again', GT, 'if (proved) return { ...plan, proved };', ''],
  ['NP-PROVED', 'a proof that waits does not say which run proved it', NP, 'if (plan.proved) return', 'if (false) return'],
  ['NP-DAY', 'a test with only a proof is not named', NP, 'filter((g) => !day.has(g) && ', 'filter((g) => false && '],
  ['NP-DAY', 'a proof counts as the test\'s own run', NP, 'if (isGated(c)) proved.add(norm(g)); } else day.add(norm(g));', 'if (isGated(c)) proved.add(norm(g)); } day.add(norm(g));'],
  ['NP-DAY', 'a test run-smoke imports and never calls counts as played', NP, 'if (names.some((n) => new RegExp(`\\\\b${n}\\\\(`).test(code)))', 'if (names.length)'],
  ['NP-DAY', 'run-smoke counts where it does not run', NP, 'if (day.has(SMOKE)) for', 'for'],
  ['NP-LOST', 'a command a push lost is not said', GT, 'if (was !== now) plan.lost = ', 'if (was !== now) '],
  ['NP-SWEEP', 'a sweep that never saw the base opens the gate', GT, 'if (!covered && !other) return', 'if (!covered && !other && !night) return'],
  ['NP-SWEEP', 'no sweep on record opens the gate', GT, 'if (!seen && !night) return {', 'if (!seen && night) return { ok: true, why: "" }; if (!seen) return {'],
  ['NP-SWEEP', 'a sweep nobody can read opens the gate', GT, 'catch (e) { return { ok: false, why: `the last nightly sweep could not be read', 'catch (e) { return { ok: night, why: `the last nightly sweep could not be read'],
  ['NP-SWEEP', 'a sweep that was mostly cancelled counts', NP, 'length >= all.length * SWEEP_JUDGED', 'length >= 0'],
  ['NP-SWEEP', 'the gate stops a pull request', GT, ' || mode.rehearsal || !shipsFrom(env)) {', ' || mode.rehearsal) {'],
];

let dir = null;
const dirs = [];
const at = async (edit) => {
  dir = mkdtempSync(join(tmpdir(), 'hr-night-')); dirs.push(dir);
  const { GT: M, HI } = await load(ROOT, dir, edit);
  return arms({ N: await import(pathToFileURL(join(dir, NP)).href), M, HI });
};
const log = console.log;
const quiet = async (f) => { console.log = () => {}; try { return await f(); } finally { console.log = log; } };

let bad = 0; let missed = 0;
try {
  log('\nWHAT WAITS FOR THE NIGHT (tools/lib/night-proofs.mjs)\n');
  for (const [id, says, ok] of await quiet(() => at())) { log(`  ${ok ? 'ok   ' : 'FAIL '} ${id}: ${says}`); if (!ok) bad++; }
  if (!bad) {
    log('');
    for (const [id, label, file, from, to] of MUTANTS) {
      const src = readFileSync(join(ROOT, file), 'utf8').replace(/\r\n/g, '\n');
      const count = src.split(from).length - 1;
      if (count !== 1) { log(`  HARNESS: "${label}": its text stands ${count} time(s) in ${file}`); process.exitCode = 2; continue; }
      const red = (await quiet(() => at((f, t) => (f === file ? t.replace(from, () => to) : t)))).filter(([, , ok]) => !ok).map(([x]) => x);
      const hit = red.includes(id);
      if (!hit) missed++;
      log(`  ${hit ? 'caught ' : 'MISSED '} ${label} (${id}${hit ? '' : ` held; red: ${red.join(', ') || 'none'}`})`);
    }
  }
} finally { for (const d of dirs) rmSync(d, { recursive: true, force: true }); }
if (bad || missed) { console.error(`\n${bad} red, ${missed} not noticed\n`); process.exitCode = 1; } else if (!process.exitCode) log('\ngreen\n');
