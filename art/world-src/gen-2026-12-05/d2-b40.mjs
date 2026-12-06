// day 2, brief 40 leftovers + brief 44 east re-rolls. The 3 unarmed outfits have no PixelLab object any more (404), so their clips
// come from their own rotation stills by /animate-with-text-v3 (WORKFLOW 5c: same price as on an object): attack from the still,
// death from the still to a dead pose (edit-image-pro-flash on the south still, 5) passed as last_frame.
import { call, poll, balance, save, join } from './plx.mjs';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
const OUT = 'd2-b40', NF = join(OUT, 'note.json');
const note = existsSync(NF) ? JSON.parse(readFileSync(NF, 'utf8')) : { calls: {} };
const flush = () => writeFileSync(NF, JSON.stringify(note, null, 1));
const S = '../';
const STILL = { sweeps_coat: S + 'gen-2026-11-16/05-keykeeper/r5-2abf0617/', flamebearer: S + 'gen-2026-11-18/faction-outfits/flamebearer-b79926f4/', emberkeeper: S + 'gen-2026-11-18/faction-outfits/emberkeeper-3c9e676d/' };
const KEEP = 'it keeps facing the same way the whole time and never turns, both feet stay planted, the same colours throughout, nothing else appears in the frame';
const ACT = { sweeps_coat: 'a short hard shove forward with both open hands, then steps back to its stance, nothing in its hands', flamebearer: 'a short hard punch forward with the right fist, then pulls back to its stance, nothing in its hands', emberkeeper: 'a short hard punch forward with the right fist, then pulls back to its stance, nothing in its hands' };
const DIRS = ['south', 'east', 'north', 'west'];
const b64f = (f) => ({ type: 'base64', base64: readFileSync(f).toString('base64'), format: 'png' });
const waitJob = (id) => poll(`/background-jobs/${id}`, (j) => /completed|failed|error/i.test(j.status), { every: 6000, max: 1500000 });
async function job(key, path, body, max, outDir) {
  if (note.calls[key]?.status === 'completed') return note.calls[key];
  const r = await call(path, body, max);
  if (!r.ok) { note.calls[key] = { error: r.error.slice(0, 300), balance_before: r.before.gens }; flush(); return null; }
  const ids = r.res.submissions ? r.res.submissions.map((s) => [s.direction, s.background_job_id]) : [['one', r.res.background_job_id]];
  note.calls[key] = { path, jobs: ids, balance_before: r.before.gens, balance_after_submit: (await balance()).gens, usage: 0 }; flush();
  for (const [dir, id] of ids) {
    const j = await waitJob(id); note.calls[key].status = j.status; note.calls[key].usage += j.usage?.generations || 0;
    const ims = j.last_response?.images || (j.last_response?.image ? [j.last_response.image] : []);
    ims.forEach((im, i) => save(join(OUT, outDir, ids.length > 1 ? dir : '', `${i}.png`), Buffer.from(im.base64 || im, 'base64')));
    note.calls[key].frames = ims.length;
  }
  flush(); return note.calls[key];
}
const tasks = [];
for (const [name, dir] of Object.entries(STILL)) {
  for (const d of DIRS) tasks.push(() => job(`${name}-attack-${d}`, '/animate-with-text-v3', { first_frame: b64f(dir + d + '.png'), action: `${ACT[name]}, ${KEEP}`, frame_count: 8, no_background: true }, 10, `${name}-attack/${d}`));
  tasks.push(async () => {
    const pose = join(OUT, 'dead', name + '.png');
    if (!existsSync(pose)) await job(`${name}-dead-pose`, '/edit-image-pro-flash', { image: b64f(dir + 'south.png'), method: 'text', no_background: true, description: 'the same figure has fallen down and lies horizontally across the bottom of the frame, its body rotated sideways so the head is on the left and the feet on the right, lying on its back, limp, the same clothes, colours and scale, nothing else appears in the frame' }, 10, `dead-${name}`);
    const src = join(OUT, `dead-${name}`, '0.png'); if (!existsSync(src)) return;
    save(pose, readFileSync(src));
    for (const d of DIRS) await job(`${name}-death-${d}`, '/animate-with-text-v3', { first_frame: b64f(dir + d + '.png'), last_frame: b64f(pose), action: 'staggers, drops to one knee, falls over sideways onto its back and lies flat and still, the same colours throughout, nothing else appears in the frame', frame_count: 8, no_background: true }, 10, `${name}-death/${d}`);
  });
}
const OBJ = (o, dir, act) => ({ mode: 'v3', animation_description: act, directions: [dir], frame_count: 8, keep_first_frame: true });
tasks.push(() => job('berserker-attack-south-r2', '/objects/6e27fec6-ce0d-4320-9b6e-753ab0b8518f/animations', OBJ(0, 'south', `raises both axes high and chops them down hard in front one after the other, the arms move a lot, then returns to its stance, ${KEEP}`), 4, 'berserker-attack-south-r2'));
tasks.push(() => job('druid-attack-south-r2', '/objects/e4e96180-b199-4d59-9f67-ef9aa033ce16/animations', OBJ(0, 'south', `thrusts the staff forward at chest height, only the leaves at the staff head glow faintly, the body and robe keep their own colours in every frame with no glow on them, draws the staff back upright, ${KEEP}`), 4, 'druid-attack-south-r2'));
const FL = `a small flinch as if struck from the side it faces: the head and shoulders rock back by a pixel and return, the feet stay planted, the hands and everything they hold stay exactly where they are in every frame, nothing appears in or vanishes from the hands, it keeps facing the same way, the same colours throughout, nothing else appears in the frame`;
tasks.push(() => job('b44-banded-pikeman-hit-east-r2', '/objects/fd5d913f-f372-41a2-b45b-098b375b3570/animations', { ...OBJ(0, 'east', FL), frame_count: 6 }, 4, 'b44-banded-pikeman-hit-east-r2'));
tasks.push(() => job('b44-bannerman-hit-east-r2', '/objects/371d7c5c-7a9f-4cea-a4e1-6bb261a677ec/animations', { ...OBJ(0, 'east', FL + ', the banner stays a cloth banner on its pole'), frame_count: 6 }, 4, 'b44-bannerman-hit-east-r2'));
tasks.push(() => job('b44-gatekeeper-hit-east-r2', '/objects/4c759eff-7552-4819-b879-eba410501c20/animations', { ...OBJ(0, 'east', FL), frame_count: 6 }, 4, 'b44-gatekeeper-hit-east-r2'));
const q = [...tasks]; await Promise.all(Array.from({ length: 5 }, async () => { while (q.length) await q.shift()(); }));
note.balance_after_all = (await balance()).gens; flush();
console.log('done', note.balance_after_all, Object.entries(note.calls).filter(([, v]) => v.error).map(([k, v]) => k + ': ' + v.error).join(' | '));
