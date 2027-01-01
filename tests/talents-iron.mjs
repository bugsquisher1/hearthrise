#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/talents-iron.mjs — THE TALENTS WINDOW, IN BOTH ITS LOOKS (owner approved 2026-12-23: three Roads a weapon type and the Hearth):
// src/shell/windows/talents/*.js, the new interface's sheet src/styles/iron-talents.css, a phone's src/styles/roads.css.
// The rules of the Talents themselves: tests/hunt-core/roads.mjs (the game) and tests/talent-roads.mjs (the server).
//
//   node tests/talents-iron.mjs              every rule, in the real page on a stub server
//   node tests/talents-iron.mjs --mutate     every planted defect must turn its rule RED
//   ... --shots DIR                          the window at each size, in the game's own faces, for the visual gate
//   ... --only TI-3,TI-5                     those rules alone, while one is being fixed (never the record run)
//
//   TI-0  in English, Portuguese and Polish: every rank, Talent, Vow, Road, attribute and Favored Enemy of every weapon type has its picture
//         and says what it does with no hole in it, at Levels 2, 61 and 1,000, learned or not; Active Bonuses too
//   TI-1  at 1366×768 and 1920×1080, in town and in a hunt: the foot stands whole, the window clears the action bar in a hunt, nothing runs off
//         sideways or lies over its neighbour, every picture is in, and in town the map shows whole; at 1366×768 the three languages fit
//   TI-19 before the picture sheets land every Talent Tree and weapon type has a picture that exists (no browser: `--pure`)
//   TI-2  the numbers are the server's: points left, steps, the reset's price; a hero never asked how its points are spent is asked in the
//         window, once an opening, and one with points given back reads how many it has; Decide by hand sends auto-spend off
//   TI-10 the price after this reset is the server's rule at the day's count, on the foot's card and in the reset's panel, and no row when the day has
//         no reset left (no browser: `--pure`)
//   TI-3  Learn sends ONE hr_talent_learn with the build as it should stand, and the window changes only from the answer; a refused one changes
//         nothing and says why; the first step past the seventh asks first, with what it closes
//   TI-4  Auto-Allocate asks for a Road, then sends one hr_talent_auto_set; the reset asks first and sends the server's price, and
//         asks for a Road again when it turned Auto-Allocate off; neither it nor a switched Talent can be pressed in a hunt
//   TI-5  the planner sends nothing until Save Build, which saves ONE planned build; a saved build is used, named and deleted by its number, one
//         press each, at the price shown; a list that can't be read says why
//   TI-6  the arrows walk the map; Escape shuts the panel first, never the window
//   TI-7  the switch off, and any phone: the Roads in today's window style, with none of the new interface's files asked for, the points and the
//         question the same, and Learn one ask
//   TI-8  no weapon in hand still opens a map, and a new hero opens on a Talent it can learn
//   TI-12 the three Traits a Road names can be found, worn together and add up: an open ground, three slots, three keys (no browser: `--pure`)
//   TI-11 a picked Road spends its own points (owner, 2026-12-24): its press learns the next rank and stands there for the one after; the board's + and a
//         press on the picked Road or attribute spend one, a double-click only picks; a Talent is never chosen for the player (a phone's one press comes with the picked one) and a Vow asks first
//   TI-12 (report 86) a choice the hero has the points for never shows a gray Learn: each of the Talents (two, or three with a big move) has its own press, whole, in three
//         languages, and it learns that one. Neither stands where the last rank's press did, so pressing on at one place never chooses. And (pure) for
//         every Road of every weapon type, a press that is gray says why
//   TI-17 the first question Talents asks shows all three Talent Trees and both presses whole at 1366x641 and 1440x900 in three languages, the board behind them out of sight (the third party audit, 2026-12-27)
//   TI-20 a hero that never chose a Talent Tree chooses one: none picked for it, Follow Talent Tree off until one is, and each of the three says in numbers what it gives
//         and costs once completed, those the engine adds up, with its Ultimate Ability in a line of its own (Tyler, 2026-12-30; no browser: `--pure`)
//   TI-18 The Hearth opens at its top at 1366x641 in three languages, Armor Expertise in view, and under Level 20 Favored Enemy's Level lies on nothing (the 50-party audit, 98)
//   TI-15 on half a screen (955x936, the 50-party audit, 2026-12-26) the picked Talent, its press and both tabs of the side are whole in three languages, and
//         the map slides to the Talent picked
//   TI-16 in a hunt on a small laptop (1366x641, the second party audit's number 38) what a Talent is and what it needs are read whole in three languages, whichever is picked
//   TI-13 (Tyler, 2026-12-26, "where is Tear Loose?") a weapon's big move can be found: its place on the map says its name and Ultimate Ability before it is learned, its
//         panel says what it takes and never a Level the hero needn't wait for. And (pure) every tree but the two that leave with the sword has one of its own
//   TI-14 (Tyler, 2026-12-26) an ability a Road teaches at its eighth step is found the same way, in three languages: its name and gold frame on the map, learned or
//         not, first in its panel, and in the list of weapon types
//   TI-15 Armor Expertise: the map shows the bonus the hero has (its weapon type's own until it chooses), a press sends ONE hr_talent_expertise_set and
//         moves it only on the answer, and in a hunt the press is off and says why; a planned build keeps it. A phone has the same press
//   TI-10 (review 2026-12-24) in a hunt on a laptop a panel over the foot starts inside the page and keeps its presses in view; the foot has room for every
//         Road's name and price in Portuguese and Polish; on a phone the first question's presses stay beside the Road list, in three languages
// Exit: 0 green · 1 a rule failed · 2 harness error.
// ci-step: in-page-23 | The Talents window in both looks - the server's numbers, one ask a press, whole at both sizes and in three languages
// ci-run: node tests/talents-iron.mjs
// ci-step: in-page-64 | The Talents window, mutants (play.html)
// ci-run: node tools/mutant-gate.mjs node tests/talents-iron.mjs --mutate
// mutant-anchors: src/shell/windows/talents.js src/shell/windows/talents/iron.js src/shell/windows/talents/iron-map.js src/shell/windows/talents/iron-side.js src/shell/windows/talents/iron-art.js src/shell/windows/talents/index.js
// mutant-anchors: src/shell/windows/talents/panel.js src/shell/windows/talents/pops.js src/shell/windows/talents/presses.js src/shell/windows/talents/reading.js src/styles/iron-talents.css
// ════════════════════════════════════════════════════════════════════════
import { existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { wait, sent, pageRun, plain, mutate, tickerMutant } from './_alpha-windows.mjs';
import { autoBuild, handBuild, roadsOf, stored, talentsAt } from './_talents.mjs';
import { charXpForLevel } from '../src/core/xp.js';
import { resetPrice } from '../src/core/wage.js';
import { pointsAt, spentHearth, spentRoad } from '../src/core/roads.js';
import { FIRST_ROAD } from '../src/data/roads.js';
import { gold } from '../src/render/format.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const W = '[data-hs-win="talents"] ';
const HUNT = ['hunt', 'hunt_analyzer', 'hunt_track', 'hunt_events', 'party'];
const PRICE = 8315, GOLD = 48210;
const COACH = { coach: { read: ['talent_point'], taught: [] } };
const LANGS = ['en', 'pt-BR', 'pl-PL'];
const iron = (lang) => (pg) => pg.addInitScript((l) => { localStorage.setItem('hr-ui-skin', 'iron'); if (l !== 'en') localStorage.setItem('hr.lang', l + '@1'); }, lang || 'en');
const FIRST = FIRST_ROAD.spirit_blades, [, SECOND] = roadsOf('spirit_blades').map((r) => r.id);
/* a hero of `level` holding `talents` (tests/_talents.mjs), in town or in the stub's hunt */
const hero = (level, talents, { town = true, weapon = 'mithril_spirit_blades' } = {}) => (e) => {
  if (town) { for (const k of HUNT) delete e[k]; e.state = Object.assign({}, e.state, { active_kind: 'idle', active_id: null }); }
  e.now = new Date().toISOString();
  e.name = 'Maela';
  e.gold = GOLD;
  e.state = Object.assign({}, e.state, { level_xp: charXpForLevel(level) + 10, gold: GOLD });
  e.hero_slots = [0, 1, 2, 3];
  e.account = Object.assign({}, e.account, { max_concurrent: 4 });
  e.equipment = weapon ? { weapon } : {};
  e.talents = structuredClone(talents);
};
const PAID = { reset: { available: true, price: PRICE, free: null, paid_today: 0, level: 64 } };
/* a Level 22 hero with Level 18's points placed: 2 Road Points and 2 Hearth Points left */
const MID = autoBuild('spirit_blades', 18), AT22 = talentsAt(22, 'spirit_blades', [MID]), STEP = MID.steps[FIRST], LEFT = { road: pointsAt(22).road - spentRoad(MID), hearth: pointsAt(22).hearth - spentHearth(MID) };
/* a Level 64 hero with everything placed but the Vow */
const FULL = autoBuild('spirit_blades', 64), AT64 = talentsAt(64, 'spirit_blades', [FULL], PAID);

const SCREENS = [['1366-town', 1366, 768, true], ['1366-hunt', 1366, 768, false], ['laptop-hunt', 1366, 641, false], ['1920-town', 1920, 1080, true], ['1920-hunt', 1920, 1080, false]];
/* the window as a player sees it, and what stands out of its box or on its neighbour */
const LOOK = (w) => {
  const root = document.querySelector(w + '.itl'), win = root && root.closest('.hs-win'), bar = document.querySelector('.hb-bar');
  if (!root || !document.querySelector('link[href*="iron-talents.css"]')) return null;
  const f = win.getBoundingClientRect(), box = (e) => e.getBoundingClientRect(), shown = (e) => e.getClientRects().length > 0;
  const inside = (e) => { const b = box(e); return b.height > 8 && b.top >= f.top && b.bottom <= f.bottom && b.left >= f.left && b.right <= f.right; };
  const hit = (a, b) => { const p = box(a), q = box(b); return p.left < q.right - 1 && q.left < p.right - 1 && p.top < q.bottom - 1 && q.top < p.bottom - 1; };
  const all = (q) => [...root.querySelectorAll(q)].filter(shown), says = (e) => (e.textContent || e.getAttribute('aria-label') || e.className).trim();
  const over = (l) => l.flatMap((a, i) => l.slice(i + 1).filter((b) => hit(a, b)).map((b) => says(a) + ' on ' + says(b)));
  const top = all('.itl-tabs .ik-tab, .itl-more, .itl-left, .itl-party button'), foot = all('.itl-foot button'), view = root.querySelector('.itl-view'), marks = all('.itl-over .itl-n'), c = root.querySelector('.itl-view canvas');
  /* the build's numbers and the words on the map end before the next picture */
  const ink = (e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect(); };
  const words = all('.itl-sum .itl-line b, .itl-label.is-pick > i').concat(all('.itl-upper').map((e) => [...e.childNodes].find((x) => x.nodeType === 3)));
  const sums = words.flatMap((e) => { const a = ink(e); return all('.itl-over button').filter((n) => { const b = box(n); return a.left < b.right && b.left < a.right && a.top + 2 < b.bottom && b.top < a.bottom - 2; }).map((n) => e.textContent.trim() + ' on ' + says(n)); });
  /* a line's name ends before its number, and the last line ends over the fire's own number */
  const sumOf = all('.itl-sum .itl-line').filter((e) => e.children.length > 1 && (ink(e.children[0]).right > box(e.children[1]).left - 3 || box(e.children[1]).right > box(e).right + 1)).map((e) => e.textContent.trim() + ' runs together');
  const last = all('.itl-sum .itl-line').pop(), fire = root.querySelector('.itl-points b');
  if (last && fire && box(last).bottom > box(fire).top) sumOf.push(last.textContent.trim() + ' on the fire');
  return { kept: foot.length > 2 && foot.every(inside), overBar: !!bar && f.bottom > box(bar).top + 1, over: over(top).concat(over(foot), over(marks), sums, sumOf), scrolls: view.scrollHeight - view.clientHeight,
    wide: root.scrollWidth - root.clientWidth, body: root.querySelector('.itl-body') ? root.querySelector('.itl-body').clientHeight : 0,
    /* words cut by their own box */
    cut: all('button, h3, .ik-row span, .ik-row b, .itl-left, .itl-head p').filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX !== 'visible' && e.clientWidth > 0).map(says),
    blank: marks.filter((b) => { const i = b.querySelector('img'); return !i || !i.complete || !i.naturalWidth; }).length, marks: marks.length,
    pixels: !!c && c.getContext('2d').getImageData(0, 0, c.width, c.height).data.some((x) => x > 0), says: root.innerText.replace(/\s+/g, ' ') };
};
/* every effect's name on the map beside a short and a long number, in this window's own font: one the window keeps on one line has to fit it */
const NAMES = async (w) => {
  const D = '/src/shell/windows/talents/', R = await import(D + 'reading.js'), { twoLines } = await import(D + 'iron-map.js'), S = await import('/src/data/roads.js'), sum = document.querySelector(w + '.itl-sum'), out = [];
  const every = S.ROADS.flatMap((r) => [...r.rank, ...r.c1.concat(r.c2).flatMap((o) => o.fx), ...r.vow.fx, ...r.vow.cost]).concat(S.HEARTH.map((h) => h.fx)), keys = [...new Set(every.map(R.fxKey))];
  for (const k of keys) for (const [now, next] of [[-800], [-1200], [-1250], [650, 670], [-1600, -1650]]) {
    const name = R.fxShort(k), a = R.signed(now), b = next ? R.signed(next) : '', two = twoLines(name, a, b), line = document.createElement('div');
    line.className = 'itl-line' + (two ? ' is-two' : ''); line.innerHTML = '<span></span><b>' + a + (b ? ' <i>\u203a</i> <em>' + b + '</em>' : '') + '</b>'; line.firstChild.textContent = name; sum.append(line);
    const span = document.createRange(); span.selectNodeContents(line.firstChild);
    const q = span.getBoundingClientRect(), v = line.lastChild.getBoundingClientRect(), l = line.getBoundingClientRect();
    if (q.right > v.left - 3 || v.right > l.right + 1 || l.height > 60) out.push(name + ' ' + a + (b ? ' to ' + b : ''));
    line.remove();
  }
  return { n: keys.length, out };
};
const opened = async (page) => { await page.click('.hs-launchers [data-hs-open="talents"]'); return wait(page, (w) => !!document.querySelector(w + '.itl-over .itl-n img'), W, 40000); };
const said = (page, at = '.itl') => page.evaluate((q) => { const e = document.querySelector(q); return e ? e.innerText.replace(/\s+/g, ' ').trim() : ''; }, W + at);
/* where each Learn press stands, and whether the middle of the last one pressed lies on `b` (a player pressing on at one place) */
const PLACES = (w) => [...document.querySelectorAll(w + '[data-hs-act="tl-take"]')].map((e) => {
  const b = e.getBoundingClientRect(), f = e.closest('.itl-body, .rw-body, .rw-deeds').getBoundingClientRect();
  return { off: e.disabled, pick: e.dataset.pick || '', l: b.left, r: b.right, t: b.top, b: b.bottom, cut: b.bottom > f.bottom + 1 || b.top < f.top - 1 || e.scrollWidth > e.clientWidth + 1 };
});
const under = (last, b) => { const x = (last.l + last.r) / 2, y = (last.t + last.b) / 2; return x > b.l && x < b.r && y > b.t && y < b.b; };
const press = async (page, at, ms = 350) => { await page.click(W + at); await page.waitForTimeout(ms); };
const act = (id, more = '') => '[data-hs-act="' + id + '"]' + more;
const pop = (id) => act('tl-pop', '[data-pop="' + id + '"]');
/* the Build Planner stands in the Builds panel */
const planner = async (page) => { await press(page, pop('saved'), 700); await press(page, act('tl-planner')); };
const at = (sel) => act('tl-pick', '[data-sel="' + sel + '"]');

