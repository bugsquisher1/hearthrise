#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/early-iron.mjs — THE EARLY GAME'S WINDOWS UNDER THE NEW INTERFACE (?ui=iron; the owner's approved prototype, 2026-12-22):
// Recruit Heroes (src/shell/windows/recruit.js), the Cache (cache.js), the death card (death-iron.js), Welcome Back (src/shell/return-report.js), and
// what the Hunt Report leads to (report-next.js).
//
//   node tests/early-iron.mjs                 every rule, in the real page on a stub server
//   node tests/early-iron.mjs --mutate        every planted defect must turn its rule RED
//   ... --shots DIR                           the windows, for the visual gate
//
//   EI-1  Recruit Heroes: a row for each hero the server offers, its weapon saying the role; a bad name stops the press and says why; one ask
//   EI-2  the Cache: its price on Open, one press to pay it; three rewards, and the press on one keeps it (nothing after it), what was kept on the last page
//   EI-3  the death card: who fell and to what, the server's own XP lost and saved, Bless; a window opened beside it never moves it over the hero tabs
//   EI-35 the first screen's Start Hunt in view at 1366x641 and 1280x593 with the names clear of it, and in view lower still or under a tip, in three languages
//   EI-33 Welcome Back that comes late stays closed once closed, and waits while a window the player just opened is open (the 50-party audit, 2026-12-26)
//   EI-36 Open All waits and goes on when the server says a press came too soon, and after a choice that was refused (a player on live, 2026-12-28)
//   EI-37 at a choice of an Open All, Quick Open takes over the rest: asked first, lit until the choice, which starts it
//   EI-38 the next cache of an Open All leaves with the choice, no other screen between, each reward kept once: also with the two out of order and an answer lost
//   EI-39 each Seal's square counts its own rarity, in the bag and on the return card, and opens the report on it (owner 2026-12-29)
//   EI-31 Report a Problem at 1366x641 in the three languages: Send stands under the line that says what else is sent (the 50-party audit, 2026-12-26)
//   EI-32 the report on half a screen (955x936) with a six-figure hunt and its highlights: every line of the column and of the stage whole, no bar across, in three languages
//   EI-34 the report where the screen is scaled (110, 125 and 175 %), in three languages: each hero's comparison in its own column, no word on another, the last Trait over Equip
//   EI-4  Welcome Back: the hunt's report tells the return of a hunt it holds, one that ended before the player left too (H177), and no other (a job, training, another hunt, the switch off); a job's own card has no gray plates
//   EI-5  the switch off: the live windows as they were, and the new stylesheet never asked for
//   EI-6  the first Hunt Report: no Town Tasks, gold or stamina on it (owner 2026-12-22: "i thought we were removing town tasks from this screen?");
//         the Recommended Hunt drawn, its Travel opening Hunts on that ground; Your Party Awaits with Recruit Heroes over what the hunt raised; no task list and no empty Seals row (H65, H03); Close.
//         An unopened Rare holds that place until it is opened, a second hunt is not called the first, and the live report keeps its Town Tasks
//   EI-7  a hero slain while its party hunts on (next-copy review H15): it leaves the party's cards and stands under Your Heroes with where it is;
//         the card's words are read over nothing of the fight, it says what Steady means, and the Blessing reads Active once bought; Rejoin asks in
//         one line with the hero's name; with Details open it lies over no action; closed, the way back is on the hero's own card. The party leaving its
//         hunt never empties an open card: the Hunt Report takes its place (H55)
//   EI-8  the report's foot (review 2026-12-23 H26, H31): Hunt Again says why it waits, for the party still on its way home or for Stamina; Sell Spare Gear
//         has its price, asks first and sells once for each hero; no press moves as the party comes home or while the question stands
//   EI-9  a Rare open on the report during a hunt (H76, H78): the hero is told what its role uses and Item Details' verdict; the sheet keeps what the item
//         gives; Equip held off by the hunt says so in a label under the press, over no name and no tab; put on, its slot says Equipping and how long
//         one press closes a running hunt's report: Continue Hunting, never Close beside it
//   EI-10 a Cache opened from the report (H84): every own hero's caches in one window; Open All pays one at a time and opens the next after each choice, a double-click choosing once,
//         a press in the first half second or on rewards no longer held choosing nothing
//         hero's, each paid for by its own holder; the report then offers what it found no more, and never the older panel under the line
//   EI-29 Quick Open: its count is what the day and the purse allow; the first press asks with the total, a double-click too; a stop puts the rewards up and the choice
//         carries it on; at the end how many, what they cost and why the rest stay sealed; no room for a reward says to sell an item (Tyler 2026-12-26)
//   EI-40 a hero slain on Bold goes back by itself (3602-hero-back.sql): the time left, the lower Depth Limit and Stay in Town on the death card and the hero's
//         own card, in three languages; with nobody left hunting the plate names where it returns to
//   EI-12 a death on a running hunt's report: whose it was and the Depth Limit the hunt goes on with
//   EI-13 a finished hunt's report stands still (H93): as its left column needs more room the window takes it in one step and keeps it, bars drawn as a
//         player's browser draws them, at 1920x1080 and 1911x936; Open All leaves Loot Kept where it stands
//   EI-14 a report opened afresh starts on the newest hunt (H92), whatever older one was read last; it comes back from the Inventory as it was left
//   EI-15 an upgrade among the Loot Kept (T103): the line names its hero and the press beside it is Equip, one `equip` for the hero who holds it; the rest keep Deposit
//   EI-16 Leave Hunt on the report asks on the foot's own line, beside its Confirm, and the second press leaves once (H136)
//   EI-17 a running report has one scrollbar, its column's: held a few px short above the action bar it asks for no more, and a name on two lines makes no window taller (H146)
//   EI-18 Hunt Again for the player's own four with no food and gold under the Gold Reserve asks first, as Start Hunt does, and the second press goes (H150)
//   EI-19 a hunt that ended on a full bag: the report's main press is Open Inventory while the bag is full, and only then; every press lies whole in the foot
//   EI-20 under an open Rare the name of the piece each hero wears stands whole, the verdicts on one line, and the window no taller for it
//   EI-23 one selection on the report: the square pressed last, a Rare's or one of Loot Kept's, holds the sheet and the heroes, before and after Equip; again puts it away
//   EI-21 a hero with a bow and no ammunition (review A12): one sentence, and Select Ammo, which shows that hero and opens Configure Action on its ammunition;
//         the line waits for an answer and goes once the hero can shoot
//   EI-22 at 1366x641 a running report starts with its Seals on one line, each hero's gains in view and one scrollbar; a Seal's square opens it with Break Seal, pressed
//         again it folds back; at 1366x768 the Seal leads as ever
//   EI-24 upgrades on a return to a hunt still running: Equip Upgrades on the foot, nobody leaves; what the hunt refuses is named, and Equip and Go Back In asks first
//   EI-25 a finished hunt's report keeps its best finds: a Very Rare is counted and stands on the shelf beside the Rare, and leads (playtest 2026-12-24)
//   EI-28 Loot Kept keeps what was equipped, sold, stored or given, dimmed and marked, with no press left on it; found again, it is as it was (2026-12-25)
//   EI-30 a ground's name is whole on the report at every width, in Polish too, and only one with no room is drawn smaller (the 50-party audit, 2026-12-26)
//   EI-11 a Seal found after the report's first look (H89): opened again, the report stands on the Seal with its Break Seal
// Exit: 0 green · 1 a rule failed · 2 harness error.
// site-ui: today (it reads today's own screens on a computer; the new interface's are read by the *-iron tests)
// ci-step: in-page-70 | The early game under the new interface - recruits, Caches, the death card, Welcome Back, the first Hunt Report
// ci-run: node tests/early-iron.mjs
// ci-run: node tools/mutant-gate.mjs node tests/early-iron.mjs --mutate
// mutant-anchors: src/shell/cache-queue.js src/shell/windows/inventory/cache.js src/shell/windows/report-gear.js src/shell/death-popup.js src/shell/widgets/iron-fallen.js src/styles/early.css src/styles/iron.css src/styles/shell.css src/shell/windows/recruit.js src/shell/windows/cache.js src/shell/windows/death-iron.js src/shell/windows/death.js src/shell/return-report.js src/shell/windows/report-next.js src/shell/windows/hunt-summary-iron.js src/shell/windows/report-stage.js src/shell/windows/hunt-summary.js src/shell/windows/report-foot.js src/styles/report.css src/shell/windows/report-side.js src/shell/window-manager.js src/shell/windows/report-wear.js src/shell/windows/report-live.js src/shell/shell.js src/shell/go-ask.js src/shell/hunt-go.js src/shell/alerts.js src/shell/widgets/alerts.js src/shell/widgets/action-bar.js src/shell/upgrade-plan.js src/shell/windows/report-find.js src/shell/windows/hunts.js src/shell/pair-view.js src/session/item-fates.js src/shell/rare-square.js src/shell/windows/report-loot.js
// ════════════════════════════════════════════════════════════════════════
import { readFile } from 'node:fs/promises';
import { wait, openWin, pushEnvelope, sent, clone, pageRun, plain, mutate } from './_alpha-windows.mjs';
import { pressBar } from './_bar.mjs';
import { bootAnswer } from './_boot-answer.mjs';
import { withServerLevel } from './_server-level.mjs';
import { UID } from './_client-harness.mjs';
import { ITEMS } from '../src/data/items.js';
import { STARTER_SETS } from '../src/data/start-kit.js';

const TWO = JSON.parse(await readFile(new URL('./fixtures/party-envelope.json', import.meta.url), 'utf8')).characters;

const VIEW = { viewport: { width: 1366, height: 768 } };
const iron = (pg) => pg.addInitScript(() => localStorage.setItem('hr-ui-skin', 'iron'));
const HUNT = ['hunt', 'hunt_analyzer', 'hunt_track', 'hunt_events', 'party'];
const inTown = (e) => { for (const k of HUNT) delete e[k]; e.state = Object.assign({}, e.state, { active_kind: 'idle', active_id: null }); e.gold = 5000; };
const text = (page, sel) => page.$eval(sel, (e) => e.innerText.replace(/\s+/g, ' ')).catch(() => '');
const off = (page, sel) => page.$eval(sel, (b) => b.disabled || b.hidden).catch(() => null);

const RECRUITS = { ready: true, at: 5, level: 5, first: 0, slots: [1, 2, 3], sets: ['tank', 'healer', 'ranger'] };
const C = 'cache_mosslight_glade', OID = '22222222-2222-4222-8222-222222222222', FEE = 2060;
const QUOTE = { ok: true, caches: { [C]: { fee: FEE, coin: 6864 } }, offer: null, day: { done: 0, max: 60 }, press: 15 };
const OFFER = { id: OID, item: C, offers: [{ kind: 'gear', item: 'adept_belt_fine', qty: 1 }, { kind: 'coin', qty: 6864 }, { kind: 'trait', trait: 'last_light', rank: 1, slot: 'boots', base: 'iron_boots' }] };
const died = (e) => {
  const session = e.hunt.session_id;
  e.hunt = Object.assign({}, e.hunt, { hunt_id: 'millrace_sewer', ended: true, session: { end_reason: 'died', ended_at: e.now, phase: 'ended' } });
  e.state = Object.assign({}, e.state, { active_kind: 'idle', active_id: null });
  e.blessings = { permille: 0, free_until: 30, tiers: [{ tier: 1, permille: 500, price: 0, held: false }] };
  e.death_log = [{ id: 777, at: e.now, hunt: 'millrace_sewer', session, monster: 'rat_king', xp: 1240, xp_lost: { melee: 40, level: 1200 }, saved: { level: 300 }, blessings: 1, level_from: 7, level_to: 7 }];
};

/* every weapon a hero can be recruited with, whole inside its own hero's card and under no other press, at 1366x768 and on a large screen (played 2026-12-25: nine
   stood in the row of six, the last three under the next hero's or off the window) */
async function allWeapons(page, R, fails, lang) {
  const all = Object.keys(STARTER_SETS).sort().join();
  for (const size of [{ width: 1920, height: 1080 }, VIEW.viewport]) {
    await page.setViewportSize(size);
    await page.waitForTimeout(400);
    const cards = await page.$$eval(R + '.rc-hero', (l) => l.map((li) => { const c = li.getBoundingClientRect(); return [...li.querySelectorAll('.rc-ways > button')].map((b) => {
      const q = b.getBoundingClientRect(), hit = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2);
      return b.dataset.set + (q.left >= c.left && q.right <= c.right && q.bottom <= Math.min(c.bottom, innerHeight) && b.contains(hit) ? '' : ' hidden'); }).sort().join(); }));
    if (cards.length !== 3 || cards.some((w) => w !== all)) fails.push('EI-1 the weapons a recruit can be given at ' + size.width + 'x' + size.height + ' in ' + lang + ': ' + JSON.stringify(cards));
  }
}

/* EI-35 the first screen's press in view on a small laptop, no part of the page under it (the third party audit, 2026-12-27: at 1366x641 a line of Start Hunt showed) */
async function recruitLowRule({ fails, open, shot }) {
  const R = '[data-hs-win="recruit"] ';
  await Promise.all([['en', true], ['en'], ['pt-BR'], ['pl-PL']].map(async ([lang, tip]) => {
    const o = await open({ viewport: { width: 1366, height: 641 }, shippedFonts: true, before: async (pg) => { await iron(pg); if (lang !== 'en') await pg.addInitScript((l) => localStorage.setItem('hr.lang', l + '@1'), lang); }, oneHero: true, mutateEnv: (e) => { inTown(e); e.recruits = RECRUITS; } });
    if (!o.up || !(await wait(o.page, () => !!document.querySelector('.char-tool.is-recruit'), null, 6000))) fails.push('EI-35 no Recruit Heroes press in ' + lang);
    else {
      await o.page.click('.char-tool.is-recruit');
      await wait(o.page, (r) => document.querySelectorAll(r + '.rc-hero').length === 3, R, 6000);
      await o.page.waitForTimeout(1200);   // the page before the game fades off it
      if (!tip) await o.page.addStyleTag({ content: '.hs-win[data-hs-win="recruit"] :has(> .hs-pointer), .hs-win[data-hs-win="recruit"] .hs-pointer { display: none; }' });   // a new player's first screen has no tip over it
      for (const [width, height] of [[1366, 641], [1280, 593], [1280, 540]]) {
        await o.page.setViewportSize({ width, height }); await o.page.waitForTimeout(400);
        await shot(o.page, 'recruit-' + width + 'x' + height + '-' + lang + (tip ? '-tip' : ''));
        const r = await o.page.evaluate((r) => {
          const box = (e) => e.getBoundingClientRect(), b = document.querySelector(r + '.rc-foot > .hw-primary'), m = box(b), room = box(document.querySelector(r + '.hs-win-body'));
          const top = box(document.querySelector(r + '.rc-foot')).top, low = Math.max(...[...document.querySelectorAll(r + '.rc-fault')].map((e) => box(e).bottom));
          return { seen: m.height > 20 && m.top >= room.top && m.bottom <= Math.min(room.bottom, innerHeight) + 1 && b.contains(document.elementFromPoint(m.left + m.width / 2, m.top + m.height / 2)), under: Math.round(low - top) };
        }, R);
        /* a recruit in a scythe look, by its mark alone: Name still over the buttons (it lay 32 px under them, 2026-12-27) */
        if (!tip && height === 593) {
          const under = await o.page.evaluate((r) => { const all = [...document.querySelectorAll(r + '.rc-stand > canvas')], had = all.map((c) => c.hasAttribute('data-wide')); all.forEach((c) => c.setAttribute('data-wide', ''));
            const low = Math.max(...[...document.querySelectorAll(r + '.rc-name > input')].map((e) => e.getBoundingClientRect().bottom)) - document.querySelector(r + '.rc-foot').getBoundingClientRect().top; all.forEach((c, i) => { if (!had[i]) c.removeAttribute('data-wide'); }); return all.length === 3 ? Math.round(low) : 999; }, R);
          if (under > 0) fails.push('EI-35 with a scythe at ' + width + 'x' + height + ' in ' + lang + ' Name lies ' + under + ' px under the buttons');
        }
        if (!r.seen || (!tip && height > 560 && r.under > 0)) fails.push('EI-35 Start at ' + width + 'x' + height + ' in ' + lang + (tip ? ' under a tip ' : ' ') + JSON.stringify(r));
      }
    }
    await o.ctx.close();
  }));
}

async function recruitRule({ fails, open, shot }) {
  const o = await open({ ...VIEW, before: iron, oneHero: true, mutateEnv: (e) => { inTown(e); e.recruits = RECRUITS; } }), R = '[data-hs-win="recruit"] ';
  if (!o.up || !(await wait(o.page, () => !!document.querySelector('.char-tool.is-recruit'), null, 6000))) fails.push('EI-1 no Recruit Heroes press on the top bar');
  else {
    await o.page.keyboard.press('l');   // over the open Hunt Report it is the one name on screen: the report's title plate is not read through it (H106)
    await wait(o.page, () => !!document.querySelector('[data-hs-win="hunt-summary"] .hs-win-title'), null, 4000);
    await o.page.click('.char-tool.is-recruit');
    await o.page.waitForTimeout(700);
    const plate = await o.page.evaluate(() => { const e = document.querySelector('[data-hs-win="hunt-summary"]:not(.is-leaving) .hs-win-title'); return e ? getComputedStyle(e).visibility : 'no report under it'; });
    if (plate !== 'hidden') fails.push('EI-1 Recruit Heroes over the Hunt Report, the report\'s own name: ' + plate);
    if (!(await wait(o.page, (r) => document.querySelectorAll(r + '.rc-hero').length === 3, R, 6000))) fails.push('EI-1 not one row a recruit: ' + (await text(o.page, R)).slice(0, 200));
    else {
      await o.page.waitForTimeout(400);
      await shot(o.page, 'early-recruit');
      const roles = await o.page.$$eval(R + '.rc-role', (l) => l.map((x) => x.textContent));
      if (roles.join() !== 'Tank,Healer,Ranger') fails.push('EI-1 the offered weapons read ' + roles.join());
      await allWeapons(o.page, R, fails, 'en');
      await o.page.click(R + '.rc-hero >> nth=2 >> [data-set=mage]');
      await o.page.waitForTimeout(200);
      if ((await o.page.$$eval(R + '.rc-role', (l) => l.map((x) => x.textContent)))[2] !== 'Mage') fails.push('EI-1 a Wand does not make the third hero a Mage');
      await o.page.fill(R + '.rc-name input >> nth=0', 'Br');
      await o.page.click(R + '[data-hs-act="recruit-send"]');
      await o.page.waitForTimeout(500);
      const asked = () => sent(o.s, 'hr_recruit_company').length;
      if (asked() || !/3 to 20 characters/.test(await text(o.page, R + '.rc-fault'))) fails.push('EI-1 a name of two letters: ' + asked() + ' asks, says "' + (await text(o.page, R + '.rc-fault')) + '"');
      await o.page.fill(R + '.rc-name input >> nth=0', 'Brannoc');
      await o.page.click(R + '[data-hs-act="recruit-send"]');
      await o.page.waitForTimeout(700);
      if (asked() !== 1) fails.push('EI-1 the press asked ' + asked() + ' times');
      /* the heroes recruited elsewhere, or the window opened again on the old press: with no offer left it never stands empty (H59) */
      if (!(await o.page.$(R + '.rc'))) await o.page.click('.char-tool.is-recruit');
      delete o.s.env.recruits;
      await pushEnvelope(o.page, o.s);
      if (!(await wait(o.page, (r) => !document.querySelector(r + '.rc'), R, 4000))) fails.push('EI-1 with no hero left to recruit the window stands empty: ' + (await text(o.page, R)).slice(0, 120));
    }
  }
  if (o.errors.length) fails.push('EI-1 console errors: ' + o.errors.slice(0, 2).join(' | '));
  await o.ctx.close();
  for (const lang of ['pt-BR', 'pl-PL']) {
    const p = await open({ ...VIEW, before: async (pg) => { await iron(pg); await pg.addInitScript((l) => localStorage.setItem('hr.lang', l + '@1'), lang); }, oneHero: true, mutateEnv: (e) => { inTown(e); e.recruits = RECRUITS; } });
    if (!p.up || !(await wait(p.page, () => !!document.querySelector('.char-tool.is-recruit'), null, 6000))) fails.push('EI-1 no Recruit Heroes press in ' + lang);
    else {
      await p.page.click('.char-tool.is-recruit');
      await wait(p.page, (r) => document.querySelectorAll(r + '.rc-hero').length === 3, R, 6000);
      await allWeapons(p.page, R, fails, lang);
      await shot(p.page, 'early-recruit-' + lang);
    }
    await p.ctx.close();
  }
}

async function cacheRule({ fails, open, shot }) {
  let opened = false;
  const o = await open({ ...VIEW, before: async (pg) => { await iron(pg); }, mutateEnv: (e) => { inTown(e); e.inventory = Array.isArray(e.inventory) ? e.inventory.concat({ item_id: C, qty: 1 }) : Object.assign({}, e.inventory, { [C]: 1 }); } }), W = '[data-hs-win="cache"] ';
  o.s.answer = { hr_cache_quote: () => (opened ? { ...QUOTE, offer: OFFER } : QUOTE), hr_cache_open: () => { opened = true; return Object.assign({ ok: true, quote: { ...QUOTE, offer: OFFER }, envelope: o.s.next() }); },
    hr_cache_pick: () => { opened = false; const e = o.s.next(), none = { ...QUOTE, caches: {} }; o.s.answer.hr_cache_quote = () => none; e.inventory = Object.assign({}, e.inventory); delete e.inventory[C]; return Object.assign(e, { cache: none, took: OFFER.offers[1] }); } };
  await pushEnvelope(o.page, o.s);
  const cell = '.hw-pocket[data-item="' + C + '"]';
  if (!o.up || !(await openWin(o.page, 'b', 'inventory')) || !(await wait(o.page, (c) => !!document.querySelector(c), cell, 5000))) fails.push('EI-2 CONTROL: the bag shows no Cache');
  else {
    await o.page.click(cell);
    await o.page.click('.hw-pick .hw-primary');
    if (!(await wait(o.page, (w) => { const b = document.querySelector(w + '[data-hs-act="cb-open"]'); return !!b && /2,060/.test(b.textContent); }, W, 6000))) fails.push('EI-2 Open does not say its price: ' + (await text(o.page, W)).slice(0, 300));
    else {
      await o.page.click(W + '[data-hs-act="cb-open"]');
      if (!(await wait(o.page, (w) => document.querySelectorAll(w + '.cb-offer').length === 3, W, 6000))) fails.push('EI-2 not three rewards: ' + (await text(o.page, W)).slice(0, 300));
      else {
        const paid = sent(o.s, 'hr_cache_open').map((c) => c.body);
        if (paid.length !== 1 || paid[0].p_fee !== FEE) fails.push('EI-2 the open asked ' + JSON.stringify(paid));
        await shot(o.page, 'early-cache');
        /* the press on a reward is the choice: the server is asked for that one, once, with nothing to press after it */
        await o.page.waitForTimeout(LOOK);
        await o.page.click(W + '.cb-offer >> nth=1');
        await wait(o.page, (w) => { const e = document.querySelector(w + '.cb'); return !!e && e.dataset.step === 'done'; }, W, 6000);
        const took = sent(o.s, 'hr_cache_pick').map((c) => c.body);
        if (took.length !== 1 || took[0].p_n !== 1) fails.push('EI-2 the press on the second reward asked ' + JSON.stringify(took));
        if (!/Rewards Kept .*Caches Opened 1 .*6,864 gp/.test(await text(o.page, W))) fails.push('EI-2 what was kept is not on the screen: ' + (await text(o.page, W)).slice(0, 300));
      }
    }
  }
  if (o.errors.length) fails.push('EI-2 console errors: ' + o.errors.slice(0, 2).join(' | '));
  await o.ctx.close();
}

/* EI-30 a ground's name stands whole on the report in Polish, its longest ("Głogowy Labir..." at 2560 wide, the 50-party audit 2026-12-26), and one that fits keeps its size */
async function placeRule({ fails, open, shot }) {
  for (const [hunt, width, height, lang] of [['quickthorn_maze', 2560, 1300, 'pl-PL'], ['quickthorn_maze', 1366, 768, 'pl-PL'], ['coppercap_warrens', 1366, 768, 'pl-PL'], ['millrace_sewer', 1366, 768, 'en']]) {
    const base = homeReport(false, 15120000), where = hunt + ' ' + lang + ' at ' + width;
    Object.assign(base.residue.huntSummaries[0], { hunt, xp: 3214496, gold: 420590, ms: 28920000, kills: 1802 });
    const o = await open({ ...base, viewport: { width, height }, shippedFonts: true, before: async (pg) => { await iron(pg); await pg.addInitScript((l) => localStorage.setItem('hr.lang', l + '@1'), lang); } });
    /* as wide a night's figures leave it: 285 px for the name once they are drawn, so a name fitted before them is caught */
    if (lang !== 'en') await o.page.addStyleTag({ content: '.rp-head:has(.rp-figs dd:not(:empty)) .rp-place { max-width: 285px; }' });
    if (!o.up || !(await openReport(o)) || !(await dressed(o.page))) fails.push('EI-30 CONTROL: no report of ' + where);
    else {
      await o.page.waitForTimeout(500);
      await shot(o.page, 'early-place-' + hunt + '-' + width);
      const n = await o.page.$eval(HS + '.hsum-title', (e) => ({ words: e.textContent, wide: e.scrollWidth, room: e.clientWidth, down: /is-(mid|long)/.test(e.className) }));
      if (n.wide > n.room) fails.push('EI-30 the ground\'s name is cut, ' + where + ': ' + JSON.stringify(n));
      if (lang === 'en' && n.down) fails.push('EI-30 a name with room is drawn small: ' + JSON.stringify(n));
    }
    await o.ctx.close();
  }
}

