// node bosses.mjs : one /create-image-pro-flash still per seed in bosses.json (about 6 drawings each), saved to bosses/<id>-<seed>.png with the job ids in bosses/note.json.
// A still already on disk is not drawn again, and a job already paid for is fetched, not posted twice.
import { call, poll, balance, palette, save, b64png } from './plx.mjs';
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
mkdirSync('bosses', { recursive: true });
const B = JSON.parse(readFileSync('bosses.json', 'utf8')), NOTE = 'bosses/note.json', note = existsSync(NOTE) ? JSON.parse(readFileSync(NOTE, 'utf8')) : {}, pal = palette();
const keep = () => writeFileSync(NOTE, JSON.stringify(note, null, 1) + '\n');
await Promise.all(Object.entries(B.jobs).flatMap(([id, j]) => j.seeds.map(async (seed) => {
  const key = `${id}-${seed}`, file = `bosses/${key}.png`;
  if (existsSync(file)) return;
  if (!note[key]?.job) {
    const r = await call('/create-image-pro-flash', { description: j.description + B.tail, image_size: { width: j.size || B.size, height: j.size || B.size }, no_background: true, seed,
      style_image: { image: { type: 'base64', base64: b64png(j.style || B.style), format: 'png' }, size: j.style ? { width: j.of, height: j.of } : { width: 64, height: 64 }, usage_description: 'the pixel art style, outline and shading only, not the subject' }, target_palette: { colors: pal.colors, name: pal.id } }, 10);
    if (!r.ok) { console.log(key, r.status, r.error); return; }
    note[key] = { job: r.res.background_job_id, seed, prompt: j.description + B.tail }; keep();
  }
  const s = await poll('/background-jobs/' + note[key].job, (x) => /completed|failed|error/i.test(x.status), { every: 4000 });
  note[key].status = s.status; note[key].usage = s.usage?.generations; keep();
  const im = (s.last_response?.images || [s.last_response?.image]).filter(Boolean)[0];
  if (im) save(file, Buffer.from(im.base64.replace(/^data:[^,]*,/, ''), 'base64')); else console.log(key, s.status, 'no picture');
})));
console.log('after', JSON.stringify(await balance()));
