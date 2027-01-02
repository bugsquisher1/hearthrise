#!/usr/bin/env node
// ═════════════════════════════════════════════════════════════════
// tests/words-in-boxes.mjs — WORDS IN THEIR BOXES: in the new look, every line of text stands inside the press, the bordered box or the clipping
// edge it is drawn in, and every press stands inside its window. English, Portuguese and Polish: by day on a laptop zoomed to 125%
// (1229 by 584 of page), by night at four sizes, two of them larger Interface Sizes.
//
//   node tests/words-in-boxes.mjs [--lang=en|pt|pl] [--win=id,id] [--shots DIR]   each window as it opens, its "?" and each of its tabs
//   node tests/words-in-boxes.mjs --every --lang=pl                               the same, then every kind of control pressed once (the night's walk)
//   node tests/words-in-boxes.mjs --mutate                                        every planted defect must turn its rule RED
//
//   WB-1  no line of text runs out of its press, its bordered box or the edge that clips it, and no list or field cuts the choice it shows
//   WB-2  no press leaves its window or the bordered box it stands in, the "?" opened too
//   WB-3  no line of text is printed over another
//   WB-4  the same with several items picked in All Heroes, where the presses under them change their words
//   WB-5  no press lies under its window's own title bar, which would take the click (Hunts' region tabs on a laptop, 2027-01-02)
// Why it exists (Tyler, 2026-12-27): "Clear Selection" ran out of its button after a full audit of the screens. The tests that measured words read each
// window only as it opens, or only in English, or only in the old look.
// Exit: 0 green · 1 a rule failed · 2 harness error.
// ci-step: in-page-74 | Words in Boxes - no text or button runs out of its box, English, Portuguese and Polish, zoomed laptop
// ci-run: node tests/words-in-boxes.mjs
// ci-run: node tools/mutant-gate.mjs node tests/words-in-boxes.mjs --mutate
// ci-step: in-page-77 | Words in Boxes by night - every kind of control pressed once at four sizes, English
// ci-run: node tools/mutant-gate.mjs node tests/words-in-boxes.mjs --every --lang=en
// ci-step: in-page-14 | Words in Boxes by night - every kind of control pressed once at four sizes, Portuguese
// ci-run: node tools/mutant-gate.mjs node tests/words-in-boxes.mjs --every --lang=pt
// ci-step: in-page-23 | Words in Boxes by night - every kind of control pressed once at four sizes, Polish
// ci-run: node tools/mutant-gate.mjs node tests/words-in-boxes.mjs --every --lang=pl
// mutant-anchors: src/shell/window-head.js src/styles/iron.css src/styles/iron-storage.css src/styles/all-heroes.css src/styles/iron-action.css src/styles/hunts-iron.css src/data/text/controls.js
// ═════════════════════════════════════════════════════════════════
import { pageRun, plain, mutate } from './_alpha-windows.mjs';
import { LANGS, SKIP, CONTROLS, PRESS, isOpen, show, WINDOWS, account, apart, ANSWERS, look } from './_window-walk.mjs';

const arg = (k) => (process.argv.find((x) => x.startsWith('--' + k + '=')) || '').split('=')[1];
const EVERY = process.argv.includes('--every');   // the night's walk: every kind of control, at every size
/* a laptop, the same laptop at 125%, a 1920 by 1080 screen at Interface Size 140% and at 110%: at those two an art px is not whole, so a press sized
   in art px is narrower beside words that keep their size */
const SIZES = [[1366, 641, 1], [1229, 584, 1], [1371, 771, 1.4], [1745, 859, 1.1]].map(([width, height, scale]) => ({ width, height, scale }));
/* What reads right though a measure says otherwise: [window, words, why] */
const FINE = [];

