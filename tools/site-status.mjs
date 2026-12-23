#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/site-status.mjs — SET OR CLEAR THE NOTICE PLAYERS SEE DURING A DEPLOY OR AN OUTAGE (audit 2026-12-17 launch #15).
//
// Writes status.json at the repo's root, the file the site serves beside play.html (tools/build-site.mjs PUBLISH) and the game reads
// when its server cannot be reached (src/net/site-status.js: its shape, its words, its expiry; src/app/site-notice.js shows it).
// It lands when the site deploys (a push to main): set it before the deploy it announces. A notice ends by itself at `until`, and
// none can outlast STATUS_MAX_MS (6 h), so a forgotten one is harmless. Clearing writes `{}`.
//
//   node tools/site-status.mjs set deploy [--in 15] [--for 30] [--message "<plain text>"]
//                                      a deploy starting in --in minutes (default 15; 0 = now), on for --for minutes after (default 30)
//   node tools/site-status.mjs set outage [--for 60] [--message "<plain text>"]
//   node tools/site-status.mjs clear
//   node tools/site-status.mjs ui iron | off | none
//                                      THE NEW INTERFACE'S SWITCH FOR EVERYONE (src/render/ui-skin.js), kept through set and clear: on for every
//                                      computer that never picked, off for all whatever they picked, or neither. A page that draws it hears "off"
//                                      within SITE_NOTICE_TIMING.checkEveryMs (3 min) of the site serving it. status.json alone is no release:
//                                      commit it on main, push, then deploy that commit with pages.yml's emergency_reason (no run is waited for)
//   node tools/site-status.mjs check   what players would see now (exit 0), or exit 1 for a file the game cannot read
//
// For a release script: import { setSiteStatus, clearSiteStatus, siteStatusNow } from './site-status.mjs' (each returns what it wrote
// or read; no process exit, no git). The caller commits status.json with the release, or on its own before it.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMain } from '../tests/_is-main.mjs';
import { readStatus, uiOf, STATUS_FILE, STATUS_KINDS, STATUS_MAX_MS, STATUS_MESSAGE_MAX, STATUS_UI } from '../src/net/site-status.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const MIN = 60 * 1000;

/* the interface's switch as the file has it, for a write that must keep it: { ui } or {} */
const uiKept = (root) => { const p = join(root, STATUS_FILE), ui = existsSync(p) ? uiOf(readFileSync(p, 'utf8')) : ''; return ui ? { ui } : {}; };

/** Write a notice. kind 'deploy' | 'outage'; inMinutes (deploy): until it starts; forMinutes: how long it is on after it starts. */
export function setSiteStatus({ kind, inMinutes = kind === 'deploy' ? 15 : 0, forMinutes = kind === 'deploy' ? 30 : 60, message = '', now = Date.now(), root = ROOT } = {}) {
  if (!STATUS_KINDS.includes(kind)) throw new Error('site-status: kind must be ' + STATUS_KINDS.join(' or ') + ', not ' + kind);
  const wait = Number(inMinutes), on = Number(forMinutes);
  if (!(wait >= 0) || !(on > 0)) throw new Error('site-status: --in must be 0 or more and --for more than 0 (minutes)');
  if (wait * MIN + on * MIN > STATUS_MAX_MS) throw new Error('site-status: a notice lasts at most ' + STATUS_MAX_MS / MIN + ' minutes in all (--in + --for)');
  const text = String(message || '').trim();
  if (text.length > STATUS_MESSAGE_MAX) throw new Error('site-status: --message is at most ' + STATUS_MESSAGE_MAX + ' characters');
  const at = now + wait * MIN;
  const file = { kind, from: new Date(now).toISOString() };
  if (kind === 'deploy') file.at = new Date(at).toISOString();
  file.until = new Date(at + on * MIN).toISOString();
  if (text) file.message = text;
  Object.assign(file, uiKept(root));
  const body = JSON.stringify(file, null, 2) + '\n';
  if (!readStatus(body, now) && !readStatus(body, at)) throw new Error('site-status: wrote a notice the game would not read: ' + body);
  writeFileSync(join(root, STATUS_FILE), body);
  return file;
}

/** No notice: `{}`, or the interface's switch alone. */
export function clearSiteStatus({ root = ROOT } = {}) {
  const file = uiKept(root);
  writeFileSync(join(root, STATUS_FILE), JSON.stringify(file) + '\n');
  return file;
}

