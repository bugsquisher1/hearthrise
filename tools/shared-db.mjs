#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// tools/shared-db.mjs — THE TEST DATABASE main BUILDS ONCE, AND WHAT KEEPS IT HONEST (2026-12-23)
//
//   node tools/shared-db.mjs --warm             build the chain's end, and two points before it, into the snapshot folder, and keep the
//                                               newest four (.github/workflows/shared-db.yml, on main; .github/actions/db-cache restores them)
//   node tools/shared-db.mjs --hold [--dir=D]   replay the chain from zero and hold every shared snapshot in D (default
//                                               $RUNNER_TEMP/shared-db) to it: red when one is not what the files build
//   node tools/shared-db.mjs --selftest         both on a short chain, and each planted lie caught
//   --end=N plays the first N files only (the selftest's)
//
// WHY TWO POINTS BEFORE THE END. A release is built on main, so its chain starts with main's and a job applies only what is new. Two
// lanes' files may sit below main's last one, though (their numbers were handed out early), and a job can restore only what stands
// before the first of them. 75 and 150 files back cost a job a minute or less where the next one, a checkpoint every 200, costs two.
//
// WHY --hold. A snapshot's name is the text of its migrations and its fingerprint is taken when it is built, so a wrong one is refused,
// except by a fault in that very code. By day 35 jobs believe the snapshots; this is the one replay from zero that does not.
// Exit: 0 green · 1 a shared snapshot is not what the files build · 2 harness.
// ═══════════════════════════════════════════════════════════════════════════
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { MIN_PREFIX_FILES, ROOT, cacheDir, fingerprint, fingerprintsIn } from '../tests/pglite-template.mjs';
import { bootReplay, chainFiles } from '../tests/schema-replay.mjs';

const SELF = fileURLToPath(import.meta.url);
/* How far before the end the points stand, and how many snapshots a run on main saves (about 55 MB each). */
const BACK = [150, 75, 0];
const KEEP = 4;

