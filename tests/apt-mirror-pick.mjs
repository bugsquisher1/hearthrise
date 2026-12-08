#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/apt-mirror-pick.mjs — A SLOW APT MIRROR GOES BEHIND ONE THAT ANSWERS, WITHIN ITS DEADLINE, AND NONE IS DROPPED
//
// tools/apt-mirror-pick.mjs orders the runner's apt mirror list before .github/actions/playwright-chromium fetches anything
// (nightly 48083118766: in-page-23 cancelled at 44 min behind a mirror serving 25 to 36 kB/s). Here, four local mirrors on
// 127.0.0.1: FAST (the file at once), UNDER (the whole file, under the floor), STALLED (a few kB, then nothing) and DEAD (404).
//
//   PICK-1  UNDER first, then FAST, STALLED, DEAD: written FAST > UNDER > STALLED > DEAD, priorities 1..4, every mirror and its
//           other metadata kept, the comment kept
//   PICK-2  FAST already first: nothing written (a healthy day leaves the image's file alone)
//   PICK-3  no mirror answers: nothing written
//   PICK-4  no list: nothing written, said so
//   PICK-5  the stalled probe ends at its deadline (the whole pick inside deadline + 2 s)
//   PICK-6  --demote-first (the second try): the mirror the first try sat on goes behind the other one that answers
//   PICK-7  apt's order is priority, not line: FAST on line 1 at priority 2, UNDER on line 2 at priority 1, is reordered
//   PICK-8  the command line: --list --out --codename --deadline-ms write PICK-1's file, exit 0
//
// Every run then plants five mutants through pick()'s seams, each of which must turn an arm red: a probe blind to the floor, a
// probe with no deadline, an order that drops the mirrors that did not answer, an order that reads lines and not priorities, and
// a pick that writes when nothing moved. No network beyond 127.0.0.1; about 7 s.
//
// Exit: 0 green · 1 an arm red · 2 harness (a mutant went uncaught, or a local mirror would not start).
//
// ci-step: client-guards | Apt mirror pick - a slow mirror goes behind one that answers, within its deadline, none dropped
// ci-run: node tests/apt-mirror-pick.mjs
// ════════════════════════════════════════════════════════════════════════
import { createServer } from 'node:http';
import { mkdtempSync, writeFileSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { pick, probe, orderMirrors, parseMirrorList } from '../tools/apt-mirror-pick.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BODY = Buffer.alloc(48 * 1024, 0x41);   // an InRelease's worth for the test's floor (the real one is about 137 kB)
/* UNDER's whole file takes 12 ticks of 160 ms (1.9 s): the deadline leaves it a second of a loaded runner's timer drift, so the floor,
   not the deadline, is what reads it slow (the floor-blind mutant needs that) */
const DEADLINE = 3000; const FLOOR = 64; const CODE = 'testy';

function mirror(kind) {
  const srv = createServer((req, res) => {
    if (!req.url.endsWith(`/dists/${CODE}-security/InRelease`) || kind === 'dead') { res.statusCode = 404; res.end(); return; }
    res.setHeader('content-length', String(BODY.length));
    if (kind === 'fast') { res.end(BODY); return; }
    if (kind === 'stalled') { res.write(BODY.subarray(0, 4096)); return; }   // then nothing, ever
    let at = 0;                                                               // under: 4 kB every 160 ms = 25 kB/s, done in ~1.9 s
    const t = setInterval(() => { res.write(BODY.subarray(at, at + 4096)); at += 4096; if (at >= BODY.length) { clearInterval(t); res.end(); } }, 160);
    res.on('close', () => clearInterval(t));
  });
  return new Promise((ok, no) => { srv.once('error', no); srv.listen(0, '127.0.0.1', () => ok({ srv, uri: `http://127.0.0.1:${srv.address().port}/ubuntu/` })); });
}

const dir = mkdtempSync(join(tmpdir(), 'hr-apt-mirror-'));
let n = 0;
const listFile = (text) => { const f = join(dir, `list-${++n}.txt`); writeFileSync(f, text); return f; };

async function main() {
  let M;
  try { M = Object.fromEntries(await Promise.all(['fast', 'under', 'stalled', 'dead'].map(async (k) => [k, await mirror(k)]))); }
  catch (e) { console.error(`apt-mirror-pick: a local mirror would not start: ${e.message}`); return 2; }
  const U = Object.fromEntries(Object.entries(M).map(([k, v]) => [k, v.uri]));
  const base = { codename: CODE, deadlineMs: DEADLINE, floorKbs: FLOOR };
  const L1 = `# the runner's mirrors\n${U.under}\tpriority:1\ttype:index\n${U.fast}\tpriority:2\n${U.stalled}\tpriority:3\n${U.dead}\tpriority:4\n`;
  const want1 = `# the runner's mirrors\n${U.fast}\tpriority:1\n${U.under}\tpriority:2\ttype:index\n${U.stalled}\tpriority:3\n${U.dead}\tpriority:4\n`;

  /* The arms, each over an implementation (seams of pick()); every one must hold on the shipped code. */
  const run = (I, list, extra = {}) => { const out = join(dir, `out-${++n}.txt`); return pick({ ...base, list, out, ...I, ...extra }).then((r) => ({ ...r, out, text: existsSync(out) ? readFileSync(out, 'utf8') : null })); };
  const within = (p, ms) => Promise.race([p, new Promise((r) => setTimeout(() => r({ hung: true }), ms))]);
  const arms = [
    ['PICK-1', 'a slow first mirror goes behind the one that answers, every mirror and its metadata kept', async (I) => {
      const r = await within(run(I, listFile(L1)), DEADLINE + 2000);
      return !r.hung && r.wrote && r.text === want1 ? null : `wrote ${r.hung ? 'nothing (hung)' : JSON.stringify(r.text)}; want ${JSON.stringify(want1)}`;
    }],
    ['PICK-2', 'a healthy first mirror leaves the file alone', async (I) => {
      const r = await within(run(I, listFile(`${U.fast}\tpriority:1\n${U.under}\tpriority:2\n`)), DEADLINE + 2000);
      return !r.hung && !r.wrote && r.text === null ? null : `wrote ${JSON.stringify(r.text)} (${r.line})`;
    }],
    ['PICK-3', 'no mirror answers: nothing written', async (I) => {
      const r = await within(run(I, listFile(`${U.under}\tpriority:1\n${U.dead}\tpriority:2\n`)), DEADLINE + 2000);
      return !r.hung && !r.wrote ? null : `wrote ${JSON.stringify(r.text)} (${r.line})`;
    }],
    ['PICK-4', 'no list: nothing written, said so', async (I) => {
      const r = await run(I, join(dir, 'missing.txt'));
      return !r.wrote && /no .*missing\.txt/.test(r.line) ? null : r.line;
    }],
    ['PICK-5', 'the stalled probe ends at its deadline', async (I) => {
      const t0 = Date.now(); const r = await within(run(I, listFile(`${U.stalled}\tpriority:1\n${U.fast}\tpriority:2\n`)), DEADLINE + 2000);
      return !r.hung && Date.now() - t0 < DEADLINE + 2000 && r.wrote ? null : r.hung ? `the pick was still running after ${DEADLINE + 2000} ms` : r.line;
    }],
    ['PICK-6', '--demote-first: the mirror the first try sat on goes behind the other that answers', async (I) => {
      const r = await within(run(I, listFile(`${U.fast}\tpriority:1\n${U.fast.replace('/ubuntu/', '/ubuntu2/')}\tpriority:2\n`), { demoteFirst: true }), DEADLINE + 2000);
      const want = `${U.fast.replace('/ubuntu/', '/ubuntu2/')}\tpriority:1\n${U.fast}\tpriority:2\n`;
      return !r.hung && r.text === want ? null : `wrote ${JSON.stringify(r.text)}`;
    }],
    ['PICK-7', 'apt\'s order is priority, not line', async (I) => {
      const r = await within(run(I, listFile(`${U.fast}\tpriority:2\n${U.under}\tpriority:1\n`)), DEADLINE + 2000);
      return !r.hung && r.text === `${U.fast}\tpriority:1\n${U.under}\tpriority:2\n` ? null : `wrote ${JSON.stringify(r.text)} (${r.line})`;
    }],
  ];
  const real = {};
  /* PICK-8: the command line, as the action calls it; asynchronous and beside the arms (the local mirrors live in this process,
     so a blocking spawn would starve them) */
  const out8 = join(dir, 'out-cli.txt');
  const [results, cli] = await Promise.all([Promise.all(arms.map(async ([id, what, f]) => [id, what, await f(real)])), new Promise((done) => {
    const c = spawn(process.execPath, [join(ROOT, 'tools', 'apt-mirror-pick.mjs'), `--list=${listFile(L1)}`, `--out=${out8}`, `--codename=${CODE}`, `--deadline-ms=${DEADLINE}`], { timeout: DEADLINE + 10000 });
    let stdout = ''; c.stdout.on('data', (d) => { stdout += d; }); c.stderr.on('data', (d) => { stdout += d; });
    c.on('close', (status) => done({ status, stdout }));
  })]);
  let red = 0;
  for (const [id, what, why] of results) { console.log(`  ${why ? 'RED ' : 'ok  '} ${id} ${what}${why ? `: ${why}` : ''}`); if (why) red++; }
  const cliOk = cli.status === 0 && existsSync(out8) && readFileSync(out8, 'utf8') === want1;
  console.log(`  ${cliOk ? 'ok  ' : 'RED '} PICK-8 the command line writes PICK-1's file, exit 0${cliOk ? '' : `: exit ${cli.status}, ${(cli.stdout || '').trim().slice(0, 200)}`}`);
  if (!cliOk) red++;
  if (red) return 1;

  /* THE MUTANTS, through pick()'s seams: each must turn at least one arm red */
  const mutants = [
    ['a probe blind to the floor', { probeImpl: (u, c, o) => probe(u, c, { ...o, floorKbs: 0 }) }],
    ['a probe with no deadline', { probeImpl: (u, c, o) => probe(u, c, { ...o, deadlineMs: 600000 }) }],
    ['an order that drops the mirrors that did not answer', { orderImpl: (e, p, o) => { const r = orderMirrors(e, p, o); return { ...r, entries: r.entries.filter((x) => p.has(x.uri)) }; } }],
    ['an order that reads lines, not priorities', { orderImpl: (e, p, o) => orderMirrors(e.map((x) => ({ ...x, meta: x.meta.filter(([k]) => k !== 'priority') })), p, o) }],
    ['a pick that writes when nothing moved', { orderImpl: (e, p, o) => ({ ...orderMirrors(e, p, o), changed: true }) }],
  ];
  let missed = 0;
  const rounds = await Promise.all(mutants.map(async ([what, I]) => [what, (await Promise.all(arms.map(async ([id, , f]) => [id, await f(I)]))).filter(([, why]) => why).map(([id]) => id)]));
  for (const [what, caught] of rounds) {
    console.log(`  ${caught.length ? 'caught' : 'MISSED'}  ${what}${caught.length ? ` (${caught.join(', ')})` : ''}`);
    if (!caught.length) missed++;
  }
  return missed ? 2 : 0;
}

const code = await main().catch((e) => { console.error(e && e.stack || e); return 2; });
try { rmSync(dir, { recursive: true, force: true }); } catch { /* a temp dir */ }
console.log(code === 0 ? 'apt-mirror-pick green: a slow mirror goes behind one that answers, inside its deadline, none dropped; 5/5 mutants caught' : `apt-mirror-pick ${code === 1 ? 'RED' : 'HARNESS'}`);
process.exit(code);
