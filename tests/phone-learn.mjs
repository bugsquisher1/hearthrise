#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/phone-learn.mjs — THE FIRST DAY ON THE NEW PHONE SCREENS (src/render/phone-look.js), WITH A THUMB AT 393 x 659.
// Played upright 2026-12-26, a new player was stopped five times: the lesson stood half off the page, its ring lay on presses hidden in a sheet,
// Recruit Heroes lay off the first report, and Heroes and Tasks were nowhere in the menu.
//
//   node tests/phone-learn.mjs             the guard (--shots <dir> writes what it sees)
//   node tests/phone-learn.mjs --mutate    each rule goes red on a planted defect
//
//   PL-1  a lesson rings what the thumb can reach: the hearth, then its window's line in the menu, then the press in the window; its card whole on the page.
//         Heroes holds the rows over the picked hero's page, never one on the other; Recruit Heroes shows its three heroes inside the page, its press at the foot
//   PL-2  Tasks from the menu: the list stands on the page with its Task Board, and a press on the World puts it away
//   PL-3  Configure Action fills the page: one tap on an ability picks it, and Save stands on the page
//   PL-4  the first Hunt Report: the four heroes and Recruit Heroes stand inside the page
//   PL-5  a lesson about a slot of the bar rings the viewed hero's portrait and says so, and with the sheet up rings the slot
// Exit: 0 green · 1 a rule failed · 2 harness error.
// ci-step: in-page-15 | The first day on the new phone screens - lessons, Heroes, Tasks, Recruit Heroes, Configure Action and the first report, upright
// ci-run: node tests/phone-learn.mjs
// ci-run: node tools/mutant-gate.mjs node tests/phone-learn.mjs --mutate
// mutant-anchors: src/styles/phone.css src/shell/launcher-coach.js src/shell/coach-ring.js src/shell/widgets/phone-hud.js src/shell/windows/action-iron/page.js
// ════════════════════════════════════════════════════════════════════════
import { wait, pageRun, plain, mutate } from './_alpha-windows.mjs';

const viewport = { width: 393, height: 659 };
const before = (pg) => pg.addInitScript(() => localStorage.setItem('hr-phone-look', 'new'));
const RECRUITS = { ready: true, at: 5, level: 5, first: 0, slots: [1, 2, 3], sets: ['tank', 'healer', 'ranger'] };
const ENDED = Date.parse('2026-10-17T12:30:00Z'), HUNT = '5d1c0f2e-0000-4000-8000-000000000001';   // the fixture hero's own hunt
/* a Level 5 hero home from the first hunt, three recruits offered */
const home = (e) => {
  const h = e.hunt;
  for (const k of ['hunt', 'hunt_analyzer', 'hunt_track', 'hunt_events', 'party']) delete e[k];
  e.hunt = Object.assign({}, h, { hunt_id: 'mill_cellar', ended: true, session: { end_reason: 'outgrown', ended_at: new Date(ENDED).toISOString(), phase: 'ended' } });
  e.state = Object.assign({}, e.state, { active_kind: 'idle', active_id: null });
  e.level = Object.assign({}, e.level, { level: 5 });
  e.recruits = RECRUITS;
  e.tally = Object.assign({}, e.tally, { held: [], paid_today: 0, per_day: 3, held_max: 3, recent: [] });
};
const REPORT = { huntSummaries: [{ id: HUNT, hunt: 'mill_cellar', at: ENDED, reason: 'outgrown', ms: 1260000, kills: 47, xp: 388, gold: 421, lootValue: 422, balance: 807, lvFrom: 1, lvTo: 5, ups: [['melee', 1, 4]], dealt: 1964, healed: 228, taken: 212,
  loot: [['rat_tail', 38]], supplies: [], bag: [], deaths: [], seen: true }] };

