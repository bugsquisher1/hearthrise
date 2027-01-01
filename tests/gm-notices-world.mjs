#!/usr/bin/env node
// ci-step: in-page-79 | Announce, played - and a player beside it in Polish
// ci-run: node tools/mutant-gate.mjs node tests/gm-notices-world.mjs
// ════════════════════════════════════════════════════════════════════════
// tests/gm-notices-world.mjs — ANNOUNCE, PLAYED: the Game Master's page, the real engine, and a player beside it who plays in Polish (tools/qa/local-world.mjs).
//
//   node tests/gm-notices-world.mjs [--shots DIR]     exit 0 green, 1 red, 2 harness. A manual guard, as tests/gm-tools-world.mjs is.
//
//   NW-1  the Announce page opens; with no Discord address it says so and the box can't be ticked; with one it is ticked
//   NW-2  Preview shows the player's bar and the Discord post, and writes nothing; a changed box takes it away
//   NW-3  Send asks for a new code, once; the player in town, who asked for nothing, has the bar with its countdown and own time in Polish; Discord is sent one post
//   NW-4  Change Time moves the player's countdown; Cancel Shutdown is said on the bar and in System's chat
//   NW-5  an announcement reaches the player; closed, it stays closed; one who signs in later reads it too
//   NW-6  a shutdown under way says when it is back; Announce Server Online ends it for everyone
//   NW-7  on a phone the bar is on screen and the page's last part can be reached
//   NW-8  no console error, nothing left the machine, a player's page asked for none of the page's code
// ════════════════════════════════════════════════════════════════════════
import { join, resolve as resolvePath } from 'node:path';
import { mkdirSync } from 'node:fs';
import { openWorld } from '../tools/qa/local-world.mjs';
import { WIN, act, gmMaster, newCode, openGm } from './_gm-window.mjs';

const args = process.argv.slice(2), shots = args.includes('--shots') ? resolvePath(args[args.indexOf('--shots') + 1]) : null;
let reds = 0, n = 0;
const step = (name, ok, detail) => { console.log((ok ? '  ✓ ' : '  ✗ ') + name + (ok ? '' : ' — ' + JSON.stringify(detail))); if (!ok) reds++; };
const shot = async (page, name) => { if (!shots) return; mkdirSync(shots, { recursive: true }); await page.screenshot({ path: join(shots, String(++n).padStart(2, '0') + '-' + name + '.png') }); };
const said = (page, re) => page.waitForFunction(([w, src]) => new RegExp(src).test((document.querySelector(w + ' .gn-said') || {}).textContent || ''), [WIN, re.source], { timeout: 20000 }).then(() => true, () => false);
const bar = (page) => page.evaluate(() => { const b = document.querySelector('body > .notice-bar'); return b && !b.hidden ? b.innerText.replace(/\s+/g, ' ') : ''; });
const barSays = (page, re, ms = 30000) => page.waitForFunction((src) => { const b = document.querySelector('body > .notice-bar'); return !!b && !b.hidden && new RegExp(src).test(b.innerText.replace(/\s+/g, ' ')); }, re.source, { timeout: ms }).then(() => true, () => false);
const boxOf = (ms) => { const d = new Date(ms), p = (v) => String(v).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + 'T' + p(d.getHours()) + ':' + p(d.getMinutes()); };
const STUBS = `drop function if exists net.http_post(text, jsonb, jsonb, jsonb, integer);
  create schema if not exists vault; create schema if not exists net;
  create table if not exists vault.decrypted_secrets (name text primary key, decrypted_secret text);
  create table if not exists net.sent (id bigserial primary key, method text, url text, body jsonb);
  create table if not exists net._http_response (id bigint primary key, status_code int, content text);
  create or replace function net.http_post(url text, body jsonb, params jsonb, headers jsonb, timeout_milliseconds integer) returns bigint language sql as $f$ insert into net.sent (method, url, body) values ('POST', url, body) returning id $f$;`;

