#!/usr/bin/env node
// ci-step: in-page-80 | The next step, played - a fresh account from sign-in to a party in the Sewer
// ci-run: node tools/mutant-gate.mjs node tests/next-step-world.mjs
// ════════════════════════════════════════════════════════════════════════
// tests/next-step-world.mjs — ONE NEXT STEP, PLAYED: A FRESH ACCOUNT FROM SIGN-IN TO A PARTY HUNTING THE SEWER (02-architecture 8b.6 lane 1).
//
//   node tests/next-step-world.mjs [--shots DIR] [--viewport 1280x720]     exit 0 green, 1 red, 2 harness
//
// tools/qa/local-world.mjs: the real play.html and engine on the replayed chain. Only this process's in-memory database moves.
// A walk, played by night (in-page-80); the card order is pinned in CI by tests/hunt-core/sewer.mjs first-hour-roads.
//
//   NS-1  a new hero in town: the first screen is up, three recruits on it and one gold press
//   NS-2  that press only recruits; Hunts, the Mill Cellar on the map and Enter, each ringed, start it for all four on the server
//   NS-3  the Cellar ends: Level 5 for all four, and the end card names The Sewer
//   NS-5  back in town: Claim, the second quest stands, and Skip Tutorial ends them with every window open
//   NS-6  Hunts: Recommended names the Sewer and the Sewer is the picked line (list and end card name one ground)
//   NS-7  Enter: four heroes hunt the Sewer on the server
//   NS-8  the browser closed: the four hunts keep running on the server
// mutant-anchors: none — a walk of the real game
// ════════════════════════════════════════════════════════════════════════
import { mkdirSync } from 'node:fs';
import { resolve as resolvePath } from 'node:path';
import { openWorld } from '../tools/qa/local-world.mjs';

const args = process.argv.slice(2);
const shots = args.includes('--shots') ? resolvePath(args[args.indexOf('--shots') + 1]) : null;
const vp = args.includes('--viewport') ? args[args.indexOf('--viewport') + 1].split('x').map(Number) : [1280, 720];
if (shots) mkdirSync(shots, { recursive: true });
const fails = [];
const step = (name, ok, got) => {
  console.log((ok ? '✓ ' : '✗ ') + name + (ok ? '' : ' :: ' + String(got === undefined ? '' : got).slice(0, 400)));
  if (!ok) fails.push(name);
};