/* EI-32 THE REPORT ON HALF A SCREEN (the 50-party audit, 2026-12-26: "+385,118 g", "Banded Deserte", half a seal and a bar under the column) */
async function halfRule({ fails, open, shot }) {
  for (const lang of ['en', 'pt-BR', 'pl-PL']) {
    const base = homeReport(false, 15120000);
    Object.assign(base.residue.huntSummaries[0], { hunt: 'bellstone_cut', xp: 3050136, gold: 385118, lootValue: 23166, balance: 405957, supplyCost: 2327, ms: 43200000, kills: 3431, lvFrom: 34, lvTo: 37,
      first: ['banded_deserter', 'cut_jackdaw', 'pit_drowned', 'sergeant_brill'], loot: [['bronze_helm', 1], ['rat_tail', 38]] });
    const o = await open({ ...base, viewport: { width: 955, height: 936 }, shippedFonts: true, before: async (pg) => { await iron(pg); await pg.addInitScript((l) => localStorage.setItem('hr.lang', l + '@1'), lang); } });
    if (!o.up || !(await openReport(o)) || !(await dressed(o.page))) fails.push('EI-32 CONTROL: no report in ' + lang);
    else {
      await o.page.waitForTimeout(500);
      const r = await o.page.evaluate((w) => { const left = document.querySelector(w + '.rr-left'), box = left.getBoundingClientRect(), end = box.left + left.clientWidth, seen = [...left.querySelectorAll('.ik-row, .ik-row > *, .rp-shelf > li, .ik-sec > *')].filter((e) => e.getClientRects().length);
        return { rows: left.querySelectorAll('.rp-high .ik-row').length, words: left.innerText.replace(/\s+/g, ' ').slice(0, 400), cut: seen.filter((e) => e.getBoundingClientRect().right > end + 1 || (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline')).map((e) => (e.textContent || e.className).slice(0, 40)), bar: left.scrollWidth > left.clientWidth,
          heroes: document.querySelectorAll(w + '.rr-heroes > li').length, off: [...document.querySelectorAll(w + '.rr-heroes > li, ' + w + '.rr-facts > section')].filter((e) => e.getBoundingClientRect().right > left.closest('.hs-win-body').getBoundingClientRect().right).map((e) => e.textContent.slice(0, 20)),
          stage: [...document.querySelectorAll(w + '.rr :is(.rr-facts, .rr-row) :is(dt, dd, b, h4, span)')].filter((e) => e.getClientRects().length && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline').map((e) => e.textContent.slice(0, 40)) }; }, HS);
      await shot(o.page, 'early-report-half-' + lang);
      if (!r.rows) fails.push('EI-32 CONTROL: no Hunt Highlights in ' + lang + ': ' + r.words);
      if (r.cut.length || r.bar || r.stage.length) fails.push('EI-32 cut on half a screen in ' + lang + ': ' + JSON.stringify(r));
      if (r.heroes !== 4 || r.off.length) fails.push('EI-32 the stage in ' + lang + ' shows ' + r.heroes + ' heroes, ' + r.off.join(', ') + ' past its edge');
    }
    await o.ctx.close();
    /* a Rare found and a piece picked: the scroll stands beside the squares, never on them, and each hero's comparison in its own column */
    const p = await open({ ...base, viewport: { width: 955, height: 936 }, shippedFonts: true, before: async (pg) => { await iron(pg); await pg.addInitScript((l) => localStorage.setItem('hr.lang', l + '@1'), lang); }, mutateEnv: (e) => { base.mutateEnv(e); hatFound('iron_helm')(e); e.inventory = { bronze_helm: 1, rat_tail: 38 }; } });
    if (!p.up || !(await openReport(p)) || !(await wait(p.page, (w) => !!document.querySelector(w + '.rp-loot:not([hidden])'), HS, 8000))) fails.push('EI-32 CONTROL: no report with a Rare in ' + lang);
    else {
      await pickIt(p.page, 'bronze_helm'); await p.page.waitForTimeout(600);
      const r = await p.page.evaluate((w) => { const box = (e) => e.getBoundingClientRect(), all = (q) => [...document.querySelectorAll(w + q)].filter((e) => e.getClientRects().length), sheet = box(document.querySelector(w + '.rr-paper')), paper = sheet.left + sheet.width * 0.03;
        return { under: all('.rp-seals *, .rp-loot *').filter((e) => box(e).top < sheet.bottom && box(e).right > paper).map((e) => (e.textContent || e.className).slice(0, 30)),
          out: all('.rr-facts > section').flatMap((s) => [...s.querySelectorAll('*')].filter((e) => e.getClientRects().length && box(e).right > box(s).right + 1).map((e) => e.textContent.slice(0, 30))) }; }, HS);
      await shot(p.page, 'early-report-half-picked-' + lang);
      if (r.under.length || r.out.length) fails.push('EI-32 with a piece picked in ' + lang + ': ' + JSON.stringify(r));
      /* the picked piece's words have the column's width, its press under them, and no pick moves what stands below (2026-12-27: "Brązowy Hełm" and "×4" on two lines beside Deposit) */
      const picks = [];
      for (const it of ['rat_tail', 'bronze_helm']) {
        await pickIt(p.page, it); await p.page.waitForTimeout(250);
        picks.push(await p.page.evaluate((w) => { const act = document.querySelector(w + '.rp-act'), box = (e) => e.getBoundingClientRect(), b = [...act.querySelectorAll('button')].filter((e) => e.getClientRects().length), words = act.firstElementChild;
          return { room: Math.round(box(words).width), of: Math.round(box(act).width), presses: b.length, beside: b.filter((e) => box(e).top < box(words).bottom - 1).length, out: b.filter((e) => box(e).right > box(act).right + 1).length, tall: Math.round(box(act).height) }; }, HS));
      }
      if (picks.some((x) => x.room < x.of - 1 || !x.presses || x.beside || x.out) || picks[0].tall !== picks[1].tall) fails.push('EI-32 the picked piece in ' + lang + ' has no room for its words: ' + JSON.stringify(picks));
    }
    await p.ctx.close();
  }
}

/* EI-34 THE REPORT WHERE THE SCREEN IS SCALED (andyklappa, 2026-12-26, at 125 %: "RECOMMENDED" under "Compare", a name over the next hero's). A frame is drawn a whole number
   of screen px, so at 125 % one is 1.6 CSS px and not 2, and columns counted in frame px lost a fifth of their width while the words kept their size. Every word of the
   comparison stays in its hero's column and on nobody else's, at the scales Windows and a browser offer, in three languages */
async function scaledRule({ fails, open, shot }) {
  const NAMES = { 0: 'Cheeseburger Eddie', 1: 'Apollo', 2: 'Fremulon', 3: 'Lady Saphina' };
  for (const [lang, scale, width, height] of [['en', 1.25, 1536, 730], ['pt-BR', 1.25, 1536, 730], ['pl-PL', 1.25, 1536, 730], ['en', 1.25, 1536, 960], ['en', 1.1, 1745, 830], ['pl-PL', 1.75, 1280, 640]]) {
    const at = lang + ' ' + scale + ' ' + width + 'x' + height, base = homeReport(false, 15120000);
    Object.assign(base.residue.huntSummaries[0], { hunt: 'bellstone_cut', xp: 6092175, gold: 1093542, lootValue: 52095, balance: 1085875, supplyCost: 59762, ms: 37140000, kills: 2792, lvFrom: 27, lvTo: 32, first: ['banded_deserter', 'cut_jackdaw', 'pit_drowned', 'sergeant_brill'] });
    const o = await open({ ...base, viewport: { width, height }, scale, names: NAMES, shippedFonts: true, before: async (pg) => { await iron(pg); await pg.addInitScript((l) => localStorage.setItem('hr.lang', l + '@1'), lang); }, mutateEnv: (e) => { base.mutateEnv(e); delete e.party; hatFound('iron_helm')(e); e.level = Object.assign({}, e.level, { level: 60 });
      Object.assign(e.pieces.pieces[0], { base: 'steel_helm', rarity: 'very_rare', il: 40, traits: [{ id: 'keepers_carry', rank: 1 }, { id: 'rat_catcher', rank: 1 }], sell: 18886 }); e.pieces.salvage = { need: 20, weapon: { have: 3, rare: 4, very_rare: 12 }, armor: { have: 7, rare: 1, very_rare: 5 } }; } });
    if (!o.up || !(await openReport(o)) || !(await wait(o.page, (q) => { const s = document.querySelector(q + '.rp-shelf [data-hs-act="rare-show"]'); if (s && !document.querySelector(q + '.rr-verdict')?.getClientRects().length) s.click(); const b = document.querySelector(q + '.rr-verdict > button'); return !!b && b.getClientRects().length > 0; }, HS, 8000))) { fails.push('EI-34 CONTROL: no comparison at ' + at); await o.ctx.close(); continue; }
    await o.page.waitForTimeout(600);
    const g = await o.page.evaluate((w) => {
      const all = (q, in_ = document) => [...in_.querySelectorAll(q)].filter((e) => e.getClientRects().length), range = document.createRange(), ink = (e) => { range.selectNodeContents(e); return range.getBoundingClientRect(); };
      const over = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2, out = [];
      const columns = [...all(w + '.rr-facts > section'), ...all(w + '.rr-heroes > li')];
      for (const s of columns) {
        const box = s.getBoundingClientRect(), words = all('b, small, button, dt, dd, .rr-more', s).filter((e) => e.textContent.trim() && !e.querySelector('b, small, button')).map((e) => [e.textContent.trim(), ink(e)]);
        for (const [t, r] of words) if (r.right > box.right + 1 || r.left < box.left - 1) out.push(t + ' leaves its column');
        words.forEach(([t, r], i) => words.slice(i + 1).forEach(([u, x]) => { if (over(r, x)) out.push(t + ' on ' + u); }));
      }
      const body = document.querySelector(w + '.hs-win-body'), left = document.querySelector(w + '.rr-left');
      const last = [...document.querySelectorAll(w + '.rr-traits li')].pop(), press = document.querySelector(w + '.rr-wear');
      if (!last || ink(last).bottom > press.getBoundingClientRect().top + 1) out.push('the last Trait lies under Equip' + (last ? ' by ' + Math.round(ink(last).bottom - press.getBoundingClientRect().top) : ''));
      /* a Very Rare's two Traits in its name ran on under Found By (2026-12-29) */
      const lines = (e) => { range.selectNodeContents(e); return [...range.getClientRects()]; };
      for (const n of all(w + '.rr-kick, ' + w + '.rr-name > b, ' + w + '.rr-traits li')) for (const s of all(w + '.rr-stats dt, ' + w + '.rr-stats dd')) if (lines(n).some((r) => lines(s).some((x) => over(r, x)))) out.push(n.textContent.trim().slice(0, 20) + ' runs into ' + s.textContent.trim());
      /* Equip, Sell, Salvage and Deposit are one row on the sheet, each word inside its press (2026-12-30) */
      const presses = all(w + '.rr-ink ~ .rr-presses:not(.is-next) > button'), sheet = document.querySelector(w + '.rr-sheet').getBoundingClientRect(), nextUp = all(w + '.rr-presses.is-next > button')[0];
      if (!presses.some((b) => b.matches('.rr-sell'))) out.push('no Sell on the sheet');
      if (!presses.some((b) => b.matches('.rr-salvage'))) out.push('no Salvage on the sheet');
      for (const b of presses) for (const tab of all(w + '.rr-tabs .ik-tab')) if (over(b.getBoundingClientRect(), ink(tab))) out.push(b.textContent + ' covers ' + tab.textContent.trim());
      for (const b of presses) { const r = b.getBoundingClientRect(); if (Math.abs(r.top - presses[0].getBoundingClientRect().top) > 1 || r.left < sheet.left || r.right > sheet.right || b.scrollWidth > b.clientWidth + 1 || r.height > 60 || (nextUp && over(r, nextUp.getBoundingClientRect()))) out.push(b.textContent + ' leaves the row of presses'); }
      return { columns: columns.length, col: Math.round(columns[0].getBoundingClientRect().width), out: [...new Set(out)], wide: body.scrollWidth - body.clientWidth, tall: body.scrollHeight - body.clientHeight, left: left.scrollWidth - left.clientWidth, win: Math.round(body.getBoundingClientRect().width), art: getComputedStyle(document.documentElement).getPropertyValue('--dpr') };
    }, HS);
    await shot(o.page, 'early-scaled-' + at.replace(/ /g, '-'));
    if (process.env.HR_BOXES) console.log(at, JSON.stringify(g));
    if (g.columns !== 8) fails.push('EI-34 CONTROL: ' + g.columns + ' columns at ' + at);
    if (g.out.length || g.wide > 1 || g.left > 1) fails.push('EI-34 at ' + at + ': ' + JSON.stringify(g));
    await o.ctx.close();
  }
}

async function deathRule({ fails, open, shot }) {
  const o = await open({ ...VIEW, shippedFonts: true, before: iron, mutateEnv: died });
  const W = '[data-hs-win="death"] ';
  if (!o.up || !(await wait(o.page, (w) => !!document.querySelector(w + '.dc'), W, 8000))) fails.push('EI-3 no death card');
  else {
    await o.page.waitForTimeout(400);
    await shot(o.page, 'early-death');
    const say = await text(o.page, W);
    for (const [what, re] of [['the killer', /was slain by Rat King/], ['the Level XP lost', /Level XP Lost −1,200/], ['the skill XP lost', /Melee XP Lost −40/], ['the Blessing', /Blessing Consumed/], ['the XP it saved', /Level XP Saved 300/]])
      if (!re.test(say)) fails.push('EI-3 the card leaves out ' + what + ': ' + say.slice(0, 400));
    if ((await off(o.page, W + '[data-hs-act="death-bless"]')) !== false) fails.push('EI-3 Bless is not offered');
    /* the press takes two lines at most and breaks before its price, never inside the name or the amount (H75: "Bless Cyrus" over "Vale") */
    for (const name of ['Cyrus Vale', 'Bartholomew Ashgrove']) {
      Object.assign(o.s.env, { name, gold: 90000, state: Object.assign({}, o.s.env.state, { gold: 90000 }), blessings: { permille: 0, free_until: 30, tiers: [{ tier: 1, permille: 500, price: 16497, held: false }] } });
      await pushEnvelope(o.page, o.s);
      const b = await wait(o.page, ([w, n]) => { const e = document.querySelector(w + '[data-hs-act="death-bless"]'); return !!e && e.textContent.replace(/\u00a0/g, ' ') === 'Bless ' + n + ' \u2014 16,497 gp'; }, [W, name], 5000);
      if (!b) { fails.push('EI-3 CONTROL: Bless does not read ' + name + ' and the price: ' + (await text(o.page, W + '[data-hs-act="death-bless"]'))); continue; }
      const cut = await o.page.evaluate(([w, parts]) => {
        const e = document.querySelector(w + '[data-hs-act="death-bless"]'), box = e.getBoundingClientRect(), tw = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
        let node = tw.nextNode(); while (node && !node.data.trim()) node = tw.nextNode();
        return parts.filter((p) => { const at = node.data.replace(/\u00a0/g, ' ').indexOf(p), r = document.createRange(); r.setStart(node, at); r.setEnd(node, at + p.length); const l = [...r.getClientRects()]; return new Set(l.map((x) => Math.round(x.top))).size > (p === e.textContent.replace(/\u00a0/g, ' ') ? 2 : 1) || l.some((x) => x.left < box.left + 4 || x.right > box.right - 4); });
      }, [W, [name, '16,497 gp', 'Bless ' + name + ' \u2014 16,497 gp']]);
      await shot(o.page, 'early-bless-' + name.length);
      if (cut.length) fails.push('EI-3 the Bless press breaks or cuts ' + cut.join(' and '));
    }
    /* Inventory or Hunts opened with the card up: the card is no centred window to stand aside, so it stays where it was, clear of the hero tabs */
    const at = () => o.page.evaluate(() => { const r = document.querySelector('[data-hs-win="death"]').getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top)]; });
    const was = await at();
    for (const [key, win] of [['b', 'inventory'], ['h', 'hunts']]) {   // by its key alone: openWin would close the card first
      await o.page.keyboard.press(key);
      if (!(await wait(o.page, (w) => !!document.querySelector('[data-hs-win="' + w + '"]'), win, 9000))) fails.push('EI-3 CONTROL: ' + win + ' did not open over the card');
      await o.page.waitForTimeout(400);
      const now = await at();
      if (now.some((v, i) => Math.abs(v - was[i]) > 1)) fails.push('EI-3 the card moves from ' + was + ' to ' + now + ' when ' + win + ' opens');
    }
  }
  if (o.errors.length) fails.push('EI-3 console errors: ' + o.errors.slice(0, 2).join(' | '));
  await o.ctx.close();
}

/* Tyler and a friend hunt on in the Sewer at Steady; his own Druid began it on Bold with them and was slain. Each slot answers its own hero. */
const FELL = '5d1c0f2e-0000-4000-8000-0000000000f1';
function slainWorld() {
  const env = clone([TWO[0], TWO[1]]), [tyler, druid] = env, at = tyler.now, before = new Date(Date.parse(at) - 3600000).toISOString();
  tyler.name = 'Aldric'; druid.name = 'Brannoc';
  tyler.hunt.session = Object.assign({}, tyler.hunt.session, { hunt_from: before });
  tyler.party.members[0].name = 'Aldric';
  tyler.party.members.push({ unit: null, seat: 2, hunting: false, name: 'Brannoc', weapon: 'shield', role_pick: 'tank', hp: 0, hp_max: 150, dealt: 90, healed: 0, ended: { why: 'died', at } });
  tyler.party_people = [{ seat: 0, user: UID, slot: 0, name: 'Aldric' }, { seat: 2, user: UID, slot: 1, name: 'Brannoc' }];
  tyler.danger = { risk: 'bold', limit: 35, held: {}, playing: { hunt: 'millrace_sewer', from: 'bold', risk: 'bold', limit: 35, start: 0, step: 0, cool: 0 } };
  druid.skills = Object.assign({}, druid.skills, { level: 0 }); druid.state = Object.assign({}, druid.state, { level_xp: 0 }); druid.gold = 5000;   // Level 1, under the Sewer's floor
  druid.hunt = Object.assign(clone(tyler.hunt), { session_id: FELL, ended: true, session: { hunt_from: before, end_reason: 'died', ended_at: at, phase: 'ended' } });
  druid.party = Object.assign(clone(tyler.party), { self_seat: 2, self: null });
  druid.party_invites = [];
  druid.blessings = { permille: 0, free_until: 30, tiers: [{ tier: 1, permille: 500, price: 0, held: false }] };
  druid.death_log = [{ id: 9, at, hunt: 'millrace_sewer', session: FELL, monster: 'sump_slime', xp: 180, xp_lost: { melee: 3, level: 178 }, saved: null, blessings: 0, level_from: 1, level_to: 1 }];
  return env;
}
/* the page's second route: every read and settle answers the hero of the slot it names; the rest is the shared stub's */
const twoHeroes = (env) => async (page) => {
  let version = 100;
  const next = (slot) => (env[slot] ? Object.assign(withServerLevel(clone(env[slot])), { version: ++version, client_state: Object.assign({ chatOpen: { on: true, at: 1 } }, env[slot].client_state) }) : { ok: false, error: 'no_character', hero_slots: [0, 1] });
  await iron(page);
  await page.route(/supabase\.co\/.*(hr_boot|hr_load|hr-accrue)/, (r) => {
    const name = r.request().url().split('?')[0].split('/').pop(), body = JSON.parse(r.request().postData() || '{}');
    const say = (b) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(b) });
    if (name === 'hr-accrue' && env.asked) env.asked.push({ name, body });   // this route answers in the server's place, so the call never reaches its list
    return name === 'hr_boot' ? say(bootAnswer(body, next)) : say(Object.assign(name === 'hr-accrue' ? { accrued: true } : {}, next(name === 'hr_load' ? body.p_slot : body.slot)));
  });
};

async function slainRule({ fails, open, shot }) {
  const env = slainWorld(), o = await open({ ...VIEW, shippedFonts: true, before: twoHeroes(env) }), W = '[data-hs-win="death"] ', CARD = '.hp-fell ';
  const box = (sel) => o.page.$eval(sel, (e) => { const b = e.getBoundingClientRect(); return { t: Math.round(b.top), b: Math.round(b.bottom) }; }).catch(() => ({ t: null, b: null }));
  let sent = 900;
  const push = (slot) => o.page.evaluate(([uid, at, e]) => window.__hub.send('hr:' + uid + ':' + at, { t: 'state', frame: e.version, env: e }), [UID, slot, Object.assign(withServerLevel(clone(env[slot])), { version: sent++ })]);
  if (o.up) { await wait(o.page, () => !!document.querySelector('.hp-fell'), null, 8000); await push(0); }
  if (!o.up || !(await wait(o.page, (w) => !!document.querySelector(w + '.dc'), W, 8000))) fails.push('EI-7 no card for the slain hero of the party: ' + (await text(o.page, '.hp-party')));
  else {
    await o.page.waitForTimeout(400);
    await shot(o.page, 'early-slain');
    const seats = await o.page.$$eval('.hp-members > .hp-m .hp-name', (l) => l.map((e) => e.textContent)), mine = await text(o.page, '.hp-fallen'), say = await text(o.page, W);
    if (seats.join() !== 'Aldric,Mira') fails.push('EI-7 the party lists ' + seats.join() + ' beside the slain hero');
    if (!/^(1 )?Brannoc Slain Havora · Idle$/.test(mine) || !(await wait(o.page, () => !document.querySelector('.hp-your').hidden, null, 500))) fails.push('EI-7 Your Heroes reads ' + JSON.stringify(mine));
/* A8 (awkward moments 2026-12-23): "Aldric Va…", and the word beside a name of twenty letters fell under the line's edge: both stand whole, in every language's word */
    const named = env[1].name;
    for (const [name, word] of [['Wolframbartholomewed', 'Slain'], ['Wolframbart', 'Nie żyje'], ['Maximilian Thornfiel', 'Nie żyje'], ['Mira Dunhollow', 'Morreu']]) {
      env[1].name = name; await push(1);
      await wait(o.page, (n) => (document.querySelector('.hp-fell .hp-name') || {}).textContent === n, name, 4000);
      const cut = await o.page.evaluate((w) => { const li = document.querySelector('.hp-fell'), box = li.querySelector('.hp-main').getBoundingClientRect(), st = li.querySelector('.hp-state'), was = st.textContent; st.textContent = w;
        const line = li.querySelector('.hp-line'), clip = line.getClientRects().length ? line.getBoundingClientRect() : box, n = li.querySelector('.hp-name');
        const bad = [n, st].filter((e) => { const r = document.createRange(); r.selectNodeContents(e); const q = r.getBoundingClientRect(); return e.scrollWidth > e.clientWidth + 1 || q.right > clip.right + 1 || q.bottom > clip.bottom + 3 || q.left < clip.left - 1; }).map((e) => e.textContent), a = n.getBoundingClientRect(), b = st.getBoundingClientRect();
        if (a.right > b.left + 1 && a.bottom > b.top + 1) bad.push('one on the other'); st.textContent = was; return bad; }, word);
      if (cut.length) fails.push('EI-7 the slain hero ' + name + ' (' + word + ') reads cut: ' + cut.join(', '));
      await shot(o.page, 'early-slain-' + name.slice(0, 12).replace(' ', ''));
    }
    env[1].name = named; await push(1); await o.page.waitForTimeout(300);
    /* no Risk is said of a hunting ground: a death is told by its Depth, and by the Depth Limit it lowers (EI-40) */
    if (/Risk|Steady|Bold/.test(say)) fails.push('EI-7 the card names a Risk: ' + say.slice(0, 400));
    if (!/Blessing None/.test(say)) fails.push('EI-7 the card says a Blessing none was held for: ' + say.slice(0, 300));
    /* waiting to go back, the longer card, which reaches the Chat's place (EI-40) */
    env[1].hunt_after = { choice: 'wait', skill: null, grace_s: 0, job: null, now: null, last: { session: FELL, choice: 'wait', skill: null, done: { state: 'back', at: new Date(Date.parse(env[1].now) + 720000).toISOString(), hunt: 'millrace_sewer', from: 40, limit: 35 } } };
    await push(1); await wait(o.page, (w) => { const b = document.querySelector(w + '[data-hs-act="death-stay"]'); return !!b && b.getClientRects().length > 0; }, W, 4000);
    await o.page.evaluate(() => document.activeElement && document.activeElement.blur());
    await o.page.keyboard.press('Enter');
    await wait(o.page, () => !!document.querySelector('[data-hs-win="chat"]'), null, 6000);
    await o.page.waitForTimeout(300);
    const lies = await o.page.evaluate((w) => { const c = document.querySelector(w), chat = document.querySelector('[data-hs-win="chat"]'), b = chat && chat.getBoundingClientRect(), a = c.getBoundingClientRect(); return !b || b.top >= a.bottom || b.right <= a.left ? 'apart ' + JSON.stringify([a, b]) : Number(getComputedStyle(chat).zIndex) < Number(getComputedStyle(c).zIndex) ? 'under' : 'over'; }, W);
    if (lies !== 'under') fails.push('EI-7 Chat lies ' + lies + ' the card, not under it');
    await shot(o.page, 'early-slain-chat');
    await o.page.evaluate(() => { document.activeElement.blur(); document.querySelector('[data-hs-close="chat"]').click(); });
    delete env[1].hunt_after; await push(1); await wait(o.page, (w) => { const b = document.querySelector(w + '[data-hs-act="death-stay"]'); return !!b && !b.getClientRects().length; }, W, 4000);
    await o.page.waitForTimeout(300);
    const back = await o.page.evaluate((w) => Number(getComputedStyle(document.querySelector(w.trim()), '::before').opacity), W);
    if (!(back >= 0.94)) fails.push('EI-7 the fight reads through the card: its ground is ' + back);
    const over = await o.page.evaluate((w) => { const b = document.querySelector(w + '[data-hs-act="death-bless"]'), was = b.textContent; b.textContent = 'Pobłogosław: Bartholomew — 16,629 gp'; const n = b.scrollWidth - b.clientWidth; b.textContent = was; return n; }, W);
    if (over > 1) fails.push('EI-7 a long name in Polish runs ' + over + ' px out of its press');
    const calls = () => o.s.calls.filter((c) => /party_invite_own|hunt_start|enter/.test(c.name + (c.body.verb || ''))).length, was = calls(), foot = await box(W + '.dc-foot');
    await o.page.click(W + '[data-hs-act="death-way"]');
    await o.page.waitForTimeout(300);
    const ask = await text(o.page, W + '.dc-say'), after = await box(W + '.dc-foot');
    if (ask !== 'Brannoc is 4 Levels below the recommended minimum. Death: No Level XP to lose' || (await text(o.page, W + '[data-hs-act="death-way"]')) !== 'Rejoin Anyway' || calls() !== was) fails.push('EI-7 Rejoin asks ' + JSON.stringify(ask) + ' and has sent ' + (calls() - was));
    if (Math.abs(after.t - foot.t) > 16) fails.push('EI-7 the ask moves the presses ' + (after.t - foot.t) + ' px under the pointer');
    await o.page.click(W + '[data-hs-act="death-more"]');
    await o.page.waitForTimeout(300);
    await shot(o.page, 'early-slain-details');
    const card = await box(W.trim()), bar = await box('.hi-bar'), more = await box(W + '.dc-foot');
    /* Details take the summary's own place: stood under it, the card is longer open or closed */
    const [sum, det] = [await box(W + '.dc-sum'), await box(W + '.dc-details')];
    if (sum.t === null || det.t !== sum.t) fails.push('EI-7 Details begin at ' + det.t + ', the summary at ' + sum.t);
    if (!/Status Havora · Idle/.test(await text(o.page, W + '.dc-details')) || !(card.b <= bar.t) || more.t !== after.t) fails.push('EI-7 Details end at ' + card.b + ', the action bar begins at ' + bar.t + ', and the presses moved ' + (more.t - after.t) + ' px');
    await o.page.click(W + '[data-hs-act="death-more"]');
    env[1].blessings = { permille: 500, free_until: 30, tiers: [{ tier: 1, permille: 500, price: 0, held: true }] };
    await push(1);
    if (!(await wait(o.page, (w) => document.querySelector(w + '[data-hs-act="death-bless"]').innerText.toLowerCase() === 'blessed', W, 3000))) fails.push('EI-7 a hero Blessed again: the press reads ' + (await text(o.page, W + '[data-hs-act="death-bless"]')));
    if (!/Blessing (None|Consumed)/.test(await text(o.page, W + '.dc-sum'))) fails.push('EI-7 the death\'s own Blessing changed with one bought after it: ' + (await text(o.page, W + '.dc-sum')).slice(0, 200));
    await o.page.click('[data-hs-close="death"]');
    if (!(await wait(o.page, (c) => { const b = document.querySelector(c + '[data-hs-act="fallen-back"]'); return !!b && b.getClientRects().length > 0 && b.textContent === 'Rejoin Party'; }, CARD, 3000))) fails.push('EI-7 with the card closed the hero has no way back');
    else {
      await o.page.click(CARD + '[data-hs-act="fallen-back"]');
      await o.page.waitForTimeout(300);
      if ((await text(o.page, CARD + '.hp-fell-msg')) !== 'Brannoc is 4 Levels below the recommended minimum. Death: No Level XP to lose' || calls() !== was) fails.push('EI-7 the hero\'s own card asks ' + JSON.stringify(await text(o.page, CARD)));
    }
  }
  if (o.errors.length) fails.push('EI-7 console errors: ' + o.errors.slice(0, 2).join(' | '));
  await o.ctx.close();
  await leftRule({ fails, open, shot });
  await leadRule({ fails, open, shot });
}

/* EI-40 THE RETURN AFTER A DEATH (3602-hero-back.sql): the wait on the death card, the hero's own card and the plate, and Stay in Town, which sends its one verb
   and takes the wait away; with nobody left hunting the card heads it Return to the Hunt and the plate names the ground */
async function backRule({ fails, open, shot }) {
  for (const lang of ['en', 'pt-BR', 'pl-PL']) {
    const env = slainWorld(), W = '[data-hs-win="death"] ', CARD = '.hp-fell ', at = Date.parse(env[0].now), sent = [];
    const plan = (done) => ({ choice: 'wait', skill: null, grace_s: 0, job: null, now: null, last: { session: FELL, choice: 'wait', skill: null, done } });
    env[1].hunt_after = plan({ state: 'back', at: new Date(at + 720000).toISOString(), hunt: 'millrace_sewer', from: 40, limit: 35 });
    const heroes = twoHeroes(env), o = await open({ ...VIEW, shippedFonts: true, before: async (page) => {
      await heroes(page);
      if (lang !== 'en') await page.addInitScript((l) => localStorage.setItem('hr.lang', l + '@1'), lang);
      await page.route(/hr_hunt_back_cancel/, (r) => {
        sent.push(JSON.parse(r.request().postData())); env[1].hunt_after = plan({ state: 'waited', back: 'stayed' });
        return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, envelope: Object.assign(withServerLevel(clone(env[1])), { version: 5000 }) }) });
      });
    } });
    if (o.up) {   // as slainRule: the party's next save brings the card
      await wait(o.page, () => !!document.querySelector('.hp-fell'), null, 8000);
      await o.page.evaluate(([uid, e]) => window.__hub.send('hr:' + uid + ':0', { t: 'state', frame: 900, env: e }), [UID, Object.assign(withServerLevel(clone(env[0])), { version: 900 })]);
    }
    const ok = o.up && (await wait(o.page, (w) => { const b = document.querySelector(w + '[data-hs-act="death-stay"]'); return !!b && b.getClientRects().length > 0; }, W, 9000));
    if (!ok) { fails.push('EI-40 ' + lang + ': the death card offers no Stay in Town: ' + (await text(o.page, W)).slice(0, 300)); await o.ctx.close(); continue; }
    await o.page.waitForTimeout(400);
    await shot(o.page, 'early-back-' + lang);
    const card = await text(o.page, W + '.dc-party'), own = await text(o.page, CARD);
    if (lang === 'en') {
      if (!/Depth Limit 40 → 35 Returns In 1[12]m Stay in Town$/.test(card)) fails.push('EI-40 the card says of the return: ' + card);
      if (!/Havora · Returns in 1[12]m$/.test(own)) fails.push('EI-40 the hero\'s own card reads ' + own);
    }
    if (lang === 'pl-PL') {   // the death card closed: the presses are on the hero's own card
      await o.page.click('[data-hs-close="death"]');
      await wait(o.page, (c) => { const b = document.querySelector(c + '[data-hs-act="fallen-stay"]'); return !!b && b.getClientRects().length > 0; }, CARD, 4000);
      await shot(o.page, 'early-back-own');
    }
    const cut = await o.page.evaluate((sel) => sel.flatMap((s) => [...document.querySelectorAll(s)]).filter((e) => e.getClientRects().length && e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent), [W + '.ik-row > *', W + 'button', CARD + 'p', CARD + '[data-hs-act^="fallen"]']);
    if (cut.length) fails.push('EI-40 ' + lang + ': cut: ' + cut.join(' | '));
    await o.page.click(lang === 'pl-PL' ? CARD + '[data-hs-act="fallen-stay"]' : W + '[data-hs-act="death-stay"]');
    if (!(await wait(o.page, (s) => s.every((q) => { const b = document.querySelector(q); return !b || !b.getClientRects().length; }), [W + '[data-hs-act="death-stay"]', CARD + '[data-hs-act="fallen-stay"]'], 5000))) fails.push('EI-40 ' + lang + ': the wait still stands after Stay in Town');
    if (sent.length !== 1 || sent[0].p_slot !== 1 || Object.keys(sent[0]).sort().join() !== 'p_idem,p_slot') fails.push('EI-40 ' + lang + ': Stay in Town sent ' + JSON.stringify(sent));
    if (o.errors.length) fails.push('EI-40 console errors: ' + o.errors.slice(0, 2).join(' | '));
    await o.ctx.close();
  }
  await backAloneRule({ fails, open, shot });
}
/* the last one down: nobody hunts on, and the hero on screen goes back by itself */
async function backAloneRule({ fails, open, shot }) {
  const W = '[data-hs-win="death"] ', e = clone(TWO[0]);
  e.now = '2025-10-17T12:00:00Z';   // the stub town's own clock
  delete e.party; delete e.party_people; died(e);
  e.hunt_after = { choice: 'wait', skill: null, grace_s: 0, job: null, now: null, last: { session: e.hunt.session_id, choice: 'wait', skill: null, done: { state: 'back', at: new Date(Date.parse(e.now) + 600000).toISOString(), hunt: 'millrace_sewer', from: 25, limit: 25 } } };
  const o = await open({ ...VIEW, before: twoHeroes([e]) });
  if (!o.up || !(await wait(o.page, (w) => !!document.querySelector(w + '.dc'), W, 8000))) fails.push('EI-40 CONTROL: no death card for the hero alone');
  else {
    await o.page.waitForTimeout(400);
    await shot(o.page, 'early-back-alone');
    const card = await text(o.page, W + '.dc-party'), plate = await text(o.page, '.ht-name');
    if (!/^Return to the Hunt Depth Limit 25 Returns In (9|10)m Stay in Town$/.test(card)) fails.push('EI-40 alone, the card reads ' + card);
    if (!/^Returning to .*Sewer in (9|10)m$/.test(plate)) fails.push('EI-40 alone, the plate reads ' + plate);
  }
  await o.ctx.close();
}

/* the slain hero LEADS the party that hunts on (H70): its Hunts window has the way back in as its main press, never a restart on the Risk it died on, and
   Return to Town, which calls the others home, asks first */
