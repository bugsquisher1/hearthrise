#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/training-iron.mjs — TRAINING UNDER THE NEW INTERFACE (?ui=iron; the owner's approved Training prototype, 2026-12-22):
// src/shell/windows/training-iron.js and training-iron/*, its sheet src/styles/iron-training.css.
//
//   node tests/training-iron.mjs                 every rule, in the real page on a stub server
//   node tests/training-iron.mjs --mutate        every planted defect must turn its rule RED
//   ... --shots DIR                              the window in each state at each size, for the visual gate
//
//   TI-1  at 1366×768 and 1920×1080 the press stands in view with nothing to scroll, over no action bar, and no word is cut: ready, three limits,
//         running, sealed items in both places, under its Level
//   TI-2  a server without limits: End Training At is hidden, the figures run to the server's own end (its longest session or the gold), and Start
//         names no `p_stop`
//   TI-3  a server with limits: the three picks set the three limits, the figures follow, the first to come is marked, and Start sends ONE
//         hr_training_start with exactly the limits shown; conditions met together are named together
//   TI-4  running: the server's own limits stand and can't be picked, what is left is counted, Stop sends one hr_hunt_leave
//   TI-5  the items: Buy asks first (Cancel sends nothing, the yes sends one purchase at the price shown), the switch and Open send one intent each, the
//         day's limit and a short purse turn Buy off and say why
//   TI-6  why Start is off is said: hunting, under its Level, no gold, the dummy in use
//   TI-12  at a job, Stop Job stands beside Start: one end sent, then Start is on (2026-12-24: the reason stood there with no way to end it)
//   TI-11  it opens on the equipped weapon's skill: Start trains Magic for a staff, Ranged for a bow, Melee for a sword
//   TI-7  the switch off: the live window as it was, and the new drawing, its sheet and its words never asked for
//   TI-10  the server's Gold Reserve (1790-training-gold-reserve.sql): the yard's reserve opens at the quote's own and Start sends it, None sends 0 (a
//         reserve left out is the server's), the house sends none; the cost an hour and a day stands, and with others training, all of theirs too
//   TI-8  in English, Portuguese and Polish, in the game's own faces, the same holds: nothing cut, nothing to scroll
//   TI-9  Stop Training on the bar asks first while an hour is paid for; with no connection it says nothing was sent (a trainee is on no hunt), and the connection's line covers neither the bar
//         nor that answer, with a window open and without (connection sweep 2026-12-23)
//         and the first press there only asks: the hour paid ahead is not given back
//   TI-10 at 1366×641, a laptop's page under its browser's bars, the window takes the room down to the World's foot before a result scrolls away
//   The figures themselves are tests/training-forecast.mjs (against the engine).
// Exit: 0 green · 1 a rule failed · 2 harness error.
// site-ui: today (its pages that name no look read the switch off; every page of the new look picks it by itself)
// ci-step: in-page-70 | Training under the new interface - the press in view, the limits sent as shown, items ask first
// ci-run: node tests/training-iron.mjs
// ci-run: node tools/mutant-gate.mjs node tests/training-iron.mjs --mutate
// mutant-anchors: src/shell/widgets/hunt-topbar.js src/shell/widgets/iron-feed.js src/shell/windows/training-iron.js src/shell/windows/training-iron/plan.js src/shell/windows/training-iron/results.js src/shell/windows/training-iron/items.js src/shell/windows/training.js src/styles/iron-training.css src/styles/iron-hud.css
// ════════════════════════════════════════════════════════════════════════
import { readFileSync } from 'node:fs';
import { clone, wait, sent, pageRun, plain, mutate, pushEnvelope } from './_alpha-windows.mjs';
import { pressBar } from './_bar.mjs';
import { tradeJobsFixture } from './_client-harness.mjs';
import { charXpForLevel, skillXpForLevel, skillLevelFromXp } from '../src/core/xp.js';
import { trainingFee, trainingXpPerHour, TRAINING_GEAR, TRAINING_GEAR_ITEMS, TRAINING_SKILLS } from '../src/data/training.js';

const W = '[data-hs-win="training"] ', H = 3600000;
const YARD_HUNT = JSON.parse(readFileSync(new URL('./fixtures/alpha-envelope.json', import.meta.url), 'utf8')).hunt;
const HUNT = ['hunt', 'hunt_analyzer', 'hunt_track', 'hunt_events', 'party'];
const midway = (skill, level, f) => { const a = skillXpForLevel(skill, level); return a + Math.floor((skillXpForLevel(skill, level + 1) - a) * f); };
const XP = { melee: midway('melee', 24, 0.38), ranged: midway('ranged', 10, 0.12), magic: midway('magic', 10, 0.5), defense: midway('defense', 22, 0.7) };
const iso = (ms) => new Date(ms).toISOString();

