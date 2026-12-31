// node large.mjs : Lord Krell drawn large (320x400) for the Steam store pictures, from the picked game still. One /generate-image-v2 a seed (25 drawings at this size).
// A picture on disk is not drawn again; a job already paid for is fetched, not posted twice (large/note.json).
import { call, poll, balance, save, b64png } from './plx.mjs';
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
mkdirSync('large', { recursive: true });
const NOTE = 'large/note.json', note = existsSync(NOTE) ? JSON.parse(readFileSync(NOTE, 'utf8')) : {}, keep = () => writeFileSync(NOTE, JSON.stringify(note, null, 1) + '\n');
const SEEDS = (process.argv[2] || '1,2').split(',').map(Number);
const words = 'Large detailed dark fantasy pixel art of Lord Krell, the final boss, the same man as in the reference picture. Full body from the top of his crown to his boots, facing the viewer and turned slightly to the viewer\'s left, head up, looking straight out with cold sunken eyes. '
  + 'A gaunt lined cruel old face, clearly drawn, under a tall crown of black iron spikes, a long white beard down to his belt. A massive mantle of white and gray fur on his shoulders. Heavy blackened steel plate armor edged in bright gold, a red cloth hanging from his belt. '
  + 'In his left hand, on the viewer\'s right, he holds a huge thick open book at chest height, clear of his face, its cover red leather, its pages glowing orange like embers. In his right hand, on the viewer\'s left, one very long straight steel longsword with a gold crossguard, point down and close to his body. '
  + 'An enormous torn deep red cape spreads behind him to the viewer\'s right. Warm firelight from low in front, a thin bright rim of light around his outline. Crisp hand placed pixels, bold dark outline, clear light and dark shapes, no blur, no floor, no shadow, no text, nothing else in the picture.';
const ref = (file, size, use) => ({ image: { type: 'base64', base64: b64png(file), format: 'png' }, size: { width: size, height: size }, usage_description: use });
for (const seed of SEEDS) {
  const key = `krell-${seed}`, file = `large/${key}.png`;
  if (existsSync(file)) continue;
  if (!note[key]?.job) {
    const r = await call('/generate-image-v2', { description: words, image_size: { width: 320, height: 400 }, no_background: true, seed,
      reference_images: [ref('bosses/krell_crowned-212c.png', 96, 'the character: the same man, armor, crown, book, sword and cape, drawn larger with much more detail')] }, 40);
    if (!r.ok) { console.log(key, r.status, r.error); continue; }
    note[key] = { job: r.res.background_job_id || r.res.background_job_ids?.[0], seed, words }; keep();
  }
  const s = await poll('/background-jobs/' + note[key].job, (x) => /completed|failed|error/i.test(x.status), { every: 5000 });
  note[key].status = s.status; note[key].usage = s.usage?.generations; keep();
  const ims = (s.last_response?.images || [s.last_response?.image]).filter(Boolean);
  ims.forEach((im, i) => save(i ? `large/${key}-${i}.png` : file, Buffer.from(im.base64.replace(/^data:[^,]*,/, ''), 'base64')));
  if (!ims.length) console.log(key, s.status, 'no picture');
}
console.log('after', JSON.stringify(await balance()));
