// node fetchjob.mjs <job id> <out dir> : saves every frame of a finished job as <out>/cNN.png
import { get, bytes, save, join } from './plx.mjs';
const [id, out] = process.argv.slice(2);
const j = await get(`/background-jobs/${id}`);
const u = j.last_response?.storage_urls || {};
const keys = Object.keys(u).sort((a, b) => +a.split('_').pop() - +b.split('_').pop());
for (const k of keys) save(join(out, 'c' + String(k.split('_').pop()).padStart(2, '0') + '.png'), await bytes(u[k]));
console.log(keys.length, 'frames ->', out, 'usage', JSON.stringify(j.usage));
