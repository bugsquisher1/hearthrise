#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/iron-top.mjs — THE TOP BAR AND THE SEE-THROUGH HUNT ANALYZER UNDER THE NEW INTERFACE (?ui=iron; the owner's approved early game
// prototype, 2026-12-22): src/shell/widgets/iron-top.js, src/styles/iron-top.css, src/shell/widgets/iron-analyzer.js.
//
//   node tests/iron-top.mjs                 every rule, in the real page on a stub server
//   node tests/iron-top.mjs --mutate        every planted defect must turn its rule RED
//   ... --shots DIR                         the screens, for the visual gate
//
//   IT-1  in town: each hero a portrait, Level and Stamina; a recruit an open seat that opens Recruit Heroes; Heroes opens the Heroes window;
//         the three pieces stand on the screen, clear of each other
//   IT-2  the World fills the screen behind the bar, and its windows and panels keep clear of the bar in town
//   IT-3  in a hunt the strip is gone and Tasks, Heroes and the gold stand beside the Analyzer, over neither it nor the hunt's plate
//   IT-4  the Analyzer has no frame and is see-through, its five tabs fit, and it is folded beside an open Tasks list on a short window only
//   IT-5  the switch off: the strip, the World and the launcher as they were, and the new stylesheet never asked for
//   IT-6  a window made a phone's under the page gets today's strip back whole, and a desktop's again the new one
//   IT-7  Leave Hunt pressed once asks with a "?" and keeps its words (who leaves) and its width under the pointer
//   IT-8  the Tasks list in town: a hunting task is in view under the suggested actions on a short screen, and a tall one shows four of them
// Exit: 0 green · 1 a rule failed · 2 harness error.
// ci-step: in-page-22 | The top bar and the see-through Analyzer under the new interface
// ci-run: node tests/iron-top.mjs
// ci-run: node tools/mutant-gate.mjs node tests/iron-top.mjs --mutate
// mutant-anchors: src/shell/widgets/iron-top.js src/shell/widgets/iron-tasks.js src/app/character-strip.js src/shell/launcher.js src/styles/iron-top.css src/styles/iron-hud.css src/styles/iron-chat.css
// ════════════════════════════════════════════════════════════════════════
import { wait, pageRun, plain, mutate } from './_alpha-windows.mjs';

const VIEW = { viewport: { width: 1366, height: 768 } };
const iron = (pg) => pg.addInitScript(() => localStorage.setItem('hr-ui-skin', 'iron'));
const inTown = (e) => { e.stamina = { ms: 20880000, max_ms: 43200000, at: new Date().toISOString(), hunting: false }; for (const k of ['hunt', 'hunt_analyzer', 'hunt_track', 'hunt_events', 'party']) delete e[k]; e.state = Object.assign({}, e.state, { active_kind: 'idle', active_id: null }); };
const TALLY = { held: [], paid_today: 0, per_day: 3, held_max: 3, order: [], recent: [], day_ends_at: '2030-01-01T00:00:00Z' };
const RECRUITS = { ready: true, at: 5, level: 5, first: 0, slots: [1, 2, 3], sets: ['tank', 'healer', 'ranger'] };
const GO = '.hs-launchers > .it-go';

/** The boxes on screen of `map` {name: selector}; null for one not drawn. */
const boxes = (page, map) => page.evaluate((m) => Object.fromEntries(Object.entries(m).map(([k, s]) => {
  const e = document.querySelector(s), r = e && e.getBoundingClientRect();
  return [k, r && r.width && r.height ? { l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom) } : null];
})), map);
const over = (a, b) => !!a && !!b && a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;
const inside = (a, w) => !!a && a.l >= 0 && a.r <= w && a.t >= 0;

