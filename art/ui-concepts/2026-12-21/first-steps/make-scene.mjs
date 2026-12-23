// Draws the prototype's scene with the game's own town renderer (tools/world-art/signin-backdrop.html), wider than the live sign-in picture.
// node make-scene.mjs yard   writes art/yard.png, the Training Yard by day (1100 x 700)
// node make-scene.mjs   writes art/square.png (1600 x 900 art px, the Hearth in the middle) and art/smoke.png (its chimney smoke, frame by frame)
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, dirname, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE = dirname(fileURLToPath(import.meta.url)), ROOT = normalize(join(HERE, '../../../..'));
const YARD = process.argv[2] === 'yard', [W, H, AT] = YARD ? [1100, 700, '94,66'] : [1600, 900, '141,41'], FR = 16, STEP = 160;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png' };
const page0 = (await readFile(join(ROOT, 'tools/world-art/signin-backdrop.html'), 'utf8'))
  .replace("k === 'innerWidth' ? W", "k === 'innerWidth' ? 2048") // the renderer's zoom step grows past this width; 1 art px = 1 canvas px here
  .replace('const snap =', `const frames=[];const cv=stage.querySelector('canvas');const box=[760,${H / 2 - 230},80,140];
   for(let f=0;f<${FR};f++){state.t=t+f*${STEP};backend.sync(state);await new Promise(r=>setTimeout(r,30));backend.sync(state);const c=document.createElement('canvas');c.width=box[2];c.height=box[3];c.getContext('2d').drawImage(cv,-box[0],-box[1]);frames.push(c)}
   const strip=document.createElement('canvas');strip.width=box[2]*${FR};strip.height=box[3];frames.forEach((c,i)=>strip.getContext('2d').drawImage(c,i*box[2],0));window.smoke=strip.toDataURL();state.t=t;backend.sync(state);
   const snap =`);
const srv = createServer(async (q, r) => { const u = new URL(q.url, 'http://x').pathname; if (u.endsWith('/signin-backdrop.html')) return r.writeHead(200, { 'content-type': 'text/html' }).end(page0);
  try { r.writeHead(200, { 'content-type': MIME[extname(u)] || 'application/octet-stream' }).end(await readFile(join(ROOT, normalize(u)))); } catch { r.writeHead(404).end(); } });
await new Promise((k) => srv.listen(0, '127.0.0.1', k));
const { chromium } = createRequire('/')('playwright');
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 900 } });
await p.goto(`http://127.0.0.1:${srv.address().port}/tools/world-art/signin-backdrop.html?w=${W}&h=${H}&at=${AT}`);
await p.waitForFunction(() => document.title === 'done', null, { timeout: 180000 });
const out = await p.evaluate(() => ({ ...window.backdrop, smoke: window.smoke }));
await b.close(); srv.close();
if (out.error) throw new Error(out.error);
console.log(out.w, out.h, out.z, 'stubbed', out.stubbed);
for (const [n, u] of YARD ? [['yard', out.url]] : [['square', out.url], ['smoke', out.smoke]]) writeFileSync(join(HERE, 'art', n + '.png'), Buffer.from(u.split(',')[1], 'base64'));
