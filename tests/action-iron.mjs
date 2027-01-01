#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/action-iron.mjs — CONFIGURE ACTION IN THE NEW INTERFACE (src/shell/windows/action-iron/; the owner's leftover screens, 2026-12-23): one slot of the
// Action Bar, played as a player plays it with ?ui=iron on.
//
//   node tests/action-iron.mjs                  green or red
//   node tests/action-iron.mjs --mutate         every planted defect must turn its rule RED
//   ... --shots DIR                             the window at each size, for the visual gate
//   ... --only AC-1,AC-3                        those rules alone, while one of them is being fixed (never the record run)
//
//   AC-1  at 1366×768 and 1911×936, in town and in a hunt, in a hunt at 1366×641 and 1280×593 (a laptop's browser), and in Portuguese and Polish at the first
//         and the last: whole on the screen, nothing cut, no press outside it or under another part, four rows of facts and a row of the list in view, and
//         one size whatever it shows (an empty slot, each list, a pick with three conditions, Show All, Unsaved Changes, a row under the pointer)
//   AC-2  the strip: the open slot is lit, a + opens a free slot in its own group, and another slot pressed keeps what was changed: two slots, one Save, one
//         intent with the whole bar, and the window closes; food picked with an ability's slot open replaces nothing: it takes a
//         free slot, or opens the one that holds it
//   AC-3  the list: what the hero can use, Show All with what each of the rest needs, a tick on what another slot holds, and each tab's own columns; food
//         kept in Storage is listed with its count in town, where a start draws it, and not in a hunt, which spends its own bag
//   AC-4  the facts follow the pointer and go back to the pick, which stands there whichever tab is on show; a food is compared with the pick
//   AC-5  the conditions: a pick starts with its own, each part changes, a typed number is kept in range, the gauge is dragged, three at most, one removed;
//         Save sends exactly what stands there
//   AC-6  a spell's runes: how much more a carried one lands than the Shop's, by the engine's numbers; a tier ticked, the Shop's tier when they run out, or Leave Hunt, each saved as chosen
//   AC-7  in a hunt a supply can be carried in with one intent, and in town the line is not there
//   AC-8  Use Earlier and Use Later move the action in the unsaved bar, the window stays on it, and Save sends the order
//   AC-19 an ability that takes another's place on the bar says so in the list and first in its facts (a player's report, 2026-12-25)
//   AC-20 an attack set to Enemy Attacking is said to stand unused in other fights, until a second slot holds the same attack
//   AC-9  from Loadouts nothing is sent until Save, Back keeps the change, and Save saves that loadout once; its narrower page stands whole on a low screen
//   AC-10 a refusal opens the slot it names, says why, marks its condition and keeps every change; while a save is out every control is off
//   AC-11 the switch off: today's window, and the new page, its sheet and its words never asked for
//   AC-12 what has no words on it says what it is: a slot, the two moves, the tick, a rune, Leave Hunt, the max hit's warning and the wait's; a condition whose
//         words don't fit reads whole under the pointer, and one that does has no tooltip
//   AC-13 an empty slot has no conditions and nothing to clear; Clear Slot empties the slot and stays on it, and Save sends the bar without it; a lesson
//         points at Save only once something changed
//   AC-14 as in Supplies: Save with nothing changed closes and sends nothing; the X and Escape leave a change standing, Save under the keyboard; Discard closes
//         and drops it; a slot of the Action Bar pressed meanwhile keeps it; and a slot the server changed meanwhile is saved as it is there
//   AC-15 a lesson open in the window on a low screen stands between the title and the slots, on neither, its own presses and the X answer the pointer, and
//         the list and every press keep their room
//   AC-17 one priority order through Offense and Support: Use Later takes an Offense ability under the Support ones, a new ability goes under every other in
//         either group, also when the only gap stands before them, and one picked after Clear Slot keeps the slot's priority; Save sends that order
//   AC-18 on the Action Bar itself: an Offense ability dropped on a Support one takes its priority or trades with it, and dropped on an empty cell of
//         either group it is the last; one intent each, and no food moves
//   AC-16 a list scrolled to the pick stays there while the shell measures the window again
//   AC-22 a + on the Action Bar opens the slot on its own side
// Exit: 0 green · 1 a rule failed · 2 harness error.
// site-ui: today (its pages that name no look read the switch off; every page of the new look picks it by itself)
// ci-step: in-page-75 | Configure Action in the new interface - whole at every size, one intent a press, nothing lost unasked
// ci-run: node tests/action-iron.mjs
// ci-run: node tools/mutant-gate.mjs node tests/action-iron.mjs --mutate
// mutant-anchors: src/shell/windows/action-iron/page.js src/shell/windows/action-iron/strip.js src/shell/windows/action-iron/list.js src/shell/windows/action-iron/facts.js
// mutant-anchors: src/shell/bar-groups.js src/shell/windows/action-iron/when.js src/shell/windows/action-iron/copy.js src/shell/bar-draft.js src/shell/windows/configure-action.js src/shell/windows/social-iron/door.js src/styles/iron-action.css
// ════════════════════════════════════════════════════════════════════════
import { wait, pageRun, plain, mutate, openWin, pushEnvelope, sent } from './_alpha-windows.mjs';
import * as L from './_loadout-scenes.mjs';
import { readFileSync } from 'node:fs';
import { CONSUMABLES } from '../src/data/consumables.js';
import { versionStep } from '../src/data/runes.js';
import { BASIC_EFFECT_SHARE } from '../src/data/supply-basics.js';
import { IRONHUD as PT } from '../src/data/text/pt-BR/ironhud.js';
import { IRONHUD as PL } from '../src/data/text/pl-PL/ironhud.js';

const DIR = 'src/shell/windows/action-iron/';
const WIN = '.hs-win[data-hs-win="configure-action"]:not(.is-leaving) ', C = '.cfa ';
const SIZES = [[1366, 768], [1911, 936]], LOW = [[1366, 603], [1280, 555]];   // LOW: small laptops, 1366x641 and 1280x593, less the 38 px a real ground's name takes from the window in a hunt (played 2026-12-23)
const x = (name, more = '') => C + '[data-x="' + name + '"]' + more;
const COST = { en: ['Mana Cost', 'Cooldown'], 'pt-BR': [PT.mana_cost, PT.cooldown], 'pl-PL': [PL.mana_cost, PL.cooldown] };   // the facts an ability has in view at every size
const pick = (id) => x('pick', '[data-id="' + id + '"]');
const slot = (i) => x('slot', '[data-slot="' + i + '"]');
const foot = (name) => C + '.cfa-foot [data-x="' + name + '"]';
/* the bars sent, each its slots */
const bars = (s) => sent(s, 'hr_action_set_options').map((c) => c.body.p_opts.slots);
const texts = (page, sel) => page.evaluate((q) => [...document.querySelectorAll(q)].filter((e) => e.getClientRects().length).map((e) => e.innerText.trim()), sel);
const one = async (page, sel) => (await texts(page, sel))[0] ?? null;
/* the facts beside the list: { name, rows: { label: value } } */
const facts = (page) => page.evaluate(() => ({ name: document.querySelector('.cfa-name b').textContent, rows: Object.fromEntries([...document.querySelectorAll('.cfa-facts > .ik-row')].map((r) => [r.querySelector('span').textContent, r.querySelector('b').textContent])) }));
/* each condition as it reads: its choices and its number */
const lines = (page) => page.evaluate(() => [...document.querySelectorAll('.cfa-line[data-cond]')].map((l) => [...l.querySelectorAll('select, input')].map((e) => (e.tagName === 'SELECT' ? e.options[e.selectedIndex].text : e.value)).join(' ')));
/* the Shop's rows for Rend's runes, as the server prices them (the fixture's store has fire runes alone) */
const RUPTURE = ['', 'scored_', 'etched_', 'carved_', 'graven_'].map((k, i) => ({ id: 'plain_' + k + 'rupture_rune', kind: 'ammo', partner: (k || 'chalked_') + 'rupture_rune', heals: 0, mana: 0, price: [1, 2, 2, 3, 5][i] }));
const withRunes = (scene) => (e) => { scene(e); e.hunt_settings.store = e.hunt_settings.store.concat(RUPTURE); };
const settle = (page, ms = 200) => page.waitForTimeout(ms);
const press = async (page, sel) => { await page.click(sel); await settle(page); };
/* a slot under its own list's tab: the strip shows the part of the bar that list belongs to */
const supply = async (page, i) => { await press(page, x('slot', '.is-empty')); await press(page, x('tab', '[data-tab="food"]')); await press(page, slot(i)); };

