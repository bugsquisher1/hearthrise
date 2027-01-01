#!/usr/bin/env node
// ci-step: in-page-79 | Scrolls of Wrongful Death, played - the Deaths page, the notice, the scroll used
// ci-run: node tools/mutant-gate.mjs node tests/gm-scrolls-world.mjs
// ════════════════════════════════════════════════════════════════════════
// tests/gm-scrolls-world.mjs — SCROLLS OF WRONGFUL DEATH, PLAYED: the Game Master's Deaths page, the notice a player gets, and the scroll used in the Inventory
// of both looks (tools/qa/local-world.mjs). The server's rules are tests/gm-scrolls.mjs's.
//
//   node tests/gm-scrolls-world.mjs [--shots DIR [--sharp]]     exit 0 green, 1 red, 2 harness. A manual guard, as tests/gm-pages-world.mjs is.
//
//   DW-1  the Deaths page opens on the last 24 hours with every death ticked and what each cost; the button and the totals say how many
//   DW-2  a name typed leaves that hero's deaths alone to be given; an unticked death is not counted
//   DW-3  Give Scrolls asks for a new code, then each death has its scroll; the same deaths can't be given again
//   DW-4  a player is told, sees the scroll in the bag and what it gives back; the notice closed stays closed after a reload
//   DW-5  Use Scroll puts back the Level XP, skill XP and Blessing the record names, once, and the scroll is gone after a reload
//   DW-6  on a phone the scroll is off while its hero hunts, and works once home
//   DW-7  Take Back lists the unused ones alone, and takes them out of the bag
//   DW-8  the page fits a phone's sheet; no console error, nothing left the machine
// ════════════════════════════════════════════════════════════════════════
import { join, resolve as resolvePath } from 'node:path';
import { mkdirSync } from 'node:fs';
import { openWorld } from '../tools/qa/local-world.mjs';
import { WIN, act, gmMaster, newCode, openGm } from './_gm-window.mjs';

const args = process.argv.slice(2), shots = args.includes('--shots') ? resolvePath(args[args.indexOf('--shots') + 1]) : null;
let reds = 0, n = 0;
const step = (name, ok, detail) => { console.log((ok ? '  ✓ ' : '  ✗ ') + name + (ok ? '' : ' — ' + JSON.stringify(detail))); if (!ok) reds++; };
const shot = async (page, name) => { if (!shots) return; mkdirSync(shots, { recursive: true }); await page.screenshot({ path: join(shots, String(++n).padStart(2, '0') + '-' + name + '.png') }); };
const has = (page, q, re) => page.waitForFunction(([s, src]) => [...document.querySelectorAll(s)].some((e) => e.getClientRects().length && new RegExp(src).test(e.textContent)), [q, re.source], { timeout: 20000 }).then(() => true, () => false);
const words = (page, q) => page.evaluate((s) => [...document.querySelectorAll(s)].filter((e) => e.getClientRects().length).map((e) => e.textContent).join(' | '), q);
const INV = '[data-hs-win="inventory"]', SQUARE = INV + ' .ds-square', NOTICE = 'Scroll of Wrongful Death';

const openBag = (page) => page.locator('[data-hs-open="inventory"]:visible').first().click();

