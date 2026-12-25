#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/next-step-world.mjs — ONE NEXT STEP, PLAYED: A FRESH ACCOUNT FROM SIGN-IN TO A PARTY HUNTING THE SEWER (02-architecture 8b.6 lane 1).
//
//   node tests/next-step-world.mjs [--shots DIR] [--viewport 1280x720]     exit 0 green, 1 red, 2 harness
//
// tools/qa/local-world.mjs: the real play.html and engine on the replayed chain. Only this process's in-memory database moves.
// A manual walk (tests/guards-unregistered.json); the card order is pinned in CI by tests/hunt-core/sewer.mjs first-hour-roads.
//
//   NS-1  town at minute 0: a card is on screen and names Tamsin's tally
//   NS-2  the first hunt: a card is on screen under the hunt bar
//   NS-3  the Cellar ends at Level 5: the end card's one gold press is Recruit your party and its words name the Sewer
//   NS-4  Recruit N heroes: the same press seats every recruit in the first hero's party (the server's seats)
//   NS-5  back in town: the end card leads to the Sewer, and once it is closed the coach card is Enter The Sewer as a Party, before Sell junk
//   NS-6  Hunts: Recommended names the Sewer and the Sewer is the picked line (card, list and end card name one ground)
//   NS-7  Enter: four heroes hunt the Sewer on the server, four presses from the end card
//   NS-8  the browser closed: the four hunts keep running on the server
// mutant-anchors: none — a manual walk of the real game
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
let code = 0;
try {
  const sql = async (s) => (await world.db.query(s)).rows;
  const p = await world.play({ account: 'nextstep', viewport: { width: vp[0], height: vp[1] }, shots });
  const page = p.page;
  /* the coach card on screen (launcher-coach.js), its words */
  const card = () => page.evaluate(() => [...document.querySelectorAll('.hs-coach, .hs-pointer, [class*=coach]')].filter((e) => e.offsetParent).map((e) => e.innerText.replace(/\s+/g, ' '))[0] || '');
  let presses = 0;
  const press = async (sel) => { await page.click(sel); presses++; await page.waitForTimeout(2500); };

  await p.createHero('Stepper');
  await page.waitForTimeout(1500);
  const c1 = await card();
  step('NS-1 town at minute 0: a card names Tamsin\'s tally', /Tamsin/.test(c1), c1);
  await p.shot('town');

  await p.enterHunt('mill_cellar');
  await page.waitForTimeout(3000);
  const c2 = await card();
  step('NS-2 the first hunt: a card is on screen', c2.length > 0, c2);

  for (let i = 0; i < 14; i++) { await world.skip(5); if ((await sql(`select ended_at from public.hunt_sessions order by entered_at desc limit 1`))[0].ended_at) break; }
  await page.waitForSelector('.hsum-card', { timeout: 60000 });
  await page.waitForTimeout(2000);
  const sum = await page.evaluate(() => document.querySelector('.hsum-card').innerText.replace(/\s+/g, ' '));
  const lead = await page.evaluate(() => [...document.querySelectorAll('[data-hs-win="hunt-summary"] button.is-primary')].filter((b) => b.offsetParent).map((b) => b.textContent));
  step('NS-3 the end card: Recruit your party, and the Sewer named', JSON.stringify(lead) === '["Recruit Party"]' && /Sewer/.test(sum), JSON.stringify(lead) + ' ' + sum.slice(0, 300));
  await p.shot('end-card');

  presses = 0;
  await press('[data-hs-win="hunt-summary"] button.is-primary');
  await press('[data-hs-act="recruit-go"]');
  await page.waitForTimeout(5000);
  const seated = (await sql(`select count(*)::int as n from public.hunt_party_members`))[0].n;
  const msg = await page.evaluate(() => document.querySelector('.hw-recruits-msg')?.textContent || '');
  step('NS-4 one recruit press seats all four in one party', seated === 4 && /joined the party/.test(msg), seated + ' ' + msg);
  await p.shot('recruited');

  /* the Heroes window closed, the end card stands over the town again and leads on itself; closed too, the coach card names the first Talent Point and the Rat King task, then the same step */
  const leads = () => page.evaluate(() => [...document.querySelectorAll('[data-hs-win="hunt-summary"] button.is-primary')].filter((b) => b.offsetParent).map((b) => b.textContent).join());
  for (const b of await page.$$('.hs-win-close, [data-hs-close]')) await b.click().catch(() => {});
  await page.waitForTimeout(2000);
  const onward = await leads();
  for (let i = 0; i < 4 && await leads(); i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(600); }
  await page.waitForTimeout(1500);
  const cards = [await card()];
  while (cards.length < 3 && /Talent Point|Rat King/.test(cards.at(-1))) { await page.click('button:has-text("Got It")'); await page.waitForTimeout(2000); cards.push(await card()); }
  step('NS-5 back in town the next step is the Sewer as a party, on the end card and on the coach card', onward === 'Go to The Sewer' && /Enter The Sewer as a Party/.test(cards.at(-1)), onward + ' :: ' + cards.join(' >> '));
  await p.shot('town-party');

  await press('[data-hs-open="hunts"]');
  const rec = await page.evaluate(() => (document.querySelector('[data-hs-win="hunts"]')?.innerText || '').replace(/\s+/g, ' '));
  const picked = await page.evaluate(() => document.querySelector('.hw-hunt.is-picked')?.dataset.hunt || '');
  step('NS-6 Hunts recommends the Sewer and opens on it', /The Sewer Levels [^A-Z]*In Range Recommended/.test(rec) && picked === 'millrace_sewer', picked + ' ' + rec.slice(0, 600));

  for (let i = 0; i < 2; i++) {
    const enter = await page.$('[data-hs-win="hunts"] [data-hs-act="enter"]:not([disabled])');
    if (!enter) break;
    await enter.click(); presses++; await page.waitForTimeout(4000);
  }
  const open = await sql(`select slot, hunt_id from public.hunt_sessions where ended_at is null order by slot`);
  step('NS-7 four heroes hunt the Sewer, four presses from the end card', open.length === 4 && open.every((r) => r.hunt_id === 'millrace_sewer') && presses <= 4,
    presses + ' presses ' + JSON.stringify(open));
  await p.shot('hunting');

  await page.close();
  await world.wait(15, { away: true });
  const still = await sql(`select count(*)::int as n from public.hunt_sessions where ended_at is null and hunt_id = 'millrace_sewer'`);
  step('NS-8 the browser closed: the four hunts run on', still[0].n === 4, JSON.stringify(still));
  step('no console errors, nothing left the machine', !p.errors.length && !p.offsite.length, JSON.stringify([p.errors.slice(0, 3), p.offsite.slice(0, 3)]));
  code = fails.length ? 1 : 0;
} catch (e) {
  console.log('HARNESS ' + (e && e.stack ? e.stack : e));
  code = 2;
}
await world.close();
console.log(code === 0 ? 'next-step-world: green' : code === 1 ? 'next-step-world: ' + fails.length + ' RED' : 'next-step-world: harness');
process.exit(code);
