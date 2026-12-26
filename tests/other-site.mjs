#!/usr/bin/env node
// ═════════════════════════════════════════════════════════════════
// tests/other-site.mjs — THE GAME IN A FRAME (src/app/other-site.js, asked for by src/app/boot.js).
//
//   node tests/other-site.mjs            every rule, in the real page
//   node tests/other-site.mjs --mutate   every planted defect must turn its rule RED
//
//   OS-1  the sign-in screen comes up with no frame, on hearthrise.net, on www and on a local copy; in a frame of its own site; and in
//         itch.io's (its page, around the host of the uploaded page, around the game)
//   OS-2  in a frame on another site, near or two frames up, the game starts nothing and says where to play, in the page's language
//   OS-3  no word plays: a frame whose page hides its address, and one the browser calls "null"
//   OS-4  the page still plays when the file that looks is lost
// Exit: 0 green · 1 a rule failed · 2 harness error.
// ci-step: in-page-60 | The game in a frame - plays on itch.io and its own site, says where to play on any other
// ci-run: node tests/other-site.mjs
// ci-run: node tools/mutant-gate.mjs node tests/other-site.mjs --mutate
// mutant-anchors: src/app/other-site.js src/app/boot.js
// ═════════════════════════════════════════════════════════════════
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { launchOptions } from './_chrome.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const GAME = 'https://hearthrise.net/play.html', ITCH = 'https://html-classic.itch.zone/html/1/index.html', PAGE = 'https://hearthrise-page.itch.io/hearthrise', OTHER = 'https://free-games.example/hearthrise';

/* what each address holds: a frame of another address, or the game itself (a host in GAMES) */
const GAMES = ['hearthrise.net', 'www.hearthrise.net', 'localhost'];
const frame = (src, attrs = '') => '<!doctype html><meta charset="utf-8"><iframe src="' + src + '" ' + attrs + ' style="width:1300px;height:750px"></iframe>';
const CASES = Object.freeze([
  { rule: 'OS-1', name: 'hearthrise.net, no frame', open: GAME, plays: true },
  { rule: 'OS-1', name: 'www.hearthrise.net, no frame', open: 'https://www.hearthrise.net/play.html', plays: true },
  { rule: 'OS-1', name: 'a frame on its own site', open: 'https://www.hearthrise.net/holder', at: { 'https://www.hearthrise.net/holder': frame(GAME) }, plays: true },
  { rule: 'OS-1', name: 'itch.io', open: PAGE, at: { [PAGE]: frame(ITCH, 'allow="autoplay; fullscreen"'), [ITCH]: frame(GAME, 'allow="autoplay; fullscreen; clipboard-write"') }, plays: true },
  { rule: 'OS-1', name: 'a local copy in a frame', open: OTHER, at: { [OTHER]: frame('https://localhost/play.html') }, plays: true },
  { rule: 'OS-2', name: 'another site', open: OTHER, at: { [OTHER]: frame(GAME) }, plays: false, says: 'Play on hearthrise.net' },
  { rule: 'OS-2', name: 'another site, in Portuguese', open: OTHER, at: { [OTHER]: frame(GAME) }, plays: false, locale: 'pt-BR', says: 'Jogue em hearthrise.net' },
  { rule: 'OS-2', name: 'another site, in Polish', open: OTHER, at: { [OTHER]: frame(GAME) }, plays: false, locale: 'pl-PL', says: 'Graj na hearthrise.net' },
  { rule: 'OS-2', name: 'a site named like itch.io', open: 'https://notitch.io/x', at: { 'https://notitch.io/x': frame(GAME) }, plays: false, says: 'Play on hearthrise.net' },
  /* only the browser's own list sees past the nearest page */
  { rule: 'OS-2', name: 'another site around itch.io\'s host', open: OTHER, at: { [OTHER]: frame(ITCH), [ITCH]: frame(GAME) }, plays: false, says: 'Play on hearthrise.net', needsList: true },
  { rule: 'OS-3', name: 'a frame that hides its address', open: OTHER, at: { [OTHER]: frame(GAME, 'referrerpolicy="no-referrer"') }, plays: true, needsNoList: true },
  { rule: 'OS-3', name: 'a sandboxed holder', open: 'https://itch.io/x', at: { 'https://itch.io/x': frame(ITCH, 'sandbox="allow-scripts allow-popups"'), [ITCH]: frame(GAME, 'referrerpolicy="no-referrer"') }, plays: true, sandboxed: true },
  { rule: 'OS-4', name: 'the file is lost', open: OTHER, at: { [OTHER]: frame(GAME) }, plays: true, lose: '/src/app/other-site.js' },
]);