/* what of the window is outside the screen or cut; read in the page */
const LOOK = () => {
  const root = document.querySelector('.cfa'), win = root && root.closest('.hs-win');
  if (!win) return null;
  const f = win.getBoundingClientRect(), vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };
  const b = root.getBoundingClientRect(), rolls = '.cfa-list, .cfa-facts, .cfa-groups', all = [...root.querySelectorAll('button, select, input, h4, p, small, b')].filter(vis);
  const inside = (e) => { const r = e.getBoundingClientRect(); return r.left >= b.left - 5 && r.right <= b.right + 5 && r.top >= b.top - 1 && r.bottom <= b.bottom + 1; };
  const parts = [...root.querySelectorAll('.cfa-strip, .cfa-tabs, .cfa-list, .cfa-when, .cfa-top, .cfa-facts, .cfa-runes, .cfa-carry, .cfa-foot')].filter(vis).map((e) => [e.className, e.getBoundingClientRect()]);
  const over = parts.flatMap(([n, p], i) => parts.slice(i + 1).filter(([, q]) => p.left < q.right - 1 && q.left < p.right - 1 && p.top < q.bottom - 1 && q.top < p.bottom - 1).map(([m]) => n + ' over ' + m));
  /* a choice reads whole, its arrow beside it */
  const pen = document.createElement('canvas').getContext('2d'), short = [...root.querySelectorAll('select')].filter(vis).filter((e) => { const g = getComputedStyle(e); pen.font = g.font; return pen.measureText(e.options[e.selectedIndex].text).width + parseFloat(g.paddingLeft) + parseFloat(g.paddingRight) > e.getBoundingClientRect().width + 1; }).map((e) => e.options[e.selectedIndex].text);
  const cut = [...root.querySelectorAll('button, h4, .cfa-say, .cfa-note, .cfa-name b, .cfa-name span, .cfa-facts b, .cfa-facts span, .cfa-ab b, .cfa-ab small, .cfa-row b, .cfa-n, .cfa-head span, .cfa-carry span, .cfa-when-h span, .ik-sec')].filter((e) => vis(e) && !e.matches('.ik-sock') && getComputedStyle(e).display !== 'inline' && !e.matches('.is-locked small') && e.scrollWidth > e.clientWidth + 1).map((e) => e.innerText.slice(0, 40));   // what a locked one needs is whole in the facts beside it
  const list = root.querySelector('.cfa-list').getBoundingClientRect(), low = innerHeight < 700, facts = root.querySelector('.cfa-facts'), three = root.querySelectorAll('.cfa-line[data-cond]').length > 2;
  /* the lines of the facts that stand whole before any scroll */
  const lines = [...facts.querySelectorAll('.ik-row')].filter(vis), told = lines.filter((e) => e.getBoundingClientRect().bottom <= facts.getBoundingClientRect().bottom + 1).length;
  /* the sentence that says what an ability does, whole, and the names of the facts in view under it (COST has those that must be there); an action with no sentence has four */
  const says = facts.querySelector('.cfa-says'), seen = says && [says.getBoundingClientRect().bottom <= facts.getBoundingClientRect().bottom + 1, ...lines.slice(0, told).map((e) => e.querySelector('span').textContent)];
  /* the pick stands in the list under its heading, whatever is written below it */
  const on = root.querySelector('.cfa-list .is-on'), head = on && on.closest('.cfa-run') && on.closest('.cfa-run').querySelector('.cfa-head'), o = on && on.getBoundingClientRect(), top = Math.max(list.top, head && vis(head) ? head.getBoundingClientRect().bottom : 0);
  const lost = !!on && Math.min(o.bottom, list.bottom) - Math.max(o.top, top) < 24;
  return { size: Math.round(f.width) + 'x' + Math.round(f.height), off: f.left < -1 || f.top < -1 || f.right > innerWidth + 1 || f.bottom > innerHeight + 1, over, short, cut, lost, seen, room: [Math.round(list.height), facts.clientHeight, told + ' of ' + lines.length], rows: list.height >= (low ? (three ? 34 : 60) : 120) && (low ? !!says || told >= Math.min(4, lines.length) : facts.clientHeight >= Math.min(120, facts.scrollHeight)),
    out: all.filter((e) => !e.closest(rolls) && !inside(e)).map((e) => (e.innerText || e.className || e.name || '').slice(0, 24)), scrolls: Math.max(root.scrollHeight - root.clientHeight, root.scrollWidth - root.clientWidth) };
};

/** `key` 'k': the window on the first free slot; 'p': Loadouts, and the tile `cell` of it. */
async function window1(open, env, size = SIZES[0], o = {}) {
  const r = await open({ viewport: { width: size[0], height: size[1] }, shippedFonts: true, mutateEnv: env, before: async (page) => {
    if (o.iron !== false) await page.addInitScript(() => localStorage.setItem('hr-ui-skin', 'iron'));
    if (o.lang) await page.addInitScript((l) => localStorage.setItem('hr.lang', l + '@1'), o.lang);
  } });
  L.serve(r.s);
  if (o.from) {
    r.ok = await openWin(r.page, 'p', 'hunt-prep') && await wait(r.page, (q) => !!document.querySelector(q), o.from);
    if (r.ok) await r.page.click(o.from);
  } else r.ok = await openWin(r.page, 'k', 'configure-action');
  r.ok = r.ok && (o.iron === false || await wait(r.page, () => !!document.querySelector('.cfa-foot')));
  await settle(r.page, 300);
  r.s.calls.length = 0;
  return r;
}
async function close(r, fails, rule) {
  if (r.errors.length) fails.push(rule + ' the page threw: ' + r.errors.slice(0, 2).join(' | ').slice(0, 300));
  await r.ctx.close();
}
/* one rule in its own window */
const scene = (rule, env, play, size, o) => async (open, shot, fails) => {
  const r = await window1(open, env(), size, o);
  if (!r.ok) { fails.push(rule + ' Configure Action did not open'); await r.ctx.close(); return; }
  await play(r.page, r.s, (ok, why, got) => { if (!ok) fails.push(rule + ' ' + why + (got === undefined ? '' : ': ' + JSON.stringify(got))); }, shot);
  await close(r, fails, rule);
};

async function looks(open, shot, fails) {
  const at = (size, hunt, lang) => size.join('x') + (hunt ? ' in a hunt' : ' in town') + (lang ? ' ' + lang : '');
  const runs = SIZES.flatMap((size) => [[size, false, null], [size, true, null]]).concat(LOW.map((size) => [size, true, null]), ['pt-BR', 'pl-PL'].flatMap((l) => [[SIZES[0], true, l], [LOW[1], true, l]]));
  const walk = async ([size, hunt, lang]) => {
    const name = at(size, hunt, lang), r = await window1(open, withRunes((hunt ? L.kitsInHunt : L.kits)()), size, { lang });
    if (!r.ok) { fails.push('AC-1 ' + name + ': Configure Action did not open'); await r.ctx.close(); return; }
    const { page } = r;
    let first = null;
    const look = async (what) => {
      await settle(page, 120);
      const v = await page.evaluate(LOOK);
      await shot(page, 'configure-action-' + (name + '-' + what).replace(/[^\w]+/g, '-'));
      first = first || v.size;
      const costs = !v.seen || (v.seen[0] && COST[lang || 'en'].every((k) => v.seen.includes(k)));   // Mana Cost and Cooldown, by name
      if (!costs || v.off || v.out.length || v.scrolls > 1 || v.cut.length || v.over.length || v.short.length || (v.lost && !/pointer|compared/.test(what)) || !v.rows || v.size !== first) fails.push('AC-1 ' + name + ', ' + what + ': ' + JSON.stringify({ ...v, first }));
    };
    await look('an empty slot');
    await page.click(pick('gash')); await look('an ability with runes');
    await page.click(x('add')); await page.click(x('add')); if (await page.locator(x('add')).count()) await page.click(x('add'));
    await page.selectOption(C + '[data-f="metric"][data-i="1"]', 'effect_missing'); await page.selectOption(C + '[data-f="metric"][data-i="2"]', 'enemies_in_range');
    await look('three conditions');
    /* five parts on a line: whole in English; a longer language reads the rest under the pointer (AC-12) */
    if (!lang) { await page.selectOption(C + '[data-f="metric"][data-i="1"]', 'allies_below'); await page.selectOption(C + '[data-f="metric"][data-i="2"]', 'enemy_casting'); await look('conditions of five parts'); }
    await page.keyboard.press('Escape'); await look('changes asked about');
    await page.click(slot(1)); await look('another slot');
    await page.click(x('every')); await page.hover(pick('fireball')).catch(() => {}); await look('every ability, one of another weapon under the pointer');
    await page.click(x('tab', '[data-tab="food"]')); await look('Food and Drink');
    await page.click(pick('cooked_trout')); await page.hover(pick('salted_trout')); await look('two foods compared');
    while (await page.locator(x('add')).count()) await page.click(x('add'));
    await look('a food under three conditions');
    await page.click(x('tab', '[data-tab="ammo"]')); await look('Ammunition');
    await close(r, fails, 'AC-1');
  };
  for (let i = 0; i < runs.length; i += 2) await Promise.all(runs.slice(i, i + 2).map(walk));
}

const strip = scene('AC-2', () => L.kits(), async (page, s, must) => {
  const lit = () => page.evaluate(() => [...document.querySelectorAll('.cfa-slot.is-on')].map((e) => e.getAttribute('data-slot') + ':' + e.getAttribute('data-grp')).join());
  const say = () => one(page, C + '.cfa-say');
  must(await lit() === '6:attack', 'the first free slot is not the one lit', await lit());
  must((await texts(page, C + '.cfa-grp > h4')).join() === 'Offense,Support', 'the ability groups', await texts(page, C + '.cfa-grp > h4'));
  await press(page, x('slot', '.is-plus'));
  must(await lit() === '7:support_healing', 'the + of Support does not open a free slot there', await lit());
  await press(page, slot(0));
  must(await lit() === '0:attack' && (await facts(page)).name === 'Rend', 'a slot pressed does not open in place', [await lit(), await facts(page)]);
  /* a change, another slot, a change there, and back */
  await press(page, x('add')); await press(page, slot(1));
  must(await lit() === '1:attack' && await say() === 'Unsaved Changes' && await page.locator(foot('cancel')).isVisible() && !bars(s).length, 'another slot does not open over a change, or the change is not said', [await lit(), await say(), bars(s).length]);
  await press(page, x('add')); await press(page, slot(0));
  must((await lines(page)).length === 1, 'the first slot\'s change is gone', await lines(page));
  await press(page, foot('save')); await settle(page, 400);
  const b = bars(s);
  must(b.length === 1 && b[0][0].conditions.length === 1 && b[0][1].conditions.length === 3 && !await page.locator(WIN).count(), 'one Save does not send both and close', [b.length, b[0] && b[0].slice(0, 2)]);
  /* the whole bar goes with it, unharmed */
  must(b.length === 1 && b[0].filter(Boolean).map((w) => w.action.id).join() === 'rend,red_harvest,cooked_trout,salted_trout,goldenroot_tea,thin_turnip_juice', 'the saved bar', b[0] && b[0].filter(Boolean).map((w) => w.action.id));
});

