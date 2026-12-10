#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/apt-ubuntu-source.mjs — A RUNNER THAT BOOTED WITH NO UBUNTU ARCHIVE GETS ONE, SIGNED, FROM ITS OWN MIRROR LIST
//   (lane/ci-runner-1208, reliability-engineer, 2026-12-10)
//
//   node tools/apt-ubuntu-source.mjs --out=<file> [--packages=a,b] [--mirror-list=/etc/apt/apt-mirrors.txt]
//                                    [--policy=<file>] [--candidates=<file>] [--codename=x] [--arch=amd64] [--keyring=<file>]
//
// WHY. Some ubuntu-26.04 VMs (AWS-provisioned, us-east-1 and us-west-2) boot with /etc/apt/apt-mirrors.txt in place but no apt source
// that reads it, and no Ubuntu archive at all: apt-get update fetches packages.microsoft.com only, and Playwright's --with-deps fails
// twice on "Unable to locate package fonts-unifont" (exit 100). Next 48588009491 in-page-50 (job 149299793031), nightly 48616130368
// perf-3 (149401403782), nightly 48355164805 in-page-48 and in-page-25 (148486238882, 148486253113). The same image on Azure, and most
// AWS VMs, read "Get:1 file:/etc/apt/apt-mirrors.txt Mirrorlist" then the archive's resolute, -updates and -security with universe.
//
// HOW. Run after an index refresh that exited 0, so apt's lists are every source it has. Two readings: `apt-cache policy <packages>`
// (a package the install needs with no candidate) and the bare `apt-cache policy` (an Ubuntu source for this codename, read from its
// signed Release: o=Ubuntu, n=<codename>; another vendor's resolute/main is not the archive). A source is written only when a named
// package has no candidate (or none is named) AND no Ubuntu source for the codename is configured at all: a configured archive that
// lacks a package or a component is not a missing source, and a second source for the same archive with another Signed-By would stop
// apt reading either. The source is deb822: the image's mirror list through mirror+file when it names a mirror, else archive.ubuntu.com
// (and security.ubuntu.com for -security; amd64 and i386 only); <codename>, -updates and -security; main and universe; signed by the
// Ubuntu archive keyring, and no keyring means no source (never an unsigned one).
//
// Prints one line (the decision, and when it adds, what /etc/apt held). Exit 0 always for the action, 2 on a package name apt would
// not take. The decision is proved by tests/apt-ubuntu-source.mjs on real apt readings of the failing and passing runners' states.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { isMain } from '../tests/_is-main.mjs';
import { parseMirrorList } from './apt-mirror-pick.mjs';

export const DEFAULTS = Object.freeze({
  mirrorList: '/etc/apt/apt-mirrors.txt',
  keyrings: Object.freeze(['/usr/share/keyrings/ubuntu-archive-keyring.gpg', '/usr/share/keyrings/ubuntu-archive-keyring.pgp']),
});
const ARCHIVE_ARCHES = new Set(['amd64', 'i386']);
const PACKAGE_NAME = /^[a-z0-9][a-z0-9+.-]+$/;

/** The named packages `apt-cache policy <packages>` gives no candidate: no block (apt prints nothing for an unknown name) or
    "Candidate: (none)". Pure. */
export function noCandidate(text, packages) {
  const cand = new Map(); let cur = null;
  for (const line of String(text).split(/\r?\n/)) {
    const head = /^([^\s:]+)(?::[a-z0-9]+)?:$/.exec(line);
    if (head) { cur = head[1]; if (!cand.has(cur)) cand.set(cur, null); continue; }
    const c = /^\s+Candidate:\s+(\S+)/.exec(line);
    if (c && cur && c[1] !== '(none)') cand.set(cur, c[1]);
  }
  return packages.filter((p) => !cand.get(p));
}
/** The components an Ubuntu archive source for `codename` carries, from the bare `apt-cache policy`'s release lines. Pure. */
export function ubuntuComponents(text, codename) {
  const have = new Set();
  for (const line of String(text).split(/\r?\n/)) {
    const m = /^\s+release\s+(.*)$/.exec(line);
    if (!m) continue;
    const kv = Object.fromEntries(m[1].split(',').map((p) => { const i = p.indexOf('='); return i > 0 ? [p.slice(0, i).trim(), p.slice(i + 1).trim()] : [p.trim(), '']; }));
    if (kv.o === 'Ubuntu' && kv.n === codename && kv.c) have.add(kv.c);
  }
  return have;
}
/** The deb822 source: the image's mirror list when it names a mirror, else the archive's own hosts. Answers { text } or { refused }. Pure. */
export function ubuntuSource({ codename, mirrorList = null, keyring, arch }) {
  if (!keyring) return { refused: 'no Ubuntu archive keyring: no unsigned source is added' };
  const stanza = (uri, suites) => `Types: deb\nURIs: ${uri}\nSuites: ${suites.join(' ')}\nComponents: main universe\nSigned-By: ${keyring}\n`;
  const head = `# tools/apt-ubuntu-source.mjs (.github/actions): this runner booted with no Ubuntu archive source for ${codename}\n`;
  if (mirrorList) return { text: head + stanza(`mirror+file:${mirrorList}`, [codename, `${codename}-updates`, `${codename}-security`]) };
  if (!ARCHIVE_ARCHES.has(arch)) return { refused: `no mirror list and a ${arch || 'unknown'} runner: archive.ubuntu.com serves amd64 and i386 only` };
  return { text: `${head}${stanza('http://archive.ubuntu.com/ubuntu/', [codename, `${codename}-updates`])}\n${stanza('http://security.ubuntu.com/ubuntu/', [`${codename}-security`])}` };
}

