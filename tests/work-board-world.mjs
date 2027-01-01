#!/usr/bin/env node
// ci-step: in-page-80 | The jobs board, played
// ci-run: node tools/mutant-gate.mjs node tests/work-board-world.mjs
// ════════════════════════════════════════════════════════════════════════
// tests/work-board-world.mjs — THE WORK WINDOW'S JOBS BOARD, PLAYED (lane/work-tab, Tyler 2026-12-06: "The Work tab needs a major
//   overhaul, with categories. This scroll is terrible.").
//
//   node tests/work-board-world.mjs [--shots DIR]      exit 0 green, 1 red, 2 harness
//
// tools/qa/local-world.mjs: the real play.html and engine on the replayed chain, a brand-new account from the sign-in screen. Run every
// night; about a minute once the chain is cached.
//   WB-PLAY    THE HAPPY PATH: open Work (G), pick the Cooking category, pick Cook Shrimp, Start: the server's job runs (the line over the
//              board is on, the job's line reads Working) and no Start is on while it runs
//   WB-FIT     THE LAYOUT, at 1280x720 (a docked window) and 922x423 (a phone's sheet): the jobs list scrolls, and beside it only the picked job's page;
//              the picked job's Start is inside the window and the viewport unscrolled; every category shows at once; text at least 12 px
//   WB-KEEP    the list's scroll position stands through the envelope's repaints (a time skip's settles), and resets on a category change
// screen: tablet (the jobs board is the old Work window's; a computer has the bench, read by tests/work-iron.mjs)
// mutant-anchors: none — a walk of the real game
// ════════════════════════════════════════════════════════════════════════
import { resolve as resolvePath } from 'node:path';
import { openWorld } from '../tools/qa/local-world.mjs';
import { WORK_CATEGORIES } from '../src/data/work-categories.js';

const args = process.argv.slice(2);
const shots = args.includes('--shots') ? resolvePath(args[args.indexOf('--shots') + 1]) : null;
const fails = [];
const step = (name, ok, got) => {
  console.log((ok ? '  ok   ' : '  RED  ') + name + (ok ? '' : ' -- ' + String(got).slice(0, 500)));
  if (!ok) fails.push(name);
};
const W = '[data-hs-win="skills-trade"]';

