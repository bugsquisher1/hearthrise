#!/usr/bin/env node
// ═════════════════════════════════════════════════════════════════════
// tools/live-login.local.mjs — KEEP ONE LOGIN FOR THE LIVE TOOLS (tools/lib/live-login.mjs says why).
//
//   node tools/live-login.local.mjs           renew the kept login, or type the test account's email and password once
//   node tools/live-login.local.mjs --paste   with the security check on: hand over a login made in a browser
//
// For --paste: a private window, sign in to hearthrise.net with the TEST account, F12, Application, Local Storage, copy the value whose
// name ends in hr-auth, close the window WITHOUT signing out, and paste it here. It is read hidden and never printed.
// ═════════════════════════════════════════════════════════════════════
import { ask, keptFrom, liveLogin, LOGIN_FILE } from './lib/live-login.mjs';
import { SUPABASE_CONFIG } from '../src/net/supabase-bootstrap.js';

let seed = null;
if (process.argv.includes('--paste')) {
  seed = process.stdin.isTTY ? keptFrom(await ask('hr-auth value (hidden): ', { hidden: true })) : null;
  if (!seed) { console.error('No login in what was pasted. Nothing was kept.'); process.exit(1); }
}
const r = await liveLogin({ url: SUPABASE_CONFIG.url, key: SUPABASE_CONFIG.publishableKey, seed });
if (r.error) { console.error('NOT KEPT: ' + r.error); process.exit(1); }
console.log('Kept in ' + LOGIN_FILE + ' for account ' + (r.userId || 'unknown') + '. The live tools use it from now on.');
