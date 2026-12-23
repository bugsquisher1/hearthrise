#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/pictures-back.mjs — A PICTURE ASKED FOR WHILE THE LINE WAS DOWN COMES BACK WITH IT (src/app/pictures-back.js), in a real browser.
//
//   node tests/pictures-back.mjs                          the rules
//   node tests/pictures-back.mjs --mutate [--only <words>]   every planted defect must turn a rule RED
//
//   PB-1  an <img> that failed offline shows no broken mark, and its picture stands once the line is back
//   PB-2  a stylesheet's pictures (a background, a frame, an inline style's) that failed offline are asked for again once the line is back, one
//         sheet standing where one stood, and the sheet that names none of them left alone
//   PB-3  a failure the connection never noticed is asked again after AGAIN_MS, and a file that is not there TRIES times, never for good
//   PB-4  the game mounts it on its own connection
// Exit: 0 green · 1 a rule failed · 2 harness error.
// ci-step: in-page-22 | Pictures after a dropped connection - a picture or frame asked for offline comes back with the line, no broken mark, no endless asking
// ci-run: node tests/pictures-back.mjs
// ci-run: node tools/mutant-gate.mjs node tests/pictures-back.mjs --mutate
// mutant-anchors: src/app/pictures-back.js src/app/boot.js
// mutant-writes-tree: no — every mutant is planted into a temp copy of src (tests/_pure-guard.mjs planted)
// ════════════════════════════════════════════════════════════════════════
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { launchOptions } from './_chrome.mjs';
import { ROOT, runPureGuard } from './_pure-guard.mjs';

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const CSS = { '/a.css': '.on .bg { background: url(/bg.png); } @media all { .on .bd { border: 4px solid; border-image: url(/bd.png) 1; } }', '/b.css': '.on { color: red; }' };
const PAGE = '<!doctype html><link rel="stylesheet" href="/a.css"><link rel="stylesheet" href="/b.css"><style>img[data-lost] { visibility: hidden; }</style><main></main>';
const WINDOW = '<i class="bg">a</i><i class="bd">b</i><i class="in" style="background-image:url(/in.png)">c</i><img src="/i.png" alt="">';

