// node still.mjs <jobs.json> : south stills. {name:{path,body}}; a value {"$file":path} in a body becomes that PNG. Saves reaper/stills/<name>.png.
import { readFileSync, appendFileSync } from 'node:fs';
import { post, job, balance, guard, log, save, b64 } from './plx.mjs';
const jobs = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const fill = (v) => (v && typeof v === 'object' ? (v.$file ? b64(v.$file) : Array.isArray(v) ? v.map(fill) : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, fill(x)]))) : v);
const before = await guard();
console.log('before', before);
const out = await Promise.allSettled(Object.entries(jobs).map(async ([name, { path, body }]) => {
  const r = await post(path, fill(body));
  appendFileSync('jobs.log', `still ${name} ${r.background_job_id}\n`);
  const j = await job(r.background_job_id);
  const ims = j.last_response?.images || (j.last_response?.image ? [j.last_response.image] : []);
  if (!ims.length) throw new Error(name + ' no image: ' + JSON.stringify(j.last_response).slice(0, 300));
  ims.forEach((im, i) => save(new URL(`reaper/stills/${name}${i ? '-' + i : ''}.png`, import.meta.url), Buffer.from(im.base64, 'base64')));
  return { name, job: r.background_job_id, usage: j.usage };
}));
const after = await balance();
console.log('after', after, JSON.stringify(out.map((o) => o.value || String(o.reason))));
log({ what: 'stills ' + Object.keys(jobs).join(' '), before, after, jobs: out.map((o) => o.value || String(o.reason).slice(0, 300)), bodies: jobs });
