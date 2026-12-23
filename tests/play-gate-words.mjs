#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/play-gate-words.mjs — THE PLAY GATE ON 0e9ad42'S WORDS (F3, F6, F7): what a player reads after a party's block, a stopped job
//   and a Blessing, on the real client modules (no browser, no DB). F4 is hunt-floor-warning.mjs W5/W6.
//
//   node tests/play-gate-words.mjs             the arms
//   node tests/play-gate-words.mjs --selftest  every planted defect must turn an arm red
//
// ci-step: client-guards | The play gate's words - the party block's ask names who is not covered, a stopped job, one Blessed
// ci-run: node tests/play-gate-words.mjs
// ci-run: node tools/mutant-gate.mjs node tests/play-gate-words.mjs --selftest
//
// mutant-anchors: src/shell/widgets/stamina-buy.js src/shell/windows/services.js src/shell/job-words.js src/shell/windows/work-jobs.js
//
// ARMS
//   PG-3  the party block's question names who is covered AND, from the server's quote, who is not ("Not covered: Brenna (another
//         player)"); the Shop's Services quote line says the same; a party of one never reads "One block" in the bar's panel
//   PG-6  a job stopped before its first set reads "Last job: Turnip stopped · Fee returned", never "0 Turnip · +0 Farming XP"; a job
//         that worked any set keeps the made line; the Work window draws it (its box always holds a line: no job yet reads work.job_none)
//   PG-7  one Blessing bought: the Bless all line under it does not repeat the answer's "Blessed"
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, mkdtempSync, cpSync, writeFileSync, rmSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SELFTEST = process.argv.includes('--selftest');

