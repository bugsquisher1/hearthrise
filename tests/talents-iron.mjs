#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/talents-iron.mjs — THE TALENTS WINDOW UNDER THE NEW INTERFACE (?ui=iron; the owner-approved Talents prototype, 2026-12-22):
// src/shell/windows/talents/iron*.js, its sheet src/styles/iron-talents.css, the sentences in src/render/talent-lines.js.
//
//   node tests/talents-iron.mjs              every rule, in the real page on a stub server
//   node tests/talents-iron.mjs --mutate     every planted defect must turn its rule RED
//   ... --shots DIR                          the window at each size, in the game's own faces, for the visual gate
//
//   TI-0  every talent has its mark, and a sentence with no hole in it at Levels 1, 30, 64, 100 and 200; with no rank bonus in the rules
//         none is claimed; every choice of talents has a name
//   TI-1  at 1366×768 and 1920×1080, in town and in a hunt: the foot stands whole in the window, the window clears the action bar in a hunt,
//         nothing runs off sideways or lies over its neighbour, in town the whole map shows without scrolling, and All Weapons
//         keeps its words on and off
//   TI-2  the numbers are the server's: points, ranks, counts, Levels and the reset price; a locked talent says the Level it opens at
//   TI-3  Learn sends ONE hr_talent_spend for this hero and the map changes only from the answer; a refused one changes nothing and says why
//   TI-4  Auto-Allocate with points to spend asks first, then sends one hr_talent_auto_set; off sends none; a reset asks first and sends the
//         server's price
//   TI-5  the planner sends nothing until Save Build, which saves this hero's one build; Use Build and Delete Build send one press each; a
//         shared code opens in the planner, and a broken one says so
//   TI-6  Search Talents finds a talent of another weapon; the arrows walk the map; Escape shuts the panel first, never the window
//   TI-7  the switch off, and any phone: today's window, with neither the new stylesheet nor the new code asked for
//   TI-8  a talent recommended for the build names the next one on the suggested path, and no weapon in hand still opens a map;
//         a new hero with points opens on a talent they can learn
//   TI-9  a hovered line's card stands on the side of the window it is nearer (Fable review 2026-12-23 B2: a line at the right had its card at the screen's far left)
// Exit: 0 green · 1 a rule failed · 2 harness error.
// site-ui: today (its pages that name no look read the switch off; every page of the new look picks it by itself)
// ci-step: in-page-22 | Talents under the new interface - the server's numbers, one ask a press, today's window with the switch off
// ci-run: node tests/talents-iron.mjs
// ci-run: node tools/mutant-gate.mjs node tests/talents-iron.mjs --mutate
// mutant-anchors: src/shell/windows/item-tip.js src/shell/windows/talents.js src/shell/windows/talents/iron.js src/shell/windows/talents/iron-facts.js src/shell/windows/talents/iron-map.js src/shell/windows/talents/iron-panels.js src/shell/windows/talents/iron-side.js src/render/talent-lines.js src/styles/iron-talents.css
// ════════════════════════════════════════════════════════════════════════
import { wait, sent, pageRun, plain, mutate } from './_alpha-windows.mjs';
import { charXpForLevel } from '../src/core/xp.js';
import { suggestedOrder } from '../src/core/talents.js';
import { nextSuggested } from '../src/core/talent-route.js';
import { NODE_INDEX } from '../src/data/talents.js';

