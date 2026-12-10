// pick.mjs <set> <id> <facing> <batch> <roll> [lay] ... (0 gens): appends kept rolls to tools/world-art/clip-picks-2026-12-09.mjs.
// args in groups of 6: set id facing batch roll lay (lay: H = 0 1 2 3 4, B = 0 1 2 1 0, T = 0 1 2 3 2).
import { readFileSync, writeFileSync } from 'node:fs';
const P = new URL('../../../../tools/world-art/clip-picks-2026-12-09.mjs', import.meta.url);
const NAME = { s: 'south', e: 'east', n: 'north', w: 'west', se: 'south-east', sw: 'south-west', ne: 'north-east', nw: 'north-west' };
const LAY = { H: '[0, 1, 2, 3, 4]', B: '[0, 1, 2, 1, 0]', T: '[0, 1, 2, 3, 2]' };
const a = process.argv.slice(2), add = [];
let s = readFileSync(P, 'utf8');
for (let i = 0; i < a.length; i += 6) {
  const [set, id, f, b, r, l] = a.slice(i, i + 6);
  if (s.includes(`'${id}', 'hit', '${f}'`)) { console.error('already', id, f); continue; }
  add.push(`  ['${set}', '${id}', 'hit', '${f}', '${b}/${id}/${NAME[f]}-r${r}', ${LAY[l]}],`);
}
s = s.replace(/\]\);\s*$/, add.join('\n') + '\n]);\n');
writeFileSync(P, s); console.log('added', add.length);
