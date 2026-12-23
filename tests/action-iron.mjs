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
//   AC-2  the strip: the open slot is lit, a + opens a free slot in its own group, and another slot pressed with a change not saved asks: Save sends one
//         intent and opens it, Discard sends none and opens it
//   AC-3  the list: what the hero can use, Show All with what each of the rest needs, a tick on what another slot holds, and each tab's own columns
//   AC-4  the facts follow the pointer and go back to the pick, which stands there whichever tab is on show; a food is compared with the pick
//   AC-5  the conditions: a pick starts with its own, each part changes, a typed number is kept in range, the gauge is dragged, three at most, one removed;
//         Save sends exactly what stands there
//   AC-6  a spell's runes: a tier ticked, the Shop's tier when they run out, or Leave Hunt, each saved as chosen
//   AC-7  in a hunt a supply can be carried in with one intent, and in town the line is not there
//   AC-8  Use Earlier and Use Later each send one intent, the window stays on the same action and says Saved
//   AC-9  from Loadouts nothing is sent until Save, Back keeps the change, and Save saves that loadout once; its narrower page stands whole on a low screen
//   AC-10 a refusal says why, marks its condition and keeps the change; while a save is out every control is off
//   AC-11 the switch off: today's window, and the new page, its sheet and its words never asked for
//   AC-12 what has no words on it says what it is: a slot, the two moves, the tick, a rune, Leave Hunt, the max hit's warning and the wait's; a condition whose
//         words don't fit reads whole under the pointer, and one that does has no tooltip
//   AC-13 an empty slot has no conditions and nothing to save or clear; Clear Slot sends the bar without it and stays on it
//   AC-14 Save stays on the slot and says Saved, so two slots are set in one opening; asked by the X, Save shuts the window
//   AC-15 a lesson open in the window stands over the slots' headings, never on them
//   AC-16 a list scrolled to the pick stays there while the shell measures the window again
// Exit: 0 green · 1 a rule failed · 2 harness error.
// ci-step: in-page-22 | Configure Action in the new interface - whole at every size, one intent a press, nothing lost unasked
// ci-run: node tests/action-iron.mjs
// ci-run: node tools/mutant-gate.mjs node tests/action-iron.mjs --mutate
// mutant-anchors: src/shell/windows/action-iron/page.js src/shell/windows/action-iron/strip.js src/shell/windows/action-iron/list.js src/shell/windows/action-iron/facts.js
// mutant-anchors: src/shell/windows/action-iron/when.js src/shell/windows/configure-action.js src/shell/windows/social-iron/door.js src/styles/iron-action.css
// ════════════════════════════════════════════════════════════════════════
import { wait, pageRun, plain, mutate, openWin, sent } from './_alpha-windows.mjs';
import * as L from './_loadout-scenes.mjs';

