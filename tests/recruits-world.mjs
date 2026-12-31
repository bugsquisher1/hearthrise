#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/recruits-world.mjs — ONE SCREEN, ONE PRESS, FOUR HEROES IN THE MILL CELLAR: THE FIRST SCREEN PLAYED IN THE REAL GAME, NO PRODUCTION.
//
//   node tests/recruits-world.mjs [--shots DIR]     exit 0 green, 1 red, 2 harness
//
// Tyler 2026-12-26: "Party of four fights first". tools/qa/local-world.mjs: the real play.html and hr-accrue engine on the replayed chain, a
// brand-new account from the sign-in screen. A manual tool like tests/end-card-world.mjs (tests/guards-unregistered.json); the rules are
// mutation-proven in CI by tests/recruits.mjs (the server) and tests/tutorial-once.mjs (the coach cards and the report's way on).
//   RW-1  a new account sees ONE empty slot to make a hero in, and no other
//   RW-2  the new hero stands before the first screen: three recruits (a shield, a healer, a bow), one press, Start Hunt
//   RW-3  ONE press with one name typed: four heroes in the strip and in the Mill Cellar together, the server holding four at Level 1 with the
//         typed name kept, and the recruits' section gone
//   RW-4  the Cellar ends itself (outgrown) with all four at Level 5, and with the tips put away the report's gold press is The Sewer
//   RW-5  RELOAD: the four heroes come back from the server, no first screen over them, and the characters screen lists four and no empty slot
//   RW-7  four heroes fit the characters screen with nothing to scroll, on a desktop and on a phone
//   RW-6  no console error, nothing left the machine
// mutant-anchors: none — a manual walk of the real game; the rules are mutation-proven in tests/recruits.mjs and the guards named above
// ════════════════════════════════════════════════════════════════════════
import { resolve as resolvePath } from 'node:path';
import { openWorld } from '../tools/qa/local-world.mjs';
import { pressAccount } from './_bar.mjs';

const args = process.argv.slice(2);
const shots = args.includes('--shots') ? resolvePath(args[args.indexOf('--shots') + 1]) : null;
const fails = [];
const t0 = Date.now();
const step = (name, ok, got) => {
  console.log((ok ? '  ok   ' : '  RED  ') + name + (ok ? '' : ' -- ' + String(got).slice(0, 600)) + '  (' + Math.round((Date.now() - t0) / 1000) + ' s)');
  if (!ok) fails.push(name);
};
const VIEW = { width: 1440, height: 900 };

