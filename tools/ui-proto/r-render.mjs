// node tools/ui-proto/r-render.mjs <abs.html> <query> <w> <h> <outname>   (refinement pass: renders one ?state= of an R- prototype)
import { chromium } from '/home/user/hearthrise/node_modules/playwright/index.mjs';
const [path, q, w, h, name] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell', args: ['--allow-file-access-from-files'] });
const pg = await b.newPage({ viewport: { width: +w, height: +h } });
pg.on('console', (m) => { if (m.type() === 'error') console.log('console:', m.text()); });
pg.on('requestfailed', (r) => console.log('failed:', r.url()));
pg.on('pageerror', (e) => console.log('pageerror:', e.message));
await pg.goto('file://' + path + (q ? '?' + q : ''));
await pg.evaluate(() => document.fonts.ready); await pg.waitForTimeout(400);
const over = await pg.evaluate(() => { const o = []; for (const el of document.querySelectorAll('[data-fit]')) { if (el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1) o.push(el.getAttribute('data-fit') + ' ' + el.scrollWidth + 'x' + el.scrollHeight + ' in ' + el.clientWidth + 'x' + el.clientHeight); } return o; });
if (over.length) console.log('OVERFLOW', over.join(' | '));
const out = path.replace(/[^/]+\.html$/, 'shots/' + name + '.png'); await pg.screenshot({ path: out }); console.log(out); await b.close();