const DIR = 'src/shell/windows/action-iron/';
const WIN = '.hs-win[data-hs-win="configure-action"]:not(.is-leaving) ', C = '.cfa ';
const SIZES = [[1366, 768], [1911, 936]], LOW = [[1366, 603], [1280, 555]];   // LOW: small laptops, 1366x641 and 1280x593, less the 38 px a real ground's name takes from the window in a hunt (played 2026-12-23)
const x = (name, more = '') => C + '[data-x="' + name + '"]' + more;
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
  /* the pick stands in the list under its heading, whatever is written below it */
  const on = root.querySelector('.cfa-list .is-on'), head = on && on.closest('.cfa-run') && on.closest('.cfa-run').querySelector('.cfa-head'), o = on && on.getBoundingClientRect(), top = Math.max(list.top, head && vis(head) ? head.getBoundingClientRect().bottom : 0);
  const lost = !!on && Math.min(o.bottom, list.bottom) - Math.max(o.top, top) < 24;
  return { size: Math.round(f.width) + 'x' + Math.round(f.height), off: f.left < -1 || f.top < -1 || f.right > innerWidth + 1 || f.bottom > innerHeight + 1, over, short, cut, lost, room: [Math.round(list.height), facts.clientHeight, told + ' of ' + lines.length], rows: list.height >= (low ? (three ? 34 : 60) : 120) && (low ? told >= Math.min(4, lines.length) : facts.clientHeight >= Math.min(120, facts.scrollHeight)),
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
      if (v.off || v.out.length || v.scrolls > 1 || v.cut.length || v.over.length || v.short.length || (v.lost && !/pointer|compared/.test(what)) || !v.rows || v.size !== first) fails.push('AC-1 ' + name + ', ' + what + ': ' + JSON.stringify({ ...v, first }));
    };
    await look('an empty slot');
    await page.click(pick('gash')); await look('an ability with runes');
    await page.click(x('add')); await page.click(x('add')); if (await page.locator(x('add')).count()) await page.click(x('add'));
    await page.selectOption(C + '[data-f="metric"][data-i="1"]', 'effect_missing'); await page.selectOption(C + '[data-f="metric"][data-i="2"]', 'enemies_in_aoe');
    await look('three conditions');
    /* five parts on a line: whole in English; a longer language reads the rest under the pointer (AC-12) */
    if (!lang) { await page.selectOption(C + '[data-f="metric"][data-i="1"]', 'allies_below'); await page.selectOption(C + '[data-f="metric"][data-i="2"]', 'enemy_casting'); await look('conditions of five parts'); }
    await page.click(slot(1)); await look('changes asked about');
    await page.click(foot('cancel')); await look('another slot');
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
  /* a change, and another slot pressed */
  await press(page, x('add')); await press(page, slot(1));
  must(await lit() === '0:attack' && /^Unsaved Changes$/i.test(await say() || '') && (await texts(page, foot('cancel')))[0].toLowerCase() === 'discard', 'another slot takes the change unasked', [await lit(), await say()]);
  must(!bars(s).length, 'the question sent a bar', bars(s).length);
  await press(page, foot('cancel'));
  must(await lit() === '1:support_healing' && !bars(s).length && !(await say()), 'Discard does not drop the change and go on', [await lit(), bars(s).length, await say()]);
  await press(page, slot(0));
  must((await lines(page)).length === 0, 'a discarded condition is still there', await lines(page));
  await press(page, x('add')); await press(page, slot(1)); await press(page, foot('save')); await wait(page, () => !!document.querySelector('.cfa-slot.is-on[data-slot="1"]')); await settle(page);
  const b = bars(s);
  must(b.length === 1 && b[0][0].conditions.length === 1 && await lit() === '1:support_healing', 'Save does not send the change once and go on', [b.length, b[0] && b[0][0], await lit()]);
  /* the whole bar goes with it, unharmed */
  must(b.length === 1 && b[0].filter(Boolean).map((w) => w.action.id).join() === 'rend,mend,cooked_trout,salted_trout,goldenroot_tea,thin_turnip_juice', 'the saved bar', b[0] && b[0].filter(Boolean).map((w) => w.action.id));
});

const list = scene('AC-3', () => L.kits(), async (page, s, must) => {
  const names = () => texts(page, C + '.cfa-list .cfa-ab > span > b'), held = () => page.evaluate(() => [...document.querySelectorAll('.cfa-list .is-held')].map((e) => e.getAttribute('data-id')).join());
  const some = await names();
  must(some.length > 2 && !await page.locator(C + '.cfa-ab.is-locked').count(), 'an ability the hero can\'t use is listed first', some);
  must(await held() === 'rend,mend', 'the ticks are not on what the bar holds', await held());
  const all = Number((/\d+/.exec(await one(page, x('every')) || '') || [])[0]);
  await press(page, x('every'));
  const every = await names();
  must(every.length === all && all > some.length, 'Show All ' + all + ' lists', every.length);
  const need = await page.evaluate(() => [...document.querySelectorAll('.cfa-ab.is-locked')].filter((e) => !e.querySelector('small').textContent.trim()).map((e) => e.getAttribute('data-id')));
  must(!need.length && await page.locator(C + '.cfa-ab.is-locked').count(), 'a locked ability does not say what it needs', need);
  await press(page, x('every'));
  must((await names()).length === some.length, 'Show Usable does not go back', await names());
  await press(page, slot(0));
  must(await held() === 'mend', 'the open slot\'s own action is ticked as held elsewhere', await held());
  await press(page, x('tab', '[data-tab="food"]'));
  const heads = await texts(page, C + '.cfa-head'), trout = await page.evaluate(() => [...document.querySelectorAll('.cfa-row[data-id="cooked_trout"] .cfa-n')].map((e) => e.textContent));
  must(heads.length === 2 && /FOOD\s+HEALTH\s+PRICE\s+PER 100\s+CARRIED/i.test(heads[0]) && /DRINK\s+MANA/i.test(heads[1]), 'the columns of Food and Drink', heads);
  must(trout.length === 4 && Number(trout[0]) > 0 && trout[3] === '140', 'a food\'s row', trout);
  await press(page, x('tab', '[data-tab="ammo"]'));
  must(/DAMAGE\s+PRICE PER 100\s+CARRIED/i.test((await texts(page, C + '.cfa-head')).join()), 'the columns of Ammunition', await texts(page, C + '.cfa-head'));
  must(!bars(s).length, 'a look through the lists sent a bar');
});

