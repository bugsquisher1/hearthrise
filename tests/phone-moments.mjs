#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/phone-moments.mjs — THE COMING UPDATE ON THE NEW PHONE SCREENS (played upright on v0.3.60, 2026-12-31): what it brought to a computer, whole and pressed by a thumb.
//
//   node tests/phone-moments.mjs [--only PN-1,PN-2] [--mutate] [--shots DIR]
//
//   PN-1  Your First Rare is the whole page: its words inside it, its press at the foot under the thumb
//   PN-2  First Steps Complete is too, with all a last step ever paid, and its ground's picture stays inside the page
//   PN-3  a boss's card stands over the box, clear of the bottom, its press under the thumb whatever fell (it lay under the box, and the next lesson waited behind it)
//   PN-4  a food or drink no hero uses is named whole in Storage over a press as wide as the page; a held finger opens a stack's options and moves nothing
//   PN-5  Add to Queue works on Work's board and the jobs lined up stand in it, each with a press a thumb can hit
//   PN-6  the Depth Guide opens as a page: three leaves, each read to its end, and Close
//   PN-7  Equipment Comparison is a sheet from the foot, its four columns inside it, and a press above puts it away
//   PN-8  Recruit Heroes, a cache and Configure Action are pages, not framed windows; the first Talent Tree is chosen from three side by side, nothing cut
//   PN-10 the Depth Limit leads a ground's Overview: its three plates, a row whose presses a thumb can hit, then what a death takes; nothing lies over the numbers under it
//   PN-11 Welcome Back is a page: its one press and OK side by side above the bottom that stays, upright and sideways, and OK shuts it and opens nothing behind it
//   PN-12 one notice stands over a hunt at a time, the page wide, and under it how many wait
//   PN-13 a death is read whole on the page: what took the hero, what it cost, its presses above the bottom that stays, and its close goes back
//   PN-14 a death's replay fills the page: the fight, its line, and two presses a thumb can hit; its close goes back
//   PN-15 a cache is a page: Open with its price under the thumb, then its three rewards whole, each with its press
//   PN-16 the Catacombs are one scrolling page: both wings whole, a wing press moves the pick, the vault doors, the keys, and Enter at the foot over nothing
//   PN-17 a page in a hunt: no gold ring stands on a face or a press while the card that would explain it is not on the screen
//   PN-18 nothing twice on the Party page: no second set of Health and Mana bars, no second Leave Hunt in a hunt, and no one hero's name over it
//   PN-19 with no connection its one line stands whole at the foot of the page or over the hunt's figures, never over a press, upright and sideways
//   PN-27 Held sideways: Party's tabs in reach, a lesson's name clear of Skip Tutorial, a folded lesson a line over a hero's sheet
//   PN-20 Replay Tutorial from Hunts: every page stands whole over the faces, its Next in reach, and the last one ends it
//   PN-21 the Arena and Boss Trials: every tab, contest and weapon stands on the page and clear of Fight, whose press is always in reach
//   PN-22 Settings offers nothing a phone doesn't draw: no HUD Panels, no keys, no window opacity, and the search finds none of them
//   PN-23 another player's Character Profile: the hero stands whole in its alcove, Actions in reach, and the title names nobody else
//   PN-9  the Tower is one page with Enter Tower at its foot, nothing of it over another; the Hearth Chest shows its key and chances first, then what it holds, a page wide
//   PN-24 Inventory in a hunt: a cache looked at and left opens on the bag again, and Hunt Loot shows its finds, each with its rule beside it, upright and sideways
//   PN-25 the last First Step with a hero at a job, sideways: Stop Job stands whole under the lesson that names it
//   PN-26 a phone 360 wide: the names under Character, Inventory, Chat and Menu stand apart, in each language
//   PN-28 no two windows share a picture in the Menu, and Report Player with nobody picked names a hold, not a click
// Exit: 0 green · 1 a rule failed · 2 harness error.
// ci-step: in-page-98 | The coming update on the new phone screens - First Rare, First Steps, boss card, Work Queue, Depth Guide, Comparison
// ci-run: node tests/phone-moments.mjs
// ci-run: node tools/mutant-gate.mjs node tests/phone-moments.mjs --mutate
// mutant-anchors: src/styles/phone-moments.css src/styles/phone-lists.css src/shell/windows/storage-iron.js src/shell/windows/depth-guide.js src/render/phone-look.js src/shell/windows/hunts-depth.js src/styles/phone.css src/styles/phone-pages.css src/styles/phone-hud.css src/shell/widgets/phone-hud.js
// ════════════════════════════════════════════════════════════════════════
import { readFileSync } from 'node:fs';
import { wait, sent, pageRun, plain, mutate } from './_alpha-windows.mjs';
import { FRESH } from './_chrome.mjs';
import { tradeJobsFixture } from './_client-harness.mjs';
import { chestSection } from './_chest-section.mjs';
import { world as towerWorld } from './_tower-world.mjs';
import { profile } from './_social-scenes.mjs';
import { FIRST_STEPS } from '../src/data/quests.js';
import { DANGER_GROUNDS } from '../src/data/danger.js';
import { charXpForLevel } from '../src/core/xp.js';

const REPLAY = JSON.parse(readFileSync(new URL('./death-replay.fixture.json', import.meta.url), 'utf8'));   // a real answer (death-replay-db.mjs)
const CACHE = 'cache_mosslight_glade', OFFER = { id: '22222222-2222-4222-8222-222222222222', item: CACHE, offers: [{ kind: 'gear', item: 'adept_belt_fine', qty: 1 }, { kind: 'coin', qty: 6864 }, { kind: 'trait', trait: 'last_light', rank: 1, slot: 'boots', base: 'iron_boots' }] };
const UPRIGHT = { width: 393, height: 659 }, SMALL = { width: 375, height: 553 };
const NEW = (lang) => async (pg) => { await FRESH(pg); if (lang) await pg.addInitScript((l) => localStorage.setItem('hr.lang', l + '@1'), lang); };
const RARE = { id: 'aaaaaaaa-0000-4000-8000-000000000001', base: 'bronze_platelegs', slot: 'pants', rarity: 'rare', traits: [{ id: 'sluice_rush', rank: 1 }], signature: null, il: 1, ground: 'millrace_sewer', depth: 1, found_by: 'Aldric', locked: false, sell: 90, at_ms: 1760702390000, worn: null, escrow: null };
const fell = (kills) => (e) => {
  e.hunt = Object.assign({}, e.hunt, { hunt_id: 'millrace_sewer', ended: false, session: Object.assign({}, e.hunt.session, { hunt: 'millrace_sewer', tally: { kills: 9, gold: 20, xp: 200, loot: { bones: 9 }, first_kills: kills } }) });
  e.pieces = { pieces: [Object.assign({}, RARE, { session: e.hunt.session_id })], sell_left: 0 };
};
const STEPS = FIRST_STEPS.map((q) => q.id), LAST = STEPS[STEPS.length - 1];
const PAYS = [['cooked_shrimp', 100], ['hunter_necklace', 4], ['traveler_cape', 4], ['copper_ring', 4], ['bronze_platebody_fine', 2], ['apprentice_body_fine', 2], ['leather_body_fine', 2]].map(([item, qty]) => ({ slot: 0, item, qty }));
const rest = (e) => { for (const k of ['hunt', 'hunt_analyzer', 'hunt_track', 'hunt_events', 'party']) delete e[k]; e.state = Object.assign({}, e.state, { active_kind: 'idle', active_id: null, level_xp: charXpForLevel(31) }); e.gold = 5200; };
const DRINK = (id, value, count) => ({ action: { type: 'consume', id }, conditions: [{ metric: 'self_mana_pct', op: 'lt', value }], join: 'and', enabled: true, usable: true, count });

/* every word and press drawn in `q` that stands past the sides of the page, or is cut in its own box */
const WIDE = (q) => { const el = document.querySelector(q); if (!el || !el.getClientRects().length) return ['no ' + q];
  return [...el.querySelectorAll('h2, h3, h4, p, b, small, span, em, td, th, button, canvas')].filter((e) => e.getClientRects().length && !e.closest('h2')).filter((e) => { const r = e.getBoundingClientRect(), clip = e.closest('.fsd-stage');
    return (!(clip && clip !== e) && (r.left < -1 || r.right > innerWidth + 1)) || (e.textContent && e.scrollWidth > e.clientWidth + 1 && !/inline|contents/.test(getComputedStyle(e).display) && getComputedStyle(e).overflowX !== 'visible'); }).map((e) => (e.textContent || e.className).trim().slice(0, 40)); };
const innerWide = (v) => v.width - 40;
/* what is wrong with a press: off the page, small, or under something */
const PRESS = ([q, tall]) => { const e = [...document.querySelectorAll(q)].find((x) => x.getClientRects().length); if (!e) return q + ' is not drawn';
  const r = e.getBoundingClientRect(), at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  return r.left < 0 || r.right > innerWidth || r.top < 0 || r.bottom > innerHeight ? q + ' leaves the page' : r.height < tall ? q + ' is ' + Math.round(r.height) + ' px tall' : at && (e.contains(at) || at.contains(e)) ? '' : q + ' lies under ' + (at && at.className); };