const W = '[data-hs-win="talents"] ';
const HUNT = ['hunt', 'hunt_analyzer', 'hunt_track', 'hunt_events', 'party'];
const PRICE = 8315;
const COACH = { coach: { read: ['talent_point'], taught: [] } };
const iron = (pg) => pg.addInitScript(() => localStorage.setItem('hr-ui-skin', 'iron'));
/** The first `n` talents of the sword's suggested path. MID ends where the path opens its next ability (Parry). */
const build = (n) => { const o = {}; for (const [id, p] of suggestedOrder('sword', 'party')) { if (Object.keys(o).length >= n) break; if (id !== 'hearth') o[id] = typeof p === 'string' ? p : true; } return o; };
const hero = (level, nodes, { town = true, talents = {}, weapon = 'mithril_sword' } = {}) => (e) => {
  if (town) { for (const k of HUNT) delete e[k]; e.state = Object.assign({}, e.state, { active_kind: 'idle', active_id: null }); }
  e.now = new Date().toISOString();
  e.name = 'Maela';
  e.gold = 48210;
  e.state = Object.assign({}, e.state, { level_xp: charXpForLevel(level) + 10, gold: 48210 });
  e.hero_slots = [0, 1, 2, 3];
  e.account = Object.assign({}, e.account, { max_concurrent: 4 });
  e.equipment = weapon ? { weapon } : {};
  const spent = Object.keys(nodes).length;
  e.talents = Object.assign({ live: true, level, nodes, points: level - 1, spent, vow_slots: level >= 50 ? 2 : level >= 30 ? 1 : 0, auto: null, asks: false, builds: {},
    reset: { available: true, price: level < 40 ? 0 : PRICE, free: level < 40 ? 'level' : null } }, talents);
};
const MID = build(13), ADV = build(52), NEXT = nextSuggested(MID, 'sword', 'party');

const SCREENS = [['1366-town', 1366, 768, true], ['1366-hunt', 1366, 768, false], ['laptop-hunt', 1366, 641, false], ['1920-town', 1920, 1080, true], ['1920-hunt', 1920, 1080, false]];
/* the window as a player sees it, and what stands out of its box or on its neighbour */
const LOOK = (w) => {
  const root = document.querySelector(w + '.itl'), win = root && root.closest('.hs-win'), bar = document.querySelector('.hb-bar');
  if (!root || !document.querySelector('link[href*="iron-talents.css"]')) return null;
  const f = win.getBoundingClientRect(), box = (e) => e.getBoundingClientRect(), shown = (e) => e.getClientRects().length > 0;
  const inside = (e) => { const b = box(e); return b.height > 8 && b.top >= f.top && b.bottom <= f.bottom && b.left >= f.left && b.right <= f.right; };
  const hit = (a, b) => { const p = box(a), q = box(b); return p.left < q.right - 1 && q.left < p.right - 1 && p.top < q.bottom - 1 && q.top < p.bottom - 1; };
  const top = [...root.querySelectorAll('.itl-tabs .ik-tab, .itl-tabs .itl-more, .itl-party button')].filter(shown), foot = [...root.querySelectorAll('.itl-foot button')].filter(shown), view = root.querySelector('.itl-view'), marks = [...root.querySelectorAll('.itl-over .itl-n')];
  const over = (l) => l.flatMap((a, i) => l.slice(i + 1).filter((b) => hit(a, b)).map((b) => (a.textContent || a.className).trim() + ' on ' + (b.textContent || b.className).trim()));
  /* the picked press stands in the middle of the map that shows, or the map is at its end */
  const cur = root.querySelector('.itl-map [aria-pressed="true"]'), v = box(view), c = cur && box(cur), off = c ? Math.round(c.top + c.height / 2 - v.top - view.clientHeight / 2) : 0;
  const ends = (off < 0 && view.scrollTop < 1) || (off > 0 && view.scrollTop + view.clientHeight > view.scrollHeight - 1);
  return { off: ends ? 0 : Math.abs(off), kept: foot.length > 3 && foot.every(inside), overBar: !!bar && f.bottom > box(bar).top + 1, over: over(top).concat(over(foot), over(marks)), scrolls: view.scrollHeight - view.clientHeight,
    wide: root.scrollWidth - root.clientWidth, body: root.querySelector('.itl-body') ? root.querySelector('.itl-body').clientHeight : 0,
    blank: marks.filter((b) => { const i = b.querySelector('img'); return !i || !i.complete || !i.naturalWidth; }).length, marks: marks.length, pixels: (() => { const c = root.querySelector('.itl-view canvas'); return !!c && c.getContext('2d').getImageData(0, 0, c.width, c.height).data.some((v) => v); })(),
    says: root.innerText.replace(/\s+/g, ' ') };
};
const opened = async (page) => { await page.click('.hs-launchers [data-hs-open="talents"]'); return wait(page, (w) => !!document.querySelector(w + '.itl-over .itl-n img'), W, 8000); };
const said = (page, at = '.itl') => page.evaluate((q) => { const e = document.querySelector(q); return e ? e.innerText.replace(/\s+/g, ' ').trim() : ''; }, W + at);
const press = async (page, at, ms = 350) => { await page.click(W + at); await page.waitForTimeout(ms); };
const act = (id, more = '') => '[data-hs-act="' + id + '"]' + more;