async function run(base) {
  const red = [];
  const ok = (id, cond, msg) => { if (!cond) red.push(id + ': ' + msg); };
  const imp = (p) => import(pathToFileURL(join(base, p)).href + '?t=' + Math.random());
  const read = (p) => readFileSync(join(base, p), 'utf8').replace(/\r\n/g, '\n');
  const SB = await imp('src/shell/widgets/stamina-buy.js');
  const JW = await imp('src/shell/job-words.js');
  const SV = await imp('src/shell/windows/services.js');
  /* PG-3: Ashwin's press covers Ashwin; Brenna is another player's hero */
  const q = { party: true, available: true, blockMs: 7200000, price: 54264, boughtToday: 0, perDay: 2,
    heroes: [{ name: 'Ashwin', price: 54264, n: 1, level: 20 }], skipped: [{ name: 'Brenna', why: 'other_player' }] };
  const ask = SB.staminaAskWords(q);
  ok('PG-3', ask === 'Buy 2 h of stamina for Ashwin for 54,264 gp? Not covered: Brenna (another player)', 'the party ask reads ' + JSON.stringify(ask));
  ok('PG-3', SB.staminaWhoWords(q) === 'For Ashwin · Not covered: Brenna (another player)', 'the Services who line reads ' + JSON.stringify(SB.staminaWhoWords(q)));
  ok('PG-3', SB.staminaWhoWords({ party: false }) === '' && SB.staminaAskWords({ party: false, blockMs: 7200000, price: 10 }) === 'Buy 2 h of stamina for 10 gp?', 'a hero alone reads party words');
  ok('PG-3', read('src/shell/windows/services.js').includes("text(root.querySelector('.hw-stam-who'), q && q.available ? staminaWhoWords(q) : '');"), 'the Services tab\'s Details do not say who the block covers');
  ok('PG-3', read('src/shell/widgets/stamina-buy.js').includes("q.party ? 'hud.stam_quote_one'"), 'a party of one reads "One block" in the panel');
  /* PG-6 */
  const none = { name: 'Turnip', attempts: 0, plain: 0, fine: 0, master: 0, refunded: 143, feeBack: 226, xp: 0 };
  ok('PG-6', JW.nothingMadeWords(none) === 'Last job: Turnip stopped, fee refunded', 'a job that made nothing reads ' + JSON.stringify(JW.nothingMadeWords(none)));
  /* a FREE job stopped (critic iron-play P1-7: "You got the fee back" after a free Catch Shrimp): the server paid nothing back, so nothing is said back */
  ok('PG-6', JW.nothingMadeWords({ ...none, feeBack: 0 }) === 'Last job: Turnip stopped', 'a free job stopped says no fee came back ' + JSON.stringify(JW.nothingMadeWords({ ...none, feeBack: 0 })));
  ok('PG-6', JW.nothingMadeWords({ ...none, attempts: 2, plain: 2, xp: 40 }) === '' && JW.nothingMadeWords(null) === '', 'a job that worked a set loses its made line');
  ok('PG-6', read('src/shell/windows/work-jobs.js').includes("job ? '' : !last ? t('work.job_none') : nothingMadeWords(last) || t('work.job_last',"), 'the Work window does not draw it');
  /* PG-8 THE RUNNING JOB'S CARD (critic iron-play P1-7: picked, the running job read as a refusal, an empty outline, Start off and a red line):
     its Time Left on the server's clock, what it landed In Storage, a bar of its time and its own Stop; Collect once it is due */
  const WI = await imp('src/shell/windows/work-iron.js');
  const fake = () => { const a = {}, st = {}; return { textContent: '', hidden: false, disabled: false, setAttribute(k, v) { a[k] = String(v); }, getAttribute: (k) => (k in a ? a[k] : null), hasAttribute: (k) => k in a,
    removeAttribute(k) { delete a[k]; }, style: { getPropertyValue: (k) => st[k] || '', setProperty(k, v) { st[k] = v; }, removeProperty(k) { delete st[k]; } } }; };
  const parts = {}, sel = ['.hw-order-run', '[data-of="left"] dd', '[data-of="made"]', '[data-of="made"] dd', '.hw-order-bar > i', '.hw-order-bar', '.hw-order-end'];
  for (const k of sel) parts[k] = fake();
  parts['.hw-order-run'].querySelector = (k) => parts[k];
  const card = { querySelector: (k) => parts[k] };
  const H = 3600000, t0 = Date.parse('2026-12-21T10:00:00Z'), cs = { serverNow: () => t0 + 2.5 * H };
  const job = { recipe: 'fish_b0', face: 'shrimp', startedAt: t0, endsAt: t0 + 10 * H, due: false, landed: { tries: 2, made: 292 } };
  WI.patchRun(cs, card, job, false);
  const end = parts['.hw-order-end'];
  ok('PG-8', !parts['.hw-order-run'].hidden && parts['[data-of="left"] dd'].textContent === '7 h 30 m' && parts['[data-of="made"] dd'].textContent === '292 Raw Shrimp'
    && parts['.hw-order-bar > i'].style.getPropertyValue('width') === '25%' && end.getAttribute('data-hs-act') === 'tjob-stop' && end.textContent === 'Stop',
    'the running card reads ' + JSON.stringify([parts['.hw-order-run'].hidden, parts['[data-of="left"] dd'].textContent, parts['[data-of="made"] dd'].textContent, parts['.hw-order-bar > i'].style.getPropertyValue('width'), end.getAttribute('data-hs-act'), end.textContent]));
  WI.patchRun(cs, card, Object.assign({}, job, { due: true }), false);
  ok('PG-8', end.getAttribute('title') === null, 'Collect still wears the Stop warning: ' + end.getAttribute('title'));
  ok('PG-8', end.getAttribute('data-hs-act') === 'tjob-collect' && end.textContent === 'Collect' && parts['.hw-order-bar > i'].style.getPropertyValue('width') === '100%', 'a due job\'s card offers Collect');
  WI.patchRun(cs, card, null, false);
  ok('PG-8', parts['.hw-order-run'].hidden === true, 'no running job, no progress block');
  ok('PG-8', read('src/shell/windows/work-iron.js').includes("prop(li.querySelector('[data-hs-act=\"work-go\"]'), 'hidden', running);"), 'the running job\'s card hides its Start');
  /* PG-7 */
  const b = { tiers: [1] };
  ok('PG-7', SV.blessAllWhy(b, 0, { msg: 'Blessed', pending: false }, false) === '', 'one Blessing reads Blessed twice');
  ok('PG-7', SV.blessAllWhy(b, 0, { msg: '', pending: false }, false) === 'Blessed', 'with no answer line the all line says nothing');
  return red;
}

