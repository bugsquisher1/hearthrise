// tools/deploy-edge.local.mjs — the CLAUDE.md §3.3 edge deploy as one command (Coordinator only).
// ci-step: client-guards | Edge deploy - every live copy of the engine rides every deploy, and an unread one stops it
// ci-run: node tools/mutant-gate.mjs node tools/deploy-edge.local.mjs --selftest
// mutant-anchors: none — the selftest plants the copies it reads and runs nothing on the network
//
//   node tools/deploy-edge.local.mjs                      pack + hash only, compare with live (no deploy)
//   node tools/deploy-edge.local.mjs --deploy             pack, keep the pack, keep the live one's, deploy hr-accrue, then poll until
//                                                         live payload_sha256 = the pack's
//   node tools/deploy-edge.local.mjs --pack <hash>        a kept pack instead of this checkout's (the edge rollback,
//                                    [--deploy]           tools/rollback.local.mjs edge); dry run without --deploy
//   node tools/deploy-edge.local.mjs --keep-live          keep the live engine's pack now (no deploy; the ship script runs it first)
//   node tools/deploy-edge.local.mjs --previous-from <ref>  where the live engine's code is, when it is not origin/main
//   node tools/deploy-edge.local.mjs --copies <N> --deploy  the tick's save copies too, hr-accrue-s1 up to -sN (below)
//   node tools/deploy-edge.local.mjs --selftest            which functions a deploy names, and when one is refused (no network)
//   HR_ROLLBACK_DIR=<dir>                                  keep packs under <dir>/edge instead of ~/.hearthrise/rollback/edge
//
// Packs with tools/pack-edge.mjs into ~/.hearthrise/rollback/edge/<hash>/ (+ supabase/config.toml), deploys with
// The CLI (3.0.0+) stops a hosted change from an agent run unless --yes says a person OK'd it; Tyler 2026-11-03: yes, every deploy.
// `npx supabase functions deploy` and SUPABASE_ACCESS_TOKEN read from ~/.supabase-token (in the
// child's env, never argv, never printed). Run from the checkout whose code should go live.
//
// THE PREVIOUS ENGINE IS KEPT BEFORE A NEW ONE GOES OUT (lane/release-safety, 2026-12-17, audit finding 7). Before --deploy, the
// pack the live function reports must be in ~/.hearthrise/rollback/edge/<live hash>/: if it is not, it is packed from origin/main
// (the release that is live) with that tree's own packer, and the deploy is refused unless that pack hashes to what is live.
// Every deploy is one line of ~/.hearthrise/rollback/edge/history.jsonl: { at, deployed, previous, head }.
//
// THE COPIES (1640-tick-save-pools.sql). The host gives a function name one live worker at a time, so the tick can deal its saves over copies of
// hr-accrue (hr_tick_config.save_pools). A copy is the same pack under another name, so EVERY deploy and every rollback names each copy that is
// live beside hr-accrue itself, asked or not: a copy left behind would settle hunts on the old engine. The deploy is verified only when all of
// them report the pack's hash. A copy whose state cannot be read stops the deploy before it starts. Turn the dial up only after this says VERIFIED;
// to retire copies, set the dial to 0 first. NEVER a dial above the live copies: the hunt furthest behind is always body 1, so a missing copy
// stalls the same hunts every fire. The dial goes to 0 before a rollback from a checkout older than this tool, which doesn't know the copies.
// The dial is turned by select public.hr_tick_rounds(<copies>, 2), and off by hr_tick_rounds(0, 0) (1700-tick-rounds.sql).
//
// THE CLI IS PINNED (audit finding 11). `supabase@latest` ran whatever npm served that minute, with the access token in its
// environment. SUPABASE_CLI is the version that deployed v0.3.15 (2026-12-17 03:56 UTC); it is fetched and its --version read
// first with NO token in the environment, so an install script never sees the token, and only then run with it.
import { execFileSync } from 'node:child_process';
import { appendFileSync, copyFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';

const REF = 'nezapsylztqbbwuwembx';
const EDGE = `https://${REF}.supabase.co/functions/v1/hr-accrue`;
export const SUPABASE_CLI = '3.6.0';
const STORE = join(process.env.HR_ROLLBACK_DIR || join(homedir(), '.hearthrise', 'rollback'), 'edge');
const argv = process.argv.slice(2);
const deploy = argv.includes('--deploy');
const opt = (name) => { const i = argv.indexOf(name); return i >= 0 ? argv[i + 1] : null; };
const run = (cmd, args, env, cwd, input) => execFileSync(cmd, args, { encoding: 'utf8', stdio: [input == null ? 'ignore' : 'pipe', 'pipe', 'pipe'], input, env: env || process.env, cwd, shell: process.platform === 'win32' && cmd === 'npx', maxBuffer: 1 << 26 });
const hashOf = (out) => (String(out).match(/[0-9a-f]{64}/) || [])[0];
/* The env a child gets with no secret in it: what npx and git need, nothing named like a token. */
const plainEnv = () => Object.fromEntries(Object.entries(process.env).filter(([k]) => !/TOKEN|SECRET|KEY|PASSWORD/i.test(k)));

/** Pack hr-accrue from the tree at `root` (its own tools/pack-edge.mjs) into `dir`/supabase/functions/hr-accrue: its hash.
    Run from this checkout, so a kept release's packer finds the parser here (tools/strip-comments.mjs): its files hold no node_modules. */
function packInto(root, dir) {
  mkdirSync(join(dir, 'supabase'), { recursive: true });
  run('node', [join(root, 'tools', 'pack-edge.mjs'), 'hr-accrue', '--out', join(dir, 'supabase', 'functions', 'hr-accrue')], plainEnv());
  copyFileSync(join(root, 'supabase', 'config.toml'), join(dir, 'supabase', 'config.toml'));
  return hashOf(run('node', [join(root, 'tools', 'pack-edge.mjs'), 'hr-accrue', '--hash'], plainEnv()));
}
/** Does a kept pack carry this hash? Its stamped payload-hash.js says so. */
const kept = (hash) => { try { return readFileSync(join(STORE, hash, 'supabase', 'functions', 'hr-accrue', 'payload-hash.js'), 'utf8').includes(hash); } catch { return false; } };

/** Keep the pack of `ref` (the live release) under the hash it packs to; that hash, or throws. */
function keepFrom(ref) {
  const tmp = mkdtempSync(join(tmpdir(), 'hr-edge-prev-'));
  try {
    /* the ref's files through a throwaway index: the checkout's own index and files are never touched, and .gitattributes pins
       the packed files to LF as a checkout would */
    const env = { ...plainEnv(), GIT_INDEX_FILE: join(tmp, 'index') };
    run('git', ['read-tree', ref], env);
    const files = run('git', ['ls-files', '--', 'supabase', 'src/core', 'src/data', 'tools', 'tests/_is-main.mjs'], env);
    const tree = join(tmp, 'tree');
    run('git', ['checkout-index', '-f', '--stdin', `--prefix=${tree.replace(/\\/g, '/')}/`], env, undefined, files);
    const out = join(tmp, 'out');
    const hash = packInto(tree, out);
    if (!hash) throw new Error(`${ref}'s packer gave no hash`);
    if (!kept(hash)) { mkdirSync(join(STORE, hash), { recursive: true }); cpSync(out, join(STORE, hash), { recursive: true }); }
    return hash;
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}

/** The pinned CLI, fetched and asked its version with no token in its environment. */
function cliReady() {
  const v = run('npx', ['--yes', `supabase@${SUPABASE_CLI}`, '--version'], plainEnv()).trim();
  if (!v.includes(SUPABASE_CLI)) throw new Error(`npx supabase@${SUPABASE_CLI} answered version ${v.slice(0, 40)}`);
  return v;
}

/** The function names of copies 1..n (1640's urls: edge_url || '-s' || k). */
export const COPIES_MAX = 64;
export const copyName = (k) => `hr-accrue-s${k}`;
/** What a deploy must name. `read` is each copy's state: { k, state: 'live' | 'none' | 'unknown', hash }. `asked` the --copies count, or null. */
export function copyPlan({ asked, read }) {
  if (asked !== null && !(Number.isInteger(asked) && asked >= 0 && asked <= COPIES_MAX)) return { refused: `--copies wants 0 to ${COPIES_MAX}` };
  const unknown = read.filter((c) => c.state === 'unknown').map((c) => copyName(c.k));
  if (unknown.length) return { refused: `could not tell whether ${unknown.slice(0, 4).join(', ')}${unknown.length > 4 ? ` and ${unknown.length - 4} more` : ''} is live: a copy left on the old engine would settle hunts with it. Nothing is deployed; try again.` };
  const last = Math.max(asked || 0, ...read.filter((c) => c.state === 'live').map((c) => c.k), 0);
  return { names: Array.from({ length: last }, (_, i) => copyName(i + 1)) };
}
/** config.toml with verify_jwt pinned for each copy, as it is for hr-accrue. */
export const copyConfig = (toml, names) => toml.trimEnd() + '\n' + names.map((n) => `\n[functions.${n}]\nverify_jwt = true\n`).join('');
/** A workdir holding the pack under its own name and every copy's. The kept pack itself is never touched. */
function withCopies(dir, names) {
  const out = mkdtempSync(join(tmpdir(), 'hr-edge-copies-')); const fns = join(out, 'supabase', 'functions'); const from = join(dir, 'supabase', 'functions', 'hr-accrue');
  for (const n of ['hr-accrue', ...names]) cpSync(from, join(fns, n), { recursive: true });
  writeFileSync(join(out, 'supabase', 'config.toml'), copyConfig(readFileSync(join(dir, 'supabase', 'config.toml'), 'utf8'), names));
  return out;
}

function selftest() {
  const none = (n) => Array.from({ length: n }, (_, i) => ({ k: i + 1, state: 'none' })); const red = [];
  const is = (name, got, want) => { if (JSON.stringify(got) !== JSON.stringify(want)) red.push(`${name}: ${JSON.stringify(got)}, not ${JSON.stringify(want)}`); };
  is('no copies asked, none live', copyPlan({ asked: null, read: none(3) }).names, []);
  is('two asked', copyPlan({ asked: 2, read: none(3) }).names, ['hr-accrue-s1', 'hr-accrue-s2']);
  is('live copies ride a deploy that never asked for them', copyPlan({ asked: null, read: [{ k: 1, state: 'live' }, { k: 2, state: 'live' }, { k: 3, state: 'none' }] }).names, ['hr-accrue-s1', 'hr-accrue-s2']);
  is('fewer asked than are live: all of them', copyPlan({ asked: 1, read: [{ k: 1, state: 'none' }, { k: 2, state: 'none' }, { k: 3, state: 'live' }] }).names, ['hr-accrue-s1', 'hr-accrue-s2', 'hr-accrue-s3']);
  for (const [name, o] of [['a copy nobody could read', { asked: 1, read: [{ k: 1, state: 'unknown' }] }], ['65 copies', { asked: 65, read: none(1) }], ['half a copy', { asked: 0.5, read: none(1) }]]) if (!copyPlan(o).refused) red.push(`${name}: not refused`);
  const toml = copyConfig('[functions.hr-accrue]\nverify_jwt = true\n', ['hr-accrue-s1', 'hr-accrue-s2']);
  is('every copy checks the caller\'s token', (toml.match(/^\[functions\.hr-accrue[a-z0-9-]*\]\nverify_jwt = true$/gm) || []).length, 3);
  for (const r of red) console.error('✗ ' + r);
  console.log(red.length ? `deploy-edge --selftest: ${red.length} red` : 'deploy-edge --selftest: green (what a deploy names, what it refuses)');
  return red.length ? 1 : 0;
}

/* Ends by setting exitCode and returning: process.exit() with a fetch socket open trips a libuv assert on Windows. */
async function main() {
  const key = (readFileSync('src/net/supabase-bootstrap.js', 'utf8').match(/sb_publishable_[A-Za-z0-9_-]+/) || [])[0] || '';
  const ask = (name) => fetch(EDGE.replace(/hr-accrue$/, name), { headers: { Authorization: 'Bearer ' + key, apikey: key } });
  const live = async (name = 'hr-accrue') => { try { return (await (await ask(name)).json()).payload_sha256 || ''; } catch (e) { return ''; } };
  const copyState = async (k) => { try { const r = await ask(copyName(k)); if (r.status === 404) return { k, state: 'none' }; const h = (await r.json()).payload_sha256; return h ? { k, state: 'live', hash: h } : { k, state: 'unknown' }; } catch (e) { return { k, state: 'unknown' }; } };
  const before = await live();
  const plan = before ? copyPlan({ asked: argv.includes('--copies') ? Number(opt('--copies')) : null, read: await Promise.all(Array.from({ length: COPIES_MAX }, (_, i) => copyState(i + 1))) }) : { names: [] };
  if (plan.refused) { console.error(plan.refused); return 1; }
  const names = plan.names;
  const stale = async () => (await Promise.all(names.map(async (n) => [n, await live(n)]))).filter(([, h]) => h !== want).map(([n]) => n);
  const pick = opt('--pack');
  let want; let dir;
  if (pick) {
    if (!/^[0-9a-f]{64}$/.test(pick)) { console.error('--pack wants a full 64-hex payload hash (ls ~/.hearthrise/rollback/edge)'); return 2; }
    if (!kept(pick)) { console.error(`no kept pack ${pick.slice(0, 12)} in ${STORE}`); return 1; }
    want = pick; dir = join(STORE, pick);
    console.log(`kept pack ${want.slice(0, 12)} · live ${before.slice(0, 12) || '?'}${want === before ? ' · already live' : ''}`);
  } else {
    want = hashOf(run('node', ['tools/pack-edge.mjs', 'hr-accrue', '--hash']));
    if (!want) { console.error('pack-edge gave no hash'); return 1; }
    console.log(`this checkout ${want.slice(0, 12)} · live ${before.slice(0, 12) || '?'}${want === before ? ' · already live' : ''}`);
  }
  const behind = await stale();
  if (names.length) console.log(`${names.length} save cop${names.length === 1 ? 'y' : 'ies'} (${names[0]}${names.length > 1 ? ` to ${names[names.length - 1]}` : ''}): ${behind.length ? `${behind.length} not on this engine` : 'all on this engine'}`);
  const keepLive = argv.includes('--keep-live');
  if (!deploy && !keepLive) {
    if (before) console.log(`live engine kept for a rollback: ${kept(before) ? join(STORE, before) : 'not yet (--keep-live keeps it; --deploy keeps it first)'}`);
    console.log(want === before && !behind.length ? 'Nothing to deploy.' : 'Dry run. Add --deploy to ship it.'); return 0;
  }
  if (deploy && want === before && !behind.length) { console.log('Already live; not deploying.'); return 0; }
  if (!before) { console.error('the live function did not answer its payload hash: the engine that would be replaced cannot be kept, so nothing is deployed'); return 1; }

  /* the engine going out of service, kept first */
  if (!kept(before)) {
    const from = opt('--previous-from') || 'origin/main';
    let got;
    try { got = keepFrom(from); } catch (e) { console.error(`could not pack ${from} to keep the live engine: ${String(e.stderr || e.message).slice(-400)}`); return 1; }
    if (got !== before) { console.error(`${from} packs to ${got.slice(0, 12)}, but live is ${before.slice(0, 12)}: the live engine's code is not there, so it cannot be kept. Name the commit that is live with --previous-from <ref>.`); return 1; }
  }
  console.log(`kept for a rollback: the live engine ${before.slice(0, 12)} (${join(STORE, before)})`);
  if (!deploy) return 0;

  if (!pick) {
    dir = join(STORE, want);
    if (!kept(want)) { rmSync(dir, { recursive: true, force: true }); const h = packInto(process.cwd(), dir); if (h !== want) { console.error(`packed ${String(h).slice(0, 12)}, hashed ${want.slice(0, 12)}: the tree moved`); return 1; } }
  }
  let version;
  try { version = cliReady(); } catch (e) { console.error(`the pinned CLI is not ready: ${String(e.stderr || e.message).slice(-400)}`); return 1; }
  const env = { ...plainEnv(), SUPABASE_ACCESS_TOKEN: readFileSync(join(homedir(), '.supabase-token'), 'utf8').trim() };
  const work = names.length ? withCopies(dir, names) : dir;
  try { run('npx', ['--yes', `supabase@${SUPABASE_CLI}`, 'functions', 'deploy', 'hr-accrue', ...names, '--workdir', work, `--remote=${REF}`, '--yes'], env); }
  catch (e) { console.error('deploy failed:', String(e.stderr || e.message).replace(env.SUPABASE_ACCESS_TOKEN, '***').slice(-800)); if (names.length) console.error(`Some of the ${names.length + 1} functions may be on the new engine and some on the old: run this again, or set hr_tick_config.save_pools = 0 so every save uses hr-accrue.`); return 1; }
  finally { if (work !== dir) rmSync(work, { recursive: true, force: true }); }
  const head = (() => { try { return run('git', ['rev-parse', 'HEAD'], plainEnv()).trim(); } catch { return ''; } })();
  appendFileSync(join(STORE, 'history.jsonl'), `${JSON.stringify({ at: new Date().toISOString(), deployed: want, previous: before, head, rollback: !!pick, cli: version, ...(names.length ? { copies: names.length } : {}) })}\n`);
  for (let i = 0; i < 12; i++) {
    const now = await live();
    if (now === want && !(await stale()).length) { console.log(`DEPLOYED and verified: live payload_sha256 ${want}${names.length ? `, on hr-accrue and its ${names.length} save cop${names.length === 1 ? 'y' : 'ies'}` : ''}`); return 0; }
    await new Promise((r) => setTimeout(r, 5000));
  }
  const late = await stale();
  console.error(`deployed, but live still reports ${(await live()).slice(0, 12)}${late.length ? `, and ${late.join(', ')} ${late.length === 1 ? 'is' : 'are'} not on it: set hr_tick_config.save_pools = 0 until they are` : ''}; check the function`); return 1;
}
process.exitCode = argv.includes('--selftest') ? selftest() : await main();