async function townRule({ fails, open, shot, runs }) {
  const o = await open({ ...VIEW, before: iron, oneHero: true, mutateEnv: (e) => { inTown(e); e.recruits = RECRUITS; } });
  if (!o.up || !(await wait(o.page, (go) => !!document.querySelector('.it-heroes .it-face') && !!document.querySelector(go), GO, 6000))) { fails.push('IT-1 no top bar in town'); await o.ctx.close(); return; }
  await o.page.waitForTimeout(700);
  await shot(o.page, 'top-town');
  if (runs('IT-1')) {
    const hero = await o.page.$eval('.it-heroes .char-tab.is-shown', (e) => ({ level: e.querySelector('.it-face > b').textContent, stam: e.querySelector('.it-stam').offsetWidth ? e.querySelector('.it-stam > b').textContent : '',
      name: e.querySelector('.char-tab-name').textContent, face: [...e.querySelector('canvas').getContext('2d').getImageData(0, 0, e.querySelector('canvas').width, e.querySelector('canvas').height).data].some((v) => v) }));
    if (!/^\d+$/.test(hero.level) || !/\d+[hm]/.test(hero.stam) || !hero.name || !hero.face) fails.push('IT-1 the hero reads ' + JSON.stringify(hero));
    const b = await boxes(o.page, { heroes: '.it-heroes', place: '.char-place', right: '.hs-launchers' });
    for (const k of Object.keys(b)) if (!inside(b[k], 1366)) fails.push('IT-1 ' + k + ' is off the screen: ' + JSON.stringify(b[k]));
    if (over(b.heroes, b.place) || over(b.place, b.right)) fails.push('IT-1 two pieces overlap: ' + JSON.stringify(b));
    const seats = await o.page.$$eval('.char-tool.is-recruit .it-seat', (l) => l.length);
    if (seats !== 3) fails.push('IT-1 three recruits wait and ' + seats + ' seats are open');
    await o.page.click('.char-tool.is-recruit', { timeout: 3000 }).catch(() => {});
    if (!(await wait(o.page, () => !!document.querySelector('[data-hs-win="recruit"]'), null, 4000))) fails.push('IT-1 an open seat does not open Recruit Heroes');
    await o.page.keyboard.press('Escape');
    await o.page.click(GO, { timeout: 3000 }).catch(() => {});
    if (!(await wait(o.page, () => !!document.querySelector('[data-hs-win="characters"]'), null, 4000))) fails.push('IT-1 Heroes does not open the Heroes window');
  }
  if (runs('IT-2')) {
    const b = await boxes(o.page, { world: '.world-canvas', shell: '.world-stage > .hs-shell', heroes: '.it-heroes' });
    if (!b.world || b.world.l || b.world.t || b.world.r !== 1366 || b.world.b !== 768) fails.push('IT-2 the World does not fill the screen: ' + JSON.stringify(b.world));
    if (!b.shell || b.shell.t < b.heroes.b) fails.push('IT-2 the windows start under the bar: ' + JSON.stringify(b));
  }
  if (o.errors.length) fails.push('IT-1 console errors: ' + o.errors.slice(0, 2).join(' | '));
  await o.ctx.close();
}

