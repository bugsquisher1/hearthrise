#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/rpc-resolution.mjs — THE POSTGREST RPC RESOLUTION GATE
//
// WHY THIS EXISTS
// The A9 retrofit in 2026-08-11-authenticated-surface-lockdown.sql renamed 35
// live RPC bodies to `<name>__ungated` and installed thin rate-gated wrappers
// in their place. Every one of those wrappers had to keep the ORIGINAL
// parameter NAMES, because PostgREST resolves a function in its schema cache on
// (name + the set of argument names) — not on types, not on position. Get one
// parameter name wrong and the RPC does not fail loudly at apply time: it
// starts answering `PGRST202 Could not find the function … in the schema cache`
// to real players, and the migration reports success.
//
// That was verified ONCE, by hand, on 2026-08-11 (41 probes, byte-identical
// before and after). Verified once is not verified. This is the same probe,
// committed, with its expected answer committed next to it, so the property is
// checked on every push instead of on the day someone remembers.
//
// WHAT THE THREE ANSWERS MEAN
//   PGRST202  → resolution FAILED. The RPC is invisible to the client. BREAKAGE.
//   42501     → resolved, then Postgres refused the anon grant. HEALTHY — this
//               is what a locked-down, authenticated-only RPC must return.
//   200       → resolved and executed (hr_leaderboard: the deliberately public
//               board). Compared on the SHAPE of the response, not its rows, so
//               players joining the leaderboard does not fail the test but a
//               changed return type does.
//
// Resolution is ROLE-INDEPENDENT, which is the whole reason an anonymous probe
// can cover the entire 35-RPC authenticated surface without minting a test
// account against production.
//
// IS THIS SAFE TO RUN AGAINST PRODUCTION? Yes, and it is meant to.
//   • 38 of the 41 calls are refused by Postgres BEFORE the function body runs.
//   • 2 are reads of the public leaderboard.
//   • 1 is a control that must NOT resolve, so that a probe which has silently
//     stopped being able to see a failure gets caught by its own test. This
//     repo has shipped six always-null probes; a control is not optional.
//   No row is written. No player data is read. The anon key is public by
//   design and already ships in src/net/supabase-bootstrap.js, so there is no
//   secret to configure and no reason for this to be skipped in CI.
//
// MAINTENANCE
//   A DELIBERATE change (a new RPC, a renamed parameter, an RPC opened to anon)
//   makes this fail. That is correct — it is the point. Re-baseline ONLY after
//   you have read the diff and agree with every line of it:
//       node tests/rpc-resolution.mjs --update-baseline
//   and commit the baseline change in the SAME commit as the migration, so the
//   review sees the client surface move.
//
// ── RETIRED SIGNATURES: ENTRIES THAT MUST STAY PGRST202 ──────────────────
// Re-baselining a DROPPED RPC to "PGRST202 is expected" is only half a fix: it
// silences the diff and leaves the REPLACEMENT — the signature real players
// actually call — unprobed, which is precisely the coverage this file exists to
// hold. So each of the four keeps its retired entry AND gains its live one, and
// the retired entry is now an assertion in its own right: this call must stay
// invisible. (2026-09-04. All four had been red since the day their migration
// landed, unseen because CI was red for other reasons.)
//
//   buy_listing(p_listing_id,p_qty)
//     DROPPED by 2026-08-27-clan-economy-sinks.sql:98-99, together with
//     buy_listing__ungated. It is the client-authored market buy CLAUDE.md's
//     server-authority section was written about ("buy_listing moves no value
//     server-side — the client does"); hr_market_buy replaced it and there is no
//     call site left in src/. It has NO live twin, and the retired probe earns
//     its place twice over: supabase/schema.sql:220-221 still CREATES it and
//     grants it to `authenticated`, so any rebuild or restore that replays
//     schema.sql without reaching the 2026-08-27 drop brings the old buy path
//     back. This probe is the thing that would notice.
//   clan_feast_deposit(p_clan_id,p_heals)
//     DROPPED by 2026-08-27-clan-economy-sinks.sql:261-262; §362 creates
//     clan_feast_deposit(p_clan_id, p_item_id, p_qty, p_slot default 0). The old
//     contract let the client mint the feast meter for free (it named the heal
//     value); the new one takes an ITEM and the server reads the heal from its
//     own catalogue. src/features/clan-seat-ui.js:729 sends the three-key form.
//   raid_claim(p_clan_id,p_scope,p_week)
//     DROPPED by 2026-08-19-muster-raid-rpc-credit.sql:87-88; §423 creates
//     raid_claim(p_scope, p_clan_id, p_week, p_slot) so the chest is credited to
//     a NAMED character server-side. src/features/raids.js:960 sends all four.
//   world_event_claim(p_day_key)
//     DROPPED by 2026-08-19-muster-raid-rpc-credit.sql:89-90; §413 creates
//     world_event_claim(p_day_key, p_slot), same reason.
//     src/features/muster.js:1010 sends both.
//   clan_rested_grant(p_clan_id)
//     DROPPED by 1040-rested-bank-cut.sql §3 with clan_rested_grant__ungated
//     (the rested bank cut; applied 2026-12-05 in v0.3.0, when this entry went
//     401/42501 -> 404/PGRST202 on run 47540129797). Like buy_listing it has NO
//     live twin: the Tavern's grant was cut and src/ holds no call site. The
//     retired probe holds that a rebuild replaying 2026-08-09-bonus-rebase.sql
//     without reaching 1040 is noticed.
//
// hr_leaderboard's 200-shape gained `available` in the same period:
// 2026-08-18-leaderboard-server-source.sql:441/491 (Security condition S2 — the
// boards stopped ranking the client-authored save blob) answers an unsourced
// board with ok+empty+`available:false` so the screen can hide the chip. It is
// an ADDITIVE key on a deliberately public read; both hr_leaderboard entries
// move together, which is itself the evidence that it is the function and not
// one call shape.
//
// Usage:
//   node tests/rpc-resolution.mjs                  # check against the baseline
//   node tests/rpc-resolution.mjs --update-baseline
//   node tests/rpc-resolution.mjs --json           # machine-readable result
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job db-replay-3, step "RPC resolution vs baseline"):
//  THE POSTGREST RPC RESOLUTION GATE.
//  The A9 retrofit (2026-08-11) rewrapped 35 live RPCs; every wrapper had to
//  keep the original PARAMETER NAMES, because that is what PostgREST resolves
//  on. Get one wrong and the migration reports success while the RPC starts
//  answering PGRST202 to real players. That was checked by hand exactly once.
//  This checks it on every push, against a committed baseline, with a control
//  that must NOT resolve so the probe cannot silently go blind.
//
//  Read-only against production and needs no secret: 38 of the 41 calls are
//  refused by Postgres before the body runs, 2 read the public leaderboard,
//  and the anon key is public by design and already committed in
//  src/net/supabase-bootstrap.js. `continue-on-error` is DELIBERATELY ABSENT —
//  an RPC the client can no longer see is a player-facing outage.
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job db-replay-3, step "RPC resolution — mutation proof"):
//  The RPC resolution comparator, mutation-proven against a REAL probe of
//  production: an RPC that vanished (PGRST202 — the shipped failure), one
//  opened to anon, a retired signature that resolved again, a changed
//  return shape, an unbaselined RPC, one that stopped being probed, and the
//  control blinded. Probes once and mutates the measurement, so this adds
//  no extra network round trips.
// ════════════════════════════════════════════════════════════════════════

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const TARGETS_PATH  = path.join(HERE, 'rpc-resolution.targets.json');
const BASELINE_PATH = path.join(HERE, 'rpc-resolution.baseline.json');

