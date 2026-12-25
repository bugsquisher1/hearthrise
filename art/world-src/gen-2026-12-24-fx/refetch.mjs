// node refetch.mjs <tag> : every job of that tag in jobs.log, fetched again (free)
import { readFileSync } from 'node:fs'; import { take } from './get.mjs';
for (const l of readFileSync('jobs.log', 'utf8').trim().split('\n').map((x) => x.split(' '))) if (l[1] === process.argv[2]) { const r = await take(l[0], l[1], l[2]); console.log(r.id, r.canvas.w + 'x' + r.canvas.h, r.frames, r.got.join(), r.message); }
