// gen-2026-12-24-redraws/run.mjs: rolls every job in jobs.json that has no frames yet (safe to run again). Runs where PIXELLAB_API_KEY is set; the key is never
// printed or written. HARD STOP: the first run's balance is kept in budget.json and nothing posts once CAP dollars are spent since then. It never buys anything.
import { readFileSync, writeFileSync, appendFileSync, existsSync, mkdirSync } from 'node:fs';
const HERE = (p) => new URL(p, import.meta.url), CAP = 5, MARGIN = 0.35, CONC = 8, API = 'https://api.pixellab.ai/v2', KEY = process.env.PIXELLAB_API_KEY;
if (!KEY) { console.error('PIXELLAB_API_KEY is not set'); process.exit(2); }
const H = { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' }, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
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
const balance = async () => { const b = await call('GET', '/balance'); return { gens: b.subscription?.generations ?? 0, usd: b.credits?.usd ?? 0 }; };
const start = await balance();
if (!existsSync(HERE('budget.json'))) writeFileSync(HERE('budget.json'), JSON.stringify({ cap: CAP, start }) + '\n');
const base = JSON.parse(readFileSync(HERE('budget.json'))).start, spent = (b) => base.usd - b.usd;
const jobs = JSON.parse(readFileSync(HERE('jobs.json'))), only = process.argv[2];
const posted = existsSync(HERE('jobs.log')) ? Object.fromEntries(readFileSync(HERE('jobs.log'), 'utf8').trim().split('\n').map((l) => l.split(' '))) : {};
const todo = jobs.filter((j) => !existsSync(HERE(`raw/${j.key}/0.png`)) && (!only || j.key.startsWith(only)));
console.log(`balance $${start.usd.toFixed(2)} and ${start.gens} generations, $${spent(start).toFixed(2)} spent of $${CAP}, ${todo.length} of ${jobs.length} to roll`);
let stop = '', ok = 0; const bad = [];
async function one(j) {
  let id = posted[j.key];                       // a paid job whose frames were never fetched is fetched, not paid for twice
  if (!id) {
    const b = await balance();
    if (spent(b) >= CAP - MARGIN) { stop = `cap: $${spent(b).toFixed(2)} spent`; return; }
    if (stop) return;
    const r = await call('POST', '/animate-with-text-v3', { first_frame: { type: 'base64', base64: readFileSync(HERE(j.still)).toString('base64'), format: 'png' }, action: j.action, frame_count: 8, no_background: true, seed: j.seed });
    id = r.background_job_id; appendFileSync(HERE('jobs.log'), `${j.key} ${id}\n`);
  }
  for (const t0 = Date.now(); ;) {
    const s = await call('GET', '/background-jobs/' + id);
    if (s.status === 'completed') {
      const ims = s.last_response?.images || []; if (!ims.length) throw new Error('no images');
      mkdirSync(HERE(`raw/${j.key}/`), { recursive: true });
      for (let i = ims.length - 1; i >= 0; i--) writeFileSync(HERE(`raw/${j.key}/${i}.png`), Buffer.from(ims[i].base64, 'base64'));
      appendFileSync(HERE('usage.log'), `${j.key} ${JSON.stringify(s.usage || null)}\n`); ok++; return;
    }
    if (s.status === 'failed') throw new Error('job failed ' + JSON.stringify(s).slice(0, 200));
    if (Date.now() - t0 > 600000) throw new Error('timed out');
    await sleep(4000);
  }
}
const q = [...todo];
await Promise.all(Array.from({ length: CONC }, async () => { while (q.length && !stop) { const j = q.shift(); try { await one(j); } catch (e) { bad.push(`${j.key}: ${e.message}`); if (/ (401|402|403) /.test(e.message)) stop = e.message; } } }));
const end = await balance();
console.log(`${ok} rolled, ${bad.length} failed, $${spent(end).toFixed(3)} spent of $${CAP}, $${end.usd.toFixed(2)} left ${stop ? '| STOPPED ' + stop : ''}`); for (const b of bad) console.log('  ' + b.slice(0, 250));
