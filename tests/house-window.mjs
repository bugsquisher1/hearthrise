#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/house-window.mjs — THE HOUSE WINDOW'S RULES, IN A REAL CHROMIUM.
//
//   node tests/house-window.mjs            the rules
//   node tests/house-window.mjs --mutate   every planted defect must turn a NAMED rule RED (stopping at the first); a throw, a plant
//                                          that does not parse or a line with no HW id is HARNESS, never a catch (tests/_mutant-verdict.mjs)
//
// mutant-anchors: src/shell/windows/house.js src/session/home-sections.js src/session/home-intents.js src/session/refusal.js
//
// play.html with supabase-js and the REST paths stubbed (tests/_client-harness.mjs);
// the character is tests/fixtures/alpha-envelope.json (Tyler: 5,200 gold, 40 normal logs,
// 10 copper ore) plus the account's `home` and `depot` sections and its Storage (`bank`:
// 30 oak logs, 25 normal logs) below.
//   HW-1  the House opens from its launcher key (E) with zero console errors and
//         names the account's home (the server's tier name) as shared, and says who
//         pays: the shared purse, then Tyler's bag first and then Storage
//   HW-2  UPGRADE HOUSE: only the next size, its button 'Upgrade House' (rooms say 'Upgrade Room'); it lists what
//         it opens and its whole price against the bag, short lines marked, and
//         the button stays off while anything is short; held and later sizes are not listed
//   HW-3  ROOMS: a built room says its rung and what it does now; a room the home
//         has not opened names the tier that opens it; a room whose rungs do
//         nothing offers no purchase
//   HW-4  A CHEST, PRICE FIRST: Build only opens the confirmation (nothing sent);
//         Pay sends exactly ONE hr_storage_chest_build naming the chest and the
//         QUOTED gold, every control off until the server answers
//   HW-5  A ROOM RUNG THROUGH THE ENGINE: Pay sends ONE hr-accrue unlock_buy with
//         the offer id and nothing that could be a price; the server's refusal
//         is said in plain words
//   HW-6  FAIL SAFE: with no home / depot sections nothing is offered and the
//         window says it is reading the house
//   HW-7  BAG + STORAGE (2027-01-10-house-from-storage.sql): each line says what the
//         bag and the Storage hold ('Normal Log 60 (40 in your bag + 25 in Storage)');
//         a rung the bag alone cannot pay but bag + Storage can is offered; one that
//         both together cannot is short and off; the confirmation names each material's real source (QA pass 7: the bag, Storage, or the split)
//   HW-8  A SHORTFALL IN THE SERVER'S NUMBERS: a build refused insufficient_item says
//         the bag and Storage counts the server sent
//   HW-10 THE DEED SAYS WHAT IT OPENED (critic 2026-12-13 C1-F13: buying the House changed nothing a player could see): the answer reads
//         "Bought the House · Opens the Garden" from the server's rooms, never a held room; a room rung's answer is its name alone
//   HW-9  A HELD ROOM IS NOT SOLD (src/data/homestead-tiers.js HELD_HOME_ROOMS: the Trophy
//         Room hangs nothing): the server still lists its next rung, open and payable,
//         and the window says nothing is to build, claims no perk and offers no purchase;
//         before the home opens it, the next deed does not name it and it waits on nothing
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job in-page-2, step "House window (play.html)"):
//  THE HOUSE WINDOW (2026-10-22): the account's one home from the server
//  (`home`, `depot`), a chest at its quoted price after a confirmation, a
//  room rung through the engine's unlock_buy, refusals in words, fails safe.
//  --mutate plants six defects.
// ════════════════════════════════════════════════════════════════════════
// site-ui: today (it reads today's own screens on a computer; the new interface's are read by the *-iron tests)
import { chromium } from 'playwright';
import { leaseBrowser } from './_chrome.mjs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ROOT, serve, SDK_STUB } from './_client-harness.mjs';
import { pinFonts } from './_test-fonts.mjs';
import { judgePlanted, report, exitOf, cleanControl, stopAtFirstRed, FIRST_RED } from './_mutant-verdict.mjs';
import { bootAnswer } from './_boot-answer.mjs';

