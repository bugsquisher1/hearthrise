// art/world-src/gen-2026-12-25-town/plx.mjs — the art sweep's PixelLab REST helper (v2), copied unchanged. The key is read from PIXELLAB_API_KEY_2 inside this
// process only: never printed, never in argv, never in a file. Subscription generations only: call() refuses to post when the
// subscription balance is 0 or paid credits are not $0.00, and refuses an answer that moved the credits.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { decodePNG, encodePNG, crop, createImage } from '../../../tools/world-art/png.mjs';

const API = 'https://api.pixellab.ai/v2';
const KEY = process.env.PIXELLAB_API_KEY_2;
if (!KEY) throw new Error('PIXELLAB_API_KEY_2 is not set');
const FLOOR = 60;   // Dec 25, 3:03 PM Central, the owner: "check how many generations we have left and start using them up". Never credits.
const H = () => ({ Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' });

export async function get(path) {
  const r = await fetch(path.startsWith('http') ? path : API + path, { headers: H() });
  const t = await r.text();
  if (!r.ok) throw new Error(`GET ${path} ${r.status}: ${t.slice(0, 400)}`);
  try { return JSON.parse(t); } catch { return t; }
}
export async function balance() {
  const b = await get('/balance');
  return { gens: b.subscription?.generations ?? null, usd: b.credits?.usd ?? null, plan: b.subscription?.plan, status: b.subscription?.status };
}
export async function bytes(url) {
  const r = await fetch(url, url.startsWith('https://api.pixellab.ai') ? { headers: H() } : {});
  if (!r.ok) throw new Error(`fetch ${url} ${r.status}`);
  return Buffer.from(await r.arrayBuffer());
}
/** POST with the guard: balance before; refuse at 0 gens or non-zero credits; balance after; refuse if credits moved. */
export async function call(path, body, maxGens) {
  const before = await balance();
  if (!(before.gens > 0)) throw new Error(`STOP: subscription balance ${before.gens}`);
  if (before.usd !== 0) throw new Error(`STOP: paid credits are ${before.usd}, not 0`);
  if (before.gens < FLOOR) throw new Error(`STOP: ${before.gens} drawings left, under the sample's floor of ${FLOOR}`);
  if (maxGens && before.gens < maxGens) throw new Error(`STOP: ${before.gens} gens left, the call may bill ${maxGens}`);
  // The plan runs 20 jobs at a time and answers 429 past that, free of charge: wait for a free slot (up to 30 minutes), never skip the picture.
  let r, t;
  for (const t0 = Date.now(); ; await new Promise((ok) => setTimeout(ok, 8000 + Math.random() * 6000))) {
    r = await fetch(API + path, { method: 'POST', headers: H(), body: JSON.stringify(body) });
    t = await r.text();
    if (r.status !== 429 || Date.now() - t0 > 1800000) break;
  }
  let j; try { j = JSON.parse(t); } catch { j = t; }
  if (!r.ok) { const after = await balance(); return { ok: false, status: r.status, error: t.slice(0, 800), before, after }; }
  return { ok: true, res: j, before };
}
export async function poll(path, done, { every = 5000, max = 900000 } = {}) {
  const t0 = Date.now();
  for (;;) {
    const j = await get(path);
    if (done(j)) return j;
    if (Date.now() - t0 > max) throw new Error(`poll ${path} timed out`);
    await new Promise((r) => setTimeout(r, every));
  }
}
export function b64png(file) { return readFileSync(file).toString('base64'); }
/** a shipped icon cropped to its opaque box (a style image must fit the canvas, PIXELLAB_WORKFLOW 5b) */
export function opaqueCrop(file) {
  const img = decodePNG(readFileSync(file));
  let x0 = img.width, y0 = img.height, x1 = -1, y1 = -1;
  for (let y = 0; y < img.height; y++) for (let x = 0; x < img.width; x++) if (img.data[(y * img.width + x) * 4 + 3] > 0) {
    if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y;
  }
  return crop(img, x0, y0, x1 - x0 + 1, y1 - y0 + 1);
}
export function palette() {
  const p = JSON.parse(readFileSync(new URL('../../world/palette.json', import.meta.url)));
  const out = []; (function w(x) { if (typeof x === 'string' && x.startsWith('#')) out.push(x); else if (x && typeof x === 'object') Object.values(x).forEach(w); })(p.ramps);
  return { id: p.id, colors: [...new Set(out)] };
}
export function save(file, buf) { mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, buf); }
export { decodePNG, encodePNG, createImage, join };
