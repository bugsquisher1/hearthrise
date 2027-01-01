#!/usr/bin/env node
// ci-step: in-page-79 | The Game Master's Events page, played - and a player beside it in Portuguese
// ci-run: node tools/mutant-gate.mjs node tests/gm-events-world.mjs
// ════════════════════════════════════════════════════════════════════════
// tests/gm-events-world.mjs — THE EVENTS PAGE, PLAYED: a real page, the real engine and a player beside it who plays in Portuguese (tools/qa/local-world.mjs).
//
//   node tests/gm-events-world.mjs [--shots DIR]     exit 0 green, 1 red, 2 harness. A manual guard, as tests/gm-tools-world.mjs is.
//
//   EW-1  the Game Master opens Events in the new interface: the form, the zone named, nothing scheduled; a player's page asks for none of its code
//   EW-2  Preview shows the event in three languages and writes nothing; a changed box takes the preview away
//   EW-3  Schedule Event: it is listed as upcoming, once; a second over it is refused in words that name the first
//   EW-4  an event on now: the player reads its plate and System's line in Portuguese, with no reload of a new release; the town has the tree
//   EW-5  Change End, then End Now, each asked once more; the player's plate goes
//   EW-6  at 922x423 the page is a sheet and its last part can be reached
//   EW-7  no console error, nothing left the machine
// ════════════════════════════════════════════════════════════════════════
import { join, resolve as resolvePath } from 'node:path';
import { mkdirSync } from 'node:fs';
import { openWorld } from '../tools/qa/local-world.mjs';
import { gmSql } from '../tools/gm-allow.mjs';
import { newCode, throughLock } from './_gm-window.mjs';
import { pressBar, menuLines, groupOf } from './_bar.mjs';

const args = process.argv.slice(2), shots = args.includes('--shots') ? resolvePath(args[args.indexOf('--shots') + 1]) : null;
let reds = 0, n = 0;
const step = (name, ok, detail) => { console.log((ok ? '  ✓ ' : '  ✗ ') + name + (ok ? '' : ' — ' + JSON.stringify(detail))); if (!ok) reds++; };
const shot = async (page, name) => { if (!shots) return; mkdirSync(shots, { recursive: true }); await page.screenshot({ path: join(shots, String(++n).padStart(2, '0') + '-' + name + '.png') }); };
const WIN = '[data-hs-win="game-master"]', act = (a) => WIN + ' [data-hs-act="' + a + '"]';
const said = (page, re) => page.waitForFunction(([w, src]) => new RegExp(src).test((document.querySelector(w + ' .ge-said') || {}).textContent || ''), [WIN, re.source], { timeout: 20000 }).then(() => true, () => false);
const words = (page, q) => page.evaluate((s) => [...document.querySelectorAll(s)].map((e) => e.innerText || e.textContent), q);
async function openEvents(world, page, id, o) {
  for (let i = 0; i < 30 && !(await menuLines(page, groupOf('game-master'), o).catch(() => [])).includes('game-master'); i++) await page.waitForTimeout(700);
  await pressBar(page, 'game-master', o);
  await throughLock(world, { page, id });
  await page.click(WIN + ' [data-hs-act="tab"][data-tab="events"]');
  await page.waitForSelector(WIN + ' .ge-form');
}