const BASE_ENV = JSON.parse(await readFile(join(ROOT, 'tests/fixtures/alpha-envelope.json'), 'utf8'));
const clone = (o) => JSON.parse(JSON.stringify(o));
const SECTIONS = {
  home: { tier: 1, tiers: [
    { offer: 'property.homestead', name: 'House', tier: 1, gold: 400, items: { normal_log: 30 }, need: 0, owned: true },
    { offer: 'property.farmstead', name: 'Farmstead', tier: 2, gold: 2500, items: { oak_log: 40, copper_ore: 5 }, need: 1, owned: false },
    { offer: 'property.manor', name: 'Manor', tier: 3, gold: 10000, items: { iron_ore: 40 }, need: 2, owned: false }],
  rooms: [
    /* the Garden is the one room the Homestead opens that the bench cut keeps (homestead-tiers.js HELD_HOME_ROOMS holds the Kitchen) */
    { room: 'garden', name: 'Garden', level: 1, rungs: 5, opens: 1, rung_name: 'Kitchen Garden',
      next: { offer: 'room.garden.2', name: 'Herb Rows', rung: 2, gold: 600, items: { normal_log: 60 }, need: 1, item: null } },
    { room: 'cellar', name: 'Cellar', level: 0, rungs: 5, opens: 2, rung_name: null,
      next: { offer: 'room.cellar.1', name: 'Root Cellar', rung: 1, gold: 1200, items: { normal_log: 60 }, need: 2, item: null } },
    /* HW-3: held by the cut, built before it. Its rung and perk row are the server's, the window sells neither. */
    { room: 'kitchen', name: 'Kitchen', level: 1, rungs: 5, opens: 1, rung_name: 'Hearthstone',
      next: { offer: 'room.kitchen.2', name: 'Iron Stove', rung: 2, gold: 2000, items: { normal_log: 20 }, need: 1, item: null } },
    /* HW-9: held. Open at this home's tier and in the purse's reach here, so only the hold keeps it off sale. */
    { room: 'trophy', name: 'Trophy Room', level: 1, rungs: 5, opens: 1, rung_name: 'Trophy Wall',
      next: { offer: 'room.trophy.2', name: 'The Hall', rung: 2, gold: 2000, items: { normal_log: 10 }, need: 1, item: null } }] },
  depot: { used: 54, cap: 120, base: 100, tier: 1, chests: [
    { chest: 'millrace_crate', name: 'Millrace Crate', stacks: 20, tier: 0, gold: 1500, items: { normal_log: 40 }, built: true },
    { chest: 'thicketwood_chest', name: 'Thicketwood Chest', stacks: 30, tier: 1, gold: 3000, items: { normal_log: 10 }, built: false },
    { chest: 'ironbanded_strongbox', name: 'Ironbanded Strongbox', stacks: 50, tier: 2, gold: 25000, items: { iron_bar: 25 }, built: false }],
  next: { chest: 'thicketwood_chest', name: 'Thicketwood Chest', stacks: 30, tier: 1, gold: 3000, items: { normal_log: 10 }, can_build: true, why: null } },
  /* The account's Storage (hr_state_of `bank`): the House counts it after the bag. */
  bank: { oak_log: 30, normal_log: 25 },
};
const W = '[data-hs-win="house"] ';
const wait = (page, fn, arg, ms = 8000) => page.waitForFunction(fn, arg, { timeout: ms }).then(() => true, () => false);

async function stub(page, s) {
  await page.route('**/src/vendor/supabase-js-*.js*', (r) => r.fulfill({ contentType: 'text/javascript', body: SDK_STUB }));
  await pinFonts(page);
  await page.route('https://nezapsylztqbbwuwembx.supabase.co/**', async (r) => {
    const name = r.request().url().split('?')[0].split('/').pop();
    const body = JSON.parse(r.request().postData() || '{}');
    s.calls.push({ name, body });
    const json = (b, status = 200) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(b) });
    /* HW-5's press is the first rung ask and the server refuses it on the home; HW-8's, the second, on the logs */
    if (name === 'hr-accrue' && body.verb === 'unlock_buy' && s.calls.filter((c) => c.name === 'hr-accrue' && c.body.verb === 'unlock_buy').length > 1) {
      return json({ ok: false, verb: 'unlock_buy', error: 'insufficient_item', stage: 'buy',
        detail: { ok: false, error: 'insufficient_item', item_id: 'normal_log', have: 59, need: 60, bag: 40, storage: 19 } }, 409);
    }
    if (name === 'hr-accrue' && body.verb === 'unlock_buy') {
      await new Promise((ok) => setTimeout(ok, 300));
      return json({ ok: false, verb: 'unlock_buy', error: 'prereq_property_tier', have: 1, need: 2 }, 409);
    }
    /* the start read (hr_boot, 1183-boot-one-read.sql): this stub's own hr_load answer for each slot it names */
    if (name === 'hr_boot') return json(bootAnswer(JSON.parse(r.request().postData() || '{}'), (slot) => ((body) => Object.assign(clone(s.env), { version: ++s.version, ok: true }))({ p_slot: slot })));
    if (name === 'hr_load' || name === 'hr-accrue') return json(Object.assign(clone(s.env), { version: ++s.version, ok: true }));
    if (name === 'hr_storage_chest_build') { await new Promise((ok) => setTimeout(ok, 400)); return json({ ok: true }); }
    return json({ ok: true });
  });
}