async function huntRule({ fails, open, shot, runs }) {
  const o = await open({ ...VIEW, before: iron, shippedFonts: true, mutateEnv: (e) => { e.tally = TALLY; } });
  if (!o.up || !(await wait(o.page, (go) => !!document.querySelector('.hi-analyzer .ha-tabs') && !!document.querySelector(go) && !!document.querySelector('.ht-bar'), GO, 8000))) { fails.push('IT-3 no hunt on screen'); await o.ctx.close(); return; }
  await o.page.evaluate(() => document.fonts.ready);
  await o.page.waitForTimeout(900);
  await shot(o.page, 'top-hunt');
  if (runs('IT-3')) {
    const b = await boxes(o.page, { strip: '.char-strip', right: '.hs-launchers', analyzer: '.hi-analyzer', plate: '.ht-bar' });
    if (b.strip) fails.push('IT-3 the heroes\' strip stays over the hunt');
    if (!inside(b.right, 1366) || over(b.right, b.analyzer) || b.right.r > b.analyzer.l) fails.push('IT-3 the small bar is not beside the Analyzer: ' + JSON.stringify(b));
    const slat = await o.page.$$eval('.ht-bar *', (l) => l.filter((e) => e.childElementCount === 0 && e.textContent.trim() && e.offsetWidth).map((e) => e.getBoundingClientRect()).map((r) => ({ l: r.left, t: r.top, r: r.right, b: r.bottom })));
    if (slat.some((s) => over(s, b.right))) fails.push('IT-3 the small bar covers the plate\'s words');
  }
  if (runs('IT-7')) {
    const said = () => o.page.$eval('.ht-tools > .is-leave', (e) => ({ w: Math.round(e.getBoundingClientRect().width), says: e.innerText.trim().toLowerCase(), asks: getComputedStyle(e, '::after').visibility }));
    const was = await said();
    await o.page.click('.ht-tools > .is-leave');
    const asked = await said();
    if (!/leave hunt/.test(was.says) || was.asks !== 'hidden' || asked.asks !== 'visible' || asked.says !== was.says || asked.w !== was.w) fails.push('IT-7 Leave Hunt pressed once: ' + JSON.stringify([was, asked]));
  }
  if (runs('IT-4')) {
    const look = await o.page.$eval('.hi-analyzer', (e) => { const s = getComputedStyle(e), before = getComputedStyle(e, '::before'), tabs = e.querySelector('.ha-tabs');
      return { frame: s.borderImageSource, plate: before.display === 'none' ? 'none' : before.backgroundImage, ground: s.backgroundColor, room: e.getBoundingClientRect().right, last: Math.max(...[...tabs.querySelectorAll('.ha-tab')].map((t) => t.getBoundingClientRect().right)), tabs: tabs.querySelectorAll('.ha-tab').length }; });
    const alpha = Number((look.ground.match(/[/,]\s*([\d.]+)\)$/) || [])[1]);
    if (look.frame !== 'none' || look.plate !== 'none' || !(alpha > 0.5 && alpha < 0.95)) fails.push('IT-4 the Analyzer is not the light, see-through one: ' + JSON.stringify(look));
    if (look.tabs !== 5 || look.last > look.room - 2) fails.push('IT-4 its five tabs run past its edge: ' + JSON.stringify(look));
    const tabsShown = () => o.page.$eval('.hi-analyzer .ha-tabs', (e) => e.offsetHeight > 0);
    await o.page.click('.hk-tasks-go');
    await o.page.waitForTimeout(500);
    const short = await tabsShown(), b = await boxes(o.page, { analyzer: '.hi-analyzer', tasks: '.hk-tasks', dock: '.hi-dock' });
    if (short || !b.tasks || over(b.tasks, b.analyzer) || over(b.tasks, b.dock)) fails.push('IT-4 the Tasks list open at 768: the Analyzer is ' + (short ? 'whole' : 'folded') + ', ' + JSON.stringify(b));
    await o.page.setViewportSize({ width: 1920, height: 1080 });
    await o.page.waitForTimeout(700);
    const c = await boxes(o.page, { analyzer: '.hi-analyzer', tasks: '.hk-tasks' });
    if (!(await tabsShown()) || !c.tasks || over(c.tasks, c.analyzer)) fails.push('IT-4 the Tasks list open at 1080: the Analyzer folds with room to spare, or they overlap: ' + JSON.stringify(c));
  }
  if (o.errors.length) fails.push('IT-3 console errors: ' + o.errors.slice(0, 2).join(' | '));
  await o.ctx.close();
}