const checks = (overrides, shots, opts) => pageRun(overrides, shots, opts, null, async ({ fails, open, shot, runs }) => {
  const enter = async (id, lang, viewport, mutateEnv, more) => { const o = await open(Object.assign({ viewport, touch: true, shippedFonts: true, before: NEW(lang), mutateEnv }, more)); o.at = id + ' ' + viewport.width + ' ' + (lang || 'en') + ': ';
    o.say = (l) => { for (const x of [].concat(l)) if (x) fails.push(o.at + x); }; o.wide = async (q) => o.say(await o.page.evaluate(WIDE, q)); o.press = async (q, tall = 40) => o.say(await o.page.evaluate(PRESS, [q, tall])); return o; };
  const quiet = { residue: { coach: { hidden: true } } };
  const menu = async (o, id) => { await wait(o.page, () => !!document.querySelector('.ph-hearth .hi-medal')); await o.page.locator('.ph-base [data-win="menu"]').tap(); await o.page.waitForTimeout(300);
    const cell = o.page.locator('.ph-menu [data-hs-open="' + id + '"]').first(); if (await cell.count() && await cell.isVisible()) await cell.tap(); else { await o.page.locator('.ph-hearth').tap(); await o.page.waitForTimeout(300); await o.page.locator('.ph-strip [data-win="' + id + '"]').first().tap(); }
    const up = await wait(o.page, (i) => { const e = document.querySelector('[data-hs-win="' + i + '"]'); return !!e && e.innerText.length > 20; }, id, 12000); if (!up) o.say('CONTROL ' + id + ' did not open'); await o.page.waitForTimeout(700); return up; };

  for (const [id, q, press, claimed, quest] of [['PN-1', '.yr', '[data-yr="on"]', [], { id: STEPS[0], done: false, gives: [] }], ['PN-2', '.fsd', '[data-fsd="claim"]', STEPS.slice(0, -1), { id: LAST, done: true, gives: PAYS }]])
    if (runs(id)) for (const [viewport, lang] of [[UPRIGHT, ''], [SMALL, 'pl-PL'], [SMALL, 'pt-BR']]) {
      const o = await enter(id, lang, viewport, (e) => { fell([])(e); e.quests = { claimed, open: [quest], led: true }; if (id === 'PN-2') e.pieces.pieces[0].worn = { slot: 0, equip_slot: 'pants' }; });
      if (!await wait(o.page, (k) => { const e = document.querySelector(k); return !!e && e.getClientRects().length > 0; }, q, 15000)) o.say('CONTROL it never opened');
      else {
        await o.page.waitForTimeout(1200); await shot(o.page, id + '-' + viewport.width + (lang || 'en'));
        await o.wide(q); await o.press(press);
        const title = await o.page.evaluate((k) => { const g = document.createRange(); g.selectNodeContents(document.querySelector(k + ' h2')); const r = g.getBoundingClientRect(); return r.left < 4 || r.right > innerWidth - 4 ? Math.round(r.width) : 0; }, q);
        if (title) o.say('its title is ' + title + ' px, wider than the page');
        const box = await o.page.evaluate((k) => { const r = document.querySelector(k + '-pan').getBoundingClientRect(), s = document.querySelector(k + '-stage'); return { page: Math.round(r.width) === innerWidth && Math.round(r.height) === innerHeight, out: s && s.getClientRects().length ? Math.round(s.getBoundingClientRect().right - innerWidth) : -1 }; }, q);
        if (!box.page || box.out > 0) o.say('it is not the whole page: ' + JSON.stringify(box));
      }
      await o.ctx.close();
    }

  if (runs('PN-3')) for (const [viewport, lang] of [[UPRIGHT, ''], [SMALL, 'pl-PL'], [{ width: 734, height: 343 }, 'pt-BR']]) {
    const o = await enter('PN-3', lang, viewport, (e) => { fell(['rat_king'])(e); e.pieces.pieces[0].worn = { slot: 0, equip_slot: 'pants' }; });
    if (!await wait(o.page, () => { const c = document.querySelector('.bc'); return !!c && !c.hidden; }, null, 15000)) o.say('CONTROL no card stands');
    else {
      await o.page.waitForTimeout(1500); await shot(o.page, 'boss-' + viewport.width); await o.wide('.bc-body');
      const lay = await o.page.evaluate(() => { const c = document.querySelector('.bc').getBoundingClientRect(), foot = document.querySelector('.ph-base').getBoundingClientRect(), box = document.querySelector('.ph-strip'); return { over: Math.round(foot.height === innerHeight ? Math.max(c.bottom - innerHeight, foot.right - c.left) : c.bottom - foot.top), top: Math.round(c.top), box: !!box && getComputedStyle(box).visibility !== 'hidden' && box.getClientRects().length > 0, notice: getComputedStyle(document.querySelector('.hs-widget.is-alerts')).visibility !== 'hidden' }; });
      if (lay.over > 0 || lay.top < 0 || lay.box || lay.notice) o.say('the card ' + JSON.stringify(lay));
      if (await o.page.evaluate(() => [...document.querySelectorAll('.bc button')].some((e) => e.getClientRects().length))) await o.press('.bc button', 24);
      /* a first hunt's boss drops a piece a hero: View Report stays on the card under all of it (played 2026-12-31: it lay under the bottom) */
      const next = await o.page.evaluate(() => { const b = document.querySelector('.bc-next'), more = document.createElement('p'); b.hidden = false; b.textContent = 'View Report'; more.style.height = '260px'; b.before(more); const r = b.getBoundingClientRect(), at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return at === b && r.height >= 40 ? '' : Math.round(r.top) + ' to ' + Math.round(r.bottom) + ' under ' + (at && at.className); });
      if (next) o.say('View Report stands ' + next);
    }
    await o.ctx.close();
  }

  if (runs('PN-4')) for (const [viewport, lang] of [[UPRIGHT, ''], [SMALL, 'pl-PL'], [UPRIGHT, 'pt-BR']]) {
    const o = await enter('PN-4', lang, viewport, (e) => { rest(e); e.bank = { turnip_juice: 894, tomato_juice: 788, bones: 510 }; e.depot = { used: 3, cap: 100, reserved: 0, chests: [], next: null, in: {}, names: {} }; e.hunt_settings = Object.assign({}, e.hunt_settings, { slots: [DRINK('turnip_juice', 45, 894)] }); }, quiet);
    if (await menu(o, 'storage')) {
      const W = '[data-hs-win="storage"] ', moved = () => sent(o.s, 'hr_bank_move').length;
      await wait(o.page, (w) => !!document.querySelector(w + '.stg [data-item="tomato_juice"]'), W); await shot(o.page, 'store-' + viewport.width + (lang || 'en'));
      if (viewport.height > 600) {
        const cut = await o.page.evaluate((w) => { const n = document.querySelector(w + '.stg-u-name > b'), b = document.querySelector(w + '.stg-unused > [data-hs-act="use-all"]'); return n && b && n.getClientRects().length ? { cut: n.scrollWidth - n.clientWidth, wide: b.getBoundingClientRect().width } : null; }, W);
        if (!cut || cut.cut > 1 || cut.wide < 300) o.say('the drink no hero uses reads ' + JSON.stringify(cut)); else await o.press(W + '.stg-unused > [data-hs-act="use-all"]');
      }
      const spot = await o.page.evaluate((w) => { const r = document.querySelector(w + '.stg [data-item="tomato_juice"]:not(.stg-unused *)').getBoundingClientRect(); return [r.left + 12, r.top + 12]; }, W), touch = await o.ctx.newCDPSession(o.page);
      await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: spot[0], y: spot[1] }] }); await o.page.waitForTimeout(800); await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await o.page.waitForTimeout(500);
      const list = await o.page.evaluate(() => [...document.querySelectorAll('.hw-menu [data-menu], .hw-menu button')].length);
      if (!list) o.say('a held finger opens no options'); if (moved()) o.say('a held finger moved the stack');
    }
    await o.ctx.close();
  }

  if (runs('PN-5')) for (const [viewport, lang] of [[UPRIGHT, ''], [SMALL, 'pt-BR']]) {
    const o = await enter('PN-5', lang, viewport, (e) => { rest(e); e.trade_jobs = tradeJobsFixture(e.now, { cooking: 12 }); e.job_then = { train: null, last: null }; e.job_queue = { max: 3, jobs: [], last: null };
      e.trade_jobs.job = { id: 'j1', recipe: 'ore_b0', name: 'Mine Copper Ore', face: 'copper_ore', trade: 'mining', count: 200, amount: 200, fee: 0, started_at: e.now, ends_at: new Date(Date.parse(e.now) + 69 * 60000).toISOString(), due: false, landed: { tries: 0, made: 0 } }; }, quiet);
    let n = 0; o.s.answer = { hr_job_queue_add: (b) => { o.s.env.job_queue.jobs.push({ id: 'q' + (++n), recipe: b.p_recipe, amount: b.p_amount }); return Object.assign({ ok: true }, o.s.next()); } };
    if (await menu(o, 'skills-trade')) {
      const W = '[data-hs-win="skills-trade"] ';
      await o.page.locator(W + '[data-hs-act="wtrade"][data-trade="cooking"]').tap(); await o.page.waitForTimeout(600); await o.page.locator(W + '.wk-job').first().tap(); await o.page.waitForTimeout(800);
      const add = W + '.wk-q-add';
      if (!await wait(o.page, (q) => { const e = document.querySelector(q); return !!e && !e.hidden && !e.disabled; }, add)) o.say('no Add to Queue on the board');
      else {
        for (let i = 0; i < 3; i++) { await o.page.locator(add).tap().catch(() => null); await o.page.waitForTimeout(700); }
        await shot(o.page, 'queue-' + viewport.width);
        const q = await o.page.evaluate((w) => { const all = [...document.querySelectorAll(w + '.wk-q-jobs > li')].map((e) => e.getBoundingClientRect()), x = [...document.querySelectorAll(w + '.wk-q-x')].map((e) => e.getBoundingClientRect()); return { jobs: all.length, row: new Set(all.map((r) => Math.round(r.top))).size, tall: Math.round(Math.min(...x.map((r) => r.height))), right: Math.round(Math.max(...all.map((r) => r.right)) - innerWidth) }; }, W);
        if (q.jobs !== 3 || q.row !== 1 || q.tall < 40 || q.right > 0) o.say('the jobs lined up: ' + JSON.stringify(q)); else await o.press(W + '.wk-q-x');
      }
    }
    await o.ctx.close();
  }

  if (runs('PN-6')) for (const [viewport, lang] of [[UPRIGHT, ''], [SMALL, 'pl-PL'], [SMALL, 'pt-BR']]) {
    const o = await enter('PN-6', lang, viewport, rest, quiet), W = '[data-hs-win="hunts"] ';
    if (await menu(o, 'hunts')) {
      if (!await wait(o.page, (w) => { const e = document.querySelector(w + '.hd-guide'); return !!e && e.getClientRects().length > 0; }, W, 3000)) { await o.page.locator(W + '.hw-hunt').first().tap(); await o.page.waitForTimeout(700); }
      await o.page.locator(W + '.hd-guide').tap();
      if (!await wait(o.page, (w) => document.querySelectorAll(w + '.dg-leaf h4').length > 2, W)) o.say('the Depth Guide never opened');
      else for (const tab of ['rewards', 'moves', 'records']) {
        await o.page.locator(W + '.dg-tab[data-tab="' + tab + '"]').tap(); await o.page.waitForTimeout(500); await shot(o.page, 'guide-' + tab + '-' + viewport.width + (lang || 'en'));
        await o.wide(W + '.dg'); await o.press(W + '.dg-tab[data-tab="' + tab + '"]'); await o.press(W + '.dg-back');
        const end = await o.page.evaluate((w) => { const b = document.querySelector(w + '.dg-book'), l = [...b.querySelectorAll('.dg-leaf')]; b.scrollTop = 1e5; const r = b.getBoundingClientRect(); return { leaves: l.filter((x) => x.offsetHeight > 60).length, under: Math.round(l.at(-1).lastElementChild.getBoundingClientRect().bottom - r.bottom), one: Math.round(l[0].getBoundingClientRect().left) === Math.round(l[1].getBoundingClientRect().left) }; }, W);
        if (end.leaves !== 2 || end.under > 1 || !end.one) o.say(tab + ' is not read to its end: ' + JSON.stringify(end));
      }
      await o.page.locator(W + '.dg-back').tap().catch(() => null); await o.page.waitForTimeout(400);
      if (await o.page.locator(W + '.dg').count()) o.say('Close leaves the guide up');
    }
    await o.ctx.close();
  }

  if (runs('PN-7')) for (const [viewport, lang] of [[UPRIGHT, ''], [SMALL, 'pl-PL'], [SMALL, 'pt-BR']]) {
    const o = await enter('PN-7', lang, viewport, (e) => { rest(e); e.equipment = { weapon: 'bronze_sword' }; e.inventory = { iron_sword: 1, bones: 3 }; }, quiet), W = '[data-hs-win="inventory"] ';
    await wait(o.page, () => !!document.querySelector('.ph-hearth .hi-medal')); await o.page.locator('.ph-base [data-win="inventory"]').tap();
    if (!await wait(o.page, (w) => !!document.querySelector(w + '.hw-pocket[data-item="iron_sword"]'), W)) o.say('CONTROL no sword in the bag');
    else {
      await o.page.waitForTimeout(500); await o.page.locator(W + '.hw-pocket[data-item="iron_sword"]').tap(); await o.page.waitForTimeout(600);
      const say = await o.page.evaluate(() => { const b = [...document.querySelectorAll('[data-hs-act="pair"]')].find((e) => e.getClientRects().length); if (b) b.click(); return !!b; });
      if (!say || !await wait(o.page, () => !!document.querySelector('.pv-table'))) o.say('CONTROL no comparison opened');
      else {
        await o.page.waitForTimeout(500); await shot(o.page, 'pair-' + viewport.width + (lang || 'en'));
        await o.wide('.pv-scroll');
        const lay = await o.page.evaluate(() => { const r = document.querySelector('.pv-win').getBoundingClientRect(), s = document.querySelector('.pv-scroll'); return { sheet: Math.round(r.left) === 0 && Math.round(r.right) === innerWidth && Math.round(r.bottom) === innerHeight && r.top > 30, over: s.scrollWidth - s.clientWidth }; });
        if (!lay.sheet || lay.over > 1) o.say('the comparison ' + JSON.stringify(lay));
        await o.page.touchscreen.tap(viewport.width / 2, 12); await o.page.waitForTimeout(400);
        if (await o.page.locator('.pv-over').count()) o.say('a press above leaves the comparison up');
      }
    }
    await o.ctx.close();
  }

  if (runs('PN-8')) for (const [viewport, lang] of [[UPRIGHT, ''], [SMALL, 'pt-BR']]) {
    const o = await enter('PN-8', lang, viewport, rest, quiet);
    /* the choice's own markup (talents/iron-side.js choice) in a page of Talents: this stub hero has no first Level up to come to it by */
    await wait(o.page, () => !!document.querySelector('.ph-hearth .hi-medal'));
    const lay = await o.page.evaluate(async () => {
      const root = document.documentElement, seen = async (href) => new Promise((ok) => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href; l.onload = l.onerror = ok; document.head.append(l); });
      for (const f of ['iron-talents', 'phone-lists', 'phone-pages']) await seen('/src/styles/' + f + '.css');
      root.setAttribute('data-ph-page', 'talents');
      const one = (name, kind, rows) => '<button type="button" class="ik-panel itl-choice is-nums"><img src="data:," alt="" width="32" height="32"><span><b>' + name + '</b><small>' + kind + '</small></span><span class="itl-nums">' + rows.map(([l, v]) => '<span><small>' + l + '</small><em>' + v + '</em></span>').join('') + '</span><span class="itl-ult"><img src="data:," alt="" width="40" height="40"><b>Desmoronamento</b><small>Derruba os inimigos ao redor</small></span></button>';
      const host = document.createElement('div'); host.className = 'itl'; host.style.cssText = 'position:absolute;left:14px;right:14px;top:60px';
      host.innerHTML = '<div class="itl-three">' + one('Deslizamento', 'Dano em Área', [['Dano em Área', '+32%'], ['Recarga de Contra-ataque', '−20%']]) + one('Cerco', 'Alvo Único', [['Dano Primário', '+20%'], ['Dano Recebido', '+20%']]) + one('Bigorna', 'Resistência', [['Dano Recebido', '−19%'], ['Vida Máxima', '+10%']]) + '</div>';
      document.querySelector('#panel-world').append(host); await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))); root.setAttribute('data-ph-page', 'talents');   // (the HUD writes its own page there on a paint)
      const c = [...host.querySelectorAll('.itl-choice')].map((e) => e.getBoundingClientRect());
      return { row: new Set(c.map((r) => Math.round(r.top))).size, right: Math.round(c[2].right - innerWidth), cut: [...host.querySelectorAll('b, small, em')].filter((e) => { const r = e.getBoundingClientRect(), p = e.closest('.itl-choice').getBoundingClientRect(); return r.left < p.left - 1 || r.right > p.right + 1; }).map((e) => e.textContent), over: [...host.querySelectorAll('.itl-choice')].some((e) => e.children[0].getBoundingClientRect().bottom > e.children[1].firstElementChild.getBoundingClientRect().top + 1) };
    });
    const framed = await o.page.evaluate(async () => { const { phonePage } = await import('/src/render/phone-look.js'); return ['recruit', 'cache', 'configure-action', 'away'].filter((id) => !phonePage(document, id) || phonePage(document.implementation.createHTMLDocument(''), id)); });
    if (framed.length) o.say('no page on a phone, or one on a computer: ' + framed.join(', '));
    await shot(o.page, 'trees-' + viewport.width);
    if (lay.row !== 1 || lay.right > 0 || lay.cut.length || lay.over) o.say('the three trees: ' + JSON.stringify(lay));
    await o.ctx.close();
  }

  if (runs('PN-10')) for (const [viewport, lang] of [[UPRIGHT, ''], [SMALL, 'pl-PL'], [SMALL, 'pt-BR']]) {
    const o = await enter('PN-10', lang, viewport, (e) => { rest(e); e.danger = { risk: 'bold', limit: 50, held: Object.fromEntries(Object.keys(DANGER_GROUNDS).map((k) => [k, 2])), deepest: {}, deaths: {} }; }, quiet), W = '[data-hs-win="hunts"] ';
    if (await menu(o, 'hunts')) {
      if (!await wait(o.page, (w) => { const e = document.querySelector(w + '.hf-risk-go'); return !!e && e.getClientRects().length > 0; }, W, 3000)) { await o.page.locator(W + '.hw-hunt').first().tap(); await o.page.waitForTimeout(700); }
      if (!await wait(o.page, (w) => { const e = document.querySelector(w + '.hf-pen'); return !!e && e.getClientRects().length > 0; }, W, 6000)) o.say('CONTROL what a death takes is not up at Depth 50');
      else {
        await shot(o.page, 'limit-' + viewport.width + (lang || 'en')); await o.wide(W + '.hf-risk'); for (const q of ['.hf-risk-go', '.hw-limit .hh-seg', '.hw-limit input']) await o.press(W + q, 38); await o.press(W + '.hw-hunt-enter');
        const lay = await o.page.evaluate((w) => { const box = (q) => document.querySelector(w + q).getBoundingClientRect(), order = ['.hf-risks', '.hw-limit', '.hf-pen', '.hd-depth'].map(box); return { down: order.every((r, i) => !i || r.top >= order[i - 1].bottom - 1), page: Math.round(box('.hw-hd-foot').top - box('.hw-hd-page').top) }; }, W);
        if (!lay.down || lay.page < viewport.height * 0.36) o.say('the Overview: ' + JSON.stringify(lay));
      }
    }
    await o.ctx.close();
  }

  if (runs('PN-26')) for (const lang of ['', 'pt-BR', 'pl-PL']) {
    const o = await enter('PN-26', lang, { width: 360, height: 640 }, null, quiet);
    await wait(o.page, () => !!document.querySelector('.ph-hearth .hi-medal')); await o.page.waitForTimeout(400); await shot(o.page, 'names-360' + (lang || 'en'));
    const n = await o.page.evaluate(() => [...document.querySelectorAll('.ph-nav > span')].map((e) => { const r = document.createRange(); r.selectNodeContents(e); const b = r.getBoundingClientRect(); return { name: e.textContent, left: b.left, right: b.right }; }).sort((a, b) => a.left - b.left));
    if (n.length !== 4) o.say('CONTROL ' + n.length + ' names stand along the bottom');
    n.forEach((x, i) => { if (x.left < 2 || x.right > 358 || (i && x.left - n[i - 1].right < 3)) o.say(x.name + ' stands ' + (i ? Math.round(10 * (x.left - n[i - 1].right)) / 10 + ' px after ' + n[i - 1].name : 'at the edge')); });
    await o.ctx.close();
  }

  /* held sideways (an outside checker, 2027-01-01): Party's tabs in reach; a lesson's name clear of Skip Tutorial; folded, a lesson over a hero's sheet stays a line */
  if (runs('PN-27')) for (const lang of ['', 'pt-BR', 'pl-PL']) {
    const o = await enter('PN-27', lang, { width: 734, height: 343 }, (e) => { e.hunt.hunt_id = 'millrace_sewer'; e.quests = { claimed: FIRST_STEPS.slice(0, 2).map((q) => q.id), open: [{ id: FIRST_STEPS[2].id, done: false, gives: [] }], led: true }; }), at = lang || 'en';
    if (!await wait(o.page, () => !!document.querySelector('.ph-hearth .hi-medal') && !!document.querySelector('.is-hunt-topbar > .hs-pointer:not(.is-min) .hs-coach-min'))) o.say('CONTROL no lesson came with the fight');
    else {
      const said = await o.page.evaluate(() => {
        const c = document.querySelector('.is-hunt-topbar > .hs-pointer'), b = c.querySelector('.hs-coach-title'), got = c.querySelector('.hs-coach-got'), r = document.createRange(), was = b.textContent;
        if (got) got.classList.remove('hs-coach-got'); if (got) got.hidden = true; b.textContent = { pt: 'A Primeira Caçada', pl: 'Pierwsze polowanie' }[document.documentElement.lang.slice(0, 2)] || 'The First Hunt';
        r.selectNodeContents(b); const t = r.getBoundingClientRect(), off = c.querySelector('.hs-coach-off').getBoundingClientRect(), into = Math.round(t.right - off.left), line = t.bottom > off.top && t.top < off.bottom;
        b.textContent = was; if (got) { got.classList.add('hs-coach-got'); got.hidden = false; } return { into, line };
      });
      if (said.line && said.into > 0) o.say('a lesson\'s name lies ' + said.into + ' px under Skip Tutorial');
      await o.page.evaluate(() => document.querySelector('.is-hunt-topbar > .hs-pointer .hs-coach-min').click()); await o.page.waitForTimeout(300);
      await o.page.locator('.ph-face').first().tap(); await o.page.waitForTimeout(600); await shot(o.page, 'folded-' + at);
      const tip = await o.page.evaluate(() => { const e = document.querySelector('.is-hunt-topbar > .hs-pointer.is-min'); return { up: document.documentElement.dataset.sheet, tall: e ? Math.round(e.getBoundingClientRect().height) : -1 }; });
      if (tip.up !== 'hero' || tip.tall < 0 || tip.tall > 70) o.say('a folded lesson over a hero\'s sheet: ' + JSON.stringify(tip));
      await o.page.evaluate(() => document.documentElement.removeAttribute('data-sheet'));
      if (await menu(o, 'hunt-party')) {
        await wait(o.page, () => document.querySelectorAll('[data-hs-win="hunt-party"] .so-tabs [role="tab"]').length > 2); await o.page.waitForTimeout(400); await shot(o.page, 'party-' + at);
        const tabs = await o.page.evaluate(() => { const box = document.querySelector('[data-hs-win="hunt-party"] .so-tabs').getBoundingClientRect(); return [...document.querySelectorAll('[data-hs-win="hunt-party"] .so-tabs [role="tab"]')].filter((e) => { const r = e.getBoundingClientRect(); return !(r.width > 40 && e.scrollWidth <= e.clientWidth + 1 && r.left >= box.left - 1 && r.right <= Math.min(box.right, innerWidth) + 1); }).map((e) => e.textContent.trim()); });
        if (await o.page.evaluate(() => document.querySelectorAll('[data-hs-win="hunt-party"] .so-tabs [role="tab"]').length) < 3) o.say('CONTROL Party has no tabs');
        if (tabs.length) o.say('Party\'s tabs out of reach: ' + tabs.join(', '));
      }
    }
    await o.ctx.close();
  }

  if (runs('PN-25')) for (const [viewport, lang] of [[{ width: 734, height: 343 }, ''], [{ width: 734, height: 343 }, 'pl-PL'], [UPRIGHT, 'pt-BR']]) {
    const o = await enter('PN-25', lang, viewport, (e) => { rest(e); e.quests = { claimed: STEPS.slice(0, -1), open: [{ id: LAST, done: false, gives: PAYS }], led: true }; e.trade_jobs = tradeJobsFixture(e.now, { cooking: 1 });
      e.trade_jobs.job = { id: 'j1', recipe: 'meal_b0', name: 'Cook Shrimp', face: 'cooked_shrimp', trade: 'cooking', count: 20, amount: 20, fee: 0, started_at: e.now, ends_at: new Date(Date.parse(e.now) + 60 * 60000).toISOString(), due: false, landed: { tries: 0, made: 0 } }; }), stop = '[data-hs-win="hunts"] [data-hs-act="stop-jobs"]';
    if (await menu(o, 'hunts')) {
      if (!await wait(o.page, (q) => { const b = document.querySelector(q); return !!b && b.hasAttribute('data-coach-ring'); }, stop, 9000)) o.say('CONTROL the lesson points at no Stop Job');
      await o.page.waitForTimeout(600); await shot(o.page, 'stop-' + viewport.width + (lang || 'en')); await o.press(stop, 28);
      /* ...and what stops the hunt is read whole: in Polish its last line was under the page (an outside checker, 2027-01-01) */
      const why = await o.page.evaluate((q) => { const p = document.querySelector(q).parentElement.querySelector('.hw-enter-why').getBoundingClientRect(), f = document.querySelector('.hw-hd-foot').getBoundingClientRect(); return { top: Math.round(p.top - f.top), low: Math.round(Math.min(f.bottom, innerHeight) - p.bottom) }; }, stop);
      if (why.top < 0 || why.low < 0) o.say('the words that stop the hunt are cut: ' + JSON.stringify(why));
    }
    await o.ctx.close();
  }

  if (runs('PN-24')) for (const [viewport, lang] of [[UPRIGHT, ''], [{ width: 734, height: 343 }, 'pl-PL']]) {
    const o = await enter('PN-24', lang, viewport, (e) => { fell([])(e); e.hunt.session.tally.loot = { bones: 9, cooked_shrimp: 4, turnip_juice: 7 }; e.pieces.pieces = []; Object.assign(e.inventory, { [CACHE]: 1, bones: 9 }); }, quiet), W = '[data-hs-win="inventory"] ';
    o.s.answer = { hr_cache_quote: () => ({ ok: true, caches: { [CACHE]: { fee: 1314, coin: 530 } }, offer: null, day: { done: 0, max: 60 }, press: 15 }) };
    const bag = async () => { await o.page.locator('.ph-base [data-win="inventory"]').tap(); await o.page.waitForTimeout(900); };
    await bag(); await o.page.locator(W + '[data-item="' + CACHE + '"]').first().tap(); await o.page.waitForTimeout(700);
    await shot(o.page, 'box-' + viewport.width);
    await o.page.touchscreen.tap(viewport.width > 600 ? 420 : 60, viewport.width > 600 ? 8 : 24); await o.page.waitForTimeout(500); await o.page.locator('.ph-hearth').tap(); await o.page.waitForTimeout(700); await bag(); await shot(o.page, 'bag-again-' + viewport.width);
    if (!await o.page.evaluate((w) => { const c = document.querySelector(w + '.iv-cells'), i = document.querySelector(w + '.iv-item.is-on'); return !i && !!c && c.getBoundingClientRect().bottom > 200; }, W)) o.say('opened again, Inventory is not on the bag');
    await o.page.locator(W + '[data-hs-act="tab"][data-tab="hunt"]').first().tap(); await o.page.waitForTimeout(700); await shot(o.page, 'loot-' + viewport.width);
    const l = await o.page.evaluate((w) => { const rows = [...document.querySelectorAll(w + '.hw-loot-row')], well = document.querySelector(w + '.iv-well').getBoundingClientRect(), first = rows[0] && rows[0].getBoundingClientRect(), of = (q) => rows[0].querySelector(q).getBoundingClientRect();
      return first ? { rows: rows.length, cut: Math.round(Math.max(0, first.bottom - well.bottom)), beside: of('select').left >= of('.hw-loot-name').right - 1, tabs: innerWidth > 600 && [...document.querySelectorAll(w + '.iv-tabs')].some((e) => e.getClientRects().length) } : { rows: 0 }; }, W);
    if (!l.rows || l.cut || !l.beside || l.tabs) o.say('Hunt Loot stands ' + JSON.stringify(l)); else { await o.press(W + '.hw-loot-row select', 40); await o.wide(W + '.hw-loot'); }
    await o.ctx.close();
  }

  if (runs('PN-23')) for (const [viewport, lang] of [[UPRIGHT, 'pt-BR'], [SMALL, 'pl-PL'], [{ width: 734, height: 343 }, '']]) {
    const o = await enter('PN-23', lang, viewport, rest, { ...quiet, answer: { hr_inspect: (b) => (typeof profile === 'function' ? profile(b) : profile) } }), W = '[data-hs-win="inspect"] ';
    await wait(o.page, () => !!document.querySelector('.ph-hearth .hi-medal'));
    await o.page.evaluate(() => { const b = document.querySelector('[data-hs-open="inventory"]'), c = b.cloneNode(true); c.setAttribute('data-hs-open', 'inspect'); b.after(c); c.click(); c.remove(); });
    if (!await wait(o.page, (w) => document.querySelectorAll(w + '.so-gear').length > 3, W, 20000)) o.say('CONTROL no profile stands');
    else {
      await o.page.waitForTimeout(500); await shot(o.page, 'profile-' + viewport.width); await o.press(W + '.so-foot > button');
      const r = await o.page.evaluate((w) => { const q = (s) => document.querySelector(w + s), hero = q('.so-stand > .so-hero').getBoundingClientRect(), arch = q('.ic-niche').getBoundingClientRect(), row = q('.so-pf-b .ik-row').getBoundingClientRect(), name = q('.ph-hero');
        return { feet: Math.round(hero.bottom - 8 - arch.bottom), size: Math.round(hero.height), beside: row.left >= arch.right, named: name ? name.textContent : '' }; }, W);
      if (r.size < 192 || r.feet > 16 || !r.beside || r.named) o.say('the profile stands ' + JSON.stringify(r));
    }
    await o.ctx.close();
  }

  if (runs('PN-28')) {
    const o = await enter('PN-28', '', UPRIGHT, rest, quiet), at = '[data-hs-win="report-player"] .sm-none';
    if (await menu(o, 'settings')) {
      await o.page.locator('.ph-hearth').tap(); await o.page.waitForTimeout(400); await o.page.locator('.ph-base [data-win="menu"]').tap(); await o.page.waitForTimeout(500); await shot(o.page, 'menu-pictures');
      const r = await o.page.evaluate(() => { const by = new Map(); for (const c of document.querySelectorAll('.ph-menu .ph-cell')) { const p = c.querySelector('.ph-pic').innerHTML; by.set(p, (by.get(p) || []).concat(c.querySelector('b').textContent)); } return [...by.values()]; });
      if (r.flat().length < 12) o.say('CONTROL the menu reads ' + JSON.stringify(r)); for (const two of r.filter((x) => x.length > 1)) o.say('one picture for ' + two.join(' and '));
      await o.page.evaluate(() => { const b = document.createElement('button'); b.setAttribute('data-hs-open', 'report-player'); document.querySelector('.hs-launchers').appendChild(b); b.click(); b.remove(); });
      const words = await wait(o.page, (q) => { const e = document.querySelector(q + ':last-of-type'); return e && e.textContent; }, at) ? await o.page.evaluate(() => document.querySelector('[data-hs-win="report-player"] .sm-rp-end').textContent) : '';
      if (!/Hold a player/.test(words) || /Right-click/.test(words)) o.say('how to report reads ' + JSON.stringify(words));
    }
    await o.ctx.close();
  }

  if (runs('PN-22')) for (const [viewport, lang] of [[UPRIGHT, ''], [{ width: 734, height: 343 }, 'pt-BR']]) {
    const o = await enter('PN-22', lang, viewport, rest, quiet), W = '[data-hs-win="settings"] ';
    if (await menu(o, 'settings')) {
      const list = () => o.page.evaluate((w) => ({ pages: [...document.querySelectorAll(w + '.si-cat')].map((e) => e.getAttribute('data-cat')), heads: document.querySelectorAll(w + '.si-sec').length, rows: [...document.querySelectorAll(w + '.si-page [data-sid]')].map((e) => e.getAttribute('data-sid')), keys: document.querySelectorAll(w + '.si-key').length }), W);
      const r = await list(); await shot(o.page, 'settings-' + viewport.width);
      if (!r.pages.includes('interface') || !r.rows.includes('ui.tips')) o.say('CONTROL Settings reads ' + JSON.stringify(r));
      if (r.pages.some((p) => p === 'hud' || p === 'controls') || r.heads !== 1 || r.rows.includes('ui.windowOpacity')) o.say('Settings offers what a phone has not: ' + JSON.stringify(r));
      await o.page.evaluate((w) => { const e = document.querySelector(w + '[data-hs-act="search"]'); e.value = 'a'; e.dispatchEvent(new Event('input', { bubbles: true })); }, W); await o.page.waitForTimeout(500);
      const f = await o.page.evaluate((w) => [...document.querySelectorAll(w + '.si-page [data-cat]')].map((e) => e.getAttribute('data-cat')), W), g = await list();
      if (!f.length && !g.rows.length) o.say('CONTROL the search finds nothing'); if (f.includes('hud') || g.keys || g.rows.includes('ui.windowOpacity')) o.say('the search finds ' + JSON.stringify([f, g]));
    }
    await o.ctx.close();
  }

  if (runs('PN-21')) for (const [viewport, lang] of [[UPRIGHT, ''], [SMALL, 'pl-PL'], [{ width: 734, height: 343 }, 'pt-BR']]) {
    const four = (e) => { rest(e); e.arena = { open: true }; e.hero_slots = [0, 1, 2, 3]; e.account = Object.assign({}, e.account, { max_concurrent: 4 }); }, mine = (best) => ({ left: 3, best, slot: 0, place: 4, grp: 'low' }), soon = new Date(Date.now() + 3e8).toISOString();
    const o = await enter('PN-21', lang, viewport, four, { ...quiet, names: ['Bram', 'Mira', 'Wren', 'Cass'], each: four, answer: { hr_arena: () => ({ ok: true, party: null, opponents: [], fights: [], met: [] }), hr_arena_ranked: () => ({ ok: true, me: null, top: [], ends: Date.now() + 8.64e7 }),
      hr_boss_trials: (b) => ({ ok: true, board: (b && b.p_board) || 'damage', group: 'low', my_group: 'low', boss: 'chief_coppercap', next: 'rat_king', ends_at: soon, day_ends_at: soon, total: 12, mine: { damage: mine(78000), absorbed: mine(null), healing: mine(null) }, top: Array.from({ length: 12 }, (_, i) => ({ place: i + 1, score: 90000 - i * 4000, name: 'Brannoch', mine: i === 3, look: null })) }) } });
    await wait(o.page, () => !!document.querySelector('.ph-hearth .hi-medal'));
    /* its door is the town's (the Arena) or the Tower's (the Trials): asked for by its id here */
    for (const [id, full, press, parts] of [['arena', '.ar-hero', '.ar-foot > button', '.ar-top .ik-tab, .ar-opts > button'], ['trials', '.trl-rk', '.trl-do > button', '.trl-room, .trl-job, .trl-right .ik-tab, .trl-pay .ik-row']]) {
      await o.page.evaluate((i) => { const b = document.querySelector('[data-hs-open="inventory"]'), c = b.cloneNode(true); c.setAttribute('data-hs-open', i); b.after(c); c.click(); c.remove(); }, id);
      const W = '[data-hs-win="' + id + '"] ';
      if (!await wait(o.page, (q) => { const e = document.querySelector(q); return !!e && e.getClientRects().length > 0; }, W + full, 20000)) { o.say('CONTROL ' + id + ' did not open'); continue; }
      await o.page.waitForTimeout(500); await shot(o.page, id + '-' + viewport.width);
      await o.press(W + press); await o.wide(W + (id === 'arena' ? '.ar' : '.trl-in'));
      /* each part, brought to the middle of the page: whole on it, and nothing over it */
      const bad = await o.page.evaluate(([q, w]) => [...document.querySelectorAll(q.split(', ').map((x) => w + x).join(','))].filter((e) => { if (e.closest('[hidden]')) return false; if (!e.getClientRects().length) return e.matches('.trl-room'); e.scrollIntoView({ block: 'center' });
        const r = e.getBoundingClientRect(), at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return r.left < 0 || r.right > innerWidth || !at || !(e.contains(at) || at.contains(e)); }).map((e) => (e.textContent || e.title || e.className).slice(0, 30)), [parts, W]);
      if (bad.length) o.say(id + ' hides ' + bad.join(' | '));
    }
    await o.ctx.close();
  }

  if (runs('PN-20')) for (const [viewport, lang] of [[UPRIGHT, ''], [SMALL, 'pt-BR'], [{ width: 734, height: 343 }, 'pl-PL']]) {
    const o = await enter('PN-20', lang, viewport, (e) => { rest(e); e.hunts_seen = { millrace_sewer: 1 }; }, quiet), at = viewport.width + (lang || 'en');
    if (await menu(o, 'hunts')) {
      if (!await wait(o.page, () => { const c = document.querySelector('.hw-hunt[data-hunt="mill_cellar"]'); if (c && c.getAttribute('aria-selected') !== 'true') c.click(); const b = document.querySelector('[data-hs-win="hunts"] [data-replay]'); return !!b && !b.disabled && b.getClientRects().length > 0; })) { await shot(o.page, 'again-none-' + at); o.say('CONTROL Hunts offers no Replay Tutorial'); }
      else {
        await o.press('[data-hs-win="hunts"] [data-replay]'); await o.page.locator('[data-hs-win="hunts"] [data-replay]').tap(); let n = 0;
        for (; n < 20 && await wait(o.page, () => !!document.querySelector('.hs-pointer[data-tutorial^="again_"] [data-hs-act="coach-got"]'), null, 2500); n++) {
          await o.page.waitForTimeout(250); if (n === 0 || n === 3 || n === 8) await shot(o.page, 'again-' + n + '-' + at);
          const r = await o.page.evaluate(() => { const c = document.querySelector('.hs-pointer'), b = c.getBoundingClientRect(), f = document.querySelector('.ph-base').getBoundingClientRect(), t = c.querySelector('.hs-coach-text'); return { top: Math.round(b.top), left: Math.round(b.left), right: Math.round(innerWidth - b.right), over: Math.round(b.bottom - (f.height >= innerHeight ? innerHeight : f.top)), cut: t ? t.scrollHeight - t.clientHeight : 0 }; });
          if (r.top < 0 || r.left < 0 || r.right < 0 || r.over > 0 || r.cut > 1) o.say('page ' + (n + 1) + ' stands ' + JSON.stringify(r));
          await o.press('.hs-pointer [data-hs-act="coach-got"]', 34); await o.page.evaluate(() => document.querySelector('.hs-pointer [data-hs-act="coach-got"]').click()); await o.page.waitForTimeout(250);
        }
        if (n !== 13) o.say('the tutorial played again has ' + n + ' pages');
      }
    }
    await o.ctx.close();
  }

  if (runs('PN-19')) for (const [viewport, lang] of [[UPRIGHT, 'pl-PL'], [{ width: 734, height: 343 }, '']]) {
    const o = await enter('PN-19', lang, viewport, null, quiet), base = () => wait(o.page, () => !!document.querySelector('.ph-hearth .hi-medal'));
    await base();
    for (const page of ['', 'shop']) {
      if (page) { await o.ctx.setOffline(false); await o.page.waitForTimeout(400); if (!await menu(o, page)) break; }
      await o.ctx.setOffline(true);
      if (!await wait(o.page, () => { const e = document.querySelector('.conn-line'); return !!e && !e.hidden && e.getClientRects().length > 0; })) { o.say('CONTROL nothing says the connection is gone'); break; }
      await o.page.waitForTimeout(400); await shot(o.page, 'offline-' + viewport.width + page);
      const r = await o.page.evaluate(() => { const l = document.querySelector('.conn-line').getBoundingClientRect(), b = document.querySelector('.ph-base').getBoundingClientRect(); return { gap: Math.round((b.height >= innerHeight ? innerHeight : b.top) - l.bottom), left: Math.round(l.left), right: Math.round(innerWidth - l.right), on: [...document.querySelectorAll(document.documentElement.hasAttribute('data-ph-page') ? '.ph-base button' : '.ph-acts > button, .ph-base button')].filter((e) => { const q = e.getBoundingClientRect(); return q.width && q.top < l.bottom - 1 && q.bottom > l.top + 1 && q.left < l.right && q.right > l.left; }).map((e) => Math.round(l.bottom - e.getBoundingClientRect().top)).join() }; });
      if (r.gap < 0 || r.on || r.gap > (page ? 24 : 110) || r.left < 0 || r.right < 0) o.say('the line that says it stands ' + JSON.stringify(r) + (page ? ' on ' + page : ' in the hunt'));
    }
    await o.ctx.close();
  }

  if (runs('PN-18')) for (const [viewport, lang] of [[UPRIGHT, ''], [SMALL, 'pl-PL']]) {
    const o = await enter('PN-18', lang, viewport, null, quiet);
    if (await menu(o, 'hunt-party')) {
      await wait(o.page, () => document.querySelectorAll('[data-hs-win="hunt-party"] .so-seat .ik-bar').length > 0, null, 15000); await o.page.waitForTimeout(400); await shot(o.page, 'party-' + viewport.width + (lang || 'en'));
      const r = await o.page.evaluate(() => { const w = '[data-hs-win="hunt-party"] ', n = (q) => [...document.querySelectorAll(q)].filter((e) => e.getClientRects().length).length, h = document.querySelector(w + '.ph-hero');
        return { seats: n(w + '.so-seat'), bars: n(w + '.so-seat .ik-bar'), leave: n(w + '[data-hs-act="so-home"]'), drawn: document.querySelectorAll(w + '.so-seat .ik-bar').length, faces: n('.ph-face .ph-gauge'), name: h ? h.textContent : '' }; });
      if (!r.seats || !r.drawn || !r.faces) o.say('CONTROL the party reads ' + JSON.stringify(r)); else if (r.bars || r.leave || r.name) o.say('said twice: ' + JSON.stringify(r));
      await o.wide('[data-hs-win="hunt-party"] .so');
    }
    await o.ctx.close();
  }

  if (runs('PN-17')) {
    const o = await enter('PN-17', '', UPRIGHT, null);
    if (await menu(o, 'shop')) {
      const r = await o.page.evaluate(async () => {
        const { ringCoach } = await import(performance.getEntriesByType('resource').find((e) => /launcher-coach\.js/.test(e.name)).name), root = document.documentElement, cs = { read: () => null, slot: 0 };
        const at = () => { const e = ringCoach({ doc: document, character: cs, wm: { isOpen: () => false } }, { id: 'planted', rings: ['[data-hs-widget="party"] .hp-m'] }, [document.body]); if (e) e.removeAttribute('data-coach-ring'); return e ? e.className : ''; };
        const page = root.getAttribute('data-ph-page'), up = at(); root.removeAttribute('data-ph-page'); const down = at(); if (page) root.setAttribute('data-ph-page', page); return { page, up, down };
      });
      if (r.page !== 'shop' || r.up || !/ph-face/.test(r.down)) o.say('the ring with its card out of sight: ' + JSON.stringify(r));
    }
    await o.ctx.close();
  }

  if (runs('PN-16')) for (const [viewport, lang] of [[UPRIGHT, ''], [SMALL, 'pl-PL'], [SMALL, 'pt-BR']]) {
    const o = await enter('PN-16', lang, viewport, (e) => { rest(e); towerWorld()(e); }, quiet), W = '[data-hs-win="tower"] ', P = W + '.bt-pane:not([hidden]) ';
    if (await menu(o, 'tower')) {
      await o.page.locator(W + '.ik-tab[data-tab="catacomb"]').tap();
      if (!await wait(o.page, (p) => { const e = document.querySelector(p + '.bt-wing'); return !!e && e.getClientRects().length > 0; }, P)) o.say('CONTROL no wings on the Catacombs');
      else {
        await o.page.waitForTimeout(700); await shot(o.page, 'cata-' + viewport.width + (lang || 'en')); await o.wide(P.trim()); await o.press(P + '.bt-wing'); await o.press(P + '.bt-go', 34);
        await o.page.evaluate((p) => { document.querySelector(p).scrollTop = 1e5; }, P.trim()); await o.page.waitForTimeout(300); await shot(o.page, 'cata-end-' + viewport.width + (lang || 'en'));
        const lay = await o.page.evaluate((p) => { const q = (x) => document.querySelector(p + x).getBoundingClientRect(); return { over: Math.round(q('.bt-keys').bottom - q('.hw-after').top), end: Math.round(q('.hw-after').bottom - q('.bt-start').top) }; }, P);
        if (lay.over > 1 || lay.end > 1) o.say('the foot lies over the page: ' + JSON.stringify(lay)); await o.page.locator(P + '.bt-keys button').first().scrollIntoViewIfNeeded(); await o.press(P + '.bt-keys button'); await o.press(W + '.bt-story-link', 24);
        await o.page.locator(P + '.bt-wing[data-wing="bone"]').tap(); await o.page.waitForTimeout(400);
        if (!await o.page.evaluate((p) => document.querySelector(p + '.bt-wing[data-wing="bone"]').getAttribute('aria-checked') === 'true', P)) o.say('a wing tapped is not picked');
      }
    }
    await o.ctx.close();
  }

  if (runs('PN-9')) for (const [viewport, lang] of [[UPRIGHT, ''], [SMALL, 'pl-PL'], [SMALL, 'pt-BR']]) {
    const o = await enter('PN-9', lang, viewport, (e) => { rest(e); e.tower = chestSection({ now: e.now, held: { bronze: 3, silver: 1 }, dry: { tower: 1 }, opened: { tower: 2 }, stokes: { bronze: 1 }, cinders: { bag: 900, storage: 340 } }); }, quiet), W = '[data-hs-win="tower"] ';
    if (await menu(o, 'tower')) {
      if (!await wait(o.page, (w) => { const b = document.querySelector(w + '.bt-pane:not([hidden]) .bt-go'); return !!b && b.getClientRects().length > 0 && document.querySelectorAll(w + '.bt-side .ik-row').length > 5; }, W, 20000)) { o.say('CONTROL the Tower never drew its climb'); await o.ctx.close(); continue; }
      await shot(o.page, 'tower-' + viewport.width + (lang || 'en')); await o.press(W + '.bt-go', 34);
      const climb = await o.page.evaluate((w) => { const p = document.querySelector(w + '.bt-pane:not([hidden])'), box = (q) => p.querySelector(q).getBoundingClientRect(), over = Math.round(box('.bt-side').bottom - box('.hw-after').top); p.scrollTop = 1e5; return { over, end: Math.round(box('.hw-after').bottom - box('.bt-start').top), high: Math.round(p.querySelector('.bt-shaft').offsetHeight) }; }, W);
      if (climb.over > 1 || climb.end > 1 || (viewport.height < 600 && climb.high > 110)) o.say('the climb\'s page: ' + JSON.stringify(climb));
      await o.press(W + '.bt-go', 34);
      await o.page.locator(W + '.ik-tab[data-tab="chest"]').tap();
      if (!await wait(o.page, (w) => document.querySelectorAll(w + '.ic-key').length > 3, W)) o.say('CONTROL no keys on the Hearth Chest');
      else {
        await o.page.waitForTimeout(700); await shot(o.page, 'chest-' + viewport.width + (lang || 'en')); await o.wide(W + '.ic-cols'); await o.press(W + '.ic-key');
        const c = await o.page.evaluate((w) => { const l = document.querySelector(w + '.ic-left').getBoundingClientRect(), r = document.querySelector(w + '.ic-right').getBoundingClientRect(); return { wide: Math.round(Math.min(l.width, r.width)), under: l.top >= r.bottom - 1 }; }, W);
        if (c.wide < innerWide(viewport) || !c.under) o.say('the Hearth Chest\'s two halves: ' + JSON.stringify(c));
        /* one chest is opened: the light on it, its presses, then what it held, each inside the page */
        o.s.answer = { hr_chest_open: () => ({ ok: true, cinders_spent: 150, haul: { tower_cinders: 150, temper_salts: 45, cooked_shrimp: 60, fowling_bow: 1 }, opens: [{ stokes: 1, chance_ppm: 748000, weapon: 'fowling_bow', family: 'bow' }], stored: {} }) };
        await o.press(W + '[data-hs-act="ic-open"]', 40); await o.page.locator(W + '[data-hs-act="ic-open"]').tap();
        if (!await wait(o.page, (w) => { const e = document.querySelector(w + '.ic-say > b'); return !!e && e.getClientRects().length > 0; }, W, 14000)) { await shot(o.page, 'chest-stuck-' + viewport.width); o.say('CONTROL the chest never opened'); }
        else {
          await o.page.waitForTimeout(900); await shot(o.page, 'chest-found-' + viewport.width + (lang || 'en')); await o.wide(W + '.ic-chest'); await o.press(W + '[data-hs-act="ic-next"]', 40);
          if (await o.page.evaluate((w) => document.querySelector(w + '.ic-cols').getClientRects().length > 0, W)) o.say('the keys stand over the chest that opens');
          await o.page.locator(W + '[data-hs-act="ic-next"]').tap(); if (!await wait(o.page, (w) => { const e = document.querySelector(w + '.ic-loot'); return !!e && e.getClientRects().length > 0; }, W, 8000)) o.say('CONTROL nothing says what it held');
          await o.page.waitForTimeout(500); await shot(o.page, 'chest-loot-' + viewport.width + (lang || 'en')); await o.wide(W + '.ic-loot');
        }
      }
    }
    await o.ctx.close();
  }

  if (runs('PN-12')) for (const [viewport, lang] of [[UPRIGHT, ''], [SMALL, 'pl-PL']]) {
    const o = await enter('PN-12', lang, viewport, (e) => { e.party_invites = ['Bramwell', 'Corwenna', 'Osric'].map((from, i) => ({ id: '0b1e5a7c-0000-4000-8000-00000000000' + i, from, hunt: e.hunt.hunt_id })); }, quiet);
    if (!await wait(o.page, () => document.querySelectorAll('.hw-alert').length > 1)) o.say('CONTROL no two notices');
    else {
      await o.page.waitForTimeout(900); await shot(o.page, 'notice-' + viewport.width);
      const c = await o.page.evaluate(() => { document.querySelectorAll('.hw-alert').forEach((e) => e.classList.add('is-find'));   /* a find's own card */
        const l = [...document.querySelectorAll('.hw-alert')].filter((e) => e.getClientRects().length), m = document.querySelector('.hw-alerts-more'), r = l[0].getBoundingClientRect(); return { shown: l.length, all: document.querySelectorAll('.hw-alert').length, wide: Math.round(r.width), more: m.getClientRects().length ? parseInt(m.textContent.replace(/\D/g, ''), 10) : 0 }; });
      if (c.shown !== 1 || c.more !== c.all - 1 || c.wide < viewport.width - 24) o.say('the notices over a hunt: ' + JSON.stringify(c)); await o.wide('.hw-alerts');
    }
    await o.ctx.close();
  }

  if (runs('PN-13')) for (const [viewport, lang] of [[UPRIGHT, ''], [SMALL, 'pl-PL'], [SMALL, 'pt-BR'], [{ width: 734, height: 343 }, '']]) {
    const o = await enter('PN-13', lang, viewport, (e) => {
      const session = e.hunt.session_id; e.hunt = Object.assign({}, e.hunt, { hunt_id: 'millrace_sewer', ended: true, session: Object.assign({}, e.hunt.session, { hunt: 'millrace_sewer', end_reason: 'died', ended_at: e.now }) });
      e.death_log = [{ id: 777, at: e.now, hunt: 'millrace_sewer', session, monster: 'rat_king', xp: 1240, xp_lost: { melee: 40, level: 1200 }, saved: { level: 300 }, blessings: 2, level_from: 7, level_to: 6 }]; }, quiet), W = '[data-hs-win="death"] ';
    if (!await wait(o.page, () => { const e = document.querySelector('[data-hs-win="death"]'); return !!e && e.getClientRects().length > 0; }, null, 15000)) { await shot(o.page, 'death-none-' + viewport.width); o.say('CONTROL no death is told'); }
    else {
      await o.page.waitForTimeout(1500); await shot(o.page, 'death-' + viewport.width + (lang || 'en')); await o.wide(W.trim());
      const c = await o.page.evaluate((w) => { const r = document.querySelector(w).getBoundingClientRect(), foot = document.querySelector('.ph-base').getBoundingClientRect(); return { left: Math.round(r.left), right: Math.round(innerWidth - r.right), top: Math.round(r.top), over: Math.round(r.bottom - (foot.height >= innerHeight ? innerHeight : foot.top)) }; }, W.trim());
      if (c.left < 0 || c.right < 0 || c.top < 0 || c.over > 0) o.say('the death card runs off the page: ' + JSON.stringify(c));
      await o.press(W + '.dc-more'); await o.page.locator(W + '.dc-more').tap(); await o.page.waitForTimeout(400); await shot(o.page, 'death-more-' + viewport.width + (lang || 'en')); await o.wide(W.trim());
      await o.press(W + '.hs-close'); await o.page.locator(W + '.hs-close').tap(); await o.page.waitForTimeout(700);
      if (await o.page.evaluate(() => !!document.querySelector('[data-hs-win="death"]:not(.is-leaving)'))) o.say('its close does not close it');
    }
    await o.ctx.close();
  }

  if (runs('PN-14')) for (const [viewport, lang] of [[UPRIGHT, ''], [SMALL, 'pl-PL'], [{ width: 734, height: 343 }, 'pt-BR']]) {
    const o = await enter('PN-14', lang, viewport, () => {}, quiet);
    await o.page.evaluate(async (answer) => { const v = await import('/src/shell/death-replay-view.js'); v.openReplay({ doc: document, character: null }, answer, null); }, REPLAY);
    if (!await wait(o.page, () => { const e = document.querySelector('.dr-play'); return !!e && !e.disabled; }, null, 25000)) { await shot(o.page, 'replay-none-' + viewport.width); o.say('CONTROL the replay never played'); }
    else {
      await o.page.waitForTimeout(2500); await shot(o.page, 'replay-' + viewport.width);
      const c = await o.page.evaluate(() => { const b = (q) => document.querySelector(q).getBoundingClientRect(), w = b('.dr-win'), f = b('.dr-world'), l = b('.dr-line'); return { page: Math.round(w.width) === innerWidth && Math.round(w.height) === innerHeight, fight: Math.round(f.height / innerHeight * 100), wide: Math.round(f.width), line: Math.round(l.width) }; });
      if (!c.page || c.fight < 60 || c.wide < viewport.width - 4 || c.line < viewport.width * 0.4) o.say('the replay\'s page: ' + JSON.stringify(c));
      await o.press('.dr-play', 44); await o.press('.dr-slow', 44); await o.wide('.dr-bar'); await o.page.locator('.dr-win .ik-cell').tap(); await o.page.waitForTimeout(300);
      if (await o.page.evaluate(() => !!document.querySelector('.dr-over'))) o.say('its close does not close it');
    }
    await o.ctx.close();
  }

  if (runs('PN-15')) for (const [viewport, lang] of [[UPRIGHT, ''], [SMALL, 'pl-PL'], [SMALL, 'pt-BR'], [{ width: 734, height: 343 }, '']]) {
    const o = await enter('PN-15', lang, viewport, (e) => { rest(e); e.gold = 90000; e.inventory = Object.assign({}, e.inventory, { [CACHE]: 1 }); }, quiet), W = '[data-hs-win="cache"] ', quote = (offer) => ({ ok: true, caches: { [CACHE]: { fee: 2060, coin: 6864 } }, offer, day: { done: 0, max: 60 }, press: 15 }); let up = false;
    o.s.answer = { hr_cache_quote: () => quote(up ? OFFER : null), hr_cache_open: () => { up = true; return Object.assign({ ok: true, quote: quote(OFFER), envelope: o.s.next() }); } };
    await o.page.locator('.ph-base [data-win="inventory"]').tap(); await o.page.waitForTimeout(900);
    await o.page.locator('[data-hs-win="inventory"] [data-item="' + CACHE + '"]').first().tap({ timeout: 5000 }).catch(() => o.say('CONTROL the bag shows no cache')); await o.page.waitForTimeout(700); await shot(o.page, 'cache-item-' + viewport.width);
    await o.page.locator('.hw-pick .hw-primary, [data-hs-act="cache-open"]').first().tap({ timeout: 5000 }).catch(() => o.say('CONTROL no Open on the cache'));
    if (!await wait(o.page, (w) => { const b = document.querySelector(w + '[data-hs-act="cb-open"]'); return !!b && /2.?060/.test(b.textContent); }, W, 8000)) { await shot(o.page, 'cache-none-' + viewport.width); o.say('CONTROL Open says no price'); }
    else {
      await wait(o.page, () => !document.getAnimations().some((x) => x.playState === 'running' && x.effect.getComputedTiming().endTime !== Infinity), null, 4000);   // it is read once it has opened, on a slow machine too
      await shot(o.page, 'cache-shut-' + viewport.width + (lang || 'en')); await o.press(W + '[data-hs-act="cb-open"]', 44); await o.wide(W + '.cb-head'); await o.wide(W + '.cb-inside');
      await o.page.locator(W + '[data-hs-act="cb-open"]').tap(); if (!await wait(o.page, (w) => document.querySelectorAll(w + '.cb-offer').length === 3, W, 8000)) o.say('CONTROL no three rewards');
      await o.page.waitForTimeout(1500); await shot(o.page, 'cache-open-' + viewport.width + (lang || 'en')); await o.wide(W.trim());
      const over = await o.page.evaluate((w) => { const r = document.querySelector(w).getBoundingClientRect(), at = [0.6, 0.8, 0.97].map((f) => document.elementFromPoint(innerWidth / 2, r.top + r.height * f)); return at.filter((e) => !e || !e.closest(w)).map((e) => (e ? e.className : 'nothing')); }, W.trim()); if (over.length) o.say('over its rewards lies: ' + over);
      const low = await o.page.evaluate((w) => [...document.querySelectorAll(w + '.cb-name')].map((e) => Math.round(e.getBoundingClientRect().bottom)).filter((y) => y > innerHeight), W); if (viewport.width > 600 && low.length) o.say('a reward\'s name is under the page\'s end: ' + low);
    }
    await o.ctx.close();
  }

  if (runs('PN-11')) for (const [viewport, lang] of [[UPRIGHT, ''], [SMALL, 'pl-PL'], [{ width: 734, height: 343 }, 'pt-BR']]) {
    const seen = {}, o = await enter('PN-11', lang, viewport, (e) => {
      /* a cellar hunt that ended by itself before the player left: a day in town, told by this page and not by a Hunt Report */
      const H = 3600000, t0 = e.hunt_server_now_ms; Object.assign(seen, { s: e.hunt.session_id, at: t0 - 3 * H, xp: e.state.level_xp, gold: 0, kills: 1, lv: 1, sp: 0, b: {} });
      e.hunt = Object.assign({}, e.hunt, { ended: true, session: Object.assign({}, e.hunt.session, { end_reason: 'stamina', ended_at: new Date(t0 - 4 * H).toISOString() }) }); e.stamina = Object.assign({}, e.stamina, { ms: 6 * H, hunting: false });
    }, { residue: { coach: { hidden: true }, awaySeen: seen } }), W = '[data-hs-win="away"] ';
    if (!await wait(o.page, (w) => { const e = document.querySelector(w + '.haway-lead-go'); return !!e && e.getClientRects().length > 0; }, W, 12000)) { await shot(o.page, 'back-none-' + viewport.width); o.say('CONTROL no Welcome Back ' + JSON.stringify(seen)); }
    else {
      await o.page.waitForTimeout(1200); await shot(o.page, 'back-' + viewport.width);
      const c = await o.page.evaluate((w) => { const b = (q) => { const r = document.querySelector(q).getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round); }; return { side: b('.ph-base')[2], page: b('[data-hs-win="away"]'), go: b(w + '.haway-lead-go'), ok: b(w + '.haway-foot [data-hs-act="away-ok"]') }; }, W);
      if (c.page[0] !== (viewport.width > 600 ? c.side : 0) || c.page[2] !== viewport.width) o.say('it is not a page: ' + JSON.stringify(c));
      if (c.go[2] > c.ok[0] || Math.abs(c.go[1] - c.ok[1]) > 2) o.say('its two presses do not stand side by side: ' + JSON.stringify(c));
      await o.press(W + '.haway-lead-go', 44); await o.press(W + '.haway-foot [data-hs-act="away-ok"]', 44); await o.wide(W + '.haway');
      const open = () => o.page.evaluate(() => [...document.querySelectorAll('.hs-win:not(.is-leaving), .hw-menu, [role="tooltip"]')].filter((e) => e.getClientRects().length).map((e) => e.getAttribute('data-hs-win') || e.className).join());
      await o.page.locator(W + '.haway-foot [data-hs-act="away-ok"]').tap(); await o.page.waitForTimeout(900); const left = await open(); if (left) o.say('OK left open: ' + left);
    }
    await o.ctx.close();
  }
});

