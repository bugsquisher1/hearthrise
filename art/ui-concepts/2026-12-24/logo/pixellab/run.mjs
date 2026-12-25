// node run.mjs: orders every job in jobs.json that has no picture yet; safe to run again. Needs PIXELLAB_API_KEY; the key is never printed or written.
// HARD STOP: the first run's balance is kept in budget.json and nothing is ordered once CAP - MARGIN dollars are gone since then. It never buys anything.
import { readFileSync, writeFileSync, appendFileSync, existsSync, mkdirSync } from 'node:fs';
const HERE = (p) => new URL(p, import.meta.url), CAP = 2, MARGIN = 0.25, API = 'https://api.pixellab.ai/v2', KEY = process.env.PIXELLAB_API_KEY;
if (!KEY) { console.error('PIXELLAB_API_KEY is not set'); process.exit(2); }
const H = { Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' }, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function call(method, path, body) {
  for (let i = 0; ; i++) {
    const r = await fetch(API + path, { method, headers: H, body: body && JSON.stringify(body) }), t = await r.text();
    if (r.ok) return JSON.parse(t);
    if (r.status === 429 && i < 30) { await sleep(6000); continue; }              // only "too many" is sent again: a failed order may still be billed
    if (method === 'GET' && r.status >= 500 && i < 5) { await sleep(4000); continue; }
    throw new Error(`${method} ${path} ${r.status} ${t.slice(0, 600)}`);
  }
}
const balance = async () => { const b = await call('GET', '/balance'); return { gens: b.subscription?.generations ?? 0, usd: b.credits?.usd ?? 0 }; };
const fill = (v) => Array.isArray(v) ? v.map(fill) : v && typeof v === 'object' ? (v.$file ? { type: 'base64', base64: readFileSync(HERE(v.$file)).toString('base64'), format: 'png' } : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, fill(x)]))) : v;
const start = await balance();
if (!existsSync(HERE('budget.json'))) writeFileSync(HERE('budget.json'), JSON.stringify({ cap: CAP, start }) + '\n');
const spent = (b) => JSON.parse(readFileSync(HERE('budget.json'))).start.usd - b.usd;
if (!existsSync(HERE('api.json'))) try {                                         // the picture calls and their fields, for the next round
  const doc = await (await fetch(API + '/openapi.json')).json();
  const paths = Object.fromEntries(Object.entries(doc.paths).filter(([p]) => /image|inpaint/.test(p)));
  const names = JSON.stringify(paths).match(/schemas\/(\w+)/g)?.map((s) => s.slice(8)) || [];
  writeFileSync(HERE('api.json'), JSON.stringify({ paths, schemas: Object.fromEntries([...new Set(names)].map((n) => [n, doc.components.schemas[n]])) }, null, 1));
} catch (e) { console.log('api.json: ' + e.message); }
mkdirSync(HERE('raw/'), { recursive: true });
const posted = existsSync(HERE('jobs.log')) ? Object.fromEntries(readFileSync(HERE('jobs.log'), 'utf8').trim().split('\n').map((l) => l.split(' '))) : {};
const q = JSON.parse(readFileSync(HERE('jobs.json'))).filter((j) => !existsSync(HERE(`raw/${j.key}.png`)));
console.log(`balance $${start.usd.toFixed(3)}, ${start.gens} generations, $${spent(start).toFixed(3)} spent of $${CAP}, ${q.length} to draw`);
let stop = '';
const save = (j, out, usage, id) => {
  const ims = out.images || (out.image ? [out.image] : []); if (!ims.length) throw new Error('no picture: ' + JSON.stringify(out).slice(0, 300));
  ims.forEach((im, i) => { const b = im.base64 || im.image?.base64; writeFileSync(HERE(`raw/${j.key}${i ? '-' + i : ''}.png`), Buffer.from(b.replace(/^data:.*?,/, ''), 'base64')); });
  appendFileSync(HERE('usage.log'), JSON.stringify({ key: j.key, id: id || null, usage: usage || out.usage || null }) + '\n');
};
async function one(j) {
  let id = posted[j.key];
  if (!id) {
    const b = await balance(); if (spent(b) >= CAP - MARGIN) { stop = `cap: $${spent(b).toFixed(2)} spent`; return; }
    const r = await call('POST', j.path, fill(j.body));
    id = r.background_job_id || r.job_id; if (!id) return save(j, r, r.usage);
    appendFileSync(HERE('jobs.log'), `${j.key} ${id}\n`);
  }
  for (const t0 = Date.now(); Date.now() - t0 < 600000; await sleep(4000)) {
    const s = await call('GET', '/background-jobs/' + id);
    if (s.status === 'completed') return save(j, s.last_response || s, s.usage, id);
    if (s.status === 'failed') throw new Error('failed ' + JSON.stringify(s).slice(0, 300));
  }
  throw new Error('timed out');
}
await Promise.all([0, 1, 2].map(async () => { while (q.length && !stop) { const j = q.shift(); try { await one(j); console.log('  ok ' + j.key); } catch (e) { console.log('  ✗ ' + j.key + ': ' + e.message); if (/ (401|402|403) /.test(e.message)) stop = e.message; } } }));
const end = await balance(); console.log(`$${spent(end).toFixed(3)} spent of $${CAP}, $${end.usd.toFixed(3)} left ${stop && '| STOPPED ' + stop}`);
