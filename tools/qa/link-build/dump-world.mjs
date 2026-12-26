#!/usr/bin/env node
// tools/qa/link-build/dump-world.mjs — THE EMPTY WORLD, AS ONE FILE (./build.mjs runs it). Boots tools/qa/local-world.mjs's database (the replayed
// chain, no accounts, nothing from production), makes it small, and writes the data folder's files as JSON, one record a line ([path, size, deflated bytes in base64]): node dump-world.mjs OUT.json
// page/world.js puts them back. It refuses to write a database that holds a hero, a name or a ledger row.
import { writeFileSync } from 'node:fs';
import { deflateRawSync } from 'node:zlib';
import { openWorld } from '../local-world.mjs';

const out = process.argv[2];
if (!out) { console.error('dump-world: node dump-world.mjs OUT.json'); process.exit(2); }
const w = await openWorld({ tickMs: false, liveCalendar: false });
const one = async (s) => (await w.db.query(s)).rows[0];
const held = await one(`select (select count(*)::int from auth.users) users, (select count(*)::int from public.character_names) names,
  (select count(*)::int from public.player_ledger) ledger, (select count(*)::int from public.player_state) heroes`);
if (held.names || held.ledger || held.users > 1) { console.error('dump-world: REFUSED, the world is not empty: ' + JSON.stringify(held)); process.exit(3); }
for (const s of ['vacuum full', 'checkpoint', 'select pg_switch_wal()', 'checkpoint']) await w.db.query(s);
const at = await one(`select redo_wal_file f, (pg_walfile_name_offset(pg_current_wal_insert_lsn())).file_offset o, pg_walfile_name(pg_current_wal_insert_lsn()) n from pg_control_checkpoint()`);
if (at.f !== at.n) { console.error('dump-world: the log moved past its checkpoint: ' + JSON.stringify(at)); process.exit(1); }
const tar = Buffer.from(await (await w.db.dumpDataDir('none')).arrayBuffer());

/* Only the log segment the last checkpoint starts in is ever read again; every other one is a recycled file (16 MB each). Its tail is old bytes too. */
const rows = [];
for (let i = 0; i + 512 <= tar.length;) {
  const head = tar.subarray(i, i + 512);
  if (!head[0]) break;
  const name = head.subarray(0, 100).toString().replace(/\0.*$/s, ''), size = parseInt(head.subarray(124, 136).toString(), 8) || 0, dir = head[156] === 53;
  const wal = /pg_wal\/([0-9A-F]{24})$/.exec(name);
  if (wal && wal[1] === at.f) tar.fill(0, i + 512 + Math.ceil((at.o + 65536) / 8192) * 8192, i + 512 + size);
  if (!wal || wal[1] === at.f) rows.push(dir ? [name, -1, ''] : [name, size, size ? deflateRawSync(tar.subarray(i + 512, i + 512 + size), { level: 9 }).toString('base64') : '']);
  i += 512 + Math.ceil(size / 512) * 512;
}
const json = '[\n' + rows.map((r) => JSON.stringify(r)).join(',\n') + '\n]\n';
writeFileSync(out, json);
console.log(JSON.stringify({ held, files: rows.length, bytes: rows.reduce((n, r) => n + Math.max(0, r[1]), 0), json: json.length }));
await w.close();
process.exit(0);