/* T165: with an ability's slot open (Mend's then, Red Harvest's since 2026-12-23), food took its place, and the strip had moved on to Food */
const adds = scene('AC-2', () => (e) => { L.kits()(e); e.inventory.cooked_shrimp = 40; }, async (page, s, must) => {
  const lit = () => page.evaluate(() => [...document.querySelectorAll('.cfa-slot.is-on')].map((e) => e.getAttribute('data-slot') + ':' + e.getAttribute('data-grp') + ':' + e.getAttribute('aria-label')).join());
  const say = () => one(page, C + '.cfa-say'), take = async (tab, id) => { await press(page, x('tab', '[data-tab="' + tab + '"]')); await press(page, pick(id)); };
  await press(page, slot(1)); await press(page, x('tab', '[data-tab="food"]'));
  must(await lit() === '1:attack:Red Harvest, Priority 2', 'a look at another list leaves the slot', await lit());
  await press(page, pick('cooked_trout'));
  must(await lit() === '2:food:Cooked Trout, Priority 1' && !(await say()), 'food the bar holds does not open its own slot, or changes something', [await lit(), await say()]);
  await take('spells', 'red_harvest'); await take('food', 'cooked_shrimp');
  must(await lit() === '6:food:Cooked Shrimp, Priority 5' && await say() === 'Unsaved Changes' && (await lines(page)).length === 1, 'food picked from an ability\'s slot does not take a free one, with its own condition', [await lit(), await lines(page)]);
  must((await facts(page)).name === 'Cooked Shrimp', 'the list moved under the pointer: the facts are another row\'s', await facts(page));
  /* the row itself, not the facts alone: those stay the pick's while the pointer rests (page.js `rests`), whatever slid under it */
  must(await page.evaluate((sel) => document.querySelector(sel).matches(':hover'), pick('cooked_shrimp')), 'the list jumped: the pointer no longer rests on the row it pressed', '');
  /* food for food is the slot's own change */
  await press(page, pick('cooked_trout')); await press(page, pick('cooked_shrimp'));
  must(await lit() === '6:food:Cooked Shrimp, Priority 5', 'food for food leaves its slot', await lit());
  await take('spells', 'gash');
  must(await lit() === '7:attack:Gash, Priority 3', 'an ability picked from a food\'s slot does not take a free one', await lit());
  await press(page, foot('save')); await settle(page, 400);
  const b = bars(s);
  must(b.length === 1 && b[0].map((w) => (w ? w.action.id : '')).join().replace(/,+$/, '') === 'rend,red_harvest,cooked_trout,salted_trout,goldenroot_tea,thin_turnip_juice,cooked_shrimp,gash', 'the saved bar lost an action', b[0] && b[0].map((w) => w && w.action.id));
}, LOW[1]);

const list = scene('AC-3', () => L.kits(), async (page, s, must) => {
  const names = () => texts(page, C + '.cfa-list .cfa-ab > span > b'), held = () => page.evaluate(() => [...document.querySelectorAll('.cfa-list .is-held')].map((e) => e.getAttribute('data-id')).join());
  const some = await names();
  must(some.length > 2 && !await page.locator(C + '.cfa-ab.is-locked').count(), 'an ability the hero can\'t use is listed first', some);
  /* what each is for, before a pointer rests on it (played 2026-12-30: a new player picked the second ability by its name alone) */
  const small = (id) => one(page, pick(id) + ' small');
  must(/Rupture$/.test(await small('rend')) && /Area$/.test(await small('red_harvest')), 'an ability\'s row does not say what it is for', [await small('rend'), await small('red_harvest')]);
  must(await held() === 'red_harvest,rend', 'the ticks are not on what the bar holds', await held());
  const all = Number((/\d+/.exec(await one(page, x('every')) || '') || [])[0]);
  await press(page, x('every'));
  const every = await names();
  must(every.length === all && all > some.length, 'Show All ' + all + ' lists', every.length);
  const need = await page.evaluate(() => [...document.querySelectorAll('.cfa-ab.is-locked')].filter((e) => !e.querySelector('small').textContent.trim()).map((e) => e.getAttribute('data-id')));
  must(!need.length && await page.locator(C + '.cfa-ab.is-locked').count(), 'a locked ability does not say what it needs', need);
  await press(page, x('every'));
  must((await names()).length === some.length, 'Show Usable does not go back', await names());
  await press(page, slot(0));
  must(await held() === 'red_harvest', 'the open slot\'s own action is ticked as held elsewhere', await held());
  await press(page, x('tab', '[data-tab="food"]'));
  const heads = await texts(page, C + '.cfa-head'), trout = await page.evaluate(() => [...document.querySelectorAll('.cfa-row[data-id="cooked_trout"] .cfa-n')].map((e) => e.textContent));
  must(heads.length === 2 && /FOOD\s+HEALTH\s+PRICE\s+PER 100\s+AVAILABLE/i.test(heads[0]) && /DRINK\s+MANA/i.test(heads[1]), 'the columns of Food and Drink', heads);
  must(trout.length === 4 && Number(trout[0]) > 0 && trout[3] === '140', 'a food\'s row', trout);
  await press(page, x('tab', '[data-tab="ammo"]'));
  must(/DAMAGE\s+PRICE PER 100\s+AVAILABLE/i.test((await texts(page, C + '.cfa-head')).join()), 'the columns of Ammunition', await texts(page, C + '.cfa-head'));
  must(!bars(s).length, 'a look through the lists sent a bar');
});

/* the fixture's own hero: a Shield hero under the Level of each of its abilities */
const none = scene('AC-3', () => () => {}, async (page, s, must) => {
  const rows = await page.locator(C + '.cfa-ab').count(), locked = await page.locator(C + '.cfa-ab.is-locked').count();
  must(rows > 0 && locked === rows && !await page.locator(x('every')).count(), 'a hero who can use none of them reads an empty list', [rows, locked]);
});

/* 200 Cooked Lobster in Storage and none in the bag (2026-12-23: the list hid it, and Show All read 0) */
const lobster = async (page) => { await press(page, x('tab', '[data-tab="food"]')); return page.evaluate(() => [...document.querySelectorAll('.cfa-row[data-id="cooked_lobster"] .cfa-n')].map((e) => e.textContent).pop() || null); };
const inStore = (kit) => () => (e) => { kit()(e); delete e.inventory.cooked_lobster; e.bank = { cooked_lobster: 200 }; };
const stored = scene('AC-3', inStore(L.kits), async (page, s, must) => { const n = await lobster(page); must(n === '200', 'food in Storage is not listed in town with its count', n); });
const storedOut = scene('AC-3', inStore(L.kitsInHunt), async (page, s, must) => { const n = await lobster(page); must(n === null, 'food in Storage the hunt never set out with reads as usable in it', n); });

const firstFact = (page) => page.evaluate(() => document.querySelector('.cfa-facts').firstElementChild.innerText.replace(/\s+/g, ' ').trim());
/* one of a pair (a player's report, 2026-12-25: "i just couldnt understand why my skill goes away when i added other one"): Butcher's Cut takes Gash's place */
const veteran = () => (e) => { L.kits()(e); e.skills.melee = { xp: 90000, level: 28, frac: 0 }; };
const swaps = scene('AC-19', veteran, async (page, s, must) => {
  const line = (id) => one(page, pick(id) + ' small'), top = () => firstFact(page);
  must(!/Replaces/.test(await line('butchers_cut')), 'a pick that takes nothing off the bar says it does', await line('butchers_cut'));
  await press(page, pick('gash'));
  must(!/Replaces/.test(await top()), 'a pick for an empty slot names a loss', await top());
  await press(page, x('slot', '[data-grp="support_healing"].is-plus'));
  must(await line('butchers_cut') === 'Replaces Gash', 'the list does not say what a pick takes off the bar', await line('butchers_cut'));
  await press(page, pick('butchers_cut'));
  must(await top() === 'Replaces Gash', 'the facts do not open with it', await top());
  must(!bars(s).length, 'a pick was sent before Save', bars(s).length);
});
/* ...and one put over the ability its slot held */
const over = scene('AC-19', () => L.kits(), async (page, s, must) => {
  await press(page, slot(0)); await press(page, pick('gash'));
  must(await firstFact(page) === 'Replaces Rend', 'an ability put over another does not name it', await firstFact(page));
});

