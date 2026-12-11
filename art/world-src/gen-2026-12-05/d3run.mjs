// d3run.mjs <spec.json> <outdir> : a crash-safe runner. Each job's note is written right after its submit (job ids, balance before
// and after) and again after its frames are saved; a rerun skips finished jobs and resumes polling submitted ones. At most `conc`
// calls in flight (default 6; a call with k directions counts k jobs against the account's 20).
// Spec: { conc, jobs: { key: { path, body, max, out } } } ; out = subfolder for frames.
import { call, poll, get, balance, bytes, save, join } from './plx.mjs';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
const [sfile, OUT] = process.argv.slice(2); mkdirSync(OUT, { recursive: true });
const spec = JSON.parse(readFileSync(sfile, 'utf8')), NF = join(OUT, 'note.json');
const note = existsSync(NF) ? JSON.parse(readFileSync(NF, 'utf8')) : { calls: {} };
const flush = () => writeFileSync(NF, JSON.stringify(note, null, 1));
const b64 = (f) => ({ type: 'base64', base64: readFileSync(f).toString('base64'), format: 'png' });
const hydrate = (v) => (v && typeof v === 'object' ? (v.$file ? b64(v.$file) : Array.isArray(v) ? v.map(hydrate) : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, hydrate(x)]))) : v);
async function run(key, j) {
  let c = note.calls[key];
  if (c?.done) return;
  if (!c?.jobs) {
    const r = await call(j.path, hydrate(j.body), j.max || 10);
    if (!r.ok) { note.calls[key] = { error: r.error.slice(0, 300), status_code: r.status, balance_before: r.before.gens }; flush(); return; }
    const jobs = r.res.submissions ? r.res.submissions.map((s) => [s.direction, s.background_job_id]) : [['one', r.res.background_job_id]];
    c = note.calls[key] = { path: j.path, jobs, object: r.res.object_id, tileset: r.res.tileset_id, group: r.res.animation_group_id, balance_before: r.before.gens, balance_after_submit: (await balance()).gens, usage: 0 };
    if (jobs.some(([, id]) => !id)) c.refused_dirs = jobs.filter(([, id]) => !id).map(([d]) => d);
    flush();
  }
  for (const [dir, id] of c.jobs) {
    if (!id) continue;
    const jr = await poll(`/background-jobs/${id}`, (x) => /completed|failed|error/i.test(x.status), { every: 6000, max: 1800000 });
    c.status = jr.status; c.usage += jr.usage?.generations || 0;
    const lr = jr.last_response || {}; let ims = lr.images || (lr.image ? [lr.image] : []);
    let i = 0; const sub = join(OUT, j.out || key, c.jobs.length > 1 ? dir : '');
    for (const im of ims) { if (typeof im === 'string') save(join(sub, `${i++}.png`), Buffer.from(im, 'base64')); else if (im?.base64) save(join(sub, `${i++}.png`), Buffer.from(im.base64, 'base64')); }
    if (!i && lr.storage_urls) for (const u of Object.entries(lr.storage_urls).sort((a, b) => +a[0].split('_').pop() - +b[0].split('_').pop()).map((e) => e[1]).flat()) if (typeof u === 'string') save(join(sub, `c${String(i++).padStart(2, '0')}.png`), await bytes(u));
    if (!i && typeof lr.storage_url === 'string') save(join(sub, `${i++}.png`), await bytes(lr.storage_url));
    c.frames = (c.frames || 0) + i; flush();
  }
  c.done = true; c.balance_after = (await balance()).gens; flush();
}
const q = Object.entries(spec.jobs); const conc = spec.conc || 6;
await Promise.all(Array.from({ length: conc }, async () => { while (q.length) { const [k, j] = q.shift(); try { await run(k, j); } catch (e) { (note.calls[k] ||= {}).crash = String(e.message).slice(0, 200); flush(); } } }));
note.balance_after_all = (await balance()).gens; flush();
const bad = Object.entries(note.calls).filter(([, v]) => v.error || v.crash).map(([k, v]) => k + ': ' + (v.error || v.crash));
console.log('done', Object.keys(note.calls).length, 'balance', note.balance_after_all, bad.length ? 'ERRORS ' + bad.join(' | ') : '');
