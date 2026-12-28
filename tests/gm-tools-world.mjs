#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/gm-tools-world.mjs — THE GAME MASTER WINDOW, PLAYED: A REAL PAGE, THE REAL ENGINE, A REAL PLAYER BESIDE HIM (tools/qa/local-world.mjs).
//
//   node tests/gm-tools-world.mjs [--shots DIR]     exit 0 green, 1 red, 2 harness
//   A manual guard, like tests/char-wipe-world.mjs (a machine's first run replays the whole chain). The forged calls are tests/gm-tools.mjs.
//
//   GW-1  a brand-new account made GM (the tool's migration) gets the icon and the window; a player gets neither, and its page holds no window code
//   GW-2  Who's playing names the player on its job; Look reads the hero
//   GW-3  Stop asks once more with the hero's name; the job stops, what it earned is in the player's bag, and the player's own page says idle
//   GW-4  Say: the player's chat reads "Game Master: ..."
//   GW-5  Mute: the player's chat box says why, in words; Unmute lifts it
//   GW-6  Grants: gold and a Level land on the GM's own hero and show on its page
//   GW-7  In town the player's page draws the GM's body with the gold plate
//   GW-8  Ban: the player's page lands on a plain notice, not the closed one; Unban lets it back in on reload
//   GW-9  The same window at 922x423 opens as a sheet and every part of it can be reached
//   GW-10 no console errors beyond the refusals this walk asks for; nothing left the machine
// ════════════════════════════════════════════════════════════════════════
import { newCode, throughLock } from './_gm-window.mjs';
import { join, resolve as resolvePath } from 'node:path';
import { mkdirSync } from 'node:fs';
import { openWorld } from '../tools/qa/local-world.mjs';
import { gmSql } from '../tools/gm-allow.mjs';
import { pressBar, menuLines, groupOf } from './_bar.mjs';
import { REFUSAL_WORDS } from '../src/data/refusal-words.js';

const args = process.argv.slice(2);
const shots = args.includes('--shots') ? resolvePath(args[args.indexOf('--shots') + 1]) : null;
let reds = 0;
const step = (name, ok, detail) => { console.log((ok ? '  ✓ ' : '  ✗ ') + name + (ok || !detail ? '' : ' — ' + detail)); if (!ok) reds++; };
let n = 0;
const shot = async (page, name) => {
  if (!shots) return;
  mkdirSync(shots, { recursive: true });
  await page.screenshot({ path: join(shots, String(++n).padStart(2, '0') + '-' + name + '.png') });
};
const WIN = '[data-hs-win="game-master"]';
const saidIs = (page, re) => page.waitForFunction(([w, src]) => new RegExp(src).test((document.querySelector(w + ' .gm-said') || {}).textContent || ''), [WIN, re.source], { timeout: 30000 })
  .catch(async (e) => { throw new Error('the window said ' + JSON.stringify(await page.$eval(WIN + ' .gm-said', (n) => n.textContent).catch(() => null)) + ', not ' + re, { cause: e }); });

