// node rot.mjs <look> <name> <seed...> : eight facings from <look>/<name>.png, one roll a seed, into <look>/rot/<name>-<seed>/
import { readFileSync } from 'node:fs';
import { post, get, job, balance, guard, log, save, b64 } from './plx.mjs';
import { LOOK_PAL } from './pal.mjs';
const [look, name, ...seeds] = process.argv.slice(2), WORDS = JSON.parse(readFileSync('words.json', 'utf8'));
const before = await guard();
const out = await Promise.allSettled(seeds.map(async (seed) => {
  const r = await post('/create-object-pro-flash', { first_frame: b64(`${look}/${name}.png`), description: WORDS[name === 'south' ? look : look + '_' + name], name: `chain-scythe ${look} ${name} ${seed}`, view: 'high top-down', first_frame_direction: 'south', seed: +seed, target_palette: { colors: LOOK_PAL[look] }, n_directions: 8 });
  const id = r.object_id || r.id; console.log(seed, id, r.background_job_id);
  if (r.background_job_id) await job(r.background_job_id);
  let o; for (let i = 0; i < 90; i++) { o = await get('/objects/' + id); if (Object.values(o.rotation_urls || {}).filter((u) => typeof u === 'string').length === 8) break; await new Promise((s) => setTimeout(s, 4000)); }
  for (const [d, u] of Object.entries(o.rotation_urls)) save(`${look}/rot/${name}-${seed}/${d}.png`, Buffer.from(await (await fetch(u)).arrayBuffer()));
  return { seed, object: id };
}));
const after = await balance();
console.log(JSON.stringify(out.map((o) => o.value || String(o.reason))), after);
log({ what: `rotations ${look} ${name}`, before, after, out: out.map((o) => o.value || String(o.reason).slice(0, 300)) });
