#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/iron-top.mjs — THE TOP BAR AND THE SEE-THROUGH HUNT ANALYZER UNDER THE NEW INTERFACE (?ui=iron; the owner's approved early game
// prototype, 2026-12-22): src/shell/widgets/iron-top.js, src/styles/iron-top.css, src/shell/widgets/iron-analyzer.js.
//
//   node tests/iron-top.mjs                 every rule, in the real page on a stub server
//   node tests/iron-top.mjs --mutate        every planted defect must turn its rule RED
//   ... --shots DIR                         the screens, for the visual gate
//
//   IT-1  in town: each hero a portrait, its whole name, Level and Stamina; a recruit an open seat that opens Recruit Heroes; Heroes opens the Heroes window;
//         the three pieces stand on the screen, clear of each other
//   IT-2  the World fills the screen behind the bar, and its windows and panels keep clear of the bar in town
//   IT-3  in a hunt the strip is gone and Tasks, Heroes and the gold stand beside the Analyzer, over neither it nor the hunt's plate; the plate
//         names no hunting task; the loot and combat feed ends before the action bar, with the Party's details open too (hunting review H18, H30)
//   IT-4  the Analyzer has no frame and is see-through, its five tabs fit, and it is folded beside an open Tasks list on a short window only
//   IT-5  the switch off: the strip, the World and the launcher as they were, and the new stylesheet never asked for
//   IT-6  a window made a phone's under the page gets today's strip back whole, and a desktop's again the new one
//   IT-7  Leave Hunt pressed once asks with a "?" and keeps its words (who leaves) and its width under the pointer; confirmed, it says the wait itself, with no line beside it
//   IT-8  a tip in town waits while the Supplies window or another stands in its place, and points at nothing; a bar slot that comes under a pointer nobody moved
//         opens no tooltip until it moves (hunting review H50); IT-3: the feed waits under a window over its corner (H51)
//   IT-11 a hunt's tip stands whole and clear of the fight at 1366, under the Party, else under the Analyzer, else it waits with its ring, and a notice moves it, never
//         the other way; its More starts under its goal; Show Loot and its longest setting stand on one line (hunting review H68, H69)
//   IT-9  Chat held up off the menu while the page still loads goes back to where the player put it (hunting review H28)
//   IT-10 the Tasks list in town: a hunting task is in view under the suggested actions on a short screen, and a tall one shows four of them
//   IT-14 the notices stand clear of Item Details beside the Inventory, or wait until it closes (hunting review H87)
//   IT-15 in a hunt: a drag over the HUD selects none of its words and Chat's still select; the Analyzer moved away and brought back to its corner has it
//         to itself again, Tasks, Heroes and the gold beside it; a dock icon's name lies on no other icon (hunting review H109, H110, H101)
//   IT-16 in town: R opens the Shop on Services and R again shuts it; T opens Storage with the Inventory and T again shuts both (hunting review H102);
//         the key of a window still locked calls it by its title (H99)
//   IT-17 six heroes in the row at 1366, two of them a friend's: the player's own names and Stamina whole, the friend's by name and Level, none over the next (H127)
//   IT-18 in a hunt at 1366 with Chat open a notice lies on nothing: not on the medallion, the hero's name, Chat, the Analyzer or the Party (H142)
//   IT-19 a friend's hero slain while the party hunts on: its card says "Slain" whole, beside a twenty letter name too, the killer on the hover (H144)
//   IT-20 a tip that needs the loot list's room, a tall Party and Chat open settle at once at 1366, the list whole on the screen (H148)
//   IT-21 a tall Party over Chat's place at 1911x936: Chat stands at the right, over the dock and the zoom, on nothing, and comes home once it is short; at 1366 solid on the Analyzer's foot (H153)
//   IT-25 in a hunt the Party's cards open with DPS, HPS and Stamina (owner 2026-12-23), four of them, a friend's too, whole over the action bar with a tip under them and the loot list full; on a page
//         under 800 px high they are the short ones, which leave the tips and Chat their room; a pick of either holds; Remove stands behind Party Settings
//   IT-22 a party on a laptop page 641 px high is drawn one step out, + and − step from there at once, 768 px keeps x2, and a tip that waits unseen moves no World (H169)
//   IT-30 a party whose tanks each have a line under their bars stands whole at 1366x641 and 1280x593, its cards closer together, and as it was with the room
//         for it (awkward moments B21: the fourth card was off the panel)
//   IT-26 Party Settings in the head of the cards, whole and short alike, in a hunt: its panel stands beside the cards, clear of the hunt's plate and on the screen, the choices
//         first, Leave Party and Disband Party under a line of their own; Escape, a press outside and the press itself shut it (owner 2026-12-23)
//   IT-13 a boss is fought in the target's own frame, where the target stood: his face, "Boss · Level", his Health in numbers, his state under it, every boss's
//         name whole; killed, the same frame says Defeated, the win and the drop. Switch off, today's bar (hunting review H77)
//   IT-12 back in town while the party hunts on, the plate names its hunt, never a "Last Hunt", and Rejoin Party stands beside Report and goes (hunting review H70); a window opened over it takes it along
//   IT-23 a 1280x720 page (1920 x 1080 at Windows' 150%): in town and in a hunt the action bar meets neither the menu, the loot list, the Party nor the
//         Analyzer, and a locked slot holds its padlock and its Level, or the weapon it needs, whole (hunting review H159); from 1279 to 955 the menu
//         stands as one row over the bar with its three words, nothing of the HUD lies on another, and a board makes the menu wait (town review T158, T159)
//   IT-29 a hunt under 1280 px with its whole plate: a notice lies on nothing, the menu's row over the bar included, the four cards stand whole from
//         720 px of page height up, and a long hunting ground name stands clear of the gold, on a laptop too (town review T166, T167, T169)
//   IT-22 Start Hunt with the ground's pictures still on their way: the town keeps its own screen and Hunts stays as the press left it, then the World, the
//         strip and the hunt's panels turn in one frame; a ground that never loads hides the panels for 8 s at most (hunting review H105)
//   IT-27 the action bar's last slot reads Ammo or Whetstone by the hero's weapon, with its picture, so does its window, and a Wand hero has none (owner 2026-12-23)
//   IT-28 a boss's Bleed is said in words: "Bleed: 2 Stacks" under his frame, the drop and its count beside his name in the World, and a pointer on either says what it
//         does; it goes with the Bleed and with him (owner 2026-12-23, of the World's red "x2": "is hard to see. also idk what it means")
//   IT-34 the count on a portrait is 16 px high as DRAWN, with one digit and two, on one hero to six and on half a screen, clear of the name; and no
//         portrait in the row is a canvas, which a browser draws as a graphics layer of its own (Tyler 2026-12-24: the count ran down the whole tab)
//   IT-24 a browser on half the screen (955x936) and a small one (1024x768), in Polish: the heroes' row whole, the place and Heroes as pictures with their words on the
//         hover, back at 1366; in Hunts, Heroes, the Shop and the Farm no word cut or on another, and every bed of a field inside it (town review T134)
//   IT-31 in town the viewed hero's Work Time stands right under Stamina: two bars of one length, the time left of the day's town jobs as the server counts it, what
//         it is and when it resets on its hover, whole at 1366x768 in three languages; gone in a hunt and on a server without a work day (owner 2026-12-24)
//   IT-37 the plus on the Work Time row (Tyler 2026-12-27: "why is there no easy buy button for work time?") reads the hero again before it names a price, then one Buy
//         sends one hr_time_buy at the price on the button; the panel is whole on the screen, says why when the day is too short, and goes on Escape
//   IT-32 Shift and a number shows that hero of the row, by where the key sits, the open window staying open; a number alone, and one typed in a field, do not; each hero's
//         hover names its key (four-hero review 2026-12-24)
//   IT-33 in a hunt every hero of yours with no seat in it stands under Your Heroes, below the party's cards and over the action bar: what it does, a job's time left;
//         a press shows that hero, and in town the list is gone (the hero strip is back). A full party of friends leaves each one line, every seat whole
//   IT-35 a live event a day ahead stands over the players online and never puts the count away, in town and in a hunt, from 955 to 3440 px (owner 2026-12-24:
//         "Lost player numbers?" under the Christmas Event's line)
//   IT-39 the first tap on Leave Hunt moves nothing on a tablet, in three languages
//   IT-38 a party invite is shown over a window that leaves no room, its Join pressable; any other notice waits
//   IT-36 the Ammo window offers better ammo than the hero wears, each in one press (Tyler 2026-12-24: "i want to switch what i want to use to something better, but
//         there is no option here"): Storage's bolts come out and go on, the Shop's go on the bar in the old pick's place, and one nobody has opens its job or the Market
// Exit: 0 green · 1 a rule failed · 2 harness error.
// site-ui: today (its pages that name no look read the switch off; every page of the new look picks it by itself)
// ci-step: in-page-3 | The top bar and the see-through Analyzer under the new interface
// ci-run: node tests/iron-top.mjs
// ci-run: node tools/mutant-gate.mjs node tests/iron-top.mjs --mutate
// mutant-anchors: src/shell/widgets/iron-elsewhere.js src/shell/hero-keys.js src/shell/widgets/party-panel.js src/world/scene-turn.js src/app/world-pane.js src/shell/windows/hunts.js src/shell/windows/inventory/item-place.js src/shell/widgets/boss-bar.js src/shell/widgets/iron-boss.js src/shell/widgets/iron-top.js src/shell/widgets/hunt-topbar.js src/shell/shell-hud.js src/shell/widgets/iron-tasks.js src/app/character-strip.js src/shell/launcher.js src/styles/iron-top.css src/styles/iron.css src/styles/iron-hud.css src/styles/iron-chat.css src/shell/hud-room.js src/shell/window-fit.js src/shell/widgets/iron-layers.js src/shell/launcher-coach.js src/shell/widget-move.js src/shell/shell.js src/shell/windows/storage.js src/shell/key-locked.js src/world/core/camera.js src/world/world-boot.js src/world/town-zoom.js src/styles/hunts-iron.css src/styles/heroes.css src/shell/windows/shop-iron/shelves.js src/shell/windows/town-iron/field.js tests/_narrow.mjs src/shell/widgets/iron-bar.js src/shell/widgets/iron-supplies.js src/shell/widgets/iron-equip.js src/shell/widgets/iron-party.js src/shell/widgets/iron-bleed.js src/shell/widgets/iron-fallen.js src/styles/iron-shop.css src/data/hud-widgets.js
// ════════════════════════════════════════════════════════════════════════
import { clone, wait, sent, openWin, pageRun, plain, mutate, pushEnvelope } from './_alpha-windows.mjs';
import { ITEMS } from '../src/data/items.js';
import { MONSTERS, shownLevelOf } from '../src/data/monsters.js';
import { WIDGETS_TEXT as EN } from '../src/data/text/widgets.js';
import { IRONHUD_TEXT as HUD_EN } from '../src/data/text/ironhud.js';
import { WIDGETS as PT } from '../src/data/text/pt-BR/widgets.js';
import { WIDGETS as PL } from '../src/data/text/pl-PL/widgets.js';
import { shortDoing } from '../src/shell/widgets/iron-top.js';
import { LONG_ARM } from '../src/shell/widgets/iron-slots.js';
import { NARROW, WORDS_AT } from './_narrow.mjs';
import { waitWin } from './_client-harness.mjs';

const VIEW = { viewport: { width: 1366, height: 768 } };
const iron = (pg) => pg.addInitScript(() => localStorage.setItem('hr-ui-skin', 'iron'));
const inTown = (e) => { e.stamina = { ms: 20880000, max_ms: 43200000, at: new Date().toISOString(), hunting: false }; for (const k of ['hunt', 'hunt_analyzer', 'hunt_track', 'hunt_events', 'party']) delete e[k]; e.state = Object.assign({}, e.state, { active_kind: 'idle', active_id: null }); };
const TALLY = { held: [], paid_today: 0, per_day: 3, held_max: 3, order: [], recent: [], day_ends_at: '2030-01-01T00:00:00Z' };
const RECRUITS = { ready: true, at: 5, level: 5, first: 0, slots: [1, 2, 3], sets: ['tank', 'healer', 'ranger'] };
const GO = '.hs-launchers > .it-go';
const LONGEST = Object.values(ITEMS).map((i) => String(i.name || i.n || '')).sort((a, b) => b.length - a.length).slice(0, 12);

/** The boxes on screen of `map` {name: selector}; null for one not drawn. */
const boxes = (page, map) => page.evaluate((m) => Object.fromEntries(Object.entries(m).map(([k, s]) => {
  const e = document.querySelector(s), r = e && e.getBoundingClientRect();
  return [k, r && r.width && r.height ? { l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom) } : null];
})), map);
/* the Party as tall as it gets: its cards open, and the room a slain hero's card with its Rejoin Party takes under them; or its short cards */
const PARTY_OPEN = (v) => { const el = document.querySelector('[data-hs-widget="party"]'), b = el.querySelector('[data-hs-act="expand"]'); if ((b.getAttribute('aria-pressed') === 'true') !== v) b.click(); el.querySelector('.hp-members').style.paddingBottom = v ? '130px' : ''; };
const over = (a, b) => !!a && !!b && a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;
const inside = (a, w) => !!a && a.l >= 0 && a.r <= w && a.t >= 0;
/* GEOMETRY SETTLED: every selector in `sels` is drawn, and its box is the same on two frames, each box READ AFTER the frame's
   layout passes run (requestAnimationFrame then a task), so the one-pass-a-frame HUD layout (src/shell/settled-observer.js) has
   reached its fixed point. A measure taken right after reads the final layout, never a frame caught mid-reflow — the loaded-runner
   flake on IT-10's CONTROL, where the Inventory and Chat reflow was unfinished (v0.3.63). Built on `wait`, so it returns true/false
   and never throws; on a timeout the caller just measures whatever stands, exactly as a fixed sleep would have. */
const settled = (page, sels, ms = 8000) => wait(page, (list) => new Promise((done) => {
  const rects = () => list.map((s) => { const e = document.querySelector(s); if (!e || (!e.offsetWidth && !e.offsetHeight)) return null;
    const r = e.getBoundingClientRect(); return r.left + ',' + r.top + ',' + r.right + ',' + r.bottom; });
  const read = (cb) => requestAnimationFrame(() => setTimeout(() => cb(rects()), 0));
  read((a) => read((b) => done(a.every((x, i) => x !== null && x === b[i]))));
}), Array.isArray(sels) ? sels : [sels], ms);

async function townRule({ fails, open, shot, runs }) {
  const o = await open({ ...VIEW, before: iron, oneHero: true, mutateEnv: (e) => { inTown(e); e.recruits = RECRUITS; e.name = 'Bartholomew Ashgrove'; } });
  if (!o.up || !(await wait(o.page, (go) => !!document.querySelector('.it-heroes .it-face') && !!document.querySelector(go), GO, 6000))) { fails.push('IT-1 no top bar in town'); await o.ctx.close(); return; }
  await o.page.waitForTimeout(700);
  await shot(o.page, 'top-town');
  if (runs('IT-1')) {
    /* Polish writes training with a colon ("Trening: Walka wręcz"): the short word leaves it out */
    const words = ['Trening: Walka wręcz', 'Treinando Corpo a Corpo', 'Hunting in the Millrace Sewer'].map((w) => shortDoing({ kind: 'hunting', text: w })).join();
    if (words !== 'Trening,Treinando,Hunting') fails.push('IT-1 a hero is doing ' + words);
    const hero = await o.page.$eval('.it-heroes .char-tab.is-shown', (e) => ({ level: e.querySelector('.it-face > b').textContent, stam: e.querySelector('.it-stam').offsetWidth ? e.querySelector('.it-stam > b').textContent : '',
      name: e.querySelector('.char-tab-name').textContent, face: e.querySelector('.it-face > img').naturalWidth === 40 }));
    if (!/^\d+$/.test(hero.level) || !/\d+[hm]/.test(hero.stam) || !hero.name || !hero.face) fails.push('IT-1 the hero reads ' + JSON.stringify(hero));
    const cut = await o.page.$eval('.it-heroes .char-tab.is-shown .char-tab-name', (e) => e.textContent.trim() + ' ' + e.clientWidth + ' of ' + e.scrollWidth + (e.scrollWidth > e.clientWidth ? ' cut' : ''));
    if (!/^Bartholomew Ashgrove /.test(cut) || / cut$/.test(cut)) fails.push('IT-1 the hero\'s name is cut: ' + cut);
    /* an own hero this page has not open: Play and its Level, whole, the rest on its hover ("Level 12, hunti…" at 1366) */
    const shut = await o.page.evaluate(async () => {
      const { dressStrip } = await import('/src/shell/widgets/iron-top.js'), host = document.querySelector('.char-strip'), li = document.createElement('li');
      li.className = 'char-tab-row is-unopened'; li.dataset.level = '12'; li.style.width = '142px';
      li.innerHTML = '<button type="button" class="char-unopened" title="Play Dinah"><span class="char-tab-main"><span class="char-tab-name">Dinah</span><span class="char-unopened-line"><b class="char-unopened-play">Play</b><small class="char-tab-doing">Level 12, hunting in The Sewer</small></span></span></button>';
      host.querySelector('.char-tabs').append(li); dressStrip(host, [], 3); li.style.width = '142px';
      const said = [...li.querySelectorAll('.char-unopened-line > *')].filter((e) => e.offsetWidth), out = said.map((e) => e.textContent + (e.scrollWidth > e.clientWidth + 1 ? ' cut' : '')).join(' ') + ' | ' + li.querySelector('.char-tab-main').title.replace('\n', ' / ');
      li.remove(); return out;
    });
    if (shut !== 'Play Level 12 | Play Dinah / Level 12, hunting in The Sewer') fails.push('IT-1 a hero not open here reads ' + shut);
    /* a hunt hides the strip while it is painted; on the first frame back in town the name is whole */
    const back = await o.page.evaluate(async () => { const e = document.querySelector('.char-strip'), n = e.querySelector('.char-tab.is-shown .char-tab-name'); e.style.display = 'none'; e.querySelector('.char-tab-row').style.width = '';
      await new Promise((r) => setTimeout(r, 2500)); e.style.display = ''; await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); return n.clientWidth + ' of ' + n.scrollWidth + (n.scrollWidth > n.clientWidth ? ' cut' : ''); });
    if (/ cut$/.test(back)) fails.push('IT-1 back from a hunt the name is cut: ' + back);
    /* standing in town, its Stamina counts on by itself (hunting review 2026-12-23 H141: three minutes behind the plate over the action bar) */
    await o.page.$eval('.it-heroes .char-tab.is-shown .it-stam > b', (e) => { e.textContent = 'old'; });
    if (!(await wait(o.page, () => document.querySelector('.it-heroes .char-tab.is-shown .it-stam > b').textContent !== 'old', null, 8000))) fails.push('IT-1 the Stamina in the top bar stands still while nothing else changes');
    /* the Places menu open at 1366x768: the town's tip leaves, it lay over Shop, the menu's first entry (played 2026-12-24); shut, the tip is back */
    const tip = (press) => o.page.evaluate(async (go) => { let row = document.querySelector('.hs-launchers'); if (!row.querySelector(':scope > .hs-pointer')) row.insertAdjacentHTML('beforeend', '<p class="hs-pointer" data-try><b>Next Steps</b></p>');
      if (go) { document.querySelector('.hi-dock-g [data-hs-group]').click(); await new Promise((r) => setTimeout(r, 300)); row = document.querySelector('.hs-launchers'); if (!row.querySelector(':scope > .hs-pointer')) row.insertAdjacentHTML('beforeend', '<p class="hs-pointer" data-try><b>Next Steps</b></p>'); }
      row.classList.remove('is-coach-waiting'); row.closest('.hs-widget')?.classList.remove('is-coach-waiting');
      const said = !!document.querySelector('.hi-dock-g .is-menu') + ' ' + getComputedStyle(row.querySelector(':scope > .hs-pointer')).visibility; row.querySelectorAll('[data-try]').forEach((e) => e.remove()); return said; }, press);
    const tips = [await tip(false), await tip(true), await tip(true)].join(', ');
    if (tips !== 'false visible, true hidden, false visible') fails.push('IT-1 the town\'s tip with the Places menu shut, open, shut: ' + tips);
    const b = await boxes(o.page, { heroes: '.it-heroes', place: '.char-place', right: '.hs-launchers' });
    for (const k of Object.keys(b)) if (!inside(b[k], 1366)) fails.push('IT-1 ' + k + ' is off the screen: ' + JSON.stringify(b[k]));
    if (over(b.heroes, b.place) || over(b.place, b.right)) fails.push('IT-1 two pieces overlap: ' + JSON.stringify(b));
    /* four heroes ask for 622 px: at 1366 the row gives it them, the place beside it */
    const four = await o.page.$eval('.char-strip', (e) => { const w = e.style.getPropertyValue('--it-w'); e.style.setProperty('--it-w', '622px'); const r = Math.round(parseFloat(getComputedStyle(e).gridTemplateColumns)); e.style.setProperty('--it-w', w); return r; });
    if (four < 620) fails.push('IT-1 four heroes get ' + four + ' px of the 622 they need');
    /* the gold's piece has its own column, so the row keeps nothing more for it: kept twice, the row drops the place's words to make up for it, and `four` above still fits (run 51815862923) */
    const kept = await o.page.$eval('.char-strip', (e) => { const c = getComputedStyle(e); return { left: c.paddingLeft, right: c.paddingRight, icons: e.classList.contains('is-icons') }; });
    if (kept.right !== kept.left || kept.icons) fails.push('IT-1 the row keeps the gold\'s room twice: ' + JSON.stringify(kept));
    /* Invite All is two short lines in the row's own height: at 1366 it took the leader's name (town review, eleventh check) */
    const inv = await o.page.$eval('.it-heroes > .char-invite', (e) => { e.hidden = false; e.textContent = 'Invite All'; const r = e.getBoundingClientRect(), h = e.parentElement.getBoundingClientRect(), says = e.innerText; e.hidden = true;
      return { w: Math.round(r.width), whole: r.top >= h.top && r.bottom <= h.bottom && r.right <= h.right, says, face: getComputedStyle(document.querySelector('.char-tab.is-shown .char-tab-name')).fontFamily === getComputedStyle(document.querySelector('.char-tab-doing')).fontFamily }; });
    /* twenty letters stand in the narrow face: beside the crown and Invite All the wide one was cut (town review, fifteenth check) */
    if (!inv.face) fails.push('IT-1 a name of twenty letters is in the wide face');
    if (inv.w > 70 || !inv.whole || inv.says !== 'Invite All') fails.push('IT-1 Invite All stands at ' + JSON.stringify(inv));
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
    /* the hunt over and its bar gone, the World still the hunt's: the strip is back, and the report opens under it (third party audit 63) */
    const after = await o.page.evaluate(() => { const p = document.querySelector('#panel-world'), was = p.getAttribute('data-scene'); p.setAttribute('data-scene', 'hunt'); const t = p.querySelector('.world-stage > .hs-shell').getBoundingClientRect().top; if (was === null) p.removeAttribute('data-scene'); else p.setAttribute('data-scene', was); return t; });
    if (after < b.heroes.b) fails.push('IT-2 a finished hunt\'s report starts under the bar, at ' + after);
  }
  if (o.errors.length) fails.push('IT-1 console errors: ' + o.errors.slice(0, 2).join(' | '));
  await o.ctx.close();
}

const FOUR = (e) => { e.tally = TALLY; e.hunt.hunt_id = 'millrace_sewer';   // the Mill Cellar shows no Analyzer (iron-hud.css THE FIRST FIGHT)
  const m = e.party.members; for (const n of [3, 4]) m.push({ ...m[1], unit: n, name: n === 4 ? 'Bartholomew Ashgrove' : 'Hero ' + n, seat: n - 1 }); for (const x of m) Object.assign(x, { hunting: true, hero_slot: x.seat }); Object.assign(e.party, { id: '00000000-0000-4000-8000-0000000000aa', hunt: 'millrace_sewer', max: 4, hold_seat: null, invited: [], leader_seat: 1, leave_together: true }); };
