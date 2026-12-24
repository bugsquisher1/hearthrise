// node fx.mjs <words.json> <tag> [id,id...] : one /vfx clip an id, saved as raw/<id>-<tag>.{png,json,gif}. Job ids go to jobs.log first, so a paid clip can be fetched again.
import { readFileSync, appendFileSync } from 'node:fs';
import { post, balance, guard, log } from './plx.mjs'; import { take } from './get.mjs';
const [file, tag, only] = process.argv.slice(2), W = JSON.parse(readFileSync(file, 'utf8')), ids = only ? only.split(',') : Object.keys(W.fx);
const before = await guard();
const out = await Promise.allSettled(ids.map(async (id) => {
  const r = await post('/vfx', { description: W.fx[id] + ' ' + W.house, artist: W.artist || 'lite', ...(W.change ? JSON.parse(readFileSync(`conv/${id}-${W.change}.json`, 'utf8')) : {}), name: 'hr ' + id + ' ' + tag });
  appendFileSync('jobs.log', `${id} ${tag} ${r.background_job_id} quoted ${r.quoted_generations}\n`);
  return take(id, tag, r.background_job_id);
}));
const after = await balance();
for (const o of out) console.log(o.value ? JSON.stringify(o.value) : 'BAD ' + String(o.reason).slice(0, 400));
console.log('before', before, 'after', after);
log({ what: 'vfx ' + tag, words: file, before, after, out: out.map((o) => o.value || String(o.reason).slice(0, 300)) });
