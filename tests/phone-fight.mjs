#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/phone-fight.mjs — THE NEW PHONE SCREENS ("Big Fight", owner's pick 2026-12-25; src/render/phone-look.js): off for everyone who has not
// asked, and played with a thumb at 393 x 659 (an iPhone held upright, in Safari) and 734 x 343 (the same phone on its side).
//
//   node tests/phone-fight.mjs             the guard (--shots <dir> writes what it sees)
//   node tests/phone-fight.mjs --mutate    each rule goes red on a planted defect
//
//   PF-1  the switch: without ?phone=new a phone draws today's game and carries none of the new one; ?phone=new is kept through a reload, and
//         ?phone=old puts it back
//   PF-2  the fight fills the page: no hero strip and no card asking to turn the phone; every hero and the hearth stand whole on the page, each
//         44 px tall or more, under nothing
//   PF-3  a hero's tap raises the hero's sheet over the whole width of the page: the action bar's sockets and both presses on it, and Combat
//         Rules shows its five settings whole
//   PF-4  the hearth's tap raises the menu; Hunts opens over the page, a ground's tap opens its own page with the way out on it (Risk, its press) and
//         nothing wider than the page, its card put away; Back is the list again
//   PF-5  the place line's tap raises the hunt: Leave Hunt and Report; the Hunt Report shows its foot's press on the page and scrolls the rest
//   PF-7  every window of the menu, upright: the way out and its foot's presses stand on the page, nothing is wider than the window, and it fills
//         the page; the Book opens on its list, a row's tap turns to one page that scrolls, and Back is the list again
//   PF-8  a lesson and what it leads to, upright: its card stands whole on the page with and without the hero's sheet; a control this look keeps out of
//         sight is led to by the hero's face, the hearth or the place line; Supplies and Configure Action open whole, the abilities as wide as the page
//   PF-6  the screens before the game, upright: the Heroes window, its Play, and hero creation with its Enter stand whole on the page
// Exit: 0 green · 1 a rule failed · 2 harness error.
// ci-step: in-page-15 | The new phone screens - off until asked for, then the heroes, sheets, menu, Hunts and Hunt Report under a thumb, upright and sideways
// ci-run: node tests/phone-fight.mjs
// ci-run: node tools/mutant-gate.mjs node tests/phone-fight.mjs --mutate
// mutant-anchors: src/styles/phone.css src/render/ui-skin.js src/platform/load-shell.js src/shell/windows/item-tip.js src/app/iron/stage.js src/shell/windows/book-iron/book.js src/shell/widgets/phone-hud.js src/shell/windows/storage.js
// ════════════════════════════════════════════════════════════════════════
import { wait, pageRun, plain, mutate, reloadAndPlay } from './_alpha-windows.mjs';
import { PROPERTY_TIERS, STORAGE_CHESTS } from '../src/data/homestead-tiers.js';
import { bootAnswer } from './_boot-answer.mjs';

const SIZES = { upright: { width: 393, height: 659 }, sideways: { width: 734, height: 343 } };
const NEW = (pg) => pg.addInitScript(() => { if (!localStorage.getItem('hr-phone-look')) localStorage.setItem('hr-phone-look', 'new'); });

