// node moves.mjs <who> <rot|clips> [clip,clip] : the moves of one creature from moves.json. rot turns its picked standing picture to eight facings; clips draws one
// short clip a facing from those stills. A job already paid for is fetched again, never posted twice (moves/<who>/jobs.json). Reads the balance before every post.
import { call, poll, get, balance, bytes, palette, save, b64png } from './plx.mjs';
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const [who, step, only] = process.argv.slice(2), M = JSON.parse(readFileSync('moves.json', 'utf8')), W = M.who[who], pal = palette();
const FACE = ['south', 'south-east', 'east', 'north-east', 'north', 'north-west', 'west', 'south-west'], D = `moves/${who}`, NOTE = `${D}/jobs.json`;
mkdirSync(D, { recursive: true });
const note = existsSync(NOTE) ? JSON.parse(readFileSync(NOTE, 'utf8')) : {}, keep = () => writeFileSync(NOTE, JSON.stringify(note, null, 1) + '\n');
const img = (file) => ({ type: 'base64', base64: b64png(file), format: 'png' });
const over = (j) => /completed|failed|error/i.test(j.status);
const before = await balance();
if (step === 'rot') {
  if (!note.rot) {
    const r = await call('/create-object-pro-flash', { first_frame: img(W.still), description: W.words, name: `${who} dec25`, view: 'high top-down', first_frame_direction: 'south', seed: W.seed, target_palette: { colors: pal.colors, name: pal.id }, n_directions: 8 }, 20);
    if (!r.ok) throw new Error(r.status + ' ' + r.error);
    note.rot = { object: r.res.object_id || r.res.id, job: r.res.background_job_id, words: W.words, seed: W.seed }; keep();
  }
  if (note.rot.job) note.rot.usage = (await poll('/background-jobs/' + note.rot.job, over)).usage?.generations;
  const o = await poll('/objects/' + note.rot.object, (x) => Object.values(x.rotation_urls || {}).filter((u) => typeof u === 'string').length === 8);
  for (const [f, u] of Object.entries(o.rotation_urls)) save(`${D}/rot/${f}.png`, await bytes(u));
  keep();
} else {
  const jobs = [];
  for (const [clip, c] of Object.entries({ ...M.clips, ...W.clips })) if (!only || only.split(',').includes(clip)) for (const f of FACE) if (!existsSync(`${D}/${clip}/${f}/0.png`)) jobs.push([clip, c, f]);
  await Promise.all(Array.from({ length: 6 }, async () => { while (jobs.length) {
    const [clip, c, f] = jobs.shift(), key = `${clip} ${f}`;
    try {
      if (!note[key]) {
        const turn = /north/.test(f) ? ' Seen from behind the whole time, its face never shows.' : f === 'east' || f === 'west' ? ' Side-on in profile the whole time.' : '';
        const r = await call('/animate-with-text-v3', { first_frame: img(`${D}/rot/${f}.png`), action: (W.act?.[clip] || c.action) + turn + ' ' + M.keep, frame_count: c.n, no_background: true, seed: W.seed }, 6);
        if (!r.ok) throw new Error(r.status + ' ' + r.error);
        note[key] = { job: r.res.background_job_id }; keep();
      }
      const j = await poll('/background-jobs/' + note[key].job, over, { every: 4000 });
      note[key].usage = j.usage?.generations; keep();
      const ims = j.last_response?.images || [];
      if (!ims.length) throw new Error(j.status + ' no pictures');
      for (let i = ims.length - 1; i >= 0; i--) save(`${D}/${clip}/${f}/${i}.png`, Buffer.from(ims[i].base64.replace(/^data:[^,]*,/, ''), 'base64'));
    } catch (e) { console.log(who, key, String(e.message).slice(0, 200)); if (/STOP/.test(e.message)) jobs.length = 0; }
  } }));
}
console.log(who, step, only || '', 'drawings', before.gens, '->', (await balance()).gens);
