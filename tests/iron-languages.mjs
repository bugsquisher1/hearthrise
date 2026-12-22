#!/usr/bin/env node
// ═════════════════════════════════════════════════════════════════════════════
// tests/iron-languages.mjs — THE NEW INTERFACE IN PORTUGUESE AND POLISH (?ui=iron): no word is cut off and none lies over its neighbor.
// Drawn in the game's own faces (o.shippedFonts): the pinned stand-ins are wider than what a player sees.
//
//   node tests/iron-languages.mjs [--shots DIR]     every rule, both languages, at 1366×768 and 1920×1080
//   node tests/iron-languages.mjs --mutate          every planted defect must turn its rule RED
//
//   IL-1  a small window's title stands whole on its plate, clear of the rail's cells
//   IL-2  the dock's three words (Town, Social, Menu) each keep to their own press
//   IL-3  the Market: the heads of each ledger's columns keep apart, and the four lists of the Rares (a Trait and its rank picked) stand whole
//   IL-4  the Character: each row's label and each combat skill's name stand whole
//   IL-5  the Heroes: each row's presses hold their words
// Exit: 0 green · 1 a rule failed · 2 harness error.
// ci-step: in-page-22 | The new interface in Portuguese and Polish - no word cut off, none over its neighbor
// ci-run: node tests/iron-languages.mjs
// ci-run: node tools/mutant-gate.mjs node tests/iron-languages.mjs --mutate
// mutant-anchors: src/styles/iron.css src/styles/iron-hud.css src/styles/iron-market.css src/styles/iron-character.css src/styles/heroes.css src/shell/windows/market/iron-rares.js
// ═════════════════════════════════════════════════════════════════════════════
import { wait, openWin, pageRun, plain, mutate } from './_alpha-windows.mjs';

const RULES = { enabled: true, fee_bp: 100, fee_min: 1, cut_bp: 400, ttl_h: 168, max_listings: 50, max_lists_per_day: 200, min_level: 1, min_skill_level: 30 };
const MARKET = '[data-hs-win="market"] ', CHARACTER = '[data-hs-win="character"] ';
const inTown = (e) => {
  for (const k of ['hunt', 'hunt_analyzer', 'hunt_track', 'hunt_events', 'party']) delete e[k];
  e.state = Object.assign({}, e.state, { active_kind: 'idle', active_id: null, gold: 50000 });
  e.bank = { slime_gel: 4, wolf_pelt: 30 };
};
/** hr-accrue's market with nothing listed: this guard reads the heads and the lists over them. */
const market = (s) => (body) => {
  const verb = body.verb, item = (x) => ({ item_id: x, listable: true, floor: 5, ceiling: 100000, lowest: 50, for_sale: 11, last_each: 48, typical_7d: 50, volume_7d: 12 });
  if (verb === 'market_mine') return { ok: true, rules: RULES, locked: false, listings: [], pieces: [], history: [], today: { listed: 0, wanted: 0 }, wanted: [], max_wanted: 20, totals: { spent: 0, received: 0 } };
  if (verb === 'market_browse') return { ok: true, rules: RULES, next: null, items: ((body.market || {}).items || ['wolf_pelt']).map(item) };
  if (verb === 'market_item') return { ok: true, rules: RULES, item: item(body.market.item), history: [], recent: [], asks: [], bids: { orders: 0, qty: 0, best_each: null } };
  if (verb === 'market_pieces') return { ok: true, rules: RULES, next: null, pieces: [], by_trait: { trait: body.market.trait || null, min_rank: body.market.min_rank || 1 } };
  if (verb === 'market_wants' || verb === 'market_piece_wants') return { ok: true, wants: {} };
  return Object.assign({ ok: true, accrued: true }, s.next());
};

/* In the page: the words under `sel` that run out of the box holding them (`clip`: a box that hides its overflow, else the element itself), and
   the pairs under `apart` whose drawn words meet. Words are measured by a Range, so a cell wider than its word is no fault; its height
   counts the face's own room over and under the letters, 4 px of it free. */