/* the fixture's own hero: a Shield hero under the Level of each of its abilities */
const none = scene('AC-3', () => () => {}, async (page, s, must) => {
  const rows = await page.locator(C + '.cfa-ab').count(), locked = await page.locator(C + '.cfa-ab.is-locked').count();
  must(rows > 0 && locked === rows && !await page.locator(x('every')).count(), 'a hero who can use none of them reads an empty list', [rows, locked]);
});

const pointed = scene('AC-4', () => L.kits(), async (page, s, must) => {
  const off = async () => { await page.mouse.move(4, 4); await settle(page); };
  must((await facts(page)).name === 'Empty Slot', 'an empty slot\'s facts', await facts(page));
  await page.hover(pick('mend')); await settle(page);
  const mend = await facts(page);
  must(mend.name === 'Mend' && /15/.test(mend.rows['Mana Cost']) && !!mend.rows.Cooldown && !!mend.rows.Healing && !!mend.rows.Targets, 'the facts do not follow the pointer', mend);
  await off();
  must((await facts(page)).name === 'Empty Slot', 'the pointer off the list, the facts stay', await facts(page));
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
  await press(page, pick('mend'));
  must((await lines(page)).join() === 'Health Below 50', 'Mend does not start with its own condition', await lines(page));
  await press(page, x('dec', '[data-i="0"]')); must(await val(0) === '45', '− does not take 5%', await val(0));
  await press(page, x('inc', '[data-i="0"]')); await press(page, x('inc', '[data-i="0"]')); must(await val(0) === '55', '+ does not add 5%', await val(0));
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
  const n = Number(await val(1));
  must(await page.locator(C + '[data-cond="1"] .cfa-gauge.is-pips > i.is-on').count() > 0, 'a count has no pips', await lines(page));
  await page.selectOption(C + '[data-f="metric"][data-i="2"]', 'effect_missing'); await settle(page);
  await page.selectOption(C + '[data-f="effect"][data-i="2"]', { index: 1 }); await settle(page);
  const effect = await page.inputValue(C + '[data-f="effect"][data-i="2"]');
  await press(page, foot('save')); await settle(page, 500);
  const c = (bars(s)[0] || [])[6];
  must(bars(s).length === 1 && c && c.action.id === 'mend' && JSON.stringify(c.conditions.map((k) => [k.metric, k.op, k.value])) === JSON.stringify([['self_hp_pct', 'lt', 30], ['enemies_in_aoe', 'gte', n], ['effect_missing', c.conditions[2].op, effect]]), 'Save sent', c);
  /* one removed: the others keep their places */
  await press(page, x('drop', '[data-i="1"]'));
  must((await lines(page)).length === 2 && /^Health/.test((await lines(page))[0]) && /^Status Effect/.test((await lines(page))[1]), 'a condition removed takes another with it', await lines(page));
});

