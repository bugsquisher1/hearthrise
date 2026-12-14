// ward3-rows.mjs <key> <id> <weapon match> <overrides.json|-> (0 gens): appends a prestige look's rows to import-list.json: the 8-facing body
// and each clip facing, with source = ward3-clean/<key>/<clip>/<facing>[override], all marked as shop looks.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
const [key, id, match, ov] = process.argv.slice(2); const O = ov && ov !== '-' ? JSON.parse(ov) : {};
const L = JSON.parse(readFileSync('import-list.json', 'utf8')); const P = 'art/world-src/gen-2026-12-14/'; const D = { s: 'south', e: 'east', n: 'north', w: 'west', se: 'south-east', sw: 'south-west', ne: 'north-east', nw: 'north-west' };
const use = 'shop wardrobe look, prestige (owner, 2026-12-14: "dude i love all of those!"; hero size, bold redraw)';
L.rows = L.rows.filter((r) => r.id !== id);
L.rows.push({ set: 'wardrobe (candidate, prestige)', id, clip: 'still', source: P + `ward3-bold/obj/${key}/rot64`, verdict: 'pass', reason: 'bold redraw at hero size, 8 facings; weapon class matches ' + match, use });
for (const c of ['idle', 'walk', 'attack', 'hit', 'death']) for (const f in D) { if (c === 'death' && f.length > 1) continue; const o = O[c + '/' + f] || {};
  const src = o.src || `ward3-clean/${key}/${c}/${D[f]}`; if (!existsSync(src)) throw new Error('missing ' + src);
  L.rows.push({ set: 'wardrobe (candidate, prestige)', id, clip: c, facing: f, source: P + src, verdict: o.verdict || 'pass', reason: o.reason || (c === 'death' ? 'falls back and lies still' : c === 'idle' || c === 'walk' ? 'weapon lowered at rest; reads at x2' : 'reads at x2'), use }); }
writeFileSync('import-list.json', JSON.stringify(L, null, 1)); console.log(id, L.rows.length);