const world = await openWorld({ tickMs: false, liveCalendar: true });
let code = 0, page = null;
try {
  const sql = async (s) => (await world.db.query(s)).rows;
  const p = await world.play({ account: 'nextstep', viewport: { width: vp[0], height: vp[1] }, shots });
  page = p.page;
  /* the coach card on screen (launcher-coach.js), its words */
  const card = () => page.evaluate(() => [...document.querySelectorAll('.hs-coach, .hs-pointer, [class*=coach]')].filter((e) => e.offsetParent).map((e) => e.innerText.replace(/\s+/g, ' '))[0] || '');
  let presses = 0;
  const press = async (sel) => { await page.click(sel); presses++; await page.waitForTimeout(2500); };

  const open = () => sql(`select slot, hunt_id from public.hunt_sessions where ended_at is null order by slot`);
  await p.createHero('Stepper', 0, 'club', { task: true, quests: true });   // as a new player: with its quests and its first task
  /* the first hunt is picked on the map (Tyler 2026-12-30): recruit, Hunts, the Mill Cellar's pin, Enter, each ringed in its turn */
  const RECRUIT = '[data-hs-act="recruit-send"]:not([disabled])';
  const first = await page.waitForSelector(RECRUIT, { timeout: 30000 }).then((b) => b.innerText(), () => '');
  step('NS-1 the first screen is up on its own, one press on it', /Recruit 3 Heroes/i.test(first), first || await card());
  await p.shot('first-screen');

  await press(RECRUIT);
  const idle = (await open()).length;
  for (const sel of ['[data-hs-open="hunts"][data-coach-ring]', '.hmap-pin[data-hunt="mill_cellar"][data-coach-ring] > .hmap-hit', '.hw-hunt-enter[data-coach-ring]']) {
    await page.waitForSelector(sel, { timeout: 20000 });
    await press(sel);
  }
  for (let i = 0; i < 20 && (await open()).length < 4; i++) await page.waitForTimeout(1000);
  const cellar = await open(), seated = (await sql(`select count(*)::int as n from public.hunt_party_members`))[0].n;
  step('NS-2 four presses: four heroes in one party hunt the Mill Cellar', !idle && seated === 4 && cellar.length === 4 && cellar.every((r) => r.hunt_id === 'mill_cellar') && presses === 4, seated + ' ' + idle + ' ' + JSON.stringify(cellar));
  await p.shot('cellar');

  for (let i = 0; i < 14 && (await open()).length; i++) await world.skip(1);
  /* the Gnawler's own card comes first, and its press opens the report */
  const report = page.locator('button:visible', { hasText: /^View Report$/ }).first(), summary = page.locator('[data-hs-win="hunt-summary"]').first();
  await report.or(summary).first().waitFor({ timeout: 60000 });
  if (await report.isVisible()) await report.click();
  await page.waitForSelector('[data-hs-win="hunt-summary"]', { timeout: 60000 });
  await page.waitForFunction(() => /Sewer/.test(document.querySelector('[data-hs-win="hunt-summary"]').innerText), null, { timeout: 30000 }).catch(() => {});   // its own file comes with the first report
  const sum = await page.evaluate(() => document.querySelector('[data-hs-win="hunt-summary"]').innerText.replace(/\s+/g, ' '));
  const low = (await sql(`select min(level_xp)::int as xp, count(*)::int as n from public.player_state`))[0];
  step('NS-3 the Cellar is over for all four and the end card names The Sewer', !(await open()).length && low.n === 4 && low.xp > 0 && /Sewer/.test(sum), JSON.stringify(low) + ' ' + sum.slice(0, 300));
  await p.shot('end-card');

  for (let i = 0; i < 4 && await page.$('[data-hs-win="hunt-summary"]'); i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(600); }
  /* its first quest is done: Claim, and the next one stands. This player skips the rest, and every window is open to it */
  await page.click('.hs-coach-got:visible, .hs-pointer button:visible:has-text("Claim")');
  await page.waitForFunction(() => /2 \/ 8/.test((document.querySelector('.hs-pointer') || {}).innerText || ''), null, { timeout: 20000 }).catch(() => null);
  const next = await card();
  await page.click('[data-hs-act="quest-skip"]');
  await page.waitForTimeout(1500);
  step('NS-5 back in town the first quest is claimed, the next stands, and Skip Tutorial ends them', /2 \/ 8/.test(next) && !(await page.isVisible('[data-hs-act="quest-skip"]')) && await page.isVisible('[data-hs-open="inventory"]'), next);
  await p.shot('town-party');

  await press('[data-hs-open="hunts"]');
  const rec = await page.evaluate(() => (document.querySelector('[data-hs-win="hunts"]')?.innerText || '').replace(/\s+/g, ' '));
  const picked = await page.evaluate(() => document.querySelector('.hw-hunt.is-picked')?.dataset.hunt || '');
  step('NS-6 Hunts recommends the Sewer and opens on it', /The Sewer Level 5–9 Recommended/.test(rec) && picked === 'millrace_sewer', picked + ' ' + rec.slice(0, 600));

  await p.shot('hunts');
  for (let i = 0; i < 2; i++) {
    const enter = await page.$('[data-hs-win="hunts"] [data-hs-act="enter"]:not([disabled])');
    if (!enter) break;
    await enter.click(); presses++; await page.waitForTimeout(4000);
  }
  const sewer = await open();
  step('NS-7 four heroes hunt the Sewer', sewer.length === 4 && sewer.every((r) => r.hunt_id === 'millrace_sewer'), presses + ' presses ' + JSON.stringify(sewer));
  await p.shot('hunting');

  await page.close();
  await world.wait(15, { away: true });
  const still = await sql(`select count(*)::int as n from public.hunt_sessions where ended_at is null and hunt_id = 'millrace_sewer'`);
  step('NS-8 the browser closed: the four hunts run on', still[0].n === 4, JSON.stringify(still));
  step('no console errors, nothing left the machine', !p.errors.length && !p.offsite.length, JSON.stringify([p.errors.slice(0, 3), p.offsite.slice(0, 3)]));
  code = fails.length ? 1 : 0;
} catch (e) {
  if (shots && page) await page.screenshot({ path: resolvePath(shots, 'stopped.png') }).catch(() => null);
  console.log('HARNESS ' + (e && e.stack ? e.stack : e));
  code = 2;
}
await world.close();
console.log(code === 0 ? 'next-step-world: green' : code === 1 ? 'next-step-world: ' + fails.length + ' RED' : 'next-step-world: harness');
process.exit(code);