const runes = scene('AC-6', () => withRunes(L.kits()), async (page, s, must) => {
  const on = () => page.evaluate(() => [...document.querySelectorAll('.cfa-runes :is(.is-on, [aria-pressed="true"])')].map((e) => e.getAttribute('data-x') + ':' + (e.getAttribute('data-rune') || e.getAttribute('data-store') || '')).join());
  await press(page, slot(0));
  const was = await on();
  must(/^rune:/.test(was) && /store:/.test(was), 'Rend does not show the runes it casts on', was);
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
  must(bars(s).length === 1 && bars(s)[0][2].action.id === 'salted_trout' && bars(s)[0][3].action.id === 'cooked_trout', 'Use Earlier sent', bars(s).map((b) => b.map((w) => w && w.action.id)));
  must((await facts(page)).name === 'Salted Trout' && await one(page, C + '.cfa-prio b') === '1' && await page.isDisabled(x('move', '[data-focus="earlier"]')), 'the window leaves the action it moved', [await facts(page), await one(page, C + '.cfa-prio b')]);
  await press(page, x('move', '[data-focus="later"]')); await settle(page, 300);
  must(bars(s).length === 2 && bars(s)[1][3].action.id === 'salted_trout', 'Use Later sent', bars(s).length);
  must(await one(page, C + '.cfa-say') === 'Saved', 'a priority the server kept is not said', await one(page, C + '.cfa-say'));
  await press(page, x('add'));
  must(!(await one(page, C + '.cfa-say')), 'Saved stands over a change that is not', await one(page, C + '.cfa-say'));
});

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
  await press(page, slot(1)); await press(page, x('add'));
  const fine = s.answer.hr_action_set_options;
  s.answer.hr_action_set_options = () => ({ ok: false, error: 'bad_condition', slot: 1, condition: 1 });
  const out = await page.evaluate(() => { document.querySelector('.cfa-foot [data-x="save"]').click(); return [...document.querySelectorAll('.cfa button, .cfa select, .cfa input')].filter((e) => !e.disabled).map((e) => e.className); });
  must(!out.length, 'while a save is out these still work', out.slice(0, 6));
  await settle(page, 500);
  const say = await one(page, C + '.cfa-say');
  must(!!say && !/_/.test(say) && await page.evaluate(() => document.querySelector('.cfa-say').classList.contains('is-bad')), 'a refusal says', say);
  must((await page.evaluate(() => [...document.querySelectorAll('.cfa-line.is-bad')].map((e) => e.getAttribute('data-cond')).join())) === '1', 'the refused condition is not marked', await lines(page));
  must((await lines(page)).length === 2, 'the refusal drops the change', await lines(page));
  s.answer.hr_action_set_options = fine;
  await press(page, foot('save')); await settle(page, 500);
  must(bars(s).length === 2 && await one(page, C + '.cfa-say') === 'Saved', 'it can\'t be saved after a refusal', [bars(s).length, await one(page, C + '.cfa-say')]);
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
  await says(slot(1), /Mend/); await says(x('slot', '.is-plus'), /Available Slot/); await says(C + '.is-held > .cfa-tick', /On Action Bar/i);
  await press(page, slot(0));
  await says(C + '[data-focus="earlier"]', /Use Earlier/); await says(C + '[data-focus="later"]', /Use Later/);
  await says(x('rune'), /Rune.*Mana Cost.*Carried/s); await says(x('store'), /Shop Price/); await says(x('leave'), /Leave Hunt/);
  /* a heal used later than the hardest hit here allows, and a test that waits for monsters */
  await supply(page, 2);
  await page.fill(C + '[data-f="value"][data-i="0"]', '1'); await page.press(C + '[data-f="value"][data-i="0"]', 'Enter'); await settle(page);
  await says(C + '[data-tip="risk"]', /^Below Max Hit Taken/);
  await page.selectOption(C + '[data-f="metric"][data-i="0"]', 'enemies_in_aoe'); await settle(page);
  await page.selectOption(C + '[data-f="op"][data-i="0"]', 'gte'); await page.fill(C + '[data-f="value"][data-i="0"]', '3'); await page.press(C + '[data-f="value"][data-i="0"]', 'Enter'); await settle(page);
  await says(C + '[data-tip="note"]', /\d/);
  await says(C + '[data-f="metric"][data-i="0"]', /^$/);
});
const wholeTip = scene('AC-12', () => L.kits(), async (page, s, must) => {
  await press(page, slot(0)); await press(page, x('add')); await page.selectOption(C + '[data-f="metric"][data-i="0"]', 'enemy_casting'); await settle(page);
  await page.hover(C + '[data-f="metric"][data-i="0"]'); await settle(page, 450);
  const v = await page.evaluate(() => [...document.querySelectorAll('.ik-tip, .hs-tip, .hw-tip, [role="tooltip"]')].filter((e) => e.getClientRects().length).map((e) => e.textContent).join('|'));
  must(/Wrogowie rzucający zaklęcie.*na tego bohatera.*Co najmniej 1/.test(v), 'a condition cut short does not read whole under the pointer', v);
}, SIZES[0], { lang: 'pl-PL' });

