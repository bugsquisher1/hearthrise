// b2-assemble.mjs <id> <clean dir> <out dir> <picks.json> (0 gens): writes a fresh final folder per body. picks: { "clip/facing": {src, frames} |
// {flinch:true} }; anything not listed is copied whole from the clean dir; deaths drop frame 8 (the end pose that drifts colour).
import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync, copyFileSync } from 'node:fs';
import { join } from './plx.mjs'; import { execFileSync } from 'node:child_process';
const [id, clean, out, pj] = process.argv.slice(2); const P = existsSync(pj) ? JSON.parse(readFileSync(pj, 'utf8')) : {};
if (existsSync(out)) { console.error('out exists, pick a fresh folder'); process.exit(1); }
const F = ['south', 'east', 'north', 'west', 'south-east', 'south-west', 'north-east', 'north-west'];
const rot = `b2-bodies/${id}/rot`; mkdirSync(join(out, 'rot'), { recursive: true }); for (const f of F) copyFileSync(join(rot, f + '.png'), join(out, 'rot', f + '.png'));
for (const c of ['idle', 'walk', 'attack', 'hit', 'death']) for (const f of F) {
  const k = `${c}/${f}`, o = join(out, c, f); const p = P[k];
  if (p?.flinch) { execFileSync('node', ['script-clip.mjs', 'flinch', join(rot, f + '.png'), f, o]); continue; }
  const src = p?.src || join(clean, c, f); mkdirSync(o, { recursive: true });
  let fr = p?.frames || readdirSync(src).filter((x) => /^\d+\.png$/.test(x)).map((x) => parseInt(x)).sort((a, b) => a - b);
  if (c === 'death' && !p?.frames) fr = fr.filter((i) => i < 8);
  fr.forEach((i, n) => copyFileSync(join(src, i + '.png'), join(o, n + '.png')));
}
copyFileSync(join(out, 'death', 'south', '7.png'), join(out, 'dead.png')); console.log(out);
