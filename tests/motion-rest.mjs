#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/motion-rest.mjs — WHAT MOVES FOR EVER STANDS STILL FOR A PLAYER WHO TURNED MOTION OFF
//
//   node tests/motion-rest.mjs            the guard (3 s)
//   node tests/motion-rest.mjs --mutate   each planted fault turns its rule red
//
// ci-step: in-page-74 | Every endless animation rests for a player who turned motion off
// ci-run: node tests/motion-rest.mjs
// ci-run: node tools/mutant-gate.mjs node tests/motion-rest.mjs --mutate
// mutant-anchors: src/styles/iron.css src/styles/iron-work.css
// mutant-writes-tree: no — a mutant is a stylesheet changed in memory
//
// WHY. A rest rule can name an element and still lose: `.wk-station .wk-ember` weighs less than `.wk-station.is-live .wk-ember`, which
// moves it, and a `::after` inside an `:is()` is dropped by every browser. Both read as covered, and the picked tab's glow, a
// lit station, the Tower's fire, two guides and the map's ring kept moving (2027-01-01). So Chromium is asked. For every rule of src/styles that runs an animation without end, an
// element is built from its own selector in a page that prefers less motion, and what the browser computes is read:
//   MR-1 RESTS     it runs no endless animation, whichever order the sheets come in
//   MR-2 READS     with motion on, the same element does run it (or the built element proves nothing), and there are at least MIN_RULES
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { launchOptions } from './_chrome.mjs';

const STYLES = join(dirname(fileURLToPath(import.meta.url)), '..', 'src/styles'), MIN_RULES = 30;
const SHEETS = readdirSync(STYLES).filter((f) => f.endsWith('.css')).sort().map((f) => [f, readFileSync(join(STYLES, f), 'utf8')]);
/* what the game's markup always gives an element beside what the moving rule asks of it */
const SCENE = Object.freeze({ tag: 'i', parent: 'ic-scene' }), FRAMES = Object.freeze({ style: '--tr-fms: 1s; --tr-cms: 1s; --tr-fn: 8; --tr-cn: 8' });
const BESIDE = Object.freeze({
  cb: { 'data-step': 'offers' },                                    // src/shell/windows/cache.js patches the step on every draw
  'ic-fire': SCENE, 'ic-box': SCENE, 'ic-smoke': SCENE,             // src/shell/windows/tower-iron/chest.js, chest-loot.js
  'tc-fire': FRAMES, 'tc-chest': FRAMES, 'tc-smoke': FRAMES,        // src/shell/windows/tower-chest.js writes the sheets' own timing
});

