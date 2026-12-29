#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/boss-trials-world.mjs — BOSS TRIALS, PLAYED: the real play.html and engine on the replayed chain (tools/qa/local-world.mjs), one new account.
//
//   /opt/node24/bin/node tests/boss-trials-world.mjs [--shots DIR]     exit 0 green, 1 red, 2 harness. Needs Node 23.6+
//
//   BW-1  switched off, the Leaderboards window has no Boss Trials press; switched on, it has, and it opens the window on the week's boss
//   BW-2  Fight answers a score: five fights, first place on the board, two tries left, the title for any score
//   BW-3  Watch Fight plays it: the World draws, the line moves
//   BW-4  after a reload the best is still there and Watch Best plays it to the same score
//   BW-5  on a hunt, at 1366x768, the Fight press stands on the screen, a try works and the hunt goes on
//   BW-6  no console error, nothing left the machine
// The server's rules are mutation-proven in tests/boss-trials-server.mjs.
// mutant-anchors: none, a walk of the real game
// ════════════════════════════════════════════════════════════════════════
// site-ui: today (each page picks its interface by itself)
// ci-step: in-page-63 | Boss Trials, played - a try, its score and board, the fight to watch, on a hunt
// ci-run: node tests/boss-trials-world.mjs
import { resolve } from 'node:path';
import { openWorld } from '../tools/qa/local-world.mjs';

const args = process.argv.slice(2), shots = args.includes('--shots') ? resolve(args[args.indexOf('--shots') + 1]) : null;
const fails = [], t0 = Date.now();
const step = (name, ok, got) => { console.log((ok ? '  ok   ' : '  RED  ') + name + (ok ? '' : ' -- ' + String(got).slice(0, 500)) + '  (' + Math.round((Date.now() - t0) / 1000) + ' s)'); if (!ok) fails.push(name); };
const W = '[data-hs-win="trials"] ';

