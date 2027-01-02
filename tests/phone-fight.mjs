#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/phone-fight.mjs — THE NEW PHONE SCREENS ("Big Fight", owner's pick 2026-12-25; src/render/phone-look.js): every phone's since
// 2027-01-01, played with a thumb at 393 x 659 (an iPhone held upright, in Safari) and 734 x 343 (the same phone on its side).
//
//   node tests/phone-fight.mjs             the guard (--shots <dir> writes what it sees)
//   node tests/phone-fight.mjs --mutate    each rule goes red on a planted defect
//
//   PF-1  the switch: a phone that never asked draws the new screens; ?phone=old is kept through a reload, draws the Classic game and carries
//         none of the new one; ?phone=new puts it back, and Settings, Interface Style does both, in a place a thumb reaches
//   PF-2  the fight fills the page: no hero strip and no card asking to turn the phone; every hero and the hearth stand whole on the page, each
//         44 px tall or more, under nothing
//   PF-3  a hero's tap raises the hero's sheet over the whole width of the page: the action bar's sockets and both presses on it, and Combat
//         Rules shows its five settings whole
//   PF-4  the Menu press opens the menu; Hunts opens as a page over the bottom, on the recommended ground (Risk, its press), nothing wider than the page and its
//         card put away; Back is the list, a ground's tap its page again, and the Hearth goes home
//   PF-5  the box's Analyzer raises the hunt's figures, Leave Hunt asks first; the Hunt Report shows its foot's press on the page and scrolls the rest
//   PF-13 in town the box holds Hunt, Train and Work; an item's details stand on the foot and a tap off them puts them away; a training that starts closes its page
//   PF-14 what a hunt found opens one at a time, its presses on the page
//   PF-15 a list fills its page and a tap raises its details from the foot (Market, Work, Shop, Configure Action); a tap above puts them away, the Hearth goes home,
//         and the lesson that shuts a page rings the Hearth
//   PF-16 Party, Friends, Clan and the Market with the phone on its side: nothing runs off the page
//   PF-17 a hunt in Portuguese and Polish on the smallest phone: the words of the bottom, the ground, the box and the pages' presses stay inside their own boxes
//   PF-18 a hero in the Hunt Report stands whole, a scythe over the head or not: alone, four of them, and the party to come of a first report
//   PF-19 on its side, in three languages: the next Keeper of the Burning Tower whole in its box, the town presses' words inside their border, a hard ground's warning whole
//   PF-20 Stop Job pressed in Hunts on its side: its room closes at once, and the three Depths stand whole
//   PF-7  every window of the menu, upright: the way out and its foot's presses stand on the page, nothing is wider than the window, and it fills
//         the page; the Book opens on its list, a row's tap turns to one page that scrolls, and Back is the list again
//   PF-12 Loadouts, Heroes and Configure Action, upright, in three languages: nothing cut at the right, no piece over another, an ability's name and what it replaces whole
//   PF-11 Work's board shows an imbuement's materials whole, none over another
//   PF-10 a boss's press keeps its words inside itself while it is off, the reason beside it, in three languages
//   PF-9  what the second party audit found cut on a phone, at 375x553 in Portuguese and 393x659 in Polish: the Farm's and the Shop's presses, the Market's tools, the Depth figures,
//         Hunt Preparation with four heroes, Choose a Side, and the game's name over the sign-in window
//   PF-8  a lesson and what it leads to, upright: its card stands whole on the page with and without the hero's sheet; a control this look keeps out of
//         sight is led to by the hero's face, the hearth or the place line; Supplies and Configure Action open whole, the abilities as wide as the page
//   PF-6  the screens before the game, upright: the Heroes window, its Play, and hero creation with its Enter stand whole on the page
// Exit: 0 green · 1 a rule failed · 2 harness error.
// ci-step: in-page-97 | The phone screens - on by themselves and back to Classic by hand, the heroes, sheets, menu, Hunts and Hunt Report under a thumb, upright and sideways
// ci-run: node tests/phone-fight.mjs
// ci-run: node tools/mutant-gate.mjs node tests/phone-fight.mjs --mutate
// mutant-anchors: src/styles/phone.css src/styles/phone-lists.css src/shell/widgets/phone-more.js src/shell/iron-steps.js src/styles/phone-hud.css src/styles/phone-pages.css src/shell/windows/hunts.js src/shell/widgets/phone-lead.js src/shell/windows/report-stage.js src/render/ui-skin.js src/platform/load-shell.js src/shell/windows/item-tip.js src/app/iron/stage.js src/shell/windows/book-iron/book.js src/shell/widgets/phone-hud.js src/shell/windows/storage.js src/styles/phone-side.css src/shell/widgets/phone-strip.js
// ════════════════════════════════════════════════════════════════════════
import { FIXTURE, clone, wait, pageRun, plain, mutate, reloadAndPlay, pushEnvelope } from './_alpha-windows.mjs';
import { TRAINING_SKILLS } from '../src/data/training.js';
import { PROPERTY_TIERS, STORAGE_CHESTS } from '../src/data/homestead-tiers.js';
import { tradeJobsFixture } from './_client-harness.mjs';
import { bootAnswer } from './_boot-answer.mjs';
import { world } from './_tower-world.mjs';
import { FRESH } from './_chrome.mjs';
import { MEASURE, wearing } from './_heroes-whole.mjs';
import { board } from './_social-scenes.mjs';

const SIZES = { upright: { width: 393, height: 659 }, sideways: { width: 734, height: 343 } };
const NEW = FRESH;   // what a phone draws by itself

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
/* a window is a page of this look (phone-hud.js isPage): the bottom stays under it and the Hearth is its way out. These stand over a page and keep their X */
const OWN_X = ['hunt-ready', 'faction-join', 'configure-runes'];
const FOOT = ['.ph-face', '.ph-nav', '.ph-hearth'];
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
/* the yard's section as hr_training_section sends it, and a training under way: a hunt on the yard's own ground */
const HOUR = 3600000, ago = (h) => new Date(Date.now() - h * HOUR).toISOString();
const YARD = { skills: [...TRAINING_SKILLS], max_hours: 12, quotes: TRAINING_SKILLS.map((k) => ({ skill: k, level: 12, fee_h: 2700, xp_h: 36000, item: false, hours_to_next: 3 })), run: null, last_stop: null,
  dummy: { needs: 'homestead', has_home: false, owned: [], ladder: [150000], next_price: 150000, busy: null }, rate: { xp_h: 36000, xp_h_item: 108000, boost_pm: 3000, min_level: 10, level: 31 },
  gear: TRAINING_SKILLS.map((k) => ({ skill: k, banked_ms: 0, on: true, bag: [], stored: [] })), offers: [], shop: { on: true, today: 0, max: 10 } };
const RESTS = (e) => { for (const k of ['hunt', 'hunt_analyzer', 'hunt_track', 'hunt_events', 'party']) delete e[k]; e.state = { ...e.state, active_kind: 'idle', active_id: null }; };
const TRAINS = (e) => {
  const id = '00000000-0000-4000-a000-0000000000b0';
  e.training = { ...YARD, run: { skill: 'melee', where: 'yard', since: ago(1), fee_h: 2700, paid: 2700, boosted: false } };
  e.hunt = Object.assign(clone(FIXTURE.hunt), { session_id: id, hunt_id: 'training_yard_melee', ended: false, session: { id, hunt: 'training_yard_melee', phase: 'hunting' } });
};
/* what is drawn wider than `q`'s own box, and not inside something that scrolls sideways itself */
const WIDER = (q) => {
  const root = document.querySelector(q), b = root.getBoundingClientRect();
  return [...root.querySelectorAll('*')].filter((e) => {
    if (!e.getClientRects().length || e.closest('canvas, svg, .hl-tabs, .hmap-tabs')) return false;
    for (let p = e.parentElement; p && p !== root; p = p.parentElement) if (/auto|scroll|hidden|clip/.test(getComputedStyle(p).overflowX)) return false;
    return e.getBoundingClientRect().right > b.right + 1.5;
  }).slice(0, 3).map((e) => e.className || e.tagName);
};
/* what is said in `q` and stands past its own box, or whose word breaks a letter a line */
const TIGHT = (q) => [...document.querySelectorAll(q)].filter((e) => e.getClientRects().length).flatMap((e) => {
  const r = document.createRange(), box = e.getBoundingClientRect(); r.selectNodeContents(e); const t = r.getBoundingClientRect();
  return t.left < box.left - 1 || t.right > box.right + 1 || (/\p{L}{4}/u.test(e.textContent) && box.width < 40) ? [e.textContent.trim().slice(0, 40) + ' (' + Math.round(t.width) + ' in ' + Math.round(box.width) + ')'] : [];
});
/* two of the pieces named by `qs`, each drawn, that lie over one another */
const OVER = (qs) => {
  const all = qs.flatMap((q) => [...document.querySelectorAll(q)]).filter((e) => e.getClientRects().length).map((e) => ({ e, r: e.getBoundingClientRect() }));
  return all.flatMap((a, i) => all.slice(i + 1).filter((b) => !a.e.contains(b.e) && !b.e.contains(a.e)
    && Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left) > 2 && Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top) > 2).map((b) => a.e.className + ' lies over ' + b.e.className)).slice(0, 4);
};
/* a side not chosen yet (hr_faction_section), so the window opens by itself */
const SIDES = (e) => { const H = 3600000; e.factions = { faction: null, can_join: true, joined_at: null, swap: null, swap_ready_at: null, standing: { last_ember: 0, first_flame: 0 }, today_ms: 0, day_cap_ms: 24 * H,
  pieces: [['flamebearer', 'first_flame', 25], ['emberkeeper', 'last_ember', 25]].map(([id, faction, h]) => ({ id, faction, need_ms: h * H, held: false })), swap_need_ms: 10 * H, cooldown_ms: 168 * H }; };
const IDLE = (e) => { for (const k of ['hunt', 'hunt_analyzer', 'hunt_track', 'hunt_events']) delete e[k]; e.state = Object.assign({}, e.state, { active_kind: 'idle', active_id: null }); };
const FOUR = (e) => { IDLE(e); e.stamina = { ms: 32400000, at: e.now, max_ms: 43200000, hunting: false }; e.party = { id: '11111111-1111-4111-8111-111111111111', hunt: null, max: 4, leader_seat: 0, self_seat: 0, leader: 1, self: 1, open: true, leave_together: false, invited: [],
  members: [['Aldric', 'sword', 'damage'], ['Brannoc', 'shield', 'tank'], ['Maela', 'staff', 'healer'], ['Tamsin', 'bow', 'damage']].map(([name, weapon, role], i) => ({ seat: i, unit: null, name, level: 7, weapon, role, hunting: false, away: false, hp: 200, hp_max: 220, mana: 50, mana_max: 60, stamina_ms: 32400000 })) }; };
const NEWS = () => ({ look: document.documentElement.getAttribute('data-phone'), ui: document.documentElement.getAttribute('data-ui'), hud: !!document.querySelector('.ph'),
  asked: performance.getEntriesByType('resource').filter((e) => /phone-hud|phone\.css/.test(e.name)).length });