/* Which of `qs` do not stand whole on the page and under a finger: each one's first drawn element. */
const LOST = (qs) => qs.flatMap((q) => {
  const all = [...document.querySelectorAll(q)].filter((e) => e.getClientRects().length);
  if (!all.length) return [q + ' is not drawn'];
  return all.flatMap((e) => {
    const r = e.getBoundingClientRect(), at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    const box = [r.left, r.top, r.right, r.bottom].map(Math.round).join();
    if (r.left < -0.5 || r.top < -0.5 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) return [q + ' leaves the page (' + box + ')'];
    return at && (e.contains(at) || at.contains(e)) ? [] : [q + ' lies under ' + (at ? at.className : 'nothing') + ' (' + box + ')'];
  });
});
/* the menu's windows, and what must stand on the page of each. Talents, Hearth, Training and the Tower are not in this stub hero's menu: they are looked at by hand */
const TOWN = (e) => {
  e.farm_land = { cap: 3, plot_level: 1, upgrade: { level: 2, gold: 510, farming: 5 }, plots: [0, 1].map((i) => ({ i, crop: 'turnip', ready: !i, ready_in_s: i * 9000, waterable: false, by: 0, by_name: 'Tyler' })) };
  e.farm_tend = { harvest: [0], plant: [], water: [], empty: [], seeds: [], gold: 0, choices: [{ crop: 'turnip', plant: 2, water: 1, bag: 2, storage: 0, buy: 0, gold: 0, empty: [], price: 20 }] };
  e.home = { tier: 1, tiers: PROPERTY_TIERS.slice(1).map((p, i) => ({ offer: 'property.' + p.id, name: p.name, tier: i + 1, need: i, owned: i < 1, gold: 26000, items: {} })), rooms: [] };
  e.depot = { used: 2, cap: 50, tier: 1, chests: STORAGE_CHESTS.map((c, i) => ({ chest: c.id, name: c.name, stacks: c.stacks, tier: c.tier, built: i < 1, gold: c.cost.gold, items: {} })), next: null };
};
const WINDOWS = [['inventory', []], ['character', []], ['wiki', ['.bk-tab[aria-selected="true"]', '.ik-search']], ['skills-trade', ['.wk-foot > button']], ['shop', ['.sp-sign']], ['storage', []], ['market', ['.mk-foot']], ['tally', []],
  ['havora', ['.ti-flag', '.ti-acts > button']], ['farm', ['.ti-foot .ti-acts > button']], ['house', ['.ti-door']],
  ['hunt-party', ['.so-field-do']], ['friends', ['.so-link > button']], ['clan', ['.so-field-do']], ['honor', ['.so-lb-b.is-on', '.so-mine']], ['settings', ['.si-cat[aria-current]', '.si-foot']]];
/* what is drawn wider than `q`'s own box, and not inside something that scrolls sideways itself */
const WIDER = (q) => {
  const root = document.querySelector(q), b = root.getBoundingClientRect();
  return [...root.querySelectorAll('*')].filter((e) => {
    if (!e.getClientRects().length || e.closest('canvas, svg, .hl-tabs, .hmap-tabs')) return false;
    for (let p = e.parentElement; p && p !== root; p = p.parentElement) if (/auto|scroll|hidden|clip/.test(getComputedStyle(p).overflowX)) return false;
    return e.getBoundingClientRect().right > b.right + 1.5;
  }).slice(0, 3).map((e) => e.className || e.tagName);
};
const NEWS = () => ({ look: document.documentElement.getAttribute('data-phone'), ui: document.documentElement.getAttribute('data-ui'), hud: !!document.querySelector('.ph'),
  asked: performance.getEntriesByType('resource').filter((e) => /phone-hud|phone\.css/.test(e.name)).length });