async function huntRule({ fails, open, shot, runs }) {
  const o = await open({ ...VIEW, before: iron, oneHero: true, shippedFonts: true, mutateEnv: FOUR });
  if (!o.up || !(await wait(o.page, (go) => !!document.querySelector('.hi-analyzer .ha-tabs') && !!document.querySelector(go) && !!document.querySelector('.ht-bar'), GO, 8000))) { fails.push('IT-3 no hunt on screen'); await o.ctx.close(); return; }
  await o.page.evaluate(() => document.fonts.ready);
  await o.page.waitForTimeout(900);
  await shot(o.page, 'top-hunt');
  if (runs('IT-3', 'IT-11')) {
    const b = await boxes(o.page, { strip: '.char-strip', right: '.hs-launchers', analyzer: '.hi-analyzer', plate: '.ht-bar' });
    if (b.strip) fails.push('IT-3 the heroes\' strip stays over the hunt');
    if (!inside(b.right, 1366) || over(b.right, b.analyzer) || b.right.r > b.analyzer.l) fails.push('IT-3 the small bar is not beside the Analyzer: ' + JSON.stringify(b));
    const slat = await o.page.$$eval('.ht-bar *', (l) => l.filter((e) => e.childElementCount === 0 && e.textContent.trim() && e.offsetWidth).map((e) => e.getBoundingClientRect()).map((r) => ({ l: r.left, t: r.top, r: r.right, b: r.bottom })));
    if (slat.some((s) => over(s, b.right))) fails.push('IT-3 the small bar covers the plate\'s words');
    if (await o.page.$('.ht-task')) fails.push('IT-3 the plate names a hunting task');
    /* the feed at its full height, the Party whole: as it stands, then with Party Settings open, on both screens */
    await o.page.evaluate(() => { const l = document.querySelector('.hi-feed-l.is-loot'); for (let i = 0; i < 5; i++) l.insertAdjacentHTML('beforeend', '<li class="hi-feed-i" data-try><i></i><span><i class="hi-feed-n">Reinforced Bronze Platelegs</i> <small>×5</small></span><b>65 gp</b></li>'); });
    for (const size of [{ width: 1366, height: 768 }, { width: 1440, height: 900 }, { width: 1911, height: 936 }]) for (const open2 of [false, true]) {
      await o.page.setViewportSize(size);
      if (open2) await o.page.evaluate(PARTY_OPEN, true);
      await o.page.waitForTimeout(500);
      const q = await boxes(o.page, { feed: '.hi-feed', bar: '.hi-bar', party: '[data-hs-widget="party"]' });
      if (q.feed && (over(q.feed, q.bar) || over(q.feed, q.party) || q.feed.r - q.feed.l < 150)) fails.push('IT-3 the feed at ' + size.width + (open2 ? ' with Party Settings open' : '') + ': ' + JSON.stringify(q));
      if (!q.feed && !open2) fails.push('IT-3 no feed at ' + size.width);
      /* the longest names there are, beside a count and a price: whole, on a second row where the action bar leaves the feed little */
      const long = await o.page.$eval('.hi-feed-l.is-loot > li[data-try]', (li, l) => { const n = li.querySelector('.hi-feed-n'), was = li.innerHTML; li.querySelector('small').textContent = '×12'; li.querySelector('b').textContent = '1,250 gp';
        const out = l.filter((x) => { n.textContent = x; const s = n.parentElement; return [n, s].some((e) => e.clientWidth && e.scrollWidth > e.clientWidth) || n.getBoundingClientRect().right > s.getBoundingClientRect().right + 1; }); li.innerHTML = was; return out; }, LONGEST);
      if (q.feed && long.length) fails.push('IT-3 the loot at ' + size.width + ' cuts ' + long.slice(0, 3).join());
      const cut = await o.page.$$eval('.hp-name', (l) => l.filter((e) => e.scrollWidth > e.clientWidth).map((e) => e.textContent));
      if (cut.length) fails.push('IT-3 the Party cuts ' + cut.join() + ' at ' + size.width);
      const crown = await o.page.$eval('.hp-m .hp-lead:not([hidden])', (e) => { const n = e.parentElement.querySelector('.hp-name'), r = document.createRange(); r.selectNodeContents(n); return n.textContent + ' ' + Math.round(e.getBoundingClientRect().left - r.getBoundingClientRect().right); });
      if (!/^\S{1,5} [0-9]$/.test(crown)) fails.push('IT-3 the crown after a short name at ' + size.width + ', px from its last letter: ' + crown);
    }
    /* the tip: under the Party with its settings shut, elsewhere or waiting with them open, whole wherever it stands (H68) */
    await o.page.setViewportSize({ width: 1366, height: 768 });
    const words = (t) => o.page.$eval('.is-hunt-topbar > .hs-pointer > .hs-coach-text', (e, x) => { e.textContent = x; }, t);
    const tipAt = async () => { await o.page.evaluate(() => { const w = document.querySelector('[data-hs-widget="party"]'); w.style.paddingBottom = w.style.paddingBottom ? '' : '1px'; }); await o.page.waitForTimeout(400);
      const q = await boxes(o.page, { tip: '.is-hunt-topbar > .hs-pointer', party: '[data-hs-widget="party"]', feed: '.hi-feed', stats: '.hi-analyzer', bar: '.hi-bar', dock: '.hi-dock', plate: '.ht-bar', notice: '.hw-alerts:not(.is-empty) .hw-alert-list' });
      const e = await o.page.$eval('.is-hunt-topbar > .hs-pointer', (x) => { const w = x.querySelector('.hs-coach-text'), ring = document.querySelector('[data-coach-ring]'); return { rows: [...document.querySelectorAll('.hi-feed-l.is-loot > li')].filter((l) => l.offsetHeight).length, seen: getComputedStyle(x).visibility, cut: w.scrollHeight - w.clientHeight, ring: ring ? getComputedStyle(ring).outlineStyle : 'none' }; });
      const hit = ['party', 'feed', 'stats', 'bar', 'dock', 'plate', 'notice'].filter((k) => over(q.tip, q[k])), side = q.tip.r <= 340 ? 'left' : q.tip.l >= 1060 ? 'right' : 'the fight';
      return (e.seen === 'hidden' ? (e.ring === 'none' ? 'waits' : 'waits, its ring shows') : side + (hit.length ? ' over ' + hit.join() : '') + (e.cut > 1 ? ', cut by ' + e.cut : '')) + ' ' + e.rows; };
    /* its More starts under the goal's first letter: it stood alone in the middle of the card */
    const more = await o.page.$eval('.is-hunt-topbar > .hs-pointer > .hs-coach-text', (e) => { const at = (x) => { const r = document.createRange(); r.selectNodeContents(x); return r.getBoundingClientRect().left; };
      const b = document.createElement('button'); b.className = 'hs-coach-more'; b.textContent = 'More'; e.after(b); const off = Math.round(at(b) - at(e)); b.remove(); return off; });
    if (more) fails.push('IT-11 the tip\'s More stands ' + more + ' px from the goal\'s first letter');
    const details = (on) => o.page.evaluate(PARTY_OPEN, on);
    await details(false);
    /* one whose control is on the World stands beside it, with a point at it (Tyler 2026-12-25: help where the press is) */
    const at = await tipAt(), by = await o.page.evaluate(() => { const c = document.querySelector('.is-hunt-topbar.is-coach-beside > .hs-pointer'), r = document.querySelector('[data-coach-ring]'); if (!c || !r) return null; const a = c.getBoundingClientRect(), b = r.getBoundingClientRect(); return [a.left < b.right && a.right > b.left, Math.round(b.top - a.bottom)]; });
    if (at !== 'the fight over bar 5' || !by || !by[0] || by[1] < 0 || by[1] > 24) fails.push('IT-11 a tip that names a slot stands ' + at + ', over it and px above: ' + JSON.stringify(by));
    /* ...and one that names no control has its places by the Party and the Analyzer: from here on this card rings nothing */
    await o.page.evaluate(NO_RING);
    const tips = [await tipAt()];
    await details(true);
    tips.push(await tipAt());
    const low = await o.page.addStyleTag({ content: '.hi-analyzer { max-height: 380px !important; overflow: hidden; }' });
    tips.push(await tipAt());
    await words('A hunt goes deeper over time. '.repeat(12));
    tips.push(await tipAt());
    await low.evaluate((e) => e.remove());
    if (tips.join(' | ') !== 'left 3 | waits 5 | right 5 | waits 5') fails.push('IT-11 where the tip stands at 1366, and the loot lines shown, with Party Settings shut, open, over a shorter Analyzer, and with a long text: ' + tips.join(' | '));
    /* three notices with room for fewer: a short tip under them stands clear of their "2 more" line as well (H87); the tall Analyzer keeps it out of the other column */
    const was = o.s.env, small = await o.page.addStyleTag({ content: '.is-hunt-topbar > .hs-pointer > :not(.hs-coach-text) { display: none !important; } .hi-analyzer { min-height: 560px !important; } .hi-feed-l.is-loot > li { display: none !important; }' });
    await details(false);
    await words('One Tank, one Healer, and two heroes who deal damage.');   // two lines, too tall for the room over the notices
    o.s.env = clone(was);
    NEWS(o.s.env);
    await pushEnvelope(o.page, o.s);
    await o.page.waitForTimeout(700);
    const beside = await tipAt(), g = await boxes(o.page, { tip: '.is-hunt-topbar > .hs-pointer', more: '.hw-alerts-more' });
    if (!/^left /.test(beside) || !g.more || g.tip.t - g.more.b < 12) fails.push('IT-11 the tip under the notices: ' + beside + ' ' + JSON.stringify(g));
    await shot(o.page, 'tip-notices');
    o.s.env = was;
    await small.evaluate((e) => e.remove());
    await details(true);
    const row = await o.page.$eval('.hi-feed-ground', (e) => { const [label, press] = e.children; press.textContent = 'Valuables'; const r = label.getBoundingClientRect(), q = press.getBoundingClientRect(), f = e.closest('.hi-feed').getBoundingClientRect(); return { lines: Math.round(r.height / parseFloat(getComputedStyle(label).fontSize)), out: Math.round(q.right - f.right), shut: press.scrollWidth - press.clientWidth }; });
    if (row.lines !== 1 || row.out > 0 || row.shut > 0) fails.push('IT-11 Show Loot, Valuables at 1366: ' + JSON.stringify(row));
    /* the leader's rule, read by a hero who doesn't lead: its label on one line, who set it and the answer, no dead presses, no gap under it (H67) */
    await o.page.click('.hp-set-go');
    const rule = await o.page.$eval('.hp-manage .hp-rule', (e) => { const r = (x) => x.getBoundingClientRect(), label = e.querySelector('.hp-rule-label'), leave = document.querySelector('.hp-manage > .hp-foot');
      return { says: [label, ...e.querySelectorAll('.hp-rule-by, .hh-seg')].filter((x) => x.offsetWidth).map((x) => x.textContent), lines: Math.round(r(label).height / parseFloat(getComputedStyle(label).lineHeight)), gap: Math.round(r(leave).top - r(e).bottom) }; });
    if (rule.says.length !== 3 || !/^Set by /.test(rule.says[1]) || rule.says[2] !== 'Everyone Returns' || rule.lines !== 1 || rule.gap > 16) fails.push('IT-3 the leader\'s rule reads ' + JSON.stringify(rule));
    await o.page.click('.hp-set-go');
    /* a window over the feed's corner (narrow, so there is room between it and the bar): the feed waits, it never prints beside it */
    await o.page.setViewportSize({ width: 2300, height: 1000 });
    await o.page.keyboard.press('b');
    await o.page.waitForSelector('[data-hs-win="inventory"]', { timeout: 4000 }).catch(() => {});
    const over1 = await o.page.addStyleTag({ content: '[data-hs-win="inventory"] { left: 0 !important; right: auto !important; top: auto !important; bottom: 20px !important; width: 80px !important; min-width: 0 !important; } .hs-widget { padding-top: 1px !important; }' });
    await o.page.waitForTimeout(500);
    const under = await o.page.$eval('.hi-feed', (e) => getComputedStyle(e).visibility + ' at ' + Math.round(e.getBoundingClientRect().left));
    if (!/^hidden/.test(under)) fails.push('IT-3 with the Inventory over its corner the feed is ' + under);
    await over1.evaluate((e) => e.remove());
    await o.page.keyboard.press('Escape');
    await o.page.setViewportSize({ width: 1366, height: 768 });
    await o.page.waitForTimeout(400);
  }
  if (runs('IT-7')) {
    const said = () => o.page.$eval('.ht-tools > .is-leave', (e) => ({ w: Math.round(e.getBoundingClientRect().width), says: e.textContent.trim().toLowerCase(), asks: getComputedStyle(e.querySelector('.ht-leave-q')).visibility, line: document.querySelector('.ht-bar > .hh-intent-msg').textContent }));
    const was = await said();
    await o.page.click('.ht-tools > .is-leave');
    const asked = await said();
    if (!/leave hunt/.test(was.says) || was.asks !== 'hidden' || asked.asks !== 'visible' || asked.says !== was.says || asked.w !== was.w || was.line || asked.line !== 'Press again to leave') fails.push('IT-7 Leave Hunt pressed once: ' + JSON.stringify([was, asked]));
    /* ...and the line is read with the coach's card standing in the same place, where it hid it (tutorial play, 2026-12-28) */
    const seen = await o.page.evaluate(() => { const bar = document.querySelector('.ht-bar'), line = bar.querySelector('.hh-intent-msg'), host = bar.closest('.hs-widget'), was = host.className, css = host.style.cssText, old = host.querySelector(':scope > .hs-pointer'), card = old || document.createElement('div');
      if (!old) { card.className = 'hs-pointer'; card.textContent = 'A tip'; host.append(card); }
      const own = card.style.cssText, a = line.getBoundingClientRect(); host.classList.remove('is-coach-waiting');
      card.style.cssText = 'display:block;visibility:visible;position:fixed;margin:0;width:400px;height:120px;max-height:none;transform:none;left:0;top:0';
      const at = card.getBoundingClientRect(); card.style.left = a.left - 40 - at.left + 'px'; card.style.top = a.top - 20 - at.top + 'px';
      line.style.pointerEvents = card.style.pointerEvents = 'auto';
      const c = card.getBoundingClientRect(), over = c.left < a.left && c.right > a.left + 20 && c.top < a.top && c.bottom > a.bottom, hit = [4, a.width / 2, a.width - 4].map((x) => document.elementFromPoint(a.left + x, a.top + a.height / 2)), top = hit.map((e) => line.contains(e)), by = hit.map((e) => (e ? e.className : 'none')).join(' ');
      line.style.pointerEvents = ''; if (old) card.style.cssText = own; else card.remove(); host.className = was; host.style.cssText = css; return { over, top, by }; });
    if (!seen.over || !seen.top[0] || !seen.top[1]) fails.push('IT-7 "Press again to leave" under the coach\'s card: ' + JSON.stringify(seen));
    /* confirmed, the plate itself says the wait at its own width: "Leave Hunt" stood gray beside "Leaving in 5s" (town review, eleventh check) */
    o.s.answer = Object.assign({}, o.s.answer, { hr_hunt_leave: () => { const h = o.s.env.hunt, session = Object.assign({}, h.session, { id: h.session_id, leave_at: new Date(o.s.env.hunt_server_now_ms + 45000).toISOString(), phase: 'leaving' }); o.s.env.hunt = Object.assign({}, h, { session }); return { ok: true, pending: true, session }; } });
    await o.page.click('.ht-tools > .is-leave');
    await wait(o.page, () => /Leaving in \d+s/.test(document.querySelector('.ht-tools').innerText), null, 5000);
    const going = await o.page.$eval('.ht-tools > .is-leave', (e) => ({ w: Math.round(e.getBoundingClientRect().width), says: e.innerText.trim(), all: e.parentElement.innerText.trim(), why: (document.querySelector('.hs-widget.is-hunt-topbar .ht-why:not([hidden])') || {}).textContent || '' }));
    if (!/^Leaving in \d+s$/.test(going.says) || /leave hunt/i.test(going.all) || going.why || going.w !== was.w || (await said()).line) fails.push('IT-7 Leave Hunt confirmed: ' + JSON.stringify([was, going]));
  }
  if (runs('IT-4')) {
    const look = await o.page.$eval('.hi-analyzer', (e) => { const s = getComputedStyle(e), before = getComputedStyle(e, '::before'), tabs = e.querySelector('.ha-tabs');
      return { frame: s.borderImageSource, plate: before.display === 'none' ? 'none' : before.backgroundImage, ground: s.backgroundColor, room: e.getBoundingClientRect().right, last: Math.max(...[...tabs.querySelectorAll('.ha-tab')].map((t) => t.getBoundingClientRect().right)), tabs: tabs.querySelectorAll('.ha-tab').length }; });
    const alpha = Number((look.ground.match(/[/,]\s*([\d.]+)\)$/) || [])[1]);
    if (look.frame !== 'none' || look.plate !== 'none' || !(alpha > 0.5 && alpha < 0.95)) fails.push('IT-4 the Analyzer is not the light, see-through one: ' + JSON.stringify(look));
    if (look.tabs !== 5 || look.last > look.room - 2) fails.push('IT-4 its five tabs run past its edge: ' + JSON.stringify(look));
    /* the words stand apart, and a hero's 20 letters, the widest there are, never squeeze the word Party (H60, H62) */
    const gaps = await o.page.$eval('.hi-analyzer', (e) => { const text = (x) => { const g = document.createRange(); g.selectNodeContents(x); return g.getBoundingClientRect(); };
      const t = [...e.querySelectorAll('.ha-tab')].map(text), [hero, party] = ['hero', 'party'].map((s) => e.querySelector('.hi-an-scope[data-scope="' + s + '"]')), was = hero.textContent;
      hero.textContent = 'Wwwwwwwwwwwwwwwwwwww'; const cut = party.scrollWidth - party.clientWidth, clock = e.querySelector('.ha-clocks').getBoundingClientRect(), off = clock.top >= text(party).bottom ? 0 : text(party).right - clock.left;   /* the clock may take the line under a long name (the 50-party audit, 94) */
      hero.textContent = was;
      return { least: Math.round(Math.min(...t.slice(1).map((r, i) => r.left - t[i].right))), cut, off: Math.round(off) }; });
    if (gaps.least < 7 || gaps.cut > 0 || gaps.off > 0) fails.push('IT-4 the tabs stand ' + gaps.least + ' px apart; beside a long name Party is cut by ' + gaps.cut + ' or runs ' + gaps.off + ' px into the session');
    /* the party's Level XP an hour stands under the hero's with no press, the figure its own page leads with, and is gone there (Tyler 2026-12-25) */
    const partyLine = () => o.page.$eval('.hi-analyzer', (e) => { const l = e.querySelector('.hi-an-party'), n = (x) => Number((x.textContent.match(/[\d,.]+/) || ['0'])[0].replace(/\D/g, '')); return { line: l.offsetHeight > 0 ? n(l.querySelector('b')) : null, big: e.querySelector('[data-hero="xp"]').textContent, cut: l.scrollWidth - l.clientWidth }; });
    const alone = await partyLine();
    await o.page.click('.hi-an-scope[data-scope="party"]'); await o.page.waitForTimeout(600);
    const all = await partyLine();
    await o.page.click('.hi-an-scope[data-scope="hero"]'); await o.page.waitForTimeout(600);
    if (!(alone.line > 0) || alone.cut > 0 || all.line !== null) fails.push('IT-4 the party\'s Level XP an hour under the hero\'s reads ' + JSON.stringify({ alone, all }));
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

/* a card that names no control: from here on the page rings nothing, so the card stands in its column, not beside a press */
const NO_RING = () => { const E = Element.prototype, was = E.setAttribute; E.setAttribute = function (k, v) { if (k !== 'data-coach-ring') was.call(this, k, v); }; for (const e of document.querySelectorAll('[data-coach-ring]')) e.removeAttribute('data-coach-ring'); };

/* a tip in town waits while a window stands in its place, and a slot that comes under a pointer nobody moved opens no tooltip */
async function tipRule({ fails, open }) {
  /* 1280 wide: Supplies stands in the middle of the screen, and from 1366 up it is clear of the tip */
  const o = await open({ ...VIEW, viewport: { width: 1280, height: 768 }, before: iron, oneHero: true, mutateEnv: inTown });
  const tip = () => o.page.$eval('.hs-launchers > .hs-pointer', (e) => getComputedStyle(e).visibility + ', arrow ' + getComputedStyle(e, '::before').display).catch(() => 'none');
  const slot = () => o.page.$eval('.hb-tip', (e) => e.classList.contains('is-on'));
  /* what the page rings, and how far the card's point is from its middle, px */
  const names = () => o.page.evaluate(() => { const ring = [...document.querySelectorAll('[data-coach-ring]')].find((e) => e.getClientRects().length), card = document.querySelector('.hs-launchers > .hs-pointer'); if (!ring || !card) return 'nothing';
    const a = card.getBoundingClientRect(), r = ring.getBoundingClientRect(), side = card.getAttribute('data-side'), at = parseFloat(getComputedStyle(card, '::before')[side === 'left' || side === 'right' ? 'top' : 'left']) + 5;
    return side + ' ' + Math.round(side === 'left' || side === 'right' ? a.top + at - (r.top + r.height / 2) : a.left + at - (r.left + r.width / 2)); });
  if (!o.up || !(await wait(o.page, () => !!document.querySelector('.hs-launchers > .hs-pointer') && !!document.querySelector('.hi-bar .is-empty'), null, 8000))) { fails.push('IT-8 no tip in town'); await o.ctx.close(); return; }
  await o.page.waitForTimeout(700);
  const free = await tip(), named = await names();
  await o.page.click('.hi-sup', { timeout: 3000 }).catch(() => {});
  await o.page.waitForTimeout(500);
  const box = await boxes(o.page, { supplies: '.hi-supwin.is-open' }), covered = await tip(), hushed = await names();
  await o.page.keyboard.press('Escape');
  await o.page.waitForTimeout(500);
  if (free !== 'visible, arrow block' || !box.supplies || !/^hidden/.test(covered) || (await tip()) !== free) fails.push('IT-8 the tip is ' + free + ', under Supplies ' + covered + ' and then ' + (await tip()) + ': ' + JSON.stringify(box));
  if (!/^(top|bottom|left|right) -?\d+$/.test(named) || Math.abs(Number(named.split(' ')[1])) > 12) fails.push('IT-8 the tip\'s point is off what it names, side and px: ' + named);
  if (hushed !== 'nothing') fails.push('IT-8 the tip waits under Supplies and its ring shows: ' + hushed);
  const at = await o.page.$eval('.hi-bar .is-empty', (e) => { const r = e.getBoundingClientRect(), d = document.createElement('div'); d.style.cssText = 'position:fixed;inset:0;z-index:99999'; d.onclick = () => d.remove(); document.body.append(d); return [r.left + r.width / 2, r.top + r.height / 2]; });
  await o.page.mouse.click(...at);
  await o.page.waitForTimeout(600);
  const still = await slot();
  await o.page.mouse.move(at[0] + 3, at[1] + 3);
  await o.page.waitForTimeout(300);
  if (still || !(await slot())) fails.push('IT-8 a slot under a still pointer ' + (still ? 'opens its tooltip' : 'has none once the pointer moves'));
  if (o.errors.length) fails.push('IT-8 console errors: ' + o.errors.slice(0, 2).join(' | '));
  await o.ctx.close();
}

/* the menu stands at the top of the page until its stylesheet has come: a Chat put over its column was pushed up there and stayed */
async function chatRule({ fails, open }) {
  const o = await open({ viewport: { width: 1911, height: 936 }, before: iron, oneHero: true, mutateEnv: inTown, residue: { chatOpen: { on: true, at: 1 }, winSize: { 'iron-chat': [900, 236] }, winPlace: { at: 5, to: { 'iron-chat': [900, 440] } } } });
  const top = () => o.page.$eval('[data-hs-win="chat"]', (e) => Math.round(e.getBoundingClientRect().top)).catch(() => null);
  if (!o.up || !(await wait(o.page, () => !!document.querySelector('[data-hs-win="chat"].is-floating') && !!document.querySelector('.hi-dock'), null, 6000))) { fails.push('IT-9 no Chat in town'); await o.ctx.close(); return; }
  await o.page.waitForTimeout(700);
  const put = await top();
  const early = await o.page.addStyleTag({ content: '.hi-dock { position: fixed !important; top: 70px !important; bottom: auto !important; } .hs-widget { padding-top: 1px !important; }' });   // the padding: a widget changed size, so the page places everything again, as it does when a stylesheet lands
  await o.page.waitForTimeout(500);
  const pushed = await top();
  await early.evaluate((e) => e.remove());
  await o.page.waitForTimeout(500);
  if (!(put > 400) || !(pushed < 100) || (await top()) !== put) fails.push('IT-9 Chat was put at ' + put + ', stood at ' + pushed + ' while the menu was over it, and then at ' + (await top()));
  if (o.errors.length) fails.push('IT-9 console errors: ' + o.errors.slice(0, 2).join(' | '));
  await o.ctx.close();
}

/* Four heroes in a hunt at 1366 with Chat open: a notice stands clear of the medallion and the name over it (hunting review 2026-12-23 H142), or waits. */
async function noticeRule({ fails, open, shot }) {
  const o = await open({ ...VIEW, before: iron, oneHero: true, shippedFonts: true, mutateEnv: (e) => { FOUR(e); NEWS(e); } }), p = o.page;
  if (o.up) await p.click('.hi-feed-chat', { timeout: 6000 }).catch(() => {});
  if (!o.up || !(await wait(p, () => !!document.querySelector('[data-hs-win="chat"]:not(.is-leaving)') && !!document.querySelector('.hi-medal') && document.querySelectorAll('.hp-m').length === 4 && !!document.querySelector('.hs-widget.is-alerts .hw-alert'), null, 8000))) { await shot(p, 'notice-none'); fails.push('IT-18 no hunt with Chat and a notice'); await o.ctx.close(); return; }
  await p.waitForTimeout(1200);
  await shot(p, 'notice-hunt');
  const r = await p.evaluate(() => { const box = (q) => { const e = document.querySelector(q), b = e && e.getBoundingClientRect(); return b && b.width && getComputedStyle(e).visibility !== 'hidden' ? [b.left, b.top, b.right, b.bottom].map(Math.round) : null; };
    const list = box('.hs-widget.is-alerts:not(.is-under-dock) .hw-alert-list'), hits = (o2) => !!list && !!o2 && list[0] < o2[2] && o2[0] < list[2] && list[1] < o2[3] && o2[1] < list[3];
    return { list, on: ['.hi-medal', '.hi-medal .hi-name', '[data-hs-win="chat"]', '.hi-analyzer', '.hp-party'].filter((q) => hits(box(q))) }; });
  if (r.on.length) fails.push('IT-18 the notice at ' + r.list + ' lies on ' + r.on.join(', '));
  if (o.errors.length) fails.push('IT-18 console errors: ' + o.errors.slice(0, 2).join(' | '));
  await o.ctx.close();
}

/* a four whose hunt has filled the loot list */
const LOOTED = (e) => { FOUR(e); for (const v of ['hero', 'party']) if (e.hunt_analyzer && e.hunt_analyzer[v]) e.hunt_analyzer[v].loot = { reinforced_bronze_helm: 1, bronze_platebody: 3, rat_tail: 12, leather_boots: 1, leather_hood: 2, bronze_helm: 2, cooked_shrimp: 2 }; };
/* A tip that needs two lines of the loot list's room, a tall Party and Chat open at 1366: Chat stands on the right, the tip under the Party and the list whole on the
   screen, and none of them moves again (hunting review 2026-12-23 H148: each gave way to the other, and the list's foot stopped 32 px under the screen). */
async function settleRule({ fails, open, shot }) {
  const o = await open({ ...VIEW, before: iron, oneHero: true, shippedFonts: true, mutateEnv: LOOTED }), p = o.page;
  if (o.up) await p.click('.hi-feed-chat', { timeout: 6000 }).catch(() => {});
  if (!o.up || !(await wait(p, () => !!document.querySelector('[data-hs-win="chat"]:not(.is-leaving)') && !!document.querySelector('.is-hunt-topbar > .hs-pointer') && document.querySelectorAll('.hi-feed-l.is-loot > li').length === 6, null, 8000))) { fails.push('IT-20 no hunt with Chat, a tip and six kinds of loot'); await o.ctx.close(); return; }
  await p.evaluate(NO_RING);   // beside its slot over the bar it asks the list for no room (Tyler 2026-12-25)
  await p.addStyleTag({ content: '.hi-analyzer { min-height: 470px !important; } [data-hs-widget="party"] { padding-bottom: 80px; }' });
  const seen = [];
  for (let i = 0; i < 6; i++) {
    await p.waitForTimeout(i ? 250 : 900);
    const b = await boxes(p, { feed: '.hi-feed', chat: '[data-hs-win="chat"]', tip: '.is-hunt-topbar:not(.is-coach-waiting) > .hs-pointer' });
    seen.push(!b.feed || !b.chat || !b.tip ? 'missing ' + JSON.stringify(b) : (b.chat.l > 683 ? 'Chat right' : 'Chat left') + (b.feed.b > 768 ? ', the list ends at ' + b.feed.b : '') + (over(b.tip, b.feed) ? ', the tip on the list' : '') + (await p.$('.is-short') ? '' : ', the list keeps its lines'));
  }
  await shot(p, 'settled');
  if (seen.some((x) => x !== 'Chat right')) fails.push('IT-20 Chat, a tip and the loot list at 1366: ' + seen.join(' | '));
  if (o.errors.length) fails.push('IT-20 console errors: ' + o.errors.slice(0, 2).join(' | '));
  await o.ctx.close();
}

/* A tall Party takes Chat's place at the left (the owner's own 1911x936): Chat goes to the right, over the dock's icons and the World's zoom and under the Analyzer, and
   back home once they shut (hunting review 2026-12-23 H153: it lay over the dock, half its lines and the zoom behind it). At 1366 the right has no room under the Analyzer:
   it stands on its foot, solid. */
async function chatRightRule({ fails, open, shot }) {
  for (const [w, h, want] of [[1911, 936, 'left; right; left'], [1366, 768, 'left; right on analyzer, solid; left']]) {
    const o = await open({ viewport: { width: w, height: h }, before: iron, oneHero: true, shippedFonts: true, mutateEnv: LOOTED }), p = o.page, said = [];
    if (o.up) await p.click('.hi-feed-chat', { timeout: 6000 }).catch(() => {});
    if (!o.up || !(await wait(p, () => !!document.querySelector('[data-hs-win="chat"]:not(.is-leaving)'), null, 8000))) { fails.push('IT-21 no hunt with Chat open at ' + w); await o.ctx.close(); continue; }
    for (const i of [0, 1, 2]) {
      if (i) await p.evaluate(PARTY_OPEN, i === 1);
      await p.waitForTimeout(900);
      await shot(p, 'chat-' + w + '-' + i);
      const b = await boxes(p, { chat: '[data-hs-win="chat"]:not(.is-leaving)', dock: '.hi-dock', zoom: '#panel-world .world-zoom', party: '.hp-party', analyzer: '.hi-analyzer', feed: '.hi-feed', bar: '.hs-widget.is-action-bar',
        tip: '.is-hunt-topbar:not(.is-coach-waiting, .is-coach-beside) > .hs-pointer' });   // (one beside its slot is read over Chat's corner)
      const on = ['dock', 'zoom', 'party', 'analyzer', 'feed', 'bar', 'tip'].filter((k) => (k !== 'tip' && !b[k]) || over(b.chat, b[k]));
      const solid = on.length && !/rgba|\/ 0/.test(await p.$eval('[data-hs-win="chat"]', (e) => getComputedStyle(e).backgroundColor).catch(() => 'rgba'));
      said.push(!b.chat ? 'gone' : (b.chat.l > w / 2 ? 'right' : 'left') + (on.length ? ' on ' + on.join(', ') : '') + (solid ? ', solid' : ''));
    }
    if (said.join('; ') !== want) fails.push('IT-21 Chat as the Party grows and shrinks at ' + w + ': ' + said.join('; '));
    if (o.errors.length) fails.push('IT-21 console errors: ' + o.errors.slice(0, 2).join(' | '));
    await o.ctx.close();
  }
}

/* THE PARTY'S CARDS OPEN BY THEMSELVES IN A HUNT (owner 2026-12-23: "lets make the default this view of the party") */
const WITH_FRIENDS = (e) => { FOUR(e); e.party.leader_seat = 0; e.party_people = e.party.members.map((m, i) => ({ seat: m.seat, user: '11111111-0000-4000-8000-0000000000d' + i, slot: 0, name: m.name })); };
async function cardsRule({ fails, open, shot }) {
  const read = (p) => p.evaluate(() => { const seen = (q) => [...document.querySelectorAll('.hp-party ' + q)].filter((e) => e.offsetWidth), at = (e) => e && e.getBoundingClientRect(), all = seen('.hp-m'), view = at(document.querySelector('.hp-party')), last = at(all[all.length - 1]);
    const bar = at(document.querySelector('.hi-bar')), tip = at(document.querySelector('.is-hunt-topbar:not(.is-coach-waiting) > .hs-pointer'));
    return [all.length + ' cards', seen('.hp-stats').length + ' open', seen('.hp-kick:not([hidden])').length + ' Remove', last.bottom <= view.bottom + 1 && last.bottom <= bar.top && !!tip && last.bottom <= tip.top ? 'whole' : 'cut or no tip', seen('.hp-manage').length ? 'settings' : ''].join(', '); });
  const said = [];
  for (const [w, h, fold] of [[1440, 800], [1911, 936], [1366, 768], [1911, 936, false], [1366, 641, true]]) {
    const o = await open({ viewport: { width: w, height: h }, before: iron, shippedFonts: true, oneHero: true, mutateEnv: WITH_FRIENDS, residue: fold === undefined ? {} : { hudFolds: { 'pp.stats': fold } } }), p = o.page;
    if (!o.up || !(await wait(p, () => document.querySelectorAll('.hp-party .hp-m').length === 4 && !!document.querySelector('.hi-bar'), null, 8000))) { fails.push('IT-25 no party of four at ' + w + 'x' + h); await o.ctx.close(); continue; }
    await p.evaluate(() => { const l = document.querySelector('.hi-feed-l.is-loot'); for (let i = 0; i < 5; i++) l.insertAdjacentHTML('beforeend', '<li class="hi-feed-i" data-try><i></i><span><i class="hi-feed-n">Rat Tail</i></span><b>5 gp</b></li>'); });
    await p.waitForTimeout(900);
    const one = await read(p);
    await shot(p, 'party-' + w + 'x' + h + (fold === undefined ? '' : '-picked'));
    await p.click('.hp-party [data-hs-act="manage"]');
    await p.waitForTimeout(700);
    said.push(w + 'x' + h + (fold === undefined ? '' : fold ? ' picked open' : ' picked short') + ': ' + one + ' / ' + (await read(p)).split(', ').slice(2).filter((x) => !/whole|cut/.test(x)).join(', '));
    if (o.errors.length) fails.push('IT-25 console errors: ' + o.errors.slice(0, 2).join(' | '));
    await o.ctx.close();
  }
  const card = (at, n, cut = 'whole') => at + ': 4 cards, ' + n + ' open, 0 Remove, ' + cut + ',  / ' + (n ? 3 : 0) + ' Remove, settings';
  const want = [card('1440x800', 4), card('1911x936', 4), card('1366x768', 0), card('1911x936 picked short', 0), said[4]];
  if (said.join(' | ') !== want.join(' | ')) fails.push('IT-25 the Party reads ' + said.join(' | '));
  if (!/^1366x641 picked open: 4 cards, 4 open/.test(said[4] || '')) fails.push('IT-25 a pick of the open cards is dropped on a short page: ' + said[4]);
}

/* PARTY SETTINGS (owner 2026-12-23: "lets move this to it's own control somewhere not tied to the Party expanded version"): one press, there with the cards whole and short */
const LEADS = (e) => { FOUR(e); e.party.leader_seat = e.party.self_seat; };
async function partySettingsRule({ fails, open, shot }) {
  for (const [w, h] of [[1366, 768], [1366, 641], [1911, 936]]) {
    const at = ' at ' + w + 'x' + h, o = await open({ viewport: { width: w, height: h }, before: iron, shippedFonts: true, mutateEnv: LEADS }), p = o.page;
    if (!o.up || !(await wait(p, () => !!document.querySelector('.hp-set-go:not([hidden])') && !!document.querySelector('.hi-bar'), null, 8000))) { fails.push('IT-26 no Party Settings in the head of the cards' + at); await o.ctx.close(); continue; }
    const shown = () => p.$eval('.hp-manage', (e) => !!e.offsetWidth);
    for (const whole of [false, true]) {
      const as = (whole ? ', the cards whole' : ', the cards short') + at;
      await p.evaluate((v) => { const b = document.querySelector('.hp-party [data-hs-act="expand"]'); if ((b.getAttribute('aria-pressed') === 'true') !== v) b.click(); }, whole);
      await p.waitForTimeout(200);
      if (await shown()) fails.push('IT-26 the party\'s controls stand with nobody asking' + as);
      const cut = await p.$eval('.hp-party > .hh-panel-head', (e) => [...e.children].filter((x) => x.offsetWidth).some((x, i, l) => i && x.getBoundingClientRect().left < l[i - 1].getBoundingClientRect().right - 1) || e.scrollWidth > e.clientWidth);
      if (cut) fails.push('IT-26 the head of the cards does not hold its presses' + as);
      await p.click('.hp-set-go');
      const b = await boxes(p, { panel: '.hp-manage', cards: '.hp-members', rule: '.hp-manage .hp-rule', out: '.hp-out', leave: '.hp-out [data-hs-act="leave"]', disband: '.hp-out [data-hs-act="disband"]', supplies: '.hp-manage > .hp-foot', ready: '.hp-manage > .hp-ready', plate: '.ht-bar' });
      if (!b.panel || !b.rule || !b.leave || !b.disband || !b.supplies) fails.push('IT-26 the panel lacks a part' + as + ': ' + JSON.stringify(b));
      else {
        if (over(b.panel, b.cards) || over(b.panel, b.plate) || b.panel.l < 0 || b.panel.t < 0 || b.panel.r > w || b.panel.b > h) fails.push('IT-26 the panel is not beside the cards, clear of the plate and on the screen' + as + ': ' + JSON.stringify(b));
        const last = Math.max(b.supplies.b, b.ready ? b.ready.b : 0);   // the Loadouts press stands under the supplies line: the ways out keep their gap from the lower of the two
        if (!(b.rule.b <= b.supplies.t && last < b.out.t && b.leave.t - last >= 16)) fails.push('IT-26 the ways out are not apart from the choices' + as + ': ' + JSON.stringify(b));
        const top = await p.evaluate((q) => { const e = document.elementFromPoint((q.l + q.r) / 2, (q.t + q.b) / 2); return !!e && !!e.closest('.hp-manage'); }, b.leave);
        if (!top) fails.push('IT-26 something lies on Leave Party' + as);
      }
      await shot(p, 'party-settings-' + w + 'x' + h + (whole ? '-whole' : '-short'));
      await p.keyboard.press('Escape');
      if (await shown()) fails.push('IT-26 Escape leaves the panel open' + as);
      await p.click('.hp-set-go'); await p.click('.hp-set-go');
      if (await shown()) fails.push('IT-26 the press does not shut its panel' + as);
    }
    await p.click('.hp-set-go');
    await p.mouse.click(w / 2, h / 2);
    if (await shown()) fails.push('IT-26 a press outside leaves the panel open' + at);
    if (o.errors.length) fails.push('IT-26 console errors: ' + o.errors.slice(0, 2).join(' | '));
    await o.ctx.close();
  }
}

/* THE FIGHT IN VIEW ON A SHORT PAGE (hunting review 2026-12-23 H169: at 1366x641, a 1366x768 laptop with its browser's bars, most of a party's fight stood behind the
   hunt bar or on the medallion): no zoom picked, the World draws the party one step out there; + and − step from that step at once and a pick stays. A tip that waits
   unseen for room pushed the World down by its own height. */
async function shortWorldRule({ fails, open, shot }) {
  const expose = (pg) => pg.route('**/src/app/world-pane.js*', async (q) => { const res = await q.fetch(); return q.fulfill({ response: res, body: (await res.text()).replace('    runtime.sync();\n', '    runtime.sync();\n    window.__world = runtime;\n') }); });
  /* a tip taller than either column from its first look, so it never stood anywhere: it waits where the page's own flow leaves it, under the hunt bar */
  const tall = (pg) => pg.addInitScript(() => document.addEventListener('DOMContentLoaded', () => { const e = document.createElement('style'); e.textContent = '.is-hunt-topbar > .hs-pointer { min-height: 200px; }'; document.head.append(e); }));
  const o = await open({ viewport: { width: 1366, height: 641 }, before: async (pg) => { await iron(pg); await expose(pg); await tall(pg); }, shippedFonts: true, mutateEnv: FOUR }), p = o.page;
  if (!o.up || !(await wait(p, () => { const w = window.__world && window.__world.stats(); return !!w && w.kind === 'hunt' && !!w.inset.medal && !!document.querySelector('.is-hunt-topbar > .hs-pointer'); }, null, 12000))) { fails.push('IT-22 no hunt with a World and a tip'); await o.ctx.close(); return; }
  const now = () => p.evaluate(() => { const s = window.__world.stats(), off = (d) => document.querySelector('.world-zoom [data-zoom="' + d + '"]').disabled; return 'x' + s.z + (off('1') ? '' : ' +') + (off('-1') ? '' : ' −'); });
  const comes = async (want, ms) => { const till = Date.now() + ms; let at; do { at = await now(); if (at === want) return at; await p.waitForTimeout(80); } while (Date.now() < till); return at; };
  const press = (d) => p.click('.world-zoom [data-zoom="' + d + '"]', { timeout: 3000 }).catch(() => {});
  const said = [await comes('x1 +', 4000)];
  await shot(p, 'short-world');
  /* the tip waits: the World stands where the hunt bar alone leaves it */
  const tip = await p.evaluate(() => { const box = (q) => document.querySelector(q).getBoundingClientRect(), host = document.querySelector('.hs-widget.is-hunt-topbar'), i = window.__world.stats().inset;
    return { waits: host.classList.contains('is-coach-waiting') && host.querySelector(':scope > .hs-pointer').offsetHeight > 0,
      moves: [i.top - host.getBoundingClientRect().bottom, i.left - box('[data-hs-widget="party"]').right, i.right - (innerWidth - box('[data-hs-widget="analyzer"]').left)].map(Math.round) }; });
  if (!tip.waits || tip.moves.some((v) => Math.abs(v) > 1)) fails.push('IT-22 a tip waits unseen, and the World is held in from the hunt bar, the Party and the Analyzer by, px: ' + JSON.stringify(tip));
  await p.setViewportSize({ width: 1366, height: 768 });
  said.push(await comes('x2 −', 5000));
  await p.setViewportSize({ width: 1366, height: 641 });
  said.push(await comes('x1 +', 5000));
  await press(1);
  said.push(await comes('x2 −', 900));
  await p.waitForTimeout(2200);   // past the auto zoom's hold: the pick stands
  said.push(await now());
  await press(-1);
  said.push(await comes('x1 +', 900));
  if (said.join(' | ') !== 'x1 + | x2 − | x1 + | x2 − | x2 − | x1 +') fails.push('IT-22 a party\'s zoom at 641, 768 and 641 px, after +, 2 s later and after −: ' + said.join(' | '));
  if (o.errors.length) fails.push('IT-22 console errors: ' + o.errors.slice(0, 2).join(' | '));
  await o.ctx.close();
}

/* A friend's hero slain while the party hunts on, and one with a twenty letter name: each card says "Slain" whole, and the killer's line is its hover
   (hunting review 2026-12-23 H144: "Killed by Banded Deserter" fell under the bars and the card said nothing). */
async function slainRule({ fails, open, shot }) {
  const o = await open({ ...VIEW, before: iron, oneHero: true, shippedFonts: true, mutateEnv: (e) => { FOUR(e); const m = e.party.members, at = new Date(e.server_now || Date.now()).toISOString();
    for (const i of [2, 3]) Object.assign(m[i], { hunting: false, unit: null, ended: { why: 'died', at } }); m[2].name = 'Bram';
    e.hunt = { ...e.hunt, tally: { ...(e.hunt.tally || {}), report: { v: 1, falls: [{ at: 60, from: 5, to: 0, pm: 0, monster: 'banded_deserter', name: 'Bram' }] } } }; } }), p = o.page;
  if (!o.up || !(await wait(p, () => document.querySelectorAll('.hp-m.is-card').length === 4 && !!document.querySelector('.hp-m.is-out'), null, 8000))) { await shot(p, 'slain-none'); fails.push('IT-19 no party with a slain friend'); await o.ctx.close(); return; }
  await p.evaluate(() => document.fonts.ready);
  await shot(p, 'slain-friend');
  const r = await p.evaluate(() => [...document.querySelectorAll('.hp-m.is-out')].map((li) => { const s = li.querySelector('.hp-state'), a = s.getBoundingClientRect(), b = li.querySelector('.hp-line').getBoundingClientRect();
    return { name: li.querySelector('.hp-name').textContent, says: s.textContent, tip: s.title, whole: s.scrollWidth <= s.clientWidth && a.bottom <= b.bottom + 1 && a.right <= b.right + 1 }; }));
  if (r.length !== 2 || r.some((x) => x.says !== 'Slain' || !x.whole) || r.find((x) => x.name === 'Bram').tip !== 'Slain by Banded Deserter') fails.push('IT-19 the slain read ' + JSON.stringify(r));
  if (o.errors.length) fails.push('IT-19 console errors: ' + o.errors.slice(0, 2).join(' | '));
  await o.ctx.close();
}

/* Seven suggested actions and a held task are more than 768 px hold: the suggestions give way, never the task. */
async function listRule({ fails, open, shot }) {
  const held = [{ place: 0, task: 'cellar_giant_rats', hunt: 'mill_cellar', monster: 'rat', kills: 4, target: 40, done: false }];
  const o = await open({ ...VIEW, before: iron, oneHero: true, shippedFonts: true, mutateEnv: (e) => { inTown(e); e.recruits = RECRUITS; e.tally = Object.assign({}, TALLY, { held }); } });
  if (!o.up || !(await wait(o.page, () => !!document.querySelector('.hk-tasks-go'), null, 6000))) { fails.push('IT-10 no Tasks icon in town'); await o.ctx.close(); return; }
  await o.page.evaluate(() => document.fonts.ready);
  await o.page.click('.hk-tasks-go');
  /* the town chores (company-chores.js) load lazily on the list's first open and re-patch the suggested actions when they arrive
     (iron-tasks.js suggestionsOf); until then only Recruit Heroes stands. networkidle returns at once if the page was already quiet,
     so wait on the re-patched list itself (more than the recruit-only row), then for the held task and the settle, so `short` is the
     list's full self, not its recruit-only first paint. If the chores never arrive the list stays short and IT-10 still goes red. */
  await wait(o.page, () => [...document.querySelectorAll('.hk-group.is-do li')].filter((l) => l.offsetHeight).length > 1, null, 12000);
  await wait(o.page, () => !!document.querySelector('.hk-tasks') && [...document.querySelectorAll('.hk-group.is-held li')].some((l) => l.offsetHeight) && [...document.querySelectorAll('.hk-group.is-do li')].some((l) => l.offsetHeight), null, 8000);
  await settled(o.page, ['.hk-tasks'], 8000);
  await shot(o.page, 'tasks-town');
  const read = () => o.page.$eval('.hk-tasks', (e) => { const body = e.querySelector('.hk-tasks-body'), end = body.getBoundingClientRect().bottom, task = [...e.querySelectorAll('.hk-group.is-held li')].filter((l) => l.offsetHeight).map((l) => l.getBoundingClientRect().bottom);
    return { rows: [...e.querySelectorAll('.hk-group.is-do li')].filter((l) => l.offsetHeight).map((l) => l.innerText.replace(/\s+/g, ' ')), more: (e.querySelector('.hk-group.is-do .hk-more') || {}).offsetHeight || 0, task: task.length === 1 && task[0] <= end + 1 }; });
  const short = await read();
  /* the Inventory pushes the list over the open Chat: it ends above the messages, and scrolls (first half hour 2026-12-23: the Rat King's row lay under them) */
  await o.page.keyboard.press('Enter');
  await settled(o.page, ['.hk-tasks', '[data-hs-win="chat"]'], 8000);
  await o.page.click('.hs-launchers [data-hs-open="inventory"]');
  await waitWin(o.page, 'inventory', 15000);
  await settled(o.page, ['.hk-tasks', '[data-hs-win="chat"]', '[data-hs-win="inventory"]'], 8000);
  await shot(o.page, 'tasks-chat-town');
  const b = await boxes(o.page, { tasks: '.hk-tasks', chat: '[data-hs-win="chat"]', bag: '[data-hs-win="inventory"]' }), beside = await read();
  if (!b.tasks || !b.chat || !b.bag || b.tasks.r > b.bag.l || b.tasks.l > b.chat.r) fails.push('IT-10 CONTROL: the list does not stand over the Chat beside the Inventory: ' + JSON.stringify(b));
  else if (b.tasks.b > b.chat.t || !beside.task) fails.push('IT-10 beside the Inventory the list runs under the Chat: ' + JSON.stringify([b.tasks, b.chat, beside]));
  await o.page.click('[data-hs-win="inventory"] [data-hs-close]');
  await wait(o.page, () => !document.querySelector('[data-hs-win="inventory"]:not(.is-leaving)'), null, 8000);
  await settled(o.page, ['.hk-tasks', '[data-hs-win="chat"]'], 8000);
  const back = await read();
  if (back.rows.length !== short.rows.length) fails.push('IT-10 back at its place the list stays short: ' + JSON.stringify(back));
  await o.page.setViewportSize({ width: 1920, height: 1080 });
  await settled(o.page, ['.hk-tasks'], 8000);
  const tall = await read();
  if (!short.task || short.rows.length < 2 || !short.more) fails.push('IT-10 at 768 the hunting task is under the fold: ' + JSON.stringify(short));
  if (!tall.task || tall.rows.length < 4) fails.push('IT-10 at 1080 the list holds suggestions back with room to spare: ' + JSON.stringify(tall));
  if (o.errors.length) fails.push('IT-10 console errors: ' + o.errors.slice(0, 2).join(' | '));
  await o.ctx.close();
}

/* the leader fell or left: its hunt is over, its seat kept, the other seat still in the Mill Cellar */
const homeFrom = (hunt) => ({ ...VIEW, before: iron, oneHero: true, shippedFonts: true, mutateEnv: (e) => { const p = e.party, h = e.hunt; inTown(e); e.tally = TALLY;
    e.hunt = Object.assign({}, h, { hunt_id: hunt, ended: true, session: { end_reason: 'left', preset: 0, ended_at: '2026-10-25T00:20:00Z', phase: 'ended' } });
    e.party = Object.assign(p, { id: '00000000-0000-4000-8000-0000000000aa', hunt, max: 4, hold_seat: null, invited: [], leader_seat: p.self_seat, members: p.members.map((m) => Object.assign(m, { hunting: m.seat !== p.self_seat })) }); } });
async function plateRule({ fails, open, shot }) {
  const o = await open(homeFrom('mill_cellar'));
  const read = () => o.page.evaluate(() => { const b = document.querySelector('.ht-bar'); return b ? [b.querySelector('.ht-name').textContent, ...[...b.querySelectorAll('.ht-tools > button')].filter((e) => e.offsetWidth).map((e) => e.innerText.trim().toLowerCase())].join(' | ') : 'no plate'; });
  /* its Report opens by itself; closed, the plate stays for the way back alone */
  if (await wait(o.page, () => !!document.querySelector('[data-hs-win="hunt-summary"] [data-hs-close]'), null, 8000)) await o.page.click('[data-hs-win="hunt-summary"] [data-hs-close]');
  if (!o.up || !(await wait(o.page, () => !!document.querySelector('.ht-bar .ht-name')?.textContent, null, 8000))) { fails.push('IT-12 no plate in town'); await o.ctx.close(); return; }
  await o.page.waitForTimeout(500);
  await shot(o.page, 'plate-town');
  const says = await read();
  if (says !== 'Party Hunting: Mill Cellar | report | rejoin party') fails.push('IT-12 the plate of a party still out reads ' + says);
  else {
    /* a window opened over it takes it along, or its name reads above that window's own (play 2026-12-23: "Party Hunting" over "Heroes" at 1366) */
    const seen = (want) => wait(o.page, (w) => getComputedStyle(document.querySelector('.ht-bar')).visibility === w, want, 3000);
    if (!(await openWin(o.page, 'o', 'characters'))) fails.push('IT-12 CONTROL: Heroes did not open');
    else {
      if (!(await seen('hidden'))) fails.push('IT-12 the plate reads above the window opened over it');
      await shot(o.page, 'plate-under');
      await o.page.keyboard.press('Escape');
      if (!(await seen('visible'))) fails.push('IT-12 the plate does not come back as the window closes');
    }
    await o.page.click('.ht-tools > [data-hs-act="way-back"]');
    for (let i = 0; i < 40 && !sent(o.s, 'hr_hunt_enter').length; i++) await o.page.waitForTimeout(100);
    const went = sent(o.s, 'hr_hunt_enter').map((c) => JSON.stringify(c.body));
    if (went.length !== 1 || !went[0].includes('mill_cellar')) fails.push('IT-12 Rejoin Party sent ' + went.join() + '; the plate says ' + (await read()) + ' ' + (await o.page.$eval('.ht-bar > .hh-intent-msg', (e) => e.textContent)));
  }
  if (o.errors.length) fails.push('IT-12 console errors: ' + o.errors.slice(0, 2).join(' | '));
  await o.ctx.close();
  /* knocked out of a climb the others go on with: the Tower takes nobody back in, so the plate offers no way back (played 2026-12-23: a press that did nothing) */
  const t = await open(homeFrom('the_burning_tower'));
  if (await wait(t.page, () => !!document.querySelector('[data-hs-win="hunt-summary"] [data-hs-close]'), null, 8000)) await t.page.click('[data-hs-win="hunt-summary"] [data-hs-close]');
  await wait(t.page, () => !!document.querySelector('.ht-bar .ht-name')?.textContent, null, 8000);
  await t.page.waitForTimeout(500);
  const climb = await t.page.evaluate(() => { const b = document.querySelector('.ht-bar'); return b ? [b.querySelector('.ht-name').textContent, ...[...b.querySelectorAll('.ht-tools > button')].filter((e) => e.offsetWidth).map((e) => e.innerText.trim().toLowerCase())].join(' | ') : 'no plate'; });
  await shot(t.page, 'plate-climb');
  if (climb !== 'Party Hunting: The Burning Tower | report') fails.push('IT-12 the plate of a party still climbing reads ' + climb);
  await t.ctx.close();
}

/* THE BOSS'S FRAME. `hp` of his 1,400 in the pose of a hunt on `hunt`; `won`: the server's count of his kills rose and his own drop is in the loot */
const KING = (e, hunt, kind, hp, won = 0) => { e.hunt = Object.assign({}, e.hunt, { hunt_id: hunt }); e.hunt.pose = Object.assign({}, e.hunt.pose, { units: e.hunt.pose.units.filter((u) => u.side === 'hero').concat({ u: 190, side: 'monster', kind, boss: true, x: 12, y: 8, hp, hp_max: 1400, alive: hp > 0 }) });
  e.entry_gates = { calls: { rat_king: { boss: 'rat_king', need: 10, have: 3 + won, ok: false, short: 7 - won } } };
  for (const v of ['hero', 'party']) e.hunt_analyzer[v].loot = won ? { rat_tail: 3, kingsgrate: 1 } : { rat_tail: 3 }; };
async function bossRule({ fails, open, shot }) {
  const o = await open({ ...VIEW, before: iron, shippedFonts: true, mutateEnv: (e) => { e.tally = TALLY; KING(e, 'millrace_sewer', 'rat_king', 1120); } });
  const read = () => o.page.evaluate(() => { const w = document.querySelector('[data-hs-widget="boss-bar"]'), q = document.querySelector('.hi-target:not(.hs-boss)'), b = w && w.querySelector('.hs-boss'); if (!b || !b.offsetHeight) return 'no boss';
    const words = [...b.querySelectorAll('*')].filter((e) => !e.childElementCount && e.textContent && e.offsetWidth).map((e) => e.textContent), marks = [...b.querySelectorAll('.hs-boss-mark')].filter((e) => e.offsetWidth).length, face = b.querySelector('.hi-target-face > img'), bar = b.querySelector('.hs-boss-track');
    return (b.matches('.hi-target') ? 'framed ' : 'bare ') + (face ? face.getAttribute('src').split('/').pop() + ' ' : '') + words.join(' | ') + (bar.offsetHeight && !bar.textContent ? ' | an empty bar' : '') + (marks ? ' | ' + marks + ' lines' : '') + (q && q.offsetHeight ? ', and a target' : ''); });
  if (!o.up || !(await wait(o.page, () => !!document.querySelector('[data-hs-widget="boss-bar"] .hs-boss')?.offsetHeight, null, 8000))) { fails.push('IT-13 no boss on screen'); await o.ctx.close(); return; }
  await o.page.evaluate(() => document.fonts.ready);
  await o.page.waitForTimeout(500);
  await shot(o.page, 'boss');
  const says = await read(), at = await boxes(o.page, { boss: '.hs-boss', slat: '.hi-slat' });
  if (says !== 'framed rat_king.png Rat King | Boss · Level ' + shownLevelOf(MONSTERS.rat_king) + ' | 1,120 / 1,400') fails.push('IT-13 the Rat King reads ' + says);
  if (!at.boss || !at.slat || at.boss.t - at.slat.b !== 8) fails.push('IT-13 he is not where the target stood, 8 px under the plate: ' + JSON.stringify(at));
  /* every boss there is, in the three languages */
  const all = Object.values(MONSTERS).filter((m) => m.boss).flatMap((m) => [EN, PT, PL].map((w) => [m.name, w.boss_level.replace('{n}', shownLevelOf(m))]));
  const cut = await o.page.$eval('.hs-boss', (b, l) => { const n = b.querySelector('.hi-target-name'), v = b.querySelector('.hi-target-lv'), was = [n.textContent, v.textContent];
    const out = l.filter(([name, level]) => { n.textContent = name; v.textContent = level; return n.scrollWidth > n.clientWidth; }).map((x) => x.join(', ')); [n.textContent, v.textContent] = was; return out; }, all);
  if (all.length < 30 || cut.length) fails.push('IT-13 of ' + all.length + ' the frame cuts ' + cut.slice(0, 3).join(' | '));
  const next = async (...a) => { const was = o.s.env; o.s.env = clone(was); KING(o.s.env, ...a); await pushEnvelope(o.page, o.s); await o.page.waitForTimeout(700); const said = await read(); o.s.env = was; return said; };
  const dead = await next('millrace_sewer', 'rat_king', 0, 1);
  await shot(o.page, 'boss-fell');
  if (dead !== 'framed rat_king.png Rat King | Defeated | Wins: 4 | Dropped: Kingsgrate') fails.push('IT-13 killed he reads ' + dead);
  const called = [await next('millrace_sewer_called', 'rat_king_called', 560), await next('millrace_sewer_called', 'rat_king_called', 280)].join(' // '), lv = 'framed rat_king.png The Rat King | Boss · Level ' + shownLevelOf(MONSTERS.rat_king) + ' | ';
  if (called !== lv + '560 / 1,400 | Adds incoming | 2 lines // ' + lv + '280 / 1,400 | Enraged | 2 lines') fails.push('IT-13 past his lines he reads ' + called);
  if (o.errors.length) fails.push('IT-13 console errors: ' + o.errors.slice(0, 2).join(' | '));
  await o.ctx.close();
  const off = await open({ ...VIEW, mutateEnv: (e) => KING(e, 'millrace_sewer', 'rat_king', 1120) });
  await wait(off.page, () => !!document.querySelector('[data-hs-widget="boss-bar"] .hs-boss')?.offsetHeight, null, 8000);
  const live = await off.page.$eval('[data-hs-widget="boss-bar"]', (e) => e.innerText.replace(/\s+/g, ' ').trim() + (e.querySelector('.hi-target, .hs-boss-hp') ? ' in the frame' : '')).catch(() => 'nothing');
  if (live !== 'Rat King 80%') fails.push('IT-13 the switch off, the bar reads ' + live);
  await off.ctx.close();
}

/* ITEM DETAILS stands beside the Inventory, outside its box: the notices stand clear of both, or wait until it closes (hunting review H87) */
const NEWS = (e) => { e.party_notices = ['Orla', 'Una', 'Bryn'].map((who, i) => ({ id: '22222222-0000-4000-8000-00000000000' + i, kind: 'declined', who })); };
async function detailsRule({ fails, open, shot }) {
  for (const [where, size] of [['town', [1366, 768]], ['a hunt', [1366, 768]], ['town', [1920, 1080]]]) {
    const at = where + ' at ' + size[0], o = await open({ viewport: { width: size[0], height: size[1] }, before: iron, oneHero: true, mutateEnv: (e) => { if (where === 'town') inTown(e); NEWS(e); } });
    const list = '.hs-widget.is-alerts .hw-alert-list', read = () => o.page.evaluate((q) => { const e = document.querySelector(q), r = e && e.getBoundingClientRect(); if (!r || !r.height || getComputedStyle(e).visibility === 'hidden') return 'waits';
      const hit = [...document.querySelectorAll('.hs-win:not(.is-leaving), .iv-item.is-on')].filter((w) => { const b = w.getBoundingClientRect(); return b.width && r.left < b.right && b.left < r.right && r.top < b.bottom && b.top < r.bottom; }).map((w) => w.getAttribute('data-hs-win') || 'item details');
      return 'stands' + (hit.length ? ' over ' + hit.join() : ''); }, list);
    if (!o.up || !(await wait(o.page, (q) => document.querySelectorAll(q + ' > *').length > 1, list, 8000))) { fails.push('IT-14 no notices in ' + at); await o.ctx.close(); continue; }
    const wide = where === 'town' && size[0] === 1366 ? 'waits' : 'stands';
    /* a slow machine places the notices late: the answer is the one that is right within 6 s, or whatever stands then */
    const settled = async (aim) => { await o.page.waitForTimeout(500); for (let i = 0; i < 55 && (await read()) !== aim; i++) await o.page.waitForTimeout(100); return read(); };
    const free = await settled('stands');
    await o.page.keyboard.press('b');
    await wait(o.page, () => !!document.querySelector('[data-hs-win="inventory"] .hw-pocket[data-item]')?.offsetWidth, null, 6000);
    const bag = await settled('stands');
    await o.page.click('[data-hs-win="inventory"] .hw-pocket[data-item]', { timeout: 3000 }).catch(() => {});
    const shown = await wait(o.page, () => !!document.querySelector('.iv-item.is-on')?.offsetWidth, null, 6000);
    await settled(wide);
    /* narrow for one moment as the window opened, its lines wrap taller: it must not stay hidden where its full width has room */
    await o.page.evaluate(() => { document.querySelector('.hs-widget.is-alerts').style.setProperty('--hs-alert-w', '260px'); window.dispatchEvent(new Event('resize')); });
    const item = await settled(wide);
    const room = item === wide ? '' : ' (' + await o.page.evaluate(() => { const at = (q) => { const r = document.querySelector(q)?.getBoundingClientRect(); return r ? Math.round(r.top) + ' to ' + Math.round(r.bottom) : 'none'; };
      return 'Item Details ' + at('.iv-item.is-on') + ', Inventory ' + at('[data-hs-win="inventory"]') + ': ' + (document.querySelector('.iv-item.is-on')?.innerText || '').replace(/\s+/g, ' '); }) + ')';
    /* the same screen, placed again: the same answer every time ("2 more" was counted in its height only while it showed, so it left at every other pass) */
    const again = [];
    for (let i = 0; i < 4 && item === wide; i++) { await o.page.evaluate(() => window.dispatchEvent(new Event('resize'))); await o.page.waitForTimeout(250); again.push(await read()); }
    if (again.some((x) => x !== wide)) fails.push('IT-14 the notices in ' + at + ' beside Item Details, placed again and again: ' + again.join(' | ') + ', want ' + wide + ' each time');
    await shot(o.page, 'details-' + where.replace('a ', '') + '-' + size[0]);
    await o.page.keyboard.press('Escape');
    const says = [free, bag, item, await settled('stands')].join(' | '), want = ['stands', 'stands', wide, 'stands'].join(' | ');
    if (!shown || says !== want) fails.push('IT-14 the notices in ' + at + ', alone, beside the Inventory, beside Item Details and after it' + (shown ? '' : ' (which never came)') + ': ' + says + room + ', want ' + want);
    await o.ctx.close();
  }
}

/* a phone draws no skin (ui-skin.js), and the strip is mounted once: its parts go back where the live strip made them */
async function handRule({ fails, open }) {
  const o = await open({ ...VIEW, before: iron, shippedFonts: true, mutateEnv: (e) => { e.tally = TALLY; e.hunt.hunt_id = 'millrace_sewer'; } }), p = o.page;
  if (!o.up || !(await wait(p, (go) => !!document.querySelector('.hi-analyzer .ha-tabs') && !!document.querySelector(go) && !!document.querySelector('.ht-bar') && !!document.querySelector('.hi-dock-c'), GO, 8000))) { fails.push('IT-15 no hunt on screen'); await o.ctx.close(); return; }
  await p.waitForTimeout(900);
  const drag = async (from, to) => { await p.mouse.move(from.x, from.y); await p.mouse.down(); await p.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, { steps: 4 }); await p.mouse.move(to.x, to.y, { steps: 4 }); await p.mouse.up(); await p.waitForTimeout(400); };
  /* a drag from the hunt's plate across to the action bar, on no handle */
  const plate = await p.$eval('.ht-bar', (e) => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  await drag(plate, { x: 700, y: 740 });
  const said = await p.evaluate(() => String(document.getSelection()).trim().slice(0, 60));
  if (said) fails.push('IT-15 a drag over the HUD selects ' + JSON.stringify(said));
  await p.keyboard.press('Enter');
  const chat = await p.$eval('[data-hs-win="chat"] .hs-win-body', (e) => getComputedStyle(e).userSelect).catch(() => 'no Chat');
  if (chat !== 'text') fails.push('IT-15 Chat\'s lines read user-select ' + chat);
  await p.keyboard.press('Escape');
  /* the Analyzer out to the middle and home again */
  const at = () => boxes(p, { analyzer: '[data-hs-widget="analyzer"]', right: '.hs-launchers', handle: '[data-hs-widget="analyzer"] [data-hs-wdrag]' });
  const first = await at(), grab = { x: first.handle.l + 30, y: first.handle.t + 8 };
  await drag(grab, { x: grab.x - 420, y: grab.y + 160 });
  const out = await at();
  if (Math.abs(out.analyzer.l - first.analyzer.l) < 200) fails.push('HARNESS IT-15 the Analyzer did not move: ' + JSON.stringify(out));
  await drag({ x: out.handle.l + 30, y: out.handle.t + 8 }, { x: grab.x + 6, y: grab.y - 7 });
  const home = await at();
  if (over(home.analyzer, home.right) || home.analyzer.l !== first.analyzer.l || home.analyzer.t !== first.analyzer.t) fails.push('IT-15 back in its corner the Analyzer stands ' + JSON.stringify(home) + ', at first ' + JSON.stringify(first));
  /* each dock icon's name, where it is drawn: over none of the icons */
  const lies = await p.$$eval('.hi-dock-c > .hs-launch', (l) => { const box = l.map((e) => e.getBoundingClientRect());
    return l.map((e, i) => { const s = getComputedStyle(e, '::before'), r = box[i], b = r.bottom - parseFloat(s.bottom), right = r.right - parseFloat(s.right), w = parseFloat(s.width) + 18, h = parseFloat(s.height) + 8, q = { l: right - w, r: right, t: b - h, b };
      const on = box.findIndex((x) => q.l < x.right && x.left < q.r && q.t < x.bottom && x.top < q.b); return on < 0 && q.r <= innerWidth && q.t > 0 ? null : e.getAttribute('data-tip') + ' at ' + [q.l, q.t, q.r, q.b].map(Math.round) + ' on ' + (on < 0 ? 'no icon' : l[on].getAttribute('data-tip')); }).filter(Boolean); });
  if (lies.length) fails.push('IT-15 a dock name lies on another icon: ' + lies.join(' | '));
  if ((await p.$$('.hi-dock-c')).length < 5) fails.push('HARNESS IT-15 the dock has one row');
  if (o.errors.length) fails.push('IT-15 console errors: ' + o.errors.slice(0, 2).join(' | '));
  await o.ctx.close();
}

async function heroKeyRule({ fails, open }) {
  const o = await open({ ...VIEW, before: iron, mutateEnv: (e) => { inTown(e); e.hero_slots = [0, 1]; e.account = { ...e.account, max_concurrent: 4 }; }, each: (e, slot) => { e.name = ['Aldric', 'Dinah'][slot] || e.name; delete e.party; } }), p = o.page;
  if (!o.up || !(await wait(p, () => document.querySelectorAll('.it-heroes .char-tab .it-face').length === 2, null, 9000))) { fails.push('IT-32 no two heroes in the row'); await o.ctx.close(); return; }
  const on = () => p.evaluate(() => document.querySelector('.char-tab.is-shown .char-tab-name').textContent + ' ' + !!document.querySelector('[data-hs-win="inventory"]:not(.is-leaving)'));
  const to = async (keys, want) => { await p.keyboard.press(keys); await wait(p, (n) => document.querySelector('.char-tab.is-shown .char-tab-name').textContent === n, want, want ? 5000 : 500); await wait(p, () => !!document.querySelector('[data-hs-win="inventory"]:not(.is-leaving)'), null, 3000); await p.waitForTimeout(500); return on(); };   // the open window comes back about a second after the hero
  await openWin(p, 'b', 'inventory');
  const tips = await p.$$eval('.it-heroes .it-face', (l) => l.map((e) => e.title.split('\n')[0]));
  const read = [await to('Shift+Digit2', 'Dinah'), await to('Digit1', ''), await to('Shift+Digit1', 'Aldric')];
  await p.evaluate(() => { const i = document.createElement('input'); i.id = 'it32'; document.body.append(i); i.focus(); });
  read.push(await to('Shift+Digit2', ''));
  /* a window over the others keeps the hero it was opened for */
  await p.evaluate(() => { const i = document.getElementById('it32'); i.remove(); const w = document.createElement('div'); w.className = 'hs-win'; w.setAttribute('data-hs-win', 'configure-action'); document.querySelector('[data-hs-win="inventory"]').parentElement.append(w); });
  const held = await to('Shift+Digit2', '');
  if (held !== 'Aldric true') fails.push('IT-32 Shift+2 under an open Configure Action shows ' + held);
  if (read.join('|') !== 'Dinah true|Dinah true|Aldric true|Aldric true') fails.push('IT-32 Shift+2, 1, Shift+1, then Shift+2 in a field show ' + JSON.stringify(read));
  if (!/^Aldric.*\(Shift\+1\)$/.test(tips[0]) || !/^Dinah.*\(Shift\+2\)$/.test(tips[1])) fails.push('IT-32 the heroes\' hovers read ' + JSON.stringify(tips));
  await o.ctx.close();
}
/* IT-33 with a full party of friends: three own heroes at home and no room for their cards, so each takes one line and the four seats stay whole */
async function crowdRule({ fails, open, shot }) {
  const o = await open({ ...VIEW, before: iron, shippedFonts: true, mutateEnv: (e) => { WITH_FRIENDS(e); e.hero_slots = [0, 1, 2, 3]; e.account = { ...e.account, max_concurrent: 4 }; }, each: (e, slot) => {
    e.name = ['Aldric', 'Dinah', 'Corliss', 'Wolframbartholomewed'][slot]; if (!slot) return; inTown(e); delete e.party_members; delete e.party_people; } }), p = o.page;
  if (!o.up || !(await wait(p, () => document.querySelectorAll('.hp-members .hp-m').length === 4 && document.querySelectorAll('.hp-else > li').length === 3, null, 9000))) { fails.push('IT-33 no full party with three heroes at home'); await o.ctx.close(); return; }
  await p.waitForTimeout(700);
  await shot(p, 'your-heroes-full-party');
  const r = await p.evaluate(() => { const b = document.querySelector('.hp-party .hh-panel-body').getBoundingClientRect(), bar = document.querySelector('.hi-bar').getBoundingClientRect();
    const out = (q) => [...document.querySelectorAll(q)].filter((e) => { const x = e.getBoundingClientRect(); return x.bottom > b.bottom + 1 || x.bottom > bar.top; }).length;
    return { seats: out('.hp-members .hp-m'), own: out('.hp-else > li'), cut: [...document.querySelectorAll('.hp-else :is(.hp-name, .hp-fell-now)')].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent) }; });
  if (r.seats || r.own || r.cut.length) fails.push('IT-33 with a full party a card is cut: ' + JSON.stringify(r));
  await o.ctx.close();
}
/* IT-33: the hunt's hero has two at home, one at a job and one idle */
async function elsewhereRule({ fails, open, shot }) {
  const job = (e) => ({ id: 'j33', recipe: 'meal_b0', name: 'Cook Shrimp', face: 'cooked_shrimp', trade: 'cooking', count: 200, amount: 200, fee: 0, started_at: e.now, ends_at: new Date(Date.parse(e.now) + 163.5 * 60000).toISOString() });
  const o = await open({ ...VIEW, before: iron, mutateEnv: (e) => { e.hero_slots = [0, 1, 2]; e.account = { ...e.account, max_concurrent: 4 }; }, each: (e, slot) => {
    e.name = ['Aldric', 'Dinah', 'Corliss'][slot] || e.name;
    if (!slot) return;
    inTown(e); delete e.party_members;
    if (slot === 1) e.trade_jobs = { ...e.trade_jobs, job: job(e) };
  } }), p = o.page;
  if (!o.up || !(await wait(p, () => document.querySelectorAll('.hp-else > li').length === 2 && !!document.querySelector('.ht-bar'), null, 9000))) {
    fails.push('IT-33 the two heroes at home are not listed in the hunt: ' + await p.evaluate(() => (document.querySelector('.hp-party') || document.body).innerText.slice(0, 300))); await o.ctx.close(); return; }
  await p.waitForTimeout(600);
  await shot(p, 'your-heroes-in-a-hunt');
  const r = await p.evaluate(() => { const box = (q) => document.querySelector(q).getBoundingClientRect(), all = box('.hp-else'), says = (li, q) => li.querySelector(q).textContent;
    return { head: document.querySelector('.hp-your').getClientRects().length > 0, rows: [...document.querySelectorAll('.hp-else > li')].map((li) => [says(li, '.hp-name'), says(li, '.hp-fell-now'), says(li, '.hp-state')].join(' / ')),
      under: all.top >= box('.hp-members').bottom, clear: all.bottom <= box('.hb-bar').top, seat: [...document.querySelectorAll('.hp-members .hp-name')].map((e) => e.textContent) }; });
  if (!r.head || !r.under || !r.clear) fails.push('IT-33 Your Heroes does not stand under the cards and over the action bar: ' + JSON.stringify(r));
  if (r.rows.length !== 2 || !/^Dinah \/ Working: Cook Shrimp \/ 2h 4\dm$/.test(r.rows[0]) || r.rows[1] !== 'Corliss / In Town / ') fails.push('IT-33 the heroes at home read ' + JSON.stringify(r.rows));
  await p.click('.hp-else > li:first-child .hp-name');
  if (!(await wait(p, () => { const b = document.querySelector('.char-tab.is-shown'); return !!b && b.getAttribute('data-slot') === '1'; }, null, 5000))) fails.push('IT-33 a press on Dinah does not show her');
  await p.waitForTimeout(700);
  if (await p.evaluate(() => { const e = document.querySelector('.hp-else'); return !!e && e.getClientRects().length > 0; })) fails.push('IT-33 in town the list still stands');
  if (o.errors.length) fails.push('IT-33 console errors: ' + o.errors.slice(0, 2).join(' | '));
  await o.ctx.close();
}
async function keysRule({ fails, open }) {
  const o = await open({ ...VIEW, before: iron, oneHero: true, mutateEnv: inTown }), p = o.page;
  if (!o.up) { fails.push('IT-16 the page did not mount'); await o.ctx.close(); return; }
  await p.waitForTimeout(600);
  const shown = () => p.evaluate(() => [...document.querySelectorAll('.hs-win:not(.is-leaving)')].map((w) => w.getAttribute('data-hs-win')).filter((id) => id !== 'chat').sort().join());
  const sign = () => p.evaluate(() => { const b = document.querySelector('[data-hs-win="shop"] .hw-tab[aria-selected="true"]'); return b ? b.getAttribute('data-tab') : null; });
  const press = async (key, want) => { await p.evaluate(() => { const a = document.activeElement; if (a && a.blur) a.blur(); }); await p.keyboard.press(key); await wait(p, (w) => [...document.querySelectorAll('.hs-win:not(.is-leaving)')].map((x) => x.getAttribute('data-hs-win')).filter((id) => id !== 'chat').sort().join() === w, want, 4000); await p.waitForTimeout(500); };
  await press('v', 'shop');
  await wait(p, () => !!document.querySelector('[data-hs-win="shop"] .hw-tab[aria-selected="true"]'), null, 4000);
  await press('r', 'shop');
  if (await shown() !== 'shop' || await sign() !== 'services') fails.push('IT-16 R over the open Shop shows ' + await shown() + ' on ' + await sign());
  await press('r', '');
  if (await shown() !== '') fails.push('IT-16 R again leaves ' + await shown() + ' open');
  await press('t', 'inventory,storage');
  if (await shown() !== 'inventory,storage') fails.push('IT-16 T opens ' + await shown());
  await press('t', '');
  if (await shown() !== '') fails.push('IT-16 T again leaves ' + await shown() + ' open');
  /* a bag the player opened first is theirs: T shuts Storage alone */
  await press('b', 'inventory');
  await press('t', 'inventory,storage');
  await press('t', 'inventory');
  if (await shown() !== 'inventory') fails.push('IT-16 T beside a bag that stood open leaves ' + (await shown() || 'nothing'));
  /* the note a locked window's key answers with calls it by the title it will carry (hunting review H99) */
  const note = await p.evaluate(async () => { const q = new URL(document.querySelector('link[rel="modulepreload"]').href).search; const m = await import('/src/shell/key-locked.js' + q); m.lockedKeyNote(document, { id: 'hunt-summary', label: 'Hunt Summary' }); return (document.querySelector('.hs-key-note') || {}).textContent || ''; });
  if (!/^Hunt Report\s*Unlocks at Level 4$/.test(note)) fails.push('IT-16 the locked Hunt Report\'s key says ' + JSON.stringify(note));
  if (o.errors.length) fails.push('IT-16 console errors: ' + o.errors.slice(0, 2).join(' | '));
  await o.ctx.close();
}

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

