#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/moderate-name.mjs — TAKE A PLAYER'S NAME BACK (Coordinator only).
//
//   node tools/moderate-name.mjs <user-uuid> "<reason>"                every hero of the account
//   node tools/moderate-name.mjs <user-uuid> "<reason>" --slot N       one hero (slot 0-5)
//   node tools/moderate-name.mjs <user-uuid> "<reason>" --dry-run      print the SQL only
//
// Calls public.hr_mod_force_rename(<uuid>, <reason>, <slot or null>) on production through the
// Supabase management endpoint (the one tools/apply-migration.mjs and
// tools/vitals.mjs use). That function is executable by NO client role and not
// by service_role; the management endpoint runs as the database owner, which is
// the only way in. It is never run automatically.
//
// WHAT IT DOES (1325-mod-force-rename-heroes.sql): each hero's name becomes an
// Adventurer-NNNN placeholder, which is what every other player reads from then
// on (chat, whispers, friends, clan, party, Inspect, the boards); the account's
// display name too when every hero is named, or when it is the same name. Each
// old name's fold key is held so no variant of it can be claimed again, one
// player_ledger row (kind moderation_rename: slots, placeholders, md5s of the
// old names, reason) is written, and the boards refresh. The player's
// Characters window then asks for a new name, free (the `rename` section says
// moderated). Replaying it on a player who has not renamed yet writes nothing.
//
// NEVER PRINTS THE NAME. Neither the request nor the response carries it; the
// reason should describe the violation ("racial slur"), not quote it.
// The token is read from ~/.supabase-token as file bytes and is never printed
// or placed in argv.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const URL_Q = 'https://api.supabase.com/v1/projects/nezapsylztqbbwuwembx/database/query';
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function usage(msg) {
  console.error(`moderate-name: ${msg}\n  usage: node tools/moderate-name.mjs <user-uuid> "<reason>" [--slot N] [--dry-run]`);
  process.exitCode = 2;
}

const argv = process.argv.slice(2);
const dry = argv.includes('--dry-run');
const at = argv.indexOf('--slot');
const slotArg = at >= 0 ? argv[at + 1] : null;
const args = argv.filter((a, i) => a !== '--dry-run' && (at < 0 || (i !== at && i !== at + 1)));
const [user, reason] = args;

if (args.length !== 2) usage('expected exactly a user uuid and a reason');
else if (at >= 0 && !/^[0-5]$/.test(String(slotArg))) usage('--slot takes a hero slot, 0 to 5');
else if (!UUID_RE.test(user)) usage('the first argument is not a uuid');
else if (!/^[\x20-\x7e]{3,200}$/.test(reason)) usage('the reason must be 3-200 printable ASCII characters');
else {
  // The uuid is regex-checked; the reason is a standard SQL literal with its
  // quotes doubled (standard_conforming_strings is on, so backslash is inert).
  // The slot is regex-checked to one digit.
  const sql = `select public.hr_mod_force_rename('${user.toLowerCase()}'::uuid, '${reason.replace(/'/g, "''")}', ${at >= 0 ? Number(slotArg) : 'null'}) as result`;
  if (dry) {
    console.log(sql);
  } else {
    const token = readFileSync(join(homedir(), '.supabase-token'), 'utf8').trim();
    const res = await fetch(URL_Q, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: sql }),
    });
    const body = await res.text();
    if (!res.ok) {
      console.error(`moderate-name: HTTP ${res.status}: ${body.slice(0, 400)}`); process.exitCode = 1;
    } else {
      const out = JSON.parse(body)?.[0]?.result;
      console.log(JSON.stringify(out));
      if (!out || out.ok !== true) process.exitCode = 1;
    }
  }
}
