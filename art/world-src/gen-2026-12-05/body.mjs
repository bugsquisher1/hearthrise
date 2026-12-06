// body.mjs <object id> <outdir> "<subject words>" : one creature from a kept 1-direction pro-flash object: expand to 8 directions
// (keep), then idle 8, walk 8 (6 fr), attack 8 (6 fr), hit e n w ne, a dead pose (edit-image-pro-flash on south) and death x8
// interpolated to it. One call at a time (8 jobs at most in flight), the note saved after every submit; a rerun resumes.
import { call, poll, get, balance, bytes, save, join } from './plx.mjs';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
const [OBJ, OUT, SUBJ, ATT] = process.argv.slice(2).filter((a) => !a.startsWith("--")); mkdirSync(OUT, { recursive: true });
const NF = join(OUT, 'note.json'); const note = existsSync(NF) ? JSON.parse(readFileSync(NF, 'utf8')) : { object: OBJ, subject: SUBJ, calls: {} };
const flush = () => writeFileSync(NF, JSON.stringify(note, null, 1));
const ALL = ['south', 'south-west', 'west', 'north-west', 'north', 'north-east', 'east', 'south-east'];
const END = 'the same colours throughout, nothing else appears in the frame';
const H = { Authorization: `Bearer ${process.env.PIXELLAB_API_KEY}`, 'Content-Type': 'application/json' };
const waitJob = (id) => poll(`/background-jobs/${id}`, (j) => /completed|failed|error/i.test(j.status), { every: 6000, max: 1800000 });
// 1. rotations
if (!note.rot_kept) {
  let o = await get(`/objects/${OBJ}`);
  if (o.directions !== 8 && !note.calls.expand) {
    const r = await call(`/objects/${OBJ}/expand-rotations`, { existing_direction: 'south', description: SUBJ }, 25);
    if (!r.ok) { note.calls.expand = { error: r.error.slice(0, 300) }; flush(); process.exit(1); }
    note.calls.expand = { balance_before: r.before.gens }; flush();
  }
  o = await poll(`/objects/${OBJ}`, (o) => !/expanding|queued|processing|pending/i.test(o.status), { every: 8000, max: 1800000 });
  const urls = o.expansion_review?.rotation_urls || o.rotation_urls || {};
  for (const [d, u] of Object.entries(urls)) if (typeof u === 'string') save(join(OUT, 'rot', d + '.png'), await bytes(u));
  if (o.status === 'review-expansion') { const r = await fetch(`https://api.pixellab.ai/v2/objects/${OBJ}/select-frames`, { method: 'POST', headers: H, body: '{}' }); note.rot_select = r.status; }
  note.rot_kept = true; note.calls.expand = { ...(note.calls.expand || {}), balance_after: (await balance()).gens }; flush();
  if (process.argv.includes('--stop-after-rot')) { console.log('rotations saved'); process.exit(0); }
}
async function anim(key, body) {
  if (note.calls[key]?.done) return;
  let c = note.calls[key];
  if (!c?.subs) {
    const r = await call(`/objects/${OBJ}/animations`, { mode: 'v3', keep_first_frame: true, ...body }, 10);
    if (!r.ok) { note.calls[key] = { error: r.error.slice(0, 300) }; flush(); return; }
    c = note.calls[key] = { action: body.animation_description, group: r.res.animation_group_id, subs: r.res.submissions.map((s) => [s.direction, s.background_job_id]), balance_before: r.before.gens, usage: 0 }; flush();
  }
  for (const [d, id] of c.subs) { if (!id) { (c.refused ||= []).push(d); continue; } const j = await waitJob(id); c.usage += j.usage?.generations || 0;
    (j.last_response?.images || []).forEach((im, i) => save(join(OUT, 'clips', key.replace(/-(south|north|east|west|south-east|south-west|north-east|north-west)$/, ''), d, `${i}.png`), Buffer.from(im.base64, 'base64'))); }
  c.done = true; c.balance_after = (await balance()).gens; flush();
}
await anim('idle', { animation_description: `${SUBJ} standing in place, frozen and alert, its feet planted and never lifting, only breathing, ${END}`, directions: ALL, frame_count: 8 });
await anim('walk', { animation_description: `${SUBJ} walking forward, ${END}`, directions: ALL, frame_count: 6 });
await anim('attack', { animation_description: `${SUBJ} ${ATT || "lunges forward and snaps its jaws at the target in front, then returns to its stance"}, ${END}`, directions: ALL, frame_count: 6 });
await anim('hit', { animation_description: `${SUBJ} flinches back by a pixel as if struck from the side it faces, then settles, ${END}`, directions: ['east', 'north', 'west', 'north-east'], frame_count: 6 });
const pose = join(OUT, 'dead.png');
if (!existsSync(pose) && !note.calls.dead_pose?.error) {
  const r = await call('/edit-image-pro-flash', { image: { type: 'base64', base64: readFileSync(join(OUT, 'rot', 'south.png')).toString('base64'), format: 'png' }, method: 'text', no_background: true, description: `the same ${SUBJ} lying dead on its side on the ground, limp, the same colours and scale, nothing else appears in the frame` }, 10);
  if (r.ok) { note.calls.dead_pose = { job: r.res.background_job_id, balance_before: r.before.gens }; flush(); const j = await waitJob(r.res.background_job_id); save(pose, Buffer.from(j.last_response.images[0].base64, 'base64')); note.calls.dead_pose.usage = j.usage?.generations; flush(); }
  else { note.calls.dead_pose = { error: r.error.slice(0, 200) }; flush(); }
}
if (existsSync(pose)) { const pb = { type: 'base64', base64: readFileSync(pose).toString('base64'), format: 'png' };
  for (const d of ALL) await anim('death-' + d, { animation_description: `${SUBJ} staggers, falls over onto its side and lies still, ${END}`, directions: [d], frame_count: 6, end_frame: pb }); }
note.balance_after_all = (await balance()).gens; flush();
console.log('done', note.balance_after_all, Object.entries(note.calls).filter(([, v]) => v.error).map(([k, v]) => k + ': ' + v.error).join(' | '));