async function main() {
  const world = await openWorld({ tickMs: false }), { db } = world, sql = async (q, p) => (await db.query(q, p)).rows[0];
  try {
    const idOf = async (a) => (await sql('select id from auth.users where email like $1', [a + '@%'])).id;
    const scale = args.includes('--sharp') ? { scale: 2 } : {};
    const p = await world.play({ account: 'marlow', viewport: { width: 1366, height: 768 }, ...scale });
    await p.page.addInitScript(() => localStorage.setItem('hr-ui-skin', 'iron'));
    await p.createHero('Marlow'); await p.reload().catch(() => {});
    const f = await world.play({ account: 'tansy', viewport: { width: 922, height: 423 }, ...scale });
    await f.createHero('Tansy');
    const gm = await gmMaster(world, 'warden', 'Warden', scale), page = gm.page, pid = await idOf('marlow'), fid = await idOf('tansy');
    page.setDefaultTimeout(15000); p.page.setDefaultTimeout(15000); f.page.setDefaultTimeout(15000);
    /* deaths as the engine records them (hr_hunt_apply_member): a Bold party deep enough to lose heroes would take hours to play */
    const skill = (await sql('select min(skill_id) s from public.player_skills where user_id = $1', [pid])).s;
    const died = async (uid, xp, ago, ground, monster, blessed) => {
      const s = (await sql(`insert into public.hunt_sessions (user_id, slot, hunt_id, entered_at, hunt_from, settled_to, next_swing_at, ended_at, end_reason) values ($1, 0, $2, now() - $3::interval - interval '1 hour', now() - $3::interval - interval '1 hour', now() - $3::interval, now(), now() - $3::interval, 'died') returning id`, [uid, ground, ago])).id;
      await db.query(`insert into public.hunt_session_events (session_id, user_id, slot, type, at, data) values ($1, $2, 0, 'death', now() - $3::interval, $4::jsonb)`, [s, uid, ago, JSON.stringify({ monster, xp_lost: xp })]);
      if (blessed) await db.query(`insert into public.player_ledger (user_id, slot, kind, intent, meta, session_id, at) values ($1, 0, 'hunt', 'blessing_used', '{"tiers":[1]}', $2, now() - $3::interval)`, [uid, s, ago]);
    };
    const [g1, g2] = (await db.query("select distinct hunt_id from public.hr_hunts where hunt_id in ('mill_cellar', 'mosslight_glade') order by 1")).rows.map((r) => r.hunt_id);
    await died(pid, { level: 1240, [skill]: 85 }, '3 hours', g2 || g1, 'wolf', true);
    await died(pid, { level: 410 }, '5 hours', g1, 'rat', false);
    await died(fid, { level: 320 }, '2 hours', g1, 'rat', false);
    await died(fid, { level: 900 }, '40 hours', g1, 'rat', false);
    const hero = async (uid) => [Number((await sql('select level_xp x from public.player_state where user_id = $1 and slot = 0', [uid])).x), Number((await sql('select xp x from public.player_skills where user_id = $1 and slot = 0 and skill_id = $2', [uid, skill]) || { x: 0 }).x), Number((await sql('select count(*) n from public.player_blessings where user_id = $1 and slot = 0', [uid])).n)];

    await openGm(world, gm, 'deaths');
    const listed = await has(page, WIN + ' .gd-rows', /Marlow[\s\S]*1,240/), rowsN = await page.locator(WIN + ' .gd-rows > li').count(), ticked = await page.locator(WIN + ' .gd-rows input:checked').count(), go = await words(page, act('gd-go')), facts = await words(page, WIN + ' .gd-facts');
    await shot(page, 'deaths');
    step('DW-1 the last 24 hours, all ticked, with the totals', listed && rowsN === 3 && ticked === 3 && /Give 3 Scrolls/.test(go) && /Players2/.test(facts) && /1,970/.test(facts), { listed, rowsN, ticked, go, facts });

    await page.fill(WIN + ' .gd input[type="search"], ' + WIN + ' .gd .hw-q, ' + WIN + ' .gd-list [data-hs-act="gd-find"]', 'tansy');
    const one = await has(page, act('gd-go'), /Give 1 Scroll$/);
    await page.fill(WIN + ' .gd-list [data-hs-act="gd-find"]', '');
    await page.click(WIN + ' .gd-rows > li:last-child input');
    const two = await has(page, act('gd-go'), /Give 2 Scrolls/);
    await page.click(WIN + ' .gd-rows > li:last-child input');
    step('DW-2 a filter and an unticked death change what would be given', one && two && await has(page, act('gd-go'), /Give 3 Scrolls/), { one, two, go: await words(page, act('gd-go')) });

    await page.fill(WIN + ' .gd-why', 'server restart during hunts');
    await page.click(act('gd-go')); await newCode(world, gm);
    const given = await has(page, WIN + ' .gd-said', /3 scrolls given/), rows3 = Number((await sql('select count(*) n from public.hr_death_scrolls')).n), off = await page.isDisabled(act('gd-go'));
    await shot(page, 'given');
    step('DW-3 a new code, then one scroll a death, and none to give again', given && rows3 === 3 && off, { given, rows3, off, said: await words(page, WIN + ' .gd-said') });

    const told = await has(p.page, 'body', new RegExp(NOTICE + ' ×2'));
    await shot(p.page, 'told');
    await p.page.click('.nb-row .nb-close');
    await openBag(p.page);
    await p.page.waitForSelector(SQUARE); await shot(p.page, 'bag');
    await p.page.click(SQUARE);
    const shows = await has(p.page, INV + ' .ds', /Slain By[\s\S]*\+1,240[\s\S]*\+85[\s\S]*Restored/);
    await shot(p.page, 'scroll');
    await p.page.waitForTimeout(1500);
    const seen = (await sql('select count(*) n from public.hr_death_scrolls where user_id = $1 and seen_at is not null', [pid])).n;
    step('DW-4 the player is told, and the bag has the scrolls with what they give', told && shows && Number(seen) === 2, { told, shows, seen, panel: await words(p.page, INV + ' .ds') });

    const was = await hero(pid), big = INV + ' .ds-one:has-text("1,240") [data-hs-act="scroll-use"]';
    await p.page.click(big);
    const used = await has(p.page, INV, /Losses restored/), now = await hero(pid);
    await shot(p.page, 'used');
    await p.reload().catch(() => {});
    await openBag(p.page);
    await p.page.click(SQUARE);
    const left = await has(p.page, INV + ' .ds', /\+410/) && !/1,240/.test(await words(p.page, INV + ' .ds')), quiet = !(await words(p.page, '.nb-row')).includes(NOTICE);
    step('DW-5 Use Scroll puts back exactly what the record names, once; both hold after a reload', used && now[0] === was[0] + 1240 && now[1] === was[1] + 85 && now[2] === was[2] + 1 && left && quiet, { used, was, now, left, quiet });

    await f.enterHunt('mill_cellar');
    await openBag(f.page);
    await f.page.waitForSelector(SQUARE); await f.page.click('.nb-row .nb-close').catch(() => {}); await shot(f.page, 'phone-bag');
    await f.page.click(SQUARE);
    const why = await has(f.page, INV + ' .ds', /Available in Town/), dead = await f.page.isDisabled(INV + ' [data-hs-act="scroll-use"]');
    await shot(f.page, 'phone-hunting');
    step('DW-6 on a phone the scroll is off while its hero hunts', why && dead, { why, dead, panel: await words(f.page, INV + ' .ds') });

    await page.click(act('gd-mode') + '[data-id="take"]');
    const three = await has(page, act('gd-go'), /Take Back 2 Scrolls/);
    await page.fill(WIN + ' .gd-list [data-hs-act="gd-find"]', 'tansy');
    await has(page, act('gd-go'), /Take Back 1 Scroll$/);
    await page.fill(WIN + ' .gd-why', 'the death was fair');
    await shot(page, 'take-back');
    await page.click(act('gd-go'));
    if (await page.waitForSelector(WIN + ' .gl-fresh', { state: 'visible', timeout: 3000 }).then(() => true, () => false)) await newCode(world, gm);
    const taken = await has(page, WIN + ' .gd-said', /1 scroll taken back/), gone = Number((await sql('select count(*) n from public.hr_death_scrolls where user_id = $1 and taken_at is null', [fid])).n) === 0;
    step('DW-7 Take Back lists the unused ones and takes them', three && taken && gone, { three, taken, gone, said: await words(page, WIN + ' .gd-said') });

    await page.click(WIN + ' [data-hs-act="tab"][data-tab="record"]');
    const kept = await has(page, WIN + ' .gr-rows', /Take Back Death Scrolls/) && /Give Death Scrolls/.test(await words(page, WIN + ' .gr-rows'));
    await page.setViewportSize({ width: 922, height: 423 });
    await page.click(WIN + ' [data-hs-act="tab"][data-tab="deaths"]'); await page.waitForTimeout(800);
    const over = await page.evaluate((w) => { const b = document.querySelector(w + ' .hs-win-body') || document.querySelector(w); return b.scrollWidth - b.clientWidth; }, WIN);
    await shot(page, 'phone-deaths');
    const errors = [...(gm.errors || []), ...(p.errors || []), ...(f.errors || [])].filter((e) => !/403/.test(String(e))), offsite = [...(gm.offsite || []), ...(p.offsite || []), ...(f.offsite || [])];
    step('DW-8 the Record has both, the page fits a phone, no console error, nothing left the machine', kept && over <= 1 && !errors.length && !offsite.length, { kept, over, errors: errors.slice(0, 4), offsite: offsite.slice(0, 4) });
  } finally { await world.close(); }
}
main().then(() => { console.log(reds ? 'gm-scrolls-world: ' + reds + ' red' : 'gm-scrolls-world: green'); process.exit(reds ? 1 : 0); }, (e) => { console.error('gm-scrolls-world: harness — ' + (e && e.stack || e)); process.exit(2); });
