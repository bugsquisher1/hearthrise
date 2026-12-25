// node fx.mjs [id,id] : spell effects from fx.json, one still of the busiest moment (create-image-pro-flash), then an 8-frame clip from it (animate-with-text-v3), a take a seed.
// Saved as fx/<id>-<seed>/{still,0..8}.png, the job ids in fx/jobs.json: a job already paid for is fetched again, never posted twice.
import { call, poll, balance, palette, save, b64png } from './plx.mjs';
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
mkdirSync('fx', { recursive: true });
const W = JSON.parse(readFileSync('fx.json', 'utf8')), NOTE = 'fx/jobs.json', note = existsSync(NOTE) ? JSON.parse(readFileSync(NOTE, 'utf8')) : {}, pal = palette();
const keep = () => writeFileSync(NOTE, JSON.stringify(note, null, 1) + '\n'), over = (j) => /completed|failed|error/i.test(j.status), png = (im) => Buffer.from(im.base64.replace(/^data:[^,]*,/, ''), 'base64');
const only = process.argv[2]?.split(','), before = await balance(), jobs = [];
for (const [id, e] of Object.entries(W.fx)) if (!only || only.includes(id)) for (const seed of e.seeds || W.seeds) if (!existsSync(`fx/${id}-${seed}/0.png`)) jobs.push([id, e, seed]);
await Promise.all(Array.from({ length: 6 }, async () => { while (jobs.length) {
  const [id, e, seed] = jobs.shift(), key = `${id}-${seed}`, dir = `fx/${key}`, size = e.size || W.size, n = (note[key] ||= {});
  try {
    if (!existsSync(`${dir}/still.png`)) {
      if (!n.still) {
        const r = await call('/create-image-pro-flash', { description: e.still + ' ' + W.house, image_size: { width: size, height: size }, no_background: true, seed, target_palette: { colors: pal.colors, name: pal.id } }, 20);
        if (!r.ok) throw new Error(r.status + ' ' + r.error);
        n.still = r.res.background_job_id; keep();
      }
      const j = await poll('/background-jobs/' + n.still, over, { every: 4000 }), im = (j.last_response?.images || [j.last_response?.image]).filter(Boolean)[0];
      if (!im) throw new Error(j.status + ' no still');
      save(`${dir}/still.png`, png(im));
    }
    if (e.move && !n.clip) {
      const r = await call('/animate-with-text-v3', { first_frame: { type: 'base64', base64: b64png(`${dir}/still.png`), format: 'png' }, action: e.move, frame_count: 8, no_background: true, seed }, 12);
      if (!r.ok) throw new Error(r.status + ' ' + r.error);
      n.clip = r.res.background_job_id; keep();
    }
    if (!e.move) continue;
    const j = await poll('/background-jobs/' + n.clip, over, { every: 4000 }), ims = j.last_response?.images || [];
    if (!ims.length) throw new Error(j.status + ' no clip');
    for (let i = ims.length - 1; i >= 0; i--) save(`${dir}/${i}.png`, png(ims[i]));
  } catch (x) { console.log(key, String(x.message).slice(0, 200)); if (/STOP/.test(x.message)) jobs.length = 0; }
} }));
console.log('drawings', before.gens, '->', (await balance()).gens);
