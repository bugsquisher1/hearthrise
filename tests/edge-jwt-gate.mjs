#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════════
// tests/edge-jwt-gate.mjs — IS `verify_jwt` ACTUALLY ON, ON THE LIVE FUNCTIONS?
//
// Security Engineer, 2026-08-23, open-beta audit.
//
// ── THE FINDING THIS TEST EXISTS FOR ───────────────────────────────────────
// `supabase/config.toml` pins `verify_jwt = true` for BOTH deployed functions,
// and bug-report-bridge's own file header states it as its contract:
//
//     //   POST /functions/v1/bug-report-bridge   (verify_jwt = true)
//
// On production, on 2026-08-23, it was FALSE. Measured, with a control:
//
//   POST .../functions/v1/bug-report-bridge   Authorization: Bearer aaa.bbb.ccc
//     → 400 {"ok":false,"status":"bad_request","detail":"summary_required"}
//        ...i.e. OUR FUNCTION BODY RAN for a caller holding a garbage token.
//
//   POST .../functions/v1/hr-accrue           Authorization: Bearer aaa.bbb.ccc
//     → {"code":"UNAUTHORIZED_INVALID_JWT_FORMAT","message":"Invalid JWT"}
//        ...i.e. the gateway refused it before any of our code ran.
//
// Same header, same project, two different answers. The setting is a DEPLOY-TIME
// property of whatever command somebody typed, and `config.toml` only takes
// effect if the deploy is driven through the CLI from a directory that contains
// it. Three independent statements of the truth — a config file, a code comment
// and a test that asserted the config file — and all three were describing a
// posture production did not have. THIS is the one that can tell.
//
// ── WHY THE EXISTING TEST DID NOT CATCH IT ─────────────────────────────────
// tests/accrual-engine.mjs asserts that config.toml SAYS verify_jwt = true and
// that no script in the repo carries --no-verify-jwt (never use this flag). Both are true. Neither is
// a statement about the deployed function. A file is not a deployment.
//
// ── WHAT THIS PROBE DOES, AND WHY IT IS SAFE AGAINST PRODUCTION ────────────
// One POST per function carrying a SYNTACTICALLY-VALID-BUT-GARBAGE bearer token
// (`aaa.bbb.ccc` — three dot-separated segments, so it passes any regex-shaped
// check and can only be rejected by real verification). It must be refused by
// the GATEWAY, i.e. before our code runs.
//
//   • No credential is needed: the publishable key is public by design and already
//     ships in src/net/supabase-bootstrap.js. Read from there, never a copy.
//   • No row is written. On a correctly-configured function the request never
//     reaches the function body at all; on a MIS-configured one it reaches a
//     body that rejects a deliberately-empty payload at its first validation
//     step, which is exactly the observation being made.
//   • Nothing is read from any player's data.
//
// ── THE CONTROL, WHICH IS NOT OPTIONAL ─────────────────────────────────────
// "Everything was refused" also passes against a project that is paused, a
// wrong URL, a DNS failure, or a network with no egress — which would make this
// guard silently blind, the failure mode this repo has shipped six of. So the
// run ALSO makes a request that MUST succeed (the public leaderboard RPC with
// the real publishable key). If the control cannot get through, the verdict is
// INCONCLUSIVE and the exit code says so, rather than a green tick.
//
// ── OFFLINE / NO-NETWORK ───────────────────────────────────────────────────
// Exits 0 with a loud SKIPPED banner when the control cannot reach the project,
// so a developer on a plane is not blocked. In CI the control does reach it, so
// a real regression is a real failure. `--strict` turns an unreachable control
// into a failure for anyone who wants that.
//
// Usage:
//   node tests/edge-jwt-gate.mjs
//   node tests/edge-jwt-gate.mjs --strict     # unreachable control = failure
//   node tests/edge-jwt-gate.mjs --json
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job edge, step "Edge Functions verify JWT at the gateway"):
//  IS verify_jwt ACTUALLY ON, ON THE DEPLOYED FUNCTIONS?
//  supabase/config.toml pins it true for both functions and
//  bug-report-bridge's own header states it as its contract. On
//  2026-08-23 the deployed bug-report-bridge answered its own 400 to a
//  caller holding `Bearer aaa.bbb.ccc`, while hr-accrue — same header,
//  same project — was refused by the gateway. A file is not a deployment,
//  and the existing guard (accrual-engine.mjs) only ever read the file.
//
//  Read-only against production and needs no secret, exactly like the RPC
//  probe above: one POST per function with a garbage token, plus a control
//  (the public leaderboard) that MUST succeed, so an unreachable project
//  is reported as INCONCLUSIVE rather than as a green tick.
// ════════════════════════════════════════════════════════════════════════════

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { OPEN, STAGED } from './_edge-postures.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const argv = process.argv.slice(2);
const AS_JSON = argv.includes('--json');
const STRICT = argv.includes('--strict');
const TIMEOUT_MS = 20000;

