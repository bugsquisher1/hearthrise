#!/usr/bin/env node
// tests/git-auth.mjs — A RUNNER'S GIT CAN READ A PRIVATE REPOSITORY (2026-12-25).
//
// The checkouts of .github/workflows keep no sign-in (persist-credentials: false), and mutant-gate, release-proven and lane-tests read
// history after them. Public, that worked with no sign-in. Private, the same fetch is refused and every release run is red. So:
//
//   GA-1  signed in, git reads a server that refuses everyone else; not signed in, it is refused (a real git against a real server)
//   GA-2  the token goes to the one host it is for, and is in no argument and no file
//   GA-3  only on a runner, and only with a token: a PC's own sign-in is never touched, and settings already in the environment stay
//   GA-4  both gate tools sign in before they do anything else, and no workflow runs a git fetch, clone or pull of its own
//   GA-5  signing in twice sends one header, and no package's install script runs where the token is (.npmrc)
//
// ci-step: client-guards | Git signs in on a runner - a private repository's history can be read
// ci-run: node tests/git-auth.mjs
// ci-run: node tools/mutant-gate.mjs node tests/git-auth.mjs --selftest
import { spawn } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { signInGit } from '../tools/lib/git-auth.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const TOKEN = 'planted-token';
const WANT = 'basic ' + Buffer.from('x-access-token:' + TOKEN).toString('base64');
const SHA = 'a'.repeat(40);
const line = (s) => (s.length + 4).toString(16).padStart(4, '0') + s;

/** A git server with one branch that answers the job's token alone, as GitHub does for a private repository. */
function privateServer() {
  const heard = [];
  const server = createServer((req, res) => {
    heard.push(req.headers.authorization || '');
    if (req.headers.authorization !== WANT) { res.writeHead(401, { 'WWW-Authenticate': 'Basic realm="x"' }); res.end(); return; }
    res.writeHead(200, { 'Content-Type': 'application/x-git-upload-pack-advertisement' });
    res.end(line('# service=git-upload-pack\n') + '0000' + line(`${SHA} refs/heads/main\0agent=planted\n`) + '0000');
  });
  return new Promise((done) => { server.listen(0, '127.0.0.1', () => done({ url: `http://127.0.0.1:${server.address().port}/`, heard, server })); });
}
// No sign-in helper: on Windows the one git installs opens a window at a refusal and waits for a person.
const lsRemote = (url, env) => new Promise((done) => {
  const p = spawn('git', ['-c', 'credential.helper=', 'ls-remote', url + 'x.git', 'refs/heads/main'], { cwd: tmpdir(), env: { ...env, GIT_TERMINAL_PROMPT: '0', GIT_ASKPASS: '', GCM_INTERACTIVE: 'never', NO_PROXY: '127.0.0.1', no_proxy: '127.0.0.1' }, stdio: ['ignore', 'pipe', 'ignore'] });
  let out = ''; p.stdout.on('data', (d) => { out += d; }); p.on('close', (code) => done(code === 0 && out.startsWith(SHA)));
});

const plainEnv = () => Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(GIT_CONFIG_|HR_GATE_TOKEN$|GITHUB_ACTIONS$)/.test(k)));
const runner = (o = {}) => ({ ...plainEnv(), GITHUB_ACTIONS: 'true', HR_GATE_TOKEN: TOKEN, ...o });
const read = (f) => readFileSync(join(ROOT, f), 'utf8');
const flows = () => Object.fromEntries(readdirSync(join(ROOT, '.github', 'workflows')).filter((f) => /\.ya?ml$/.test(f)).map((f) => [f, read('.github/workflows/' + f)]));
const real = () => ({ signIn: signInGit, npmrc: read('.npmrc'), gate: read('tools/mutant-gate.mjs'), proven: read('tools/release-proven.mjs'), flows: flows() });