const pointed = scene('AC-4', () => L.kits(), async (page, s, must) => {
  const off = async () => { await page.mouse.move(4, 4); await settle(page); };
  must((await facts(page)).name === 'Empty Slot', 'an empty slot\'s facts', await facts(page));
  await page.hover(pick('red_harvest')); await settle(page);
  const own = await facts(page);
  must(own.name === 'Red Harvest' && /10/.test(own.rows['Mana Cost']) && !!own.rows.Cooldown && !!own.rows.Damage && !!own.rows.Targets, 'the facts do not follow the pointer', own);
  must(own.rows.Healing === '40% of Damage Dealt', 'an ability that heals by the damage it deals does not say so', own.rows);
  await off();
  must((await facts(page)).name === 'Empty Slot', 'the pointer off the list, the facts stay', await facts(page));
  /* another row slides under a pointer that rests where it pressed: the facts stay the pick's, and follow the pointer once it moves */
  await page.click(pick('red_harvest')); await settle(page);
  const at = await page.evaluate((sel) => { const r = document.querySelector(sel).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, pick('red_harvest'));
  const slide = (px) => page.evaluate(([sel, X, Y]) => { document.querySelector(sel).dispatchEvent(new MouseEvent('mouseover', { bubbles: true, clientX: X, clientY: Y })); }, [pick('gash'), at[0] + px, at[1]]);
  await page.evaluate(() => { window.__last = null; document.addEventListener('click', (e) => { window.__last = [e.clientX, e.clientY]; }, true); });
  await page.click(pick('red_harvest')); [at[0], at[1]] = await page.evaluate(() => window.__last);
  await slide(0); await settle(page);
  must((await facts(page)).name === 'Red Harvest', 'a row that slid under a resting pointer took the pick\'s facts', await facts(page));
  await slide(3); await settle(page);
  must((await facts(page)).name === 'Gash', 'the facts no longer follow a pointer that moves', await facts(page));
  await off();
  await supply(page, 2);
  must((await facts(page)).name === 'Cooked Trout', 'the pick\'s own facts', await facts(page));
  await page.hover(pick('salted_trout')); await settle(page);
  const f = await facts(page), cmp = await one(page, C + '.cfa-facts > .ik-sec');
  must(f.name === 'Salted Trout' && /cooked trout/i.test(cmp || '') && /[+−]\d/.test(f.rows.Restores), 'a food is not compared with the pick', [f, cmp]);
  await off();
  await press(page, x('tab', '[data-tab="spells"]')); await off();
  must((await facts(page)).name === 'Cooked Trout', 'under another tab the pick leaves its facts', await facts(page));
});

const conditions = scene('AC-5', () => L.kits(), async (page, s, must) => {
  const val = (i) => page.inputValue(C + '[data-f="value"][data-i="' + i + '"]');
  await press(page, pick('red_harvest'));
  must((await lines(page)).length === 2, 'Red Harvest does not start with its own two conditions', await lines(page));
  await press(page, x('drop', '[data-i="1"]'));
  must((await lines(page)).join() === 'Health Below 70', 'a condition removed takes the other with it, or changes it', await lines(page));
  await press(page, x('dec', '[data-i="0"]')); must(await val(0) === '65', '− does not take 5%', await val(0));
  await press(page, x('inc', '[data-i="0"]')); await press(page, x('inc', '[data-i="0"]')); must(await val(0) === '75', '+ does not add 5%', await val(0));
  await page.fill(C + '[data-f="value"][data-i="0"]', '500'); await page.press(C + '[data-f="value"][data-i="0"]', 'Enter'); await settle(page);
  must(await val(0) === '100' && await page.isDisabled(x('inc', '[data-i="0"]')), 'a number over the range is not kept at its end', await val(0));
  const bar = await page.locator(C + '.cfa-gauge').first().boundingBox();
  await page.mouse.move(bar.x + bar.width - 1, bar.y + 2); await page.mouse.down(); await page.mouse.move(bar.x + bar.width * 0.31, bar.y + 2, { steps: 4 }); await page.mouse.up(); await settle(page);
  must(await val(0) === '30', 'the gauge is not dragged in steps of 5%', await val(0));
  await page.mouse.move(bar.x + bar.width * 0.8, bar.y + 2); await settle(page);
  must(await val(0) === '30', 'the gauge follows the pointer after it is let go', await val(0));
  await press(page, x('add')); await press(page, x('add'));
  must((await lines(page)).length === 3 && !await page.locator(x('add')).count(), 'a fourth condition can be added', await lines(page));
  await page.selectOption(C + '[data-f="metric"][data-i="1"]', 'enemies_in_aoe'); await settle(page);
  await page.selectOption(C + '[data-f="op"][data-i="1"]', 'gte'); await settle(page);
  await press(page, x('inc', '[data-i="1"]'));
  must(await page.locator(C + '[data-cond="1"] .cfa-gauge.is-pips > i.is-on').count() > 0, 'a count has no pips', await lines(page));
  await page.selectOption(C + '[data-f="metric"][data-i="2"]', 'effect_missing'); await settle(page);
  await page.selectOption(C + '[data-f="effect"][data-i="2"]', { index: 1 }); await settle(page);
  const effect = await page.inputValue(C + '[data-f="effect"][data-i="2"]');
  /* one removed: the others keep their places */
  await press(page, x('drop', '[data-i="1"]'));
  must((await lines(page)).length === 2 && /^Health/.test((await lines(page))[0]) && /^Status Effect/.test((await lines(page))[1]), 'a condition removed takes another with it', await lines(page));
  await press(page, x('add')); await page.selectOption(C + '[data-f="metric"][data-i="2"]', 'enemies_in_aoe'); await settle(page);
  await page.selectOption(C + '[data-f="op"][data-i="2"]', 'gte'); await settle(page);
  const n = Number(await val(2));
  await press(page, foot('save')); await settle(page, 500);
  const c = (bars(s)[0] || [])[6];
  must(bars(s).length === 1 && c && c.action.id === 'red_harvest' && JSON.stringify(c.conditions.map((k) => [k.metric, k.op, k.value])) === JSON.stringify([['self_hp_pct', 'lt', 30], ['effect_missing', c.conditions[1].op, effect], ['enemies_in_aoe', 'gte', n]]), 'Save sent', c);
});

const runes = scene('AC-6', () => withRunes(L.kits()), async (page, s, must) => {
  const on = () => page.evaluate(() => [...document.querySelectorAll('.cfa-runes :is(.is-on, [aria-pressed="true"])')].map((e) => e.getAttribute('data-x') + ':' + (e.getAttribute('data-rune') || e.getAttribute('data-store') || '')).join());
  await press(page, slot(0));
  const was = await on();
  must(/^rune:/.test(was) && /store:/.test(was), 'Rend does not show the runes it casts on', was);
  /* what a rune of one's own lands over the Shop's: the engine's numbers, never typed twice (runes.js versionStep, supply-basics.js BASIC_EFFECT_SHARE) */
  const same = Math.round(100 / BASIC_EFFECT_SHARE - 100), over = await one(page, C + '.cfa-gain');
  must(over === '+' + same + '% Damage', 'the gain over the Shop\'s runes', over);
  await press(page, x('store', '[data-store="plain_scored_rupture_rune"]'));
  await page.hover(x('rune', '[data-rune="chalked_rupture_rune"]')); await settle(page, 500);
  const tip = await one(page, '.hw-tip') || '', step = Math.round((versionStep(1) * 100) / (versionStep(2) * BASIC_EFFECT_SHARE) - 100);
  must(tip.includes('Scored Rupture Rune') && tip.includes('+' + step + '%'), 'a carried rune is not compared to the Shop\'s it stands before', tip);
  const last = await page.evaluate(() => [...document.querySelectorAll('.cfa-rune[data-x="rune"].is-on')].pop().getAttribute('data-rune'));
  await press(page, x('rune', '[data-rune="' + last + '"]'));
  must(!(await on()).includes('rune:' + last) && (await on()).includes('store:'), 'a tier pressed is not taken off', await on());
  await press(page, x('leave'));
  must(/leave:$/.test(await on()) && !(await on()).includes('store:'), 'Leave Hunt does not replace the Shop\'s rune', await on());
  await press(page, foot('save')); await settle(page, 400);
  const a = ((bars(s)[0] || [])[0] || {}).action;
  must(bars(s).length === 1 && a && a.id === 'rend' && Array.isArray(a.own) && !a.own.includes(last) && a.own.length > 0 && !a.store, 'the saved spell', a);
});

const carries = scene('AC-7', () => L.kitsInHunt(), async (page, s, must) => {
  await supply(page, 2);
  must(/In Bag 140.*In Hunt 60/s.test(await one(page, C + '.cfa-carry') || ''), 'the supply line', await one(page, C + '.cfa-carry'));
  await press(page, x('carry'));
  const go = page.locator('.hw-menu [data-hs-act="amt-go"]');
  must(await go.count() === 1, 'Carry In asks no amount');
  if (await go.count()) await go.click();
  await settle(page, 500);
  const c = sent(s, 'hr_hunt_restock');
  must(c.length === 1 && c[0].body.p_item === 'cooked_trout', 'Carry In sent', c.map((k) => k.body));
});
const carriesNot = scene('AC-7', () => L.kits(), async (page, s, must) => { await supply(page, 2); must(!(await one(page, C + '.cfa-carry')), 'in town the line for a hunt\'s supplies stands', await one(page, C + '.cfa-carry')); });

const moves = scene('AC-8', () => L.kits(), async (page, s, must) => {
  await supply(page, 3);
  must(await one(page, C + '.cfa-prio b') === '2', 'the slot\'s number', await one(page, C + '.cfa-prio b'));
  await press(page, x('move', '[data-focus="earlier"]')); await settle(page, 300);
  must((await facts(page)).name === 'Salted Trout' && await one(page, C + '.cfa-prio b') === '1' && await page.isDisabled(x('move', '[data-focus="earlier"]')), 'the window leaves the action it moved', [await facts(page), await one(page, C + '.cfa-prio b')]);
  await press(page, x('move', '[data-focus="later"]')); await settle(page, 300);
  must(await one(page, C + '.cfa-prio b') === '2' && !(await one(page, C + '.cfa-say')), 'Use Later does not undo Use Earlier', [await one(page, C + '.cfa-prio b'), await one(page, C + '.cfa-say')]);
  await press(page, x('move', '[data-focus="earlier"]'));
  must(!bars(s).length && await one(page, C + '.cfa-say') === 'Unsaved Changes', 'a new order is sent before Save, or not said', [bars(s).length, await one(page, C + '.cfa-say')]);
  await press(page, foot('save')); await settle(page, 400);
  must(bars(s).length === 1 && bars(s)[0][2].action.id === 'salted_trout' && bars(s)[0][3].action.id === 'cooked_trout', 'the order sent', bars(s).map((b) => b.map((w) => w && w.action.id)));
});

/* the bar as `ids` in slot order, null an empty slot */
const slotOfId = (id) => (id ? { action: { type: CONSUMABLES[id] ? 'consume' : 'ability', id }, conditions: [], join: 'and', usable: true } : null);
const barred = (ids, base = L.kits) => () => (e) => { base()(e); e.hunt_settings.slots = Array.from({ length: 20 }, (_, i) => slotOfId(ids[i])); };
const idsOf = (bar) => (bar || []).map((w) => (w ? w.action.id : '-')).join(' ').replace(/( -)+$/, '');
const plus = (n) => C + '.cfa-grp:nth-of-type(' + n + ') .is-plus, ' + C + '.cfa-grp:nth-of-type(' + n + ') .is-empty';
const MIXED = ['rend', 'cooked_shrimp', 'challenge', 'greater_mend'];
const later = scene('AC-17', barred(MIXED), async (page, s, must) => {
  await press(page, slot(0));
  must(await one(page, C + '.cfa-prio > span') === 'Priority 1 / 3', 'the priority reads', await one(page, C + '.cfa-prio > span'));
  await press(page, x('move', '[data-focus="later"]')); await press(page, x('move', '[data-focus="later"]'));
  must(await one(page, C + '.cfa-prio b') === '3' && await page.isDisabled(x('move', '[data-focus="later"]')), 'an Offense ability cannot go under the Support ones', await one(page, C + '.cfa-prio > span'));
  await press(page, foot('save')); await settle(page, 400);
  must(bars(s).length === 1 && idsOf(bars(s)[0]) === 'challenge cooked_shrimp greater_mend rend', 'the order sent', bars(s).map(idsOf));
});
const added = scene('AC-17', barred([null, 'cooked_shrimp', 'challenge', 'greater_mend']), async (page, s, must) => {
  await press(page, plus(1)); await press(page, pick('rend'));
  must(await one(page, C + '.cfa-prio b') === '3', 'a new Offense ability is not under the Support ones', await one(page, C + '.cfa-prio > span'));
  await press(page, foot('save')); await settle(page, 400);
  must(bars(s).length === 1 && idsOf(bars(s)[0]) === '- cooked_shrimp challenge greater_mend rend', 'the bar sent', bars(s).map(idsOf));
});
const FULL = ['cooked_shrimp', null, ...Array(16).fill('salted_shrimp'), 'challenge', 'greater_mend'];
const gap = scene('AC-17', barred(FULL), async (page, s, must) => {
  await press(page, plus(1)); await press(page, pick('rend'));
  must(await one(page, C + '.cfa-prio b') === '3' && (await facts(page)).name === 'Rend', 'in the one gap before them a new ability is not last', [await one(page, C + '.cfa-prio > span'), await facts(page)]);
  await press(page, foot('save')); await settle(page, 400);
  must(bars(s).length === 1 && idsOf(bars(s)[0]) === ['cooked_shrimp', 'challenge', ...Array(16).fill('salted_shrimp'), 'greater_mend', 'rend'].join(' '), 'the bar sent', bars(s).map(idsOf));
});
const again = scene('AC-17', barred(MIXED), async (page, s, must) => {
  await press(page, slot(0)); await press(page, foot('clear')); await press(page, pick('gash'));
  must(await one(page, C + '.cfa-prio b') === '1', 'a pick after Clear Slot loses the slot\'s priority', await one(page, C + '.cfa-prio > span'));
});

/* the Action Bar with no window over it, and a drag as the browser sends one: `to` a slot, or 'l' / 'r' for the first empty cell of that group */
const dropped = async (open, shot, fails) => {
  const r = await open({ viewport: { width: 1366, height: 768 }, shippedFonts: true, mutateEnv: barred(MIXED, L.kitsInHunt)(), before: (page) => page.addInitScript(() => localStorage.setItem('hr-ui-skin', 'iron')) });
  L.serve(r.s);
  const { page, s } = r, must = (ok, why, got) => { if (!ok) fails.push('AC-18 ' + why + ': ' + JSON.stringify(got)); };
  if (!await wait(page, () => document.querySelectorAll('.hi-rows .hb-slot:not(.is-empty)').length === 3)) { fails.push('AC-18 the Action Bar did not mount'); await r.ctx.close(); return; }
  s.calls.length = 0;
  const drag = async (from, to) => {
    await page.evaluate(([f, q]) => {
      const dt = new DataTransfer(), a = document.querySelector('.hi-rows .hb-slot[data-slot="' + f + '"]:not(.is-empty)'), b = document.querySelector(q);
      const send = (e, type) => e.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: dt }));
      send(a, 'dragstart'); send(b, 'dragover'); send(b, 'drop'); send(a, 'dragend');
    }, [from, Number.isInteger(to) ? '.hi-rows .hb-slot[data-slot="' + to + '"]:not(.is-empty)' : '.hi-gp.is-' + to + ' .hb-slot.is-empty']);
    await settle(page, 200);
  };
  const menu = () => page.evaluate(() => { const m = document.querySelector('.hi-bar .hb-drop'); return m.classList.contains('is-on') ? [...m.children].map((e) => e.textContent + (e.disabled ? ' off' : '')).join('|') : null; });
  const last = async (n, want, why) => { await settle(page, 400); must(bars(s).length === n && idsOf(bars(s)[n - 1]) === want, why, bars(s).map(idsOf)); };
  await drag(0, 3);
  must(await menu() === 'Rend|Swap with Greater Mend|Set Priority to 3|Cancel', 'a drop across the groups asks', await menu());
  must(await page.evaluate(() => [...document.querySelectorAll('.hi-bar .hb-drop button')].every((b) => { const r = document.createRange(); r.selectNodeContents(b); return r.getBoundingClientRect().right <= b.getBoundingClientRect().right - 4; })), 'a name runs out of the drop menu', true);
  await shot(page, 'action-bar-drop-across');
  if (await menu()) await page.click('.hb-drop [data-x="insert"]');
  await last(1, 'challenge cooked_shrimp greater_mend rend', 'Set Priority to 3 sent');
  await drag(0, 2);
  if (await menu()) await page.click('.hb-drop [data-x="swap"]');
  await last(2, 'greater_mend cooked_shrimp challenge rend', 'Swap sent');
  await drag(0, 'l');
  must(await menu() === null, 'a drop on an empty cell asks', await menu());
  await last(3, 'challenge cooked_shrimp rend greater_mend', 'a Support ability dropped on an empty Offense cell sent');
  await drag(2, 'r');
  await last(4, 'challenge cooked_shrimp greater_mend rend', 'an Offense ability dropped on an empty Support cell sent');
  await close(r, fails, 'AC-18');
};