async function leadRule({ fails, open, shot }) {
  const env = slainWorld(), W = '[data-hs-win="hunts"] ';
  for (const e of env) e.party.leader_seat = 2;
  env[1].skills = clone(TWO[1].skills); env[1].state = clone(TWO[1].state);   // of a Level for the ground: nothing to ask about
  env[1].danger = { risk: 'bold', held: {}, playing: null };
  const o = await open({ ...VIEW, before: twoHeroes(env) }), sentNow = () => o.s.calls.filter((c) => /enter|leave|start/.test(c.name + ' ' + (c.body.verb || ''))).map((c) => c.body.verb || c.name);
  if (!o.up || !(await wait(o.page, () => !!document.querySelector('.hp-fell .hp-portrait[data-app]'), null, 8000))) { fails.push('EI-7 CONTROL: no slain leader to show'); await o.ctx.close(); return; }
  await o.page.click('.hp-fell .hp-portrait');
  await wait(o.page, () => !!document.querySelector('.hp-fell.is-self'), null, 6000);
  await o.page.evaluate(() => { const x = document.querySelector('[data-hs-close="death"]'); if (x) x.click(); });
  if (!(await openWin(o.page, 'h', 'hunts')) || !(await wait(o.page, (w) => { const b = document.querySelector(w + '.hw-hunt-enter'); return !!b && !!b.textContent; }, W, 6000))) fails.push('EI-7 CONTROL: Hunts did not open for the slain leader');
  else {
    await o.page.waitForTimeout(400);
    await shot(o.page, 'early-slain-leader');
    const press = (sel) => o.page.$eval(W + sel, (b) => ({ says: b.textContent, seen: b.getClientRects().length > 0, off: b.disabled })), way = await press('.hw-hunt-enter'), was = sentNow().length;
    if (way.says !== 'Rejoin Party' || !way.seen || way.off) fails.push('EI-7 the slain leader\'s Hunts offers ' + JSON.stringify(way));
    const list = await text(o.page, W);
    if (!/Party Hunting: The Sewer/.test(list) || /Rejoin to go back/.test(list)) fails.push('EI-7 the slain leader\'s list says ' + list.slice(0, 160));
    await o.page.click(W + '[data-hs-act="party-home"]');
    await o.page.waitForTimeout(300);
    const home = await press('[data-hs-act="party-home"]');
    if (home.says !== 'Return to Town?' || sentNow().length !== was) fails.push('EI-7 Return to Town ' + JSON.stringify(home) + ' has sent ' + sentNow().slice(was).join());
    await o.page.click(W + '.hw-hunt-enter');
    if (!(await until(() => sentNow().length > was)) || sentNow().slice(was).some((v) => /leave/.test(v))) fails.push('EI-7 Rejoin Party sends ' + JSON.stringify(sentNow().slice(was)));
  }
  if (o.errors.length) fails.push('EI-7 console errors: ' + o.errors.slice(0, 2).join(' | '));
  await o.ctx.close();
}
/* the party leaves its hunt with the card of the slain hero open (H55): the Hunt Report takes the card's place, and the card is never empty */
async function leftRule({ fails, open, shot }) {
  const env = slainWorld(), o = await open({ ...VIEW, before: twoHeroes(env) }), W = '[data-hs-win="death"] ';
  const push = (slot, v) => o.page.evaluate(([uid, at, e]) => window.__hub.send('hr:' + uid + ':' + at, { t: 'state', frame: e.version, env: e }), [UID, slot, Object.assign(withServerLevel(clone(env[slot])), { version: v })]);
  if (o.up) { await wait(o.page, () => !!document.querySelector('.hp-fell'), null, 8000); await push(0, 900); }
  if (!o.up || !(await wait(o.page, (w) => !!document.querySelector(w + '.dc'), W, 8000))) fails.push('EI-7 CONTROL: no card to leave the hunt with');
  else {
    /* the slain hero's seat is let go, then the party itself goes and the hero on screen hunts on alone: the card still tells its death */
    const crew = env[0].party;
    env[1].party = null; env[0].party = null;
    await push(1, 901); await push(0, 901);
    await o.page.waitForTimeout(400);
    if (!/Brannoc was slain/.test(await text(o.page, W)) || /No death to show/.test(await text(o.page, W))) fails.push('EI-7 the open card lost its death: ' + (await text(o.page, W)).slice(0, 200));
    const end = new Date(Date.parse(env[0].now) + 1000).toISOString();
    env[0].party = crew;
    env[0].hunt = Object.assign({}, env[0].hunt, { ended: true, session: Object.assign({}, env[0].hunt.session, { end_reason: 'left', ended_at: end, phase: 'ended' }) });
    env[0].party = Object.assign({}, env[0].party, { hunt: null, members: env[0].party.members.map((m) => Object.assign({}, m, { hunting: false })) });
    env[0].state = Object.assign({}, env[0].state, { active_kind: 'idle', active_id: null });
    await push(0, 902);
    const told = await wait(o.page, () => { const h = document.querySelector('[data-hs-win="hunt-summary"] .hsum-title'); return !!h && h.getClientRects().length > 0; }, null, 6000);
    await shot(o.page, 'early-slain-left');
    if (!told) fails.push('EI-7 after Leave Hunt the Hunt Report does not open over the death card');
    if (await o.page.$(W + '.dc')) fails.push('EI-7 after Leave Hunt a death card stands in town: ' + (await text(o.page, W)).slice(0, 200));
  }
  if (o.errors.length) fails.push('EI-7 console errors: ' + o.errors.slice(0, 2).join(' | '));
  await o.ctx.close();
}

/* returnOf on the page's own module, over a hand-made alert centre: the summary's shape is summary-recorder.js's own store */
async function returnRule({ fails, open }) {
  const o = await open({ ...VIEW, before: iron });
  if (!o.up) { fails.push('EI-4 the page did not mount'); await o.ctx.close(); return; }
  const got = await o.page.evaluate(async () => {
    const RR = await import('/src/shell/return-report.js'), SR = await import('/src/hunt-view/summary-recorder.js');
    const S = 'aaaaaaaa-1111-4111-8111-111111111111';
    const cs = { slot: 0, read: () => null, record: { residue: { huntSummaries: [{ id: S, hunt: 'millrace_sewer', at: 1766400000000, ms: 3600000, kills: 5, xp: 10, gold: 1, loot: [], supplies: [] }] } }, subscribe: () => () => {} };
    const held = SR.summariesOf(cs)[0];
    const doc = (skin) => ({ documentElement: { getAttribute: (k) => (k === 'data-ui' ? skin : null), dataset: { ui: skin }, hasAttribute: () => !!skin } });
    const ask = (over, skin = 'iron') => { const a = Object.assign({ kind: 'away', slot: 0, key: 'k', session: held && held.id, facts: { hunt: 'millrace_sewer', gone: 7200000 } }, over);
      const r = RR.returnOf({ character: cs, doc: skin === 'iron' ? document : doc(null), alerts: { list: () => [a] } }); return r ? r.ms : null; };
    return { held: !!held, tells: ask({}), job: ask({ work: true }), idle: ask({ facts: { hunt: 'millrace_sewer', gone: 7200000, idle: true } }), other: ask({ session: 'bbbbbbbb-1111-4111-8111-111111111111' }), hero: ask({ slot: 2 }), off: ask({}, null) };
  }).catch((e) => ({ error: String(e).slice(0, 300) }));
  if (got.error || !got.held) fails.push('EI-4 CONTROL: no stored hunt to tell: ' + JSON.stringify(got));
  else {
    if (got.tells !== 7200000) fails.push('EI-4 the report does not tell the return of its own hunt: ' + JSON.stringify(got));
    if (got.idle !== 7200000) fails.push('EI-4 a break after a hunt that ended itself opens the old card (H177): ' + JSON.stringify(got));
    for (const k of ['job', 'other', 'hero', 'off']) if (got[k] !== null) fails.push('EI-4 the report tells a return that is not its hunt\'s (' + k + ')');
  }
  /* a job's return keeps its own card: its rows stand on the window's charcoal, never on the old gray plates */
  const plates = await o.page.evaluate(() => { const d = document.createElement('div'); d.className = 'haway'; d.innerHTML = '<ul class="haway-rows"><li></li></ul><table class="ir-roster"></table>'; document.querySelector('.hs-shell').append(d);
    const bad = [...d.children].filter((e) => getComputedStyle(e).borderImageSource !== 'none').map((e) => e.className); d.remove(); return bad; });
  if (plates.length) fails.push('EI-4 the return card stands on gray plates: ' + plates.join());
  await o.ctx.close();
}

/* EI-39 EACH SEAL'S COUNT IS ITS OWN (owner 2026-12-29: "i have 5 seals for example, it says 5 signature seals"): four Rares and a Signature stood in one square, the
   Signature's Seal over a 5, in the bag and on the return card */
async function sealCountRule({ fails, open, shot }) {
  const o = await open({ ...VIEW, before: iron, oneHero: true, shippedFonts: true, mutateEnv: (e) => { const session = e.hunt.session_id; inTown(e);
    e.pieces = { pieces: ['rare', 'signature', 'rare', 'rare', 'rare'].map((rarity, i) => ({ id: RARE.slice(0, -1) + i, rarity, unopened: true, found_by: 0, session, at_ms: ENDED + i })), sell_left: 60, give_left: 5, auto_open: false }; } });
  const read = (at) => o.page.evaluate((q) => [...document.querySelectorAll(q + ' .rr-square')].filter((b) => b.getClientRects().length).map((b) => [b.querySelector('canvas').getAttribute('data-r'), b.querySelector('.n').textContent, b.getAttribute('aria-label')].join('|')).join(), at);
  const want = 'signature||Unopened Signature,rare|4|Unopened Rare ×4', INV = '[data-hs-win="inventory"]';
  const drawnAll = (at) => wait(o.page, (q) => [...document.querySelectorAll(q + ' .rr-square:not([hidden]) canvas')].every((c) => c.hasAttribute('data-r')) && !!document.querySelector(q + ' .rr-square:not([hidden])'), at, 6000);
  if (o.up) await openWin(o.page, 'b', 'inventory');
  if (!o.up || !(await drawnAll(INV))) fails.push('EI-39 CONTROL: no Seal at the front of the bag');
  else {
    await shot(o.page, 'early-seals-bag');
    const bag = await read(INV);
    if (bag !== want) fails.push('EI-39 the bag counts four Rares and a Signature as ' + bag);
    /* the return card, on a stand of its own: what a job's return shows */
    await o.page.evaluate(async (pieces) => {
      const A = await import('/src/shell/windows/away-iron.js'), d = document.createElement('div');
      d.className = 'haway ik'; d.id = 'ei39'; d.style.cssText = 'position:fixed;left:40px;top:120px;width:520px;z-index:9999';
      d.innerHTML = '<ul class="haway-rows"></ul><h4 class="haway-next-head"></h4>';
      document.querySelector('.hs-shell').append(d);
      const cs = { slot: 0, read: (k) => (k === 'pieces' ? pieces : undefined), record: { residue: {} }, subscribe: () => () => {} };
      A.patchIronAway(d, { doc: document, character: cs, peers: () => [], account: null, alerts: { list: () => [] } }, { list: [], best: null });
    }, o.s.env.pieces);
    if (!(await drawnAll('#ei39'))) fails.push('EI-39 CONTROL: no Seal on the return card');
    await shot(o.page, 'early-seals-return');
    const card = await read('#ei39');
    if (card !== want) fails.push('EI-39 the return card counts four Rares and a Signature as ' + card);
    await o.page.evaluate(() => document.querySelector('#ei39').remove());
    /* the blue square opens the report on the blue Seals */
    if (bag === want) {
      await o.page.click(INV + ' .rr-square[data-r="rare"]');
      if (!(await wait(o.page, (w) => { const b = document.querySelector(w + '.rr-kind.is-sel'); return !!b && b.getAttribute('data-r') === 'rare'; }, HS, 6000))) fails.push('EI-39 the Rare Seals\' square opens the report on another Seal');
    }
  }
  await o.ctx.close();
}

/* EI-31 REPORT A PROBLEM ON A SMALL LAPTOP (the 50-party audit, 2026-12-26: in Polish, Send lay on the line that says what else is sent; it keeps its 14 px under it) */
async function problemRule({ fails, open, shot }) {
  for (const lang of ['pl-PL', 'pt-BR', 'en']) {
    const o = await open({ viewport: { width: 1366, height: 641 }, shippedFonts: true, before: async (pg) => { await iron(pg); await pg.addInitScript((l) => localStorage.setItem('hr.lang', l + '@1'), lang); } }), P = '[data-hs-win="report"] ';
    if (o.up) await pressBar(o.page, 'report');
    if (!o.up || !(await wait(o.page, (p) => { const e = document.querySelector(p + '.rp-foot'); return !!e && e.getClientRects().length > 0; }, P, 8000))) fails.push('EI-31 CONTROL: ' + lang + ' the window did not open');
    else {
      await o.page.waitForTimeout(400);
      const r = await o.page.evaluate((p) => { const b = (q) => document.querySelector(p + q).getBoundingClientRect(); return { said: Math.round(b('.rp-what').bottom), send: Math.round(b('[data-hs-act="send"]').top), foot: Math.round(b('[data-hs-act="send"]').bottom), win: Math.round(b('.hs-win-body').bottom), box: Math.round(b('.rp-text').height) }; }, P);
      if (r.send < r.said + 12 || r.foot > r.win) fails.push('EI-31 ' + lang + ' Send stands ' + JSON.stringify(r));
      await shot(o.page, 'early-report-problem-' + lang);
    }
    await o.ctx.close();
  }
}

/* EI-33 A WELCOME BACK THAT COMES LATE (the 50-party audit, 2026-12-26): closed while it still loaded it stays closed, and it never opens over a window the player
   has just opened; one left open from before the absence does not hold it, and with nothing open it comes at once. The real follow over a window manager of four calls */
async function lateRule({ fails, open }) {
  const o = await open({ ...VIEW, before: iron });
  if (!o.up) { fails.push('EI-33 the page did not mount'); await o.ctx.close(); return; }
  const got = await o.page.evaluate(async () => {
    const { renderAway } = await import('/src/shell/windows/away.js'), S = 'aaaaaaaa-1111-4111-8111-111111111111';
    const cs = { slot: 0, read: () => null, record: { residue: { huntSummaries: [{ id: S, hunt: 'millrace_sewer', at: 1766400000000, ms: 3600000, kills: 5, xp: 10, gold: 1, loot: [], supplies: [] }] } }, subscribe: () => () => {} };
    const walk = (before, moves) => {
      const up = new Set(before), hear = new Set(), told = new Set(), said = () => { for (const f of [...told]) f(); }, moved = () => { for (const f of [...hear]) f(); }, seen = [];
      let lines = [];
      const wm = { openIds: () => [...up], isOpen: (id) => up.has(id), open: (id) => { up.add(id); moved(); }, close: (id) => { if (up.delete(id)) moved(); }, subscribe: (f) => { hear.add(f); return () => hear.delete(f); } };
      const ctx = { doc: document, character: cs, peers: () => [], wm, alerts: { list: () => lines, subscribe: (f) => { told.add(f); return () => told.delete(f); }, dismiss: (k) => { lines = lines.filter((a) => a.key !== k); } } };
      const off = renderAway.follow(ctx, () => {});
      for (const m of moves) {
        if (m === 'lines') { lines = [{ kind: 'away', slot: 0, key: 'k', session: S, facts: { hunt: 'millrace_sewer', gone: 7200000 } }]; said(); } else if (m[0] === '+') wm.open(m.slice(1)); else wm.close(m.slice(1));
        seen.push(up.has('hunt-summary') || up.has('away'));
      }
      off();
      return seen.join() + ' ' + lines.length;
    };
    return { alone: walk([], ['lines']), shut: walk([], ['+hunt-summary', '-hunt-summary', '+market', 'lines', '-market']), shop: walk([], ['+shop', 'lines', '-shop']), old: walk(['inventory'], ['lines']), chat: walk([], ['+chat', 'lines']) };
  }).catch((e) => ({ error: String(e).slice(0, 300) }));
  const want = { alone: 'true 1', shut: 'true,false,false,false,false 0', shop: 'false,false,true 1', old: 'true 1', chat: 'false,true 1' };
  for (const k of Object.keys(want)) if (got[k] !== want[k]) fails.push('EI-33 ' + k + ' reads ' + JSON.stringify(got.error || got[k]) + ', not ' + want[k]);
  await o.ctx.close();
}

async function offRule({ fails, open }) {
  const o = await open({ ...VIEW, mutateEnv: died });
  if (!o.up || !(await wait(o.page, () => !!document.querySelector('[data-hs-win="death"] :is(.hdeath-title, .dc)'), null, 8000))) fails.push('EI-5 the live death card did not open');
  else {
    const r = await o.page.evaluate(() => ({ card: !!document.querySelector('.dc'), sheet: !!document.querySelector('link[href*="early.css"]') }));
    if (r.card || r.sheet) fails.push('EI-5 with the switch off the new death card shows: ' + JSON.stringify(r));
  }
  await o.ctx.close();
}