/** The rules `t` breaks: ['GA-1 ...']. */
async function judge(t) {
  const bad = [];
  const a = await privateServer(), b = await privateServer();
  try {
    const env = runner(); t.signIn(env, a.url);
    if (!(await lsRemote(a.url, env))) bad.push('GA-1 signed in, git is refused');
    if (await lsRemote(a.url, runner())) bad.push('GA-1 the planted server lets anyone in: it proves nothing');
    if ((await lsRemote(b.url, env)) || b.heard.some(Boolean)) bad.push('GA-2 the token went to another host');
  } finally { a.server.close(); b.server.close(); }
  const env = runner(); const said = t.signIn(env);
  if (!said || env.GIT_CONFIG_KEY_0 !== 'http.https://github.com/.extraheader') bad.push('GA-2 the sign-in is not for github.com alone');
  for (const [who, e] of [['a PC', runner({ GITHUB_ACTIONS: '' })], ['a job with no token', runner({ HR_GATE_TOKEN: '' })]]) {
    if (t.signIn(e) || 'GIT_CONFIG_COUNT' in e) bad.push(`GA-3 ${who} is signed in`);
  }
  const two = runner({ GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: 'core.longpaths', GIT_CONFIG_VALUE_0: 'true' }); t.signIn(two);
  if (two.GIT_CONFIG_KEY_0 !== 'core.longpaths' || two.GIT_CONFIG_COUNT !== '2' || !two.GIT_CONFIG_KEY_1) bad.push('GA-3 a setting already there is lost');
  const twice = runner(); t.signIn(twice); t.signIn(twice);
  if (twice.GIT_CONFIG_COUNT !== '1') bad.push('GA-5 a tool started by a signed-in tool sends the header twice');
  if (!/^ignore-scripts=true$/m.test(t.npmrc) || Object.entries(t.flows).some(([, x]) => /--ignore-scripts=false|npm rebuild/.test(x))) bad.push('GA-5 a package\'s install script can read the token');
  if (!/let code;\n {2}signInGit\(\);\n/.test(t.gate)) bad.push('GA-4 mutant-gate reads GitHub without signing git in');
  if (!/const env = process\.env;\n {2}signInGit\(env\);\n/.test(t.proven)) bad.push('GA-4 release-proven reads GitHub without signing git in');
  for (const [f, text] of Object.entries(t.flows)) {
    if (text.split('\n').some((l) => !/^\s*#/.test(l) && /\bgit (-\S+ )*(fetch|clone|pull|ls-remote)\b/.test(l))) bad.push(`GA-4 ${f} runs a git fetch with no sign-in`);
  }
  return bad;
}

const MUTANTS = [
  ['GA-1', 'the token is not in the form GitHub reads', (t) => ({ ...t, signIn: (e, h) => { const r = signInGit(e, h); if (r) e.GIT_CONFIG_VALUE_0 = 'AUTHORIZATION: bearer ' + TOKEN; return r; } })],
  ['GA-1', 'nobody signs in', (t) => ({ ...t, signIn: () => false })],
  ['GA-2', 'the token goes to every host', (t) => ({ ...t, signIn: (e, h) => { const r = signInGit(e, h); if (r) e.GIT_CONFIG_KEY_0 = 'http.extraheader'; return r; } })],
  ['GA-3', 'a PC is signed in too', (t) => ({ ...t, signIn: (e, h) => { const was = e.GITHUB_ACTIONS; e.GITHUB_ACTIONS = 'true'; const r = signInGit(e, h); e.GITHUB_ACTIONS = was; return r; } })],
  ['GA-3', 'a setting already there is written over', (t) => ({ ...t, signIn: (e, h) => { delete e.GIT_CONFIG_COUNT; return signInGit(e, h); } })],
  ['GA-4', 'mutant-gate forgets', (t) => ({ ...t, gate: t.gate.replace('  signInGit();\n', '') })],
  ['GA-4', 'release-proven forgets', (t) => ({ ...t, proven: t.proven.replace('  signInGit(env);\n', '') })],
  ['GA-4', 'a workflow fetches by itself again', (t) => ({ ...t, flows: { ...t.flows, 'lane-tests.yml': t.flows['lane-tests.yml'] + '\n          git fetch -q origin main\n' } })],
  ['GA-5', 'the second sign-in adds a second header', (t) => ({ ...t, signIn: (e, h) => { const k = e.GIT_CONFIG_KEY_0; delete e.GIT_CONFIG_KEY_0; const r = signInGit(e, h); if (k) e.GIT_CONFIG_KEY_0 = k; return r; } })],
  ['GA-5', 'install scripts run again', (t) => ({ ...t, npmrc: 'fund=false\n' })],
];

const bad = await judge(real());
for (const b of bad) console.error('  RED ' + b);
let missed = 0;
if (process.argv.includes('--selftest')) {
  for (const [rule, what, plant] of MUTANTS) {
    const hit = (await judge(plant(real()))).some((b) => b.startsWith(rule));
    if (!hit) missed++;
    console.log(`  ${hit ? 'caught' : 'MISSED'}  ${rule} ${what}`);
  }
}
console.log(bad.length || missed ? `git-auth: ${bad.length} red, ${missed} missed` : 'git-auth: a runner\'s git reads a private repository, and nothing else changes');
process.exit(bad.length || missed ? 1 : 0);
