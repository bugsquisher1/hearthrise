// art/world-src/gen-2026-12-09/m-hits/plan.mjs (0 gens): lane/art-gen-1209-monsters. Lists every flinch (hit) facing the open grounds
// Mill Cellar through Krell's Hold do not draw yet and writes a d3run spec that rolls each one on the body's own PixelLab object
// (v3, one direction a call, so each facing is its own roll). node plan.mjs <rolls> [--only id,id] [--facings s,se] > spec.json
import { readFileSync, readdirSync } from 'node:fs';
const R = new URL('../../../../', import.meta.url);
const G = await import(new URL('src/data/hunt-grounds.js', R));
const A = await import(new URL('src/data/monster-art.js', R));
const GROUNDS = process.env.GROUNDS ? process.env.GROUNDS.split(',') : ['mill_cellar', 'millrace_sewer', 'meadowbrook_thicket', 'coppercap_warrens', 'mosslight_glade', 'wickstead', 'hasks_ford', 'krells_hold'];
const NAME = { s: 'south', e: 'east', n: 'north', w: 'west', se: 'south-east', sw: 'south-west', ne: 'north-east', nw: 'north-west' };
const SKIP = new Set(['rat:n', 'rat:ne', 'rat:nw']);    // the rat's north recoil is the engine's (hunt-scene SC-15, tests/hunt-clips HC-1/2 need no flinch within one step of north); its ne/nw rolls (b1) are kept unused
export const ACTION = 'flinches from a blow: the whole body jolts back one pixel and dips, then settles back into its stance. It does not turn: head and body face exactly the same way on every frame. Feet stay planted, hands and weapon stay where they are, the same colours throughout, nothing else appears in the frame';
/* the sample's read (sample/, 2026-12-09): the pikeman lowered his spear level and the slime grew legs, so those bodies name what holds */
const HOLD = { banded_pikeman: ' The spear stays upright in the hand, it never tips or lowers.', bannerman: ' The banner pole stays upright in the hand.',
  wight: ' The arms and anything held stay where they are.', fordsunk: ' The arms and anything held stay where they are.',
  slime: ' It is a legless blob of jelly: it squashes a little flatter and wobbles back, no legs or arms ever appear.',
  sump_slime: ' It is a legless blob of jelly: it squashes a little flatter and wobbles back, no legs or arms ever appear.',
  goblin_skulker: ' The dagger hand stays still at its side.', turncoat: ' The sword arm stays down, the sword never lifts.' };
const idx = {};
for (const set of readdirSync(new URL('art/world', R))) { try { for (const f of readdirSync(new URL(`art/world/${set}`, R))) if (f.endsWith('.json')) (idx[f.slice(0, -5)] ||= []).push(set); } catch {} }
export function missing() {
  const out = [], seen = new Set();
  for (const g of GROUNDS) {
    const m = G.monstersOn(G.OPEN_GROUNDS[g]);
    for (const id of (m instanceof Map ? [...m.keys()] : [...m])) {
      const s = A.HUNT_ART_ALIAS[id] || id; if (seen.has(s)) continue; seen.add(s);
      const set = idx[s][0], j = JSON.parse(readFileSync(new URL(`art/world/${set}/${s}.json`, R)));
      const hit = j.anims.find((a) => a.name === 'hit'), obj = /^[0-9a-f-]{36}$/.test(j.pixellab?.object || '') ? j.pixellab.object : null;
      const facings = Object.keys(NAME).filter((f) => !(hit && hit.dirs[f]) && !SKIP.has(`${s}:${f}`));
      if (facings.length) out.push({ ground: g, set, id: s, object: obj, facings });
    }
  }
  return out;
}
if (process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop())) {
  const a = process.argv.slice(2), rolls = Number(a[0] || 1);
  const only = a.includes('--only') ? new Set(a[a.indexOf('--only') + 1].split(',')) : null;
  const fac = a.includes('--facings') ? new Set(a[a.indexOf('--facings') + 1].split(',')) : null;
  const first = a.includes('--first') ? new Set(a[a.indexOf('--first') + 1].split(',').map(Number)) : null;
  const jobs = {};
  for (const m of missing()) {
    if (only && !only.has(m.id)) continue;
    for (const f of m.facings) {
      if (fac && !fac.has(f)) continue;
      /* a body with no PixelLab object (the hunt-sim ports) rolls from its shipped idle frame 0, cut by gen-2026-12-05/d5-stills.mjs into stills/ */
      for (let r = 1; r <= rolls; r++) jobs[`${m.id}-${f}-r${r}`] = m.object
        ? { path: `/objects/${m.object}/animations`, max: 4, out: `${m.id}/${NAME[f]}-r${r}`,
          body: { mode: 'v3', animation_description: ACTION + (HOLD[m.id] || ""), directions: [NAME[f]], frame_count: 6, keep_first_frame: true, display_name: `hit-1209-r${r}` } }
        : { path: '/animate-with-text-v3', max: 4, out: `${m.id}/${NAME[f]}-r${r}`,
          body: { first_frame: { $file: `stills/${m.id}/${NAME[f]}.png` }, action: ACTION + (HOLD[m.id] || ""), frame_count: 6, no_background: true } };
    }
  }
  console.log(JSON.stringify({ conc: 12, jobs }, null, 1));
}