/** Build the points in order, each on the one before it, and drop every snapshot but the newest KEEP. */
async function warm(end) {
  const files = (await chainFiles()).slice(0, end);
  for (const n of BACK.map((b) => files.length - b).filter((x) => x >= MIN_PREFIX_FILES)) {
    const t0 = Date.now();
    const r = await bootReplay({ upTo: files[n - 1][0], raw: true });
    console.log(`  ${files[n - 1][0]}: ${r.cache.restoredAt} of ${n} restored, ${n - r.cache.restoredAt} applied, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
    await r.db.close();
  }
  const dir = cacheDir();
  const kept = Object.keys(fingerprintsIn(dir)).sort((a, b) => statSync(join(dir, `${b}.json`)).mtimeMs - statSync(join(dir, `${a}.json`)).mtimeMs).slice(0, KEEP);
  if (!kept.length) { console.error('shared-db --warm: no snapshot was stored'); return 1; }
  for (const f of readdirSync(dir)) if (!kept.includes(f.slice(0, 32))) rmSync(join(dir, f), { force: true });
  console.log(`shared-db --warm: ${kept.length} snapshot(s) kept, ${(readdirSync(dir).reduce((n, f) => n + statSync(join(dir, f)).size, 0) / 1048576).toFixed(0)} MB`);
  return 0;
}

/** Replay from zero, and compare each shared snapshot where the replay passes the point it was taken at. */
async function hold(end, dir) {
  const shared = fingerprintsIn(dir);
  const files = (await chainFiles()).slice(0, end);
  process.env.HR_PGLITE_CACHE_NO_READ = '1';
  const held = []; const wrong = [];
  const r = await bootReplay({ upTo: files.at(-1)[0], raw: true, onStep: async (key, n, db) => {
    if (!shared[key]) return;
    const fp = await fingerprint(db);
    (fp === shared[key] ? held : wrong).push(`${files[n - 1][0]} (step ${n}): shared ${shared[key]}, from zero ${fp}`);
  } });
  await r.db.close();
  if (r.cache.restoredAt) { console.error(`shared-db --hold: HARNESS: ${r.cache.restoredAt} steps were restored, so this was no replay from zero`); return 2; }
  for (const w of wrong) console.error(`  WRONG  ${w}`);
  for (const h of held) console.log(`  same   ${h}`);
  const all = Object.keys(shared).length;
  if (wrong.length) { console.error(`shared-db --hold: RED, ${wrong.length} of ${all} shared snapshot(s) are not what the files build. Run the workflow "Shared test database" on main to build them again.`); return 1; }
  console.log(`shared-db --hold: ${files.length} files replayed from zero; ${held.length} of ${all} shared snapshot(s) on this chain, each the same${all ? '' : ' (main has saved none that this run can read: every job replays for itself)'}`);
  return 0;
}

// ── --selftest ─────────────────────────────────────────────────────────────
function selftest() {
  const tmp = mkdtempSync(join(tmpdir(), 'hr-shared-db-'));
  const END = 24;
  let bad = 0;
  const ok = (label, good, detail = '') => { console.log(`  ${good ? 'ok    ' : 'FAILED'} ${label}${detail ? `  ${detail}` : ''}`); if (!good) bad++; };
  const env0 = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^HR_PGLITE_CACHE/.test(k)));
  const go = (args, env = {}, file = SELF) => {
    const r = spawnSync(process.execPath, [file, ...args, `--end=${END}`], { env: { ...env0, HR_PGLITE_CACHE_DIR: mkdtempSync(join(tmp, 'own-')), ...env }, encoding: 'utf8', timeout: 300000 });
    return { code: r.status, out: `${r.stdout}${r.stderr}` };
  };
  const copy = (from) => { const to = mkdtempSync(join(tmp, 'copy-')); cpSync(from, to, { recursive: true }); return to; };
  try {
    const good = join(tmp, 'good'); mkdirSync(good);
    const w = go(['--warm'], { HR_PGLITE_CACHE_DIR: good });
    ok('--warm stores the chain\'s end', w.code === 0 && Object.keys(fingerprintsIn(good)).length >= 1, w.code === 0 ? '' : w.out.slice(-300));
    const again = go(['--warm'], { HR_PGLITE_CACHE_DIR: good });
    ok('--warm again restores it and applies nothing', again.code === 0 && again.out.includes(`: ${END} of ${END} restored, 0 applied`), again.out.split('\n')[0]);
    const full = copy(good); for (let i = 0; i < 6; i++) for (const x of ['json', 'tar.gz']) writeFileSync(join(full, `${String(i).repeat(32)}.${x}`), '{"fp":"old"}');
    go(['--warm'], { HR_PGLITE_CACHE_DIR: full });
    ok(`--warm keeps ${KEEP}`, Object.keys(fingerprintsIn(full)).length === KEEP && readdirSync(full).length === 2 * KEEP);
    const h = go(['--hold', `--dir=${good}`]);
    ok('--hold: an honest snapshot is the same as a replay from zero', h.code === 0 && / 1 of 1 shared/.test(h.out), h.out.trim().split('\n').at(-1));
    const none = go(['--hold', `--dir=${join(tmp, 'nothing')}`]);
    ok('--hold: with nothing shared the replay from zero still runs, and says so', none.code === 0 && /main has saved none/.test(none.out));
    /* a lie that agrees with itself: the end of ANOTHER chain, its bytes and its fingerprint right, under this chain's name */
    const mig = join(tmp, 'migrations'); cpSync(join(ROOT, 'supabase', 'migrations'), mig, { recursive: true, filter: (src) => !/\.\w+$/.test(src) || src.endsWith('.sql') });
    const early = readdirSync(mig).filter((f) => f.endsWith('.sql')); const names = { HR_PGLITE_CACHE_KEY_MUTANT: 'names-only' };
    const at = go(['--which'], { HR_MIGRATIONS_DIR: mig }).out.trim(); if (!early.includes(at)) throw new Error(`no early migration to edit (${at})`);
    writeFileSync(join(mig, at), `${readFileSync(join(mig, at), 'utf8')}\ncreate table if not exists public.hr_cache_poison_probe (x int);\n`);
    const lie = join(tmp, 'lie'); mkdirSync(lie);
    go(['--warm'], { HR_PGLITE_CACHE_DIR: lie, HR_MIGRATIONS_DIR: mig, ...names });
    const l = go(['--hold', `--dir=${lie}`], names);
    ok('MUTANT: another chain\'s end under this chain\'s name is red, and named', l.code === 1 && /WRONG .*step 24/.test(l.out), l.out.trim().split('\n')[0]);
    /* a fault planted in the file itself (schema-replay.mjs plantedEnv): what stood before it is kept and true, its own broken database never is */
    const mig2 = join(tmp, 'migrations-planted'); cpSync(join(ROOT, 'supabase', 'migrations'), mig2, { recursive: true, filter: (src) => !/\.\w+$/.test(src) || src.endsWith('.sql') });
    const late = go(['--which', '--at=12']).out.trim(); writeFileSync(join(mig2, late), `${readFileSync(join(mig2, late), 'utf8')}\ncreate table if not exists public.hr_cache_poison_probe (x int);\n`);
    const after = Object.keys(fingerprintsIn(good)); const own = (env) => { const d = mkdtempSync(join(tmp, 'planted-')); return { r: go(['--warm'], { HR_PGLITE_CACHE_DIR: d, HR_MIGRATIONS_DIR: mig2, ...env }), d, keys: Object.keys(fingerprintsIn(d)) }; };
    const named = own({ HR_PLANTED_MIGRATION: late }), still = go(['--hold', `--dir=${named.d}`]), not = own({});
    ok('a planted file named: one snapshot kept, the real chain up to it', named.r.code === 0 && named.keys.length === 1 && / 1 of 1 shared/.test(still.out) && still.code === 0, `${named.keys.length} kept, ${still.out.trim().split('\n').at(-1)}`);
    ok('MUTANT: not named, its broken end is kept', not.keys.length === 1 && !after.includes(not.keys[0]) && / 0 of 1 shared/.test(go(['--hold', `--dir=${not.d}`]).out));
    ok('MUTANT: a name that is no file of the chain stops the replay', own({ HR_PLANTED_MIGRATION: 'nobody.sql' }).r.code !== 0);
    const flipped = copy(good); for (const f of readdirSync(flipped).filter((x) => x.endsWith('.json'))) writeFileSync(join(flipped, f), readFileSync(join(flipped, f), 'utf8').replace(/"fp":"\w{4}/, '"fp":"0000'));
    ok('MUTANT: a changed fingerprint is red', go(['--hold', `--dir=${flipped}`]).code === 1);
    ok('MUTANT: --hold handed a snapshot to start from replays from zero all the same', go(['--hold', `--dir=${good}`], { HR_PGLITE_CACHE_DIR: copy(good) }).code === 0);
    const src = readFileSync(SELF, 'utf8'); const line = "  process.env.HR_PGLITE_CACHE_NO_READ = '1';\n";
    const lazy = join(tmp, 'lazy.mjs'); writeFileSync(lazy, src.replace(line, '').replaceAll("from '../tests/", `from '${pathToFileURL(ROOT).href.replace(/\/$/, '')}/tests/`));
    ok('MUTANT: a --hold that restores is a harness fault, not a pass', src.includes(line) && go(['--hold', `--dir=${good}`], { HR_PGLITE_CACHE_DIR: copy(good) }, lazy).code === 2);
  } finally { rmSync(tmp, { recursive: true, force: true }); }
  console.log(bad ? `\nshared-db --selftest: ${bad} FAILED` : '\nshared-db --selftest: green');
  return bad ? 1 : 0;
}

const argv = process.argv.slice(2);
const opt = (name) => argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const end = opt('end') ? Number(opt('end')) : undefined;
try {
  if (argv.includes('--selftest')) process.exitCode = selftest();
  else if (argv.includes('--warm')) process.exitCode = await warm(end);
  else if (argv.includes('--hold')) process.exitCode = await hold(end, opt('dir') || join(process.env.RUNNER_TEMP || tmpdir(), 'shared-db'));
  else if (argv.includes('--which')) { const f = (await chainFiles()).map(([n]) => n); console.log(f.slice(f.indexOf('schema.sql') + Number(opt('at') || 3)).find((n) => existsSync(join(process.env.HR_MIGRATIONS_DIR || join(ROOT, 'supabase', 'migrations'), n)))); }
  else { console.error('usage: node tools/shared-db.mjs --warm | --hold [--dir=D] | --selftest'); process.exitCode = 2; }
} catch (e) { console.error(e.stack || e.message); process.exitCode = 2; }