/* the first hunt's report, as the owner met it: a Level 5 hero alone, the Mill Cellar outgrown, one hunting task paid, three recruits offered */
const ENDED = Date.parse('2026-10-17T12:30:00Z'), RARE = '44444444-4444-4444-8444-444444444444';
const firstHunt = (over = {}) => {
  const id = '5d1c0f2e-0000-4000-8000-000000000001';   // the fixture hero's own hunt
  const card = Object.assign({ id, hunt: 'mill_cellar', at: ENDED, reason: 'outgrown', ms: 1260000, kills: 47, xp: 388, gold: 421, lootValue: 422, balance: 807, lvFrom: 1, lvTo: 5, ups: [['melee', 1, 4]], dealt: 1964, healed: 22898, taken: 212,
    loot: [['rat_tail', 38]], supplies: [], bag: [], deaths: [], seen: true }, over.card);
  return { residue: { huntSummaries: [card, ...(over.before || [])] }, mutateEnv: (e) => {
    const h = e.hunt;
    if (h.session_id !== id) throw new Error('the fixture hunt is ' + h.session_id);
    inTown(e);
    e.hunt = Object.assign({}, h, { hunt_id: card.hunt, ended: true, session: { end_reason: card.reason, ended_at: new Date(ENDED).toISOString(), phase: 'ended' } });
    e.level = Object.assign({}, e.level, { level: 5 });
    e.recruits = over.made ? null : RECRUITS;
    if (over.made) e.hunt_bests = { min_ms: 600000, grounds: { millrace_sewer: { solo: { xp_h: 1, balance_h: 1 } } } };   /* past its first steps: the coach's own next step gives way to the ground */
    e.tally = Object.assign({}, e.tally, { held: [], paid_today: 1, per_day: 3, held_max: 3, recent: [{ claim: 'c1', at: new Date(ENDED).toISOString(), task: 'cellar_giant_rats', gold: 420, item: 'copper_ore', qty: 4 }] });
    if (over.rare) e.pieces = { pieces: [{ id: RARE, rarity: 'rare', unopened: true, found_by: 0, session: id, at_ms: ENDED }], sell_left: 60, give_left: 5, auto_open: false };
  } };
};
const HS = '[data-hs-win="hunt-summary"] ';
const openReport = async (o) => {
  await o.page.waitForTimeout(800);
  if (!(await o.page.$(HS))) await openWin(o.page, 'l', 'hunt-summary');
  return wait(o.page, (w) => { const h = document.querySelector(w + '.hsum-title'); return !!h && h.getClientRects().length > 0; }, HS, 8000);
};
/* a find outside the worthwhile ones stands under Other Gear or Materials (2027-01-01): its row is opened first, as a player would */
const unfold = async (page, it) => {
  for (const k of ['gear', 'parts']) {
    if (await page.$(HS + '.rp-loot [data-it="' + it + '"]')) return false;
    const row = page.locator(HS + '.rp-rest-b[data-x="' + k + '"]');
    if (await row.isVisible()) { await row.click(); await page.waitForTimeout(250); if (await page.$(HS + '.rp-loot [data-it="' + it + '"]')) return true; }
  }
  return false;
};
/* (an opened row picks its first find by itself: on the sheet already, a press would put it away) */
const pickIt = async (page, it) => { const sq = HS + '.rp-loot [data-it="' + it + '"]', opened = await unfold(page, it); if (!opened || !(await page.$(sq + '.is-sel')) || !(await drawn(page, HS + '.rr-name'))) await page.click(sq); return opened; };
const drawn = (page, sel) => page.evaluate((q) => { const e = document.querySelector(q); return !!e && e.getClientRects().length > 0; }, sel);
/* a hunt the full bag ended, and the same with room made since: what stands in the foot, the main press marked */
async function fullBagRule({ fails, open, shot }) {
  const KINDS = ['rat_tail', 'bones', 'slime_gel', 'wolf_pelt', 'copper_ore', 'tin_ore', 'iron_ore', 'oak_log', 'pine_log'];
  for (const [name, cap, want] of [['full', KINDS.length, 'Hunt Again Open Inventory* Expand Bag Close'], ['room', 100, 'Return to Town* Hunt Again']]) {
    const f = firstHunt({ card: { reason: 'bag_full', lvFrom: 21, lvTo: 21, ups: [] } });
    const o = await open({ ...VIEW, before: iron, oneHero: true, residue: f.residue, mutateEnv: (e) => {
      f.mutateEnv(e); e.recruits = null; e.level = Object.assign({}, e.level, { level: 21 }); e.inventory = Object.fromEntries(KINDS.map((k) => [k, 30]));
      e.state = Object.assign({}, e.state, { bank_cap: cap }); e.bag_expand = { cap, rung: 0, max: 5, next: { offer: 'bag.first', gold: 2000, adds: 5 } };
    } });
    if (!o.up || !(await openReport(o))) fails.push('EI-19 CONTROL: no report, ' + name);
    else {
      /* the stage is late code, and it dresses the foot: on a busy machine it came 0.9 s after the window, past any fixed wait */
      await wait(o.page, (w) => !!document.querySelector(w + '.rr-facts > section'), HS, 8000);
      await o.page.waitForTimeout(150);
      await shot(o.page, 'early-bag-' + name);
      const at = await o.page.evaluate((w) => {
        const foot = document.querySelector(w + '.hsum-foot').getBoundingClientRect(), l = [...document.querySelectorAll(w + '.hsum-actions button')].filter((b) => b.getClientRects().length);
        return { say: l.map((b) => b.textContent + (b.classList.contains('is-primary') && !b.disabled ? '*' : '')).join(' '), out: l.filter((b) => { const r = b.getBoundingClientRect(); return r.left < foot.left || r.right > foot.right + 1; }).map((b) => b.textContent) };
      }, HS);
      if (at.say !== want || at.out.length) fails.push('EI-19 with the bag ' + name + ' the foot offers ' + JSON.stringify(at));
    }
    if (o.errors.length) fails.push('EI-19 console errors: ' + o.errors.slice(0, 2).join(' | '));
    await o.ctx.close();
  }
}
async function reportRule({ fails, open, shot }) {
  let o = await open({ ...VIEW, before: iron, oneHero: true, ...firstHunt() });
  if (!o.up || !(await openReport(o))) fails.push('EI-6 the first Hunt Report did not open');
  else {
    await o.page.waitForTimeout(500);
    await shot(o.page, 'early-report');
    const say = await text(o.page, HS);
    if (/Town Tasks|Hunting Task|Claimed|Seals|Stamina|Sell Junk|Sell Spare/i.test(say) || (await drawn(o.page, HS + '.hsum-step')) || (await drawn(o.page, HS + '.rp-seals'))) fails.push('EI-6 the report still lists tasks, an empty row of Rares or stamina: ' + say.slice(0, 900));
    for (const [what, re] of [['the first hunt', /First Hunt Complete/], ['the recruits', /Tank Healer Ranger Your Party Awaits/], ['how many may join', /3 more heroes can join the party/],
      ['the Levels gained', /Hero Level 1 → 5/], ['the skill gained', /Melee Skill 1 → 4/], ['its damage and healing (H165)', /Damage Dealt 1,964 Healing Done 22,898 Damage Taken 212/]])
      if (!re.test(say)) fails.push('EI-6 the report leaves out ' + what + ': ' + say.slice(0, 900));
    const cut = await o.page.evaluate((w) => { const box = document.querySelector(w.trim()).getBoundingClientRect(); return [...document.querySelectorAll(w + ':is(.rn-next, .rn-party, .hsum-actions) *')].filter((e) => e.getClientRects().length && e.textContent.trim() && (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline' && !e.querySelector('canvas') || e.getBoundingClientRect().bottom > box.bottom)).map((e) => e.textContent.trim().slice(0, 40)); }, HS);
    if (cut.length) fails.push('EI-6 words cut or past the window: ' + cut.slice(0, 4).join(' | '));
    await o.page.click(HS + '.rn-recruit');
    if (!(await wait(o.page, () => document.querySelectorAll('[data-hs-win="recruit"] .rc-hero').length === 3, null, 6000))) fails.push('EI-6 Recruit Heroes on the report does not open the recruits');
    else await o.page.click('[data-hs-close="recruit"]');
    if (await openReport(o)) {
      await o.page.click(HS + '.rp-close');
      if (!(await wait(o.page, (w) => !document.querySelector(w.trim() + ':not(.is-leaving)'), HS, 3000))) fails.push('EI-6 Close leaves the report open');
    }
  }
  if (o.errors.length) fails.push('EI-6 console errors: ' + o.errors.slice(0, 2).join(' | '));
  await o.ctx.close();
  /* the recruits made and no party standing: the way on is the next ground */
  o = await open({ ...VIEW, before: iron, oneHero: true, ...firstHunt({ made: true }) });
  if (!o.up || !(await openReport(o))) fails.push('EI-6 the report with the recruits made did not open');
  else {
    const painted = await wait(o.page, (w) => { const c = document.querySelector(w + '.rn-view'); if (!c || !c.width) return false; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) n += d[i] > 0; return n > d.length / 8; }, HS, 8000);
    if (!painted) fails.push('EI-6 the Recommended Hunt has no picture');
    const say = await text(o.page, HS);
    for (const [what, re] of [['the next ground', /Recommended Hunt The Sewer Travel to The Sewer/], ['its Levels', /Recommended Level 5–9/], ['the party against it', /Recommended Party 1 \/ 4 Heroes/]])
      if (!re.test(say)) fails.push('EI-6 the report leaves out ' + what + ': ' + say.slice(0, 900));
    await o.page.click(HS + '.rn-go');
    if (!(await wait(o.page, () => { const w = document.querySelector('[data-hs-win="hunts"]'); return !!w && /The Sewer/.test(w.innerText); }, null, 6000))) fails.push('EI-6 Travel does not open Hunts on the ground it names');
  }
  await o.ctx.close();
  o = await open({ ...VIEW, before: iron, oneHero: true, ...firstHunt({ rare: true, card: { lvFrom: 4 } }) });
  if (!o.up || !(await openReport(o)) || !(await wait(o.page, (w) => { const b = document.querySelector(w + '.rr-break'); return !!b && b.getClientRects().length > 0; }, HS, 8000))) fails.push('EI-6 a report with an unopened Rare does not offer to open it');
  else {
    if ((await drawn(o.page, HS + '.rn-next')) || (await drawn(o.page, HS + '.rn-party'))) fails.push('EI-6 the way on is drawn over an unopened Rare');
    if (/First Hunt/.test(await text(o.page, HS))) fails.push('EI-6 a hunt begun at Level 4 is called the first');
  }
  await o.ctx.close();
  o = await open({ ...VIEW, oneHero: true, ...firstHunt() });
  if (!o.up || !(await openReport(o)) || !(await wait(o.page, (w) => { const b = document.querySelector(w + '.hsum-step'); return !!b && b.getClientRects().length > 0; }, HS, 6000))) fails.push('EI-6 with the switch off the live report lost its Town Tasks');
  await o.ctx.close();
}

/* EI-8 THE FOOT with an own party of four home from the ground it left (review 2026-12-23 H26, H31): one hero in the browser's four slots, as the stub answers them */
const PARTY = 'aaaaaaaa-0000-4000-8000-0000000000a7';
const homeParty = (hunting) => ({ id: PARTY, leader_seat: 0, self_seat: 0, max: 4, hunt: hunting ? 'meadowbrook_thicket' : null, leave_together: true, invited: [],
  members: ['Tyler', 'Mira', 'Wren', 'Bram'].map((name, seat) => ({ seat, name, level: 20, role: 'tank', hunting: hunting && seat > 0, away: false, online: true })) });
const presses = (page) => page.$$eval(HS + '.hsum-actions > button', (l) => l.filter((b) => b.getClientRects().length).map((b) => { const r = b.getBoundingClientRect(); return b.textContent.trim() + ' @' + Math.round(r.left) + '-' + Math.round(r.right) + (b.disabled ? ' off' : ''); }));
/* the Cache window's rewards take no press for half a second after they appear */
const LOOK = 700;
const until = async (ok, ms = 4000) => { for (let i = 0; i < ms / 100 && !ok(); i++) await new Promise((r) => setTimeout(r, 100)); return ok(); };
const homeReport = (hunting, stamina) => {
  const f = firstHunt({ card: { reason: 'left', lvFrom: 4, hunt: 'meadowbrook_thicket', preset: 0, hoursLimit: null } });
  return { ...VIEW, before: iron, residue: f.residue, mutateEnv: (e) => {
    f.mutateEnv(e); delete e.recruits;
    e.level = Object.assign({}, e.level, { level: 20 });
    /* a party that knows The Sewer: a new one's report leads home and hides these facts (iron-steps.js reportStep; tests/first-day.mjs FD-HOME) */
    e.hunt_bests = { min_ms: 600000, grounds: { millrace_sewer: { solo: { xp_h: 1, balance_h: 1 } } } };
    e.inventory = Object.assign({}, e.inventory, { bronze_helm: 1, bronze_platelegs: 1 });
    f.residue.huntSummaries[0].at = Date.parse(e.now) - 4000;
    e.party = homeParty(hunting); e.hero_slots = [0, 1, 2, 3]; e.account = Object.assign({}, e.account, { max_concurrent: 4 });
    e.stamina = { ms: stamina, at: e.now, max_ms: 36000000, hunting: false };
  } };
};
const dressed = (page) => wait(page, (w) => { const f = document.querySelector(w + '.hsum-foot'); return !!f && !!f.querySelector('.rp-purse') && getComputedStyle(f).visibility === 'visible'; }, HS, 8000);
async function footRule({ fails, open, shot }) {
  let o = await open(homeReport(true, 15120000));
  if (!o.up || !(await openReport(o))) fails.push('EI-8 the report did not open');
  else {
    const foot = () => text(o.page, HS + '.hsum-foot'), row = async () => (await presses(o.page)).map((x) => x.replace(/ off$/, '')).join(' | '), names = (l) => l.map((x) => x.replace(/ @[-0-9]+/, '')).join(' | ');
    const sold = () => sent(o.s, 'hr-accrue', 'vendor_sell_many').length, tall = () => o.page.$eval(HS.trim(), (w) => w.getBoundingClientRect().height);
    await dressed(o.page);
    /* the party is still coming home: the press has its name already, off, and says why */
    if (!(await wait(o.page, (w) => /Party Returning to Town/.test(document.querySelector(w + '.hsum-foot').innerText), HS, 6000))) fails.push('EI-8 Hunt Again does not wait for the party: ' + (await foot()));
    await o.page.waitForTimeout(700);   // the spare gear waits on the store's prices
    const first = await presses(o.page), at = await row();
    if (names(first) !== 'Sell Spare Gear for 72 gp | Return to Town | Hunt Again off') fails.push('EI-8 the presses read ' + names(first));
    if (!/Stamina Remaining 4h 12m/.test(await foot())) fails.push('EI-8 the foot leaves out the Stamina left: ' + (await foot()));
    await shot(o.page, 'early-foot');
    o.s.env.party = homeParty(false);
    await pushEnvelope(o.page, o.s); await o.page.waitForTimeout(400);
    if (names(await presses(o.page)) !== 'Sell Spare Gear for 72 gp | Return to Town | Hunt Again') fails.push('EI-8 with the party home the presses read ' + names(await presses(o.page)));
    /* its facts stand level with the presses (review 2026-12-23: with no answer to say they sat 12 px high, on the foot's rail) */
    const level = await o.page.evaluate((w) => { const mid = (e) => { const r = document.querySelector(w + e).getBoundingClientRect(); return (r.top + r.bottom) / 2; }; return Math.round(mid('.rp-purse') - mid('.hsum-actions')); }, HS);
    if (Math.abs(level) > 2) fails.push('EI-8 the foot\'s facts stand ' + level + ' px from the presses');
    if ((await row()) !== at) fails.push('EI-8 a press moved as the party came home: ' + at + ' to ' + (await row()));
    /* H31: the sale is asked first, for every hero's pieces, and nothing moves while it is */
    const before = await tall(), where = (l) => l.map((x) => x.split('@')[1]).join();
    const was = where(await presses(o.page));
    await o.page.click(HS + '.rp-spare'); await o.page.waitForTimeout(350);
    if (sold()) fails.push('EI-8 the first press on Sell Spare Gear sells ' + sold() + ' times');
    if (!/Sell 4 Spare Pieces for 72 gp\? Outgrown: Shortbow/.test(await foot()) || names(await presses(o.page)) !== 'Sell | Return to Town | Hunt Again') fails.push('EI-8 the sale is not asked: ' + (await foot()));
    const near = (x, y) => x.split(/[-,]/).every((n, i) => Math.abs(Number(n) - Number(y.split(/[-,]/)[i])) <= 1);
    if (!near(where(await presses(o.page)), was) || Math.abs((await tall()) - before) > 1) fails.push('EI-8 the question moves the presses or the window: ' + was + ' to ' + where(await presses(o.page)) + ', ' + before + ' to ' + (await tall()));
    await o.page.waitForTimeout(500);
    await o.page.click(HS + '.rp-spare');
    if (!(await until(() => sold() === 4))) fails.push('EI-8 the answer sells for ' + sold() + ' heroes, want 4');
  }
  if (o.errors.length) fails.push('EI-8 console errors: ' + o.errors.slice(0, 2).join(' | '));
  await o.ctx.close();
  /* out of Stamina: the figure is red, Hunt Again is off and says so, and Return to Town is the one gold press */
  o = await open(homeReport(false, 0));
  if (!o.up || !(await openReport(o)) || !(await dressed(o.page))) fails.push('EI-8 the report did not open with no Stamina left');
  else {
    await o.page.waitForTimeout(500);
    const out = await o.page.evaluate((w) => { const q = (x) => document.querySelector(w + x); return { red: q('.rp-stam').classList.contains('is-out'), off: q('[data-hs-act="again"]').disabled, main: [...document.querySelectorAll(w + '.hsum-actions .is-primary')].filter((b) => b.getClientRects().length).map((b) => b.textContent).join() }; }, HS);
    if (!out.red || !out.off || out.main !== 'Return to Town' || !/Stamina Remaining 0m .*No Stamina Remaining/.test(await text(o.page, HS + '.hsum-foot'))) fails.push('EI-8 out of Stamina the foot reads ' + JSON.stringify(out) + ' ' + (await text(o.page, HS + '.hsum-foot')));
    await shot(o.page, 'early-foot-out');
    /* BAG SPACE once a bag is nearly full (the server's 80 of 100): the figure alone, never a chore's press (the Tasks list has those) */
    if (await drawn(o.page, HS + '.rp-bag')) fails.push('EI-8 Bag Space stands with room in the bag');
    const inv = o.s.env.inventory, more = Object.fromEntries(Object.keys(ITEMS).filter((id) => !(inv || {})[id]).slice(0, 92 - Object.keys(inv || {}).length).map((id) => [id, 1]));
    o.s.env.inventory = Object.assign({}, inv, more); o.s.env.state = Object.assign({}, o.s.env.state, { bank_cap: 100 });
    await pushEnvelope(o.page, o.s); await o.page.waitForTimeout(400);
    if (!/Bag Space 92 \/ 100/.test(await text(o.page, HS + '.hsum-foot')) || /Expand Bag|Deposit/.test(await text(o.page, HS + '.hsum-foot'))) fails.push('EI-8 a nearly full bag: the foot reads ' + (await text(o.page, HS + '.hsum-foot')));
    await shot(o.page, 'early-foot-bag');
  }
  if (o.errors.length) fails.push('EI-8 console errors with no Stamina: ' + o.errors.slice(0, 2).join(' | '));
  await o.ctx.close();
}

/* EI-9 A RARE OPEN ON THE REPORT DURING A HUNT (review 2026-12-23 H76, H78): a tank in an iron helm (a bronze one is under the hat's Rare item Levels) finds a hat, then the same hat is on its way to a bare head */
const HAT = '66666666-6666-4666-8666-666666666666';
const hatFound = (helmet) => (e) => {
  e.equipment = Object.assign({ weapon: 'bronze_sword', shield: 'bronze_shield' }, helmet ? { helmet } : null);
  e.pieces = { sell_left: 60, give_left: 5, auto_open: true, pieces: [{ id: HAT, base: 'apprentice_helmet', slot: 'helmet', rarity: 'rare', traits: [{ id: 'down_the_drain', rank: 1 }], signature: null, il: 3, ground: e.hunt.hunt_id, depth: 1, found_by: 0,
    session: e.hunt.session_id, at_ms: Date.now(), worn: null, escrow: null, sell: 10, give: null, given: null }] };
};
async function findRule({ fails, open, shot }) {
  const o = await open({ ...VIEW, before: iron, oneHero: true, shippedFonts: true, mutateEnv: hatFound('iron_helm') }), say = (q) => text(o.page, HS + q);
  const box = (q, words) => o.page.$eval(HS + q, (e, inner) => { let b = e.getBoundingClientRect(); if (inner) { const r = document.createRange(); r.selectNodeContents(e); b = r.getBoundingClientRect(); } return { l: b.left, r: b.right, t: b.top, b: b.bottom }; }, !!words);
  if (!o.up || !(await openReport(o)) || !(await wait(o.page, (w) => { const s = document.querySelector(w + '.rp-shelf [data-hs-act="rare-show"]'); if (s) s.click(); const b = document.querySelector(w + '.rr-wear'); return !!b && b.getClientRects().length > 0; }, HS, 8000))) fails.push('EI-9 a Rare found in a hunt offers no Equip on its report');
  else {
    await o.page.waitForTimeout(400);
    await shot(o.page, 'early-find');
    if ((await drawn(o.page, HS + '.rp-close')) || !(await drawn(o.page, HS + '.rp-on'))) fails.push('EI-9 a running hunt\'s report has Close beside Continue Hunting, or no Continue Hunting');
    const facts = await say('.rr-facts');
    if (!/Downgrade/i.test(facts) || !/Max Health/.test(facts) || /Magic Attack|Down the Drain/.test(facts)) fails.push('EI-9 the tank is told ' + facts);
    if (!/Magic Attack \+2/.test(await say('.rr-stats'))) fails.push('EI-9 the sheet leaves out what the hat gives: ' + (await say('.rr-stats')));
    const under = await o.page.$eval(HS + '.rr-stats', (dl, q) => { while (dl.children.length < 6) dl.append(dl.lastElementChild.cloneNode(true)); return Math.round(dl.lastElementChild.getBoundingClientRect().bottom - document.querySelector(q).getBoundingClientRect().top); }, HS + '.rr-wear');   // a full sheet holds six (SHEET_ROWS)
    if (under > 0) fails.push('EI-9 the presses cover ' + under + ' px of the last row');
    const wear = await o.page.$eval(HS + '.rr-wear', (b) => [b.disabled, b.title, b.classList.contains('is-primary')].join());
    if (wear !== 'true,Lower Max Health · Available in Town,false' || (await say('.rr-msg')) !== 'Equip: Available in Town') fails.push('EI-9 Equip on a Downgrade a hunt refuses reads ' + wear + ' | ' + (await say('.rr-msg')));
    const why = await box('.rr-msg', true), press = await box('.rr-wear'), name = await box('.rr-heroes b', true), tab = await box('.rr-tabs .ik-tab:last-child', true), first = await box('.rr-tabs .ik-tab', true);
    if (why.t < press.b - 1 || why.b > name.t + 1 || why.l < tab.r + 6) fails.push('EI-9 why Equip is off lies over something: ' + JSON.stringify({ why, press, name, tab }));
    if (first.t < press.b - 0.5) fails.push('EI-9 the press touches the tabs: ' + JSON.stringify({ press, first }));
    hatFound(null)(o.s.env);
    o.s.env.hunt_equip = { pending: [{ equip_slot: 'helmet', item: 'apprentice_helmet', piece: HAT, lands_at_ms: o.s.env.hunt_server_now_ms + 40000 }] };
    await pushEnvelope(o.page, o.s);
    /* on its way it is decided: off the row, off the sheet, still counted (EI-27 walks the rest) */
    if (!(await wait(o.page, (w) => !document.querySelector(w + '.rp-shelf [data-hs-act="rare-show"]'), HS, 5000))) fails.push('EI-9 the hat on its way still waits in the row');
    if ((await drawn(o.page, HS + '.rr-wear')) || /Recommended|Empty/i.test(await say('.rr-facts')) || (await say('.rr-msg'))) fails.push('EI-9 the hat on its way is still offered: ' + (await say('.rr-facts')) + ' | ' + (await say('.rr-msg')) + ' | ' + (await say('.rp-seals')));
  }
  if (o.errors.length) fails.push('EI-9 console errors: ' + o.errors.slice(0, 2).join(' | '));
  await o.ctx.close();
}

/* EI-20 A WORN PIECE'S NAME STANDS WHOLE under an open Rare (played 2026-12-23: "Reinforced Apprentice…"; 172 of the game's 1,143 pieces have such a name): the
   party's verdicts keep one line, whoever wears it, and the changes give up the line it takes, so the window grows no second scrollbar. At 662 px high: since the heroes stand small under an open Rare (2026-12-30), 768 has room to spare and showed no fault */
async function wornNameRule({ fails, open, shot }) {
  for (const [helmet, name] of [['bronze_helm', 'Bronze Helm'], ['studded_helmet_reinforced', 'Reinforced Studded Leather Hood']]) {
    const base = homeReport(false, 15120000), o = await open({ ...base, viewport: { width: 1366, height: 662 }, shippedFonts: true, mutateEnv: (e) => { base.mutateEnv(e); delete e.party; hatFound(helmet)(e); e.pieces.pieces[0].traits = [{ id: 'ash_walker', rank: 1 }]; } });
    if (!o.up || !(await openReport(o)) || !(await wait(o.page, (w) => { const s = document.querySelector(w + '.rp-shelf [data-hs-act="rare-show"]'); if (s) s.click(); const b = document.querySelector(w + '.rr-verdict'); return !!b && b.getClientRects().length > 0; }, HS, 8000))) { fails.push('EI-20 no Rare opens over ' + name); await o.ctx.close(); continue; }
    await o.page.waitForTimeout(400);
    const at = await o.page.evaluate((w) => {
      const all = (q) => [...document.querySelectorAll(w + q)].filter((e) => e.getClientRects().length), box = (e) => e.getBoundingClientRect(), body = document.querySelector(w + '.hs-win-body');
      const read = () => ({ names: all('.rr-worn b').map((b) => b.textContent), cut: all('.rr-worn b').filter((b) => b.scrollHeight > b.clientHeight + 1 || getComputedStyle(b).webkitLineClamp !== 'none').length,
        under: all('.rr-cmp').filter((c) => box(c.children[0]).bottom > box(c.children[1]).top + 1).length, lines: new Set(all('.rr-verdict').map((v) => Math.round(box(v).top))).size, facts: new Set(all('.rr-facts dl').map((d) => Math.round(box(d).top))).size });
      const drawn = read(), changes = all('.rr-facts dl')[0].children.length + all('.rr-more').slice(0, 1).length, over = body.scrollHeight - body.clientHeight, one = all('.rr-worn b')[1];
      one.textContent = 'Reinforced Studded Leather Bracers';   // one hero of the four in the longest name there is
      return { drawn, changes, over, mixed: read() };
    }, HS);
    if (at.drawn.names.length !== 4 || at.drawn.names[0] !== name || at.changes < 3) fails.push('EI-20 CONTROL: ' + at.changes + ' changes for heroes in ' + JSON.stringify(at.drawn.names));
    if (helmet !== 'bronze_helm' && at.over > 1) fails.push('EI-20 a long name makes the whole report scroll ' + at.over + ' px');
    for (const [who, r] of [['all four', at.drawn], ['one of four', at.mixed]]) if (r.cut || r.under || r.lines !== 1 || r.facts !== 1) fails.push('EI-20 ' + name + ', ' + who + ': ' + JSON.stringify(r));
    if (helmet !== 'bronze_helm') await shot(o.page, 'early-worn-name');
    if (o.errors.length) fails.push('EI-20 console errors: ' + o.errors.slice(0, 2).join(' | '));
    await o.ctx.close();
  }
}

/* EI-25 A FINISHED HUNT KEEPS ITS BEST FINDS (playtest 2026-12-24: "Found This Hunt 11" during the hunt, 8 once it ended, its three Signatures gone) */
async function bestFindRule({ fails, open, shot }) {
  const base = homeReport(false, 15120000), BEST = '77777777-7777-4777-8777-777777777777';
  const o = await open({ ...base, shippedFonts: true, mutateEnv: (e) => { base.mutateEnv(e); delete e.party; hatFound(null)(e); e.pieces.pieces.push(Object.assign({}, e.pieces.pieces[0], { id: BEST, rarity: 'very_rare' })); } });
  if (!o.up || !(await openReport(o)) || !(await wait(o.page, (w) => document.querySelectorAll(w + '.rp-shelf [data-hs-act="rare-show"]').length > 0, HS, 8000))) fails.push('EI-25 CONTROL: the report has no Rare');
  else {
    await shot(o.page, 'early-best-find');
    const got = await o.page.evaluate((w) => ({ shelf: [...document.querySelectorAll(w + '.rp-shelf [data-hs-act="rare-show"]')].filter((e) => e.getClientRects().length).map((e) => e.getAttribute('data-piece')), says: document.querySelector(w).innerText.replace(/\s+/g, ' ') }), HS);
    if (got.shelf.join() !== [BEST, HAT].join()) fails.push('EI-25 the shelf holds ' + JSON.stringify(got.shelf));
  }
  if (o.errors.length) fails.push('EI-25 console errors: ' + o.errors.slice(0, 2).join(' | '));
  await o.ctx.close();
}

/* EI-26 TWO ITEMS SIDE BY SIDE (owner 2026-12-25: "instead of Trade-off, hit "compare" and bring up the items side by side with full details"): a Compare
   press on every hero who doesn't wear it, the only word on a Trade-off; both items whole, the numbers that don't change too, each side's Traits in their words,
   the hero's hits; the same card under the pointer over the worn item. Escape closes it and leaves the report. On a tall screen no line of the
   columns lies under the foot ("Cracked Ore I" was cut in two there) */
const PAIR = '.pv-over ';
async function pairRule({ fails, open, shot }) {
  for (const [w, h] of [[1366, 768], [1366, 641], [1600, 905]]) {
    const [on, got] = h > 899 ? ['Banded Robe Top', 'Banded Platebody'] : ['Iron Helm', 'Steel Helm'], base = homeReport(false, 15120000), o = await open({ ...base, viewport: { width: w, height: h }, shippedFonts: true, mutateEnv: (e) => { base.mutateEnv(e); delete e.party; hatFound('iron_helm')(e); if (h > 899) { e.equipment = { weapon: 'oak_staff', body: 'banded_robe_body' }; e.pieces.pieces[0].slot = 'body'; } Object.assign(e.pieces.pieces[0], { base: h > 899 ? 'banded_platebody' : 'steel_helm', rarity: 'very_rare', il: 40, traits: [{ id: 'keepers_carry', rank: 1 }, { id: 'rat_catcher', rank: 1 }] }); e.level = Object.assign({}, e.level, { level: 60 }); } });
    if (!o.up || !(await openReport(o)) || !(await wait(o.page, (q) => { const s = document.querySelector(q + '.rp-shelf [data-hs-act="rare-show"]'); if (s && !document.querySelector(q + '.rr-verdict')?.getClientRects().length) s.click(); const b = document.querySelector(q + '.rr-verdict > button'); return !!b && b.getClientRects().length > 0; }, HS, 8000))) { fails.push('EI-26 no Compare under an open Rare at ' + w + 'x' + h + ': ' + (await text(o.page, HS + '.rr-facts'))); await o.ctx.close(); continue; }
    await o.page.waitForTimeout(500);
    await shot(o.page, 'early-compare-columns-' + h);
    const at = await o.page.evaluate((q) => { const all = (x) => [...document.querySelectorAll(q + x)].filter((e) => e.getClientRects().length), foot = document.querySelector(q + '.hsum-foot').getBoundingClientRect().top, body = document.querySelector(q + '.hs-win-body');
      return { words: all('.rr-verdict').map((v) => v.textContent.replace(/\s+/g, ' ').trim()), hid: all('.rr-verdict').filter((e) => e.getBoundingClientRect().bottom > foot + 1).length, under: all('.rr-facts dl > div, .rr-more').filter((e) => e.getBoundingClientRect().bottom > foot + 1).length, over: body.scrollHeight - body.clientHeight, lines: Math.max(...all('.rr-facts dl').map((d) => d.children.length)) }; }, HS);
    if (at.words.length !== 4 || at.words.some((x) => (h > 899 ? x !== 'Compare' : !/^(Recommended|Upgrade)Compare$/.test(x)))) fails.push('EI-26 the heroes read ' + JSON.stringify(at.words));
    /* a small laptop with its browser's bars on: who the item suits stands under it, no scroll first (logic audit 2026-12-27) */
    if (h === 641 && at.hid) fails.push('EI-26 ' + at.hid + ' heroes\' verdicts lie under the foot at 1366x641');
    if (h > 899 && (at.under || at.over > 1)) fails.push('EI-26 ' + at.under + ' lines lie under the foot at ' + w + 'x' + h + ', ' + JSON.stringify(at));
    await o.page.hover(HS + '.rr-worn');
    if (!(await wait(o.page, (l) => { const c = document.querySelector('.hw-tip.is-on .pv'); return !!c && c.innerText.includes(l[0]) && c.innerText.includes(l[1]); }, [on, got], 4000))) fails.push('EI-26 the pointer over the worn item shows no comparison');
    await shot(o.page, 'early-compare-hover-' + h);
    await o.page.click(HS + '.rr-verdict > button');
    if (!(await wait(o.page, (q) => !!document.querySelector(q + '.pv-table'), PAIR, 4000))) fails.push('EI-26 Compare opens nothing');
    else {
      await o.page.waitForTimeout(250);
      await shot(o.page, 'early-compare-' + h);
      const v = await o.page.evaluate((q) => { const r = (e) => e.getBoundingClientRect(), win = r(document.querySelector(q + '.pv-win')), sc = document.querySelector(q + '.pv-scroll');
        return { heads: [...document.querySelectorAll(q + '.pv-head')].map((e) => e.innerText.replace(/\s+/g, ' ')), rows: [...document.querySelectorAll(q + '.pv-table tr:not(.pv-sec)')].map((e) => [...e.children].map((c) => c.textContent).join('|')), rules: [...document.querySelectorAll(q + '.pv-rules > div')].map((e) => e.innerText.replace(/\s+/g, ' ')),
          tip: document.querySelectorAll('.hw-tip.is-on').length, out: win.top < 0 || win.bottom > innerHeight || sc.scrollWidth > sc.clientWidth + 1, held: document.querySelector(q).contains(document.activeElement) }; }, PAIR);
      if (!new RegExp('^Equipped ' + on, 'i').test(v.heads[0]) || !new RegExp('^Selected ' + got + ' Very Rare', 'i').test(v.heads[1])) fails.push('EI-26 the two items are headed ' + JSON.stringify(v.heads));
      for (const want of [/^Item Level\|\d+\|\d+\|\+\d+$/, /^Required Level\|\d+\|\d+\|–$/, /^Defense\|\+?\d+\|\+\d+\|/, /^Basic Attack\|\d+–\d+\|\d+–\d+\|/, /^Hit Chance\|[\d.]+%\|[\d.]+%\|/]) if (!v.rows.some((x) => want.test(x))) fails.push('EI-26 no row ' + want + ' in ' + JSON.stringify(v.rows));
      if (!/No Traits/.test(v.rules[0]) || !/Keeper's Carry I .*healing.*Rat Catcher I .*damage/.test(v.rules[1])) fails.push('EI-26 the Traits read ' + JSON.stringify(v.rules));
      if (v.tip || v.out || !v.held) fails.push('EI-26 the view stands wrong: ' + JSON.stringify({ tip: v.tip, out: v.out, held: v.held }));
      await o.page.keyboard.press('Escape'); await o.page.waitForTimeout(600);
      if (await o.page.$(PAIR) || !(await drawn(o.page, HS))) fails.push('EI-26 Escape closes the wrong window');
    }
    if (o.errors.length) fails.push('EI-26 console errors: ' + o.errors.slice(0, 2).join(' | '));
    await o.ctx.close();
  }
}

/* EI-27 THE SEALS ROW HOLDS WHAT IS STILL TO DECIDE (owner 2026-12-25: "if i equip them to a character, don't leave them in this fucking menu it's super
   confusing"): a Rare put on, sold, stored or given leaves the row at once and the next is picked; one a hunt has not put on yet comes back if that is called
   off; one taken off again does not */
async function decidedRule({ fails, open, shot }) {
  const ID = (n) => n + '6666666-6666-4666-8666-666666666666', o = await open({ ...VIEW, before: iron, shippedFonts: true, mutateEnv: (e) => { hatFound('iron_helm')(e); const p = e.pieces.pieces[0]; e.pieces.pieces = [1, 2, 3, 4, 5].map((n) => Object.assign({}, p, { id: ID(n), base: ['apprentice_helmet', 'leather_boots', 'bronze_sword', 'bronze_helm', 'hunter_necklace'][n - 1], slot: ['helmet', 'boots', 'weapon', 'helmet', 'necklace'][n - 1] })); } });
  const read = async () => { await o.page.waitForTimeout(500); return o.page.evaluate((w) => ({ row: [...document.querySelectorAll(w + '.rp-seals [data-piece]')].map((b) => b.getAttribute('data-piece')[0]).join(''), on: (document.querySelector(w + '.rp-seals .is-sel') || { getAttribute: () => '-' }).getAttribute('data-piece')?.[0], found: (document.querySelector(w + '.rp-seals .rp-rows') || { innerText: '' }).innerText.replace(/\s+/g, ' ') }), HS); };
  const set = async (n, over) => { Object.assign(o.s.env.pieces.pieces.find((p) => p.id === ID(n)), over); await pushEnvelope(o.page, o.s); };
  if (!o.up || !(await openReport(o)) || !(await wait(o.page, (w) => document.querySelectorAll(w + '.rp-seals [data-piece]').length === 5, HS, 8000))) fails.push('EI-27 CONTROL: the row has ' + JSON.stringify(await read()));
  else {
    const first = await read(), order = first.row;
    if (first.on !== order[0]) { await o.page.click(HS + '.rp-seals [data-piece="' + ID(order[0]) + '"]'); }
    const want = async (what, row, on) => { const got = await read(); if (got.row !== row || (on && got.on !== on)) fails.push('EI-27 ' + what + ': ' + JSON.stringify(got) + ', want ' + row + ' on ' + on); };
    const [a, b, c, d, e] = order;
    /* on its way in a hunt, called off, then on */
    o.s.env.hunt_equip = { pending: [{ equip_slot: 'helmet', item: 'apprentice_helmet', piece: ID(a), lands_at_ms: o.s.env.hunt_server_now_ms + 40000 }] }; await set(a, { escrow: 'hunt' });
    await want('one on its way to a hero', b + c + d + e, b);
    await shot(o.page, 'early-seals-row');
    o.s.env.hunt_equip = { pending: [] }; await set(a, { escrow: null });
    await want('...called off, it is back', a + b + c + d + e, b);
    await set(b, { worn: { slot: 0, equip_slot: 'boots' } });
    await want('one put on, the next is picked', a + c + d + e, c);
    await set(b, { worn: null });
    await want('...taken off again it stays off the row', a + c + d + e, c);
    await set(c, { stored: true });
    await want('one in Storage', a + d + e, d);
    o.s.env.pieces.pieces = o.s.env.pieces.pieces.filter((p) => p.id !== ID(e)); await pushEnvelope(o.page, o.s);
    await want('one sold', a + d, d);
    await set(d, { worn: { slot: 0, equip_slot: 'weapon' } });
    await want('the last of the row, the one before it', a, a);
    await set(a, { worn: { slot: 0, equip_slot: 'helmet' } });
    await want('none left', '', '');
    await shot(o.page, 'early-seals-done');
  }
  if (o.errors.length) fails.push('EI-27 console errors: ' + o.errors.slice(0, 2).join(' | '));
  await o.ctx.close();
}

/* EI-23 ONE SELECTION ON THE REPORT (owner 2026-12-23: "i am trying to click other items and it's stuck on the apprentice robe top", a Rare already equipped):
   the square pressed last, a Rare's or one under Loot Kept, holds the sheet and the heroes' columns, before and after the Rare is put on; a second press puts it away; the squares stay where they are.
   The heroes wear an Iron Helm, so the Rare changes four things: on a low window the Item Level gives way, judged by the lines (how far four push the squares is the machine's fonts: run 51560036644).
   Played again by casters the hat's Trait does nothing for: four changes with no Item Level among them, and still no square moves */
async function pickRule(k) { await pickOnce(k, null); await pickOnce(k, 'practice_wand'); }
async function pickOnce({ fails, open, shot }, wand) {
  const base = homeReport(false, 15120000);
  base.residue.huntSummaries[0].loot = [['bronze_helm', 1], ['rat_tail', 38]];
  base.residue.huntSummaries[0].dealt = 1964000;   // seven figures: the share of the party's drops under them, a line more (lane run 51805486715)
  const o = await open({ ...base, shippedFonts: true, mutateEnv: (e) => { base.mutateEnv(e); delete e.party; hatFound('iron_helm')(e); if (wand) { e.equipment = { weapon: wand, helmet: 'iron_helm' }; e.pieces.pieces[0].traits = []; } e.inventory = { bronze_helm: 1, rat_tail: 38 }; } });
  const rare = HS + '.rp-shelf [data-hs-act="rare-show"]', at = (it) => HS + '.rp-loot [data-it="' + it + '"]';
  /* what the report is on: the sheet's name, the squares ringed, whether the heroes compare it, the line under Loot Kept */
  const see = async () => { await o.page.waitForTimeout(350); return o.page.evaluate((w) => {
    const on = (q) => { const e = document.querySelector(w + q); return !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility === 'visible'; }, words = (q) => (on(q) ? document.querySelector(w + q).textContent.trim() : '');
    return { sheet: words('.rr-name > b'), ringed: [...document.querySelectorAll(w + '.rp-shelf .is-sel')].map((b) => b.getAttribute('aria-label')).join(), weighed: [...document.querySelectorAll(w + '.rr-verdict')].filter((e) => e.getClientRects().length).length, line: words('.rp-act b'),
      full: [...document.querySelectorAll(w + '.rr-facts dl')].map((d) => [...d.querySelectorAll('dt')].map((x) => x.textContent)).filter((l) => l.length > 3 && l.includes('Item Level')).map((l) => l.join(', '))[0] || '', at: Math.round(document.querySelector(w + '.rp-loot').getBoundingClientRect().top),
      tall: ['.hs-win-body', '.rr-left', '.rp-loot', '.rp-act', '.rr-paper', '.rr-name', '.rr-cols'].map((q) => { const e = document.querySelector(w + q); return q + ' ' + (e ? Math.round(e.getBoundingClientRect().height) : 0); }).join(', ') };
  }, HS); };
  /* (4 px: with Other Gear or Materials opened by the player the list is the window's tallest part, and the window is centred) */
  let stood = null, tall = '';
  const want = async (what, v) => { const got = await see(), when = (wand ? 'a caster, ' : '') + what; if (stood === null) stood = got.at; if (Math.abs(got.at - stood) > 4) fails.push('EI-23 ' + when + ' the squares moved ' + (got.at - stood) + ' px (' + tall + ' then ' + got.tall + ')'); tall = got.tall;
    if (got.full) fails.push('EI-23 ' + when + ' a low window lists four changes, the Item Level among them: ' + got.full);
    for (const [k, x] of Object.entries(v)) if (typeof x === 'function' ? !x(got[k]) : got[k] !== x) { fails.push('EI-23 ' + when + ' the report shows ' + JSON.stringify(got)); return; } };
  if (!o.up || !(await openReport(o)) || !(await wait(o.page, (q) => { const b = document.querySelector(q); return !!b && b.getClientRects().length > 0; }, rare, 8000))) fails.push('EI-23 CONTROL: the report has no Rare');
  else {
    const RARE_ON = { ...(wand ? { sheet: 'Apprentice Hat', ringed: 'Apprentice Hat' } : { sheet: 'Down the Drain I', ringed: 'Down the Drain I, Apprentice Hat' }), weighed: (n) => n > 0, line: '' }, HELM = { sheet: 'Bronze Helm', ringed: 'Bronze Helm', weighed: 4, line: 'Bronze Helm ×4' };
    if ((await see()).sheet !== RARE_ON.sheet) await o.page.click(rare);
    await want('with the Rare picked', RARE_ON);
    if (wand) { const n = await o.page.$$eval(HS + '.rr-facts dl', (l) => Math.max(...l.map((d) => d.children.length))); if (n !== 4) fails.push('EI-23 CONTROL: a caster reads ' + n + ' changes, want 4'); }
    await pickIt(o.page, 'bronze_helm');
    await want('with a helm pressed after it', HELM);
    await shot(o.page, 'early-pick-gear');
    await pickIt(o.page, 'rat_tail');
    await want('with a rat tail pressed', { sheet: 'Rat Tail', ringed: 'Rat Tail', weighed: 0, line: 'Rat Tail ×152' });
    await shot(o.page, 'early-pick-stack');
    await o.page.click(rare);
    await want('with the Rare pressed again', RARE_ON);
    await o.page.click(rare);
    await want('with the Rare pressed a second time', { sheet: '', ringed: '', weighed: 0, line: '' });
    await o.page.click(rare);
    /* put on: the server says it is worn */
    Object.assign(o.s.env.pieces.pieces[0], { worn: { slot: 0, equip_slot: 'helmet' } });
    o.s.env.equipment = Object.assign({}, o.s.env.equipment, { helmet: 'apprentice_helmet' });
    await pushEnvelope(o.page, o.s);
    if (!(await wait(o.page, (q) => { const b = document.querySelector(q); return !!b && !b.getClientRects().length; }, HS + '.rr-wear', 5000))) fails.push('EI-23 CONTROL: the Rare put on still offers Equip');
    await want('with the Rare equipped, off the row (EI-27)', { sheet: '', weighed: 0 });
    await pickIt(o.page, 'bronze_helm');
    await want('with a helm pressed after the Rare was equipped', HELM);
    await pickIt(o.page, 'bronze_helm');
    await want('with the helm pressed a second time', { sheet: '', ringed: '', weighed: 0, line: '' });
  }
  if (o.errors.length) fails.push('EI-23 console errors: ' + o.errors.slice(0, 2).join(' | '));
  await o.ctx.close();
}

/* EI-21 A HERO THAT CANNOT SHOOT (review 2026-12-23 A12: "Liss: none loaded. Cannot attack. Press an empty bar slot, open the Ammo tab and pick ammo from the
   store", with See the hunt inside that very hunt): two heroes out, each with a bow and nothing to shoot */
async function noAmmoRule({ fails, open, shot }) {
  const env = clone([TWO[0], TWO[0]]), liss = env[1], LINE = '.hw-alert[data-kind="low"]';
  env[0].name = 'Aldric'; liss.name = 'Liss';
  for (const e of env) {
    delete e.party;
    Object.assign(e, { party_invites: [], equipment: { weapon: 'practice_bow' }, hunt_settings: Object.assign({}, e.hunt_settings, { role: 'ranger', discipline: 'ranged',
      slots: e.hunt_settings.slots.map((x) => (x && !x.empty && x.action.type === 'attack_with_item' ? { empty: true } : x)) }) });
  }
  liss.hunt.session_id = FELL;
  const o = await open({ ...VIEW, shippedFonts: true, before: twoHeroes(env) }), says = (n) => wait(o.page, ([q, k]) => document.querySelectorAll(q).length === k, [LINE, n], 8000);
  if (!o.up || !(await says(2))) fails.push('EI-21 nothing says Liss and Aldric cannot attack: ' + (await text(o.page, '.hw-alerts')));
  else {
    /* the server says Aldric has arrows: his line goes, hers stands */
    env[0].equipment = { weapon: 'practice_bow', ammo: 'bronze_arrows' };
    await o.page.evaluate(([uid, e]) => window.__hub.send('hr:' + uid + ':0', { t: 'state', frame: e.version, env: e }), [UID, Object.assign(withServerLevel(clone(env[0])), { version: 900 })]);
    if (!(await says(1))) fails.push('EI-21 a hero with arrows is still told: ' + (await text(o.page, '.hw-alerts')));
    await shot(o.page, 'early-no-ammo');
    const line = await text(o.page, LINE);
    if (line !== 'Liss cannot attack without ammunition. Select Ammo') fails.push('EI-21 the line reads ' + JSON.stringify(line));
    await o.page.click(LINE + ' [data-hs-act="alert-do"]');
    const CA = '[data-hs-win="configure-action"] ', there = await wait(o.page, (w) => { const l = document.querySelector(w + '[role="tab"][aria-selected="true"]'); return !!l && l.getClientRects().length > 0; }, CA, 8000);
    await o.page.waitForTimeout(300);
    await shot(o.page, 'early-select-ammo');
    const at = await o.page.evaluate((w) => ({ hero: (document.querySelector('.hi-name') || {}).textContent, tab: (document.querySelector(w + '[role="tab"][aria-selected="true"]') || {}).textContent }), CA);
    if (!there || at.hero !== 'Liss' || !/^Ammunition$/.test(at.tab || '')) fails.push('EI-21 Select Ammo opens ' + JSON.stringify(at) + ' ' + (await text(o.page, CA)).slice(0, 160));
  }
  if (o.errors.length) fails.push('EI-21 console errors: ' + o.errors.slice(0, 2).join(' | '));
  await o.ctx.close();
}

/* EI-10 A CACHE FROM THE REPORT, WHOEVER HOLDS IT (review 2026-12-23 H84): four heroes home with one each; the hunt found one of them */
async function heldRule({ fails, open, shot }) {
  const base = homeReport(false, 15120000), W = '[data-hs-win="cache"] ', paid = new Set(), kept = new Set();
  base.residue.huntSummaries[0].loot = [[C, 1], ['rat_tail', 38]];
  const o = await open({ ...base, mutateEnv: (e) => { base.mutateEnv(e); e.gold = e.state.gold = 90000; e.gold_v = 999; e.inventory = Object.assign({}, e.inventory, { [C]: 1 }); } });
  const after = () => { const e = o.s.next(); e.inventory = Object.assign({}, e.inventory); delete e.inventory[C]; return e; }, owed = { ...QUOTE, caches: {}, offer: OFFER }, done = { ...QUOTE, caches: {} };
  o.s.answer = { hr_cache_quote: (b) => (kept.has(b.p_slot) ? done : paid.has(b.p_slot) ? owed : QUOTE), hr_cache_open: (b) => { paid.add(b.p_slot); return Object.assign(after(), { cache: owed }); }, hr_cache_pick: (b) => { kept.add(b.p_slot); return Object.assign(after(), { cache: done, took: OFFER.offers[1] }); } };   // (paid and not chosen yet, the server still names the rewards owed)
  const kick = async () => (await text(o.page, W + '.cb-kick')) + ' | ' + (await text(o.page, W + '.cb-figs')), shows = (sel, n) => wait(o.page, ([w, q, k]) => [...document.querySelectorAll(w + q)].filter((e) => e.getClientRects().length).length === k, [W, sel, n], 6000);
  if (!o.up || !(await openReport(o)) || !(await dressed(o.page))) fails.push('EI-10 the report did not open');
  else {
    await o.page.click(HS + '.rp-loot [data-it="' + C + '"]');
    await o.page.click(HS + '.rp-open');
    await wait(o.page, (w) => /2,060/.test((document.querySelector(w + '[data-hs-act="cb-open"]') || {}).textContent || ''), W, 6000);
    if (!/Glade · Tyler \| Cost to Open 2,060 gp .*Caches Left 4/.test(await kick())) fails.push('EI-10 the window does not say whose cache it is and how many wait: ' + (await kick()));
    /* EVERY HERO'S CACHES, ONE PRESS TO OPEN THEM ALL, ONE PRESS A REWARD (andyklappa 2026-12-25): each hero had to be found and shown, and a cache took six presses */
    if (!(await shows('.cb-party [data-hs-act="cb-go"]', 4))) fails.push('EI-10 not every hero\'s cache is in the window: ' + (await text(o.page, W)).slice(0, 300));
    if (!(await wait(o.page, (w) => { const b = document.querySelector(w + '[data-hs-act="cb-all"]'); return !!b && !b.hidden && !b.disabled && /8,240/.test(b.textContent); }, W, 6000))) fails.push('EI-10 Open All does not say what all four cost: ' + (await text(o.page, W + '.cb-foot')));
    else {
      const press = (detail) => o.page.evaluate(([w, d]) => document.querySelectorAll(w + '.cb-offer')[1]?.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: d })), [W, detail]);
      /* in one step, so no redraw falls between the old key and the press */
      const pressGone = () => o.page.evaluate((w) => { const b = document.querySelectorAll(w + '.cb-offer')[1], was = b.getAttribute('data-offer'); b.setAttribute('data-offer', '0:gone'); b.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 })); b.setAttribute('data-offer', was); }, W);
      await o.page.click(W + '[data-hs-act="cb-all"]');
      for (let n = 1; n <= 4; n++) {
        if (!(await shows('.cb-offer', 3)) || !(await wait(o.page, (w) => { const b = document.querySelector(w + '.cb-offer'); return !!b && !b.disabled; }, W, 6000))) { fails.push('EI-10 cache ' + n + ' does not open by itself after the last choice: ' + (await text(o.page, W)).slice(0, 300)); break; }
        const paid = sent(o.s, 'hr_cache_open').length;
        if (paid !== n) fails.push('EI-10 ' + paid + ' caches are paid for as the rewards of ' + n + ' show: each is paid as it opens');
        if (n === 2) await shot(o.page, 'early-next-cache');
        if (n > 1) {
          /* a slow second click lands on rewards that came up a moment ago; and a press on a row of rewards no longer held asks for nothing */
          if (n === 3 && !(await wait(o.page, () => window.__soon === true, null, 6000))) fails.push('EI-10 CONTROL the press as the rewards appear was never made');
          await o.page.waitForTimeout(LOOK);
          if (n === 4) { await pressGone(); await o.page.waitForTimeout(300); }
          if (sent(o.s, 'hr_cache_pick').length !== n - 1) fails.push('EI-10 ' + (n === 4 ? 'a press on rewards no longer held' : 'a press as the rewards appear') + ' keeps one');
          else {
            /* the page itself presses in the frame the next rewards come up: by the time a slow machine's test sees them, a player could have read them (52702757637) */
            if (n === 2) await o.page.evaluate((w) => { const was = document.querySelectorAll(w + '.cb-offer')[1]; let away = false; const look = () => { const b = document.querySelectorAll(w + '.cb-offer')[1]; if (!b || b.disabled || b !== was) away = true; if (!away || !b || b.disabled) return requestAnimationFrame(look); b.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 })); window.__soon = true; }; requestAnimationFrame(look); }, W);
            await o.page.click(W + '.cb-offer >> nth=1');
          }
        }
        else {   // a double-click chooses once: its second half would fall on the next cache's rewards
          const at = await o.page.locator(W + '.cb-offer').nth(1).boundingBox(), x = at.x + at.width / 2, y = at.y + at.height / 2;
          await o.page.waitForTimeout(LOOK);
          await o.page.mouse.click(x, y);
          await until(() => sent(o.s, 'hr_cache_open').length === 2);
          await wait(o.page, (w) => { const b = document.querySelector(w + '.cb-offer'); return !!b && !b.disabled; }, W, 6000);
          await o.page.waitForTimeout(LOOK);
          await press(2);
          await o.page.waitForTimeout(300);
        }
        await until(() => sent(o.s, 'hr_cache_pick').length === n);
        if (sent(o.s, 'hr_cache_pick').length !== n) fails.push('EI-10 choice ' + n + ' sent ' + sent(o.s, 'hr_cache_pick').length + ' picks');
      }
      const who = sent(o.s, 'hr_cache_open').map((c) => c.body.p_slot).join();
      if (who !== '0,1,2,3') fails.push('EI-10 the caches opened are heroes ' + who + ', want 0,1,2,3');
      if (!(await wait(o.page, (w) => { const e = document.querySelector(w + '.cb'); return !!e && e.dataset.step === 'done'; }, W, 6000)) || !/Caches Opened 4/.test(await kick())) fails.push('EI-10 the last choice does not end on what was kept: ' + (await text(o.page, W)).slice(0, 300));
    }
    await o.page.click(W + '[data-hs-close]');
    const line = async () => (await text(o.page, HS + '.rp-act')) + (await drawn(o.page, HS + '.rp-open') ? ' OPEN' : '');
    await wait(o.page, (w) => /No longer/.test(document.querySelector(w + '.rp-act').innerText), HS, 4000);
    if (!/No longer in the inventory/.test(await line()) || /OPEN/.test(await line()) || (await drawn(o.page, HS + '.hw-cache'))) fails.push('EI-10 the report still offers the cache it found: ' + (await line()));
  }
  if (o.errors.length) fails.push('EI-10 console errors: ' + o.errors.slice(0, 2).join(' | '));
  await o.ctx.close();
}

