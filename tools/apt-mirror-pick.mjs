#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/apt-mirror-pick.mjs — THE APT MIRRORS THAT ANSWER AT SPEED GO FIRST (lane/ci-runner-1208, reliability-engineer, 2026-12-08)
//
//   node tools/apt-mirror-pick.mjs [--list=/etc/apt/apt-mirrors.txt] [--out=<file>] [--codename=<x>] [--deadline-ms=6000]
//                                  [--floor-kbs=64] [--demote-first]
//   node tools/apt-mirror-pick.mjs --archive --out=<file> [--targets=<file>] [--codename=<x>] [--arch=<x>] [--list=...] [--keyring=<file>]
//
// WHY. Nightly 48083118766's in-page-23 was cancelled at its 44 minutes with its tests half run: the runner's first apt mirror
// (us-west-2.ec2.archive.ubuntu.com) served 25 to 36 kB/s. The seed's index refresh ran out its 180 s, the install's own refresh
// took 1 min 40 s for 2.6 MB, the 35.1 MB of .debs 16 min 14 s. apt fails over to the next mirror on an ERROR, never on a slow
// one, so every try stayed on it. .github/actions/playwright-chromium runs this before its first apt fetch and again before its
// second try (with --demote-first: the mirror the first try sat on goes last).
//
// HOW. The runner's apt reads the archive through mirror+file:<list> (one URI a line, then tab-separated key:value metadata;
// apt prefers the lowest priority:). Every mirror's dists/<codename>-security/InRelease (about 137 kB, served by every Ubuntu
// archive mirror) is fetched at once, each under --deadline-ms. A mirror that delivers it at --floor-kbs or better passes. The
// passing mirrors keep their order, ahead of every one that did not, and the list is written in that order with priorities 1..N:
// line order and priority agree, so either reading of the file gives the same order. Only the order moves: every mirror stays
// listed, so apt's own failover still has all of them. When the first mirror already passes (a healthy day), or none passes, or
// there is no list, nothing is written and the image's file stands.
//
// THE FLOOR. 64 kB/s: the stalled mirror read 25 to 36; a healthy one reads megabytes a second; a far mirror over TLS spends most
// of a 137 kB fetch on its handshakes and still reads 130 kB/s or more.
//
// THE ARCHIVE ITSELF (--archive; lane/nightly-reds-1211, reliability-engineer, 2026-12-10). Nightly 48616130368's perf-3 got a runner
// (image ubuntu-26.04 20261207.23.1, AWS us-east-1) whose apt read no Ubuntu archive at all: its one source was packages.microsoft.com,
// no mirror list, no archive.ubuntu.com. Every font `playwright install --with-deps` asks for was "Unable to locate package", apt-get
// exited 100, and the second try read the same sources (18 other browser jobs on that image read the archive through the mirror list).
// A retry cannot fix a missing source, so the actions run this before their first fetch: apt's own list of the indexes it would fetch
// (`apt-get indextargets --no-release-info`, no network) is read, and when no Packages index is <codename> main AND <codename> universe
// (the pockets Chromium's libraries and fonts come from), the archive is written back as a deb822 source for the action to install:
// through the image's mirror list when it names a mirror (so the pick above still orders it), else archive.ubuntu.com and
// security.ubuntu.com (ports.ubuntu.com off amd64/i386), signed by the Ubuntu archive keyring when it is there. A runner that already
// reads the archive, or an index list this cannot read (nothing listed, no Release field), writes nothing: a second source for the
// same URI with another Signed-By would break apt, so a doubt leaves the image's sources alone.
//
// Prints one line (the pick and each mirror's reading). Exit 0 always for the action (a pick or a reason), 2 on bad arguments.
// The logic is proved by tests/apt-mirror-pick.mjs against local mirrors (a fast one, a trickling one, a dead one) and, for
// --archive, against a healthy runner's index list and perf-3's.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { performance } from 'node:perf_hooks';
import { isMain } from '../tests/_is-main.mjs';

export const DEFAULTS = Object.freeze({ list: '/etc/apt/apt-mirrors.txt', deadlineMs: 6000, floorKbs: 64 });