/**
 * THE DECISION. `candidates`: `apt-cache policy <packages>`; `policy`: the bare `apt-cache policy`. Answers { add, why, text?, missing }.
 * `noCandidateImpl`, `componentsImpl` and `sourceImpl` are the proof's seams (tests/apt-ubuntu-source.mjs plants its mutants there). Pure.
 */
export function decide({ candidates = '', policy = '', packages = [], codename, mirrorList = null, keyring = null, arch = null,
  noCandidateImpl = noCandidate, componentsImpl = ubuntuComponents, sourceImpl = ubuntuSource }) {
  const none = (why, missing = []) => ({ add: false, why: `${why}: apt's sources are as they were`, missing });
  if (!codename) return none('no VERSION_CODENAME in /etc/os-release');
  const missing = packages.length ? noCandidateImpl(candidates, packages) : [];
  if (packages.length && !missing.length) return none(`apt has a candidate for each of the ${packages.length} package(s)`);
  if (!/^Package files:/m.test(policy)) return none('the bare apt-cache policy read nothing (no "Package files:"), so no reading of the sources', missing);
  const said = packages.length ? `no candidate for ${missing.join(', ')}` : 'no package named';
  const have = componentsImpl(policy, codename);
  if (have.size) return none(`${said}, but an Ubuntu ${codename} source is configured (${[...have].join(' ')}): not a missing source`, missing);
  const s = sourceImpl({ codename, mirrorList, keyring, arch });
  if (s.refused) return none(`${said} and no Ubuntu ${codename} source, yet ${s.refused}`, missing);
  return { add: true, why: `${said} and no Ubuntu ${codename} source: one added from ${mirrorList ? `mirror+file:${mirrorList}` : 'archive.ubuntu.com'}`, text: s.text, missing };
}

/** What /etc/apt held, for the log of a runner that needed the source (the image's defect, named on the next red). */
function aptSourcesSeen(root = '/etc/apt') {
  let files; let active = 0;
  try { files = readdirSync(`${root}/sources.list.d`).join(' ') || '(empty)'; } catch { files = '(none)'; }
  try { active = readFileSync(`${root}/sources.list`, 'utf8').split('\n').filter((l) => /^\s*deb\s/.test(l)).length; } catch { /* no file */ }
  return `sources.list.d: ${files}; sources.list: ${active} deb line(s)`;
}
function osCodename() {
  try { const m = /^VERSION_CODENAME=("?)([^"\n]+)\1$/m.exec(readFileSync('/etc/os-release', 'utf8')); return m ? m[2] : null; } catch { return null; }
}
const read = (cmd, args) => { try { return execFileSync(cmd, args, { encoding: 'utf8', timeout: 20000, stdio: ['ignore', 'pipe', 'pipe'] }); } catch { return ''; } };

/** The whole check on this machine: read apt, decide, write `out` when a source is needed. Answers the line it prints. */
export function ensure({ out = null, packages = [], mirrorList = DEFAULTS.mirrorList, policyFile = null, candidatesFile = null,
  codename = null, arch = null, keyring = null } = {}) {
  const candidates = candidatesFile ? readFileSync(candidatesFile, 'utf8') : packages.length ? read('apt-cache', ['policy', ...packages]) : '';
  const policy = policyFile ? readFileSync(policyFile, 'utf8') : read('apt-cache', ['policy']);
  const list = existsSync(mirrorList) && parseMirrorList(readFileSync(mirrorList, 'utf8')).entries.length ? mirrorList : null;
  const key = keyring ? (existsSync(keyring) ? keyring : null) : DEFAULTS.keyrings.find((k) => existsSync(k)) || null;
  const d = decide({ candidates, policy, packages, codename: codename || osCodename(), mirrorList: list, keyring: key,
    arch: arch || read('dpkg', ['--print-architecture']).trim() || null });
  if (d.add && out) writeFileSync(out, d.text);
  return { line: `apt-ubuntu-source: ${d.why}${d.add ? ` [${aptSourcesSeen()}]` : ''}`, wrote: Boolean(d.add && out), decision: d };
}

if (isMain(import.meta.url)) {
  const arg = (k) => { const a = process.argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : undefined; };
  const packages = (arg('packages') || '').split(',').map((s) => s.trim()).filter(Boolean);
  const bad = packages.filter((p) => !PACKAGE_NAME.test(p));
  if (bad.length) { console.error(`apt-ubuntu-source: --packages names what apt would not take: ${bad.join(', ')}`); process.exit(2); }
  try {
    console.log(ensure({ out: arg('out') || null, packages, mirrorList: arg('mirror-list') || DEFAULTS.mirrorList, policyFile: arg('policy') || null,
      candidatesFile: arg('candidates') || null, codename: arg('codename') || null, arch: arg('arch') || null, keyring: arg('keyring') || null }).line);
  } catch (e) { console.log(`apt-ubuntu-source: ${String(e && e.message || e).slice(0, 160)}: apt's sources are as they were`); }
  process.exit(0);
}
