#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/arena-iron.mjs — THE ARENA'S WINDOW AND THE PICTURE OF A FIGHT IN THE NEW INTERFACE (the fourth party audit's 73 to 75).
//
//   node tests/arena-iron.mjs                          the rules
//   node tests/arena-iron.mjs --mutate [--only=<name>] every planted defect must turn a NAMED rule red (tests/_mutant-verdict.mjs)
//
// ci-step: in-page-59 | The Arena opens on the weapon each hero carries, fits a low screen, reads its numbers again, and never draws a fight at half size
// ci-run: node tests/arena-iron.mjs
// ci-run: node tools/mutant-gate.mjs node tests/arena-iron.mjs --mutate
//
// mutant-anchors: src/shell/windows/arena.js src/shell/arena-watch.js src/styles/arena.css
//
//   AI-SIZE    a fight is drawn at full size or more in every window a computer has, the pit whole where it fits, the sand's near edge on screen where not
//   AI-WEAPON  a hero starts on the weapon in its hands, whatever its role
//   AI-RUNNER  with nobody set to take the flag, the window names the hero that does and shows its job
//   AI-CLOSE   heroes standing together are shown a whole step closer, every one of them in the picture, and the whole pit again when they part
//   AI-FITS    at 1366x641 nothing of the party's side is under the edge, in a duel and with the flags' extra row, and Fight covers none of it
//   AI-MET     a ranked fight somebody brought to this account's party says so, with the result and the opponent from this side, here and in its results
//   AI-AGAIN   the window opened again, and its Ranked Duel and Recent Fights tabs pressed, read the server again and show its newest numbers; the pick stays
// ════════════════════════════════════════════════════════════════════════
import { cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { pageRun, plain, mutate, wait, sent } from './_alpha-windows.mjs';
import { ROOT } from './_client-harness.mjs';

const iron = (pg) => pg.addInitScript(() => localStorage.setItem('hr-ui-skin', 'iron'));
const WORN = [{ weapon: 'steel_scythe' }, { weapon: 'steel_hatchets' }, { weapon: 'willow_wand', shield: 'willow_spellbook' }, { weapon: 'steel_sword', shield: 'coppercap_shield' }];
const WANT = 'scythe,dual_axe,destruction,shield';

async function pure(root = ROOT) {
  const fails = [], imp = (p) => import(pathToFileURL(join(root, p)).href);
  globalThis.window = Object.assign(globalThis.window || {}, { matchMedia: () => ({ matches: false }) });
  const { arenaCamera } = await imp('src/shell/arena-watch.js'), { ARENA_FIELDS, ARENA_MODES } = await imp('src/data/arena.js');
  for (const mode of Object.keys(ARENA_MODES)) for (const [w, h] of [[1230, 470], [1150, 420], [1300, 730], [1400, 900]]) {
    const at = arenaCamera(mode)({ clientWidth: w, clientHeight: h }, { units: [] }), [x0, y0, x1, y1] = ARENA_FIELDS[ARENA_MODES[mode].field].room, half = h / 32 / at.zoom / 2;
    if (at.zoom < 1) fails.push('AI-SIZE ' + mode + ' in ' + w + 'x' + h + ' is drawn at ' + at.zoom);
    if (at.y - half > y0 + 1.5 && at.y + half < y1 - 0.5) fails.push('AI-SIZE ' + mode + ' in ' + w + 'x' + h + ' shows neither edge of the sand');
    if (Math.abs(at.x - (x0 + x1) / 2) > 0.01) fails.push('AI-SIZE ' + mode + ' stands off the middle');
  }
  /* heroes in a knot get a closer picture with all of them in it, and the whole pit again once they part */
  const cam = arenaCamera('duel'), stage = { clientWidth: 1300, clientHeight: 730 }, cast = (...spots) => ({ units: spots.map(([x, y]) => ({ plate: {}, x, y })) }), knot = [[17, 12], [22, 14], [20, 17]];
  const run = (c, n) => { let at; for (let i = 0; i < n; i++) at = cam(stage, c); return at; }, wide = run(cast([12, 9], [28, 17]), 90), close = run(cast(...knot), 200), hw = 1300 / 32 / close.zoom / 2, hh = 730 / 32 / close.zoom / 2;
  if (!(close.zoom > wide.zoom) || !Number.isInteger(close.zoom) || knot.some(([x, y]) => Math.abs(x - close.x) > hw - 1 || Math.abs(y - close.y) > hh - 1)) fails.push('AI-CLOSE a knot of heroes is drawn at ' + JSON.stringify(close) + ', the whole pit at ' + wide.zoom);
  if (run(cast([12, 9], [28, 17]), 90).zoom !== wide.zoom) fails.push('AI-CLOSE heroes that part are drawn at ' + run(cast([12, 9], [28, 17]), 1).zoom);
  return fails;
}

async function planted(over) {
  const dir = mkdtempSync(join(tmpdir(), 'arena-iron-'));
  try {
    cpSync(join(ROOT, 'src'), join(dir, 'src'), { recursive: true });
    for (const [f, text] of Object.entries(over)) writeFileSync(join(dir, f), text);
    return await pure(dir);
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

const OPEN = () => { const b = document.querySelector('[data-hs-open="inventory"]'), c = b.cloneNode(true); c.setAttribute('data-hs-open', 'arena'); b.after(c); c.click(); c.remove(); };
const tab = (page, id) => page.evaluate((x) => document.querySelector('[data-hs-act="ar-tab"][data-id="' + x + '"]').click(), id);
/* 'Eld' came to this account's party and lost: side 1 won */
const SIDE = (names) => ({ after: 'nearest', heroes: ['shield', 'spirit_blades', 'ranged', 'restoration'].map((weapon) => ({ weapon, target: 'leader' })), people: names.map((name) => ({ name, outfit: null, colors: {}, glow: null })) });
const MET = { id: 'met-1', at: Date.now(), mode: 'ranked', seed: 'met', side: 1, ms: 52000, winner: 1, places: [2, 1], why: 'fell', left: [0, 0, 0, 0, 0, 40, 0, 0], ranked: { was: 1014, now: 1018 }, tally: Array.from({ length: 8 }, () => ({ damage: 10, healing: 0, taken: 10, kills: 0, deaths: 0 })), parties: [SIDE(['Eld', 'Fay', 'Gus', 'Hew']), SIDE(['Bram', 'Mira', 'Wren', 'Cass'])] };
const RANKED = { me: { rating: 1014, won: 1, lost: 0, drawn: 0, held: 0, beaten: 0, left: 9, rank: 1 }, top: [], ends: Date.now() + 8.64e7, ok: true };

async function checks(overrides, shots, opts = {}) {
  return pageRun(overrides, shots, opts, null, async ({ fails, open, shot }) => {
    const live = { rating: 1014, met: [] };
    const o = await open({ viewport: { width: 1366, height: 641 }, shippedFonts: true, before: iron, mutateEnv: (e) => { e.arena = { open: true }; e.hero_slots = [0, 1, 2, 3]; e.account = Object.assign({}, e.account, { max_concurrent: 4 }); }, names: ['Bram', 'Mira', 'Wren', 'Cass'], each: (e, slot) => { e.arena = { open: true }; e.equipment = { ...WORN[slot] }; for (const k of ['hunt', 'hunt_analyzer', 'hunt_loot']) delete e[k]; e.party = null; e.state = Object.assign({}, e.state, { active_kind: 'idle', active_id: null }); },
      answer: { hr_arena: () => ({ ok: true, party: null, opponents: [], fights: [], met: live.met }), hr_arena_ranked: () => ({ ...RANKED, me: { ...RANKED.me, rating: live.rating } }) } });
    const { page } = o, show = async () => { await page.evaluate(OPEN); return wait(page, () => document.querySelectorAll('.ar-hero').length === 4, null, 8000); };
    if (!o.up || !(await show())) { fails.push('AI-FITS CONTROL: the Arena did not open with four heroes: ' + JSON.stringify([o.up, o.errors.slice(0, 2), await page.evaluate(() => [document.querySelectorAll('.ar-hero').length, [...document.querySelectorAll('[data-hs-win]')].map((w) => w.getAttribute('data-hs-win')).join(), (document.querySelector('.ar-msg') || {}).textContent])])); await shot(page, 'arena-lost'); await o.ctx.close(); return; }
    await page.waitForTimeout(500);
    const arms = () => page.evaluate(async () => { const b = [...document.querySelectorAll('.ar-hero')], out = []; for (const x of b) { x.click(); await new Promise((r) => setTimeout(r, 60)); out.push(document.querySelector('[data-hs-act="ar-weapon"].is-sel').getAttribute('data-id')); } return out.join(); });
    const got = await arms();
    if (got !== WANT) fails.push('AI-WEAPON the heroes start on ' + got + ', their hands hold ' + WANT);
    for (const id of ['duel', 'ranked', 'flag']) {
      await tab(page, id); await page.waitForTimeout(400); await shot(page, 'arena-' + id);
      const r = await page.evaluate(() => { const s = document.querySelector('.ar-mine'), f = document.querySelector('[data-hs-act="ar-fight"]').getBoundingClientRect(), box = s.getBoundingClientRect(), win = s.closest('.hs-win').getBoundingClientRect();
        const body = s.closest('.hs-win-body').getBoundingClientRect(), last = Math.max(...[...s.querySelectorAll('button'), document.querySelector('[data-hs-act="ar-fight"]')].filter((b) => b.getClientRects().length).map((b) => b.getBoundingClientRect().bottom));
        return { under: s.scrollHeight - s.clientHeight, cut: Math.max(0, Math.round(last - body.bottom)), out: Math.round(box.bottom - win.bottom), over: [...s.querySelectorAll('button')].filter((b) => b.getClientRects().length).some((b) => { const r = b.getBoundingClientRect(); return r.right > f.left && r.left < f.right && r.bottom > f.top && r.top < f.bottom; }) }; });
      if (r.under > 1 || r.cut > 0 || r.out > 0 || r.over) fails.push('AI-FITS at 1366x641 the party in ' + id + ' reads ' + JSON.stringify(r));
    }
    /* somebody fights this account's party while it looks elsewhere */
    const rating = () => page.evaluate(() => document.querySelector('[data-rank="rating"]').textContent), reads = (n) => sent(o.s, n).length;
    await tab(page, 'ranked'); await page.waitForTimeout(400);
    await page.evaluate(() => document.querySelector('[data-hs-act="ar-weapon"][data-id="crossbow"]').click());
    live.rating = 1018;
    await tab(page, 'duel'); await tab(page, 'ranked');
    if (!(await wait(page, () => document.querySelector('[data-rank="rating"]').textContent === '1,018', null, 3000))) fails.push('AI-AGAIN the Ranked Duel tab pressed again still reads ' + (await rating()));
    live.rating = 1025;
    await page.keyboard.press('Escape');
    if (!(await wait(page, () => !document.querySelector('.ar-hero'), null, 4000))) fails.push('AI-AGAIN CONTROL: the Arena did not close');
    const had = reads('hr_arena');
    await show(); await page.waitForTimeout(500);
    if (!(await wait(page, () => document.querySelector('[data-rank="rating"]').textContent === '1,025', null, 3000))) fails.push('AI-AGAIN the window opened again still reads ' + (await rating()));
    if (reads('hr_arena') !== had + 1) fails.push('AI-AGAIN the window opened again asked for its fights ' + (reads('hr_arena') - had) + ' times');
    if (await page.evaluate(() => document.querySelector('[data-hs-act="ar-weapon"].is-sel').getAttribute('data-id')) !== 'crossbow') fails.push('AI-AGAIN the window opened again put another weapon in the hero\'s hands than the one picked');
    /* four Crossbows, all on guard: who runs all the same is said and shown (data/arena.js arenaJobs) */
    await tab(page, 'flag'); await page.waitForTimeout(300);
    const flags = await page.evaluate(async () => { const rest = () => new Promise((r) => setTimeout(r, 60));
      for (const b of [...document.querySelectorAll('.ar-hero')]) { b.click(); await rest(); document.querySelector('[data-hs-act="ar-weapon"][data-id="crossbow"]').click(); await rest(); document.querySelector('[data-hs-act="ar-job"][data-id="guard"]').click(); await rest(); }
      return [...document.querySelectorAll('.ar-hero .ar-aim')].map((x) => x.textContent).join() + '|' + document.querySelector('.ar-msg').textContent; });
    await shot(page, 'arena-guards');
    if (flags !== 'Take the Flag,Fight,Defend the Flag,Defend the Flag|No hero is assigned to take the flag, so Bram takes it.') fails.push('AI-RUNNER four on guard read ' + flags);
    const before = reads('hr_arena');
    live.met = [MET];
    await tab(page, 'fights'); await page.waitForTimeout(400); await shot(page, 'arena-fights');
    const row = await page.evaluate(() => [...document.querySelectorAll('.ar-log > li > *')].slice(0, 3).map((x) => x.textContent).join('|'));
    if (row !== 'Victory|Ranked Duel · Defense|vs. Eld’s Party') fails.push('AI-MET the fight reads ' + row);
    if (reads('hr_arena') !== before + 1) fails.push('AI-AGAIN Recent Fights shows the list it had');
    if (o.errors.length) fails.push('AI-FITS console errors: ' + o.errors.slice(0, 2).join(' | '));
    await o.ctx.close();
  });
}

const WIN = 'src/shell/windows/arena.js', CSS = 'src/styles/arena.css';
const MUTANTS = [
  ['AI-SIZE a low window draws the pit at half', 'src/shell/arena-watch.js', 'if (z >= 1 && !small()) {\n      const zoom = Math.floor(z / STEP) * STEP', 'if (!small()) {\n      const zoom = Math.max(STEP, Math.floor(z / STEP) * STEP)'],
  ['AI-WEAPON every hero starts on Spirit Blades', WIN, "return w && ARENA_WEAPONS.includes(w) ? w : 'spirit_blades';", "return 'spirit_blades';"],
  ['AI-FITS the target is under the edge', CSS, '@media (max-height: 749px) {', '@media (max-height: 1px) {'],
  ['AI-CLOSE the picture never comes closer', 'src/shell/arena-watch.js', 'if (held > HOLD) { near =', 'if (held > Infinity) { near ='],
  ['AI-CLOSE it stays close as they part', 'src/shell/arena-watch.js', 'near = near ? null : go;', 'near = go;'],
  ['AI-MET a challenge reads as the challenger’s', WIN, 'outcomeOf(m, m.side), others = m.parties.filter((_, n) => n !== m.side)', 'outcomeOf(m, 0), others = m.parties.slice(1)'],
  ['AI-RUNNER a hero reads its own job, not what it does', WIN, "'arena.job_' + arenaJobs(mine)[i]", "'arena.job_' + h.job"],
  ['AI-AGAIN the window keeps its first numbers', WIN, 'p.root = root; p.asked = false; p.rankAsked = false;', 'p.root = root;'],
  ['AI-AGAIN the tab keeps its first numbers', WIN, 'else if (ARENA_MODES[id].ranked) p.rankAsked = false;', ''],
  ['AI-AGAIN Recent Fights keeps its first list', WIN, "if (id === 'fights') p.asked = false;", "if (id === 'fights' && !p.data) p.asked = false;"],
];
const G = { guard: 'tests/arena-iron.mjs', green: 'the Arena fits a low screen, starts on the weapons worn and reads its numbers again', pure: () => pure(), checks, mutants: MUTANTS, companion: {}, judges: { 'AI-SIZE': planted, 'AI-CLOSE': planted } };
process.exit(process.argv.includes('--mutate') ? await mutate(G) : await plain(G));