/** One case in a context of its own: 'plays', 'says: <words>', or 'nothing'. */
async function play(browser, c, edits) {
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 800 }, locale: c.locale || 'en-US', ignoreHTTPSErrors: true, serviceWorkers: 'block' });
  await ctx.route(() => true, (route) => {
    const u = new URL(route.request().url()), held = c.at && c.at[u.origin + u.pathname];
    if (held) return route.fulfill({ contentType: 'text/html', body: held });
    const file = join(ROOT, u.pathname);
    if (!GAMES.includes(u.hostname) || u.pathname === c.lose || !existsSync(file) || !statSync(file).isFile()) return route.abort();
    const rel = u.pathname.slice(1);
    return route.fulfill({ contentType: TYPES[extname(file)] || 'application/octet-stream', body: edits[rel] !== undefined ? edits[rel] : readFileSync(file) });
  });
  const page = await ctx.newPage();
  await page.goto(c.open, { waitUntil: 'commit' });
  const list = await page.evaluate(() => 'ancestorOrigins' in window.location);
  let got = 'nothing';
  const end = Date.now() + 25000;
  while (got === 'nothing' && Date.now() < end) {
    await page.waitForTimeout(150);
    for (const f of page.frames()) {
      if (!f.url().includes('/play.html')) continue;
      const read = () => f.evaluate(() => { const o = document.querySelector('[data-other-site]'); return o ? 'says: ' + o.innerText + ' ' + o.querySelector('a').href : document.querySelector('input[type="password"]') ? 'plays' : ''; }).catch(() => '');
      let s = await read();
      if (s.startsWith('says')) { await page.waitForTimeout(1500); s = await read(); }   // the words stay up: a game started behind them draws over them
      if (s) got = s;
    }
  }
  await ctx.close();
  return { got, list };
}

async function check(browser, edits = {}, only = null) {
  const fails = [], ran = [];
  const rows = CASES.filter((c) => !only || c.rule === only);
  const one = async (c) => {
    const { got, list } = await play(browser, c, edits);
    if ((c.needsList && !list) || (c.needsNoList && list)) return;
    ran.push(c.name);
    const ok = c.plays ? got === 'plays' : got.startsWith('says: ' + c.says) && got.endsWith(GAME);
    if (!ok) fails.push(c.rule + ' ' + c.name + ': ' + got.replace(/\s+/g, ' ') + '; want ' + (c.plays ? 'the sign-in screen' : c.says));
  };
  const queue = rows.slice();
  await Promise.all([0, 1, 2].map(async () => { while (queue.length) await one(queue.shift()); }));
  return { fails, ran };
}

const MUTANTS = [
  ['OS-1 itch.io is another site', 'src/app/other-site.js', "'itch.io', 'itch.zone', ", ''],
  ['OS-1 a local copy is asked too', 'src/app/other-site.js', "  if (!hosts.includes(win.location.hostname)) return '';\n", ''],
  ['OS-2 every frame plays', 'src/app/boot.js', '.then((drawn) => { if (!drawn) start(); })', '.then(() => start())'],
  ['OS-2 only the nearest page is asked', 'src/app/other-site.js', 'Array.from(list)', 'Array.from(list).slice(0, 1)'],
  ['OS-2 a name that ends like itch.io plays', 'src/app/other-site.js', "h.endsWith('.' + s)", 'h.endsWith(s)'],
  ['OS-3 "null" is another site', 'src/app/other-site.js', 'catch (e) { continue; }', "catch (e) { return 'null'; }"],
  ['OS-4 a lost file starts nothing', 'src/app/boot.js', '.catch(() => false).then((drawn)', '.then((drawn)'],
];

async function main() {
  const browser = await chromium.launch(launchOptions());
  try {
    if (!process.argv.includes('--mutate')) {
      const { fails, ran } = await check(browser);
      for (const f of fails) console.log('  ✗ ' + f);
      console.log(fails.length ? 'other-site: ' + fails.length + ' RED' : 'other-site: ' + ran.length + ' of ' + CASES.length + ' frames checked; itch.io and its own site play, another site says where to');
      return fails.length ? 1 : 0;
    }
    let escaped = 0;
    for (const [title, file, from, to] of MUTANTS) {
      const src = readFileSync(join(ROOT, file), 'utf8');
      if (src.split(from).length !== 2) { console.log('  ✗ ' + title + ' — HARNESS: anchor not found once'); escaped++; continue; }
      const { fails } = await check(browser, { [file]: src.replace(from, () => to) }, title.slice(0, 4));
      const bit = fails.some((f) => f.startsWith(title.slice(0, 4)));
      console.log((bit ? '  ✓ ' : '  ✗ ESCAPED ') + title + (bit ? ' — ' + fails[0] : ''));
      if (!bit) escaped++;
    }
    console.log('other-site --mutate: ' + (MUTANTS.length - escaped) + '/' + MUTANTS.length + ' caught');
    return escaped ? 1 : 0;
  } finally { await browser.close(); }
}

main().then((code) => process.exit(code), (e) => { console.error('other-site HARNESS: ' + (e && e.stack || e)); process.exit(2); });