/* EI-29 QUICK OPEN (Tyler 2026-12-26: 14 of 15 accounts held 8 to 230 caches): 30 caches on each of four heroes, a day that allows 80 more. The question says how many
   and what they cost, nothing is paid before the second press; the server's stop puts its rewards up, the choice starts it again; past the day the rest stay sealed */
/* `w`: { w.bag, w.day, w.gold, offer, w.stopAt, w.room }, what the stub server holds and when its next pile stops */
async function pileWorld(open, view, w) {
  const DAY = 200, COIN = FEE * 1.5;   // (a cache holds half again its fee in gold, as on live)
  let purseAt = 1000;
  const PRIZE = { ...OFFER, offers: [w.piece ? { kind: 'gear', item: w.piece, qty: 1 } : OFFER.offers[0], { kind: 'coin', qty: COIN }, { kind: 'parts', item: 'sluice_crust', qty: 4 }] };
  const quote = (slot) => ({ ok: true, caches: w.bag[slot] > 0 ? { [C]: { fee: FEE, coin: COIN } } : {}, offer: w.offer && w.offer.slot === slot ? w.offer.o : null, day: { done: w.day, max: DAY }, press: 25 });
  const o = await open({ ...view, shippedFonts: true, names: ['Bram', 'Mira', 'Wren', 'Cass'], mutateEnv: (e) => {
    inTown(e); e.party = homeParty(false); e.hero_slots = [0, 1, 2, 3]; e.account = Object.assign({}, e.account, { max_concurrent: 4 });
  }, each: (e, slot = 0) => {
    e.gold = w.gold; e.gold_v = ++purseAt; e.state = Object.assign({}, e.state, { gold: w.gold, gold_v: e.gold_v });
    e.inventory = Object.assign({}, e.inventory, { [C]: w.bag[slot] }); if (!w.bag[slot]) delete e.inventory[C];
    if (w.gear && slot === 0) e.inventory[w.gear] = 1;
  } });
  o.s.answer = {
    hr_cache_quote: (b) => quote(b.p_slot),
    hr_cache_open_best: (b) => {
      let n = Math.min(25, w.bag[b.p_slot], DAY - w.day, b.p_most, Math.floor(w.gold / FEE)), stop = null;
      if (n < 1) return { ok: false, error: 'cache_day_cap', quote: quote(b.p_slot) };
      if (w.stopAt && n >= w.stopAt) { n = w.stopAt; stop = w.room ? 'room' : 'upgrade'; w.stopAt = 0; w.offer = { slot: b.p_slot, o: PRIZE }; } else if (w.stopAt) w.stopAt -= n;
      w.bag[b.p_slot] -= n; w.day += n; w.gold += n * (COIN - FEE);
      return Object.assign(o.s.next(b.p_slot), { cache: quote(b.p_slot), opened: { item: C, n, fee: n * FEE, items: { sluice_crust: 3 }, coin: COIN * n, left: w.bag[b.p_slot], stop } });
    },
    hr_cache_pick: (b) => { if (!w.offer || w.offer.o.id !== b.p_offer) return { ok: false, error: 'no_offer', quote: quote(b.p_slot) }; const got = w.offer.o.offers[b.p_n]; w.offer = null; if (got.kind === 'gear') w.gear = got.item; return Object.assign(o.s.next(b.p_slot), { cache: quote(b.p_slot), took: got }); },
    hr_cache_open: (b) => { if (w.offer && w.offer.slot === b.p_slot) return { ok: false, error: 'offer_open', quote: quote(b.p_slot) }; w.bag[b.p_slot]--; w.day++; w.gold -= FEE; w.offer = { slot: b.p_slot, o: { ...PRIZE, id: OID.slice(0, -3) + String(100 + w.day) } }; return Object.assign(o.s.next(b.p_slot), { cache: quote(b.p_slot) }); },
  };
  await pushEnvelope(o.page, o.s);
  return o;
}
/* EI-37 AN OPEN ALL TURNED INTO A QUICK OPEN (a player on live, 2026-12-28: 165 caches one by one, 24 minutes, and no way to quicken it but to close the window):
   at a choice Quick Open asks for the rest, this hero's own among them; confirmed it stays lit and pays nothing until the choice, which starts it */
async function turnRule({ fails, open, shot }) {
  const W = '[data-hs-win="cache"] ', w = { bag: [6, 5, 0, 0], day: 0, gold: 1e6, offer: null, stopAt: 0, room: false }, o = await pileWorld(open, { ...VIEW, before: iron }, w);
  const n = (verb) => sent(o.s, verb).length, quick = W + '[data-hs-act="cb-quick"]', all = W + '[data-hs-act="cb-all"]', cell = '.hw-pocket[data-item="' + C + '"]';
  const reads = (sel, re) => wait(o.page, ([q, r]) => { const b = document.querySelector(q); return !!b && !b.hidden && !b.disabled && new RegExp(r, 'i').test(b.textContent); }, [sel, re], 6000);
  if (!o.up || !(await openWin(o.page, 'b', 'inventory')) || !(await wait(o.page, (c) => !!document.querySelector(c), cell, 5000))) fails.push('EI-37 CONTROL: the bag shows no Cache');
  else {
    await o.page.click(cell);
    await o.page.click('.hw-pick .hw-primary');
    if (!(await reads(all, '22,660'))) fails.push('EI-37 CONTROL: no Open All for eleven: ' + (await text(o.page, W + '.cb-foot')));
    await o.page.click(all);
    if (!(await reads(quick, 'Quick Open \\(10\\)'))) fails.push('EI-37 a choice of an Open All does not offer the ten left: ' + (await text(o.page, W)).slice(0, 300));
    else {
      await shot(o.page, 'turn-1-choice');
      const size = o.page.viewportSize();
      for (const [width, height] of [[1366, 641], [1280, 555]]) {
        await o.page.setViewportSize({ width, height }); await o.page.waitForTimeout(400);
        const cut = await o.page.evaluate((q) => { const low = Math.min(document.querySelector(q + '.cb-foot').getBoundingClientRect().top, innerHeight), b = document.querySelector(q + '[data-hs-act="cb-quick"]').getBoundingClientRect(); return [...document.querySelectorAll(q + ':is(.cb-name, .cb-use, .cb-line, .cb-facts > div)')].filter((e) => e.textContent.trim() && e.getBoundingClientRect().bottom > low + 1).map((e) => e.textContent.trim().slice(0, 30)).concat(b.bottom > innerHeight ? ['the press'] : []); }, W);
        await shot(o.page, 'turn-1-choice-' + height);
        if (cut.length) fails.push('EI-37 at ' + width + 'x' + height + ' the press covers ' + JSON.stringify(cut));
      }
      await o.page.setViewportSize(size); await o.page.waitForTimeout(300);
      await o.page.click(quick);
      if (!(await reads(quick, '^Confirm$')) || !/Open 10 caches for 20,600 gp\?/.test(await text(o.page, W + '.cb-msg'))) fails.push('EI-37 it does not ask with the total: ' + (await text(o.page, W + '.cb-foot')));
      await o.page.waitForTimeout(LOOK);
      await o.page.click(quick);
      if (!(await reads(quick, 'Quick Open \\(10\\)')) || !(await o.page.$(quick + '[aria-pressed="true"]')) || n('hr_cache_open_best')) fails.push('EI-37 confirmed, it does not wait lit for the choice: ' + (await text(o.page, W + '.cb-foot')) + ' ' + n('hr_cache_open_best'));
      if (!/^Quick Open starts after this reward is chosen\.$/.test((await text(o.page, W + '.cb-msg')).trim())) fails.push('EI-37 confirmed, nothing says what it waits for: ' + (await text(o.page, W + '.cb-msg')));
      await shot(o.page, 'turn-2-lit');
      if (!/btn-sel/.test(await o.page.$eval(quick, (b) => getComputedStyle(b).borderImageSource))) fails.push('EI-37 lit, it has not the look of a pressed button');
      /* pressed again it is out, and asks once more */
      await o.page.waitForTimeout(LOOK); await o.page.click(quick);
      if (!(await wait(o.page, (q) => !document.querySelector(q + '[aria-pressed]'), quick, 3000))) fails.push('EI-37 a second press does not put it out');
      await o.page.waitForTimeout(LOOK); await o.page.click(quick); await reads(quick, '^Confirm$');
      await o.page.waitForTimeout(LOOK); await o.page.click(quick); await wait(o.page, (q) => !!document.querySelector(q + '[aria-pressed="true"]'), quick, 3000);
      await o.page.click(W + '.cb-offer >> nth=1');
      if (!(await wait(o.page, (q) => { const e = document.querySelector(q + '.cb'); return !!e && e.dataset.step === 'done'; }, W, 8000)) || w.bag.join() !== '0,0,0,0' || n('hr_cache_open') !== 1 || n('hr_cache_pick') !== 1 || n('hr_cache_open_best') !== 2)
        fails.push('EI-37 the choice does not open the rest: ' + w.bag + ' ' + [n('hr_cache_open'), n('hr_cache_pick'), n('hr_cache_open_best')] + ' ' + (await text(o.page, W)).slice(0, 200));
      await shot(o.page, 'turn-3-done');
    }
  }
  if (o.errors.length) fails.push('EI-37 console errors: ' + o.errors.slice(0, 2).join(' | '));
  await o.ctx.close();
}
/* EI-38 THE WAIT BETWEEN TWO CACHES (a tester on live, 2026-12-28: "the loading time in between is too slow"): the next press leaves with the choice, the rewards'
   page stays, and each cache is still paid once and kept once: answered in order, the open there first, and the choice's own answer lost on the way */
async function nextRule({ fails, open, shot }) {
  const W = '[data-hs-win="cache"] ', w = { bag: [6, 0, 0, 0], day: 0, gold: 1e6, offer: null, stopAt: 0, room: false, piece: 'bronze_helm' }, o = await pileWorld(open, { ...VIEW, before: iron }, w);
  const cell = '.hw-pocket[data-item="' + C + '"]', all = W + '[data-hs-act="cb-all"]', net = { late: 0, lose: 0, slow: 0 }, log = [], keyed = new Set(), nap = (ms) => new Promise((go) => setTimeout(go, ms));
  await o.page.route(/\/hr_cache_(open|pick)(\?|$)/, async (route) => {
    const verb = route.request().url().split('?')[0].split('/').pop(), pick = verb === 'hr_cache_pick', lose = pick && net.lose-- > 0, at = Date.now(), body = JSON.parse(route.request().postData() || '{}');
    if (pick) await nap(net.late);
    /* a key the server has decided is answered with what stands now (hr_cache_replayed): the page's own second try */
    const again = keyed.has(body.p_idem), said = again ? Object.assign(o.s.next(body.p_slot), { replayed: true, cache: o.s.answer.hr_cache_quote(body) }) : o.s.answer[verb](body), row = { verb, at, ok: !again && said.ok !== false };
    if (row.ok) keyed.add(body.p_idem);
    log.push(row);
    await nap(400 + (pick ? net.slow : 0));
    row.done = Date.now();
    await (lose ? route.abort() : route.fulfill({ contentType: 'application/json', body: JSON.stringify(said) }));
  });
  const ready = (left) => wait(o.page, ([q, n]) => { const b = document.querySelector(q + '.cb:not([data-turn]) .cb-offer'); return !!b && !b.disabled && document.querySelector(q + '[data-fig="c"] dd').textContent === n; }, [W, left ? String(left) : ''], 15000);
  const done = (verb) => log.filter((x) => x.verb === verb && x.ok).length;
  if (!o.up || !(await openWin(o.page, 'b', 'inventory')) || !(await wait(o.page, (c) => !!document.querySelector(c), cell, 5000))) fails.push('EI-38 CONTROL: the bag shows no Cache');
  else {
    await o.page.click(cell);
    await o.page.click('.hw-pick .hw-primary');
    await wait(o.page, (q) => { const b = document.querySelector(q); return !!b && !b.hidden && !b.disabled; }, all, 5000);
    await o.page.click(all);
    for (const [left, how, say] of [[5, {}, 'in order'], [4, { late: 250 }, 'the next cache\'s press there first'], [3, { lose: 1 }, 'the choice\'s answer lost once'], [2, { slow: 500 }, 'the choice\'s answer last']]) {
      if (!(await ready(left))) { fails.push('EI-38 no rewards to choose from (' + say + '): ' + JSON.stringify(log.slice(-3)) + ' ' + (await text(o.page, W)).slice(0, 200)); break; }
      Object.assign(net, { late: 0, lose: 0, slow: 0 }, how);
      await o.page.waitForTimeout(LOOK);
      await o.page.evaluate((q) => { const el = document.querySelector(q + '.cb'), seen = window.__steps = new Set(); window.__eye = new MutationObserver(() => seen.add(el.dataset.step)); window.__eye.observe(el, { attributes: true, attributeFilter: ['data-step'], childList: true, subtree: true }); }, W);
      const from = log.length;
      /* the first keeps the piece, whose words must not turn from an upgrade into one owned while it leaves */
      const nth = left === 5 ? 0 : 1, use = W + '.cb-offers > li:nth-child(' + (nth + 1) + ') .cb-use', was = await text(o.page, use);
      if (nth === 0) await o.page.evaluate(([q, u, h]) => { window.__said = []; const el = document.querySelector(q + '.cb'), eye = new MutationObserver(() => { const li = document.querySelector(u); if (el.hasAttribute('data-turn') && li && li.textContent !== h) window.__said.push(li.textContent); }); eye.observe(el, { attributes: true, childList: true, subtree: true, characterData: true }); }, [W, use, was]);
      await o.page.click(W + '.cb-offer >> nth=' + nth);
      if (left === 5) { await o.page.waitForTimeout(330); await shot(o.page, 'next-1-between'); }
      if (!(await ready(left - 1))) { fails.push('EI-38 the next cache does not come (' + say + '): ' + JSON.stringify(log.slice(from)) + ' ' + (await text(o.page, W)).slice(0, 200)); break; }
      const seen = await o.page.evaluate(() => { window.__eye.disconnect(); return [...window.__steps].join(); }), [a, b] = ['hr_cache_pick', 'hr_cache_open'].map((v) => log.slice(from).find((x) => x.verb === v));
      if (nth === 0) { const said = await o.page.evaluate(() => window.__said); if (said.length) fails.push('EI-38 the reward chosen changes its words as it leaves: ' + JSON.stringify([was, said[0]])); }
      if (seen !== 'open') fails.push('EI-38 another screen stands between two caches (' + say + '): ' + seen);
      if (!a || !b || b.at >= a.done) fails.push('EI-38 the next cache waits for the choice\'s answer (' + say + ')');
      if (done('hr_cache_pick') !== 6 - left || done('hr_cache_open') !== 7 - left || w.bag[0] !== left - 1) fails.push('EI-38 ' + (6 - left) + ' choices (' + say + ') kept ' + done('hr_cache_pick') + ', paid ' + done('hr_cache_open') + ', left ' + w.bag[0]);
    }
    await shot(o.page, 'next-2-landed');
    /* the window's own count of what was kept is whole too, once the last is chosen */
    Object.assign(net, { slow: 0 });
    for (const left of [1, 0]) { if (!(await ready(left))) break; await o.page.waitForTimeout(LOOK); await o.page.click(W + '.cb-offer >> nth=1'); }
    const end = await wait(o.page, (q) => { const el = document.querySelector(q + '.cb'); return el.dataset.step === 'done' && /received/.test(el.textContent); }, W, 5000), tail = await text(o.page, W);
    if (!end || !tail.includes('+' + (5 * FEE * 1.5).toLocaleString('en-US') + ' gp') || !/Opened\s*6/i.test(tail)) fails.push('EI-38 the end does not say six opened and their gold: ' + tail.slice(0, 200) );
  }
  const loud = o.errors.filter((e) => !/ERR_FAILED/.test(e));   // (the answer lost on purpose)
  if (loud.length) fails.push('EI-38 console errors: ' + loud.slice(0, 2).join(' | '));
  await o.ctx.close();
}
async function pileRule({ fails, open, shot }) {
  const W = '[data-hs-win="cache"] ', w = { bag: [30, 30, 30, 30], day: 120, gold: 1e6, offer: null, stopAt: 32, room: false }, o = await pileWorld(open, { ...VIEW, before: iron }, w);
  const asked = () => sent(o.s, 'hr_cache_open_best').map((c) => c.body), quick = W + '[data-hs-act="cb-quick"]', msg = () => text(o.page, W + '.cb-msg');
  const reads = (sel, re) => wait(o.page, ([q, r]) => { const b = document.querySelector(q); return !!b && !b.hidden && !b.disabled && new RegExp(r, 'i').test(b.textContent); }, [sel, re], 8000);
  const cell = '.hw-pocket[data-item="' + C + '"]';
  if (!o.up || !(await openWin(o.page, 'b', 'inventory')) || !(await wait(o.page, (c) => !!document.querySelector(c), cell, 5000))) fails.push('EI-29 CONTROL: the bag shows no Cache');
  else {
    await o.page.click(cell);
    await o.page.click('.hw-pick .hw-primary');
    if (!(await reads(quick, 'Quick Open \\(80\\)'))) fails.push('EI-29 Quick Open does not stop its count at the day\'s 80: ' + (await text(o.page, W + '.cb-foot')));
    else {
      if (!(await reads(W + '[data-hs-act="cb-all"]', '164,800'))) fails.push('EI-29 Open All counts past the day: ' + (await text(o.page, W + '.cb-foot')));
      await shot(o.page, 'quick-1-sealed');
      /* the low laptops (the second party audit, 2026-12-27): the presses stood under the window's lower edge */
      const size = o.page.viewportSize();
      for (const [width, height] of [[1366, 641], [1280, 593]]) {
        await o.page.setViewportSize({ width, height }); await o.page.waitForTimeout(400);
        const off = await o.page.evaluate((q) => { const v = document.querySelector('[data-hs-win="cache"]').getBoundingClientRect(), all = [...document.querySelectorAll(q + '.cb-foot button')].filter((b) => b.getClientRects().length); return all.length ? all.filter((b) => { const r = b.getBoundingClientRect(); return r.bottom > Math.min(v.bottom, innerHeight) || !b.contains(document.elementFromPoint(r.left + r.width / 2, r.bottom - 3)); }).map((b) => b.textContent) : ['none']; }, W);
        await shot(o.page, 'quick-1-sealed-' + width);
        if (off.length) fails.push('EI-29 the Cache at ' + width + 'x' + height + ' hides ' + off.join(', '));
      }
      await o.page.setViewportSize(size); await o.page.waitForTimeout(300);
      /* a double-click only asks */
      await o.page.dblclick(quick);
      if (!(await reads(quick, '^Confirm$')) || !/80 caches for 164,800 gp\?.*Shop Value.*Rares and upgrades/.test(await msg()) || asked().length) fails.push('EI-29 the first press says ' + JSON.stringify([await msg(), asked().length]));
      await shot(o.page, 'quick-2-ask');
      await o.page.click(quick);
      if (!(await wait(o.page, (w) => document.querySelectorAll(w + '.cb-offer').length === 3, W, 8000))) fails.push('EI-29 the upgrade does not stop it: ' + (await text(o.page, W)).slice(0, 300));
      else {
        if (asked().map((b) => b.p_slot + ':' + b.p_fee).join() !== '0:2060,0:2060,1:2060') fails.push('EI-29 the pile asked ' + JSON.stringify(asked()));
        await shot(o.page, 'quick-3-stopped');
        /* 127: on a short laptop the choice shows every line of all three rewards, none under the window's edge or its foot */
        for (const [width, height] of [[1366, 768], [1366, 641], [1280, 555]]) {
          await o.page.setViewportSize({ width, height }); await o.page.waitForTimeout(400);
          const cut = await o.page.evaluate((q) => {
            const body = document.querySelector(q + '.hs-win-body'), low = Math.min(body.getBoundingClientRect().bottom, document.querySelector(q + '.cb-foot').getBoundingClientRect().top, innerHeight);
            return { rows: document.querySelectorAll(q + '.cb-facts > div').length, cut: [...document.querySelectorAll(q + ':is(.cb-name, .cb-use, .cb-line, .cb-facts > div)')].filter((e) => e.textContent.trim() && e.getBoundingClientRect().bottom > low + 1).map((e) => e.textContent.trim().slice(0, 30)) };
          }, W);
          await shot(o.page, 'quick-3-stopped-' + height);
          if (!cut.rows || cut.cut.length) fails.push('EI-29 a reward\'s lines at ' + width + 'x' + height + ' are cut: ' + JSON.stringify(cut));
        }
        await o.page.setViewportSize(size); await o.page.waitForTimeout(300);
        await o.page.waitForTimeout(LOOK);
        await o.page.click(W + '.cb-offer >> nth=0');
        if (!(await wait(o.page, (w) => /Opened 80 caches for 164,800 gp\. Daily cache limit reached/.test((document.querySelector(w + '.cb-msg') || {}).textContent || ''), W, 10000))) fails.push('EI-29 the choice does not carry it on to the day\'s end: ' + (await text(o.page, W)).slice(0, 400));
        if (sent(o.s, 'hr_cache_pick').length !== 1 || sent(o.s, 'hr_cache_open').length || w.bag.join() !== '0,0,10,30') fails.push('EI-29 it left ' + w.bag + ' after ' + sent(o.s, 'hr_cache_pick').length + ' choices');
        if (await drawn(o.page, quick) || await drawn(o.page, W + '[data-hs-act="cb-all"]')) fails.push('EI-29 a pile is still offered past the day');
        await shot(o.page, 'quick-4-day');
        /* a new day, a purse for ten of the forty, and no room for the fourth one's reward */
        Object.assign(w, { day: 0, gold: FEE * 10 + 500, stopAt: 4, room: true });
        await o.page.click(W + '[data-hs-close]');
        await pushEnvelope(o.page, o.s);
        w.bag[0] = 5;
        const before = asked().length;
        await pushEnvelope(o.page, o.s);
        if (!(await openWin(o.page, 'b', 'inventory')) || !(await wait(o.page, (c) => !!document.querySelector(c), cell, 5000))) fails.push('EI-29 CONTROL: the bag did not open again');
        await o.page.click(cell);
        await o.page.click('.hw-pick .hw-primary');
        /* Bram's five count once the server has priced them; pressed before that, the ten are all Wren's (a busy machine, 2026-12-29) */
        if (!(await wait(o.page, (q) => /92,700/.test((document.querySelector(q) || {}).textContent || ''), W + '[data-hs-act="cb-all"]', 8000))) fails.push('EI-29 CONTROL: Bram\'s five are never priced');
        if (!(await reads(quick, 'Quick Open \\(10\\)'))) fails.push('EI-29 with gold for ten it counts ' + (await text(o.page, W + '.cb-foot')));
        else {
          await o.page.click(quick);
          await reads(quick, '^Confirm$');
          await o.page.click(quick);
          if (!(await wait(o.page, (w) => document.querySelectorAll(w + '.cb-offer').length === 3, W, 8000)) || asked().length !== before + 1 || !/Bag and Storage full\. Sell an item first\./.test(await msg())) fails.push('EI-29 with no room for a reward it says ' + JSON.stringify([asked().length - before, await msg()]));
          await shot(o.page, 'quick-5-room');
          /* the gold kept on the way would pay for more: it still ends at the ten confirmed */
          await o.page.waitForTimeout(LOOK);
          await o.page.click(W + '.cb-offer >> nth=1');
          if (!(await wait(o.page, (q) => /Opened 10 caches for 20,600 gp/.test((document.querySelector(q + '.cb-msg') || {}).textContent || ''), W, 8000)) || w.bag.join() !== '0,0,5,30') fails.push('EI-29 ten were confirmed and it left ' + w.bag + ', saying ' + (await msg()));
          /* what a press did stands whole over the presses: "Equipped on Tobin" was squeezed to a word a row beside four of them (2026-12-28) */
          const tall = await o.page.evaluate((q) => {
            const e = document.querySelector(q + '.cb-msg'), on = ['cb-sell', 'cb-open', 'cb-quick', 'cb-all'].map((a) => document.querySelector(q + '[data-hs-act="' + a + '"]')), was = [e, ...on].map((x) => [x, x.hidden, x.textContent]);
            e.textContent = 'Equipped on Brannoc';
            ['Sell for 590 gp', 'Open for 1,464 gp', 'Quick Open (10)', 'Open All for 990 gp'].forEach((w, n) => { on[n].hidden = false; on[n].textContent = w; });
            const rows = Math.round(e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight));
            for (const [x, h, w] of was) { x.hidden = h; x.textContent = w; }
            return { rows };
          }, W);
          if (tall.rows !== 1) fails.push('EI-29 the line beside the presses reads ' + JSON.stringify(tall));
        }
      }
    }
  }
  if (o.errors.length) fails.push('EI-29 console errors: ' + o.errors.slice(0, 2).join(' | '));
  await o.ctx.close();
}
/* ...and in the bag of today's look, which is what a phone shows: the panel under the stack opens that stack */
async function pilePhoneRule({ fails, open, shot }) {
  const w = { bag: [30, 0, 0, 0], day: 0, gold: 1e6, offer: null, stopAt: 6, room: false }, o = await pileWorld(open, { viewport: { width: 844, height: 390 }, touch: true }, w), P = '.hw-cache ', quick = P + '[data-hs-act="cache-quick"]';
  const asked = () => sent(o.s, 'hr_cache_open_best').map((c) => c.body), why = () => text(o.page, P + '.hw-cache-why'), cell = '.hw-pocket[data-item="' + C + '"]';
  const reads = (sel, re) => wait(o.page, ([q, r]) => { const b = document.querySelector(q); return !!b && b.getClientRects().length > 0 && !b.disabled && new RegExp(r, 'i').test(b.textContent); }, [sel, re], 8000);
  if (!o.up || !(await openWin(o.page, 'b', 'inventory')) || !(await wait(o.page, (c) => !!document.querySelector(c), cell, 5000))) fails.push('EI-29 CONTROL: a phone\'s bag shows no Cache');
  else {
    await o.page.click(cell);
    await o.page.click('.hw-pick .hw-primary');
    if (!(await reads(quick, 'Quick Open \\(30\\)'))) fails.push('EI-29 a phone\'s bag has no Quick Open: ' + (await text(o.page, P)));
    else {
      await shot(o.page, 'phone-1-sealed');
      await o.page.click(quick);
      if (!(await reads(quick, '^Confirm$')) || !/30 caches for 61,800 gp\?.*other 2 are lost/.test(await why()) || asked().length) fails.push('EI-29 a phone\'s first press says ' + JSON.stringify([await why(), asked().length]));
      const seen = () => wait(o.page, (q) => { const b = document.querySelector(q).getBoundingClientRect(); return b.height > 0 && b.bottom <= innerHeight; }, quick, 2000);
      if (!(await seen())) fails.push('EI-29 the question pushes Confirm off a phone\'s screen');
      await shot(o.page, 'phone-2-ask');
      await o.page.click(quick);
      if (!(await wait(o.page, (q) => document.querySelectorAll(q + '.hw-cache-offer li').length === 3, P, 8000))) fails.push('EI-29 a phone\'s pile does not stop: ' + (await text(o.page, P)));
      else {
        await wait(o.page, (q) => { const b = document.querySelector(q + '[data-hs-act="cache-keep"]'); return !!b && !b.disabled; }, P, 6000);
        await shot(o.page, 'phone-3-stopped');
        await o.page.click(P + '[data-hs-act="cache-keep"] >> nth=0');
        if (!(await reads(P + '.hw-cache-why', 'Opened 30 caches for 61,800 gp\\. Rewards Kept: 92,700 gp, 6 Sluice Crusts, Fine Adept Sash\\.')) || w.bag[0]) fails.push('EI-29 a phone\'s pile ends on ' + JSON.stringify([await why(), w.bag[0], asked().length]));
        await shot(o.page, 'phone-4-done');
      }
    }
  }
  if (o.errors.length) fails.push('EI-29 console errors: ' + o.errors.slice(0, 2).join(' | '));
  await o.ctx.close();
}