async function signInAndPlay(page, base) {
  await page.goto(base + '/play.html', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await wait(page, () => document.querySelector('form[data-auth="sign-in"]'));
  await page.fill('input[name=email]', 'qa@example.test');
  await page.fill('input[name=password]', 'not-a-real-password');
  await page.click('.auth-submit');
  await wait(page, () => document.querySelector('[data-app="play"][data-slot="0"]'));
  await page.click('[data-app="play"][data-slot="0"]');
  return wait(page, () => document.querySelector('.hs-launchers'));
}

async function checks(overrides, { stopAtFirst = false } = {}) {
  const fails = [];
  if (stopAtFirst) stopAtFirstRed(fails);   // a mutant needs ONE red rule (tests/_mutant-verdict.mjs)
  const { server, port } = await serve(overrides);
  const browser = await leaseBrowser(chromium);
  const open = async (sections) => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    page.setDefaultTimeout(6000);
    const errors = [];
    page.on('console', (m) => { if (m.type() === 'error' && !/409/.test(m.text())) errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
    const s = { env: Object.assign(clone(BASE_ENV), sections), version: 1, calls: [] };
    await stub(page, s);
    const up = await signInAndPlay(page, 'http://127.0.0.1:' + port);
    await page.keyboard.press('e');
    const opened = up && await wait(page, () => document.querySelector('[data-hs-win="house"] .hw-house'), null, 4000);
    return { ctx, page, errors, s, opened };
  };
  const sent = (s, pred) => s.calls.filter(pred);
  const press = async (page, sel, rule) => { try { await page.click(sel, { timeout: 1500 }); return true; } catch { fails.push(rule + ' could not press ' + sel); return false; } };
  const txt = (page, sel) => page.evaluate((q) => { const e = document.querySelector(q); return e ? e.textContent : null; }, W + sel);
  const lines = (page, list) => page.evaluate((q) => [...document.querySelectorAll(q + ' > li')].map((li) => {
    const b = li.querySelector('[data-hs-act="house-ask"]');
    return { t: li.textContent, short: [...li.querySelectorAll('.hw-mat.is-short')].map((m) => m.textContent), btn: b && b.classList.contains('is-on') ? (b.disabled ? 'off' : 'on') : 'none' };
  }), W + list);
  const idle = (page) => wait(page, () => !document.querySelector('[data-hs-win="house"] .hw-house.is-pending'), null, 4000);
  { // HW-10, pure: the module's own answer words over the fixture's home
    const H = await import(new URL('../src/shell/windows/house.js', import.meta.url).href);
    const HS = await import(new URL('../src/session/home-sections.js', import.meta.url).href);
    const home = HS.homeOf({ read: (k) => clone(SECTIONS)[k] });   // as the window reads it: the held rooms marked (HELD_HOME_ROOMS)
    const said = [H.boughtWords(home, 'property.homestead', 'House'), H.boughtWords(home, 'room.garden.2', 'Garden: Herb Rows')];
    if (JSON.stringify(said) !== JSON.stringify(['Bought the House. Opens Garden.', 'Bought the Garden: Herb Rows'])) fails.push('HW-10 the deed\'s answer reads ' + JSON.stringify(said));
  }
  try {
    {
      const { ctx, page, errors, s, opened } = await open(clone(SECTIONS));
      if (!opened) fails.push('HW-1 the House window did not open from E');
      else {
        if (errors.length) fails.push('HW-1 console errors: ' + errors.join(' | ').slice(0, 300));
        const head = (await txt(page, '.hw-house-name')) + ' / ' + (await txt(page, '.hw-house-note'));
        if (!/House/.test(head) || !/Shared by All Heroes$/.test(head)) fails.push('HW-1 the head reads ' + JSON.stringify(head));
        // HW-2
        const deed = await lines(page, '.hw-deed');
        /* the next size alone, under "Upgrade House", its button named for the house, never a room (Tyler 2026-12-07) */
        const upBtn = await txt(page, '.hw-deed [data-hs-act="house-ask"]');
        const roomBtns = await page.evaluate((q) => [...document.querySelectorAll(q)].map((b) => b.textContent), W + '.hw-rooms [data-hs-act="house-ask"].is-on');
        if (deed.length !== 1 || upBtn !== 'Upgrade House' || roomBtns.some((b) => /House/.test(b)) || !roomBtns.includes('Upgrade Room')
          || !/Farmstead/.test(deed[0].t) || !/Farm Plots: \+2\nOpens: Cellar\nExtra Hunting Time Price: −10%/.test(deed[0].t) || /Kitchen|Trophy/.test(deed[0].t) || !/2,500 gp/.test(deed[0].t) || deed[0].btn !== 'off' || !deed[0].short.some((m) => /Oak Log/i.test(m))
          || deed[0].short.some((m) => /Copper/i.test(m)) || /10,000/.test(deed[0].t)) {
          fails.push('HW-2 the deed reads ' + JSON.stringify(deed));
        }
        /* HW-7 the Farmstead: 40 oak logs against none in the bag + 30 in Storage is short; the copper is in the bag. */
        if (!/Oak Log 40 \(30 in Storage\)/.test(deed[0].t) || !/Copper Ore 5 \(10 in bag\)/.test(deed[0].t)) fails.push('HW-7 the Farmstead\'s lines read ' + JSON.stringify(deed[0].t));
        // HW-3
        const rooms = await lines(page, '.hw-rooms');
        const by = (n) => rooms.find((r) => r.t.startsWith(n)) || { t: '', btn: '?' };
        if (!/Hearthstone, 1 of 5\nNothing to Build/.test(by('Kitchen').t) || /cooking|Iron Stove|gp/.test(by('Kitchen').t) || by('Kitchen').btn !== 'none') fails.push('HW-3 the held Kitchen reads ' + JSON.stringify(by('Kitchen')));
        /* the Cellar sells again (Tyler 2026-12-27): it says what its first level gives, and waits on the house it needs */
        if (!/Effect: food and drinks restore 10% more on hunts/.test(by('Cellar').t) || !/Requires Farmstead/.test(by('Cellar').t) || by('Cellar').btn !== 'none') fails.push('HW-3 the Cellar reads ' + JSON.stringify(by('Cellar')));
        // The Garden has a purpose (game-designer ruling 2026-10-22): its rung is offered and says what it builds,
        // on the ONE field the account's heroes share (Tyler 2026-10-23, 2026-12-14-shared-farm.sql).
        if (!/Kitchen Garden, 1 of 5: 1 more shared farm plot\nNext: Herb Rows, 2 more shared farm plots/.test(by('Garden').t) || by('Garden').btn === 'none' || !/600 gp/.test(by('Garden').t)) fails.push('HW-3 the Garden reads ' + JSON.stringify(by('Garden')));
        /* HW-7 60 logs: 40 in the bag alone is short, 40 + 25 in Storage is not. */
        if (!/Normal Log 60 \(40 in bag \+ 25 in Storage\)/.test(by('Garden').t) || by('Garden').btn !== 'on' || by('Garden').short.length)
          fails.push('HW-7 the Garden (bag + Storage) reads ' + JSON.stringify(by('Garden')));
        // HW-9
        const held = by('Trophy Room');
        if (!/Trophy Wall, 1 of 5\nNothing to Build/.test(held.t) || /bestiary trophies|The Hall|gp/.test(held.t) || held.btn !== 'none')
          fails.push('HW-9 the held Trophy Room reads ' + JSON.stringify(held));
        // HW-4
        const chests = await lines(page, '.hw-chests');
        /* the built one and the next one: the third comes when it is next (Tyler 2026-12-19) */
        if (chests.length !== 2 || !/Capacity: \+20 Stacks\nBuilt/.test(chests[0].t) || chests[0].btn !== 'none' || chests[1].btn !== 'on'
          || !/54 \/ 120 Stacks/.test(await txt(page, '.hw-chest-n') || '')) fails.push('HW-4 the chests read ' + JSON.stringify(chests));
        await press(page, W + '.hw-chests > li:nth-child(2) [data-hs-act="house-ask"]', 'HW-4');
        await page.waitForTimeout(150);
        if (sent(s, (c) => c.name === 'hr_storage_chest_build').length) fails.push('HW-4 Build sent before the confirmation');
        if (!/Thicketwood Chest/.test(await txt(page, '.hw-confirm-q') || '') || !/3,000 gp/.test(await txt(page, '.hw-confirm-note') || '')) fails.push('HW-4 the confirmation does not state the chest and its price');
        await press(page, W + '[data-hs-act="house-yes"]', 'HW-4');
        await page.waitForTimeout(60);
        if (!(await page.evaluate((q) => document.querySelector(q).disabled, W + '.hw-rooms > li:first-child button'))) fails.push('HW-4 a control stayed on while the build was in flight');
        await idle(page);
        const cb = sent(s, (c) => c.name === 'hr_storage_chest_build');
        if (cb.length !== 1 || cb[0].body.p_chest !== 'thicketwood_chest' || cb[0].body.p_price !== 3000 || cb[0].body.p_slot !== 0) fails.push('HW-4 Pay sent ' + JSON.stringify(cb.map((c) => c.body)));
        // HW-5
        await press(page, W + '.hw-rooms > li:first-child [data-hs-act="house-ask"]', 'HW-5');
        await press(page, W + '[data-hs-act="house-yes"]', 'HW-5');
        await idle(page);
        const ub = sent(s, (c) => c.name === 'hr-accrue' && c.body.verb === 'unlock_buy');
        if (ub.length !== 1 || ub[0].body.offer !== 'room.garden.2' || Object.keys(ub[0].body).some((k) => /price|gold|cost/i.test(k))) fails.push('HW-5 Pay sent ' + JSON.stringify(ub.map((c) => c.body)));
        if (!/^Requires a larger house\. Upgrade it in the House window\./.test(await txt(page, '.hh-intent-msg') || '')) fails.push('HW-5 the refusal reads ' + JSON.stringify(await txt(page, '.hh-intent-msg')));
        // HW-7 the confirmation names the order; HW-8 the server's shortfall in its own numbers
        await press(page, W + '.hw-rooms > li:first-child [data-hs-act="house-ask"]', 'HW-7');
        const note = await txt(page, '.hw-confirm-note') || '';
        /* QA pass 7: each material names where it really comes from, the bag first and then Storage (40 in the bag, 20 of Storage's 25) */
        if (note !== 'Costs 600 gp and 60 Normal Logs (40 from Tyler\'s bag, 20 from Storage)') fails.push('HW-7 the confirmation reads ' + JSON.stringify(note));
        /* ...and a material all in Storage says Storage, one all in the bag says the bag (the page's own module, as served) */
        const shapes = await page.evaluate(async () => {
          const src = Array.from(document.querySelectorAll('script[type=module]')).map((x) => x.src).find(Boolean) || '';
          const v = (/\?v=[^&#]+/.exec(src) || [''])[0];
          const H = await import('/src/shell/windows/house.js' + v);
          return [H.matSource({ id: 'normal_log', qty: 40 }, [], [{ id: 'normal_log', qty: 60 }], 'Torva'),
            H.matSource({ id: 'normal_log', qty: 10 }, [{ id: 'normal_log', qty: 12 }], [{ id: 'normal_log', qty: 60 }], 'Torva')];
        }).catch((e) => ['threw ' + e.message]);
        if (shapes[0] !== '40 Normal Logs from Storage' || shapes[1] !== '10 Normal Logs from Torva\'s bag') fails.push('HW-7 the sources read ' + JSON.stringify(shapes));
        await press(page, W + '[data-hs-act="house-yes"]', 'HW-8');
        await idle(page);
        const short = await txt(page, '.hh-intent-msg') || '';
        if (short !== 'Not enough Normal Logs. You have 40 in your bag and 19 in Storage, and you need 60.') fails.push('HW-8 the shortfall reads ' + JSON.stringify(short));
      }
      await ctx.close();
    }
    { // HW-9, before the home opens it: the held room is not what the next deed opens, and it waits on nothing
      const early = clone(SECTIONS);
      Object.assign(early.home.rooms.find((r) => r.room === 'trophy'), { level: 0, opens: 2, rung_name: null });
      const { ctx, page, opened } = await open(early);
      if (!opened) fails.push('HW-9 the window did not open with the held room unopened');
      else {
        const deed = await lines(page, '.hw-deed');
        const held = (await lines(page, '.hw-rooms')).find((r) => r.t.startsWith('Trophy Room')) || { t: '', btn: '?' };
        if (!deed[0] || !/Opens: Cellar\n/.test(deed[0].t) || /Trophy/.test(deed[0].t)) fails.push('HW-9 the next deed reads ' + JSON.stringify(deed[0] && deed[0].t));
        if (!/^Trophy RoomNothing to Build/.test(held.t) || held.btn !== 'none') fails.push('HW-9 the unopened held Trophy Room reads ' + JSON.stringify(held));
      }
      await ctx.close();
    }
    { // HW-3, an account with no house yet: the first size opens the Garden, which says what it will do and sells nothing before then
      const camp = clone(SECTIONS);
      camp.home.tier = 0; camp.home.tiers[0].owned = false;
      Object.assign(camp.home.rooms.find((r) => r.room === 'garden'), { level: 0, rung_name: null, next: { offer: 'room.garden.1', name: 'Kitchen Garden', rung: 1, gold: 100, items: { normal_log: 10 }, need: 1, item: null } });
      const { ctx, page, opened } = await open(camp);
      if (!opened) fails.push('HW-3 the window did not open with no house');
      else {
        const deed = await lines(page, '.hw-deed');
        const garden = (await lines(page, '.hw-rooms')).find((r) => r.t.startsWith('Garden')) || { t: '', btn: '?' };
        if (!deed[0] || !/Opens: Garden/.test(deed[0].t)) fails.push('HW-3 the first deed reads ' + JSON.stringify(deed[0] && deed[0].t));
        if (!/Requires House\nEffect: 1 more shared farm plot/.test(garden.t) || garden.btn !== 'none') fails.push('HW-3 the unopened Garden reads ' + JSON.stringify(garden));
      }
      await ctx.close();
    }
    { // HW-6
      const { ctx, page, opened } = await open({});
      if (!opened) fails.push('HW-6 the window did not open without the sections');
      else {
        if (!/^Loading the house/.test(await txt(page, '.hw-house-note') || '')) fails.push('HW-6 the head does not say it is reading the house');
        if (await page.evaluate((q) => document.querySelectorAll(q).length, W + '[data-hs-act="house-ask"]') !== 0) fails.push('HW-6 purchases were offered with no server sections');
      }
      await ctx.close();
    }
  } catch (e) { if (e !== FIRST_RED) throw e; } finally {
    await browser.close();
    server.close();
  }
  return fails;
}

const MUTANTS = [
  ['the chest is sent at a price of its own', 'src/shell/windows/house.js', 'buildChest(ctx.account, cs, ask.id, step.gold)', 'buildChest(ctx.account, cs, ask.id, step.gold - 1)'],
  ['Build sends without a confirmation', 'src/shell/windows/house.js',
    "if (step) { sc.ask = { kind, id, gold: step.gold }; sc.msg = ''; repaint(); }",
    "if (step && kind === 'chest') runIntent(sc, repaint, () => buildChest(ctx.account, cs, id, 3000), 'x');"],
  ['a short purse or bag still buys', 'src/shell/windows/house.js', "patchAsk(li.querySelector('[data-hs-act=\"house-ask\"]'), 'home', isNext ? tier.offer : null, t('house.upgrade_house'), isNext && afford && !sc.pending);",
    "patchAsk(li.querySelector('[data-hs-act=\"house-ask\"]'), 'home', isNext ? tier.offer : null, t('house.upgrade_house'), isNext && !sc.pending);"],
  ['a room the home has not opened is offered', 'src/shell/windows/house.js', 'const buyable = open && useful && n && !gated;', 'const buyable = useful && n;'],
  ['a held room\'s next rung reaches the window', 'src/session/home-sections.js', 'const held = r.held === true || HELD_HOME_ROOMS.includes(r.room);', 'const held = r.held === true;'],
  ['a held room still claims its perk', 'src/shell/windows/house.js', 'const idle = r.held || (open && !useful);', 'const idle = open && !useful;'],
  ['the deed still says it opens a held room', 'src/shell/windows/house.js', "      const opens = home.rooms.filter((r) => r.opens === tier.tier && !r.held)", "      const opens = home.rooms.filter((r) => r.opens === tier.tier)"],
  ['the reader invents a home', 'src/session/home-sections.js', "  const h = read(cs, 'home');\n", "  const h = read(cs, 'home') || { tier: 0, tiers: [{ offer: 'property.homestead', name: 'Home', tier: 1, need: 0, gold: 1, items: {} }], rooms: [] };\n"],
  ['the room rung goes to the wrong verb', 'src/session/home-intents.js', "cs.edgeIntent('unlock_buy', { offer, shown: shownGold })", "cs.edgeIntent('shop_buy', { offer, qty: 1, shown: shownGold })"],
  ['the Storage is not counted (the bag alone pays)', 'src/shell/windows/house.js', 'const inStorage = stored ? stored.get(it.id) || 0 : null;', 'const inStorage = null;'],
  ['the head still says the hero pays from their own gold and bag', 'src/data/text/house.js', "  head_note: 'Shared by All Heroes',", "  head_note: 'One Hero Only',"],
  ['the confirmation breaks on its own words', 'src/shell/windows/house.js', '    const who = nameOf(cs);\n', ''],
  ['a chest past the next one is listed', 'src/shell/windows/house.js', 'chests.chests.filter((c) => c.built || (chests.next && chests.next.chest === c.chest))', 'chests.chests'],
  ['the refusal drops the server\'s counts', 'src/session/refusal.js', '    counts: countsOf(named),\n', '    counts: null,\n'],
  /* QA pass 7: the confirmation said "from Torva's bag" for logs that were all in Storage */
  ['the confirmation names the bag for Storage\'s material', 'src/shell/windows/house.js', "  if (!fromBag) return t('house.mat_from', { mat, from: t('house.from_storage') });", "  if (!fromBag) return t('house.mat_from', { mat, from: bagWords });"],
  ['the confirmation names one source for a split', 'src/shell/windows/house.js', "  return t('house.mat_split', { mat, bag: whole(fromBag), from: bagWords, storage: whole(fromStorage) });", "  return t('house.mat_from', { mat, from: bagWords });"],
];

async function main() {
  if (!process.argv.includes('--mutate')) {
    const fails = await checks(null);
    for (const f of fails) console.log('  ✗ ' + f);
    console.log(fails.length ? 'house-window: ' + fails.length + ' rule(s) RED'
      : 'house-window: opens on E; the deed, rooms and chests from the server; a chest at its quoted price after a confirmation; a rung through unlock_buy; refusals in words; a held room is not sold; fails safe');
    process.exit(fails.length ? 1 : 0);
  }
  const clean = await cleanControl(() => checks(null));
  console.log(clean.line);
  if (clean.code) process.exit(clean.code);
  /* A mutant is caught only by a NAMED rule (HW-n); a plant that does not parse, a step that throws, or a line with no rule id is
     HARNESS, never a catch (tests/_mutant-verdict.mjs; lane/c-hollow-proofs-browser 2026-11-20: this loop scored ANY fail line). */
  const counts = { caught: 0, harness: 0, escaped: 0 };
  for (const [name, file, from, to] of MUTANTS) {
    const text = (await readFile(join(ROOT, file), 'utf8')).replace(/\r\n/g, '\n');
    if (!text.includes(from)) { console.log('  ✗ ' + name + ' — HARNESS: anchor not found in ' + file); counts.harness++; continue; }
    const plant = { [file]: text.replace(from, to) };
    console.log(report(name, await judgePlanted(plant, () => checks(plant, { stopAtFirst: true })), counts));
  }
  console.log(exitOf(counts) ? 'house-window --mutate: ' + counts.escaped + ' escaped, ' + counts.harness + ' HARNESS (not catches)'
    : 'house-window --mutate: ' + MUTANTS.length + '/' + MUTANTS.length + ' mutants caught, each by a named rule');
  process.exit(exitOf(counts));
}

main();