/* the `training` section as hr_training_section sends it (1201-defense-yard-rate.sql). `o`: { banked, bag, stored, on, today, run, last, limits, max, level, dummy, shop } */
function section(o = {}) {
  const held = (skill) => (skill === 'melee' ? (o.on === false ? 0 : (o.banked || 0) + (o.bag || []).reduce((n, h) => n + h.hours * h.qty * H, 0)) : 0);
  return Object.assign({
    skills: [...TRAINING_SKILLS], max_hours: o.max === undefined ? 12 : o.max,
    quotes: TRAINING_SKILLS.map((k) => { const level = skillLevelFromXp(k, XP[k]), item = held(k) > 0; return { skill: k, level, fee_h: trainingFee(level), xp_h: trainingXpPerHour(item, k), item, hours_to_next: 3, ...(o.reserve ? { reserve: o.reserve } : {}) }; }),
    run: o.run || null, last_stop: o.last || null,
    dummy: Object.assign({ needs: 'homestead', has_home: true, owned: ['defense'], ladder: [150000, 250000, 400000, 600000], next_price: 250000, busy: null }, o.dummy),
    rate: { xp_h: 36000, xp_h_item: 108000, boost_pm: TRAINING_GEAR.boostPermille, min_level: 10, level: o.level || 31 },
    gear: TRAINING_SKILLS.map((k) => (k === 'melee' ? { skill: k, banked_ms: o.banked || 0, on: o.on !== false, bag: o.bag || [], stored: o.stored || [] } : { skill: k, banked_ms: 0, on: true, bag: [], stored: [] })),
    offers: TRAINING_GEAR_ITEMS.filter((g) => !g.bound).map((g) => ({ item: g.id, skill: g.skill, hours: g.hours, price: g.gold })),
    shop: { on: o.shop !== false, today: o.today || 0, max: 10 },
  }, o.limits ? { limits: true } : {}, o.others ? { others: o.others } : {});
}
const account = (o = {}) => (e) => {
  for (const k of HUNT) delete e[k];
  e.state = Object.assign({}, e.state, { active_kind: 'idle', active_id: null, level_xp: charXpForLevel(o.level || 31), gold: o.gold === undefined ? 612400 : o.gold });
  e.skills = Object.assign({}, e.skills, Object.fromEntries(TRAINING_SKILLS.map((k) => [k, { xp: XP[k], level: skillLevelFromXp(k, XP[k]), frac: 0 }])));
  e.training = section(typeof o.run === 'function' ? { ...o, run: o.run(Date.parse(e.now) || Date.now()) } : o);
  /* the session is a hunt on a training ground: the World draws its bar over the window, and takes that room from it */
  if (o.run) { e.hunt = Object.assign(clone(YARD_HUNT), { session_id: '00000000-0000-4000-a000-0000000000b0', hunt_id: 'training_yard_melee', ended: false, session: { id: '00000000-0000-4000-a000-0000000000b0', hunt: 'training_yard_melee', phase: 'hunting' } }); }
  if (o.env) o.env(e);
};
const ITEMS = { banked: 4 * H + 20 * 60000 };
const running = (stop, o = {}) => (now) => ({ skill: 'melee', where: 'yard', since: iso(now - 3.4 * H), fee_h: 2700, paid: 10800, boosted: true, boost_ms: ITEMS.banked, ...(stop ? { stop } : {}), ...o });

const JOB = (now) => ({ id: '33333333-3333-4333-8333-333333333333', recipe: 'chop_normal', count: 10, level: 3, started_at: now, ends_at: iso(Date.parse(now) + 4 * H), attempt_ms: 1440000, due: false });

const iron = (pg) => pg.addInitScript(() => localStorage.setItem('hr-ui-skin', 'iron'));
const openTraining = async (page) => { try { await pressBar(page, 'training'); } catch { return false; } return wait(page, (q) => { const e = document.querySelector(q); return !!e && getComputedStyle(e.closest('.tr')).display === 'flex' && getComputedStyle(e).display === 'grid'; }, W + '.tr-cols', 8000); };
const said = (page, q) => page.$eval(W + q, (e) => e.textContent.replace(/\s+/g, ' ').trim()).catch(() => null);
const act = (page, a, more = '') => page.click(W + '[data-hs-act="' + a + '"]' + more);
const pick = async (page, drop, v) => { await act(page, 'drop', '[data-drop="' + drop + '"]'); await act(page, 'pick', '[data-drop="' + drop + '"][data-v="' + v + '"]'); await page.waitForTimeout(150); };
const cells = (page) => page.$$eval(W + '.tr-cells > div', (all) => Object.fromEntries(all.map((d) => [d.querySelector('span').textContent, d.querySelector('b').textContent])));