const world = await openWorld({ tickMs: false });
let code = 0;
try {
  const sql = async (q, a) => (await world.db.query(q, a || [])).rows;
  const p = await world.play({ account: 'recruiter', viewport: VIEW, shots });

  // RW-1 one empty slot, and no other
  await p.page.waitForSelector('.char-row');
  const first = await p.page.evaluate(() => Array.from(document.querySelectorAll('.char-row')).map((li) => li.querySelector('.char-pick').getAttribute('data-slot') + ':' + li.textContent.replace(/\s+/g, ' ').trim()));
  step('RW-1 a new account sees one slot to make a hero in', first.length === 1 && /^0:.*Create Hero$/.test(first[0]), JSON.stringify(first));
  await p.shot('first-screen');
  await p.createHero('Recra');
  const uid = (await sql('select id from auth.users where email = $1', [p.email]))[0].id;

  // RW-2 the first screen stands over the new hero
  const first4 = '[data-hs-win="characters"] .hw-recruits:not([hidden])', go = '[data-hs-win="characters"] [data-hs-act="recruit-go"]';
  await p.page.waitForSelector(first4 + ' [data-hs-act="recruit-go"]', { timeout: 20000 });
  const pane = await p.page.evaluate((q) => { const el = document.querySelector(q), press = el.querySelector('[data-hs-act="recruit-go"]');
    return { jobs: Array.from(el.querySelectorAll('.hw-recruit-way')).map((b) => b.selectedOptions[0].textContent.trim()), press: press.textContent.trim(), off: press.disabled }; }, first4);
  step('RW-2 three recruits, a shield, a healer and a bow, and one press, Start Hunt', pane.jobs.join() === 'Sword and Shield,Staff,Bow and Crossbow' && pane.press === 'Start Hunt' && !pane.off, JSON.stringify(pane));
  await p.shot('first-four');

  // RW-3 ONE press
  await p.page.fill(first4 + ' .hw-recruit-name >> nth=0', 'Brannoc');
  await p.page.click(go);
  const out = await p.page.waitForSelector('[data-hs-act="leave"]:not([hidden])', { timeout: 60000 }).then(() => true, () => false);
  const tabs = await p.page.evaluate(() => document.querySelectorAll('.char-tab[data-app="show"]').length);
  const heroes = async () => sql('select ps.slot, public.hr_level_of(ps.user_id, ps.slot) as level, n.name from public.player_state ps left join public.character_names n on n.user_id = ps.user_id and n.slot = ps.slot where ps.user_id = $1 order by ps.slot', [uid]);
  const hunts = async () => sql('select slot, hunt_id, end_reason, ended_at from public.hunt_sessions where user_id = $1 order by slot', [uid]);
  const held = await heroes(), begun = await hunts();
  step('RW-3 one press: four heroes in the strip, a hunt on the screen', out && tabs === 4, JSON.stringify({ out, tabs }));
  step('RW-3 ...the server holds four heroes at Level 1, the typed name kept', held.length === 4 && held.every((h) => h.level === 1) && held[1].name === 'Brannoc', JSON.stringify(held));
  step('RW-3 ...and all four hunt the Mill Cellar', begun.length === 4 && begun.every((h) => h.hunt_id === 'mill_cellar' && !h.ended_at), JSON.stringify(begun));
  const section = (await sql('select public.hr_state_of($1, 0)->\'recruits\' as r', [uid]))[0].r;
  step('RW-3 ...and no recruit waits any more', section === null, JSON.stringify(section));
  await p.shot('cellar');

  // RW-4 the Cellar to its own end, and the way on
  await p.firstHunt();
  await p.page.waitForTimeout(1500);
  const ended = await hunts(), grown = await heroes();
  step('RW-4 the Cellar ended itself, all four at Level 5', ended.every((h) => h.end_reason === 'outgrown') && grown.every((h) => h.level === 5), JSON.stringify({ ended, grown }));
  await p.shot('first-report');
  await p.page.locator('button:visible', { hasText: /^Hide Tips$/ }).first().click();
  const way = '[data-hs-win="hunt-summary"] [data-hs-act="next-ground"]';
  await p.page.waitForSelector(way + ':not([hidden])', { timeout: 20000 }).catch(() => null);
  const foot = await p.page.evaluate((q) => { const b = document.querySelector(q); return b && { text: b.textContent, gold: b.classList.contains('is-primary'), go: b.getAttribute('data-hs-goto'), hidden: b.hidden }; }, way);
  step('RW-4 ...and with the tips put away the gold press is The Sewer', !!foot && !foot.hidden && foot.gold && foot.text === 'Go to The Sewer' && /^hunts\|millrace_sewer/.test(foot.go || ''), JSON.stringify(foot));
  await p.shot('way-on');

  // RW-5 RELOAD
  await p.reload();
  const back = await p.page.waitForFunction(() => document.querySelectorAll('.char-tab[data-app="show"]').length === 4 || document.querySelectorAll('.char-row').length === 4, null, { timeout: 30000 }).then(() => true, () => false);
  step('RW-5 a reload brings the four heroes back', back, JSON.stringify(await p.page.evaluate(() => ({ tabs: document.querySelectorAll('.char-tab').length, rows: document.querySelectorAll('.char-row').length }))));
  step('RW-5 ...with no first screen over them', !(await p.page.$(first4)), 'the first screen stands again');
  await pressAccount(p.page, 'characters').catch(() => null);
  const list = await p.page.waitForFunction(() => document.querySelectorAll('.char-row').length > 0, null, { timeout: 20000 }).then(
    () => p.page.evaluate(() => ({ rows: document.querySelectorAll('.char-row').length, empty: document.querySelectorAll('.char-row.is-empty').length })), () => null);
  step('RW-5 ...the characters screen lists four heroes and no empty slot', !!list && list.rows === 4 && list.empty === 0, JSON.stringify(list));
  /* RW-7 (Tyler's playtest 2026-12-06: he scrolled to see his heroes): all four rows stand inside the screen with nothing to scroll, on a
     1280x720 desktop and on the phone query's 922x423 landscape (app.css .char-list) */
  for (const vp of [{ width: 1280, height: 720 }, { width: 922, height: 423 }]) {
    await p.page.setViewportSize(vp);
    await p.page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    await p.shot('characters-' + vp.width + 'x' + vp.height);
    const fit = await p.page.evaluate(() => {
      const rows = Array.from(document.querySelectorAll('.char-row')).map((li) => Math.round(li.getBoundingClientRect().bottom));
      const scrolls = Array.from(document.querySelectorAll('*')).filter((e) => e.scrollHeight > e.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(e).overflowY)).map((e) => e.className);
      const se = document.scrollingElement;
      return { rows, vh: innerHeight, scrolls, doc: se.scrollHeight > se.clientHeight + 1 };
    });
    step('RW-7 four heroes fit with no scroll at ' + vp.width + 'x' + vp.height, fit.rows.length === 4 && fit.rows.every((b) => b <= fit.vh) && !fit.scrolls.length && !fit.doc, JSON.stringify(fit));
  }

  // RW-6
  step('RW-6 no console error', p.errors.length === 0, JSON.stringify(p.errors.slice(0, 3)));
  step('RW-6 nothing left the machine', p.offsite.length === 0, JSON.stringify(p.offsite.slice(0, 3)));
  await p.close();
} catch (e) {
  console.error('recruits-world: HARNESS ' + (e && e.stack || e));
  code = 2;
} finally {
  await world.close();
}
console.log(code ? 'recruits-world: HARNESS' : fails.length ? 'recruits-world: RED, ' + fails.length + ' step(s)' : 'recruits-world: one screen and one press put four heroes in the Mill Cellar, and the report leads to The Sewer');
process.exit(code || (fails.length ? 1 : 0));