async function main() {
  const world = await openWorld({ tickMs: false }), { db } = world, sql = async (q, p) => (await db.query(q, p)).rows;
  try {
    const asked = [], p = await world.play({ account: 'marlow', viewport: { width: 1366, height: 768 }, locale: 'pl-PL' });
    p.page.on('request', (r) => { if (/game-master-|gm-notices|gm-intents/.test(r.url())) asked.push(r.url()); });
    await p.page.addInitScript(() => localStorage.setItem('hr-ui-skin', 'iron'));
    await p.createHero('Marlow');
    const gm = await gmMaster(world, 'warden', 'Warden'), page = gm.page;
    page.setDefaultTimeout(20000);
    const count = async () => (await sql('select count(*)::int as n from public.hr_gm_notices'))[0].n;

    await openGm(world, gm, 'announce');
    await page.waitForFunction((w) => /Not set up/.test(document.querySelector(w + ' .gn-no-hook').textContent), WIN);
    const off = await page.evaluate((w) => document.querySelector(w + ' .gn-discord').disabled, WIN);
    await shot(page, 'announce-no-discord');
    await db.exec(STUBS);
    await db.query("insert into vault.decrypted_secrets values ('hr_announce_discord_webhook', 'https://discord.com/api/webhooks/1/played')");
    await gm.reload(); await openGm(world, gm, 'announce');
    const ticked = await page.waitForFunction((w) => { const b = document.querySelector(w + ' .gn-discord'); return b && b.checked && !b.disabled; }, WIN).then(() => true, () => false);
    step('NW-1 no Discord address is said; with one the box is ticked', off && ticked, { off, ticked });

    /* NW-2 */
    const start = Math.ceil((Date.now() + 42 * 60000) / 60000) * 60000;
    await page.fill(WIN + ' .gn-start', boxOf(start));
    await page.click(act('gn-preview'));
    const seen = await page.waitForSelector(WIN + ' .gn-seen', { state: 'visible' }).then(() => page.evaluate((w) => document.querySelector(w + ' .gn-seen').innerText.replace(/\s+/g, ' '), WIN), () => '');
    await page.locator(act('gn-send')).scrollIntoViewIfNeeded();
    await shot(page, 'announce-preview');
    await page.selectOption(WIN + ' .gn-length', '30');
    const gone = !(await page.$(WIN + ' .gn-seen:visible'));
    step('NW-2 the preview shows both places and writes nothing', /Starts In 4\dm/.test(seen) && /New update/.test(seen) && /Heads up/.test(seen) && !/<t:|\{/.test(seen) && gone && (await count()) === 0, { seen, gone });

    /* NW-3 */
    await page.click(act('gn-preview')); await page.click(act('gn-send'));
    await newCode(world, gm);
    const sent = await said(page, /Sent\./);
    await page.evaluate((w) => document.querySelector(w + ' .gn-up').scrollIntoView(), WIN);
    await shot(page, 'announce-sent');
    const has = await barSays(p.page, /Wyłączenie Serwera.*4\d ?min.*Nowa aktualizacja/i);
    await shot(p.page, 'player-countdown');
    const posts = await sql("select body->>'content' as c from net.sent where method = 'POST'");
    step('NW-3 sent on a new code; the player in town has the bar in Polish; Discord one post', sent && has && (await count()) === 1 && posts.length === 1 && posts[0].c.includes('<t:' + start / 1000 + ':f>'), { sent, has, bar: await bar(p.page), posts, said: await page.textContent(WIN + ' .gn-said') });

    /* NW-4 */
    await page.click(act('gn-move'));
    await page.fill(WIN + ' .gn-new-start', boxOf(start + 3 * 3600000)); await page.click(act('gn-yes'));
    await newCode(world, gm);
    const moved = await said(page, /Time changed/) && await barSays(p.page, /3 ?(h|godz)/);
    await page.click(act('gn-end')); await shot(page, 'announce-cancel-ask'); await page.click(act('gn-yes'));
    const canceled = await said(page, /canceled/) && await barSays(p.page, /Odwołane/);
    const chat = (await sql("select body from public.chat_messages where body ~ '^server '")).length;
    step('NW-4 a move and a cancel reach the player', moved && canceled && chat === 3, { moved, canceled, chat, bar: await bar(p.page) });

    /* NW-5 */
    await page.selectOption(WIN + ' .gn-kind', 'notice');
    await page.fill(WIN + ' .gn-word[data-lang="en"]', 'The hunt lag is fixed.'); await page.uncheck(WIN + ' .gn-discord');
    await page.click(act('gn-preview')); await page.click(act('gn-send')); await newCode(world, gm);
    const told = await said(page, /Sent\./) && await barSays(p.page, /Ogłoszenie.*The hunt lag is fixed/i);
    await shot(p.page, 'player-announcement');
    while (await p.page.$('body > .notice-bar .nb-close:visible')) await p.page.click('body > .notice-bar .nb-close');
    await p.page.waitForTimeout(2500);
    const closed = (await bar(p.page)) === '';
    const late = await world.play({ account: 'odile', viewport: { width: 922, height: 423 }, touch: true });
    await late.createHero('Odile');
    const later = await barSays(late.page, /Announcement.*The hunt lag is fixed/i);
    step('NW-5 an announcement is read, closed for good, and read by one who signs in later', told && closed && later, { told, closed, later, bar: await bar(p.page) });

    /* NW-6: the start is moved in the table, as waiting for it would */
    await page.selectOption(WIN + ' .gn-kind', 'shutdown');
    await page.click(act('gn-preview')); await page.click(act('gn-send')); await newCode(world, gm); await said(page, /Sent\./);
    await db.query("update public.hr_gm_notices set starts_at = clock_timestamp() - interval '2 minutes' where kind = 'shutdown' and state = 'on'");
    await late.reload(); await gm.reload(); await openGm(world, gm, 'announce');
    const under = await barSays(late.page, /Server Shutdown.*Back In About 2\dm/i);
    await shot(late.page, 'phone-under-way');
    await page.waitForSelector(act('gn-end')); await page.evaluate((w) => [...document.querySelectorAll(w + ' .gn-end-is')].find((b) => /Online/.test(b.textContent)).click(), WIN); await page.click(act('gn-yes'));
    const back = await said(page, /Online announced/) && await barSays(late.page, /Server Online/i);
    step('NW-6 a shutdown under way says when it is back, and its end is told', under && back, { under, back, bar: await bar(late.page) });

    /* NW-7 */
    const r = await late.page.evaluate(() => { const b = document.querySelector('body > .notice-bar').getBoundingClientRect(); return { left: b.left, right: b.right, bottom: b.bottom, wide: innerWidth, high: innerHeight }; });
    await page.setViewportSize({ width: 922, height: 423 });
    await gm.reload(); await openGm(world, gm, 'announce'); await page.waitForSelector(WIN + ' .gn-past li', { state: 'attached' });
    const last = await page.evaluate((w) => { const e = document.querySelector(w + ' .gn-past'); e.scrollIntoView({ block: 'end' }); const b = e.getBoundingClientRect(); return b.bottom <= innerHeight + 1 && b.height > 0; }, WIN);
    await shot(page, 'announce-small');
    step('NW-7 on a phone the bar fits and the page scrolls to its end', r.left >= 0 && r.right <= r.wide && r.bottom < r.high / 2 && last, { r, last });
    const errors = [gm, p, late].flatMap((x) => x.errors).filter((e) => !/422|status of 4\d\d/.test(String(e)));
    step('NW-8 no console error, nothing left the machine, no player\'s page held the page', !errors.length && ![gm, p, late].some((x) => x.offsite && x.offsite.length) && !asked.length, { errors, asked });
  } finally { await world.close(); }
  console.log(reds ? 'gm-notices-world: ' + reds + ' red' : 'gm-notices-world: all green');
  process.exit(reds ? 1 : 0);
}
main().catch((e) => { console.error(e && e.stack || e); process.exit(2); });