/* the categories' data is tests/job-whys.mjs JW-WORDS (CI); this walk plays them */
let world;
try { world = await openWorld(); } catch (e) { console.error('HARNESS: ' + e.message); process.exit(2); }
try {
  for (const [w, h] of [[1280, 720], [922, 423]]) {
    const tag = w + 'x' + h;
    const p = await world.play({ account: 'board' + w, viewport: { width: w, height: h }, shots });
    await p.createHero('Board' + (w === 922 ? 'p' : 'd'));
    await p.page.waitForTimeout(1000);
    await p.showEveryWindow();   // Work and its key open at Level 5
    await p.page.keyboard.press('g');
    await p.page.waitForSelector(W + ' .hw-jobs-rows .hw-jobs-line', { timeout: 20000 });

    /* WB-FIT */
    const fit = await p.page.evaluate((sel) => {
      const win = document.querySelector(sel), r = win.getBoundingClientRect();
      const scrollers = [...win.querySelectorAll('*')].filter((e) => e.getClientRects().length && e.scrollHeight > e.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(e).overflowY));
      const go = win.querySelector('.hw-jobs-detail [data-hs-act="work-go"]'), g = go && go.getBoundingClientRect();
      const cats = [...win.querySelectorAll('.hw-jobs-cat')].map((c) => { const q = c.getBoundingClientRect(); return q.width > 0 && q.left >= r.left - 1 && q.right <= r.right + 1; });
      const small = [...win.querySelectorAll('.hw-jobs *')].filter((e) => e.getClientRects().length && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 12).map((e) => e.className);
      return { scrollers: scrollers.map((e) => e.className), go: !!g && g.height > 0 && g.top >= r.top && g.bottom <= Math.min(r.bottom, innerHeight) && g.right <= innerWidth, cats, small };
    }, W);
    /* the picked job's page has its own (work.css .hw-jobs-side): what a job says grew past a 720 px screen, and its Start stands in view all the same, the next rule */
    step('WB-FIT [' + tag + '] nothing scrolls but the jobs list and the picked job\'s page', fit.scrollers.every((c) => /hw-jobs-(rows|side)/.test(c)), fit.scrollers);
    step('WB-FIT [' + tag + '] the picked job\'s Start in view unscrolled', fit.go, JSON.stringify(fit));
    step('WB-FIT [' + tag + '] every category shown', fit.cats.length === WORK_CATEGORIES.length && fit.cats.every(Boolean), fit.cats);
    step('WB-FIT [' + tag + '] no text under 12 px', fit.small.length === 0, fit.small);
    if (shots) await p.shot('board-' + tag);

    /* WB-KEEP (desktop only: one list long enough to scroll there) */
    if (w === 1280) {
      await p.page.click(W + ' .hw-jobs-cat[data-cat="gathering"]');
      const top = await p.page.evaluate((sel) => { const l = document.querySelector(sel + ' .hw-jobs-rows'); l.scrollTop = 40; return l.scrollTop; }, W);
      await world.skip(2);
      await p.page.waitForTimeout(2500);
      const after = await p.page.evaluate((sel) => document.querySelector(sel + ' .hw-jobs-rows').scrollTop, W);
      step('WB-KEEP the list keeps its scroll through the envelope', top > 0 && after === top, top + ' -> ' + after);
      await p.page.click(W + ' .hw-jobs-cat[data-cat="smithing"]');
      const reset = await p.page.evaluate((sel) => document.querySelector(sel + ' .hw-jobs-rows').scrollTop, W);
      step('WB-KEEP a category change starts its list at the top', reset === 0, reset);
    }

    /* WB-PLAY */
    await p.page.click(W + ' .hw-jobs-cat[data-cat="cooking"]');
    const cooking = await p.page.evaluate((sel) => [...document.querySelectorAll(sel + ' .hw-jobs-rows .hw-jobs-line')].map((l) => l.getAttribute('data-id')), W);
    step('WB-PLAY [' + tag + '] Cooking lists Cook Shrimp', cooking.includes('meal_b0'), cooking);
    await p.page.click(W + ' .hw-jobs-line[data-id="meal_b0"] .hw-jpick');
    await p.page.waitForSelector(W + ' .hw-jobs-detail .hw-job[data-id="meal_b0"] [data-hs-act="work-go"]:not([disabled])', { timeout: 20000 });
    await p.page.click(W + ' .hw-jobs-detail [data-hs-act="work-go"]');
    const ran = await p.page.waitForSelector(W + ' .hw-jobs-now.is-on', { timeout: 20000 }).then(() => true, () => false);
    step('WB-PLAY [' + tag + '] Start runs the server\'s job', ran, 'no running line');
    const state = await p.page.evaluate((sel) => ({ working: (document.querySelector(sel + ' .hw-jobs-line[data-id="meal_b0"] .hw-jpick-why') || {}).textContent,
      on: [...document.querySelectorAll(sel + ' [data-hs-act="work-go"]')].filter((b) => !b.disabled).length }), W);
    step('WB-PLAY [' + tag + '] the job\'s line reads Working and no Start is on', state.working === 'Working' && state.on === 0, JSON.stringify(state));
    if (shots) await p.shot('board-' + tag + '-working');
    step('WB-PLAY [' + tag + '] no page error', p.errors.length === 0, p.errors);
  }
} catch (e) {
  console.error('HARNESS: ' + (e && e.stack || e));
  await world.close();
  process.exit(2);
}
await world.close();
console.log(fails.length ? 'RED: ' + fails.length + ' failed' : 'green');
process.exit(fails.length ? 1 : 0);
