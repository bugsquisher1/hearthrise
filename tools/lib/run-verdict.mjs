// ════════════════════════════════════════════════════════════════════════
// tools/lib/run-verdict.mjs — WHAT A LANE'S LOCAL RUN MAY CALL GREEN (tools/guards-for.local.mjs; its --selftest proves every arm).
//
// 2026-11-28: guards-for printed "some proofs were NOT JUDGED here" and exited 0, so lanes reported greens they never got (24 proofs in
// one run, with five files edited while it ran). The exit code now says it, and there is one place that decides it:
//
//   0  everything the run was asked for was judged, and green
//   1  a red
//   2  the run could not be made (a bad flag or base, the proofs' tool failed, a refused dispatch)
//   3  nothing red, but something was not judged: the list is printed last. Never a green: GitHub judges it, or run it again
//
// NOT JUDGED is any of: a test stopped at the cap (a cut test is not a red test), killed, or never started; an empty test list; a test
// whose tree moved while or after it ran (the tree it judged is not the tree the lane has); a proof past its limit or out of time; a
// page guard's proof left to GitHub; proofs asked for over uncommitted changes; a GitHub run not finished, cancelled or of another commit.
// A red outranks all of it.
// ════════════════════════════════════════════════════════════════════════
import { spawnSync } from 'node:child_process';
import { existsSync, statSync } from 'node:fs';
import { join } from 'node:path';

export const EXIT = Object.freeze({ green: 0, red: 1, harness: 2, unjudged: 3 });

/** How one plain test ended, from spawnSync's answer: 'green', 'red', or { unjudged: why }. Pure. */
export function ending(r, capMs) {
  if (r.error && r.error.code === 'ETIMEDOUT') return { unjudged: `no verdict in ${Math.round(capMs / 1000)} s: stopped at the cap` };
  if (r.error) return { unjudged: `could not be run: ${r.error.code || r.error.message}` };
  if (r.status === null) return { unjudged: `killed by ${r.signal || 'a signal'} before its verdict` };
  return r.status === 0 ? 'green' : 'red';
}

/**
 * The proofs' share of a run: { red, unjudged, green, harness }. `asked` false: none were (--no-proofs). `dirty`: not run, because a proof
 * reads commits. Otherwise preflight's exit status and its --report (null when it died before writing one). Pure.
 */
export function proofsOutcome({ asked, dirty = false, status = null, signal = null, report = null, headMoved = false }) {
  const none = { green: 0, red: [], unjudged: [], harness: null };
  if (!asked) return none;
  if (dirty) return { ...none, unjudged: [{ what: 'the proofs', why: 'not run: uncommitted changes, and a proof reads commits. Commit, then run again' }] };
  if (status === null) return { ...none, unjudged: [{ what: 'the proofs', why: `preflight was killed by ${signal || 'a signal'}` }] };
  if (!report || ![0, 1, 2, 3].includes(status)) return { ...none, harness: `preflight exited ${status} with no report` };
  const red = [...report.red];
  if (status === 1 && !red.length) red.push('preflight --proofs (exit 1)');
  const unjudged = [...report.unjudged, ...report.pages.map((cmd) => ({ what: cmd, why: 'a browser proof: --pages runs it here' }))];
  if (status === 3 && !report.unjudged.length) unjudged.push({ what: 'the proofs', why: 'preflight judged some of them only (exit 3)' });
  if (headMoved) unjudged.push({ what: 'the proofs', why: 'HEAD moved while they ran: they judged the commit before' });
  return { green: report.green, red, unjudged, harness: status === 2 ? 'preflight could not run the proofs (exit 2, above)' : null };
}

/**
 * The verdict of one --run. `plain`: [{ test, end, stale }] in order (`end` from ending(); `stale`: what moved while or after it ran, or
 * null). `proofs`: proofsOutcome's. Pure.
 * @returns {{ code: number, red: string[], unjudged: {what: string, why: string}[], green: number }}
 */
export function runVerdict({ plain, proofs }) {
  const red = [], unjudged = [];
  let green = 0;
  if (!plain.length) unjudged.push({ what: 'the plain tests', why: 'this diff maps to none, and 0 tests is not a pass' });
  for (const p of plain) {
    if (p.end === 'red') red.push(p.test);
    else if (p.end !== 'green') unjudged.push({ what: p.test, why: p.end.unjudged });
    else if (p.stale) unjudged.push({ what: p.test, why: `green on a tree that has moved since: ${p.stale}` });
    else green++;
  }
  red.push(...proofs.red);
  unjudged.push(...proofs.unjudged);
  if (proofs.harness) unjudged.push({ what: 'the proofs', why: proofs.harness });
  return { code: red.length ? EXIT.red : proofs.harness ? EXIT.harness : unjudged.length ? EXIT.unjudged : EXIT.green, red, unjudged, green };
}