const FIT = ({ sel, apart }) => {
  const out = [], seen = (e) => e.getClientRects().length && getComputedStyle(e).visibility === 'visible';
  const words = (e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect(); }, name = (e) => e.textContent.trim().slice(0, 40);
  const all = sel ? [...document.querySelectorAll(sel)].filter(seen) : [];
  if (sel && !all.length) return ['nothing is drawn at ' + sel];
  for (const e of all) {
    const w = words(e), b = e.getBoundingClientRect();
    if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline') out.push('cut: ' + name(e) + ' by ' + (e.scrollWidth - e.clientWidth));
    else if (w.width > b.width + 1 || w.height > e.parentElement.getBoundingClientRect().height + 4) out.push('past its place: ' + name(e));
  }
  const near = apart ? [...document.querySelectorAll(apart)].filter((e) => seen(e) && name(e)) : [];
  for (let i = 0; i < near.length; i++) for (let j = i + 1; j < near.length; j++) { const a = words(near[i]), b = words(near[j]);
    if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.5 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.5) out.push('over each other: ' + name(near[i]) + ' / ' + name(near[j])); }
  return out;
};
/* a title on its plate: inside the window, clear of the cells, and not hidden by the plate */
const TITLE = (id) => {
  const head = document.querySelector('[data-hs-win="' + id + '"] .hs-win-head'), name = head && head.querySelector('.hs-win-name');
  if (!name) return 'no title is drawn';
  const plate = name.parentElement.getBoundingClientRect(), w = name.getBoundingClientRect();
  const cells = [...head.querySelectorAll('.hs-close, .hs-help, .hs-key, .hs-back')].filter((e) => e.getClientRects().length).map((e) => e.getBoundingClientRect());
  if (w.left < plate.left + 4 || w.right > plate.right - 4) return 'runs off its plate: ' + name.textContent;
  return cells.some((c) => Math.min(plate.right, c.right) - Math.max(plate.left, c.left) > 1) ? 'its plate lies over a cell: ' + name.textContent : '';
};