/** The mirror list: { entries: [{ uri, meta: [[k, v]] }], comments: [line] }. Blank lines drop; comments keep their text. Pure. */
export function parseMirrorList(text) {
  const entries = []; const comments = [];
  for (const raw of String(text).split(/\r?\n/)) {
    const t = raw.trim();
    if (!t) continue;
    if (t.startsWith('#')) { comments.push(t); continue; }
    const [uri, ...kv] = t.split(/\s+/);
    entries.push({ uri, meta: kv.map((p) => { const i = p.indexOf(':'); return i > 0 ? [p.slice(0, i), p.slice(i + 1)] : [p, null]; }) });
  }
  return { entries, comments };
}
const priorityOf = (e, i) => { const p = e.meta.find(([k]) => k === 'priority'); const n = p ? Number(p[1]) : NaN; return Number.isFinite(n) ? n : 1e6 + i; };
/** The list as apt reads it: entries in apt's order (priority, then line). Pure. */
export function aptOrder(entries) {
  return entries.map((e, i) => ({ e, p: priorityOf(e, i), i })).sort((a, b) => a.p - b.p || a.i - b.i).map((x) => x.e);
}
/**
 * The new order: `passed` (a Set of URIs) first, in apt's order, then the rest in apt's order; `demoteFirst` sends apt's first
 * mirror last before that. Answers { entries (priorities 1..N), changed, why }. Pure.
 */
export function orderMirrors(entries, passed, { demoteFirst = false } = {}) {
  let cur = aptOrder(entries);
  if (demoteFirst && cur.length > 1) cur = [...cur.slice(1), cur[0]];
  if (!cur.some((e) => passed.has(e.uri))) {
    return demoteFirst && cur.length > 1 ? { entries: renumber(cur), changed: true, why: 'no mirror answered at the floor: the first one goes last' }
      : { entries: renumber(aptOrder(entries)), changed: false, why: 'no mirror answered at the floor: left as it was' };
  }
  const next = [...cur.filter((e) => passed.has(e.uri)), ...cur.filter((e) => !passed.has(e.uri))];
  const before = aptOrder(entries);
  const changed = next.some((e, i) => e !== before[i]);
  return { entries: renumber(next), changed, why: changed ? 'a mirror that answers at the floor goes first' : 'the first mirror answers at the floor: left as it was' };
}
function renumber(list) {
  return list.map((e, i) => {
    const meta = e.meta.some(([k]) => k === 'priority') ? e.meta.map(([k, v]) => (k === 'priority' ? [k, String(i + 1)] : [k, v])) : [...e.meta, ['priority', String(i + 1)]];
    return { ...e, meta };
  });
}
/** The file apt reads. Pure. */
export function formatMirrorList({ entries, comments = [] }) {
  return [...comments, ...entries.map((e) => [e.uri, ...e.meta.map(([k, v]) => (v === null ? k : `${k}:${v}`))].join('\t'))].join('\n') + '\n';
}

/** One mirror's reading: its InRelease under the deadline, kB/s over the whole fetch. Never throws. */
export async function probe(uri, codename, { deadlineMs = DEFAULTS.deadlineMs, floorKbs = DEFAULTS.floorKbs, fetchImpl = fetch } = {}) {
  const url = new URL(`dists/${codename}-security/InRelease`, uri.endsWith('/') ? uri : `${uri}/`).href;
  const ac = new AbortController(); const t0 = performance.now(); let bytes = 0;
  const timer = setTimeout(() => ac.abort(), deadlineMs);
  const read = (ok, why) => { const ms = Math.max(1, performance.now() - t0); return { uri, ok, kbs: Math.round(bytes / 1024 / (ms / 1000)), ms: Math.round(ms), bytes, why }; };
  try {
    const res = await fetchImpl(url, { signal: ac.signal, redirect: 'follow' });
    if (!res.ok) return read(false, `HTTP ${res.status}`);
    for await (const chunk of res.body) bytes += chunk.length;
    const r = read(true, null);
    return r.kbs >= floorKbs && bytes > 0 ? r : { ...r, ok: false, why: `${r.kbs} kB/s` };
  } catch (e) {
    return read(false, ac.signal.aborted ? `${Math.round(bytes / 1024)} kB in ${deadlineMs} ms` : String(e && e.message || e).slice(0, 80));
  } finally { clearTimeout(timer); }
}

/** The whole pick: read `list`, probe every mirror at once, write `out` when the order moves. Answers the line it prints. `probeImpl` and
    `orderImpl` are the proof's seams (tests/apt-mirror-pick.mjs plants its mutants there). */
