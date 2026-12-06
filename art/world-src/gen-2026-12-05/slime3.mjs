// recovery + completion for the slime clips: slime2 submitted 28 direction jobs at once and the account's 20-job limit refused
// some (null job ids, not billed). This reads what the object holds, re-asks only the missing directions on the same group, one
// call at a time, then saves every clip from the object.
import { call, poll, get, balance, bytes, save, join } from './plx.mjs';
import { writeFileSync, existsSync, readFileSync } from 'node:fs';
const OBJ = 'e1d792c5-dc6f-40c9-bf6d-9e1fc1c93531', OUT = 'd2-b45', NF = join(OUT, 'note.json');
const note = JSON.parse(readFileSync(NF, 'utf8')); const flush = () => writeFileSync(NF, JSON.stringify(note, null, 1));
const ALL = ['south', 'south-west', 'west', 'north-west', 'north', 'north-east', 'east', 'south-east'];
const END = 'the same colours throughout, nothing else appears in the frame';
const WANT = {
  idle: [`the slime sitting in place with its base flat on the floor and never lifting, only breathing: the whole jelly slowly swells a little taller and settles back, the skull and bones inside drift by a pixel, ${END}`, ALL, 8],
  walk: ['the slime creeps forward', ALL, 6], attack: ['the slime rears up tall', ALL, 6], hit: ['the slime is struck from the side', ['east', 'north', 'west', 'north-east'], 6] };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const busy = (a) => (a.directions || []).some((d) => !(d.storage_urls?.frames?.length));
for (let i = 0; i < 40; i++) { const o = await get(`/objects/${OBJ}`); if (!(o.animations || []).some(busy)) break; await sleep(10000); }
for (const [key, [desc, dirs, fc]] of Object.entries(WANT)) {
  let o = await get(`/objects/${OBJ}`); let a = (o.animations || []).find((x) => (x.description || '').startsWith(desc.slice(0, 25)));
  const have = new Set((a?.directions || []).filter((d) => d.storage_urls?.frames?.length).map((d) => d.direction));
  const miss = dirs.filter((d) => !have.has(d));
  if (miss.length) {
    const body = a ? { mode: 'v3', animation_group_id: a.animation_group_id, directions: miss, frame_count: fc, keep_first_frame: true } : { mode: 'v3', animation_description: desc, directions: miss, frame_count: fc, keep_first_frame: true };
    const r = await call(`/objects/${OBJ}/animations`, body, 10);
    (note.calls[key] ||= {}).refill = r.ok ? { dirs: miss, group: r.res.animation_group_id, refused: r.res.submissions.filter((s) => !s.background_job_id).map((s) => s.direction), balance_before: r.before.gens } : { error: r.error.slice(0, 300) };
    flush();
    if (r.ok) for (const s of r.res.submissions) if (s.background_job_id) await poll(`/background-jobs/${s.background_job_id}`, (j) => /completed|failed|error/i.test(j.status), { every: 6000 });
  }
}
// death: the dead pose, then one direction a call
const pose = join(OUT, 'dead.png');
console.log('dead pose on disk', existsSync(pose));
if (existsSync(pose)) {
  const pb = { type: 'base64', base64: readFileSync(pose).toString('base64'), format: 'png' };
  for (const d of ALL) {
    const o = await get(`/objects/${OBJ}`); const done = (o.animations || []).some((x) => (x.description || '').startsWith('the slime shudders') && (x.directions || []).some((y) => y.direction === d && y.storage_urls?.frames?.length));
    if (done) continue;
    const r = await call(`/objects/${OBJ}/animations`, { mode: 'v3', animation_description: `the slime shudders, bursts and collapses flat into a puddle on the floor and lies still, ${END}`, directions: [d], frame_count: 6, keep_first_frame: true, end_frame: pb }, 10);
    if (!r.ok) { (note.calls['death-' + d] ||= {}).error = r.error.slice(0, 200); flush(); continue; }
    note.calls['death-' + d] = { group: r.res.animation_group_id, balance_before: r.before.gens }; flush();
    const id = r.res.submissions[0].background_job_id; if (id) await poll(`/background-jobs/${id}`, (j) => /completed|failed|error/i.test(j.status), { every: 6000 });
  }
}
// save everything the object holds
const o = await get(`/objects/${OBJ}`);
const name = (desc) => (desc.startsWith('the slime shudders') ? 'death' : desc.startsWith('the slime rears') ? 'attack' : desc.startsWith('the slime creeps') ? 'walk' : desc.startsWith('the slime is struck') ? 'hit' : desc.startsWith('the slime sitting') ? 'idle' : 'other');
note.saved = {};
for (const a of o.animations || []) for (const d of a.directions || []) { const fr = d.storage_urls?.frames || []; if (!fr.length) continue; const k = name(a.description || '');
  let i = 0; for (const u of fr) save(join(OUT, 'clips', k, d.direction, `${i++}.png`), await bytes(u)); (note.saved[k] ||= []).push(d.direction); }
note.balance_after_all = (await balance()).gens; flush();
console.log(JSON.stringify(note.saved), note.balance_after_all);