// A token that is SHAPED like a JWT and is not one. The shape matters: several
// hand-rolled checks in this codebase (including bug-report-bridge's own
// `/^Bearer\s+[\w-]+\.[\w-]+\.[\w-]+$/`) only test the shape, so a probe with a
// malformed token would be refused by the wrong thing and prove nothing.
const GARBAGE_BEARER = 'aaa.bbb.ccc';

// ── Config comes from the shipped client, never a second copy ──────────────
function readClientConfig() {
  if (process.env.HR_SUPABASE_URL && process.env.HR_PUBLISHABLE_KEY) {
    return { url: process.env.HR_SUPABASE_URL, publishableKey: process.env.HR_PUBLISHABLE_KEY, from: 'env' };
  }
  const p = path.join(ROOT, 'src', 'net', 'supabase-bootstrap.js');
  const src = fs.readFileSync(p, 'utf8');
  const url = /url:\s*'([^']+)'/.exec(src);
  const key = /publishableKey:\s*'([^']+)'/.exec(src);
  if (!url || !key) {
    throw new Error('could not read DEFAULT_CONFIG {url, publishableKey} out of ' + p);
  }
  return { url: url[1].replace(/\/+$/, ''), publishableKey: key[1], from: 'src/net/supabase-bootstrap.js' };
}

// ── The functions under test come from config.toml, not from a list here ───
// A hand-maintained list is how a NEW function ships ungated and unnoticed: it
// would simply not be on the list, and the guard would stay green while saying
// nothing about it. Parse the file that already declares the intent, and fail
// if a function directory exists with no [functions.<name>] section at all.
/* `over` exists ONLY for --selftest: it lets a mutation hand this function a
   different config.toml text, a different functions/ listing, or a different
   SECTION PARSER, so the mutation is applied to the real caller rather than to
   a re-implementation of it. Production callers pass nothing. */
function functionsUnderTest(over = {}) {
  const toml = over.toml ?? fs.readFileSync(path.join(ROOT, 'supabase', 'config.toml'), 'utf8');
  const declared = new Map();
  if (over.parseSections) {
    for (const [n, v] of over.parseSections(toml)) declared.set(n, v);
    const d0 = path.join(ROOT, 'supabase', 'functions');
    return { declared, onDisk: over.onDisk ?? (fs.existsSync(d0)
      ? fs.readdirSync(d0, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name)
      : []) };
  }
  // Split on section headers rather than a lookahead: JavaScript has no \Z, and
  // a `(?=^\[|\Z)` lookahead silently treats the Z as a literal, which drops the
  // LAST section in the file. That is precisely the "the guard checked n-1 of n
  // and reported green" shape — caught here by the probe disagreeing with the
  // directory listing, which is why the two sources are cross-checked at all.
  const sections = toml.split(/^\[/m).slice(1);
  for (const sec of sections) {
    const m = /^functions\.([A-Za-z0-9_-]+)\]/.exec(sec);
    if (!m) continue;
    declared.set(m[1], /verify_jwt\s*=\s*true/.test(sec));
  }
  const dir = path.join(ROOT, 'supabase', 'functions');
  const onDisk = over.onDisk ?? (fs.existsSync(dir)
    ? fs.readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name)
    : []);
  return { declared, onDisk };
}

async function post(url, headers, body) {
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, { method: 'POST', headers, body, signal: ac.signal });
    const text = (await res.text()).slice(0, 400);
    return { status: res.status, text };
  } catch (e) {
    return { status: -1, text: String(e).slice(0, 200) };
  } finally { clearTimeout(t); }
}

// The gateway's refusal is recognisable and is DIFFERENT from any refusal our
// own code produces. Matching on it (rather than on "status >= 400") is what
// separates "the gateway stopped it" from "our body ran and disliked the
// payload" — which is the entire distinction this test was written to make.
function gatewayRefused(r) {
  if (r.status !== 401 && r.status !== 403) return false;
  return /invalid jwt|missing authorization|jwt/i.test(r.text);
}

/* THE VERDICT, as a pure function of what was measured.
   Extracted from main() so --selftest can hand it a MEASUREMENT that models a
   real regression (a body that answered, a 404, an undeclared directory) and
   require this exact code — the code CI runs — to go red. Nothing about the
   rules below is duplicated for the selftest. */