/* Seven suggested actions and a held task are more than 768 px hold: the suggestions give way, never the task. */
async function listRule({ fails, open, shot }) {
  const held = [{ place: 0, task: 'cellar_giant_rats', hunt: 'mill_cellar', monster: 'rat', kills: 4, target: 40, done: false }];
  const o = await open({ ...VIEW, before: iron, oneHero: true, shippedFonts: true, mutateEnv: (e) => { inTown(e); e.recruits = RECRUITS; e.tally = Object.assign({}, TALLY, { held }); } });
  if (!o.up || !(await wait(o.page, () => !!document.querySelector('.hk-tasks-go'), null, 6000))) { fails.push('IT-8 no Tasks icon in town'); await o.ctx.close(); return; }
  await o.page.evaluate(() => document.fonts.ready);
  await o.page.click('.hk-tasks-go');
  await o.page.waitForTimeout(600);
  await shot(o.page, 'tasks-town');
  const read = () => o.page.$eval('.hk-tasks', (e) => { const body = e.querySelector('.hk-tasks-body'), end = body.getBoundingClientRect().bottom, task = [...e.querySelectorAll('.hk-group.is-held li')].filter((l) => l.offsetHeight).map((l) => l.getBoundingClientRect().bottom);
    return { rows: [...e.querySelectorAll('.hk-group.is-do li')].filter((l) => l.offsetHeight).map((l) => l.innerText.replace(/\s+/g, ' ')), more: (e.querySelector('.hk-more') || {}).offsetHeight || 0, task: task.length === 1 && task[0] <= end + 1 }; });
  const short = await read();
  await o.page.setViewportSize({ width: 1920, height: 1080 });
  await o.page.waitForTimeout(700);
  const tall = await read();
  if (!short.task || short.rows.length < 2 || !short.more) fails.push('IT-8 at 768 the hunting task is under the fold: ' + JSON.stringify(short));
  if (!tall.task || tall.rows.length < 4) fails.push('IT-8 at 1080 the list holds suggestions back with room to spare: ' + JSON.stringify(tall));
  if (o.errors.length) fails.push('IT-8 console errors: ' + o.errors.slice(0, 2).join(' | '));
  await o.ctx.close();
}

/* a phone draws no skin (ui-skin.js), and the strip is mounted once: its parts go back where the live strip made them */
async function phoneRule({ fails, open }) {
  const o = await open({ ...VIEW, before: iron, oneHero: true, mutateEnv: (e) => { inTown(e); e.recruits = RECRUITS; } });
  if (!o.up || !(await wait(o.page, () => !!document.querySelector('.it-heroes .it-face'), null, 6000))) { fails.push('IT-6 no top bar in town'); await o.ctx.close(); return; }
  await o.page.setViewportSize({ width: 922, height: 423 });
  const plainStrip = () => !document.documentElement.hasAttribute('data-ui') && !document.querySelector('.it-heroes, .it-face, .it-stam, .it-seat') && document.querySelector('.char-strip').firstElementChild.className === 'char-tabs'
    && [...document.querySelector('.char-strip-tools').children].map((e) => e.className.replace('char-', '').split(' ').pop()).join() === 'invite,is-recruit,is-all';
  if (!(await wait(o.page, plainStrip, null, 6000))) fails.push('IT-6 the strip on a phone\'s window: ' + (await o.page.$eval('.char-strip', (e) => e.outerHTML)).slice(0, 400));
  await o.page.setViewportSize({ width: 1366, height: 768 });
  if (!(await wait(o.page, () => !!document.querySelector('.it-heroes .it-face') && document.querySelectorAll('.it-seat').length === 3, null, 6000))) fails.push('IT-6 back on a desktop\'s window the new bar is not drawn');
  if (o.errors.length) fails.push('IT-6 console errors: ' + o.errors.slice(0, 2).join(' | '));
  await o.ctx.close();
}