/* in the page: every endless rule's [sheet, selector], and whether an element built from it runs one */
function play(beside) {
  const split = (s, at) => { const out = ['']; let deep = 0; for (const ch of s) { if ('(['.includes(ch)) deep++; if (')]'.includes(ch)) deep--; if (!deep && at.includes(ch)) out.push(ch, ''); else out[out.length - 1] += ch; } return out; };
  const inner = (s) => { let was; do { was = s; s = s.replace(/:not\((?:[^()]|\([^()]*\))*\)/g, '').replace(/:(?:is|where)\(((?:[^()]|\([^()]*\))*)\)/g, (_, list) => split(list, ',')[0].trim()); } while (s !== was); return s; };
  const dress = (el, c) => {
    for (const m of c.matchAll(/\[([\w-]+)(?:[~|^$*]?=["']?([^"'\]]*)["']?)?\]/g)) el.setAttribute(m[1], m[2] || '');
    for (const m of c.replace(/\[[^\]]*\]/g, '').matchAll(/([.#])([\w-]+)/g)) if (m[1] === '#') el.id = m[2]; else { el.classList.add(m[2]); for (const [k, v] of Object.entries(beside[m[2]] || {})) if (k !== 'tag' && k !== 'parent') el.setAttribute(k, v); }
  };
  const build = (selector) => {
    const root = document.documentElement; for (const a of [...root.attributes]) root.removeAttribute(a.name);
    document.body.textContent = '';
    const parts = split(inner(selector).replace(/::[\w-]+/g, '').replace(/\s*([>+~])\s*/g, '$1').trim().replace(/\s+/g, ' '), ' >+~');
    let at = document.body;
    parts.forEach((c, i) => {
      if (i % 2) return;
      if (/^(:root|html)/.test(c)) { dress(root, c); return; }
      const own = beside[(/\.([\w-]+)/.exec(c) || [])[1]] || {}, el = document.createElement((/^[a-z][\w-]*/.exec(c) || [own.tag || 'div'])[0]);
      if (own.parent) { const up = document.createElement('div'); up.className = own.parent; at.appendChild(up); at = up; }
      dress(el, c); (i && '+~'.includes(parts[i - 1]) ? at.parentNode : at).appendChild(el); at = el;
    });
    return at;
  };
  const out = [], walk = (rules, file) => {
    for (const r of rules) {
      if (r.type === CSSRule.MEDIA_RULE || r.type === CSSRule.SUPPORTS_RULE) { if (!/prefers-reduced-motion|max-(?:width|height)/.test(r.conditionText)) walk(r.cssRules, file); continue; }
      if (r.type !== CSSRule.STYLE_RULE || !/infinite/.test(r.style.animationIterationCount || r.style.animation)) continue;
      for (const sel of split(r.selectorText, ',').filter((s) => s.trim() && s !== ',')) {
        const el = build(sel.trim()), css = getComputedStyle(el, (/::[\w-]+/.exec(sel) || [null])[0]);
        const runs = css.animationName.split(', ').some((n, i, all) => n !== 'none' && css.animationIterationCount.split(', ')[i % all.length] === 'infinite' && !/^0s$/.test(css.animationDuration.split(', ')[i % all.length]));
        out.push([file, sel.trim(), runs]);
      }
    }
  };
  for (const s of document.styleSheets) walk(s.cssRules, s.ownerNode.dataset.file);
  return out;
}

async function judge(page, sheets) {
  const out = [], read = async (list, motion) => {
    await page.emulateMedia({ reducedMotion: motion });
    await page.setContent('<html><head></head><body></body></html>');
    await page.evaluate((all) => { for (const [f, text] of all) { const s = document.createElement('style'); s.dataset.file = f; s.textContent = text; document.head.append(s); } }, list);
    return page.evaluate(play, BESIDE);
  };
  const moving = await read(sheets, 'no-preference');
  if (moving.length < MIN_RULES) out.push('MR-2 read ' + moving.length + ' endless rules, under its floor of ' + MIN_RULES);
  for (const [f, sel, runs] of moving) if (!runs) out.push('MR-2 ' + f + ' ' + sel + ': the element built from it runs nothing with motion on');
  const still = new Set();
  for (const list of [sheets, [...sheets].reverse()]) for (const [f, sel, runs] of await read(list, 'reduce')) if (runs) still.add(f + ' ' + sel);
  for (const s of still) out.push('MR-1 ' + s + ' keeps moving for a player who turned motion off: give it `animation: none` under prefers-reduced-motion, at the same weight or more');
  return { out, n: moving.length };
}

const MUTANTS = [
  ['MR-1 the tab\'s glow is rested by an ::after inside an :is(), which no browser reads', 'iron.css', ':root[data-ui="iron"] .ik-tab.is-on::after, :root[data-ui="iron"] .ik-tab[aria-selected="true"]::after { animation: none; }', ':root[data-ui="iron"] :is(.ik-tab.is-on::after) { animation: none; }'],
  ['MR-1 a lit station\'s ember is rested by a lighter rule', 'iron-work.css', '.wk-station.is-live .wk-ember, :root[data-ui="iron"] .wk-station.is-live .wk-glow, ', '.wk-station .wk-ember, :root[data-ui="iron"] .wk-station .wk-glow, '],
];
const browser = await chromium.launch(launchOptions());
let bad = 0;
try {
  const page = await browser.newPage();
  if (process.argv.includes('--mutate')) {
    for (const [name, file, was, now] of MUTANTS) {
      const sheet = SHEETS.find(([f]) => f === file);
      if (sheet[1].split(was).length !== 2) { console.log('✗ ' + name + ': its anchor is not in ' + file + ' once'); bad++; continue; }
      const { out } = await judge(page, SHEETS.map(([f, t]) => [f, f === file ? t.replace(was, () => now) : t])), red = out.some((l) => l.startsWith(name.slice(0, 4)));
      console.log((red ? '✓ red: ' : '✗ SURVIVED: ') + name); if (!red) bad++;
    }
  } else {
    const { out, n } = await judge(page, SHEETS);
    for (const l of out) console.log('✗ ' + l);
    bad = out.length;
    if (!bad) console.log('✓ motion-rest: ' + n + ' endless animations, each at rest for a player who turned motion off');
  }
} finally { await browser.close(); }
process.exit(bad ? 1 : 0);
