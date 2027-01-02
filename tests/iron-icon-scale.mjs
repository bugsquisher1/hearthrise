#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/iron-icon-scale.mjs — AN ITEM'S PICTURE IS DRAWN AT A WHOLE SCALE, IN EVERY WINDOW OF THE NEW INTERFACE, AT WINDOWS' 100, 125, 150 AND 175 %
// (docs/ART_DIRECTION.md §2: whole sizes only; page audit 2026-12-31: the Action Bar's food at one and a half, every bag's icon at 150 %).
//
//   node tests/iron-icon-scale.mjs [--mutate] [--say] [--shots DIR]
//
//   IX-1  on the Action Bar and in each window, tabs included, every pixel picture from icons-bundle is a whole number of screen px an art px, and at least one
//   IX-2  it stands on whole screen px of its socket, in the middle, and inside it
//   IX-3  on a phone too, at three screens' pixels, the bag's and the worn set's pictures are whole scales and fill three fifths of their socket or more
// The old windows' own: tests/device-px.mjs. Whole in the bar's square: tests/supply-icons-whole.mjs.
// Exit: 0 green · 1 a rule failed · 2 harness error.
// ci-step: in-page-61 | An item's picture is a whole scale in every window, at four display settings
// ci-run: node tests/iron-icon-scale.mjs
// ci-run: node tools/mutant-gate.mjs node tests/iron-icon-scale.mjs --mutate
// mutant-anchors: src/styles/iron-hud.css, src/styles/iron.css, src/styles/iron-talents.css, src/styles/phone-pages.css
// ════════════════════════════════════════════════════════════════════════
import { waitWin } from './_client-harness.mjs';
import { party } from './_social-scenes.mjs';
import { autoBuild, talentsAt } from './_talents.mjs';
import { FRESH } from './_chrome.mjs';
import { charXpForLevel } from '../src/core/xp.js';
import { wait, pageRun, plain, mutate } from './_alpha-windows.mjs';

const SCALES = [1, 1.25, 1.5, 1.75];
const WINDOWS = ['inventory', 'storage', 'hunts', 'hunt-ready', 'character', 'all-heroes', 'characters', 'shop', 'market', 'skills-trade', 'training', 'tower', 'wiki', 'monster', 'quests', 'talents', 'tally', 'configure-action', 'house', 'hearth', 'havora', 'farm', 'report', 'hunt-party'];
const KIT = ['copper_ring', 'banded_signet', 'leather_gloves', 'leather_boots', 'bronze_helm', 'bronze_rimmed_shield', 'copper_studs', 'bronze_belt', 'traveler_cape', 'hunter_necklace', 'bronze_platebody', 'bronze_platelegs', 'iron_sword'];
const SAY = process.argv.includes('--say');
const iron = (pg) => pg.addInitScript(() => localStorage.setItem('hr-ui-skin', 'iron'));
const env = (town) => (e) => {
  party()(e); e.death_log = []; e.talents = talentsAt(34, 'shield', [autoBuild('shield', 33)]); e.hero_slots = [0, 1, 2, 3]; e.account = Object.assign({}, e.account, { max_concurrent: 4 });
  e.inventory = { ...e.inventory, iron_helm: 4, steel_sword: 1, cooked_shrimp: 30, iron_bar: 12, bronze_arrows: 90 }; e.bank = { ...e.bank, cooked_shrimp: 300, iron_bar: 40, steel_sword: 2 };
  if (town) e.hunt = null;
};
const openId = async (page, id) => {
  await page.evaluate((i) => { const b = document.createElement('button'); b.setAttribute('data-hs-open', i); document.querySelector('.hs-shell').append(b); b.click(); b.remove(); }, id);
  return waitWin(page, id, 9000).then((x) => x, () => false);
};