function verdict({ declared, onDisk, probes }) {
  const problems = [];

  // ── EVERY function directory must be DECLARED in config.toml ──────────────
  for (const name of onDisk) {
    if (!declared.has(name)) {
      problems.push(`supabase/functions/${name}/ has no [functions.${name}] section in supabase/config.toml — `
        + 'an undeclared function deploys with whatever flag the deployer typed, which is how bug-report-bridge '
        + 'ended up unverified while a committed file said otherwise');
    }
  }

  for (const [name, wantsVerify] of declared) {
    const r = probes[name];
    if (!r) {
      problems.push(`${name}: declared in config.toml but never probed — a guard that skips a function is not `
        + 'a statement about that function');
      continue;
    }
    if (r.status === -1) {
      problems.push(`${name}: the probe could not complete (${r.text}) — and the control DID reach the project, `
        + 'so this is about this function, not the network');
      continue;
    }
    if (r.status === 404 && STAGED.has(name)) continue;   // built, closed and not deployed (tests/_edge-postures.mjs)
    if (r.status === 404) {
      problems.push(`${name}: 404 — declared in config.toml but not deployed. A function that is described in `
        + 'the repo and absent from production is a posture nobody is actually running.');
      continue;
    }
    const open = OPEN.get(name);
    if (open) {
      // The one function with a stated threat model: it must refuse, itself, a call that carries no signed message.
      if (wantsVerify) problems.push(`${name}: config.toml pins verify_jwt = true, so its caller (no login) can never reach it`);
      if (!open.refuses(r)) problems.push(`${name}: AN UNSIGNED CALL WAS NOT REFUSED AS ITS THREAT MODEL SAYS (${open.why}). Got ${r.status} ${r.text}`);
      continue;
    }
    if (!wantsVerify) {
      // Only a function OPEN names (tests/_edge-postures.mjs, a reason and its own
      // refusal next to it) may declare verify_jwt = false. Any other is red here.
      problems.push(`${name}: config.toml declares verify_jwt = false (or omits it). Every player-reachable `
        + 'function in this project is authenticated; an exception needs a stated threat model, and this guard '
        + 'is not the place it gets waved through.');
      continue;
    }
    if (!gatewayRefused(r)) {
      problems.push(`${name}: A GARBAGE BEARER TOKEN ("${GARBAGE_BEARER}") WAS NOT REFUSED BY THE GATEWAY. `
        + `Got ${r.status} ${r.text} — that is our own function body answering, which means verify_jwt is OFF on `
        + `the DEPLOYED function even though supabase/config.toml pins it true. Every unauthenticated request on `
        + `the internet can now run this function's code (body read, JSON parse, outbound calls) for free. `
        + `FIX: redeploy through the CLI from the repo root so config.toml is honoured — `
        + `\`supabase functions deploy ${name}\` — or flip it in the dashboard, then re-run this test.`);
    }
  }
  return problems;
}

async function main() {
  const cfg = readClientConfig();
  const { declared, onDisk } = functionsUnderTest();
  const results = {};

  // ── THE CONTROL, FIRST. If this does not pass, nothing below means anything.
  const control = await post(
    cfg.url + '/rest/v1/rpc/hr_chat_history_floor', // answers the public key and writes nothing; the boards are signed in only since 1342
    { apikey: cfg.publishableKey, Authorization: 'Bearer ' + cfg.publishableKey, 'Content-Type': 'application/json' },
    '{}',
  );
  const controlOk = control.status === 200;
  if (!controlOk) {
    const msg = `CONTROL FAILED (hr_chat_history_floor → ${control.status}: ${control.text}). The project is `
      + 'unreachable or paused, so "the gateway refused everything" below would be meaningless.';
    if (STRICT) {
      console.error('Edge JWT gate — ' + msg);
      process.exit(1);
    }
    console.log('Edge JWT gate — SKIPPED (no reachable project).');
    console.log('  ' + msg);
    console.log('  Run with --strict to make this a failure.');
    process.exit(0);
  }

  // ── THE PROBE ─────────────────────────────────────────────────────────────
  const probes = {};
  for (const [name, wantsVerify] of declared) {
    const r = await post(
      cfg.url + '/functions/v1/' + name,
      {
        apikey: cfg.publishableKey,
        Authorization: 'Bearer ' + GARBAGE_BEARER,
        'Content-Type': 'application/json',
      },
      '{}',
    );
    probes[name] = r;
    results[name] = { status: r.status, body: r.text, declared_verify_jwt: wantsVerify };
  }

  const problems = verdict({ declared, onDisk, probes });

  if (AS_JSON) {
    console.log(JSON.stringify({ ok: problems.length === 0, control: control.status, results, problems }, null, 2));
  } else {
    console.log(`Edge JWT gate — project reachable (control 200), ${declared.size} declared function(s).`);
    for (const [n, r] of Object.entries(results)) {
      console.log(`  ${problems.some((p) => p.startsWith(n + ':')) ? '✗' : '✓'} ${n}: ${r.status} ${r.body.slice(0, 80)}`);
    }
    if (problems.length) {
      console.log('\nFAILED:');
      for (const p of problems) console.log('  ✗ ' + p);
    } else {
      console.log('\nEvery deployed Edge Function refuses a shaped-but-invalid JWT at the gateway.');
    }
  }
  process.exit(problems.length ? 1 : 0);
}