const checks = (overrides, shots, opts) => pageRun(overrides, shots, opts, null, async ({ fails, open, shot, runs }) => {
  if (runs('PF-1')) {
    const { ctx, page } = await open({ viewport: SIZES.sideways, touch: true, before: NEW });
    const NEWLY = () => document.documentElement.getAttribute('data-phone') === 'fight' && !!document.querySelector('.ph-hearth');
    if (!await wait(page, NEWLY)) fails.push('PF-1 a phone that never asked does not draw the new screens: ' + JSON.stringify(await page.evaluate(NEWS)));
    const go = async (word) => { await page.goto(page.url().split('?')[0] + '?phone=' + word, { waitUntil: 'domcontentloaded' }); await reloadAndPlay(page); await page.waitForTimeout(400); };
    await go('Old');
    const kept = await page.evaluate(() => localStorage.getItem('hr-phone-look'));
    await page.goto(page.url().split('?')[0], { waitUntil: 'domcontentloaded' });
    await reloadAndPlay(page);
    const back = await page.evaluate(NEWS);
    if (back.look || back.ui || back.hud || back.asked) fails.push('PF-1 ?phone=old, kept as ' + kept + ', still draws or fetches the new screens after a reload: ' + JSON.stringify(back));
    await go('new');
    if (!await wait(page, NEWLY)) fails.push('PF-1 ?phone=new did not bring the new screens back: ' + JSON.stringify(await page.evaluate(NEWS)));
    /* and by hand, both ways: Classic in the new Settings, New in the Classic ones */
    const PICK = '[data-hs-win="settings"] [data-sid="ui.style"]', CLASSIC = () => !document.documentElement.hasAttribute('data-phone') && !!document.querySelector('.hs-launchers');
    for (const [to, there, v] of [['off', CLASSIC, SIZES.upright], ['iron', NEWLY, SIZES.sideways]]) {
      await page.setViewportSize(v); await page.waitForTimeout(400);
      await page.evaluate(() => { const b = document.querySelector('[data-hs-open="inventory"], [data-hs-open="talents"]'), c = b.cloneNode(true); c.setAttribute('data-hs-open', 'settings'); c.hidden = false; document.querySelector('.ph-menu, .hs-launchers').append(c); c.click(); c.remove(); });
      await wait(page, () => !!document.querySelector('[data-hs-win="settings"] [data-cat]'));
      const tab = page.locator('[data-hs-win="settings"] [data-cat="' + (to === 'off' ? 'display' : 'interface') + '"]:visible').first(); if (await tab.count()) await tab.tap();
      await page.waitForTimeout(500); const row = page.locator(PICK + ':visible').first();
      await shot(page, 'style-' + to); if (await row.count()) await row.scrollIntoViewIfNeeded();
      const box = await row.count() ? await row.boundingBox() : null, seen = await page.evaluate((q) => [...document.querySelectorAll('[data-hs-win="settings"] button')].filter((e) => e.getClientRects().length).map((e) => e.outerHTML.slice(0, 90)).slice(0, 20), PICK);
      if (!box || box.height < 30 || box.x < 0 || box.x + box.width > v.width) { fails.push('PF-1 Settings has no Interface Style a thumb can press (' + to + '): ' + JSON.stringify([box, seen])); break; }
      await row.selectOption(to);
      if (!await wait(page, there, null, 20000)) { fails.push('PF-1 Interface Style did not bring ' + (to === 'off' ? 'the Classic screens' : 'the new ones back') + ': ' + JSON.stringify(await page.evaluate(NEWS))); break; }
    }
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
        /* held sideways the name read EARTHRISE and the last colors stood past the edge (an outside checker, 2027-01-01) */
        for (const v of [SIZES.upright, SIZES.sideways, { width: 820, height: 1080 }]) {   // and a tablet upright: its colors were 18 px wide
          await page.setViewportSize(v); await page.waitForTimeout(600); await shot(page, 'create-' + v.width);
          const at = await page.evaluate(() => { const n = document.querySelector('.id-name').getBoundingClientRect(), sw = [...document.querySelectorAll('.id-create .id-dye')].filter((e) => e.getClientRects().length).map((e) => e.getBoundingClientRect()); return { name: getComputedStyle(document.querySelector('.id-name')).visibility === 'hidden' ? 0 : Math.round(n.left), colors: sw.length, off: sw.filter((r) => r.left < 0 || r.right > innerWidth).length, thin: sw.filter((r) => r.width < 28 || r.height < 28).length }; });
          if (at.name < 0 || !at.colors || at.off || at.thin) fails.push('PF-6 Create Hero at ' + v.width + 'x' + v.height + ': ' + JSON.stringify(at));
        }
      }
    }
    await ctx.close();
  }
  /* PF-9: the windows the second party audit found cut on a phone (2026-12-27), at the smallest phone too and in the longer languages */
  if (runs('PF-9')) {
    for (const [w, h, lang] of [[375, 553, 'pt-BR'], [393, 659, 'pl-PL']]) {
      const at = w + 'x' + h + ' ' + lang, viewport = { width: w, height: h }, before = async (pg) => { await NEW(pg); await pg.addInitScript((l) => localStorage.setItem('hr.lang', l + '@1'), lang); };
      const tight = async (page, what, q) => { if (!await wait(page, (s) => [...document.querySelectorAll(s)].some((e) => e.getClientRects().length), q)) fails.push('PF-9 CONTROL ' + at + ' ' + what + ': nothing to read at ' + q); for (const l of await page.evaluate(TIGHT, q)) fails.push('PF-9 ' + at + ' ' + what + ': ' + l); };
      const a = await open({ viewport, touch: true, before, shippedFonts: true, residue: { coach: { hidden: true } }, mutateEnv: (e) => { TOWN(e); FOUR(e); } });
      const menu = async (id) => { await a.page.locator('.ph-base [data-win="menu"]').tap(); await a.page.locator('.ph-menu [data-hs-open="' + id + '"]').first().tap(); return wait(a.page, (q) => { const e = document.querySelector(q); return !!e && e.innerText.trim().length > 12; }, '[data-hs-win="' + id + '"] .hs-win-body'); };
      const shut = async (id) => { await a.page.locator(OWN_X.includes(id) ? '[data-hs-win="' + id + '"] .hs-close' : '.ph-hearth').tap(); await a.page.waitForTimeout(250); };
      await wait(a.page, () => !!document.querySelector('.ph-hearth .hi-medal'));
      if (!await menu('farm')) fails.push('PF-9 CONTROL ' + at + ': no Farm'); else { await a.page.waitForTimeout(600); await tight(a.page, 'Farm', '.ti-acts > button'); await shut('farm'); }
      if (!await menu('shop')) fails.push('PF-9 CONTROL ' + at + ': no Shop'); else { await wait(a.page, () => !!document.querySelector('.sp-sign')); await a.page.waitForTimeout(600); await tight(a.page, 'Shop', '.sp-sign'); for (const l of await a.page.evaluate(LOST, ['.sp-sign'])) fails.push('PF-9 ' + at + ' Shop: ' + l); await shut('shop'); }
      if (!await menu('market')) fails.push('PF-9 CONTROL ' + at + ': no Market'); else {
        await wait(a.page, () => !!document.querySelector('.mk-book')); await a.page.waitForTimeout(600);
        for (const l of await a.page.evaluate(LOST, ['.mk-tools > .ik-search', '.mk-tools button'])) fails.push('PF-9 ' + at + ' Market: ' + l);
        await shut('market'); }
      if (!await menu('hunts')) fails.push('PF-9 CONTROL ' + at + ': no Hunts'); else {
        await a.page.locator('[data-hs-win="hunts"] .hs-back').tap(); await a.page.locator('[data-hs-win="hunts"] .hw-hunt').nth(1).tap(); await wait(a.page, () => !!document.querySelector('.hd-guide')); await a.page.waitForTimeout(600);
        await tight(a.page, 'Hunts', '.hd-guide, .hd-read i');
        const cut = await a.page.evaluate(() => { const p = document.querySelector('.hw-hd-page').getBoundingClientRect(); return [...document.querySelectorAll('.hd-guide, .hd-read > span')].filter((e) => e.getClientRects().length && e.getBoundingClientRect().right > p.right + 1).map((e) => e.textContent); });
        if (cut.length) fails.push('PF-9 ' + at + ' Hunts: cut at the right: ' + cut.join(', '));
        await a.page.locator('[data-hs-act="to-ready"]').first().tap();
        if (!await wait(a.page, () => document.querySelectorAll('.rdy-who h3').length === 4)) fails.push('PF-9 CONTROL ' + at + ': Hunt Preparation shows no party of four');
        else {
          await a.page.waitForTimeout(600); await shot(a.page, 'ready-' + w);
          { const over = await a.page.evaluate(() => { const e = document.querySelector('[data-hs-win]:has(.rdy) .hs-win-name'), g = document.createRange(); g.selectNodeContents(e); return Math.round(g.getBoundingClientRect().right - innerWidth + 8); }); if (over > 0) fails.push('PF-9 ' + at + ' Hunt Preparation: its name runs ' + over + ' px off the page'); }
          await tight(a.page, 'Hunt Preparation', '.rdy-who h3, .rdy-lv > span, .rdy .hf-risk-go > span, .rdy .hp-gives');
          const tall = await a.page.evaluate(() => [...document.querySelectorAll('.rdy-who h3')].filter((e) => e.getBoundingClientRect().height > 40).length), named = await a.page.evaluate(() => ((document.querySelector('.rdy-loads > [data-slot] > .rdy-of') || {}).innerText || ''));
          if (tall || named !== await a.page.evaluate(() => document.querySelector('.rdy-who h3').textContent)) fails.push('PF-9 ' + at + ' Hunt Preparation: ' + tall + ' names stand a letter a line, the Loadout is under "' + named + '"');
          const edge = await a.page.evaluate(() => { const r = [...document.querySelectorAll('.rdy-plate, .rdy .hw-hunt-enter')].map((e) => e.getBoundingClientRect()); return Math.round(Math.min(...r.map((x) => Math.min(x.left, innerWidth - x.right)))); });
          if (edge < 10) fails.push('PF-9 ' + at + ' Hunt Preparation runs to the edge of the page: ' + edge + ' px');
          for (const l of await a.page.evaluate(LOST, ['.rdy .hw-hunt-enter'])) fails.push('PF-9 ' + at + ' Hunt Preparation: ' + l);
        }
      }
      await a.ctx.close();
      const b = await open({ viewport, touch: true, before, shippedFonts: true, residue: { coach: { hidden: true } }, mutateEnv: (e) => { FOUR(e); SIDES(e); } });
      if (!await wait(b.page, () => document.querySelectorAll('[data-hs-win="faction-join"] .ti-side').length === 2, null, 12000)) fails.push('PF-9 CONTROL ' + at + ': Choose a Side never opened');
      else {
        await b.page.waitForTimeout(600); await shot(b.page, 'side-' + w);
        await tight(b.page, 'Choose a Side', '.ti-side h3 > *, .ti-between button, .ti-side button');
        const lay = await b.page.evaluate(() => { const all = [...document.querySelectorAll('.ti-between, .ti-side')].map((e) => e.getBoundingClientRect()), hidden = [...document.querySelectorAll('.is-alerts')].every((e) => getComputedStyle(e).visibility === 'hidden'); return { over: all.some((x, i) => all.some((y, k) => k > i && x.top < y.bottom - 1 && y.top < x.bottom - 1)), thin: all.some((r) => r.width < innerWidth / 2), hidden }; });
        if (lay.over || lay.thin || !lay.hidden) fails.push('PF-9 ' + at + ' Choose a Side: ' + JSON.stringify(lay));
      }
      /* the page before a sign-in: the game's name stands whole over the window */
      const door = await b.ctx.browser().newContext({ viewport, hasTouch: true, isMobile: true }), front = await door.newPage();
      await NEW(front); await front.route(/supabase\.co/, (r) => r.abort());
      await front.goto(new URL(b.page.url()).origin + '/play.html', { waitUntil: 'domcontentloaded' });
      if (!await wait(front, () => !!document.querySelector('.idoor.is-lit .id-win'), null, 15000)) fails.push('PF-9 CONTROL ' + at + ': the sign-in page never came');
      else {
        await front.waitForTimeout(900); await shot(front, 'door-' + w);
        const name = await front.evaluate(() => { const n = document.querySelector('.id-name'), r = n.getBoundingClientRect(), win = document.querySelector('.id-win .ik-plate, .id-win').getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), win: Math.round(win.top), seen: getComputedStyle(n).visibility }; });
        if (name.seen !== 'visible' || name.top < 0 || name.left < 0 || name.right > w || name.bottom > name.win) fails.push('PF-9 ' + at + ' sign-in: the name stands ' + JSON.stringify(name));
      }
      await door.close();
      await b.ctx.close();
    }
  }
  /* PF-10: a boss's press holds its own words while it is off, with the reason beside it (the second party audit, 2026-12-27: "Call Out the Rat King" ran out of its button) */
  if (runs('PF-10')) {
    const no = { call: 'rat_king', available: false, why: 'call_stamina', who: null, price: 0, fight_fee: 0, fee_pm: 1000, event: null, fight_stamina_ms: 150000, max_fights: 1, limit_ms: 600000, stamina_ms: 60000, covers: 0, heroes: 4, seats: 4, drops: [],
      danger: { boss_level: 16, under: 0, lowest: 28, tank: true, healer: true, no_food: 0 }, wins: { boss: 'rat_king', need: 10, have: 10, short: [] }, totals: { fee: [0], stamina_ms: [150000] } };
    for (const [w, h, lang] of [[393, 659, 'en'], [375, 553, 'pt-BR'], [375, 553, 'pl-PL']]) {
      const at = 'PF-10 ' + w + 'x' + h + ' ' + lang, B = '[data-hs-win="hunts"] ';
      const { ctx, page } = await open({ viewport: { width: w, height: h }, touch: true, shippedFonts: true, residue: { coach: { hidden: true } }, mutateEnv: (e) => { TOWN(e); FOUR(e); }, answer: { hr_boss_call_view: () => ({ ok: true, quote: no }) },
        before: async (pg) => { await NEW(pg); if (lang !== 'en') await pg.addInitScript((l) => localStorage.setItem('hr.lang', l + '@1'), lang); } });
      await wait(page, () => !!document.querySelector('.ph-hearth .hi-medal'));
      await page.locator('.ph-base [data-win="menu"]').tap(); await page.locator('.ph-menu [data-hs-open="hunts"]').first().tap();
      await wait(page, (q) => !!document.querySelector(q + '[data-hunt="millrace_sewer"]'), B, 9000);
      await page.locator(B + '.hs-back').tap();
      await page.evaluate((q) => document.querySelector(q + '[data-hs-act="pick"][data-hunt="millrace_sewer"]').click(), B);
      if (!await wait(page, (q) => { const b = document.querySelector(q + '.hw-hd-tab[data-tab="boss"]'); return !!b && b.getClientRects().length > 0; }, B, 20000)) fails.push('PF-10 CONTROL ' + at + ': no Boss tab');
      else {
        await page.locator(B + '.hw-hd-tab[data-tab="boss"]').tap();
        await wait(page, (q) => { const b = document.querySelector(q + '.bf-go'), c = document.querySelector(q + '.bf-cost.is-why > b'); return !!b && b.disabled && !!c && c.textContent.length > 3; }, B, 9000); await page.waitForTimeout(700);
        await shot(page, 'boss-off-' + w + '-' + lang);
        for (const l of await page.evaluate(TIGHT, B + '.bf-go, ' + B + '.bf-cost > b')) fails.push(at + ': ' + l);
        for (const l of await page.evaluate(LOST, [B + '.bf-go', B + '.bf-cost'])) fails.push(at + ': ' + l);
      }
      await ctx.close();
    }
  }
  /* PF-11: Work's board shows every material of an imbuement whole, its count under it, and what they make (the second party audit, 2026-12-27) */
  if (runs('PF-11')) {
    const make = (e) => {
      TOWN(e);
      for (const k of ['hunt', 'hunt_analyzer', 'hunt_track', 'hunt_events', 'party']) delete e[k];
      e.state = Object.assign({}, e.state, { active_kind: 'idle', active_id: null });
      e.work_day = { cap_ms: 36000000, today_ms: 0, left_ms: 36000000, premium: false };
      const inputs = { magic_essence: 60, bones: 24, wolf_pelt: 12, iron_bar: 4 };
      e.trade_jobs = tradeJobsFixture(e.now, { artificing: 12 });
      e.trade_jobs.recipes = [{ id: 'full_belly_1', name: 'Full Belly', trade: 'artificing', kind: 'imbue', band: 0, face: 'imbue_full_belly_1', r_level: 1, inputs, quote: { ok: false, error: 'short_inputs', item_id: 'wolf_pelt' }, order: { ok: false, error: 'short_inputs', item_id: 'wolf_pelt', lot: 1, max: 0 }, each: { lot: 1, ms: 60000, xp: 60, level: 12, needs: inputs, short: { wolf_pelt: 12, iron_bar: 4 } } }];
      e.inventory = { magic_essence: 14000, bones: 41000 };
    };
    for (const [w, h, lang] of [[393, 659, 'en'], [375, 553, 'pt-BR']]) {
      const at = 'PF-11 ' + w + 'x' + h + ' ' + lang, B = '[data-hs-win="skills-trade"] ';
      const { ctx, page } = await open({ viewport: { width: w, height: h }, touch: true, shippedFonts: true, residue: { coach: { hidden: true } }, mutateEnv: make,
        before: async (pg) => { await NEW(pg); if (lang !== 'en') await pg.addInitScript((l) => localStorage.setItem('hr.lang', l + '@1'), lang); } });
      await wait(page, () => !!document.querySelector('.ph-hearth .hi-medal'));
      await page.locator('.ph-base [data-win="menu"]').tap(); await page.locator('.ph-menu [data-hs-open="skills-trade"]').first().tap();
      if (await wait(page, (q) => !!document.querySelector(q + '.wk-tool[data-trade="artificing"]'), B, 9000)) await page.locator(B + '.wk-tool[data-trade="artificing"]').tap();
      /* the board is the sheet a job's tap raises: unraised it is not drawn, and every box of it reads as nothing */
      if (await wait(page, (q) => !!document.querySelector(q + '.wk-main [data-hs-act="wjob"]'), B, 6000)) await page.locator(B + '.wk-main [data-hs-act="wjob"]').first().tap();
      if (!await wait(page, (q) => document.querySelectorAll(q + '.wk-in').length === 4 && document.querySelector(q + '.wk-in').getClientRects().length > 0, B, 6000)) { await shot(page, 'work-none'); fails.push('PF-11 CONTROL ' + at + ': four materials are not on the board'); }
      else {
        await page.waitForTimeout(700); await shot(page, 'work-' + w + '-' + lang);
        const r = await page.evaluate((q) => {
          const b = document.querySelector(q + '.wk-board'), box = (e) => e.getBoundingClientRect(), room = box(b), all = [...b.querySelectorAll('.wk-in, .wk-out')], out = [];
          for (const e of [...all, ...b.querySelectorAll(':is(.wk-in, .wk-out) > *')]) { const m = box(e); if (m.width && (m.left < room.left - 1 || m.right > room.right + 1)) out.push(e.textContent.slice(0, 20) + ' leaves the board'); }
          all.forEach((x, i) => { for (const y of all.slice(i + 1)) { const m = box(x), n = box(y); if (Math.min(m.right, n.right) - Math.max(m.left, n.left) > 1 && Math.min(m.bottom, n.bottom) - Math.max(m.top, n.top) > 1) out.push(x.textContent + ' over ' + y.textContent); } });
          const seen = all.filter((e) => box(e).top >= room.top - 1 && box(e).bottom <= Math.min(room.bottom, box(document.querySelector(q + '.wk-start')).top) + 1).length;
          return { out, seen };
        }, B);
        for (const l of r.out) fails.push(at + ': ' + l);
        if (r.seen < 5) fails.push(at + ': only ' + r.seen + ' of the four materials and what they make stand whole before the sheet is moved');
        for (const l of await page.evaluate(TIGHT, B + ':is(.wk-in, .wk-out) > :is(b, small, span:not(.ik-sock))')) fails.push(at + ': ' + l);
      }
      await ctx.close();
    }
  }
  if (runs('PF-7')) {
    const { ctx, page, errors } = await open({ viewport: SIZES.upright, touch: true, before: NEW, mutateEnv: TOWN, residue: { coach: { hidden: true } }, answer: { hr_leaderboard: board } });
    await wait(page, () => !!document.querySelector('.ph-hearth .hi-medal'));
    await page.addStyleTag({ content: '.hs-widget.is-alerts { visibility: hidden; }' });   // a notice of the made-up hero's is not what is judged here
    const missing = [];
    for (const [id, press] of WINDOWS) {
      const win = '[data-hs-win="' + id + '"]';
      const at = await page.evaluate((k) => !!document.querySelector('.ph-base [data-win="' + k + '"]'), id) ? '.ph-base [data-win="' + id + '"]' : '.ph-menu [data-hs-open="' + id + '"]';
      if (/ph-menu/.test(at)) await page.locator('.ph-base [data-win="menu"]').tap();
      if (!await wait(page, (q) => !!document.querySelector(q), at, 1500)) { missing.push(id); await page.evaluate(() => document.documentElement.removeAttribute('data-sheet')); continue; }
      await page.locator(at).first().tap();
      if (!await wait(page, (q) => { const e = document.querySelector(q + ' .hs-win-body'); return !!e && e.innerText.trim().length > 12; }, win)) { fails.push('PF-7 ' + id + ' did not open from the menu'); continue; }
      if (press.length) await wait(page, (q) => !!document.querySelector(q), win + ' ' + press[0], 9000);   // a window's own file may still be on its way
      await page.waitForTimeout(700);
      await shot(page, 'upright-20-' + id);
      for (const l of await page.evaluate(LOST, [...FOOT, ...press.map((q) => win + ' ' + q)])) fails.push('PF-7 ' + l);
      const wide = await page.evaluate(WIDER, id === 'inventory' ? win + ' .iv-body' : win), tall = await page.evaluate((q) => document.querySelector(q).getBoundingClientRect().height, win);
      if (wide.length) fails.push('PF-7 ' + id + ': wider than its window: ' + wide.join(', '));
      if (tall < SIZES.upright.height - 190) fails.push('PF-7 ' + id + ' is ' + Math.round(tall) + ' px tall on a page of ' + SIZES.upright.height);
      if (id === 'wiki') {
        const drawn = () => page.evaluate(() => ['.bk-index', '.bk-spread'].map((q) => !!document.querySelector(q).getClientRects().length).join());
        const seen = [await drawn()];
        await page.locator(win + ' .bk-entry-row').nth(1).tap(); await page.waitForTimeout(300);
        seen.push(await drawn());
        const page1 = await page.evaluate(() => { const e = document.querySelector('.bk-spread'); return e.scrollTop === 0 && e.scrollHeight > e.clientHeight; });
        await page.locator(win + ' .bk-back').tap(); await page.waitForTimeout(300);
        seen.push(await drawn());
        if (seen.join(' ') !== 'true,false false,true true,false' || !page1) fails.push('PF-7 the Book is not a list, then one page from its top, then the list: ' + seen.join(' ') + ' ' + page1);
        /* on its side the list takes the whole page: it stood on half of it beside nothing (Safari walk, 2027-01-01) */
        await page.setViewportSize(SIZES.sideways); await page.waitForTimeout(700); await shot(page, 'side-20-wiki');
        const part = await page.evaluate(() => document.querySelector('.bk-index').getBoundingClientRect().width / document.querySelector('.bk-pages').getBoundingClientRect().width);
        if (part < .7) fails.push('PF-7 on its side the Book\'s list takes ' + Math.round(part * 100) + '% of the page');
        await page.setViewportSize(SIZES.upright); await page.waitForTimeout(500);
      }
      if (id === 'honor') {
        /* the three on the podium keep to their own lines: "XP" stood on 4th place (2027-01-02) */
        const podium = () => page.evaluate(() => { const box = document.querySelector('.so-top3'), low = box.getBoundingClientRect().bottom; return !box.querySelector('span') || [...box.querySelectorAll('span')].some((e) => e.getBoundingClientRect().bottom > low + 1); });
        if (await podium()) fails.push('PF-7 the podium\'s totals hang over 4th place');
        await page.setViewportSize(SIZES.sideways); await page.waitForTimeout(700); await shot(page, 'side-20-' + id);
        if (await podium()) fails.push('PF-7 on its side the podium\'s totals hang over 4th place');
        const low = await page.evaluate(() => [...document.querySelectorAll('.so-lb-b')].filter((e) => e.getClientRects().length && e.getBoundingClientRect().height < 36).map((e) => e.textContent));
        if (low.length) fails.push('PF-7 on its side a board is too low for a thumb: ' + low.join(', '));
        await page.setViewportSize(SIZES.upright); await page.waitForTimeout(500);
      }
      await page.locator('.ph-hearth').tap(); await page.waitForTimeout(250);
    }
    if (missing.length) fails.push('PF-7 the menu holds no ' + missing.join(', '));
    const wrong = errors.filter((e) => /pageerror/.test(e));
    if (wrong.length) fails.push('PF-7 the page threw ' + wrong[0]);
    await ctx.close();
  }
  if (runs('PF-8')) {
    const { ctx, page, errors } = await open({ viewport: SIZES.upright, touch: true, before: NEW, mutateEnv: (e) => { e.hunt.hunt_id = 'millrace_sewer';
      /* the lesson a fight still brings (repair 4, 2026-12-31): Low Stamina, which stays until its Got It */
      e.stamina = { ms: 20 * 60000, max_ms: 43200000, at: new Date().toISOString(), hunting: true }; } });
    const say = async (what, qs) => { for (const l of await page.evaluate(LOST, qs)) fails.push('PF-8 ' + what + ': ' + l); };
    const tap = async (q) => { await page.locator(q).first().tap({ timeout: 15000 }); await page.waitForTimeout(700); };
    if (!await wait(page, () => !!document.querySelector('.ph-hearth .hi-medal') && !!document.querySelector('.hs-pointer:not(.is-min)'))) fails.push('PF-8 no lesson came with the fight');
    else {
      await page.waitForTimeout(600);
      await shot(page, 'upright-30-lesson');
      await say('the lesson', ['.hs-pointer:not(.is-min)']);
      /* over a hero's sheet the card stands at the top, where a notice does: the notice waits */
      const heard = await page.evaluate(() => { const r = document.documentElement, was = r.getAttribute('data-sheet'), e = document.querySelector('.hs-widget.is-alerts'); r.setAttribute('data-sheet', 'hero'); const v = e ? getComputedStyle(e).visibility : 'none'; if (was) r.setAttribute('data-sheet', was); else r.removeAttribute('data-sheet'); return v; });
      if (heard !== 'hidden') fails.push('PF-8 a notice stands over the lesson of a hero\'s sheet: ' + heard);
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
        const to = (q) => { const el = document.querySelector(q), at = el && standFor(document, el); return !el ? q + ' is not in the page' : !at ? 'nothing' : (['ph-face', 'ph-box'].find((c) => at.classList.contains(c)) || at.getAttribute('data-win') || at.getAttribute('data-ph')) + (at.hasAttribute('data-bar') ? '+bar' : ''); };
        return ['[data-hs-widget="action-bar"] .hb-slot', '.hs-launchers [data-hs-open="hunts"]', '[data-hs-widget="hunt-topbar"] [data-hs-act="leave"]'].map(to).join();
      });
      if (leads !== 'ph-face+bar,menu,leave') fails.push('PF-8 the ring of a hidden control stands on: ' + leads);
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
      if (!await wait(page, () => !!document.querySelector('[data-hs-win="configure-action"] .cfa-list'))) { await shot(page, 'upright-32-none'); fails.push('PF-8 a slot did not open Configure Action'); }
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
  /* PF-12: Loadouts, Heroes and Configure Action, opened as a player opens them (audit 131, 2026-12-27), at the smallest phone too and in the longer languages */
  if (runs('PF-12')) for (const [lang, viewport] of [['en-US', SIZES.upright], ['pt-BR', { width: 375, height: 553 }], ['pl-PL', SIZES.upright]]) {
    const at = lang + ' ' + viewport.width;
    const { ctx, page, errors } = await open({ viewport, touch: true, shippedFonts: true, residue: { coach: { hidden: true } }, mutateEnv: FOUR,
      before: async (pg) => { await NEW(pg); await pg.addInitScript((l) => localStorage.setItem('hr.lang', l + '@1'), lang); } });
    const tap = async (q) => { await page.locator(q).first().tap({ timeout: 15000 }); await page.waitForTimeout(700); };
    const look = async (what, root, parts, whole) => {
      for (const w of await page.evaluate(WIDER, root)) fails.push('PF-12 ' + at + ' ' + what + ': cut at the right: ' + w);
      for (const o of await page.evaluate(OVER, parts)) fails.push('PF-12 ' + at + ' ' + what + ': ' + o);
      for (const l of await page.evaluate(LOST, whole)) fails.push('PF-12 ' + at + ' ' + what + ': ' + l);
    };
    if (!await wait(page, () => !!document.querySelector('.ph-face'))) { fails.push('PF-12 CONTROL ' + at + ': no heroes'); await ctx.close(); continue; }
    await page.waitForTimeout(600);
    await tap('.ph-base [data-win="menu"]'); await tap('.ph-menu [data-hs-open="hunts"]');
    await wait(page, () => document.querySelectorAll('[data-hs-win="hunts"] .hw-hunt').length > 1);
    await tap('[data-hs-win="hunts"] .hs-back'); await page.locator('[data-hs-win="hunts"] .hw-hunt').nth(1).tap(); await wait(page, () => !!document.querySelector('.hd-guide'));
    await tap('[data-hs-act="to-ready"]'); await tap('.rdy-loadouts [data-hs-act="go-prep"]');
    if (!await wait(page, () => !!document.querySelector('.ld .ld-gear > *'))) fails.push('PF-12 CONTROL ' + at + ': Loadouts did not open');
    else {
      await page.waitForTimeout(500);
      await shot(page, 'upright-40-loadouts-' + lang);
      await look('Loadouts', '.ld', ['.ld-head > *', '.ld-gear > *', '.ld-grp', '.ld-edits > *', '.ld-rules > *'], ['.ld-foot > button']);
      await tap('.ph-hearth');
    }
    /* the one way to Heroes in this look is a Rename the moderators asked for (iron-rename.js), so it is opened by the app's own press */
    await page.evaluate(() => { const b = document.createElement('button'); b.setAttribute('data-app', 'all'); document.querySelector('.ph').appendChild(b); b.click(); b.remove(); });
    if (!await wait(page, () => !!document.querySelector('.hz-list > .hz-row .hz-name') && !!document.querySelector('.hz-pane .ik-row'))) fails.push('PF-12 CONTROL ' + at + ': Heroes did not open');
    else {
      await page.waitForTimeout(500);
      await shot(page, 'upright-41-heroes-' + lang);
      await look('Heroes', '.hz', ['.hz-row .hz-who', '.hz-row > .hz-bars', '.hz-row > .hz-acts', '.hz-head', '.hz-side > .ik-tabs', '.hz-pane'], ['.hz-list > .hz-row:first-child .hz-pick']);
      const tall = await page.evaluate(() => Math.round(document.querySelector('.hz').clientHeight)), first = await page.evaluate(() => Math.round(document.querySelector('.hz-row .hz-who').getBoundingClientRect().width));
      if (tall < viewport.height / 2 || first < 120) fails.push('PF-12 ' + at + ' Heroes: the page stands ' + tall + ' px tall, a hero has ' + first + ' px for its name');
      /* on its side too every name, and every line under it, is whole (2027-01-02: "Al...", "Br...") */
      await page.setViewportSize(SIZES.sideways); await page.waitForTimeout(700); await shot(page, 'side-41-heroes-' + lang);
      const short = await page.evaluate(() => [...document.querySelectorAll('.hz-row:not(.is-shut) .hz-who :is(b, span, p, a, button)')].filter((e) => e.getClientRects().length && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline').map((e) => e.textContent.trim()));
      if (short.length) fails.push('PF-12 ' + at + ' Heroes on its side: cut short: ' + short.join(', '));
      for (const o of await page.evaluate(OVER, ['.hz-row .hz-who', '.hz-row > .hz-bars', '.hz-row > .hz-acts'])) fails.push('PF-12 ' + at + ' Heroes on its side: ' + o);
      await page.setViewportSize(viewport); await page.waitForTimeout(500);
      await tap('.ph-hearth');
    }
    await tap('.ph-face'); await page.locator('.hi-bar .hb-slot:not(.is-shut)').first().tap(); await page.waitForTimeout(500);
    if (!await page.evaluate(() => !!document.querySelector('[data-hs-win="configure-action"]'))) await tap('.hi-menu [data-x="edit"]');
    if (!await wait(page, () => !!document.querySelector('[data-hs-win="configure-action"] .cfa-list .cfa-ab'))) fails.push('PF-12 CONTROL ' + at + ': Configure Action did not open');
    else {
      await page.waitForTimeout(500);
      await shot(page, 'upright-42-action-' + lang);
      await look('Configure Action', '[data-hs-win="configure-action"]', ['.cfa-tabs > *'], ['.cfa-tabs button', '.cfa-foot > button']);
      const cut = await page.evaluate(() => [...document.querySelectorAll('.cfa-ab :is(b, small)')].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent.trim()));
      if (cut.length) fails.push('PF-12 ' + at + ' Configure Action: cut short: ' + cut.join(', '));
    }
    const wrong = errors.filter((e) => /pageerror/.test(e));
    if (wrong.length) fails.push('PF-12 the page threw ' + wrong[0]);
    await ctx.close();
  }
  /* PF-15: a list has its page, and a tap raises the details from the foot (phone-more.js; Tyler's yes to pictures 1 to 5, 2026-12-27) */
  if (runs('PF-15')) for (const viewport of [SIZES.upright, { width: 375, height: 553 }]) {
    const at = 'PF-15 ' + viewport.width + 'x' + viewport.height;
    const { ctx, page, errors } = await open({ viewport, touch: true, before: NEW, residue: { coach: { hidden: true } }, mutateEnv: (e) => { TOWN(e); FOUR(e); e.inventory = { ...e.inventory, magic_essence: 14000, bones: 41000 }; e.trade_jobs = tradeJobsFixture(e.now, { cooking: 12 });
      e.shop = { offers: ['copper_ring', 'banded_signet'].map((item) => ({ offer: 'gear.' + item, item, kind: 'gear', price: 180 })), bids: { bones: 2 } }; } });
    await wait(page, () => !!document.querySelector('.ph-hearth .hi-medal'));
    await page.addStyleTag({ content: '.hs-widget.is-alerts { visibility: hidden; }' });
    const seen = (q) => page.evaluate((k) => { const e = document.querySelector(k); if (!e || !e.getClientRects().length) return null; const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round); }, q);
    const says = async (what, qs) => { for (const l of await page.evaluate(LOST, qs)) fails.push(at + ' ' + what + ': ' + l); };
    const list = async (id, steps, opener, side, press) => {
      const win = '[data-hs-win="' + id + '"] ';
      if (id !== 'configure-action') { await page.locator('.ph-base [data-win="menu"]').tap(); await page.locator('.ph-menu [data-hs-open="' + id + '"]').first().tap(); }
      for (const q of steps) { if (!await wait(page, (k) => !!document.querySelector(k), win + q, 9000)) break; await page.waitForTimeout(400); await page.locator(win + q).first().tap(); }
      if (!await wait(page, (k) => !!document.querySelector(k), win + opener, 9000)) { await shot(page, 'more-none-' + id); fails.push(at + ' CONTROL ' + id + ': nothing to tap in its list'); return; }
      await page.waitForTimeout(500);
      /* the Shop's counter says what the party holds while nothing is picked, so there the sheet itself is asked for */
      const up = async () => (id === 'shop' ? page.evaluate(() => document.documentElement.hasAttribute('data-ph-more')) : seen(win + side));
      if (await up()) fails.push(at + ' ' + id + ': its details stand beside the list before a tap');
      await says(id, FOOT);
      await page.locator(win + opener).first().tap(); await page.waitForTimeout(700);
      await shot(page, 'more-' + id + '-' + viewport.width);
      const box = await seen(win + side);
      if (!box || box[0] !== 0 || box[2] !== viewport.width || box[3] !== viewport.height || box[1] < 40) fails.push(at + ' ' + id + ': a tap does not raise its details across the page from its foot: ' + JSON.stringify(box));
      else {
        for (const w of await page.evaluate(WIDER, win + side)) fails.push(at + ' ' + id + ': wider than its details: ' + w);
        if (press) await says(id + '\'s details', [win + press]);
        await page.touchscreen.tap(viewport.width / 2, 20); await page.waitForTimeout(400);
        if (await up()) fails.push(at + ' ' + id + ': a tap above its details leaves them up');
        if (!await seen(win.trim())) fails.push(at + ' ' + id + ': a tap above its details closed the page too');
      }
      if (id === 'shop' && await page.evaluate((q) => !!document.querySelector(q), win + '.sp-left [aria-pressed="true"]')) fails.push(at + ' shop: the ware stays picked with its details away');
      /* an ability picked and not saved is asked about first, as on a computer */
      if (id === 'configure-action') { await page.locator(win + opener).first().tap(); await page.waitForTimeout(300); const undo = page.locator(win + '.cfa-foot [data-x="cancel"]'); if (await undo.count()) await undo.first().tap(); await page.waitForTimeout(300); }
      if (await seen(win.trim())) { await page.locator('.ph-hearth').tap({ force: true }); await page.waitForTimeout(300); }
      if (await seen(win.trim())) { await shot(page, 'more-stays-' + id); fails.push(at + ' ' + id + ': the Hearth did not go home'); }
    };
    await list('market', ['[data-tab="sell"]'], '.mk-lr[role="option"]', '.mk-ctr');
    await list('skills-trade', [], '.wk-job', '.wk-board', '.wk-start');
    await list('shop', [], '.sp-left [data-hs-act="ware"]', '.sp-counter');
    await page.locator('.ph-face').first().tap(); await page.locator('.hi-bar .hb-slot:not(.is-shut)').first().tap(); await page.waitForTimeout(500);
    if (!await page.evaluate(() => !!document.querySelector('[data-hs-win="configure-action"]'))) await page.locator('.hi-menu [data-x="edit"]').first().tap();
    await list('configure-action', [], '.cfa-ab', '.cfa-side', '.cfa-foot > .hw-primary');
    /* the lesson that shuts a page rings the Hearth: the X it rings on a computer is not drawn here */
    const rings = await page.evaluate(async () => {
      const url = performance.getEntriesByType('resource').map((e) => e.name).find((n) => /shell\/iron-steps\.js/.test(n)), m = await import(url || '/src/shell/iron-steps.js');
      const row = { id: 'talents', z: 1 }, wm = { rows: () => [row], top: () => row, topId: () => 'talents', isOpen: () => false, openIds: () => ['talents'] };
      return m.stepCard({ doc: document, wm, character: {} }, { id: 'go_below' }).rings;
    });
    if (rings.join() !== '.ph-hearth') fails.push(at + ' a lesson that says to close Talents rings ' + rings);
    const wrong = errors.filter((e) => /pageerror/.test(e));
    if (wrong.length) fails.push(at + ': the page threw ' + wrong[0]);
    await ctx.close();
  }
  /* PF-16: the same pages with the phone on its side: nothing runs off, and the Market still shows goods */
  if (runs('PF-16')) for (const lang of ['en', 'pl-PL']) {
    const { ctx, page } = await open({ viewport: lang === 'en' ? SIZES.sideways : { width: 667, height: 375 }, touch: true, shippedFonts: true, before: async (pg) => { await NEW(pg); if (lang !== 'en') await pg.addInitScript((l) => localStorage.setItem('hr.lang', l + '@1'), lang); }, residue: { coach: { hidden: true } }, mutateEnv: (e) => { TOWN(e); FOUR(e); for (const m of e.party.members) m.level = 71; } });
    await wait(page, () => !!document.querySelector('.ph-hearth .hi-medal'));
    await page.addStyleTag({ content: '.hs-widget.is-alerts { visibility: hidden; }' });
    for (const [id, qs] of [['hunt-party', ['.so-field-do', '.so-foot > button']], ['friends', ['.so-field-do', '.so-link > button']], ['clan', ['.so-field-do']], ['market', ['.mk-tools button', '.mk-tools > .ik-search']]]) {
      const win = '[data-hs-win="' + id + '"] ';
      await page.locator('.ph-base [data-win="menu"]').tap(); await page.locator('.ph-menu [data-hs-open="' + id + '"]').first().tap();
      if (!await wait(page, (q) => !!document.querySelector(q), win + qs[0], 9000)) { fails.push('PF-16 CONTROL ' + id + ' did not open'); continue; }
      await page.waitForTimeout(600); await shot(page, 'sideways-30-' + id + '-' + lang);
      if (id === 'hunt-party') for (const n of await page.evaluate(() => [...document.querySelectorAll('.so-seat-n > span:first-child')].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent))) fails.push('PF-16 ' + lang + ' a hero\'s name is cut: ' + n);
      for (const l of await page.evaluate(LOST, qs.map((q) => win + q))) fails.push('PF-16 ' + l);
      const room = id === 'market' ? await page.evaluate(() => Math.round(document.querySelector('.mk-leaves').getBoundingClientRect().height)) : 200;
      if (room < 140) fails.push('PF-16 the Market has ' + room + ' px for its goods');
      await page.locator('.ph-hearth').tap(); await page.waitForTimeout(250);
    }
    await ctx.close();
  }
  /* PF-17: the longer languages in a hunt, on the smallest phone (looked at by eye 2026-12-27) */
  if (runs('PF-17')) for (const lang of ['pt-BR', 'pl-PL']) {
    const at = 'PF-17 ' + lang;
    const { ctx, page } = await open({ viewport: { width: 375, height: 553 }, touch: true, shippedFonts: true, residue: { coach: { hidden: true } },
      mutateEnv: (e) => { const { hunt, hunt_analyzer, hunt_track, hunt_events, state } = e; TOWN(e); FOUR(e); Object.assign(e, { hunt, hunt_analyzer, hunt_track, hunt_events, state, training: YARD, bank: {} });
        Object.assign(e.depot, { reserved: 0, next: { chest: STORAGE_CHESTS[1].id, can_build: true }, in: {}, names: {} }); e.account = { ...e.account, bank: e.bank, depot: e.depot }; },
      before: async (pg) => { await NEW(pg); await pg.addInitScript((l) => localStorage.setItem('hr.lang', l + '@1'), lang); } });
    if (!await wait(page, () => !!document.querySelector('.ph-strip[data-doing="hunt"] .ph-acts > button'))) { fails.push(at + ' CONTROL: no hunt in the box'); await ctx.close(); continue; }
    await page.waitForTimeout(600); await shot(page, 'tongue-hunt-' + lang);
    const tight = async (what, q, least) => {
      if (await page.locator(q).filter({ visible: true }).count() < least) fails.push(at + ' CONTROL ' + what + ': fewer than ' + least + ' to look at');
      for (const l of await page.evaluate(TIGHT, q)) fails.push(at + ' ' + what + ': ' + l);
    };
    await tight('the box', '.ph-acts > button', 3);
    for (const l of await page.evaluate(() => [...document.querySelectorAll('.ph-acts > button')].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent))) fails.push(at + ' the box: over its frame: ' + l);
    await page.setViewportSize(SIZES.sideways); await page.waitForTimeout(900); await shot(page, 'tongue-hunt-side-' + lang); await tight('the box on its side', '.ph-acts > button', 3);
    for (const l of await page.evaluate(() => { const d = document.querySelector('.ph-figs dd'); d.textContent = '1.234.567'; return [...document.querySelectorAll('.ph-acts > button, .ph-figs > div')].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent); })) fails.push(at + ' the box on its side: over its frame: ' + l);
    if (await page.evaluate(() => { const n = document.querySelector('.hw-alert'), b = document.querySelector('.ph-box').getBoundingClientRect(); return !!n && n.getBoundingClientRect().right > b.left; })) fails.push(at + ' the box on its side: a notice lies over it');
    await page.setViewportSize({ width: 375, height: 553 }); await page.waitForTimeout(600);
    for (const l of await page.evaluate(() => {
      const r = [...document.querySelectorAll('.ph-nav > span')].map((e) => e.getBoundingClientRect()).sort((a, b) => a.left - b.left), b = document.querySelector('.ph-place > b');
      return [...r.slice(1).flatMap((x, i) => x.left - r[i].right < 2 ? ['two words of the bottom touch'] : []), ...(b.scrollWidth > b.clientWidth + 1 ? ['the ground\'s name is cut: ' + b.textContent] : [])];
    })) fails.push(at + ': ' + l);
    for (const [id, q, least] of [['settings', '.si-foot > button', 1], ['storage', '.stg-foot > button', 1], ['hunt-party', '.so-foot > button', 2], ['skills-trade', '.wk-after button', 1]]) {
      const win = '[data-hs-win="' + id + '"] ';
      await page.locator('.ph-base [data-win="menu"]').tap(); await page.locator('.ph-menu [data-hs-open="' + id + '"]').first().tap();
      if (!await wait(page, (s) => !!document.querySelector(s), win + q, 9000)) { fails.push(at + ' CONTROL ' + id + ' did not open'); continue; }
      await page.waitForTimeout(500); await shot(page, 'tongue-' + id + '-' + lang);
      await tight(id, win + q, least);
      if (id === 'storage') await tight('Storage\'s tools', win + '.stg-find > button', 2);
      for (const w of await page.evaluate((s) => [...document.querySelectorAll(s)].filter((e) => e.getClientRects().length && e.getBoundingClientRect().right > innerWidth).map((e) => e.textContent.trim()), win + q + ', ' + win + '.stg-find > *')) fails.push(at + ' ' + id + ': off the page: ' + w);
      if (id === 'skills-trade' && await page.evaluate((w) => [...document.querySelectorAll(w + '.wk-rack, ' + w + '.wk-main')].some((e) => getComputedStyle(e).display !== 'none'), win)) fails.push(at + ': in a hunt Work shows its jobs under what the hunt needs');
      await page.locator('.ph-hearth').tap(); await page.waitForTimeout(250);
    }
    await ctx.close();
  }
  /* PF-13: town, an item's details, and a training from its page to the box */
  if (runs('PF-13')) for (const viewport of [SIZES.upright, { width: 375, height: 553 }]) {
    const at = 'PF-13 ' + viewport.width + 'x' + viewport.height;
    const { ctx, page, s, errors } = await open({ viewport, touch: true, before: NEW, residue: { coach: { hidden: true } }, mutateEnv: (e) => { TOWN(e); RESTS(e); e.training = YARD; } });
    const tap = async (q) => { await page.locator(q).first().tap({ timeout: 15000 }); await page.waitForTimeout(600); };
    const say = async (what, qs) => { for (const l of await page.evaluate(LOST, qs)) fails.push(at + ' ' + what + ': ' + l); };
    if (!await wait(page, () => !!document.querySelector('.ph-strip[data-doing="rest"]'))) { fails.push(at + ': the box never said the hero is in town'); await ctx.close(); continue; }
    await page.waitForTimeout(400);
    await shot(page, 'town-1-' + viewport.width);
    await say('town', ['.ph-strip [data-win="hunts"]', '.ph-strip [data-win="training"]', '.ph-strip [data-win="skills-trade"]']);
    await tap('.ph-base [data-win="inventory"]');
    await tap('[data-hs-win="inventory"] .hw-pocket[data-item]');
    const over = () => page.evaluate(() => { const e = document.querySelector('.iv-item.is-on'), r = e && e.getBoundingClientRect(); return r ? { bottom: Math.round(r.bottom), wide: Math.round(r.width) } : null; });
    const up = await over();
    await shot(page, 'town-2-item-' + viewport.width);
    if (!up || up.bottom < viewport.height - 1 || up.wide < viewport.width - 2) fails.push(at + ': an item\'s details do not stand on the foot, across the page: ' + JSON.stringify(up));
    await page.touchscreen.tap(viewport.width / 2, 20); await page.waitForTimeout(400);
    if (await over()) fails.push(at + ': a tap off the item\'s details left them up');
    await tap('.ph-hearth');
    await tap('.ph-strip [data-win="training"]');
    if (!await wait(page, () => !!document.querySelector('[data-hs-win="training"] .tr'))) fails.push(at + ': Train did not open the Training page');
    await say('Training', FOOT);
    TRAINS(s.env); await pushEnvelope(page, s);
    if (!await wait(page, () => !!document.querySelector('.ph-strip[data-doing="train"]') && !document.querySelector('[data-hs-win="training"]:not(.is-leaving)'), null, 3000)) fails.push(at + ': a training that started left its page up, or the box does not show it');
    else { await page.waitForTimeout(400); await shot(page, 'town-3-training-' + viewport.width); await say('training', ['.ph-strip [data-ph="report"]', '.ph-strip [data-ph="leave"]']); }
    const wrong = errors.filter((e) => /pageerror/.test(e));
    if (wrong.length) fails.push(at + ': the page threw ' + wrong[0]);
    await ctx.close();
  }
  /* PF-18: a report's heroes are whole, in the plain look and in the widest. Three more stand beside the one the envelope has, and the first report's party to come is shown: the page's own markup, so its rules lay them out */
  if (runs('PF-18')) for (const [look, viewport] of [['outfit_pyre_sworn_scythe', SIZES.upright], ['outfit_knight', { width: 375, height: 553 }], ['outfit_pyre_sworn_scythe', SIZES.sideways]]) {
    const at = 'PF-18 ' + look + ' ' + viewport.width + 'x' + viewport.height, R = '[data-hs-win="hunt-summary"] ';
    const { ctx, page } = await open({ viewport, touch: true, shippedFonts: true, before: async (pg) => { await NEW(pg); await wearing(pg, look); }, residue: { coach: { hidden: true }, huntSummaries: [{ id: '00000000-0000-4000-a000-0000000000c4', hunt: 'mill_cellar', at: Date.now() - 60000, ms: 3600000, kills: 5, xp: 10, gold: 1, dealt: 1964, taken: 212, loot: [['rat_tail', 38]] }] }, mutateEnv: (e) => { IDLE(e);
      e.pieces = { sell_left: 60, give_left: 5, auto_open: false, pieces: [{ id: '16666666-6666-4666-8666-666666666666', base: 'apprentice_helmet', slot: 'helmet', rarity: 'rare', found_by: 0, at_ms: Date.now(), unopened: true }] }; } });
    await wait(page, () => !!document.querySelector('.ph-strip[data-doing="rest"]')); await page.waitForTimeout(400);
    await page.evaluate(() => { const b = document.querySelector('.ph-ready'); (b.hidden ? document.querySelector('.ph-base [data-win="inventory"]') : b).click(); }); await page.waitForTimeout(900);
    if (!await page.evaluate((q) => !!document.querySelector(q), R)) await page.evaluate(() => document.querySelector('[data-hs-win="inventory"] [data-hs-act="rare-square"]:not([hidden])').click());
    if (!await wait(page, (q) => { const c = document.querySelector(q + '.rr-heroes canvas'); return !!c && c.width === 64 && !!c.getClientRects().length; }, R)) { fails.push(at + ' CONTROL: no hero in the Hunt Report'); await ctx.close(); continue; }
    await page.waitForTimeout(1000);
    for (const scene of ['alone', 'four', 'weighed', 'to-come']) {
      await page.evaluate(([q, scene]) => {
        /* a copy of the stage, so the game's next repaint does not put the scene back */
        const own = document.querySelector(q + '.rr:not([data-copy])'), src = own.querySelector('.rr-heroes canvas'), rr = own.cloneNode(true); for (const e of document.querySelectorAll('[data-copy]')) e.remove();
        rr.setAttribute('data-copy', ''); rr.style.display = ''; own.style.display = 'none'; own.after(rr);
        const list = rr.querySelector('.rr-heroes'), facts = rr.querySelector('.rr-facts'), row = rr.querySelector('.rr-row'), party = rr.querySelector('.rn-party');
        const figure = (to) => { to.width = src.width; to.height = src.height; to.toggleAttribute('data-wide', src.hasAttribute('data-wide')); to.setAttribute('data-so-sprite', ''); to.getContext('2d').drawImage(src, 0, 0); };
        if (scene === 'four' || scene === 'weighed') { rr.classList.remove('is-alone'); for (let i = 0; i < 3; i++) { list.append(list.firstElementChild.cloneNode(true)); facts.append(facts.firstElementChild.cloneNode(true)); } }
        if (scene === 'weighed') { rr.querySelector('.rr-sheet').classList.add('is-inked'); row.classList.add('is-weighed'); }
        if (scene === 'to-come') { row.hidden = true; party.hidden = false; party.querySelector('.rn-stand').innerHTML = '<li><canvas></canvas><span>Tank</span></li>'.repeat(4); }
        rr.querySelectorAll('.rr-heroes canvas, .rn-stand canvas').forEach(figure);
        (scene === 'to-come' ? party : row).scrollIntoView({ block: 'start' });
      }, [R, scene]);
      await page.waitForTimeout(150); await shot(page, 'whole-' + scene + '-' + viewport.width);
      const got = await page.evaluate(MEASURE), bad = got.bad.filter((l) => /rr-heroes|is-sel|rn-stand|> canvas/.test(l) && !/AF-4 .*(rr-presses|hsum-foot)/.test(l));
      const lay = await page.evaluate(([q, to]) => { const all = [...document.querySelectorAll(q + (to ? '.rn-stand canvas' : '.rr-heroes canvas'))].filter((e) => e.getClientRects().length).map((e) => e.getBoundingClientRect());
        return { n: all.length, thin: all.filter((r) => Math.abs(r.width / r.height - 64 / 60) > 0.03).length, named: [...document.querySelectorAll(q + '.rr-heroes > li')].filter((li) => { const c = li.querySelector('canvas'), b = li.querySelector('b'); if (!c.getClientRects().length || b.getBoundingClientRect().top > c.getBoundingClientRect().top + 40) return false; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let y = 0; while (y < c.height && !d.slice(y * c.width * 4, (y + 1) * c.width * 4).some((v, i) => i % 4 === 3 && v > 40)) y++; const r = c.getBoundingClientRect(); return r.top + y * r.height / c.height < b.getBoundingClientRect().bottom - 2; }).length, figs: [...document.querySelectorAll(q + '.rp-figs dt')].filter((e) => e.scrollWidth > e.clientWidth + 1).length, press: [...document.querySelectorAll(q + '.rn-tell > *')].filter((e) => e.getClientRects().length && e.getBoundingClientRect().right > innerWidth).length, off: all.filter((r) => r.left + r.width * 0.2 < 0 || r.right - r.width * 0.17 > innerWidth + 1).length, feet: new Set(all.map((r) => Math.round(r.bottom))).size }; }, [R, scene === 'to-come']);
      if (bad.length || lay.thin || lay.off || lay.press || lay.figs || lay.named || lay.n !== (scene === 'alone' ? 1 : 4) || (/to-come|weighed/.test(scene) && lay.feet > 1)) fails.push(at + ' ' + scene + ': ' + JSON.stringify(lay) + ' ' + bad.join(', '));
    }
    await ctx.close();
  }
  /* PF-19: beside its picture the next Keeper's name had 46 px, and was cut in every language (an outside checker, 2027-01-01) */
  if (runs('PF-19')) for (const lang of ['en', 'pt-BR', 'pl-PL']) {
    const { ctx, page } = await open({ viewport: SIZES.sideways, touch: true, shippedFonts: true, before: async (pg) => { await NEW(pg); if (lang !== 'en') await pg.addInitScript((l) => localStorage.setItem('hr.lang', l + '@1'), lang); }, mutateEnv: world({ paid: 30 }), residue: { coach: { hidden: true } } });
    await wait(page, () => !!document.querySelector('.ph-hearth .hi-medal'));
    if (!await wait(page, () => !document.querySelector('.idoor') && [...document.querySelectorAll('.ph-strip .ph-acts > [data-pic]')].some((e) => e.getClientRects().length), null, 12000)) fails.push('PF-19 ' + lang + ' CONTROL: the town\'s presses never came');
    await page.waitForTimeout(400); await shot(page, 'side-21-town-' + lang);
    /* three presses in the box, as a party the Tower is open to has */
    const tight = await page.evaluate(() => { const box = document.querySelector('.ph-strip .ph-acts'), own = [...box.querySelectorAll('[data-pic]')].filter((e) => e.getClientRects().length); while (own.length < 3) { const c = own[0].cloneNode(true); c.setAttribute('data-copy', ''); box.append(c); own.push(c); }
      const out = [...document.querySelectorAll('.ph-strip .ph-acts > [data-pic]')].filter((e) => e.getClientRects().length).filter((e) => { const r = document.createRange(); r.selectNodeContents(e); const t = r.getBoundingClientRect(), b = e.getBoundingClientRect(); return t.left < b.left + 3 || t.right > b.right - 3; }).map((e) => e.textContent); document.querySelectorAll('.ph-acts > [data-copy]').forEach((e) => e.remove()); return out; });
    if (tight.length) fails.push('PF-19 ' + lang + ': a word runs onto its press\'s border: ' + tight.join(', '));
    /* the last ground of the list is far above this party: its warning's facts stand whole ("Wysokie" read "Wys" in Polish) */
    await page.locator('.ph-base [data-win="menu"]').tap(); await page.waitForTimeout(400);
    await page.evaluate(() => document.querySelector('.ph-menu [data-hs-open="hunts"]').click());
    await wait(page, () => !!document.querySelector('.hw-hunt-list .hw-hunt')); await page.waitForTimeout(500);
    await page.evaluate(() => [...document.querySelectorAll('.hw-hunt-list .hw-hunt')].pop().click()); await page.waitForTimeout(700); await shot(page, 'side-22-hard-' + lang);
    const warns = await page.evaluate(() => { const box = document.querySelector('.hf-threat'), r = box.getBoundingClientRect(); return box.hidden || !r.width ? null : [...box.querySelectorAll('.hf-threat-rows b')].filter((e) => e.getClientRects().length && e.getBoundingClientRect().right > r.right).map((e) => e.textContent); });
    if (!warns) fails.push('PF-19 ' + lang + ' CONTROL: a ground far above the party has no warning'); else if (warns.length) fails.push('PF-19 ' + lang + ': the warning is cut: ' + warns.join(', '));
    await page.locator('.ph-base [data-win="menu"]').tap(); await page.waitForTimeout(400);
    await page.evaluate(() => { const b = document.querySelector('.ph-menu [data-hs-open="tower"]'); if (b) b.click(); });
    if (!await wait(page, () => { const e = document.querySelector('.bt-nk > h3'); return !!e && e.getClientRects().length > 0; }, null, 9000)) fails.push('PF-19 ' + lang + ' CONTROL: the Tower shows no next Keeper');
    else {
      await page.evaluate(() => document.querySelector('.bt-keeper').scrollIntoView({ block: 'start' })); await page.waitForTimeout(400); await shot(page, 'side-21-tower-' + lang);
      const cut = await page.evaluate(() => ['.bt-nk > h3', '.bt-nk > p', '.bt-rw b'].flatMap((q) => [...document.querySelectorAll(q)]).filter((e) => e.getClientRects().length && (e.scrollWidth > e.clientWidth + 1 || e.getBoundingClientRect().right > e.closest('.bt-keeper').getBoundingClientRect().right)).map((e) => e.textContent));
      if (cut.length) fails.push('PF-19 ' + lang + ' is cut at the right: ' + cut.join(', '));
    }
    await ctx.close();
  }
  /* PF-20: Stop Job goes, and the room it took goes with it: a computer keeps it until the pointer leaves, and a finger already has (an outside checker, 2027-01-01) */
  if (runs('PF-20')) {
    const H = '[data-hs-win="hunts"] ', at = 'PF-20 ';
    const { ctx, page, s } = await open({ viewport: SIZES.sideways, touch: true, shippedFonts: true, before: NEW, residue: { coach: { hidden: true } }, mutateEnv: (e) => { TOWN(e); RESTS(e); e.danger = { risk: 'bold', held: { millrace_sewer: 12 }, limit: 50, rooms: {}, playing: null };
      e.trade_jobs = tradeJobsFixture(e.now); e.trade_jobs.job = { id: '33333333-3333-4333-8333-333333333333', recipe: 'chop_normal', count: 10, level: 3, started_at: e.now, ends_at: new Date(Date.parse(e.now) + 4 * HOUR).toISOString(), attempt_ms: 1440000, due: false }; } });
    s.onCall = (name) => { if (name === 'hr_trade_job_end') s.env.trade_jobs.job = null; };
    await wait(page, () => !document.querySelector('.idoor') && !!document.querySelector('.ph-hearth .hi-medal')); await page.waitForTimeout(400);
    await page.locator('.ph-base [data-win="menu"]').tap(); await page.waitForTimeout(400); await page.locator('.ph-menu [data-hs-open="hunts"]').first().tap();
    await wait(page, () => !!document.querySelector('.hw-hunt[data-hunt="millrace_sewer"]')); await page.evaluate(() => document.querySelector('.hw-hunt[data-hunt="millrace_sewer"]').click()); await page.waitForTimeout(600);
    const stop = H + '.hw-enter-holds [data-hs-act="stop-jobs"]:not([hidden])';
    if (!await wait(page, (q) => { const e = document.querySelector(q); return !!e && e.getClientRects().length > 0; }, stop, 8000)) { await shot(page, 'side-23-none'); fails.push(at + 'CONTROL: a hero at work has no Stop Job in Hunts'); }
    else {
      await shot(page, 'side-23-work'); await page.locator(stop).tap();
      const gone = await wait(page, (q) => { const e = document.querySelector(q); return !e || !e.getClientRects().length; }, stop, 8000); await page.waitForTimeout(500); await shot(page, 'side-23-stopped');
      const left = await page.evaluate((w) => { const r = (q) => document.querySelector(w + q).getBoundingClientRect(); return { empty: Math.round(r('.hw-enter-holds').height), depths: Math.round(Math.min(r('.hf-risks').bottom, r('.hw-stance').bottom) - r('.hf-risks').top) }; }, H);
      if (!gone) fails.push(at + 'CONTROL: Stop Job did not end the job'); else if (left.empty || left.depths < 50) fails.push(at + 'after Stop Job its room stands empty over the Depths: ' + JSON.stringify(left));
    }
    await ctx.close();
  }
  /* PF-14: what the hunt found is opened one at a time: the seal and its press stand whole on the page, a roll opened says what it is, and the next is one press away */
  if (runs('PF-14')) for (const viewport of [SIZES.upright, { width: 375, height: 553 }]) {
    const at = 'PF-14 ' + viewport.width + 'x' + viewport.height, R = '[data-hs-win="hunt-summary"] ';
    const { ctx, page, s } = await open({ viewport, touch: true, before: NEW, residue: { coach: { hidden: true }, huntSummaries: [{ id: '00000000-0000-4000-a000-0000000000c4', hunt: 'mill_cellar', at: Date.now() - 60000, ms: 3600000, kills: 5, xp: 10, gold: 1, dealt: 1964, taken: 212, loot: [['bronze_helm', 1], ['rat_tail', 38]], supplies: [], bag: [], deaths: [], seen: true }] }, mutateEnv: (e) => { TOWN(e); RESTS(e);
      e.pieces = { sell_left: 60, give_left: 5, auto_open: false, pieces: [1, 2].map((n) => ({ id: n + '6666666-6666-4666-8666-666666666666', base: 'apprentice_helmet', slot: 'helmet', rarity: 'rare', found_by: 0, at_ms: Date.now(), unopened: true })) }; } });
    const tap = async (q) => { await page.locator(q).first().tap({ timeout: 15000 }); await page.waitForTimeout(900); };
    await wait(page, () => !!document.querySelector('.ph-strip[data-doing="rest"]')); await page.waitForTimeout(400);
    await tap(await page.evaluate(() => !document.querySelector('.ph-ready').hidden) ? '.ph-ready' : '.ph-base [data-win="inventory"]');
    if (!await page.evaluate((q) => !!document.querySelector(q), R)) await tap('[data-hs-win="inventory"] [data-hs-act="rare-square"]:not([hidden])');
    if (!await wait(page, (q) => !!document.querySelector(q + '.rr-cols'), R)) fails.push(at + ' CONTROL: no Hunt Report');
    await page.waitForTimeout(1200);
    const say = async (what, qs) => { for (const l of await page.evaluate(LOST, qs)) fails.push(at + ' ' + what + ': ' + l); };
    await shot(page, 'finds-1-' + viewport.width);
    await say('the seal', [R + '.rr-break', R + '.rr-all', R + '.hsum-actions > button']);
    s.answer = { hr_piece_open: (b) => { s.env.pieces = { ...s.env.pieces, pieces: s.env.pieces.pieces.map((p) => (b.p_piece && p.id !== b.p_piece ? p : { id: p.id, base: p.base, slot: p.slot, rarity: p.rarity, traits: [{ id: 'down_the_drain', rank: 1 }],
      signature: null, il: 3, ground: 'mill_cellar', depth: 1, found_by: 0, at_ms: p.at_ms, worn: null, escrow: null, sell: 900 })) }; return Object.assign({ ok: true, opened: [b.p_piece] }, s.next()); } };
    await tap(R + '.rr-break');
    if (!await wait(page, (q) => !!document.querySelector(q + '.rr-sheet.is-inked'), R, 6000)) fails.push(at + ': a broken seal showed no find');
    else {
      await page.waitForTimeout(1500);
      await shot(page, 'finds-2-' + viewport.width);
      await say('the find', [R + '.is-inked > .rr-presses button']);
      const wide = await page.evaluate(WIDER, R + '.hsum-card'), room = await page.evaluate((q) => { const e = document.querySelector(q + '.rr-cols'); return Math.round(e.clientHeight / innerHeight * 100); }, R);
      if (wide.length || room < 60) fails.push(at + ': the find has ' + room + '% of the page, wider than it: ' + wide.join(', '));
      /* Sell's question stands on the presses, on a ground of its own, in the page (it lay pale over the find's facts, 2026-12-30) */
      await tap(R + '.is-inked > .rr-presses .rr-sell'); await page.waitForTimeout(500);
      await shot(page, 'finds-ask-' + viewport.width);
      const asks = await page.evaluate((q) => { const m = document.querySelector(q + '.rr-msg'), r = m.getBoundingClientRect(), b = document.querySelector(q + '.rr-sell').getBoundingClientRect(), hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return { words: m.textContent, on: hit === m, ground: getComputedStyle(m).backgroundColor, gap: Math.round(b.top - r.bottom), left: Math.round(r.left), right: Math.round(innerWidth - r.right) }; }, R);
      if (!asks.words || !asks.on || /rgba\(0, 0, 0, 0\)|transparent/.test(asks.ground) || asks.gap < 0 || asks.gap > 24 || asks.left < 0 || asks.right < 0) fails.push(at + ': Sell asks where it can\'t be read: ' + JSON.stringify(asks));
      if (process.env.HR_BOXES) console.log(at, JSON.stringify(asks));
      /* the way back to the report, for a player who decides later */
      await say('the way back', [R + '.rr-back']);
      await tap(R + '.rr-back');
      await say('the report again', [R + '.hsum-actions > button']);
      /* a find that is no Rare fills the page too: Loot Kept's own press stands on it, and the way back (a new party's first report was a dead end, 2026-12-27) */
      if (!await page.evaluate((q) => !!document.querySelector(q + '.rp-shelf [data-hs-act="rare-loot"]'), R)) fails.push(at + ' CONTROL: the report kept no loot');
      else {
        await page.locator(R + '.rp-shelf [data-hs-act="rare-loot"]').first().tap({ timeout: 15000 }); await page.waitForTimeout(1200);
        await shot(page, 'finds-3-' + viewport.width);
        await say('the loot picked', [R + '.rr-back', R + '.rp-act']);
      }
      /* the control a lesson names is brought into sight in a long page once; the page is the finger's after that */
      const led = await page.evaluate(async () => {
        const at = [...document.scripts].map((x) => x.src).find((x) => x.includes('?v=')).split('?v=')[1], { leadTo } = await import('/src/shell/widgets/phone-lead.js?v=' + at), win = document.createElement('div');
        win.setAttribute('data-hs-win', 'x'); win.style.cssText = 'position:fixed;inset:0;height:300px;overflow:auto'; win.innerHTML = '<div style="height:900px"></div><button data-coach-ring>There</button><div style="height:900px"></div>'; document.body.append(win);
        const b = win.querySelector('button'), seen = () => { const r = b.getBoundingClientRect(); return r.top >= 0 && r.bottom <= 300; };
        leadTo(document); const first = seen(); win.scrollTop = 0; leadTo(document); const left = win.scrollTop === 0;
        win.innerHTML = '<div style="height:900px"></div><section style="height:260px"><p>Heads</p><div style="height:150px"></div><button data-coach-ring>Join</button></section><div style="height:900px"></div>'; leadTo(document); const top = Math.round(win.querySelector('section').getBoundingClientRect().top);
        win.remove(); return first && left && top === 0 ? '' : 'in sight ' + first + ', left alone after ' + left + ', its part of the page starts at ' + top; });
      if (led) fails.push(at + ', a lesson\'s control under the fold: ' + led);
    }
    await ctx.close();
  }
  for (const [side, viewport] of Object.entries(SIZES)) {
    if (!runs('PF-2', 'PF-3', 'PF-4', 'PF-5')) break;
    const { ctx, page, errors } = await open({ viewport, touch: true, shippedFonts: true, before: NEW, residue: { coach: { hidden: true } },
      mutateEnv: (e) => { e.hunt.hunt_id = 'millrace_sewer'; e.danger = { risk: 'bold', held: { millrace_sewer: 12 }, limit: 50, rooms: {}, playing: null }; } });   // Depth 50 says what a death costs as well; the Mill Cellar shows no Analyzer (iron-hud.css THE FIRST FIGHT)
    if (!await wait(page, () => !!document.querySelector('.ph-hearth .hi-medal'))) { fails.push('PF-2 ' + side + ': the heroes and the hearth never came'); await ctx.close(); continue; }
    await page.waitForTimeout(600);
    const tap = async (q) => { await page.locator(q).first().tap({ timeout: 15000 }); await page.waitForTimeout(700); };
    const say = async (rule, qs) => { for (const l of await page.evaluate(LOST, qs)) fails.push(rule + ' ' + side + ': ' + l); };
    const sheet = () => page.evaluate(() => document.documentElement.getAttribute('data-sheet'));

    await shot(page, side + '-1-fight');
    await say('PF-2', [...FOOT, '.ph-strip [data-ph="analyzer"]', '.ph-strip [data-ph="supplies"]', '.ph-strip [data-ph="leave"]']);
    const row = await page.evaluate(() => ({ small: [...document.querySelectorAll('.ph-face, .ph-hearth, .ph-nav, .ph-acts > button')].filter((e) => e.getClientRects().length).filter((e) => e.getBoundingClientRect().height < 44).length,
      over: ['.char-strip', '.turn-phone'].filter((q) => [...document.querySelectorAll(q)].some((e) => e.getClientRects().length)), top: Math.round(document.querySelector('.hs-shell').getBoundingClientRect().top) }));
    if (row.small || row.over.length || row.top) fails.push('PF-2 ' + side + ': ' + JSON.stringify(row));
    /* on its side the box is a column at the edge: the middle of the page is the fight's, and the Gold over it stays whole */
    const box = side === 'sideways' ? await page.evaluate(() => { const b = document.querySelector('.ph-strip').getBoundingClientRect(), g = document.querySelector('.ph-gold').getBoundingClientRect(); return { left: b.left / innerWidth, gold: Math.round(g.bottom - document.querySelector('.ph-box').getBoundingClientRect().top) }; }) : null;
    /* the enemy's Health stands over the box, not over the fight (an outside checker, 2027-01-01) */
    const plate = box ? await page.evaluate(() => {
      const e = document.querySelector('.hi-target'), was = e && e.hidden, r = (x) => x.getBoundingClientRect(); if (!e) return { none: true };
      e.hidden = false; const p = r(e), b = r(document.querySelector('.ph-strip')); e.hidden = was; return { none: !p.width, into: Math.round(b.left - p.left), over: Math.round(p.bottom - b.top) };
    }) : null;
    if (plate && (plate.none || plate.into > 2 || plate.over > 0)) fails.push('PF-2 ' + side + ': the enemy\'s Health lies over the fight or the box: ' + JSON.stringify(plate));
    if (box && (box.left < .72 || box.gold > 0)) fails.push('PF-2 ' + side + ': the box lies over the fight or the Gold ' + JSON.stringify(box));

    if (runs('PF-3')) await tap('.ph-face');
    await shot(page, side + '-2-hero');
    if (!runs('PF-3')) { /* another rule's mutant */ } else if (await sheet() !== 'hero') fails.push('PF-3 ' + side + ': a hero\'s tap raised ' + await sheet());
    else {
      await say('PF-3', ['.hi-bar .hb-slot', '.ph-barfoot > button']);
      const wide = await page.evaluate(() => Math.round(document.querySelector('.hi-bar').getBoundingClientRect().width));
      if (wide < viewport.width - 2) fails.push('PF-3 ' + side + ': the sheet is ' + wide + ' px of the page\'s ' + viewport.width);
      if (!await page.evaluate(() => document.querySelector('.hi-bar').classList.contains('has-controls'))) await tap('.ph-barfoot > button');
      await shot(page, side + '-3-rules');
      const five = await page.evaluate(() => [...document.querySelectorAll('.hi-bar .hi-pop-go')].filter((e) => e.getBoundingClientRect().width >= 90 && e.scrollWidth <= e.clientWidth + 1).length);
      if (five !== 5) fails.push('PF-3 ' + side + ': Combat Rules shows ' + five + ' of its 5 settings whole');
      await say('PF-3', ['.hi-bar .hi-pop-go']);
      if (await page.evaluate(() => [...document.querySelectorAll('.hi-bar .hi-pop-go > small')].some((e) => !e.getClientRects().length))) fails.push('PF-3 ' + side + ': a setting of Combat Rules does not say what it sets');
    }

    await page.evaluate(() => document.documentElement.removeAttribute('data-sheet'));
    if (runs('PF-4')) await tap('.ph-base [data-win="menu"]');
    await shot(page, side + '-4-menu');
    if (!runs('PF-4')) { /* another rule's mutant */ } else if (await sheet() !== 'menu') fails.push('PF-4 ' + side + ': the Menu press raised ' + await sheet());
    else {
      await tap('.ph-menu [data-hs-open="hunts"]');
      if (!await wait(page, () => !!document.querySelector('[data-hs-win="hunts"] .hw-hunt'))) { await shot(page, side + '-5-none'); fails.push('PF-4 ' + side + ': Hunts did not open from the menu'); }
      else {
        await page.waitForTimeout(500);
        await shot(page, side + '-5-hunts');
        /* it opens on the ground recommended for these heroes; Back is the list, and a ground's tap its page again */
        if (!await page.evaluate(() => { const e = document.querySelector('.hw-hunt-detail'); return !!e && e.getClientRects().length > 0; })) fails.push('PF-4 ' + side + ': Hunts did not open on a ground\'s own page');
        await tap('[data-hs-win="hunts"] .hs-back');
        await say('PF-4', [...FOOT, '.hmap-tab.is-on']);
        await tap('[data-hs-win="hunts"] .hw-hunt:not([data-hunt="mill_cellar"])');   // the tutorial's own ground has no Depth Limit (Tyler 2026-12-25)
        await shot(page, side + '-6-ground');
        await say('PF-4', ['.hw-hunt-detail .hw-hd-foot > button', '.hw-hunt-detail .hf-risk-go', '.hw-hunt-detail .hw-hd-tab[aria-selected="true"]']);
        /* the presses stand under the Depths, never over their words (an outside checker, 2027-01-01) */
        const over = await page.evaluate(() => { const d = document.querySelector('.hw-hunt-detail'), f = d.querySelector('.hf-risks').getBoundingClientRect(); return [...d.querySelectorAll('.hw-hd-foot > button')].filter((b) => b.getClientRects().length).map((b) => b.getBoundingClientRect()).filter((b) => b.top < f.bottom - 1 && b.bottom > f.top + 1).length; });
        if (over) fails.push('PF-4 ' + side + ': ' + over + ' of the foot\'s presses lie over the Depths');
        const wide = await page.evaluate(WIDER, '.hw-hunt-detail'), tip = await page.evaluate(() => !!document.querySelector('.hw-tip.is-on')), room = await page.evaluate(() => document.querySelector('.hw-hd-page').clientHeight);
        if (wide.length) fails.push('PF-4 ' + side + ': wider than the ground\'s page: ' + wide.join(', '));
        if (tip) fails.push('PF-4 ' + side + ': the ground\'s card lies over the page its tap opened');
        if (room < (side === 'upright' ? 120 : 90)) fails.push('PF-4 ' + side + ': the ground\'s page has ' + room + ' px to read in');
        await tap('[data-hs-win="hunts"] .hs-back');
        if (!await wait(page, () => !!document.querySelector('.hw-hunt-list') && document.querySelector('.hw-hunt-list').getClientRects().length > 0, null, 2000)) fails.push('PF-4 ' + side + ': Back did not bring the list again');
        await tap('.ph-hearth');
        if (await page.evaluate(() => !!document.querySelector('[data-hs-win="hunts"]'))) fails.push('PF-4 ' + side + ': the Hearth did not go back to the World');
      }
    }

    await page.evaluate(() => document.documentElement.removeAttribute('data-sheet'));
    if (runs('PF-5')) await tap('.ph-strip [data-ph="analyzer"]');
    await shot(page, side + '-7-hunt');
    if (!runs('PF-5')) { /* another rule's mutant */ } else if (await sheet() !== 'hunt') fails.push('PF-5 ' + side + ': Analyzer raised ' + await sheet());
    else {
      await say('PF-5', ['.hs-widget.is-analyzer']);
      await page.evaluate(() => document.documentElement.removeAttribute('data-sheet'));
      await tap('.ph-strip [data-ph="leave"]');
      await say('PF-5', ['.ph-strip [data-ph="stay"]', '.ph-strip [data-ph="go"]']);
      /* a double tap on Leave Hunt is one answer: its second half landed on Leave Hunt (All 4) and ended the hunt (an outside checker, 2027-01-01) */
      await page.evaluate(() => document.querySelector('.ph-strip [data-ph="stay"]').click());
      await page.evaluate(() => { const b = (k) => document.querySelector('.ph-strip [data-ph="' + k + '"]'); b('leave').click(); b('go').click(); });
      if (!await page.evaluate(() => !!document.querySelector('.ph-strip [data-ph="go"]:not([hidden])'))) fails.push('PF-5 ' + side + ': a double tap on Leave Hunt left the hunt');
      await tap('.ph-strip [data-ph="stay"]');
      if (!await page.evaluate(() => !!document.querySelector('.ph-strip [data-ph="leave"]:not([hidden])'))) fails.push('PF-5 ' + side + ': Keep Hunting did not put the hunt\'s presses back');
      await page.evaluate(() => document.querySelector('.ht-tools > button:not([hidden]):not(.is-leave)').click());
      if (!await wait(page, () => !!document.querySelector('[data-hs-win="hunt-summary"] .hsum-card.is-on .rr-cols'))) fails.push('PF-5 ' + side + ': Report did not open the Hunt Report');
      else {
        await page.waitForTimeout(500);
        await shot(page, side + '-8-report');
        await say('PF-5', ['[data-hs-win="hunt-summary"] .hsum-actions > button']);
        const cols = await page.evaluate(() => { const e = document.querySelector('.hsum-card.is-on .rr-cols'); return { h: e.clientHeight, w: e.scrollWidth - e.clientWidth }; });
        /* read on a phone (Tyler, 2026-12-27: "Hunt report is hard to read"): every hero across the page, the hunt's figures a size up, no press cut, and more of
           the page to the report than to its presses */
        const hard = await page.evaluate(() => {
          const card = document.querySelector('.hsum-card.is-on'), all = (q) => [...card.querySelectorAll(q)].filter((e) => e.getClientRects().length), out = [], wide = card.getBoundingClientRect();
          for (const e of all('.rr-heroes > li, .rr-facts > section, .rp-figs dd')) { const r = e.getBoundingClientRect(); if (r.left < wide.left - 1 || r.right > wide.right + 1) out.push((e.className || e.tagName) + ' off the page'); }
          for (const b of all('.hsum-actions > button')) if (b.scrollWidth > b.clientWidth + 1) out.push(b.innerText + ' cut');
          const px = Math.min(...all('.rp-figs dd:not(.rp-sub)').map((e) => parseFloat(getComputedStyle(e).fontSize))), up = innerHeight > innerWidth;
          if (px < 18) out.push('figures of ' + px + ' px');
          if (!all('.rp-figs dd').length || !all('.rr-heroes > li').length) out.push('no figures or no heroes to read');
          if (wide.height < card.closest('.hs-win-body').clientHeight - 40) out.push('the report is ' + Math.round(wide.height) + ' px tall in a page of ' + card.closest('.hs-win-body').clientHeight);
          const free = card.querySelector('.hsum-foot').getBoundingClientRect().top - wide.top, page = up ? card.clientHeight : card.querySelector('.rr-cols').clientHeight;
          if (free < page * .6) out.push('the report has ' + Math.round(free) + ' px over its presses');
          return out.join(', ');
        });
        if (hard) fails.push('PF-5 ' + side + ': the report is hard to read: ' + hard);
        if (side === 'upright') {   // the smallest phone, with Portuguese's three presses (the second party audit, 2026-12-27)
          await page.setViewportSize({ width: 375, height: 553 }); await page.waitForTimeout(400);
          const row = await page.evaluate(() => {
            const acts = document.querySelector('[data-hs-win="hunt-summary"] .hsum-actions'), was = [...acts.children], pads = [['rp-spare', 'Vender Equipamento de Sobra por 23.700 gp'], ['', 'Voltar à Cidade'], ['', 'Caçar de Novo']].map(([c, x]) => Object.assign(document.createElement('button'), { className: 'hh-tool ' + c, textContent: x }));
            acts.replaceChildren(...pads);
            const range = document.createRange(), tops = new Set(pads.map((b) => Math.round(b.getBoundingClientRect().top))).size, cut = pads.filter((b) => { range.selectNodeContents(b); const t = range.getBoundingClientRect(), r = b.getBoundingClientRect(); return t.left < r.left + 2 || t.right > r.right - 2 || r.right > innerWidth; }).map((b) => b.textContent);
            acts.replaceChildren(...was); return { tops, cut };
          });
          if (row.tops !== 2 || row.cut.length) fails.push('PF-5 the report\'s three Portuguese presses at 375x553: ' + JSON.stringify(row));
          await page.setViewportSize(viewport); await page.waitForTimeout(300);
        }
        /* the first report's lesson names Equip All: it stands over Close however much the picked find says above it (played 2026-12-31: a jar's presses pushed it under, one first hunt in nine) */
        const all = await page.evaluate(() => {
          const card = document.querySelector('.hsum-card.is-on'), loot = card.querySelector('.rp-loot'), b = loot.querySelector('[data-hs-act="rare-don-all"]'), long = document.createElement('p');
          loot.hidden = b.hidden = b.parentElement.hidden = false; b.setAttribute('data-coach-ring', ''); long.style.height = '400px'; b.parentElement.before(long); card.querySelector('.rr-cols').scrollTop = 0;
          const r = b.getBoundingClientRect(), at = [.2, .8].map((y) => document.elementFromPoint(r.left + r.width / 2, r.top + r.height * y)), bad = at.some((e) => e !== b);
          long.remove(); b.removeAttribute('data-coach-ring'); return r.height && !bad ? '' : Math.round(r.top) + ' to ' + Math.round(r.bottom) + (bad ? ' under ' + at.map((e) => (e ? e.className : 'the page')).join(', ') : '');
        });
        if (all) fails.push('PF-5 ' + side + ': Equip All, named by the lesson, stands ' + all);
        if (cols.h < 150 || cols.w > 1) fails.push('PF-5 ' + side + ': the report\'s page is ' + cols.h + ' px tall and ' + cols.w + ' px too wide');
      }
    }
    const wrong = errors.filter((e) => /pageerror/.test(e));
    if (wrong.length) fails.push('PF-2 ' + side + ': the page threw ' + wrong[0]);
    await ctx.close();
  }
});

