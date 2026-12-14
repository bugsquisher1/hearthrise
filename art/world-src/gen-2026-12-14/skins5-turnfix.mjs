// skins5-turnfix.mjs <skin> <round> <version/clip/facing>...: single-facing re-rolls for clips that turned to face the viewer on back
// views (or failed otherwise), written to <version>/<clip>-fix/<facing>; adds a back-to-viewer clause for n/ne/nw.
import { readFileSync, writeFileSync } from 'node:fs';
const [skin, round, ...items] = process.argv.slice(2); const dir = process.env.SKDIR || `skins5/${skin}`, base = JSON.parse(readFileSync(`${dir}/spec-clips.json`, 'utf8')).jobs, J = {};
const note = JSON.parse(readFileSync(`${dir}/note.json`, 'utf8')).calls;
for (const it of items) { const [v, c, d] = it.split('/'); const key = Object.keys(note).filter((k) => k.startsWith(`${v}-${c}`) && note[k].object !== undefined || k === `${v}-${c}`).pop() || `${v}-${c}`;
  const j0 = Object.values(base).find((j) => j.out === `${v}/${c}`); const id = note[`${v}-body-r2`]?.object || note[`${v}-body`].object;
  const who = process.env.SHE ? 'her' : 'his', back = (/north/.test(d) ? `, seen from behind with ${who} back to the viewer the whole time, never turning around` : '') + (process.env.EXTRA || '');
  J[`${v}-${c}-fix${round}-${d}`] = { path: `/objects/${id}/animations`, max: 2, out: `${v}/${c}-fix/${d}`, body: { ...(j0 ? j0.body : {}), mode: 'v3', directions: [d], frame_count: c === 'hit' ? 6 : 8, keep_first_frame: true, animation_description: ((j0 && j0.body.animation_description) || '') .replace(', it keeps facing', back + ', no flash, no glow burst, it keeps facing') } }; }
writeFileSync(`${dir}/spec-turnfix${round}.json`, JSON.stringify({ conc: 2, jobs: J }, null, 1)); console.log(skin, Object.keys(J).length);
