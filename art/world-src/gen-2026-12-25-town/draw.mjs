// node draw.mjs <round.json> [key,key] : the town redraw's stills, one call a job, saved to <round>/<key>.png with ids and cost in <round>/note.json.
// The cap counts every round's note (CAP). A still on disk is never drawn again, and a job already paid for is fetched, not posted twice.
import { call, poll, balance, palette, save, bytes } from './plx.mjs';
import { existsSync, readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
const CAP = 1298, /* 298 for the Hearth on Dec 25, then the owner's 1,000 for the town (Dec 25, 7:07 PM Central) */ [file, only] = process.argv.slice(2), R = JSON.parse(readFileSync(file, 'utf8')), dir = file.replace(/\.json$/, ''), NOTE = `${dir}/note.json`;
mkdirSync(dir, { recursive: true });
const read = (f) => (existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : {}), note = read(NOTE), pal = palette(), keep = () => writeFileSync(NOTE, JSON.stringify(note, null, 1) + '\n');
const others = readdirSync('.', { withFileTypes: true }).filter((d) => d.isDirectory() && d.name !== dir).flatMap((d) => Object.values(read(`${d.name}/note.json`)));
const spent = () => [...others, ...Object.values(note)].reduce((n, j) => n + (j.usage ?? j.est ?? 0), 0);
const img = (f) => ({ type: 'base64', format: 'png', base64: readFileSync(f).toString('base64') });
console.log('before', JSON.stringify(await balance()), 'spent in all', spent());
for (const [key, j] of Object.entries(R.jobs)) {
  if (only && !only.split(',').includes(key)) continue;
  if (existsSync(`${dir}/${key}.png`) || note[key]?.job) continue;
  if (spent() + j.est > CAP) { console.log(key, 'STOP: the cap'); break; }
  const body = { description: j.description + ' ' + R.tail, image_size: { width: j.w, height: j.h }, no_background: j.ground !== true, seed: j.seed };
  if (j.palette !== false) body.target_palette = { colors: pal.colors, name: pal.id };
  if (j.style) body.style_image = { image: img(j.style.file), size: { width: j.style.w, height: j.style.h }, usage_description: j.style.use };
  if (j.refs) body.reference_images = j.refs.map((r) => ({ image: img(r.file), size: { width: r.w, height: r.h }, usage_description: r.use }));
  const r = await call('/' + (j.endpoint || 'create-image-pro-flash'), body, j.est);
  if (!r.ok) { console.log(key, r.status, r.error); continue; }
  note[key] = { job: r.res.background_job_id, seed: j.seed, est: j.est, endpoint: j.endpoint || 'create-image-pro-flash', prompt: body.description }; keep();
}
await Promise.all(Object.entries(note).filter(([key]) => !existsSync(`${dir}/${key}.png`)).map(async ([key, n]) => {
  const s = await poll('/background-jobs/' + n.job, (x) => /completed|failed|error/i.test(x.status), { every: 5000 }), L = s.last_response || {};
  n.status = s.status; n.usage = s.usage?.generations ?? L.usage?.generations; keep();
  const all = (L.images || [L.image]).filter(Boolean);
  for (const [i, im] of all.entries()) save(`${dir}/${key}${i ? '-' + (i + 1) : ''}.png`, im.base64 ? Buffer.from(im.base64.replace(/^data:[^,]*,/, ''), 'base64') : await bytes(im.image_url || im.url));
  console.log(key, s.status, n.usage, all.length || JSON.stringify(L).slice(0, 300));
}));
console.log('after', JSON.stringify(await balance()), 'spent in all', spent());