const MUTANTS = [
  ['the ask leaves out who is not covered', 'src/shell/widgets/stamina-buy.js', '  return skip ? ask + \' \' + skip : ask;', '  return ask;'],
  ['the Services line forgets who', 'src/shell/windows/services.js', "text(root.querySelector('.hw-stam-who'), q && q.available ? staminaWhoWords(q) : '');", ''],
  ['a party of one reads One block', 'src/shell/widgets/stamina-buy.js', "q.party ? 'hud.stam_quote_one'", "false ? 'hud.stam_quote_one'"],
  ['a stopped job reads 0 made again', 'src/shell/job-words.js', "  return t(n(r.feeBack) ? 'work.job_last_none'", "  if (true) return '';\n  return t(n(r.feeBack) ? 'work.job_last_none'"],
  ['a free job says its fee came back', 'src/shell/job-words.js', "  return t(n(r.feeBack) ? 'work.job_last_none'", "  return t(n(r.refunded) ? 'work.job_last_none'"],
  ['a free job says its fee came back', 'src/shell/job-words.js', "  return t(n(r.feeBack) ? 'work.job_last_none'", "  return t(n(r.refunded) ? 'work.job_last_none'"],
  ['a stopped job reads 0 made again', 'src/shell/job-words.js', "  return t(n(r.feeBack) ? 'work.job_last_none'", "  if (true) return '';\n  return t(n(r.feeBack) ? 'work.job_last_none'"],
  ['the window skips the stopped-job line', 'src/shell/windows/work-jobs.js', "nothingMadeWords(last) || t('work.job_last',", "t('work.job_last',"],
  ['the running job reads as a refusal again', 'src/shell/windows/work-iron.js', "  prop(run, 'hidden', !job);", "  prop(run, 'hidden', true);"],
  ['the running card\'s bar never moves', 'src/shell/windows/work-iron.js', "(span - left) / span", "0"],
  ['a due job still says Stop', 'src/shell/windows/work-iron.js', "job.due ? 'tjob-collect' : 'tjob-stop'", "'tjob-stop'"],
  ['the running job keeps its Start', 'src/shell/windows/work-iron.js', "prop(li.querySelector('[data-hs-act=\"work-go\"]'), 'hidden', running);", ''],
  ['Blessed twice', 'src/shell/windows/services.js', "  return why && why === sc.msg ? '' : why;", '  return why;'],
];

if (SELFTEST) {
  const clean = await run(ROOT);
  if (clean.length) { console.error('play-gate-words selftest: the CLEAN arm is red\n  ' + clean.join('\n  ')); process.exit(1); }
  let bad = 0;
  for (const [name, rel, from, to] of MUTANTS) {
    const tmp = mkdtempSync(join(tmpdir(), 'play-gate-'));
    try {
      mkdirSync(join(tmp, 'src'), { recursive: true });
      cpSync(join(ROOT, 'src'), join(tmp, 'src'), { recursive: true });
      writeFileSync(join(tmp, 'package.json'), readFileSync(join(ROOT, 'package.json')));
      const p = join(tmp, rel), src = readFileSync(p, 'utf8').replace(/\r\n/g, '\n');
      if (!src.includes(from)) { console.error('  MISSING ANCHOR: ' + name); bad++; continue; }
      writeFileSync(p, src.replace(from, to));
      const r = await run(tmp);
      if (!r.length) { console.error('  SURVIVED: ' + name); bad++; } else console.log('  caught: ' + name);
    } finally { rmSync(tmp, { recursive: true, force: true }); }
  }
  if (bad) { console.error('play-gate-words selftest: ' + bad + ' of ' + MUTANTS.length + ' mutants not caught'); process.exit(1); }
  console.log('play-gate-words selftest: ' + MUTANTS.length + '/' + MUTANTS.length + ' caught');
  process.exit(0);
}

const red = await run(ROOT);
if (red.length) { console.error('play-gate-words RED\n  ' + red.join('\n  ')); process.exit(1); }
console.log('play-gate-words: the party block names who it leaves out, a stopped job reads clean, one Blessed');
