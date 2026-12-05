// node anim.mjs <spec.json> <outdir> : POST /objects/{id}/animations (v3) per spec entry, balance before/after each submit,
// poll each per-direction job, save frames as <outdir>/<name>/<direction>/<i>.png; note.json records everything.
import { call, poll, get, balance, bytes, save, join } from './plx.mjs';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
const [sfile, out] = process.argv.slice(2);
const spec = JSON.parse(readFileSync(sfile, 'utf8'));
const notePath = join(out, 'note.json');
const note = existsSync(notePath) ? JSON.parse(readFileSync(notePath, 'utf8')) : { calls: {} };
const todo = [];
for (const [name, s] of Object.entries(spec.calls)) {
  if (note.calls[name]?.res) continue;
  const body = { mode: 'v3', animation_description: s.action, directions: s.directions, frame_count: s.frames ?? 8, keep_first_frame: s.keep_first_frame ?? true,
    display_name: name, ...(s.end_frame ? { end_frame: { type: 'base64', base64: readFileSync(s.end_frame).toString('base64'), format: 'png' } } : {}),
    ...(s.direction_prompts ? { direction_prompts: s.direction_prompts, animation_description: s.action } : {}) };
  const r = await call(`/objects/${s.object}/animations`, body, (s.directions?.length || 8) * 2);
  const after = await balance();
  if (!r.ok) { note.calls[name] = { error: r.error, status: r.status, before: r.before.gens, after: after.gens }; writeFileSync(notePath, JSON.stringify(note, null, 1)); console.log(name, r.status, r.error.slice(0, 300)); continue; }
  if (after.usd !== 0) throw new Error('STOP: paid credits moved');
  note.calls[name] = { object: s.object, action: s.action, directions: s.directions, res: r.res, balance_before: r.before.gens, balance_after_submit: after.gens };
  writeFileSync(notePath, JSON.stringify(note, null, 1));
  todo.push(name);
}
for (const [k, v] of Object.entries(note.calls)) if (v.res && !v.dirs && !todo.includes(k)) todo.push(k);
await Promise.all(todo.map(async (name) => {
  const c = note.calls[name];
  const jobs = c.res.submissions || c.res.jobs || c.res.direction_jobs || c.res.background_job_ids || [];
  const list = Array.isArray(jobs) ? jobs : Object.entries(jobs).map(([d, j]) => ({ direction: d, ...(typeof j === 'string' ? { background_job_id: j } : j) }));
  c.usage = 0;
  for (const jb of list) {
    const id = jb.background_job_id || jb.job_id || jb.id;
    const j = await poll(`/background-jobs/${id}`, (j) => /completed|failed|error/i.test(j.status), { every: 8000 });
    c.usage += j.usage?.generations || 0;
    const lr = j.last_response || {};
    const urls = Array.isArray(lr.images) && lr.images.length ? lr.images : (lr.storage_urls?.frames || []);
    let i = 0; for (const u of urls) { const f = join(out, name, jb.direction || 'dir', `${i++}.png`); if (typeof u === 'string') save(f, await bytes(u)); else if (u?.base64) save(f, Buffer.from(u.base64, 'base64')); else if (u?.url) save(f, await bytes(u.url)); }
    (c.dirs ||= {})[jb.direction || 'dir'] = { job: id, status: j.status, frames: i, keys: i ? undefined : Object.keys(lr) };
  }
}));
note.balance_after_all = (await balance()).gens;
writeFileSync(notePath, JSON.stringify(note, null, 1));
console.log(JSON.stringify(Object.fromEntries(Object.entries(note.calls).map(([k, v]) => [k, [v.usage, v.dirs, v.error && v.error.slice(0, 200)]]))), 'after', note.balance_after_all);
