// node moves.mjs <who> <rot|clips> [clip,clip] [take] [facing,facing] : the moves of one creature from moves.json. rot turns its picked standing picture to eight facings; clips draws one
// short clip a facing from those stills. A job already paid for is fetched again, never posted twice (moves/<who>/jobs.json). Reads the balance before every post.
import { call, poll, get, balance, bytes, palette, save, b64png, decodePNG, encodePNG, createImage } from './plx.mjs';
import { existsSync, readFileSync, writeFileSync, mkdirSync, readdirSync, renameSync } from 'node:fs';
const [who, step, only, take, facing] = process.argv.slice(2), T = take ? '.' + take : '', M = JSON.parse(readFileSync('moves.json', 'utf8')), W = M.who[who], pal = palette();
const FACE = ['south', 'south-east', 'east', 'north-east', 'north', 'north-west', 'west', 'south-west'], D = `moves/${who}`, NOTE = `${D}/jobs.json`;
mkdirSync(D, { recursive: true });
const note = existsSync(NOTE) ? JSON.parse(readFileSync(NOTE, 'utf8')) : {}, keep = () => writeFileSync(NOTE, JSON.stringify(note, null, 1) + '\n');
const img = (file) => ({ type: 'base64', base64: b64png(file), format: 'png' });
/** A still on a bigger canvas (`canvas` in moves.json), so a raised weapon, a rear-up or a fall is never cut at the picture's edge: a quarter of the added rows under the feet. */
const roomy = (file) => {
  if (!W.canvas) return img(file);
  const a = decodePNG(readFileSync(file)), out = createImage(W.canvas, W.canvas), dx = (W.canvas - a.width) >> 1, dy = Math.round((W.canvas - a.height) * 0.75);
  for (let y = 0; y < a.height; y++) out.data.set(a.data.subarray(y * a.width * 4, (y + 1) * a.width * 4), ((y + dy) * W.canvas + dx) * 4);
  return { type: 'base64', base64: encodePNG(out).toString('base64'), format: 'png' };
};
/** A clip's first picture: the facing's still, or (`from`) the last frame of a clip drawn before it, this take's own when there is one, so a strike starts where the wind-up ended. */
const start = (c, f) => {
  if (!c.from) return roomy(`${D}/rot/${f}.png`);
  const dir = existsSync(`${D}/${c.from}${T}/${f}/0.png`) ? `${D}/${c.from}${T}/${f}` : `${D}/${c.from}/${f}`, last = readdirSync(dir).filter((x) => /^\d+\.png$/.test(x)).map((x) => parseInt(x, 10)).sort((a, b) => b - a)[0];
  return img(`${dir}/${last}.png`);
};
// rot with a take: a new turn on a new seed; the turn before it is kept as rot.old<take>.
const SEED = W.seed + (step === 'rot' ? 100 * (Number(take) || 0) : 0);
if (step === 'rot' && take && note.rot && note.rot.seed !== SEED) { renameSync(`${D}/rot`, `${D}/rot.old${take}`); note['rot.old' + take] = note.rot; delete note.rot; keep(); }
// Learned on the first ten: a strike likes to flash or spit light, and a death seen from behind likes to stay on its feet.
const ALSO = { attack: ' It keeps its own colors in every frame and the air around it stays empty.', death: ' By the end its whole body has sunk to the ground and lies low and flat.' };
const over = (j) => /completed|failed|error/i.test(j.status);
const before = await balance();
if (step === 'rot' && W.dir && (W.dir !== 'south' || process.env.TURN === 'v3')) {
  // create-object-pro-flash takes only a picture that faces south (422 otherwise). A picture drawn at an angle goes to generate-8-rotations-v3, whose eight frames start
  // at `dir` and run on in FACE's order.
  if (!note.rot) {
    const r = await call('/generate-8-rotations-v3', { first_frame: img(W.still), first_frame_direction: W.dir, description: W.words, no_background: true, seed: SEED }, 20);
    if (!r.ok) throw new Error(r.status + ' ' + r.error);
    note.rot = { job: r.res.background_job_id, dir: W.dir, words: W.words, seed: SEED }; keep();
  }
  const j = await poll('/background-jobs/' + note.rot.job, over), ims = j.last_response?.images || [];
  note.rot.usage = j.usage?.generations; keep();
  if (ims.length !== 8) throw new Error(`${j.status}, ${ims.length} facings`);
  ims.forEach((im, i) => save(`${D}/rot/${FACE[(FACE.indexOf(W.dir) + i) % 8]}.png`, Buffer.from(im.base64.replace(/^data:[^,]*,/, ''), 'base64')));
} else if (step === 'rot') {
  if (!note.rot) {
    const r = await call('/create-object-pro-flash', { first_frame: img(W.still), description: W.words, name: `${who} dec25`, view: 'high top-down', first_frame_direction: W.dir || 'south', seed: SEED, target_palette: { colors: pal.colors, name: pal.id }, n_directions: 8 }, 20);
    if (!r.ok) throw new Error(r.status + ' ' + r.error);
    note.rot = { object: r.res.object_id || r.res.id, job: r.res.background_job_id, words: W.words, seed: SEED }; keep();
  }
  if (note.rot.job) note.rot.usage = (await poll('/background-jobs/' + note.rot.job, over)).usage?.generations;
  const o = await poll('/objects/' + note.rot.object, (x) => Object.values(x.rotation_urls || {}).filter((u) => typeof u === 'string').length === 8);
  for (const [f, u] of Object.entries(o.rotation_urls)) save(`${D}/rot/${f}.png`, await bytes(u));
  keep();
} else {
  const jobs = [];
  for (const [clip, c] of Object.entries({ ...M.clips, ...W.clips })) if (only ? only.split(',').includes(clip) : !c.from) for (const f of facing ? facing.split(',') : FACE) if (!existsSync(`${D}/${clip}${T}/${f}/0.png`)) jobs.push([clip, c, f]);
  await Promise.all(Array.from({ length: 6 }, async () => { while (jobs.length) {
    const [clip, c, f] = jobs.shift(), key = `${clip}${T} ${f}`;
    try {
      if (!note[key]) {
        const turn = /north/.test(f) ? ' Seen from behind the whole time, its face never shows.' : f === 'east' || f === 'west' ? ' Side-on in profile the whole time.' : '';
        const r = await call('/animate-with-text-v3', { first_frame: start(c, f), action: (W.turned?.[clip]?.[f] || W.act?.[clip] || c.action) + turn + (W.turned?.[clip]?.[f] ? '' : ALSO[clip] || '') + ' ' + M.keep, frame_count: c.n, no_background: true, seed: W.seed + 100 * (Number(take) || 0) }, 12);
        if (!r.ok) throw new Error(r.status + ' ' + r.error);
        note[key] = { job: r.res.background_job_id }; keep();
      }
      const j = await poll('/background-jobs/' + note[key].job, over, { every: 4000 });
      note[key].usage = j.usage?.generations; keep();
      const ims = j.last_response?.images || [];
      if (!ims.length) throw new Error(j.status + ' no pictures');
      for (let i = ims.length - 1; i >= 0; i--) save(`${D}/${clip}${T}/${f}/${i}.png`, Buffer.from(ims[i].base64.replace(/^data:[^,]*,/, ''), 'base64'));
    } catch (e) { console.log(who, key, String(e.message).slice(0, 200)); if (/STOP/.test(e.message)) jobs.length = 0; }
  } }));
}
console.log(who, step, only || '', 'drawings', before.gens, '->', (await balance()).gens);