/** The new interface's switch for everyone: 'iron', 'off' or 'none'. A notice in the file stays. */
export function setSiteUi(ui, { root = ROOT } = {}) {
  if (ui !== 'none' && !STATUS_UI.includes(ui)) throw new Error('site-status: ui must be ' + STATUS_UI.join(', ') + ' or none, not ' + ui);
  const path = join(root, STATUS_FILE), file = existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : {};
  if (ui === 'none') delete file.ui; else file.ui = ui;
  writeFileSync(path, JSON.stringify(file) + '\n');
  return file;
}

/** What a test's own site answers for status.json: nothing, whatever the live file says, so turning the new interface on for players changes no
    test of today's. HR_SITE_UI=iron plays every page that picks no interface as a computer meets it with the switch on (smoke.yml's site_ui),
    but for a test whose header says `// site-ui: today` (it reads today's own windows; the new interface's have tests of their own, *-iron). */
export const testStatus = (env = process.env, test = process.argv[1]) => JSON.stringify(STATUS_UI.includes(env.HR_SITE_UI) && !ofToday(test) ? { ui: env.HR_SITE_UI } : {});
const ofToday = (test) => !!test && existsSync(test) && /^\/\/ site-ui: today\b/m.test(readFileSync(test, 'utf8'));

/** What the file says at `now`: { file, status } (status null: nothing shows). Throws on a file that is not JSON. */
export function siteStatusNow({ now = Date.now(), root = ROOT } = {}) {
  const path = join(root, STATUS_FILE);
  const raw = existsSync(path) ? readFileSync(path, 'utf8') : '';
  const file = raw ? JSON.parse(raw) : null;
  return { file, status: readStatus(raw, now, 'en-US') };
}

function arg(argv, name, dflt) {
  const i = argv.indexOf(name);
  return i >= 0 && i + 1 < argv.length ? argv[i + 1] : dflt;
}

if (isMain(import.meta.url)) {
  const [cmd, kind] = process.argv.slice(2);
  const argv = process.argv.slice(2);
  try {
    if (cmd === 'set') {
      const f = setSiteStatus({ kind, inMinutes: arg(argv, '--in', undefined), forMinutes: arg(argv, '--for', undefined), message: arg(argv, '--message', '') });
      const now = siteStatusNow();
      console.log('site-status: wrote ' + STATUS_FILE + ' (' + f.kind + ', ends ' + f.until + '). Shows now: ' + (now.status ? JSON.stringify(now.status.words) : 'nothing yet') + '.');
      console.log('  It shows once the site deploys it: commit ' + STATUS_FILE + ' and push. Clear with: node tools/site-status.mjs clear');
    } else if (cmd === 'clear') {
      clearSiteStatus();
      console.log('site-status: cleared the notice in ' + STATUS_FILE + '. It is gone from players once the site deploys it.');
    } else if (cmd === 'ui') {
      setSiteUi(kind);
      console.log('site-status: the new interface is ' + (kind === 'none' ? 'off, except where a player picked it' : kind === 'off' ? 'OFF FOR EVERYONE' : 'ON for every computer that never picked') + ' once the site serves ' + STATUS_FILE + '.');
    } else if (cmd === 'check') {
      const { file, status } = siteStatusNow();
      const set = file && Object.keys(file).some((k) => k !== 'ui');
      if (file && file.ui !== undefined && !STATUS_UI.includes(file.ui)) { console.error('site-status: ui is ' + JSON.stringify(file.ui) + ': the game reads neither on nor off'); process.exit(1); }
      console.log('site-status: the new interface: ' + ((file && file.ui) || 'none'));
      if (set && !STATUS_KINDS.includes(file.kind)) { console.error('site-status: ' + STATUS_FILE + ' has kind ' + JSON.stringify(file.kind) + ': the game reads none of it'); process.exit(1); }
      console.log('site-status: ' + (status ? status.kind + ', ' + status.phase + ': ' + JSON.stringify(status.words) + ' until ' + new Date(status.until).toISOString()
        : set ? 'a notice that is over or not yet on (' + file.from + ' to ' + file.until + '): players see nothing' : 'clear: players see nothing'));
    } else {
      console.error('usage: node tools/site-status.mjs set deploy [--in 15] [--for 30] [--message "..."] | set outage [--for 60] [--message "..."] | clear | ui iron|off|none | check');
      process.exit(2);
    }
  } catch (e) {
    console.error(e && e.message ? e.message : String(e));
    process.exit(1);
  }
}
