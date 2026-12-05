// node edit-flash.mjs <src.png> <out.png> <notefile> <name> "<description>" : one /edit-image-pro-flash, balance before/after
import { call, poll, balance, bytes, save } from './plx.mjs';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
const [src, out, nf, name, description] = process.argv.slice(2);
const note = existsSync(nf) ? JSON.parse(readFileSync(nf, 'utf8')) : { calls: {} };
const r = await call('/edit-image-pro-flash', { image: { type: 'base64', base64: readFileSync(src).toString('base64'), format: 'png' }, method: 'text', description, no_background: true }, 10);
if (!r.ok) { console.log(r.status, r.error); process.exit(1); }
const after = await balance(); if (after.usd !== 0) throw new Error('STOP: paid credits moved');
const j = await poll(`/background-jobs/${r.res.background_job_id}`, (j) => /completed|failed|error/i.test(j.status), { every: 5000 });
const lr = j.last_response || {};
const im = lr.images?.[0] || lr.image;
if (im?.base64) save(out, Buffer.from(im.base64, 'base64')); else if (lr.image_url) save(out, await bytes(lr.image_url)); else console.log('keys', Object.keys(lr));
note.calls[name] = { tool: 'edit-image-pro-flash', src, description, job: r.res.background_job_id, status: j.status, usage: j.usage?.generations, balance_before: r.before.gens, balance_after: (await balance()).gens };
writeFileSync(nf, JSON.stringify(note, null, 1)); console.log(name, j.status, j.usage, '->', out);
