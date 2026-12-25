#!/usr/bin/env node
// mutant-rule-functions: pure
// ═════════════════════════════════════════════════════════════════════
// tests/live-login.mjs — THE LIVE TOOLS' OWN LOGIN (tools/lib/live-login.mjs): it works with the security check on, and is never lost or shown.
//
//   node tests/live-login.mjs                          the rules
//   node tests/live-login.mjs --mutate [--only <words>]   every planted defect must turn a rule RED
//
// ci-step: client-guards | Live tools sign in with a kept login - renewed once a run, never lost, never printed
// ci-run: node tests/live-login.mjs
// ci-run: node tools/mutant-gate.mjs node tests/live-login.mjs --mutate
//
// mutant-anchors: tools/lib/live-login.mjs
// mutant-writes-tree: no — every mutant is planted into a temp copy (tests/_pure-guard.mjs planted)
//
//   LL-ONCE    a kept login is renewed with no password asked, and the NEW token is what the next run uses
//   LL-LOST    a server out of reach or too busy leaves the kept login alone
//   LL-ASK     nothing kept, over, or kept for another project: a password is asked, once, and kept
//   LL-SHUT    the check on: the answer names --paste; no terminal: it says so and never waits
//   LL-PASTE   the browser's entry or the bare token is taken, anything else is not
//   LL-QUIET   no answer to the tool or the player carries a token or a password
//   LL-SCREEN  a login of 2,000 characters and more, typed or pasted, puts nothing on the screen after its question; an email is shown
//   LL-ONE     no tool signs in to live with a password of its own
// ═════════════════════════════════════════════════════════════════════
import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { PassThrough } from 'node:stream';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, runPureGuard } from './_pure-guard.mjs';

const GUARD = 'tests/live-login.mjs', L = 'tools/lib/live-login.mjs', URL_ = 'https://live.test', PASSWORD = 'hunter2hunter2';

/* the auth server as the tools meet it: a renewal token works once, and with `check` on a password is refused */
function server({ check = false, down = 0 } = {}) {
  const s = { calls: [], live: new Set(), n: 0, down, check };
  s.grant = () => { const refresh_token = 'renewal-token-' + (++s.n); s.live.add(refresh_token); return { status: 200, body: { access_token: 'access-' + s.n, refresh_token, user: { id: 'u1' } } }; };
  s.fetcher = async (url, init) => {
    const grant = url.split('grant_type=')[1], b = JSON.parse(init.body);
    s.calls.push(grant);
    let r;
    if (s.down) r = { status: s.down, body: {} };
    else if (grant === 'refresh_token') r = s.live.delete(b.refresh_token) ? s.grant() : { status: 400, body: { error_code: 'refresh_token_not_found', msg: b.refresh_token } };
    else r = s.check ? { status: 400, body: { error_code: 'captcha_failed' } } : b.password === PASSWORD ? s.grant() : { status: 400, body: { error_code: 'invalid_credentials', msg: b.password } };
    return { status: r.status, json: async () => r.body };
  };
  return s;
}