const TILE = '.hs-win[data-hs-win="hunt-prep"] .ld-cell[data-tip="slot.0"]';
const hosted = scene('AC-9', () => L.kits(), async (page, s, must, shot) => {
  const P = '.hs-win[data-hs-win="hunt-prep"]';
  await press(page, x('add')); await press(page, x('dec', '[data-i="0"]'));
  const said = (await lines(page)).join();
  must(!bars(s).length, 'a change in a loadout\'s copy sent a bar');
  await shot(page, 'configure-action-from-loadouts');
  await press(page, P + ' > .hs-win-head .hs-back');
  await press(page, P + ' .ld-cell[data-tip="slot.0"]'); await wait(page, () => !!document.querySelector('.cfa-foot'));
  must((await lines(page)).join() === said && !!said, 'Back loses the change', [said, await lines(page)]);
  await press(page, foot('save')); await settle(page, 500);
  must(bars(s).length === 1 && bars(s)[0][0].conditions.length === 1, 'Save does not save the loadout once', bars(s).length);
  must(await page.locator(P + ' .ld-foot').count() === 1 && !await page.locator(C).count(), 'Save does not go back to Loadouts');
}, SIZES[0], { from: TILE });
/* the page Loadouts hosts is narrower than the window: whole there too, on the lowest screen */
const hostedLow = scene('AC-9', () => withRunes(L.kitsInHunt()), async (page, s, must, shot) => {
  await page.click(x('add')); await page.click(x('add'));
  await page.selectOption(C + '[data-f="metric"][data-i="0"]', 'allies_below'); await page.selectOption(C + '[data-f="metric"][data-i="1"]', 'enemy_casting'); await settle(page);
  const v = await page.evaluate(LOOK);
  await shot(page, 'configure-action-from-loadouts-low');
  must(!v.off && !v.out.length && !v.cut.length && !v.over.length && !v.short.length && v.scrolls <= 1, 'from Loadouts on a low screen', v);
}, LOW[1], { from: TILE });

const refused = scene('AC-10', () => L.kits(), async (page, s, must) => {
  await press(page, slot(1)); await press(page, x('add')); await press(page, x('slot', '.is-plus')); await press(page, x('tab', '[data-tab="food"]'));
  const fine = s.answer.hr_action_set_options;
  s.answer.hr_action_set_options = () => ({ ok: false, error: 'bad_condition', slot: 1, condition: 2 });
  const out = await page.evaluate(() => { document.querySelector('.cfa-foot [data-x="save"]').click(); return [...document.querySelectorAll('.cfa button, .cfa select, .cfa input')].filter((e) => !e.disabled).map((e) => e.className); });
  must(!out.length, 'while a save is out these still work', out.slice(0, 6));
  await settle(page, 500);
  const say = await one(page, C + '.cfa-say'), lit = await page.evaluate(() => document.querySelector('.cfa-slot.is-on')?.getAttribute('data-slot') + ' ' + document.querySelector('.cfa-name b').textContent);
  must(lit === '1 Red Harvest', 'the refused slot is not the one open', lit);
  must(!!say && !/_/.test(say) && await page.evaluate(() => document.querySelector('.cfa-say').classList.contains('is-bad')), 'a refusal says', say);
  must((await page.evaluate(() => [...document.querySelectorAll('.cfa-line.is-bad')].map((e) => e.getAttribute('data-cond')).join())) === '2', 'the refused condition is not marked', await lines(page));
  must((await lines(page)).length === 3, 'the refusal drops the change', await lines(page));
  s.answer.hr_action_set_options = fine;
  await press(page, foot('save')); await settle(page, 500);
  must(bars(s).length === 2 && !await page.locator(WIN).count(), 'it can\'t be saved after a refusal', bars(s).length);
});

async function switchOff(open, fails) {
  const r = await window1(open, L.kits(), SIZES[0], { iron: false });
  const seen = await r.page.evaluate(() => ({ live: !!document.querySelector('[data-hs-win="configure-action"] .ca-list'), iron: document.querySelectorAll('.cfa, .cfa-host').length,
    asked: performance.getEntriesByType('resource').map((e) => e.name).filter((u) => /action-iron|iron-action|late\/configure/.test(u)) }));
  if (!r.ok || !seen.live || seen.iron || seen.asked.length) fails.push('AC-11 with the switch off this is not today\'s Configure Action: ' + JSON.stringify(seen));
  await close(r, fails, 'AC-11');
}