/* Six heroes in the row at 1366, two of them a friend's (hunting review 12-23 H127: "Din…", "Sa…", and each Stamina ran into the next hero). The account here has
   one hero open, so its other three are copies of that one, put in the row before it is measured. */
async function friendRule({ fails, open, shot }) {
  const o = await open({ ...VIEW, before: iron, oneHero: true, shippedFonts: true, mutateEnv: (e) => { const m = e.party.members; inTown(e);
    e.name = 'Dinah'; e.party = { id: '00000000-0000-4000-8000-0000000000aa', hunt: null, max: 4, open: true, hold_seat: null, invited: [], self: 2, leader: 1, self_seat: 1, leader_seat: 0,
      members: ['Bartholomew Ashgrove', 'Dinah', 'Alaric'].map((name, seat) => ({ ...m[1], name, seat, unit: seat + 1, level: 10, hunting: false, hero_slot: 0 })) }; } });
  const p = o.page;
  if (!o.up || !(await wait(p, (go) => document.querySelectorAll('.it-heroes .is-ally').length === 2 && !!document.querySelector('.it-heroes .it-face') && !!document.querySelector(go), GO, 8000))) { fails.push('IT-17 no friend\'s heroes in the top bar'); await o.ctx.close(); return; }
  await p.evaluate(() => document.fonts.ready);
  const read = (more) => p.evaluate(async (names) => {
    const host = document.querySelector('.char-strip'), own = [...host.querySelectorAll('.char-tab-row')].find((li) => li.querySelector('.it-face'));
    for (const name of names) { const li = own.cloneNode(true); li.querySelector('.char-tab-name').textContent = name; own.parentElement.append(li); }
    host.style.width = host.offsetWidth - 1 - names.length + 'px';   // another size each time, so the row is fitted again
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 0))));
    const box = (e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect(); };
    const heroes = [...host.querySelectorAll('.char-tab-row')].map((li) => {
      const edge = li.getBoundingClientRect().right, line = [...li.querySelectorAll('.it-stam, .char-tab-doing')].find((e) => e.offsetWidth), name = li.querySelector('.char-tab-name');
      return { name: name.textContent, cut: name.scrollWidth > name.clientWidth, ally: li.classList.contains('is-ally'), line: line ? line.textContent : '', out: Math.round(Math.max(line ? box(line).right : 0, name.getBoundingClientRect().right) - edge), w: Math.round(li.getBoundingClientRect().width) };
    });
    const row = host.querySelector('.it-heroes').getBoundingClientRect(), place = host.querySelector('.char-place').getBoundingClientRect(), last = heroes.length && [...host.querySelectorAll('.char-tab-row')].pop().getBoundingClientRect();
    host.style.width = '';
    return { heroes, over: Math.round(row.right - place.left), spill: Math.round(last.right - row.right) };
  }, more);
  const three = await read([]);
  if (three.heroes.length !== 3 || three.heroes.some((h) => h.cut || h.out > 0) || three.heroes.filter((h) => h.line === 'Level 10, in town').length !== 2) fails.push('IT-17 three heroes with room read ' + JSON.stringify(three.heroes));
  const six = await read(['Liss', 'Sable', 'Ida']);
  await shot(p, 'top-friend');
  const own = six.heroes.filter((h) => !h.ally), ally = six.heroes.filter((h) => h.ally);
  if (own.length !== 4 || own.some((h) => h.cut || h.out > 0 || !/\dh/.test(h.line))) fails.push('IT-17 the player\'s own heroes at 1366 read ' + JSON.stringify(own));
  if (ally.length !== 2 || ally.some((h) => h.out > 0 || h.line !== 'Level 10') || ally.find((h) => h.name === 'Alaric').cut) fails.push('IT-17 the friend\'s heroes at 1366 read ' + JSON.stringify(ally));
  if (six.over > 0 || six.spill > 0) fails.push('IT-17 the row of six runs past its frame or onto the place: ' + six.spill + ' and ' + six.over + ' px');
  if (o.errors.length) fails.push('IT-17 console errors: ' + o.errors.slice(0, 2).join(' | '));
  await o.ctx.close();
}