/* In the page: what is wrong with the words and presses of one window, a line each ("WB-1 cut 12 px: words < its box"). */
const MEASURE = (id) => {
  const win = document.querySelector('[data-hs-win="' + id + '"]:not(.is-leaving)'), out = new Set(), lines = [];
  if (!win) return ['WB-1 CONTROL not drawn'];
  const cs = getComputedStyle, name = (e) => e.tagName.toLowerCase() + (typeof e.className === 'string' && e.className ? '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.') : '');
  const bordered = (c) => ['Left', 'Right'].some((q) => parseFloat(c['border' + q + 'Width']) > 0 && c['border' + q + 'Style'] !== 'none') || c.borderImageSource !== 'none';
  const PRESS = 'button, [role="button"], [role="tab"]';
  const say = (rule, what, px, words, box) => out.add(rule + ' ' + what + ' ' + Math.round(px) + ' px: "' + words.replace(/\s+/g, ' ').slice(0, 44) + '" < ' + name(box));
  const walk = document.createTreeWalker(win, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const s = n.nodeValue.trim(), e = n.parentElement;
    if (!s || e.closest('option, script, style, svg, .hmap-name, .hs-win-title') || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    const range = document.createRange(); range.selectNodeContents(n);
    const rows = [...range.getClientRects()].filter((r) => r.width > 1); if (!rows.length) continue;
    const l = Math.min(...rows.map((r) => r.left)), r = Math.max(...rows.map((x) => x.right)), t = Math.min(...rows.map((x) => x.top)), b = Math.max(...rows.map((x) => x.bottom)), type = parseFloat(cs(e).fontSize);
    let press = null, box = null, clip = null, rolls = false, unseen = false;
    for (let a = e; a && a !== win.parentElement; a = a.parentElement) {
      const c = cs(a), q = a.getBoundingClientRect();
      if (c.clipPath.startsWith('inset(50%') || (q.width <= 4 && c.overflowX !== 'visible')) { unseen = true; break; }   // for a screen reader alone
      if (c.display === 'inline' || c.display === 'contents') continue;
      if (/auto|scroll/.test(c.overflowX + c.overflowY)) { if (b <= q.top + 1 || t >= q.bottom - 1) unseen = true; rolls = true; }   // rolled out of view
      if (!clip && !rolls && c.overflowX !== 'visible') clip = a;
      if (!press && !rolls && a.matches(PRESS)) press = a;
      if (!box && !rolls && bordered(c) && a !== win) box = a;
    }
    if (unseen) continue;
    if (clip) { const q = clip.getBoundingClientRect(), over = Math.max(r - q.right, q.left - l), low = Math.max(b - q.bottom, q.top - t); if (over > 1) say('WB-1', 'cut', over, s, clip); else if (low > type * .4 && t < q.bottom) say('WB-1', 'cut below', low, s, clip); }
    for (const x of new Set([press, box])) if (x && !(clip && clip !== x && x.contains(clip))) {
      const q = x.getBoundingClientRect(), c = cs(x), edge = x === press ? 0 : 1, over = Math.max(r - q.right + edge * parseFloat(c.borderRightWidth), q.left + edge * parseFloat(c.borderLeftWidth) - l), low = Math.max(b - q.bottom, q.top - t);
      if (over > 1) say('WB-1', 'out of its box', over, s, x); else if (low > type * .4) say('WB-1', 'out below', low, s, x);
    }
    for (const q of rows) lines.push([s, q, e]);
  }
  const pen = document.createElement('canvas').getContext('2d');
  for (const e of win.querySelectorAll('select, input:not([type="checkbox"], [type="radio"], [type="range"], [type="hidden"], [type="file"])')) {
    const v = e.matches('select') ? (e.selectedOptions[0] || {}).text : e.value || e.placeholder, c = cs(e);
    if (!v || e.clientWidth < 2 || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || (!e.value && cs(e, '::placeholder').color === 'rgba(0, 0, 0, 0)')) continue;
    pen.font = c.font; pen.letterSpacing = c.letterSpacing === 'normal' ? '0px' : c.letterSpacing;
    const over = pen.measureText(v).width - (e.clientWidth - parseFloat(c.paddingLeft) - parseFloat(c.paddingRight));
    if (over > 3) say('WB-1', 'cut in its field', over, v, e);
  }
  const frame = win.getBoundingClientRect();
  for (const e of win.querySelectorAll('button, select')) {
    const r = e.getBoundingClientRect(); if (r.width < 24 || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    let held = false;
    for (let a = e.parentElement, k = 0; a && a !== win && !held; a = a.parentElement, k++) {
      const c = cs(a), q = a.getBoundingClientRect();
      if (/auto|scroll/.test(c.overflowX + c.overflowY)) held = true;
      else if (k < 4 && bordered(c)) { const over = Math.max(r.right - q.right, q.left - r.left, r.bottom - q.bottom, q.top - r.top); if (over > 2 && !e.closest('.it-chat, .is-out')) say('WB-2', 'press out of its box', over, e.innerText || e.getAttribute('aria-label') || '', a); held = true; }
    }
    const over = Math.max(r.right - frame.right, frame.left - r.left, r.bottom - frame.bottom);
    if (!held && over > 2) say('WB-2', 'press out of its window', over, e.innerText || e.getAttribute('aria-label') || '', win);
    const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2), head = top && top.closest('.hs-win-head, .ik-wintop');
    let shown = true;   // rolled out of its list, it is not on the screen at all
    for (let a = e.parentElement; a && a !== win && shown; a = a.parentElement) { const q = a.getBoundingClientRect(), mid = r.top + r.height / 2; if (!/visible|clip/.test(cs(a).overflowY) && (mid < q.top || mid > q.bottom)) shown = false; }
    if (shown && head && win.contains(head) && !head.contains(e)) say('WB-5', 'press under the title bar', r.height, e.innerText || e.getAttribute('aria-label') || '', head);
  }
  for (let i = 0; i < lines.length; i++) for (let j = i + 1; j < lines.length; j++) {
    const [s, p, e] = lines[i], [u, q, f] = lines[j];
    if (e === f || e.contains(f) || f.contains(e)) continue;
    const wide = Math.min(p.right, q.right) - Math.max(p.left, q.left), high = Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top);
    if (wide < 3 || high < Math.min(p.height, q.height) * .5) continue;
    /* only what is really seen there: a list open over the page covers the words under it */
    const at = document.elementsFromPoint((Math.max(p.left, q.left) + Math.min(p.right, q.right)) / 2, (Math.max(p.top, q.top) + Math.min(p.bottom, q.bottom)) / 2), a = at.indexOf(e), b = at.indexOf(f);
    if (a < 0 || b < 0 || at.slice(Math.min(a, b), Math.max(a, b)).some((x) => !x.contains(at[Math.max(a, b)]) && (bordered(cs(x)) || !/rgba\(.*, 0(\.\d+)?\)|transparent/.test(cs(x).backgroundColor)))) continue;
    say('WB-3', 'over "' + u.slice(0, 24) + '"', wide, s, e);
  }
  return [...out];
};
async function walk(page, { fails, shot, lang, size, ids, every, runs }) {
  const at = lang + ' ' + size.width, seen = new Set();
  for (const id of ids) {
    const judge = async (after) => {
      /* a page whose file is still on its way says Loading until it is here: what it shows then is measured */
      await page.waitForFunction((q) => !document.querySelector('[data-hs-win="' + q + '"] [data-hs-door]'), id, { timeout: 20000 }).catch(() => {});
      const bad = (await page.evaluate(MEASURE, id)).filter((x) => runs(x.slice(0, 4), 'WB-4') && !FINE.some(([w, words]) => w === id && x.includes(words)) && !seen.has(id + x));
      for (const x of bad) { seen.add(id + x); fails.push(x.slice(0, 5) + at + ' ' + id + (after ? ' after ' + after : '') + ': ' + x.slice(5)); }
      if (bad.length) await shot(page, [lang, size.width, id, after.replace(/\W+/g, '-')].join('_'));
    };
    if (!(await show(page, id))) { fails.push('WB-1 CONTROL ' + at + ': ' + id + ' did not open'); await shot(page, lang + '_' + size.width + '_' + id + '_shut'); continue; }
    await page.waitForTimeout(400);
    if (id === 'all-heroes' && runs('WB-4')) {
      await page.waitForSelector('[data-hs-win="all-heroes"] .hs-win-body [role="tab"]', { timeout: 30000 }).catch(() => {});   // 400 ms was too short on a busy machine (52556306245)
      await page.evaluate(() => document.querySelector('[data-hs-win="all-heroes"] .hs-win-body [role="tab"]').click()); await page.waitForTimeout(400);   // the tab the last walk left
      const picked = await page.evaluate(() => { const c = [...document.querySelectorAll('.ah-bag button[data-key]')].filter((e) => e.getClientRects().length).slice(0, 4); c.forEach((e, i) => e.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: i > 0 }))); return c.length; });
      await page.waitForTimeout(400);
      const presses = await page.evaluate(() => document.querySelectorAll('.ah-aside .ah-foot > button').length);
      if (picked < 2 || !presses) fails.push('WB-4 CONTROL ' + at + ': picked ' + picked + ' items, ' + presses + ' presses under them');
      for (const x of await page.evaluate(MEASURE, id)) if (!seen.has(id + x)) fails.push('WB-4 ' + at + ' several picked: ' + x);
      await shot(page, lang + '_' + size.width + '_all-heroes_several');
      await page.evaluate(() => document.querySelector('.ah-bag button[data-key]').click());   // one picked again
    }
    await judge(''); await shot(page, lang + '_' + size.width + '_' + id);
    if (await page.evaluate((q) => { const h = document.querySelector('[data-hs-win="' + q + '"] .hs-help'); if (h) h.click(); return !!h; }, id)) {
      await page.waitForTimeout(200); await judge('?');
      await page.evaluate((q) => { const h = document.querySelector('[data-hs-win="' + q + '"] .hs-help'); if (h) h.click(); }, id);
    }
    const done = new Set();
    for (let more = true, n = 0; more && n < 60; n++) {
      more = false;
      for (const [i, kind, tab] of await page.evaluate(CONTROLS, [id, SKIP.source])) {
        if (done.has(kind) || !(tab || every(id))) continue;
        done.add(kind); more = true;
        if (await page.evaluate(PRESS, i)) { await page.waitForTimeout(260); const alone = await isOpen(page, id); if (alone) await judge(kind); if (alone !== 'alone' && !(await show(page, id))) more = false; }
        break;   // a press may draw the window anew: its controls are read again
      }
    }
  }
}

