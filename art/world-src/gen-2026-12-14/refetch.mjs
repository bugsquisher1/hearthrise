// refetch.mjs <note.json> <outdir> (0 gens): re-reads finished background jobs in a note and saves each call's frames to <outdir>/<key>/rot.
import { poll, bytes, save, join } from './plx.mjs'; import { readFileSync } from 'node:fs';
const [nf, OUT] = process.argv.slice(2); const n = JSON.parse(readFileSync(nf, 'utf8'));
for (const [k, c] of Object.entries(n.calls)) for (const [, id] of c.jobs || []) {
  const jr = await poll(`/background-jobs/${id}`, (x) => /completed|failed|error/i.test(x.status), { every: 3000, max: 60000 }); const lr = jr.last_response || {}; let i = 0;
  if (lr.storage_urls) for (const u of Object.entries(lr.storage_urls).sort((a, b) => +a[0].split('_').pop() - +b[0].split('_').pop()).map((e) => e[1]).flat()) if (typeof u === 'string') save(join(OUT, k, 'rot', `c${String(i++).padStart(2, '0')}.png`), await bytes(u));
  console.log(k, i); }
