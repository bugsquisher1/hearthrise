#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/work-discovery-world.mjs — TOWN WORK, FOUND IN THE FIRST HOUR, PLAYED (lane/work-discovery; blind audit 2026-12-07: town work
//   worked but nobody found it, no card named it in 85 minutes and the Work icon was an unlabeled pick).
//
//   node tests/work-discovery-world.mjs [--shots DIR] [--viewport 1440x900]     exit 0 green, 1 red, 2 harness
//
// tools/qa/local-world.mjs: the real play.html and engine on the replayed chain. Only this process's in-memory database moves.
// A manual walk (tests/guards-unregistered.json); the card order is pinned in CI by tests/hunt-core/sewer.mjs.
//
//   WD-1  the row's Work button reads "Work", and the Town menu lists Work
//   WD-2  the Cellar, the recruits, the Sewer: four heroes hunt it (tests/next-step-world.mjs walks this part in detail)
//   WD-3  twenty minutes into the Sewer the card is Send one to cook
//   WD-4  Leave hunt: this hero is in town and the other three hunt on
//   WD-5  the card is Cook food; Work's Cook Shrimp Start runs a job on the server
//   WD-6  the job ends inside 20 minutes (Job done and Collect if the player is there first, else the server collects it)
//   WD-7  the card is Back to your party; Hunts -> The Sewer -> Enter puts the hero back in the Sewer
// mutant-anchors: none — a manual walk of the real game
// ════════════════════════════════════════════════════════════════════════
import { mkdirSync } from 'node:fs';
import { resolve as resolvePath } from 'node:path';
import { openWorld } from '../tools/qa/local-world.mjs';

const args = process.argv.slice(2);
const shots = args.includes('--shots') ? resolvePath(args[args.indexOf('--shots') + 1]) : null;
const vp = args.includes('--viewport') ? args[args.indexOf('--viewport') + 1].split('x').map(Number) : [1440, 900];
if (shots) mkdirSync(shots, { recursive: true });
const fails = [];
const step = (name, ok, got) => {
  console.log((ok ? '✓ ' : '✗ ') + name + (ok ? '' : ' :: ' + String(got === undefined ? '' : got).slice(0, 500)));
  if (!ok) fails.push(name);
};

