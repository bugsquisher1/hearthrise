// pushed-check.mjs (0 gens): read-back of what is PUSHED, not the working copy. For each ground, extracts HEAD's <gid>-final into a temp
// dir (git archive) and box-checks every idle and walk row's `source` path from <gid>/import-list.json there (idles: [box] + alive;
// walks: --walk). The `from` field names the RAW drawn frames the lay started from (provenance only, never the import); it also lists
// which `from` folders would fail, so a reader taking `from` by mistake knows what it would get. It also FAILS when any pass/repour row's
// `source` path (file or folder, under art/world-src/gen-2026-12-14/) is missing from HEAD (an ignored icons/ folder bit twice).
// Run on every push.  node pushed-check.mjs <gid>...
import { execSync } from 'node:child_process'; import { readFileSync, mkdtempSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
const PRE = 'art/world-src/gen-2026-12-14/', run = (c) => { try { return execSync(c, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }); } catch (e) { return e.stdout || ''; } };
let bad = 0; const inHead = new Set(execSync('git ls-tree -r --name-only HEAD .', { encoding: 'utf8', maxBuffer: 1 << 28 }).split('\n'));
const present = (p) => inHead.has(p) || [...inHead].some((f) => f.startsWith(p + '/'));
for (const gid of process.argv.slice(2)) {
  const tmp = mkdtempSync(join(tmpdir(), 'pushed-')); execSync(`git archive HEAD ${[gid + "-final", gid].filter((p) => present(p)).join(" ")} | tar --force-local -x -C "${tmp.replace(/\\/g, "/")}"`, { shell: "bash" });
  const all = JSON.parse(readFileSync(`${gid}/import-list.json`, 'utf8')).rows.filter((r) => r.source && r.source.startsWith(PRE) && r.verdict !== 'reject');
  const missing = all.filter((r) => !present(r.source.slice(PRE.length))); bad += missing.length;
  console.log(`${gid}: ${all.length - missing.length}/${all.length} source paths in HEAD`); for (const r of missing) console.log('  MISSING ' + r.source);
  const rows = JSON.parse(readFileSync(`${gid}/import-list.json`, 'utf8')).rows.filter((r) => r.verdict === 'pass' && (r.clip === 'idle' || r.clip === 'walk'));
  const out = { idle: [], walk: [] }, raw = { idle: [], walk: [] };
  for (const r of rows) { out[r.clip].push(join(tmp, r.source.replace(PRE, ''))); if (r.from) raw[r.clip].push(join(tmp, r.from)); }
  const fails = (list, walk) => run(`node box-check.mjs ${walk ? '--walk ' : ''}${list.map((p) => `"${p}"`).join(' ')}`).split('\n').filter((l) => l.startsWith('FAIL')).map((l) => l.replace(tmp.replace(/\\/g, '/') + '/', '').replace(tmp + '\\', ''));
  const iF = fails(out.idle, false), wF = fails(out.walk, true), rF = fails(raw.idle, false);
  bad += iF.length; console.log(`${gid}: pushed source idles ${out.idle.length - iF.length}/${out.idle.length} pass; walks ${out.walk.length - wF.length}/${out.walk.length} pass`);
  for (const l of [...iF, ...wF]) console.log('  pushed ' + l);
  console.log(`  raw 'from' idles that would fail if read instead: ${rF.length}${rF.length ? ' (' + [...new Set(rF.map((l) => (l.split(' ').pop().match(/([a-z_]+)[\\/]idle[\\/]/) || [])[1]))].join(', ') + ')' : ''}`);
}
process.exit(bad ? 1 : 0);
