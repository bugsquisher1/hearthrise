// art/world-src/gen-2026-12-24-fx/plx.mjs - PixelLab REST helper for the new weapons' spell effects (owner's yes 2026-12-24: up to $5 of the bought credits; $16.87 at the start).
// The key is read from PIXELLAB_API_KEY in this process only: never printed, never in argv, never in a file. Every call is written to ledger.json with
// the balance around it; nothing posts once the bought credits would fall under FLOOR.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const API = 'https://api.pixellab.ai/v2', KEY = process.env.PIXELLAB_API_KEY, FLOOR = 11.95;
if (!KEY) throw new Error('PIXELLAB_API_KEY is not set');
const H = { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' };
const LEDGER = new URL('ledger.json', import.meta.url);
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function get(path) {
  for (let i = 0; ; i++) {
    const r = await fetch(API + path, { headers: H }), t = await r.text();
    if (r.ok) return JSON.parse(t);
    if (i > 3 || (r.status < 500 && r.status !== 429)) throw new Error(`GET ${path} ${r.status} ${t.slice(0, 300)}`);
    await sleep(4000);
  }
}
export async function balance() {
  const b = await get('/balance');
  return { gens: b.subscription?.generations ?? 0, usd: b.credits?.usd ?? 0 };
}
export function log(row) {
  const l = existsSync(LEDGER) ? JSON.parse(readFileSync(LEDGER, 'utf8')) : [];
  l.push(row);
  writeFileSync(LEDGER, JSON.stringify(l, null, 1) + '\n');
}
export async function post(path, body) {
  for (let i = 0; ; i++) {
    const r = await fetch(API + path, { method: 'POST', headers: H, body: JSON.stringify(body) }), t = await r.text();
    if (r.ok) return JSON.parse(t);
    if (r.status === 429 && i < 20) { await sleep(8000); continue; }
    throw new Error(`POST ${path} ${r.status} ${t.slice(0, 600)}`);
  }
}
export async function guard() {
  const b = await balance();
  if (b.gens <= 0 && b.usd < FLOOR) throw new Error(`STOP: $${b.usd} left, the floor is $${FLOOR}`);
  return b;
}
export async function job(id, max = 600000) {
  const t0 = Date.now();
  for (;;) {
    const j = await get('/background-jobs/' + id);
    if (j.status === 'completed') return j;
    if (j.status === 'failed') throw new Error('job ' + id + ' failed ' + JSON.stringify(j).slice(0, 400));
    if (Date.now() - t0 > max) throw new Error('job ' + id + ' timed out');
    await sleep(4000);
  }
}
export const b64 = (f) => ({ type: 'base64', base64: readFileSync(f).toString('base64'), format: 'png' });
export function save(f, buf) { if (f instanceof URL) f = fileURLToPath(f); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, buf); }
