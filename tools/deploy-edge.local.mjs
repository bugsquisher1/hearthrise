// tools/deploy-edge.local.mjs — the CLAUDE.md §3.3 edge deploy as one command (Coordinator only).
//
//   node tools/deploy-edge.local.mjs                      pack + hash only, compare with live (no deploy)
//   node tools/deploy-edge.local.mjs --deploy             pack, keep the pack, keep the live one's, deploy hr-accrue, then poll until
//                                                         live payload_sha256 = the pack's
//   node tools/deploy-edge.local.mjs --pack <hash>        a kept pack instead of this checkout's (the edge rollback,
//                                    [--deploy]           tools/rollback.local.mjs edge); dry run without --deploy
//   node tools/deploy-edge.local.mjs --keep-live          keep the live engine's pack now (no deploy; the ship script runs it first)
//   node tools/deploy-edge.local.mjs --previous-from <ref>  where the live engine's code is, when it is not origin/main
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
// THE CLI IS PINNED (audit finding 11). `supabase@latest` ran whatever npm served that minute, with the access token in its
// environment. SUPABASE_CLI is the version that deployed v0.3.15 (2026-12-17 03:56 UTC); it is fetched and its --version read
// first with NO token in the environment, so an install script never sees the token, and only then run with it.
import { execFileSync } from 'node:child_process';
import { appendFileSync, copyFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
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

/** Pack hr-accrue from the tree at `root` (its own tools/pack-edge.mjs) into `dir`/supabase/functions/hr-accrue: its hash. */
function packInto(root, dir) {
  mkdirSync(join(dir, 'supabase'), { recursive: true });
  run('node', [join(root, 'tools', 'pack-edge.mjs'), 'hr-accrue', '--out', join(dir, 'supabase', 'functions', 'hr-accrue')], plainEnv(), root);
  copyFileSync(join(root, 'supabase', 'config.toml'), join(dir, 'supabase', 'config.toml'));
  return hashOf(run('node', [join(root, 'tools', 'pack-edge.mjs'), 'hr-accrue', '--hash'], plainEnv(), root));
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

/* Ends by setting exitCode and returning: process.exit() with a fetch socket open trips a libuv assert on Windows. */
async function main() {
  const key = (readFileSync('src/net/supabase-bootstrap.js', 'utf8').match(/sb_publishable_[A-Za-z0-9_-]+/) || [])[0] || '';
  const live = async () => { try { return (await (await fetch(EDGE, { headers: { Authorization: 'Bearer ' + key, apikey: key } })).json()).payload_sha256 || ''; } catch (e) { return ''; } };
  const before = await live();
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
  const keepLive = argv.includes('--keep-live');
  if (!deploy && !keepLive) {
    if (before) console.log(`live engine kept for a rollback: ${kept(before) ? join(STORE, before) : 'not yet (--keep-live keeps it; --deploy keeps it first)'}`);
    console.log(want === before ? 'Nothing to deploy.' : 'Dry run. Add --deploy to ship it.'); return 0;
  }
  if (deploy && want === before) { console.log('Already live; not deploying.'); return 0; }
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
  try { run('npx', ['--yes', `supabase@${SUPABASE_CLI}`, 'functions', 'deploy', 'hr-accrue', '--workdir', dir, `--remote=${REF}`, '--yes'], env); }
  catch (e) { console.error('deploy failed:', String(e.stderr || e.message).replace(env.SUPABASE_ACCESS_TOKEN, '***').slice(-800)); return 1; }
  const head = (() => { try { return run('git', ['rev-parse', 'HEAD'], plainEnv()).trim(); } catch { return ''; } })();
  appendFileSync(join(STORE, 'history.jsonl'), `${JSON.stringify({ at: new Date().toISOString(), deployed: want, previous: before, head, rollback: !!pick, cli: version })}\n`);
  for (let i = 0; i < 12; i++) {
    const now = await live();
    if (now === want) { console.log(`DEPLOYED and verified: live payload_sha256 ${want}`); return 0; }
    await new Promise((r) => setTimeout(r, 5000));
  }
  console.error(`deployed, but live still reports ${(await live()).slice(0, 12)}; check the function`); return 1;
}
process.exitCode = await main();