const world = await openWorld({ tickMs: false });
let code = 0;
try {
  const sql = async (q, a) => (await world.db.query(q, a)).rows;
  const p = await world.play({ account: 'trials', viewport: { width: 1440, height: 900 }, shots }), page = p.page;
  page.setDefaultTimeout(15000);
  const seen = (q) => page.waitForSelector(q).then(() => true, () => false);
  const text = (q) => page.evaluate((s) => document.querySelector(s)?.textContent || '', q);
  await p.createHero('Brannoc');
  await page.evaluate(() => window.HearthriseStorage.set('hr-ui-skin', 'iron'));
  /* a new account's Leaderboards open at Level 10 (src/data/quests.js); one done with every quest has every window */
  await sql("insert into public.account_quests (user_id, quest_id, slot, paid) select u.user_id, q.quest_id, 0, '{0,1,2,3}' from public.hr_quests q, (select distinct user_id from public.player_state) u");
  const board = async () => { await p.reload(); await page.waitForTimeout(1500); await page.keyboard.press('Escape'); await page.keyboard.press('z'); await seen('.so-lb-list .so-lb-b'); await page.waitForTimeout(800); };
  const toTrials = async () => { await page.click('[data-hs-act="lb-trials"]'); return seen(W + '.trl-pay .ik-row'); };
  /* A machine too slow for the try (GitHub's, with a hunt's settles on the same meter) is told busy: the fights it finished are kept, and a player presses Fight again.
     A try is answered when its five fights stand there: with no room left to film one it offers Watch Best, not Watch Fight, and another press would spend a second try */
  const fight = async () => {
    for (let press = 0; press < 5; press++) {
      const ready = await page.waitForSelector(W + '[data-hs-act="trl-fight"]:enabled').then(() => true, () => false);
      if (ready) await page.click(W + '[data-hs-act="trl-fight"]');
      if (await seen(W + '.trl-five .is-sum')) return true;
    }
    console.log('  the window says: ' + (await text(W + '.hs-win-body')).slice(0, 400));
    return false;
  };

  await board();
  step('BW-1 CONTROL: the Leaderboards stand open', await seen('.so-lb-list .so-lb-b'), await p.text());
  step('BW-1 switched off, no press', !(await page.$('[data-hs-act="lb-trials"]')), 'a press');
  await sql("update public.hr_feature_switches set scope = 'everyone' where switch_id = 'boss_trials'");
  await board();
  step('BW-1 the press opens the window', await toTrials(), await p.text());

  step('BW-2 a try is answered', await fight(), await text(W + '.trl-left'));
  const [best] = await sql("select score from public.hr_trial_best where board = 'damage'");
  const got = await page.evaluate((w) => ({ five: document.querySelectorAll(w + '.trl-five > div:not(.is-sum)').length, sum: document.querySelector(w + '.trl-five .is-sum b')?.textContent, top: document.querySelector(w + '.so-top3 [data-row="0"]')?.textContent, left: document.querySelector(w + '.trl-left-n b')?.textContent, title: document.querySelector(w + '.trl-last .ik-row')?.textContent }), W);
  const said = (Number(best && best.score) / 180).toFixed(1) + ' DPS';
  step('BW-2 the score, the place, the tries and the title', best && got.five === 5 && got.sum === said && got.top?.includes('Brannoc') && got.top.includes(said) && /^2 /.test(got.left || '') && !!got.title, JSON.stringify({ got, best }));
  await p.shot('trials');

  const film = async (press) => {
    let on = false;
    for (let i = 0; i < 4 && !on; i++) { await page.click(W + press); on = await seen('.dr-over .dr-play:not([disabled])'); }   // "busy" again
    await page.waitForTimeout(1500);
    const at = await page.evaluate(() => ({ at: Number(document.querySelector('.dr-over input')?.value), drawn: !!document.querySelector('.dr-over canvas') }));
    const end = await page.evaluate(() => { const i = document.querySelector('.dr-over input'); i.value = i.max; i.dispatchEvent(new Event('input', { bubbles: true })); return document.querySelector('.dr-over .dr-left').textContent; });
    await page.keyboard.press('Escape');
    return { ok: on && at.at > 500 && at.drawn, at, end };
  };
  const first = await film(':is([data-hs-act="trl-watch"], [data-hs-act="trl-best"])');
  step('BW-3 the fight plays', first.ok && / DPS$/.test(first.end), JSON.stringify(first));

  await board(); await toTrials();
  const again = await film('[data-hs-act="trl-best"]');
  step('BW-4 the best after a reload plays to the same score', again.ok && again.end === first.end, JSON.stringify({ first, again }));

  await page.evaluate(() => window.HearthriseStorage.set('hr-ui-skin', 'off'));
  await p.reload(); await p.enterHunt('mill_cellar');
  await page.evaluate(() => window.HearthriseStorage.set('hr-ui-skin', 'iron'));
  await page.setViewportSize({ width: 1366, height: 768 });
  const hunting = async () => (await sql("select coalesce(string_agg(id::text, ',' order by id), '') as ids from public.hunt_sessions where ended_at is null"))[0].ids, before = await hunting();   // every hero of the four
  await board(); await toTrials();
  const unasked = !(await page.$(W + '.trl-five')), tried = unasked && await fight();
  const press = await page.evaluate((w) => { const b = document.querySelector(w + '[data-hs-act="trl-fight"]').getBoundingClientRect(), f = document.querySelector(w + '.hs-win-body').getBoundingClientRect(); return { bottom: b.bottom, frame: f.bottom }; }, W);
  /* the Mill Cellar sends a new party home by itself after about two minutes ("outgrown"), which a slow machine reaches: any other end is the try's doing */
  const hunt = await hunting(), ends = (await sql("select distinct end_reason as why from public.hunt_sessions where ended_at is not null")).map((x) => x.why);
  step('BW-5 on a hunt the press is on the screen, a try works, the hunt goes on', tried && press.bottom <= press.frame && before && (hunt === before || ends.join() === 'outgrown'), JSON.stringify({ unasked, tried, press, before, hunt, ends }));
  await p.shot('trials-hunt');
  /* a slow machine answers "busy" and is asked again: the browser notes each such answer */
  const errors = p.errors.filter((e) => !/status of 503/.test(String(e)));
  step('BW-6 no console error, nothing left the machine', !errors.length && !p.offsite.length && !world.offsite.length, [...errors, ...p.offsite, ...world.offsite].slice(0, 5).join(' | '));
} catch (e) {
  step('the walk finished', false, e && e.stack || e);
  code = 2;
} finally {
  await world.close();
}
console.log('boss-trials-world: ' + (fails.length ? 'RED (' + fails.length + ')' : 'green') + ' in ' + Math.round((Date.now() - t0) / 1000) + ' s');
process.exit(fails.length ? code || 1 : 0);
