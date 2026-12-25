// tools/beta-players.local.mjs — WHO PLAYED IN THE BETA: the people a free copy is owed (2921-beta-players.sql hr_beta_list). Read-only, on Tyler's PC.
//
//   node tools/beta-players.local.mjs            the list: heroes, hours with the game open, rank, last online, Discord linked
//   node tools/beta-players.local.mjs --file     the same with each person's email, to ~/.hearthrise/beta-players.csv (for sending keys)
//
// One row a person. The emails go to that one file and nowhere else: never printed, never into the repo or a chat.
// SELECT-only via the Management API with ~/.supabase-token, inside a READ ONLY transaction. Local tool, not in CI.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { ROLES } from '../services/discord-bot/roles.js';

const tok = readFileSync(join(homedir(), '.supabase-token'), 'utf8').trim(), file = process.argv.includes('--file');
const r = await fetch('https://api.supabase.com/v1/projects/nezapsylztqbbwuwembx/database/query', {
  method: 'POST', headers: { Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' },
  body: JSON.stringify({ query: `begin read only; select b.*${file ? ', u.email' : ''} from public.hr_beta_list() b join auth.users u on u.id = b.account order by b.hours desc, b.joined;`, read_only: true }) });
if (!r.ok) { console.error('the list was not read: HTTP ' + r.status); process.exit(1); }
const rows = await r.json(), day = (at) => (at ? String(at).slice(0, 10) : '');
const rank = (n) => (ROLES.find((x) => x.key === 'play_' + n) || { name: '' }).name;
if (file) {
  /* a hero's name is the player's own text: quoted, and never a formula when a spreadsheet opens it */
  const cell = (v) => { const s = String(v ?? ''); return '"' + (/^[=+\-@\t\r]/.test(s) ? "'" + s : s).replace(/"/g, '""') + '"'; };
  const out = join(homedir(), '.hearthrise', 'beta-players.csv');
  mkdirSync(join(homedir(), '.hearthrise'), { recursive: true });
  writeFileSync(out, '\ufeff' + [['Email', 'Heroes', 'Hours', 'Rank', 'Joined', 'Last online', 'Discord linked', 'Accounts'], ...rows.map((b) => [b.email, b.heroes, b.hours, rank(b.rank), day(b.joined), day(b.last_open), b.discord_linked ? 'yes' : 'no', b.accounts])]
    .map((l) => l.map(cell).join(',')).join('\r\n') + '\r\n', { mode: 0o600 });
  console.log(`${rows.length} people, with their emails: ${out}`);
} else {
  for (const b of rows) console.log(`${String(b.hours).padStart(7)} h  ${rank(b.rank).padEnd(10)} joined ${day(b.joined)}  last on ${day(b.last_open) || '-'.padEnd(10)}  ${b.discord_linked ? 'Discord' : '-'.padEnd(7)}  ${b.heroes || '(no hero now)'}`);
  console.log(`${rows.length} beta players`);
}
