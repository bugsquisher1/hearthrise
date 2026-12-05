// brief 40 batch, step 1: south stills + a dead pose per body (edit-image-pro-flash, 5 each), then attack clips (4 facings) and
// idle (ranger, druid); step 2 (b40-death.mjs) interpolates each facing to the dead pose.
import { call, poll, balance, bytes, get, save, join } from './plx.mjs';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
const OUT = 'b40-batch', NF = join(OUT, 'note.json');
const note = existsSync(NF) ? JSON.parse(readFileSync(NF, 'utf8')) : { calls: {} };
const flush = () => writeFileSync(NF, JSON.stringify(note, null, 1));
const KEEP = 'it keeps facing the same way the whole time and never turns, both feet stay planted, the same colours throughout, nothing else appears in the frame';
const B = {
  knight: ['e6b1bc58-8481-40c0-b361-77f9eed15927', 'a short downward chop with the sword in the right hand, the shield stays strapped on the left arm in every frame, then it returns to its stance', 'the sword', 'the shield'],
  berserker: ['6e27fec6-ce0d-4320-9b6e-753ab0b8518f', 'chops down with both axes one after the other, then returns to its stance', 'both axes'],
  brute: ['26e7de23-83d3-418b-aaa4-356cafae4fe5', 'raises the maul overhead and smashes it down in front, then lifts it back to rest', 'the maul'],
  dawnward: ['478371a8-809e-4ee5-8722-96b008a3fa87', 'a short overhand blow with the mace, the shield stays on the other arm in every frame, then it returns to its stance', 'the mace', 'the shield'],
  ranger: ['0934ce5c-0838-4b3e-9b53-16e9e9504489', 'raises the bow, draws the string back to the cheek, releases, lowers the bow back to rest, no arrow is drawn in flight', 'the bow'],
  druid: ['e4e96180-b199-4d59-9f67-ef9aa033ce16', 'thrusts the staff forward at chest height, the staff head glows green for one frame, draws the staff back upright, the robe sways', 'the staff'],
  sorcerer: ['e60aff3a-0e05-45d3-a83e-a8801ddf4fe8', 'thrusts the staff forward at chest height, the crystal flares for one frame, draws the staff back upright, the robe sways', 'the staff'],
  witch: ['85ae81a0-1164-4a49-9101-48960535f0bc', 'points the wand forward with a quick flick of the wrist, a small spark at its tip for one frame, then lowers it', 'the wand'],
  sweeps_coat: ['2abf0617-bb4c-4dcc-83e3-2a8f9cc9f207', 'a short hard shove forward with both open hands, then steps back to its stance, nothing in its hands', null],
  flamebearer: ['b79926f4-4732-4c9d-adde-6077afbb7a55', 'a short hard punch forward with the right fist, then pulls back to its stance, nothing in its hands', null],
  emberkeeper: ['3c9e676d-4fb7-4bdd-afdd-572b2ca27f73', 'a short hard punch forward with the right fist, then pulls back to its stance, nothing in its hands', null],
};
const DIRS = ['south', 'east', 'north', 'west'];
const waitJob = (id) => poll(`/background-jobs/${id}`, (j) => /completed|failed|error/i.test(j.status), { every: 8000 });
async function anim(key, obj, body, dir) {
  if (note.calls[key]?.done || note.calls[key]?.group) return;
  if (note.calls[obj + ':gone']) return;
  const r = await call(`/objects/${obj}/animations`, body, 10);
  if (!r.ok) { note.calls[key] = { error: r.error.slice(0, 300), status: r.status }; flush(); return; }
  const after = await balance(); if (after.usd !== 0) throw new Error('STOP: paid credits moved');
  note.calls[key] = { object: obj, action: body.animation_description, balance_before: r.before.gens, balance_after_submit: after.gens, group: r.res.animation_group_id, dirs: {} }; flush();
  await Promise.all(r.res.submissions.map(async (s) => {
    const j = await waitJob(s.background_job_id); const ims = j.last_response?.images || [];
    ims.forEach((im, i) => save(join(OUT, key, s.direction, `${i}.png`), Buffer.from(im.base64, 'base64')));
    note.calls[key].dirs[s.direction] = { job: s.background_job_id, status: j.status, usage: j.usage?.generations, frames: ims.length };
  }));
  note.calls[key].done = true; flush();
}
async function deadPose(name, obj, weapon, shield) {
  const key = name + '-dead-pose'; const f = join(OUT, 'dead', name + '.png');
  if (note.calls[key]?.done) return;
  let o; try { o = await get(`/objects/${obj}`); } catch (e) { note.calls[key] = { error: 'object gone on PixelLab: ' + String(e.message).slice(0, 80) }; flush(); return; } const still = await bytes(o.rotation_urls.south); save(join(OUT, 'still', name + '-south.png'), still);
  const desc = `the same figure has fallen down and lies horizontally across the bottom of the frame, its body rotated sideways so the head is on the left and the feet on the right, lying on its back, limp${weapon ? `, ${weapon} dropped on the ground beside it` : ''}${shield ? `, ${shield} flat on the ground` : ''}, the same clothes, colours and scale, nothing else appears in the frame`;
  const r = await call('/edit-image-pro-flash', { image: { type: 'base64', base64: still.toString('base64'), format: 'png' }, method: 'text', description: desc, no_background: true }, 10);
  if (!r.ok) { note.calls[key] = { error: r.error.slice(0, 300) }; flush(); return; }
  const j = await waitJob(r.res.background_job_id); const im = j.last_response?.images?.[0];
  if (im?.base64) save(f, Buffer.from(im.base64, 'base64'));
  note.calls[key] = { tool: 'edit-image-pro-flash', description: desc, job: r.res.background_job_id, status: j.status, usage: j.usage?.generations, balance_before: r.before.gens, done: true }; flush();
}
// recover clips whose process died after submit: read them off the object by group id
for (const [key, c] of Object.entries(note.calls)) if (c.group && !c.done) {
  for (let tries = 0; tries < 60; tries++) {
    const o = await get('/objects/' + c.object); const a = (o.animations || []).find((x) => x.animation_group_id === c.group);
    const ds = (a?.directions || []).filter((d) => d.storage_urls?.frames?.length);
    if (ds.length >= 4) { for (const d of ds) { let i = 0; for (const u of d.storage_urls.frames) save(join(OUT, key, d.direction, (i++) + '.png'), await bytes(u)); c.dirs[d.direction] = { ...(c.dirs[d.direction] || {}), frames: i, recovered: true }; } c.done = true; flush(); break; }
    await new Promise((r) => setTimeout(r, 8000));
  }
}
const tasks = [];
for (const [name, [obj, act, weapon, shield]] of Object.entries(B)) {
  tasks.push(() => deadPose(name, obj, weapon, shield));
  tasks.push(() => anim(name + '-attack', obj, { mode: 'v3', animation_description: `${act}, ${KEEP}`, directions: DIRS, frame_count: 8, keep_first_frame: true, display_name: name + ' attack' }));
}
for (const name of ['ranger', 'druid']) tasks.push(() => anim(name + '-idle', B[name][0], { mode: 'v3', animation_description: 'frozen in place and alert, both feet planted and never lifting, only breathing, the same colours throughout, nothing else appears in the frame', directions: DIRS, frame_count: 8, keep_first_frame: true, display_name: name + ' idle' }));
// at most 4 calls in flight (each attack call is 4 jobs: under the account's 20)
const q = [...tasks]; await Promise.all(Array.from({ length: 4 }, async () => { while (q.length) await q.shift()(); }));
note.balance_after_step1 = (await balance()).gens; flush();
console.log('step1 done, balance', note.balance_after_step1, 'errors', Object.entries(note.calls).filter(([, v]) => v.error).map(([k, v]) => k + ': ' + v.error).join(' | '));