const checks = (overrides, shots, opts) => pageRun(overrides, shots, opts, null, async ({ fails, open, shot, runs }) => {
  if (runs('PF-1')) {
    const { ctx, page } = await open({ viewport: SIZES.sideways, touch: true });
    const off = await page.evaluate(NEWS);
    if (off.look || off.ui || off.hud || off.asked) fails.push('PF-1 a phone that never asked draws or fetches the new screens: ' + JSON.stringify(off));
    const go = async (word) => { await page.goto(page.url().split('?')[0] + '?phone=' + word, { waitUntil: 'domcontentloaded' }); await reloadAndPlay(page); await page.waitForTimeout(400); };
    await go('New');
    const kept = await page.evaluate(() => localStorage.getItem('hr-phone-look'));
    await page.goto(page.url().split('?')[0], { waitUntil: 'domcontentloaded' });
    await reloadAndPlay(page);
    const on = await wait(page, () => document.documentElement.getAttribute('data-phone') === 'fight' && !!document.querySelector('.ph-hearth'));
    if (!on) fails.push('PF-1 ?phone=new was not kept through a reload (kept: ' + kept + '): ' + JSON.stringify(await page.evaluate(NEWS)));
    await go('old');
    const back = await page.evaluate(NEWS);
    if (back.look || back.hud) fails.push('PF-1 ?phone=old left the new screens on: ' + JSON.stringify(back));
    await ctx.close();
  }
  if (runs('PF-6')) {
    const { ctx, page, s } = await open({ viewport: SIZES.upright, touch: true, before: NEW });
    let held = 4;
    s.env.hero_slots = [0, 1, 2, 3];
    s.answer = { hr_boot: (body) => bootAnswer(body, (slot) => (slot < held ? s.next(slot) : { ok: false, error: 'no_character', hero_slots: [0, 1, 2, 3] })) };
    const say = async (what, qs) => { for (const l of await page.evaluate(LOST, qs)) fails.push('PF-6 ' + what + ': ' + l); };
    /* the page forgets the hero it had open, as after a sign-in, so it stops at the Heroes window */
    await page.addInitScript(() => { for (const st of [sessionStorage, localStorage]) for (const k of Object.keys(st)) if (k.includes('hr-open')) st.removeItem(k); });
    await page.reload({ waitUntil: 'domcontentloaded' });
    if (!await wait(page, () => !!document.querySelector('.id-heroes [data-app="play"]'))) fails.push('PF-6 a reload never came to the Heroes window');
    else {
      await page.waitForTimeout(1500);
      await shot(page, 'upright-9-heroes');
      await say('Heroes', ['.id-win', '.id-hero', '.id-heroes [data-app="play"]']);
      held = 0;   // the same page for a player with no hero yet
      await page.reload({ waitUntil: 'domcontentloaded' });
      if (!await wait(page, () => !!document.querySelector('.id-create'))) fails.push('PF-6 a player with no hero never came to hero creation');
      else {
        await page.waitForTimeout(500);
        await shot(page, 'upright-10-create');
        await say('Create Hero', ['.id-win', '.id-create .id-go > button']);
        const wide = await page.evaluate(WIDER, '.id-win');
        if (wide.length) fails.push('PF-6 Create Hero: wider than its window: ' + wide.join(', '));
      }
    }
    await ctx.close();
  }
  if (runs('PF-7')) {
    const { ctx, page, errors } = await open({ viewport: SIZES.upright, touch: true, before: NEW, mutateEnv: TOWN, residue: { coach: { hidden: true } } });
    await wait(page, () => !!document.querySelector('.ph-hearth .hi-medal'));
    await page.addStyleTag({ content: '.hs-widget.is-alerts { visibility: hidden; }' });   // a notice of the made-up hero's is not what is judged here
    const missing = [];
    for (const [id, press] of WINDOWS) {
      const win = '[data-hs-win="' + id + '"]';
      await page.locator('.ph-hearth').tap();
      if (!await wait(page, (k) => !!document.querySelector('.ph-menu [data-hs-open="' + k + '"]'), id, 1500)) { missing.push(id); await page.evaluate(() => document.documentElement.removeAttribute('data-sheet')); continue; }
      await page.locator('.ph-menu [data-hs-open="' + id + '"]').first().tap();
      if (!await wait(page, (q) => { const e = document.querySelector(q + ' .hs-win-body'); return !!e && e.innerText.trim().length > 12; }, win)) { fails.push('PF-7 ' + id + ' did not open from the menu'); continue; }
      if (press.length) await wait(page, (q) => !!document.querySelector(q), win + ' ' + press[0], 9000);   // a window's own file may still be on its way
      await page.waitForTimeout(700);
      await shot(page, 'upright-20-' + id);
      for (const l of await page.evaluate(LOST, [win + ' .hs-close', ...press.map((q) => win + ' ' + q)])) fails.push('PF-7 ' + l);
      const wide = await page.evaluate(WIDER, win), tall = await page.evaluate((q) => document.querySelector(q).getBoundingClientRect().height, win);
      if (wide.length) fails.push('PF-7 ' + id + ': wider than its window: ' + wide.join(', '));
      if (tall < SIZES.upright.height - 40) fails.push('PF-7 ' + id + ' is ' + Math.round(tall) + ' px tall on a page of ' + SIZES.upright.height);
      if (id === 'wiki') {
        const drawn = () => page.evaluate(() => ['.bk-index', '.bk-spread'].map((q) => !!document.querySelector(q).getClientRects().length).join());
        const seen = [await drawn()];
        await page.locator(win + ' .bk-entry-row').nth(1).tap(); await page.waitForTimeout(300);
        seen.push(await drawn());
        const page1 = await page.evaluate(() => { const e = document.querySelector('.bk-spread'); return e.scrollTop === 0 && e.scrollHeight > e.clientHeight; });
        await page.locator(win + ' .bk-back').tap(); await page.waitForTimeout(300);
        seen.push(await drawn());
        if (seen.join(' ') !== 'true,false false,true true,false' || !page1) fails.push('PF-7 the Book is not a list, then one page from its top, then the list: ' + seen.join(' ') + ' ' + page1);
      }
      await page.locator(win + ' .hs-close').tap(); await page.waitForTimeout(250);
    }
    if (missing.length) fails.push('PF-7 the menu holds no ' + missing.join(', '));
    const wrong = errors.filter((e) => /pageerror/.test(e));
    if (wrong.length) fails.push('PF-7 the page threw ' + wrong[0]);
    await ctx.close();
  }
  if (runs('PF-8')) {
    const { ctx, page, errors } = await open({ viewport: SIZES.upright, touch: true, before: NEW, mutateEnv: (e) => { e.hunt.hunt_id = 'millrace_sewer'; } });
    const say = async (what, qs) => { for (const l of await page.evaluate(LOST, qs)) fails.push('PF-8 ' + what + ': ' + l); };
    const tap = async (q) => { await page.locator(q).first().tap({ timeout: 4000 }); await page.waitForTimeout(700); };
    if (!await wait(page, () => !!document.querySelector('.ph-hearth .hi-medal') && !!document.querySelector('.hs-pointer:not(.is-min)'))) fails.push('PF-8 no lesson came with the fight');
    else {
      await page.waitForTimeout(600);
      await shot(page, 'upright-30-lesson');
      await say('the lesson', ['.hs-pointer:not(.is-min)']);
      /* a notice up: its room is none, and the card keeps its own, words and presses inside its frame, upright and sideways (seen live, 2026-12-26) */
      for (const side of ['upright', 'sideways']) {
        await page.setViewportSize(SIZES[side]);
        await page.waitForTimeout(500);
        const squashed = await page.evaluate(() => {
          const card = document.querySelector('.hs-pointer:not(.is-min)'), host = card.parentElement, box = () => card.getBoundingClientRect();
          host.classList.add('is-short-room'); host.style.setProperty('--coach-room', '0px');
          const words = card.querySelector('.hs-coach-text').clientHeight, out = [...card.querySelectorAll('button')].filter((b) => b.getClientRects().length && b.getBoundingClientRect().bottom > box().bottom + 1).length;
          return words < 16 || out || box().top < 0 ? words + ' px of words, ' + out + ' press(es) under its frame, top ' + Math.round(box().top) : '';
        });
        if (squashed) fails.push('PF-8 ' + side + ', a notice squashes the lesson: ' + squashed);
      }
      await page.setViewportSize(SIZES.upright);
      await page.waitForTimeout(500);
      const leads = await page.evaluate(async () => {
        const { standFor } = await import(performance.getEntriesByType('resource').find((e) => /phone-hud\.js/.test(e.name)).name);
        const to = (q) => { const el = document.querySelector(q), at = el && standFor(document, el); return !el ? q + ' is not in the page' : !at ? 'nothing' : ['ph-face', 'ph-hearth', 'ph-top'].find((c) => at.classList.contains(c)) + (at.hasAttribute('data-bar') ? '+bar' : ''); };
        return ['[data-hs-widget="action-bar"] .hb-slot', '.hs-launchers [data-hs-open]', '[data-hs-widget="hunt-topbar"] .ht-tools button'].map(to).join();
      });
      if (leads !== 'ph-face+bar,ph-hearth,ph-top') fails.push('PF-8 the ring of a hidden control stands on: ' + leads);
      await tap('.ph-face');
      await say('the lesson over the sheet', ['.hs-pointer:not(.is-min)']);
      await tap('.hi-bar .hi-sup');
      if (!await wait(page, () => !!document.querySelector('.hi-supwin.is-open'))) fails.push('PF-8 the food slot did not open Supplies');
      else {
        await shot(page, 'upright-31-supplies');
        await say('Supplies', ['.hi-supwin.is-open', '.hi-supwin .hi-sup-foot > button']);
        const across = await page.evaluate(() => Math.round(document.querySelector('.hi-supwin.is-open').getBoundingClientRect().width));
        if (across < SIZES.upright.width - 30) fails.push('PF-8 Supplies is ' + across + ' px of the page\'s ' + SIZES.upright.width);
        if (await page.evaluate(() => !!document.querySelector('.hw-tip.is-on'))) fails.push('PF-8 the supply\'s card lies over the Supplies its tap opened');
      }
      await page.reload({ waitUntil: 'domcontentloaded' }); await reloadAndPlay(page);
      await wait(page, () => !!document.querySelector('.ph-face'));
      await page.waitForTimeout(600);
      await tap('.ph-face'); await page.locator('.hi-bar .hb-slot:not(.is-shut)').first().tap(); await page.waitForTimeout(500);
      if (!await page.evaluate(() => !!document.querySelector('[data-hs-win="configure-action"]'))) await tap('.hi-menu [data-x="edit"]');
      if (!await wait(page, () => !!document.querySelector('[data-hs-win="configure-action"] .cfa-list'))) fails.push('PF-8 a slot did not open Configure Action');
      else {
        await page.waitForTimeout(400);
        await shot(page, 'upright-32-action');
        await say('Configure Action', ['[data-hs-win="configure-action"] .cfa-foot > button']);
        const list = await page.evaluate(() => Math.round(document.querySelector('.cfa-list').getBoundingClientRect().width));
        if (list < 280) fails.push('PF-8 the abilities are ' + list + ' px wide');
      }
    }
    const wrong = errors.filter((e) => /pageerror/.test(e));
    if (wrong.length) fails.push('PF-8 the page threw ' + wrong[0]);
    await ctx.close();
  }
  for (const [side, viewport] of Object.entries(SIZES)) {
    if (!runs('PF-2', 'PF-3', 'PF-4', 'PF-5')) break;
    const { ctx, page, errors } = await open({ viewport, touch: true, before: NEW, residue: { coach: { hidden: true } },
      mutateEnv: (e) => { e.hunt.hunt_id = 'millrace_sewer'; } });   // the Mill Cellar shows no Analyzer (iron-hud.css THE FIRST FIGHT)
    if (!await wait(page, () => !!document.querySelector('.ph-hearth .hi-medal'))) { fails.push('PF-2 ' + side + ': the heroes and the hearth never came'); await ctx.close(); continue; }
    await page.waitForTimeout(600);
    const tap = async (q) => { await page.locator(q).first().tap({ timeout: 4000 }); await page.waitForTimeout(700); };
    const say = async (rule, qs) => { for (const l of await page.evaluate(LOST, qs)) fails.push(rule + ' ' + side + ': ' + l); };
    const sheet = () => page.evaluate(() => document.documentElement.getAttribute('data-sheet'));

    await shot(page, side + '-1-fight');
    await say('PF-2', ['.ph-face', '.ph-hearth', '.ph-top']);
    const row = await page.evaluate(() => ({ small: [...document.querySelectorAll('.ph-face, .ph-hearth')].filter((e) => e.getBoundingClientRect().height < 44).length,
      over: ['.char-strip', '.turn-phone'].filter((q) => [...document.querySelectorAll(q)].some((e) => e.getClientRects().length)), top: Math.round(document.querySelector('.hs-shell').getBoundingClientRect().top) }));
    if (row.small || row.over.length || row.top) fails.push('PF-2 ' + side + ': ' + JSON.stringify(row));

    if (runs('PF-3')) await tap('.ph-face');
    await shot(page, side + '-2-hero');
    if (!runs('PF-3')) { /* another rule's mutant */ } else if (await sheet() !== 'hero') fails.push('PF-3 ' + side + ': a hero\'s tap raised ' + await sheet());
    else {
      await say('PF-3', ['.hi-bar .hb-slot', '.ph-foot > button']);
      const wide = await page.evaluate(() => Math.round(document.querySelector('.hi-bar').getBoundingClientRect().width));
      if (wide < viewport.width - 2) fails.push('PF-3 ' + side + ': the sheet is ' + wide + ' px of the page\'s ' + viewport.width);
      if (!await page.evaluate(() => document.querySelector('.hi-bar').classList.contains('has-controls'))) await tap('.ph-foot > button');
      await shot(page, side + '-3-rules');
      const five = await page.evaluate(() => [...document.querySelectorAll('.hi-bar .hi-pop-go')].filter((e) => e.getBoundingClientRect().width >= 90 && e.scrollWidth <= e.clientWidth + 1).length);
      if (five !== 5) fails.push('PF-3 ' + side + ': Combat Rules shows ' + five + ' of its 5 settings whole');
      await say('PF-3', ['.hi-bar .hi-pop-go']);
    }

    await page.evaluate(() => document.documentElement.removeAttribute('data-sheet'));
    if (runs('PF-4')) await tap('.ph-hearth');
    await shot(page, side + '-4-menu');
    if (!runs('PF-4')) { /* another rule's mutant */ } else if (await sheet() !== 'menu') fails.push('PF-4 ' + side + ': the hearth\'s tap raised ' + await sheet());
    else {
      await tap('.ph-menu [data-hs-open="hunts"]');
      if (!await wait(page, () => !!document.querySelector('[data-hs-win="hunts"] .hw-hunt'))) fails.push('PF-4 ' + side + ': Hunts did not open from the menu');
      else {
        await page.waitForTimeout(500);
        await shot(page, side + '-5-hunts');
        await say('PF-4', ['.hi-party', '.hmap-tab.is-on', '[data-hs-win="hunts"] .hs-close']);
        await tap('[data-hs-win="hunts"] .hw-hunt');
        await shot(page, side + '-6-ground');
        await say('PF-4', ['.hw-hunt-detail .hw-hd-foot > button', '.hw-hunt-detail .hf-risk-go', '.hw-hunt-detail .hw-hd-tab[aria-selected="true"]']);
        const wide = await page.evaluate(WIDER, '.hw-hunt-detail'), tip = await page.evaluate(() => !!document.querySelector('.hw-tip.is-on')), room = await page.evaluate(() => document.querySelector('.hw-hd-page').clientHeight);
        if (wide.length) fails.push('PF-4 ' + side + ': wider than the ground\'s page: ' + wide.join(', '));
        if (tip) fails.push('PF-4 ' + side + ': the ground\'s card lies over the page its tap opened');
        if (room < 120) fails.push('PF-4 ' + side + ': the ground\'s page has ' + room + ' px to read in');
        await tap('[data-hs-win="hunts"] .hs-back');
        if (!await wait(page, () => !!document.querySelector('.hw-hunt-list') && document.querySelector('.hw-hunt-list').getClientRects().length > 0, null, 2000)) fails.push('PF-4 ' + side + ': Back did not bring the list again');
        await tap('[data-hs-win="hunts"] .hs-close');
      }
    }

    await page.evaluate(() => document.documentElement.removeAttribute('data-sheet'));
    if (runs('PF-5')) await tap('.ph-top');
    await shot(page, side + '-7-hunt');
    if (!runs('PF-5')) { /* another rule's mutant */ } else if (await sheet() !== 'hunt') fails.push('PF-5 ' + side + ': the place line\'s tap raised ' + await sheet());
    else {
      await say('PF-5', ['.ht-tools > .is-leave', '.hs-widget.is-analyzer']);
      await tap('.ht-tools > button:not([hidden]):not(.is-leave)');
      if (!await wait(page, () => !!document.querySelector('[data-hs-win="hunt-summary"] .hsum-card.is-on .rr-cols'))) fails.push('PF-5 ' + side + ': Report did not open the Hunt Report');
      else {
        await page.waitForTimeout(500);
        await shot(page, side + '-8-report');
        await say('PF-5', ['[data-hs-win="hunt-summary"] .hsum-actions > button', '[data-hs-win="hunt-summary"] .hs-close']);
        const cols = await page.evaluate(() => { const e = document.querySelector('.hsum-card.is-on .rr-cols'); return { h: e.clientHeight, w: e.scrollWidth - e.clientWidth }; });
        /* read on a phone (Tyler, 2026-12-27: "Hunt report is hard to read"): every hero across the page, the hunt's figures a size up, no press cut, and more of
           the page to the report than to its presses */
        const hard = await page.evaluate(() => {
          const card = document.querySelector('.hsum-card.is-on'), all = (q) => [...card.querySelectorAll(q)].filter((e) => e.getClientRects().length), out = [], wide = card.getBoundingClientRect();
          for (const e of all('.rr-heroes > li, .rr-facts > section, .rp-figs dd')) { const r = e.getBoundingClientRect(); if (r.left < wide.left - 1 || r.right > wide.right + 1) out.push((e.className || e.tagName) + ' off the page'); }
          for (const b of all('.hsum-actions > button')) if (b.scrollWidth > b.clientWidth + 1) out.push(b.innerText + ' cut');
          const px = Math.min(...all('.rp-figs dd:not(.rp-sub)').map((e) => parseFloat(getComputedStyle(e).fontSize))), up = innerHeight > innerWidth;
          if (px < (up ? 22 : 18)) out.push('figures of ' + px + ' px');
          if (!all('.rp-figs dd').length || !all('.rr-heroes > li').length) out.push('no figures or no heroes to read');
          if (wide.height < card.closest('.hs-win-body').clientHeight - 40) out.push('the report is ' + Math.round(wide.height) + ' px tall in a page of ' + card.closest('.hs-win-body').clientHeight);
          const free = card.querySelector('.hsum-foot').getBoundingClientRect().top - wide.top, page = up ? card.clientHeight : card.querySelector('.rr-cols').clientHeight;
          if ((up && getComputedStyle(card).overflowY !== 'auto') || free < page * .6) out.push('the report has ' + Math.round(free) + ' px over its presses');
          return out.join(', ');
        });
        if (hard) fails.push('PF-5 ' + side + ': the report is hard to read: ' + hard);
        if (cols.h < 150 || cols.w > 1) fails.push('PF-5 ' + side + ': the report\'s page is ' + cols.h + ' px tall and ' + cols.w + ' px too wide');
      }
    }
    const wrong = errors.filter((e) => /pageerror/.test(e));
    if (wrong.length) fails.push('PF-2 ' + side + ': the page threw ' + wrong[0]);
    await ctx.close();
  }
});