const world = await openWorld({ tickMs: false, liveCalendar: true });
let code = 0, mins = 0;
try {
  const sql = async (s) => (await world.db.query(s)).rows;
  const p = await world.play({ account: 'workfinder', viewport: { width: vp[0], height: vp[1] }, shots });
  const page = p.page;
  /* the coach card on screen (launcher-coach.js coachHtml: .hs-pointer[data-tutorial]): "id: words" */
  const card = () => page.evaluate(() => [...document.querySelectorAll('.hs-pointer[data-tutorial]')].filter((e) => e.getClientRects().length)
    .map((e) => e.dataset.tutorial + ': ' + e.innerText.replace(/\s+/g, ' '))[0] || '');
  /* read every paced card up before `id` (open its tab, then Got it), as a player reading along does */
  const readUpTo = async (id) => {
    const passed = [];
    for (let i = 0, none = 0; i < 16; i++) {
      const up = await page.evaluate(() => [...document.querySelectorAll('.hs-pointer[data-tutorial]')].filter((e) => e.getClientRects().length).map((e) => e.dataset.tutorial)[0] || null);
      if (!up && ++none < 8) { await settle(1000); continue; }
      if (!up || up === id) return passed.concat(up || []).join(' > ');
      passed.push(up);
      const open = await page.$('.hs-pointer[data-tutorial="' + up + '"] [data-hs-act="coach-open"]');
      if (open) { await open.click().catch(() => {}); await settle(600); }
      /* the card's close (x) records the read; Got it would also quiet the card it raises for this visit (launcher-coach.js quietOn) */
      const got = (await page.$('.hs-pointer[data-tutorial="' + up + '"] [data-hs-act="coach-close"]')) || (await page.$('.hs-pointer[data-tutorial="' + up + '"] [data-hs-act="coach-got"]'));
      if (!got) return passed.join(' > ');
      await got.click().catch(() => {});
      await settle(1500);
    }
    return passed.join(' > ');
  };
  const at = (what) => console.log('  minute ' + mins + ': ' + what);
  const settle = (ms = 2500) => page.waitForTimeout(ms);
  const waitCard = async (re, tries = 12) => { let c = ''; for (let i = 0; i < tries; i++) { c = await card(); if (re.test(c)) return c; await settle(1000); } return c; };

  await p.createHero('Finder', 0, 'club', { hunt: true });
  await settle(3000);
  for (let i = 0; i < 14; i++) { await world.skip(5); mins += 5; if ((await sql(`select ended_at from public.hunt_sessions order by entered_at desc limit 1`))[0].ended_at) break; }
  await page.waitForSelector('.hsum-card', { timeout: 60000 });
  at('the Cellar ended');
  await settle();
  await page.click('[data-hs-win="hunt-summary"] button.is-primary');
  await settle();
  await page.click('[data-hs-act="recruit-go"]');
  await settle(5000);
  for (const b of await page.$$('.hs-win-close, [data-hs-close]')) await b.click().catch(() => {});
  await settle();
  await page.click('[data-hs-open="hunts"]');
  await settle();
  for (let i = 0; i < 2; i++) { const e = await page.$('[data-hs-win="hunts"] [data-hs-act="enter"]:not([disabled])'); if (!e) break; await e.click(); await settle(4000); }
  const four = await sql(`select count(*)::int as n from public.hunt_sessions where ended_at is null and hunt_id = 'millrace_sewer'`);
  step('WD-2 four heroes hunt the Sewer', four[0].n === 4, JSON.stringify(four));
  at('the party entered the Sewer');

  /* the Sewer's lessons are read with Got it as they come (each card is paced), until the hunt is 20 minutes old */
  for (let i = 0; i < 4; i++) { await world.skip(5); mins += 5; await settle(2000); await readUpTo('sewer_work'); }
  await settle(2000);
  await readUpTo('sewer_work');
  const c3 = await waitCard(/^sewer_work/, 20);
  const ringed = await page.evaluate(() => document.querySelector('[data-coach-ring]')?.getAttribute('data-hs-act') || null);
  await p.shot('send-one-to-cook');
  step('WD-3 twenty minutes in the card is Send one to cook, ringing The rest hunt on', /Send one to cook/.test(c3) && ringed === 'rule-hunt-on', JSON.stringify({ c3, ringed }));
  at('Send one to cook');

  /* WD-1 here: the Path shows Work from Level 6 (src/data/the-path.js rest_plan), which the party reaches in the Sewer */
  const named = await page.evaluate(() => document.querySelector('.hs-launchers > [data-hs-open="skills-trade"]')?.innerText.trim() || '');
  if (shots) await page.locator('.hs-launchers').screenshot({ path: resolvePath(shots, 'icon-row.png') });
  await page.click('[data-hs-group="town"]');
  await settle(800);
  const inTown = await page.evaluate(() => [...document.querySelectorAll('.hs-launch-menu [data-hs-too="skills-trade"]')].map((b) => b.innerText.trim()));
  await p.shot('town-menu-work');
  await page.click('.hs-launch-menu [data-hs-too="skills-trade"]').catch(() => {});
  await settle(1500);
  const opened = await page.evaluate(() => !!document.querySelector('[data-hs-win="skills-trade"]')?.getClientRects().length);
  for (const b of await page.$$('[data-hs-win="skills-trade"] .hs-win-close, [data-hs-win="skills-trade"] [data-hs-close]')) await b.click().catch(() => {});
  await settle(800);
  step('WD-1 the Work button reads Work, and the Town menu lists Work and opens it', named === 'Work' && inTown.some((x) => /^Work/.test(x)) && opened, JSON.stringify({ named, inTown, opened }));

  await page.click('[data-hs-act="rule-hunt-on"]');
  await settle(3000);
  /* a line pressed in a hunt plays from the party's next settles on (1130-lever-sweep.sql C-2): a player reads the card meanwhile */
  await settle(40000);
  const ringLeave = await page.evaluate(() => document.querySelector('[data-coach-ring]')?.getAttribute('data-hs-act') || null);
  console.log('  after The rest hunt on the ring is on ' + ringLeave + ', the line ' + JSON.stringify(await sql('select slot, party_leave_together from public.player_state order by slot')));
  for (let ask = 0; ask < 2; ask++) await page.click('[data-hs-widget="hunt-topbar"] [data-hs-act="leave"]');
  /* a leave lands at the server's settle, about 34 s on (CLAUDE.md section 6) */
  await settle(38000);
  for (let i = 0; i < 3; i++) { await world.skip(1); await settle(2000); }
  const out = await sql(`select slot, (ended_at is null) as open from public.hunt_sessions where entered_at = (select max(entered_at) from public.hunt_sessions s2 where s2.slot = hunt_sessions.slot) order by slot`);
  step('WD-4 this hero is in town and the other three hunt on', out.length === 4 && out[0].open === false && out.slice(1).every((r) => r.open), JSON.stringify(out));
  for (const b of await page.$$('.hs-win-close, [data-hs-close]')) await b.click().catch(() => {});
  await settle();

  /* home while the party hunts on, the first card is Cook food (nothing read to reach it) */
  const c5 = await waitCard(/^cook_party/, 15);
  await p.shot('cook-food');
  await page.click('.hs-launchers > [data-hs-open="skills-trade"]');
  await settle(4000);
  await p.shot('work-window');
  const go = await page.$('.hw-work-row[data-id="meal_b0"] [data-hs-act="work-go"]:not([disabled])');
  if (go) { await go.click(); await settle(4000); }
  const jobs = await sql(`select count(*)::int as n from public.trade_jobs where slot = 0`).catch(() => [{ n: -1 }]);
  step('WD-5 the card is Cook food and Cook Shrimp runs a job', /Cook food/.test(c5) && !!go && jobs[0].n >= 1, JSON.stringify({ c5, go: !!go, jobs }));
  await p.shot('cooking');
  at('Cook Shrimp started');

  /* the job runs on the server's clock; at its end it is Job done (Collect) until the server's minute collects it itself (1073-k1-job-slice.sql) */
  let due = '', settled = null;
  for (let i = 0; i < 10 && !settled; i++) {
    await world.wait(2); mins += 2; await p.reload(); await settle(4000);
    due = await card();
    if (/^job_due/.test(due)) { await p.shot('job-done'); await page.click('.hs-launchers > [data-hs-open="skills-trade"]').catch(() => {}); await settle(3000);
      await page.click('[data-hs-act="tjob-collect"]:not([disabled])').catch(() => {}); await settle(4000); }
    settled = (await sql(`select settled_at from public.trade_jobs where slot = 0 and settled_at is not null`))[0] || null;
  }
  at('the job is done (' + (due.split(':')[0] || 'no card') + ')');
  step('WD-6 the job is done inside 20 minutes', !!settled && mins - 35 <= 20, JSON.stringify({ due, settled, mins }));

  for (const b of await page.$$('.hs-win-close, [data-hs-close]')) await b.click().catch(() => {});
  await settle();
  await readUpTo('back_to_party');
  const c7 = await waitCard(/^back_to_party/);
  await p.shot('back-to-party');
  await page.click('[data-hs-open="hunts"]');
  await settle();
  const enter = await page.$('[data-hs-win="hunts"] [data-hs-act="enter"]:not([disabled])');
  if (enter) { await enter.click(); await settle(4000); }
  const back = await sql(`select count(*)::int as n from public.hunt_sessions where ended_at is null and hunt_id = 'millrace_sewer' and slot = 0`);
  step('WD-7 the card is Back to your party and Enter puts the hero back in the Sewer', /Back to your party/.test(c7) && back[0].n === 1, JSON.stringify({ c7, back }));
  await p.shot('rejoined');
  at('back in the Sewer');
  step('no console errors, nothing left the machine', !p.errors.length && !p.offsite.length, JSON.stringify([p.errors.slice(0, 3), p.offsite.slice(0, 3)]));
  code = fails.length ? 1 : 0;
} catch (e) {
  console.log('HARNESS ' + (e && e.stack ? e.stack : e));
  code = 2;
}
await world.close();
console.log(code === 0 ? 'work-discovery-world: green' : code === 1 ? 'work-discovery-world: ' + fails.length + ' RED' : 'work-discovery-world: harness');
process.exit(code);
