// node icons-batch.mjs <groups.json> <outdir> : one create-1-direction-object call per group (64 slots, 10 gens each),
// submitted one at a time with the balance read before and after each submit, then polled; every candidate saved, x2 sheet each.
import { call, poll, get, balance, bytes, opaqueCrop, palette, save, encodePNG, decodePNG, join } from './plx.mjs';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
const [gfile, out] = process.argv.slice(2);
const G = JSON.parse(readFileSync(gfile, 'utf8'));
const ITEMS = '../../../assets/icons-bundle/pixel/items/';
const pal = palette();
import { mkdirSync as _mk } from 'node:fs'; _mk(out, { recursive: true });
const notePath = join(out, 'note.json');
const note = existsSync(notePath) ? JSON.parse(readFileSync(notePath, 'utf8')) : { calls: {} };
const jobs = [];
for (const [gname, g] of Object.entries(G.groups)) {
  if (note.calls[gname]?.job && !note.calls[gname].error) { jobs.push([gname, note.calls[gname].job]); continue; }
  const ids = Object.keys(g.items), per = Math.floor((g.slots || 64) / ids.length);
  const item_descriptions = []; for (let r = 0; r < per; r++) for (const id of ids) item_descriptions.push(g.items[id]);
  const body = { description: g.description || G.description, view: 'top-down', item_descriptions, target_palette: { colors: pal.colors, name: pal.id },
    style_images: g.styles.map((s) => ({ type: 'base64', format: 'png', base64: encodePNG((s.endsWith('.png') ? decodePNG(readFileSync(s)) : opaqueCrop(ITEMS + s + '.png'))).toString('base64') })) };
  const r = await call('/create-1-direction-object', body, 25);
  const after = await balance();
  if (!r.ok) { note.calls[gname] = { error: r.error, before: r.before, after }; writeFileSync(notePath, JSON.stringify(note, null, 1)); throw new Error(gname + ' ' + r.error); }
  if (after.usd !== r.before.usd) throw new Error('STOP: paid credits moved');
  note.calls[gname] = { slots_n: g.slots || 64, job: r.res.background_job_id, object: r.res.object_id, styles: g.styles, ids, slots: `slot i = ids[i % ${ids.length}] for i < ${per * ids.length}, rest from the description`, balance_before: r.before.gens, balance_after_submit: after.gens, usd: after.usd };
  writeFileSync(notePath, JSON.stringify(note, null, 1));
  jobs.push([gname, r.res.background_job_id]);
}
await Promise.all(jobs.map(async ([gname, id]) => {
  const j = await poll(`/background-jobs/${id}`, (j) => /completed|failed|error/i.test(j.status), { every: 8000 });
  note.calls[gname].status = j.status; note.calls[gname].usage = j.usage?.generations;
  const u = j.last_response?.storage_urls || {};
  for (const k of Object.keys(u)) save(join(out, gname, 'c' + k.split('_').pop().padStart(2, '0') + '.png'), await bytes(u[k]));
}));
note.balance_after_all = (await balance()).gens;
writeFileSync(notePath, JSON.stringify(note, null, 1));
console.log(JSON.stringify(Object.fromEntries(Object.entries(note.calls).map(([k, v]) => [k, [v.status, v.usage, v.balance_before]]))), 'after', note.balance_after_all);