export async function pick({ list = DEFAULTS.list, out = null, codename = null, deadlineMs = DEFAULTS.deadlineMs, floorKbs = DEFAULTS.floorKbs,
  demoteFirst = false, fetchImpl = fetch, probeImpl = probe, orderImpl = orderMirrors } = {}) {
  if (!existsSync(list)) return { line: `apt-mirror-pick: no ${list} (apt is not on a mirror list): nothing to order`, wrote: false };
  const parsed = parseMirrorList(readFileSync(list, 'utf8'));
  if (!parsed.entries.length) return { line: `apt-mirror-pick: ${list} names no mirror: nothing to order`, wrote: false };
  const name = codename || osCodename();
  if (!name) return { line: 'apt-mirror-pick: no VERSION_CODENAME in /etc/os-release: nothing to order', wrote: false };
  const results = await Promise.all(parsed.entries.map((e) => probeImpl(e.uri, name, { deadlineMs, floorKbs, fetchImpl })));
  const passed = new Set(results.filter((r) => r.ok).map((r) => r.uri));
  const o = orderImpl(parsed.entries, passed, { demoteFirst });
  const host = (u) => { try { return new URL(u).host; } catch { return u; } };
  const said = results.map((r) => `${host(r.uri)} ${r.ok ? `${r.kbs} kB/s` : `slow (${r.why})`}`).join(', ');
  if (o.changed && out) writeFileSync(out, formatMirrorList({ entries: o.entries, comments: parsed.comments }));
  return { line: `apt-mirror-pick: ${o.why}${o.changed ? `: ${o.entries.map((e) => host(e.uri)).join(' > ')}` : ''} [${said}]`, wrote: Boolean(o.changed && out), results, order: o };
}
function osCodename() {
  try { const m = /^VERSION_CODENAME=("?)([^"\n]+)\1$/m.exec(readFileSync('/etc/os-release', 'utf8')); return m ? m[2] : null; } catch { return null; }
}

/* ─── THE ARCHIVE ITSELF (header, --archive) ─── */
export const ARCHIVE = Object.freeze({ keyring: '/usr/share/keyrings/ubuntu-archive-keyring.gpg', components: 'main restricted universe multiverse' });

/** `apt-get indextargets` output (deb822 records, blank-line separated) as [{ field (lower case): value }]. Pure. */
export function parseIndexTargets(text) {
  const out = [];
  for (const block of String(text).split(/\r?\n[ \t]*\r?\n/)) {
    const rec = {};
    for (const line of block.split(/\r?\n/)) { const m = /^([A-Za-z][A-Za-z0-9-]*):[ \t]*(.*)$/.exec(line); if (m) rec[m[1].toLowerCase()] = m[2].trim(); }
    if (Object.keys(rec).length) out.push(rec);
  }
  return out;
}

/** Does apt read Ubuntu's archive for `codename`: a Packages index of its main AND of its universe? { ok: true | false | null, why }; null is
    "cannot judge" (nothing listed, or records with no Release field), which writes nothing. Pure. */
export function archiveVerdict(targetsText, codename) {
  const recs = parseIndexTargets(targetsText).filter((r) => !r['created-by'] || r['created-by'] === 'Packages');
  if (!recs.length) return { ok: null, why: 'apt listed no Packages index: cannot judge, sources left as they were' };
  if (!recs.some((r) => r.release)) return { ok: null, why: 'apt\'s index list names no Release: cannot judge, sources left as they were' };
  const has = (c) => recs.some((r) => r.release === codename && r.component === c);
  if (has('main') && has('universe')) return { ok: true, why: `apt reads ${codename} main and universe: sources left as they were` };
  const from = [...new Set(recs.map((r) => r.site || r['repo-uri'] || '?'))].join(', ');
  return { ok: false, why: `apt reads no ${codename} ${['main', 'universe'].filter((c) => !has(c)).join(' or ')} (its sources: ${from})` };
}

/** The Ubuntu archive as one deb822 source file for `codename`: through `mirrorList` (the image's mirror+file list) when given, else the
    archive's own hosts (ports.ubuntu.com off amd64/i386), `keyring` as Signed-By when given. Pure. */
