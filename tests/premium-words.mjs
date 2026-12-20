#!/usr/bin/env node
// mutant-rule-functions: pure
// ════════════════════════════════════════════════════════════════════════
// tests/premium-words.mjs — PREMIUM IS SAID: ON, WHEN IT ENDS, AND WHAT IT GIVES (fit bar D7; critic 2026-12-06 #18).
//
//   node tests/premium-words.mjs                             the rules
//   node tests/premium-words.mjs --mutate [--only <words>]   every planted defect must turn a rule RED
//
// ci-step: client-guards | Premium words - the Services tab says Premium is on, when it ends and what it gives, from the server and the data
// ci-run: node tests/premium-words.mjs
// ci-run: node tools/mutant-gate.mjs node tests/premium-words.mjs --mutate
//
// mutant-anchors: src/shell/premium-words.js src/session/hunt-sections.js
// mutant-writes-tree: no — every mutant is planted into a temp copy of src (tests/_pure-guard.mjs planted)
//
//   PW-READ    the server's `premium` section read: on with no end (the beta's null, or an end already past), on to a date, off, none
//   PW-STATUS  the status line: the beta's "no end date", days left and the date, hours on the last day, ended with the free day, off
//   PW-GIVES   what it gives reads the data that grants it: the 12 h and 10 h days, the free reset, the full report, the three outfits
//              named, and the Wardrobe's shop looks counted (a `shop` row is worn while Premium runs, kept only for Crowns), never named
// ════════════════════════════════════════════════════════════════════════
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { runPureGuard } from './_pure-guard.mjs';

/* the end date is said in the player's own clock: the rules read it in UTC on any machine (Tyler's PC runs them too) */
process.env.TZ = 'UTC';
const GUARD = 'tests/premium-words.mjs';
const H = 3600000, D = 24 * H;
const NOW = Date.UTC(2027, 5, 20, 12);

async function pure(base) {
  const fails = [];
  const imp = (f) => import(pathToFileURL(join(base, f)).href);
  const is = (rule, got, want, what) => { if (JSON.stringify(got) !== JSON.stringify(want)) fails.push(rule + ' ' + what + ' reads ' + JSON.stringify(got) + ', want ' + JSON.stringify(want)); };
  const HS = await imp('src/session/hunt-sections.js');
  const W = await imp('src/shell/premium-words.js');
  const cs = (premium) => ({ read: (k) => (k === 'premium' ? premium : null), serverNow: () => NOW });
  const iso = (ms) => new Date(ms).toISOString();

  { // PW-READ
    is('PW-READ', [HS.premiumOf(cs({ active: true, until: null })), HS.premiumOf(cs({ active: true, until: iso(NOW - D) })),
      HS.premiumOf(cs({ active: true, until: iso(NOW + 3 * D) })), HS.premiumOf(cs({ active: false, until: iso(NOW - D) })), HS.premiumOf(cs(null))],
    [{ active: true, untilMs: null }, { active: true, untilMs: null }, { active: true, untilMs: NOW + 3 * D }, { active: false, untilMs: NOW - D }, null],
    'the beta, the beta over a lapsed column, 3 days left, ended, no section');
  }
  { // PW-STATUS
    const st = (active, untilMs) => W.premiumStatus({ active, untilMs }, NOW);
    is('PW-STATUS', [st(true, null), st(true, NOW + 23 * D + H), st(true, NOW + D + H), st(true, NOW + 5 * H - 60000), st(false, Date.UTC(2027, 5, 1, 12)), st(false, null), W.premiumStatus(null, NOW)],
      ['Premium is on for every hero during the beta.', 'On until Jul 13 (23 days left)', 'On until Jun 21 (1 day left)', 'On until Jun 20 (5 h left)', 'Ended Jun 1. Your hunting day is 10 h.', 'Off. Your hunting day is 10 h.', ''],
      'the beta, 23 days, 1 day, the last hours, ended, never, no read');
    is('PW-STATUS', [W.premiumStaminaLine({ active: true, untilMs: null }, NOW), W.premiumStaminaLine({ active: true, untilMs: NOW + 3 * D }, NOW), W.premiumStaminaLine({ active: false, untilMs: null }, NOW)],
      ['Premium: 12 h hunting day', 'Premium: 12 h hunting day (3 days left)', 'Premium: +2 h stamina cap'], 'the stamina panel\'s line, on, ending, off');
  }
  { // PW-GIVES
    is('PW-GIVES', W.premiumGives(), ['Hunting day: 12 h (free: 10 h)', 'Job time: 10 h a day (free: 8 h)', 'First Talent reset each day: free', 'Hunt report: every figure',
      'Outfits: Quarry Brute, Hedge Witch and Dawnward', 'Wardrobe: 21 Shop looks to wear'], 'what Premium gives');
  }
  return fails;
}

const MUTANTS = [
  ['PW-READ a lapsed end shown under the beta', 'src/session/hunt-sections.js', '(active && Number.isFinite(now) && at <= now)', 'false'],
  ['PW-STATUS the beta reads off', 'src/shell/premium-words.js', "if (p.active && p.untilMs === null) return t('shop.premium_on_open');", "if (p.untilMs === null) return t('shop.premium_off', { free });"],
  ['PW-STATUS days left rounded up', 'src/shell/premium-words.js', 'Math.floor(left / DAY_MS)', 'Math.ceil(left / DAY_MS)'],
  ['PW-GIVES the work day the free one', 'src/shell/premium-words.js', 'on: Math.round((WORK_DAY.freeMin + WORK_DAY.premiumExtraMin) / 60)', 'on: Math.round(WORK_DAY.freeMin / 60)'],
  ['PW-GIVES the outfits left out', 'src/shell/premium-words.js', 'if (PREMIUM_PERKS.outfits && looks.length)', 'if (false)'],
  ['PW-GIVES the Wardrobe looks named as outfits', 'src/shell/premium-words.js', "premium.filter((o) => !o.shop).map", 'premium.map'],
  ['PW-GIVES the Wardrobe looks left out', 'src/shell/premium-words.js', 'if (PREMIUM_PERKS.outfits && shelf)', 'if (false)'],
];

process.exit(await runPureGuard({ guard: GUARD, green: 'Premium says it is on, when it ends and what it gives',
  pure, mutants: MUTANTS, mutate: process.argv.includes('--mutate') }));