const empty = scene('AC-13', () => L.kits(), async (page, s, must) => {
  const off = (n) => page.evaluate((q) => { const b = document.querySelector(q); return b.hidden || b.disabled || !b.getClientRects().length; }, foot(n));
  must(await off('save') && await off('clear') && !await page.locator(C + '.cfa-when:visible').count(), 'an empty slot can be saved, emptied or given conditions');
  await supply(page, 5);
  must(await off('save') && !await off('clear'), 'a slot with nothing changed can be saved, or can\'t be emptied');
  await press(page, foot('clear')); await settle(page, 400);
  must(bars(s).length === 1 && !bars(s)[0][5] && bars(s)[0].filter(Boolean).length === 5, 'Clear Slot sent', bars(s).map((b) => b.filter(Boolean).length));
  const lit = await page.evaluate(() => { const e = document.querySelector('.cfa-slot.is-on'); return e && e.getAttribute('data-slot') + ':' + e.getAttribute('data-grp') + (e.classList.contains('is-empty') ? ':empty' : ''); });
  must(lit === '5:drink:empty' && await one(page, C + '.cfa-say') === 'Saved' && await off('save') && await off('clear'), 'a cleared slot is not the one open, empty', [lit, await one(page, C + '.cfa-say')]);
});

const stays = scene('AC-14', () => L.kits(), async (page, s, must) => {
  const say = () => one(page, C + '.cfa-say'), name = async (n) => ((await texts(page, foot(n)))[0] || '').toLowerCase(), off = () => page.isDisabled(foot('save'));
  must(await name('cancel') === 'close', 'with nothing changed the press beside Save says', await name('cancel'));
  await press(page, pick('gash'));
  must(await name('cancel') === 'cancel' && !(await off()), 'a change can\'t be saved or cancelled', await name('cancel'));
  await press(page, foot('save')); await settle(page, 400);
  must(await page.locator(WIN).count() === 1 && (await facts(page)).name === 'Gash' && await say() === 'Saved' && await off() && await name('cancel') === 'close', 'Save does not stay on the slot', [await page.locator(WIN).count(), await say(), await name('cancel')]);
  const focus = () => page.evaluate(() => (document.activeElement.closest('.cfa') ? document.activeElement.getAttribute('data-focus') : null));
  must(await focus() === 'slot.6', 'Save drops the keyboard\'s place', await focus());
  await press(page, slot(1)); await press(page, x('add')); await press(page, foot('save')); await settle(page, 400);
  const b = bars(s);
  must(b.length === 2 && b[1][6].action.id === 'gash' && b[1][1].conditions.length === b[0][1].conditions.length + 1, 'the second slot of one opening', b.map((k) => k.filter(Boolean).length));
  /* asked by the X: Save shuts it, as was asked */
  await press(page, x('add')); await page.keyboard.press('Escape'); await settle(page);
  must(await page.locator(WIN).count() === 1 && /^Unsaved Changes$/i.test(await say() || ''), 'Escape drops a change unasked', await say());
  await press(page, foot('save')); await settle(page, 500);
  must(bars(s).length === 3 && !await page.locator(WIN).count(), 'Save, asked by the X, leaves the window open', bars(s).length);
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

const lesson = scene('AC-15', () => L.kitsInHunt(), async (page, s, must) => {
  const v = await page.evaluate(() => {
    const at = document.querySelector('[data-hs-win="configure-action"] > .hs-win-coach');
    at.innerHTML = '<div class="hs-pointer"><b class="hs-coach-title">Food and Healing</b><span class="hs-coach-text">Cooked Shrimp in Supplies is eaten when HP drops under 60%. Food is the main source of healing in a hunt.</span></div>';
    const h = (q) => document.querySelector(q).getBoundingClientRect(), foot = h('.cfa-foot'), runes = h('.cfa-facts');
    return { under: Math.round(h('.cfa-strip').top - h('[data-hs-win="configure-action"] > .hs-win-coach > .hs-pointer').bottom), out: Math.round(foot.bottom - h('.cfa').bottom), facts: Math.round(runes.height) };
  });
  must(v.under >= 0 && v.out <= 1, 'a lesson lies on the slots', v);
}, LOW[0]);

const ONLY = process.argv.includes('--only') ? { rules: process.argv[process.argv.indexOf('--only') + 1].split(',') } : null;
const RULES = [['AC-2', strip], ['AC-3', list], ['AC-3', none], ['AC-4', pointed], ['AC-5', conditions], ['AC-6', runes], ['AC-7', carries], ['AC-7', carriesNot], ['AC-8', moves], ['AC-9', hosted], ['AC-9', hostedLow], ['AC-10', refused], ['AC-12', tips], ['AC-12', wholeTip], ['AC-13', empty], ['AC-14', stays], ['AC-15', lesson], ['AC-16', stands]];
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
  ['AC-1 a low window keeps the tall layout', 'src/styles/iron-action.css', '@container cfa (max-height: 400px) {', '@container cfa (max-height: 40px) {'],
  ['AC-1 the lowest window keeps the low one\'s lines', 'src/styles/iron-action.css', '@container cfa (max-height: 270px) {', '@container cfa (max-height: 27px) {'],
  ['AC-1 a condition more pushes the pick out of the list', 'src/shell/windows/action-iron/page.js', 'if (v.seen !== now) {', 'if (!(v.seen || "").startsWith(at)) {'],
  ['AC-1 five parts share the line by the old widths', 'src/styles/iron-action.css', '.is-five > .cfa-sel { flex: var(--cfa-n, 10) 1 calc(var(--cfa-n, 10) * .5em + 20px);', '.is-five > .cfa-sel { flex: 1 1 84px;'],
  ['AC-2 another slot takes the change unasked', DIR + 'page.js', 'else if (!hosted(cs) && slotChanged(cs)) {', 'else if (false) {'],
  ['AC-2 Save forgets where it was going', DIR + 'page.js', 'saveOpen(cs, repaint, () => { turn(go); kept(); }); return true; }', 'saveOpen(cs, repaint, () => {}); return true; }'],
  ['AC-2 a + opens the first group', DIR + 'strip.js', '(groups.find((g) => g.id === grp) || groups[0]).id', 'groups[0].id'],
  ['AC-3 Show All shows no more', DIR + 'list.js', 'rows: every || !some.length ? all :', 'rows: !some.length ? all :'],
  ['AC-3 a hero who can use none reads an empty list', DIR + 'list.js', 'rows: every || !some.length ? all :', 'rows: every ? all :'],
  ['AC-3 the open slot ticks its own action', DIR + 'page.js', 'q.wires.filter((w, i) => w && i !== s.open)', 'q.wires.filter((w) => w)'],
  ['AC-4 the pointer changes nothing', DIR + 'page.js', "if (k && keyOf(v.hover) !== keyOf(k)) { v.hover = k; repaint(); }", ''],
  ['AC-4 the facts stay on the last row', DIR + 'page.js', 'if (v.hover && list.contains(ev.target) && !list.contains(to)) { v.hover = null; repaint(); }', ''],
  ['AC-4 under another tab the slot reads empty', DIR + 'page.js', 'const picked = listed || !d.action.id ? listed :', 'const picked = listed || true ? listed :'],
  ['AC-5 a typed number leaves its range', DIR + 'page.js', "if (c && metricOf(c).range) hit.value =", 'if (false) hit.value ='],
  ['AC-5 the gauge can\'t be dragged', DIR + 'page.js', "dragGauge(ctx, cs, s, Number(hit.getAttribute('data-i')), ev, hit, repaint); return true; }", 'return true; }'],
  ['AC-5 the gauge is never let go', DIR + 'page.js', 'doc.removeEventListener(type, fn);', 'void fn;'],
  ['AC-5 a fourth condition is offered', DIR + 'when.js', 'c.length < MAX_CONDITIONS ?', 'c.length <= MAX_CONDITIONS ?'],
  ['AC-6 a tier pressed stays', DIR + 'page.js', 'on: !runeSupplyOf(d.action).own.includes(id)', 'on: true'],
  ['AC-6 Leave Hunt still buys', DIR + 'page.js', ".onEmpty === 'leave' ? 'store' : 'leave' }", ".onEmpty === 'leave' ? 'store' : 'store' }"],
  ['AC-7 a hunt\'s supplies are not there', DIR + 'page.js', 'const c = pick || !row ? q.carry : null;', 'const c = null;'],
  ['AC-8 Use Earlier uses it later', DIR + 'strip.js', "move('earlier', t('ironhud.earlier'), '◂', p.prev)", "move('earlier', t('ironhud.earlier'), '◂', p.next)"],
  ['AC-9 the narrower page keeps the wide line', 'src/styles/iron-action.css', '@container cfa (max-width: 760px) {', '@container cfa (max-width: 76px) {'],
  ['AC-9 Back loses an added condition', 'src/shell/windows/configure-action.js', "/* hosted by Hunt prep, the change is in its copy now: the window's Back keeps it (bar-draft.js keepInHost, the 139 audit's B1) */\n    keepInHost(cs);", ''],
  ['AC-10 a refusal marks nothing', DIR + 'page.js', 'Number.isInteger(s.error.condition) ? s.error.condition : null', 'null'],
  ['AC-10 the controls work while a save is out', DIR + 'page.js', "prop(b, 'disabled', off || b.hasAttribute('data-off'))", "prop(b, 'disabled', b.hasAttribute('data-off'))"],
  ['AC-11 the new page is drawn for everyone', 'src/shell/windows/social-iron/door.js', 'on: (doc) => uiIron(doc)', 'on: () => true'],
  ['AC-12 the moves say nothing', DIR + 'page.js', "if (kind === 'earlier' || kind === 'later') return", "if (kind === 'never') return"],
  ['AC-12 the warning does not say why', DIR + 'page.js', "if (kind === 'risk') return q.risk ?", "if (kind === 'risk') return false ?"],
  ['AC-8 a priority is kept in silence', DIR + 'page.js', "if (x === 'move') { if (!hosted(cs)) kept();", "if (x === 'move') {"],
  ['AC-12 a condition cut short says no more', DIR + 'page.js', "if (kind === 'cond') return d.conditions[Number(id)] && isCut(el) ?", "if (kind === 'cond') return false ?"],
  ['AC-12 every condition has a tooltip', DIR + 'page.js', '&& isCut(el) ?', '&& true ?'],
  ['AC-13 a cleared slot shuts the window', DIR + 'page.js', "(x === 'clear' || (x === 'save' && !s.ask))", "x === 'save' && !s.ask"],
  ['AC-14 the keyboard loses its place', 'src/shell/windows/action-iron/page.js', "if (to) to.focus();", ""],
  ['AC-14 Save shuts the window', DIR + 'page.js', "(x === 'clear' || (x === 'save' && !s.ask))", "x === 'clear'"],
  ['AC-14 asked by the X, Save stays', DIR + 'page.js', "(x === 'save' && !s.ask))", "x === 'save')"],
  ['AC-16 a pass of the shell slides the list', 'src/shell/window-fit.js', 'if (y && e.scrollTop !== y) e.scrollTop = y;', 'void [e, y];'],
  ['AC-16 every pass takes the cap off first', 'src/shell/shell.js', '(p.height || !uiIron(doc))', 'true'],
  ['AC-15 the lesson lies on the headings', 'src/styles/iron-action.css', '.hs-win-body:has(> .cfa-host) { margin-top: 0; }', '.hs-win-body:has(> .cfa-host) { margin-top: -12px; }'],
  ['AC-13 an empty slot can be emptied', DIR + 'page.js', "prop(foot('clear'), 'hidden', !q.strip.wires[s.open]);", ''],
];
async function main() {
  const g = { guard: 'tests/action-iron.mjs', green: 'Configure Action stands whole at every size in town, in a hunt and from Loadouts, each press sends its one intent, no change is lost unasked; the switch off is today\'s window',
    pure: null, checks, mutants: MUTANTS, companion: {}, judges: {} };
  if (process.argv.includes('--mutate')) return mutate(g);
  return plain(g);
}

main().then((code) => process.exit(code));