export function archiveSources({ codename, arch = 'amd64', mirrorList = null, keyring = null }) {
  const stanza = (uri, suites) => ['Types: deb', `URIs: ${uri}`, `Suites: ${suites.join(' ')}`, `Components: ${ARCHIVE.components}`, ...(keyring ? [`Signed-By: ${keyring}`] : [])].join('\n') + '\n';
  const pockets = [codename, `${codename}-updates`, `${codename}-backports`];
  if (mirrorList) return stanza(`mirror+file:${mirrorList}`, [...pockets, `${codename}-security`]);
  const ports = !['amd64', 'i386'].includes(arch);
  return stanza(ports ? 'http://ports.ubuntu.com/ubuntu-ports/' : 'http://archive.ubuntu.com/ubuntu/', pockets) + '\n'
    + stanza(ports ? 'http://ports.ubuntu.com/ubuntu-ports/' : 'http://security.ubuntu.com/ubuntu/', [`${codename}-security`]);
}

/** The --archive run: judge `targets` (apt-get indextargets' text), and when apt reads no archive write archiveSources to `out`. Answers
    { line, wrote, verdict }. `verdictImpl` and `sourcesImpl` are the proof's seams (tests/apt-mirror-pick.mjs). */
export function ensureArchive({ targets, codename, arch = 'amd64', list = DEFAULTS.list, keyring = null, out = null,
  verdictImpl = archiveVerdict, sourcesImpl = archiveSources } = {}) {
  if (targets === null || targets === undefined) return { line: 'apt-mirror-pick --archive: apt-get indextargets gave nothing: sources left as they were', wrote: false };
  if (!codename) return { line: 'apt-mirror-pick --archive: no VERSION_CODENAME in /etc/os-release: sources left as they were', wrote: false };
  const v = verdictImpl(targets, codename);
  if (v.ok !== false) return { line: `apt-mirror-pick --archive: ${v.why}`, wrote: false, verdict: v };
  const mirrors = existsSync(list) && parseMirrorList(readFileSync(list, 'utf8')).entries.length ? list : null;
  const text = sourcesImpl({ codename, arch, mirrorList: mirrors, keyring });
  if (out) writeFileSync(out, text);
  return { line: `apt-mirror-pick --archive: ${v.why}: ${out ? 'wrote' : 'would write'} the archive back through ${mirrors ? `mirror+file:${mirrors}` : 'its own hosts'}${keyring ? '' : ', unsigned-by (no keyring file)'}`, wrote: Boolean(out), verdict: v, text };
}
const runText = (cmd, args) => { const r = spawnSync(cmd, args, { encoding: 'utf8', timeout: 20000 }); return r.status === 0 ? r.stdout : null; };

if (isMain(import.meta.url)) {
  const arg = (k) => { const a = process.argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : undefined; };
  const num = (k, d) => { const v = arg(k); if (v === undefined) return d; const n = Number(v); if (!(n > 0)) { console.error(`apt-mirror-pick: --${k} must be a positive number, not ${v}`); process.exit(2); } return n; };
  if (process.argv.includes('--archive')) {
    try {
      const t = arg('targets');
      const targets = t ? readFileSync(t, 'utf8') : runText('apt-get', ['indextargets', '--no-release-info', 'Created-By: Packages']);
      const keyring = arg('keyring') || ARCHIVE.keyring;
      const arch = arg('arch') || (runText('dpkg', ['--print-architecture']) || 'amd64').trim();
      console.log(ensureArchive({ targets, codename: arg('codename') || osCodename(), arch, list: arg('list') || DEFAULTS.list,
        keyring: existsSync(keyring) ? keyring : null, out: arg('out') || null }).line);
    } catch (e) { console.log(`apt-mirror-pick --archive: ${String(e && e.message || e).slice(0, 160)}: sources left as they were`); }
    process.exit(0);
  }
  pick({ list: arg('list') || DEFAULTS.list, out: arg('out') || null, codename: arg('codename') || null, deadlineMs: num('deadline-ms', DEFAULTS.deadlineMs),
    floorKbs: num('floor-kbs', DEFAULTS.floorKbs), demoteFirst: process.argv.includes('--demote-first') })
    .then((r) => { console.log(r.line); process.exit(0); })
    .catch((e) => { console.log(`apt-mirror-pick: ${String(e && e.message || e).slice(0, 160)}: the list is as it was`); process.exit(0); });
}
