#!/usr/bin/env node
// mutant-rule-functions: pure
// ════════════════════════════════════════════════════════════════════════
// tests/work-job-ready.mjs — A JOB STARTS AT AN HOUR, AND COLLECT WAITS FOR THE SERVER'S WORD (live audit 2026-12-07 part 2).
//
//   node tests/work-job-ready.mjs                          the rules
//   node tests/work-job-ready.mjs --mutate [--only <words>]   every planted defect must turn a rule RED
//
// ci-step: client-guards | Work job ready - a job's first amount is an hour, Collect only on the server's done, no "0 m" countdown
// ci-run: node tests/work-job-ready.mjs
// ci-run: node tools/mutant-gate.mjs node tests/work-job-ready.mjs --mutate
//
// mutant-anchors: src/session/job-quotes.js src/shell/windows/work-jobs.js
// mutant-writes-tree: no — every mutant is planted into a temp copy of src (tests/_pure-guard.mjs planted)
//
//   WJ-FIRST   a row's first amount is about an hour of the server's quote (Pull Turnips' 143 batches over 9 h 59 m offers 14), never
//              under 1, never past the quote; a quote of an hour or less offers its whole count
//   WJ-READY   Collect is on only when the server's section says `due`; past the end on this screen's clock it reads "finishing" and an
//              off Collect says why; under a minute left reads seconds, never "Collect in 0 m"
// ════════════════════════════════════════════════════════════════════════
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { runPureGuard } from './_pure-guard.mjs';

const GUARD = 'tests/work-job-ready.mjs';
const H = 3600000;

async function pure(base) {
  const fails = [];
  const imp = (f) => import(pathToFileURL(join(base, f)).href);
  const is = (rule, got, want, what) => { if (JSON.stringify(got) !== JSON.stringify(want)) fails.push(rule + ' ' + what + ' reads ' + JSON.stringify(got) + ', want ' + JSON.stringify(want)); };

  { // WJ-FIRST
    const Q = await imp('src/session/job-quotes.js');
    const q = (count, lenMs) => ({ ok: true, count, lenMs });
    is('WJ-FIRST', [Q.defaultCountOf(q(143, 10 * H - 60000)), Q.defaultCountOf(q(2, 3 * 60000)), Q.defaultCountOf(q(3, 30 * H)), Q.defaultCountOf(q(5000, 10 * H)),
      Q.defaultCountOf({ ok: false }), Q.defaultCountOf(null)],
    [14, 2, 1, 500, null, null], 'the day of Turnips, a short job, a slow job, a fast one, a shut row, no quote');
  }

  { // WJ-READY
    const WJ = await imp('src/shell/windows/work-jobs.js');
    const job = (endsAt, due) => ({ name: 'Mine Copper Ore', endsAt, due });
    const t0 = 1_000_000;
    const at = (j, now) => { const l = WJ.jobLineOf(j, now); return [l.words.replace(/ /g, ' '), l.collect, l.why]; };
    is('WJ-READY', at(job(t0 + 45000, false), t0), ['Mine Copper Ore · Collect in 45 s', false, 'Not done yet · 45 s left'], 'under a minute left');
    is('WJ-READY', at(job(t0 + 3 * 60000, false), t0), ['Mine Copper Ore · Collect in 3 m', false, 'Not done yet · 3 m left'], 'minutes left');
    is('WJ-READY', at(job(t0 - 5000, false), t0), ['Mine Copper Ore: finishing', false, 'Finishing · Collect in a moment'], 'past the end, the server not yet');
    is('WJ-READY', at(job(t0 + 5000, true), t0), ['Mine Copper Ore: done', true, null], 'the server says done');
    is('WJ-READY', at(null, t0), ['', false, null], 'no job');
  }
  return fails;
}

const MUTANTS = [
  ['WJ-FIRST the whole day again', 'src/session/job-quotes.js', 'if (!Number.isFinite(q.lenMs) || q.lenMs <= FIRST_JOB_MS) return q.count;', 'return q.count;'],
  ['WJ-FIRST under one try', 'src/session/job-quotes.js', 'return Math.max(1, Math.min(q.count,', 'return Math.max(0, Math.min(q.count,'],
  ['WJ-READY Collect on the screen clock', 'src/shell/windows/work-jobs.js', '  if (job.due) return {', '  if (job.due || now >= job.endsAt) return {'],
  ['WJ-READY 0 m again', 'src/shell/windows/work-jobs.js', 'export const leftWords = (ms) => (ms < 60000 ?', 'export const leftWords = (ms) => (false ?'],
  ['WJ-READY an off Collect is silent', 'src/shell/windows/work-jobs.js', "collect: false, why: t('work.job_wait_server') };", 'collect: false, why: null };'],
];

process.exit(await runPureGuard({ guard: GUARD, green: 'a job starts at an hour, Collect waits for the server, seconds under a minute',
  pure, mutants: MUTANTS, mutate: process.argv.includes('--mutate') }));