/* EI-36 OPEN ALL GOES ON WHEN THE SERVER SAYS WAIT (a player on live, 2026-12-28: "Too many changes at once" ended it, and the choice after it fell back to the first
   screen): a choice and an open each refused once go again by themselves, unsaid; a choice refused for no room leaves its rewards up, and the next press carries on */
async function waitRule({ fails, open, shot }) {
  const base = homeReport(false, 15120000), W = '[data-hs-win="cache"] ', paid = new Set(), kept = new Set(), no = { pick: ['rate_limited', null, 'bag_and_storage_full'], open: [null, 'rate_limited'] };
  base.residue.huntSummaries[0].loot = [[C, 1], ['rat_tail', 38]];
  const o = await open({ ...base, mutateEnv: (e) => { base.mutateEnv(e); e.gold = e.state.gold = 90000; e.gold_v = 999; e.inventory = Object.assign({}, e.inventory, { [C]: 1 }); } });
  const after = () => { const e = o.s.next(); e.inventory = Object.assign({}, e.inventory); delete e.inventory[C]; return e; }, owed = { ...QUOTE, caches: {}, offer: OFFER }, done = { ...QUOTE, caches: {} };
  o.s.answer = { hr_cache_quote: (b) => (kept.has(b.p_slot) ? done : paid.has(b.p_slot) ? owed : QUOTE),
    hr_cache_open: (b) => { const e = no.open.shift(); if (e) return { ok: false, error: e }; paid.add(b.p_slot); return Object.assign(after(), { cache: owed }); },
    hr_cache_pick: (b) => { const e = no.pick.shift(); if (e) return { ok: false, error: e }; kept.add(b.p_slot); return Object.assign(after(), { cache: done, took: OFFER.offers[1] }); } };
  const ready = () => wait(o.page, (w) => { const b = document.querySelector(w + '.cb-offer'); return !!b && !b.disabled; }, W, 6000), n = (verb) => sent(o.s, verb).length, msg = () => text(o.page, W + '.cb-msg');
  const choose = async () => { await o.page.waitForTimeout(LOOK); await o.page.click(W + '.cb-offer >> nth=1'); }, all = W + '[data-hs-act="cb-all"]';
  if (!o.up || !(await openReport(o)) || !(await dressed(o.page))) fails.push('EI-36 CONTROL: the report did not open');
  else {
    await o.page.click(HS + '.rp-loot [data-it="' + C + '"]');
    await o.page.click(HS + '.rp-open');
    if (!(await wait(o.page, (q) => { const b = document.querySelector(q); return !!b && !b.hidden && !b.disabled; }, all, 6000))) fails.push('EI-36 CONTROL: no Open All: ' + (await text(o.page, W)).slice(0, 200));
    else {
      await o.page.click(all);
      await ready(); await choose();
      await until(() => n('hr_cache_pick') === 1);
      await o.page.waitForTimeout(400);
      if (/too many/i.test(await msg())) fails.push('EI-36 the wait is said as a refusal: ' + (await msg()));
      const went = await until(() => n('hr_cache_pick') === 2 && n('hr_cache_open') === 3, 12000);
      if (!went || !(await ready())) fails.push('EI-36 Open All stops when the server says wait: ' + n('hr_cache_pick') + ' choices and ' + n('hr_cache_open') + ' opens sent, ' + (await text(o.page, W)).slice(0, 200));
      else {
        await choose();
        if (!(await until(() => n('hr_cache_pick') === 3)) || !(await wait(o.page, (w) => /full/i.test((document.querySelector(w + '.cb-msg') || {}).textContent || ''), W, 4000))) fails.push('EI-36 a choice with no room says ' + JSON.stringify(await msg()));
        await ready(); await choose();
        if (!(await until(() => n('hr_cache_open') === 4))) fails.push('EI-36 the choice after a refused one falls back to the first screen: ' + (await text(o.page, W)).slice(0, 200));
      }
    }
  }
  if (o.errors.length) fails.push('EI-36 console errors: ' + o.errors.slice(0, 2).join(' | '));
  await o.ctx.close();
}

/* EI-11 A SEAL FOUND AFTER THE REPORT'S FIRST LOOK (review 2026-12-23 H89): "Found This Hunt 3" beside no parchment and no Break Seal, until its small square was pressed */
async function sealRule({ fails, open, shot }) {
  const o = await open({ ...VIEW, before: iron, oneHero: true, shippedFonts: true, mutateEnv: (e) => { hatFound(null)(e); e.pieces = Object.assign({}, e.pieces, { auto_open: false, pieces: [] }); } });
  const seal = () => drawn(o.page, HS + '.rr-break');
  if (!o.up || !(await openReport(o)) || (await seal())) fails.push('EI-11 CONTROL: no report, or a Seal before one is found');
  else {
    await o.page.click(HS + '.rp-on');
    await wait(o.page, (w) => !document.querySelector(w), HS, 4000);
    o.s.env.pieces = Object.assign({}, o.s.env.pieces, { pieces: [{ id: HAT, rarity: 'rare', found_by: 0, session: o.s.env.hunt.session_id, at_ms: Date.now(), unopened: true }] });
    await pushEnvelope(o.page, o.s);
    if (!(await openReport(o)) || !(await wait(o.page, (q) => { const b = document.querySelector(q); return !!b && b.getClientRects().length > 0; }, HS + '.rr-break', 5000))) fails.push('EI-11 the report opened again has no Break Seal: ' + (await text(o.page, HS)).slice(0, 260));
    await shot(o.page, 'early-seal-later');
  }
  if (o.errors.length) fails.push('EI-11 console errors: ' + o.errors.slice(0, 2).join(' | '));
  await o.ctx.close();
}

/* EI-22 THE SEALS OF A RUNNING HUNT ON A SMALL LAPTOP: their parchments took the room of what each hero gained */
async function foldRule({ fails, open, shot }) {
  for (const height of [641, 768]) {
    const o = await open({ viewport: { width: 1366, height }, before: iron, oneHero: true, shippedFonts: true, mutateEnv: (e) => { hatFound(null)(e); e.pieces = Object.assign({}, e.pieces, { auto_open: false, pieces: [{ id: HAT, rarity: 'rare', found_by: 0, session: e.hunt.session_id, at_ms: Date.now(), unopened: true }] }); } }), at = ' at 1366x' + height;
    const seal = () => drawn(o.page, HS + '.rr-break');
    if (!o.up || !(await openReport(o)) || !(await wait(o.page, (w) => !!document.querySelector(w + '.rr-kind'), HS, 6000))) fails.push('EI-22 CONTROL: no report with a Seal' + at);
    else {
      await o.page.waitForTimeout(500);
      const led = await seal();
      await shot(o.page, 'early-seals-' + height);
      if (led !== (height > 700)) fails.push('EI-22 the Seal ' + (led ? 'leads' : 'is folded') + at);
      if (height < 700) {
        const r = await o.page.evaluate((w) => {
          const q = (s) => document.querySelector(w + s), s = q('.rp-seals'), b = q('.hs-win-body'), f = q('.rr-facts').getBoundingClientRect();
          return { line: s.offsetHeight, words: s.innerText.trim(), body: b.scrollHeight - b.clientHeight, gains: f.height > 40 && f.bottom <= b.getBoundingClientRect().bottom };
        }, HS);
        if (r.line > 50 || r.body > 1 || !r.gains || !/^Loot/i.test(r.words)) fails.push('EI-22 the folded Seals' + at + ' read ' + JSON.stringify(r));
        await o.page.click(HS + '.rr-kind');
        await o.page.waitForTimeout(400);
        const opened = await seal();
        await o.page.click(HS + '.rr-kind');
        await o.page.waitForTimeout(400);
        if (!opened || (await seal())) fails.push('EI-22 a Seal\'s square ' + (opened ? 'does not fold it back' : 'opens nothing') + at);
      }
    }
    if (o.errors.length) fails.push('EI-22 console errors: ' + o.errors.slice(0, 2).join(' | '));
    await o.ctx.close();
  }
}

/* EI-12 A DEATH ON THE RUNNING REPORT: whose it was, and the Depth Limit the hunt goes on with (the line was written and never once shown) */
async function fellRule({ fails, open, shot }) {
  const env = slainWorld(), W = '[data-hs-win="death"] ';
  env[0].death_log = [Object.assign({}, env[1].death_log[0], { session: env[0].hunt.session_id })];   // the hero on screen fell and went back in
  env[0].hunt.session = Object.assign({}, env[0].hunt.session, { tally: { report: { close: 1 } } });
  const o = await open({ ...VIEW, before: twoHeroes(env) });
  await wait(o.page, (w) => !!document.querySelector(w), W, 3000);
  const x = await o.page.$(W + '[data-hs-close]');
  if (x) await x.click();
  if (!o.up || !(await openReport(o)) || !(await dressed(o.page))) fails.push('EI-12 the report did not open');
  else {
    await o.page.waitForTimeout(400);
    const say = await text(o.page, HS + '.rp-deaths');
    if (!/Aldric/.test(say) || !/Depth Limit 35/.test(say)) fails.push('EI-12 the running report leaves out the death or the Depth Limit: ' + say);
    await shot(o.page, 'early-fell');
  }
  if (o.errors.length) fails.push('EI-12 console errors: ' + o.errors.slice(0, 2).join(' | '));
  await o.ctx.close();
}

/* EI-13 THE REPORT STANDS STILL (hunting review 2026-12-23 H93: a finished hunt's report shook 100 px up and down, six times a second, for ever). Its left
   column asked for the room window-fit.js had just trimmed off it, and a scrollbar that came and went broke its lines anew. */
const olderHunt = (n, over) => Object.assign({ id: '5d1c0f2e-0000-4000-8000-00000000010' + n, hunt: 'mill_cellar', at: ENDED - n * 7200000, reason: 'left', ms: 1260000, kills: 47, xp: 388, gold: 421, lootValue: 422, balance: 807, lvFrom: 20, lvTo: 20, ups: [],
  dealt: 1964, taken: 212, loot: [['rat_tail', 38]], supplies: [], bag: [], deaths: [], seen: true }, over);
const seals = (session) => ['rare', 'rare', 'very_rare'].map((rarity, i) => ({ id: HAT.slice(0, -1) + (i + 1), rarity, unopened: true, found_by: 0, session, at_ms: ENDED + i }));
async function stillRule({ fails, open, shot }) {
  for (const [width, height] of [[1920, 1080], [1911, 936]]) {
    const f = firstHunt({ card: { reason: 'left', lvFrom: 4 }, before: [olderHunt(2), olderHunt(3)] }), at = ' at ' + width + 'x' + height;
    const o = await open({ viewport: { width, height }, bars: true, before: iron, oneHero: true, shippedFonts: true, residue: f.residue, mutateEnv: (e) => { f.mutateEnv(e); delete e.recruits; e.pieces = { pieces: seals(e.hunt.session_id), sell_left: 60, give_left: 5, auto_open: false }; } });
    if (!o.up || !(await openReport(o)) || !(await wait(o.page, (q) => { const b = document.querySelector(q); return !!b && b.getClientRects().length > 0; }, HS + '.rr-break', 6000))) { fails.push('EI-13 no report with its Seals' + at); await o.ctx.close(); continue; }
    await o.page.waitForTimeout(900);
    /* one more row in the column: as tall as it has now, then taller than its row by 24 px and by 60 */
    const seen = await o.page.evaluate(async (w) => {
      const box = document.querySelector(w.trim()), left = box.querySelector('.rr-left'), row = document.createElement('div'), bottom = () => Math.max(...[...left.children].filter((c) => c.offsetHeight).map((c) => c.offsetTop + c.offsetHeight)), out = [];
      row.style.cssText = 'order: 99; flex: none; height: 0; margin: 0 0 6px; overflow: hidden; line-height: 20px;'; row.innerHTML = '<p style="margin: 0">Line</p>'.repeat(60); left.append(row);   // lines of 20 px to its foot: where one would show in part, the column ends over it
      const spare = left.clientHeight - bottom(), wide = left.clientWidth;
      for (const more of [24, 60]) {
        row.style.height = spare + more + 'px';
        window.dispatchEvent(new Event('resize'));   // the shell fits its windows, the column cut to a whole line, before the report's next look
        /* the heights it takes, and every move once it had 700 ms to settle (a grown window finds its place above the bar a frame later) */
        const tall = [], late = [], begun = performance.now(), put = (l, k) => { if (l[l.length - 1] !== k) l.push(k); };
        while (performance.now() < begun + 1900) { await new Promise((k) => requestAnimationFrame(k)); const r = box.getBoundingClientRect(); put(tall, Math.round(r.height)); if (performance.now() > begun + 700) put(late, Math.round(r.top) + '/' + Math.round(r.height)); }
        out.push({ more, tall, late, over: left.scrollHeight - left.clientHeight, trim: left.style.maxHeight, lost: wide - left.clientWidth });
      }
      return out;
    }, HS);
    const cut = (over) => (over > 6 ? over - 6 : over) % 20;   // what stands cut at the foot: a column at its tallest scrolls its last margin (6 px) too, one that grew scrolls nothing
    for (const s of seen) if (s.tall.length > 2 || s.late.length > 1 || s.lost || (!s.trim && cut(s.over) > 3 && cut(s.over) < 17)) fails.push('EI-13 ' + s.more + ' px more in the column' + at + ' and the window is ' + s.tall.slice(0, 6).join(', ') + ' px tall, then ' + s.late.slice(0, 6).join(', ') + (s.lost ? '; its scrollbar takes ' + s.lost + ' px from the lines' : '') + (s.over > 1 ? '; the column scrolls ' + s.over + ' px' : ''));
    if (width === 1920) {
      o.s.answer = { hr_piece_open: () => { o.s.env.pieces = Object.assign({}, o.s.env.pieces, { pieces: o.s.env.pieces.pieces.map((p, i) => ({ id: p.id, base: 'apprentice_helmet', slot: 'helmet', rarity: p.rarity, traits: [{ id: 'down_the_drain', rank: 1 }], signature: null, il: 3 + i, ground: 'mill_cellar', depth: 1, found_by: 0, session: p.session, at_ms: p.at_ms, worn: null, escrow: null, sell: 10, give: null, given: null })) }); return Object.assign({ ok: true }, o.s.next()); } };
      /* EI-13 THE RARES FIRST (owner 2027-01-01, one thing at a time): the next goals and the sale of spare gear stand once they are open */
      const more = () => o.page.evaluate((w) => ['.rb-next', '.rp-ups', '.rp-spare'].filter((q) => { const e = document.querySelector(w + q); return !!e && e.getClientRects().length > 0; }).join(), HS), first = await more();
      const tops = await o.page.evaluate(async (w) => {
        const loot = document.querySelector(w + '.rp-loot'), box = document.querySelector(w.trim()), out = [], end = performance.now() + 4000;
        document.querySelector(w + '.rr-all').click();
        while (performance.now() < end) { await new Promise((k) => requestAnimationFrame(k)); const y = Math.round(loot.getBoundingClientRect().top - box.getBoundingClientRect().top); if (out[out.length - 1] !== y) out.push(y); }
        return out;
      }, HS);
      if (first || !(await more())) fails.push('EI-13 beside the unopened Rares stand ' + (first || 'nothing') + ', and after them ' + ((await more()) || 'nothing'));
      if (sent(o.s, 'hr_piece_open').length !== 1 || !(await o.page.$(HS + '.rp-seals [data-hs-act="rare-show"]'))) fails.push('EI-13 Open All opened nothing: ' + (await text(o.page, HS + '.rp-seals')));
      /* a Very Rare stands in Seals and on the sheet: the old card's framed copy of it ran out under the column's foot (critic 2026-12-23) */
      const twice = await o.page.evaluate((w) => { const l = document.querySelector(w + '.hsum-finds'); return l && l.children.length ? l.getClientRects().length > 0 : null; }, HS);
      if (twice !== false) fails.push('EI-13 ' + (twice === null ? 'CONTROL: no big find on the old card' : 'the opened Very Rare is drawn again under the Highlights'));
      if (tops.length !== 1) fails.push('EI-13 Loot Kept moves as Open All opens the Seals: ' + tops.join(', '));
      await shot(o.page, 'early-still');
    }
    if (o.errors.length) fails.push('EI-13 console errors' + at + ': ' + o.errors.slice(0, 2).join(' | '));
    await o.ctx.close();
  }
}

/* EI-17 ONE SCROLLBAR (hunting review 2026-12-23 H146: at 1911 x 936, held 48 px short above the action bar, the report scrolled 146 px of nothing down its own edge;
   a hero's name on two lines made it 15 px too tall at every size) */
async function oneBarRule({ fails, open, shot }) {
  for (const [width, height] of [[1911, 936], [1366, 768]]) {
    for (const rare of [false, true]) {
      const o = await open({ viewport: { width, height }, bars: true, before: iron, oneHero: true, shippedFonts: true, mutateEnv: (e) => { e.name = 'Theodora Blackwood'; if (rare) hatFound('bronze_helm')(e); } }), at = ' at ' + width + 'x' + height + (rare ? ' with a Rare open' : '');
      if (!o.up || !(await openReport(o)) || !(await wait(o.page, ([q, r]) => { const b = document.querySelector(q + '.rr-heroes b'), k = document.querySelector(q + '.rr-ink'); return !!b && b.getClientRects().length > 0 && (!r || (!!k && k.getClientRects().length > 0)); }, [HS, rare], 8000))) { fails.push('EI-17 no running report' + at); await o.ctx.close(); continue; }
      await o.page.waitForTimeout(700);
      const seen = await o.page.evaluate(async ([q, steps]) => {
        const box = document.querySelector(q.trim()), body = box.querySelector('.hs-win-body'), left = box.querySelector('.rr-left'), name = box.querySelector('.rr-heroes b'), row = document.createElement('div'), px = (k) => parseFloat(box.style.getPropertyValue(k)), out = [];
        row.style.order = 9; row.style.flex = 'none'; left.append(row);
        /* from the room above the action bar to 60 px past it, the column's need 12 px more a step */
        const rest = box.offsetHeight - left.clientHeight, rows = Math.max(0, ...[...left.children].filter((c) => c !== row && c.offsetHeight).map((c) => c.offsetTop + c.offsetHeight));
        for (let more = 0; more <= steps * 12; more += 12) {
          row.style.height = Math.max(0, px('--hs-above') - rest - rows + more) + 'px';
          window.dispatchEvent(new Event('resize'));
          await new Promise((k) => setTimeout(k, 420));
          const over = body.scrollHeight - body.clientHeight;
          if (over > 1) out.push(more + ' px: ' + over + ' in ' + box.offsetHeight);
        }
        /* a piece whose columns stand 30 px past the room: the report takes that room and scrolls the 30, it never cuts the whole row of columns off (played 2026-12-25) */
        const facts = steps === 1 && box.querySelector('.rr-facts'), most = px('--hs-most');
        if (facts) {
          facts.style.setProperty('--rr-n', 2); facts.append(facts.lastElementChild.cloneNode(true));   // two heroes: only a column beside its like is a row the window ends above
          row.remove(); facts.style.minHeight = facts.offsetHeight + most - box.offsetHeight + (body.scrollHeight - body.clientHeight) + 30 + 'px';
          for (let i = 0; i < 3; i++) { window.dispatchEvent(new Event('resize')); await new Promise((k) => setTimeout(k, 420)); }
          if (box.offsetHeight < most - 4) out.push('columns 30 px too tall: ' + box.offsetHeight + ' px of the ' + most + ' it may take');
        }
        return { lines: Math.round(name.offsetHeight / parseFloat(getComputedStyle(name).lineHeight)), above: px('--hs-above'), out };
      }, [HS, rare ? 1 : 5]);
      if (seen.lines !== 2 || !(seen.above > 300)) fails.push('EI-17 CONTROL: the name stands on ' + seen.lines + ' lines, ' + seen.above + ' px above the action bar' + at);
      if (seen.out.length) fails.push('EI-17 the whole report scrolls beside its column' + at + ': ' + seen.out.join(', '));
      if (rare) await shot(o.page, 'early-one-bar-' + width);
      if (o.errors.length) fails.push('EI-17 console errors' + at + ': ' + o.errors.slice(0, 2).join(' | '));
      await o.ctx.close();
    }
  }
}

/* EI-14 THE NEWEST HUNT FIRST (hunting review 2026-12-23 H92): Meadowbrook Thicket read once under Hunt History was the report of the hunt still on, then of the one that ended */
async function newestRule({ fails, open }) {
  const o = await open({ ...VIEW, before: iron, oneHero: true, residue: { huntSummaries: [olderHunt(1, { hunt: 'meadowbrook_thicket' })] } }), title = () => text(o.page, HS + '.hsum-title');
  const shut = async () => { await o.page.keyboard.press('Escape'); return wait(o.page, (w) => !document.querySelector(w), HS, 4000); };
  const readOld = async () => { await o.page.click(HS + '.hsum-more:not([open]) > summary', { timeout: 2000 }).catch(() => {}); await o.page.click(HS + '[data-hs-act="pick"]'); return wait(o.page, (w) => /Meadowbrook Thicket/.test(document.querySelector(w + '.hsum-title').innerText), HS, 4000); };
  if (!o.up || !(await openReport(o)) || /Meadowbrook Thicket/.test(await title()) || !(await readOld())) fails.push('EI-14 CONTROL: no older hunt to show beside the one on now: ' + (await title()));
  else {
    const now = await (async () => { await shut(); await openReport(o); return title(); })();
    if (/Meadowbrook Thicket/.test(now)) fails.push('EI-14 opened again, the report still tells ' + now);
    if (/Meadowbrook Thicket/.test(now) || (await readOld())) {
      /* from a press inside the report (its Open Inventory, drawn on a full bag): by its key the Inventory just closes (tests/shell-core.mjs W45) */
      await o.page.evaluate((w) => { const b = document.createElement('button'); b.setAttribute('data-hs-act', 'bag'); document.querySelector(w + '.hsum-foot').append(b); b.click(); b.remove(); }, HS);
      if (!(await wait(o.page, (w) => !document.querySelector(w) && !!document.querySelector('[data-hs-win="inventory"]'), HS, 4000))) fails.push('EI-14 CONTROL: the Inventory did not take the report\'s place');
      await o.page.keyboard.press('Escape');
      if (!(await wait(o.page, (w) => !!document.querySelector(w + '.hsum-title'), HS, 4000)) || !/Meadowbrook Thicket/.test(await title())) fails.push('EI-14 back from the Inventory, the older hunt being read is gone: ' + (await title()));
    }
    await shut();
    const e = o.s.env, name = e.hunt.hunt_id;
    e.hunt = Object.assign({}, e.hunt, { ended: true, session: Object.assign({}, e.hunt.session, { end_reason: 'left', ended_at: e.now, phase: 'ended' }) });
    e.state = Object.assign({}, e.state, { active_kind: 'idle', active_id: null });
    delete e.party;
    await pushEnvelope(o.page, o.s);
    if (!(await wait(o.page, (w) => { const h = document.querySelector(w + '.hsum-title'); return !!h && h.innerText.trim().length > 0; }, HS, 8000))) fails.push('EI-14 no report opens as the hunt on ' + name + ' ends');
    else if (/Meadowbrook Thicket/.test(await title())) fails.push('EI-14 the report that opens as a hunt ends tells the older one: ' + (await title()));
  }
  if (o.errors.length) fails.push('EI-14 console errors: ' + o.errors.slice(0, 2).join(' | '));
  await o.ctx.close();
}

/* EI-16 THE QUESTION BESIDE ITS CONFIRM (hunting review 2026-12-23 H136): Leave Hunt turned into a bare Confirm while its question stood 420 px above, under the heroes */
async function askRule({ fails, open }) {
  /* ...and before the hunt's first save the heroes' own numbers are not zeros (T108: "Healing Done 0") */
  const o = await open({ ...VIEW, before: iron, oneHero: true, mutateEnv: (e) => { for (const v of [e.hunt_analyzer.hero, e.hunt_analyzer.party]) if (v) Object.assign(v, { kills: 0, xp: { level: 0 }, coins: 0, loot_value: 0, balance: 0, loot: {}, dealt: {}, taken: {} }); } }), press = () => o.page.evaluate((w) => { const b = document.querySelector(w + '.rp-leave'); b.click(); return b.textContent; }, HS);
  if (!o.up || !(await openReport(o)) || !(await wait(o.page, (q) => !!document.querySelector(q), HS + '.rp-leave', 8000))) fails.push('EI-16 no report of the hunt on now opens');
  else {
    const lead = await text(o.page, HS + '.rr-lead b');
    if (lead.trim() !== '–') fails.push('EI-16 a hero the server has not counted reads ' + lead);
    await press();
    await o.page.waitForTimeout(400);
    const got = await o.page.evaluate((w) => { const q = (s) => document.querySelector(w + s), said = (e) => (e && e.getClientRects().length ? e.innerText.trim() : ''); return { foot: said(q('.hsum-foot .hh-intent-msg')), stage: said(q('.rr-msg')), facts: said(q('.rp-purse')), name: q('.rp-leave').textContent }; }, HS);
    if (JSON.stringify(got) !== JSON.stringify({ foot: 'Leave the hunt and return to town?', stage: '', facts: '', name: 'Confirm' })) fails.push('EI-16 Leave Hunt asks ' + JSON.stringify(got));
    if (sent(o.s, 'hr_hunt_leave').length) fails.push('EI-16 one press of Leave Hunt left the hunt');
    await press();
    await until(() => sent(o.s, 'hr_hunt_leave').length > 0);
    if (sent(o.s, 'hr_hunt_leave').length !== 1) fails.push('EI-16 its Confirm sent ' + sent(o.s, 'hr_hunt_leave').length + ' leaves');
  }
  if (o.errors.length) fails.push('EI-16 console errors: ' + o.errors.slice(0, 2).join(' | '));
  await o.ctx.close();
}

/* EI-24 UPGRADES WITHOUT LEAVING THE HUNT (played 2026-12-23): Welcome Back is this report, so the return card's press stands in its foot. It puts on what the hunt
   allows and nobody leaves; what the hunt refuses is named; the press that leaves for it comes only once the rest is on, and asks first at a Depth to lose. An archer: a role is dressed in its own
   armor weight, so only a bow wants the Leather Body over the plate */
