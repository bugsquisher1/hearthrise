// samples for briefs 41 (Wickstead floor pair + landmark), 42 (Ford water pair + landmark), 43 (key art round 1), 44 (Hask flinch),
// 45 (slime first frame). Every call guarded (subscription only, credits $0), balance before/after recorded in samples2/note.json.
import { call, poll, balance, bytes, get, save, palette, decodePNG, encodePNG, join } from './plx.mjs';
import { crop } from '../../../tools/world-art/png.mjs';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
const OUT = 'samples2', NF = join(OUT, 'note.json');
const note = existsSync(NF) ? JSON.parse(readFileSync(NF, 'utf8')) : { calls: {} };
const flush = () => writeFileSync(NF, JSON.stringify(note, null, 1));
const pal = palette(), TP = { colors: pal.colors, name: pal.id };
const b64 = (im) => ({ type: 'base64', base64: encodePNG(im).toString('base64'), format: 'png' });
const img = (f) => decodePNG(readFileSync(f));
const W = '../../../art/world/';
const wick = crop(img(W + 'stead-floor/wickstead_ground.png'), 0, 0, 128, 128);
const ford = crop(img(W + 'ford/hasks_ford_ground.png'), 0, 0, 128, 128), ford96 = crop(img(W + 'ford/hasks_ford_ground.png'), 0, 0, 96, 96);
const hearth = img(W + 'hearth/great_hearth.png');
const rat = crop(img(W + 'hunt/rat.png'), 0, 0, 48, 48);
const END = 'nothing else appears in the frame';
const jobs = {
  'b41-wick-floorA': ['/tilesets', { mode: 'pro', lower_description: 'plowed dark earth in straight furrows', upper_description: 'short dry stubble grass', transition_size: 0, tile_size: { width: 32, height: 32 }, view: 'high top-down', target_palette: { ...TP, max_colors: 12 } }, 15],
  'b41-wick-landmark': ['/map-objects', { description: `the gable end of a timber barn with a hay loft door and a broken cart shaft leaning against the wall, high top-down view, single color black outline, light from the upper left, no painted shadow, ${END}`, image_size: { width: 128, height: 128 }, view: 'high top-down', background_image: b64(wick) }, 25],
  'b42-ford-water': ['/tilesets', { mode: 'pro', lower_description: 'shallow clear river water over round stones', upper_description: 'wet gravel shore', transition_size: 0, tile_size: { width: 32, height: 32 }, view: 'high top-down', target_palette: { ...TP, max_colors: 12 }, lower_walkable: true, upper_walkable: true }, 15],
  'b42-ford-landmark': ['/map-objects', { description: `an ore wagon sunk to its axles in a shallow river ford, one wheel broken, reeds grown through it, high top-down view, single color black outline, light from the upper left, no painted shadow, ${END}`, image_size: { width: 96, height: 96 }, view: 'high top-down', background_image: b64(ford96) }, 25],
  'b43-keyart-r1': ['/generate-image-v2', { description: `pixel art key art, the great stone hearth of a walled market town at dusk seen from high above, its fire the only warm light, three adventurers standing before it with their backs to us, a knight, an archer and a robed caster, long shadows, market stalls and timber houses around the square, dark forest beyond the town wall, hard pixels, no gradients, no bloom`, image_size: { width: 688, height: 384 }, no_background: false, target_palette: TP, style_options: { color_palette: false }, style_image: { image: b64(hearth), size: { width: hearth.width, height: hearth.height } } }, 40],
  'b44-hask-hit-s': ['/objects/3de1b017-1ac7-4bb6-9976-553fc6a51e27/animations', { mode: 'v3', animation_description: `a small flinch as if struck from the front: the head and shoulders rock back by a pixel and return, the feet and the weapon hand hold still, it keeps facing the same way, the same colours throughout, ${END}`, directions: ['south'], frame_count: 6, keep_first_frame: true, display_name: 'hask hit sample' }, 4],
  'b45-slime-frame': ['/create-object-pro-flash', { description: `a low dark green jelly creature with no face, a rat skull and small bones suspended inside it, a wet pale highlight on its upper left, single color black outline, ${END}`, name: 'slime v2 sample', view: 'high top-down', image_size: { width: 48, height: 48 }, n_directions: 1, target_palette: TP, style_image: { image: b64(rat), size: { width: 48, height: 48 }, usage_description: 'style only: outline, shading and pixel size of the game creatures, not the subject' } }, 10],
};
await Promise.all(Object.entries(jobs).map(async ([name, [path, body, max]]) => {
  if (note.calls[name]?.status === 'completed' && note.calls[name].saved) return;
  if (note.calls[name]?.status === 'completed') { const j = await get('/background-jobs/' + note.calls[name].jobs[0]); if (typeof j.last_response?.storage_url === 'string') { save(join(OUT, name, '0.png'), await bytes(j.last_response.storage_url)); note.calls[name].saved = 1; flush(); } return; }
  const r = await call(path, body, max);
  if (!r.ok) { note.calls[name] = { error: r.error.slice(0, 400), status_code: r.status, balance_before: r.before.gens }; flush(); return; }
  const ids = r.res.submissions ? r.res.submissions.map((s) => s.background_job_id) : [r.res.background_job_id || r.res.job_id || r.res.id];
  note.calls[name] = { path, res_keys: Object.keys(r.res), jobs: ids, tileset_id: r.res.tileset_id, object_id: r.res.object_id, balance_before: r.before.gens, balance_after_submit: (await balance()).gens }; flush();
  for (const id of ids) {
    const j = await poll(`/background-jobs/${id}`, (j) => /completed|failed|error/i.test(j.status), { every: 8000, max: 1500000 });
    note.calls[name].status = j.status; note.calls[name].usage = (note.calls[name].usage || 0) + (j.usage?.generations || 0);
    const lr = j.last_response || {}; let i = 0;
    const ims = lr.images || (lr.image ? [lr.image] : []);
    for (const im of ims) if (im?.base64) save(join(OUT, name, `${i++}.png`), Buffer.from(im.base64, 'base64'));
    if (!i && typeof lr.storage_url === 'string') save(join(OUT, name, `${i++}.png`), await bytes(lr.storage_url));
    if (!i && lr.image_url) save(join(OUT, name, `${i++}.png`), await bytes(lr.image_url));
    if (!i && lr.storage_urls) for (const u of Object.values(lr.storage_urls).flat()) if (typeof u === 'string') save(join(OUT, name, `${i++}.png`), await bytes(u));
    note.calls[name].saved = i; if (!i) { note.calls[name].lr_keys = Object.keys(lr); writeFileSync(join(OUT, name + '.raw.json'), JSON.stringify(lr, (k, v) => (typeof v === 'string' && v.length > 300 ? v.slice(0, 80) + '…' : v), 1)); }
    flush();
  }
}));
note.balance_after_all = (await balance()).gens; flush();
console.log(JSON.stringify(Object.fromEntries(Object.entries(note.calls).map(([k, v]) => [k, [v.status || v.error, v.usage, v.saved, v.lr_keys]]))), note.balance_after_all);
