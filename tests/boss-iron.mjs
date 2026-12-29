#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/boss-iron.mjs — CALL OUT AND BOSS HALL IN THE NEW HUNTS WINDOW (?ui=iron; the owner-approved prototype, 2026-12-23):
// src/shell/windows/boss-iron.js, the room it stands in (boss-room.js), its door (boss-door.js) and its sheet (src/styles/boss-iron.css).
//
//   node tests/boss-iron.mjs                  every rule, the page ones in the real page on a stub server
//   node tests/boss-iron.mjs --pure           the rules no page is needed for
//   node tests/boss-iron.mjs --mutate         every planted defect must turn its rule RED
//   ... --shots DIR                           the page at each size, for the visual gate
//
//   BI-1  each boss at 1366x768, 1911x936 and 2560x1440, and at 1366 in Polish and Portuguese: his room is drawn, his three health marks are
//         under it, the Risk and the press are whole in the window, no word is cut, and a longer page ends on a whole row with an arrow
//   BI-2  the boss has a tab of his own beside the hunt's, on a ground with one alone: his page takes the hunt's foot, so one row of plates (the ground's Depth Limit or the boss's Risk) and one main press
//         stand at a time, and any other tab brings the hunt's back
//   BI-3  Call Out: the slider, its two steps and Max pick the fights, a held step goes on, never past what the stamina covers; the stamina is the
//         server's own total for that count, never a product made here; on Steady with nothing wrong one press sends that count and the quoted price
//   BI-4  on Bold, and into a fight likely lost, the first press asks and sends nothing; Cancel takes the question away; the second sends one call
//   BI-5  the wins still owed: each hero's own count, no slider, and the hunt's own foot in place of the boss's: Start Hunt is how they are won (2026-12-29:
//         the tab had one press, and it was off). Nothing sent
//   BI-6  Boss Hall: the key, the day's loot and the chance, twenty pieces; the press always asks, then sends one entry; with no key it is off and says so
//   BI-7  what the page says of a fight is the rules' own: the hall's advice, "twice as often", what no Blessing costs, a short word for every piece in the
//         three languages, a room for every boss, his own page's Level, an add's name counted in Polish
//   BI-9  a fight is said to be likely lost by the whole party, its Risk and its past win, never by one hero's Level alone
//   BI-8  over a hunt nothing can be sent from it, and it says where it can
//   BI-9  no answer from the server: the press stays off, first loading, then not available
//   BI-10 the switch off: today's two panels, and neither this module nor its sheet is asked for
// Exit: 0 green · 1 a rule failed · 2 harness error.
// ci-step: in-page-45 | Call Out and Boss Hall under the new interface - fit at three sizes, one Risk at a time, the server's own numbers, a question before a risky fight
// ci-run: node tests/boss-iron.mjs
// ci-run: node tools/mutant-gate.mjs node tests/boss-iron.mjs --mutate
// mutant-anchors: src/shell/windows/boss-iron.js src/shell/windows/boss-door.js src/shell/windows/boss-call-pane.js src/shell/windows/hunt-facts.js src/styles/boss-iron.css src/data/boss-rooms.js src/data/monsters.js src/data/text/pl-PL/plurals.js
// ════════════════════════════════════════════════════════════════════════
import { cpSync, existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { wait, openWin, pageRun, plain, mutate } from './_alpha-windows.mjs';
import { charXpForLevel } from '../src/core/xp.js';
import { MONSTERS } from '../src/data/monsters.js';
import { HUNT_CHART } from '../src/data/hunt-chart.js';

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const W = '[data-hs-win="hunts"] ';
const SIZES = [{ width: 1366, height: 768 }, { width: 1911, height: 936 }, { width: 2560, height: 1440 }];
const drops = (id) => MONSTERS[id].drops.map((d) => ({ item: d.id, ppm: Math.round(d.ch * 1000000), band: 'common' }));

/* THE SERVER'S QUOTE (hr_boss_call_view). The stamina of n fights is DELIBERATELY not n times one: a page that multiplies shows another number */
const quote = (call, o = {}) => {
  const q = Object.assign({ call, available: true, why: null, who: null, price: 0, fight_fee: 0, fee_pm: 1000, event: null, fight_stamina_ms: 150000, max_fights: 100, limit_ms: 600000, stamina_ms: 28800000, covers: 40, heroes: 4, seats: 4, alone: false,
    drops: drops(call + '_called'), danger: { boss_level: 16, under: 0, lowest: 60, tank: true, healer: true, no_food: 0 }, wins: { boss: call, need: 10, have: 10, short: [] } }, o);
  q.totals = { fee: Array.from({ length: q.max_fights }, () => 0), stamina_ms: Array.from({ length: q.max_fights }, (_, i) => (i + 1) * q.fight_stamina_ms + 30000) };
  return q;
};
const hall = (o = {}) => Object.assign({ boss: 'lord_krell', taken: false, next_at: null, key: { seat: 0, own: true, name: null }, seats: 4, left: 4, first: true }, o);
const RAT = { hunt: 'millrace_sewer', level: 60, quote: quote('rat_king') };
const LOW = { hunt: 'coppercap_warrens', level: 34, quote: quote('chief_coppercap', { danger: { boss_level: 38, under: 4, lowest: 34, tank: false, healer: false, no_food: 0 } }) };
const OWED = { hunt: 'coppercap_warrens', level: 60, quote: quote('chief_coppercap', { available: false, why: 'call_wins', wins: { boss: 'chief_coppercap', need: 10, have: 7, short: [{ name: 'Maela', have: 4 }] } }) };
const KRELL = { hunt: 'krells_hold', level: 110, keys: 2, hall: hall() };

/* a party of four in town, or on the hunt `now` */
const account = ({ level, keys = 0, hall: day = null, risk = 'steady', now = null }) => (e) => {
  if (!now) for (const k of ['hunt', 'hunt_analyzer', 'hunt_track', 'hunt_events']) delete e[k];
  else e.hunt.hunt_id = now;
  e.level = level; e.skills.level = charXpForLevel(level);
  e.state = Object.assign({}, e.state, { level_xp: charXpForLevel(level) }, now ? {} : { active_kind: 'idle', active_id: null });
  e.stamina = { ms: 9 * 3600e3, at: e.now, max_ms: 12 * 3600e3, hunting: !!now };
  e.danger = { risk: 'steady', held: {}, limit: 25, rooms: Object.fromEntries(['millrace_sewer_called', 'coppercap_warrens_called', 'krells_hold_hall'].map((room) => [room, risk])) };   // a boss room keeps its own Risk (room-risk.js)
  e.party = { id: '11111111-1111-4111-8111-111111111111', hunt: now, max: 4, leader_seat: 0, self_seat: 0, leader: 1, self: 1, open: true, leave_together: false, invited: [],
    members: [['Aldric', 'sword', 'damage'], ['Brannoc', 'shield', 'tank'], ['Maela', 'staff', 'healer'], ['Tamsin', 'bow', 'damage']]
      .map(([name, weapon, role], i) => ({ seat: i, unit: null, name, level, weapon, role, hunting: !!now, away: false, hp: 200, hp_max: 220, mana: 50, mana_max: 60, stamina_ms: (9 - i) * 3600e3 })) };
  if (day) e.boss_halls = { krells_hold: day };
  if (keys) e.inventory = Object.assign({}, e.inventory, { hall_key: keys });
};

const sent = (s, name) => s.calls.filter((c) => c.name === name).map((c) => c.body);
const press = (page, sel) => page.click(W + sel);
const read = (page, sel) => page.evaluate((s) => { const e = document.querySelector(s); return e ? e.innerText.replace(/\s+/g, ' ').trim() : null; }, W + sel);
const up = (page, sel) => page.evaluate((s) => [...document.querySelectorAll(s)].some((e) => e.getClientRects().length > 0), W + sel);

/* has the room's picture come: a pixel in its middle that is not empty */
const PAINTED = (w) => { const c = document.querySelector(w + '.bf-room > canvas'); return c.getContext('2d').getImageData(c.width >> 1, c.height >> 1, 1, 1).data[3] > 0; };
/* the boss's page as it stands: the picture, what lies outside the window, every word cut short, the row the page ends through, and its arrow */
const LOOK = (w) => {
  const root = document.querySelector(w + '.hw-hunts'), win = root.closest('.hs-win').getBoundingClientRect(), page = root.querySelector('.hw-hd-page'), box = page.getBoundingClientRect(), shown = (e) => e.getClientRects().length > 0;
  const cv = root.querySelector('.bf-room > canvas'), c = cv.width ? cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data : [], colors = new Set();
  for (let i = 0; i < c.length; i += 4) colors.add(c[i] << 16 | c[i + 1] << 8 | c[i + 2]);
  const out = [...root.querySelectorAll('.bf-foot, .bf-foot button')].filter(shown).filter((e) => { const b = e.getBoundingClientRect(); return b.bottom > win.bottom || b.right > win.right || b.top < box.bottom - 1; }).map((e) => e.className);
  const words = [...root.querySelectorAll('.bf-page *, .bf-foot *')].filter((e) => shown(e) && [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim()));
  const long = words.filter((e) => { const r = document.createRange(); r.selectNodeContents(e); const b = r.getBoundingClientRect(), p = e.parentElement.closest('button, li, section, div').getBoundingClientRect(); return e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline' || b.right > p.right + 2 || b.left < p.left - 2; }).map((e) => e.textContent.trim());
  const row = words.filter((e) => page.contains(e)).map((e) => [e.textContent.trim(), e.getBoundingClientRect()]).find(([, b]) => b.top < box.bottom - 3 && b.bottom > box.bottom + 3);
  /* the drops that would stand whole in the page's own height and wait under its cut instead: a grid read as one row gives the page away up to its first cell */
  const top = box.top - page.scrollTop, cut = page.style.maxHeight, cells = [...page.querySelectorAll('.bf-page > section > ul')].filter((u) => getComputedStyle(u).display === 'grid').map((u) => [...u.children].filter(shown).map((e) => e.getBoundingClientRect()).map((b) => [b.top - top, b.bottom - top]));
  page.style.maxHeight = '';
  const lim = page.clientHeight;
  page.style.maxHeight = cut;
  const kept = cells.reduce((n, g) => { const edge = Math.min(...g.filter(([, b]) => b > lim + 1).map(([t]) => t)); return n + g.filter(([, b]) => b <= edge + 1 && b > box.height + 1).length; }, 0);
  return { kept, colors: colors.size, wide: cv.getBoundingClientRect().width, room: root.querySelector('.bf-room').clientWidth, marks: [...root.querySelectorAll('.bf-mark')].filter((e) => e.getBoundingClientRect().bottom <= box.bottom + 1).length, out, long, row: row ? row[0] : '',
    over: page.scrollHeight > page.clientHeight + 2, arrow: shown(root.querySelector('.hw-hd-more > .hf-more')) };
};

/* ── the rules no page is needed for, over the src at `base` ── */
async function pure(base = ROOT) {
  const imp = (p) => import(pathToFileURL(join(base, p)).href), fails = [], bad = (id, what, v) => fails.push(id + ' ' + what + ' ' + JSON.stringify(v));
  const { BOSS_ROOMS, ROOM_SIZES, HALL_ADVICE } = await imp('src/data/boss-rooms.js'), { BOSS_HALLS } = await imp('src/data/boss-halls.js'), { BOSS_CALLS } = await imp('src/data/boss-calls.js'), { BLESSING } = await imp('src/data/blessings.js');
  const { MONSTERS: M, shownLevelOf } = await imp('src/data/monsters.js'), { BOSSFIGHT_TEXT } = await imp('src/data/text/bossfight.js'), { fightOn, needsOf, prizesOf, callDrops, fightTime } = await imp('src/shell/windows/boss-iron.js');
  /* the hall's advice, as numbers, says what the hall's own tip lines say */
  for (const [id, a] of Object.entries(HALL_ADVICE)) {
    const said = ((BOSS_HALLS[id] || {}).bars || []).join('\n'), want = ['Eat under ' + a.eat + '%', 'when ' + a.circle.heroes + ' are under ' + a.circle.under + '%', 'Greater Mend under ' + a.mend + '%'].concat(a.party ? ['a tank, a healer, a hammer and a mage'] : []);
    if (want.some((x) => !said.includes(x))) bad('BI-7', 'the advice of ' + id + ' is not its hall\'s', [a, said]);
  }
  if (BLESSING.cutPm !== 500) bad('BI-7', 'a death with no Blessing no longer costs twice as much', BLESSING.cutPm);
  const grounds = Object.values(BOSS_CALLS).map((c) => c.from).concat(Object.keys(BOSS_HALLS));
  for (const hunt of grounds) {
    const F = fightOn(hunt);
    if (!F) { bad('BI-7', hunt + ' has a boss and no page', null); continue; }
    if (!Object.keys(ROOM_SIZES).every((z) => existsSync(join(ROOT, 'assets/ui/iron/depth/boss-' + hunt + '-' + z + '.png')))) bad('BI-7', hunt + ' lacks a picture of its room', Object.keys(BOSS_ROOMS));
    const p = M[F.boss].phases, own = BOSS_CALLS[F.row.id] ? M[BOSS_CALLS[F.row.id].of] : M[F.boss];
    if (F.level !== shownLevelOf(own) || F.waves.some((x) => x.level !== shownLevelOf(M[x.id.replace(/_called$/, '')]))) bad('BI-7', hunt + ' reads another Level than the creature\'s own page', [F.level, F.waves]);
    if (F.at.adds !== p.addsPm / 10 || F.at.rage !== p.enragePm / 10 || F.waves.reduce((n, x) => n + x.n, 0) !== F.adds.length || F.rage !== Math.round(p.enrageAtkPm / 10 - 100)) bad('BI-7', hunt + ' reads another fight', [F.at, F.waves, F.rage]);
    if (F.haste && F.haste.times !== 2) bad('BI-7', hunt + '\'s enrage does not bring its attack twice as often', F.haste);
    if (F.kind === 'hall') for (const d of prizesOf(F, null)) if (!BOSSFIGHT_TEXT['cap_' + d.id]) bad('BI-7', 'a piece with no short word', d.id);
    if (F.kind === 'call' && (callDrops(F, null)[0] || {}).id !== BOSS_CALLS[F.row.id].callOnly) bad('BI-7', hunt + ' does not lead with what only Call Out drops', callDrops(F, null)[0]);
  }
  /* an add's name beside its count, in Polish */
  const { manyName } = await imp('src/data/text/pl-PL/plurals.js'), { PACK } = await imp('src/data/text/pl-PL/pack.js');
  for (const hunt of grounds) for (const x of fightOn(hunt).waves.filter((y) => y.n > 1)) { const one = PACK.src[M[x.id].name]; if (!one || manyName(one, x.n) === one) bad('BI-7', 'one add\'s name beside a count in Polish', x.n + ' ' + one); }
  /* what needs attention: a missing tank says so and asks nothing, a hero under the boss's Level stands first */
  const F = fightOn('millrace_sewer'), q = { danger: { bossLevel: 16, under: 1, lowest: 9, tank: false, healer: true, noFood: 0 } }, seats = [{ key: 'a', name: 'Ann', level: 9 }, { key: 'b', name: 'Bo', level: 20 }];
  const list = needsOf({ F, seats, risk: 'steady', q, need: 17 });
  if (list.map((l) => l.key + (l.hot ? '!' : '')).join() !== 'lost!,under,tank' || !list[1].say.includes('Ann') || !list[0].say.includes('17')) bad('BI-7', 'what needs attention', list);
  /* BI-9 a fight is called likely lost by the party that goes, never by one Level alone (owner's playtest 2026-12-26: a Level 9 four with a tank and a healer read it and won) */
  const { lostWith } = await imp('src/shell/windows/boss-call-pane.js'), room = (o) => ({ danger: { bossLevel: 16, under: 1, lowest: 9, tank: true, healer: true, noFood: 0, ...o } });
  for (const [what, o, x, want] of [['his four at Level 9, Bold', {}, { risk: 'bold', heroes: 4 }, false], ['the same on Steady', {}, { risk: 'steady', heroes: 4 }, false], ['one bar with no food, Steady', { noFood: 1 }, { risk: 'steady', heroes: 4 }, true],
    ['no healer', { healer: false }, { risk: 'bold', heroes: 4 }, true], ['no tank', { tank: false }, { risk: 'steady', heroes: 4 }, true], ['alone', { tank: false, healer: false }, { risk: 'bold', heroes: 1 }, true], ['Level 4', { lowest: 4 }, { risk: 'bold', heroes: 4 }, true],
    ['Level 7 on Steady', { lowest: 7 }, { risk: 'steady', heroes: 4 }, true], ['...who won it before', { lowest: 7 }, { risk: 'steady', heroes: 4, won: true }, false], ['won before, with no tank now', { lowest: 7, tank: false }, { risk: 'steady', heroes: 4, won: true }, true],
    ['Level 60 with no food', { lowest: 60, noFood: 2 }, { risk: 'bold', heroes: 4 }, false]]) if (lostWith(room(o), BOSS_CALLS.rat_king, x) !== want) bad('BI-9', what, !want);
  if (fightTime(150000).replace(/\u00a0/g, ' ') !== '2m 30s' || fightTime(600000) !== '10m') bad('BI-7', 'a length', [fightTime(150000), fightTime(600000)]);
  return fails;
}

const ONLY = process.argv.includes('--only') ? { rules: process.argv[process.argv.indexOf('--only') + 1].split(',') } : null;   // while a rule is written
async function checks(overrides, shots, opts) {
  return pageRun(overrides, shots, ONLY ? Object.assign({}, opts, ONLY) : opts, () => pure(), async ({ fails, open, shot, runs }) => {
    /* the window on the boss's ground; `side` 'boss' opens his tab */
    const show = async (id, viewport, o, side = 'boss') => {
      const at = await open({ viewport, shippedFonts: true, mutateEnv: account(o), answer: { hr_boss_call_view: () => (o.quote ? { ok: true, quote: o.quote } : { ok: false, error: 'not_available' }) }, before: async (p) => { if (!o.today) await p.addInitScript(() => localStorage.setItem('hr-ui-skin', 'iron')); if (o.lang) await p.addInitScript((l) => localStorage.setItem('hr.lang', l + '@1'), o.lang); } });
      const { page } = at, pick = W + '[data-hs-act="pick"][data-hunt="' + o.hunt + '"]';
      let ok = at.up && await openWin(page, 'h', 'hunts') && await wait(page, (w) => document.querySelectorAll(w + '[data-hs-act="pick"]').length > 2 && (document.querySelectorAll(w + '.hmap-pin').length > 2 || !document.querySelector(w + '.hmap-tab')), W, 15000);
      if (ok && !o.today && !(await page.$(pick))) { await press(page, '.hmap-tab[data-region="' + (HUNT_CHART.find((c) => c.pins.some((x) => x.hunt === o.hunt)) || HUNT_CHART[0]).region + '"]'); await wait(page, (s) => !!document.querySelector(s), pick, 8000); }
      ok = ok && !!(await page.$(pick)) && await page.evaluate((s) => { document.querySelector(s).click(); return true; }, pick);
      /* the waits are ceilings: with the first pages of a run open together his room took 10 s to draw (2026-12-25), and one that never comes is red all the same */
      if (ok && !o.today) {
        await page.waitForTimeout(200);
        ok = await wait(page, (w) => { const b = document.querySelector(w + '.hw-hd-tab[data-tab="boss"]'); return !!b && b.getClientRects().length > 0; }, W, 20000);
        if (ok && side === 'boss') { await press(page, '.hw-hd-tab[data-tab="boss"]'); ok = await wait(page, (w) => { const c = document.querySelector(w + '.bf-room > canvas'); return !!c && c.width > 0; }, W, 30000); }
        await page.waitForTimeout(500);
      }
      if (!ok) fails.push(id + ' CONTROL: the boss\'s page did not open for ' + o.hunt + ' at ' + viewport.width);
      return Object.assign(at, { ok });
    };
    const done = async (id, { ctx, errors }) => { if (errors.length) fails.push(id + ' console errors: ' + errors.slice(0, 2).join(' | ')); await ctx.close(); };
    /* a run of pages at once, never more than four */
    const four = async (jobs) => { const all = jobs.slice(); await Promise.all([0, 1, 2, 3].map(async () => { while (all.length) await all.shift()(); })); };

    if (runs('BI-1')) await four([...SIZES.map((v) => [v, '']), [SIZES[0], 'pl-PL'], [SIZES[0], 'pt-BR']].flatMap(([viewport, lang]) => [['rat', RAT], ['low', LOW], ['owed', OWED], ['krell', KRELL], ['bold', { ...KRELL, risk: 'bold' }]].map(([k, o]) => async () => {
      const at = k + ' at ' + viewport.width + (lang ? ' in ' + lang : ''), it = await show('BI-1', viewport, { ...o, lang });
      if (it.ok) {
        await wait(it.page, PAINTED, W, 8000);   // its pictures come after the page
        const r = await it.page.evaluate(LOOK, W);
        await shot(it.page, 'boss-iron-' + k + '-' + viewport.width + (lang && '-' + lang));
        if (r.colors < 60 || r.wide < r.room - 8 || r.wide > r.room) fails.push('BI-1 the room of ' + at + ' is not drawn across the page ' + JSON.stringify([r.colors, r.wide, r.room]));
        if (r.marks !== 3) fails.push('BI-1 ' + r.marks + ' of three health marks in view, ' + at);
        if (r.out.length) fails.push('BI-1 out of the window, ' + at + ': ' + r.out.join(', '));
        if (r.long.length) fails.push('BI-1 words cut or over their place, ' + at + ': ' + r.long.join(' | '));
        if (r.row) fails.push('BI-1 the page ends through a row, ' + at + ': ' + r.row);
        if (r.kept) fails.push('BI-1 ' + r.kept + ' drops that fit wait under the page\'s end, ' + at);
        if (r.over !== r.arrow) fails.push('BI-1 the arrow of ' + at + ' ' + JSON.stringify([r.over, r.arrow]));
      }
      await done('BI-1', it);
    })));

    await four([async () => {
      if (!runs('BI-2')) return;
      const it = await show('BI-2', SIZES[0], RAT, 'hunt'), { page } = it;
      if (it.ok) {
        const state = async () => ({ hunt: await up(page, '.hw-hunt-enter'), risk: await up(page, '.hf-risk [data-hs-act="limit"]'), boss: await up(page, '.bf-page'), go: await up(page, '.bf-go'), room: await up(page, '.bf-foot [data-hs-act="room-risk"]') });
        const HUNT = { hunt: true, risk: true, boss: false, go: false, room: false }, BOSS = { hunt: false, risk: false, boss: true, go: true, room: true };
        for (const [side, want] of [[null, HUNT], ['boss', BOSS], ['overview', HUNT]]) {
          if (side) { await press(page, '.hw-hd-tab[data-tab="' + side + '"]'); if (side === 'boss') await wait(page, (w) => { const b = document.querySelector(w + '.bf-go'); return !!b && b.getClientRects().length > 0; }, W, 8000); await page.waitForTimeout(300); }
          const is = await state();
          if (JSON.stringify(is) !== JSON.stringify(want)) fails.push('BI-2 ' + (side ? 'after a press on ' + side : 'as the ground opens') + ' ' + JSON.stringify(is));
        }
        /* a ground with no boss to fight has no such tab, and the page kept for one goes to the Overview */
        await press(page, '.hw-hd-tab[data-tab="boss"]');
        await page.evaluate((s) => document.querySelector(s).click(), W + '[data-hs-act="pick"][data-hunt="mosslight_glade"]').catch(() => {});
        await page.waitForTimeout(400);
        if (await up(page, '.hw-hd-tab[data-tab="boss"]') || await up(page, '.bf-foot') || !(await up(page, '.hw-hunt-enter'))) fails.push('BI-2 the boss\'s tab or foot stands on a ground without one');
      }
      await done('BI-2', it);
    }, async () => {
      if (!runs('BI-3')) return;
      const it = await show('BI-3', SIZES[0], RAT), { page, s } = it;
      if (it.ok) {
        const figs = async () => (await read(page, '.bf-figs')).replace(/\u00a0/g, ' '), count = () => page.evaluate((w) => Number(document.querySelector(w + '.bf-slide input').value), W);
        if (!/Fights 1 Up to 40 Stamina per Hero 3m Tamsin has 6h Time Limit 10m/.test(await figs())) fails.push('BI-3 one fight reads ' + await figs());
        for (let i = 0; i < 3; i++) await press(page, '.bf-slide [data-step="1"]');
        await page.waitForTimeout(150);
        if (await count() !== 4 || !/Fights 4 .* 10m 30s /.test(await figs())) fails.push('BI-3 four fights do not read the server\'s total: ' + await figs());
        const b = await page.locator(W + '.bf-slide [data-step="1"]').boundingBox();
        await page.mouse.move(b.x + 6, b.y + 6); await page.mouse.down();
        /* held till it has gone on, 6 s at most: in 0.9 s a busy machine drew one step */
        for (let i = 0; i < 60 && !(await count() > 6); i++) await page.waitForTimeout(100);
        await page.mouse.up();
        if (!(await count() > 6)) fails.push('BI-3 a held step stops at ' + await count());
        await press(page, '.bf-slide [data-step="max"]');
        await page.waitForTimeout(150);
        if (await count() !== 40) fails.push('BI-3 Max goes to ' + await count() + ', the stamina covers 40');
        await press(page, '.bf-slide [data-step="-1"]');
        await page.waitForTimeout(150);
        await press(page, '.bf-go');
        await page.waitForTimeout(400);
        const calls = sent(s, 'hr_boss_call');
        if (calls.length !== 1 || calls[0].p_call !== 'rat_king' || calls[0].p_fights !== 39 || calls[0].p_price !== 0) fails.push('BI-3 one press on Steady sent ' + JSON.stringify(calls));
      }
      await done('BI-3', it);
    }, ...[['on Bold', { ...RAT, risk: 'bold' }, /on Bold\? A hero can die\./], ['under the boss\'s Level', LOW, /Defeat is likely\./]].map(([what, o, asks]) => async () => {
      if (!runs('BI-4')) return;
      const it = await show('BI-4', SIZES[0], o), { page, s } = it;
      if (it.ok) {
        await press(page, '.bf-go'); await page.waitForTimeout(400);
        const ask = await read(page, '.bf-ask');
        if (!asks.test(ask || '') || sent(s, 'hr_boss_call').length) fails.push('BI-4 ' + what + ' the first press ' + JSON.stringify([ask, sent(s, 'hr_boss_call')]));
        if (!(await up(page, '.bf-no'))) fails.push('BI-4 ' + what + ' the question has no Cancel');
        else {
          await press(page, '.bf-no'); await page.waitForTimeout(200);
          if (await read(page, '.bf-ask')) fails.push('BI-4 ' + what + ' Cancel leaves the question');
          await press(page, '.bf-go'); await page.waitForTimeout(400);
          await press(page, '.bf-go'); await page.waitForTimeout(400);
          if (sent(s, 'hr_boss_call').length !== 1) fails.push('BI-4 ' + what + ' the second press sent ' + sent(s, 'hr_boss_call').length);
        }
      }
      await done('BI-4', it);
    }), async () => {
      if (!runs('BI-5')) return;
      const it = await show('BI-5', SIZES[0], OWED), { page, s } = it;
      if (it.ok) {
        const is = { wins: await read(page, '.bf-wins'), slide: await up(page, '.bf-slide'), go: await up(page, '.bf-go'), hunt: await up(page, '.hw-hunt-enter'), risk: await up(page, '.hf-risk [data-hs-act="stance"]') };
        if (is.wins !== 'Aldric 7/10 Brannoc ✓ 10/10 Maela 4/10 Tamsin ✓ 10/10' || is.slide || is.go || !is.hunt || !is.risk || sent(s, 'hr_boss_call').length) fails.push('BI-5 the wins owed read ' + JSON.stringify(is));
      }
      await done('BI-5', it);
    }, async () => {
      if (!runs('BI-6')) return;
      const it = await show('BI-6', SIZES[0], KRELL), { page, s } = it;
      if (it.ok) {
        const is = { figs: await read(page, '.bf-figs'), pieces: await page.$$eval(W + '.bf-prize', (l) => l.length), cost: await read(page, '.bf-cost') };
        if (is.figs !== 'Hall Key 2 1 Used to Enter Party Loot 4/4 Available Today Equipment Chance 46% First Win: 100%' || is.pieces !== 20 || is.cost !== '1 Hall Key Win or Lose') fails.push('BI-6 the hall reads ' + JSON.stringify(is));
        await press(page, '.bf-go'); await page.waitForTimeout(400);
        if (!/uses 1 Hall Key, win or lose/.test(await read(page, '.bf-ask') || '') || sent(s, 'hr_boss_hall_enter').length) fails.push('BI-6 the key is spent unasked: ' + JSON.stringify([await read(page, '.bf-ask'), sent(s, 'hr_boss_hall_enter')]));
        await press(page, '.bf-go'); await page.waitForTimeout(400);
        const went = sent(s, 'hr_boss_hall_enter');
        if (went.length !== 1 || went[0].p_hall !== 'krells_hold') fails.push('BI-6 the answer sent ' + JSON.stringify(went));
      }
      await done('BI-6', it);
    }, async () => {
      if (!runs('BI-6')) return;
      const it = await show('BI-6', SIZES[0], { ...KRELL, keys: 0, hall: hall({ key: null, taken: true, first: false, left: 0, next_at: '2099-01-01T00:00:00Z' }) }), { page } = it;
      if (it.ok) {
        const is = { figs: await read(page, '.bf-figs'), off: await page.$eval(W + '.bf-go', (b) => b.disabled), why: await read(page, '.bf-cost') };
        if (!/^Hall Key 0 From Gatekeeper Party Loot 0\/4 Resets in /.test(is.figs) || !/Each Roll$/.test(is.figs) || !is.off || is.why !== 'Requires 1 Hall Key') fails.push('BI-6 no key reads ' + JSON.stringify(is));
      }
      await done('BI-6', it);
    }, async () => {
      if (!runs('BI-8')) return;
      const it = await show('BI-8', SIZES[0], { ...RAT, now: 'mosslight_glade' }), { page } = it;
      if (it.ok) {
        const is = [await page.$eval(W + '.bf-go', (b) => b.disabled), await read(page, '.bf-cost')];
        if (!is[0] || is[1] !== 'Available in Town') fails.push('BI-8 over a hunt the press reads ' + JSON.stringify(is));
      }
      await done('BI-8', it);
    }, async () => {
      if (!runs('BI-9')) return;
      const it = await show('BI-9', SIZES[0], { ...RAT, quote: null }), { page } = it;
      if (it.ok) {
        await wait(page, (w) => /Not Available/.test(document.querySelector(w + '.bf-cost').innerText), W, 3000);
        const is = [await page.$eval(W + '.bf-go', (b) => b.disabled), await read(page, '.bf-cost'), await page.$eval(W + '.bf-slide input', (b) => b.disabled)];
        if (!is[0] || is[1] !== 'Not Available Now' || !is[2]) fails.push('BI-9 with no answer the press reads ' + JSON.stringify(is));
      }
      await done('BI-9', it);
    }, async () => {
      if (!runs('BI-10')) return;
      const it = await show('BI-10', SIZES[1], { ...RAT, today: true }), { page } = it;
      if (it.ok) {
        await wait(page, (w) => { const b = document.querySelector(w + '.hw-hd-call'); return !!b && !b.hidden && /Call Out/.test(b.textContent); }, W, 8000);
        const is = await page.evaluate((w) => { const b = document.querySelector(w + '.hw-hd-call'); return { call: !!b && !b.hidden && /Call Out/.test(b.textContent), iron: performance.getEntriesByType('resource').map((r) => r.name).filter((n) => /boss-(iron|room)/.test(n)), plates: !!document.querySelector(w + '.bf-switch') }; }, W);
        if (!is.call || is.iron.length || is.plates) fails.push('BI-10 today\'s window reads ' + JSON.stringify(is));
      }
      await done('BI-10', it);
    }]);
  });
}

/* a mutant named "pure:" is judged by the pure rules on a planted copy of src */
async function planted(over) {
  const dir = mkdtempSync(join(tmpdir(), 'boss-iron-'));
  try {
    cpSync(join(ROOT, 'src'), join(dir, 'src'), { recursive: true });
    for (const [f, text] of Object.entries(over)) writeFileSync(join(dir, f), text);
    return await pure(dir);
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

const IRON = 'src/shell/windows/boss-iron.js', DOOR = 'src/shell/windows/boss-door.js', CSS = 'src/styles/boss-iron.css';
const MUTANTS = [
  ['BI-1 the room is never drawn', IRON, '  patchRoom(det, ctx, F, v.hunt, seats);\n}', '}'],
  ['BI-1 a grid of drops is one row', 'src/shell/windows/hunt-facts.js', "el.matches(CELLS) && getComputedStyle(el).display === 'grid'", 'false'],
  ['BI-1 the small steps are wide plates', CSS, '.bf-slide > .hh-tool { min-width: calc(14 * var(--m-ap));', '.bf-slide > .hh-tool { min-width: calc(120 * var(--m-ap));'],
  ['BI-1 the press keeps its wide letters in every language', CSS, 'padding-inline: var(--m-ap); font-size: var(--t-small); letter-spacing: 0; }', 'padding-inline: calc(20 * var(--m-ap)); }'],
  ['BI-2 the hunt\'s own foot stays under the boss', CSS, '.is-boss:not(.is-locked) .hw-hd-foot > :not(', '.is-bossed .hw-hd-foot > :not('],
  ['BI-2 every ground has a Boss tab', 'src/shell/windows/hunt-iron-page.js', "prop(b, 'hidden', k === 'boss' && !v.boss);", "prop(b, 'hidden', false);"],
  ['BI-3 the stamina is multiplied here', IRON, 'q.totals.staminaMs[n - 1]', 'q.staminaMs * n'],
  ['BI-3 Max goes past what the stamina covers', IRON, 'Math.min(q.maxFights, q.covers)', 'q.maxFights'],
  ['BI-3 a held step moves once', IRON, 'held = view.setTimeout(', 'void (() => 0)('],
  ['BI-4 Bold goes unasked', 'src/shell/windows/boss-call-pane.js', 'roomRiskKills(riskOfRoom(', '!roomRiskKills(riskOfRoom('],
  ['BI-5 a hero short of wins reads as done', IRON, 'return x ? x.have : wins.need;', 'return wins.need;'],
  ['BI-5 the wins owed leave no Start Hunt', IRON, "const locked = 'owed' in side && side.owed && !v.now;", "const locked = false;"],
  ['BI-5 the wins owed leave the slider', IRON, "prop(page.querySelector('.bf-slide'), 'hidden', owed);", "prop(page.querySelector('.bf-slide'), 'hidden', false);"],
  ['BI-6 a hall with no key can be opened', IRON, "(side.has ? '' : t('bossfight.need_item', { item: side.key }))", "''"],
  ['BI-8 a hunt does not hold the door', IRON, ": v.now ? t('bossfight.in_town') :", ':'],
  ['BI-9 no answer reads as loading for good', IRON, "(sc.asking ? t('controls.loading') : t('bossfight.not_now'))", "t('controls.loading')"],
  ['BI-10 the new page is loaded for everyone', DOOR, 'uiIron(ctx.doc)', 'true'],
  ['pure: BI-7 the advice is another hall\'s', 'src/data/boss-rooms.js', 'eat: 75', 'eat: 70'],
  ['pure: BI-7 a called boss reads his pay Level', 'src/data/monsters.js', 'level: 16, shownLevel: 10,', 'level: 16,'],
  ['pure: BI-9 a party is judged by one Level again', 'src/shell/windows/boss-call-pane.js', '&& d.lowest < need;', '&& underHim(q, call);'],
  ['pure: BI-7 an add is counted by one name', 'src/data/text/pl-PL/plurals.js', "'Goblin Kopacz': ['Gobliny Kopacze'", "'Goblin Kopac': ['Gobliny Kopacze'"],
  ['pure: BI-7 a missing tank stands before a hero who will lose', IRON, 'sort((a, b) => Number(!!b.hot) - Number(!!a.hot))', 'reverse()'],
];

async function main() {
  const g = { guard: 'tests/boss-iron.mjs', green: 'each boss\'s page fits at three sizes and in three languages; one Risk and one press at a time; the server\'s own stamina, wins and prizes; a question before a risky fight; today\'s window untouched',
    pure, checks, mutants: MUTANTS, companion: {}, judges: { 'pure:': planted } };
  if (process.argv.includes('--mutate')) return mutate(g);
  return plain(g);
}

main().then((code) => process.exit(code));