const argv = process.argv.slice(2);
const UPDATE = argv.includes('--update-baseline');
const AS_JSON = argv.includes('--json');

// ── Config comes from the shipped client, not from a second copy ─────────
// A duplicated URL/key is a drift generator: the probe would keep passing
// against a project the game no longer talks to. Read the values the browser
// actually uses. Env vars override, for a branch database.
function readClientConfig() {
  if (process.env.HR_SUPABASE_URL && process.env.HR_PUBLISHABLE_KEY) {
    return { url: process.env.HR_SUPABASE_URL, publishableKey: process.env.HR_PUBLISHABLE_KEY, from: 'env' };
  }
  const p = path.join(ROOT, 'src', 'net', 'supabase-bootstrap.js');
  const src = fs.readFileSync(p, 'utf8');
  const url = /url:\s*'([^']+)'/.exec(src);
  const key = /publishableKey:\s*'([^']+)'/.exec(src);
  if (!url || !key) {
    throw new Error('could not read DEFAULT_CONFIG {url, publishableKey} out of ' + p +
      ' — if the shape of that file changed, fix this reader rather than hardcoding a second copy');
  }
  return { url: url[1], publishableKey: key[1], from: 'src/net/supabase-bootstrap.js' };
}

// ── The probe. Identical logic to the 2026-08-11 hand run. ───────────────
async function probe(cfg, targets) {
  const out = {};
  for (const [name, body] of targets) {
    const key = name + '(' + Object.keys(body).sort().join(',') + ')';
    try {
      const res = await fetch(cfg.url.replace(/\/+$/, '') + '/rest/v1/rpc/' + name, {
        method: 'POST',
        headers: {
          apikey: cfg.publishableKey,
          Authorization: 'Bearer ' + cfg.publishableKey,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(body),
      });
      const text = await res.text();
      let j = null; try { j = JSON.parse(text); } catch { /* non-JSON body */ }
      const code = j && j.code ? j.code : (res.ok ? 'OK' : 'nocode');
      // For the 200 path record a SHAPE fingerprint, never the payload, so the
      // baseline is stable as rows change and unstable as the contract changes.
      let shape = '';
      if (res.ok) {
        if (Array.isArray(j)) shape = 'array[' + (j.length ? 'of ' + Object.keys(j[0] ?? {}).sort().join(',') : 'empty') + ']';
        else if (j && typeof j === 'object') shape = 'obj{' + Object.keys(j).sort().join(',') + '}';
        else shape = typeof j;
      }
      out[key] = { status: res.status, code, shape };
    } catch (e) {
      out[key] = { status: -1, code: 'FETCH_ERR', shape: '', msg: String(e).slice(0, 140) };
    }
  }
  return out;
}

// ── The two rules, as pure functions of the measurement ──────────────────
// Extracted so --selftest can mutate the MEASUREMENT (an RPC that vanished, a
// retired signature that came back, a changed return shape) and require this
// exact code — the code the CI step runs — to go red. Nothing is duplicated.
const fingerprint = (v) => (v ? v.status + '/' + v.code + '/' + v.shape : null);

const CONTROL = 'hr_definitely_not_a_function()';

/** THE CONTROL rule: a probe that cannot see a missing function cannot certify
 *  a present one. Returns null when healthy, a reason when the probe is blind. */
function controlProblem(measured) {
  if (measured[CONTROL]?.code !== 'PGRST202') {
    return 'THE CONTROL DID NOT FIRE. ' + CONTROL + ' answered ' +
      JSON.stringify(measured[CONTROL]) + ' instead of PGRST202. A probe that cannot see a ' +
      'missing function cannot certify a present one. Fix the probe before trusting any result.';
  }
  return null;
}

/** THE DRIFT rule: every probed RPC resolves exactly as the baseline says. */
function driftsAgainst(baselineObj, measured) {
  const keys = [...new Set([...Object.keys(baselineObj), ...Object.keys(measured)])].sort();
  const out = [];
  for (const k of keys) {
    const fa = fingerprint(baselineObj[k]) ?? '<not in baseline>';
    const fb = fingerprint(measured[k]) ?? '<not probed>';
    if (fa !== fb) out.push({ rpc: k, expected: fa, actual: fb });
  }
  return out;
}

const targets = JSON.parse(fs.readFileSync(TARGETS_PATH, 'utf8'));

// ════════════════════════════════════════════════════════════════════════
// --selftest — THE MUTATION PROOF
//
// The property this file exists for is NOT "35 RPCs answered something". It is
// "the client's view of the RPC surface has not moved" — and the failure it was
// written for (PGRST202 on a live call, from a renamed parameter) is invisible
// unless the comparator bites. So the run probes production ONCE, then plants
// each regression into that real measurement and requires a NAMED diff back.
//
// Every mutation is a posture production could really be in. None is a syntax
// break, and none needs a second network round trip.
// ════════════════════════════════════════════════════════════════════════
const MUTATIONS = [
  {
    id: 'R1-live-rpc-vanished',
    why: 'THE SHIPPED FAILURE: a wrapper keeps its name and loses a parameter NAME, so '
       + 'PostgREST cannot resolve it and real players get PGRST202 while the migration '
       + 'reports success',
    mutate: (m, b) => {
      const k = Object.keys(m).find((x) => m[x].code === '42501');
      if (!k) throw new Error('no 42501 entry to break — the probe measured no locked-down RPC');
      return { measured: { ...m, [k]: { status: 404, code: 'PGRST202', shape: '' } }, baseline: b, hit: k };
    },
    expect: (d, hit) => d.some((x) => x.rpc === hit && /PGRST202/.test(x.actual)),
  },
  {
    id: 'R2-rpc-opened-to-anon',
    why: 'a locked-down RPC (42501) starts executing for an anonymous caller — the grant '
       + 'regression hr_assert_grant_hygiene exists for, seen here from the client side',
    mutate: (m, b) => {
      const k = Object.keys(m).find((x) => m[x].code === '42501');
      return { measured: { ...m, [k]: { status: 200, code: 'OK', shape: 'obj{ok}' } }, baseline: b, hit: k };
    },
    expect: (d, hit) => d.some((x) => x.rpc === hit),
  },
  {
    id: 'R3-retired-signature-came-back',
    why: 'a rebuild or restore replays supabase/schema.sql without reaching the 2026-08-27 '
       + 'drop, so the client-authored buy_listing path RESOLVES again. The four retired '
       + 'entries exist precisely to notice this',
    mutate: (m, b) => {
      const k = Object.keys(b).find((x) => b[x].code === 'PGRST202' && x !== CONTROL);
      if (!k) throw new Error('the baseline holds no retired PGRST202 signature to resurrect');
      return { measured: { ...m, [k]: { status: 404, code: '42501', shape: '' } }, baseline: b, hit: k };
    },
    expect: (d, hit) => d.some((x) => x.rpc === hit),
  },
  {
    id: 'R4-public-board-return-type-changed',
    why: 'hr_leaderboard is the one call that EXECUTES. Its rows change constantly and must '
       + 'not fail the test; its SHAPE changing is a contract break the screen renders wrong',
    mutate: (m, b) => {
      const k = Object.keys(m).find((x) => x.startsWith('hr_leaderboard('));
      if (!k) throw new Error('no hr_leaderboard entry probed');
      return { measured: { ...m, [k]: { ...m[k], shape: 'obj{ok,rows}' } }, baseline: b, hit: k };
    },
    expect: (d, hit) => d.some((x) => x.rpc === hit),
  },
  {
    id: 'R5-new-rpc-never-baselined',
    why: 'an RPC appears on the client surface with no committed expectation. Silence is not '
       + 'approval — a surface nobody reviewed is exactly what the baseline is for',
    mutate: (m, b) => ({
      measured: { ...m, 'hr_brand_new_money_mover(p_amount)': { status: 200, code: 'OK', shape: 'obj{ok}' } },
      baseline: b, hit: 'hr_brand_new_money_mover(p_amount)',
    }),
    expect: (d, hit) => d.some((x) => x.rpc === hit && x.expected === '<not in baseline>'),
  },
  {
    id: 'R6-baselined-rpc-no-longer-probed',
    why: 'the targets file loses an entry, so a covered RPC quietly stops being measured — '
       + 'the "green because we stopped looking" shape this repo has shipped six of',
    mutate: (m, b) => {
      const k = Object.keys(m).find((x) => x !== CONTROL);
      const measured = { ...m }; delete measured[k];
      return { measured, baseline: b, hit: k };
    },
    expect: (d, hit) => d.some((x) => x.rpc === hit && x.actual === '<not probed>'),
  },
];

// The CONTROL's own mutation is graded by controlProblem(), not by the diff.
const CONTROL_MUTATION = {
  id: 'R7-control-blinded',
  why: 'the probe loses the ability to see a missing function (a proxy answering 200 to '
     + 'everything, a wrong base URL that redirects). Every pass it has ever printed would '
     + 'be worthless, so the control must fire before any diff is trusted',
};

if (argv.includes('--list')) {
  for (const m of [...MUTATIONS, CONTROL_MUTATION]) console.log(m.id + '  —  ' + m.why);
  process.exit(0);
}

if (argv.includes('--selftest')) {
  console.log('rpc-resolution --selftest: each mutation must turn the guard RED\n');
  const cfgS = readClientConfig();
  const measuredReal = await probe(cfgS, targets);
  const baselineReal = JSON.parse(fs.readFileSync(BASELINE_PATH, 'utf8'));

  const fe = Object.values(measuredReal).filter((v) => v.code === 'FETCH_ERR').length;
  if (fe) {
    console.error(`rpc-resolution --selftest: could not reach ${cfgS.url} (${fe} socket failures). ` +
      'The selftest grades the comparator against a REAL measurement, so an unmeasured surface is ' +
      'INCONCLUSIVE, not green.');
    process.exit(2);
  }

  let bad = 0;
  // CLEAN control first: a guard that is red at rest is red for everything, and
  // every "caught" below would be an artefact rather than a proof.
  const cleanCtl = controlProblem(measuredReal);
  const cleanDiffs = driftsAgainst(baselineReal, measuredReal);
  if (cleanCtl || cleanDiffs.length) {
    bad++;
    console.log('  FAIL  CLEAN control is RED against live — the mutations below prove nothing');
    if (cleanCtl) console.log('          control: ' + cleanCtl.slice(0, 150));
    for (const d of cleanDiffs) console.log(`          ${d.rpc}: expected ${d.expected}, actual ${d.actual}`);
  } else {
    console.log(`  ok    CLEAN control is GREEN (${Object.keys(measuredReal).length} RPCs match the baseline)`);
  }

  for (const m of MUTATIONS) {
    let res;
    try { res = m.mutate(measuredReal, baselineReal); }
    catch (e) { bad++; console.log(`  FAIL  ${m.id} — could not be planted: ${e.message}`); console.log(`        ${m.why}`); continue; }
    const diffs = driftsAgainst(res.baseline, res.measured);
    if (m.expect(diffs, res.hit)) {
      console.log(`  ok    ${m.id} — caught (${res.hit})`);
    } else {
      bad++;
      console.log(`  FAIL  ${m.id} — NOT CAUGHT on ${res.hit} (${diffs.length} diff(s))`);
    }
    console.log(`        ${m.why}`);
  }

  // R7: blind the control in the measurement and require controlProblem to say so.
  const blinded = { ...measuredReal, [CONTROL]: { status: 200, code: 'OK', shape: 'obj{ok}' } };
  if (controlProblem(blinded)) {
    console.log(`  ok    ${CONTROL_MUTATION.id} — caught`);
  } else {
    bad++;
    console.log(`  FAIL  ${CONTROL_MUTATION.id} — NOT CAUGHT: the control accepted a resolving non-function`);
  }
  console.log(`        ${CONTROL_MUTATION.why}`);

  console.log('');
  if (bad) { console.log(`rpc-resolution --selftest FAILED — ${bad} unproven`); process.exit(1); }
  console.log(`rpc-resolution --selftest PASSED — clean control green, ${MUTATIONS.length + 1}/${MUTATIONS.length + 1} mutations caught.`);
  process.exit(0);
}

const cfg = readClientConfig();
const live = await probe(cfg, targets);

// A network outage must NOT read as "the surface changed" — it reads as
// "this test could not run", which is a different failure with a different fix.
const fetchErrors = Object.entries(live).filter(([, v]) => v.code === 'FETCH_ERR');
if (fetchErrors.length) {
  console.error('RPC RESOLUTION: could not reach ' + cfg.url + ' (' + fetchErrors.length + '/' +
    targets.length + ' calls failed at the socket). This is an INFRASTRUCTURE failure, not a ' +
    'resolution regression — the surface was not measured.');
  console.error('  first error: ' + fetchErrors[0][1].msg);
  process.exit(2);
}

// THE CONTROL. If the non-existent function ever stops answering PGRST202 the
// probe has lost the ability to see the exact failure it exists to catch, and
// every "pass" it has ever printed is worthless. (Rule in controlProblem(),
// above, so --selftest grades the same code.)
const ctl = controlProblem(live);
if (ctl) { console.error('RPC RESOLUTION: ' + ctl); process.exit(1); }

if (UPDATE) {
  fs.writeFileSync(BASELINE_PATH, JSON.stringify(live, null, 1) + '\n');
  console.log('baseline rewritten: ' + Object.keys(live).length + ' entries -> ' + BASELINE_PATH);
  console.log('READ THE DIFF before committing. A silently re-baselined resolution test is a ' +
    'deleted resolution test.');
  process.exit(0);
}

const baseline = JSON.parse(fs.readFileSync(BASELINE_PATH, 'utf8'));
const keys = [...new Set([...Object.keys(baseline), ...Object.keys(live)])].sort();
const diffs = driftsAgainst(baseline, live);

const counts = {};
for (const v of Object.values(live)) counts[v.code] = (counts[v.code] || 0) + 1;

if (AS_JSON) {
  console.log(JSON.stringify({ ok: diffs.length === 0, project: cfg.url, counts, diffs }, null, 1));
} else {
  console.log('RPC resolution probe — ' + cfg.url + '  (config from ' + cfg.from + ')');
  console.log('  ' + keys.length + ' RPCs probed: ' +
    Object.entries(counts).sort().map(([c, n]) => n + '× ' + c).join(', '));
  if (diffs.length === 0) {
    console.log('  PASS — every RPC resolves exactly as the committed baseline says it should.');
  } else {
    console.error('  FAIL — ' + diffs.length + ' RPC(s) changed resolution:');
    for (const d of diffs) console.error('    ' + d.rpc + '\n      expected ' + d.expected + '\n      actual   ' + d.actual);
    console.error('\n  PGRST202 in "actual" means that RPC is now INVISIBLE to the client — a live');
    console.error('  breakage for players, usually a parameter NAME that changed. If the change was');
    console.error('  deliberate, re-baseline with --update-baseline in the same commit as the migration.');
  }
}
process.exit(diffs.length === 0 ? 0 : 1);