async function main() {
  const world = await openWorld({ tickMs: false });
  const { db } = world;
  const sql = async (q, params) => (await db.query(q, params)).rows[0];
  try {
    /* GW-1: the player first, then a new account made GM by the migration the tool writes, before it has a hero. */
    const WINDOW_CODE = /game-master-body|gm-intents/;
    const asked = { player: [], gm: [] };
    const p = await world.play({ account: 'marlow', viewport: { width: 1366, height: 768 } });
    p.page.on('request', (r) => { if (WINDOW_CODE.test(r.url())) asked.player.push(r.url()); });
    await p.createHero('Marlow');
    const gm = await world.play({ account: 'warden', viewport: { width: 1440, height: 900 } });
    gm.page.on('request', (r) => { if (WINDOW_CODE.test(r.url())) asked.gm.push(r.url()); });
    const gmId = (await sql(`select id from auth.users where email like 'warden@%'`)).id;
    const pId = (await sql(`select id from auth.users where email like 'marlow@%'`)).id;
    await db.exec(gmSql(gmId, 'Game Master (played)', 'world.sql'));
    /* GW-7's evidence: what the player's own town read says about the GM's body, and a picture of both at the Hearth. */
    let stamped = null;
    p.page.on('response', async (r) => {
      if (!/rpc\/hr_town_view/.test(r.url())) return;
      const b = await r.json().catch(() => null);
      const w = b && Array.isArray(b.walkers) ? b.walkers.find((x) => x.name === 'Warden') : null;
      if (w) stamped = { gm: w.gm === true, name: w.name };
    });
    await gm.createHero('Warden');
    await p.page.waitForFunction(() => true);
    for (let i = 0; i < 40 && !stamped; i++) await p.page.waitForTimeout(500);
    await p.page.waitForTimeout(1500);
    await shot(p.page, 'player-sees-gm-in-town');
    /* the GM's tools sit in the bar's Menu group (tests/_bar.mjs): its line shows once the server says GM */
    await gm.page.waitForSelector('.hs-launchers [data-hs-group="' + groupOf('game-master') + '"]', { timeout: 30000 });
    for (let i = 0; i < 30 && !(await menuLines(gm.page, groupOf('game-master'))).includes('game-master'); i++) await gm.page.waitForTimeout(1000);
    await pressBar(gm.page, 'game-master');
    await throughLock(world, { page: gm.page, id: gmId });
    await shot(gm.page, 'gm-window');
    const noIcon = !(await menuLines(p.page, groupOf('game-master'))).includes('game-master') && !(await p.page.$('[data-hs-open="game-master"]'));
    const preloaded = WINDOW_CODE.test(await p.page.evaluate(() => [...document.querySelectorAll('link[rel=modulepreload]')].map((l) => l.href).join(' ')));
    step('GW-1 the GM has the icon and the window; a player has neither, and its page asked for none of the window', noIcon && !preloaded && !asked.player.length && asked.gm.length >= 2, JSON.stringify({ noIcon, preloaded, asked }));

    /* GW-2: the player on a real job. */
    /* Work opens at Level 5 (key-locked.js) and this hero is new; the Jobs board (work-jobs.js): the category, the line, its card's Start */
    const JOBS = '[data-hs-win="skills-trade"]', ROW = 'fish_b0';
    await p.showEveryWindow();
    await p.page.keyboard.press('g');
    await p.page.click(JOBS + ' .hw-jobs-cat[data-jobs~="' + ROW + '"]');
    await p.page.click(JOBS + ' .hw-jobs-line[data-id="' + ROW + '"] .hw-jpick');
    await p.page.click(JOBS + ' .hw-job[data-id="' + ROW + '"] [data-hs-act="work-go"]:not([disabled])');
    await p.page.waitForSelector(JOBS + ' .hw-jobs-now.is-on');   // the board stays open: GW-3 reads it again after the stop
    await gm.page.click(WIN + ' [data-hs-act="gm-online"]');
    await gm.page.waitForSelector(WIN + ' .gm-pick');
    const listed = await gm.page.evaluate((w) => [...document.querySelectorAll(w + ' .gm-pick')].map((b) => b.textContent), WIN);
    await gm.page.fill(WIN + ' .gm-find', 'Marlow');
    await gm.page.click(WIN + ' [data-hs-act="gm-look"]');
    await gm.page.waitForFunction((w) => /Marlow/.test((document.querySelector(w + ' .gp-one') || {}).textContent || ''), WIN);
    await shot(gm.page, 'gm-hero');
    const facts = await gm.page.evaluate((w) => document.querySelector(w + ' .gp-one').textContent, WIN);
    step('GW-2 Who\'s playing names the player on its job; Look reads the hero', listed.some((t) => /Marlow/.test(t) && /Gathering|Crafting/.test(t)) && /Level 1/.test(facts) && /Gathering|Crafting/.test(facts), JSON.stringify({ listed, facts }));

    /* GW-3: time passes on the job, then the stop. */
    await world.wait(20);
    const bagBefore = (await sql(`select (select coalesce(sum(qty), 0) from public.player_inventory where user_id = $1 and slot = 0) + (select coalesce(sum(qty), 0) from public.account_bank where user_id = $1) as q`, [pId])).q;
    await gm.page.fill(WIN + ' .gm-why', 'a QA check is blocked');
    await gm.page.click(WIN + ' [data-hs-act="gm-stop"]');
    await gm.page.waitForSelector(WIN + ' .gm-confirm:not([hidden])');
    const asks = await gm.page.evaluate((w) => document.querySelector(w + ' [data-hs-act="gm-yes"]').textContent, WIN), named = await gm.page.textContent(WIN + ' .gm-ask');
    await shot(gm.page, 'gm-confirm-stop');
    await gm.page.click(WIN + ' [data-hs-act="gm-yes"]');
    /* the answer, whatever it is: a refusal is this rule's red, not a wait that runs out */
    const said = await saidIs(gm.page, /job was ended/).then(() => 'stopped', () => gm.page.$eval(WIN + ' .gm-said', (e) => e.textContent));
    const bagAfter = (await sql(`select (select coalesce(sum(qty), 0) from public.player_inventory where user_id = $1 and slot = 0) + (select coalesce(sum(qty), 0) from public.account_bank where user_id = $1) as q`, [pId])).q;
    const open = (await sql(`select count(*)::int n from public.trade_jobs where user_id = $1 and settled_at is null`, [pId])).n;
    const playerIdle = await p.page.waitForFunction((w) => document.querySelector(w) && !document.querySelector(w + ' .hw-jobs-now.is-on'), JOBS, { timeout: 30000 }).then(() => true, () => false);
    const logged = await sql(`select count(*)::int n from public.hr_gm_log where actor = $1 and verb = 'stop' and target_user = $2 and reason = 'a QA check is blocked' and outcome = 'ok'`, [gmId, pId]);
    step('GW-3 Send to Town names the hero before it runs; the job stops, what it earned is the player\'s, the player\'s page agrees, the log has it',
      asks === 'Send to Town' && /Marlow/.test(named) && said === 'stopped' && open === 0 && Number(bagAfter) > Number(bagBefore) && playerIdle && logged.n === 1, JSON.stringify({ asks, named, said, open, bagBefore, bagAfter, playerIdle, logged }));

    /* a job the stop left running keeps the player out of a hunt: the player ends it, so the rules below still read */
    if (!playerIdle) {
      await p.page.click(JOBS + ' .hw-jobs-now [data-hs-act="tjob-stop"]');
      await p.page.waitForFunction((w) => !document.querySelector(w + ' .hw-jobs-now.is-on'), JOBS, { timeout: 30000 });
    }
    await p.page.keyboard.press('g');

    /* GW-3b: a hunt stops by the player's own leave, with the hunt viewed and with the browser closed (CLAUDE.md §4 both paths). */
    const ended = (u) => sql(`select end_reason, ended_at is not null done from public.hunt_sessions where user_id = $1 and slot = 0 order by entered_at desc limit 1`, [u]);
    const stopByWindow = async (name) => {
      await gm.page.fill(WIN + ' .gm-find', name);
      await gm.page.click(WIN + ' [data-hs-act="gm-look"]');
      await gm.page.waitForFunction(([w, nm]) => new RegExp('^' + nm + '[^]*Hunting Ground[^]*(Cellar|Sewer|Thicket)').test((document.querySelector(w + ' .gp-one') || {}).textContent || ''), [WIN, name]);
      await gm.page.fill(WIN + ' .gm-why', 'a hunt to stop');
      await gm.page.click(WIN + ' [data-hs-act="gm-stop"]');
      await gm.page.waitForSelector(WIN + ' .gm-confirm:not([hidden])');
      await gm.page.click(WIN + ' [data-hs-act="gm-yes"]');
      await saidIs(gm.page, /leaving the hunt/);
    };
    await p.firstHunt();   // the four's Mill Cellar ends itself in about two minutes: the hunt to stop is their next
    await p.enterHunt('millrace_sewer');
    await world.skip(2);
    await stopByWindow('Marlow');
    await world.skip(2);
    const viewed = await ended(pId);
    const back = await p.page.waitForFunction(() => !document.querySelector('[data-hs-act="leave"]'), null, { timeout: 60000 }).then(() => true, () => false);
    const closed = await world.play({ account: 'sorrel', viewport: { width: 1280, height: 720 } });
    await closed.createHero('Sorrel');
    const closedId = (await sql(`select id from auth.users where email like 'sorrel@%'`)).id;
    await closed.firstHunt();
    await closed.enterHunt('millrace_sewer');
    await world.skip(2);
    await closed.close();
    await stopByWindow('Sorrel');
    await world.skip(2);
    const away = await ended(closedId);
    const idle = await sql(`select public.hr_playing($1::uuid, 0) p`, [closedId]);
    step('GW-3b a hunt the GM stops ends "left", with the hunt viewed and with the browser closed, and the seat is free', viewed.done && viewed.end_reason === 'left' && back && away.done && away.end_reason === 'left' && idle.p === false, JSON.stringify({ viewed, back, away, idle }));
    await p.page.click('.hsum-card [data-hs-act], [data-hs-win="hunt-summary"] [data-hs-close]').catch(() => {});

    /* GW-4 */
    await pressBar(p.page, 'chat');
    await p.page.waitForSelector('[data-hs-win="chat"]');
    const tab = (id) => gm.page.click(WIN + ' [data-hs-act="tab"][data-tab="' + id + '"]');
    await tab('announce');
    await gm.page.fill(WIN + ' .gn-line', 'The world restarts in ten minutes.');
    await gm.page.click(WIN + ' [data-hs-act="gn-say"]');
    await newCode(world, { page: gm.page, id: gmId });
    await gm.page.waitForFunction((w) => /Sent to chat/.test(document.querySelector(w).textContent), WIN, { timeout: 30000 });
    await tab('players');
    await p.page.click('[data-hs-win="chat"] [data-tab="system"]').catch(() => {});
    const heard = await p.page.waitForFunction(() => /Game Master: The world restarts in ten minutes\./.test(document.querySelector('[data-hs-win="chat"]').innerText), null, { timeout: 45000 }).then(() => true, () => false);
    await shot(p.page, 'player-hears-gm');
    step('GW-4 the player\'s chat reads the line as the Game Master\'s', heard);

    /* GW-5 */
    await gm.page.fill(WIN + ' .gm-find', 'Marlow');
    await gm.page.click(WIN + ' [data-hs-act="gm-look"]');
    await gm.page.waitForFunction((w) => /^Marlow/.test((document.querySelector(w + ' .gp-one') || {}).textContent || ''), WIN);
    await gm.page.fill(WIN + ' .gm-why', 'spam in global');
    await gm.page.click(WIN + ' [data-hs-act="gm-mute"]');
    await gm.page.click(WIN + ' [data-hs-act="gm-yes"]');
    await saidIs(gm.page, /muted/);
    await p.page.click('[data-hs-win="chat"] [data-tab="global"]');
    await p.page.fill('[data-hs-win="chat"] .hc-field', 'anyone there');
    await p.page.press('[data-hs-win="chat"] .hc-field', 'Enter');
    /* the words are the refusal row's (src/data/refusal-words.js muted), never a phrase typed here: a reworded row turned this red for no reason */
    const MUTED = REFUSAL_WORDS.muted;
    const mutedWords = await p.page.waitForFunction((w) => { const t = document.querySelector('[data-hs-win="chat"]').innerText; return t.includes(w) ? t : null; }, MUTED, { timeout: 20000 }).then((h) => h.jsonValue(), () => '');
    await shot(p.page, 'player-muted');
    await gm.page.fill(WIN + ' .gm-why', 'served');
    await gm.page.waitForFunction((w) => !document.querySelector(w + ' [data-hs-act="gm-unmute"]').disabled, WIN);
    await gm.page.click(WIN + ' [data-hs-act="gm-unmute"]');
    await saidIs(gm.page, /can chat again/);
    step('GW-5 a muted player\'s chat says why, in words; Unmute lifts it', mutedWords.includes(MUTED) && !(await sql(`select public.hr_chat_muted_until($1) u`, [pId])).u, mutedWords.slice(0, 200));

    /* GW-6: the tools for a test hero stand on the Game Master's own account alone */
    const ownOnly = !(await gm.page.isVisible(WIN + ' .gp-own'));
    await gm.page.fill(WIN + ' .gm-find', 'Warden');
    await gm.page.click(WIN + ' [data-hs-act="gm-look"]');
    await gm.page.waitForSelector(WIN + ' .gp-own', { state: 'visible' });
    await gm.page.fill(WIN + ' .gm-grant-why', 'testing a price');
    await gm.page.fill(WIN + ' .gm-gold', '75000');
    await gm.page.click(WIN + ' [data-hs-act="gm-give-gold"]');
    await saidIs(gm.page, /Gold given/);
    await gm.page.fill(WIN + ' .gm-level', '30');
    await gm.page.click(WIN + ' [data-hs-act="gm-give-level"]');
    await saidIs(gm.page, /Level raised/);
    await shot(gm.page, 'gm-granted');
    const mine = await sql(`select public.hr_level_of($1, 0) lv, (select gold::bigint from public.account_wallet where user_id = $1) g`, [gmId]);
    const shows = await gm.page.waitForFunction(() => /Lv\.?\s*30/.test(document.body.innerText), null, { timeout: 15000 }).then(() => true, () => false);
    const realGold = await sql(`select gold::bigint g from public.account_wallet where user_id = $1`, [pId]);
    step('GW-6 gold and a Level land on the GM\'s own hero and show on its page; the player\'s purse is untouched', ownOnly && mine.lv === 30 && Number(mine.g) >= 75000 && shows && Number(realGold.g) < 75000, JSON.stringify({ ownOnly, mine, shows, realGold }));

    /* GW-7: both in town. The plate is a canvas mark, read from the cast the world draws. */
    await gm.page.click(WIN + ' [data-hs-close]').catch(() => {});
    const look = await sql(`select look from public.town_bodies where user_id = $1 and slot = 0`, [gmId]);
    step('GW-7 the server stamps the GM\'s body, and the player\'s own town read carries the stamp (the plate: world-town-home T, and the picture)', look && look.look && look.look.gm === true && stamped && stamped.gm === true, JSON.stringify({ look, stamped }));

    /* GW-8 */
    await pressBar(gm.page, 'game-master').catch(() => {});
    await gm.page.waitForSelector(WIN + ' .gp-home', { state: 'visible' });
    await gm.page.fill(WIN + ' .gm-find', 'Marlow');
    await gm.page.click(WIN + ' [data-hs-act="gm-look"]');
    await gm.page.waitForFunction((w) => /^Marlow/.test((document.querySelector(w + ' .gp-one') || {}).textContent || ''), WIN);
    await gm.page.fill(WIN + ' .gm-why', 'rmt spam');
    await gm.page.waitForFunction((w) => !document.querySelector(w + ' [data-hs-act="gm-ban"]').disabled, WIN);
    await gm.page.click(WIN + ' [data-hs-act="gm-ban"]');
    await gm.page.waitForSelector(WIN + ' .gm-confirm:not([hidden])');
    await shot(gm.page, 'gm-confirm-ban');
    await gm.page.click(WIN + ' [data-hs-act="gm-yes"]');
    await newCode(world, { page: gm.page, id: gmId });
    await saidIs(gm.page, /banned/);
    await p.reload().catch(() => {});
    const noticed = await p.page.waitForSelector('[data-banned-notice]', { timeout: 30000 }).then(() => true, () => false);
    await shot(p.page, 'player-banned');
    const words = await p.page.evaluate(() => (document.querySelector('[data-banned-notice]') || {}).innerText || '');
    await gm.page.fill(WIN + ' .gm-why', 'appeal heard');
    await gm.page.waitForFunction((w) => !document.querySelector(w + ' [data-hs-act="gm-unban"]').disabled, WIN);
    await gm.page.click(WIN + ' [data-hs-act="gm-unban"]');
    await newCode(world, { page: gm.page, id: gmId });
    await saidIs(gm.page, /can play again/);
    await p.page.reload({ waitUntil: 'load' });
    const again = await p.page.waitForSelector('.char-row, .hs-launchers', { timeout: 30000 }).then(() => true, () => false);
    step('GW-8 a banned player reads a plain notice; Unban lets it back in', noticed && /banned/.test(words) && !/hr_banned/.test(words) && again, JSON.stringify({ noticed, words: words.slice(0, 120), again }));

    /* GW-9: the phone's sheet. */
    const ph = await world.play({ account: 'warden', viewport: { width: 922, height: 423 }, touch: true });
    await ph.page.waitForSelector('.char-row, .hs-launchers');
    if (await ph.page.$('[data-app="play"][data-slot="0"]')) { await ph.page.click('[data-app="play"][data-slot="0"]'); await ph.page.waitForSelector('.hs-launchers'); }
    /* A phone reaches it as a desktop does: the bar's Menu group, a sheet, then its line (tests/_bar.mjs). */
    let opened = false;
    for (let i = 0; i < 15 && !opened; i++) opened = (await menuLines(ph.page, groupOf('game-master'), { tap: true }).catch(() => [])).includes('game-master') || (await ph.page.waitForTimeout(1000), false);
    if (opened) opened = await pressBar(ph.page, 'game-master', { tap: true }).then(() => true, () => false);
    await throughLock(world, { page: ph.page, id: gmId }).catch(() => { opened = false; });
    await ph.page.waitForTimeout(600);   // the sheet's slide
    await shot(ph.page, 'gm-sheet-922x423');
    const reach = await ph.page.evaluate((w) => { const s = document.querySelector(w); return s && { tabs: s.querySelectorAll('[data-hs-act="tab"]').length, wide: s.getBoundingClientRect().width <= innerWidth }; }, WIN);
    step('GW-9 at 922x423 the window opens as a sheet and every tab is there', opened && reach && reach.tabs === 9 && reach.wide, JSON.stringify(reach));

    /* GW-10 */
    const benign = (e) => /401|403|400|409|429|Failed to load resource/.test(e);
    const errors = [...p.errors, ...gm.errors, ...ph.errors].filter((e) => !benign(e));
    step('GW-10 no console errors, nothing left the machine', errors.length === 0 && p.offsite.length === 0 && gm.offsite.length === 0 && world.offsite.length === 0, JSON.stringify(errors.slice(0, 6)));
  } catch (e) {
    if (e.harness) { console.error('gm-tools-world: HARNESS — ' + e.message); process.exitCode = 2; return; }
    console.error(e);
    process.exitCode = 1;
    return;
  } finally {
    await world.close();
  }
  console.log(reds ? `\ngm-tools-world: RED (${reds})` : '\ngm-tools-world: green');
  process.exitCode = reds ? 1 : 0;
}

await main();