/* IT-22 THE PAGE TURNS WITH THE PICTURE (hunting review H105): for up to two seconds after Start Hunt the hunt's panels stood over the town */
async function turnRule({ fails, open, shot }) {
  let held = false, hunt = null;
  const late = async (pg) => { await iron(pg); await pg.route(/assets\/world\/.*\.png/, async (r) => { if (held) await new Promise((ok) => setTimeout(ok, 900)); await r.continue().catch(() => {}); }); };
  const o = await open({ ...VIEW, before: late, oneHero: true, mutateEnv: (e) => { hunt = clone({ hunt: e.hunt, hunt_analyzer: e.hunt_analyzer, hunt_track: e.hunt_track, hunt_events: e.hunt_events, state: e.state }); inTown(e); e.tally = TALLY; } });
  const go = '[data-hs-win="hunts"] [data-hs-act="enter"]';
  if (!o.up || !(await openWin(o.page, 'h', 'hunts')) || !(await wait(o.page, (q) => { const b = document.querySelector(q); return !!b && !b.disabled; }, go, 6000))) { fails.push('IT-22 CONTROL: no Start Hunt to press'); await o.ctx.close(); return; }
  await o.page.waitForTimeout(500);
  /* a ground that never loads: the panels come all the same, late */
  const never = await o.page.evaluate(async () => {
    const { createSceneTurn, COMING_MAX_MS } = await import('/src/world/scene-turn.js'), panel = document.createElement('div'), names = [], out = [];
    let at = 1;
    const turn = createSceneTurn({ panel, name: (sc) => names.push(sc.kind), onScene: () => names.push('panels'), now: () => at });
    turn.aim('town'); turn.route({ kind: 'town' });
    for (const t of [1, COMING_MAX_MS, COMING_MAX_MS + 1]) { at = t; turn.aim('hunt'); out.push(panel.hasAttribute('data-coming')); }
    return out.concat(names).join();
  });
  if (never !== 'true,true,false,town,panels') fails.push('IT-22 a ground that never loads keeps the hunt\'s panels away: ' + never);
  o.s.onCall = (name) => { if (name === 'hr_hunt_enter') { Object.assign(o.s.env, clone(hunt)); held = true; } };
  await o.page.evaluate(async () => {
    const L = window.__turn = [], small = document.createElement('canvas'), g = small.getContext('2d', { willReadFrequently: true }), seen = (q) => { const e = document.querySelector(q); return !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden'; };
    small.width = 16; small.height = 9;
    const picture = () => { g.drawImage(document.querySelector('.world-canvas'), 0, 0, 16, 9); return [...g.getImageData(0, 0, 16, 9).data].reduce((n, x) => n + x, 0) / 576; };
    /* the town as it stands once it is all drawn: on a slow machine it was still coming, and its own last squares read as the ground */
    let town = picture();
    for (let same = 0, n = 0; same < 6 && n < 80; n++) { await new Promise((k) => { setTimeout(k, 250); }); const now = picture(); same = Math.abs(now - town) < 2 ? same + 1 : 0; town = now; }
    const look = () => {
      const w = document.querySelector('[data-hs-win="hunts"]:not(.is-leaving)');
      L.push({ on: Math.abs(picture() - town) > 12, panels: seen('.ht-bar'), strip: seen('.char-strip'), page: w ? [...w.querySelectorAll('[data-hs-act]')].map((b) => b.dataset.hsAct).filter((x) => /leave|home/.test(x)).join() + '/' + Math.round(w.getBoundingClientRect().height) : 'shut' });
      if (L.length < 600) requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  await o.page.click(go);
  await o.page.waitForTimeout(700);
  await shot(o.page, 'turn-waits');
  if (!(await wait(o.page, () => window.__turn.some((x) => x.on && x.panels), null, 9000))) fails.push('IT-22 the hunt never comes on screen');
  await o.page.waitForTimeout(500);
  await shot(o.page, 'turn-done');
  const log = await o.page.evaluate(() => window.__turn), waits = log.filter((x) => !x.on), pages = [...new Set(waits.map((x) => x.page))];
  if (waits.length < 20) fails.push('IT-22 CONTROL: the ground was there at once (' + waits.length + ' frames)');
  const early = waits.filter((x) => x.panels).length, bare = waits.filter((x) => !x.strip).length, last = log.filter((x) => x.on && (!x.panels || x.strip)).length;
  if (early || bare) fails.push('IT-22 over the town the hunt\'s panels stand for ' + early + ' frames, and the heroes are gone for ' + bare);
  if (last > 1) fails.push('IT-22 the hunt stands without its panels for ' + last + ' frames');
  if (pages.length !== 1 || !log.length || log[log.length - 1].page !== 'shut') fails.push('IT-22 Hunts does not wait as the press left it, then close: ' + pages.join(' | ') + ', at the end ' + (log[log.length - 1] || {}).page);
  if (o.errors.length) fails.push('IT-22 console errors: ' + o.errors.slice(0, 2).join(' | '));
  await o.ctx.close();
}

/* IT-23 A SCREEN OF 1280 x 720: the bar ran 40 px under the menu and over the loot list's corner (hunting review H159) */
async function smallRule({ fails, open, shot }) {
  for (const [where, env] of [['in town', WORKDAY(5400000, 36000000)], ['in a hunt', FOUR]]) {
    /* a tank: the bar's last slot carries its longest heading, Whetstone */
    const o = await open({ viewport: { width: 1280, height: 720 }, before: iron, oneHero: true, shippedFonts: true, mutateEnv: (e) => { env(e); e.hunt_settings.role = 'tank'; } });
    if (!o.up || !(await wait(o.page, () => !!document.querySelector('.hi-bar .hb-slot') && !!document.querySelector('.hi-dock'), null, 8000))) { fails.push('IT-23 no action bar ' + where); await o.ctx.close(); continue; }
    await o.page.evaluate(() => document.fonts.ready);
    await o.page.waitForTimeout(900);
    await shot(o.page, 'small-' + where.split(' ').pop());
    const b = await boxes(o.page, { bar: '.hi-bar', dock: '.hi-dock', feed: '.hi-feed', party: '[data-hs-widget="party"]', stats: '.hi-analyzer' });
    const met = ['dock', 'feed', 'party', 'stats'].filter((k) => over(b.bar, b[k]));
    if (!b.bar || !b.dock || !inside(b.bar, 1280) || met.length) fails.push('IT-23 ' + where + ' the action bar meets ' + (met.join() || 'the edge') + ': ' + JSON.stringify(b));
    if (where === 'in a hunt' && !b.feed) fails.push('IT-23 CONTROL: no loot list ' + where);
    const cut = await o.page.evaluate(([faces, longArm]) => {
      const lock = document.querySelector('.hb-slot > .hi-lock'), [word, , level] = lock.children, q = lock.getBoundingClientRect.bind(lock);
      lock.parentElement.classList.add('st-lock');
      return faces.filter(([w, lv]) => { word.textContent = w; level.textContent = lv; lock.classList.toggle('is-arm', !lv); lock.classList.toggle('is-long', w.length > longArm); const b = q();
        const r = [...lock.children].filter((e) => e.getClientRects().length).map((e) => e.getBoundingClientRect());
        return r.length < (lock.classList.contains('is-long') && !lv ? 1 : 2) || r.some((e) => e.left < b.left - 0.5 || e.right > b.right + 0.5 || e.top < b.top - 0.5 || e.bottom > b.bottom + 0.5); }).map(([w, lv]) => w + ' ' + lv);
    }, [Object.keys(HUD_EN).filter((k) => /^(sk|arm)_/.test(k)).map((k) => [HUD_EN[k], k.startsWith('sk_') ? '20' : '']), LONG_ARM]);
    if (cut.length) fails.push('IT-23 ' + where + ' a locked slot cuts ' + cut.join());
    await slimAt(o, where, fails, shot);
    if (o.errors.length) fails.push('IT-23 console errors: ' + o.errors.slice(0, 2).join(' | '));
    await o.ctx.close();
  }
}
/* ...and under 1280 px (a browser on half a screen; town review T158, T159): the menu is one row over the bar's right half with its three words, the
   whole bar on the screen, Stamina clear of the players online, the purse off the ground's name; a board over the menu makes it wait; 1280 as it was */
const SLIM = [[1279, 720], [1100, 700], [1024, 768], [955, 936]];
async function slimAt({ page }, where, fails, shot) {
  const wide = await boxes(page, { dock: '.hi-dock', bar: '.hi-bar' }), hunt = where === 'in a hunt';
  for (const [width, height] of SLIM) {
    const at = 'IT-23 ' + where + ' at ' + width;
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(700);
    if (!hunt) await page.evaluate(() => { const n = document.querySelector('.hs-online'); n.hidden = false; n.style.display = ''; const b = n.querySelector('.hs-online-n') || n; if (!b.textContent.trim()) b.textContent = '2 Players Online'; });
    await shot(page, 'slim-' + (hunt ? 'hunt-' : 'town-') + width);
    const b = await boxes(page, { bar: '.hi-bar', medal: '.hi-medal', dock: '.hi-dock', stamina: '.hi-town', online: '.hs-online', zoom: '.world-zoom', feed: '.hi-feed', stats: '.hi-analyzer', party: '[data-hs-widget="party"]', name: '.ht-bar', purse: '.hs-launchers' });
    const need = ['bar', 'medal', 'dock', 'zoom'].concat(hunt ? ['feed', 'stats', 'party', 'name', 'purse'] : ['stamina', 'online']), lost = need.filter((k) => !b[k] || !inside(b[k], width));
    const met = need.flatMap((k, i) => need.slice(i + 1).filter((m) => !(k === 'bar' && m === 'medal') && b[k] && b[m] && over(b[k], b[m])).map((m) => k + '/' + m));
    if (lost.length || met.length) fails.push(at + ' missing or off the screen: ' + (lost.join() || 'none') + ', one on another: ' + (met.join() || 'none') + ': ' + JSON.stringify(b));
    /* a party of four stands whole over the loot list with all its lines in, and no Mana bar squeezed thin to make the room (hud-room.js fitCards) */
    const [four, thin] = !hunt ? [4, 0] : await page.evaluate(() => { const list = document.querySelector('.hi-feed-l.is-loot'); for (let i = list.children.length; i < 6; i++) list.insertAdjacentHTML('beforeend', '<li class="hi-feed-i" data-try><i></i><span><i class="hi-feed-n">Bone</i></span><b>65 gp</b></li>');
      const top = document.querySelector('.hi-feed').getBoundingClientRect().top, body = document.querySelector('.hp-members').parentElement.getBoundingClientRect();
      const n = [...document.querySelectorAll('.hp-members > *')].filter((e) => { const r = e.getBoundingClientRect(); return r.bottom <= body.bottom + 1 && r.bottom <= top; }).length; const m = [...document.querySelectorAll('.hp-members .hh-gauge.is-mana')].filter((e) => e.offsetHeight < 10).length; list.querySelectorAll('[data-try]').forEach((e) => e.remove()); return [n, m]; });
    if (four !== 4) fails.push(at + ' ' + four + ' of the four seats stand whole over the loot list');
    if (thin) fails.push(at + ' ' + thin + ' of the four Mana bars are squeezed thin over the loot list');
    const words = await page.evaluate(() => [...document.querySelectorAll('.hi-dock-g .hs-launch-word')].map((e) => (e.getClientRects().length && e.scrollWidth <= e.clientWidth + 1 ? e.textContent : '')).join());
    if (words !== 'Places,Social,Menu') fails.push(at + ' the menu\'s words read ' + JSON.stringify(words));
    /* the end headings (Supplies, and Ammo or Whetstone) keep off the frame's corner braces, 30 px wide at the words' height */
    const ends = await page.evaluate(() => { const bar = document.querySelector('.hi-bar').getBoundingClientRect(), r = document.createRange(), at = (q) => { r.selectNodeContents(document.querySelector('.hi-gp.is-' + q + ' > .hi-gh')); return r.getBoundingClientRect(); }; return [at('supplies').left - bar.left, bar.right - at('equipped').right].map(Math.round); });
    if (ends.some((n) => n < 32)) fails.push(at + ' Supplies and the last slot\'s heading stand ' + ends.join() + ' px from the bar\'s ends, under its corner braces');
  }
  if (hunt) {
    if (!(await openWin(page, 'h', 'hunts'))) fails.push('IT-23 CONTROL: Hunts did not open on half a screen');
    await page.waitForTimeout(500);
    const seen = await page.evaluate(() => getComputedStyle(document.querySelector('.hi-dock')).visibility);
    if (seen !== 'hidden') fails.push('IT-23 on half a screen the menu lies on the Hunts window');
    await page.keyboard.press('h');
    /* a window with more to show than the room over the menu takes the menu's, and gives it back */
    await page.setViewportSize({ width: 1024, height: 768 });
    await page.waitForTimeout(500);
    const dock = () => page.evaluate(() => getComputedStyle(document.querySelector('.hi-dock')).visibility);
    if (!(await openWin(page, 'c', 'character'))) fails.push('IT-23 CONTROL: Character did not open at 1024');
    await page.waitForTimeout(700);
    const cut = await page.evaluate(() => { const e = document.querySelector('.ic-pane'); return e.scrollHeight - e.clientHeight; }), during = await dock();
    await shot(page, 'slim-character');
    await page.keyboard.press('c');
    await page.waitForTimeout(500);
    const after = await dock();
    if (cut > 6 || during !== 'hidden' || after !== 'visible') fails.push('IT-23 Character in a hunt at 1024 hides ' + cut + ' px of its page, the menu ' + during + ', then ' + after);
  }
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.waitForTimeout(700);
  const back = await boxes(page, { dock: '.hi-dock', bar: '.hi-bar' });
  if (JSON.stringify(back) !== JSON.stringify(wide)) fails.push('IT-23 ' + where + ' the menu and the bar do not come back at 1280: ' + JSON.stringify([wide, back]));
}

/* IT-30: `n` tanks' lines, as the engine writes them (party-hold.js turnWords), drawn by a style so they stand still */
const LINES = (n) => '.hp-m:nth-child(-n+' + n + ') .hp-turn { display: block !important; } .hp-m:nth-child(-n+' + n + ') .hp-turn::before { content: "Holds next lap"; }';
async function wholeRule({ fails, open, shot }) {
  for (const [width, height, n, close] of [[1366, 641, 2, true], [1366, 641, 4, true], [1280, 593, 2, true], [1920, 1080, 4, false]]) {
    const at = width + 'x' + height + ' with ' + n + ' lines', o = await open({ viewport: { width, height }, before: iron, oneHero: true, shippedFonts: true, mutateEnv: FOUR });
    if (!o.up || !(await wait(o.page, () => document.querySelectorAll('.hp-party .hp-m').length === 4, null, 8000))) { fails.push('IT-30 CONTROL: no party of four at ' + at); await o.ctx.close(); continue; }
    await o.page.evaluate(() => document.fonts.ready);
    const style = await o.page.addStyleTag({ content: LINES(n) });
    await o.page.waitForTimeout(700);
    await shot(o.page, 'party-whole-' + width + '-' + n);
    const read = () => o.page.evaluate(() => {
      const el = document.querySelector('.hp-party'), body = el.querySelector('.hh-panel-body'), b = body.getBoundingClientRect(), bars = Math.min(...[...document.querySelectorAll('.hi-bar')].map((e) => e.getBoundingClientRect().top));
      return { out: [...el.querySelectorAll('.hp-m')].filter((e) => { const r = e.getBoundingClientRect(); return r.height < 40 || r.top < b.top - 0.5 || r.bottom > b.bottom + 0.5 || r.bottom > innerHeight; }).length, scroll: body.scrollHeight - body.clientHeight, close: el.classList.contains('is-snug'), lines: [...el.querySelectorAll('.hp-turn')].filter((e) => e.offsetHeight > 10).length, bars };
    });
    const r = await read();
    if (r.lines !== n) fails.push('IT-30 CONTROL: ' + at + ' draws ' + r.lines);
    if (r.out || r.scroll > 1 || r.close !== close) fails.push('IT-30 the party\'s cards at ' + at + ' read ' + JSON.stringify(r));
    if (close && n === 2 && width === 1366) {
      await style.evaluate((e) => e.remove());
      await o.page.waitForTimeout(700);
      const back = await read();
      if (back.close || back.out) fails.push('IT-30 with the lines gone the cards stay close: ' + JSON.stringify(back));
    }
    if (o.errors.length) fails.push('IT-30 console errors: ' + o.errors.slice(0, 2).join(' | '));
    await o.ctx.close();
  }
}

/* IT-29 A HUNT UNDER 1280 px WITH ITS WHOLE PLATE AND NEWS: Depth, Risk, the time, Report and Leave Hunt (All 4) are 504 px wide, and the cards stand beside
   it only short (at 1100x800 two of four were in view); the menu is a row over the bar, and a notice lay under it with its press (town review T166, T167) */
const PLAYED = (e) => { LOOTED(e); NEWS(e); e.danger = { risk: 'steady', held: {}, playing: { hunt: e.hunt.hunt_id, from: 'steady', risk: 'steady', start: 0, step: 3 } }; };
async function plateNewsRule({ fails, open, shot }) {
  for (const load of [[1279, 720], [1024, 768]]) {
    const o = await open({ viewport: { width: load[0], height: load[1] }, before: iron, oneHero: true, shippedFonts: true, mutateEnv: PLAYED }), p = o.page;
    if (!o.up || !(await wait(p, () => document.querySelectorAll('.hp-party .hp-m').length === 4 && !!document.querySelector('.hw-alert') && !!document.querySelector('.hi-dock') && !!document.querySelector('.ht-depth')?.textContent, null, 8000))) { fails.push('IT-29 no hunt with news and its Depth at ' + load); await o.ctx.close(); continue; }
    await p.addStyleTag({ content: '.ht-tools { padding-right: 87px; }' });   // the time and "(All 4)": this page plays one hero
    for (const [width, height] of load[0] === 1024 ? [load] : [load, [1100, 800], [955, 936], [955, 641]]) {
      const at = 'IT-29 at ' + width + 'x' + height + ' ';
      await p.setViewportSize({ width, height });
      await p.waitForTimeout(1200);
      await shot(p, 'news-' + width + 'x' + height);
      const b = await boxes(p, { list: '.hs-widget.is-alerts:not(.is-under-dock) .hw-alert-list', more: '.hw-alerts-more', dock: '.hi-dock', zoom: '#panel-world .world-zoom', medal: '.hi-medal', bar: '.hi-bar', feed: '.hi-feed', party: '.hp-party', stats: '.hi-analyzer', plate: '.ht-bar' });
      const on = ['dock', 'zoom', 'medal', 'bar', 'feed', 'party', 'stats', 'plate'].filter((k) => !b[k] || over(b.list, b[k]) || (b.more && over(b.more, b[k])));
      if (!b.list || on.length) fails.push(at + (b.list ? 'the notices lie on ' + on.join() : 'no notice') + ': ' + JSON.stringify(b));
      const cards = await p.evaluate(() => { const foot = Math.min(document.querySelector('.hi-feed').getBoundingClientRect().top, document.querySelector('.hp-members').parentElement.getBoundingClientRect().bottom + 1); return [...document.querySelectorAll('.hp-members > *')].filter((e) => e.getBoundingClientRect().bottom <= foot).length; });
      if (height > 700 && cards !== 4) fails.push(at + cards + ' of the four cards in view');
      /* a long name over the plate as wide as Polish has it stands clear of the gold */
      const lies = width > 955 ? 0 : await p.evaluate(() => { const n = document.querySelector('.ht-name'), tools = document.querySelector('.ht-tools'), was = n.textContent; n.textContent = 'Gąszcz Meadowbrook'; tools.style.paddingRight = '207px';
        const px = Math.round(document.querySelector('.ht-ground').getBoundingClientRect().right - document.querySelector('.hs-launchers').getBoundingClientRect().left); n.textContent = was; tools.style.paddingRight = ''; return px; });
      if (lies > 0) fails.push(at + 'a long hunting ground name runs ' + lies + ' px under the gold');
    }
    if (o.errors.length) fails.push('IT-29 console errors: ' + o.errors.slice(0, 2).join(' | '));
    await o.ctx.close();
  }
}

const WORKDAY = (used, cap) => (e) => { inTown(e); const day = new Date().toISOString().slice(0, 10); e.work_day = { cap_ms: cap, today_ms: used, left_ms: cap - used, premium: false, today: day, day, used_ms: used, base_ms: cap, extra_ms: 0, bought: {} }; };
/* IT-39 LEAVE HUNT STAYS UNDER THE FINGER: the question was longer than the words, the centred bar moved and a tablet's second tap opened the Report (2026-12-29) */
async function leaveStaysRule({ fails, open, shot }) {
  for (const [lang, width, height] of [['en', 1180, 820], ['pl-PL', 1180, 820], ['pt-BR', 820, 1180]]) {
    const o = await open({ viewport: { width, height }, touch: true, before: (pg) => pg.addInitScript((l) => localStorage.setItem('hr.lang', l + '@1'), lang), shippedFonts: true }), p = o.page;
    if (!o.up || !(await wait(p, () => { const b = document.querySelector('.ht-bar .is-leave'); return b && b.offsetWidth; }, null, 8000))) { fails.push('IT-39 CONTROL: no Leave Hunt in ' + lang); await o.ctx.close(); continue; }
    await p.waitForTimeout(1200);
    const read = () => p.evaluate(() => { const b = document.querySelector('.ht-bar .is-leave'), q = b.getBoundingClientRect(); return { x: Math.round(q.left), w: Math.round(q.width), says: b.innerText.trim(), cut: b.scrollWidth > b.clientWidth + 1 || b.scrollHeight > b.clientHeight + 1 }; });
    const was = await read();
    await p.locator('.ht-bar .is-leave').tap(); await p.waitForTimeout(300);
    const asks = await read();
    await shot(p, 'leave-stays-' + lang);
    if (asks.says === was.says || Math.abs(asks.x - was.x) > 2 || Math.abs(asks.w - was.w) > 2 || asks.cut) fails.push('IT-39 Leave Hunt after one tap in ' + lang + ': ' + JSON.stringify([was, asks]));
    await o.ctx.close();
  }
}

/* IT-38 A PARTY INVITE IS NEVER BEHIND A WINDOW: with Chat and a wide window over everything it waited unseen until it lapsed (played 2026-12-29); any other notice still waits */
async function inviteRule({ fails, open, shot }) {
  for (const invited of [true, false]) {
    const o = await open({ viewport: { width: 1366, height: 768 }, before: iron, oneHero: true, shippedFonts: true, mutateEnv: (e) => { inTown(e); if (invited) e.party_invites = [{ id: '0b1e5a7c-0000-4000-8000-000000000006', from: 'Bramwell', hunt: 'millrace_sewer' }]; else NEWS(e); } }), p = o.page;
    if (!o.up || !(await wait(p, () => !!document.querySelector('.hw-alert'), null, 8000))) { fails.push('IT-38 CONTROL: no notice'); await o.ctx.close(); continue; }
    await p.keyboard.press('h');
    await wait(p, () => !!document.querySelector('[data-hs-win="hunts"] .hw-hunt') && !!document.querySelector('[data-hs-win="chat"]'), null, 8000);
    await p.addStyleTag({ content: '[data-hs-win="hunts"] { left: 0 !important; right: 0 !important; width: auto !important; }' });
    await p.evaluate(() => window.dispatchEvent(new Event('resize')));   // the page lays itself out for the wide window
    await p.waitForTimeout(1200);
    await shot(p, 'invite-' + invited);
    const r = await p.evaluate(() => { const el = document.querySelector('[data-hs-widget="alerts"]'), b = [...el.querySelectorAll('.hw-alert-do')].find((x) => x.offsetWidth), q = b && b.getBoundingClientRect();
      return { shut: getComputedStyle(el).visibility === 'hidden', press: !!q && b.contains(document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2)), wide: document.querySelector('[data-hs-win="hunts"]').getBoundingClientRect().width }; });
    if (r.wide < 1300 || (invited ? r.shut || !r.press : !r.shut)) fails.push('IT-38 ' + (invited ? 'a party invite' : 'talent news') + ' under a wide window: ' + JSON.stringify(r));
    await o.ctx.close();
  }
}

async function workBuyRule({ fails, open, shot }) {
  const H = 3600000, ROW = '.hi-town > .hi-stam.is-work', PLUS = ROW + ' .hb-stam-buy', BOX = ROW + ' .hb-buy', say = (what) => fails.push('IT-37 ' + what);
  const block = (o) => ({ work: Object.assign({ at: new Date().toISOString(), available: true, block_ms: 2 * H, price: 1200, bought: 0, per_day: 4 }, o) });
  for (const lang of ['en', 'pt-BR', 'pl-PL']) {
    /* the page holds an answer hours old (the day is too short); the server now sells one at 1,300 */
    const o = await open({ ...VIEW, shippedFonts: true, before: async (pg) => { await iron(pg); if (lang !== 'en') await pg.addInitScript((l) => localStorage.setItem('hr.lang', l + '@1'), lang); },
      mutateEnv: (e) => { WORKDAY(9.5 * H, 10 * H)(e); e.state = Object.assign({}, e.state, { gold: 400000, gold_v: 1 }); e.time_blocks = block({ available: false, why: 'day_ending', price: null }); } });
    if (!o.up || !(await wait(o.page, (q) => { const e = document.querySelector(q); return !!e && e.offsetHeight > 0; }, PLUS, 8000))) { say('no plus beside Work Time in ' + lang); await o.ctx.close(); continue; }
    await o.page.evaluate(() => document.fonts.ready);
    o.s.env.time_blocks = block({ price: 1300 });
    o.s.answer = { hr_time_buy: () => { o.s.env.time_blocks = block({ price: 1950, bought: 1 }); Object.assign(o.s.env.work_day, { cap_ms: 12 * H, left_ms: 2.5 * H }); return { ok: true, at: o.s.env.now, envelope: o.s.next() }; } };
    await o.page.click(PLUS);
    const goes = (price) => wait(o.page, ([q, n]) => { const g = document.querySelector(q + ' .hb-buy-go'); return g.offsetHeight > 0 && !g.disabled && new RegExp('1.?' + n).test(g.textContent); }, [BOX, price], 5000);
    if (!(await goes(300))) { say('the plus names an old answer in ' + lang + ': ' + JSON.stringify(await o.page.$eval(BOX, (e) => e.innerText))); await o.ctx.close(); continue; }
    await shot(o.page, 'work-buy-' + lang);
    const r = await o.page.$eval(BOX, (e) => { const b = e.getBoundingClientRect(); return { in: b.left >= 0 && b.top >= 0 && b.right <= innerWidth && b.bottom <= innerHeight, cut: [...e.querySelectorAll('p, b, span, button')].filter((x) => x.scrollWidth > x.clientWidth + 1 && x.clientWidth).map((x) => x.textContent), text: e.innerText }; });
    if (!r.in || r.cut.length || (lang === 'en' && !/Buy 2h more Work Time today for 1,300 gp\?/.test(r.text))) say('the panel in ' + lang + ' reads ' + JSON.stringify(r));
    const bought = () => sent(o.s, 'hr_time_buy').map((c) => c.body);
    if (bought().length) say('the plus itself bought');
    await o.page.click(BOX + ' .hb-buy-go');
    if (!(await goes(950)) || bought().length !== 1 || bought()[0].p_kind !== 'work' || bought()[0].p_price !== 1300) say('Buy in ' + lang + ' sent ' + JSON.stringify(bought()));
    if (!/^2.*h.*30/.test(await o.page.$eval(ROW + ' > b', (e) => e.textContent))) say('the bought time is not on the row in ' + lang);
    if (lang === 'en') {
      await o.page.keyboard.press('Escape');
      if (!(await wait(o.page, (q) => !document.querySelector(q).offsetHeight, BOX, 2000))) say('Escape leaves the panel up');
      o.s.env.time_blocks = block({ available: false, why: 'day_ending', price: null, bought: 1 });
      await o.page.click(PLUS);
      if (!(await wait(o.page, (q) => /The day ends before 2h more could be used/.test(document.querySelector(q).innerText) && !document.querySelector(q + ' .hb-buy-go').offsetHeight, BOX, 5000))) say('a day too short does not say so: ' + JSON.stringify(await o.page.$eval(BOX, (e) => e.innerText)));
    }
    if (o.errors.length) say('console errors: ' + o.errors.slice(0, 2).join(' | '));
    await o.ctx.close();
  }
}

async function workTimeRule({ fails, open, shot }) {
  const H = 3600000, ROW = '.hi-town > .hi-stam.is-work';
  for (const [lang, word, reset] of [['en', 'Work Time', /\nResets in \d+/], ['pt-BR', 'Tempo de Serviço', /\nReinicia em \d+/], ['pl-PL', 'Czas pracy', /\nOdnowienie za \d+/]]) {
    const o = await open({ ...VIEW, shippedFonts: true, before: async (pg) => { await iron(pg); if (lang !== 'en') await pg.addInitScript((l) => localStorage.setItem('hr.lang', l + '@1'), lang); }, mutateEnv: WORKDAY(1.5 * H, 10 * H) });
    if (!o.up || !(await wait(o.page, (q) => { const e = document.querySelector(q); return !!e && e.offsetHeight > 0; }, ROW, 8000))) { fails.push('IT-31 no Work Time in town in ' + lang); await o.ctx.close(); continue; }
    await o.page.evaluate(() => document.fonts.ready);
    await o.page.waitForTimeout(700);
    await shot(o.page, 'work-time-' + lang);
    const r = await o.page.evaluate((q) => {
      const work = document.querySelector(q), stam = work.previousElementSibling, box = (e) => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom].map(Math.round); }, bar = (e) => e.querySelector('.ik-bar');
      return { word: work.firstElementChild.textContent, left: work.querySelector('b').textContent, fill: Math.round(parseFloat(bar(work).firstElementChild.style.width)), tip: work.title, stam: box(bar(stam)), work: box(bar(work)), plate: box(work.parentElement), stamina: stam.matches('[data-coach-hook="stamina"]'),
        cut: [...document.querySelectorAll('.hi-town > .hi-stam > :is(span, b)')].filter((e) => e.scrollWidth > e.clientWidth + 1 || e.getClientRects()[0].height > 20 || e.getBoundingClientRect().right > work.parentElement.getBoundingClientRect().right).map((e) => e.textContent) };
    }, ROW);
    if (r.word !== word || !/^8.*h.*30.*m/.test(r.left) || r.fill !== 85) fails.push('IT-31 Work Time in ' + lang + ' reads ' + JSON.stringify(r));
    if (!reset.test(r.tip) || !/8.?h.30.?m.*10.?h/.test(r.tip)) fails.push('IT-31 its hover in ' + lang + ' reads ' + JSON.stringify(r.tip));
    if (!r.stamina || r.work[1] <= r.stam[3] || r.work[0] !== r.stam[0] || r.work[2] !== r.stam[2] || r.work[2] - r.work[0] < 56 || r.cut.length) fails.push('IT-31 in ' + lang + ' it does not stand under Stamina, bar under bar: ' + JSON.stringify(r));
    const b = await boxes(o.page, { plate: '.hi-town', dock: '.hi-dock', bar: '.hi-bar', online: '.hs-online', zoom: '.world-zoom', tasks: '.hi-tasks', chat: '.hi-feed' }), met = Object.keys(b).filter((k) => k !== 'plate' && over(b.plate, b[k]));
    if (!inside(b.plate, 1366) || b.plate.b > 768 || met.length) fails.push('IT-31 at 1366 in ' + lang + ' the plate meets ' + (met.join() || 'the edge') + ': ' + JSON.stringify(b));
    if (lang === 'en') {
      /* A JOB COUNTS DOWN ON SCREEN (Tyler 2026-12-24: it stood still for a whole job): the hero stands `idle`, its job runs, and the minute falls with no answer from the server */
      const began = (await o.page.evaluate(() => window.__viewed.serverNow())) - 170000, on = new Date(began).toISOString().slice(0, 10);
      Object.assign(o.s.env.work_day, { today: on, day: on });
      o.s.env.trade_jobs = { trades: {}, job: { id: 'j1', recipe: 'meal_b0', name: 'Cooked Shrimp', count: 9, started_at: new Date(began).toISOString(), ends_at: new Date(began + 5 * H).toISOString() } };
      await pushEnvelope(o.page, o.s);
      const reads = (min) => wait(o.page, ([q, m]) => new RegExp('^8.*h.*' + m + '.*m').test(document.querySelector(q + ' b').textContent), [ROW, min], 20000);
      if (!(await reads(27)) || !(await reads(26))) fails.push('IT-31 Work Time does not count down while a job runs: ' + JSON.stringify(await o.page.evaluate((q) => document.querySelector(q + ' b').textContent, ROW)));
      o.s.env.trade_jobs.job = null;
      delete o.s.env.work_day;
      await pushEnvelope(o.page, o.s);
      if (!(await wait(o.page, (q) => !document.querySelector(q).offsetHeight, ROW, 5000))) fails.push('IT-31 Work Time stands on a server without a work day');
    }
    if (o.errors.length) fails.push('IT-31 console errors: ' + o.errors.slice(0, 2).join(' | '));
    await o.ctx.close();
  }
  const o = await open({ ...VIEW, before: iron, mutateEnv: (e) => { const w = {}; WORKDAY(0, 10 * H)(w); FOUR(e); e.work_day = w.work_day; } });
  if (!o.up || !(await wait(o.page, () => !!document.querySelector('.hi-bar .hb-slot'), null, 8000))) fails.push('IT-31 CONTROL: no action bar in a hunt');
  else if (await o.page.evaluate((q) => document.querySelector(q).offsetHeight, ROW)) fails.push('IT-31 Work Time stands in a hunt');
  await o.ctx.close();
}

/* ...and the longest name there is, on a laptop in Portuguese, clear of the gold too (town review T169) */
async function longNameRule({ fails, open, shot }) {
  const o = await open({ ...VIEW, oneHero: true, shippedFonts: true, before: async (pg) => { await iron(pg); await pg.addInitScript(() => localStorage.setItem('hr.lang', 'pt-BR@1')); }, mutateEnv: (e) => { FOUR(e); e.hunt.hunt_id = e.party.hunt = 'coppercap_warrens_called'; } }), p = o.page;
  if (!o.up || !(await wait(p, () => document.querySelectorAll('.hp-party .hp-m').length === 4 && /Testa-de-Cobre/.test(document.querySelector('.ht-name')?.textContent || ''), null, 8000))) { fails.push('IT-29 no hunt with the longest name: ' + (await p.evaluate(() => document.querySelector('.ht-name')?.textContent).catch(() => ''))); await o.ctx.close(); return; }
  await p.evaluate(() => document.fonts.ready);
  for (const [width, height] of [[1366, 768], [1366, 641], [1280, 720]]) {
    await p.setViewportSize({ width, height });
    await p.waitForTimeout(700);
    await p.addStyleTag({ content: '.ht-facts { box-sizing: border-box; min-width: 360px; }' });
    await p.waitForTimeout(400);
    await shot(p, 'long-name-' + width + 'x' + height);
    const b = await boxes(p, { name: '.ht-ground', purse: '.hs-launchers', plate: '.ht-bar' });
    if (!b.name || !b.purse || over(b.name, b.purse) || b.name.r > b.purse.l) fails.push('IT-29 the longest name lies on the gold at ' + width + 'x' + height + ': ' + JSON.stringify(b));
  }
  if (o.errors.length) fails.push('IT-29 console errors: ' + o.errors.slice(0, 2).join(' | '));
  await o.ctx.close();
}

/* IT-35 THE COUNT UNDER A LIVE EVENT. The two lines stand closer than the HUD's gap, so a plate that keeps the gap from everything went to wait. */
async function onlineRule({ fails, open, shot }) {
  const by = { hunting: 8, tower: 0, gathering: 3, crafting: 4, training: 0, hearth: 0, town: 8 };
  for (const where of ['town', 'hunt']) {
    const o = await open({ ...VIEW, shippedFonts: true, before: iron, answer: { hr_social_poll: () => ({ ok: true, friends: [], incoming: [], outgoing: [], blocks: [], online: 23, online_players: 6, online_by: by }) },
      mutateEnv: (e) => { if (where === 'town') inTown(e); else e.hunt.hunt_id = 'millrace_sewer'; } });   // (the first fight in the Mill Cellar shows no count: iron-hud.css)
    /* a day ahead by the clock this page counts from (a hunt's is its own timeline's) */
    const now = o.up && await wait(o.page, () => !!window.__viewed) ? await o.page.evaluate(() => window.__viewed.serverNow()) : 0, at = (h) => new Date(now + h * 3600000).toISOString();
    o.s.env.live_events = [{ id: 'christmas', type: 'xp_bonus', dial: 'xpPm', pm: 1250, scope: [], starts: at(16), ends: at(112), live: false }];
    if (now) await pushEnvelope(o.page, o.s);
    if (!now || !(await wait(o.page, () => { const e = document.querySelector('.hs-event'), n = document.querySelector('.hs-online-n'); return !!e && e.offsetWidth > 0 && !!n && /6/.test(n.textContent); }))) { fails.push('IT-35 CONTROL: no event line, or no count, in ' + where); await o.ctx.close(); continue; }
    for (const [width, height] of [[955, 936], [1279, 720], [1366, 768], [1440, 900], [1920, 1080], [3440, 1440]]) {
      await o.page.setViewportSize({ width, height });
      await o.page.waitForTimeout(500);
      await shot(o.page, 'count-' + where + '-' + width);
      const b = await boxes(o.page, { online: '.hs-online', event: '.hs-event', zoom: '.world-zoom', dock: '.hi-dock' });
      const r = await o.page.$eval('.hs-online', (e) => getComputedStyle(e).visibility + ' ' + e.querySelector('.hs-online-n').textContent);
      const met = ['event', 'zoom', 'dock'].filter((k) => over(b.online, b[k]));
      if (r !== 'visible 6 Players Online' || !b.event || !inside(b.online, width) || met.length) fails.push('IT-35 in ' + where + ' at ' + width + ' under an event the count is ' + r + ', on ' + (met.join() || 'nothing') + ': ' + JSON.stringify(b));
    }
    if (o.errors.length) fails.push('IT-35 console errors: ' + o.errors.slice(0, 2).join(' | '));
    await o.ctx.close();
  }
}

async function checks(overrides, shots, opts) {
  return pageRun(overrides, shots, ONLY ? Object.assign({}, opts, ONLY) : opts, null, async (k) => {
    if (k.runs('IT-1') || k.runs('IT-2')) await townRule(k);
    if (k.runs('IT-3', 'IT-11') || k.runs('IT-4') || k.runs('IT-7')) await huntRule(k);
    if (k.runs('IT-5')) await offRule(k);
    if (k.runs('IT-6')) await phoneRule(k);
    if (k.runs('IT-9')) await chatRule(k);
    if (k.runs('IT-18')) await noticeRule(k);
    if (k.runs('IT-19')) await slainRule(k);
    if (k.runs('IT-20')) await settleRule(k);
    if (k.runs('IT-21')) await chatRightRule(k);
    if (k.runs('IT-25')) await cardsRule(k);
    if (k.runs('IT-26')) await partySettingsRule(k);
    if (k.runs('IT-22')) await shortWorldRule(k);
    if (k.runs('IT-8')) await tipRule(k);
    if (k.runs('IT-10')) await listRule(k);
    if (k.runs('IT-12')) await plateRule(k);
    if (k.runs('IT-13')) await bossRule(k);
    if (k.runs('IT-14')) await detailsRule(k);
    if (k.runs('IT-15')) await handRule(k);
    if (k.runs('IT-16')) await keysRule(k);
    if (k.runs('IT-17')) await friendRule(k);
    if (k.runs('IT-24')) await narrowRule(k);
    if (k.runs('IT-34')) await countRule(k);
    if (k.runs('IT-27')) await lastSlotRule(k);
    if (k.runs('IT-28')) await bleedRule(k);
    if (k.runs('IT-22')) await turnRule(k);
    if (k.runs('IT-23')) await smallRule(k);
    if (k.runs('IT-29')) { await plateNewsRule(k); await longNameRule(k); }
    if (k.runs('IT-30')) await wholeRule(k);
    if (k.runs('IT-31')) await workTimeRule(k);
    if (k.runs('IT-39')) await leaveStaysRule(k);
    if (k.runs('IT-38')) await inviteRule(k);
    if (k.runs('IT-37')) await workBuyRule(k);
    if (k.runs('IT-32')) await heroKeyRule(k);
    if (k.runs('IT-33')) { await elsewhereRule(k); await crowdRule(k); }
    if (k.runs('IT-35')) await onlineRule(k);
    if (k.runs('IT-36')) await betterAmmoRule(k);
  });
}

/* IT-28 A BOSS'S BLEED IN WORDS. Its stacks come as the server's own events; what it does is the status's own row (src/data/statuses.js). */
async function bleedRule({ fails, open, shot }) {
  for (const [lang, name, does, most] of [['en', (n) => 'Bleed: ' + n + (n === 1 ? ' Stack' : ' Stacks'), /^Each stack deals Physical damage every second for 6s\.$/, 'Maximum Stacks'], ['pt-BR'], ['pl-PL']]) {
    const o = await open({ ...VIEW, shippedFonts: true, before: async (pg) => { await iron(pg); if (lang !== 'en') await pg.addInitScript((l) => localStorage.setItem('hr.lang', l + '@1'), lang); }, mutateEnv: (e) => { e.tally = TALLY; KING(e, 'millrace_sewer', 'rat_king', 1120); } }), p = o.page, at = ' (' + lang + ')';
    if (!o.up || !(await wait(p, () => !!document.querySelector('.hs-boss')?.offsetHeight && window.__world && window.__world.stats().frames > 5, null, 9000))) { fails.push('IT-28 no boss on screen' + at); await o.ctx.close(); continue; }
    await p.evaluate(() => document.fonts.ready);
    let n = 0;
    const tell = async (type, stacks) => { await p.evaluate((ev) => { const cs = window.__viewed, ms = cs.timeline.serverNowAt(cs.now()); cs.timeline.ingest({ events: [{ ...ev, atMs: Math.round(ms - cs.timeline.delayMs()) - 50 }] }, cs.now()); }, { id: 'bleed:' + (++n), type, t: 190, status: 'bleed', stacks }); await p.waitForTimeout(700); };
    const line = () => p.evaluate(() => { const e = document.querySelector('.hs-boss .hi-bleed'), r = e.getBoundingClientRect(), f = document.querySelector('.hs-boss').getBoundingClientRect(), under = [...document.querySelectorAll('.hs-boss-track, .hs-boss-says')].filter((q) => q.offsetHeight && q.textContent.trim()).map((q) => q.getBoundingClientRect().bottom);
      return r.height ? { says: e.innerText.trim(), whole: e.scrollWidth <= e.clientWidth && r.left >= f.left && r.right <= f.right, clear: under.every((b) => b <= r.top + 1), x: r.left + r.width / 2, y: r.top + r.height / 2 } : null; });
    const mark = () => p.evaluate(() => { const m = window.__world.stats().marks[0]; return m ? { n: m.n, x: (m.l + m.r) / 2, y: (m.t + m.b) / 2, high: m.b - m.t } : null; });
    const tip = () => p.evaluate(() => { const e = document.querySelector('.hw-tip.is-on'); return e ? { name: e.querySelector('.ik-tip-name, .hw-tip-name, b')?.textContent, does: e.querySelector('.hi-bleed-does')?.textContent, rest: e.innerText.replace(/\s+/g, ' ').trim(), l: e.getBoundingClientRect().left } : null; });
    if (await line() || await mark()) fails.push('IT-28 a boss who does not bleed is marked' + at);
    await tell('status_on', 2);
    const said = await line(), drop = await mark();
    await shot(p, 'bleed-' + lang);
    if (!said || !said.whole || !said.clear || (name && said.says !== name(2))) fails.push('IT-28 under his frame stands ' + JSON.stringify(said) + at);
    if (!drop || drop.n !== 2 || drop.high < 12) fails.push('IT-28 the World marks him ' + JSON.stringify(drop) + at);
    if (said && drop) {
      await p.mouse.move(said.x, said.y); await p.waitForTimeout(250);
      const a = await tip();
      await p.mouse.move(drop.x, drop.y); await p.waitForTimeout(400);
      const b = await tip();
      await shot(p, 'bleed-tip-' + lang);
      if (!a || !b || a.rest !== b.rest || !a.does || (name && (!does.test(a.does) || !a.rest.toLowerCase().includes(name(2).toLowerCase()) || !a.rest.endsWith(most + ' 5')))) fails.push('IT-28 a pointer on the frame says ' + JSON.stringify(a) + ', on the World\'s mark ' + JSON.stringify(b) + at);
      if (b && b.l < drop.x) fails.push('IT-28 the World\'s tooltip lies over the fight at ' + b.l + ', the mark at ' + drop.x + at);
      await p.mouse.move(700, 600); await p.waitForTimeout(250);
      if (await tip()) fails.push('IT-28 the tooltip stays with the pointer gone' + at);
      await p.mouse.move(drop.x, drop.y); await p.waitForTimeout(400);
    }
    if (name) { await tell('status_on', 1); const one = await line(); if (!one || one.says !== name(1)) fails.push('IT-28 one stack reads ' + JSON.stringify(one)); }
    await tell('status_off');
    if (await line() || await mark() || await tip()) fails.push('IT-28 the Bleed over, its mark or tooltip stays: ' + JSON.stringify([await line(), await mark(), await tip()]) + at);
    if (o.errors.length) fails.push('IT-28 console errors' + at + ': ' + o.errors.slice(0, 2).join(' | '));
    await o.ctx.close();
  }
}

/* IT-27 THE BAR'S LAST SLOT IS NAMED BY THE HERO'S WEAPON (owner 2026-12-23: "whatever this is", of a slot headed Equipment): heading, picture and window
   say Ammo for a Bow and Whetstone for a melee weapon, whole in each language, and a Wand hero has no such slot, with nothing beside it moved */
async function lastSlotRule({ fails, open, shot }) {
  const seen = [];
  for (const [lang, role, says, head = says] of [['en', 'ranger', 'Ammo'], ['en', 'tank', 'Whetstone'], ['en', 'mage', ''], ['pt-BR', 'tank', 'Pedra de Amolar', 'Pedra'], ['pl-PL', 'ranger', 'Amunicja']]) {
    const at = ' (' + lang + ', ' + role + ')', o = await open({ ...VIEW, shippedFonts: true, before: async (pg) => { await iron(pg); if (lang !== 'en') await pg.addInitScript((l) => localStorage.setItem('hr.lang', l + '@1'), lang); },
      mutateEnv: (e) => { e.hunt_settings.role = role; if (e.equipment) delete e.equipment.ammo; e.inventory = Object.assign({}, e.inventory, { coarse_whetstone: 10 }); } }), p = o.page;
    if (!o.up || !(await wait(p, () => !!document.querySelector('.hi-row .hi-sup'), null, 9000))) { fails.push('IT-27 no action bar' + at); await o.ctx.close(); continue; }
    await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(500);
    const slot = await p.evaluate(() => { const b = document.querySelector('.hi-sup[data-kind="ammo"]'), h = document.querySelector('.hi-gp.is-equipped > .hi-gh'), g = b.querySelector('*'), box = document.querySelector('.hi-bar').getBoundingClientRect();
      const words = document.createRange(); words.selectNodeContents(h); const w = words.getBoundingClientRect(), arts = [b, ...b.querySelectorAll('*')].flatMap((e) => [getComputedStyle(e).backgroundImage, getComputedStyle(e, '::before').backgroundImage, getComputedStyle(e, '::after').backgroundImage]).join();
      return { drawn: getComputedStyle(b).visibility === 'visible', head: h.textContent, named: b.getAttribute('aria-label').split(':')[0], art: (/(bronze_arrows|coarse_whetstone)/.exec(arts) || [''])[0], whole: !h.textContent || w.right <= box.right - 24, from: Math.round(document.querySelector('.hi-sup[data-kind="food"]').getBoundingClientRect().left - box.left), wide: Math.round(box.width) }; });
    const want = { drawn: !!says, head, named: says, art: !says ? slot.art : role === 'ranger' ? 'bronze_arrows' : 'coarse_whetstone', whole: true };
    for (const [k, v] of Object.entries(want)) if (slot[k] !== v) fails.push('IT-27 ' + k + at + ' is ' + JSON.stringify(slot[k]) + ', want ' + JSON.stringify(v));
    seen.push(slot.from + ' of ' + slot.wide);
    if (says) {
      await p.click('.hi-sup[data-kind="ammo"]');
      if (!(await wait(p, (w) => { const q = document.querySelector('.is-equip'); return !!q && q.getClientRects().length > 0 && q.getAttribute('aria-label') === w && q.querySelector('.ik-plate').textContent === w; }, says, 4000))) fails.push('IT-27 the slot\'s window' + at + ' is titled ' + (await p.evaluate(() => (document.querySelector('.is-equip .ik-plate') || {}).textContent)));
      /* a whetstone carried and none on, in a hunt: the row says when it can go on, never that it is on (critic 2026-12-23: "Already equipped" under "Equipped: None") */
      if (role === 'tank' && lang === 'en') {
        const said = await p.evaluate(() => { const li = document.querySelector('.is-equip [data-id="coarse_whetstone"]'); return li && [li.querySelector('.hi-eq-end').textContent, /already/i.test(document.querySelector('.is-equip').textContent)].join(); });
        if (said !== 'Available in Town,false') fails.push('IT-27 a whetstone carried in a hunt reads ' + said);
      }
      await shot(p, 'last-slot-' + lang + '-' + role);
    }
    if (o.errors.length) fails.push('IT-27 console errors' + at + ': ' + o.errors.slice(0, 2).join(' | '));
    await o.ctx.close();
  }
  if (new Set(seen).size !== 1) fails.push('IT-27 the slots stand at ' + seen.join(', '));
}

/* IT-36 BETTER AMMO IN ONE PRESS. The stub moves what the server would: Storage to the bag, the bag to the ammo slot, the bar as sent. */
async function betterAmmoRule({ fails, open, shot }) {
  const bolts = { type: 'attack_with_item', id: 'iron_bolts' }, rung = (id, price) => ({ id: 'plain_' + id, kind: 'ammo', partner: id, heals: 0, mana: 0, price });
  const go = async (hunting, size = VIEW.viewport) => {
    const o = await open({ viewport: size, shippedFonts: true, oneHero: true, before: iron, mutateEnv: (e) => {
      if (!hunting) inTown(e);
      e.skills.ranged = { xp: 9e5, level: 45, frac: 0 };
      e.equipment = { ...e.equipment, weapon: 'oak_crossbow' };
      Object.assign(e.inventory, { bronze_bolts: 51 });
      e.bank = { ...e.bank, steel_bolts: 900 };
      Object.assign(e.hunt_settings, { role: 'ranger', store: [rung('iron_bolts', 1), rung('steel_bolts', 1), rung('mithril_bolts', 2), rung('rune_bolts', 4)], slots: [{ action: bolts, conditions: [], join: 'and', enabled: true }] });
    } }), p = o.page, env = o.s.env;
    o.s.onCall = (name, b) => {
      if (name === 'hr_bank_move') { env.bank[b.p_item] -= b.p_qty; env.inventory[b.p_item] = (env.inventory[b.p_item] || 0) + b.p_qty; }
      if (name === 'hr_action_set_options') env.hunt_settings.slots = b.p_opts.slots;
      if (b.verb === 'equip') env.equipment.ammo = b.equip.ammo;
    };
    if (!o.up || !(await wait(p, () => !!document.querySelector('.hi-row .hi-sup'), null, 9000))) { fails.push('IT-36 no action bar'); await o.ctx.close(); return null; }
    await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(400);
    await p.click('.hi-sup[data-kind="ammo"]'); await p.waitForTimeout(300);
    return o;
  };
  const rows = (p) => p.evaluate(() => [...document.querySelectorAll('.is-equip .is-eq > li')].map((li) => [li.dataset.id, li.dataset.from, li.querySelector('.hi-eq-end').innerText.replace(/\s+/g, ' ').trim()].join(' ')));
  const cut = (p) => p.evaluate(() => { const w = document.querySelector('.is-equip').getBoundingClientRect(); return [...document.querySelectorAll('.is-equip :is(b, small, button)')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.right > w.right || r.left < w.left || e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline'); }).map((e) => e.textContent); });
  const want = (what, got, exp) => { if (JSON.stringify(got) !== JSON.stringify(exp)) fails.push('IT-36 ' + what + ': ' + JSON.stringify(got) + ', want ' + JSON.stringify(exp)); };

  const o = await go(false);
  if (o) {
    const p = o.page, ids = () => o.s.env.hunt_settings.slots.map((x) => x && x.action.id).filter((x) => x);
    await shot(p, 'better-ammo-town');
    want('in town the window offers', await rows(p), ['steel_bolts storage Equip', 'plain_mithril_bolts shop Use', 'bronze_bolts bag Equip', 'mithril_bolts none Made with Woodcrafting 31 Market', 'rune_bolts none Requires Ranged 66']);
    want('words cut in town', await cut(p), []);
    /* the row is the press, its picture too, and lights whole (owner 2026-12-24) */
    const lit = () => p.evaluate(() => [...document.querySelectorAll('.is-equip .is-eq > li')].map((li) => getComputedStyle(li).backgroundColor !== 'rgba(0, 0, 0, 0)' ? li.dataset.id : '').filter((x) => x).join());
    for (const part of ['.hi-r-ico', '.hi-gives', '.hi-stock', '.hi-eq-end']) { await p.hover('.is-equip .is-pick [data-from="storage"] ' + part); await p.waitForTimeout(250); want('the pointer on ' + part + ' lights', await lit(), 'steel_bolts'); }
    await shot(p, 'better-ammo-lit');
    await p.hover('.is-equip .is-get .hi-r-ico'); await p.waitForTimeout(250);
    want('a row with no press lights', await lit(), '');
    await p.click('.is-equip .is-pick [data-from="storage"] .hi-r-ico');
    if (!(await wait(p, () => /steel_bolts/.test((document.querySelector('.is-equip .is-eq > li') || { dataset: {} }).dataset.id), null, 6000))) fails.push('IT-36 one press on Storage\'s bolts did not equip them: ' + (await rows(p)).join(' | '));
    await wait(p, () => !document.querySelector('.is-equip button[disabled]'), null, 3000); await p.waitForTimeout(700);
    want('the press sent', [sent(o.s, 'hr_bank_move').map((c) => [c.body.p_item, c.body.p_qty, c.body.p_dir].join()), o.s.env.equipment.ammo, ids()], [['steel_bolts,500,withdraw'], 'steel_bolts', ['steel_bolts']]);
    await shot(p, 'better-ammo-equipped');
    await p.click('.is-equip .is-eq > li .hi-r-ico'); await p.waitForTimeout(250);
    want('the equipped one pressed leads to', await p.evaluate(() => (document.activeElement.closest('.is-pick > li') || { dataset: {} }).dataset.id), 'plain_mithril_bolts');
    await p.click('.is-equip [data-from="shop"][data-id="plain_mithril_bolts"] .hi-eq-end button'); await p.waitForTimeout(1200);
    want('a press on the Shop\'s bolts leaves on the bar', ids(), ['mithril_bolts']);
    const link = async (n, win) => {   // (the job's own link: tests/work-iron.mjs WK-17)
      if (!(await p.evaluate(() => document.querySelector('.is-equip').classList.contains('is-open')))) await p.click('.hi-sup[data-kind="ammo"]');
      await p.click('.is-equip .is-get [data-hs-goto] >> nth=' + n);
      if (!(await wait(p, (w) => { const e = document.querySelector('[data-hs-win="' + w + '"]'); return !!e && getComputedStyle(e).visibility === 'visible' && !e.closest('.is-behind') && e.innerText.toLowerCase().includes('mithril bolts') && !document.querySelector('.is-equip').classList.contains('is-open'); }, win, 6000))) fails.push('IT-36 the link to ' + win + ' does not show Mithril Bolts');
      await shot(p, 'better-ammo-' + win);
      await p.keyboard.press('Escape'); await p.waitForTimeout(400);
    };
    await link(1, 'market');
    if (o.errors.length) fails.push('IT-36 console errors: ' + o.errors.slice(0, 2).join(' | '));
    await o.ctx.close();
  }
  /* in a hunt the slot is fixed: the bar takes the pick, Storage waits for town */
  const h = await go(true);
  if (h) {
    await shot(h.page, 'better-ammo-hunt');
    want('in a hunt the window offers', await rows(h.page), ['steel_bolts storage Available in Town', 'plain_mithril_bolts shop Use', 'plain_steel_bolts shop Use', 'bronze_bolts bag Use', 'mithril_bolts none Made with Woodcrafting 31 Market', 'rune_bolts none Requires Ranged 66']);
    await h.page.click('.is-equip [data-id="plain_mithril_bolts"] .hi-r-ico'); await h.page.waitForTimeout(1200);
    want('a press in a hunt sent', [h.s.env.hunt_settings.slots.map((x) => x && x.action.id).filter((x) => x), h.s.calls.filter((c) => c.body.verb === 'equip').length], [['mithril_bolts'], 0]);
    if (h.errors.length) fails.push('IT-36 console errors in a hunt: ' + h.errors.slice(0, 2).join(' | '));
    await h.ctx.close();
  }
}

/* IT-24 A WINDOW WITH LITTLE WIDTH (town review T134) */
async function narrowRule({ fails, open, shot }) {
  const polish = async (pg) => { await iron(pg); await pg.addInitScript(() => localStorage.setItem('hr.lang', 'pl-PL@1')); };
  const o = await open({ viewport: NARROW[0], before: polish, oneHero: true, shippedFonts: true, mutateEnv: (e) => { const m = e.party.members; inTown(e);
    e.name = 'Bartholomew Ashgrove'; e.party = { id: '00000000-0000-4000-8000-0000000000aa', hunt: null, max: 4, open: true, hold_seat: null, invited: [], self: 2, leader: 1, self_seat: 1, leader_seat: 0,
      members: ['Dinah', 'Bartholomew Ashgrove', 'Alaric', 'Corra'].map((name, seat) => ({ ...m[1], name, seat, unit: seat + 1, level: 10, hunting: false, hero_slot: 0 })) };
    e.shop = { offers: ['bronze_rimmed_shield', 'banded_leather_gloves', 'banded_warhammer', 'copper_ring', 'leather_gloves'].map((item, i) => ({ offer: 'gear.' + item, item, kind: 'gear', price: 210000 + i * 50 })), bids: {} }; } });
  const p = o.page;
  if (!o.up || !(await wait(p, (go) => document.querySelectorAll('.it-heroes .is-ally').length === 3 && !!document.querySelector(go), GO, 8000))) { fails.push('IT-24 no party in the top bar'); await o.ctx.close(); return; }
  await p.evaluate(() => document.fonts.ready);
  const BAR = () => { const q = (s) => document.querySelector(s), box = (s) => q(s).getBoundingClientRect(), place = box('.char-place'), row = box('.it-heroes'), right = box('.hs-launchers'), go = q('.it-go');
    return { icons: q('.char-strip').classList.contains('is-icons'), order: row.right <= place.left && place.right <= right.left && right.right <= innerWidth, says: [...document.querySelectorAll('.world-scene:not([hidden])')].map((b) => b.title === b.textContent).join(), go: go.offsetWidth <= 44 && !!go.getAttribute('aria-label') }; }, bar = () => p.evaluate(BAR);
  for (const size of NARROW) {
    const at = ' at ' + size.width;
    await p.setViewportSize(size);
    await p.waitForTimeout(600);
    const b = await bar(), words = await p.evaluate(WORDS_AT, '.char-strip');
    if (!b.icons || !b.order || !/^true(,true)*$/.test(b.says) || !b.go || words.length) fails.push('IT-24 the top bar' + at + ': ' + JSON.stringify(b) + ' ' + words.join(' | '));
    for (const [key, id] of [['h', 'hunts'], ['o', 'characters'], ['v', 'shop'], ['j', 'farm']]) {
      if (!(await openWin(p, key, id))) { fails.push('IT-24 ' + id + ' did not open' + at); continue; }
      await p.waitForTimeout(900);
      const bad = await p.evaluate(WORDS_AT, '[data-hs-win="' + id + '"]');
      if (id === 'shop' && !(await p.evaluate(() => document.querySelectorAll('.sp-ware .sp-bd').length > 5))) bad.push('CONTROL: no wares on the shelves');
      if (bad.length) fails.push('IT-24 ' + id + at + ': ' + bad.slice(0, 4).join(' | '));
      await shot(p, 'narrow-' + size.width + '-' + id);
      await p.keyboard.press(key);
      await wait(p, (i) => !document.querySelector('[data-hs-win="' + i + '"]:not(.is-leaving)'), id, 3000);
    }
  }
  /* a friend's hero beside the player's four on half a screen: every time and every name of the player's stands whole, "11 h 59 min" in Polish is the long one (T168). The bar repaints
     its own heroes whenever an answer lands, which put a 20-letter name back among the staged ones (GitHub 51560036644), so it is staged and read in one step */
  await p.setViewportSize({ width: 955, height: 936 });
  await p.evaluate(`window.__words = ${WORDS_AT}; window.__bar = ${BAR};`);
  const five = await p.evaluate(async () => {
    const host = document.querySelector('.char-strip'), lis = [...host.querySelectorAll('.char-tab-row')], own = lis.find((li) => li.querySelector('.it-face'));
    const say = (li, name) => { const n = li.querySelector('.char-tab-name'), stam = li.querySelector('.it-stam > b'); n.textContent = name; n.classList.remove('is-long'); if (stam) stam.textContent = '11 h 59 min'; };
    const more = ['Ivo', 'Edda', 'Nell'].map((name) => { const li = own.cloneNode(true); say(li, name); own.parentElement.append(li); return li; });
    document.querySelector('.hs-launchers').style.minWidth = '200px';   // Tasks and six digits of gold
    window.__five = () => { host.style.width = document.querySelector('.hs-launchers').style.minWidth = ''; more.forEach((li) => li.remove()); };
    const wide = host.offsetWidth, staged = (mine, friend) => { const now = [...host.querySelectorAll('.char-tab-row')]; return now.length === 5 && [friend, mine, 'Ivo', 'Edda', 'Nell'].every((n) => now.some((li) => li.querySelector('.char-tab-name').textContent === n)) && [...host.querySelectorAll('.it-stam > b')].every((b) => b.textContent === '11 h 59 min'); };
    /* the friend's own name, twenty letters too: in two lines over its Level, all inside the bar */
    const whole = () => { const li = host.querySelector('.it-heroes .is-ally'), row = host.querySelector('.it-heroes').getBoundingClientRect(), of = (e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect(); }, n = li.querySelector('.char-tab-name'), a = of(n), b = of(li.querySelector('.it-level'));
      return n.scrollHeight <= n.clientHeight + 1 && n.scrollWidth <= n.clientWidth + 1 && a.top >= row.top - 1 && a.bottom <= b.top + 2 && b.bottom <= row.bottom ? '' : [n.scrollHeight, n.clientHeight, n.scrollWidth, n.clientWidth, a.top, a.bottom, b.top, b.bottom, row.top, row.bottom].map(Math.round).join(); };
    const fit = async (mine, from, friend = 'Nell', less = 0) => { for (let k = from; k < from + 20; k++) {
      [...host.querySelectorAll('.char-tab-row.is-ally')].slice(1).forEach((li) => li.remove());
      say(host.querySelector('.char-tab-row.is-ally'), friend);
      say(own, mine);
      own.querySelector('.char-tab-name').classList.toggle('is-long', mine.length > 12);
      own.parentElement.append(...more);
      host.style.width = wide - 1 - less - k % 3 + 'px';   // another size each time, so the row is fitted again, and never far under a real half screen
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 0))));
      if (staged(mine, friend)) return { cut: window.__words('.char-strip'), stand: window.__bar(), cls: host.className, whole: whole() };
    }
    return { cut: ['CONTROL: the five heroes were never on the bar together'], stand: {}, cls: host.className, whole: 'never staged' }; };
    return { ...await fit('Vera Holt', 1), long: (await fit('Bartholomew Ashgrove', 22, 'Nell', 20)).cut, friend: await fit('Vera Holt', 45, 'Bartholomew Ashgrove') };
  });
  await shot(p, 'narrow-five');
  if (five.cut.length || !five.stand.order) fails.push('IT-24 five heroes in the top bar on half a screen: ' + five.cut.join(' | ') + ' ' + JSON.stringify(five.stand) + ' ' + five.cls);
  if (five.friend.whole || five.friend.cut.length) fails.push('IT-24 a friend\'s name of twenty letters beside four heroes is cut: ' + five.friend.whole + ' ' + five.friend.cut.join(' | '));
  /* a 20-letter name does not fit there: it alone gives way, never a time or another hero */
  const pushed = five.long.filter((x) => !/^(cut|wider than its press): "Bartholomew Ashgrove"$|^"Bartholomew Ashgrove" under /.test(x));
  if (pushed.length) fails.push('IT-24 a 20-letter name among five heroes on half a screen pushes the others: ' + pushed.join(' | '));
  await p.evaluate(() => window.__five());
  const out = await p.evaluate(async () => { const { BED, fieldPlan } = await import('/src/shell/windows/town-iron/field.js');
    return [441, 508, 640, 830].map((w) => { const f = fieldPlan(w, 720, 12, 8), n = 12 + f.lots; return [w, f.cols, Array.from({ length: n }, (_, i) => f.at(i)).filter(([x, y]) => x < 0 || x + BED.w > f.w || y + BED.h > f.h).length].join(':'); }).join(); });
  if (out !== '441:2:0,508:3:0,640:3:0,830:4:0') fails.push('IT-24 a field as wide, its beds a row and how many stand outside it: ' + out);
  await p.setViewportSize(VIEW.viewport);
  await p.waitForTimeout(600);
  const wide = await bar();
  if (wide.icons || !wide.order || wide.go) fails.push('IT-24 the words do not come back at 1366: ' + JSON.stringify(wide));
  if (o.errors.length) fails.push('IT-24 console errors: ' + o.errors.slice(0, 2).join(' | '));
  await o.ctx.close();
}

