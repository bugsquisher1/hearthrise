// skins5-pick.mjs <skin>: the accepted clip dir per version/clip/facing (clean frames; a fix dir overrides the first roll), plus
// import-list rows (set 'skins5 (candidate)', id skin_<skin>_<version>). Fixes are listed in skins5/<skin>/fixes.json as
// { "<version>/<clip>/<facing>": "<dir under clean>" }.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
export const VERS = ['sword', 'twohand', 'bow', 'staff']; export const D8 = ['south', 'south-west', 'west', 'north-west', 'north', 'north-east', 'east', 'south-east'];
export function src(skin, v, c, d) { const fx = existsSync(`skins5/${skin}/fixes.json`) ? JSON.parse(readFileSync(`skins5/${skin}/fixes.json`, 'utf8')) : {}; const k = `${v}/${c}/${d}`; return `skins5/${skin}/clean/${fx[k] || k}`; }
if ((process.argv[1] || '').endsWith('skins5-pick.mjs')) { const skin = process.argv[2]; const L = JSON.parse(readFileSync('import-list.json', 'utf8')); L.rows = L.rows.filter((r) => !(r.id || '').startsWith(`skin_${skin}_`)); const SF = { s: 'south', sw: 'south-west', w: 'west', nw: 'north-west', n: 'north', ne: 'north-east', e: 'east', se: 'south-east' }; const notes = existsSync(`skins5/${skin}/verdicts.json`) ? JSON.parse(readFileSync(`skins5/${skin}/verdicts.json`, 'utf8')) : {};
  for (const v of VERS) for (const c of ['idle', 'walk', 'attack', 'hit', 'death']) for (const [f, d] of Object.entries(SF)) { if (c === 'death' && !['south', 'west', 'north', 'east'].includes(d)) continue; const s = src(skin, v, c, d); if (!existsSync(s)) continue; const k = `${v}/${c}/${d}`;
    L.rows.push({ set: 'skins5 (candidate)', id: `skin_${skin}_${v}`, clip: c, facing: f, source: `art/world-src/gen-2026-12-14/${s}/`, verdict: (notes[k] && notes[k][0]) || 'pass', reason: (notes[k] && notes[k][1]) || '', use: 'candidate only, not wired' }); }
  writeFileSync('import-list.json', JSON.stringify(L, null, 1)); console.log(skin, L.rows.filter((r) => r.id.startsWith(`skin_${skin}_`)).length, 'rows'); }