const tips = scene('AC-12', () => withRunes(L.kitsInHunt()), async (page, s, must) => {
  const says = async (sel, want) => {
    await page.mouse.move(4, 4); await settle(page, 150);
    await page.locator(sel).first().hover(); await settle(page, 450);
    const v = await page.evaluate(() => [...document.querySelectorAll('.ik-tip, .hs-tip, .hw-tip, [role="tooltip"]')].filter((e) => e.getClientRects().length).map((e) => e.textContent).join('|'));
    must(want.test(v), sel + ' says', v);
  };
  await says(slot(1), /Red Harvest/); await says(x('slot', '.is-plus'), /Available Slot/); await says(C + '.is-held > .cfa-tick', /On Action Bar/i);
  await press(page, slot(0));
  await says(C + '[data-focus="earlier"]', /Use Earlier/); await says(C + '[data-focus="later"]', /Use Later/);
  await says(x('rune'), /Rune.*Mana Cost.*Available/s); await says(x('store'), /Shop Price/); await says(x('leave'), /Leave Hunt/);
  /* a heal used later than the hardest hit here allows, and a test that waits for monsters */
  await supply(page, 2);
  await page.fill(C + '[data-f="value"][data-i="0"]', '1'); await page.press(C + '[data-f="value"][data-i="0"]', 'Enter'); await settle(page);
  await says(C + '[data-tip="risk"]', /^Below Max Hit Taken/);
  await page.selectOption(C + '[data-f="metric"][data-i="0"]', 'enemies_in_range'); await settle(page);
  await page.selectOption(C + '[data-f="op"][data-i="0"]', 'gte'); await page.fill(C + '[data-f="value"][data-i="0"]', '3'); await page.press(C + '[data-f="value"][data-i="0"]', 'Enter'); await settle(page);
  await says(C + '[data-tip="note"]', /\d/);
  await says(C + '[data-f="metric"][data-i="0"]', /^$/);
});
const wholeTip = scene('AC-12', () => L.kits(), async (page, s, must) => {
  await press(page, slot(0)); await press(page, x('add')); await page.selectOption(C + '[data-f="metric"][data-i="0"]', 'enemy_casting'); await settle(page);
  /* a browser that can't size a choice by its words (field-sizing) keeps the narrow ones: there the whole line is the tooltip's */
  await page.addStyleTag({ content: ':root[data-ui="iron"] .cfa .cfa-line > .cfa-sel.cfa-sel { field-sizing: fixed !important; flex: 1 1 0 !important; min-width: 0 !important; }' }); await settle(page);
  await page.hover(C + '[data-f="metric"][data-i="0"]'); await settle(page, 450);
  const v = await page.evaluate(() => [...document.querySelectorAll('.ik-tip, .hs-tip, .hw-tip, [role="tooltip"]')].filter((e) => e.getClientRects().length).map((e) => e.textContent).join('|'));
  must(/Wrogowie rzucający zaklęcie.*na tego bohatera.*Co najmniej 1/.test(v), 'a condition cut short does not read whole under the pointer', v);
}, SIZES[0], { lang: 'pl-PL' });

/* an attack set to Enemy Attacking is said to stand unused in other fights, and a second slot with the same attack takes that away */
const kept = scene('AC-20', () => L.kits(), async (page, s, must) => {
  const note = () => one(page, C + '[data-tip="note"]');
  await press(page, slot(0)); must(await note() === null, 'an attack with no such rule has the note', await note());
  await press(page, x('add')); await page.selectOption(C + '[data-f="metric"][data-i="' + (await page.locator(C + '.cfa-line[data-cond]').count() - 1) + '"]', 'enemy_attacking'); await settle(page);
  must(await note() === 'Not Used in Other Fights', 'an attack set to Enemy Attacking has no note', await note());
  await page.hover(C + '[data-tip="note"]'); await settle(page, 450);
  if (process.env.AC_SHOT) await page.screenshot({ path: process.env.AC_SHOT });
  const tip = (await texts(page, '.ik-tip, .hs-tip, .hw-tip, [role="tooltip"]')).join('|');
  must(/add it to a second slot/.test(tip), 'the note does not say what to do', tip);
  await press(page, x('slot', '.is-empty')); await press(page, pick('rend')); await press(page, slot(0));
  must(await note() === null, 'the same attack in a second slot leaves the note', await note());
  await press(page, foot('save')); await settle(page, 400);
  const sentBar = (bars(s)[0] || []).filter((w) => w && w.action.id === 'rend').map((w) => (w.conditions || []).some((c) => c.metric === 'enemy_attacking'));
  must(String(sentBar) === 'true,false', 'the bar sent does not hold both', sentBar);
});

/* the Save a lesson points at, as launcher-coach.js finds it */
const RING = /inWin\('configure-action', '(\[data-x="save"\][^']*)'\)/.exec(readFileSync(new URL('../src/shell/launcher-coach.js', import.meta.url), 'utf8'))[1];
/* played 2026-12-30: every + of the HUD opened the first side's slot */
const sides = scene('AC-22', () => L.kitsInHunt(), async (page, s, must) => {
  await page.keyboard.press('Escape'); await settle(page);
  const groups = await page.evaluate(() => [...new Set([...document.querySelectorAll('.hi-bar .hb-slot.is-empty[data-slot]:not(.st-lock)')].map((e) => e.getAttribute('data-grp')))]);
  must(groups.length === 2 && !groups.includes(null), 'the bar has no empty slot on each side', groups);
  for (const g of groups) {
    await page.click('.hi-bar .hb-slot.is-empty[data-slot][data-grp="' + g + '"]:not(.st-lock)'); await wait(page, () => !!document.querySelector('.cfa-slot.is-on')); await settle(page, 300);
    const lit = await page.evaluate(() => document.querySelector('.cfa-slot.is-on').getAttribute('data-grp'));
    must(lit === g, 'the empty slot of ' + g + ' opens another side', lit);
    await page.keyboard.press('Escape'); await settle(page, 300);
  }
});
const empty = scene('AC-13', () => L.kits(), async (page, s, must) => {
  const off = (n) => page.evaluate((q) => { const b = document.querySelector(q); return b.hidden || b.disabled || !b.getClientRects().length; }, foot(n));
  must(await off('cancel') && await off('clear') && !await page.locator(C + '.cfa-when:visible').count(), 'an empty slot can be emptied, discarded or given conditions');
  await supply(page, 5);
  must(await off('cancel') && !await off('clear') && !await page.locator(C + RING).count(), 'a slot with nothing changed can be discarded, can\'t be emptied, or a lesson points at its Save');
  await press(page, foot('clear'));
  const lit = await page.evaluate(() => { const e = document.querySelector('.cfa-slot.is-on'); return e && e.getAttribute('data-slot') + ':' + e.getAttribute('data-grp') + (e.classList.contains('is-empty') ? ':empty' : ''); });
  must(lit === '5:drink:empty' && !bars(s).length && await one(page, C + '.cfa-say') === 'Unsaved Changes' && await off('clear') && await page.locator(C + RING).count() === 1, 'a cleared slot is not the one open, empty and unsaved', [lit, bars(s).length, await one(page, C + '.cfa-say')]);
  const focus = await page.evaluate(() => (document.activeElement.closest('.cfa') ? document.activeElement.getAttribute('data-focus') : null));
  must(focus === 'slot.5', 'Clear Slot drops the keyboard\'s place', focus);
  await press(page, foot('save')); await settle(page, 400);
  must(bars(s).length === 1 && !bars(s)[0][5] && bars(s)[0].filter(Boolean).length === 5 && !await page.locator(WIN).count(), 'the bar without it', bars(s).map((b) => b.filter(Boolean).length));
});

const settles = scene('AC-14', () => L.kits(), async (page, s, must) => {
  const say = () => one(page, C + '.cfa-say'), stands = () => page.locator(WIN).count(), again = async () => { await openWin(page, 'k', 'configure-action'); await wait(page, () => !!document.querySelector('.cfa-foot')); await settle(page, 300); };
  await press(page, foot('save')); await settle(page);
  must(!await stands() && !bars(s).length, 'Save with nothing changed', [await stands(), bars(s).length]);
  await again(); await press(page, slot(1)); await press(page, x('add'));
  for (const way of ['Escape', 'the X']) {
    await page.focus(slot(1));
    if (way === 'Escape') await page.keyboard.press('Escape'); else await page.click('[data-hs-close="configure-action"]');
    await settle(page);
    must(await stands() === 1 && await say() === 'Save changes before closing?' && await page.evaluate(() => document.activeElement.getAttribute('data-x')) === 'save', way + ' drops a change, or is not answered', [await stands(), await say()]);
  }
  /* a free slot of the Action Bar itself, pressed with the change unsaved */
  await page.evaluate(() => document.querySelector('.hi-rows .hb-slot.is-empty[data-slot]').click()); await settle(page);
  must(await say() === 'Unsaved Changes' && (await facts(page)).name === 'Empty Slot', 'the Action Bar\'s own slot drops the change', [await say(), await facts(page)]);
  /* Loadouts opened over it, and one of its own slots looked at */
  await page.keyboard.press('p'); await page.click(TILE); await wait(page, () => !!document.querySelector('.hs-win[data-hs-win="hunt-prep"] .cfa-foot')); await settle(page, 300);
  must(!(await say()), 'a page of Loadouts reads the window\'s changes', await say());
  await page.click('[data-hs-close="hunt-prep"]'); await again();
  must(await say() === 'Unsaved Changes', 'a look at Loadouts drops the change', await say());
  await press(page, foot('cancel')); await settle(page);
  must(!await stands() && !bars(s).length, 'Discard leaves it open or sends', [await stands(), bars(s).length]);
  await again(); await press(page, slot(1));
  must((await lines(page)).length === 2 && !(await say()), 'a discarded change is still there', [await lines(page), await say()]);
  /* the server's bar moves under the window: Rend gets a condition elsewhere */
  await press(page, x('add'));
  s.env.hunt_settings.slots[0].conditions = [{ metric: 'self_mana_pct', op: 'gte', value: 40 }];
  await pushEnvelope(page, s);
  await press(page, foot('save')); await settle(page, 400);
  const b = bars(s)[0] || [];
  must(bars(s).length === 1 && b[1].conditions.length === 3 && b[0].conditions.length === 1, 'a save undoes what the server changed meanwhile', b.slice(0, 2));
});