/* TI-0, in the page itself: everything a player can pick, as its panel's words and its picture */
const EVERYTHING = async ([sections, hold]) => {
  await import('/src/data/text/late/roads.js');
  const D = '/src/shell/windows/talents/', P = await import(D + 'panel.js'), R = await import(D + 'reading.js'), A = await import(D + 'iron-art.js'), S = await import('/src/data/roads.js'), bad = [];
  await A.loadArt(document);
  const words = (x) => (typeof x === 'string' ? [x] : x && typeof x === 'object' ? Object.entries(x).filter(([k]) => !['icon', 'act', 'attrs', 'p', 'key', 'tone', 'id'].includes(k)).flatMap(([, y]) => words(y)) : []);
  const wrong = (parts, what) => {
    const all = parts.flatMap(words), head = parts.find((p) => p.p === 'head'), holes = all.filter((s) => /undefined|NaN|null|\{|\}|Infinity|roads\.|\[object/.test(s));
    if (!all.length || holes.length || parts.some((p) => ['row', 'fx', 'head', 'sec'].includes(p.p) && !words(p).some((s) => s.trim()))) bad.push(what + ' says ' + JSON.stringify(holes.length ? holes : all).slice(0, 160));
    if (head && !(head.name && head.kind)) bad.push(what + ' has a head with no name or no kind');
    if (!head && what.indexOf('Active Bonuses') < 0) bad.push(what + ' has no head');
    for (const p of parts) if (p.icon && !/^(data:|blob:|.*\.png)/.test(String(A.iconOf(document, p.icon)))) bad.push(what + ' has no picture for ' + JSON.stringify(p.icon));
  };
  /* a row the text files do not hold: t() answers '' and says so on the console, once */
  const say = console.error; console.error = (...x) => { if (String(x[0]).startsWith('player-text:')) bad.push(String(x[0])); say(...x); };
  let n = 0;
  for (const [level, section] of sections) {
    const cs = { slot: 0, status: 'ready', read: (k) => (k === 'talents' ? section : undefined) };
    for (const w of new Set(S.ROADS.map((r) => r.weapon))) {
      const look = (o, what) => { const sc = { view: w, weapon: w, sel: null, pick: null, side: 'talent', plan: null, pop: null, ...o }, v = R.viewOf(cs, sc); n++; wrong(o.side === 'bonuses' ? P.bonusesOf(v) : P.panelOf(v, sc), what + ' at Level ' + level); };
      for (const r of S.ROADS.filter((x) => x.weapon === w)) {
        look({ sel: P.roadSel(r.id) }, r.id);
        for (const [k, c] of S.STEPS.entries()) for (const pick of c === 'c1' || c === 'c2' ? r[c].map((o) => o.id) : [null]) look({ sel: P.stepSel(r.id, k), pick }, r.id + ' step ' + (k + 1) + (pick ? ' ' + pick : ''));
      }
      look({ side: 'bonuses' }, w + ' Active Bonuses');
      if (w !== hold) continue;
      for (const h of S.HEARTH) for (const rank of [1, 10]) look({ view: 'hearth', sel: P.rankSel(h.id, rank) }, h.id + ' rank ' + rank);
      for (const f of S.FAVORED) look({ view: 'hearth', sel: 'f|' + f.id }, 'Favored Enemy ' + f.id);
      for (const x of S.EXPERTISE) look({ view: 'hearth', sel: 'e|' + x.id }, 'Armor Expertise ' + x.id);
    }
  }
  return { bad, n };
};

async function checks(overrides, shots, opts) {
  return pageRun(overrides, shots, opts, pure, async ({ fails, open, shot, runs }) => {
    const start = (o = {}) => open(Object.assign({ viewport: { width: 1366, height: 768 }, before: iron(o.lang), residue: COACH }, o));
    /* a server that answers a verb with `change` made to the hero's section */
    const says = (s, change) => (b) => { const got = change(s.env.talents, b); if (got && got.ok === false) return got; s.env.talents = { ...s.env.talents, ...got }; return Object.assign(s.next(), { ok: true, spent: (got && got.n) || 0 }); };
    if (runs('TI-0')) {
      const SWORD = handBuild('spirit_blades', { [FIRST]: 12, [SECOND]: 5 }, FULL.hearth, { both: [FIRST + '.c1'], bonus: { [FIRST]: 3 } }), STAFF = autoBuild('restoration', 64);
      const sections = [[2, talentsAt(2, 'spirit_blades')], [61, talentsAt(61, 'spirit_blades', [autoBuild('spirit_blades', 61), STAFF])], [1000, talentsAt(1000, 'spirit_blades', [SWORD, STAFF], { favored: 'brutes' })]];
      await Promise.all(LANGS.map(async (lang) => {
        const { ctx, page, up } = await start({ lang, mutateEnv: hero(22, AT22) }), r = up ? await page.evaluate(EVERYTHING, [sections, 'spirit_blades']) : { bad: ['CONTROL: the page did not open'], n: 0 };
        if (r.bad.length || r.n < 1000) fails.push('TI-0 ' + lang + ': ' + r.bad.length + ' faults of ' + r.n + ' looks: ' + r.bad.slice(0, 4).join(' · '));
        await ctx.close();
      }));
    }
    /* TI-17 the first question Talents asks, on a small laptop: every Talent Tree and both presses whole in the panel (the third party audit, 2026-12-27) */
    if (runs('TI-17')) for (const [width, height] of [[1366, 641], [1440, 900]]) await Promise.all(LANGS.map(async (lang) => {
      const { ctx, page, up } = await start({ lang, viewport: { width, height }, mutateEnv: hero(5, { ...AT22, weapons: {}, hearth: {}, asks: true, refunded: 0 }), shippedFonts: true });
      if (!up || !(await opened(page)) || !(await wait(page, (w) => document.querySelectorAll(w + '.itl-pop .itl-choice').length > 2, W, 20000))) fails.push('TI-17 CONTROL: the question did not open in ' + lang);
      else {
        await page.waitForTimeout(500);
        await shot(page, 'talents-iron-first-' + width + '-' + lang);
        const r = await page.evaluate((w) => {
          const box = (e) => e.getBoundingClientRect(), pop = document.querySelector(w + '.itl-pop'), host = box(pop.closest('.itl-over-foot')), win = box(document.querySelector(w + '.hs-win-body')), all = [...pop.querySelectorAll('.itl-choice, .itl-act > button')];
          return { n: all.length, behind: [...document.querySelectorAll(w + '.itl-map, ' + w + '.itl-side')].filter((e) => getComputedStyle(e).visibility !== 'hidden').length, out: all.filter((e) => { const b = box(e); return b.left < host.left - 1 || b.right > host.right + 1 || b.top < host.top - 1 || b.bottom > Math.min(host.bottom, win.bottom) + 1 || e.scrollWidth > e.clientWidth + 1; }).map((e) => e.textContent.slice(0, 30)) };
        }, W);
        if (r.behind) fails.push('TI-17 at ' + width + 'x' + height + ' in ' + lang + ': the board shows cut in two behind the choice');
        if (r.n !== 5 || r.out.length) fails.push('TI-17 at ' + width + 'x' + height + ' in ' + lang + ' (' + r.n + ' read) these are cut or out of sight: ' + r.out.join(' · '));
      }
      await ctx.close();
    }));
    /* two pages at a time: four starve a four-core runner */
    const looks = SCREENS.map((x) => [...x, 'en']).concat(LANGS.slice(1).map((lang) => ['1366-town', 1366, 768, true, lang]));
    /* a new hero's map opens on its foot, the Trees' names whole (reviewed 2026-12-31, 1366x768 with a step's card in the window: cut at both ends) */
    if (runs('TI-18')) {
      const { ctx, page, up } = await start({ viewport: { width: 1366, height: 700 }, mutateEnv: hero(6, talentsAt(6, 'sword', [autoBuild('sword', 6)])), shippedFonts: true });
      if (!up || !(await opened(page))) fails.push('TI-18 CONTROL: Talents did not open at Level 6');
      else {
        /* the first choice over a Tree, as she had it picked: its middle left the names 14 px under the foot */
        await page.evaluate((w) => { const l = [...document.querySelectorAll(w + '.itl-map .itl-n[data-sel]:not(.is-road)')].filter((e) => e.getBoundingClientRect().height > 40); l.sort((x, y) => y.getBoundingClientRect().top - x.getBoundingClientRect().top)[0].click(); }, W);
        await page.waitForTimeout(400);
        const r = await page.evaluate((w) => { const v = document.querySelector(w + '.itl-view'); return { rolls: v.scrollHeight - v.clientHeight, left: v.scrollHeight - v.clientHeight - v.scrollTop, tall: v.clientHeight }; }, W);
        if (r.rolls < 5) fails.push('TI-18 CONTROL: the map does not roll at Level 6: ' + JSON.stringify(r));
        if (r.left > 2) fails.push('TI-18 a new hero\'s map opens with its Trees\' names cut: ' + JSON.stringify(r));
      }
      await ctx.close();
    }
    if (runs('TI-18')) await Promise.all(LANGS.map(async (lang) => {
      const { ctx, page, up } = await start({ lang, viewport: { width: 1366, height: 641 }, mutateEnv: hero(14, talentsAt(14, 'sword', [autoBuild('sword', 14)])), shippedFonts: true });
      if (!up || !(await opened(page))) fails.push('TI-18 CONTROL: Talents did not open in ' + lang);
      else {
        await press(page, act('tl-view', '[data-view="hearth"]'));
        await page.waitForTimeout(300);
        const r = await page.evaluate((w) => {
          const v = document.querySelector(w + '.itl-view'), a = v.getBoundingClientRect(), box = (e) => { const b = e.getBoundingClientRect(); return [Math.round(b.top - a.top), Math.round(b.bottom - a.top)]; };
          return { rolls: v.scrollHeight > v.clientHeight + 4, tall: v.clientHeight, two: [...v.querySelectorAll('.itl-label.is-favored')].map(box), last: Math.max(...[...v.querySelectorAll('.itl-n[data-sel^="e|"]')].map((e) => box(e)[1])) };
        }, W);
        await shot(page, 'talents-iron-hearth-top-' + lang);
        if (!r.rolls) fails.push('TI-18 CONTROL: the map does not roll here in ' + lang);
        if (r.two.length !== 2 || r.two[0][0] < 0 || r.last > r.tall) fails.push('TI-18 The Hearth opens past Armor Expertise in ' + lang + ': ' + JSON.stringify(r));
        else if (r.two[0][1] > r.two[1][0]) fails.push('TI-18 Favored Enemy lies on Armor Expertise in ' + lang + ': ' + JSON.stringify(r.two));
      }
      await ctx.close();
    }));
    if (runs('TI-1')) for (const pair of [looks.slice(0, 2), looks.slice(2, 4), looks.slice(4)]) await Promise.all(pair.map(async ([size, width, height, town, lang]) => {
      const { ctx, page, errors, up } = await start({ lang, viewport: { width, height }, mutateEnv: hero(64, AT64, { town }), shippedFonts: true }), where = size + (lang === 'en' ? '' : ' in ' + lang);
      if (!up || !(await opened(page))) fails.push('TI-1 the window did not open at ' + where + ' ' + errors.slice(0, 2).join(' | '));
      else for (const view of ['', 'hearth']) {
        if (view) await press(page, act('tl-view', '[data-view="hearth"]'));
        /* read once every picture is in: a busy runner took longer than the 400 ms this waited alone */
        await wait(page, (w) => { const l = [...document.querySelectorAll(w + '.itl-over .itl-n')]; return l.length > 8 && l.every((b) => { const i = b.querySelector('img'); return !!i && i.complete && i.naturalWidth > 0; }); }, W, 8000);
        await page.waitForTimeout(400);
        const r = await page.evaluate(LOOK, W), here = where + (view ? ', the Hearth' : '');
        await shot(page, 'talents-iron-' + size + (lang === 'en' ? '' : '-' + lang) + (view ? '-hearth' : ''));
        if (!r) { fails.push('TI-1 the window or its stylesheet is missing at ' + here); continue; }
        if (!r.kept) fails.push('TI-1 the foot is cut at ' + here);
        if (!town && r.overBar) fails.push('TI-1 the window lies over the action bar at ' + here);
        if (r.over.length || r.wide > 1) fails.push('TI-1 things lie on each other (' + r.wide + ' px too wide) at ' + here + ': ' + r.over.slice(0, 4).join(' · '));
        if (!view) { const names = await page.evaluate(NAMES, W); if (names.n < 25 || names.out.length) fails.push('TI-1 names too long for the map at ' + here + ' (' + names.n + ' read): ' + names.out.join(' · ')); }
        if (r.cut.length) fails.push('TI-1 words are cut at ' + here + ': ' + r.cut.slice(0, 6).join(' · '));
        if (town && r.scrolls > 1) fails.push('TI-1 the map scrolls ' + r.scrolls + ' px at ' + here);
        if (r.body < 120) fails.push('TI-1 the picked Talent has ' + r.body + ' px at ' + here);
        if (r.blank || r.marks < 9 || !r.pixels) fails.push('TI-1 the map is not drawn at ' + here + ': ' + JSON.stringify([r.blank, r.marks, r.pixels]));
        if (/undefined|NaN|null|Infinity|roads\./.test(r.says)) fails.push('TI-1 the window says ' + r.says.slice(0, 300));
      }
      if (errors.length) fails.push('TI-1 console errors at ' + where + ': ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
    }));
    if (runs('TI-15')) for (const lang of LANGS) {
      const { ctx, page, errors, up } = await start({ lang, viewport: { width: 955, height: 936 }, mutateEnv: hero(22, AT22, { town: true }), shippedFonts: true });
      if (!up || !(await opened(page))) fails.push('TI-15 CONTROL: the window did not open in ' + lang);
      else for (const end of ['first', 'last']) {
        await page.evaluate(([w, e]) => { const l = [...document.querySelectorAll(w + '.itl-over .itl-n:not(.is-road)')].sort((a, b) => parseFloat(getComputedStyle(a).left) - parseFloat(getComputedStyle(b).left)); l[e === 'first' ? 0 : l.length - 1].click(); }, [W, end]);
        await page.waitForTimeout(500);
        const r = await page.evaluate((w) => {
          const q = (s) => document.querySelector(w + s), side = q('.itl-side').getBoundingClientRect(), view = q('.itl-view').getBoundingClientRect(), on = q('.itl-map [aria-pressed="true"]').getBoundingClientRect();
          const cut = [...document.querySelectorAll(w + '.itl-side :is(button, h3, p, b)')].filter((e) => e.getClientRects().length).filter((e) => { const b = e.getBoundingClientRect(); return b.left < side.left - 1 || b.right > side.right + 1 || e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline'; });
          return { side: Math.round(side.width), cut: cut.map((e) => e.textContent.trim().slice(0, 30)), seen: on.left >= view.left - 1 && on.right <= view.right + 1 };
        }, W);
        await shot(page, 'talents-iron-half-' + end + '-' + lang);
        if (r.cut.length || !r.seen) fails.push('TI-15 the ' + end + ' Talent at 955x936 in ' + lang + ' reads ' + JSON.stringify(r));
      }
      if (errors.length) fails.push('TI-15 console errors: ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
    }
    if (runs('TI-16')) await Promise.all(LANGS.map(async (lang) => {
      const { ctx, page, up } = await start({ lang, viewport: { width: 1366, height: 641 }, mutateEnv: hero(28, talentsAt(28, 'club', [autoBuild('club', 26)]), { town: false, weapon: 'steel_warhammer' }), shippedFonts: true });
      if (!up || !(await opened(page))) fails.push('TI-16 CONTROL: the window did not open in ' + lang);
      else {
        const r = await page.evaluate(async (w) => {
          const n = document.querySelectorAll(w + '.itl-over .itl-n').length, out = [];
          for (let i = 0; i < n; i++) {
            document.querySelectorAll(w + '.itl-over .itl-n')[i].click(); await new Promise((ok) => setTimeout(ok, 60));
            const head = document.querySelector(w + '.itl-side .itl-head'), body = document.querySelector(w + '.itl-body').getBoundingClientRect();
            for (const e of head.querySelectorAll('h3, .itl-kind > *')) { const q = document.createRange(); q.selectNodeContents(e); const b = q.getBoundingClientRect(); if (b.right > body.left + document.querySelector(w + '.itl-body').clientWidth + 1) out.push(e.textContent.trim()); }
          }
          return { n, out };
        }, W);
        await shot(page, 'talents-iron-laptop-hammer-' + lang);
        if (r.n < 9 || r.out.length) fails.push('TI-16 at 1366x641 in a hunt in ' + lang + ' (' + r.n + ' read) these run out of the panel: ' + [...new Set(r.out)].slice(0, 4).join(' · '));
      }
      await ctx.close();
    }));
    if (runs('TI-2')) {
      const { ctx, page, up } = await start({ mutateEnv: hero(22, AT22) });
      if (!up || !(await opened(page))) fails.push('TI-2 CONTROL: the window did not open');
      else {
        const left = await said(page, '.itl-left > span'), tabs = await said(page, '.itl-tabs'), foot = await said(page, '.itl-foot');
        if (!new RegExp('Points.* ' + LEFT.road + '$', 'i').test(left)) fails.push('TI-2 the points left read ' + left + ', the server gives ' + LEFT.road);
        const both = await page.evaluate((w) => document.querySelector(w + '.itl-points').textContent, W);
        if (LEFT.hearth && !both.includes('The Hearth ' + LEFT.hearth)) fails.push('TI-2 the points waiting in The Hearth are not said beside the tree\'s: ' + both);
        if (!new RegExp('Spirit Blades ?' + spentRoad(MID) + ' .*Hearth ?' + spentHearth(MID), 'i').test(tabs)) fails.push('TI-2 the tabs say ' + tabs);
        if (!/Free Until Level 40/i.test(foot) || !/Auto-Allocate.*Off/i.test(foot)) fails.push('TI-2 the foot says ' + foot);
        if (await page.$(W + '.itl-pop')) fails.push('TI-2 a hero that has chosen is asked again: ' + await said(page, '.itl-pop'));
      }
      await ctx.close();
      /* only Hearth Points wait (every other Level): it opens on the Hearth, and the tab and the hero's face are lit (played 2026-12-25: "Tree Points Available 0") */
      const h = await start({ mutateEnv: hero(22, talentsAt(22, 'spirit_blades', [{ ...autoBuild('spirit_blades', 22), hearth: MID.hearth }])) });
      if (!h.up || !(await opened(h.page))) fails.push('TI-2 CONTROL: the window did not open for a hero with Hearth Points');
      else {
        const r = await h.page.evaluate((w) => ({ left: document.querySelector(w + '.itl-left').textContent, lit: [...document.querySelectorAll(w + '.itl-tabs .has-left')].map((e) => e.getAttribute('data-view') + e.getAttribute('aria-selected')).join() }), W);
        if (r.left !== 'Points Available ' + LEFT.hearth || r.lit !== 'hearthtrue') fails.push('TI-2 with only Hearth Points left it opens on ' + JSON.stringify(r));
      }
      await h.ctx.close();
      /* never asked: the question opens with the window, once an opening */
      const q = await start({ mutateEnv: hero(22, { ...AT22, weapons: {}, hearth: {}, asks: true, refunded: 21 }) });
      q.s.answer = { hr_talent_auto_set: says(q.s, (_, b) => ({ asks: false, auto: b.p_road !== null })) };
      if (!q.up || !(await opened(q.page))) fails.push('TI-2 CONTROL: the window did not open for a hero never asked');
      else {
        await q.page.waitForTimeout(400);
        const box = await said(q.page, '.itl-pop');
        await shot(q.page, 'talents-iron-refunded');
        if (!new RegExp('Refunded.*Talent Trees ' + pointsAt(22).road + ' Points The Hearth ' + pointsAt(22).hearth, 'i').test(box)) fails.push('TI-2 the points given back read ' + box.slice(0, 200));
        await q.page.keyboard.press('Escape');
        await q.page.waitForTimeout(400);
        if (await q.page.$(W + '.itl-pop')) fails.push('TI-2 the question comes back in the same opening');
        if (!(await q.page.$(W + '.itl'))) fails.push('TI-2 Escape shuts the window under the question');
        else {
          await press(q.page, pop('auto'));
          await press(q.page, act('tl-auto-off'), 900);
          const off = sent(q.s, 'hr_talent_auto_set').map((c) => [c.body.p_slot, c.body.p_road]);
          if (JSON.stringify(off) !== '[[0,null]]') fails.push('TI-2 Allocate Manually sent ' + JSON.stringify(off));
        }
      }
      await q.ctx.close();
    }
    if (runs('TI-9')) {
      const { ctx, page, up } = await start({ viewport: { width: 1920, height: 1080 }, mutateEnv: hero(22, AT22) });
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
      const { ctx, page, errors, s, up } = await start({ mutateEnv: hero(22, AT22) });
      let yes = false;
      s.answer = { hr_talent_learn: says(s, (tl, b) => (yes ? { weapons: { ...tl.weapons, [b.p_weapon]: b.p_build }, hearth: b.p_hearth } : { ok: false, error: 'no_points' })) };
      if (!up || !(await opened(page))) fails.push('TI-3 CONTROL: the window did not open');
      else {
        const left = async () => Number((/(\d+)$/.exec(await said(page, '.itl-left > span')) || [])[1]), asks = () => sent(s, 'hr_talent_learn').map((c) => c.body);
        await press(page, act('tl-take'), 700);
        const [one] = asks();
        if (asks().length !== 1 || one.p_slot !== 0 || one.p_weapon !== 'spirit_blades' || one.p_build.steps[FIRST] !== STEP + 1 || Object.keys(one.p_build.steps).length !== Object.keys(MID.steps).length || JSON.stringify(one.p_hearth) !== JSON.stringify(MID.hearth)) {
          fails.push('TI-3 Learn sent ' + JSON.stringify(asks()).slice(0, 300) + ', the Road stands at ' + STEP); }
        if (await left() !== LEFT.road) fails.push('TI-3 a refused Talent took a point: ' + await left());
        if (!/No Talent Points available/i.test(await said(page, '.itl-foot'))) fails.push('TI-3 a refused Talent says ' + await said(page, '.itl-foot'));
        yes = true;
        await press(page, act('tl-take'), 1200);
        if (asks().length !== 2 || await left() !== LEFT.road - 1) fails.push('TI-3 the answer did not change the window: ' + JSON.stringify([asks().length, await left()]));
      }
      if (errors.length) fails.push('TI-3 console errors: ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
      /* the eighth step holds the hero to that Road: the panel says so before anything is sent */
      const c = await start({ mutateEnv: hero(40, talentsAt(40, 'spirit_blades', [handBuild('spirit_blades', { [FIRST]: 7, [SECOND]: 2 })])) });
      if (!c.up || !(await opened(c.page))) fails.push('TI-3 CONTROL: the window did not open at the seventh step');
      else {
        await press(c.page, at('s|' + FIRST + '|7'));
        await press(c.page, act('tl-option'));
        await press(c.page, act('tl-take'), 600);
        const box = await said(c.page, '.itl-pop');
        await shot(c.page, 'talents-iron-commit');
        if (sent(c.s, 'hr_talent_learn').length || !box) fails.push('TI-3 the step past the seventh is sent before it asks: ' + JSON.stringify([sent(c.s, 'hr_talent_learn').length, box]));
        await press(c.page, act('tl-commit'), 700).catch(() => {});
        const went = sent(c.s, 'hr_talent_learn').map((x) => x.body.p_build.steps[FIRST]);
        if (JSON.stringify(went) !== '[8]') fails.push('TI-3 the answer to that question sent ' + JSON.stringify(went));
      }
      await c.ctx.close();
    }
    if (runs('TI-15')) {
      const view = act('tl-view', '[data-view="hearth"]'), asks = (s) => JSON.stringify(sent(s, 'hr_talent_expertise_set').map((c) => [c.body.p_slot, c.body.p_expertise]));
      const { ctx, page, s, up } = await start({ mutateEnv: hero(64, AT64), shippedFonts: true });
      s.answer = { hr_talent_expertise_set: says(s, (_, b) => ({ expertise: b.p_expertise })) };
      const on = () => page.$$eval(W + '.itl-over [data-sel^="e|"].is-learned', (l) => l.map((e) => e.dataset.sel).join());
      if (!up || !(await opened(page))) fails.push('TI-13 CONTROL: the window did not open');
      else {
        await press(page, view);
        if (await on() !== 'e|crit') fails.push('TI-15 a sword starts on ' + await on());
        await press(page, at('e|dodge'));
        if (asks(s) !== '[]' || !/8% chance to dodge/.test(await said(page, '.itl-side'))) fails.push('TI-15 a look sends ' + asks(s) + ' or says nothing: ' + await said(page, '.itl-side'));
        await press(page, act('tl-expert'), 900);
        if (asks(s) !== '[[0,"dodge"]]' || await on() !== 'e|dodge') fails.push('TI-15 Choose sent ' + asks(s) + ' and the map shows ' + await on());
        await shot(page, 'armor-expertise');
        await planner(page);
        if (await on() !== 'e|dodge') fails.push('TI-15 the planner forgets the bonus: ' + await on());
      }
      await ctx.close();
      const h = await start({ mutateEnv: hero(64, AT64, { town: false }) });
      if (!h.up || !(await opened(h.page))) fails.push('TI-15 CONTROL: the window did not open in a hunt');
      else {
        await press(h.page, view);
        await press(h.page, at('e|defense'));
        if (await h.page.$eval(W + act('tl-expert'), (e) => e.disabled).catch(() => 'missing') !== true || !/Requires Town/i.test(await said(h.page, '.itl-side'))) fails.push('TI-15 the bonus can be changed in a hunt: ' + await said(h.page, '.itl-side'));
      }
      await h.ctx.close();
    }
    if (runs('TI-4')) {
      const { ctx, page, s, up } = await start({ mutateEnv: hero(64, AT64) });
      s.answer = { hr_talent_auto_set: says(s, (_, b) => ({ auto: b.p_road !== null })), hr_talent_reset: says(s, () => ({ auto: false, weapons: {}, hearth: {} })) };
      if (!up || !(await opened(page))) fails.push('TI-4 CONTROL: the window did not open');
      else {
        const auto = () => JSON.stringify(sent(s, 'hr_talent_auto_set').map((c) => [c.body.p_slot, c.body.p_weapon, c.body.p_road]));
        await press(page, pop('auto'));
        if (auto() !== '[]' || !(await page.$(W + '.itl-pop'))) fails.push('TI-4 Auto-Allocate places the points before it asks: ' + auto());
        await press(page, act('tl-auto-on'), 900);
        if (auto() !== JSON.stringify([[0, 'spirit_blades', FIRST]])) fails.push('TI-4 Follow sent ' + auto());
        /* the choice is titled as one, with a Tree followed already too (reviewed 2026-12-31: "Auto-Allocate Points", with Turn Off) */
        await press(page, pop('auto'));
        const title = await said(page, '.itl-pop');
        if (!/^Choose a Talent Tree/i.test(title.trim()) || !/Allocate Manually/i.test(title)) fails.push('TI-4 the choice of a Talent Tree is not titled as one: ' + title);
        await page.$eval(W + pop('auto'), (b) => b.click());
        await page.waitForTimeout(300);
        await press(page, pop('reset'));
        const box = await said(page, '.itl-pop'), n = spentRoad(FULL) + spentHearth(FULL);
        if (sent(s, 'hr_talent_reset').length || !box.includes('Reset Cost ' + gold(PRICE)) || !box.includes(gold(GOLD - PRICE)) || !new RegExp('\\b' + n + '\\b').test(box)) fails.push('TI-4 the reset does not ask first, at the server\'s price: ' + box);
        await press(page, act('tl-reset'), 900);
        const reset = JSON.stringify(sent(s, 'hr_talent_reset').map((c) => [c.body.p_slot, c.body.p_price]));
        if (reset !== '[[0,' + PRICE + ']]') fails.push('TI-4 Confirm Reset sent ' + reset);
        const again = await said(page, '.itl-pop');
        if (!/Bonuses of a Completed Tree/i.test(again) || !(await page.$(W + act('tl-auto-on') + '[disabled]'))) fails.push('TI-4 a reset turned Auto-Allocate off and asked for no Talent Tree, or picked one: ' + again);
        await shot(page, 'after-reset');
        await press(page, act('tl-follow', '[data-road="' + SECOND + '"]'));
        await press(page, act('tl-auto-on'), 900);
        if (sent(s, 'hr_talent_auto_set').length !== 2) fails.push('TI-4 Follow after a reset sent ' + auto());
        s.env.talents = { ...s.env.talents, weapons: AT64.weapons, hearth: AT64.hearth };   // points to give back once more
        await press(page, pop('auto'));
        await press(page, act('tl-auto-off'), 900);
        await press(page, pop('reset'));
        await press(page, act('tl-reset'), 900);
        if (sent(s, 'hr_talent_reset').length !== 2 || await page.$(W + '.itl-pop')) fails.push('TI-4 a hero that spends its points by hand is asked for a Talent Tree after a reset: ' + await said(page, '.itl-pop'));
        if (!new RegExp(' ' + pointsAt(64).road + '$').test(await said(page, '.itl-left > span'))) fails.push('TI-4 the points did not come back: ' + await said(page, '.itl-left > span'));
      }
      await ctx.close();
      const h = await start({ mutateEnv: hero(64, AT64, { town: false }) });
      if (!h.up || !(await opened(h.page))) fails.push('TI-4 CONTROL: the window did not open in a hunt');
      else {
        await press(h.page, pop('reset'));
        const off = (q) => h.page.$eval(W + q, (e) => e.disabled).catch(() => 'missing');
        if (await off(act('tl-reset')) !== true || !/Requires Town/i.test(await said(h.page, '.itl-pop'))) fails.push('TI-4 a reset can be pressed in a hunt: ' + await said(h.page, '.itl-pop'));
        await h.page.keyboard.press('Escape');
        await h.page.waitForTimeout(300);
        await press(h.page, at('s|' + FIRST + '|3'));
        await press(h.page, act('tl-option', '[aria-pressed="false"]'));
        if (await off(act('tl-take')) !== true) fails.push('TI-4 a learned Talent can be switched in a hunt: ' + (await said(h.page, '.itl-side')).slice(0, 200));
      }
      await h.ctx.close();
    }
    if (runs('TI-13')) {
      const own = handBuild('javelin', { long_throw: 12, pinned_down: 7, rear_guard: 6 }, { crit: 10, health: 10, guard: 5 }), spot = 's|pinned_down|7';
      const { ctx, page, s, up } = await start({ mutateEnv: hero(51, talentsAt(51, 'javelin', [own]), { weapon: 'mithril_javelin' }) });
      if (!up || !(await opened(page))) fails.push('TI-13 CONTROL: the window did not open');
      else {
        const map = await said(page, '.itl-map');
        if (!/Tear Loose Ultimate Ability/i.test(map)) fails.push('TI-13 the map does not name the big move: ' + map.slice(0, 400));
        await press(page, at(spot));
        const side = await said(page, '.itl-side');
        if (!/Tear Loose/.test(side) || !/Requires a Reset/i.test(side) || /Level 100/i.test(side)) fails.push('TI-13 the big move\'s panel reads ' + side.slice(0, 400));
      }
      await ctx.close();
    }
    if (runs('TI-14')) await Promise.all(LANGS.map(async (lang) => {
      const own = handBuild('club', { landslide: 12, siege: 7 }, { crit: 10, health: 10, guard: 5 }), won = handBuild('club', { siege: 12, landslide: 7 }, { crit: 10, health: 10, guard: 5 }), word = { en: 'Ultimate Ability', 'pt-BR': 'Habilidade Suprema', 'pl-PL': 'Zdolność ostateczna' }[lang], name = { en: 'Topple', 'pt-BR': 'Derrubar', 'pl-PL': 'Powalenie' }[lang];
      const { ctx, page, s, up } = await start({ lang, mutateEnv: hero(51, talentsAt(51, 'club', [own]), { weapon: 'mithril_warhammer' }) });
      s.answer = { hr_talent_builds: () => ({ ok: true, builds: [] }) };
      if (!up || !(await opened(page))) fails.push('TI-14 CONTROL: the window did not open in ' + lang);
      else {
        const map = await said(page, '.itl-map');
        if (!map.includes(name + ' ' + word)) fails.push('TI-14 the map does not name the ability a Road teaches in ' + lang + ': ' + map.slice(0, 400));
        await press(page, at('s|siege|7'));
        await shot(page, 'talents-iron-taught-' + lang);
        const side = await said(page, '.itl-side');
        if (!(await page.$(W + '.itl-skill.is-big')) || !side.slice(0, 400).includes(name)) fails.push('TI-14 the panel of an ability a Road teaches in ' + lang + ' reads ' + side.slice(0, 500));
      }
      await ctx.close();
      if (lang !== 'en') return;
      const b = await start({ mutateEnv: hero(51, talentsAt(51, 'club', [won]), { weapon: 'mithril_warhammer' }) });
      if (!b.up || !(await opened(b.page))) fails.push('TI-14 CONTROL: the window did not open on a learned one');
      else {
        await press(b.page, at('s|siege|7'));
        await shot(b.page, 'talents-iron-taught-learned');
        if (!(await b.page.$(W + '.itl-n.is-big.is-learned[aria-label^="Topple"]'))) fails.push('TI-14 a learned ability lost its name on the map: ' + (await said(b.page, '.itl-map')).slice(0, 400));
        await press(b.page, pop('weapons'));
        await shot(b.page, 'talents-iron-taught-weapons');
        const list = await said(b.page, '.itl-pop');
        if (!['Topple', 'Hammerfall', 'Give It Back', 'All Together', 'Short Fuse'].every((n) => list.includes(n))) fails.push('TI-14 the list of weapon types reads ' + list.slice(0, 600));
      }
      await b.ctx.close();
    }));
    if (runs('TI-5')) {
      const kept = (o) => ({ name: null, weapon: 'spirit_blades', used: true, active: false, build: stored(MID), hearth: MID.hearth, ...o }), list = [kept({ id: 1, active: true }), kept({ id: 2, name: 'Long Night' })];
      const { ctx, page, s, up } = await start({ mutateEnv: hero(22, { ...AT22, active: 1, builds: 2 }) });
      let refuse = true;
      const answer = (change) => () => { change(); s.env.talents = { ...s.env.talents, builds: list.length }; return Object.assign(s.next(), { ok: true, builds: structuredClone(list) }); };
      s.answer = { hr_talent_builds: () => (refuse ? { ok: false, error: 'rate_limited' } : { ok: true, builds: structuredClone(list) }),
        hr_talent_build_save: (b) => answer(() => (b.p_id ? Object.assign(list.find((x) => x.id === b.p_id), { name: b.p_name }) : list.push(kept({ id: 3, used: !b.p_build, build: b.p_build || stored(MID), hearth: b.p_hearth || MID.hearth }))))(),
        hr_talent_build_use: (b) => answer(() => list.forEach((x) => { x.active = x.id === b.p_id; }))(), hr_talent_build_delete: (b) => answer(() => list.splice(list.findIndex((x) => x.id === b.p_id), 1))() };
      if (!up || !(await opened(page))) fails.push('TI-5 CONTROL: the window did not open');
      else {
        const verbs = () => s.calls.map((c) => c.name).filter((n) => /talent/.test(n) && n !== 'hr_talent_builds'), bodies = (n) => sent(s, n).map((c) => c.body);
        await planner(page);
        await press(page, at('s|' + FIRST + '|11'));
        await press(page, act('tl-take'));
        const foot = await said(page, '.itl-foot');
        await shot(page, 'talents-iron-planner');
        if (verbs().length || !/Required Level 30\b/i.test(foot)) fails.push('TI-5 planning asked the server, or a planned Vow reads ' + foot + ' ' + JSON.stringify(verbs()));
        await press(page, pop('saved')).catch(() => {});
        refuse = false;
        await press(page, act('tl-plan-save'), 900);
        const [one] = bodies('hr_talent_build_save');
        if (bodies('hr_talent_build_save').length !== 1 || one.p_id !== null || one.p_weapon !== 'spirit_blades' || !one.p_build || one.p_build.steps[FIRST] !== 12) fails.push('TI-5 Save Build sent ' + JSON.stringify(bodies('hr_talent_build_save')).slice(0, 300));
        const saved = await said(page, '.itl-pop');
        await shot(page, 'talents-iron-saved');
        if (!/Long Night/.test(saved) || (await page.$$(W + act('tl-build'))).length !== 3) fails.push('TI-5 the saved builds read ' + saved.slice(0, 300));
        await press(page, act('tl-build', '[data-build="3"]'));
        if (await page.$eval(W + act('tl-use'), (e) => e.disabled) !== true) fails.push('TI-5 a build past the hero\'s Level can be used: ' + await said(page, '.itl-pop'));
        await press(page, act('tl-build', '[data-build="2"]'));
        await press(page, act('tl-use'), 900);
        const use = bodies('hr_talent_build_use').map((b) => [b.p_slot, b.p_id, b.p_price]);
        if (JSON.stringify(use) !== '[[0,2,0]]') fails.push('TI-5 Use Build sent ' + JSON.stringify(use));
        await press(page, pop('saved'), 700);
        await press(page, act('tl-build', '[data-build="3"]'));
        await page.fill(W + '.itl-name input', 'Two Vows');
        await page.keyboard.press('Enter');
        await page.waitForTimeout(700);
        const named = bodies('hr_talent_build_save').at(-1);
        if (named.p_id !== 3 || named.p_name !== 'Two Vows' || named.p_build !== null || !/Two Vows/.test(await said(page, '.itl-pop'))) fails.push('TI-5 a new name sent ' + JSON.stringify(named));
        await press(page, act('tl-delete'), 900);
        const gone = bodies('hr_talent_build_delete').map((b) => b.p_id);
        if (JSON.stringify(gone) !== '[3]' || /Two Vows/.test(await said(page, '.itl-pop'))) fails.push('TI-5 Delete Build sent ' + JSON.stringify(gone));
        /* what is learned is saved as learned: sent with a build it would be a planned one, never used, and dear to come back to */
        await press(page, act('tl-save'), 900);
        const own = bodies('hr_talent_build_save').at(-1);
        if (own.p_id !== null || own.p_weapon !== 'spirit_blades' || own.p_build !== null || own.p_hearth !== null) fails.push('TI-5 Save Current Build sent ' + JSON.stringify(own).slice(0, 300));
      }
      await ctx.close();
      /* a build the hero has outgrown says its price and why, before the press; a finished one and a new one do not */
      const far = [kept({ id: 1, active: true }), kept({ id: 2, name: 'Old Oak', used: false, learned: true, unspent: 14 }), kept({ id: 3, name: 'Long Night', learned: true, unspent: 3 })];
      const p = await start({ mutateEnv: hero(56, talentsAt(56, 'spirit_blades', [MID], { active: 1, builds: 3, made: { spirit_blades: 3 }, reset: { available: true, price: 5000, free: null, paid_today: 0, level: 56 } })), answer: { hr_talent_builds: () => ({ ok: true, builds: structuredClone(far) }) } });
      if (!p.up || !(await opened(p.page))) fails.push('TI-5 CONTROL: the window did not open at Level 56');
      else {
        await press(p.page, pop('saved'), 900);
        const line = (n) => said(p.page, '.itl-pop [data-build="' + n + '"]'), old = await line(2), fine = await line(3);
        await press(p.page, act('tl-build', '[data-build="2"]'));
        const why = await said(p.page, '.itl-pop');
        await shot(p.page, 'talents-iron-outgrown');
        if (!/5,000/.test(old) || !/14 Points Unspent/i.test(old) || !/costs the same as a Talent Reset/.test(why)) fails.push('TI-5 an outgrown build reads ' + old + ' | ' + why.slice(0, 400));
        if (!/Free/.test(fine) || /Unspent/i.test(fine)) fails.push('TI-5 a finished build reads ' + fine);
        await press(p.page, act('tl-build', '[data-build="3"]'));
        if (/costs the same/.test(await said(p.page, '.itl-pop'))) fails.push('TI-5 a finished build says it costs a Reset');
      }
      await p.ctx.close();
      /* a list the server won't give says why, never that there is none */
      const r = await start({ mutateEnv: hero(22, { ...AT22, active: 1, builds: 2 }), answer: { hr_talent_builds: () => ({ ok: false, error: 'rate_limited' }) } });
      if (!r.up || !(await opened(r.page))) fails.push('TI-5 CONTROL: the window did not open for the refused list');
      else { await press(r.page, pop('saved'), 700); const w = await said(r.page, '.itl-pop'); if (/No Saved Builds|Loading/i.test(w) || !w) fails.push('TI-5 a list that can\'t be read says ' + w.slice(0, 200)); }
      await r.ctx.close();
    }
    if (runs('TI-6')) {
      const { ctx, page, up } = await start({ mutateEnv: hero(22, AT22) });
      if (!up || !(await opened(page))) fails.push('TI-6 CONTROL: the window did not open');
      else {
        const picked = () => page.$eval(W + '.itl-over .is-cur', (e) => e.getAttribute('data-sel')).catch(() => null), first = await picked();
        await page.focus(W + '.itl-over .is-cur');
        await page.keyboard.press('ArrowRight');
        await page.waitForTimeout(300);
        if (!first || await picked() === first) fails.push('TI-6 the arrows do not walk the map: ' + first);
        await press(page, pop('auto'));
        await page.keyboard.press('Escape');
        await page.waitForTimeout(300);
        if (await page.$(W + '.itl-pop') || !(await page.$(W + '.itl'))) fails.push('TI-6 Escape does not shut the panel alone');
      }
      await ctx.close();
    }
    if (runs('TI-7')) for (const [what, o, before] of [['the switch off', { tablet: true }, null], ['a phone', { viewport: { width: 922, height: 423 } }, iron()]]) {
      const asked = [];
      const { ctx, page, s, errors, up } = await start(Object.assign({ mutateEnv: hero(22, { ...AT22, asks: true }) }, o, { before: async (pg) => { if (before) await before(pg); pg.on('request', (r) => { if (/talents\/iron|iron-talents/.test(r.url())) asked.push(r.url().split('/').pop()); }); } }));
      s.answer = { hr_talent_learn: says(s, (tl, b) => ({ weapons: { ...tl.weapons, [b.p_weapon]: b.p_build }, hearth: b.p_hearth })), hr_talent_auto_set: says(s, () => ({ asks: false, auto: false })) };
      if (!up) fails.push('TI-7 CONTROL: the page did not open with ' + what);
      else {
        /* the way in: Character, its Talents tab */
        for (const q of ['.hs-launchers [data-hs-open="character"]', '[data-hs-win="character"] .hw-tab[data-tab="talents"]:not([hidden])']) {
          await wait(page, (x) => { const b = document.querySelector(x); return !!b && b.offsetParent !== null; }, q, 5000);
          await page.evaluate((x) => { const b = document.querySelector(x); if (b) b.click(); }, q);
        }
        const map = await wait(page, (w) => document.querySelectorAll(w + '.rw-road').length === 3, W, 6000);
        await page.waitForTimeout(400);
        await shot(page, 'talents-' + what.replace(/ /g, '-'));
        if (!(await page.$(W + act('tl-follow')))) fails.push('TI-7 with ' + what + ' a hero never asked is not asked in the window: ' + (await said(page, '.rw-side')).slice(0, 200));
        if (o.viewport) {   // the question takes a phone's whole sheet: its three trees whole, side by side, and Allocate Manually leads to the map (reviewed 2026-12-31)
          const three = await page.evaluate((w) => { const f = document.querySelector(w + '.rw').closest('.hs-win').getBoundingClientRect(); return [...document.querySelectorAll(w + '.rw-option')].map((e) => { const b = e.getBoundingClientRect(); return b.width > 150 && b.top >= f.top && b.right <= f.right + 1 && Math.abs(b.top - e.parentElement.querySelector('.rw-option').getBoundingClientRect().top) < 2; }); }, W);
          if (three.length !== 3 || three.includes(false)) fails.push('TI-7 with ' + what + ' the three trees do not stand side by side: ' + JSON.stringify(three));
          await press(page, act('tl-auto-off'), 900).catch(() => fails.push('TI-7 with ' + what + ' no press leads from the three trees to the map'));
        }
        const r = await page.evaluate((w) => { const root = document.querySelector(w + '.rw'), f = root && root.closest('.hs-win').getBoundingClientRect(); return { itl: document.querySelectorAll('.itl').length, skin: document.documentElement.getAttribute('data-ui'),
          wide: root ? root.scrollWidth - root.clientWidth : -1, out: root ? [...root.querySelectorAll('.rw-foot button')].filter((e) => { const b = e.getBoundingClientRect(); return b.bottom > f.bottom + 1 || b.right > f.right + 1 || b.height < 8; }).map((e) => e.textContent) : ['no window'] }; }, W);
        if (!map || r.itl || r.skin || asked.length) fails.push('TI-7 with ' + what + ' the window is not today\'s style: ' + JSON.stringify([map, r, asked]));
        if (r.wide > 1 || r.out.length) fails.push('TI-7 with ' + what + ' the window is cut: ' + JSON.stringify(r));
        const notice = await page.$eval('.hs-widget.is-alerts', (e) => getComputedStyle(e).visibility);
        if (notice !== (o.viewport ? 'hidden' : 'visible')) fails.push('TI-7 with ' + what + ' a notice over Talents is ' + notice);   // on a phone it lay on the Roads (the third party audit, 129)
        if (await said(page, '.rw-left') !== 'Talent Trees ' + LEFT.road + ' The Hearth ' + LEFT.hearth) fails.push('TI-7 with ' + what + ' the points left read ' + await said(page, '.rw-left'));
        await page.evaluate((q) => document.querySelector(q).click(), W + at('s|' + FIRST + '|' + STEP));
        await page.waitForTimeout(400);
        await shot(page, 'talents-' + what.replace(/ /g, '-') + '-talent');
        await press(page, act('tl-take'), 900).catch(() => {});
        const went = sent(s, 'hr_talent_learn').map((c) => c.body.p_build.steps[FIRST]);
        if (JSON.stringify(went) !== JSON.stringify([STEP + 1])) fails.push('TI-7 with ' + what + ' Learn sent ' + JSON.stringify(went) + ', the Road stands at ' + STEP);
      }
      if (errors.length) fails.push('TI-7 console errors with ' + what + ': ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
    }
    if (runs('TI-10')) {
      const build = (id) => ({ id, name: 'Long Night ' + id, weapon: 'spirit_blades', used: true, active: id === 1, build: stored(FULL), hearth: FULL.hearth });
      const PANEL = (w) => {
        const box = (e) => e.getBoundingClientRect(), root = document.querySelector(w + '.itl'), over = root.querySelector('.itl-over-foot'), a = box(root), b = box(over), last = [...over.querySelectorAll('button')].filter((e) => e.closest('.itl-act'));
        over.scrollTop = 0;
        return { tabs: over.dataset.pop === 'auto' && b.top < box(root.querySelector('.itl-tabs')).bottom - 1, foot: Math.round(b.bottom - box(root.querySelector('.itl-foot')).top), up: Math.round(a.top - box(over.querySelector('h3')).top), down: Math.round(b.bottom - a.bottom), hid: last.filter((e) => box(e).bottom > b.bottom + 1 || box(e).bottom > a.bottom + 1).map((e) => e.textContent), n: last.length, wide: over.scrollWidth - over.clientWidth };
      };
      await Promise.all([[1366, 768, {}], [1366, 641, {}], [1366, 768, { asks: true, refunded: 21, weapons: {}, hearth: {} }]].map(async ([width, height, more]) => {
        const { ctx, page, s, up } = await start({ viewport: { width, height }, mutateEnv: hero(64, { ...AT64, builds: 6, active: 1, ...more }, { town: false }), shippedFonts: true }), where = ' in a hunt at ' + width + 'x' + height;
        s.answer = { hr_talent_builds: () => ({ ok: true, builds: [1, 2, 3, 4, 5, 6].map(build) }) };
        if (!up || !(await opened(page))) fails.push('TI-10 CONTROL: the window did not open' + where);
        else for (const id of more.asks ? ['refunded'] : ['auto', 'saved']) {
          await page.waitForTimeout(400);
          if (id !== 'refunded') await press(page, pop(id), 900);
          if (id === 'saved') await press(page, act('tl-build', '[data-build="2"]'));
          await shot(page, 'talents-iron-hunt-' + height + '-' + id);
          const p = await page.evaluate(PANEL, W).catch((e) => ({ why: String(e).slice(0, 120) }));
          if (p.why || p.tabs || p.foot > 1 || p.up > 0 || p.down > 0 || p.hid.length || !p.n || p.wide > 1) fails.push('TI-10 the ' + id + ' panel is cut' + where + ': ' + JSON.stringify(p));
        }
        await ctx.close();
      }));
      /* the foot, with every Road's name and each price a reset has */
      await Promise.all(LANGS.map(async (lang) => {
        const { ctx, page, up } = await start({ lang, mutateEnv: hero(64, { ...AT64, auto: true, reset: { available: true, price: 0, free: 'first', paid_today: 0, level: 64 } }), shippedFonts: true });
        if (!up || !(await opened(page))) fails.push('TI-10 CONTROL: the window did not open in ' + lang);
        else {
          await page.waitForTimeout(400);
          await shot(page, 'talents-iron-foot-' + lang);
          const r = await page.evaluate(async (w) => {
            const S = await import('/src/data/roads.js'), { roadOf } = await import('/src/shell/windows/talents/reading.js'), { t } = await import('/src/render/player-text.js'), foot = document.querySelector(w + '.itl-foot'), name = foot.querySelector('.itl-auto > b'), price = foot.querySelector('.itl-price'), out = [];
            if (!name || !price) return ['no name or no price'];
            for (const road of S.ROADS) for (const words of [t('roads.first_free'), t('roads.daily_free'), t('roads.free_until', { level: 40 })]) {
              name.textContent = roadOf(road.id).n; price.textContent = words;
              const end = Math.max(...[...foot.children].map((e) => e.getBoundingClientRect().right)), by = Math.round(end - foot.getBoundingClientRect().right);
              if (by > 0) out.push(name.textContent + ', ' + words + ': ' + by + ' px');
            }
            return out;
          }, W);
          if (r.length) fails.push('TI-10 the foot is too wide in ' + lang + ' for ' + r.length + ' of its rows: ' + r.slice(0, 3).join(' · '));
        }
        await ctx.close();
      }));
      await Promise.all(LANGS.map(async (lang) => {
        const { ctx, page, up } = await start({ lang, viewport: { width: 667, height: 375 }, before: iron(lang), mutateEnv: hero(22, { ...AT22, asks: true }), shippedFonts: true });
        if (up) for (const q of ['.hs-launchers [data-hs-open="character"]', '[data-hs-win="character"] .hw-tab[data-tab="talents"]:not([hidden])']) {
          await wait(page, (x) => { const b = document.querySelector(x); return !!b && b.offsetParent !== null; }, q, 5000);
          await page.evaluate((x) => { const b = document.querySelector(x); if (b) b.click(); }, q);
        }
        await wait(page, (w) => !!document.querySelector(w + '.rw-acts > .hh-tool'), W, 6000);
        await page.waitForTimeout(400);
        await shot(page, 'talents-phone-asks-' + lang);
        const r = await page.evaluate((w) => { const box = (e) => e.getBoundingClientRect(), side = document.querySelector(w + '.rw-side'), l = [...document.querySelectorAll(w + '.rw-acts > .hh-tool')];
          return side && l.length > 1 ? l.filter((e) => box(e).left < box(side).left - 1 || box(e).right > box(side).right + 1 || box(e).height < 39.5 || e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1).map((e) => e.textContent + ' ' + Math.round(box(side).left - box(e).left) + ' px out, ' + Math.round(box(e).height) + ' high') : ['no question']; }, W);
        if (r.length) fails.push('TI-10 on a phone in ' + lang + ' the first question\'s presses: ' + r.join(' · '));
        await ctx.close();
      }));
    }
    if (runs('TI-11')) {
      const WATER = 'still_water', c1 = roadsOf('destruction').find((r) => r.id === WATER).c1[1].id, none = handBuild('destruction', {}), takes = (s) => sent(s, 'hr_talent_learn').map((c) => c.body), learns = (s) => { s.answer = { hr_talent_learn: says(s, (tl, b) => ({ weapons: { ...tl.weapons, [b.p_weapon]: b.p_build }, hearth: b.p_hearth })) }; };
      const wand = (steps, more = {}) => start({ mutateEnv: hero(40, talentsAt(40, 'destruction', [steps ? handBuild('destruction', steps) : none]), { weapon: 'practice_wand' }), ...more });
      const { ctx, page, errors, s, up } = await wand(null);
      learns(s);
      if (!up || !(await opened(page))) fails.push('TI-11 CONTROL: the window did not open');
      else {
        const side = () => said(page, '.itl-side'), road = at('r|' + WATER), was = (n, k) => { const all = takes(s); return all.length === n && all[n - 1].p_build.steps[WATER] === k; };
        /* the picked Road's own press spends the point, and stands there for the next */
        await press(page, road);
        await shot(page, 'talents-iron-road');
        if (!/Learn Rank/i.test(await side()) || !/Cost 1 Point Points Available 20/i.test(await side()) || takes(s).length) fails.push('TI-11 a picked Road does not offer its rank with its cost: ' + await side());
        let last = null;
        for (let k = 1; k <= 3; k++) {
          [last] = await page.evaluate(PLACES, W);
          await press(page, act('tl-take'), 900);
          if (!was(k, k) || !new RegExp('Points Invested ' + k + ' / 12').test(await side())) fails.push('TI-11 press ' + k + ' on the picked Road sent ' + takes(s).length + ' and reads ' + (await side()).slice(0, 160));
        }
        /* a fourth press at the same place chooses nothing: the two Talents stand there to be picked from */
        await shot(page, 'talents-iron-road-choice');
        const two = await page.evaluate(PLACES, W);
        if (two.length !== 2 || two.some((b) => b.off || under(last, b)) || (await page.$$(W + act('tl-option'))).length !== 2 || await page.$(W + act('tl-option', '[aria-pressed="true"]'))) fails.push('TI-11 a Talent is chosen for the player: ' + await side());
        if (await page.$(W + act('tl-add', '[data-sel="r|' + WATER + '"]'))) fails.push('TI-11 the board\'s + stands on a choice');
        await press(page, road, 600);
        if (!was(3, 3)) fails.push('TI-11 the board chose between two Talents');
        await press(page, act('tl-option', '[data-pick="' + c1 + '"]'));
        await shot(page, 'talents-iron-road-chosen');
        await press(page, act('tl-take', '[data-pick="' + c1 + '"]'), 900);
        if (!was(4, 4) || takes(s)[3].p_build.picks[WATER + '.c1'] !== c1) fails.push('TI-11 the picked Talent sent ' + JSON.stringify(takes(s)[3]));
        /* the board: one + one point; a double-click on another Road only picks it; a press on the picked one spends */
        const [first] = roadsOf('destruction'), n = () => takes(s).length, on = () => (n() ? takes(s)[n() - 1].p_build.steps[first.id] || 0 : 0);
        await page.dblclick(W + at('r|' + first.id));
        await page.waitForTimeout(900);
        if (n() !== 4) fails.push('TI-11 a double-click on a Road spent a point');
        await press(page, at('r|' + first.id), 900);
        if (n() !== 5 || on() !== 1) fails.push('TI-11 a press on the picked Road sent ' + JSON.stringify([n(), on()]));
        await press(page, act('tl-add', '[data-sel="r|' + first.id + '"]'), 900);
        await shot(page, 'talents-iron-board');
        if (n() !== 6 || on() !== 2) fails.push('TI-11 the + sent ' + JSON.stringify([n(), on()]));
        /* the Hearth's attributes the same */
        await press(page, act('tl-view', '[data-view="hearth"]'));
        await press(page, act('tl-add'), 900);
        await shot(page, 'talents-iron-hearth');
        if (n() !== 7 || Object.values(takes(s)[6].p_hearth).join() !== '1') fails.push('TI-11 the Hearth\'s + sent ' + JSON.stringify(takes(s)[6]));
      }
      if (errors.length) fails.push('TI-11 console errors: ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
      /* a Vow asks first, wherever it is pressed for */
      const c = await wand({ [WATER]: 11 });
      learns(c.s);
      if (!c.up || !(await opened(c.page))) fails.push('TI-11 CONTROL: the window did not open before a Vow');
      else {
        await press(c.page, at('r|' + WATER));
        await shot(c.page, 'talents-iron-road-vow');
        await press(c.page, act('tl-take'), 600);
        await shot(c.page, 'talents-iron-vow-asks');
        const box = await said(c.page, '.itl-pop');
        if (takes(c.s).length || !/Drawback/i.test(box) || !/Cost to Change/i.test(box)) fails.push('TI-11 a Vow is taken before it asks: ' + JSON.stringify([takes(c.s).length, box]));
        await press(c.page, act('tl-commit'), 900).catch(() => {});
        if (takes(c.s).map((b) => b.p_build.steps[WATER]).join() !== '12') fails.push('TI-11 the Vow sent ' + JSON.stringify(takes(c.s)));
      }
      await c.ctx.close();
      /* the planner takes a step back from the picked Road, and asks the server nothing */
      const p = await wand(null);
      if (!p.up || !(await opened(p.page))) fails.push('TI-11 CONTROL: the window did not open for a plan');
      else {
        const add = act('tl-add', '[data-sel="r|' + WATER + '"]');
        await planner(p.page);
        await press(p.page, add);
        await press(p.page, add);
        await shot(p.page, 'talents-iron-plan-road');
        await press(p.page, act('tl-drop'));
        if (takes(p.s).length || !/Points Invested 1 \/ 12/.test(await said(p.page, '.itl-side'))) fails.push('TI-11 a plan of two ranks less one reads ' + await said(p.page, '.itl-side'));
        await press(p.page, act('tl-unplan'));
        await press(p.page, pop('weapons'));
        await shot(p.page, 'talents-iron-weapons');
      }
      await p.ctx.close();
      /* a phone's picked Road spends the same way */
      const m = await wand(null, { viewport: { width: 922, height: 423 } });
      learns(m.s);
      if (!m.up) fails.push('TI-11 CONTROL: the page did not open on a phone');
      else {
        const tap = async (q) => { await m.page.evaluate((x) => { const b = document.querySelector(x); if (b) b.click(); }, W + q); await m.page.waitForTimeout(900); };
        for (const q of ['.hs-launchers [data-hs-open="character"]', '[data-hs-win="character"] .hw-tab[data-tab="talents"]:not([hidden])']) {
          await wait(m.page, (x) => { const b = document.querySelector(x); return !!b && b.offsetParent !== null; }, q, 5000);
          await m.page.evaluate((x) => { const b = document.querySelector(x); if (b) b.click(); }, q);
        }
        await wait(m.page, (w) => document.querySelectorAll(w + '.rw-road').length === 3, W, 6000);
        await tap(at('r|' + WATER));
        await shot(m.page, 'talents-phone-road');
        for (let k = 0; k < 4; k++) await tap(act('tl-take'));
        if ((await m.page.evaluate(PLACES, W)).length) fails.push('TI-11 a phone has a press before a Talent is picked: ' + await said(m.page, '.rw-side'));
        await shot(m.page, 'talents-phone-road-choice');
        const seen = await m.page.evaluate((w) => { const f = document.querySelector(w + '.rw-body').getBoundingClientRect(); return [...document.querySelectorAll(w + '.rw-option')].filter((e) => { const b = e.getBoundingClientRect(); return b.top >= f.top && b.top + 40 <= f.bottom; }).length; }, W);
        if (seen !== 2) fails.push('TI-11 a phone shows ' + seen + ' of the two Talents to choose from');
        if (takes(m.s).map((b) => b.p_build.steps[WATER]).join() !== '1,2,3') fails.push('TI-11 four presses on a phone\'s picked Road sent ' + JSON.stringify(takes(m.s).map((b) => b.p_build.steps)));
        await tap(act('tl-option', ':last-of-type'));
        await shot(m.page, 'talents-phone-road-chosen');
        const one = await m.page.evaluate(PLACES, W);
        if (one.length !== 1 || one[0].off || one[0].cut) fails.push('TI-11 a phone\'s picked Talent has the press ' + JSON.stringify(one));
        await tap(act('tl-take'));
        if (takes(m.s).length !== 4 || takes(m.s)[3].p_build.picks[WATER + '.c1'] !== c1) fails.push('TI-11 a phone\'s picked Talent sent ' + JSON.stringify(takes(m.s)[3]));
      }
      await m.ctx.close();
    }
    if (runs('TI-12')) for (const lang of LANGS) {
      /* report 86 as it was sent: Level 21 in a hunt, two points to spend, the Road at its second choice */
      const { ctx, page, s, up } = await start({ lang, viewport: { width: 1920, height: 880 }, mutateEnv: hero(21, talentsAt(21, 'shield', [handBuild('shield', { gatehouse: 7, shieldwall: 1 })]), { town: false }), shippedFonts: true });
      if (!up || !(await opened(page))) fails.push('TI-12 CONTROL: the window did not open in ' + lang);
      else for (const sel of ['s|gatehouse|7', 'r|gatehouse']) {
        await press(page, at(sel));
        await shot(page, 'talents-iron-choice-' + sel[0] + '-' + lang);
        const two = await page.evaluate(PLACES, W);
        if (two.map((b) => b.pick).join() !== 'thick_oak,raised_shield' || two.some((b) => b.off || b.cut)) fails.push('TI-12 two points and a choice of two in ' + lang + ', and the presses are ' + JSON.stringify(two));
        if (sel[0] === 'r' && lang === 'en') {
          await press(page, act('tl-take', '[data-pick="raised_shield"]'));
          await press(page, act('tl-commit'), 700).catch(() => {});
          const went = sent(s, 'hr_talent_learn').map((c) => [c.body.p_build.steps.gatehouse, c.body.p_build.picks['gatehouse.c2']]);
          if (JSON.stringify(went) !== '[[8,"raised_shield"]]') fails.push('TI-12 Learn Talent on Raised Shield sent ' + JSON.stringify(went));
        }
      }
      await ctx.close();
      /* and on the Axes, whose Let It Fly comes free with the step: a choice of two as well, never a third to pay for */
      const axes = await start({ lang, viewport: { width: 1920, height: 880 }, mutateEnv: hero(21, talentsAt(21, 'dual_axe', [handBuild('dual_axe', { thresher: 7, bloodletting: 1 })]), { town: false, weapon: 'dual_axe' }), shippedFonts: true });
      if (!axes.up || !(await opened(axes.page))) fails.push('TI-12 CONTROL: the Axes\' window did not open in ' + lang);
      else for (const sel of ['s|thresher|7', 'r|thresher']) {
        await press(axes.page, at(sel));
        await shot(axes.page, 'talents-iron-choice-axes-' + sel[0] + '-' + lang);
        const both = await axes.page.evaluate(PLACES, W);
        if (both.map((b) => b.pick).join() !== 'in_the_thick,clean_stroke' || both.some((b) => b.off || b.cut)) fails.push('TI-12 two points on the Axes in ' + lang + ', and the presses are ' + JSON.stringify(both));
      }
      await axes.ctx.close();
    }
    if (runs('TI-8')) {
      const { ctx, page, errors, up } = await start({ mutateEnv: hero(6, talentsAt(6, null), { weapon: null }) });
      if (!up || !(await opened(page))) fails.push('TI-8 with no weapon in hand the map does not open');
      else { const w = await said(page); if (/undefined|NaN|null/.test(w)) fails.push('TI-8 with no weapon in hand it says ' + w.slice(0, 200)); }
      if (errors.length) fails.push('TI-8 console errors: ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
      const c = await start({ mutateEnv: hero(5, talentsAt(5, 'club'), { weapon: 'practice_club' }) });
      if (!c.up || !(await opened(c.page)) || !(await c.page.$(W + act('tl-take') + ':not([disabled])'))) fails.push('TI-8 a new hero with points opens on a Talent it cannot learn: ' + (await said(c.page, '.itl-side')).slice(0, 200));
      await c.ctx.close();
    }
  });
}

/* TI-10: [level, today's paid resets, the quote's price, why it is free] */
async function pure(base = ROOT) {
  const imp = (f) => import(pathToFileURL(join(base, f)).href), fails = [];
  const { viewOf } = await imp('src/shell/windows/talents/reading.js'), { footOf, popOf } = await imp('src/shell/windows/talents/pops.js'), { TALENT_RESET } = await imp('src/data/talent-reset.js');
  /* TI-12: every Road's panel and every step's, at every number of steps, with too few points and with enough, at Levels under and over each gate */
  const { panelOf, settle, stepSel, roadSel } = await imp('src/shell/windows/talents/panel.js'), { ROADS, STEPS } = await imp('src/data/roads.js');
  /* TI-19: before the sheets land, or with one lost, every Talent Tree and weapon has a picture that exists (Reckoning's was a broken one, 2026-12-29) */
  const { iconOf } = await imp('src/shell/windows/talents/iron-art.js');
  for (const part of ROADS.flatMap((r) => [['road', r.id], ['weapon', r.weapon]])) { const at = iconOf({}, part); if (!at || !existsSync(join(ROOT, at))) fails.push('TI-19 no picture before the art lands: ' + part.join(' ') + ' ' + JSON.stringify(at)); }
  for (const r of ROADS) for (let n = 0; n < STEPS.length; n++) for (const L of [2 * n || 1, 2 * n + 2, 29, 40]) {
    const b = handBuild(r.weapon, n ? { [r.id]: n } : {});
    if (spentRoad(b) > pointsAt(L).road) continue;
    const sec = talentsAt(L, r.weapon, [b]), v = viewOf({ slot: 0, status: 'ready', read: (k) => (k === 'talents' ? sec : undefined) }, { view: r.weapon, weapon: r.weapon });
    for (const sel of [roadSel(r.id), ...STEPS.map((_, k) => stepSel(r.id, k))]) {
      const parts = panelOf(v, { sel, pick: null }), gray = parts.filter((p) => p.p === 'act' && p.label && p.off), what = 'TI-12 ' + r.id + ' at ' + n + ' steps, Level ' + L + ', ' + sel;
      if (gray.some((p) => !p.why || p.why === 'Choose One')) fails.push(what + ': ' + gray[0].label + ' is gray and says "' + gray[0].why + '"');
      const next = sel === roadSel(r.id) || sel === stepSel(r.id, n), two = parts.filter((p) => p.p === 'option' && p.learn && !p.learn.off);
      if (next && ['c1', 'c2'].includes(STEPS[n]) && pointsAt(L).road > n && two.length !== r[STEPS[n]].length) fails.push(what + ': ' + two.length + ' of the ' + r[STEPS[n]].length + ' Talents can be learned');
    }
  }
  /* TI-13 */
  const { bigIn, skillOf } = await imp('src/shell/windows/talents/reading.js'), names = ROADS.map((r) => bigIn(r)), none = ROADS.filter((r) => !skillOf(r.id)).map((r) => r.id);
  /* every Road has an Ultimate of its own, free with its eighth step (Tyler, 2026-12-28) */
  if (none.length || new Set(names.filter(Boolean)).size !== ROADS.length - none.length) fails.push('TI-13 the Roads with no Ultimate read ' + none + ', the names ' + names.join());
  if (none.length) return fails;   // the Talent Tree cards below read each tree's Ultimate, and would only throw
  const told = ROADS.filter((r) => skillOf(r.id) && ROADS.some((x) => x[STEPS[7]].some((o) => o.n === bigIn(r)))).map((r) => r.id);
  if (told.length) fails.push('TI-13 an Ultimate stands as a Talent to pick on ' + told);
  /* TI-20 */
  const { endOf } = await imp('src/shell/windows/talents/reading.js'), asked = (weapon, sc) => popOf(viewOf({ slot: 0, status: 'ready', read: (k) => (k === 'talents' ? { ...talentsAt(6, weapon), asks: true } : undefined) }, { view: weapon, weapon }), { pop: 'auto', ...sc }, Date.now());
  for (const w of new Set(ROADS.map((r) => r.weapon))) {
    if (!FIRST_ROAD[w]) continue;
    let box;
    try { box = asked(w, {}); } catch (e) { fails.push('TI-20 ' + w + ': the first choice of a Talent Tree does not open: ' + e.message); continue; }
    const cards = box.parts.flatMap((p) => p.rows || []), go = box.acts.find((b) => b.act === 'tl-auto-on');
    if (cards.length !== 3 || cards.some((c) => c.on) || !go.off) fails.push('TI-20 ' + w + ': the first choice of a Talent Tree is made for the hero: ' + JSON.stringify([cards.map((c) => c.on), go]));
    if (new Set(cards.map((c) => JSON.stringify(c.nums))).size !== 3) fails.push('TI-20 ' + w + ': two Talent Trees read the same');
    for (const c of cards) {
      const up = c.nums.filter((x) => x[2] === 'gain'), what = 'TI-20 ' + c.name + ': ';
      if (!up.length || up.length > 2) fails.push(what + up.length + ' gains');
      if (c.nums.some(([k, v]) => !k || !/^[+\u2212][\d.,]+%$/.test(v))) fails.push(what + JSON.stringify(c.nums));
      if (!c.ult.name || !c.ult.text || !/^[A-Z].*\.$/.test(c.ult.text)) fails.push(what + 'its Ultimate Ability says ' + JSON.stringify(c.ult));
    }
    const picked = asked(w, { follow: cards[1].attrs['data-road'] });
    if (picked.acts.find((b) => b.act === 'tl-auto-on').off || picked.title !== box.title) fails.push('TI-20 ' + w + ': a picked Talent Tree can\'t be followed, or the panel changes its name: ' + picked.title);
  }
  const gate = endOf(ROADS.find((r) => r.id === 'gatehouse')).map(([, v, tone]) => v + ' ' + tone).join();
  if (gate !== '\u221219% gain,+10% gain,\u22125% loss') fails.push('TI-20 Gatehouse completed reads ' + gate);
  const last = TALENT_RESET.perDay - 1, at = [];
  for (const L of [40, 41, 57, 64, 100, 150]) for (const n of [0, 1, 2, 3, last]) at.push([L, n, resetPrice(L, n), null, n + 1]);
  at.push([64, 0, 0, 'first', 0], [64, 2, 0, 'premium', 2]);
  for (const [level, paid, price, free, then] of at) {
    const sec = talentsAt(level, 'spirit_blades', [autoBuild('spirit_blades', level)], { reset: { available: true, price, free, paid_today: paid, per_day: TALENT_RESET.perDay, level } });
    const v = viewOf({ slot: 0, status: 'ready', read: (k) => (k === 'talents' ? sec : undefined) }, { view: 'spirit_blades', weapon: 'spirit_blades', sel: null, pick: null, side: 'talent', plan: null, pop: null });
    const next = resetPrice(level, then), want = next === null ? undefined : gold(next);
    const card = (footOf(v, {}).priceCard.rows.find(([k]) => k === 'Next Reset') || [])[1], panel = (popOf(v, { pop: 'reset' }, Date.now()).parts.find((p) => p.label === 'Next Reset') || {}).value;
    if (card !== want || panel !== want) fails.push('TI-10 at Level ' + level + ' with ' + paid + ' paid today' + (free ? ' and a free one (' + free + ')' : '') + ' the next reset reads ' + card + ' and ' + panel + ', the server charges ' + want);
  }
  /* TI-12 */
  const { ROAD_SAYS } = await imp('src/data/road-says.js'), { TRAITS } = await imp('src/data/traits.js'), { OPEN_GROUNDS } = await imp('src/data/hunt-grounds.js');
  const bare = ROADS.map((r) => r.id).filter((id) => !ROAD_SAYS[id]);
  if (bare.length) fails.push('TI-12 no row for ' + bare.join());
  for (const [id, { traits }] of Object.entries(ROAD_SAYS)) {
    const ts = traits.map((x) => TRAITS[x]);
    if (ts.length !== 3 || ts.some((x) => !x || !OPEN_GROUNDS[x.source])) fails.push('TI-12 ' + id + ' names a Trait no hero can find: ' + traits.join());
    else for (const f of ['slot', 'key']) if (new Set(ts.map((x) => x[f])).size < 3) fails.push('TI-12 ' + id + ' names two Traits of one ' + f + ', and only one of them counts: ' + traits.join());
  }
  return fails;
}
const planted = (over) => tickerMutant(over, pure);

const DIR = 'src/shell/windows/talents/';
const MUTANTS = [
  ['TI-2 the other page\'s points are not said', 'src/shell/windows/talents/iron-map.js', "text(box.querySelector('small'), elsewhere(v));", ''],
  ['TI-19 a tree waits on the sheet with no picture', 'src/shell/windows/talents/iron-art.js', "(EMBLEMS.includes(id) && emblem(doc, id)) || abilityIcon(STAND_IN[id] || id)", "(EMBLEMS.includes(id) ? emblem(doc, id) : abilityIcon(id))"],
  ['TI-18 The Hearth opens at its first rank', 'src/shell/windows/talents/iron.js', 'view.scrollTop = opens ? 0 : place', 'view.scrollTop = place'],
  ['TI-18 the Level is a sentence that wraps', 'src/shell/windows/talents/iron-map.js', "t('roads.level', { level: ROAD_RULES.favoredLevel })", "t('roads.unlocks_at', { level: ROAD_RULES.favoredLevel }) + ' ' + t('roads.unlocks_at', { level: ROAD_RULES.favoredLevel })"],
  ['TI-20 the first Talent Tree is picked for the hero', DIR + 'pops.js', 'b.follow || mainRoad(b); };', "b.follow || mainRoad(b) || roadsOf(v.tl.hand)[0].id; };"],
  ['TI-20 a Talent Tree\'s cost is left out', DIR + 'reading.js', 'gains.concat(all.filter((x) => !good(x)))', 'gains'],
  ['TI-17 the Talent Trees stand one under the other', 'src/shell/windows/talents/pops.js', "across: true, rows: list })", "rows: list })"],
  ['TI-15 the side gets what the map leaves', 'src/styles/iron-talents.css', 'minmax(0, 700px) minmax(240px, 1fr)', '700px minmax(0, 1fr)'],
  ['TI-15 the map stays where it was', 'src/shell/windows/talents/iron.js', 'if (sc.shown !== at && slim && (place || top)) view.scrollLeft', 'if (false) view.scrollLeft'],
  ['TI-0 a Talent has no mark of its own', DIR + 'iron-art.js', "thresher: ['harrow', 'area', 'area+echo',", "thresher: ['harrow', 'area', 'area+ecko',"],
  ['TI-0 a line of a Vow has no words', DIR + 'panel.js', "t('roads.vow'), ...stepState", "t('roads.vows'), ...stepState"],
  ['TI-1 the foot is pushed out', 'src/styles/iron-talents.css', '.itl-main { ', '.itl-main { min-height: 800px !important; '],
  ['TI-1 the map is never drawn', DIR + 'iron-map.js', '  stonePaint(run);\n  hearthPaint(run);\n  start(run);', '  hearthPaint(run);'],
  ['TI-2 the points are counted here', DIR + 'iron.js', "' <b>' + whole(v.left[left]) + '</b></span>'", "' <b>' + whole(v.left[left] + 1) + '</b></span>'"],
  ['TI-2 it opens on a weapon with no points', DIR + 'iron.js', "if (v && !v.left.road && v.left.hearth && !sc.sel) sc.view = 'hearth';", ''],
  ['TI-2 the points given back are not said', DIR + 'pops.js', 'back = v.tl.refunded > 0 && v.tl.asks', 'back = false'],
  ['TI-2 Escape shuts the window under the question', DIR + 'iron.js', "if (asked) over.querySelector", "if (false) over.querySelector"],
  ['TI-10 the next price forgets the reset being bought', DIR + 'pops.js', 'q.paid + (q.price ? 1 : 0)', 'q.paid'],
  ['TI-10 the day\'s paid resets are dropped', 'src/session/talent-sections.js', 'paid: count(q.paid_today, 0)', 'paid: 0'],
  ['TI-12 a Road names two Traits that don\'t add', 'src/data/road-says.js', "['worrier', 'rat_catcher', 'lingering_wounds']", "['worrier', 'rat_catcher', 'seam_sense']"],
  ['TI-3 Learn sends the Talent twice', DIR + 'presses.js', "if (!asks) { learn(ctx, sc, v, p, repaint, o);", "if (!asks) { learn(ctx, {}, v, p, repaint, o); learn(ctx, sc, v, p, repaint, o);"],
  ['TI-3 the eighth step is sent before it asks', DIR + 'presses.js', "commits(v, p.id, p.k) ? 'commit' : null", 'null'],
  ['TI-15 the bonus can be changed in a hunt', DIR + 'panel.js', "act: 'tl-expert', off: on || !!wait || v.busy", "act: 'tl-expert', off: on || v.busy"],
  ['TI-15 the map moves the bonus before the answer', DIR + 'presses.js', "run(() => setExpertise(who, cs, id), () => '');", "v.tl.expertise = 'crit'; v.tl.on.clear();"],
  ['TI-4 Auto-Allocate places the points before it asks', DIR + 'presses.js', "sc.pop = id && id !== was ? id : null;", "sc.pop = id && id !== was ? id : null; if (id === 'auto') setTalentAuto(who, cs, v.tl.hand, followed(v, sc));"],
  ['TI-4 the reset sends a price of its own', DIR + 'presses.js', 'resetTalents(who, cs, q.price)', 'resetTalents(who, cs, 0)'],
  ['TI-4 the choice is titled Auto-Allocate Points', DIR + 'pops.js', "t(back ? 'roads.refunded' : 'roads.choose_tree')", "t(back ? 'roads.refunded' : 'roads.auto')"],
  ['TI-18 a new hero\'s map opens on its picked Talent', DIR + 'iron.js', 'mid - 40 > PLACE.h - tall ? PLACE.h : ', ''],
  ['TI-4 a reset turned Auto-Allocate off', DIR + 'presses.js', "if (was) Object.assign(sc, { pop: 'auto', follow: null });", ''],
  ['TI-4 a reset can be pressed in a hunt', DIR + 'pops.js', "off: short || v.hunting || v.busy })], parts: [", "off: short || v.busy })], parts: ["],
  ['TI-5 the planner learns as it plans', DIR + 'presses.js', 'onward(sc, p); repaint(); return; }', 'onward(sc, p); repaint(); }'],
  ['TI-5 the learned build is saved as a planned one', DIR + 'presses.js', 'saveBuild(who, cs, { weapon: v.weapon })', 'saveBuild(who, cs, { weapon: v.weapon, build: v.own })'],
  ['TI-5 a build past the hero\'s Level can be used', DIR + 'pops.js', "needs > v.now ? 'level' : ", ''],
  ['TI-5 an outgrown build does not say why it costs', DIR + 'pops.js', 'if (at && !at.active && behind(at, s))', 'if (false)'],
  ['TI-5 a list that can\'t be read says nothing', DIR + 'pops.js', "sc.buildsWhy || t('roads.saved_loading')", "t('roads.saved_loading')"],
  ['TI-6 the arrows do nothing', DIR + 'iron.js', 'const to = toward(sc, v, ...ARROWS[ev.key]);', 'const to = null;'],
  ['TI-6 Escape closes the window under the panel', DIR + 'iron.js', 'if (!sc.pop && (!sc.plan || sc.plan.made)) return false;', 'return false;'],
  ['TI-7 the new window is drawn for everyone', 'src/shell/windows/talents.js', '(uiIron(doc) ? ironDoor : mapDoor)', 'ironDoor'],
  ['TI-7 a hero never asked is not asked', DIR + 'index.js', '  askOnce(v, sc);\n', ''],
  ['TI-10 a panel over the foot runs off the top', 'src/styles/iron-talents.css', 'max-height: calc(100% - 44px); overflow: hidden auto; }', '}'],
  ['TI-10 a panel\'s presses scroll away', 'src/styles/iron-talents.css', '.itl-over-foot .itl-act { position: sticky; bottom: 0;', '.itl-over-foot .itl-act {'],
  ['TI-10 the foot is too wide for its presses', 'src/styles/iron-talents.css', '.itl-foot { flex: none; display: flex; align-items: center; gap: 9px;', '.itl-foot { flex: none; display: flex; align-items: center; gap: 90px;'],
  ['TI-7 a notice lies over a phone\'s Talents', 'src/styles/roads.css', '.hs-widget.is-alerts { visibility: hidden; }', '.hs-widget.is-alerts { }'],
  ['TI-10 the Road picker lies over the weapon tabs', 'src/styles/iron-talents.css', '.itl-over-foot:has(> .is-wide) { right: auto; left: 0; top: 44px;', '.itl-over-foot:has(> .is-wide) { right: auto; left: 0; top: 4px;'],
  ['TI-10 the Road picker lies over the foot', 'src/styles/iron-talents.css', 'left: 0; max-height: calc(100% - 84px); }', 'left: 0; }'],
  ['TI-10 a phone\'s presses hang outside the page', 'src/styles/roads.css', '.rw.is-trees .rw-acts > .hw-primary { flex: 0 1 240px; }', '.rw.is-trees .rw-acts > .hw-primary { flex: 0 0 480px; }'],
  ['TI-11 the first Talent is chosen for the player', DIR + 'panel.js', '? sc.pick : held;', '? sc.pick : held || r[c][0].id;'],
  ['TI-11 a learned rank moves the pick off its Road', DIR + 'presses.js', "if (pickOf(sc.sel).kind === 'r') sc.pick = null;", 'if (false) sc.pick = null;'],
  ['TI-11 a double-click spends a point', DIR + 'presses.js', 'now - sc.pickedAt > DOUBLE_MS', 'now - sc.pickedAt > -1'],
  ['TI-11 a Vow is taken with no question', DIR + 'presses.js', "p.k === VOW ? 'vow' :", 'p.k === VOW ? null :'],
  ['TI-11 a phone shows one Talent of two', 'src/styles/roads.css', '.rw-body.is-choice { grid-template-columns: repeat(2, minmax(0, 1fr)); }', '.rw-body.is-choice { }'],
  ['TI-12 a Talent that can be learned has a gray press', DIR + 'panel.js', "off: v.busy } : null;", "off: v.busy || !picked } : null;"],
  ['TI-11 a phone shows the press before the choice', DIR + 'index.js', "p.choice === 'open' ? ''", "p.choice === 'none' ? ''"],
  ['TI-12 the press on a Talent learns another', DIR + 'presses.js', "sc.pick = el.getAttribute('data-pick') || sc.pick;", "sc.pick = sc.pick || 'thick_oak';"],
  ['TI-13 a tree has no Ultimate', 'src/data/abilities.js', "tree: 'landslide'", "tree: 'siege'"],
  ['TI-13 the way to it reads as a Level', DIR + 'reading.js', 'block.level === ROAD_RULES.secondRoadLevel && heldBack(v, id)', 'false'],
  ['TI-14 the map names the Talents and not the ability', DIR + 'iron-map.js', "kind === 'c2' ? skillOf(r.id) : null", 'null'],
  ['TI-14 an ability a Road teaches has no name', DIR + 'reading.js', "a ? abilityName(a.id) : ''", "''"],
  ['TI-16 what a Talent needs runs out of the panel', 'src/styles/iron-talents.css', '.itl-kind > b { flex: 0 1 auto;', '.itl-kind > b { flex: none; white-space: nowrap;'],
  ['TI-8 a new hero opens on a locked Talent', DIR + 'panel.js', 'stepSel(id, stepsOn(v.b, id)) : roadSel(first)', 'stepSel(id, VOW) : roadSel(first)'],
];

const G = { guard: 'tests/talents-iron.mjs', green: 'every Talent has its picture and its words in three languages; the window stands whole at both sizes; its numbers are the server\'s; each press asks once; the switch off and a phone keep today\'s window style',
  pure, checks: (o, s, opts) => checks(o, s, ONLY ? { ...opts, rules: ONLY } : opts), mutants: MUTANTS, companion: { 'TI-16 what a Talent needs runs out of the panel': ['src/styles/iron-talents.css', 'display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0 8px;', 'display: flex; justify-content: space-between; gap: 8px;'] }, judges: { 'TI-13 a tree has no Ultimate': planted, 'TI-20': planted, 'TI-19': planted, 'TI-10 the next price': planted, 'TI-10 the day\'s paid': planted, 'TI-12 a Road names two Traits that don\'t add': planted } };
const ONLY = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1].split(',') : null;
(process.argv.includes('--mutate') ? mutate(G) : plain(G)).then((code) => process.exit(code));
