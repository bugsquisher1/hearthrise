#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/apt-ubuntu-source.mjs — A RUNNER WITH NO UBUNTU ARCHIVE GETS ONE, SIGNED; A RUNNER WITH ONE IS LEFT ALONE
//
// tools/apt-ubuntu-source.mjs decides, after an index refresh, whether the runner needs a Ubuntu archive source (job 149299793031: an
// ubuntu-26.04 VM whose apt fetched packages.microsoft.com only, Playwright's fonts unlocatable). The readings below are real apt
// output (apt 2.8, a private apt root: Microsoft's resolute repository alone, then with the source this tool wrote, fetched and
// verified against the Ubuntu archive keyring), paths set to the runner's.
//
//   SRC-1  the broken runner: a source from the image's mirror list, resolute + -updates + -security, main universe, signed
//   SRC-2  the healthy runner (every probe font has a candidate): nothing written
//   SRC-3  an Ubuntu source configured that lacks a font (main only): nothing (a second source for one archive can stop apt)
//   SRC-4  no mirror list: archive.ubuntu.com for the release and -updates, security.ubuntu.com for -security, both signed
//   SRC-5  no keyring: nothing (never an unsigned source); a non-amd64 runner with no mirror list: nothing
//   SRC-6  the PostgreSQL install (no package named): Microsoft's resolute/main is not the archive, so the broken runner adds; the
//          healthy one does not
//   SRC-7  apt-cache read nothing (no "Package files:"): nothing
//   SRC-8  the command line, as the actions call it: SRC-1's file from --policy/--candidates, exit 0; the healthy texts write
//          nothing, exit 0; a package name apt would not take, exit 2
//   SRC-9  the wiring: both actions run the tool after an index refresh and before their install, copy what it writes into
//          /etc/apt/sources.list.d and refresh again, each fetch under a deadline
//
// Every run then plants eight mutants through decide()'s seams and the actions' text, each of which must turn an arm red. Pure: no
// network, no apt; well under a second.
//
// Exit: 0 green · 1 an arm red · 2 harness (a mutant went uncaught).
//
// ci-step: client-guards | Apt Ubuntu source - a runner booted with no Ubuntu archive gets one, signed, and one with it is left alone
// ci-run: node tests/apt-ubuntu-source.mjs
// ════════════════════════════════════════════════════════════════════════
import { mkdtempSync, writeFileSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { decide, ubuntuSource } from '../tools/apt-ubuntu-source.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const LIST = '/etc/apt/apt-mirrors.txt'; const KEY = '/usr/share/keyrings/ubuntu-archive-keyring.gpg'; const CODE = 'resolute';
const FONTS = ['fonts-freefont-ttf', 'fonts-unifont', 'xfonts-cyrillic', 'xfonts-scalable', 'fonts-ipafont-gothic', 'fonts-wqy-zenhei', 'fonts-tlwg-loma-otf'];
const MS = ['all', 'amd64'].map((b) => ` 500 https://packages.microsoft.com/ubuntu/26.04/prod resolute/main ${b} Packages\n`
  + `     release o=microsoft-ubuntu-resolute-prod resolute,a=resolute,n=resolute,l=microsoft-ubuntu-resolute-prod resolute,c=main,b=${b}\n`
  + '     origin packages.microsoft.com\n').join('');
const UB = (suites, comps) => suites.flatMap((a) => comps.map((c) => ` 500 mirror+file:${LIST} ${a}/${c} amd64 Packages\n`
  + `     release v=26.04,o=Ubuntu,a=${a},n=resolute,l=Ubuntu,c=${c},b=amd64\n`)).join('');
const POLICY = (body) => `Package files:\n 100 /var/lib/dpkg/status\n     release a=now\n${body}Pinned packages:\n`;
const POLICY_BROKEN = POLICY(MS);
const POLICY_HEALTHY = POLICY(MS + UB(['resolute-security', 'resolute-updates', 'resolute'], ['universe', 'main']));
const POLICY_MAIN_ONLY = POLICY(MS + UB(['resolute-security', 'resolute-updates', 'resolute'], ['main']));
/* apt prints nothing for a name no source carries; fonts-freefont-ttf was "referred to by another package" on the broken runner */
const CAND_BROKEN = 'fonts-freefont-ttf:\n  Installed: (none)\n  Candidate: (none)\n  Version table:\n';
const CAND_HEALTHY = FONTS.map((p) => `${p}:\n  Installed: (none)\n  Candidate: 1:1.0-1build1\n  Version table:\n     1:1.0-1build1 500\n`
  + `        500 mirror+file:${LIST} resolute/universe amd64 Packages\n`).join('');
const WANT_MIRROR = `# tools/apt-ubuntu-source.mjs (.github/actions): this runner booted with no Ubuntu archive source for resolute\n`
  + `Types: deb\nURIs: mirror+file:${LIST}\nSuites: resolute resolute-updates resolute-security\nComponents: main universe\nSigned-By: ${KEY}\n`;
const WANT_ARCHIVE = `# tools/apt-ubuntu-source.mjs (.github/actions): this runner booted with no Ubuntu archive source for resolute\n`
  + `Types: deb\nURIs: http://archive.ubuntu.com/ubuntu/\nSuites: resolute resolute-updates\nComponents: main universe\nSigned-By: ${KEY}\n\n`
  + `Types: deb\nURIs: http://security.ubuntu.com/ubuntu/\nSuites: resolute-security\nComponents: main universe\nSigned-By: ${KEY}\n`;
const ACTIONS = [
  ['.github/actions/playwright-chromium/action.yml', /^\s*timeout\b[^\n]*npx playwright install --with-deps chromium/m],
  ['.github/actions/postgres-17/action.yml', /^\s*timeout\b[^\n]*apt-get install -y[^\n]*postgresql-17/m],
];

/** SRC-9's reading of one action's text: null when the tool is wired, else why. Pure. */
function wiring(text, installRe) {
  const def = /^(\s*)ensure_ubuntu_source\(\) \{\n([\s\S]*?)^\1\}$/m.exec(text);
  if (!def) return 'no ensure_ubuntu_source() function';
  const body = def[2];
  const at = (re, from = 0) => { const m = re.exec(body.slice(from)); return m ? from + m.index : -1; };
  const tool = at(/\btimeout \d+ node tools\/apt-ubuntu-source\.mjs --out=/);
  const copy = at(/sudo cp [^\n]*\/etc\/apt\/sources\.list\.d\/[\w.-]+\.sources/, Math.max(0, tool));
  const again = at(/timeout -k \d+ \d+ sudo apt-get update/, Math.max(0, copy));
  if (tool < 0) return 'the function does not run tools/apt-ubuntu-source.mjs under a deadline';
  if (copy < 0) return 'the function does not copy what the tool writes into /etc/apt/sources.list.d after running it';
  if (again < 0) return 'the function does not refresh the index under a deadline after the copy';
  const rest = text.slice(0, def.index) + ' '.repeat(def[0].length) + text.slice(def.index + def[0].length);
  const refresh = /^\s*(?:if )?timeout -k \d+ \d+ sudo apt-get update\b/m.exec(rest);
  const call = /^\s*(?:if [^\n]*then )?ensure_ubuntu_source\b(?!\(\))/m.exec(rest);
  const install = installRe.exec(rest);
  if (!call) return 'the action never calls ensure_ubuntu_source';
  if (!refresh || refresh.index > call.index) return 'the action calls ensure_ubuntu_source before any index refresh';
  if (!install || call.index > install.index) return 'the action calls ensure_ubuntu_source only after its install';
  return null;
}

const dir = mkdtempSync(join(tmpdir(), 'hr-apt-src-'));
let n = 0;
const file = (text) => { const f = join(dir, `f-${++n}.txt`); writeFileSync(f, text); return f; };

function main() {
  const base = { packages: FONTS, codename: CODE, mirrorList: LIST, keyring: KEY, arch: 'amd64' };
  const actionText = Object.fromEntries(ACTIONS.map(([p]) => [p, readFileSync(join(ROOT, p), 'utf8')]));
  /* The arms, each over the seams (I) and the actions' text (A); every one must hold on the shipped code and files. */
  const arms = [
    ['SRC-1', 'the broken runner gets a signed source from its own mirror list', (I) => {
      const d = decide({ ...base, candidates: CAND_BROKEN, policy: POLICY_BROKEN, ...I });
      return d.add && d.text === WANT_MIRROR && d.missing.length === FONTS.length ? null : `${d.why}; wrote ${JSON.stringify(d.text)}`;
    }],
    ['SRC-2', 'the healthy runner is left alone', (I) => {
      const d = decide({ ...base, candidates: CAND_HEALTHY, policy: POLICY_HEALTHY, ...I });
      return !d.add ? null : d.why;
    }],
    ['SRC-3', 'a configured archive that lacks a font is not a missing source', (I) => {
      const d = decide({ ...base, candidates: CAND_BROKEN, policy: POLICY_MAIN_ONLY, ...I });
      return !d.add && /source is configured/.test(d.why) ? null : d.why;
    }],
    ['SRC-4', 'no mirror list: archive.ubuntu.com and security.ubuntu.com, signed', (I) => {
      const d = decide({ ...base, mirrorList: null, candidates: CAND_BROKEN, policy: POLICY_BROKEN, ...I });
      return d.add && d.text === WANT_ARCHIVE ? null : `${d.why}; wrote ${JSON.stringify(d.text)}`;
    }],
    ['SRC-5', 'no keyring: no source; a non-amd64 runner with no mirror list: no source', (I) => {
      const a = decide({ ...base, keyring: null, candidates: CAND_BROKEN, policy: POLICY_BROKEN, ...I });
      const b = decide({ ...base, mirrorList: null, arch: 'arm64', candidates: CAND_BROKEN, policy: POLICY_BROKEN, ...I });
      return !a.add && /unsigned/.test(a.why) && !b.add ? null : `${a.why} | ${b.why}`;
    }],
    ['SRC-6', 'the PostgreSQL install: another vendor\'s resolute/main is not the archive', (I) => {
      const a = decide({ ...base, packages: [], policy: POLICY_BROKEN, ...I });
      const b = decide({ ...base, packages: [], policy: POLICY_HEALTHY, ...I });
      return a.add && a.text === WANT_MIRROR && !b.add ? null : `${a.why} | ${b.why}`;
    }],
    ['SRC-7', 'apt-cache read nothing: no source', (I) => {
      const d = decide({ ...base, candidates: '', policy: '', ...I });
      return !d.add ? null : d.why;
    }],
    ['SRC-9', 'both actions run the tool after a refresh and before their install, then copy and refresh again', (I, A) => {
      const why = ACTIONS.map(([p, re]) => { const w = wiring(A[p], re); return w && `${p}: ${w}`; }).filter(Boolean);
      return why.length ? why.join('; ') : null;
    }],
  ];
  const results = arms.map(([id, what, f]) => [id, what, f({}, actionText)]);
  let red = 0;
  for (const [id, what, why] of results) { console.log(`  ${why ? 'RED ' : 'ok  '} ${id} ${what}${why ? `: ${why}` : ''}`); if (why) red++; }

  /* SRC-8: the command line, as the actions call it */
  const tool = join(ROOT, 'tools', 'apt-ubuntu-source.mjs');
  const cli = (args) => spawnSync(process.execPath, [tool, ...args], { encoding: 'utf8', timeout: 20000 });
  const list = file(`http://us-east-1.ec2.archive.ubuntu.com/ubuntu/\tpriority:1\nhttp://archive.ubuntu.com/ubuntu/\tpriority:2\n`);
  const key = file('a keyring');
  const common = [`--packages=${FONTS.join(',')}`, `--mirror-list=${list}`, `--keyring=${key}`, `--codename=${CODE}`, '--arch=amd64'];
  const out1 = join(dir, 'broken.sources'); const out2 = join(dir, 'healthy.sources');
  const c1 = cli([`--out=${out1}`, `--policy=${file(POLICY_BROKEN)}`, `--candidates=${file(CAND_BROKEN)}`, ...common]);
  const c2 = cli([`--out=${out2}`, `--policy=${file(POLICY_HEALTHY)}`, `--candidates=${file(CAND_HEALTHY)}`, ...common]);
  const c3 = cli([`--out=${out2}`, '--packages=fonts-unifont;rm', `--policy=${file(POLICY_BROKEN)}`]);
  const want1 = WANT_MIRROR.replace(`mirror+file:${LIST}`, `mirror+file:${list}`).replace(`Signed-By: ${KEY}`, `Signed-By: ${key}`);
  const cliWhy = [
    c1.status === 0 && existsSync(out1) && readFileSync(out1, 'utf8') === want1 ? null : `broken: exit ${c1.status}, ${(c1.stdout + c1.stderr).trim().slice(0, 200)}`,
    c2.status === 0 && !existsSync(out2) ? null : `healthy: exit ${c2.status}, wrote ${existsSync(out2)}`,
    c3.status === 2 ? null : `a bad package name: exit ${c3.status}`,
  ].filter(Boolean);
  console.log(`  ${cliWhy.length ? 'RED ' : 'ok  '} SRC-8 the command line: the broken texts write SRC-1's file, the healthy write nothing, a bad name exits 2${cliWhy.length ? `: ${cliWhy.join('; ')}` : ''}`);
  if (cliWhy.length) red++;
  if (red) return 1;

  /* THE MUTANTS, through decide()'s seams and the actions' text: each must turn at least one arm red */
  const strip = (t) => t.replace(/^(\s*)(?:if [^\n]*then )?ensure_ubuntu_source "?--packages[^\n]*$|^(\s*)ensure_ubuntu_source$/gm, '$1$2:');
  const mutants = [
    ['the fact unread: a package with no candidate reads as one with', { noCandidateImpl: () => [] }],
    ['another vendor\'s resolute/main counts as the Ubuntu archive', { componentsImpl: (t, c) => { const s = new Set(); for (const m of String(t).matchAll(/n=([^,\s]+)[^\n]*?c=(\w+)/g)) if (m[1] === c) s.add(m[2]); return s; } }],
    ['a configured archive is added again', { componentsImpl: () => new Set() }],
    ['an unsigned source', { sourceImpl: (o) => ubuntuSource({ ...o, keyring: o.keyring || 'none' }) }],
    ['the archive, not the image\'s mirror list', { sourceImpl: (o) => ubuntuSource({ ...o, mirrorList: null }) }],
    ['no -security pocket', { sourceImpl: (o) => { const s = ubuntuSource(o); return s.text ? { text: s.text.replace(/ resolute-security/g, '') } : s; } }],
    ['the check dropped from both actions', { A: Object.fromEntries(Object.entries(actionText).map(([p, t]) => [p, strip(t)])) }],
    ['the check run before the index refresh', { A: Object.fromEntries(Object.entries(actionText).map(([p, t]) => [p, strip(t).replace(/^(\s*)pick_mirror$/m, '$1pick_mirror\n$1ensure_ubuntu_source')])) }],
  ];
  let missed = 0;
  for (const [what, { A, ...I }] of mutants) {
    const caught = arms.filter(([, , f]) => f(I, A || actionText)).map(([id]) => id);
    console.log(`  ${caught.length ? 'caught' : 'MISSED'}  ${what}${caught.length ? ` (${caught.join(', ')})` : ''}`);
    if (!caught.length) missed++;
  }
  return missed ? 2 : 0;
}

let code;
try { code = main(); } catch (e) { console.error(e && e.stack || e); code = 2; }
try { rmSync(dir, { recursive: true, force: true }); } catch { /* a temp dir */ }
console.log(code === 0 ? 'apt-ubuntu-source green: a runner with no Ubuntu archive gets a signed one from its mirror list, one with it is left alone; 8/8 mutants caught' : `apt-ubuntu-source ${code === 1 ? 'RED' : 'HARNESS'}`);
process.exit(code);
