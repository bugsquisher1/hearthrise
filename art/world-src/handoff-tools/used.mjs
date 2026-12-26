// node used.mjs root id... : prints the raw folders each row lays (relative to root)
import { existsSync, readdirSync } from 'node:fs'; import { join } from 'node:path';
const [root, ...ids] = process.argv.slice(2), { PICKS } = await import(join(root, 'tools/world-art/first-grounds-picks-2026-12-25.mjs'));
const M = 'art/world-src/gen-2026-12-25-icons/moves', NAME = { s: 'south', e: 'east', n: 'north', w: 'west', se: 'south-east', sw: 'south-west', ne: 'north-east', nw: 'north-west' };
const out = new Set();
for (const id of ids) { const row = PICKS[id], F = Object.keys(NAME);
  const folder = (c, d, t) => join(M, row.from, c + (t > 1 ? '.' + t : ''), NAME[d]);
  const dirOf = (c, d) => folder(c, d, row.takes?.[c]?.[d] ?? row.takes?.[c]?.all ?? (row.newest ? [8, 7, 6, 5, 4, 3, 2].find((n) => existsSync(join(root, folder(c, d, n)))) : 1) ?? 1);
  for (const c of ['idle', 'walk', 'attack', 'death', 'hit', ...(row.extra || [])]) for (const d of F) { if (row.mirror?.[c]?.[d] || row.turn?.[c]?.[d]) continue; out.add(dirOf(row.swap?.[c]?.[d] || c, d)); }
  for (const d of F) out.add(dirOf('idle', d));
  for (const f of ['jobs.json', 'mark.json', 'rot']) if (existsSync(join(root, M, row.from, f))) out.add(join(M, row.from, f)); }
for (const x of out) if (existsSync(join(root, x))) console.log(x);