/* TI-0, in the page itself: every talent's own sentence and mark */
const SENTENCES = async () => {
  await import('/src/data/text/late/roads.js');
  const L = await import('/src/render/talent-lines.js'), F = await import('/src/shell/windows/talents/iron-facts.js'), A = await import('/src/shell/windows/talents/iron-art.js'), D = await import('/src/data/talents.js'), bad = [];
  for (const level of [1, 30, 64, 100, 200]) for (const n of D.TALENT_NODES) for (const o of ['rank', 'open', 'hearth', 'start'].includes(n.kind) ? [] : n.options || [null]) {
    const x = L.talentLines(n, o, level), all = x.gain.concat(x.cost), name = n.id + (o ? ' ' + o.id : '');
    if (!all.length || all.some((s) => !s || /undefined|NaN|null|\{|\}|Infinity|roads\./.test(s))) bad.push(name + ' at Level ' + level + ' says ' + JSON.stringify(all));
    if (level === 1 && !A.hasMark(o ? o.id : n.id)) bad.push(name + ' has no mark');
  }
  for (const n of D.TALENT_NODES) if (F.isBranch(n) && !F.branchOf(n.id)) bad.push(n.id + ' is a choice without a name');
  return bad;
};

async function checks(overrides, shots, opts) {
  return pageRun(overrides, shots, opts, null, async ({ fails, open, shot, runs }) => {
    const start = (o) => open(Object.assign({ viewport: { width: 1366, height: 768 }, before: iron, residue: COACH }, o));
    if (runs('TI-0')) {
      const { ctx, page, up } = await start({ mutateEnv: hero(17, MID) });
      const bad = up ? await page.evaluate(SENTENCES) : ['CONTROL: the page did not open'];
      if (bad.length) fails.push('TI-0 ' + bad.length + ' faults: ' + bad.slice(0, 4).join(' · '));
      await ctx.close();
    }
    /* two pages at a time: four starve a four-core runner */
    if (runs('TI-1')) for (const half of [SCREENS.slice(0, 2), SCREENS.slice(2, 4), SCREENS.slice(4)]) await Promise.all(half.map(async ([at, width, height, town]) => {
      const { ctx, page, errors, up } = await start({ viewport: { width, height }, mutateEnv: hero(64, ADV, { town }), shippedFonts: true });
      if (!up || !(await opened(page))) fails.push('TI-1 the window did not open at ' + at + ' ' + errors.slice(0, 2).join(' | '));
      else for (const all of [false, true]) {
        const words = await said(page, '.itl-more');
        if (all) await press(page, act('itl-all'));
        if (await said(page, '.itl-more') !== words || !(await page.$(W + '.itl-more[aria-pressed="' + all + '"]'))) fails.push('TI-1 All Weapons is a switch that changes its words at ' + at);
        /* read once every mark's picture is in: a busy runner took longer than the 400 ms this waited alone */
        await wait(page, (w) => { const l = [...document.querySelectorAll(w + '.itl-over .itl-n')]; return l.length > 11 && l.every((b) => { const i = b.querySelector('img'); return !!i && i.complete && i.naturalWidth > 0; }); }, W, 8000);
        await page.waitForTimeout(400);
        const r = await page.evaluate(LOOK, W), where = at + (all ? ', every weapon' : '');
        await shot(page, 'talents-iron-' + at + (all ? '-all' : ''));
        if (!r) { fails.push('TI-1 the window or its stylesheet is missing at ' + where); continue; }
        if (!r.kept) fails.push('TI-1 the foot is cut at ' + where);
        if (!town && r.overBar) fails.push('TI-1 the window lies over the action bar at ' + where);
        if (r.over.length || r.wide > 1) fails.push('TI-1 things lie on each other (' + r.wide + ' px too wide) at ' + where + ': ' + r.over.slice(0, 4).join(' · '));
        if (town && r.scrolls > 1) fails.push('TI-1 the map scrolls ' + r.scrolls + ' px at ' + where);
        if (!all && r.off > 4) fails.push('TI-1 the picked talent stands ' + r.off + ' px off the middle of the map at ' + where);
        /* each talent on the map in turn: the pick stands in the middle of a map that scrolls */
        if (!all && at === 'laptop-hunt') for (let i = 0, n = await page.evaluate((w) => document.querySelectorAll(w + '.itl-map [aria-pressed]').length, W); i < n; i++) {
          await page.evaluate(([w, k]) => document.querySelectorAll(w + '.itl-map [aria-pressed]')[k].click(), [W, i]);
          await page.waitForTimeout(80);
          const o = await page.evaluate(LOOK, W);
          if (!o || o.off > 4) { fails.push('TI-1 picked talent ' + i + ' stands ' + (o && o.off) + ' px off the middle of the map at ' + where); break; }
        }
        if (r.body < 120) fails.push('TI-1 the picked talent has ' + r.body + ' px at ' + where);
        if (r.blank || r.marks < 12 || !r.pixels) fails.push('TI-1 the map is not drawn at ' + where + ': ' + JSON.stringify([r.blank, r.marks, r.pixels]));
        if (/undefined|NaN|null|Infinity|roads\./.test(r.says)) fails.push('TI-1 the window says ' + r.says.slice(0, 300));
      }
      if (errors.length) fails.push('TI-1 console errors at ' + at + ': ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
    }));
    if (runs('TI-2')) {
      const { ctx, page, up } = await start({ mutateEnv: hero(17, MID) });
      if (!up || !(await opened(page))) fails.push('TI-2 CONTROL: the window did not open');
      else {
        const map = await said(page, '.itl-map'), foot = await said(page, '.itl-foot'), tabs = await said(page, '.itl-tabs');
        if (!/\b3 Points/i.test(map) || !/Power Strike Rank 5/i.test(map) || !/Unlocks at Level 18/i.test(map) || !/Vows Level 30/i.test(map)) fails.push('TI-2 the map says ' + map);
        if (!/Free Until Level 40/i.test(foot)) fails.push('TI-2 the foot says ' + foot);
        if (!/Sword ?13/i.test(tabs)) fails.push('TI-2 the tabs say ' + tabs);
        await press(page, act('itl-side') + '[data-side="bonuses"]');
        const sum = await said(page, '.itl-side');
        if (!/Damage \+\d/.test(sum) || /Rank Bonus/i.test(sum)) fails.push('TI-2 Active Bonuses says ' + sum.slice(0, 300));
      }
      await ctx.close();
    }
    if (runs('TI-9')) {
      const { ctx, page, up } = await start({ viewport: { width: 1920, height: 1080 }, mutateEnv: hero(22, MID) });
      if (!up || !(await opened(page))) fails.push('TI-9 CONTROL: the window did not open');
      else {
        const ends = await page.evaluate((w) => { const e = [...document.querySelectorAll(w + '[data-ic-tip]')].map((n, i) => [i, n.getBoundingClientRect()]).filter(([, r]) => r.width && r.height && r.top > 150 && r.bottom < 850).sort((a, b) => a[1].left - b[1].left); return e.length > 1 ? [e[0][0], e[e.length - 1][0]] : []; }, W);
        if (ends.length < 2) fails.push('TI-9 CONTROL: no two lines with a card');
        for (const [k, side] of [[ends[0], 'left'], [ends[1], 'right']]) if (k !== undefined) {
          const el = (await page.$$(W + '[data-ic-tip]'))[k];
          await el.hover(); await page.waitForTimeout(350);
          const at = await page.evaluate((w) => { const t = document.querySelector('.hw-tip.is-on'), b = document.querySelector(w.trim()).getBoundingClientRect(), r = t && t.getBoundingClientRect(); return !r ? 'nowhere' : r.right <= b.left ? 'left' : r.left >= b.right ? 'right' : 'over it'; }, W);
          if (at !== side) fails.push('TI-9 the ' + side + ' line has its card ' + at);
          await page.mouse.move(960, 5); await page.waitForTimeout(200);
        }
      }
      await ctx.close();
    }
    if (runs('TI-3')) {
      const { ctx, page, errors, s, up } = await start({ mutateEnv: hero(17, MID) });
      let yes = false;
      s.answer = { hr_talent_spend: (b) => { if (!yes) return { ok: false, error: 'no_points' }; s.env.talents = Object.assign({}, s.env.talents, { nodes: Object.assign({}, s.env.talents.nodes, { [b.p_node]: b.p_pick || true }), spent: 14 }); return Object.assign(s.next(), { ok: true }); } };
      if (!up || !(await opened(page))) fails.push('TI-3 CONTROL: the window did not open');
      else {
        const points = async () => (/(\d+) Points?/i.exec(await said(page, '.itl-points')) || [])[1];
        await press(page, act('itl-take'), 700);
        const asks = () => sent(s, 'hr_talent_spend').map((c) => [c.body.p_slot, c.body.p_node, c.body.p_pick]);
        if (JSON.stringify(asks()) !== JSON.stringify([[0, NEXT, null]])) fails.push('TI-3 Learn sent ' + JSON.stringify(asks()) + ', the path is at ' + JSON.stringify(NEXT));
        if (await points() !== '3') fails.push('TI-3 a refused talent took a point: ' + await points());
        if (!(await said(page, '.itl-side')).match(/point/i)) fails.push('TI-3 a refused talent says nothing');
        yes = true;
        await press(page, act('itl-take'), 1200);
        if (asks().length !== 2 || await points() !== '2') fails.push('TI-3 the answer did not change the map: ' + JSON.stringify([asks(), await points()]));
      }
      if (errors.length) fails.push('TI-3 console errors: ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
    }
    if (runs('TI-4')) {
      const { ctx, page, s, up } = await start({ mutateEnv: hero(64, ADV) });
      s.answer = { hr_talent_auto_set: (b) => { s.env.talents = Object.assign({}, s.env.talents, { auto: b.p_plan }); return Object.assign(s.next(), { ok: true, spent: 0 }); },
        hr_talent_reset: () => { s.env.talents = Object.assign({}, s.env.talents, { nodes: {}, spent: 0 }); return Object.assign(s.next(), { ok: true }); } };
      if (!up || !(await opened(page))) fails.push('TI-4 CONTROL: the window did not open');
      else {
        const auto = () => JSON.stringify(sent(s, 'hr_talent_auto_set').map((c) => [c.body.p_slot, c.body.p_plan]));
        await press(page, act('itl-auto'));
        if (auto() !== '[]') fails.push('TI-4 Auto-Allocate spends the points before it asks: ' + auto());
        await press(page, act('itl-auto-on'), 900);
        if (auto() !== '[[0,"party"]]') fails.push('TI-4 Turn On sent ' + auto());
        await press(page, act('itl-auto'), 900);
        if (auto() !== '[[0,"party"],[0,null]]') fails.push('TI-4 off sent ' + auto());
        await press(page, act('itl-pop', '[data-pop="reset"]'));
        const box = await said(page, '.itl-pop');
        if (sent(s, 'hr_talent_reset').length || !/Reset Cost 8,315 gp/i.test(box) || !/39,895 gp/.test(box)) fails.push('TI-4 the reset does not ask first, at the server\'s price: ' + box);
        await press(page, act('itl-reset'), 900);
        const reset = JSON.stringify(sent(s, 'hr_talent_reset').map((c) => [c.body.p_slot, c.body.p_price]));
        if (reset !== '[[0,' + PRICE + ']]') fails.push('TI-4 Confirm Reset sent ' + reset);
        if (!/\b63 Points/i.test(await said(page, '.itl-points'))) fails.push('TI-4 the points did not come back: ' + await said(page, '.itl-points'));
      }
      await ctx.close();
    }
    if (runs('TI-5')) {
      const { ctx, page, s, up } = await start({ mutateEnv: hero(17, MID) });
      s.answer = { hr_talent_build_save: (b) => { s.env.talents = Object.assign({}, s.env.talents, { builds: b.p_nodes ? { [b.p_hunt]: b.p_nodes } : {} }); return Object.assign(s.next(), { ok: true }); }, hr_talent_spend_plan: () => Object.assign(s.next(), { ok: true, spent: 1 }) };
      if (!up || !(await opened(page))) fails.push('TI-5 CONTROL: the window did not open');
      else {
        const verbs = () => s.calls.map((c) => c.url || c.fn || '').filter((u) => /talent/.test(u)).length, was = verbs();
        await press(page, act('itl-planner'));
        await press(page, act('itl-plan'));
        if (verbs() !== was || !/Planned 1/i.test(await said(page, '.itl-foot'))) fails.push('TI-5 planning asked the server, or added nothing: ' + await said(page, '.itl-foot'));
        await press(page, act('itl-save'), 900);
        const saves = () => sent(s, 'hr_talent_build_save').map((c) => c.body);
        const [one] = saves(), id = NEXT;
        if (saves().length !== 1 || one.p_hunt !== 'hero' || !one.p_nodes || !one.p_nodes[id]) fails.push('TI-5 Save Build sent ' + JSON.stringify(saves()));
        await page.waitForFunction((q) => /14\s+Talents/i.test((document.querySelector(q) || {}).innerText || ''), W + '.itl-pop', { timeout: 6000 }).catch(() => {});
        if (!/14 Talents/i.test(await said(page, '.itl-pop'))) fails.push('TI-5 the saved build reads ' + await said(page, '.itl-pop'));
        await press(page, act('itl-use'), 900);
        const use = sent(s, 'hr_talent_spend_plan').map((c) => c.body);
        if (use.length !== 1 || use[0].p_hunt !== 'hero' || use[0].p_slot !== 0) fails.push('TI-5 Use Build sent ' + JSON.stringify(use));
        await press(page, act('itl-pop', '[data-pop="share"]'));
        const code = await page.$eval(W + '.itl-code input[readonly]', (e) => e.value);
        await page.fill(W + '.itl-paste input', 'not a build');
        await press(page, act('itl-load'));
        if (!/code/i.test(await said(page, '.itl-pop')) || /Planned/i.test(await said(page, '.itl-foot'))) fails.push('TI-5 a broken code is taken');
        await page.fill(W + '.itl-paste input', code);
        await press(page, act('itl-load'));
        if (!/Planned/i.test(await said(page, '.itl-foot'))) fails.push('TI-5 a shared code does not open in the planner: ' + code);
        await press(page, act('itl-unplan'));
        await press(page, act('itl-pop', '[data-pop="saved"]'));
        await press(page, act('itl-delete'), 900);
        const last = saves().at(-1);
        if (saves().length !== 2 || last.p_hunt !== 'hero' || last.p_nodes !== null) fails.push('TI-5 Delete Build sent ' + JSON.stringify(last));
      }
      await ctx.close();
    }
    if (runs('TI-6')) {
      const { ctx, page, up } = await start({ mutateEnv: hero(17, MID) });
      if (!up || !(await opened(page))) fails.push('TI-6 CONTROL: the window did not open');
      else {
        const picked = () => page.$eval(W + '.itl-side', (e) => (e.querySelector('h2, h3') || e).innerText);
        const first = await picked();
        await page.focus(W + '.itl-over .itl-n.is-cur');
        await page.keyboard.press('ArrowLeft');
        await page.waitForTimeout(300);
        if (await picked() === first) fails.push('TI-6 the arrows do not walk the map');
        await page.fill(W + '.itl-find input', 'fireball');
        await page.keyboard.press('Enter');
        await page.waitForTimeout(400);
        if (!/fireball/i.test(await said(page, '.itl-side')) || !/Destruction/i.test(await said(page, '.itl-tabs'))) fails.push('TI-6 the search does not find Fireball: ' + (await said(page, '.itl-side')).slice(0, 80));
        await press(page, act('itl-pop', '[data-pop="share"]'));
        await page.keyboard.press('Escape');
        await page.waitForTimeout(300);
        if (await page.$(W + '.itl-pop') || !(await page.$(W + '.itl'))) fails.push('TI-6 Escape does not shut the panel alone');
      }
      await ctx.close();
    }
    if (runs('TI-7')) for (const [what, o, before] of [['the switch off', {}, null], ['a phone', { viewport: { width: 922, height: 423 }, touch: true }, iron]]) {
      const asked = [];
      const { ctx, page, up } = await start(Object.assign({ mutateEnv: hero(17, MID) }, o, { before: async (pg) => { if (before) await before(pg); pg.on('request', (r) => { if (/talents\/iron|iron-talents/.test(r.url())) asked.push(r.url().split('/').pop()); }); } }));
      if (!up) fails.push('TI-7 CONTROL: the page did not open with ' + what);
      else {
        /* today's way in: Character, its Talents tab, Open Map */
        for (const at of ['.hs-launchers [data-hs-open="character"]', '[data-hs-win="character"] .hw-tab[data-tab="talents"]:not([hidden])', '[data-hs-win="character"] .hw-tl-map']) {
          await wait(page, (q) => { const b = document.querySelector(q); return !!b && b.offsetParent !== null; }, at, 5000);
          await page.evaluate((q) => { const b = document.querySelector(q); if (b) b.click(); }, at);
        }
        const map = await wait(page, (w) => !!document.querySelector(w + '.rdw .rdw-band'), W, 6000);
        const r = await page.evaluate((w) => ({ it: document.querySelectorAll('.itl, [class^="it-"]').length, tabs: document.querySelectorAll(w + '.rdi-tabs').length, skin: document.documentElement.getAttribute('data-ui') }), W);
        if (!map || r.itl || r.tabs || r.skin || asked.length) fails.push('TI-7 with ' + what + ' the window is not today\'s: ' + JSON.stringify([map, r, asked]));
      }
      await ctx.close();
    }
    if (runs('TI-8')) {
      const { ctx, page, errors, up } = await start({ mutateEnv: hero(6, build(3), { weapon: null }) });
      if (!up || !(await opened(page))) fails.push('TI-8 with no weapon in hand the map does not open');
      else { const w = await said(page); if (/undefined|NaN|null/.test(w)) fails.push('TI-8 with no weapon in hand it says ' + w.slice(0, 200)); }
      if (errors.length) fails.push('TI-8 console errors: ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
      const b = await start({ mutateEnv: hero(17, MID) });
      if (!b.up || !(await opened(b.page))) fails.push('TI-8 CONTROL: the window did not open');
      else {
        const side = await b.page.$eval(W + '.itl-side', (e) => e.textContent), n = NODE_INDEX[NEXT], embers = await b.page.$$eval(W + '.itl-ember', (l) => l.length);
        if (!/Recommended Unlocks/i.test(side) || embers !== 1 || !n) fails.push('TI-8 the path\'s next talent is not marked once: ' + JSON.stringify([side, embers]));
      }
      await b.ctx.close();
      const c = await start({ mutateEnv: hero(5, {}, { weapon: 'practice_club' }) });
      if (!c.up || !(await opened(c.page)) || !(await c.page.$(W + act('itl-take') + ':not([disabled])'))) fails.push('TI-8 a new hero with 4 points opens on a talent they cannot learn: ' + (await said(c.page, '.itl-side')).slice(0, 200));
      await c.ctx.close();
    }
  });
}

const DIR = 'src/shell/windows/talents/';
const MUTANTS = [
  ['TI-9 a card stands across the window from its line', 'src/shell/windows/item-tip.js', 'fitsLeft && !nearRight ?', 'fitsLeft ?'],
  ['TI-1 a small laptop opens on the row over the picked talent', DIR + 'iron.js', 'box && box.height ?', 'false ?'],
  ['TI-0 a talent loses its sentence', 'src/render/talent-lines.js', 'export function talentLines(', 'export function talentLines() { return { gain: [], cost: [] }; }\nfunction unread('],
  ['TI-0 a choice has no name', DIR + 'iron-facts.js', "    case 'gash.x2': return t('roads.branch_gash_x2');\n", ''],
  ['TI-1 the switch changes its words', DIR + 'iron.js', "esc(t('roads.all_weapons'))", "esc(sc.all ? '' : t('roads.all_weapons'))"],
  ['TI-1 every weapon\'s tabs run under the faces', 'src/styles/iron-talents.css', '.itl.is-all .itl-tabs .ik-tab { padding-inline: 4px; }', '.itl.is-all .itl-tabs .ik-tab { padding-inline: 14px; }'],
  ['TI-1 the foot is pushed out', 'src/styles/iron-talents.css', '.itl-main { ', '.itl-main { min-height: 800px !important; '],
  ['TI-2 the points are counted here', DIR + 'iron-map.js', "'.itl-points b'), whole(v.left)", "'.itl-points b'), whole(v.left + 1)"],
  ['TI-3 Learn sends the talent twice', DIR + 'iron.js', "case 'itl-take': take(ctx, sc, v, id,", "case 'itl-take': take(ctx, {}, v, id, el.getAttribute('data-pick'), repaint); take(ctx, sc, v, id,"],
  ['TI-4 Auto-Allocate spends before it asks', DIR + 'iron-panels.js', 'if (!autoOn(v) && v.left > 0) {', 'if (false) {'],
  ['TI-4 the reset sends a price of its own', DIR + 'iron-panels.js', 'resetTalents(who, cs, q.price)', 'resetTalents(who, cs, 0)'],
  ['TI-5 the build is saved under another name', DIR + 'iron-panels.js', 'saveBuild(who, cs, PLAN_KEY, plan)', "saveBuild(who, cs, 'party', plan)"],
  ['TI-5 a broken code opens the planner', DIR + 'iron-panels.js', 'nodes = r.ok ? r.plan.nodes : null;', 'nodes = r.ok ? r.plan.nodes : {};'],
  ['TI-6 the arrows do nothing', DIR + 'iron.js', 'const to = toward(sc, ...ARROWS[ev.key]);', 'const to = null;'],
  ['TI-6 the search finds nothing', DIR + 'iron.js', 'const hit = findTalents(ev.target.value)[0];', 'const hit = null;'],
  ['TI-6 Escape closes the window under the panel', DIR + 'iron.js', "if (!sc.pop && !sc.plan) return false;", 'return false;'],
  ['TI-7 the new window is drawn for everyone', 'src/shell/windows/talents.js', '(uiIron(doc) ? ironDoor : mapDoor)', 'ironDoor'],
  ['TI-8 every open talent is recommended', DIR + 'iron-map.js', 'upcoming(v, 1)', 'upcoming(v, 9)'],
  ['TI-8 a new hero opens on a locked talent', DIR + 'iron.js', 'if (here) return here;', ''],
];

const G = { guard: 'tests/talents-iron.mjs', green: 'every talent has its mark and its sentence; the map stands whole at both sizes; its numbers are the server\'s; each press asks once; the switch off and a phone keep today\'s window',
  pure: null, checks, mutants: MUTANTS, companion: {}, judges: {} };
(process.argv.includes('--mutate') ? mutate(G) : plain(G)).then((code) => process.exit(code));
