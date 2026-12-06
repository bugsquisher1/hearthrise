// brief 45 row 1 continued: keep the 8 rotations, then idle, walk, attack, hit and death (to an edited dead pose) on the object.
import { call, poll, get, balance, bytes, save, join } from './plx.mjs';
import { writeFileSync, existsSync, readFileSync } from 'node:fs';
const OBJ = 'e1d792c5-dc6f-40c9-bf6d-9e1fc1c93531', OUT = 'd2-b45', NF = join(OUT, 'note.json');
const note = JSON.parse(readFileSync(NF, 'utf8')); const flush = () => writeFileSync(NF, JSON.stringify(note, null, 1));
const H = async (p, b) => { const r = await fetch('https://api.pixellab.ai/v2' + p, { method: 'POST', headers: { Authorization: `Bearer ${process.env.PIXELLAB_API_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify(b) }); return [r.status, (await r.text()).slice(0, 300)]; };
if (!note.kept) { note.kept = await H(`/objects/${OBJ}/select-frames`, {}); flush(); console.log('select', note.kept); }
const ALL = ['south', 'south-west', 'west', 'north-west', 'north', 'north-east', 'east', 'south-east'];
const END = 'the same colours throughout, nothing else appears in the frame';
const waitJob = (id) => poll(`/background-jobs/${id}`, (j) => /completed|failed|error/i.test(j.status), { every: 6000, max: 1500000 });
async function anim(key, body) {
  if (note.calls[key]?.done) return;
  const r = await call(`/objects/${OBJ}/animations`, { mode: 'v3', keep_first_frame: true, ...body }, 10);
  if (!r.ok) { note.calls[key] = { error: r.error.slice(0, 300) }; flush(); return; }
  note.calls[key] = { action: body.animation_description, balance_before: r.before.gens, balance_after_submit: (await balance()).gens, dirs: {} }; flush();
  for (const s of r.res.submissions) { const j = await waitJob(s.background_job_id); const ims = j.last_response?.images || [];
    ims.forEach((im, i) => save(join(OUT, key, s.direction, `${i}.png`), Buffer.from(im.base64, 'base64'))); note.calls[key].dirs[s.direction] = { job: s.background_job_id, usage: j.usage?.generations, frames: ims.length }; }
  note.calls[key].done = true; flush();
}
const T = [];
T.push(() => anim('idle', { animation_description: `the slime sitting in place with its base flat on the floor and never lifting, only breathing: the whole jelly slowly swells a little taller and settles back, the skull and bones inside drift by a pixel, ${END}`, directions: ALL, frame_count: 8 }));
T.push(() => anim('walk', { animation_description: `the slime creeps forward by squashing flat and stretching ahead, its base sliding along the floor, the skull and bones inside wobbling, ${END}`, directions: ALL, frame_count: 6 }));
T.push(() => anim('attack', { animation_description: `the slime rears up tall, then slams its whole body forward and down onto the floor in front of it, then pulls back into its shape, ${END}`, directions: ALL, frame_count: 6 }));
T.push(() => anim('hit', { animation_description: `the slime is struck from the side it faces: it squashes and wobbles back by a pixel, then settles, the skull and bones shake inside, ${END}`, directions: ['east', 'north', 'west', 'north-east'], frame_count: 6 }));
T.push(async () => {
  const pose = join(OUT, 'dead.png');
  if (!existsSync(pose)) {
    const still = readFileSync(join(OUT, 'rot', 'south.png'));
    const r = await call('/edit-image-pro-flash', { image: { type: 'base64', base64: still.toString('base64'), format: 'png' }, method: 'text', no_background: true, description: 'the same slime has burst and collapsed into a flat wide puddle of dark green jelly on the floor, the rat skull and bones lying in the puddle, the same colours and scale, nothing else appears in the frame' }, 10);
    if (!r.ok) { note.calls.dead_pose = { error: r.error }; flush(); return; }
    const j = await waitJob(r.res.background_job_id); save(pose, Buffer.from(j.last_response.images[0].base64, 'base64'));
    note.calls.dead_pose = { job: r.res.background_job_id, usage: j.usage?.generations, balance_before: r.before.gens }; flush();
  }
  const pb = { type: 'base64', base64: readFileSync(pose).toString('base64'), format: 'png' };
  for (const d of ALL) await anim('death-' + d, { animation_description: `the slime shudders, bursts and collapses flat into a puddle on the floor and lies still, ${END}`, directions: [d], frame_count: 6, end_frame: pb });
});
await Promise.all(T.map((t) => t()));
note.balance_after_all = (await balance()).gens; flush();
console.log('done', note.balance_after_all, Object.entries(note.calls).filter(([, v]) => v.error).map(([k, v]) => k + ': ' + v.error).join(' | '));