async function main() {
  const world = await openWorld({ tickMs: false }), { db } = world, sql = async (q, p) => (await db.query(q, p)).rows;
  try {
    await db.query(`update public.hr_feature_switches set scope = 'everyone' where switch_id in ('event_xp_bonus', 'event_ground_finds')`);
    await db.query('delete from public.hr_live_events');   // the page alone: the calendar's own rows are tests/live-events.mjs's
    const CODE = /game-master-events|game-master-body|gm-events|gmevents|gm-intents/, asked = [];
    const p = await world.play({ account: 'marlow', viewport: { width: 1366, height: 768 }, locale: 'pt-BR' });
    p.page.on('request', (r) => { if (CODE.test(r.url()) && !/text\/pt-BR\/gmevents/.test(r.url())) asked.push(r.url()); });
    await p.page.addInitScript(() => localStorage.setItem('hr-ui-skin', 'iron'));
    await p.createHero('Marlow');
    const gm = await world.play({ account: 'warden', viewport: { width: 1440, height: 900 } });
    await gm.page.addInitScript(() => localStorage.setItem('hr-ui-skin', 'iron'));
    const gmId = (await sql(`select id from auth.users where email like 'warden@%'`))[0].id;
    await db.exec(gmSql(gmId, 'Game Master (played)', 'world.sql'));
    await gm.createHero('Warden');
    await gm.reload().catch(() => {});
    const previewed = () => gm.page.waitForSelector(WIN + ' .ge-preview:not([hidden])', { timeout: 20000 }).catch(async () => { throw new Error('no preview: ' + JSON.stringify([await words(gm.page, WIN + ' .ge-said'), gm.errors.slice(-3)])); });
    const count = async () => (await sql('select count(*)::int as n from public.hr_gm_events'))[0].n;

    await openEvents(world, gm.page, gmId);
    await gm.page.waitForFunction((w) => document.querySelector(w + ' .ge-none.is-on') && /No events/.test(document.querySelector(w + ' .ge-none').textContent), WIN);
    await shot(gm.page, 'events-empty');
    step('EW-1 the page opens with its form and its zone; a player\'s page asked for none of it', (await words(gm.page, WIN + ' .ge-zone'))[0].length > 12 && !asked.length, { asked, zone: await words(gm.page, WIN + ' .ge-zone') });

    /* EW-2 */
    await gm.page.selectOption(WIN + ' .ge-ready', 'sorry');
    await gm.page.check(WIN + ' .ge-tree');
    await gm.page.click(act('ge-preview'));
    await previewed();
    const views = await words(gm.page, WIN + ' .ge-view');
    await gm.page.evaluate((w) => document.querySelector(w + ' .ge-preview').scrollIntoView({ block: 'start' }), WIN);
    await shot(gm.page, 'events-preview');
    const dry = await count();
    await gm.page.selectOption(WIN + ' .ge-size', '20');
    const gone = await gm.page.evaluate((w) => document.querySelector(w + ' .ge-preview').hidden, WIN);
    step('EW-2 Preview reads in three languages, writes nothing and ends when a box changes', views.length === 3 && /Downtime Bonus/.test(views[0]) && /Bônus pela Queda/.test(views[1]) && /XP de Nível/.test(views[1]) && /XP Poziomu/.test(views[2]) && dry === 0 && gone, { views, dry, gone });

    /* EW-3: tomorrow's, then one over it */
    await gm.page.click(act('ge-preview'));
    await previewed();
    await gm.page.click(act('ge-schedule')); await newCode(world, { page: gm.page, id: gmId });
    const done = await said(gm.page, /Event scheduled/), listed = await words(gm.page, WIN + ' .ge-event');
    await gm.page.click(act('ge-preview'));
    const clash = await said(gm.page, /Overlaps Downtime Bonus/);
    await gm.page.evaluate((w) => { document.querySelector(w + ' .hs-win-body, ' + w).scrollTop = 0; document.querySelector(w + ' .ge-list').scrollIntoView({ block: 'center' }); }, WIN);
    await shot(gm.page, 'events-listed');
    step('EW-3 a scheduled event is listed once; one over it is refused by name', done && listed.length === 1 && /Upcoming/.test(listed[0]) && /\+20% Level XP/.test(listed[0]) && clash && (await count()) === 1, { done, listed, clash, said: await words(gm.page, WIN + ' .ge-said') });

    /* EW-4: cancel that one, then an event now, in its own words. The announcer's job runs each minute on production: here it is run by hand. */
    await gm.page.click(act('ge-stop')); await gm.page.click(act('ge-yes'));
    const cancelled = await said(gm.page, /Event canceled/);
    await gm.page.selectOption(WIN + ' .ge-ready', 'own');
    await gm.page.fill(WIN + ' .ge-name[data-lang="en"]', 'Lantern Night'); await gm.page.fill(WIN + ' .ge-name[data-lang="pt-BR"]', 'Noite das Lanternas');
    for (const l of ['en', 'pt-BR', 'pl-PL']) await gm.page.fill(WIN + ' .ge-line[data-lang="' + l + '"]', '');
    await gm.page.fill(WIN + ' .ge-line[data-lang="en"]', 'Thank you for playing.'); await gm.page.fill(WIN + ' .ge-line[data-lang="pt-BR"]', 'Obrigado por jogar.');
    await gm.page.check(WIN + ' .ge-now'); await gm.page.check(WIN + ' .ge-snow');
    await gm.page.click(act('ge-preview'));
    await previewed();
    await gm.page.click(act('ge-schedule')); await newCode(world, { page: gm.page, id: gmId });
    const now = await said(gm.page, /Event scheduled/);
    await gm.page.waitForTimeout(105000);   // the start is the next whole minute 40 seconds away: only the clock brings it
    await db.query('select public.hr_live_events_announce(now())');
    await p.reload(); await p.page.waitForSelector('.hs-shell, .char-row', { timeout: 60000 });
    if (await p.page.$('[data-app="play"][data-slot="0"]')) await p.page.click('[data-app="play"][data-slot="0"]');
    const plate = await p.page.waitForFunction(() => /XP de Nível/.test(document.body.innerText), null, { timeout: 40000 }).then(() => true, () => false);
    await pressBar(p.page, 'chat').catch(() => {});
    await p.page.click('[data-hs-win="chat"] [data-tab="system"]').catch(() => {});
    const line = await p.page.waitForFunction(() => /Noite das Lanternas: \+20% de XP de Nível[\s\S]*Noite das Lanternas: Obrigado por jogar\.|Obrigado por jogar\.[\s\S]*Noite das Lanternas: \+20%/.test((document.querySelector('[data-hs-win="chat"]') || document.body).innerText), null, { timeout: 30000 }).then(() => true, () => false);
    await p.page.waitForTimeout(3000);
    await shot(p.page, 'player-portuguese');
    step('EW-4 the player reads the event\'s plate and System\'s lines in Portuguese', cancelled && now && plate && line, { cancelled, now, plate, line, chat: (await words(p.page, '[data-hs-win="chat"]')).join('').slice(-500) });

    /* EW-5 */
    await gm.page.click(act('ge-refresh'));
    await gm.page.waitForFunction((w) => /Active/.test((document.querySelector(w + ' .ge-event') || {}).textContent || ''), WIN, { timeout: 15000 }).catch(() => {});
    await gm.page.click(act('ge-move'));
    const box = await gm.page.inputValue(WIN + ' .ge-new-end');
    await gm.page.fill(WIN + ' .ge-new-end', box.replace(/T\d\d:/, 'T13:'));
    await gm.page.evaluate((w) => document.querySelector(w + ' .ge-ask').scrollIntoView({ block: 'center' }), WIN);
    await shot(gm.page, 'events-change-end');
    await gm.page.click(act('ge-yes')); await newCode(world, { page: gm.page, id: gmId });
    const moved = await said(gm.page, /End time changed/);
    await gm.page.click(act('ge-stop'));
    const ask = (await words(gm.page, WIN + ' .ge-ask-words'))[0];
    await shot(gm.page, 'events-end-now');
    await gm.page.click(act('ge-yes'));
    const stopped = await said(gm.page, /Event ending/), left = (await sql(`select extract(epoch from ends_at - clock_timestamp())::int as s from public.hr_gm_events order by id desc limit 1`))[0].s;
    await gm.page.waitForTimeout(Math.max(0, left + 2) * 1000);
    await gm.page.click(act('ge-refresh'));
    await gm.page.waitForFunction((w) => /Lantern Night/.test((document.querySelector(w + ' .ge-past') || {}).textContent || ''), WIN, { timeout: 15000 }).catch(() => {});
    await gm.page.evaluate((w) => document.querySelector(w + ' .ge-past').scrollIntoView({ block: 'end' }), WIN);
    await shot(gm.page, 'events-history');
    const past = await words(gm.page, WIN + ' .ge-past li'), quiet = await p.page.evaluate(() => { const e = document.querySelector('[data-hs-widget="event-plate"]'); return !e || !/XP de Nível/.test(e.innerText); });
    step('EW-5 its end moves, it ends within two minutes, the plate goes by the server\'s clock and the history has both', moved && /End Lantern Night now/.test(ask) && stopped && left > 30 && left <= 101 && past.length === 2 && quiet, { moved, ask, stopped, left, past, quiet });

    /* EW-6 */
    const ph = await world.play({ account: 'warden', viewport: { width: 922, height: 423 }, touch: true });
    await ph.page.waitForSelector('.char-row, .hs-launchers');
    if (await ph.page.$('[data-app="play"][data-slot="0"]')) { await ph.page.click('[data-app="play"][data-slot="0"]'); await ph.page.waitForSelector('.hs-launchers'); }
    await openEvents(world, ph.page, gmId, { tap: true });
    await ph.page.waitForTimeout(700);
    await shot(ph.page, 'events-phone');
    const reach = await ph.page.evaluate((w) => { const s = document.querySelector(w + ' .ge-past'); s.scrollIntoView({ block: 'end' }); const r = s.getBoundingClientRect(), b = document.querySelector(w); return { bottom: r.bottom, h: innerHeight, wide: b.scrollWidth <= b.clientWidth + 1 }; }, WIN);
    step('EW-6 on a phone it is a sheet and its last part can be reached', reach.bottom <= reach.h + 1 && reach.wide, reach);

    const errors = [...p.errors, ...gm.errors, ...ph.errors].filter((e) => !/401|403|400|409|429|Failed to load resource/.test(e));
    step('EW-7 no console error, nothing left the machine', !errors.length && !p.offsite.length && !gm.offsite.length && !ph.offsite.length, { errors: errors.slice(0, 5), off: [p.offsite, gm.offsite] });
  } finally { await world.close(); }
  console.log(reds ? '\ngm-events-world: RED (' + reds + ')' : '\ngm-events-world: green');
  process.exitCode = reds ? 1 : 0;
}
main().catch((e) => { console.error(e); process.exit(1); });
