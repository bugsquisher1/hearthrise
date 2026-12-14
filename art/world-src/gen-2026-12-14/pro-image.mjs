// node pro-image.mjs <spec.json> <outdir> : one /generate-image-v2 (Pro) call per spec entry, submitted one at a time with the
// balance read before and after each; polled; images saved as <outdir>/<name>-<i>.png; everything recorded in <outdir>/note.json
import { call, poll, balance, bytes, palette, save, join } from './plx.mjs';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
const [sfile, out] = process.argv.slice(2);
const spec = JSON.parse(readFileSync(sfile, 'utf8'));
const pal = palette();
const notePath = join(out, 'note.json');
const note = existsSync(notePath) ? JSON.parse(readFileSync(notePath, 'utf8')) : { calls: {} };
const todo = [];
for (const [name, s] of Object.entries(spec.calls)) {
  if (note.calls[name]?.job) continue;
  const body = { description: s.description, image_size: s.size, no_background: s.no_background ?? false,
    ...(s.palette === false ? {} : { target_palette: { colors: pal.colors, name: pal.id }, style_options: { color_palette: false } }),
    ...(s.style ? { style_image: { image: { type: 'base64', base64: readFileSync(s.style).toString('base64'), format: 'png' }, size: s.style_size || s.size } } : {}) };
  const r = await call('/generate-image-v2', body, 40);
  const after = await balance();
  if (!r.ok) { note.calls[name] = { error: r.error, before: r.before.gens, after: after.gens }; writeFileSync(notePath, JSON.stringify(note, null, 1)); console.log(name, r.status, r.error); continue; }
  if (after.usd !== 0) throw new Error('STOP: paid credits moved');
  note.calls[name] = { job: r.res.background_job_id, description: s.description, size: s.size, style: s.style || null, balance_before: r.before.gens, balance_after_submit: after.gens };
  writeFileSync(notePath, JSON.stringify(note, null, 1));
  todo.push(name);
}
await Promise.all(todo.map(async (name) => {
  const c = note.calls[name];
  const j = await poll(`/background-jobs/${c.job}`, (j) => /completed|failed|error/i.test(j.status), { every: 8000 });
  c.status = j.status; c.usage = j.usage?.generations;
  const lr = j.last_response || {};
  const imgs = lr.images || lr.storage_urls ? (lr.images || Object.values(lr.storage_urls)) : [];
  let i = 0;
  for (const im of imgs) {
    const f = join(out, `${name}-${i++}.png`);
    if (typeof im === 'string' && im.startsWith('http')) save(f, await bytes(im));
    else if (im?.base64) save(f, Buffer.from(im.base64, 'base64'));
    else if (im?.url) save(f, await bytes(im.url));
  }
  c.images = i; if (!i) c.raw_keys = Object.keys(lr);
}));
note.balance_after_all = (await balance()).gens;
writeFileSync(notePath, JSON.stringify(note, null, 1));
console.log(JSON.stringify(Object.fromEntries(Object.entries(note.calls).map(([k, v]) => [k, [v.status, v.usage, v.images, v.raw_keys]]))), 'after', note.balance_after_all);