/* IT-34 THE COUNT ON A PORTRAIT (Tyler 2026-12-24: an orange bar down the whole tab). Its own colour is read off the picture the browser draws, since every box on the
   page was right while it happened. The heroes past the account's one are copies of it. */
async function countRule({ fails, open, shot }) {
  const o = await open({ ...VIEW, before: iron, oneHero: true, shippedFonts: true, mutateEnv: (e) => { inTown(e); e.name = 'Dinah'; } });
  const p = o.page;
  if (!o.up || !(await wait(p, () => { const i = document.querySelector('.it-heroes .it-face > *'); return !!i && (i.localName !== 'img' || i.naturalWidth > 0); }, null, 8000))) { fails.push('IT-34 no portrait in the top bar'); await o.ctx.close(); return; }
  await wait(p, () => !document.querySelector('.is-opening'), null, 6000);   // the sign-in's picture lies over the bar until the town's first frame (src/app/opening.js)
  await p.evaluate(() => document.fonts.ready);
  if (await p.evaluate(() => document.querySelectorAll('.it-heroes canvas').length)) fails.push('IT-34 a portrait in the top bar is a canvas');
  for (const size of [VIEW.viewport, NARROW[0]]) {
    await p.setViewportSize(size);
    await p.waitForTimeout(500);
    for (const heroes of [1, 2, 3, 4, 5, 6]) for (const n of ['1', '12']) {
      const at = heroes + ' heroes, ' + n + ', at ' + size.width;
      /* the bar repaints its own heroes whenever an answer lands: staged and read again until the picture is of the staged row */
      let got = null;
      for (let k = 0; k < 6 && !got; k++) {
        const stage = () => p.evaluate(([many, says]) => {
          const list = document.querySelector('.char-unit-heroes'), own = list.querySelector('.char-tab-row');
          [...list.children].slice(many).forEach((li) => li.remove());
          while (list.children.length < many) list.append(own.cloneNode(true));
          return [...list.querySelectorAll('.char-tab')].map((b) => { const g = b.querySelector('.char-badge'), kept = g.textContent === says && g.classList.contains('is-on'); if (g.textContent !== says) g.textContent = says; g.classList.add('is-on');
            const r = g.getBoundingClientRect(), t = document.createRange(); t.selectNodeContents(b.querySelector('.char-tab-name')); return { x: r.left, y: r.top, w: r.width, h: r.height, name: t.getBoundingClientRect().left, kept }; });
        }, [heroes, n]);
        await stage();
        await p.waitForTimeout(80);
        const was = await stage(), png = (await p.screenshot({ clip: { x: 0, y: 0, width: size.width, height: 80 } })).toString('base64'), now = await stage();
        /* a count the page took off since `was` is not in the picture (red one run in three on a busy machine, 2026-12-26) */
        const at0 = (l) => JSON.stringify(l.map(({ kept, ...x }) => x));
        if (at0(was) !== at0(now) || !now.every((x) => x.kept)) continue;
        got = await p.evaluate(async ([src, rows]) => {
          const img = new Image(); img.src = 'data:image/png;base64,' + src; await img.decode();
          const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
          const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
          const probe = document.createElement('i'); probe.style.color = getComputedStyle(document.querySelector('.it-heroes .char-badge')).backgroundColor; document.body.append(probe);
          const want = getComputedStyle(probe).color.match(/\d+/g).slice(0, 3).map(Number); probe.remove();
          /* down the count's own left column, which no digit reaches */
          return rows.map((r) => { const d = g.getImageData(Math.round(r.x) + 1, 0, 1, c.height).data; let k = 0; for (let y = 0; y < c.height; y++) if (want.every((v, i) => Math.abs(d[y * 4 + i] - v) < 3)) k++; return { drawn: k, box: r.h, clear: Math.round(r.name - r.x - r.w) }; });
        }, [png, was]);
      }
      if (!got || got.length !== heroes) fails.push('IT-34 CONTROL: the row never stood still with ' + at);
      else if (got.some((r) => r.drawn !== 16 || r.box !== 16 || r.clear < 0)) fails.push('IT-34 the count on a portrait with ' + at + ': ' + JSON.stringify(got));
      if (heroes === 4 || heroes === 6) await shot(p, 'count-' + size.width + '-' + heroes + '-' + n);
    }
  }
  if (o.errors.length) fails.push('IT-34 console errors: ' + o.errors.slice(0, 2).join(' | '));
  await o.ctx.close();
}

