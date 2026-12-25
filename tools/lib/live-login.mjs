// ═════════════════════════════════════════════════════════════════════
// tools/lib/live-login.mjs — ONE LOGIN TO THE LIVE GAME FOR EVERY TOOL THAT NEEDS A SIGNED-IN USER.
//
// With the security check on (src/net/captcha.js), the auth server refuses a password that comes without a pass, and a tool in a terminal
// has none to give. Renewing a login already held asks for no pass. So a tool's login is typed once and kept in
// ~/.hearthrise/live-login.json (this user only, never in the repo), and every run renews it.
//
//   liveLogin({ url, key })   { token, userId } or { error }; asks for a password only when nothing kept still works
//   keptFrom(text)            the renewal token inside what was pasted: the browser's own hr-auth entry, or the token alone
//
// A renewal token works ONCE: the new one is on disk before the login is used. Never copy the login of a browser still in use: the two
// would sign each other out. Seed or replace it with `node tools/live-login.local.mjs`.
// ═════════════════════════════════════════════════════════════════════
import fs from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import readline from 'node:readline';
import { Writable } from 'node:stream';

export const LOGIN_FILE = join(homedir(), '.hearthrise', 'live-login.json');

/** One line from the terminal. `hidden`: the question is printed and nothing else, however long the paste and however many lines it wraps to. */
export function ask(question, { hidden = false, input = process.stdin, output = process.stdout } = {}) {
  return new Promise((resolve) => {
    /* readline echoes into its own output: a hidden one is given a stream that keeps nothing, so no key ever reaches the screen */
    const rl = readline.createInterface({ input, output: hidden ? new Writable({ write(chunk, enc, done) { done(); } }) : output, terminal: true });
    if (hidden) output.write(question);
    rl.question(hidden ? '' : question, (answer) => { rl.close(); if (hidden) output.write('\n'); resolve(answer.trim()); });
  });
}

export function keptFrom(text) {
  const t = String(text || '').trim();
  if (!t.startsWith('{')) return /^[A-Za-z0-9._-]{8,}$/.test(t) ? t : null;
  try { const s = JSON.parse(t); return (s && typeof s.refresh_token === 'string' && s.refresh_token) || null; } catch (e) { return null; }
}

function keep(file, refresh, project) {
  fs.mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
  const next = file + '.' + process.pid + '.new';
  fs.writeFileSync(next, JSON.stringify({ project, refresh_token: refresh }) + '\n', { mode: 0o600 });
  fs.renameSync(next, file);
}

function kept(file, project) {
  try { const s = JSON.parse(fs.readFileSync(file, 'utf8')); return s.project === project ? keptFrom(s.refresh_token) : null; } catch (e) { return null; }
}

export async function liveLogin({ url, key, file = LOGIN_FILE, askFor = ask, tty = !!process.stdin.isTTY, fetcher = fetch, seed = null }) {
  const post = async (grant, body) => {
    try {
      const res = await fetcher(`${url}/auth/v1/token?grant_type=${grant}`, { method: 'POST', headers: { apikey: key, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      return { status: res.status, body: await res.json().catch(() => ({})) };
    } catch (e) { return { status: 0, body: {} }; }
  };
  const taken = (r) => { keep(file, r.body.refresh_token, url); return { token: r.body.access_token, userId: (r.body.user && r.body.user.id) || null }; };
  const good = (r) => r.status === 200 && r.body.access_token && r.body.refresh_token;
  /* the auth server's own code or status, never its body: a body can hold a login */
  const said = (r) => String(r.body.error_code || r.body.code || (r.status ? 'HTTP ' + r.status : 'no answer'));

  const held = seed || kept(file, url);
  if (held) {
    const r = await post('refresh_token', { refresh_token: held });
    if (good(r)) return taken(r);
    /* only a plain refusal ends a kept login; a server out of reach says nothing about it */
    if (r.status < 400 || r.status >= 500 || r.status === 429) return { error: 'the auth server did not renew the kept login (' + said(r) + '). It is still kept; run this again.' };
    if (seed) return { error: 'that login is over (' + said(r) + '). Sign in again in a private window and copy the new entry.' };
  }
  if (!tty) return { error: (held ? 'the kept login is over' : 'no login is kept') + ', and there is no terminal to type a password in. Run `node tools/live-login.local.mjs` in one.' };
  const email = await askFor('throwaway account email: '), password = await askFor('password (hidden)      : ', { hidden: true });
  if (!email || !password) return { error: 'no email or password was typed.' };
  const r = await post('password', { email, password });
  if (good(r)) return taken(r);
  return { error: said(r) === 'captcha_failed' ? 'the security check is on, so a password is refused here. Run `node tools/live-login.local.mjs --paste`.' : 'the sign-in was refused (' + said(r) + ').' };
}