const CSS = 'src/styles/phone.css';
const MUTANTS = [
  ['PF-1 the new screens on for every phone', 'src/render/ui-skin.js', "look = !!win.document.documentElement.getAttribute('data-upright')", 'look = true'],
  ['PF-1 the switch is not kept', 'src/platform/load-shell.js', "if (asked && store) store.set('hr-phone-look', asked[1]);", ''],
  ['PF-2 the World starts under a hero strip that is not there', CSS, '.hs-shell { inset: 0; }', '.hs-shell { }'],
  ['PF-3 Combat Rules squeezed into the old plaque\'s five columns', CSS, 'grid-template: none / repeat(2, minmax(0, 1fr));', 'grid-template-columns: repeat(2, minmax(0, 1fr));'],
  ['PF-4 the ground\'s card stays over its page', 'src/shell/windows/item-tip.js', "phone = touch && phoneLook(doc)", 'phone = false'],
  ['PF-4 the list and the ground\'s page together', CSS, '.is-iron:not(.is-paged) .hw-hunt-detail { display: none; }', '.is-iron:not(.is-paged) .hw-hunt-detail { }\n:root[data-phone] #panel-world .is-iron.is-paged .hw-hd-page { max-height: 20px; }'],
  ['PF-6 the first windows at their full width on a narrow page', 'src/app/iron/stage.js', 'wide = Math.min(now.width, W - 16)', 'wide = now.width'],
  ['PF-7 the town windows keep their two columns', CSS, '.hs-win-body :is(.ti, .tr, .bt, .so-host, .so, .si, [data-farm-door]) { flex: 1 1 0; display: flex; flex-direction: column; height: auto; }', '.hs-win-body :is(.tr, .bt) { flex: 1 1 0; display: flex; flex-direction: column; height: auto; }'],
  ['PF-7 the Book opened on a page keeps its list over it', 'src/shell/windows/book-iron/book.js', "one && sc.list", 'one'],
  ['PF-8 a hidden control leads nowhere', 'src/shell/widgets/phone-hud.js', "if (of === 'action-bar') return face;", "if (of === 'action-bar') return null;"],
  ['PF-8 Supplies opens where the old bar was', CSS, '#panel-world .hi-bar > .hi-supwin { left: -20px;', '#panel-world .hi-bar > .hi-supwin { left: 200px;'],
  ['PF-8 a notice takes the lesson\'s room', CSS, 'margin: 0 auto; max-height: max(150px, 100dvh - 300px);', 'margin: 0 auto;'],
  ['PF-8 the abilities squeezed beside the facts', CSS, '.cfa .cfa-mid { flex: 1 1 0; display: flex;', '.cfa .cfa-mid { flex: 1 1 0; display: grid;'],
  ['PF-7 Storage hides behind the Inventory', 'src/shell/windows/storage.js', '!phoneLook(ctx.doc) && ', ''],
  ['PF-5 the party is a strip off the page again', CSS, '.rr > .rr-row:not([hidden]) { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 14px; width: 100%;', '.rr > .rr-row:not([hidden]) { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 14px; width: 580px;'],
  ['PF-5 the report never gets its room', CSS, 'flex-direction: column; box-sizing: border-box; height: 100%; }', 'flex-direction: column; }'],
];
const G = { guard: 'tests/phone-fight.mjs', green: 'off until asked for; the heroes, the sheets, the menu, Hunts and the Hunt Report stand under a thumb, upright and sideways',
  pure: null, checks, mutants: MUTANTS, companion: {}, judges: {} };
process.exit(process.argv.includes('--mutate') ? await mutate(G) : await plain(G));