/* every pixel picture under `q`: its screen px an art px, and where it stands in its socket */
const READ = (q) => {
  const dpr = devicePixelRatio, off = [], root = document.querySelector(q); let n = 0;
  if (!root) return { n: 0, off };
  const name = (e) => e.tagName.toLowerCase() + (typeof e.className === 'string' && e.className ? '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.') : '');
  for (const e of root.querySelectorAll('img')) {
    if (!/\/assets\/.*\.png/.test(e.currentSrc || e.src) || getComputedStyle(e).imageRendering !== 'pixelated' || !e.naturalWidth || !e.getClientRects().length) continue;
    const r = e.getBoundingClientRect(), k = r.width * dpr / e.naturalWidth, at = (e.closest('.ik-sock, .hi-sup-ico') || e.parentElement);
    n++;
    if (Math.abs(k - Math.round(k)) > 0.02 || k < 0.98 || Math.abs(r.height * dpr / e.naturalHeight - k) > 0.02) off.push('IX-1 ' + name(at) + ' > ' + name(e) + ' ' + k.toFixed(2) + 'x');
    else if (at.matches('.ik-sock, .hi-sup-ico')) {
      const s = at.getBoundingClientRect(), x = (r.left + r.right - s.left - s.right) / 2 * dpr, y = (r.top + r.bottom - s.top - s.bottom) / 2 * dpr, sub = Math.abs((r.left - s.left) * dpr - Math.round((r.left - s.left) * dpr));
      if (at.matches('.ik-sock') && (Math.abs(x) > 1.1 || Math.abs(y) > 1.1)) off.push('IX-2 ' + name(at) + ' > ' + name(e) + ' off its middle by ' + x.toFixed(1) + ', ' + y.toFixed(1));
      if (at.matches('.ik-sock') && r.width > s.width + 0.1) off.push('IX-2 ' + name(at) + ' > ' + name(e) + ' is wider than its socket');
      if (at.matches('.ik-sock') && sub > 0.05) off.push('IX-2 ' + name(at) + ' > ' + name(e) + ' stands between two screen px');
    }
  }
  return { n, off: [...new Set(off)] };
};

async function checks(overrides, shots, opts) {
  return pageRun(overrides, shots, opts, async () => [], async ({ fails, open, shot, runs }) => {
    /* the phones checker, 2027-01-02: a picture of 48 px in the bag had become 32 on one phone and 24 on another */
    if (runs('IX-3')) await Promise.all([2, 2.625, 3].map(async (scale) => {
      const { ctx, page } = await open({ viewport: { width: 393, height: 659 }, scale, touch: true, before: async (pg) => { await FRESH(pg); }, mutateEnv: env(true) }), at = ' on a phone at ' + scale;
      if (!await wait(page, () => !!document.querySelector('.ph-base [data-win="inventory"]'), null, 20000)) { fails.push('IX-3 CONTROL: no phone screen' + at); await ctx.close(); return; }
      for (const [id, q] of [['inventory', '.iv-cells'], ['character', '.ic-doll']]) {
        await page.locator('.ph-base [data-win="' + id + '"]').tap();
        if (!await wait(page, (k) => [...document.querySelectorAll(k + ' img')].some((i) => i.naturalWidth), q, 9000)) { fails.push('IX-3 CONTROL: no pictures in ' + id + at); continue; }
        await page.waitForTimeout(500); await shot(page, 'phone-' + id + '-' + scale);
        const r = await page.evaluate(READ, q);
        /* five sockets share the page's width, so a socket itself may stand between two px: its picture's scale and middle are judged */
        for (const x of r.off.filter((o) => !/between two screen px/.test(o))) fails.push('IX-3 ' + x + ' (' + id + at + ')');
        const small = await page.evaluate((k) => [...document.querySelectorAll(k + ' .ik-sock img.hh-icon')].map((i) => i.getBoundingClientRect().width / i.closest('.ik-sock').getBoundingClientRect().width).filter((x) => x < .6), q);
        if (small.length) fails.push('IX-3 a picture fills only ' + Math.round(100 * Math.min(...small)) + '% of its socket (' + id + at + ')');
      }
      await ctx.close();
      if (scale !== 2.625) return;
      /* the Shop's Party Upgrades: no piece lies over the next */
      const b = await open({ viewport: { width: 393, height: 659 }, scale, touch: true, before: FRESH, residue: { coach: { hidden: true } }, mutateEnv: (e) => { env(true)(e); e.state.level_xp = charXpForLevel(10); e.state.gold = e.gold = 900000; e.equipment = {}; e.shop = { offers: KIT.map((item, i) => ({ offer: 'gear.' + item, item, kind: 'gear', price: 100 + i * 10 })), bids: {} }; } });
      await wait(b.page, () => !!document.querySelector('.ph-base [data-win="menu"]'), null, 20000);
      await b.page.locator('.ph-base [data-win="menu"]').tap(); await b.page.locator('.ph-menu [data-hs-open="shop"]').first().tap();
      if (!await wait(b.page, () => document.querySelectorAll('.sp-its .hh-icon').length > 3, null, 9000)) fails.push('IX-3 CONTROL: no row of upgrades in the Shop' + at);
      else {
        await b.page.waitForTimeout(600); await shot(b.page, 'phone-shop-' + scale);
        const over = await b.page.evaluate(() => [...document.querySelectorAll('.sp-its')].flatMap((row) => [...row.querySelectorAll('.hh-icon')].map((i) => i.getBoundingClientRect()).filter((r, i, l) => i && r.top < l[i - 1].bottom && r.left < l[i - 1].right - .5).map((r, i) => i)).length);
        if (over) fails.push('IX-3 ' + over + ' upgrades in the Shop lie over the piece beside them' + at);
      }
      await b.ctx.close();
    }));
    if (!runs('IX-1', 'IX-2')) return;
    const seen = new Set(), say = (r, where) => { if (SAY) console.log(where, r.n, r.off.join(' | ')); for (const x of r.off) if (!seen.has(x + where) && seen.add(x + where)) fails.push(x + ' (' + where + ')'); return r.n; };
    await Promise.all(SCALES.map(async (scale) => {
      const { ctx, page, up } = await open({ viewport: { width: Math.round(1920 / Math.max(1, scale)), height: Math.round(1080 / Math.max(1, scale)) }, scale, before: iron, mutateEnv: env(false) }), at = Math.round(scale * 100) + '%';
      if (!up || !(await wait(page, () => { const i = document.querySelector('.hi-sup-ico > img'); return !!i && i.complete && i.naturalWidth > 0; }))) { fails.push('IX-1 CONTROL: no food on the Action Bar at ' + at); await ctx.close(); return; }
      if (!say(await page.evaluate(READ, '.hi-bar'), 'Action Bar ' + at)) fails.push('IX-1 CONTROL: the bar has no pictures');
      await shot(page, 'bar-' + scale);
      let total = 0;
      for (const id of WINDOWS) {
        const w = '[data-hs-win="' + id + '"]';
        if (!(await openId(page, id))) { if (SAY) console.log(id, 'did not open'); continue; }
        await page.waitForTimeout(350);
        total += say(await page.evaluate(READ, w), id + ' ' + at);
        if (id === 'inventory' || id === 'storage') await shot(page, id + '-' + scale);
        const tabs = await page.$$eval(w + ' [role="tab"]', (l) => l.length);
        for (let i = 1; i < Math.min(tabs, 8); i++) {
          await page.evaluate(([q, k]) => { const b = document.querySelectorAll(q + ' [role="tab"]')[k]; if (b && !b.disabled && b.getClientRects().length) b.click(); }, [w, i]);
          await page.waitForTimeout(120);
          total += say(await page.evaluate(READ, w), id + ' ' + at);
        }
        await page.evaluate((q) => { const c = document.querySelector(q + ' [data-hs-close]'); if (c) c.click(); }, w);
      }
      if (total < 100) fails.push('IX-1 CONTROL: only ' + total + ' pictures read at ' + at);
      await ctx.close();
    }));
  });
}

