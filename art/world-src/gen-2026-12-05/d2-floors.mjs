// brief 41 rows 5 and 8, brief 42 rows 5 and 7: floor pairs by the recipe that passed for the Ford (tileset pro 32, style image = a
// crop of that ground's own floor, max_colors 12, no palette: the API refuses palette + style image together)
import { call, poll, get, balance, decodePNG, encodePNG, join } from './plx.mjs';
import { crop } from '../../../tools/world-art/png.mjs';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
const OUT = 'd2-floors', NF = join(OUT, 'note.json'); mkdirSync(OUT, { recursive: true });
const note = existsSync(NF) ? JSON.parse(readFileSync(NF, 'utf8')) : { calls: {} }; const flush = () => writeFileSync(NF, JSON.stringify(note, null, 1));
const W = '../../../art/world/';
const F = {
  glade: ['glade-floor/mosslight_ground.png', 'deep wet moss with small pale stones', 'black leaf mould with a few fallen leaves'],
  thicket: ['forest-floor/meadowbrook_ground.png', 'trodden brown dirt with exposed roots', 'dense thorny bramble and briar, dark green, a wall of thorns'],
  barrows: ['muster-floor/muster_barrows_ground.png', 'cropped pale barrow grass, short and dry', 'bare chalk and flint, pale grey-white with dark flint nodules'],
  slake: ['slake-floor/the_slake_ground.png', 'wet tidal mud with a faint sheen and small worm casts', 'a standing reed bed, tall dense brown-green reeds'] };
const find = (p) => { if (existsSync(W + p)) return W + p; const n = p.split('/')[1]; for (const d of ['glade', 'forest', 'muster', 'slake', 'glade-floor', 'forest-floor', 'muster-floor', 'slake-floor']) if (existsSync(W + d + '/' + n)) return W + d + '/' + n; };
await Promise.all(Object.entries(F).map(async ([k, [p, lo, up]]) => {
  if (note.calls[k]?.status === 'completed') return;
  const f = find(p); if (!f) { note.calls[k] = { error: 'no floor image ' + p }; flush(); return; }
  const im = decodePNG(readFileSync(f)); const st = crop(im, (im.width >> 1) - 64, (im.height >> 1) - 64, 128, 128);
  const r = await call('/tilesets', { mode: 'pro', lower_description: lo, upper_description: up, transition_size: 0, tile_size: { width: 32, height: 32 }, view: 'high top-down', target_palette: { max_colors: 12 }, style_image: { type: 'base64', base64: encodePNG(st).toString('base64'), format: 'png' } }, 20);
  if (!r.ok) { note.calls[k] = { error: r.error.slice(0, 300) }; flush(); return; }
  note.calls[k] = { style_from: f, lower: lo, upper: up, job: r.res.background_job_id, tileset_id: r.res.tileset_id, balance_before: r.before.gens }; flush();
  const j = await poll('/background-jobs/' + r.res.background_job_id, (j) => /completed|failed|error/i.test(j.status), { every: 8000 });
  note.calls[k].status = j.status; note.calls[k].tileset_id ||= j.last_response?.tileset_id; flush();
}));
note.balance_after_all = (await balance()).gens; flush(); console.log(JSON.stringify(Object.fromEntries(Object.entries(note.calls).map(([k, v]) => [k, v.status || v.error]))), note.balance_after_all);
