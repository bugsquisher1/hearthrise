// ward3-sword-apply.mjs (0 gens): writes rigid-sword idle and walk clips (ward3-sword.mjs) for the sword looks into
// ward3-clean/<key>/<clip>-rigid/<facing>/<i>.png and points their import-list rows there (old source kept in row.source_prev).
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs'; import { clip, FAC } from './ward3-fx-lib.mjs'; import { rigidClip, HELD, SWING } from './ward3-sword.mjs'; import { encodePNG } from './plx.mjs';
const L = JSON.parse(readFileSync('import-list.json', 'utf8')); const keys = process.argv.slice(2); let n = 0;
for (const k of keys) for (const c of ['idle', 'walk']) { SWING.walk = k === 'hold_captain' ? 5 * Math.PI / 180 : Math.PI; // owner: the swing limit is for the captain only
   for (const f in FAC) { if (['n', 'ne', 'nw'].includes(f)) continue; // back views: the blade is mostly hidden and the finder grabs the pauldron
  const F = clip(k, c, f); if (!F) continue; const G = rigidClip(F, k, null, c); const d = `ward3-clean/${k}/${c}-rigid/${FAC[f]}`; mkdirSync(d, { recursive: true }); G.forEach((im, i) => writeFileSync(`${d}/${i}.png`, encodePNG(im)));
  const r = L.rows.find((r) => r.id === 'outfit_' + k && r.clip === c && r.facing === f); if (!r.source_prev) r.source_prev = r.source; r.source = r.source_prev.replace(/ward3-clean\/[^/]+\/[^/]+\/[^/]+\/?$/, '') && `art/world-src/gen-2026-12-14/${d}/`; r.reason = (r.reason || '') + ' | sword made rigid by script (ward3-sword)'; n++; } }
writeFileSync('import-list.json', JSON.stringify(L, null, 1)); console.log(n, 'clips; idle frames held', HELD.n);
