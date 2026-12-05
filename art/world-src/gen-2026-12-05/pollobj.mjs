import { get, poll } from './plx.mjs';
const [kind, id] = process.argv.slice(2);
const p = kind === 'job' ? `/background-jobs/${id}` : `/objects/${id}`;
const j = await poll(p, (j) => !/queued|processing|pending|running|generating/i.test(JSON.stringify(j.status ?? j.state ?? '')), { every: 8000 });
console.log(JSON.stringify(j, (k, v) => (typeof v === 'string' && v.length > 300 ? v.slice(0, 120) + '…' : v), 1).slice(0, 4000));