async function pure(base) {
  const fails = [], asked = [];
  const boot = readFileSync(join(base, 'src/app/boot.js'), 'utf8');
  if (!/G\.mountPicturesBack\(doc, connection\)/.test(boot)) fails.push('PB-4 the game never mounts it (src/app/boot.js)');
  const srv = createServer((q, r) => {
    const path = new URL(q.url, 'http://x').pathname;
    asked.push(path);
    const send = (type, body, code = 200) => { r.writeHead(code, { 'content-type': type, 'cache-control': 'no-store' }); r.end(body); };
    if (path === '/') return send('text/html', PAGE);
    if (CSS[path]) return send('text/css', CSS[path]);
    if (path === '/gone.png') return send('text/plain', 'no', 404);
    if (path.endsWith('.png')) return send('image/png', PNG);
    try { return send('text/javascript', readFileSync(join(base, path), 'utf8')); } catch { return send('text/plain', 'no', 404); }
  });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const home = 'http://127.0.0.1:' + srv.address().port + '/', times = (p) => asked.filter((x) => x === p).length;
  const browser = await (await import('playwright')).chromium.launch(launchOptions({ headless: true }));
  try {
    const ctx = await browser.newContext(), page = await ctx.newPage(), wait = (ms) => page.waitForTimeout(ms);
    await page.goto(home);
    const own = await page.evaluate(async () => {
      const C = await import('/src/net/connection.js'), P = await import('/src/app/pictures-back.js');
      C.mountConnectionLine(document); window.back = P.mountPicturesBack(document, C.connection);
      return { AGAIN_MS: P.AGAIN_MS, TRIES: P.TRIES };
    });
    const look = () => page.evaluate(() => { const i = document.querySelector('main img'); return { wide: i.naturalWidth, lost: i.hasAttribute('data-lost'), seen: getComputedStyle(i).visibility, sheets: [...document.querySelectorAll('link')].map((l) => l.getAttribute('href')).join() }; });
    await ctx.setOffline(true);
    await page.evaluate((h) => { document.body.className = 'on'; document.querySelector('main').innerHTML = h; }, WINDOW);
    await wait(400);
    const off = await look();
    if (off.wide || ['/bg.png', '/bd.png', '/in.png', '/i.png'].some(times)) { fails.push('PB-1 HARNESS: the pictures came while offline ' + JSON.stringify(off)); return fails; }
    if (!off.lost || off.seen !== 'hidden') fails.push('PB-1 a picture that failed shows the browser\'s broken mark: ' + JSON.stringify(off));
    const b = times('/b.css');
    await ctx.setOffline(false);
    await wait(900);
    const on = await look();
    if (!on.wide || on.lost || on.seen !== 'visible') fails.push('PB-1 the line is back and the picture is not: ' + JSON.stringify(on));
    for (const p of ['/bg.png', '/bd.png', '/in.png']) if (times(p) !== 1) fails.push('PB-2 the line is back and ' + p + ' was asked for ' + times(p) + ' times (once wanted)');
    if (on.sheets !== '/a.css,/b.css' || times('/b.css') !== b) fails.push('PB-2 the page\'s sheets now read ' + on.sheets + ', the one that names no lost picture asked again ' + (times('/b.css') - b) + ' times');
    /* one failure under a line that looks up: a request cut off, and a file that is not there */
    let cut = true;
    await page.route(/late\.png/, (r) => (cut ? r.abort('connectionreset') : r.continue()));
    await page.evaluate(() => { document.querySelector('main').innerHTML = '<img src="/late.png" alt=""><img src="/gone.png" alt="">'; });
    await wait(300);
    cut = false;
    await wait(own.AGAIN_MS + 500);
    if (!(await look()).wide) fails.push('PB-3 a picture cut off once under a good line never came back');
    await wait(own.AGAIN_MS * 2);
    if (times('/gone.png') !== 1 + own.TRIES) fails.push('PB-3 a file that is not there was asked for ' + times('/gone.png') + ' times (' + (1 + own.TRIES) + ' wanted)');
  } finally { await browser.close(); srv.close(); }
  return fails;
}

const F = 'src/app/pictures-back.js';
const MUTANTS = [
  ['PB-1 the picture is not asked for again', F, "if (src && img.isConnected) img.setAttribute('src', src);", ''],
  ['PB-1 the broken mark shows', F, "img.setAttribute('data-lost', '');", ''],
  ['PB-1 a picture that came stays hidden', F, "e.target.removeAttribute('data-lost');", ''],
  ['PB-2 the sheets are left as they are', F, 'if (files.length) swapSheets(files);', ''],
  ['PB-2 the old sheet stays beside its copy', F, "next.addEventListener('load', () => link.remove(), { once: true });", ''],
  ['PB-2 every sheet is asked for again', F, '|| !Array.from(rules).some((r) => files.some((f) => r.cssText.includes(f)))', ''],
  ['PB-2 an inline style is written over itself', F, "el.removeAttribute('style');", ''],
  ['PB-3 a failure under a good line is let go', F, 'timer = win.setTimeout(() => { timer = 0; if (!down) again(); }, AGAIN_MS);', ';'],
  ['PB-3 a file that is not there is asked for without end', F, '&& n <= TRIES', ''],
  ['PB-4 the game leaves it out', 'src/app/boot.js', 'G.mountPicturesBack(doc, connection), ', ''],
];

process.exit(await runPureGuard({ guard: 'tests/pictures-back.mjs', green: 'a picture asked for while the line was down comes back with it', pure, mutants: MUTANTS, mutate: process.argv.includes('--mutate') }));