/* Which of `qs` do not stand whole on the page and under a finger. */
const LOST = (qs) => qs.flatMap((q) => {
  const all = [...document.querySelectorAll(q)].filter((e) => e.getClientRects().length);
  if (!all.length) return [q + ' is not drawn'];
  return all.flatMap((e) => {
    const r = e.getBoundingClientRect(), at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2), box = [r.left, r.top, r.right, r.bottom].map(Math.round).join();
    if (r.left < -0.5 || r.top < -0.5 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) return [q + ' leaves the page (' + box + ')'];
    return at && (e.contains(at) || at.contains(e)) ? [] : [q + ' lies under ' + (at ? at.className : 'nothing') + ' (' + box + ')'];
  });
});
/* what of `q` stands past the page's sides, wherever its window is scrolled to */
const WIDE = (q) => { const l = [...document.querySelectorAll(q)].filter((e) => e.getClientRects().length); return l.length ? l.filter((e) => { const r = e.getBoundingClientRect(); return r.left < 0 || r.right > innerWidth; }).length : 'none drawn'; };
const RUNG = () => { const e = document.querySelector('[data-coach-ring]'); return e ? e.className + '|' + (e.getAttribute('data-hs-open') || e.getAttribute('data-hs-act') || e.getAttribute('data-ph') || '') : 'nothing'; };