async function gearRule({ fails, open, shot }) {
  const o = await open({ ...VIEW, before: iron, oneHero: true, shippedFonts: true, mutateEnv: (e) => {
    Object.assign(e, { equipment: { weapon: 'practice_bow', body: 'bronze_platebody' }, inventory: { copper_ring: 1, leather_body: 1 }, tally: { held: [], paid_today: 0, per_day: 5, held_max: 2, weight: 'medium', order: [], recent: [] },
      danger: { risk: 'steady', held: { mill_cellar: 150 }, playing: { hunt: 'mill_cellar', from: 'steady', risk: 'steady', start: 0, step: 150, cool: 0 } } });
    delete e.party;
  }, residue: { awaySeen: { s: '5d1c0f2e-0000-4000-8000-000000000001', at: 1760702400000 - 432240000, lv: 7, xp: 0 } } });
  o.s.answer = { hr_hunt_equip: () => { const e = o.s.env; e.hunt_equip = { pending: [{ equip_slot: 'ring1', item: 'copper_ring', piece: null, lands_at_ms: Date.parse(e.now) + 40000 }] }; return { ok: true }; } };
  const foot = () => o.page.evaluate((w) => { const q = (s) => document.querySelector(w + s), said = (e) => (e && e.getClientRects().length ? e.innerText.trim() : ''), b = q('.rp-gear');
    return [said(b) + (b && b.disabled ? ' off' : ''), said(q('.rp-unfit')), said(q('.hsum-foot .hh-intent-msg'))].join(' | '); }, HS);
  const reads = async (what, want) => { let got = ''; for (let i = 0; i < 40 && (got = await foot()) !== want; i++) await o.page.waitForTimeout(100); if (got !== want) fails.push('EI-24 ' + what + ' reads ' + got); };
  const press = () => o.page.click(HS + '.rp-gear', { timeout: 4000 }).catch((e) => fails.push('EI-24 the press: ' + String(e).slice(0, 120)));
  const no = "Leather Body can't be equipped during a hunt.", left = () => sent(o.s, 'hr_hunt_leave').length;
  if (!o.up || !(await wait(o.page, (q) => { const b = document.querySelector(q); return !!b && b.getClientRects().length > 0; }, HS + '.rp-gear', 12000))) fails.push('EI-24 a return with upgrades in the bag offers no press');
  else {
    await reads('Welcome Back', 'Equip Upgrades | ' + no + ' | ');
    if (!(await wait(o.page, (w) => /Away 5 days$/.test((document.querySelector(w + '.rp-kick') || {}).textContent || ''), HS, 4000))) fails.push('EI-24 a return after 120h 4m reads ' + (await text(o.page, HS + '.rp-kick')));
    await shot(o.page, 'early-gear');
    /* four presses as long as Portuguese has them: the last ran out of the window at 1920x911 (the second party audit, 2026-12-27) */
    const size = o.page.viewportSize();
    for (const [width, height] of [[1920, 911], [1366, 641], [1280, 593]]) {
      await o.page.setViewportSize({ width, height }); await o.page.waitForTimeout(400);
      const r = await o.page.evaluate((w) => {
        const foot = document.querySelector(w + '.hsum-foot'), acts = foot.querySelector('.hsum-actions'), win = foot.closest('.hs-win').getBoundingClientRect(), pads = ['Vender Equipamento de Sobra por 11.106 gp', 'Voltar à Cidade', 'Caçar de Novo', 'Ir para o Labirinto dos Espinheiros'].map((x) => Object.assign(document.createElement('button'), { className: 'hh-tool', textContent: x }));
        const was = [...acts.children]; acts.replaceChildren(...pads);
        const words = [...foot.children].find((e) => e !== acts && e.getClientRects().length), out = pads.filter((b) => { const x = b.getBoundingClientRect(); return x.right > win.right - 8 || x.left < win.left + 8 || x.bottom > win.bottom; }).map((b) => b.textContent), room = words ? Math.round(words.getBoundingClientRect().width) : null;
        const lines = new Set(pads.map((b) => Math.round(b.getBoundingClientRect().top))).size, tall = Math.round(foot.getBoundingClientRect().height); acts.replaceChildren(...was); return { out, room, lines, tall }; }, HS);
      /* ...on one line: two took the heroes' results off a low screen (third party audit 64) */
      if (r.lines !== 1 || r.tall > 76) fails.push('EI-24 four presses at ' + width + 'x' + height + ' take ' + r.lines + ' lines, the foot ' + r.tall + ' px');
      /* ...and Loot Kept's two, as Polish has them, hold their own words */
      const loose = await o.page.evaluate((w) => { const m = document.querySelector(w + '.rp-more'), box = m.closest('details'), css = box.style.cssText, on = box.open, pads = ['Załóż wszystko', 'Zobacz ulepszenia'].map((x) => Object.assign(document.createElement('button'), { className: 'hh-tool', textContent: x })), was = [...m.children]; m.replaceChildren(...pads); box.open = true; box.style.cssText = 'display: block; width: 290px;';   // this report kept no loot, so its section is opened for them
        const range = document.createRange(), bad = pads.filter((b) => { range.selectNodeContents(b); const t = range.getBoundingClientRect(), x = b.getBoundingClientRect(); return !x.width || t.left < x.left + 4 || t.right > x.right - 4 || x.right > m.getBoundingClientRect().right + 1; }).map((b) => b.textContent); m.replaceChildren(...was); box.open = on; box.style.cssText = css; return bad; }, HS);
      if (loose.length) fails.push('EI-24 at ' + width + 'x' + height + ' the words run out of ' + loose.join(', '));
      if (r.out.length || (r.room !== null && r.room < 150)) fails.push('EI-24 four long presses at ' + width + 'x' + height + ' read ' + JSON.stringify(r));
    }
    await o.page.setViewportSize(size); await o.page.waitForTimeout(300);
    await press();
    await reads('a ring on its way', 'Equipping… off |  | 1 upgrade will be equipped within a minute, or on return to town.');
    const ops = sent(o.s, 'hr_hunt_equip').map((c) => JSON.stringify(c.body.p_ops)).join();
    if (ops !== '{"ring1":"copper_ring"}' || left()) fails.push('EI-24 Equip Upgrades sent ' + ops + ' and ' + left() + ' leaves');
    Object.assign(o.s.env, { hunt_equip: { pending: [] }, inventory: { leather_body: 1 }, equipment: { weapon: 'practice_bow', body: 'bronze_platebody', ring1: 'copper_ring' } });
    await pushEnvelope(o.page, o.s);
    await reads('with the ring on', 'Equip and Go Back In |  | 1 upgrade will be equipped within a minute, or on return to town.');
    await o.page.waitForTimeout(500);
    await press();
    await reads('the way out', 'Confirm |  | Returning to the hunt can reduce its Depth.');
    if (left()) fails.push('EI-24 one press left the hunt');
    await o.page.waitForTimeout(700);
    await press();
    if (!(await until(() => left() > 0)) || left() !== 1) fails.push('EI-24 its Confirm sent ' + left() + ' leaves');
    if (!/^Coming home… off \|  \| \S/.test(await foot())) fails.push('EI-24 on the way home the foot reads ' + (await foot()));
  }
  if (o.errors.length) fails.push('EI-24 console errors: ' + o.errors.slice(0, 2).join(' | '));
  await o.ctx.close();
}

/* EI-15 AN UPGRADE GOES ON FROM THE REPORT (town review 2026-12-23 T103): "Upgrade for Ada Thorn" stood over a lone Deposit, whose press put the upgrade away */
async function upgradeRule({ fails, open, shot }) {
  const base = homeReport(false, 15120000), act = HS + '.rp-act', at = (it) => HS + '.rp-loot [data-it="' + it + '"]', does = (q) => drawn(o.page, act + ' [data-hs-act="' + q + '"]');
  base.residue.huntSummaries[0].loot = [['bronze_helm', 1], ['rat_tail', 38], ['bronze_platebody_reinforced', 1]];
  base.residue.huntSummaries[0].ms = 48000;   // a hunt left in its first minute: its Duration read "0m"
  const o = await open({ ...base, oneHero: true, shippedFonts: true, mutateEnv: (e) => { base.mutateEnv(e); delete e.party; e.equipment = { weapon: 'bronze_sword', body: 'bronze_platebody' }; e.inventory = { bronze_helm: 1, rat_tail: 38, bronze_platebody_reinforced: 1 }; } });
  if (!o.up || !(await openReport(o)) || !(await wait(o.page, (q) => { const b = document.querySelector(q); return !!b && b.getClientRects().length > 0; }, HS + '.rp-loot', 8000)) || (await unfold(o.page, 'bronze_helm'), false)) fails.push('EI-15 the report keeps no helmet');
  else {
    await pickIt(o.page, 'bronze_helm');
    await o.page.waitForTimeout(400);
    await shot(o.page, 'early-upgrade');
    if (!/Duration\s+48s/i.test(await text(o.page, HS + '.rp-figs'))) fails.push('EI-15 a hunt of 48 seconds reads ' + (await text(o.page, HS + '.rp-figs')));
    if (!/Upgrade for Tyler/.test(await text(o.page, act)) || !(await does('rare-don')) || (await does('rare-stow'))) fails.push('EI-15 an upgrade the hero holds offers ' + (await text(o.page, act)));
    await pickIt(o.page, 'rat_tail');
    await o.page.waitForTimeout(300);
    if ((await does('rare-don')) || !(await does('rare-stow'))) fails.push('EI-15 a rat tail offers ' + (await text(o.page, act)));
    /* a trade-off's line stood cut off beside Deposit, "Trade-off for Jory: +1 Medium arm…" (played 2026-12-23): whole, and nothing under it moves */
    const row = () => o.page.evaluate((q) => { const e = document.querySelector(q), l = [...e.querySelectorAll('b, small')]; return { tall: Math.round(e.getBoundingClientRect().height), words: l.map((x) => x.textContent).join(' / '), cut: l.some((x) => x.scrollWidth > x.clientWidth + 1 || x.scrollHeight > x.clientHeight + 2) }; }, act), tail = await row();
    await pickIt(o.page, 'bronze_platebody_reinforced');
    await o.page.waitForTimeout(300);
    await shot(o.page, 'early-tradeoff');
    const side = await row();
    if (!/Trade-off for Tyler: \S/.test(side.words) || side.cut || side.tall !== tail.tall) fails.push('EI-15 a trade-off\'s line reads ' + JSON.stringify(side) + ' beside a rat tail\'s ' + tail.tall + ' px');
    /* one name for each number: this line said "Heavy Armor" and "Melee Accuracy" where Item Details says Defense and Attack (review 2026-12-23 H173) */
    if (!/ Defense/.test(side.words) || /(Heavy|Medium|Light) Armor|Accuracy/i.test(side.words)) fails.push('EI-15 a trade-off is said in other words than Item Details\': ' + side.words);
    await pickIt(o.page, 'bronze_helm');
    await o.page.waitForTimeout(300);
    if (await does('rare-don')) await o.page.click(act + ' [data-hs-act="rare-don"]');
    await until(() => sent(o.s, 'hr-accrue', 'equip').length > 0);
    const put = sent(o.s, 'hr-accrue', 'equip').map((c) => JSON.stringify(c.body.equip || c.body));
    if (put.length !== 1 || !/"helmet":"bronze_helm"/.test(put[0])) fails.push('EI-15 Equip sent ' + put.join(' | '));
    Object.assign(o.s.env, { equipment: { weapon: 'bronze_sword', body: 'bronze_platebody', helmet: 'bronze_helm' }, inventory: { rat_tail: 38, bronze_platebody_reinforced: 1 } });
    await pushEnvelope(o.page, o.s);
    /* worn, the next find that waits is picked by itself (2026-12-25) */
    await wait(o.page, (q) => /Platebody/.test(document.querySelector(q).innerText), act, 4000);
    if (!/Reinforced Bronze Platebody/.test(await text(o.page, act)) || (await does('rare-don'))) fails.push('EI-15 the helmet put on reads ' + (await text(o.page, act)));
    /* "Deposited Wheat" lay over the skill gains (review 2026-12-23 T114): Loot Kept's answers stand in the foot */
    await pickIt(o.page, 'rat_tail');
    await o.page.click(act + ' [data-hs-act="rare-stow"]');
    await wait(o.page, (q) => /^Deposited/.test(document.querySelector(q).textContent), HS + '.hsum-foot .hh-intent-msg', 6000);
    const said = [await text(o.page, HS + '.hsum-foot .hh-intent-msg'), await text(o.page, HS + '.rr-msg')].map((x) => x.trim()).join('|');
    if (said !== 'Deposited Rat Tail|') fails.push('EI-15 a deposit answers ' + said + ' [foot|stage]');
  }
  if (o.errors.length) fails.push('EI-15 console errors: ' + o.errors.slice(0, 2).join(' | '));
  await o.ctx.close();
  /* ...and one for another hero, in this one's bag: the line under it says who holds it, and the press gives it over (hunting review H135); names of twenty letters whole */
  /* ...and beside a short one, whose own line takes no second row, the line that names the holder is the only one that needs the room */
  for (const taker of ['Maximilian Thornfiel', 'Jory']) {
    const holder = 'Wolframbartholomewed', two = clone([TWO[0], TWO[1]]);
    base.mutateEnv(two[0]);
    two.forEach((e, i) => { Object.assign(e, { name: [holder, taker][i], hero_slots: [0, 1], equipment: { weapon: 'bronze_sword', helmet: i ? null : 'bronze_helm', body: i ? 'bronze_platebody' : 'iron_platebody' }, inventory: i ? {} : { bronze_helm: 1, rat_tail: 38, bronze_platebody_reinforced: 1 } }); inTown(e); e.party = Object.assign(homeParty(false), { self_seat: i }); e.party.members = e.party.members.slice(0, 2).map((m, k) => Object.assign(m, { name: [holder, taker][k] })); });
    two[0].client_state = clone(base.residue);
    if (taker === 'Jory') two[0].client_state.huntSummaries[0].loot.pop();   // the Reinforced Platebody's own name takes two rows, which gives every pick the room
    two.asked = [];
    const p = await open({ ...VIEW, shippedFonts: true, before: twoHeroes(two) });
    if (!p.up || !(await openReport(p)) || !(await wait(p.page, (q) => { const b = document.querySelector(q); return !!b && b.getClientRects().length > 0; }, HS + '.rp-loot', 8000)) || (await unfold(p.page, 'bronze_helm'), false)) fails.push('EI-15 the report of one hero of two keeps no helmet');
    else {
      const read = () => p.page.$eval(act, (e) => ({ says: [...e.querySelectorAll('small')].map((x) => x.textContent).filter(Boolean).join(' | '), cut: [...e.querySelectorAll('b, small')].filter((x) => x.scrollWidth > x.clientWidth + 1).map((x) => x.textContent).join(), tall: Math.round(e.getBoundingClientRect().height), press: [...e.querySelectorAll('button')].filter((b) => b.getClientRects().length).map((b) => b.textContent).join() }));
      await wait(p.page, (q) => /Heavy Armor suits/.test(document.querySelector(q).textContent), act, 4000);
      await pickIt(p.page, 'bronze_helm'); await p.page.waitForTimeout(300);
      const got = await read();
      await shot(p.page, 'early-held-' + taker.length);
      if (got.says !== 'Heavy Armor suits ' + taker + "'s role" || got.press !== 'Equip on ' + taker || got.cut) fails.push('EI-15 a piece another hero wants reads ' + JSON.stringify(got));
      await pickIt(p.page, 'rat_tail'); await p.page.waitForTimeout(300);
      const tail = await read();
      if (/Held/.test(tail.says) || tail.tall !== got.tall) fails.push('EI-15 beside it a rat tail reads ' + JSON.stringify(tail) + ', ' + got.tall + ' px tall before');
      if (tail.press !== 'Deposit') fails.push('EI-15 beside it a rat tail offers ' + tail.press);
      /* a trade-off has no Equip press, so the line under it is all that says whose bag it is in */
      if (taker !== 'Jory') {
        await pickIt(p.page, 'bronze_platebody_reinforced'); await p.page.waitForTimeout(300);
        const side = await read();
        if (!side.says.includes('Trade-off for ' + taker) || !side.says.endsWith('Held by ' + holder) || side.press !== 'Deposit') fails.push('EI-15 a trade-off for another hero reads ' + JSON.stringify(side));
      }
      /* ONE PRESS (Tyler 2026-12-25: "is give even necessary anymore?"): one ask gives it and puts it on (hr_item_wear); a hero with a Work job is refused `busy`,
         and it goes over and is put on in two */
      await pickIt(p.page, 'bronze_helm'); await p.page.waitForTimeout(300);
      p.s.answer = Object.assign({}, p.s.answer, { hr_item_wear: () => ({ ok: false, error: 'busy' }), hr_item_give: () => { two[0].inventory = { rat_tail: 38 }; two[1].inventory = { bronze_helm: 1 }; return { ok: true, qty: 1 }; } });
      if (await p.page.isVisible(act + ' [data-hs-act="rare-don"]')) await p.page.click(act + ' [data-hs-act="rare-don"]');
      const equips = () => two.asked.filter((c) => c.body.verb === 'equip');
      await until(() => equips().length > 0);
      const one = sent(p.s, 'hr_item_wear').map((c) => [c.body.p_from_slot, c.body.p_slot, c.body.p_item, JSON.stringify(c.body.p_ops)].join());
      if (one.length !== 1 || !/^0,1,bronze_helm,.*"helmet":"bronze_helm"/.test(one[0])) fails.push('EI-15 Equip on another hero asked ' + one.join(' | '));
      const gave = sent(p.s, 'hr_item_give').map((c) => [c.body.p_slot, c.body.p_to_slot, c.body.p_item, c.body.p_qty].join());
      if (gave.join(' ') !== '0,1,bronze_helm,1') fails.push('EI-15 Equip on another hero gave ' + gave.join(' '));
      const wore = equips().map((c) => (c.body.slot ?? c.body.p_slot) + ' ' + JSON.stringify(c.body.equip));
      if (wore.length !== 1 || !/^1 .*"helmet":"bronze_helm"/.test(wore[0])) fails.push('EI-15 Equip on another hero wore ' + wore.join(' | '));
      /* handed over and not put on (this server never dresses it): it is in the taker's bag now, and the same press stands */
      await p.page.waitForTimeout(600);
      if (await p.page.isVisible(at('bronze_helm'))) await pickIt(p.page, 'bronze_helm');
      await p.page.waitForTimeout(300);
      const held = await read();
      if (held.press !== 'Equip on ' + taker) fails.push('EI-15 a piece given over and not yet worn reads ' + JSON.stringify(held));
    }
    if (p.errors.length) fails.push('EI-15 console errors: ' + p.errors.slice(0, 2).join(' | '));
    await p.ctx.close();
  }
}

/* EI-28 WHAT BECAME OF A FIND (2026-12-25: gear stood in Loot Kept after it was sold). The hunt's record keeps it; the square and the line say where it went. */
async function wentRule({ fails, open, shot }) {
  const base = homeReport(false, 15120000), act = HS + '.rp-act', at = (it) => HS + '.rp-loot [data-it="' + it + '"]', bag = { rat_tail: 38, bones: 4, bronze_helm: 1, leather_boots: 1 };
  base.residue.huntSummaries[0].loot = Object.entries(bag).concat([['bronze_sword', 1], ['shrimp', 2]]);
  const two = clone([TWO[0], TWO[1]]);
  base.mutateEnv(two[0]);
  two.forEach((e, i) => { Object.assign(e, { name: ['Tyler', 'Jory'][i], hero_slots: [0, 1], equipment: { weapon: i ? 'bronze_dagger' : 'bronze_sword' }, inventory: i ? { shrimp: 2 } : Object.assign({}, bag) }); inTown(e); e.party = Object.assign(homeParty(false), { self_seat: i }); e.party.members = e.party.members.slice(0, 2).map((m, k) => Object.assign(m, { name: ['Tyler', 'Jory'][k] })); });
  two[0].client_state = clone(base.residue);
  const o = await open({ ...VIEW, shippedFonts: true, before: twoHeroes(two) });
  if (!o.up || !(await openReport(o)) || !(await wait(o.page, (q) => { const b = document.querySelector(q); return !!b && b.getClientRects().length > 0; }, HS + '.rp-loot', 8000)) || (await unfold(o.page, 'bones'), false)) { fails.push('EI-28 CONTROL: the report keeps no bones'); await o.ctx.close(); return; }
  const read = async (it) => { await pickIt(o.page, it); await o.page.waitForTimeout(250); return o.page.evaluate(([b, a]) => { const s = document.querySelector(b), e = document.querySelector(a); return [s.classList.contains('is-dep') ? 'dim' : 'lit', s.dataset.went || '', s.querySelector('.rp-went svg') ? 'mark' : '', e.querySelector('small').textContent, [...e.querySelectorAll('button')].filter((x) => x.getClientRects().length).map((x) => x.textContent).join()].join('|'); }, [at(it), act]); };
  const want = async (what, it, said) => { const got = await read(it); if (!said.test(got)) fails.push('EI-28 ' + what + ' reads ' + got); };
  /* a press in any window, by the hero's own session, answered with the bag it leaves */
  const press = (verb, after) => { o.s.answer = Object.assign({}, o.s.answer, { [verb]: () => { after(); return { ok: true, qty: 1, count: 1 }; } }); };
  await want('one still carried', 'bones', /^lit\|\|\|.*\|Deposit$/);
  await want('a sword a hero wears', 'bronze_sword', /^dim\|worn\|mark\|Equipped · Tyler\|$/);
  press('hr_bank_move_many', () => { delete two[0].inventory.rat_tail; });
  await read('rat_tail'); await o.page.click(act + ' [data-hs-act="rare-stow"]'); await o.page.waitForTimeout(700);
  await want('one deposited', 'rat_tail', /^dim\|stored\|mark\|Sent to Storage\|$/);
  await read('rat_tail');   // the second press put the pick away
  await shot(o.page, 'early-went');
  /* back in the bag, it is a find like any other */
  press('hr_bank_move_many', () => { delete two[0].inventory.bones; two[0].inventory.rat_tail = 38; });
  await read('bones'); await o.page.click(act + ' [data-hs-act="rare-stow"]'); await o.page.waitForTimeout(700);
  await want('one taken out again', 'rat_tail', /^lit\|\|\|.*\|Deposit$/);
  if (o.errors.length) fails.push('EI-28 console errors: ' + o.errors.slice(0, 2).join(' | '));
  /* given in the Inventory to a hero who was not in this hunt (played on a local copy 2026-12-25: it read "No longer in the inventory"), and one held there after a reload */
  await want('one only a hero who was not in the hunt holds', 'shrimp', /^dim\|\|\|Held by Jory\|$/);
  press('hr_item_give', () => { delete two[0].inventory.leather_boots; two[1].inventory = { shrimp: 2, leather_boots: 1 }; });
  const IV = '[data-hs-win="inventory"] ';
  await o.page.keyboard.press('b'); await wait(o.page, (q) => !!document.querySelector(q), IV + '[data-item="leather_boots"]', 6000);
  await o.page.waitForTimeout(600); await o.page.click(IV + '[data-item="leather_boots"]'); await o.page.waitForTimeout(500);
  if (!(await o.page.$('[data-hs-act="m-give"]'))) await o.page.click('[data-hs-act="it-ask"][data-ask="give"]').catch(() => {});
  await o.page.click('[data-hs-act="m-give"]', { timeout: 5000 }).catch(() => fails.push('EI-28 CONTROL: no Give in the Inventory')); await o.page.waitForTimeout(900);
  if (!(await o.page.$(at('leather_boots')))) { await o.page.keyboard.press('Escape'); await o.page.waitForTimeout(400); await openReport(o); }
  await want('one given to him in the Inventory', 'leather_boots', /^dim\|given\|mark\|Given to Jory\|$/);
  const got = await o.page.evaluate(fatesHeard);
  if (got.join() !== 'sold,,given1,sold,stored,listed,,') fails.push('EI-28 what other windows do is heard as ' + got.join());
  await o.ctx.close();
}

/* the same, for the presses other windows make, in the page's own modules: a hat sold at the Shop, some of the bones too, a cap given in the Inventory, Use Loot
   Plan's sale and store; then the bones eaten, and a hat found again */
async function fatesHeard() {
  const { createIntentLedger } = await import('/src/session/intent-ledger.js'), { followFates, fateOf } = await import('/src/session/item-fates.js'), ledger = createIntentLedger();
  const hero = (slot, inventory) => {
    const subs = new Set(), h = { slot, status: 'live', intents: ledger, inventory, read: (k) => (k === 'inventory' ? h.inventory : undefined), subscribe: (fn) => { subs.add(fn); return () => subs.delete(fn); }, land: (inv) => { h.inventory = inv; for (const fn of subs) fn(); } };
    followFates(h);
    return h;
  };
  const a = hero(0, { hat: 1, bone: 5, ore: 2, tail: 3, cap: 1 }), b = hero(1, {}), said = (it) => { const f = fateOf([a, b], it); return f ? f.how + (f.to === null ? '' : f.to) : ''; };
  const ask = (verb, run, more) => ledger.track(verb, async () => { run(); return Object.assign({ ok: true }, more); });
  await ask('vendor_sell_many', () => a.land({ bone: 2, ore: 2, tail: 3, cap: 1 }));
  await ask('item_give', () => { a.land({ bone: 2, ore: 2, tail: 3 }); b.land({ cap: 1 }); });
  await ask('loot_dispatch', () => a.land({ bone: 2, gem: 1 }), { dispatch: { sold: { items: { tail: 3 } } } });
  await ask('market_list', () => a.land({ bone: 2 }));
  const out = ['hat', 'bone', 'cap', 'tail', 'ore', 'gem'].map(said);
  await ask('eat', () => a.land({}));
  out.push(said('bone'));
  a.land({ hat: 1 });
  return out.concat(said('hat'));
}

/* EI-18 HUNT AGAIN WITH NOTHING TO EAT (hunting review 2026-12-23 H150): the own party's press is the server's Carry on plan, and it sent four heroes who were home
   ten seconds later, as often as it was pressed, while Start Hunt asked */
async function dryRule({ fails, open, shot }) {
  const base = homeReport(false, 15120000), names = ['Tyler', 'Mira', 'Wren', 'Bram'], cards = base.residue.huntSummaries;
  cards[0].reason = 'gold_out'; cards[0].floor = 300;
  /* the first half of the newest hunt, a card of its own: the hero fell in it and went back in, and Hunt History listed it beside the hunt it is in (H162) */
  cards.push(Object.assign({}, cards[0], { id: '77777777-0001-4000-8000-000000000000', ms: cards[0].ms / 2, reason: 'died' }));
  cards.push(olderHunt(1, { reason: 'gold_out', floor: 300 }));
  const o = await open({ ...base, mutateEnv: (e) => {
    base.mutateEnv(e);
    cards[1].at = cards[0].at - cards[0].ms / 2 - 60000;
    e.gold = e.state.gold = 3; e.hunt_settings.gold_floor = 300;
    const eats = e.hunt_settings.slots.filter((x) => x && x.action && x.action.type === 'consume');
    ['heal', 'mana'].forEach((kind, i) => { eats[i].action = { type: 'consume', id: e.hunt_settings.store.find((x) => x.kind === kind).id }; delete eats[i].count; });
  } }), again = HS + '[data-hs-act="again"]', went = () => sent(o.s, 'hr_carry_on').length;
  o.s.answer = Object.assign({}, o.s.answer, { hr_carry_on_plan: () => ({ ok: true, go: 4, gold: 0, heroes: names.map((name, slot) => ({ slot, name, state: 'go', hunt: 'meadowbrook_thicket', party: true })) }) });
  if (!o.up || !(await openReport(o)) || !(await dressed(o.page)) || !(await wait(o.page, (q) => { const b = document.querySelector(q); return !!b && !b.disabled; }, again, 6000))) fails.push('EI-18 no report offers Hunt Again');
  else {
    /* ...and that hunt's end is the setting's name on its card and in Hunt History, never "the 300 gp you wanted to keep" (awkward moments A10) */
    const ends = [await text(o.page, HS + '.hsum-reason'), await text(o.page, HS + '.hsum-past small')];
    if (ends[0] !== 'Gold Reserve reached' || !/\. Gold Reserve reached$/.test(ends[1])) fails.push('EI-18 a hunt that stopped at the Gold Reserve reads ' + JSON.stringify(ends));
    /* the dot divides the end from the Depth on one line, and is cut off past the edge once the Depth takes the next one (played 2026-12-25: "· Depth 25") */
    const dot = await o.page.evaluate((q) => {
      const p = document.querySelector(q + '.rp-place'), at = (s) => p.querySelector(s).getBoundingClientRect(), words = p.querySelector('.rp-depth-words'), was = words.textContent;
      if (!was) words.textContent = 'Depth 25';
      const read = () => { const d = at('.rp-dot'), r = at('.hsum-reason'), w = at('.rp-depth-words'), e = p.getBoundingClientRect(); return { below: w.top >= r.bottom - 2, between: d.width > 0 && d.left >= r.right && d.right <= w.left, cut: d.width === 0 || (d.right <= e.left + 1 && getComputedStyle(p).clipPath !== 'none') }; };
      const one = read(); p.style.width = at('.hsum-reason').width + 20 + 'px'; const two = read(); p.style.width = ''; words.textContent = was;
      return { one, two };
    }, HS);
    if (dot.one.below || !dot.one.between || !dot.two.below || !dot.two.cut) fails.push('EI-18 the dot before the Depth: ' + JSON.stringify(dot));
    const past = await o.page.$$eval(HS + '.hsum-past li', (l) => l.map((x) => x.querySelector('small').textContent));
    if (past.length !== 1) fails.push('EI-18 Hunt History lists one older hunt as ' + JSON.stringify(past));
    await o.page.click(again);
    await wait(o.page, (q) => /Gold Reserve/.test(document.querySelector(q).innerText), HS + '.hsum-foot', 4000);
    await shot(o.page, 'early-again-dry');
    const foot = await text(o.page, HS + '.hsum-foot'), press = await text(o.page, again);
    if (went() || !/300 gp Gold Reserve\. The hunt ends when supplies run out\./.test(foot) || /Press again/.test(foot) || !/^Enter Anyway$/i.test(press)) fails.push('EI-18 Hunt Again with nothing to eat and no gold ' + JSON.stringify([went(), foot, press]));
    await o.page.click(again);
    await until(() => went() > 0);
    if (went() !== 1) fails.push('EI-18 the second press sent ' + went());
  }
  if (o.errors.length) fails.push('EI-18 console errors: ' + o.errors.slice(0, 2).join(' | '));
  await o.ctx.close();
}

async function checks(overrides, shots, opts) {
  return pageRun(overrides, shots, opts, null, async (k) => {
    for (const [id, rule] of [['EI-1', recruitRule], ['EI-35', recruitLowRule], ['EI-2', cacheRule], ['EI-30', placeRule], ['EI-3', deathRule], ['EI-40', backRule], ['EI-4', returnRule], ['EI-39', sealCountRule], ['EI-31', problemRule], ['EI-32', halfRule], ['EI-34', scaledRule], ['EI-33', lateRule], ['EI-5', offRule], ['EI-6', reportRule], ['EI-7', slainRule], ['EI-8', footRule], ['EI-9', findRule], ['EI-10', heldRule], ['EI-28', wentRule], ['EI-36', waitRule], ['EI-37', turnRule], ['EI-38', nextRule], ['EI-29', pileRule], ['EI-29', pilePhoneRule], ['EI-11', sealRule], ['EI-12', fellRule], ['EI-13', stillRule], ['EI-14', newestRule], ['EI-15', upgradeRule], ['EI-16', askRule], ['EI-17', oneBarRule], ['EI-18', dryRule], ['EI-19', fullBagRule], ['EI-20', wornNameRule], ['EI-21', noAmmoRule], ['EI-22', foldRule], ['EI-23', pickRule], ['EI-24', gearRule], ['EI-25', bestFindRule], ['EI-26', pairRule], ['EI-27', decidedRule]]) if (k.runs(id)) await rule(k);
  });
}