async function checks(overrides, shots, opts) {
  return pageRun(overrides, shots, opts, null, async ({ fails, open, shot, runs }) => {
    for (const lang of ['pt-BR', 'pl-PL']) for (const viewport of [{ width: 1366, height: 768 }, { width: 1920, height: 1080 }]) {
      const at = ' in ' + lang + ' at ' + viewport.width;
      const A = await open({ viewport, shippedFonts: true, mutateEnv: inTown,
        before: (pg) => pg.addInitScript((l) => { localStorage.setItem('hr-ui-skin', 'iron'); localStorage.setItem('hr.lang', l + '@1'); }, lang) });
      const { page, s } = A;
      s.answer = { 'hr-accrue': market(s) };
      const say = (rule, bad) => { if (bad.length) fails.push(rule + at + ': ' + bad.slice(0, 3).join(' | ')); };
      if (!A.up || (await page.evaluate(() => document.documentElement.lang)) !== lang) { fails.push('IL-1 the game did not open' + at); await A.ctx.close(); continue; }
      await page.evaluate(() => document.fonts.ready);
      if (runs('IL-2')) say('IL-2', await page.evaluate(FIT, { sel: '.hi-dock-g .hs-launch-word', apart: '.hi-dock-g .hs-launch-word' }));
      if (runs('IL-1')) for (const [key, id] of [['q', 'tally'], ['f', 'report']]) {
        if (!(await openWin(page, key, id))) { fails.push('IL-1 ' + id + ' did not open' + at); continue; }
        await page.waitForTimeout(400);
        const bad = await page.evaluate(TITLE, id);
        if (bad) fails.push('IL-1' + at + ' ' + id + ' ' + bad);
        await shot(page, 'title-' + id + '-' + lang + '-' + viewport.width);
      }
      if (runs('IL-4')) {
        if (!(await openWin(page, 'c', 'character')) || !(await wait(page, (x) => !!document.querySelector(x), CHARACTER + '.ic-skill', 6000))) fails.push('IL-4 the Character did not open' + at);
        else { await page.waitForTimeout(500); say('IL-4', await page.evaluate(FIT, { sel: CHARACTER + ':is(.ic-skill > span, .ic-under .ik-row > :first-child)', apart: CHARACTER + '.ic-skill > span' })); await shot(page, 'character-' + lang + '-' + viewport.width); }
      }
      if (runs('IL-5')) {
        if (!(await openWin(page, 'o', 'characters')) || !(await wait(page, () => !!document.querySelector('.hz-acts > button'), null, 6000))) fails.push('IL-5 the Heroes did not open' + at);
        else { await page.waitForTimeout(400); say('IL-5', await page.evaluate(FIT, { sel: '.hz-acts > button' })); await shot(page, 'heroes-' + lang + '-' + viewport.width); }
      }
      if (runs('IL-3')) {
        if (!(await openWin(page, 'm', 'market')) || !(await wait(page, (x) => !!document.querySelector(x), MARKET + '.is-iron .mk-lh', 6000))) fails.push('IL-3 the Market did not open' + at);
        else {
          for (const t of ['browse', 'sell', 'offers', 'mine', 'history']) {
            await page.click(MARKET + '.ik-tab[data-tab="' + t + '"]'); await page.waitForTimeout(350);
            say('IL-3 ' + t, await page.evaluate(FIT, { apart: MARKET + '.mk-lh > span' })); await shot(page, 'market-' + t + '-' + lang + '-' + viewport.width);
          }
          await page.click(MARKET + '.ik-tab[data-tab="browse"]'); await page.click(MARKET + '.mk-tabx:last-child');
          for (const [drop, v] of [['trait', 'last_file'], ['rank', '3']]) {
            await page.click(MARKET + '[data-hs-act="mi-drop"][data-drop="' + drop + '"]'); await page.click(MARKET + '[data-hs-act="mi-pick"][data-drop="' + drop + '"][data-v="' + v + '"]'); await page.waitForTimeout(350);
            say('IL-3 ' + drop, await page.evaluate(FIT, { sel: MARKET + '.mk-drop', apart: MARKET + ':is(.mk-drop, .mk-tools > .hh-tool)' })); await shot(page, 'market-' + drop + '-' + lang + '-' + viewport.width);
          }
        }
      }
      await A.ctx.close();
    }
  });
}

const L = ':root[data-ui="iron"]:not(:lang(en)) ';
const MUTANTS = [
  ['IL-1 a small window\'s plate keeps the width a wide one has', 'src/styles/iron.css', L + '.hs-win-head { container-type: inline-size; }', ''],
  ['IL-2 the dock\'s words share its width evenly', 'src/styles/iron-hud.css', ':root[data-ui="iron"]:lang(pl) .hi-dock-g { grid-template-columns: 42px 80px 34px; }', ''],
  ['IL-3 a long column head stays on one line', 'src/styles/iron-market.css', L + '.mk-lh { align-items: end; white-space: normal;', L + '.mk-lh { align-items: end;'],
  ['IL-3 four lists keep their long names', 'src/shell/windows/market/iron-rares.js', "(f.trait && !v ? t('market.' + key) : '')", "''"],
  ['IL-4 a skill\'s name keeps the English column', 'src/styles/iron-character.css', L + '.ic-skill > span { font-size: var(--t-small); line-height: 1; }', ''],
  ['IL-5 a hero\'s presses keep the English width', 'src/styles/heroes.css', L + '.hz-acts { width: 142px; }', ''],
];

async function main() {
  const g = { guard: 'tests/iron-languages.mjs', green: 'Portuguese and Polish at both sizes: small titles whole, the dock\'s words apart, the Market\'s heads and lists whole, the Character\'s labels and the Heroes\' presses whole',
    pure: null, checks, mutants: MUTANTS, companion: {}, judges: {} };
  if (process.argv.includes('--mutate')) return mutate(g);
  return plain(g);
}

main().then((code) => process.exit(code));