const checks = (overrides, shots, opts) => pageRun(overrides, shots, opts, null, async ({ fails, open, shot, runs }) => {
  const start = async (o) => {
    const it = await open({ viewport, touch: true, before, oneHero: true, ...o });
    await wait(it.page, () => !!document.querySelector('.ph-hearth .hi-medal'));
    await it.page.waitForTimeout(900);
    const page = it.page, up = '[data-hs-win="hunt-summary"]:not(.is-leaving)';
    /* home from a hunt its report stands open: only the rule about it wants it */
    if (o.rule !== 'PL-4' && await wait(page, (q) => !!document.querySelector(q), up, 1500)) { await page.locator(up + ' .hs-close').tap(); await page.waitForTimeout(600); }
    return { ...it, tap: async (q) => { await page.locator(q).first().tap({ timeout: 4000 }).catch((e) => fails.push(o.rule + ' no tap on ' + q + ': ' + String(e.message).split('\n')[0])); await page.waitForTimeout(700); },
      say: async (qs) => { for (const l of await page.evaluate(LOST, qs)) fails.push(o.rule + ' ' + l); },
      rung: async (want) => { if (!await wait(page, ([f, w]) => new RegExp(w).test(new Function('return (' + f + ')()')()), [String(RUNG), want], 4000)) fails.push(o.rule + ' the ring stands on ' + await page.evaluate(RUNG) + ', not ' + want); },
      end: async () => { const bad = it.errors.filter((e) => /pageerror/.test(e)); if (bad.length) fails.push(o.rule + ' the page threw ' + bad[0]); await it.ctx.close(); } };
  };
  if (runs('PL-1')) {
    const { page, tap, say, rung, end } = await start({ rule: 'PL-1', mutateEnv: home });
    await rung('^ph-hearth');
    await shot(page, 'learn-1-card');
    await say(['.hs-pointer', '.ph-hearth']);
    await tap('.ph-hearth');
    await rung('ph-line.*characters');
    await tap('.ph-menu [data-hs-open="characters"]');
    if (!await wait(page, () => !!document.querySelector('.hz-side .ik-row'))) fails.push('PL-1 Heroes did not open from the menu');
    await rung('hh-tool');
    await shot(page, 'learn-2-heroes');
    await say(['[data-hs-win="characters"] .hs-close', '.hz-row', '.hw-recruits-do button']);
    const over = await page.evaluate(() => { const [a, b] = ['.hz-main', '.hz-side'].map((q) => (document.querySelector(q) || document.body).getBoundingClientRect()); return Math.round(a.bottom - b.top) + ',' + Math.round(a.width); });
    if (Number(over.split(',')[0]) > 0 || Number(over.split(',')[1]) < 280) fails.push('PL-1 Heroes: the rows and the hero\'s page share their place: ' + over);
    await tap('.hw-recruits-do button');
    if (!await wait(page, () => document.querySelectorAll('.rc-hero').length === 3)) fails.push('PL-1 Recruit Heroes did not open');
    await shot(page, 'learn-3-recruit');
    await say(['[data-hs-win="recruit"] .hs-close', '.rc-foot > button']);
    const thin = await page.evaluate(() => Math.round((document.querySelector('.rc-hero') || document.head).getBoundingClientRect().width)), out = await page.evaluate(WIDE, '.rc-ways > button, .rc-name');
    if (thin < 280 || out) fails.push('PL-1 Recruit Heroes: a hero\'s row is ' + thin + ' px wide, ' + out + ' of its parts past the page');
    await end();
  }
  if (runs('PL-2')) {
    const { page, tap, say, end } = await start({ rule: 'PL-2', mutateEnv: home, residue: { coach: { hidden: true } } });
    await tap('.ph-hearth');
    await tap('.ph-menu [data-ph="tasks"]');
    await shot(page, 'learn-4-tasks');
    await say(['.hk-tasks', '.hk-tasks > header']);
    await page.touchscreen.tap(60, 230);
    if (!await wait(page, () => ![...document.querySelectorAll('.hk-tasks')].some((e) => e.getClientRects().length), null, 2500)) fails.push('PL-2 a press on the World left the Tasks list up');
    await end();
  }
  if (runs('PL-3')) {
    const { page, tap, say, end } = await start({ rule: 'PL-3', mutateEnv: (e) => { home(e); e.recruits = null; }, residue: { coach: { hidden: true } } });
    await tap('.ph-face');
    await shot(page, 'learn-5-bar');
    await tap('.hi-bar .hb-slot:is(.is-plus, .is-empty)');
    if (!await wait(page, () => document.querySelectorAll('.cfa-list [data-x="pick"]').length > 1)) fails.push('PL-3 Configure Action did not open from the bar');
    else {
      const [wide, tall] = await page.evaluate(() => { const r = document.querySelector('[data-hs-win="configure-action"]').getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; });
      if (wide < viewport.width - 2 || wide > viewport.width || tall < viewport.height - 20) fails.push('PL-3 Configure Action is ' + wide + ' x ' + tall + ' px on a page of ' + viewport.width + ' x ' + viewport.height);
      await say(['.cfa [data-x="save"]']);
      const id = await page.evaluate(() => document.querySelector('.cfa-list [data-x="pick"]:not(.is-sel)').getAttribute('data-id'));
      await tap('.cfa-list [data-x="pick"][data-id="' + id + '"]');
      await shot(page, 'learn-5-configure');
      if (!await wait(page, () => { const b = document.querySelector('.cfa [data-x="save"]'); return !!b && !b.disabled && !b.hasAttribute('data-idle'); }, null, 2000)) fails.push('PL-3 one tap on an ability did not pick it');
      await say(['.cfa [data-x="save"]']);
    }
    await end();
  }
  if (runs('PL-4')) {
    const { page, tap, end } = await start({ rule: 'PL-4', mutateEnv: home, residue: { ...REPORT, coach: { hidden: true } } });
    if (!await wait(page, () => !!document.querySelector('[data-hs-win="hunt-summary"]'), null, 2000)) await page.keyboard.press('l');
    if (!await wait(page, () => !!document.querySelector('.rn-party .rn-recruit'))) fails.push('PL-4 the first Hunt Report never showed Your Party Awaits');
    else {
      await page.waitForTimeout(500);
      await shot(page, 'learn-6-report');
      const out = await page.evaluate(WIDE, '.rn-stand > li, .rn-recruit, .rn-tell p, .rn-marks > li');
      if (out) fails.push('PL-4 of the party on the first report ' + out + ' stand past the page');
      await tap('.rn-recruit');
      if (!await wait(page, () => document.querySelectorAll('.rc-hero').length === 3)) fails.push('PL-4 its Recruit Heroes did not open the recruits');
    }
    await end();
  }
  if (runs('PL-5')) {
    const { page, end } = await start({ rule: 'PL-5', mutateEnv: (e) => { home(e); e.recruits = null; }, residue: { coach: { hidden: true } } });
    /* the lesson itself stands in a fight held for it (tests/first-day.mjs); here its card is made up and the shipped code rings it */
    const read = () => page.evaluate(async () => {
      const at = (f) => performance.getEntriesByType('resource').map((e) => e.name).find((n) => n.includes('/src/shell/' + f + '.js'));
      const [{ standFor }, { doorWords }] = await Promise.all([import(at('widgets/phone-hud')), import(at('coach-ring'))]);
      const card = { id: 'cellar_food', text: 'its own words' }, box = document.createElement('div');
      box.innerHTML = '<p class="hs-pointer is-door"><span class="hs-coach-text"></span></p>';
      const plan = ['[data-hs-widget="action-bar"] .hb-slot'], ring = document.querySelector(plan[0]).getClientRects().length ? document.querySelector(plan[0]) : standFor(document, document.querySelector(plan[0]));
      doorWords([box], card, ring);
      return (ring ? ring.className.split(' ')[0] : 'nothing') + ': ' + box.textContent;
    });
    const down = await read();
    await page.locator('.ph-face.is-on').tap(); await page.waitForTimeout(500);
    const up = await read();
    if (!/^ph-face: Press .+ to open the Action Bar\.$/.test(down) || up !== 'hb-slot: its own words') fails.push('PL-5 a lesson about a slot reads ' + JSON.stringify([down, up]));
    await end();
  }
});

