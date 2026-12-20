#!/usr/bin/env node
// mutant-rule-functions: pure
// ════════════════════════════════════════════════════════════════════════
// tests/work-job-ready.mjs — COLLECT WAITS FOR THE SERVER'S WORD (live audit 2026-12-07 part 2).
//
//   node tests/work-job-ready.mjs                          the rules
//   node tests/work-job-ready.mjs --mutate [--only <words>]   every planted defect must turn a rule RED
//
// ci-step: client-guards | Work job ready - Collect only on the server's done, no "0 m" countdown
// ci-run: node tests/work-job-ready.mjs
// ci-run: node tools/mutant-gate.mjs node tests/work-job-ready.mjs --mutate
//
// mutant-anchors: src/shell/windows/work-jobs.js
// mutant-writes-tree: no — every mutant is planted into a temp copy of src (tests/_pure-guard.mjs planted)
//
//   (WJ-FIRST, a job's first amount at an hour, is retired: the first amount is the whole day, tests/alpha-windows-work.mjs AW-22)
//   WJ-READY   Collect is on only when the server's section says `due`; past the end on this screen's clock it reads "finishing" and an
//              off Collect says why; it stands only from the end (C1-F25); under a minute left reads seconds, never "Collect in 0 m"
// ════════════════════════════════════════════════════════════════════════
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { runPureGuard } from './_pure-guard.mjs';

const GUARD = 'tests/work-job-ready.mjs';

async function pure(base) {
  const fails = [];
  const imp = (f) => import(pathToFileURL(join(base, f)).href);
  const is = (rule, got, want, what) => { if (JSON.stringify(got) !== JSON.stringify(want)) fails.push(rule + ' ' + what + ' reads ' + JSON.stringify(got) + ', want ' + JSON.stringify(want)); };

  { // WJ-READY
    const WJ = await imp('src/shell/windows/work-jobs.js');
    const job = (endsAt, due) => ({ name: 'Mine Copper Ore', endsAt, due });
    const t0 = 1_000_000;
    const at = (j, now) => { const l = WJ.jobLineOf(j, now); return [l.words.replace(/ /g, ' '), l.collect, l.why, l.shown]; };
    is('WJ-READY', at(job(t0 + 45000, false), t0), ['Mine Copper Ore is done in 45 s. The goods go to Storage.', false, "It's not done yet. 45 s left.", false], 'under a minute left');
    is('WJ-READY', at(job(t0 + 3 * 60000, false), t0), ['Mine Copper Ore is done in 3 m. The goods go to Storage.', false, "It's not done yet. 3 m left.", false], 'minutes left');
    is('WJ-READY', at(job(t0 - 5000, false), t0), ['Mine Copper Ore: finishing', false, "It's finishing. Collect in a moment.", true], 'past the end, the server not yet');
    is('WJ-READY', at(job(t0 + 5000, true), t0), ['Mine Copper Ore: done', true, null, true], 'the server says done');
    is('WJ-READY', at(null, t0), ['', false, null, false], 'no job');
  }
  return fails;
}

const MUTANTS = [
  ['WJ-READY Collect on the screen clock', 'src/shell/windows/work-jobs.js', '  if (job.due) return {', '  if (job.due || now >= job.endsAt) return {'],
  ['WJ-READY 0 m again', 'src/shell/windows/work-jobs.js', 'export const leftWords = (ms) => (ms < 60000 ?', 'export const leftWords = (ms) => (false ?'],
  ['WJ-READY a grey Collect stands hours before the end', 'src/shell/windows/work-jobs.js', "why: t('work.job_wait_left', { left: leftWords(left) }), shown: false };", "why: t('work.job_wait_left', { left: leftWords(left) }), shown: true };"],
  ['WJ-READY an off Collect is silent', 'src/shell/windows/work-jobs.js', "why: t('work.job_wait_server'), shown: true };", "why: null, shown: true };"],
];

process.exit(await runPureGuard({ guard: GUARD, green: 'Collect waits for the server, seconds under a minute',
  pure, mutants: MUTANTS, mutate: process.argv.includes('--mutate') }));
