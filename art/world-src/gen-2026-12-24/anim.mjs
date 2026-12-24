// node anim.mjs <look> <clip> <facings|all|card> <seed> [tag] : one v3 clip a facing from the look's still, snapped to its palette, into <look>/clips/<clip>[-tag]/<facing>/0..8.png
import { readFileSync } from 'node:fs';
import { post, job, balance, guard, log, save, b64 } from './plx.mjs';
import { decodePNG, encodePNG } from '../../../tools/world-art/png.mjs';
import { tidy } from './tidy.mjs';
import { appendFileSync } from 'node:fs';
const [look, clip, which, seed, tag] = process.argv.slice(2), P = JSON.parse(readFileSync('clips.json', 'utf8'))[look];
const CARD = ['south', 'east', 'north', 'west'], ALL = [...CARD, 'south-east', 'south-west', 'north-east', 'north-west'];
const fs = which === 'all' ? ALL : which === 'card' ? CARD : which.split(','), c = P[clip];
const before = await guard();
const out = await Promise.allSettled(fs.map(async (f) => {
  const r = await post('/animate-with-text-v3', { first_frame: b64(`${look}/rot/${c.from || "final"}/${f}.png`), ...(c.end ? { last_frame: b64(`${look}/${c.end}/${f}.png`) } : {}), action: (c.dirs?.[f] || c.action) + ' ' + (c.keep || P.keep), frame_count: c.n || 8, no_background: true, seed: +seed });
  appendFileSync('jobs.log', `${look} ${clip}${tag ? '-' + tag : ''} ${f} ${seed} ${r.background_job_id}\n`); // written before anything can fail, so a paid clip can always be fetched again
  const j = await job(r.background_job_id), ims = j.last_response?.images || [];
  if (!ims.length) throw new Error(f + ' no images ' + JSON.stringify(j.last_response).slice(0, 200));
  ims.forEach((im, i) => { const a = decodePNG(Buffer.from(im.base64, 'base64')); tidy(a, look, { speck: c.speck ?? 6 }); save(`${look}/clips/${clip}${tag ? '-' + tag : ''}/${f}/${i}.png`, encodePNG(a)); });
  return { f, n: ims.length, job: r.background_job_id, usage: j.usage };
}));
const after = await balance(), bad = out.filter((o) => o.reason).map((o) => String(o.reason).slice(0, 200));
console.log(look, clip, tag || '', out.length - bad.length, 'ok', bad.join(' | '), 'usd', after.usd, JSON.stringify(out.find((o) => o.value)?.value.usage || ''));
log({ what: `clip ${look} ${clip} ${tag || ''} ${fs.join(' ')}`, seed: +seed, before, after, out: out.map((o) => o.value || String(o.reason).slice(0, 200)) });
