// node d7-import.mjs : the 12-07 storytelling props, hand-picked from the contact sheets (candidate cNN of each call), ported as
// single-direction objects into their ground's set by tools/world-art/port-pixellab.mjs. A row: [set, id, class, dir/call, cNN].
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
const H = 'art/world-src/gen-2026-12-05/d7/';
export const ROWS = JSON.parse(readFileSync(H + '../d7-picks.json', 'utf8'));
for (const [set, id, cls, call, c] of ROWS) {
  const dir = call.split('/')[0], note = JSON.parse(readFileSync(H + dir + '/note.json', 'utf8')).calls[call.split('/')[1]];
  execFileSync('node', ['tools/world-art/port-pixellab.mjs', 'object', '--set', set, '--id', id, '--class', cls,
    '--file', join(H, call, c + '.png'), '--object', note.object, '--name', 'S1 ' + id + ' (gen 12-07)'], { stdio: 'inherit' });
}
