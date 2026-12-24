// ════════════════════════════════════════════════════════════════════════
// tests/outage-watch.mjs — THE HOURLY OUTSIDE CHECK PAGES WHEN A DOOR IS SHUT, AND ONLY THEN (.github/workflows/keep-supabase-warm.yml).
//
// The step's own script is read out of the workflow and played in bash with a stand-in `curl`, so nothing leaves this machine.
//   OW-1  all three doors answer 200: green, nothing posted
//   OW-2  each door shut in turn (503, or no answer at all): the run is red, one Discord line names that door and no other
//   OW-3  a door that fails once and then answers pages nobody
//   OW-4  no webhook: still red (a watch that dies green is no watch)
// --mutate: the script's own lines broken one at a time; each must turn a rule red.
// ci-step: client-guards | The hourly outside check pages when the site, the sign-in server or the database is shut
// ci-run: node tests/outage-watch.mjs
// ci-run: node tools/mutant-gate.mjs node tests/outage-watch.mjs --mutate
// ════════════════════════════════════════════════════════════════════════
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { verdict } from './_mutant-verdict.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const FILE = '.github/workflows/keep-supabase-warm.yml';

/** The named step's `run: |` block, unindented. */
function stepScript(yml) {
  const lines = yml.replace(/\r\n/g, '\n').split('\n');
  const at = lines.findIndex((l) => l.includes('- name: The site, the sign-in server and the database answer'));
  const run = lines.findIndex((l, i) => i > at && /^\s*run: \|$/.test(l));
  if (at < 0 || run < 0) throw new Error(FILE + ' no longer holds the step this test plays');
  const pad = lines[run].search(/\S/) + 2;
  const out = [];
  for (const l of lines.slice(run + 1)) { if (l.trim() && l.search(/\S/) < pad) break; out.push(l.slice(pad)); }
  return out.join('\n');
}

/* The stand-in: which door is asked is read off the URL; its answers come from a file, one a line, the last one repeating. */
const CURL = `#!/bin/bash
url=""; data=""; prev=""
for a in "$@"; do case "$a" in https://*) url="$a";; esac; if [ "$prev" = "-d" ]; then data="$a"; fi; prev="$a"; done
case "$url" in
  *discord*) printf '%s\\n' "$data" >> "$PLAY/posts"; exit 0;;
  */play.html) door=site;; */auth/v1/health) door=sign-in;; */rpc/hr_chat_history_floor) door=database;; *) echo "unknown $url" >> "$PLAY/unknown"; exit 9;;
esac
n=$(cat "$PLAY/$door.n" 2>/dev/null || echo 0); n=$((n+1)); echo "$n" > "$PLAY/$door.n"
code=$(sed -n "\${n}p" "$PLAY/$door"); if [ -z "$code" ]; then code=$(tail -n 1 "$PLAY/$door"); fi
printf '%s' "$code"; if [ "$code" = "000" ]; then exit 7; fi
`;

function play(script, doors, { webhook = 'https://discord.test/hook' } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'hr-outage-'));
  try {
    mkdirSync(join(dir, 'bin')); mkdirSync(join(dir, 'src/net'), { recursive: true });
    writeFileSync(join(dir, 'bin/curl'), CURL); chmodSync(join(dir, 'bin/curl'), 0o755);
    writeFileSync(join(dir, 'src/net/supabase-bootstrap.js'), readFileSync(join(ROOT, 'src/net/supabase-bootstrap.js')));
    for (const door of ['site', 'sign-in', 'database']) writeFileSync(join(dir, door), (doors[door] || ['200']).join('\n') + '\n');
    writeFileSync(join(dir, 'step.sh'), script);
    const r = spawnSync('bash', ['-e', 'step.sh'], { cwd: dir, encoding: 'utf8', timeout: 20000,
      env: { ...process.env, PATH: join(dir, 'bin') + (process.platform === 'win32' ? ';' : ':') + process.env.PATH, PLAY: dir, TRIES: '3', WAIT_S: '0', DISCORD_ALERT_WEBHOOK: webhook } });
    const posts = existsSync(join(dir, 'posts')) ? readFileSync(join(dir, 'posts'), 'utf8').trim().split('\n') : [];
    return { code: r.status, posts, unknown: existsSync(join(dir, 'unknown')), out: r.stdout + r.stderr };
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

function judge(script) {
  const red = [];
  const ok = play(script, {});
  if (ok.code !== 0 || ok.posts.length || ok.unknown) red.push('OW-1 every door open: exit ' + ok.code + ', ' + ok.posts.length + ' post(s)\n' + ok.out);
  for (const [door, answers] of [['site', ['503']], ['sign-in', ['000']], ['database', ['500']]]) {
    const r = play(script, { [door]: answers });
    const others = ['site', 'sign-in', 'database'].filter((d) => d !== door);
    if (r.code !== 1 || r.posts.length !== 1 || !r.posts[0].includes(door + ' (' + answers[0] + ')') || others.some((d) => r.posts[0].includes(d + ' ('))) red.push('OW-2 ' + door + ' shut: exit ' + r.code + ', posts ' + JSON.stringify(r.posts));
  }
  const blip = play(script, { database: ['000', '200'] });
  if (blip.code !== 0 || blip.posts.length) red.push('OW-3 one dropped request paged: exit ' + blip.code);
  const mute = play(script, { site: ['503'] }, { webhook: '' });
  if (mute.code !== 1 || mute.posts.length) red.push('OW-4 no webhook: exit ' + mute.code);
  return red;
}

const script = stepScript(readFileSync(join(ROOT, FILE), 'utf8'));
if (process.argv.includes('--mutate')) {
  const MUTANTS = [
    ['a shut door passes', 'if [ "$code" != "200" ]; then DOWN=', 'if [ "$code" = "never" ]; then DOWN='],
    ['the run stays green', 'echo "::error title=Hearthrise is not answering::$DOWN"', 'exit 0'],
    ['one failure pages', 'for try in $(seq 1 "$TRIES"); do', 'for try in 1; do'],
    ['the database is never asked', 'for door in site sign-in database; do', 'for door in site sign-in; do'],
    ['nothing is posted', 'if [ -n "$DISCORD_ALERT_WEBHOOK" ]; then', 'if false; then'],
  ];
  let bad = 0;
  for (const [name, from, to] of MUTANTS) {
    if (!script.includes(from)) { console.error('✗ ' + name + ': its line is gone from ' + FILE); bad++; continue; }
    const v = verdict(judge(script.replace(from, to)));
    if (v.kind === 'caught') console.log('  ✓ caught: ' + name + ' (' + v.line.slice(0, 60).split('\n')[0] + ')'); else { console.error('✗ ' + (v.kind === 'escaped' ? 'SURVIVED' : 'HARNESS') + ': ' + name + (v.why ? ' (' + v.why + ')' : '')); bad++; }
  }
  process.exit(bad ? 1 : 0);
}
const red = judge(script);
for (const r of red) console.error('✗ ' + r);
if (!red.length) console.log('outage-watch: OK, each shut door pages once and a dropped request does not');
process.exit(red.length ? 1 : 0);
