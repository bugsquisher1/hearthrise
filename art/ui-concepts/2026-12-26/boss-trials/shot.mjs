// node shot.mjs <out.png> [scale]: draws the Boss Trials picture from the repo's own prototype pages.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, '../../../..'), concept = '/art/ui-concepts/';
const type = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.woff2': 'font/woff2' };
const s = http.createServer((q, r) => fs.readFile(path.join(root, decodeURIComponent(q.url.split(/[?#]/)[0])), (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': type[path.extname(q.url.split(/[?#]/)[0])] || 'application/octet-stream' }); r.end(b); })).listen(0);
const base = 'http://127.0.0.1:' + s.address().port, b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: Number(process.argv[3] || 1) });
p.on('pageerror', (e) => console.log('ERR', e.message));
await p.goto(base + concept + '2026-12-21/social/index.html#rev=0&win=leaders'); await p.waitForSelector('body[data-ready]');
await p.addScriptTag({ url: base + concept + '2026-12-23/boss-fights/room.js' }); await p.addScriptTag({ url: base + concept + '2026-12-26/boss-trials/trials.js' });
await p.waitForSelector('body[data-trials]'); await p.waitForTimeout(900); await p.screenshot({ path: process.argv[2] }); await b.close(); s.close();