/** The last lines of a run: what it exits with, then everything nobody judged. Pure. */
export function verdictLines({ code, red, unjudged }) {
  const head = code === EXIT.green ? 'guards-for: EXIT 0: every test and proof it was asked for was judged, and green'
    : code === EXIT.red ? `guards-for: EXIT 1: ${red.length} RED${unjudged.length ? `, ${unjudged.length} not judged` : ''}: ${red.join(', ')}`
      : code === EXIT.harness ? 'guards-for: EXIT 2: the run could not be made'
        : `guards-for: EXIT 3: nothing red, ${unjudged.length} NOT JUDGED. Not a green: report it as not judged, run it again, or let GitHub judge it (--remote)`;
  return [head, ...(unjudged.length ? [`NOT JUDGED (${unjudged.length}):`, ...unjudged.map((u) => `  ${u.what}: ${u.why}`)] : [])];
}

/**
 * The verdict of a GitHub run (gh run view's { status, conclusion, headSha }; null when it could not be read): { code, why }. `sha` the
 * commit it was dispatched for, `head` the worktree's HEAD now, `dirty` uncommitted changes here. Pure.
 */
export function remoteVerdict(view, { sha, head, dirty }) {
  if (!view) return { code: EXIT.unjudged, why: 'GitHub could not be read' };
  if (view.headSha !== sha) return { code: EXIT.unjudged, why: `it is a run of ${String(view.headSha).slice(0, 9)}, not ${sha.slice(0, 9)}` };
  if (view.status !== 'completed') return { code: EXIT.unjudged, why: `still ${view.status || 'unknown'}: nothing is judged yet` };
  if (['failure', 'timed_out', 'startup_failure'].includes(view.conclusion)) return { code: EXIT.red, why: view.conclusion };
  if (view.conclusion !== 'success') return { code: EXIT.unjudged, why: `it ended ${view.conclusion || 'with no conclusion'}` };
  if (head !== sha) return { code: EXIT.unjudged, why: `green for ${sha.slice(0, 9)}, and HEAD is ${head.slice(0, 9)}` };
  if (dirty) return { code: EXIT.unjudged, why: `green for ${sha.slice(0, 9)}, and the uncommitted changes here were not in it` };
  return { code: EXIT.green, why: 'success' };
}

// ── the worktree, as git sees it ─────────────────────────────────────────────
const run = (cwd, args, input) => {
  const r = spawnSync('git', ['--no-optional-locks', ...args], { cwd, encoding: 'utf8', maxBuffer: 1e8, input });
  if (r.status !== 0) throw new Error(`git ${args[0]}: ${(r.stderr || (r.error && r.error.message) || '').trim().split('\n')[0]}`);
  return r.stdout;
};
const GONE = 'gone';

/** HEAD, and every modified, staged or untracked (not ignored) file with the blob id its bytes on disk have now. */
export function treeState(cwd) {
  const entries = run(cwd, ['status', '--porcelain=v2', '--branch', '-z', '--no-renames', '--untracked-files=all']).split('\0').filter(Boolean);
  const head = (entries.find((e) => e.startsWith('# branch.oid ')) || '').slice(13);
  /* `1 XY sub mH mI mW hH hI path` · `u XY sub m1 m2 m3 mW h1 h2 h3 path` · `? path` */
  const FIELDS = { 1: 8, u: 10, '?': 1 };
  const paths = entries.filter((e) => e[0] in FIELDS && e[1] === ' ').map((e) => e.split(' ').slice(FIELDS[e[0]]).join(' ')).sort();
  const here = paths.filter((p) => existsSync(join(cwd, p)) && statSync(join(cwd, p)).isFile());
  const ids = here.length ? run(cwd, ['hash-object', '--stdin-paths'], here.join('\n') + '\n').trim().split('\n') : [];
  const dirty = new Map(paths.map((p) => [p, GONE]));
  here.forEach((p, i) => dirty.set(p, ids[i]));
  return { head, dirty };
}

/** The files whose BYTES differ between two tree states: an edit, a new or deleted file, another commit; never a commit of the same bytes. */
export function movedSince(cwd, a, b) {
  const paths = new Set([...a.dirty.keys(), ...b.dirty.keys()]);
  if (a.head !== b.head) for (const p of run(cwd, ['diff', '--name-only', '--no-renames', '-z', a.head, b.head]).split('\0').filter(Boolean)) paths.add(p);
  const at = (s, p) => {
    if (s.dirty.has(p)) return s.dirty.get(p);
    const r = spawnSync('git', ['rev-parse', '--verify', '--quiet', `${s.head}:${p}`], { cwd, encoding: 'utf8' });
    return r.status === 0 ? r.stdout.trim() : GONE;
  };
  return [...paths].filter((p) => at(a, p) !== at(b, p)).sort();
}