/* the shell measures the window again every second or two (window-fit.js), and whatever is scrolled in it stays where it stands */
const stands = scene('AC-16', () => withRunes(L.kitsInHunt()), async (page, s, must) => {
  await press(page, pick('gash'));
  while (await page.locator(x('add')).count()) await page.click(x('add'));
  const top = () => page.evaluate(() => Math.round(document.querySelector('.cfa-list').scrollTop));
  const was = await top();
  for (let i = 0; i < 3; i++) { await page.evaluate(() => window.dispatchEvent(new Event('resize'))); await settle(page, 200); }
  must(was > 0 && await top() === was, 'the list slides while nobody touches it', [was, await top()]);
  must(!(await page.evaluate(LOOK)).lost, 'the picked ability left the list', null);
}, LOW[1]);

/* as launcher-coach.js writes a lesson read in a window */
const LESSON = '<p class="hs-pointer is-line" role="note" data-tutorial="food"><button type="button" class="hs-coach-min"></button><b>Food and Healing</b> <span class="hs-coach-text">Cooked Shrimp in Supplies is eaten when HP drops under 60%. Food is the main source of healing in a hunt.</span>'
  + '<span class="hs-coach-foot"><span class="hs-coach-place">1 of 7</span><button type="button" class="hs-coach-off" data-hs-act="coach-off">Hide Tips</button><button type="button" class="hs-coach-got">Next</button></span></p>';
const FOLDED = '<p class="hs-pointer is-min has-close" role="note" data-tutorial="food"><button type="button" class="hs-coach-tab">Food and Healing</button><button type="button" class="hs-coach-close"></button></p>';
const lessons = [...LOW, SIZES[0]].map((size) => scene('AC-15', () => withRunes(L.kitsInHunt()), async (page, s, must, shot) => {
  const read = (html) => page.evaluate((h) => { document.querySelector('[data-hs-win="configure-action"] > .hs-win-coach').innerHTML = h; }, html);
  const look = async (what) => {
    await page.evaluate(() => window.dispatchEvent(new Event('resize'))); await settle(page, 300);
    const v = await page.evaluate(LOOK), at = await page.evaluate(() => {
      const h = (q) => document.querySelector('[data-hs-win="configure-action"] > ' + q).getBoundingClientRect(), tip = h('.hs-win-coach > .hs-pointer'), rail = [...document.querySelectorAll('[data-hs-win="configure-action"] > .hs-win-head button')].filter((b) => b.getClientRects().length);
      return { under: Math.round(document.querySelector('.cfa-strip').getBoundingClientRect().top - tip.bottom), over: Math.round(tip.top - h('.hs-win-head .hs-win-title').bottom), x: rail.some((b) => { const r = b.getBoundingClientRect(); return document.elementFromPoint(r.left + r.width / 2, r.bottom - 2) !== b; }),
        framed: getComputedStyle(document.querySelector('[data-hs-win="configure-action"] > .hs-win-coach > .hs-pointer')).borderTopWidth !== '0px',
        /* a press of the lesson with something else over its middle or near its ends (T164: the head lay over Next) */
        dead: [...document.querySelectorAll('[data-hs-win="configure-action"] > .hs-win-coach button')].filter((b) => { const r = b.getBoundingClientRect(); return [[0.5, 0.5], [0.15, 0.2], [0.85, 0.8]].some(([w, h]) => document.elementFromPoint(r.left + r.width * w, r.top + r.height * h) !== b); }).map((b) => b.className) };
    });
    await shot(page, 'configure-action-' + size.join('x') + '-lesson-' + what.replace(/ /g, '-'));
    must(at.under >= 0 && at.over >= 0 && !at.x && !at.framed && !at.dead.length, 'a lesson lies on the slots, the title, ? or X, or can\'t be pressed, ' + size.join('x') + ' ' + what, at);
    /* on the lowest screen a third condition takes the list's last row: the pick stands in its niche */
    const roomy = what === 'one pick' || (size !== LOW[1] && what === 'three conditions');
    must(!v.off && !v.out.length && !v.over.length && (!roomy || (!v.lost && v.room[0] >= 24)) && v.scrolls <= 1, 'under a lesson, ' + size.join('x') + ' ' + what, v);
  };
  await read(LESSON.replace(' Food is the main source of healing in a hunt.', '')); await look('a short lesson');
  await read(LESSON); await press(page, pick('gash')); await look('one pick');
  while (await page.locator(x('add')).count()) await page.click(x('add'));
  await look('three conditions');
  await page.evaluate(() => { document.querySelector('.hs-win-coach .hs-coach-text').textContent += ' It is used before a potion, and one Food every six seconds at most.'; });
  await page.evaluate(() => { document.querySelector('.hs-win-coach .hs-coach-foot').innerHTML = '<span class="hs-coach-place">2 de 7</span><button type="button" class="hs-coach-off">Voltar</button><button type="button" class="hs-coach-off" data-hs-act="coach-off">Ocultar Dicas</button><button type="button" class="hs-coach-got">Próxima</button>'; });
  await look('a longer lesson');
  await read(FOLDED); await look('minimized');
}, size));

