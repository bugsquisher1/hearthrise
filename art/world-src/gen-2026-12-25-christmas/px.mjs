// gen-2026-12-25-christmas/px.mjs <plan.json> : rolls every job of a plan that has no picture yet (safe to run again). Runs where PIXELLAB_API_KEY is set; the key is
// never printed or written. HARD STOP: usage.jsonl holds what every paid job cost, and nothing posts once CAP dollars are spent (Tyler's yes, 2026-12-25: up to $10 of
// the credits already on the account, these three outfits only). It never buys anything.
//   a plan: { "<key>": { "path": "/create-image-pro-flash" | "/edit-image-pro-flash" | "/create-object-pro-flash" | "/animate-with-text-v3", "body": {...} } }
//   { "$file": "<path beside this file, or from the repo root as /art/...>" } anywhere in a body becomes that PNG. Pictures land in raw/<key>/<n>.png (an object: <facing>.png).
import { readFileSync, writeFileSync, appendFileSync, existsSync, mkdirSync } from 'node:fs';

const HERE = (p) => new URL(p, import.meta.url);
const CAP = 9.6, CONC = 8, API = 'https://api.pixellab.ai/v2', KEY = process.env.PIXELLAB_API_KEY;
if (!KEY) { console.error('PIXELLAB_API_KEY is not set'); process.exit(2); }
const H = { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function call(method, path, body) {
  for (let i = 0; ; i++) {
    const r = await fetch(API + path, { method, headers: H, body: body && JSON.stringify(body) }), t = await r.text();
    if (r.ok) return JSON.parse(t);
    // a POST that failed on the server's side may still be billed, so only "too many" is sent again
    if (r.status === 429 && i < 40) { await sleep(8000); continue; }
    if (method === 'GET' && r.status >= 500 && i < 5) { await sleep(4000); continue; }
    throw new Error(`${method} ${path} ${r.status} ${t.slice(0, 300)}`);
  }
}
const lines = (f) => (existsSync(HERE(f)) ? readFileSync(HERE(f), 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)) : []);
// a job on subscription generations costs no credits; one with no usage told is counted dear
const cost = (u) => (u?.type === 'usd' ? u.usd : u?.type === 'generations' ? 0 : 0.04);
const spent = () => lines('usage.jsonl').reduce((n, r) => n + cost(r.usage), 0);
const balance = async () => { const b = await call('GET', '/balance'); return `$${(b.credits?.usd ?? 0).toFixed(3)} and ${b.subscription?.generations ?? 0} generations`; };

console.log('balance', await balance(), `| this work has spent $${spent().toFixed(3)} of $${CAP}`);
if (!process.argv[2]) process.exit(0);

const plan = JSON.parse(readFileSync(HERE(process.argv[2]), 'utf8'));
const isObject = (j) => j.path === '/create-object-pro-flash';
const png = (f) => ({ type: 'base64', base64: readFileSync(f.startsWith('/') ? HERE('../../..' + f) : HERE(f)).toString('base64'), format: 'png' });
function fill(v) {
  if (!v || typeof v !== 'object') return v;
  if (v.$file) return png(v.$file);
  if (Array.isArray(v)) return v.map(fill);
  return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, fill(x)]));
}
const posted = Object.fromEntries(lines('jobs.jsonl').map((r) => [r.key, r]));
const done = (k, j) => existsSync(HERE(`raw/${k}/${isObject(j) ? 'south' : 0}.png`));
const q = Object.entries(plan).filter(([k, j]) => !done(k, j)), bad = [];
let stop = '', ok = 0, flying = 0;
console.log(q.length, 'of', Object.keys(plan).length, 'to roll');

async function one([key, j]) {
  let p = posted[key]; // a paid job whose pictures were never fetched is fetched, not paid for twice
  if (!p) {
    if (spent() + (flying + 1) * 0.05 > CAP) { stop = `cap: $${spent().toFixed(2)} spent`; return; }
    const r = await call('POST', j.path, fill(j.body));
    p = { key, job: r.background_job_id, object: r.object_id || r.id || undefined };
    appendFileSync(HERE('jobs.jsonl'), JSON.stringify(p) + '\n');
  }
  let s;
  for (const t0 = Date.now(); ; await sleep(4000)) {
    s = await call('GET', '/background-jobs/' + p.job);
    if (s.status === 'completed') break;
    if (s.status === 'failed') throw new Error('job failed ' + JSON.stringify(s).slice(0, 200));
    if (Date.now() - t0 > 600000) throw new Error('timed out');
  }
  if (!lines('usage.jsonl').some((r) => r.key === key)) appendFileSync(HERE('usage.jsonl'), JSON.stringify({ key, usage: s.usage || null }) + '\n');
  const out = {};
  if (isObject(j)) {
    let o;
    for (let i = 0; i < 60; i++) {
      o = await call('GET', '/objects/' + p.object);
      if (Object.values(o.rotation_urls || {}).filter((u) => typeof u === 'string').length === 8) break;
      await sleep(4000);
    }
    for (const [d, u] of Object.entries(o.rotation_urls)) out[d] = Buffer.from(await (await fetch(u)).arrayBuffer());
  } else {
    const ims = s.last_response?.images || (s.last_response?.image ? [s.last_response.image] : []);
    ims.forEach((im, i) => { out[i] = Buffer.from(im.base64, 'base64'); });
  }
  if (!Object.keys(out).length) throw new Error('no pictures ' + JSON.stringify(s.last_response).slice(0, 200));
  mkdirSync(HERE(`raw/${key}/`), { recursive: true });
  for (const [n, b] of Object.entries(out).reverse()) writeFileSync(HERE(`raw/${key}/${n}.png`), b);
  ok++;
}
async function worker() {
  while (q.length && !stop) {
    const e = q.shift();
    flying++;
    try { await one(e); } catch (x) { bad.push(`${e[0]}: ${x.message}`); if (/ (401|402|403) /.test(x.message)) stop = x.message; }
    flying--;
  }
}
await Promise.all(Array.from({ length: CONC }, worker));
console.log(`${ok} rolled, ${bad.length} failed, $${spent().toFixed(3)} spent of $${CAP} | balance`, await balance(), stop ? '| STOPPED ' + stop : '');
for (const b of bad) console.log('  ' + b.slice(0, 300));