const M = 'src/styles/phone-moments.css', L = 'src/styles/phone-lists.css';
const MUTANTS = [
  ['PN-8 Recruit Heroes keeps its frame on a phone', 'src/render/phone-look.js', "'recruit', ", ''],
  ['PN-1 the pages keep their frame over the World', M, '{ width: 100%; height: 100%; max-height: none;', '{ width: 340px; height: 100%; max-height: none;'],
  ['PN-2 the ground\'s picture runs off the page', M, '.fsd-pan > .fsd-stage:not([hidden]) { max-width: 100%;', '.fsd-pan > .fsd-stage:not([hidden]) { max-width: none;'],
  ['PN-3 the box stays over the boss\'s card', M, '.ph-strip { visibility: hidden; }', '.ph-strip { }'],
  ['PN-4 the drink\'s name is squeezed out', L, '.stg-unused > [data-hs-act="use-all"] { order: 2; flex: 1 1 100%;', '.stg-unused > [data-hs-act="use-all"] { order: 2; flex: none;'],
  ['PN-4 a held finger does nothing', 'src/shell/windows/storage-iron.js', "if (!ev.pointerType || ev.pointerType === 'mouse') return false;\n    sc.press", "return false;\n    sc.press"],
  ['PN-5 a job\'s press is a sliver', L, '.wk .wk-q-x { min-height: 40px; }', '.wk .wk-q-x { }'],
  ['PN-6 a phone waits for the book\'s two leaves', 'src/shell/windows/depth-guide.js', 'h = page ? PAGE : book.clientHeight & ~1;', 'h = page ? 0 : book.clientHeight & ~1;'],
  ['PN-6 the guide\'s Close scrolls away', L, '.dg.is-page { position: absolute; inset: 0;', '.dg.is-page { position: absolute; inset: 0 0 -80px;'],
  ['PN-7 the comparison keeps its frame', M, '.pv-win { width: 100%;', '.pv-win { width: 300px;'],
  ['PN-8 the three trees stand under each other', L, '1fr / repeat(3, minmax(0, 1fr)); gap: 0 5px;', '1fr / minmax(0, 1fr); gap: 0 5px;'],
  ['PN-1 the Polish title runs off both sides', M, '[data-ui]:lang(pl) .yr h2 { font-size: var(--t-h2);', '[data-ui]:lang(pl) .yr h2 { font-size: var(--t-num);'],
  ['PN-14 the replay\'s line is squeezed between its presses', M, '.dr-bar > .dr-line { order: -1; flex: 1 0 60%; }', '.dr-bar > .dr-line { }'],
  ['PN-13 the death card stands off the right side', M, 'inset: auto 8px calc(var(--ph-foot) + 8px) auto; transform: none;', 'transform: none;'],
  ['PN-12 every notice stands over the fight', 'src/styles/phone.css', '.hw-alert ~ .hw-alert:is(li) { display: none; }', '.hw-alert ~ .hw-alert:is(li) { }'],
  ['PN-11 Welcome Back keeps its frame', 'src/render/phone-look.js', "'cache', 'away'", "'cache'"],
  ['PN-11 OK takes the whole foot', M, '[data-hs-act="away-ok"] { flex: 0 0 64px; }', '[data-hs-act="away-ok"] { flex: 1 0 300px; }'],
  ['PN-10 the Depth Limit stays in the foot, over the numbers', 'src/shell/windows/hunts-depth.js', 'wirePlates(det); limitPlace(det);', 'wirePlates(det);'],
  ['PN-10 the Depth Limit\'s presses are slivers', 'src/styles/phone.css', '.hw-limit .hh-seg { width: 48px; height: 38px;', '.hw-limit .hh-seg { width: 18px; height: 18px;'],
  ['PN-9 the Tower\'s foot lies over its records', L, 'display: grid; grid-auto-rows: max-content;', 'display: grid;'],
  ['PN-9 the Hearth Chest keeps its two columns', L, '.ic-chest[data-view="keys"] > .ic-cols { display: flex; flex-direction: column;', '.ic-chest[data-view="keys"] > .ic-cols { display: grid;'],
  ['PN-16 a wing\'s best room is cut', L, '.bt-wing > span { display: block; white-space: normal; }', '.bt-wing > span { display: flex; white-space: nowrap; }'],
  ['PN-16 the Story leaves the page', L, '.bt > .bt-top > .ik-tabs { flex: 1 1 0; min-width: 0; }', '.bt > .bt-top > .ik-tabs { flex: none; }'],
  ['PN-20 held sideways, a lesson stands on top of the hero card', 'src/styles/phone.css', 'right: calc(var(--ph-box) + 2px); bottom: calc(var(--ph-foot) + 8px); margin: 0;', 'bottom: 240px; margin: 0;'],
  ['PN-3 a notice lies over the boss card', 'src/styles/phone.css', ', :has(.bc:not([hidden]))) #app .hs-widget.is-alerts', ') #app .hs-widget.is-alerts'],
  ['PN-3 View Report goes under the bottom', M, '.bc-next:not([hidden]) { position: sticky; bottom: 0;', '.bc-next:not([hidden]) { position: relative; bottom: 0;'],
  ['PN-27 Party\'s tabs give their room away', 'src/styles/phone-side.css', '.so-top > .so-tabs { flex: 1 0 auto; max-width: 100%;', '.so-top > .so-tabs { flex: 1 1 0; max-width: 20px;'],
  ['PN-27 a folded lesson becomes a box', 'src/styles/phone-side.css', ':root[data-phone]:not([data-sheet="hero"]) .app :is(.hs-widget.is-hunt-topbar, .hs-launchers) > .hs-pointer.is-min:not(#hs-none) { bottom:', ':root[data-phone][data-phone] .app :is(.hs-widget.is-hunt-topbar, .hs-launchers) > .hs-pointer.is-min:not(#hs-none) { bottom:'],
  ['PN-26 Character touches Inventory on a narrow phone', 'src/styles/phone-hud.css', ':lang(en) .ph-nav > span { letter-spacing: clamp(-.6px,', ':lang(en) .ph-nav > span { letter-spacing: clamp(0px,'],
  ['PN-25 Start Hunt, off, lies over Stop Job', L, '> .hw-hunt-enter:disabled { display: none; }', '> .hw-hunt-enter:disabled { color: inherit; }'],
  ['PN-15 held sideways, Open hangs off the cache\'s page', 'src/styles/phone-side.css', '.cb:not([data-step="open"]) > .cb-foot.cb-foot { bottom: 0;', '.cb:not([data-step="open"]) > .cb-foot.cb-foot { position: static; margin-top: 90px;'],
  ['PN-15 held sideways, the shelf is wider than the page', 'src/styles/phone-side.css', '.cb-stage > .cb-stone { width: 100%;', '.cb-stage > .cb-stone { color: inherit;'],
  ['PN-24 held sideways, Hunt Loot keeps the bag\'s tabs over it', 'src/styles/phone-pages.css', '> .iv-view > .iv-page:not([hidden])) > .iv-tabs { display: none; }', '> .iv-view > .iv-page:not([hidden])) > .iv-tabs { color: inherit; }'],
  ['PN-24 a find\'s rule falls under it', 'src/styles/phone-pages.css', '.hw-loot-row { display: grid;', '.hw-loot-row { gap: 0;'],
  ['PN-23 a low page cuts the hero', 'src/styles/phone-lists.css', '.so-pf { grid-template-columns: 148px minmax(0, 1fr); align-content', '.so-pf { align-content'],
  ['PN-22 Settings lists a computer panels', 'src/shell/settings-shown.js', "!(id === 'hud' && phoneLook(ctx.doc)) && ", ''],
  ['PN-28 two windows share a picture', 'src/shell/widgets/phone-hud.js', 'PICTURES[r.id] || r.glyph', 'r.glyph'],
  ['PN-28 a phone is told to right-click', 'src/shell/windows/small-iron/report.js', '!keylessOn(ctx)', 'true'],
  ['PN-21 the Arena keeps its tabs in one line', 'src/styles/phone-lists.css', '.ar-top > .ik-tabs { flex: 1 0 calc(100% + 28px); flex-wrap: wrap;', '.ar-top > .ik-tabs { flex: 1 0 calc(100% + 28px); flex-wrap: nowrap;'],
  ['PN-21 Boss Trials keeps the computer columns', 'src/styles/phone-lists.css', '.trl-in { display: flex; flex-direction: column; gap: 6px; }', '.trl-in { gap: 6px; }'],
  ['PN-20 the tutorial played again stops after its first page', 'src/shell/replay-cards.js', 'AT.set(ctx.character, at + 1);', 'AT.delete(ctx.character);'],
  ['PN-19 the line lies across the fight', 'src/styles/phone-hud.css', '> .conn-line { top: auto; bottom: calc(var(--ph-foot) + 12px); }', '> .conn-line { bottom: auto; }'],
  ['PN-18 the party has its bars twice', L, '.so-seat :is(.ik-bar, .so-nobar) { display: none; }', '.so-seat .so-nobar { display: none; }'],
  ['PN-18 a hero\'s name stands over the party', 'src/shell/widgets/phone-hud.js', 'OURS.has(open) || ', ''],
  ['PN-17 a ring stands with no words', 'src/shell/launcher-coach.js', "(phoneLook(ctx.doc) && !ctx.doc.documentElement.hasAttribute('data-ph-page'))", 'phoneLook(ctx.doc)'],
  ['PN-9 the keys stay over the chest that opens', L, '.ic-chest[data-view="keys"] > .ic-cols { display: flex;', '.ic-cols { display: flex;'],
  ['PN-9 the chest\'s presses are short', L, '.ic-sill > button { flex: 1 1 0; min-width: 0; min-height: 44px;', '.ic-sill > button { flex: none; min-width: 0; min-height: 0;'],
];
const G = { guard: 'tests/phone-moments.mjs', green: 'the coming update\'s moments, its Work Queue, Depth Guide and Comparison stand whole on a phone held upright', pure: null, checks, mutants: MUTANTS, companion: {}, judges: {} };
const ONLY = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1].split(',') : null;   // while a rule is written
if (ONLY) G.checks = (o, s, opts) => checks(o, s, Object.assign({}, opts, { rules: ONLY }));
process.exit(process.argv.includes('--mutate') ? await mutate(G) : await plain(G));