const SOCK = 'width: var(--icon-1); height: var(--icon-1); margin: calc((16 * var(--m-ap) - var(--icon-1)) / 2);\n  object-fit: contain;';
const MUTANTS = [
  ['IX-1 the Action Bar food at one and a half', 'src/styles/iron-hud.css', '--hi-ico: round(down, calc(var(--hi-sup) - 3.5px), var(--icon-step));', '--hi-ico: 48px;'],
  ['IX-1 a socket item sized by the frame, uneven at 125, 150 and 175 %', 'src/styles/iron.css', SOCK, 'width: calc(16 * var(--m-ap)); height: calc(16 * var(--m-ap)); object-fit: contain;'],
  ['IX-2 a talent picture off its middle', 'src/styles/iron-talents.css', 'height: var(--itl-ic); margin: 0;', 'height: var(--itl-ic);'],
  ['IX-3 the Shop\'s upgrades lie over each other', 'src/styles/phone-pages.css', '.sp-its { --icon-1: round(down, 32px, var(--icon-step)); }', '.sp-its { }'],
  ['IX-3 the bag on a phone keeps a computer\'s picture size', 'src/styles/phone-pages.css', '{ --m-ap: 3px; --icon-1: round(nearest, calc(16 * var(--m-ap)), var(--icon-step));', '{ --m-ap: 3px;'],
];

const g = { guard: 'tests/iron-icon-scale.mjs', green: 'every item picture is a whole scale, in the middle of its socket, at 100, 125, 150 and 175 %', pure: async () => [], checks, mutants: MUTANTS, companion: {}, judges: {} };
(process.argv.includes('--mutate') ? mutate(g) : plain(g)).then((code) => process.exit(code));