/* In the page: the press as drawn, whether the columns scroll, and every word wider than its own box */
const LOOK = (w) => {
  const root = document.querySelector(w + '.tr'), win = root.closest('.hs-win').getBoundingClientRect(), bar = document.querySelector('.hb-bar'), go = root.querySelector('[data-hs-act="train-start"], [data-hs-act="train-stop"]').getBoundingClientRect();
  const cols = root.querySelector('.tr-cols'), inner = root.getBoundingClientRect(), cut = [];
  for (const e of root.querySelectorAll('.tr-plaque > span, .tr-stick span, .tr-note, .tr-vs > *, .ik-row > *, .tr-drop, .tr-fixed, .tr-when, .tr-to b, .tr-cells b, .tr-cells span, .tr-end b, .tr-tile > b, .tr-tile > u, .tr-facts, .tr-acts button, .tr-use')) {
    const b = e.getBoundingClientRect(), side = (e.closest('.tr-tile, .tr-a, .tr-b, .tr-c, .tr-wing') || root).getBoundingClientRect();
    if (b.width && !e.closest('.ik-row > :empty') && (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline' || b.right > side.right + 2 || b.left < side.left - 2)) cut.push(e.textContent.trim().slice(0, 40));
  }
  for (const d of root.querySelectorAll('.tr-to > div, .tr-wings > .tr-scope')) {
    const r = document.createRange(); r.selectNodeContents(d);
    const w = r.getBoundingClientRect(), box = (d.matches('.tr-scope') ? d.closest('.tr-b') : d).getBoundingClientRect();
    if (w.width && (w.right > box.right + 1 || w.left < box.left - 1)) cut.push(d.textContent.slice(0, 40));
  }
  const plate = root.querySelector('.tr-cells'), to = plate && plate.getBoundingClientRect();
  const cellsAt = [...root.querySelectorAll('.tr-cells > div')].map((d) => { const r = document.createRange(); r.selectNodeContents(d); return r.getBoundingClientRect(); });
  cellsAt.forEach((r, i) => { if (r.right > to.right + 1 || i && r.left < cellsAt[i - 1].right + 4) cut.push('figure ' + i + ' touches the last or runs out'); });
  const small = [...root.querySelectorAll('*')].filter((e) => e.childNodes.length && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 12).length;
  return { seen: go.height > 10 && go.bottom <= win.bottom && go.top >= inner.top && win.bottom <= innerHeight, scrolls: cols.scrollHeight > cols.clientHeight + 1 ? cols.scrollHeight - cols.clientHeight : 0, over: !!bar && bar.getBoundingClientRect().height > 0 && win.bottom > bar.getBoundingClientRect().top + 1, cut, small };
};

async function checks(overrides, shots, opts) {
  return pageRun(overrides, shots, opts, null, async ({ fails, open, shot, runs }) => {
    const on = async (o, viewport = { width: 1366, height: 768 }) => {
      const r = await open({ viewport, before: iron, mutateEnv: account(o) });
      r.ready = r.up && await openTraining(r.page);
      if (r.ready) await r.page.waitForTimeout(250);
      return r;
    };
    if (runs('TI-1')) for (const viewport of [{ width: 1366, height: 768 }, { width: 1920, height: 1080 }]) {
      const LAID = { ready: { ...ITEMS, limits: true, max: null }, limits: { ...ITEMS, limits: true, max: null, pick: [['hours', 24], ['level', 27], ['reserve', 500000]] }, running: { ...ITEMS, limits: true, max: null, run: running({ hours: 12, level: null, reserve: null }) },
        plain: {}, sealed: { ...ITEMS, limits: true, max: null, bag: [{ item: 'training_sword_12h', hours: 12, bound: false, qty: 1 }, { item: 'training_sword_24h', hours: 24, bound: false, qty: 2 }], stored: [{ item: 'training_sword_12h', hours: 12, bound: false, qty: 3 }] }, locked: { ...ITEMS, level: 7 } };
      for (const [name, o] of Object.entries(LAID)) {
        const at = ' (' + name + ' at ' + viewport.width + 'x' + viewport.height + ')', { ctx, page, errors, ready } = await on(o, viewport);
        if (!ready) fails.push('TI-1 the window did not open' + at);
        else {
          for (const [k, v] of o.pick || []) await pick(page, k, v);
          const r = await page.evaluate(LOOK, W);
          await shot(page, 'training-' + name + '-' + viewport.width);
          if (!r.seen || r.scrolls || r.over || r.cut.length || r.small) fails.push('TI-1' + at + ' reads ' + JSON.stringify(r));
        }
        if (errors.length) fails.push('TI-1 console errors' + at + ': ' + errors.slice(0, 2).join(' | '));
        await ctx.close();
      }
    }
    /* TI-10 a laptop's page under its browser's bars (awkward moments B19): the window takes the room down to the World's foot before it hides a result */
    if (runs('TI-10')) {
      const { ctx, page, errors, ready } = await on({ ...ITEMS, limits: true, max: null }, { width: 1366, height: 641 });
      if (!ready) fails.push('TI-10 the window did not open');
      else {
        const r = await page.evaluate((w) => { const win = document.querySelector(w).getBoundingClientRect(), c = document.querySelector(w + '.tr-cols'), b = document.querySelector(w + '[data-hs-act="train-start"]').getBoundingClientRect(); return { free: Math.round(innerHeight - win.bottom), hid: c.scrollHeight - c.clientHeight, start: b.height > 10 && b.bottom <= win.bottom && win.bottom <= innerHeight }; }, W);
        await shot(page, 'training-641');
        if (!r.start || (r.hid > 1 && r.free > 24)) fails.push('TI-10 Training hides ' + r.hid + ' px of its results with ' + r.free + ' px free under it: ' + JSON.stringify(r));
      }
      if (errors.length) fails.push('TI-10 console errors: ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
    }
    if (runs('TI-8')) for (const lang of ['en', 'pt-BR', 'pl-PL']) for (const viewport of [{ width: 1366, height: 641 }, { width: 1366, height: 768 }, { width: 1920, height: 1080 }]) {
      const o = { ...ITEMS, limits: true, max: null, run: running({ hours: 12, level: 30, reserve: 500000 }), stored: [{ item: 'training_sword_12h', hours: 12, bound: false, qty: 3 }] };
      for (const [name, set] of [['running', o], ['ready', { ...o, run: null }]]) {
        const at = ' (' + name + ', ' + lang + ' at ' + viewport.width + 'x' + viewport.height + ')';
        const { ctx, page, errors, up } = await open({ viewport, shippedFonts: true, mutateEnv: account(set), before: (pg) => pg.addInitScript((l) => { localStorage.setItem('hr-ui-skin', 'iron'); localStorage.setItem('hr.lang', l + '@1'); }, lang) });
        if (!up || !(await openTraining(page))) fails.push('TI-8 the window did not open' + at);
        else {
          await page.waitForTimeout(300);
          const r = await page.evaluate(LOOK, W);
          await shot(page, 'training-' + name + '-' + lang + '-' + viewport.width + 'x' + viewport.height);
          if (!r.seen || r.scrolls || r.cut.length) fails.push('TI-8' + at + ' reads ' + JSON.stringify(r));
        }
        if (errors.length) fails.push('TI-8 console errors' + at + ': ' + errors.slice(0, 2).join(' | '));
        await ctx.close();
      }
    }
    if (runs('TI-2')) {
      for (const [name, gold, end, time] of [['a deep purse', 612400, '12h Limit Reached', '12h'], ['gold for two hours', 5900, 'Gold Runs Out', '2h']]) {
        const { ctx, page, s, ready } = await on({ gold });
        if (!ready) { fails.push('TI-2 CONTROL: the window did not open'); await ctx.close(); continue; }
        const c = await cells(page), e = await said(page, '.tr-end b');
        if (await page.$(W + '.tr-stops')) fails.push('TI-2 the limits show while the server takes none');
        if (e !== end || c.Duration !== time) fails.push('TI-2 with ' + name + ' it ends by ' + JSON.stringify(e) + ' after ' + c.Duration + ', want ' + end + ' after ' + time);
        await act(page, 'train-start');
        await page.waitForTimeout(500);
        const b = sent(s, 'hr_training_start').map((x) => x.body);
        if (b.length !== 1 || 'p_stop' in b[0] || b[0].p_fee_seen !== 2700 || b[0].p_skill !== 'melee' || b[0].p_where !== 'yard') fails.push('TI-2 Start sent ' + JSON.stringify(b));
        await ctx.close();
      }
    }
    if (runs('TI-3')) {
      const { ctx, page, s, errors, ready } = await on({ ...ITEMS, limits: true, max: null });
      if (!ready) fails.push('TI-3 CONTROL: the window did not open');
      else {
        for (const [k, v] of [['hours', 24], ['level', 27], ['reserve', 500000]]) await pick(page, k, v);
        const e = await said(page, '.tr-end b'), first = await page.$$eval(W + '.tr-when.is-first', (a) => a.map((x) => x.closest('div').querySelector('.tr-lab').textContent + ': ' + x.textContent)), c = await cells(page), to = await said(page, '.tr-to .is-to b');
        if (e !== 'Target Level Reached' || first.join() !== 'Target Level: After 3h 42m First' || to !== 'Melee 27' || c.Duration !== '3h 42m' || c['Total Cost'] !== '11,200 gp' || c['Gold Left'] !== '601,200 gp') fails.push('TI-3 the three limits read ' + JSON.stringify({ e, first, to, c }));
        await act(page, 'train-start');
        await page.waitForTimeout(500);
        const b = sent(s, 'hr_training_start').map((x) => x.body);
        if (b.length !== 1 || JSON.stringify(b[0].p_stop) !== '{"hours":24,"level":27,"reserve":500000}') fails.push('TI-3 Start sent ' + JSON.stringify(b));
      }
      if (errors.length) fails.push('TI-3 console errors: ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
      /* the Duration and the gold together: 8 hours and not the ninth's fee */
      const two = await on({ ...ITEMS, limits: true, max: null, gold: 22700 + 900 });
      if (!two.ready) fails.push('TI-3 CONTROL: the window did not open a second time');
      else {
        await pick(two.page, 'hours', 8);
        const e = await said(two.page, '.tr-end b');
        await shot(two.page, 'training-two-at-once-1366');
        if (e !== 'Duration Reached, Gold Runs Out') fails.push('TI-3 two conditions at once read ' + JSON.stringify(e));
      }
      await two.ctx.close();
      const own = await on({ ...ITEMS, limits: true, max: null, dummy: { owned: ['melee'] } });
      if (own.ready) {
        await act(own.page, 'where', '[data-where="house"]');
        await own.page.waitForTimeout(200);
        const e = await said(own.page, '.tr-end b'), n = (await own.page.$$(W + '.tr-stops .tr-drop')).length, c = await cells(own.page);
        await shot(own.page, 'training-home-1366');
        await act(own.page, 'drop', '[data-drop="hours"]');
        const was = !!(await own.page.$(W + '.tr-list'));
        await own.page.keyboard.press('Escape');
        await own.page.waitForTimeout(200);
        if (!was || await own.page.$(W + '.tr-list') || !(await own.page.isVisible(W + '.tr-cols'))) fails.push('TI-3 Escape over an open list does not shut that list alone (the list opened: ' + was + ')');
        if (e !== 'Stopped Manually' || n !== 2 || c.Duration !== 'No Limit' || c['Total Cost'] !== 'Free') fails.push('TI-3 the home dummy with no limit reads ' + JSON.stringify({ e, n, c }));
      } else fails.push('TI-3 CONTROL: the window did not open for the home dummy');
      await own.ctx.close();
    }
    if (runs('TI-10')) {
      const { ctx, page, s, errors, ready } = await on({ ...ITEMS, limits: true, max: null, reserve: 306200, others: { n: 2, fee_h: 5100 } });
      if (!ready) fails.push('TI-10 CONTROL: the window did not open');
      else {
        const shown = await said(page, '.tr-drop[data-drop="reserve"]'), cost = await page.$$eval(W + '.tr-cost', (a) => a.map((d) => d.textContent.replace(/\s+/g, ' ').trim()));
        if (!/^306,200 gp/.test(shown || '')) fails.push('TI-10 the Gold Reserve opens at ' + JSON.stringify(shown) + ', not the server\'s 306,200 gp');
        if (cost.join('|') !== 'Training Cost2,700 gp/h, 64,800 gp/day|All Training Heroes (3)7,800 gp/h, 187,200 gp/day') fails.push('TI-10 the cost reads ' + JSON.stringify(cost));
        await act(page, 'train-start');
        await page.waitForTimeout(500);
        const b = sent(s, 'hr_training_start').map((x) => x.body);
        if (b.length !== 1 || JSON.stringify(b[0].p_stop) !== '{"hours":null,"level":null,"reserve":306200}') fails.push('TI-10 Start sent ' + JSON.stringify(b.map((x) => x.p_stop)));
        await shot(page, 'training-reserve-default-1366');
      }
      if (errors.length) fails.push('TI-10 console errors: ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
      const none = await on({ ...ITEMS, limits: true, max: null, reserve: 306200 });
      if (!none.ready) fails.push('TI-10 CONTROL: the window did not open a second time');
      else {
        await pick(none.page, 'reserve', '');
        const cost = await none.page.$$eval(W + '.tr-cost', (a) => a.length);
        await act(none.page, 'train-start');
        await none.page.waitForTimeout(500);
        const b = sent(none.s, 'hr_training_start').map((x) => x.body);
        if (cost !== 1) fails.push('TI-10 alone, ' + cost + ' cost rows stand, not one');
        if (b.length !== 1 || JSON.stringify(b[0].p_stop) !== '{"hours":null,"level":null,"reserve":0}') fails.push('TI-10 Gold Reserve None sent ' + JSON.stringify(b.map((x) => x.p_stop)));
      }
      await none.ctx.close();
      const own = await on({ ...ITEMS, limits: true, max: null, reserve: 306200, dummy: { owned: ['melee'] } });
      if (own.ready) {
        await act(own.page, 'where', '[data-where="house"]');
        await own.page.waitForTimeout(200);
        const cost = await own.page.$$eval(W + '.tr-cost', (a) => a.length);
        await act(own.page, 'train-start');
        await own.page.waitForTimeout(500);
        const b = sent(own.s, 'hr_training_start').map((x) => x.body);
        if (cost || b.length !== 1 || (b[0].p_stop && b[0].p_stop.reserve !== null)) fails.push('TI-10 the house shows ' + cost + ' cost rows and sent ' + JSON.stringify(b.map((x) => x.p_stop)));
      } else fails.push('TI-10 CONTROL: the window did not open for the home dummy');
      await own.ctx.close();
    }
    if (runs('TI-4')) {
      const { ctx, page, s, ready } = await on({ ...ITEMS, limits: true, max: null, run: running({ hours: 12, level: null, reserve: 100000 }) });
      if (!ready) fails.push('TI-4 CONTROL: the window did not open');
      else {
        const c = await cells(page), facts = await said(page, '.tr-facts'), off = await page.$$eval(W + '.tr-stops :is(.tr-drop, .tr-fixed)', (a) => a.map((b) => b.textContent + (b.matches('button') ? ' (a press)' : '')));
        if (!/^8h 3[56]m$/.test(c['Time Left'] || '') || off.join() !== '12h,None,100,000 gp' || !/Time Trained 3h 24m Gold Spent 10,800 gp$/.test(facts || '') || await page.$(W + '[data-hs-act="train-start"]')) fails.push('TI-4 a running session reads ' + JSON.stringify({ c, facts, off }));
        const panel = await page.evaluate(() => { const a = document.querySelector('.hi-analyzer'), seen = (q) => [...a.querySelectorAll(q)].some((e) => e.getClientRects().length > 0); if (!a) return 'no Analyzer'; const say = () => seen('.ha-train') + ',' + seen('.ha-tabs'), small = a.classList.contains('is-training') + ',' + say(), fold = a.closest('.is-folded'); if (!fold) return 'not small: ' + small; fold.classList.remove('is-folded'); const all = say(); fold.classList.add('is-folded'); return small + ',' + all; });   // small, then with Details open
        if (panel !== 'true,true,false,true,false') fails.push('TI-4 the Analyzer of a training session (is one, its rows, a fight\'s tabs, and both with Details open) reads ' + panel);
        const feed = await page.evaluate(() => { const f = document.querySelector('.hi-feed'); return !f ? 'no feed' : f.hidden ? 'chat' : f.getAttribute('data-show'); });
        if (feed !== 'chat') fails.push('TI-4 the loot list stands over the town while a hero trains: ' + feed);
        await act(page, 'train-stop');
        await page.waitForTimeout(500);
        if (sent(s, 'hr_hunt_leave').length !== 1) fails.push('TI-4 Stop sent ' + sent(s, 'hr_hunt_leave').length + ' leaves');
      }
      await ctx.close();
    }
    if (runs('TI-9')) {
      const { ctx, page, ready } = await on({ ...ITEMS, limits: true, max: null, run: running({ hours: 12, level: null, reserve: 100000 }) });
      const at = () => page.evaluate(() => { const b = (q) => { const e = document.querySelector(q); return e && e.getClientRects().length ? e.getBoundingClientRect() : null; }, l = b('body > .conn-line'), bar = b('.ht-bar .hi-slat'), own = b('.ht-bar > .hh-intent-msg');
        return { words: document.querySelector('.ht-bar > .hh-intent-msg').textContent, on: [['the bar', bar], ['its answer', own]].filter(([, r]) => l && r && l.top < r.bottom && r.top < l.bottom).map(([n]) => n).join(), line: !!l, bar: !!bar }; });
      let left = 0;
      await page.route(/hr_hunt_leave/, (r) => { left++; return r.abort('internetdisconnected'); });
      await page.evaluate(() => { Object.defineProperty(navigator, 'onLine', { get: () => false, configurable: true }); dispatchEvent(new Event('offline')); });
      await wait(page, () => !!document.querySelector('body > .conn-line:not([hidden])'), null, 4000);
      const open = await at();
      /* the first press asks: a paid hour is not refunded */
      const stop = () => page.evaluate(() => { const b = document.querySelector('.ht-bar [data-hs-act="leave"]'); b.click(); return b.hasAttribute('data-sure'); });
      const asks = await stop(); await page.waitForTimeout(150);
      if (!asks || left) fails.push('TI-9 the first press of Stop Training on the bar asks ' + asks + ' and sent ' + left);
      if (asks) await stop();
      await wait(page, () => !!document.querySelector('.ht-bar > .hh-intent-msg').textContent, null, 4000);
      const said = await at();
      await page.click('[data-hs-win="training"] [data-hs-close]'); await wait(page, () => !document.querySelector('[data-hs-win="training"]'), null, 4000);
      const shut = await at();
      if (!ready || !open.line || !open.bar || !said.words) fails.push('TI-9 CONTROL: no line, no bar or no answer: ' + JSON.stringify({ ready, open, said }));
      if (said.words && !/^You're offline\. Nothing was sent\.$/.test(said.words)) fails.push('TI-9 Stop Training with no connection answers ' + said.words);
      for (const [n, v] of [['with the window open', open], ['with its answer', said], ['with no window', shut]]) if (v.on) fails.push('TI-9 the connection\'s line lies on ' + v.on + ' ' + n);
      await ctx.close();
    }
    if (runs('TI-5')) {
      const bag = [{ item: 'training_sword_12h', hours: 12, bound: false, qty: 1 }];
      const { ctx, page, s, ready } = await on({ bag });
      if (!ready) fails.push('TI-5 CONTROL: the window did not open');
      else {
        const n = () => sent(s, 'hr_training_gear_buy').length;
        await pick(page, 'size', 24);
        await act(page, 'wing', '[data-wing-to="hours"]');
        await page.waitForTimeout(150);
        const wing = await page.$$eval(W + '.tr-wing', (a) => a.map((e) => e.dataset.part + (e.getBoundingClientRect().height > 0 ? ' shown' : ' away')));
        await shot(page, 'training-hours-1366');
        await act(page, 'wing', '[data-wing-to="items"]');
        if (wing.join() !== 'items away,hours shown') fails.push('TI-5 the short screen\'s Hour by Hour tab shows ' + wing);
        await act(page, 'gear-buy');
        await page.waitForTimeout(200);
        const q = await said(page, '.tr-ask > span');
        await shot(page, 'training-buy-ask-1366');
        if (q !== 'Buy this item for 450,000 gp?' || n()) fails.push('TI-5 Buy asked ' + JSON.stringify(q) + ' and sent ' + n());
        else {
          await act(page, 'gear-no');
          await page.waitForTimeout(200);
          if (n()) fails.push('TI-5 Cancel bought it');
          await act(page, 'gear-buy');
          await act(page, 'gear-yes');
          await page.waitForTimeout(500);
          const b = sent(s, 'hr_training_gear_buy').map((x) => x.body);
          if (b.length !== 1 || b[0].p_item !== 'training_sword_24h' || b[0].p_price_seen !== 450000) fails.push('TI-5 the yes sent ' + JSON.stringify(b));
        }
        await act(page, 'gear-use');
        await page.waitForTimeout(400);
        await act(page, 'gear-open');
        await page.waitForTimeout(400);
        const u = sent(s, 'hr_training_gear_switch').map((x) => x.body), o = sent(s, 'hr_training_gear_open').map((x) => x.body);
        if (u.length !== 1 || u[0].p_skill !== 'melee' || u[0].p_on !== false || o.length !== 1 || o[0].p_item !== 'training_sword_12h') fails.push('TI-5 the switch sent ' + JSON.stringify(u) + ', Open ' + JSON.stringify(o));
      }
      await ctx.close();
      for (const [name, o, re] of [['ten bought', { today: 10 }, /^Daily limit reached\. Resets in \d+[hm]/], ['a short purse', { gold: 23600 }, /^Need 226,400 More gp$/]]) {
        const r = await on(o), note = r.ready ? await said(r.page, '.tr-note.is-why') : null, off = r.ready && await r.page.$(W + '[data-hs-act="gear-buy"]:disabled');
        if (!re.test(note || '') || !off) fails.push('TI-5 with ' + name + ' it says ' + JSON.stringify(note) + (off ? '' : ', and Buy is on'));
        await r.ctx.close();
      }
    }
    if (runs('TI-6')) {
      const party = (e) => { e.party = { leader: 0, self: 0, leader_seat: 0, self_seat: 0, members: [{ seat: 0, unit: 0, name: 'Tyler' }, { seat: 1, unit: 1, name: 'Mira' }] }; };
      for (const [name, o, re] of [['a low Level', { level: 7 }, /^Requires Level 10\.$/], ['no gold', { gold: 1840 }, /^Need 860 more gp\. The first hour costs 2,700 gp\.$/]]) {
        const { ctx, page, ready } = await on({ ...ITEMS, ...o }), why = ready ? await said(page, '.tr-why') : null, off = ready && await page.$(W + '[data-hs-act="train-start"]:disabled');
        if (ready) await shot(page, 'training-off-' + name.replace(/ /g, '-') + '-1366');
        if (!re.test(why || '') || !off) fails.push('TI-6 with ' + name + ' it says ' + JSON.stringify(why) + (off ? '' : ', and Start is on'));
        await ctx.close();
      }
      /* one of a party trains by itself (1687-job-then-train.sql): the window asks for no Leave Party */
      { const { ctx, page, ready } = await on({ ...ITEMS, env: party }), why = ready ? await said(page, '.tr-why') : null;
        if (!ready || why || !(await page.$(W + '[data-hs-act="train-start"]:not([disabled])')) || await page.$(W + '[data-hs-act="leave-party"]')) fails.push('TI-6 a hero in a party cannot start: ' + JSON.stringify(why));
        await ctx.close(); }
      const busy = await on({ dummy: { owned: ['defense'], busy: 'Brannoc' } });
      if (busy.ready) {
        await act(busy.page, 'skill', '[data-skill="defense"]');
        await act(busy.page, 'where', '[data-where="house"]');
        await busy.page.waitForTimeout(200);
        const why = await said(busy.page, '.tr-why');
        if (why !== 'Brannoc is using the House Dummy.') fails.push('TI-6 with the dummy in use it says ' + JSON.stringify(why));
      } else fails.push('TI-6 CONTROL: the window did not open');
      /* a session its limit ended is named as that */
      busy.s.env.training = section({ limits: true, max: null, last: { reason: 'target_level', skill: 'melee', at: iso(Date.now() - H), session: 'x', xp: 5, paid: 5, level: 24, from: 23 } });
      await pushEnvelope(busy.page, busy.s);
      const facts = await said(busy.page, '.tr-facts');
      if (busy.ready && !/Last Session Melee, Target Level Reached$/.test(facts || '') && !(await said(busy.page, '.tr-why'))) fails.push('TI-6 the last session reads ' + JSON.stringify(facts));
      await busy.ctx.close();
    }
    if (runs('TI-11')) for (const [weapon, skill] of [['oak_staff', 'magic'], ['longbow', 'ranged'], ['iron_sword', 'melee']]) {
      const { ctx, page, s, ready } = await on({ ...ITEMS, limits: true, max: null, env: (e) => { e.equipment = { ...e.equipment, weapon }; } });
      if (!ready) fails.push('TI-11 CONTROL: the window did not open with ' + weapon);
      else {
        await act(page, 'train-start');
        await page.waitForTimeout(400);
        const b = sent(s, 'hr_training_start').map((x) => x.body && x.body.p_skill);
        if (b.join() !== skill) fails.push('TI-11 Start with ' + weapon + ' equipped trains ' + JSON.stringify(b));
      }
      await ctx.close();
    }
    if (runs('TI-12')) {
      const { ctx, page, s, errors, ready } = await on({ ...ITEMS, limits: true, max: null, env: (e) => { e.trade_jobs = tradeJobsFixture(e.now); e.trade_jobs.job = JOB(e.now); } });
      if (!ready) fails.push('TI-12 CONTROL: the window did not open');
      else {
        s.onCall = (name) => { if (name === 'hr_trade_job_end') s.env.trade_jobs.job = null; };
        const was = await said(page, '.tr-why'), off = !!(await page.$(W + '[data-hs-act="train-start"]:disabled'));
        await shot(page, 'training-at-a-job-1366');
        await page.click(W + '.tr-acts [data-hs-act="stop-jobs"]', { timeout: 4000 }).catch((e) => fails.push('TI-12 ' + e.message.split('\n')[0]));
        const free = await wait(page, (w) => !!document.querySelector(w + '[data-hs-act="train-start"]:not([disabled])') && !document.querySelector(w + '[data-hs-act="stop-jobs"]'), W, 6000);
        if (!off || !/Stop the job/.test(was || '') || !free || sent(s, 'hr_trade_job_end').length !== 1) fails.push('TI-12 at a job it reads ' + JSON.stringify([was, off, free, sent(s, 'hr_trade_job_end').length]));
      }
      if (errors.length) fails.push('TI-12 console errors: ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
    }
    if (runs('TI-7')) {
      const { ctx, page, up } = await open({ viewport: { width: 1366, height: 768 }, mutateEnv: account({ ...ITEMS, limits: true }) });
      let there = false;
      if (up) { try { await pressBar(page, 'training'); there = await wait(page, (w) => !!document.querySelector(w + '.tw-go'), W, 5000); } catch { /* said below */ } }
      const r = await page.evaluate((w) => ({ iron: document.querySelectorAll('.tr').length, lead: (document.querySelector(w + '.tw-lead') || {}).textContent, wide: Math.round((document.querySelector('[data-hs-win="training"]') || document.body).getBoundingClientRect().width),
        asked: performance.getEntriesByType('resource').map((e) => e.name).filter((u) => /iron-training|training-iron|training-forecast|text\/(late\/)?yard\.js/.test(u)) }), W);
      if (!there || r.iron || !r.lead || r.wide > 440 || r.asked.length) fails.push('TI-7 with the switch off the window is not the live one: ' + JSON.stringify(r));
      await ctx.close();
    }
  });
}

const MUTANTS = [
  ['TI-8 a small laptop keeps the narrow window', 'src/data/shell-windows.js', "shortWidth: 1280, place: 'town', label: 'Training'", "place: 'town', label: 'Training'"],
  ['TI-1 the columns take the room they like', 'src/styles/iron-training.css', '.tr-cols { flex: 0 1 auto; min-height: 0;', '.tr-cols { flex: none; min-height: 900px;'],
  ['TI-2 the limits show without a server that takes them', 'src/shell/windows/training-iron/results.js', "if (!p.tr.limits || !p.skill) return '';", "if (!p.skill) return '';"],
  ['TI-2 the forecast forgets the longest session', 'src/shell/windows/training-iron/plan.js', 'maxHours: tr.maxHours };', 'maxHours: null };'],
  ['TI-3 Start sends no limits', 'src/shell/windows/training.js', "iron ? IRON.body.stopToSend(cs, tr, sc) : null", 'null'],
  ['TI-3 the figures ignore what is picked', 'src/shell/windows/training-iron/plan.js', 'const whole = from(p.stop)', 'const whole = from(NONE)'],
  ['TI-4 the Analyzer keeps a fight\'s tabs', 'src/styles/iron-hud.css', '.hi-analyzer.is-training .ha-tabs { display: none; }', '.hi-analyzer.is-training .ha-tabs { opacity: 1; }'],
  ['TI-3 Escape in a list closes the window', 'src/shell/windows/training-iron.js', "const shut = e.key === 'Escape' && view.open", "const shut = e.key === 'Escape' && !view.open"],
  ['TI-4 the loot list stays while a hero trains', 'src/shell/widgets/iron-feed.js', '!h.ended && !trainingOf(h.huntId)', '!h.ended'],
  ['TI-4 a running session is counted as if it began now', 'src/shell/windows/training-iron/plan.js', 'base.goneMs = Math.max(0, saved - run.since);', 'base.goneMs = 0;'],
  ['TI-5 the size picked is not the one bought', 'src/shell/windows/training-iron/items.js', "off: sc.pending || !!why, attrs: { 'data-item': o.item } })", "off: sc.pending || !!why, attrs: { 'data-item': offers[0].item } })"],
  ['TI-6 a hero in a party is told to leave it', 'src/shell/windows/training.js', "  const q = quoteFor(tr, skill);\n  if (!skill", "  if (cs.read('party')) return { why: 'closed' };\n  const q = quoteFor(tr, skill);\n  if (!skill"],
  ['TI-6 Start is on under its Level', 'src/shell/windows/training-iron.js', "off: sc.pending || !!why, attrs: { 'data-off-why': why || null }", "off: false, attrs: { 'data-off-why': why || null }"],
  ['TI-9 Stop Training goes on the first press', 'src/shell/widgets/hunt-topbar.js', '!train || (ironHud(ctx.doc) && train.feeH > 0)', '!train'],
  ['TI-10 Training scrolls over half a World free', 'src/shell/windows/training-iron.js', '<div class="tr-cols" data-hs-whole>', '<div class="tr-cols">'],
  ['TI-9 a trainee is told of a hunt', 'src/shell/widgets/hunt-topbar.js', 'noAnswer(r) || train ? refusalText(r)', 'noAnswer(r) ? refusalText(r)'],
  ['TI-9 the line lies on the training bar', 'src/styles/iron-hud.css', '> .conn-line { top: 117px; }', '> .conn-line { }'],
  ['TI-9 the line lies on the answer', 'src/styles/iron-hud.css', '> .conn-line { margin-top: 31px; }', '> .conn-line { }'],
  ['TI-10 the reserve opens empty', 'src/shell/windows/training-iron/plan.js', 'reserve: q && q.reserve > 0 ? q.reserve : null } : NONE;', 'reserve: null } : NONE;'],
  ['TI-10 None leaves the reserve to the server', 'src/shell/windows/training-iron.js', "stop.reserve === null ? { ...stop, reserve: 0 } : stop;", "stop.reserve === null ? stop : stop;"],
  ['TI-10 the others are left out of the cost', 'src/shell/windows/training-iron/results.js', "rate(feeH + o.feeH)]] : []);", "rate(feeH)]] : []);"],
  ['TI-11 every hero opens on Melee', 'src/shell/windows/training.js', "  s.own = weaponSkill(cs);\n", ''],
  ['TI-12 the job is ended only in Work', 'src/shell/windows/training-iron.js', "(stop ? IK.btn(stop, { act: 'stop-jobs', off: sc.pending }) : '')", "''"],
  ['TI-7 the new window is drawn for everyone', 'src/shell/windows/training.js', "if (ctx && uiIron(ctx.doc)) return '<div", "if (ctx) return '<div"],
];

async function main() {
  const g = { guard: 'tests/training-iron.mjs', green: 'the press stands in view in every state at both sizes; the limits go as shown and only to a server that takes them; items ask first; every off says why; the switch off is the live window',
    pure: null, checks, mutants: MUTANTS, companion: {}, judges: {} };
  if (process.argv.includes('--mutate')) return mutate(g);
  return plain(g);
}

main().then((code) => process.exit(code));