async function pure(base) {
  const fails = [], dir = mkdtempSync(join(tmpdir(), 'hr-login-'));
  const is = (rule, got, want, what) => { if (JSON.stringify(got) !== JSON.stringify(want)) fails.push(rule + ' ' + what + ' reads ' + JSON.stringify(got) + ', want ' + JSON.stringify(want)); };
  const { ask, liveLogin, keptFrom } = await import(pathToFileURL(join(base, L)).href);
  const file = join(dir, 'home', 'live-login.json'), says = [];
  let asked = 0;
  const run = async (s, o = {}) => {
    const r = await liveLogin({ url: URL_, key: 'k', file, tty: true, fetcher: s.fetcher, askFor: async (q) => { asked++; return /password/.test(q) ? (o.typed || PASSWORD) : 'test@example.test'; }, ...o });
    if (r.error) says.push(r.error);
    return r;
  };
  try {
    const s = server();
    is('LL-ASK', [(await run(s)).token, asked, s.calls], ['access-1', 2, ['password']], 'the first run');
    if (process.platform !== 'win32') is('LL-QUIET', statSync(file).mode & 0o077, 0, 'who else can read the kept login');
    is('LL-QUIET', /access-|hunter2|example/.test(readFileSync(file, 'utf8')), false, 'the kept file holds more than the renewal token');
    s.check = true;
    is('LL-ONCE', [(await run(s)).token, (await run(s)).token, asked, s.calls.slice(1)], ['access-2', 'access-3', 2, ['refresh_token', 'refresh_token']], 'two runs with the check on');
    for (const down of [500, 429, 0]) {
      const before = readFileSync(file, 'utf8'), was = asked;
      s.down = down;
      const r = await run(s, down ? {} : { fetcher: async () => { throw new Error('offline'); } });
      s.down = 0;
      is('LL-LOST', [!!r.error, readFileSync(file, 'utf8') === before, asked - was], [true, true, 0], 'a server that answers ' + (down || 'nothing'));
    }
    is('LL-LOST', (await run(s)).token, 'access-4', 'the run after');
    s.live.clear();
    const over = await run(s);
    is('LL-SHUT', /--paste/.test(over.error || ''), true, 'a kept login that is over, with the check on, names the way back');
    const seen = asked;
    is('LL-SHUT', [/terminal/.test((await run(s, { tty: false })).error || ''), asked], [true, seen], 'no terminal');
    s.check = false;
    is('LL-ASK', [(await run(s)).token, asked - seen], ['access-5', 2], 'a login that is over, with the check off');
    const other = asked;
    await run(s, { url: 'https://other.test' });
    is('LL-ASK', asked - other, 2, 'a login kept for another project');
    is('LL-ASK', /invalid_credentials/.test((await run(server(), { file: join(dir, 'none.json'), typed: 'wrongwrong' })).error || ''), true, 'a wrong password');
    const b = server({ check: true }), given = b.grant().body.refresh_token;
    is('LL-PASTE', [(await run(b, { seed: keptFrom(JSON.stringify({ access_token: 'x', refresh_token: given })) })).token, (await run(b)).token], ['access-2', 'access-3'], 'a login handed over');
    is('LL-PASTE', !!(await run(b, { seed: given })).error, true, 'a handed-over login already spent');
    is('LL-PASTE', [keptFrom('  abcdefgh1234 '), keptFrom('{"access_token":"x"}'), keptFrom('{broken'), keptFrom('two words here'), keptFrom('')], ['abcdefgh1234', null, null, null, null], 'what a paste may be');
    is('LL-QUIET', says.filter((t) => /renewal-token|access-|hunter2|wrongwrong/.test(t)), [], 'a message that shows a login');
    const token = 'renewal-token-long', long = JSON.stringify({ access_token: 'ey' + 'Ab3-'.repeat(700), refresh_token: token });
    for (const [how, parts] of [['pasted at once', [long, '\r']], ['pasted in pieces', [...long.match(/.{1,64}/g), '\r']], ['typed', [...long, '\r']]]) {
      const input = new PassThrough(), output = new PassThrough();
      let screen = '';
      output.columns = 80; output.on('data', (d) => { screen += d; });
      const line = ask('value: ', { hidden: true, input, output });
      for (const x of parts) { input.write(x); await new Promise(setImmediate); }
      const got = await line;
      is('LL-SCREEN', [long.length > 2000, got === long, screen], [true, true, 'value: \n'], 'a hidden login ' + how);
    }
    const input = new PassThrough(), output = new PassThrough();
    let screen = '';
    output.on('data', (d) => { screen += d; });
    const line = ask('email: ', { input, output });
    input.write('test@example.test\r');
    is('LL-SCREEN', [await line, screen.includes('test@example.test')], ['test@example.test', true], 'an email');
  } catch (e) { fails.push('LL-ASK the login threw: ' + (e && e.message)); } finally { rmSync(dir, { recursive: true, force: true }); }
  /* tools/qa and tools/balance-program play the local world, which has no check */
  const own = readdirSync(join(ROOT, 'tools')).filter((f) => f.endsWith('.mjs')).filter((f) => /fetch\([^;]*grant_type=password/.test(readFileSync(join(ROOT, 'tools', f), 'utf8')));
  is('LL-ONE', own, [], 'tools with a password sign-in of their own');
  return fails;
}

const MUTANTS = [
  ['LL-ONCE the new token is not kept', L, 'keep(file, r.body.refresh_token, url); return', 'return'],
  ['LL-LOST a busy server ends the login', L, ' || r.status === 429)', ')'],
  ['LL-LOST a server out of reach ends the login', L, 'if (r.status < 400 || r.status >= 500 ||', 'if ('],
  ['LL-ASK a login is used on another project', L, 's.project === project ? keptFrom(s.refresh_token) : null', 'keptFrom(s.refresh_token)'],
  ['LL-SHUT no terminal waits for ever', L, 'if (!tty) return', 'if (false) return'],
  ['LL-SHUT the way back is not named', L, "said(r) === 'captcha_failed'", 'false'],
  ['LL-PASTE a page of text is taken for a token', L, "/^[A-Za-z0-9._-]{8,}$/.test(t) ? t : null", 't'],
  ['LL-QUIET the server\'s own words are shown', L, 'r.body.error_code || r.body.code ||', 'r.body.msg ||'],
  ['LL-SCREEN readline prints what is pasted', L, 'output: hidden ? new Writable({ write(chunk, enc, done) { done(); } }) : output', 'output'],
  ['LL-SCREEN stars for every key', L, 'write(chunk, enc, done) { done(); }', "write(chunk, enc, done) { output.write('*'); done(); }"],
  ['LL-QUIET anyone on the PC can read it', L, 'mode: 0o600', 'mode: 0o644'],
];

process.exit(await runPureGuard({ guard: GUARD, green: 'a kept login renewed once a run, never lost, never shown', pure, mutants: MUTANTS, mutate: process.argv.includes('--mutate'), copy: ['tools/lib'] }));
