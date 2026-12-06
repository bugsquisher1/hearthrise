// brief 45 row 1: the slime sample object e1d792c5 (1 direction) -> 8 directions by expand-rotations, read before keep.
import { call, poll, get, balance, bytes, save, join } from './plx.mjs';
import { writeFileSync, existsSync, readFileSync } from 'node:fs';
const OBJ = 'e1d792c5-dc6f-40c9-bf6d-9e1fc1c93531', OUT = 'd2-b45', NF = join(OUT, 'note.json');
const note = existsSync(NF) ? JSON.parse(readFileSync(NF, 'utf8')) : { object: OBJ, calls: {} };
const r = await call(`/objects/${OBJ}/expand-rotations`, { existing_direction: 'south', description: 'a low dark green jelly creature with no face, a rat skull and small bones suspended inside it, a wet pale highlight on its upper left' }, 25);
if (!r.ok) { console.log(r.status, r.error); process.exit(1); }
note.calls.expand = { res: r.res, balance_before: r.before.gens, balance_after_submit: (await balance()).gens };
writeFileSync(NF, JSON.stringify(note, null, 1));
const o = await poll(`/objects/${OBJ}`, (o) => !/expanding|queued|processing/i.test(o.status), { every: 8000, max: 1500000 });
note.calls.expand.status = o.status; note.calls.expand.balance_after = (await balance()).gens;
const rev = o.expansion_review; writeFileSync(join(OUT, 'review.json'), JSON.stringify(rev, (k, v) => (typeof v === 'string' && v.length > 300 ? v.slice(0, 80) + '…' : v), 1));
const urls = rev?.rotation_urls || rev?.directions || rev?.storage_urls || {};
for (const [d, u] of Object.entries(urls)) if (typeof u === 'string') save(join(OUT, 'rot', d + '.png'), await bytes(u));
writeFileSync(NF, JSON.stringify(note, null, 1)); console.log(o.status, Object.keys(urls), note.calls.expand.balance_after);