const ONLY = process.argv.includes('--only') ? { rules: process.argv[process.argv.indexOf('--only') + 1].split(',') } : null;
const RULES = [['AC-20', kept], ['AC-2', strip], ['AC-2', adds], ['AC-3', list], ['AC-3', none], ['AC-3', stored], ['AC-3', storedOut], ['AC-4', pointed], ['AC-5', conditions], ['AC-6', runes], ['AC-7', carries], ['AC-7', carriesNot], ['AC-8', moves], ['AC-17', later], ['AC-17', added], ['AC-17', gap], ['AC-17', again], ['AC-18', dropped], ['AC-19', swaps], ['AC-19', over], ['AC-9', hosted], ['AC-9', hostedLow], ['AC-10', refused], ['AC-12', tips], ['AC-12', wholeTip], ['AC-13', empty], ['AC-22', sides], ['AC-14', settles], ...lessons.map((f) => ['AC-15', f]), ['AC-16', stands]];
async function checks(overrides, shots, opts) {
  return pageRun(overrides, shots, ONLY ? Object.assign({}, opts, ONLY) : opts, null, async ({ fails, open, shot, runs }) => {
    if (runs('AC-1')) await looks(open, shot, fails);
    const due = RULES.filter(([id]) => runs(id)).map(([, play]) => () => play(open, shot, fails));
    if (runs('AC-11')) due.push(() => switchOff(open, fails));
    for (let i = 0; i < due.length; i += 2) await Promise.all(due.slice(i, i + 2).map((f) => f()));
  });
}
const MUTANTS = [
  ['AC-1 the conditions take the room of the foot', 'src/styles/iron-action.css', '.cfa-list { flex: 1; min-height: 0;', '.cfa-list { flex: none; height: 330px;'],
  ['AC-1 Leave Hunt stands beside five tiers', 'src/styles/iron-action.css', '.cfa-out { display: flex;', '.cfa-out { width: 420px; display: flex;'],
  ['AC-1 the window grows with what it shows', 'src/styles/iron-action.css', '[data-hs-win="configure-action"] { height: 552px; }', '[data-hs-win="configure-action"] { height: auto; }'],
  ['AC-1 the mana and the cooldown stand below the other facts', 'src/shell/windows/action-iron/facts.js', "  return (lands ? row(landsLabel(r), lands) : '') + row('ironhud.cooldown',", "  return row('configure.targets', targetsOf(r)) + effectRows(k) + statusRows(r, k.version) + (lands ? row(landsLabel(r), lands) : '') + row('ironhud.cooldown',"],
  ['AC-1 a low window keeps the tall layout', 'src/styles/iron-action.css', '@container cfa (max-height: 450px) {', '@container cfa (max-height: 40px) {'],
  ['AC-1 the lowest window keeps the low one\'s lines', 'src/styles/iron-action.css', '@container cfa (max-height: 270px) {', '@container cfa (max-height: 27px) {'],
  ['AC-1 a condition more pushes the pick out of the list', 'src/shell/windows/action-iron/page.js', 'if (v.seen !== now) {', 'if (!(v.seen || "").startsWith(at)) {'],
  ['AC-1 five parts share the line by the old widths', 'src/styles/iron-action.css', 'field-sizing: content; flex: 1 0 auto;', 'flex: 1 1 84px;'],
  ['AC-19 the list hides what a pick takes off the bar', DIR + 'page.js', "return o.replaces ? o.rival : '';", "return '';"],
  ['AC-19 the facts say it last', DIR + 'facts.js', 'html: replacesHtml(q.rivalOf(id), (pick && q.gone) || []) + saysHtml', 'html: saysHtml'],
  ['AC-19 a pick over another does not name it', DIR + 'page.js', 's.was && d.action.id && keyOf(s.was.action)', 'false && keyOf(s.was.action)'],
  ['AC-2 another slot drops the change', DIR + 'copy.js', 'write: (i, slot) => { bar[i] = slot; },', 'write: (i, slot) => { bar = serverBar(cs); bar[i] = slot; },'],
  ['AC-2 Save leaves the window open', DIR + 'copy.js', 'done = () => { host.drop(); closeSlot(cs); onOk(); };', 'done = () => {};'],
  ['AC-2 food takes the ability\'s place', DIR + 'page.js', 'if (tabOf(a) === tabOf(d.action)) return undefined;', 'if (a) return undefined;'],
  ['AC-2 the list jumps under the pointer', DIR + 'page.js', "v.seen = tabOf(a) + '|' + i + '|';", ''],
  ['AC-2 a pick the bar holds is put there twice', DIR + 'page.js', "const held = (editBar(cs) || []).findIndex((w) => w && keyOf(w.action) === keyOf(a))", 'const held = -1'],
  ['AC-2 a + opens the first group', DIR + 'strip.js', '(groups.find((g) => g.id === grp) || groups[0]).id', 'groups[0].id'],
  ['AC-3 an ability is a name and a cost', DIR + 'list.js', 'familyOf(r.action.id) || kindOf(r.action.id)', 'familyOf(r.action.id)'],
  ['AC-3 Show All shows no more', DIR + 'list.js', 'rows: every || !some.length ? all :', 'rows: !some.length ? all :'],
  ['AC-3 a hero who can use none reads an empty list', DIR + 'list.js', 'rows: every || !some.length ? all :', 'rows: every ? all :'],
  ['AC-3 the open slot ticks its own action', DIR + 'page.js', 'q.wires.filter((w, i) => w && i !== s.open)', 'q.wires.filter((w) => w)'],
  ['AC-3 food in Storage is hidden', DIR + 'page.js', 'bag: usableOf(cs),', "bag: usableOf(cs).filter((r) => r.id !== 'cooked_lobster'),"],
  ['AC-3 a hunt counts Storage', DIR + 'page.js', 'bag: usableOf(cs),', "bag: usableOf(cs).concat({ id: 'cooked_lobster', qty: 200 }),"],
  ['AC-4 the pointer changes nothing', DIR + 'page.js', "if (k && !rests && keyOf(v.hover) !== keyOf(k)) { v.hover = k; repaint(); }", ''],
  ['AC-4 the facts stay on the last row', DIR + 'page.js', 'if (v.hover && list.contains(ev.target) && !list.contains(to)) { v.hover = null; repaint(); }', ''],
  ['AC-4 under another tab the slot reads empty', DIR + 'page.js', 'const picked = listed || !d.action.id ? listed :', 'const picked = listed || true ? listed :'],
  ['AC-5 a typed number leaves its range', DIR + 'page.js', "if (c && metricOf(c).range) hit.value =", 'if (false) hit.value ='],
  ['AC-5 the gauge can\'t be dragged', DIR + 'page.js', "dragGauge(ctx, cs, s, Number(hit.getAttribute('data-i')), ev, hit, repaint); return true; }", 'return true; }'],
  ['AC-5 the gauge is never let go', DIR + 'page.js', 'doc.removeEventListener(type, fn);', 'void fn;'],
  ['AC-5 a fourth condition is offered', DIR + 'when.js', 'c.length < MAX_CONDITIONS ?', 'c.length <= MAX_CONDITIONS ?'],
  ['AC-6 the Shop\'s share is left out of the gain', 'src/shell/windows/action-iron/facts.js', '.outPm * BASIC_EFFECT_SHARE) - 100', '.outPm) - 100'],
  ['AC-6 a tier pressed stays', DIR + 'page.js', 'on: !runeSupplyOf(d.action).own.includes(id)', 'on: true'],
  ['AC-6 Leave Hunt still buys', DIR + 'page.js', ".onEmpty === 'leave' ? 'store' : 'leave' }", ".onEmpty === 'leave' ? 'store' : 'store' }"],
  ['AC-7 a hunt\'s supplies are not there', DIR + 'page.js', 'const c = pick || !row ? q.carry : null;', 'const c = null;'],
  ['AC-8 Use Earlier uses it later', DIR + 'strip.js', "move('earlier', t('ironhud.earlier'), '◂', p.prev)", "move('earlier', t('ironhud.earlier'), '◂', p.next)"],
  ['AC-9 the narrower page keeps the wide line', 'src/styles/iron-action.css', 'field-sizing: content; flex: 1 0 auto;', 'flex: 1 1 60px;'],
  ['AC-9 Back loses an added condition', 'src/shell/windows/configure-action.js', "/* hosted by Hunt prep, the change is in its copy now: the window's Back keeps it (bar-draft.js keepInHost, the 139 audit's B1) */\n    keepInHost(cs);", ''],
  ['AC-10 a refusal marks nothing', DIR + 'page.js', 'Number.isInteger(s.error.condition) ? s.error.condition : null', 'null'],
  ['AC-10 the controls work while a save is out', DIR + 'page.js', "prop(b, 'disabled', off || b.hasAttribute('data-off'))", "prop(b, 'disabled', b.hasAttribute('data-off'))"],
  ['AC-11 the new page is drawn for everyone', 'src/shell/windows/social-iron/door.js', 'on: (doc) => uiIron(doc)', 'on: () => true'],
  ['AC-17 Use Later stops at its own group', DIR + 'strip.js', "const line = kind === 'food'", "const line = picked && kind === 'spells' ? groups.find((g) => g.at.includes(s.open)).at : kind === 'food'"],
  ['AC-17 a gap before the others is not closed', DIR + 'page.js', "{ goUnder(cs, v, s, { type:", "{ void ({ type:"],
  ['AC-17 Clear Slot forgets the priority', DIR + 'page.js', '    v.kept = s.open;\n', ''],
  ['AC-18 a drop stays inside its group', 'src/shell/bar-groups.js', '(to === null || plan.rank.has(to));', '(to === null || plan.groups.some((g) => g.at.includes(from) && g.at.includes(to)));'],
  ['AC-18 a drop only trades places', 'src/shell/bar-groups.js', 'order.splice(to, 0, order.splice(was, 1)[0]);', '[order[to], order[was]] = [order[was], order[to]];'],
  ['AC-20 the note is never made', 'src/shell/slot-waits.js', "bar && keptToHelp(d, bar) ? 'kept' : ''", "''"],
  ['AC-20 a second slot changes nothing', 'src/shell/slot-waits.js', '&& !waitsToHelp(s));', '&& false);'],
  ['AC-12 the moves say nothing', DIR + 'page.js', "if (kind === 'earlier' || kind === 'later') return", "if (kind === 'never') return"],
  ['AC-12 the warning does not say why', DIR + 'page.js', "if (kind === 'risk') return q.risk ?", "if (kind === 'risk') return false ?"],
  ['AC-8 a new order is not a change', DIR + 'copy.js', 'changed: () => bar.some((w, i) => keyOf(w) !== was[i])', 'changed: () => bar.some((w) => !was.includes(keyOf(w)))'],
  ['AC-10 the refused slot stays shut', DIR + 'copy.js', '      openOther(cs, r.slot);\n', ''],
  ['AC-12 a condition cut short says no more', DIR + 'page.js', "if (kind === 'cond') return d.conditions[Number(id)] && isCut(el) ?", "if (kind === 'cond') return false ?"],
  ['AC-12 every condition has a tooltip', DIR + 'page.js', '&& isCut(el) ?', '&& true ?'],
  ['AC-13 Clear Slot saves and shuts the window', DIR + 'page.js', "if (x === 'clear' && bar && bar.send) {", 'if (false) {'],
  ['AC-13 a lesson points at a Save with nothing to save', DIR + 'page.js', "attr(foot('save'), 'data-idle', copy && !changed ? '' : null);", ''],
  ['AC-13 the keyboard loses its place', DIR + 'page.js', 'if (to) to.focus();', ''],
  ['AC-14 Save with nothing changed sends the bar', DIR + 'copy.js', 'if (!host.changed()) { done(); return; }', ''],
  ['AC-14 the X drops a change', 'src/shell/bar-draft.js', '  return !s.ask;\n', '  return true;\n'],
  ['AC-14 the X is not answered', DIR + 'page.js', "answerShut(say, foot('save')); }", '}'],
  ['AC-14 the X with a change only blinks', DIR + 'page.js', "t(asks ? 'ironhud.save_ask'", "t(false ? 'ironhud.save_ask'"],
  ['AC-14 a look at Loadouts drops a change', DIR + 'copy.js', 'if (h === was) return h; } else was = copyOf(cs);', 'if (h === was) return h; } was = copyOf(cs);'],
  ['AC-14 the window by itself edits the loadout looked at last', DIR + 'copy.js', 'if (paged && h && h !== was) return null;', 'if (h && h !== was) return null;'],
  ['AC-14 a discarded change comes back', DIR + 'page.js', "if (x === 'cancel' && bar && bar.drop) bar.drop();", ''],
  ['AC-14 a save undoes what the server changed', DIR + 'copy.js', 'if (!set || set.slots === seen) return true;', 'return true;'],
  ['AC-16 a pass of the shell slides the list', 'src/shell/window-fit.js', 'if (y && e.scrollTop !== y) e.scrollTop = y;', 'void [e, y];'],
  ['AC-16 every pass takes the cap off first', 'src/shell/shell.js', '(p.height || !uiIron(doc))', 'true'],
  ['AC-15 the lesson lies on the headings', 'src/styles/iron-action.css', '.hs-win-body:has(> .cfa-host) { margin-top: 0; }', '.hs-win-body:has(> .cfa-host) { margin-top: -12px; }'],
  ['AC-15 the head lies over the lesson\'s presses', 'src/styles/iron-action.css', 'position: relative; z-index: 4; margin: calc(-14 * var(--m-ap)) 0 0;', 'margin: calc(-14 * var(--m-ap)) 0 0;'],
  ['AC-15 a minimized lesson draws its frame over the cells', 'src/styles/iron-action.css', '.hs-pointer.is-min { border: 0; }', '.hs-pointer.is-min { }'],
  ['AC-15 Minimize lies on the X', 'src/styles/iron-action.css', '> .hs-coach-min { top: calc(3 * var(--m-ap));', '> .hs-coach-min { top: -2px;'],
  ['AC-15 a longer lesson lays the conditions on the presses', 'src/styles/iron-action.css', '.cfa-when { flex: 0 1 auto; overflow-y: auto; max-height: none; }', '.cfa-when { overflow: visible; }'],
  ['AC-15 the lesson takes the page\'s room', 'src/styles/iron-action.css', '@media (max-height: 899px) {', '@media (max-height: 89px) {'],
  ['AC-13 an empty slot can be emptied', DIR + 'page.js', "prop(foot('clear'), 'hidden', !q.strip.wires[s.open]);", ''],
];
async function main() {
  const g = { guard: 'tests/action-iron.mjs', green: 'Configure Action stands whole at every size in town, in a hunt and from Loadouts, each press sends its one intent, Save sends every change at once and closes, no change is lost unasked; the switch off is today\'s window',
    pure: null, checks, mutants: MUTANTS, companion: {}, judges: {} };
  if (process.argv.includes('--mutate')) return mutate(g);
  return plain(g);
}

main().then((code) => process.exit(code));