const CSS = 'src/styles/phone.css';
const MUTANTS = [
  ['PL-1 the ring looks for the press only where it is hidden', 'src/shell/launcher-coach.js', 'shown(el) ? el : phoneStand(ctx.doc, el)', 'shown(el) ? el : null'],
  ['PL-1 no Heroes in the menu', 'src/shell/widgets/phone-hud.js', '<button type="button" class="ph-line" data-hs-open="characters">', '<button type="button" class="ph-line">'],
  ['PL-1 Heroes keeps its two columns', CSS, '.hs-win .hz.hz.hz { display: flex; flex-direction: column;', '.hs-win .hz.hz.hz {'],
  ['PL-1 the recruits stand in three thin columns', CSS, '.rc-list { grid-auto-flow: row; grid-auto-columns: auto; grid-template-columns: minmax(0, 1fr); align-content: start; }', '.rc-list { }'],
  ['PL-2 the Tasks list stays under the World\'s press', 'src/shell/widgets/phone-hud.js', "if (tasksUp() && !at.closest('.hs-widget, .hs-win, .hs-screen')) toggleTasks(ctx);", ''],
  ['PL-3 Configure Action keeps a computer\'s width', CSS, ':is([data-hs-win="configure-action"], [data-hs-win="recruit"]).is-modal {', '[data-hs-win="recruit"].is-modal {'],
  ['PL-4 the first report as wide as a finished hunt\'s stage', CSS, '.rr > .rn-party:not([hidden]) { width: auto; grid', '.rr > .rn-party:not([hidden]) { grid'],
  ['PL-5 the lesson names a slot that is not on the page', 'src/shell/coach-ring.js', "ring && ring.matches('.ph-face[data-bar]') ?", 'false ?'],
];
const G = { guard: 'tests/phone-learn.mjs', green: 'every lesson rings what a thumb can reach; Heroes, Recruit Heroes, Tasks, Configure Action and the first Hunt Report fit the page upright',
  pure: null, checks, mutants: MUTANTS, companion: {}, judges: {} };
process.exit(process.argv.includes('--mutate') ? await mutate(G) : await plain(G));