const MUTANTS = [
  ['IT-39 the question widens the bar', 'src/shell/widgets/hunt-topbar.js', "leave.style.width = w >= KEPT_FROM ? w + 'px' : '';", "leave.style.width = '';"],
  ['IT-39 the question runs out of its button', 'src/styles/hunt.css', 'padding: 0 2px; white-space: normal; line-height: 1;', 'padding: 0 2px;'],
  ['IT-38 an invite waits behind the window', 'src/shell/hud.js', 'return front ? alertSpot(', 'return false ? alertSpot('],
  ['IT-38 any notice lies over the window', 'src/shell/hud-room.js', "lines[0].dataset.kind === 'invite' && ", ''],
  ['IT-36 Storage\'s bolts are not offered (the window Tyler had)', 'src/shell/widgets/iron-equip.js', "if (stored > 0) list.push", "if (false) list.push"],
  ['IT-36 the bar keeps the old bolts first', 'src/shell/widgets/iron-equip.js', "return useOnBar(cs, id, false);", "return { ok: true };"],
  ['IT-36 the Market opens on nothing', 'src/shell/windows/market/index.js', "if (find) browseOn(ctx, cs, sc, find);", ""],
  ['IT-33 a hero at a job is nowhere in a hunt', 'src/shell/widgets/iron-elsewhere.js', "  prop(ul, 'hidden', !list.length);", "  prop(ul, 'hidden', true);"],
  ['IT-33 a full party leaves the heroes at home no line', 'src/styles/iron-hud.css', '.is-snug .hp-else .hp-portrait { display: none; }', '.is-snug .hp-else .hp-portrait { display: block; }'],
  ['IT-33 a job says no time left', 'src/shell/widgets/iron-elsewhere.js', "    text(state, left);", "    text(state, '');"],
  ['IT-32 no key shows a hero', 'src/shell/hero-keys.js', "  tab.click();\n", ''],
  ['IT-32 a key shuts the window over the others', 'src/shell/hero-keys.js', "  if (doc.querySelector(COVERS)) return false;\n", ''],
  ['IT-32 a number alone changes the hero', 'src/shell/hero-keys.js', ' || !ev.shiftKey', ''],
  ['IT-34 a portrait is a canvas again', 'src/shell/widgets/iron-top.js', '<img alt="" aria-hidden="true" draggable="false"><b></b></span>', '<canvas></canvas><img alt=""><b></b></span>'],
  ['IT-34 the count runs down the tab', 'src/styles/iron-top.css', 'left: 28px; height: 16px;', 'left: 28px; bottom: 0; height: auto;'],
  ['IT-35 an event\'s line puts the players online away', 'src/shell/hud-room.js', "paired ? way.filter((r) => r.id !== 'events') : way", 'way'],
  ['IT-25 the cards open short', 'src/shell/widgets/party-panel.js', '!!iron && r.anyHunting && ctx.doc', 'false && ctx.doc'],
  ['IT-25 the open cards on a page too short for them', 'src/shell/widgets/party-panel.js', 'CARDS_ROOM = 800,', 'CARDS_ROOM = 0,'],
  ['IT-25 Remove on a card that opened by itself', 'src/styles/iron-hud.css', '.hp-party:not(:has(.hp-manage.is-open)) .hp-kick { display: none; }', '.hp-party:not(:has(.hp-manage.is-open)) .hp-kick { opacity: 1; }'],
  ['IT-26 the controls stand with nobody asking', 'src/styles/iron-hud.css', '.hp-manage:not(.is-open) > :not(.hp-msg) { display: none; }', '.hp-manage { display: block; }'],
  ['IT-26 the panel lies on the hunt\'s plate', 'src/shell/widgets/iron-party.js', '? p.bottom + EDGE - at.top : 0;', '? 0 : 0;'],
  ['IT-26 the ways out stand with the choices', 'src/styles/iron-hud.css', '.hp-manage > .hp-out { order: 2; margin-top: 10px; padding-top: 10px;', '.hp-manage > .hp-out { order: 0; margin-top: 0; padding-top: 0;'],
  ['IT-27 a Wand hero keeps an empty slot', 'src/shell/widgets/iron-bar.js', "cls(bar, 'has-no-last', !of && !CHARMS);", ''],
  ['IT-27 the slot is Ammo for every weapon', 'src/shell/widgets/iron-supplies.js', "if (r && r.melee) return 'whetstone';", "if (r) return 'ammo';"],
  ['IT-27 a whetstone in a hunt says nothing', 'src/shell/widgets/iron-equip.js', "!shoots || r.from === 'storage' ? town : ''", "r.from === 'storage' ? town : ''"],
  ['IT-36 the picture of an available one is no press', 'src/shell/widgets/iron-equip.js', "go && { ...go, say })", 'null)'],
  ['IT-27 its window keeps the last name', 'src/shell/widgets/iron-equip.js', "  text(pane.querySelector('.ik-plate'), lastSlotName(p.of));", ''],
  ['IT-28 the frame says nothing of his Bleed', 'src/shell/widgets/iron-boss.js', "v.fell ? 0 : bleedOn(cs, null, v.monster)", '0'],
  ['IT-28 a pointer on the World\'s mark says nothing', 'src/app/world-pane.js', 'personOf, onScene, onMark, onFirst: drawn });', 'personOf, onScene });'],
  ['IT-28 its tooltip lies over the fight', 'src/shell/widgets/iron-bleed.js', '() => tip(n), false, true);', '() => tip(n));'],
  ['IT-28 the Bleed over, his frame keeps it', 'src/shell/widgets/iron-bleed.js', "else if (ev.type === 'status_off') w.on.delete(ev.t);", ''],
  ['IT-28 the World\'s tooltip stays as the mark goes', 'src/world/world-boot.js', '    if (pointer || marked) readMark();\n', ''],
  ['IT-2 a finished hunt\'s report lies under the bar', 'src/styles/iron-top.css', '[data-scene="hunt"]:where(:has(.ht-bar)) .world-stage', '[data-scene="hunt"] .world-stage'],
  ['IT-24 the place keeps its words on half a screen', 'src/shell/widgets/iron-top.js', "cls(host, 'is-icons', said.over);", "cls(host, 'is-icons', false);"],
  ['IT-24 the pictures say nothing on their hover', 'src/shell/widgets/iron-top.js', "attr(b, 'title', said.over ? b.textContent : null)", "attr(b, 'title', null)"],
  ['IT-24 Hunts keeps its map with no room for it', 'src/styles/hunts-iron.css', '@container hunts (max-width: 1100px)', '@container hunts (max-width: 300px)'],
  ['IT-24 a hero name is cut in Heroes', 'src/styles/heroes.css', '@container heroes (max-width: 940px)', '@container heroes (max-width: 300px)'],
  ['IT-24 a shelf cuts a long name', 'src/shell/windows/shop-iron/shelves.js', '  box.spCols = { key, cols, wide };', '  draw(cols = 12, wide = []); box.spCols = { key, cols, wide };'],
  ['IT-24 a goal loses the end of the hero\'s name (T163)', 'src/styles/iron-shop.css', '.sp-goal .ik-row > span { white-space: normal; overflow-wrap: anywhere; }', '.sp-goal .ik-row > span { overflow: hidden; text-overflow: ellipsis; }'],
  ['IT-24 beds stand past the field', 'src/shell/windows/town-iron/field.js', 'Math.max(1, Math.min(BED.cols, Math.floor((wide - 4) / (BED.w + 4))))', 'BED.cols'],
  ['IT-22 a party on a short page keeps the close view', 'src/world/core/camera.js', 'if (over !== null && base > 1 && over < AUTO_WIDE_TILES * 32 * base) return base - 1;', ''],
  ['IT-22 every page draws the party one step out', 'src/world/core/camera.js', 'export const AUTO_WIDE_TILES = 7.5;', 'export const AUTO_WIDE_TILES = 9;'],
  ['IT-22 + does nothing on a short page', 'src/world/world-boot.js', 'zoom.zoomOf(sc.kind), zoom.own());\n    zoom.show', 'zoom.zoomOf(sc.kind));\n    zoom.show'],
  ['IT-22 the control steps from x2 on a short page', 'src/world/town-zoom.js', "(over === 'hunt' && o.wide && o.wide())", 'null'],
  ['IT-22 a tip waiting unseen pushes the World down', 'src/shell/shell.js', 'const card = bar && phoneMq.matches ? shown(', 'const card = bar ? shown('],
  ['IT-1 a hero not open here says what it does and is cut', 'src/styles/iron-top.css', ', :root[data-ui="iron"] .is-unopened .char-tab-doing:not(.it-level)', ''],
  ['IT-11 the tip\'s More stands in the middle of the card', 'src/styles/iron.css', ' > .hs-coach-more { padding-inline: 0; text-align: left; text-decoration: underline; }', ' > .hs-coach-more { color: var(--k-count); }'],
  ['IT-23 the menu stays beside the bar on half a screen (T159)', 'src/shell/shell-hud.js', 'host.innerWidth < SLIM_UNDER_PX', 'host.innerWidth < 300'],
  ['IT-1 the town\'s tip lies over the open Places menu', 'src/styles/iron-hud.css', ':root[data-ui="iron"]:has(.hi-dock-g .is-menu):not(:has(.hi-dock-g .is-menu [data-coach-ring])) .hs-launchers > .hs-pointer', ':root[data-ui="iron"][data-hud-slim]:has(.hi-dock-g .is-menu):not(:has(.hi-dock-g .is-menu [data-coach-ring])) .hs-launchers > .hs-pointer'],
  ['IT-23 the menu\'s words leave on half a screen (T158)', 'src/styles/iron-hud.css', '.hi-dock-g .hs-launch-word { display: block; font', '.hi-dock-g .hs-launch-word { font'],
  ['IT-23 the players online stay under Stamina (T159)', 'src/data/hud-widgets.js', 'slim: 254', 'slim: 200'],
  ['IT-23 Whetstone runs under the bar\'s corner on half a screen', 'src/styles/iron-hud.css', '[data-hud-slim] .hi-gp.is-equipped > .hi-gh { transform: translateX(-6px); }', '[data-hud-slim] .hi-gp.is-equipped > .hi-gh { letter-spacing: .07em; }'],
  ['IT-24 five heroes cut each other\'s time on half a screen (T168)', 'src/shell/widgets/iron-top.js', 'bare = small.over;', 'bare = false;'],
  ['IT-24 a friend\'s name is cut beside four heroes (T168)', 'src/styles/iron-top.css', 'white-space: normal; overflow-wrap: anywhere; }', '}'],
  ['IT-24 a 20-letter name pushes the others\' times on half a screen', 'src/styles/iron-top.css', '.char-tab-row:not(.is-ally) { min-width: min-content; }', '.char-tab-row:not(.is-ally) { min-width: 76px; }'],
  ['IT-29 a notice lies under the menu\'s row (T166)', 'src/shell/hud-room.js', "      way.push(...dockBars(worldHud.ownerDocument, rel));", '      '],
  ['IT-29 a long name runs under the gold on half a screen (T167)', 'src/styles/iron-hud.css', '@container hud (max-width: 1060px)', '@container hud (max-width: 106px)'],
  ['IT-29 the longest name runs under the gold on a laptop (T169)', 'src/shell/widgets/hunt-topbar.js', 'name.textContent.length > 20', 'name.textContent.length > 200'],
  ['IT-29 the tall cards open beside a wide plate at 1100x800 (T167)', 'src/shell/widgets/party-panel.js', 'SLIM_CARDS_ROOM = 1000', 'SLIM_CARDS_ROOM = 800'],
  ['IT-23 a low half screen squeezes the Mana bars of a party of four', 'src/shell/shell-hud.js', 'LOW_UNDER_PX = 740', 'LOW_UNDER_PX = 100'],
  ['IT-23 half a screen cuts Character to the room over the menu', 'src/shell/window-fit.js', ' || (slim && needed(w) > (dockCap(at, floor, gap) ?? Infinity))', ''],
  ['IT-23 the purse lies on the ground\'s name on half a screen', 'src/styles/iron-top.css', '  :root[data-ui="iron"]:not([data-hud-slim], [data-first-fight]) .app', '  :root[data-ui="iron"]:not([data-first-fight]) .app'],
  ['IT-23 the menu lies on the Hunts window on half a screen', 'src/shell/window-fit.js', "w.classList.contains('is-modal') || slimHud(w))", "w.classList.contains('is-modal'))"],
  ['IT-23 a narrow HUD keeps the wide action bar (H159)', 'src/styles/iron-hud.css', '.hb-bar.hi-bar { --hi-slot: 40px; --hi-sup: 48px; }', '.hb-bar.hi-bar { --hi-slot: 48px; --hi-sup: 56px; }'],
  ['IT-23 the skill\'s name comes back to the small slot (H159)', 'src/styles/iron-hud.css', '  :root[data-ui="iron"] .hi-lock:not(.is-arm) > span { display: none; }\n', ''],
  ['IT-23 the longest weapon word stays on the small slot', 'src/styles/iron-hud.css', '  :root[data-ui="iron"] .hi-lock.is-arm.is-long > span { display: none; }', '  :root[data-ui="iron"] .hi-lock.is-arm.is-long > span { opacity: .99; }'],
  ['IT-21 Chat lies over the dock', 'src/shell/shell.js', 'bars.concat(dockBars(doc, rel), feed', 'bars.concat(feed'],
  ['IT-21 the Analyzer reads through Chat', 'src/styles/iron-chat.css', '.is-over { background: var(--k-void); }', '.is-over { color: var(--k-value); }'],
  ['IT-21 the zoom is no floor', 'src/shell/hud-room.js', "(uiIron(doc) ? Array.from(doc.querySelectorAll('.hi-dock, #panel-world .world-zoom:not([hidden])'))", "(uiIron(doc) ? Array.from(doc.querySelectorAll('.hi-dock'))"],
  ['IT-20 Chat stands on a list a tip has short', 'src/shell/hud-room.js', "(e.closest('.is-short') ? fullFeed(q, e.ownerDocument) : q)", 'q'],
  ['IT-22 the hunt\'s panels do not wait for its ground (H105)', 'src/app/world-pane.js', " && !pane.hasAttribute('data-coming');", ';'],
  ['IT-22 the page is named before the ground is drawn (H105)', 'src/world/scene-turn.js', 'if (!waits || !named) turn(sc);', 'turn(sc);'],
  ['IT-22 Hunts turns to the hunt over the town (H105)', 'src/shell/windows/hunts.js', "if (iron && now && !sc.nowShown && !sc.opened &&", 'if (false &&'],
  ['IT-22 the panels held back wait for the next press to come back', 'src/world/scene-turn.js', 'if (over) onScene();', ''],
  ['IT-22 a ground that never loads keeps the panels away (H105)', 'src/world/scene-turn.js', 'on && now() - from < COMING_MAX_MS', 'on'],
  ['IT-19 the slain hero\'s whole line falls under its bars', 'src/shell/widgets/party-panel.js', 'card && fellSeat(seen) ? drawnHud().slainWord() : words', 'words'],
  ['IT-1 a resting hero shows no Stamina', 'src/shell/widgets/iron-top.js', "cls(tab, 'is-resting', rests);", "cls(tab, 'is-resting', false);"],
  ['IT-1 Heroes is gone from the top bar', 'src/shell/launcher.js', 'hud.heroesHtml(ctx) + ', ''],
  ['IT-2 the World keeps its old edge', 'src/styles/iron-top.css', '.game #panel-world { padding: 0; }', '.game #panel-world { padding: 9px; }'],
  ['IT-3 the strip stays in a hunt', 'src/styles/iron-top.css', '> .char-strip { display: none; }', '> .char-strip { opacity: 1; }'],
  ['IT-3 the small bar lies on the Analyzer', 'src/styles/iron-top.css', '{ right: 298px; }', '{ right: 14px; }'],
  ['IT-4 the charcoal comes back', 'src/styles/iron-hud.css', '.hi-analyzer.hh-panel::before { display: none; }', '.hi-analyzer.hh-panel::before { opacity: 1; }'],
  ['IT-4 the party\'s figure needs a press', 'src/shell/widgets/iron-analyzer.js', "prop(line, 'hidden', !all || !all.rated);", "prop(line, 'hidden', true);"],
  ['IT-4 the tabs read as one line', 'src/styles/iron-hud.css', '.hi-analyzer .ha-tab { padding-inline: 1px; font-size: var(--t-micro);', '.hi-analyzer .ha-tab { padding-inline: 1px;'],
  ['IT-4 a long name squeezes Party', 'src/styles/iron-hud.css', '.hi-an-scope[data-scope="party"] { flex: none; }', '.hi-an-scope[data-scope="party"] { flex: 0 1 auto; }'],
  ['IT-3 the leader\'s rule is two dead presses', 'src/styles/iron-hud.css', '.hp-rule.is-read .hh-seg[aria-pressed="false"] { display: none; }', '.hp-rule.is-read .hh-seg[aria-pressed="false"] { opacity: 1; }'],
  ['IT-3 a long name is cut in the Party', 'src/styles/iron-hud.css', '.hp-name.is-long { font-size: var(--t-micro); letter-spacing: 0; }', '.hp-name.is-long { letter-spacing: .06em; }'],
  ['IT-4 the last tab is cut off', 'src/styles/iron-hud.css', '.hi-analyzer .ha-tab { padding-inline: 1px; font-size: var(--t-micro); letter-spacing: 0; }', '.hi-analyzer .ha-tab { padding-inline: 6px; }'],
  ['IT-7 the plate says Leave Hunt while the party leaves', 'src/shell/widgets/hunt-topbar.js', "if (going) for (const w of leave.querySelectorAll('span:not(.ht-leaving)')) prop(w, 'hidden', true);", ''],
  ['IT-7 a line hangs over the Analyzer while it counts', 'src/shell/widgets/hunt-topbar.js', "</span></div>' + hud.targetHtml();", "</span></div>' + hud.targetHtml() + '<p class=\"ht-why\" hidden>' + t('hud.leave_why') + '</p>';"],
  ['IT-7 the plate shrinks once confirmed', 'src/shell/widgets/hunt-topbar.js', "going ? leave.offsetWidth + 'px' : ''", "''"],
  ['IT-1 Invite All takes a hero\'s name', 'src/styles/iron-top.css', 'flex: none; width: min-content; align-self: stretch;', 'flex: none; align-self: stretch;'],
  ['IT-7 the first press says nothing of the second', 'src/shell/widgets/hunt-topbar.js', 'if (!msg.textContent) text(msg, again);', ''],
  ['IT-7 the coach\'s card hides Press again to leave', 'src/styles/iron-hud.css', ':not(:empty)) { z-index: 6; }', ':not(:empty)) { z-index: auto; }'],
  ['IT-7 the plate shrinks as it asks', 'src/styles/iron-hud.css', ".ht-leave-q { font-style: normal; visibility: hidden; }", ".is-leave:not([data-sure]) > .ht-leave-q { display: none; }"],
  ['IT-10 four suggestions stand over the hunting task', 'src/shell/widgets/iron-tasks.js', 'const SUGGESTED_MIN = 2;', 'const SUGGESTED_MIN = 9;'],
  ['IT-10 the list runs on under the Chat', 'src/shell/hud-room.js', '[...bars, c] : bars', 'bars : bars'],
  ['IT-10 a tall screen holds suggestions back', 'src/shell/widgets/iron-tasks.js', 'let n = most;', 'let n = Math.min(most, 2);'],
  ['IT-5 every player gets the new strip', 'src/app/character-strip.js', 'const iron = ironHud(doc);', "const iron = { dressStrip: (h) => h.prepend(doc.createElement('i')) };"],
  ['IT-1 the gold\'s room is kept twice and four names are cut', 'src/app/character-strip.js', 'row && !ironHud(doc) ?', 'row ?'],
  ['IT-1 back from a hunt the name waits for the next look', 'src/shell/widgets/iron-top.js', 'seen.observe(host); ', ''],
  ['IT-1 a long name keeps the wide face', 'src/shell/widgets/iron-top.js', 'LONG_NAME = 12;', 'LONG_NAME = 99;'],
  ['IT-1 the Stamina in the top bar stands still', 'src/app/character-strip.js', '!doc.hidden && host.offsetWidth && ironHud(doc)', 'false'],
  ['IT-18 a notice lies on the medallion', 'src/shell/hud-room.js', "querySelectorAll('.hi-medal, .hi-medal .hi-name')", "querySelectorAll('.none')"],
  ['IT-3 the crown stands off a short name', 'src/styles/iron-hud.css', '.hp-name { min-width: 0; ', '.hp-name { '],
  ['IT-17 the row never narrows', 'src/shell/widgets/iron-top.js', 'if (sum(full) <= room) return', 'if (sum(full) >= 0) return'],
  ['IT-17 a friend\'s line stays long', 'src/shell/widgets/iron-top.js', "cls(host, 'is-close', close);", "cls(host, 'is-close', false);"],
  ['IT-1 a long name is cut', 'src/shell/widgets/iron-top.js', 'HERO_MAX = 272', 'HERO_MAX = 100'],
  ['IT-3 the feed runs into the action bar', 'src/shell/hud-room.js', '      holdFeed(plate, bars);\n', ''],
  ['IT-3 the Party\'s details run down onto the feed', 'src/shell/hud-room.js', 'if (!feed || !feed.offsetHeight) return out;', 'return out;'],
  ['IT-3 the feed steps out from under a window', 'src/shell/hud-room.js', 'const left = onBar || kept ? null : to;', 'const left = onBar ? null : to;'],
  ['IT-8 the tip lies over Supplies', 'src/shell/hud-room.js', "...worldHud.querySelectorAll('.hi-supwin.is-open')", ''],
  ['IT-8 the tip\'s arrow points past what it names', 'src/shell/iron-tip.js', "side: 'bottom', tip: inside(mid - x, 14, w - 14)", "side: 'bottom', tip: 14"],
  ['IT-8 a slot under a still pointer opens its tooltip', 'src/shell/widgets/iron-layers.js', "if (ev.type === 'mouseover' && still)", 'if (false)'],
  ['IT-11 a tip with no room is drawn all the same', 'src/styles/iron-hud.css', ':is(.is-coach-waiting, .is-coach-waiting > .hs-launchers) > .hs-pointer { visibility: hidden; }', '.is-coach-waiting > .hs-launchers > .hs-pointer { visibility: hidden; }'],
  ['IT-8 a waiting tip\'s ring stays', 'src/shell/launcher-coach.js', " && !r.querySelector('.is-coach-waiting')", ''],
  ['IT-11 a tip knows one column', 'src/shell/hud-room.js', 'was.far ? [far, near] : [near, far]', '[near]'],
  ['IT-11 the loot list never gives a tip room', 'src/shell/hud-room.js', "plate.classList.toggle('is-short', on)", "plate.classList.toggle('is-short', false)"],
  ['IT-11 Show Loot breaks in two', 'src/styles/iron-hud.css', 'color: var(--k-title); white-space: nowrap; }', 'color: var(--k-title); } :root[data-ui="iron"] .hi-feed-ground > .hh-tool { min-width: 124px; }'],
  ['IT-14 the notices lie over Item Details', 'src/shell/hud-room.js', ", .hs-win:not(.is-leaving) .iv-item.is-on'));", "'));"],
  ['IT-14 a notice once narrow stays hidden', 'src/shell/hud-room.js', "if (!at && alerts.style.getPropertyValue('--hs-alert-w'))", 'if (false)'],
  ['IT-14 the count under a cut stack is part of its height while it shows', 'src/shell/hud-room.js', 'more && more.offsetHeight ? ', 'false ? '],
  ['IT-29 a cut stack forgets the count under it', 'src/shell/hud-room.js', 'const hang = more ? ', 'const hang = false ? '],
  ['IT-14 Item Details comes and nothing makes way', 'src/shell/windows/inventory/item-place.js', "  if (typeof ctx.place === 'function') ctx.place();", ''],
  ['IT-11 a tip lies on the "2 more" line', 'src/shell/hud-room.js', ':is(.hw-alert-list, .hw-alerts-more)', '.hw-alert-list'],
  ['IT-3 the loot list cuts every name at 1440', 'src/styles/iron-hud.css', '@container hi-feed (max-width: 289px)', '@media (max-height: 899px)'],
  ['IT-3 the loot list cuts a long name beside open ground', 'src/styles/iron-hud.css', 'width: min(356px, var(--feed-w, 290px))', 'width: min(290px, var(--feed-w, 290px))'],
  ['IT-13 the boss keeps the bare bar', 'src/shell/widgets/boss-bar.js', 'if (hud) { hudSheet(ctx.doc); return hud.bossHtml(UNDER); }', ''],
  ['IT-13 a boss reads like any rat', 'src/shell/widgets/iron-boss.js', "row.boss ? t('widgets.boss_level', { n }) : ", ''],
  ['IT-13 the empty bar stays over the win', 'src/shell/widgets/iron-boss.js', "prop(bar, 'hidden', v.fell && v.wins !== null);", "prop(bar, 'hidden', false);"],
  ['IT-13 the frame drops as he is struck', 'src/styles/iron-hud.css', '.hs-boss.hi-target { margin-top: -4px;', '.hs-boss.hi-target {'],
  ['IT-13 a long name is cut', 'src/styles/iron-hud.css', '.hi-target.is-boss:not([hidden]) { width: 320px; }', ''],
  ['IT-12 the plate says Last Hunt while the party hunts', 'src/shell/widgets/hunt-topbar.js', 'iron.patchWayBack(el, ctx); ', ''],
  ['IT-12 the way back goes as the Report is closed', 'src/shell/shell-hud.js', 'back || !summaryDone(', '!summaryDone('],
  ['IT-12 the plate reads above a window\'s name', 'src/shell/shell.js', "w.matches('.is-modal, .is-centred')", "w.matches('.is-modal')"],
  ['IT-12 a climb takes a hero back in', 'src/shell/widgets/iron-fallen.js', '!way || !takesBack(way.hunt)', '!way'],
  ['IT-12 Rejoin Party goes nowhere', 'src/shell/widgets/hunt-topbar.js', "if (action === 'way-back')", "if (action === 'no-way')"],
  ['IT-15 the HUD\'s words select under a drag', 'src/styles/iron-hud.css', '.app.is-game { -webkit-user-select: none; user-select: none; }', '.app.is-game { }'],
  ['IT-31 Work Time is never read', 'src/shell/widgets/iron-bar.js', 'if (!hero) patchWorkRow(el, ctx);', ''],
  ['IT-31 the two bars are two lengths', 'src/styles/iron-hud.css', 'grid-column: 1 / -1; grid-template-columns: subgrid;', 'grid-column: 1 / -1;'],
  ['IT-37 the plus names the answer the page held', 'src/shell/widgets/work-time-buy.js', 'answerWithin(() => cs.load())', 'answerWithin(() => Promise.resolve())'],
  ['IT-37 the plus is drawn and goes nowhere', 'src/shell/widgets/action-bar.js', "if (action.startsWith('wtime-'))", "if (action.startsWith('no-wtime-'))"],
  ['IT-37 a day too short gives no reason', 'src/shell/widgets/work-time-buy.js', "s.reading ? '' : workQuoteWords(q, purse, now)", "''"],
  ['IT-30 no card moves closer', 'src/shell/hud-room.js', 'if (!phone && uiIron(el.ownerDocument)) fitCards(el, body, avail);', ''],
  ['IT-30 the cards stay close for good', 'src/shell/hud-room.js', 'void (at(0) || at(1) || at(2));', 'void (at(1) || at(2));'],
  ['IT-15 the Analyzer stays under Tasks and the gold', 'src/shell/widget-move.js', 'if (onCorner(el)) hud.putBack(id); else ', ''],
  ['IT-15 Hunts is named over the Inventory\'s icon', 'src/styles/iron-hud.css', '{ --dock-up: 56px; }', '{ --dock-up: 0px; }'],
  ['IT-16 R never shuts Services', 'src/shell/shell.js', 'onTab: (id, tab) => uiIron(doc) && tabShown(layer, id, tab), ', ''],
  ['IT-16 T leaves the bag it opened', 'src/shell/windows/storage.js', "ctx.wm.openWith('storage', 'inventory')", "ctx.wm.open('inventory')"],
  ['IT-16 a locked key names the old Hunt Summary', 'src/shell/key-locked.js', "row.id === 'hunt-summary' ? t('panes.hunt_summary') : row.label", 'row.label'],
  ['IT-9 Chat stays where the menu pushed it', 'src/shell/window-fit.js', 'same ? was.put : w.offsetTop', 'false ? was.put : w.offsetTop'],
  ['IT-6 the phone keeps the new bar\'s parts', 'src/app/character-strip.js', 'drawnHud().undressStrip(host); ', ''],
];

/* Two layers keep the longest name off the gold on a laptop: its own row's start (hunt-topbar.js is-long) and the slide clear of Tasks (iron-place.js
   slideBar, proven alone by tests/iron-centre.mjs IC-13). Either alone holds it, so the planted fault takes both. */
const COMPANION = {
  'IT-29 the longest name runs under the gold on a laptop (T169)': ['src/styles/iron-hud.css', ' translate: var(--ht-px, 0);', ''],
};

const ONLY = process.argv.includes('--only') ? { rules: process.argv[process.argv.indexOf('--only') + 1].split(',') } : null;   // while a rule is written
async function main() {
  const g = { guard: 'tests/iron-top.mjs', green: 'heroes, place, Tasks, Heroes and gold in three pieces over a World that fills the screen; small beside the Analyzer in a hunt; the Analyzer see-through with its five tabs; the switch off as it was',
    pure: null, checks, mutants: MUTANTS, companion: COMPANION, judges: {} };
  if (process.argv.includes('--mutate')) return mutate(g);
  return plain(g);
}

main().then((code) => process.exit(code));
