#!/usr/bin/env node
// tests/brand-art.mjs — THE LOGO IS THE LIT H, WHOLE PIXELS, ON EVERY PAGE (owner's pick 2026-12-24; art/ui-concepts/2026-12-24/logo).
//
//   node tests/brand-art.mjs            the rules
//   node tests/brand-art.mjs --mutate   every planted defect must turn its rule RED
//
// ci-step: client-guards | The logo - its files, its sizes, and no page left on the old shield
// ci-run: node tests/brand-art.mjs
// ci-run: node tools/mutant-gate.mjs node tests/brand-art.mjs --mutate
// mutant-anchors: play.html index.html 404.html src/styles/app.css src/styles/notice.css src/app/sign-in.js
// mutant-writes-tree: no — each mutant is a changed read, never a write
//
//   BA-SIZE   the logo is 180 px, its small drawing 90, and the tab icons 64 and 16
//   BA-PAGES  every page names both tab icons and draws the logo at a whole multiple of 180 px, or its small drawing at 90
//   BA-SCALE  no stylesheet draws the logo at a broken size, or smoothed
//   BA-GONE   the old shield's files are gone and nothing served names them
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './_pure-guard.mjs';
import { judge, report, exitOf, cleanControl } from './_mutant-verdict.mjs';

const ART = { 'hearthrise-crest.png': 180, 'hearthrise-crest-90.png': 90, 'hearthrise-icon.png': 64, 'hearthrise-icon-16.png': 16 };
const PAGES = ['index.html', 'play.html', '404.html'];
const SHEETS = [['src/styles/app.css', 'auth-crest'], ['src/styles/notice.css', 'notice-crest']];
const OLD = ['hearthrise-badge.svg', 'hearthrise-wordmark.svg', 'hearthrise-mark.png', 'hearthrise-splash.jpg', 'og-image.png'];
const disk = (f) => readFileSync(join(ROOT, f), 'utf8');

function rules(read) {
  const bad = [];
  for (const [f, px] of Object.entries(ART)) {
    const png = readFileSync(join(ROOT, 'assets/brand', f));
    const at = [png.readUInt32BE(16), png.readUInt32BE(20)];
    if (at[0] !== px || at[1] !== px) bad.push('BA-SIZE ' + f + ' is ' + at.join('x') + ', not ' + px);
  }
  for (const f of [...PAGES, 'src/app/sign-in.js']) {
    const text = read(f);
    if (f.endsWith('.html')) for (const [px, icon] of [[16, 'hearthrise-icon-16.png'], [64, 'hearthrise-icon.png']])
      if (!new RegExp('<link rel="icon"[^>]*sizes="' + px + 'x' + px + '"[^>]*' + icon.replace('.', '\\.')).test(text)) bad.push('BA-PAGES ' + f + ' has no ' + px + ' px tab icon');
    const drawn = [...text.matchAll(/<img[^>]*src="[^"]*hearthrise-crest(-90)?\.png[^>]*? width="(\d+)" height="(\d+)"/g)];
    if (!drawn.length) bad.push('BA-PAGES ' + f + ' does not draw the logo');
    for (const [, small, w, h] of drawn) if (w !== h || (small ? w !== '90' : w % 180)) bad.push('BA-PAGES ' + f + ' draws the logo at ' + w + 'x' + h);
  }
  // a place the stylesheets draw at 90 asks for the drawing made for 90
  for (const f of PAGES) if (!read(f).includes('hearthrise-crest-90.png')) bad.push('BA-PAGES ' + f + ' squeezes the big logo into 90 px');
  for (const [f, cls] of SHEETS) {
    const blocks = [...read(f).matchAll(new RegExp('\\.' + cls + '\\s*\\{([^}]*)\\}', 'g'))].map((m) => m[1]);
    const sizes = blocks.flatMap((b) => [...b.matchAll(/(?:^|[\s;])(?:width|height):\s*([^;]+)/g)].map((m) => m[1].trim()));
    if (!sizes.length) bad.push('BA-SCALE ' + f + ' gives .' + cls + ' no size');
    for (const s of sizes) if (s !== 'auto' && (!/^\d+px$/.test(s) || parseInt(s, 10) % 90)) bad.push('BA-SCALE ' + f + ' draws .' + cls + ' at ' + s);
    if (!blocks.some((b) => /image-rendering:\s*pixelated/.test(b))) bad.push('BA-SCALE ' + f + ' smooths .' + cls);
  }
  for (const f of OLD) {
    if (existsSync(join(ROOT, 'assets/brand', f))) bad.push('BA-GONE assets/brand/' + f + ' is back');
    for (const p of [...PAGES, 'src/app/sign-in.js', ...SHEETS.map((s) => s[0])]) if (read(p).includes(f)) bad.push('BA-GONE ' + p + ' names ' + f);
  }
  return bad;
}

const MUTANTS = [
  ['BA-PAGES a page loses its small tab icon', 'play.html', 'hearthrise-icon-16.png', 'hearthrise-icon.png'],
  ['BA-PAGES the front page draws the logo at a broken size', 'index.html', 'width="180" height="180"', 'width="90" height="90"'],
  ['BA-PAGES a phone gets the big logo squeezed', '404.html', 'src="/assets/brand/hearthrise-crest-90.png"', 'src="/assets/brand/hearthrise-crest.png"'],
  ['BA-SCALE the sign-in logo is a size that breaks its pixels', 'src/styles/app.css', 'width: 360px; height: 360px;', 'width: 320px; height: 320px;'],
  ['BA-SCALE the notice smooths the logo', 'src/styles/notice.css', '(hearthrise-crest-90.png) */\n  width: 90px;\n  height: auto;\n  image-rendering: pixelated', '(hearthrise-crest-90.png) */\n  width: 90px;\n  height: auto'],
  ['BA-GONE the missing-page screen names an old file', '404.html', 'hearthrise-icon.png', 'hearthrise-icon.png" data-was="hearthrise-badge.svg'],
];

if (process.argv.includes('--mutate')) {
  const clean = await cleanControl(async () => rules(disk));
  console.log(clean.line);
  if (clean.code) process.exit(clean.code);
  const counts = { caught: 0, harness: 0, escaped: 0 };
  for (const [name, file, from, to] of MUTANTS) {
    if (!disk(file).includes(from)) { console.log('  ✗ ' + name + ' — HARNESS: anchor not found in ' + file); counts.harness++; continue; }
    console.log(report(name, await judge(async () => rules((f) => (f === file ? disk(f).replace(from, to) : disk(f)))), counts));
  }
  process.exit(exitOf(counts));
}
const bad = rules(disk);
for (const b of bad) console.log('  ✗ ' + b);
console.log(bad.length ? 'brand-art: ' + bad.length + ' rule(s) RED' : 'brand-art: the logo is whole and on every page');
process.exit(bad.length ? 1 : 0);