const CSS = 'src/styles/phone.css', PAGE = 'src/styles/phone-pages.css', HUD = 'src/shell/widgets/phone-hud.js', LISTS = 'src/styles/phone-lists.css', MORE = 'src/shell/widgets/phone-more.js';
const MUTANTS = [
  ['PF-1 a phone has to ask for the new screens', 'src/platform/load-shell.js', "(look !== 'old' && ", "(look === 'asked' && "],
  ['PF-14 Sell asks over the find\'s own facts', 'src/styles/phone-pages.css', '.rr-msg:not(:empty) { order: 4; position: sticky; top: auto;', '.rr-msg:not(:empty) { order: 4;'],
  ['PF-7 on its side the Book\'s list takes half the page', CSS, '#panel-world .is-one .bk-index { bottom: 32px; }', '#panel-world .is-one .bk-index { bottom: 32px; width: 256px; }'],
  ['PF-5 a double tap leaves the hunt', 'src/shell/widgets/phone-strip.js', 'const TWICE_MS = 600;', 'const TWICE_MS = -1;'],
  ['PF-7 the podium keeps its old height', CSS, '#panel-world .so .so-top3 { height: auto; padding-bottom: 4px; }', '#panel-world .so .so-top3 { }'],
  ['PF-12 a hero on its side keeps the bars beside its name', CSS, '@media (orientation: landscape) {\n  :root[data-phone] .hs-win .hz .hz-row.hz-row', '@media (orientation: landscape) and (max-width: 1px) {\n  :root[data-phone] .hs-win .hz .hz-row.hz-row'],
  ['PF-9 Start Hunt is pushed under the heroes', LISTS, '.rdy :is(.rdy-foot, .hw-hd-foot) { display: contents; }', '.rdy :is(.rdy-foot, .hw-hd-foot) { }'],
  ['PF-2 sideways the box lies over half the fight', 'src/styles/phone-side.css', '.ph-strip { left: auto; width: var(--ph-box); padding: 0 6px 6px; }', '.ph-strip { left: auto; width: 420px; padding: 0 6px 6px; }'],
  ['PF-2 sideways the enemy\'s Health lies over the fight', 'src/styles/phone-side.css', 'width: calc(var(--ph-box) - 12px); margin: 0; }', 'width: 420px; margin: 0; }'],
  ['PF-4 sideways Start Hunt is pushed under the heroes', 'src/styles/phone-side.css', '> .hw-hd-foot { grid-area: 3 / 2; }', '> .hw-hd-foot { grid-area: 3 / 2; transform: translateY(300px); }'],
  ['PF-4 sideways Start Hunt lies over the Depths', 'src/styles/phone-side.css', "> .hw-hd-foot > .hw-stance > .hf-pen { order: 9; }", "> .hw-hd-foot > .hw-stance > .hf-pen { order: 0; }"],
  ['PF-7 on its side a board\'s row is 18 px tall', 'src/styles/phone-side.css', '.so-lb-b { height: 40px; line-height: 40px; }', '.so-lb-b { height: 18px; }'],
  ['PF-19 the next Keeper\'s name stands beside its picture', 'src/styles/phone-side.css', '.bt-keeper { flex-direction: column; gap: 4px; }\n  :root[data-ph-page="tower"] #app #panel-world .bt-keeper > .bt-nk-art { width: auto; height: 84px; }', '.bt-keeper { gap: 4px; }'],
  ['PF-19 a hard ground\'s warning is cut', 'src/styles/phone-side.css', '.hf-threat-rows { grid-template-columns: minmax(0, 1fr); }', '.hf-threat-rows { grid-template-columns: 1.25fr 1fr; }'],
  ['PF-19 the town\'s presses run onto their border', 'src/styles/phone-side.css', '> [data-pic] { flex-direction: column; gap: 1px; }', '> [data-pic] { gap: 1px; }'],
  ['PF-20 Stop Job leaves its room empty', 'src/shell/stop-jobs.js', " || phoneLook(det.ownerDocument)) return;", ') return;'],
  ['PF-6 a tablet\'s colors are 18 px wide', 'src/styles/iron-door.css', '@media (orientation: portrait) {\n  :root[data-ui="iron"][data-upright] .id-colors:has', '@media (orientation: landscape) {\n  :root[data-ui="iron"][data-upright] .id-colors:has'],
  ['PF-5 Equip All goes under Close', PAGE, '.rp-more:has(> [data-coach-ring]) { position: sticky;', '.rp-more:has(> [data-coach-ring]) { position: relative;'],
  ['PF-14 a find has no way back', 'src/shell/windows/report-stage.js', "prop(back, 'hidden', !page);", "prop(back, 'hidden', true);"],
  ['PF-14 a find that is no Rare has no press', PAGE, '> .rr-left > .rp-loot:not([hidden]) { display: contents; }', '> .rr-left > .rp-loot:not([hidden]) { display: none; }'],
  ['PF-14 a lesson leaves its control under the fold', 'src/shell/widgets/phone-lead.js', 'if (at.top >= of.top && at.bottom <= of.bottom) return;', 'if (at.top >= of.top || at.bottom <= of.bottom) return;'],
  ['PF-14 a find\'s presses scroll away under it', PAGE, 'order: 5; position: sticky; bottom: 0;', 'order: 5; position: relative; top: 400px;'],
];
const G = { guard: 'tests/phone-fight.mjs', green: 'on by themselves, back to Classic by hand; the heroes, the sheets, the menu, Hunts and the Hunt Report stand under a thumb, upright and sideways',
  pure: null, checks, mutants: MUTANTS, companion: {}, judges: {} };
const ONLY = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1].split(',') : null;   // while a rule is written: --only PF-10
if (ONLY) G.checks = (o, s, opts) => checks(o, s, Object.assign({}, opts, { rules: ONLY }));
process.exit(process.argv.includes('--mutate') ? await mutate(G) : await plain(G));