const checks = (overrides, shots, opts) => pageRun(overrides, shots, opts, null, async ({ fails, open, shot, runs }) => {
  const some = arg('win') ? arg('win').split(',') : overrides ? ['storage', 'inventory', 'configure-action', 'all-heroes', 'hunts'] : WINDOWS;
  for (const lang of arg('lang') ? [arg('lang')] : overrides ? ['pl', 'en'] : Object.keys(LANGS)) {
    for (const { scale, ...size } of overrides ? [lang === 'en' ? SIZES[3] : SIZES[0]] : EVERY ? SIZES : SIZES.slice(1, lang === 'pl' ? 3 : 2)) {   // by day the zoomed laptop, and Polish at 140% too
    const { ctx, page, errors, up } = await open({ viewport: size, scale, shippedFonts: true, before: look(lang), mutateEnv: account, each: apart, answer: ANSWERS });
    if (!up) fails.push('WB-1 CONTROL: the game did not come up in ' + lang);
    else await walk(page, { fails, shot, lang, size, ids: some, every: (id) => EVERY || (!!overrides && id === 'storage'), runs });
    if (errors.length) fails.push('WB-1 console errors (' + lang + '): ' + errors.slice(0, 3).join(' | '));
    await ctx.close();
    }
  }
});

const R = ':root[data-ui="iron"]';
const MUTANTS = [
  ['WB-4 clear selection as it was', 'src/styles/all-heroes.css', 'flex: 1 1 calc((100% - 12px) / 3); min-width: max-content;', 'flex: 0 0 calc((100% - 12px) / 3); min-width: 0; white-space: nowrap;'],
  ['WB-2 help pushes the presses down', 'src/styles/iron.css', R + ' .hs-win-help { position: absolute;', R + ' .hs-win-help { position: relative;'],
  ['WB-1 storage presses narrower than their words', 'src/styles/iron-storage.css', 'flex: 1 1 auto; min-width: max-content; margin: 0;', 'flex: 0 0 40px; min-width: 0; margin: 0;'],
  ['WB-5 the title bar over the region tabs', 'src/styles/hunts-iron.css', '[data-hs-win="hunts"] > .hs-win-head { height: calc(7 * var(--m-ap)); }', '[data-hs-win="hunts"] > .hs-win-head { height: calc(23 * var(--m-ap)); }'],
  ['WB-1 when line on one row', 'src/styles/iron-action.css', 'field-sizing: content; flex: 1 0 auto; max-width: 100%;', 'flex: 1 1 0; min-width: 0; max-width: 40px;'],
  ['WB-3 a hero\'s line over the name', 'src/styles/all-heroes.css', 'display: block; font: 500 var(--t-micro)/1.15 var(--f-ui); color: var(--k-count); }', 'display: block; position: relative; top: -14px; font: 500 var(--t-micro)/1.15 var(--f-ui); color: var(--k-count); }'],
];
/* the button's words that day; it says Clear now */
const COMPANION = { 'WB-4 clear selection as it was': ['src/data/text/controls.js', "clear: 'Clear',", "clear: 'Clear Selection',"] };

async function main() {
  const g = { guard: 'tests/words-in-boxes.mjs', green: 'every line of text stands in its box and every press in its window, in English, Portuguese and Polish, at every size it was read at',
    pure: null, checks, mutants: MUTANTS, companion: COMPANION, judges: {} };
  if (process.argv.includes('--mutate')) return mutate(g);
  return plain(g);
}

main().then((code) => process.exit(code));