async function offRule({ fails, open }) {
  const o = await open({ ...VIEW, oneHero: true, mutateEnv: (e) => { inTown(e); e.recruits = RECRUITS; } });
  if (!o.up || !(await wait(o.page, () => !!document.querySelector('.char-tab'), null, 6000))) fails.push('IT-5 the live strip did not draw');
  else {
    const r = await o.page.evaluate(() => ({ made: document.querySelectorAll('.it-heroes, .it-face, .it-stam, .it-seat, .it-go').length, sheet: !!document.querySelector('link[href*="iron-top.css"]'),
      under: document.querySelector('.world-canvas').getBoundingClientRect().top >= document.querySelector('.char-strip').getBoundingClientRect().bottom - 1, kids: document.querySelector('.char-strip').firstElementChild.className }));
    if (r.made || r.sheet || !r.under || !/char-tabs/.test(r.kids)) fails.push('IT-5 the switch off is not today\'s strip: ' + JSON.stringify(r));
  }
  await o.ctx.close();
}

async function checks(overrides, shots, opts) {
  return pageRun(overrides, shots, opts, null, async (k) => {
    if (k.runs('IT-1') || k.runs('IT-2')) await townRule(k);
    if (k.runs('IT-3') || k.runs('IT-4') || k.runs('IT-7')) await huntRule(k);
    if (k.runs('IT-5')) await offRule(k);
    if (k.runs('IT-6')) await phoneRule(k);
    if (k.runs('IT-8')) await listRule(k);
  });
}

const MUTANTS = [
  ['IT-1 a resting hero shows no Stamina', 'src/shell/widgets/iron-top.js', "cls(tab, 'is-resting', rests);", "cls(tab, 'is-resting', false);"],
  ['IT-1 Heroes is gone from the top bar', 'src/shell/launcher.js', 'hud.heroesHtml(ctx) + ', ''],
  ['IT-2 the World keeps its old edge', 'src/styles/iron-top.css', '.game #panel-world { padding: 0; }', '.game #panel-world { padding: 9px; }'],
  ['IT-3 the strip stays in a hunt', 'src/styles/iron-top.css', '> .char-strip { display: none; }', '> .char-strip { opacity: 1; }'],
  ['IT-3 the small bar lies on the Analyzer', 'src/styles/iron-top.css', '{ right: 298px !important; }', '{ right: 14px !important; }'],
  ['IT-4 the charcoal comes back', 'src/styles/iron-hud.css', '.hi-analyzer.hh-panel::before { display: none; }', '.hi-analyzer.hh-panel::before { opacity: 1; }'],
  ['IT-4 the last tab is cut off', 'src/styles/iron-hud.css', '.hi-analyzer .ha-tab { padding-inline: 1px; letter-spacing: 0; }', '.hi-analyzer .ha-tab { padding-inline: 6px; }'],
  ['IT-7 the plate shrinks as it asks', 'src/styles/iron-hud.css', "::after { content: '?'; visibility: hidden; }", "[data-sure]::after { content: '?'; }"],
  ['IT-8 four suggestions stand over the hunting task', 'src/shell/widgets/iron-tasks.js', 'const SUGGESTED_MIN = 2;', 'const SUGGESTED_MIN = 9;'],
  ['IT-8 a tall screen holds suggestions back', 'src/shell/widgets/iron-tasks.js', 'let n = most;', 'let n = Math.min(most, 2);'],
  ['IT-5 every player gets the new strip', 'src/app/character-strip.js', 'const iron = ironHud(doc);', "const iron = { dressStrip: (h) => h.prepend(doc.createElement('i')) };"],
  ['IT-6 the phone keeps the new bar\'s parts', 'src/app/character-strip.js', 'drawnHud().undressStrip(host); ', ''],
];

async function main() {
  const g = { guard: 'tests/iron-top.mjs', green: 'heroes, place, Tasks, Heroes and gold in three pieces over a World that fills the screen; small beside the Analyzer in a hunt; the Analyzer see-through with its five tabs; the switch off as it was',
    pure: null, checks, mutants: MUTANTS, companion: {}, judges: {} };
  if (process.argv.includes('--mutate')) return mutate(g);
  return plain(g);
}

main().then((code) => process.exit(code));