// ════════════════════════════════════════════════════════════════════════════
// --selftest — THE MUTATION PROOF
//
// This guard's whole value is the DISTINCTION it draws: "the gateway refused
// it" vs "our body answered". A green run proves nothing unless the code that
// draws that distinction can be shown to go red when the distinction is
// violated. So each mutation below feeds verdict() — the SAME function main()
// calls, not a copy — a measurement that models a real, previously-shipped
// regression, and requires a NAMED problem back.
//
// No mutation is a syntax break, and none touches the network: every one is a
// posture production could actually be in, including the exact one measured on
// 2026-08-23 (M1).
// ════════════════════════════════════════════════════════════════════════════
const MUTATIONS = [
  {
    id: 'M1-body-answered',
    why: 'the 2026-08-23 finding itself: verify_jwt OFF, so bug-report-bridge\'s own body '
       + 'answered a garbage bearer with its first validation error',
    input: () => ({
      declared: new Map([['hr-accrue', true], ['bug-report-bridge', true]]),
      onDisk: ['hr-accrue', 'bug-report-bridge'],
      probes: {
        'hr-accrue': { status: 401, text: '{"code":"UNAUTHORIZED_INVALID_JWT_FORMAT","message":"Invalid JWT"}' },
        'bug-report-bridge': { status: 400, text: '{"ok":false,"status":"bad_request","detail":"summary_required"}' },
      },
    }),
    expect: /bug-report-bridge: A GARBAGE BEARER TOKEN/,
  },
  {
    id: 'M2-declared-false',
    why: 'somebody sets verify_jwt = false in config.toml and the gateway honours it — the '
       + 'function is then correctly "refusing nothing", and a status-only guard would pass',
    input: () => ({
      declared: new Map([['hr-accrue', true], ['bug-report-bridge', false]]),
      onDisk: ['hr-accrue', 'bug-report-bridge'],
      probes: {
        'hr-accrue': { status: 401, text: 'Invalid JWT' },
        'bug-report-bridge': { status: 401, text: 'Invalid JWT' },
      },
    }),
    expect: /bug-report-bridge: config\.toml declares verify_jwt = false/,
  },
  {
    id: 'M3-undeclared-directory',
    why: 'a NEW function ships with no [functions.x] section, so it deploys with whatever flag '
       + 'the deployer typed and no list in this file would have mentioned it',
    input: () => ({
      declared: new Map([['hr-accrue', true]]),
      onDisk: ['hr-accrue', 'hr-brand-new'],
      probes: { 'hr-accrue': { status: 401, text: 'Invalid JWT' } },
    }),
    expect: /supabase\/functions\/hr-brand-new\/ has no \[functions\.hr-brand-new\] section/,
  },
  {
    id: 'M4-declared-not-deployed',
    why: 'config.toml describes a function production does not have — a posture nobody is running',
    input: () => ({
      declared: new Map([['hr-accrue', true]]),
      onDisk: ['hr-accrue'],
      probes: { 'hr-accrue': { status: 404, text: 'Function not found' } },
    }),
    expect: /hr-accrue: 404 — declared in config\.toml but not deployed/,
  },
  {
    id: 'M5-our-own-401-is-not-the-gateway',
    why: 'THE CORE DISTINCTION. Our own body can answer 401 too. A 401 whose text is our '
       + 'wording (no "jwt"/"missing authorization") means the request REACHED our code, and '
       + 'must not be read as a gateway refusal',
    input: () => ({
      declared: new Map([['bug-report-bridge', true]]),
      onDisk: ['bug-report-bridge'],
      probes: { 'bug-report-bridge': { status: 401, text: '{"ok":false,"status":"unauthorized","detail":"bad bearer shape"}' } },
    }),
    expect: /bug-report-bridge: A GARBAGE BEARER TOKEN/,
  },
  {
    id: 'M6-parser-drops-last-section',
    why: 'the \\Z-lookahead bug the parser comment warns about: a section parser that silently '
       + 'drops the LAST [functions.*] section checks n-1 of n and reports green. Applied to '
       + 'the REAL config.toml, through the real functionsUnderTest()',
    // Mutates the CALLER's parser, not a fixture: the buggy regex is handed in.
    input: () => {
      const { declared, onDisk } = functionsUnderTest({
        parseSections: (toml) => {
          const out = [];
          const re = /^\[functions\.([A-Za-z0-9_-]+)\]([\s\S]*?)(?=^\[|\Z)/gm;
          let m; while ((m = re.exec(toml))) out.push([m[1], /verify_jwt\s*=\s*true/.test(m[2])]);
          return out;
        },
      });
      const probes = {};
      for (const n of declared.keys()) probes[n] = { status: 401, text: 'Invalid JWT' };
      return { declared, onDisk, probes };
    },
    expect: /has no \[functions\..*\] section in supabase\/config\.toml/,
  },
  {
    id: 'M7-open-function-took-an-unsigned-call',
    why: 'the payment webhook, open at the gateway on purpose, answers a call with no signed message as if it were one',
    input: () => ({ declared: new Map([['shop-webhook', false]]), onDisk: ['shop-webhook'], probes: { 'shop-webhook': { status: 200, text: '{"ok":true}' } } }),
    expect: /shop-webhook: AN UNSIGNED CALL WAS NOT REFUSED/,
  },
  {
    id: 'M8-the-exception-is-one-name',
    why: 'the other shop function, which every player calls, declared open: the exception is for the webhook by name, not for the shop',
    input: () => ({ declared: new Map([['shop-checkout', false]]), onDisk: ['shop-checkout'], probes: { 'shop-checkout': { status: 401, text: 'Invalid JWT' } } }),
    expect: /shop-checkout: config\.toml declares verify_jwt = false/,
  },
  {
    id: 'M9-staged-but-answering',
    why: 'a function listed as not deployed that IS deployed, with the gateway check off: the list excuses a 404 and nothing else',
    input: () => ({ declared: new Map([['shop-checkout', true]]), onDisk: ['shop-checkout'], probes: { 'shop-checkout': { status: 200, text: '{"ok":true}' } } }),
    expect: /shop-checkout: A GARBAGE BEARER TOKEN/,
  },
];

function selftest() {
  console.log('edge-jwt-gate --selftest: each mutation must turn the verdict RED\n');

  // The CLEAN control first: the real config.toml, every function refused by
  // the gateway. If this is not GREEN the mutations below prove nothing,
  // because a guard that is red at rest is red for everything.
  const real = functionsUnderTest();
  const cleanProbes = {};
  for (const n of real.declared.keys()) cleanProbes[n] = OPEN.has(n) ? { status: 400, text: '{"ok":false}' } : { status: 401, text: '{"message":"Invalid JWT"}' };
  const clean = verdict({ declared: real.declared, onDisk: real.onDisk, probes: cleanProbes });
  let bad = 0;
  if (clean.length) {
    bad++;
    console.log('  FAIL  CLEAN control is RED with the real config.toml — the mutations below prove nothing');
    for (const p of clean) console.log('          ' + p.slice(0, 160));
  } else {
    console.log(`  ok    CLEAN control is GREEN (${real.declared.size} declared, ${real.onDisk.length} on disk)`);
  }

  for (const m of MUTATIONS) {
    let problems;
    try { problems = verdict(m.input()); }
    catch (e) { problems = ['THREW: ' + e.message]; }
    const caught = problems.some((p) => m.expect.test(p));
    if (!caught) {
      bad++;
      console.log(`  FAIL  ${m.id} — NOT CAUGHT (${problems.length} problem(s), none matching ${m.expect})`);
      for (const p of problems) console.log('          ' + p.slice(0, 160));
    } else {
      console.log(`  ok    ${m.id} — caught`);
    }
    console.log(`        ${m.why}`);
  }

  console.log('');
  if (bad) { console.log(`edge-jwt-gate --selftest FAILED — ${bad} unproven`); process.exit(1); }
  console.log(`edge-jwt-gate --selftest PASSED — clean control green, ${MUTATIONS.length}/${MUTATIONS.length} mutations caught.`);
  process.exit(0);
}

if (argv.includes('--list')) {
  for (const m of MUTATIONS) console.log(m.id + '  —  ' + m.why);
  process.exit(0);
}
if (argv.includes('--selftest')) selftest();

main().catch((e) => { console.error('edge-jwt-gate: ' + (e && e.stack || e)); process.exit(1); });