const MUTANTS = [
  ['EI-40 the card says nothing of the return', 'src/shell/windows/death-iron.js', 'return b && b.session === d.row.session ? b : null;', 'return null;'],
  ['EI-40 Stay in Town keeps quiet', 'src/shell/windows/death-iron.js', "() => stayInTown(ctx.account, cs)", '() => ({ ok: true })'],
  ['EI-40 the hero\'s own card reads Idle', 'src/shell/widgets/iron-fallen.js', 'back = out ? null : heroBackOf(cs);', 'back = null;'],
  ['EI-40 alone, the plate names a last hunt', 'src/shell/widgets/iron-fallen.js', 'if (back) text(', 'if (false) text('],
  ['EI-32 the stage keeps its full width on half a screen', 'src/styles/report.css', 'minmax(0, 1fr) calc(294 * var(--m-ap)); gap: calc(4 * var(--m-ap));', 'minmax(0, 1fr) calc(330 * var(--m-ap));'],
  ['EI-26 the heroes stand tall on a small laptop', 'src/shell/windows/report-heroes.js', 'high < (OPEN_SHORT_PX[under] || SHORT_PX)', 'false'],
  ['EI-34 Compare runs into the next hero at 125 %', 'src/styles/report.css', '.rr-verdict { display: flex; flex-wrap: wrap;', '.rr-verdict { display: flex;'],
  ['EI-34 two Traits in a name run into Found By', 'src/styles/report.css', '.rr-name.is-pair.is-wide > b { display: none; }', '.rr-name.is-pair.is-wide > b { display: block; }'],
  ['EI-34 the Traits are fitted to where the presses stood before', 'src/shell/windows/report-stage.js', '74 / SHEET[1]', '78 / SHEET[1]'],
  ['EI-34 a long Trait lies under Equip at 125 %', 'src/shell/windows/report-stage.js', "'is-wide', 'is-least'", "'is-wide'"],
  ['EI-31 the box keeps its full height on a small laptop', 'src/styles/iron.css', '.rp-text { min-height: 84px; height: 84px; }', '.rp-text { min-height: 0; }'],
  ['EI-33 a report closed while it loaded opens again', 'src/shell/return-report.js', 'shut: () => now() - shutAt < JUST_MS', 'shut: () => false'],
  ['EI-33 a late report opens over the player\'s window', 'src/shell/return-report.js', 'busy: () => holds ||', 'busy: () => false && holds &&'],
  ['EI-30 a long ground name keeps its size', 'src/shell/windows/hunt-summary-iron.js', "if (el.scrollWidth > w) cls(el, step, true);", ''],
  ['EI-26 the word Trade-off comes back', 'src/shell/windows/report-stage.js', "v && row.verdict !== 'tradeoff' ? v.words", 'v ? v.words'],
  ['EI-26 no comparison under the pointer', 'src/shell/windows/hunt-summary.js', "renderHuntSummary.events = Object.freeze(['mouseover', 'mouseout']);", 'renderHuntSummary.events = Object.freeze([]);'],
  ['EI-26 the comparison names no Trait\'s words', 'src/shell/pair-view.js', "traitRules(piece || id).map((r) => [r.head, r.text])", "traitRules(piece || id).map((r) => [r.head, ''])"],
  ['EI-26 Escape closes the report too', 'src/shell/pair-view.js', "if (e.key === 'Escape') { e.preventDefault(); shut(); } else if (e.key === 'Tab') { e.preventDefault(); close.focus(); } e.stopPropagation();", "if (e.key === 'Escape') shut();"],
  ['EI-28 a hero who was not in the hunt is never named', 'src/shell/windows/report-stage.js', 'heroes, account, kept: haul', 'heroes, kept: haul'],
  ['EI-28 a deposited find stays lit', 'src/shell/windows/report-loot.js', "cls(b, 'is-dep', !!gone);", "cls(b, 'is-dep', false);"],
  ['EI-28 Deposit stays on a find in Storage', 'src/shell/windows/report-loot.js', '!pick || !!on || !!gone);', '!pick || !!on);'],
  ['EI-28 a find back in the bag stays marked', 'src/session/item-fates.js', 'mine.delete(id);', 'mine.has(id);'],
  ['EI-28 what Use Loot Plan sold is said to be stored', 'src/session/item-fates.js', "item in soldBy(r) ? 'sold' : how", 'how'],
  ['EI-27 a Rare put on stays in the row', 'src/shell/windows/report-stage.js', 'if (p.worn || p.stored) decided.add(p.id);', ''],
  ['EI-27 one on its way is gone for good', 'src/shell/windows/report-stage.js', 'if (p.worn || p.stored) decided.add(p.id);', 'if (p.worn || p.stored || p.escrow || going.has(p.id)) decided.add(p.id);'],
  ['EI-25 the best finds are left out', 'src/shell/windows/hunt-summary.js', 'rares: all.filter((x) => isBigFind(x.p)).concat(rares),', 'rares,'],
  ['EI-21 a hero that cannot shoot is told in the old steps', 'src/shell/hunt-go.js', "return typeof document !== 'undefined' && uiIron(document) ? {", 'return false ? {'],
  ['EI-21 the line outlives the arrows it asked for', 'src/shell/alerts.js', "if (unsaid(a.id)) { alerts.splice(i, 1);", "if (false) { alerts.splice(i, 1);"],
  ['EI-23 four changes under a hero make the report taller', 'src/shell/windows/report-stage.js', 'if (row && row.levels && all.length >', 'if (false && all.length >'],
  ['EI-23 a Rare keeps the sheet whatever is pressed', 'src/shell/windows/report-find.js', "st.side = again ? 'none' : 'loot';", 'st.side = null;'],
  ['EI-23 two squares are ringed', 'src/shell/windows/report-loot.js', "on = side === 'loot' && r.it === st.loot", 'on = r.it === st.loot'],
  ['EI-23 a second press keeps the find', 'src/shell/windows/report-find.js', "again = st.side === 'loot' && st.loot === item", 'again = false'],
  ['EI-23 the window shrinks under the hand', 'src/shell/windows/report-stage.js', "cls(el, 'is-put', !p &&", "cls(el, 'is-put', false &&"],
  ['EI-21 Select Ammo only shows the hero', 'src/shell/widgets/alerts.js', "if (a.action === 'ammo') {", 'if (false) {'],
  ['EI-21 Select Ammo opens another tab', 'src/shell/widgets/action-bar.js', "if (i !== null) readySlot(cs, i, 'ammo');", 'if (i !== null) readySlot(cs, i);'],
  ['EI-17 the report asks for room past the action bar it is held above (H146)', 'src/shell/windows/hunt-summary-iron.js', "roomFor(rest + rows, px('--hs-above') || whole, whole, least)", 'whole'],
  ['EI-17 a report too tall cuts the columns off', 'src/shell/windows/hunt-summary-iron.js', "attr(page, 'data-hs-ends', on ? '' : null)", "attr(page, 'data-hs-ends', null)"],
  ['EI-17 a second line of a name makes the window taller', 'src/styles/report.css', '.rr-facts { flex: 1 0 auto; }', '.rr-facts { flex: 1 0 auto; min-height: var(--rr-floor); }'],
  ['EI-22 the Seals take a small laptop\'s report', 'src/shell/windows/report-stage.js', "!!el.closest('.is-squat')", 'false'],
  ['EI-22 every running report folds its Seals', 'src/shell/windows/report-stage.js', "!!el.closest('.is-squat')", 'true'],
  ['EI-22 the squares keep a line of their own', 'src/styles/report.css', '.rp-seals.is-folded { display: flex;', '.rp-seals.is-folded { display: block;'],
  ['EI-16 a hero not counted yet reads zeros (T108)', 'src/shell/windows/report-live.js', "!c.live || ['kills'", "true || ['kills'"],
  ['EI-16 the question stands under the heroes, away from its Confirm (H136)', 'src/shell/windows/report-stage.js', 'actSide(ctx, foot, action, repaint)', 'actSide(ctx, st, action, repaint)'],
  ['EI-15 a hunt of under a minute lasts "0m"', 'src/shell/windows/report-side.js', 'lengthWords(ms), ups', 'shortTime(ms), ups'],
  ['EI-15 nothing says who holds a piece another hero wants (H135)', 'src/shell/windows/report-loot.js', 'pick && !box && !cur.live && !on ? holderOf(pick) :', 'false ? holderOf(pick) :'],
  ['EI-15 the line that names the holder moves what stands under it (H135)', 'src/shell/windows/report-loot.js', "cls(sec2, 'is-held', !cur || cur.live ? false : kept.some((r) => (plans.has(r.it) ? !!whyOn(plans.get(r.it), account) : !!holderOf(r))));", "cls(sec2, 'is-held', false);"],
  ['EI-15 the report offers only Deposit for an upgrade (T103)', 'src/shell/windows/report-loot.js', 'const on = pick && !box ? plans.get(pick.it) || null : null', 'const on = null'],
  ['EI-15 an upgrade in another hero\'s bag can only be put away', 'src/shell/windows/report-wear.js', 'const from = hero && !holders.includes(hero) ?', 'const from = false ?'],
  ['EI-15 an upgrade given over is lost from the shelf', 'src/shell/windows/report-loot.js', '[...r.slots, ...(st.given.get(r.it) || [])]', 'r.slots'],
  ['EI-15 the press names no hero (Tyler 2026-12-26)', 'src/shell/windows/report-loot.js', "account.length > 1 ? t('summary.don_on', { name: nameOf(on.hero) || '' }) : t('controls.equip')", "t('controls.equip')"],
  ['EI-15 an upgrade is offered both ways', 'src/shell/windows/report-loot.js', "'hidden', !here || !pick || !!on || !!gone", "'hidden', !here || !pick || !!gone"],
  ['EI-15 a deposit answers over the skill gains (T114)', 'src/shell/windows/report-stage.js', 'runIntent(foot, repaint, async () => { let r', 'runIntent(st, repaint, async () => { let r'],
  ['EI-18 Hunt History says a hunt twice (H162)', 'src/shell/windows/hunt-summary-iron.js', 'STAGE.body.historyOf(ctx, list, cur)', 'list.filter((s) => s !== cur)'],
  ['EI-15 a trade-off in its own words (H173)', 'src/shell/upgrade-plan.js', "own = ironStat('defB');", "own = null;"],
  ['EI-15 a trade-off\'s line is cut off', 'src/styles/report.css', 'display: block; overflow-wrap: anywhere;', 'display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;'],
  ['EI-15 a find whose line takes two moves what stands under it', 'src/styles/report.css', '.rp-loot.is-long > .rp-act {', '.rp-loot.is-none > .rp-act {'],
  ['EI-15 everything found is offered to put on', 'src/shell/windows/report-wear.js', "if (!j || j.verdict !== 'upgrade' || wearBlock(hero, item, j.slot)) continue;\n    const eq = equipmentOf(hero) || {}, ops = equipOps(j.slot,", "const eq = equipmentOf(hero) || {}, ops = equipOps((j && j.slot) || 'helmet',"],
  ['EI-13 the goals stand beside the unopened Rares', 'src/shell/windows/report-stage.js', "cls(root, 'is-unopened', wait.length > 0", "cls(root, 'is-unopened', false && wait.length > 0"],
  ['EI-13 the column asks again for what was trimmed off it (H93)', 'src/shell/windows/hunt-summary-iron.js', 'rows = rowsTall(left, view), rest', 'rows = cols.clientHeight - left.clientHeight + rowsTall(left, view), rest'],
  ['EI-13 a scrollbar takes the room of the lines (H93)', 'src/styles/report.css', 'overflow-y: auto; scrollbar-gutter: stable;', 'overflow-y: auto;'],
  ['EI-13 the last row\'s margin is left out', 'src/shell/windows/hunt-summary-iron.js', ' + (parseFloat(view.getComputedStyle(c).marginBottom) || 0)', ''],
  ['EI-13 the Seals\' row goes while they open', 'src/shell/windows/report-side.js', "prop(seals, 'hidden', !st.shelf);", "prop(seals, 'hidden', !(stacks.length + finds.length));"],
  ['EI-14 the older hunt read last is the next report (H92)', 'src/shell/windows/hunt-summary-iron.js', "if (!ctx.wm.cameBack('hunt-summary')) sc.pick = null;", ''],
  ['EI-14 the Inventory loses the hunt being read', 'src/shell/window-manager.js', 'if (returning) cameBack.add(id); else cameBack.delete(id);', ''],
  ['EI-12 the Depth Limit is looked for in the Depth', 'src/shell/windows/report-side.js', 'falls.length ? leadPlays(ctx.account, cs.slot, cur.hunt) : null', 'falls.length ? depthOf(cur, cards) : null'],
  ['EI-11 a report first opened on an empty hunt never picks a Seal (H89)', 'src/shell/windows/report-stage.js', 'if (st.pick === undefined || st.pick === null || gone || ((again || fold) && st.pick === st.led)) {', 'if (st.pick === undefined || gone) {'],
  ['EI-20 a worn piece\'s name is cut at two lines', 'src/styles/report.css', '.rr-worn b { display: block;', '.rr-worn b { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden;'],
  ['EI-20 one long name drops its own hero\'s verdict', 'src/styles/report.css', 'grid-template: subgrid / minmax(0, 1fr); }', 'grid-template: auto auto 1fr / minmax(0, 1fr); }'],
  ['EI-20 the label keeps its line beside a long name', 'src/styles/report.css', '.rr-facts.is-tall .rr-worn small { display: none; }', '.rr-facts.is-tall .rr-worn small { }'],
  ['EI-20 the changes give up no line for a long name', 'src/shell/windows/report-stage.js', 'room - tall); else', 'room); else'],
  ['EI-9 Close stands beside Continue Hunting', 'src/shell/windows/report-foot.js', "'hidden', !home.hidden || (live && !run))", "'hidden', !home.hidden)"],
  ['EI-10 only the hero on screen\'s caches are in the window', 'src/shell/windows/cache.js', 'const v = viewOf(ctx, sc), cs = v.cs, c = cachesOf(cs)', 'const v = viewOf({ ...ctx, peers: null }, sc), cs = v.cs, c = cachesOf(cs)'],
  ['EI-37 the hero at the choice is left out of the rest', 'src/shell/cache-queue.js', '(chosen || !q.offer)', '!q.offer'],
  ['EI-37 the press goes on at once', 'src/shell/windows/cache.js', "else Object.assign(sc, { run: 'best', turned: true, msg: t('early.cb_quick_next') });", "else { Object.assign(sc, { run: 'best', turned: true, msg: '' }); openPile(ctx, sc, again); }"],
  ['EI-37 a confirmed press says nothing', 'src/shell/windows/cache.js', "msg: t('early.cb_quick_next') }", "msg: '' }"],
  ['EI-38 the next cache waits for the choice\'s answer', 'src/shell/windows/cache.js', 'if (ahead && ahead.cs === cs) sent =', 'if (false) sent ='],
  ['EI-38 the reward chosen changes its words as it leaves', 'src/shell/windows/cache.js', 'if (v.turn) return;', ''],
  ['EI-38 the first screen comes back between two', 'src/shell/windows/cache.js', 'if (ahead) sc.turn = { v, n, item: ahead.item };', ''],
  ['EI-38 a press that came before the choice ends Open All', 'src/shell/windows/cache.js', 'if (r.early) continue;', ''],
  ['EI-38 a choice answered last brings its own moment back', 'src/session/ground-caches.js', 'b.version < cs.record.version;', 'false;'],
  ['EI-38 the answer of a press that came early brings the old rewards back', 'src/session/ground-caches.js', "if (behind && b.error === 'offer_open') return", "if (false) return"],
  ['EI-36 a wait ends Open All', 'src/shell/windows/cache.js', "if (r.ok || r.error !== 'rate_limited' || n >= AGAIN_MOST) return r;", 'return r;'],
  ['EI-36 a refused choice ends Open All', 'src/shell/windows/cache.js', '/* refused, the rewards are still up: the next choice carries the run on */', 'if (!a.ok) sc.run = false;'],
  ['EI-10 Open All stops after one', 'src/shell/windows/cache.js', "sc.run = action === 'cb-all' ? 'each' : false;", 'sc.run = false;'],
  ['EI-29 what a press did is squeezed beside the presses', 'src/styles/early.css', '.cb-msg { flex: 1 0 auto; max-width: 100%;', '.cb-msg { flex: 1; min-width: 0;'],
  ['EI-29 the presses scroll out of a low window', 'src/styles/early.css', '.cb-foot { position: sticky;', '.cb-foot { position: static;'],
  ['EI-24 four long presses run out of the report', 'src/styles/report.css', '{ grid-area: 3 / 1 / auto / -1; gap: 6px;', '{ grid-area: 3 / 1 / auto / -1; flex-wrap: nowrap; gap: 160px;'],
  ['EI-24 two long presses under Loot Kept run out of their frames', 'src/styles/report.css', '.rp-more > button { flex: 1 0 auto;', '.rp-more > button { flex: 1 1 0; overflow: hidden;'],
  ['EI-24 days away read in hours', 'src/shell/windows/report-side.js', '{ time: spanWords(ret.ms) }', '{ time: lengthWords(ret.ms) }'],
  ['EI-29 the day\'s limit is left out of the total', 'src/shell/cache-queue.js', 'Math.min(s.qty, day - sum.count,', 'Math.min(s.qty,'],
  ['EI-29 the purse is left out of the count', 'src/shell/cache-queue.js', 'purse === null || !fee ? Infinity', 'true ? Infinity'],
  ['EI-29 the first press pays', 'src/shell/windows/cache.js', "if (!askStands(sc, 'quick')) {", 'if (false) {'],
  ['EI-29 a choice ends the pile', 'src/shell/windows/cache.js', "if (sc.run === 'best') { await openPile(ctx, sc, again); return; }", "if (sc.run === 'best') { sc.run = false; again(); return; }"],
  ['EI-29 a reward with no room waits without a word', 'src/shell/windows/cache.js', "sc.full = o.stop === 'room';", 'sc.full = false;'],
  ['EI-29 the bag\'s own panel pays at the first press', 'src/shell/windows/inventory/cache.js', "if (!askStands(sc, 'quick:' + item)) {", 'if (false) {'],
  ['EI-29 a choice in the bag\'s panel ends the pile', 'src/shell/windows/inventory/cache.js', 'if (held.run) {', 'if (false) {'],
  ['EI-29 gold kept on the way opens more than was confirmed', 'src/shell/windows/cache.js', 'sc.most -= o.n;', ''],
  ['EI-29 the day\'s end goes unsaid', 'src/shell/windows/cache.js', "why = left ? cacheOffWhy({ cs: left.cs }, cachesOf(left.cs), left.item) : ''", "why = ''"],
  ['EI-10 a double-click chooses from the next cache too', 'src/shell/windows/cache.js', 'held && read && !(ev.detail > 1)', 'held && read'],
  ['EI-10 a slow second click keeps a reward nobody read', 'src/shell/windows/cache.js', 'held && read && !(ev.detail > 1)', 'held && !(ev.detail > 1)'],
  ['EI-10 a press on rewards no longer held keeps one of the next', 'src/shell/windows/cache.js', "held = v.step === 'open' && el.getAttribute('data-offer') === offerKey(v)", "held = v.step === 'open'"],
  ['EI-29 the rewards draw tall on a short laptop', 'src/styles/early.css', '.cb[data-step="open"] .cb-pic { height: calc(36 * var(--m-ap)); }', '.cb[data-step="open"] .cb-pic { height: calc(68 * var(--m-ap)); }'],
  ['EI-29 the empty foot keeps its height over the last line', 'src/styles/early.css', ':not(:has(> button:not([hidden]))) { min-height: 0; padding: 0; }', ':not(:has(> button:not([hidden]))) { padding: 0; }'],
  ['EI-32 the picked piece\'s press stands beside its name on half a screen', 'src/styles/report.css', '.rp-loot > .rp-act { grid-template-columns: minmax(0, 1fr); align-content', '.rp-loot > .rp-act { align-content'],
  ['EI-35 a scythe pushes Name under the buttons', 'src/styles/early.css', '.rc:has([data-wide]) .rc-title { display: none; }', '.rc:has([data-wide]) .rc-title { display: block; }'],
  ['EI-35 the first screen\'s press scrolls away with the page', 'src/styles/early.css', '.rc > .rc-foot { position: sticky;', '.rc > .rc-foot { position: static;'],
  ['EI-35 the figures push the names under the press', 'src/styles/early.css', 'clamp(calc(47 * var(--m-ap)), calc(100vh - 547px), calc(62 * var(--m-ap)))', 'calc(62 * var(--m-ap))'],
  ['EI-1 the window stands empty with no hero left to recruit (H59)', 'src/shell/windows/recruit.js', "if (!o) queueMicrotask(() => ctx.wm.close('recruit'));", ''],
  ['EI-1 two names on each other', 'src/shell/shell.js', "for (const w of wins) w.classList.toggle('is-plate-under'", "for (const w of wins) if (!w.classList.contains('is-modal')) w.classList.toggle('is-plate-under'"],
  ['EI-1 the weapons stand in one row and the last are hidden', 'src/styles/early.css', 'display: grid; grid-template-columns: repeat(5, max-content); justify-content: space-between; gap: 4px 2px;', 'display: flex; gap: 2px;'],
  ['EI-1 a bad name is sent', 'src/shell/windows/recruit.js', 'if (bad >= 0 || sameTyped(p.names) >= 0) {', 'if (false) {'],
  ['EI-2 a press on a reward keeps another', 'src/shell/windows/cache.js', "keep(ctx, sc, v, Number(el.getAttribute('data-n')), again)", 'keep(ctx, sc, v, 0, again)'],
  ['EI-3 the Bless press breaks inside the name', 'src/shell/windows/death-iron.js', "{ name: held(name), price: held(gold(cost)) }", '{ name, price: gold(cost) }'],
  ['EI-3 a long name takes the Bless press to three lines', 'src/styles/shell.css', '.dc-foot > button.is-long { font-family: var(--f-ui); letter-spacing: 0; }', '.dc-foot > button.is-long { letter-spacing: .1em; }'],
  ['EI-3 the card leaves out what the Blessing saved', 'src/shell/windows/death-iron.js', "t('early.dc_saved')", "t('early.dc_level')"],
  ['EI-3 the card stands aside as a centred window does', 'src/styles/iron.css', ':not(.is-moved, [data-hs-win="death"])', ':not(.is-moved)'],
  ['EI-7 a slain hero\'s long name shares its line with the word beside it (A8)', 'src/shell/widgets/iron-fallen.js', "cls(li, 'is-two', x.name.length > BESIDE);", "cls(li, 'is-two', false);"],
  ['EI-7 a slain hero\'s name of twenty letters keeps the wide type (A8)', 'src/shell/widgets/iron-fallen.js', 'sizeName(name, x.name);', ''],
  ['EI-7 a slain hero keeps its place in the party', 'src/shell/widgets/iron-fallen.js', 'return !own || !slots.has(own.slot);', 'return true;'],
  ['EI-7 the fight shows through the card', 'src/styles/early.css', '::before { opacity: .96;', '::before { opacity: .74;'],
  ['EI-40 the card leaves out the Depth Limit a death lowered', 'src/shell/windows/death-iron.js', "(back.from > back.limit ? back.from + ' \\u2192 ' : '')", "''"],
  ['EI-7 Chat lies over the card', 'src/shell/shell.js', "keep.has('death') && uiIron(doc) ? 9 : p.z", "false ? 9 : p.z"],
  ['EI-7 a long press never takes a second line', 'src/styles/early.css', 'white-space: normal; text-wrap: balance; }', '}'],
  ['EI-7 Details lengthen the card again', 'src/styles/early.css', '.dc-swap > * { grid-area: 1 / 1; min-width: 0; }', '.dc-swap > * { min-width: 0; }'],
  ['EI-7 a Blessing bought after the death reads as one it had', 'src/shell/windows/death-iron.js', "t(used ? 'early.dc_used' : 'early.dc_none')", "t(missing === false ? 'hunts.f_blessing_on' : used ? 'early.dc_used' : 'early.dc_none')"],
  ['EI-7 Rejoin asks in the old words', 'src/shell/windows/death-iron.js', 'const ask = rejoinIronAsk(ctx.account, cs, way);', 'const ask = { key: \'back\', words: t(\'hunts.enter_anyway_hint\') };'],
  ['EI-7 the open card asks again whose death it is', 'src/shell/death-popup.js', "return told && ctx.wm.isOpen('death') ? told : untold(ctx);", 'return untold(ctx);'],
  ['EI-7 a slain leader is offered a restart', 'src/shell/go-ask.js', 'rejoin === hunt && (uiIron(ctx.doc) || !partyMembershipOf(cs)?.isLeader) && ', 'false && '],
  ['EI-7 Return to Town asks nothing', 'src/shell/windows/hunts.js', "uiIron(ctx.doc) && asksFirst(sc, { key: HOME_ASK", "false && asksFirst(sc, { key: HOME_ASK"],
  ['EI-7 the card stays up in town', 'src/shell/death-popup.js', '(!mine || mine.ended) && ctx.wm', 'false && ctx.wm'],
  ['EI-7 no way back once the card is closed', 'src/shell/widgets/iron-fallen.js', "IK.btn('', { act: 'fallen-back', cls: 'is-primary' })", "IK.btn('', { act: 'fallen-back', attrs: { hidden: true } })"],
  ['EI-39 every Seal is counted on each square', 'src/shell/rare-square.js', 'n = held.get(r) || 0,', 'n = held.has(r) ? list.length : 0,'],
  ['EI-39 a square opens the report on the best Seal, not its own', 'src/shell/rare-square.js', "rareSquareWish(ctx.account, rarity || '');", 'rareSquareWish(ctx.account);'],
  ['EI-4 the report tells a hunt it does not hold', 'src/shell/return-report.js', 'top && top.id === a.session ?', 'top ?'],
  ['EI-4 the gray plates come back to the return card', 'src/styles/iron.css', '.haway :is(.ir-roster, .haway-rows) { border: 0; border-image: none; padding: 0; }', '.haway :is(.ir-roster, .haway-rows) { padding: 0; }'],
  ['EI-4 the report tells a job', 'src/shell/return-report.js', 'a.work || ', ''],
  ['EI-4 the old card tells a hunt that ended before the break (H177)', 'src/shell/return-report.js', '!a.facts || a.facts.tookOver', '!a.facts || a.facts.idle === true || a.facts.tookOver'],
  ['EI-24 four presses take two lines', 'src/styles/report.css', '{ grid-area: 3 / 1 / auto / -1; gap: 6px; margin: 2px; }', '{ }'],
  ['EI-8 the foot\'s facts sit on its rail', 'src/styles/report.css', '.hsum-foot:has(> :is(.hh-intent-msg:empty, .rp-purse[hidden])) > .hsum-actions { grid-row: 1; }', '.hsum-foot:has(> .hh-intent-msg:empty) > .hsum-actions { }'],
  ['EI-5 the new death card is drawn for everyone', 'src/shell/windows/death.js', 'if (ctx && uiIron(ctx.doc)) return deathCardHtml();', 'if (ctx) return deathCardHtml();'],
  ['EI-6 the Town Tasks stand on the report again', 'src/shell/windows/hunt-summary-iron.js', 'list: [], primary:', 'list: town.steps, primary:'],
  ['EI-6 a row of empty Seal squares', 'src/shell/windows/report-side.js', "prop(seals, 'hidden', !st.shelf);", "prop(seals, 'hidden', false);"],
  ['EI-6 a healer without recruits is told no Healing Done (H165)', 'src/shell/windows/report-side.js', "['ironhud.healed', cur.healed || null], ", ''],
  ['EI-19 a full bag leads back out', 'src/shell/windows/report-foot.js', 'full = !!room && room.full;', 'full = false;'],
  ['EI-19 Open Inventory leads with room in the bag', 'src/shell/windows/report-foot.js', 'full = !!room && room.full;', 'full = !!room;'],
  ['EI-6 the way on lies over an unopened Rare', 'src/shell/windows/report-stage.js', 'open: !p, paid', 'open: true, paid'],
  ['EI-6 Travel goes nowhere', 'src/shell/windows/report-next.js', "attr(go, 'data-hs-goto', gotoKey(targetOf(g.place)));", ''],
  ['EI-6 every lone report is the first hunt', 'src/shell/windows/hunt-summary.js', '&& !!cur && cur.lvFrom === 1', ''],
  ['EI-6 the live report loses its Town Tasks', 'src/shell/windows/hunt-summary-iron.js', 'Object.assign({ list: town.steps }, town)', 'Object.assign({ list: [] }, town)'],
  ['EI-13 an opened Very Rare is drawn twice', 'src/styles/report.css', '.hsum-h-loot, .hsum-finds, .hsum-rares,', '.hsum-h-loot, .hsum-rares,'],
  ['EI-8 a sale asks nothing', 'src/shell/windows/hunt-summary.js', 'if (ask && !askStands(sc, ask.key)) { armAsk(sc, ask.key, ask.words); repaint(); return; }', ''],
  ['EI-18 a Depth on its own line begins with the dot', 'src/styles/report.css', '{ position: absolute; right: 100%; width: 24px; text-align: center; }', '{ margin-right: 10px; }'],
  ['EI-18 the Gold Reserve is told in the old words', 'src/shell/windows/hunt-summary.js', '(ironOn(ctx) ? reserveEnd(s, floorOf(cs, s)) : s)', '(ironOn(ctx) ? s : s)'],
  ['EI-18 Hunt Again sends four heroes with nothing to eat', 'src/shell/go-ask.js', ".filter((h) => h.cs);", ".filter((h) => !ironPage() && h.cs);"],
  ['EI-8 Hunt Again forgets the party on its way', 'src/shell/windows/hunt-summary-iron.js', "if (!own && partyComing(ctx, cs, cur, route)) return t('summary.rp_coming');", ''],
  ['EI-8 Hunt Again is on with no Stamina', 'src/shell/windows/hunt-summary-iron.js', "? t('summary.rp_tired') : '';", "? '' : '';"],
  ['EI-8 a nearly full bag goes unsaid', 'src/shell/windows/report-foot.js', "prop(q('.rp-bag'), 'hidden', !most || !says);", "prop(q('.rp-bag'), 'hidden', true);"],
  ['EI-9 why Equip is off lies over a hero\'s name', 'src/styles/report.css', '.is-inked ~ .rr-msg { left: auto; right: 0;', '.is-inked ~ .rr-msg { left: 0; right: auto; margin-top: 14px;'],
  ['EI-9 the press lies on the tabs', 'src/styles/report.css', '.is-inked > .rr-presses { top: calc(73 *', '.is-inked > .rr-presses { top: calc(84 *'],
  ['EI-9 the presses cover who found it', 'src/styles/report.css', 'top: calc(9 * var(--m-ap)); line-height: 1.2;', 'top: calc(24 * var(--m-ap));'],
  ['EI-9 a Downgrade is the lit press', 'src/shell/windows/report-stage.js', "cls(wear, 'is-primary', can && (", "cls(wear, 'is-primary', can || ("],
  /* (a find on its way left the sheet on 2026-12-25, so the sheet has no word for it to lose: what can go wrong is that it stays) */
  ['EI-9 the hat on its way is still offered', 'src/shell/windows/report-stage.js', '&& !p.escrow && !going.has(p.id)', '&& !p.escrow'],
  ['EI-24 a return keeps its upgrades to itself', 'src/shell/windows/report-gear.js', "prop(b, 'hidden', !p && !mine);", "prop(b, 'hidden', true);"],
  ['EI-24 the hunt is left for what it lets on', 'src/shell/windows/report-gear.js', "g.now.length || g.coming.length ? {", 'false ? {'],
  ['EI-24 the way out stands under the pointer at once', 'src/shell/windows/report-gear.js', 'g.now.length || g.coming.length', 'g.now.length'],
  ['EI-24 the way out asks nothing', 'src/shell/windows/report-gear.js', "slots: g.town, lower: g.lower }", "slots: g.town, lower: '' }"],
  ['EI-24 its question is taken down at once', 'src/shell/windows/hunt-summary.js', '(bless|spare|room|regear):', '(bless|spare|room):'],
  ['EI-24 the way home is not told', 'src/shell/windows/report-gear.js', 'if (mine) sc.msg = out.msg;', ''],
  ['EI-8 the question moves the presses', 'src/shell/windows/report-foot.js', "style(spare, 'min-width', spare.offsetWidth + 'px');", ''],
];

async function main() {
  const g = { guard: 'tests/early-iron.mjs', green: 'recruits by weapon with one ask; a Cache priced, opened and chosen from in a press each; the death card on the server\'s row; Welcome Back only for the report\'s own hunt; the first Hunt Report leads to the next ground and the recruits, with no Town Tasks; the switch off leaves the live windows',
    pure: null, checks, mutants: MUTANTS, companion: {}, judges: {} };
  const only = process.argv.indexOf('--only');   // while a rule is written: --only EI-35
  if (only > 0) g.checks = (o, s, opts) => checks(o, s, Object.assign({}, opts, { rules: process.argv[only + 1].split(',') }));
  if (process.argv.includes('--mutate')) return mutate(g);
  return plain(g);
}

main().then((code) => process.exit(code));
