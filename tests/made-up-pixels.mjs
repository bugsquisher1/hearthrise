#!/usr/bin/env node
// ═════════════════════════════════════════════════════════════════�
// tests/made-up-pixels.mjs — THE GAME IN A BROWSER THAT HANDS BACK MADE-UP PIXELS (src/render/true-pixels.js; played in Firefox 162, 2026-12-26).
//
// Tor, LibreWolf and Firefox's "resist fingerprinting" answer getImageData and toDataURL with made-up colors. The sign-in screen was stripes, every
// hero stood in a colored box, and the Health orb, Talents, Book, House and Party were stripes too.
//
//   MP-1  readsTrue tells such a browser from one that reads true, and from one that only shifts a shade (Brave, Safari's private windows)
//   MP-2  every module that reads pixels or makes a picture's address asks readsTrue, or is on FINE with why it need not
//   MP-3  there, a hero is not recolored, its rim is one color, the Health orb is laid from its own picture, and no picture's address is made
//
//   node tests/made-up-pixels.mjs            the rules
//   node tests/made-up-pixels.mjs --mutate   each planted defect turns its rule red
// mutant-anchors: none — every mutant is planted in memory
// Not covered: how each window looks there; that takes a real Firefox with privacy.resistFingerprinting on.
// ci-step: client-guards-5 | Made-up pixels - the game in a browser that guards what a page reads
// ci-run: node tests/made-up-pixels.mjs
// ci-run: node tools/mutant-gate.mjs node tests/made-up-pixels.mjs --mutate
// ═════════════════════════════════════════════════════════════════�
import { readFileSync, readdirSync } from 'node:fs';
import { join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { strip } from './_js-strip.mjs';

const ROOT = normalize(join(fileURLToPath(new URL('.', import.meta.url)), '..'));
const imp = (p) => import(new URL('../src/' + p, import.meta.url).href);
const TP = await imp('render/true-pixels.js');
const { loadMasks } = await imp('world/hero-dye.js');
const { createHeroRim } = await imp('world/render/hero-rim.js');
const { patchMedal } = await imp('shell/widgets/iron-medal.js');

/* the modules that may read without asking: what made-up pixels do to each */
const FINE = Object.freeze({
  'world/hero-dye.js': 'asks once for every recolor (loadMasks)',
  'shell/windows/town-iron/strip.js': 'recolors only with masks, and loadMasks gives none',
  'world/weapon-glow.js': 'looks for one exact color: no glow',
  'world/render/street-paint.js': 'has its own check (tests/town-ground.mjs TG-8)',
  'shell/windows/book-iron/inks.js': 'reads only a mix of two inks; a plain one is a token\'s hex',
  'render/outfit-sprite.js': 'recolors only with masks (loadMasks); a head\'s row reads 0, so the art\'s stated height stands',
  'render/creature-sprite.js': 'a body\'s box: the whole frame', 'shell/windows/book-iron/journal.js': 'a drawing\'s middle: its box\'s',
  'shell/windows/market/iron-scales.js': 'an icon\'s box: all of it', 'shell/widgets/iron-supplies.js': 'an icon\'s box: all of it',
  'shell/windows/town-iron/firebox.js': 'the logs in front of the flames are left out',
  'shell/windows/town-iron/tavern-scene.js': 'a drinker\'s outline has a gap',
  'shell/share-card.js': 'the player presses for it: the browser asks them first', 'shell/report-model.js': 'the player presses for it: the browser asks them first',
});

/** Every module of src/ that is ours: path -> code without its comments. */
const SRC = new Map(readdirSync(join(ROOT, 'src'), { recursive: true }).map((f) => String(f).replace(/\\/g, '/'))
  .filter((f) => f.endsWith('.js') && !f.startsWith('vendor/')).map((f) => [f, strip(readFileSync(join(ROOT, 'src', f), 'utf8')).noC]));

/* a page whose canvases keep what is filled on them and hand it back through `answer` */
function pageOf(answer) {
  const log = [];
  const doc = { log, defaultView: { Image: class { set src(v) { this.url = v; queueMicrotask(() => this.onload && this.onload()); } }, getComputedStyle: () => ({ getPropertyValue: () => '#ffffff' }) },
    createElement: () => {
      const c = { width: 1, height: 1, ownerDocument: doc, px: new Map(), toDataURL: () => 'data:made' };
      const ctx = { canvas: c, fillStyle: '#000000', globalAlpha: 1,
        fillRect(x, y) { c.px.set(x + ',' + y, (/^#/.test(ctx.fillStyle) ? [1, 3, 5].map((k) => parseInt(ctx.fillStyle.slice(k, k + 2), 16)) : ctx.fillStyle.match(/\d+/g).map(Number)).slice(0, 3)); },
        clearRect() {}, drawImage(...a) { log.push(['drawImage', a[0], a.slice(1)]); }, createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData() { log.push(['putImageData']); },
        getImageData(x, y, w, h) {
          log.push(['getImageData', w]);
          const data = new Uint8ClampedArray(w * h * 4);
          for (let i = 0; i < w * h; i++) data.set(answer([...(c.px.get((x + i % w) + ',' + (y + Math.floor(i / w))) || [0, 0, 0]), 255], i), i * 4);
          return { data };
        } };
      c.getContext = () => ctx;
      return c;
    } };
  return doc;
}
const TRUE = (v) => v, SHIFTED = (v, i) => v.map((n, k) => (k < 3 ? n + ((i + k) % 3 - 1) * 13 : n)), MADE_UP = (v, i) => [37, 91, 153, 201].map((p, k) => (i * p + k * 67) % 256), WHITE = () => [255, 255, 255, 255];

/** The Health orb of `doc` at half: what was drawn once its picture is in. */
async function orb(doc) {
  const ring = Object.assign(doc.createElement(), { attrs: {}, getAttribute(n) { return this.attrs[n] || null; }, setAttribute(n, v) { this.attrs[n] = v; } });
  const bit = { textContent: '', classList: { toggle() {}, contains: () => false, add() {}, remove() {} }, getAttribute: () => null, setAttribute() {}, removeAttribute() {} };
  patchMedal(Object.assign({}, bit, { querySelector: (q) => (q === '.hi-ring' ? ring : bit) }), bit, {}, { hp: 0.5, mana: 0.5, xp: 0.5, level: 5, name: 'Aldric' }, 0);
  await new Promise((r) => setTimeout(r, 5));
  return doc.log;
}

async function findings(o = {}) {
  const bad = [], say = (rule, what) => bad.push(rule + ' ' + what), { readsTrue, urlOf } = o.tp || TP, src = o.src || SRC;
  for (const [what, answer, want] of [['a browser that reads true', TRUE, true], ['one that shifts a shade', SHIFTED, true], ['made-up pixels', MADE_UP, false], ['an all white answer', WHITE, false]]) {
    if (readsTrue(pageOf(answer)) !== want) say('MP-1', what + ' is taken for ' + (want ? 'made up' : 'true'));
  }
  for (const [f, code] of src) {
    if (!/\.getImageData\(|\.toDataURL\(|\.toBlob\(/.test(code) || f === 'render/true-pixels.js' || FINE[f]) continue;
    if (!/\b(readsTrue|urlOf)\(/.test(code)) say('MP-2', 'src/' + f + ' reads pixels and never asks readsTrue (or name it in FINE with why)');
  }
  for (const f of Object.keys(FINE)) if (!src.has(f)) say('MP-2', 'FINE names src/' + f + ', which is gone');
  const page = pageOf(o.answer || MADE_UP), masks = await Promise.race([loadMasks(page, '1', ['outfit_guard']).catch(() => null), new Promise((r) => setTimeout(r, 50))]);
  if (!masks || !Array.isArray(masks.sets) || masks.sets.length) say('MP-3', 'a hero is recolored from made-up pixels');
  page.log.length = 0;
  createHeroRim({ doc: page, tone: () => '#ffd36a' }).of(page.createElement(), 0, 0, 8, 8, 'self');
  if (page.log.some(([k]) => k !== 'drawImage')) say('MP-3', 'a hero\'s rim is worked out from made-up pixels');
  page.log.length = 0;
  const drawn = await orb(page);
  if (!drawn.some(([k, from]) => k === 'drawImage' && from.url) || drawn.some(([k]) => k !== 'drawImage')) say('MP-3', 'the Health orb is not laid from its own picture');
  if (urlOf(page.createElement()) !== '') say('MP-3', 'a picture\'s address is made of made-up colors');
  return bad;
}

const MUTANTS = [
  ['MP-1', 'every browser is trusted', { tp: { ...TP, readsTrue: () => true } }],
  ['MP-1', 'one shifted shade counts as made up', { tp: { ...TP, readsTrue: (d) => { const g = d.createElement().getContext(); g.fillStyle = '#404040'; g.fillRect(0, 0); return g.getImageData(0, 0, 1, 1).data[0] === 64; } } }],
  ['MP-2', 'a new window reads a picture without asking', { src: new Map([...SRC, ['shell/windows/new.js', 'const d = g.getImageData(0, 0, 9, 9);']]) }],
  ['MP-2', 'the sign-in square no longer asks', { src: new Map([...SRC, ['app/iron/scene-light.js', SRC.get('app/iron/scene-light.js').replaceAll('readsTrue', 'always')]]) }],
  ['MP-3', 'the page reads true, so all of it is worked out from pixels', { answer: TRUE }],
];

const bad = await findings();
for (const b of bad) console.log('  ✗ ' + b);
if (!process.argv.includes('--mutate')) {
  console.log('made-up-pixels: ' + (bad.length ? 'RED' : 'green'));
  process.exit(bad.length ? 1 : 0);
}
let red = bad.length;
for (const [rule, what, o] of MUTANTS) {
  const got = (await findings(o)).some((b) => b.startsWith(rule));
  if (!got) red++;
  console.log((got ? '  ✓ caught ' : '  ✗ MISSED ') + rule + ' ' + what);
}
process.exit(red ? 1 : 0);
